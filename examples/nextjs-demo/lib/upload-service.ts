export type RequestOptions = {
  headers?: HeadersInit;
  signal?: AbortSignal;
  token?: string;
};

export type UploadFileResponse = {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  bucket: string;
  objectKey: string;
  status: "PENDING_UPLOAD" | "PROCESSING" | "READY" | "FAILED";
  isImage: boolean;
  sourceService?: string | null;
  compressRequested: boolean;
  perceptualHash?: string | null;
  duplicateOfId?: string | null;
  metadata?: unknown;
  createdAt: string;
  updatedAt: string;
  variants: Array<{
    id: string;
    kind: "PREVIEW" | "COMPRESSED";
    mimeType: string;
    sizeBytes: number;
    bucket: string;
    objectKey: string;
    width?: number | null;
    height?: number | null;
    createdAt: string;
  }>;
};

export type SignedUrlResponse = {
  url: string;
  expiresInSeconds: number;
  variant?: string;
};

export type BrowserUploadResult = {
  file: UploadFileResponse;
  presigned: {
    objectKey: string;
    uploadUrl: string;
    expiresInSeconds: number;
  };
  checksumSha256: string;
};

export class UploadServiceBrowserError extends Error {
  readonly status: number | null;
  readonly body: unknown;
  readonly causeError: unknown;

  constructor(message: string, status: number | null, body: unknown, causeError: unknown) {
    super(message);
    this.name = "UploadServiceBrowserError";
    this.status = status;
    this.body = body;
    this.causeError = causeError;
  }
}

type BrowserClientOptions = {
  baseUrl: string;
  token?: string | (() => string | undefined | Promise<string | undefined>);
  headers?: HeadersInit;
  fetch?: typeof fetch;
};

type BrowserUploadOptions = RequestOptions & {
  folder?: string;
  sourceService?: string;
  compressImage?: boolean;
  filename?: string;
  contentType?: string;
  tags?: string[];
  visibility?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE";
};

type BrowserPresignedUploadOptions = BrowserUploadOptions & {
  checksumSha256?: string;
  registerRetryCount?: number;
  registerRetryDelayMs?: number;
};

export class UploadServiceBrowserClient {
  private readonly baseUrl: string;
  private readonly token?: BrowserClientOptions["token"];
  private readonly defaultHeaders: HeadersInit;
  private readonly fetchImpl: typeof fetch;

