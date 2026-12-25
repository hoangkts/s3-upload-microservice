import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

type JsonSchema = {
  $ref?: string;
  type?: string | string[];
  enum?: Array<string | number | boolean | null>;
  oneOf?: JsonSchema[];
  anyOf?: JsonSchema[];
  allOf?: JsonSchema[];
  items?: JsonSchema;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean | JsonSchema;
};

type OpenApiDocument = {
  info?: { title?: string; version?: string };
  paths: Record<string, Record<string, OpenApiOperation>>;
  components?: {
    schemas?: Record<string, JsonSchema>;
  };
};

type OpenApiOperation = {
  operationId?: string;
  summary?: string;
  description?: string;
  parameters?: Array<{
    name: string;
    in: "path" | "query" | "header";
    required?: boolean;
    schema?: JsonSchema;
  }>;
  requestBody?: {
    content?: Record<
      string,
      {
        schema?: JsonSchema;
      }
    >;
  };
  responses?: Record<
    string,
    {
      content?: Record<
        string,
        {
          schema?: JsonSchema;
        }
      >;
    }
  >;
};

const specPath = join(process.cwd(), "openapi", "upload-service.openapi.json");
const sdkDir = join(process.cwd(), "sdk", "typescript");
const sdkFile = join(sdkDir, "index.ts");
const sdkReadmeFile = join(sdkDir, "README.md");

function refName(ref: string): string {
  return ref.split("/").pop() ?? "unknown";
}

function pascalCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

function primitiveType(type: string): string {
  switch (type) {
    case "string":
      return "string";
    case "integer":
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "null":
      return "null";
    case "object":
      return "Record<string, unknown>";
    default:
      return "unknown";
  }
}

function schemaToTs(schema: JsonSchema | undefined): string {
  if (!schema) {
    return "unknown";
  }

  if (schema.$ref) {
    return refName(schema.$ref);
  }

  if (schema.enum && schema.enum.length > 0) {
    return schema.enum.map((value) => JSON.stringify(value)).join(" | ");
  }

  if (schema.oneOf?.length) {
    return schema.oneOf.map((item) => schemaToTs(item)).join(" | ");
  }

  if (schema.anyOf?.length) {
    return schema.anyOf.map((item) => schemaToTs(item)).join(" | ");
  }

  if (schema.allOf?.length) {
    return schema.allOf.map((item) => schemaToTs(item)).join(" & ");
  }

  if (Array.isArray(schema.type)) {
    return schema.type.map((item) => primitiveType(item)).join(" | ");
  }

  if (schema.type === "array") {
    return `Array<${schemaToTs(schema.items)}>`;
  }

  if (schema.type === "object" || schema.properties || schema.additionalProperties) {
    const properties = schema.properties ?? {};
    const required = new Set(schema.required ?? []);
    const propertyEntries = Object.entries(properties).map(([key, value]) => {
      const optional = required.has(key) ? "" : "?";
      return `${JSON.stringify(key)}${optional}: ${schemaToTs(value)};`;
    });

    if (propertyEntries.length > 0) {
      return `{ ${propertyEntries.join(" ")} }`;
    }

    if (schema.additionalProperties && typeof schema.additionalProperties === "object") {
      return `Record<string, ${schemaToTs(schema.additionalProperties)}>`;
    }

    return "Record<string, unknown>";
  }

  if (typeof schema.type === "string") {
    return primitiveType(schema.type);
  }

  return "unknown";
}

function resolveJsonRequestBody(operation: OpenApiOperation): string | null {
  const jsonSchema = operation.requestBody?.content?.["application/json"]?.schema;
  return jsonSchema ? schemaToTs(jsonSchema) : null;
}

function resolveSuccessResponse(operation: OpenApiOperation): string {
  const statusCode = Object.keys(operation.responses ?? {}).find((code) => code.startsWith("2"));
  if (!statusCode) {
    return "void";
  }

  const response = operation.responses?.[statusCode];
  const jsonSchema = response?.content?.["application/json"]?.schema;
  return jsonSchema ? schemaToTs(jsonSchema) : "void";
}