  constructor(options: BrowserClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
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

  private buildUrl(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  private async requestJson<T>(
    path: string,
    method: string,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const token = await this.resolveToken(options.token);
    const headers = this.mergeHeaders(this.defaultHeaders, options.headers);

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    if (body !== undefined && !(body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }

    const response = await this.fetchImpl(this.buildUrl(path), {
      method,
      headers,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
      signal: options.signal
    });

    if (!response.ok) {
      throw await toBrowserError(response);
    }

    return (await response.json()) as T;
  }

  async uploadFile(file: Blob | File, options: BrowserUploadOptions = {}): Promise<UploadFileResponse> {
    const metadata = resolveFileMetadata(file, options.filename, options.contentType);
    const formData = new FormData();

    formData.append("file", file, metadata.filename);

    if (options.folder) {
      formData.append("folder", options.folder);
    }

    if (options.sourceService) {
      formData.append("sourceService", options.sourceService);
    }

    if (typeof options.compressImage === "boolean") {
      formData.append("compressImage", String(options.compressImage));
    }

    if (options.tags && options.tags.length > 0) {
      formData.append("tags", options.tags.join(","));
    }

    if (options.visibility) {
      formData.append("visibility", options.visibility);
    }

    return this.requestJson<UploadFileResponse>("/v1/files/upload", "POST", formData, options);
  }

  async uploadWithPresignedUrl(
    file: Blob | File,
    options: BrowserPresignedUploadOptions = {}
  ): Promise<BrowserUploadResult> {
    const metadata = resolveFileMetadata(file, options.filename, options.contentType);
    const registerRetryCount = options.registerRetryCount ?? 3;
    const registerRetryDelayMs = options.registerRetryDelayMs ?? 350;

    const presigned = await this.requestJson<BrowserUploadResult["presigned"]>(
      "/v1/files/presign-upload",
      "POST",
      {
        filename: metadata.filename,
        contentType: metadata.contentType,
        folder: options.folder,
        tags: options.tags,
        visibility: options.visibility
      },
      options
    );

    const uploadBody = file instanceof Blob ? await file.arrayBuffer() : file;
    const uploadResponse = await this.fetchImpl(presigned.uploadUrl, {
      method: "PUT",
      headers: metadata.contentType ? { "Content-Type": metadata.contentType } : undefined,
      body: uploadBody,
      signal: options.signal
    });

    if (!uploadResponse.ok) {
      const body = await uploadResponse.text();
      throw new UploadServiceBrowserError(
        body || `Presigned upload failed with status ${uploadResponse.status}`,
        uploadResponse.status,
        body,
        null
      );
    }

    const checksumSha256 = options.checksumSha256 ?? (await computeSha256Hex(file));

    const registered = await this.registerWithRetry(
      {
        objectKey: presigned.objectKey,
        originalFilename: metadata.filename,
        folderPath: options.folder,
        tags: options.tags,
        mimeType: metadata.contentType,
        checksumSha256,
        sourceService: options.sourceService,
        compressImage: options.compressImage ?? false,
        visibility: options.visibility ?? "PRIVATE"
      },
      options,
      registerRetryCount,
      registerRetryDelayMs
    );

    return {
      file: registered,
      presigned,
      checksumSha256
    };
  }

  private async registerWithRetry(
    body: Record<string, unknown>,
    options: RequestOptions,
    retryCount: number,
    retryDelayMs: number
  ): Promise<UploadFileResponse> {
    let attempt = 0;
    let lastError: unknown;

    while (attempt < retryCount) {
      attempt += 1;

      try {
        return await this.requestJson<UploadFileResponse>("/v1/files/register-upload", "POST", body, options);
      } catch (error) {
        lastError = error;
        const normalized = normalizeThrownError(error);

        if (!shouldRetryRegisterError(normalized) || attempt >= retryCount) {
          throw normalized;
        }

        await sleep(retryDelayMs * attempt);
      }
    }

    throw normalizeThrownError(lastError);
  }

  async getFilePreviewUrl(params: { id: string }, options: RequestOptions = {}): Promise<SignedUrlResponse> {
    return this.requestJson<SignedUrlResponse>(`/v1/files/${encodeURIComponent(params.id)}/preview-url`, "GET", undefined, options);
  }

  async getFileDownloadUrl(params: { id: string }, options: RequestOptions = {}): Promise<SignedUrlResponse> {
    return this.requestJson<SignedUrlResponse>(`/v1/files/${encodeURIComponent(params.id)}/download-url`, "GET", undefined, options);
  }
}

export async function computeSha256Hex(file: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new UploadServiceBrowserError("Web Crypto API is not available", null, null, null);
  }

  const buffer = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function normalizeThrownError(error: unknown): UploadServiceBrowserError {
  if (error instanceof UploadServiceBrowserError) {
    return error;
  }

  if (error instanceof Error) {
    return new UploadServiceBrowserError(error.message, null, null, error);
  }

  return new UploadServiceBrowserError("Unknown upload service error", null, null, error);
}

function shouldRetryRegisterError(error: UploadServiceBrowserError): boolean {
  return error.status === 404 && error.message === "Uploaded object not found";
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

async function toBrowserError(response: Response): Promise<UploadServiceBrowserError> {
  const contentType = response.headers.get("content-type") ?? "";
  let body: unknown = null;
  let message = `Request failed with status ${response.status}`;

  if (contentType.includes("application/json")) {
    try {
      body = await response.json();
      if (
        body &&
        typeof body === "object" &&
        "message" in body &&
        typeof (body as { message?: unknown }).message === "string"
      ) {
        message = (body as { message: string }).message;
      }
    } catch {
      body = null;
    }
  } else {
    const text = await response.text();
    body = text;
    if (text) {
      message = text;
    }
  }

  return new UploadServiceBrowserError(message, response.status, body, null);
}

function resolveFileMetadata(file: Blob | File, filename?: string, contentType?: string) {
  const inferredName =
    filename ??
    (typeof File !== "undefined" && file instanceof File && file.name ? file.name : "upload.bin");

  return {
    filename: inferredName,
    contentType: contentType || file.type || "application/octet-stream"
  };
}