function buildParamsType(operation: OpenApiOperation): string | null {
  const params = operation.parameters?.filter((parameter) => parameter.in === "path") ?? [];

  if (params.length === 0) {
    return null;
  }

  const fields = params.map((parameter) => {
    const type = schemaToTs(parameter.schema);
    const optional = parameter.required ? "" : "?";
    return `${JSON.stringify(parameter.name)}${optional}: ${type};`;
  });

  return `{ ${fields.join(" ")} }`;
}

function formatDescription(operation: OpenApiOperation): string {
  const description = operation.description || operation.summary || "Generated API method.";
  return description.replace(/\*\//g, "* /");
}

function buildOperationMethod(path: string, method: string, operation: OpenApiOperation): string {
  const operationId = operation.operationId;
  if (!operationId) {
    throw new Error(`Missing operationId for ${method.toUpperCase()} ${path}`);
  }

  const typeBase = pascalCase(operationId);
  const responseType = `${typeBase}Response`;
  const paramsType = buildParamsType(operation) ? `${typeBase}Params` : null;
  const jsonBodyType = resolveJsonRequestBody(operation) ? `${typeBase}Request` : null;
  const isMultipartUpload = path === "/v1/files/upload" && method.toLowerCase() === "post";
  const args: string[] = [];
  const invokeArgs: string[] = [`"${path}"`, `"${method.toUpperCase()}"`];

  if (paramsType) {
    args.push(`params: ${paramsType}`);
    invokeArgs.push("params");
  } else {
    invokeArgs.push("undefined");
  }

  if (isMultipartUpload) {
    args.push("body: FormData");
    invokeArgs.push("body");
    invokeArgs.push("false");
  } else if (jsonBodyType) {
    args.push(`body: ${jsonBodyType}`);
    invokeArgs.push("body");
    invokeArgs.push("true");
  } else {
    invokeArgs.push("undefined");
    invokeArgs.push("false");
  }

  args.push("options: RequestOptions = {}");
  invokeArgs.push("options");

  return `  /**
   * ${formatDescription(operation)}
   */
  async ${operationId}(${args.join(", ")}): Promise<${responseType}> {
    return this.request<${responseType}>(${invokeArgs.join(", ")});
  }`;
}

async function main() {
  const raw = await readFile(specPath, "utf8");
  const document = JSON.parse(raw) as OpenApiDocument;
  const schemas = document.components?.schemas ?? {};

  const schemaBlocks = Object.entries(schemas).map(
    ([name, schema]) => `export type ${name} = ${schemaToTs(schema)};`
  );

  const operationTypeBlocks = Object.entries(document.paths).flatMap(([path, operations]) =>
    Object.entries(operations).flatMap(([method, operation]) => {
      if (!operation.operationId) {
        throw new Error(`Missing operationId for ${method.toUpperCase()} ${path}`);
      }

      const base = pascalCase(operation.operationId);
      const blocks: string[] = [];
      const paramsType = buildParamsType(operation);
      const requestType = resolveJsonRequestBody(operation);
      const responseType = resolveSuccessResponse(operation);
      const isMultipartUpload = path === "/v1/files/upload" && method.toLowerCase() === "post";

      if (paramsType) {
        blocks.push(`export type ${base}Params = ${paramsType};`);
      }

      if (isMultipartUpload) {
        blocks.push(`export type ${base}Request = FormData;`);
      } else if (requestType) {
        blocks.push(`export type ${base}Request = ${requestType};`);
      }

      blocks.push(`export type ${base}Response = ${responseType};`);

      return blocks;
    })
  );

  const methods = Object.entries(document.paths)
    .flatMap(([path, operations]) =>
      Object.entries(operations).map(([method, operation]) => buildOperationMethod(path, method, operation))
    )
    .join("\n\n");

  const sdkSource = `/* eslint-disable */
// Generated from openapi/upload-service.openapi.json. Do not edit manually.

${schemaBlocks.join("\n\n")}

${operationTypeBlocks.join("\n\n")}

export interface RequestOptions {
  headers?: HeadersInit;
  signal?: AbortSignal;
  token?: string;
}

export class UploadServiceApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "UploadServiceApiError";
    this.status = status;
    this.body = body;
  }
}

export interface UploadServiceClientOptions {
  baseUrl: string;
  token?: string | (() => string | undefined | Promise<string | undefined>);
  headers?: HeadersInit;
  fetch?: typeof fetch;
}

export class UploadServiceClient {
  private readonly baseUrl: string;
  private readonly token?: UploadServiceClientOptions["token"];
  private readonly defaultHeaders: HeadersInit;
  private readonly fetchImpl: typeof fetch;

  constructor(options: UploadServiceClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\\/$/, "");
    this.token = options.token;
    this.defaultHeaders = options.headers ?? {};
    const resolvedFetch = options.fetch ?? globalThis.fetch;
    this.fetchImpl = resolvedFetch.bind(globalThis);
  }

  private async resolveToken(override?: string): Promise<string | undefined> {
    if (override) {
      return override;
    }

    if (typeof this.token === "function") {
      return this.token();
    }

    return this.token;
  }

  private buildUrl(path: string, params?: Record<string, string | number | boolean>): string {
    let resolvedPath = path;

    if (params) {
      for (const [key, value] of Object.entries(params)) {
        resolvedPath = resolvedPath.replace(\`{\${key}}\`, encodeURIComponent(String(value)));
      }
    }

    return \`\${this.baseUrl}\${resolvedPath}\`;
  }

  private mergeHeaders(...headerSets: Array<HeadersInit | undefined>): Headers {
    const headers = new Headers();

    for (const headerSet of headerSets) {
      if (!headerSet) {
        continue;
      }

      const normalized = new Headers(headerSet);
      normalized.forEach((value, key) => headers.set(key, value));
    }

    return headers;
  }

  private async request<T>(
    path: string,
    method: string,
    params?: Record<string, string | number | boolean>,
    body?: unknown,
    isJsonBody = false,
    options: RequestOptions = {}
  ): Promise<T> {
    const token = await this.resolveToken(options.token);
    const headers = this.mergeHeaders(this.defaultHeaders, options.headers);

    if (token) {
      headers.set("Authorization", \`Bearer \${token}\`);
    }

    let payload: BodyInit | undefined;
    if (body !== undefined) {
      if (isJsonBody) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      } else {
        payload = body as BodyInit;
      }
    }

    const response = await this.fetchImpl(this.buildUrl(path, params), {
      method,
      headers,
      body: payload,
      signal: options.signal
    });

    if (!response.ok) {
      const contentType = response.headers.get("content-type") ?? "";
      let errorBody: unknown;
      let message = \`Request failed with status \${response.status}\`;

      if (contentType.includes("application/json")) {
        try {
          errorBody = await response.json();
          if (
            errorBody &&
            typeof errorBody === "object" &&
            "message" in errorBody &&
            typeof (errorBody as { message?: unknown }).message === "string"
          ) {
            message = (errorBody as { message: string }).message;
          }
        } catch {
          errorBody = undefined;
        }
      } else {
        const text = await response.text();
        errorBody = text;
        if (text) {
          message = text;
        }
      }

      throw new UploadServiceApiError(message, response.status, errorBody);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

${methods}
}
`;

  const readme = `# Upload Service TypeScript SDK

Generated from \`openapi/upload-service.openapi.json\`.

## Regenerate

\`\`\`bash
npm run sdk:sync
\`\`\`

## Usage

\`\`\`ts
import { UploadServiceClient } from "./index";

const client = new UploadServiceClient({
  baseUrl: "http://localhost:4000",
  token: process.env.UPLOAD_SERVICE_TOKEN
});

const presigned = await client.createPresignedUpload({
  filename: "invoice-2026-04.pdf",
  contentType: "application/pdf",
  folder: "docs/invoices"
});

const metadata = await client.registerUploadedObject({
  objectKey: presigned.objectKey,
  originalFilename: "invoice-2026-04.pdf",
  mimeType: "application/pdf",
  checksumSha256: "e4f5d8769e5a9b51a0f620f28d7cc6f3b3fbe6b69ef0b9a01b4ef9fa1f7fe3b4",
  sourceService: "billing-service",
  compressImage: false
});

const formData = new FormData();
formData.append("file", new Blob(["hello"], { type: "text/plain" }), "hello.txt");
formData.append("folder", "docs");
await client.uploadFile(formData);
\`\`\`
`;

  await mkdir(sdkDir, { recursive: true });
  await writeFile(sdkFile, sdkSource, "utf8");
  await writeFile(sdkReadmeFile, readme, "utf8");

  console.log(`TypeScript SDK generated at ${sdkFile}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
