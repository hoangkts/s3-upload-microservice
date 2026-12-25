import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => {
  type ApiTokenRecord = {
    id: string;
    name: string;
    prefix: string;
    tokenHash: string;
    scopes: string[];
    mode: "STATIC" | "REFRESHABLE";
    isActive: boolean;
    expiresAt: Date | null;
    lastUsedAt: Date | null;
    revokedAt: Date | null;
    rotatedAt: Date | null;
    replacedByTokenId: string | null;
    createdAt: Date;
    updatedAt: Date;
  };

  type RefreshTokenRecord = {
    id: string;
    name: string;
    prefix: string;
    tokenHash: string;
    scopes: string[];
    serviceSlug: string;
    accessTokenName: string;
    accessTokenTtlDays: number;
    refreshTokenTtlDays: number;
    isActive: boolean;
    expiresAt: Date;
    lastUsedAt: Date | null;
    revokedAt: Date | null;
    rotatedAt: Date | null;
    replacedByRefreshTokenId: string | null;
    latestAccessTokenId: string | null;
    createdAt: Date;
    updatedAt: Date;
  };

  type FileVariantRecord = {
    id: string;
    kind: "PREVIEW" | "COMPRESSED";
    bucket: string;
    objectKey: string;
    mimeType: string;
    sizeBytes: number;
    width: number | null;
    height: number | null;
    createdAt: Date;
    fileId: string;
  };

  type FileRecord = {
    id: string;
    originalFilename: string;
    folderPath: string;
    tags: string[];
    mimeType: string;
    sizeBytes: number;
    checksumSha256: string;
    bucket: string;
    objectKey: string;
    status: "READY" | "PROCESSING" | "FAILED" | "PENDING_UPLOAD";
    visibility: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE";
    isImage: boolean;
    sourceService: string | null;
    metadata: Record<string, unknown> | null;
    compressRequested: boolean;
    perceptualHash: string | null;
    duplicateOfId: string | null;
    uploadedByTokenId: string | null;
    deletedAt: Date | null;
    deletedByTokenId: string | null;
    deletedByService: string | null;
    createdAt: Date;
    updatedAt: Date;
    variants: FileVariantRecord[];
  };

  type FolderPolicyRecord = {
    id: string;
    folderPath: string;
    readServiceNames: string[];
    manageServiceNames: string[];
    createdAt: Date;
    updatedAt: Date;
  };

  type OnboardingRequestRecord = {
    id: string;
    appName: string;
    serviceSlug: string;
    teamName: string | null;
    ownerName: string;
    ownerEmail: string;
    requestedByName: string | null;
    requestedByEmail: string | null;
    environment: string;
    domain: string | null;
    integrationKind: string;
    requestedScopes: string[];
    tokenMode: "STATIC" | "REFRESHABLE";
    accessTokenTtlDays: number | null;
    refreshTokenTtlDays: number | null;
    notifyBeforeDays: number;
    defaultFolderPath: string;
    additionalFolderPaths: string[];
    defaultVisibility: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE";
    usePresignedUpload: boolean;
    notes: string | null;
    status: "PENDING" | "APPROVED" | "REJECTED";
    reviewNotes: string | null;
    approvedTokenId: string | null;
    approvedTokenName: string | null;
    approvedTokenExpiresAt: Date | null;
    approvedRefreshTokenId: string | null;
    approvedRefreshTokenName: string | null;
    approvedRefreshTokenExpiresAt: Date | null;
    accessExpiryReminderSentAt: Date | null;
    refreshExpiryReminderSentAt: Date | null;
    approvedAt: Date | null;
    approvedByName: string | null;
    rejectedAt: Date | null;
    rejectedByName: string | null;
    createdAt: Date;
    updatedAt: Date;
  };

  type SmtpSettingsRecord = {
    id: string;
    enabled: boolean;
    host: string;
    port: number;
    secure: boolean;
    username: string | null;
    passwordCiphertext: string | null;
    fromEmail: string;
    fromName: string | null;
    replyToEmail: string | null;
    rejectUnauthorized: boolean;
    updatedByName: string | null;
    createdAt: Date;
    updatedAt: Date;
  };

  return {
    tokens: [] as ApiTokenRecord[],
    refreshTokens: [] as RefreshTokenRecord[],
    files: [] as FileRecord[],
    folderPolicies: [] as FolderPolicyRecord[],
    onboardingRequests: [] as OnboardingRequestRecord[],
    smtpSettings: null as SmtpSettingsRecord | null,
    storedObjects: new Map<string, Buffer>()
  };
});

vi.mock("../src/lib/prisma", () => {
  const now = () => new Date();

  const prisma = {
    apiToken: {
      findUnique: vi.fn(async ({ where }: { where: { tokenHash?: string; id?: string } }) => {
        if (where.tokenHash) {
          return state.tokens.find((token) => token.tokenHash === where.tokenHash) ?? null;
        }

        if (where.id) {
          return state.tokens.find((token) => token.id === where.id) ?? null;
        }

        return null;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const token = state.tokens.find((item) => item.id === where.id);
        if (!token) {
          throw new Error("Token not found");
        }

        Object.assign(token, data, { updatedAt: now() });
        return token;
      }),
      updateMany: vi.fn(
        async ({
          where,
          data
        }: {
          where?: { name?: string; isActive?: boolean; NOT?: { id?: string } };
          data: Record<string, unknown>;
        }) => {
          let items = state.tokens.slice();
          if (where?.name) {
            items = items.filter((token) => token.name === where.name);
          }
          if (typeof where?.isActive === "boolean") {
            items = items.filter((token) => token.isActive === where.isActive);
          }
          if (where?.NOT?.id) {
            items = items.filter((token) => token.id !== where.NOT?.id);
          }
          for (const token of items) {
            Object.assign(token, data, { updatedAt: now() });
          }
          return { count: items.length };
        }
      ),
      create: vi.fn(
        async ({
          data
        }: {
          data: { name: string; prefix: string; tokenHash: string; scopes: string[]; expiresAt?: Date | null };
        }) => {
        const record = {
          id: `tok_${randomUUID()}`,
          name: data.name,
          prefix: data.prefix,
          tokenHash: data.tokenHash,
          scopes: data.scopes,
          mode: data.mode ?? "STATIC",
          isActive: true,
          expiresAt: data.expiresAt ?? null,
          lastUsedAt: null,
          revokedAt: null,
          rotatedAt: null,
          replacedByTokenId: null,
          createdAt: now(),
          updatedAt: now()
        } satisfies ApiTokenRecord;

        state.tokens.unshift(record);
        return record;
      }),
      findMany: vi.fn(async ({ where }: { where?: { name?: string; isActive?: boolean } } = {}) => {
        let items = state.tokens.slice();

        if (where?.name) {
          items = items.filter((token) => token.name === where.name);
        }

        if (typeof where?.isActive === "boolean") {
          items = items.filter((token) => token.isActive === where.isActive);
        }

        return items;
      })
    },
    refreshToken: {
      findUnique: vi.fn(async ({ where }: { where: { tokenHash?: string; id?: string } }) => {
        if (where.tokenHash) {
          return state.refreshTokens.find((token) => token.tokenHash === where.tokenHash) ?? null;
        }

        if (where.id) {
          return state.refreshTokens.find((token) => token.id === where.id) ?? null;
        }

        return null;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
        const record = {
          id: `rft_${randomUUID()}`,
          name: data.name,
          prefix: data.prefix,
          tokenHash: data.tokenHash,
          scopes: data.scopes ?? [],
          serviceSlug: data.serviceSlug,
          accessTokenName: data.accessTokenName,
          accessTokenTtlDays: data.accessTokenTtlDays,
          refreshTokenTtlDays: data.refreshTokenTtlDays,
          isActive: true,
          expiresAt: data.expiresAt,
          lastUsedAt: null,
          revokedAt: null,
          rotatedAt: null,
          replacedByRefreshTokenId: null,
          latestAccessTokenId: data.latestAccessTokenId ?? null,
          createdAt: now(),
          updatedAt: now()
        } satisfies RefreshTokenRecord;

        state.refreshTokens.unshift(record);
        return record;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const token = state.refreshTokens.find((item) => item.id === where.id);
        if (!token) {
          throw new Error("Refresh token not found");
        }

        Object.assign(token, data, { updatedAt: now() });
        return token;
      }),
      updateMany: vi.fn(
        async ({
          where,
          data
        }: {
          where?: { name?: string; isActive?: boolean };
          data: Record<string, unknown>;
        }) => {
          let items = state.refreshTokens.slice();
          if (where?.name) {
            items = items.filter((token) => token.name === where.name);
          }
          if (typeof where?.isActive === "boolean") {
            items = items.filter((token) => token.isActive === where.isActive);
          }
          for (const token of items) {
            Object.assign(token, data, { updatedAt: now() });
          }
          return { count: items.length };
        }
      ),
      findMany: vi.fn(async ({ where }: { where?: { name?: string; isActive?: boolean } } = {}) => {
        let items = state.refreshTokens.slice();

        if (where?.name) {
          items = items.filter((token) => token.name === where.name);
        }

        if (typeof where?.isActive === "boolean") {
          items = items.filter((token) => token.isActive === where.isActive);
        }

        return items;
      })
    },
    fileAsset: {
      create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
        const fileId = `file_${randomUUID()}`;
        const createdAt = now();
        const variants = Array.isArray(data.variants?.create)
          ? data.variants.create.map((variant: Record<string, any>) => ({
              id: `variant_${randomUUID()}`,
              kind: variant.kind,
              bucket: variant.bucket,
              objectKey: variant.objectKey,
              mimeType: variant.mimeType,
              sizeBytes: variant.sizeBytes,
              width: variant.width ?? null,
              height: variant.height ?? null,
              createdAt,
              fileId
            }))
          : [];

        const record = {
          id: fileId,
          originalFilename: data.originalFilename,
          folderPath: data.folderPath ?? "",
          tags: data.tags ?? [],
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
          checksumSha256: data.checksumSha256,
          bucket: data.bucket,
          objectKey: data.objectKey,
          status: data.status,
          visibility: data.visibility ?? "PRIVATE",
          isImage: data.isImage,
          sourceService: data.sourceService ?? null,
          metadata: data.metadata ?? null,
          compressRequested: data.compressRequested,
          perceptualHash: null,
          duplicateOfId: null,
          uploadedByTokenId: data.uploadedByTokenId ?? null,
          deletedAt: null,
          deletedByTokenId: null,
          deletedByService: null,
          createdAt,
          updatedAt: createdAt,
          variants
        };

        state.files.unshift(record);
        return record;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return state.files.find((file) => file.id === where.id) ?? null;
      }),
      findMany: vi.fn(async ({ where }: { where?: { folderPath?: { startsWith?: string } } }) => {
        const startsWith = where?.folderPath?.startsWith;
        if (startsWith === undefined) {
          return state.files.slice();
        }

        return state.files.filter((file) => file.folderPath.startsWith(startsWith));
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { id: string } }) => {
        const file = state.files.find((item) => item.id === where.id);
        if (!file) {
          throw new Error("File not found");
        }

        return file;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const file = state.files.find((item) => item.id === where.id);
        if (!file) {
          throw new Error("File not found");
        }

        Object.assign(file, data, { updatedAt: now() });
        return file;
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const index = state.files.findIndex((item) => item.id === where.id);
        if (index < 0) {
          throw new Error("File not found");
        }

        const [removed] = state.files.splice(index, 1);
        return removed;
      })
    },
    folderPolicy: {
      findMany: vi.fn(async ({ where, orderBy }: { where?: { folderPath?: { in?: string[] } }; orderBy?: unknown }) => {
        let items = state.folderPolicies.slice();
        const allowed = where?.folderPath?.in;
        if (allowed) {
          items = items.filter((item) => allowed.includes(item.folderPath));
        }

        if (orderBy) {
          items.sort((a, b) => a.folderPath.localeCompare(b.folderPath));
        }

        return items;
      }),
      create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
        const record = {
          id: `policy_${randomUUID()}`,
          folderPath: data.folderPath,
          readServiceNames: data.readServiceNames ?? [],
          manageServiceNames: data.manageServiceNames ?? [],
          createdAt: now(),
          updatedAt: now()
        };
        state.folderPolicies.push(record);
        return record;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, any> }) => {
        const record = state.folderPolicies.find((item) => item.id === where.id);
        if (!record) {
          throw new Error("Folder policy not found");
        }

        Object.assign(record, data, { updatedAt: now() });
        return record;
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const index = state.folderPolicies.findIndex((item) => item.id === where.id);
        if (index < 0) {
          throw new Error("Folder policy not found");
        }

        const [removed] = state.folderPolicies.splice(index, 1);
        return removed;
      })
    },
    onboardingRequest: {
      create: vi.fn(async ({ data }: { data: Record<string, any> }) => {
        const record = {
          id: `obr_${randomUUID()}`,
          appName: data.appName,
          serviceSlug: data.serviceSlug,
          teamName: data.teamName ?? null,
          ownerName: data.ownerName,
          ownerEmail: data.ownerEmail,
          requestedByName: data.requestedByName ?? null,
          requestedByEmail: data.requestedByEmail ?? null,
          environment: data.environment,
          domain: data.domain ?? null,
          integrationKind: data.integrationKind,
          requestedScopes: data.requestedScopes ?? [],
          tokenMode: data.tokenMode ?? "STATIC",
          accessTokenTtlDays: data.accessTokenTtlDays ?? null,
          refreshTokenTtlDays: data.refreshTokenTtlDays ?? null,
          notifyBeforeDays: data.notifyBeforeDays ?? 14,
          defaultFolderPath: data.defaultFolderPath,
          additionalFolderPaths: data.additionalFolderPaths ?? [],
          defaultVisibility: data.defaultVisibility ?? "PRIVATE",
          usePresignedUpload: data.usePresignedUpload ?? false,
          notes: data.notes ?? null,
          status: data.status ?? "PENDING",
          reviewNotes: data.reviewNotes ?? null,
          approvedTokenId: data.approvedTokenId ?? null,
          approvedTokenName: data.approvedTokenName ?? null,
          approvedTokenExpiresAt: data.approvedTokenExpiresAt ?? null,
          approvedRefreshTokenId: data.approvedRefreshTokenId ?? null,
          approvedRefreshTokenName: data.approvedRefreshTokenName ?? null,
          approvedRefreshTokenExpiresAt: data.approvedRefreshTokenExpiresAt ?? null,
          accessExpiryReminderSentAt: data.accessExpiryReminderSentAt ?? null,
          refreshExpiryReminderSentAt: data.refreshExpiryReminderSentAt ?? null,
          approvedAt: data.approvedAt ?? null,
          approvedByName: data.approvedByName ?? null,
          rejectedAt: data.rejectedAt ?? null,
          rejectedByName: data.rejectedByName ?? null,
          createdAt: now(),
          updatedAt: now()
        };
        state.onboardingRequests.unshift(record);
        return record;
      }),
      findMany: vi.fn(
        async ({
          where,
          orderBy,
          take
        }: {
          where?: {
            status?: "PENDING" | "APPROVED" | "REJECTED";
            approvedTokenName?: string;
          };
          orderBy?: { createdAt?: "asc" | "desc"; updatedAt?: "asc" | "desc" };
          take?: number;
        } = {}) => {
        let items = state.onboardingRequests.slice();
        if (where?.status) {
          items = items.filter((item) => item.status === where.status);
        }
        if (where?.approvedTokenName) {
          items = items.filter((item) => item.approvedTokenName === where.approvedTokenName);
        }
        if (orderBy?.updatedAt === "desc") {
          items.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
        } else if (orderBy?.createdAt === "desc") {
          items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        }
        if (typeof take === "number") {
          items = items.slice(0, take);
        }
        return items;
      }),
      findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
        return state.onboardingRequests.find((item) => item.id === where.id) ?? null;
      }),
      update: vi.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        const record = state.onboardingRequests.find((item) => item.id === where.id);
        if (!record) {
          throw new Error("Onboarding request not found");
        }

        Object.assign(record, data, { updatedAt: now() });
        return record;
      }),
      delete: vi.fn(async ({ where }: { where: { id: string } }) => {
        const index = state.onboardingRequests.findIndex((item) => item.id === where.id);
        if (index < 0) {
          throw new Error("Onboarding request not found");
        }

        const [removed] = state.onboardingRequests.splice(index, 1);
        return removed;
      })
    },
    smtpSettings: {
      findUnique: vi.fn(async () => state.smtpSettings),
      upsert: vi.fn(async ({ create, update }: { create: Record<string, any>; update: Record<string, any> }) => {
        const current = state.smtpSettings;
        const next = {
          ...(current ?? create),
          ...(current ? update : create),
          createdAt: current?.createdAt ?? now(),
          updatedAt: now()
        };

        state.smtpSettings = next;
        return next;
      })
    },
    fileVariant: {
      createMany: vi.fn(async () => ({ count: 0 }))
    },
    $transaction: vi.fn(async (callback: (tx: typeof prisma) => Promise<unknown>) => callback(prisma)),
    $disconnect: vi.fn(async () => undefined)
  };

  return { prisma };
});

vi.mock("../src/lib/s3", () => {
  async function readBody(body: Buffer | NodeJS.ReadableStream): Promise<Buffer> {
    if (Buffer.isBuffer(body)) {
      return body;
    }

    const chunks: Buffer[] = [];

    for await (const chunk of body) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    return Buffer.concat(chunks);
  }

  return {
    storageService: {
      uploadBody: vi.fn(async ({ key, body }: { key: string; body: Buffer | NodeJS.ReadableStream }) => {
        state.storedObjects.set(key, await readBody(body));
      }),
      createPresignedUploadUrl: vi.fn(async (key: string) => `https://mock-s3.local/upload/${encodeURIComponent(key)}`),
      createSignedGetUrl: vi.fn(
        async (key: string, filename?: string) =>
          `https://mock-s3.local/download/${encodeURIComponent(key)}${filename ? `?filename=${filename}` : ""}`
      ),
      createSignedInlineUrl: vi.fn(async (key: string) => `https://mock-s3.local/preview/${encodeURIComponent(key)}`),
      headObject: vi.fn(async (key: string) => ({
        ContentType: key.endsWith(".png") ? "image/png" : "application/octet-stream",
        ContentLength: state.storedObjects.get(key)?.byteLength ?? 0
      })),
      downloadObjectBuffer: vi.fn(async (key: string) => state.storedObjects.get(key) ?? Buffer.alloc(0)),
      downloadObjectToFile: vi.fn(async (key: string, destinationPath: string) => {
        await writeFile(destinationPath, state.storedObjects.get(key) ?? Buffer.alloc(0));
      }),
      deleteObject: vi.fn(async (key: string) => {
        state.storedObjects.delete(key);
      })
    }
  };
});

vi.mock("../src/queues/file-processing.queue", () => ({
  enqueueImageVariantGeneration: vi.fn(async () => false)
}));

vi.mock("../src/modules/files/file-processing", () => ({
  processStoredImage: vi.fn(async () => undefined)
}));

import { buildApp } from "../src/app";
import { storageService } from "../src/lib/s3";
import { onboardingService } from "../src/modules/onboarding/service";

const tinyPngBuffer = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7W7J0AAAAASUVORK5CYII=",
  "base64"
);

function createMultipartPayload(
  visibility = "PRIVATE",
  options: {
    folder?: string;
    sourceService?: string;
    compressImage?: boolean;
    filename?: string;
  } = {}
) {
  const boundary = `----upload-service-${randomUUID()}`;
  const parts: Buffer[] = [];
  const appendText = (name: string, value: string) => {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
        "utf8"
      )
    );
  };

  appendText("folder", options.folder ?? "avatars");
  appendText("sourceService", options.sourceService ?? "media-service");
  appendText("compressImage", String(options.compressImage ?? true));
  appendText("visibility", visibility);
  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${options.filename ?? "pixel.png"}"\r\nContent-Type: image/png\r\n\r\n`,
      "utf8"
    )
  );
  parts.push(tinyPngBuffer);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`, "utf8"));

  const payload = Buffer.concat(parts);

  return {
    headers: {
      "content-type": `multipart/form-data; boundary=${boundary}`,
      "content-length": String(payload.byteLength)
    },
    payload
  };
}

async function createScopedToken(
  app: Awaited<ReturnType<typeof buildApp>>,
  scopes: string[],
  name = "integration-service",
  expiresAt?: string | null
) {
  const response = await app.inject({
    method: "POST",
    url: "/v1/tokens",
    headers: {
      authorization: "Bearer bootstrap-admin-token"
    },
    payload: {
      name,
      scopes,
      expiresAt
    }
  });

  expect(response.statusCode).toBe(201);
  return response.json().token as string;
}

function daysFromNow(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

describe("upload-service integration", () => {
  beforeEach(() => {
    state.tokens.length = 0;
    state.refreshTokens.length = 0;
    state.files.length = 0;
    state.folderPolicies.length = 0;
    state.onboardingRequests.length = 0;
    state.smtpSettings = null;
    state.storedObjects.clear();
    vi.mocked(storageService.headObject).mockImplementation(async (key: string) => ({
      ContentType: key.endsWith(".png") ? "image/png" : "application/octet-stream",
      ContentLength: state.storedObjects.get(key)?.byteLength ?? 0
    }));
  });

  it("exposes OpenAPI docs for the whole API", async () => {
    const app = await buildApp();

    const response = await app.inject({
      method: "GET",
      url: "/openapi.json"
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.openapi).toBe("3.0.3");
    expect(body.paths["/v1/files/upload"]).toBeDefined();
    expect(body.paths["/v1/tokens"]).toBeDefined();
    expect(body.components.securitySchemes.bearerAuth).toBeDefined();

    await app.close();
  });

  it("serves Swagger UI static assets correctly", async () => {
    const app = await buildApp();

    const pageResponse = await app.inject({
      method: "GET",
      url: "/docs"
    });
    expect(pageResponse.statusCode).toBe(200);
    expect(pageResponse.headers["content-type"]).toContain("text/html");
    expect(pageResponse.body).toContain("/docs/static/swagger-ui.css");

    const cssResponse = await app.inject({
      method: "GET",
      url: "/docs/static/swagger-ui.css"
    });
    expect(cssResponse.statusCode).toBe(200);
    expect(cssResponse.headers["content-type"]).toContain("text/css");

    const jsResponse = await app.inject({
      method: "GET",
      url: "/docs/static/swagger-ui-bundle.js"
    });
    expect(jsResponse.statusCode).toBe(200);
    expect(jsResponse.headers["content-type"]).toContain("javascript");

    const initializerResponse = await app.inject({
      method: "GET",
      url: "/docs/static/swagger-initializer.js"
    });
    expect(initializerResponse.statusCode).toBe(200);
    expect(initializerResponse.headers["content-type"]).toContain("javascript");
    expect(initializerResponse.body).toContain("/openapi.json");

    await app.close();
  });

  it("allows CORS for example.org and example.com apps", async () => {
    const app = await buildApp();

    const allowedOrigins = [
      "https://app.example.org",
      "https://portal.example.com",
      "https://example.org",
      "https://example.com"
    ];

    for (const origin of allowedOrigins) {
      const response = await app.inject({
        method: "OPTIONS",
        url: "/v1/files/upload",
        headers: {
          origin,
          "access-control-request-method": "POST",
          "access-control-request-headers": "authorization,content-type,x-api-token"
        }
      });

      expect(response.statusCode).toBe(204);
      expect(response.headers["access-control-allow-origin"]).toBe(origin);
    }

    const deniedResponse = await app.inject({
      method: "OPTIONS",
      url: "/v1/files/upload",
      headers: {
        origin: "https://evil-example.com",
        "access-control-request-method": "POST",
        "access-control-request-headers": "authorization,content-type"
      }
    });

    expect(deniedResponse.headers["access-control-allow-origin"]).toBeUndefined();

    await app.close();
  });

  it("creates and lists API tokens", async () => {
    const app = await buildApp();
    const expiresAt = daysFromNow(30);

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/tokens",
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        name: "asset-service",
        scopes: ["upload:write", "file:read", "tokens:read"],
        expiresAt
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const createdToken = createResponse.json();
    expect(createdToken.token).toContain("upl_");
    expect(createdToken.scopes).toContain("upload:write");
    expect(createdToken.expiresAt).toBe(expiresAt);

    const listResponse = await app.inject({
      method: "GET",
      url: "/v1/tokens",
      headers: {
        authorization: `Bearer ${createdToken.token}`
      }
    });

    expect(listResponse.statusCode).toBe(200);
    const listed = listResponse.json();
    expect(listed).toHaveLength(1);
    expect(listed[0].name).toBe("asset-service");
    expect(listed[0].expiresAt).toBe(expiresAt);
    expect(listed[0].revokedAt).toBeNull();
    expect(listed[0].rotatedAt).toBeNull();
    expect(listed[0].replacedByTokenId).toBeNull();

    await app.close();
  });

  it("rejects expired tokens during authentication", async () => {
    const app = await buildApp();
    const expiredToken = await createScopedToken(app, ["upload:write", "file:read"], "expired-service");
    state.tokens[0]!.expiresAt = new Date("2020-01-01T00:00:00.000Z");

    const response = await app.inject({
      method: "GET",
      url: "/v1/tokens",
      headers: {
        authorization: `Bearer ${expiredToken}`
      }
    });

    expect(response.statusCode).toBe(401);

    await app.close();
  });

  it("rotates a token and revokes the previous secret", async () => {
    const app = await buildApp();
    const rotatedExpiresAt = daysFromNow(60);

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/tokens",
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        name: "rotate-service",
        scopes: ["tokens:read"],
        expiresAt: daysFromNow(30)
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const created = createResponse.json();

    const rotateResponse = await app.inject({
      method: "POST",
      url: `/v1/tokens/${created.id}/rotate`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        scopes: ["tokens:read", "file:read:sensitive"],
        expiresAt: rotatedExpiresAt
      }
    });

    expect(rotateResponse.statusCode).toBe(200);
    const rotated = rotateResponse.json();
    expect(rotated.token).toContain("upl_");
    expect(rotated.token).not.toBe(created.token);
    expect(rotated.scopes).toContain("file:read:sensitive");
    expect(rotated.expiresAt).toBe(rotatedExpiresAt);

    const oldTokenListResponse = await app.inject({
      method: "GET",
      url: "/v1/tokens",
      headers: {
        authorization: `Bearer ${created.token}`
      }
    });

    expect(oldTokenListResponse.statusCode).toBe(401);

    const newTokenListResponse = await app.inject({
      method: "GET",
      url: "/v1/tokens",
      headers: {
        authorization: `Bearer ${rotated.token}`
      }
    });

    expect(newTokenListResponse.statusCode).toBe(200);
    const tokens = newTokenListResponse.json();
    const oldRecord = tokens.find((token: { id: string }) => token.id === created.id);
    const newRecord = tokens.find((token: { id: string }) => token.id === rotated.id);

    expect(oldRecord.isActive).toBe(false);
    expect(oldRecord.rotatedAt).not.toBeNull();
    expect(oldRecord.replacedByTokenId).toBe(rotated.id);
    expect(newRecord.isActive).toBe(true);

    await app.close();
  });

  it("accepts onboarding requests and serves the onboarding page", async () => {
    const app = await buildApp();

    const pageResponse = await app.inject({
      method: "GET",
      url: "/"
    });

    expect(pageResponse.statusCode).toBe(200);
    expect(pageResponse.body).toContain("Gui onboarding request");
    expect(pageResponse.body).toContain("open-admin-modal");

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "CMS Portal",
        serviceSlug: "cms",
        teamName: "Content Platform",
        ownerName: "Nguyen Van A",
        ownerEmail: "owner@example.com",
        requestedByName: "Tran Thi B",
        requestedByEmail: "requester@example.com",
        environment: "prod",
        domain: "app.example.com",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        defaultFolderPath: "cms/articles",
        additionalFolderPaths: ["cms/banners"],
        defaultVisibility: "PRIVATE",
        usePresignedUpload: true,
        notes: "Dung cho bai viet va banner"
      }
    });

    expect(createResponse.statusCode).toBe(201);
    expect(createResponse.json().status).toBe("PENDING");
    expect(createResponse.json().serviceSlug).toBe("cms");

    await app.close();
  });

  it("returns a friendly validation error when additionalFolderPaths exceeds 100 items", async () => {
    const app = await buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "CMS Portal",
        serviceSlug: "cms",
        ownerName: "Nguyen Van A",
        ownerEmail: "owner@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        defaultFolderPath: "cms/articles",
        additionalFolderPaths: Array.from({ length: 101 }, (_, index) => `cms/folder-${index + 1}`),
        defaultVisibility: "PRIVATE",
        usePresignedUpload: true
      }
    });

    expect(createResponse.statusCode).toBe(400);
    expect(createResponse.json().issues.fieldErrors.additionalFolderPaths).toContain(
      "Maximum 100 additionalFolderPaths are allowed"
    );

    await app.close();
  });

  it("allows admin portal login with password and uses the session token for onboarding review", async () => {
    const app = await buildApp();

    const loginResponse = await app.inject({
      method: "POST",
      url: "/v1/admin/session/login",
      payload: {
        password: "Hoang7488@"
      }
    });

    expect(loginResponse.statusCode).toBe(200);
    const session = loginResponse.json();
    expect(session.token).toContain("adm_");
    expect(session.name).toBe("admin-portal");
    expect(session.scopes).toEqual(["tokens:read", "tokens:write"]);

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Admin Portal Verify",
        serviceSlug: "admin-verify",
        ownerName: "Verify Owner",
        ownerEmail: "verify@example.com",
        environment: "dev",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        defaultFolderPath: "admin-verify/docs",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    const requestId = createResponse.json().id as string;

    const meResponse = await app.inject({
      method: "GET",
      url: "/v1/admin/session/me",
      headers: {
        authorization: `Bearer ${session.token}`
      }
    });

    expect(meResponse.statusCode).toBe(200);
    expect(meResponse.json().name).toBe("admin-portal");

    const listResponse = await app.inject({
      method: "GET",
      url: "/v1/onboarding-requests?status=PENDING",
      headers: {
        authorization: `Bearer ${session.token}`
      }
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(1);

    const approveResponse = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${requestId}/approve`,
      headers: {
        authorization: `Bearer ${session.token}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      },
      payload: {
        purpose: "portal",
        reviewNotes: "Approved via admin portal session."
      }
    });

    expect(approveResponse.statusCode).toBe(200);
    expect(approveResponse.json().tokenName).toBe("admin-verify-dev-portal");
    expect(approveResponse.json().emailDelivery.status).toBe("skipped");
    expect(approveResponse.json().integrationKit).toContain("accessTokenExpiresAt: null");

    await app.close();
  });

  it("lets admin approve onboarding requests and auto-creates a convention-based token", async () => {
    const app = await buildApp();
    const expiresAt = daysFromNow(30);

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Portal",
        serviceSlug: "portal",
        ownerName: "Nguyen Van C",
        ownerEmail: "member@example.org",
        environment: "prod",
        integrationKind: "bff",
        requestedScopes: ["upload:write", "file:read"],
        defaultFolderPath: "portal/avatars",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: true
      }
    });

    const requestId = createResponse.json().id as string;

    const approveResponse = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${requestId}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token",
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      },
      payload: {
        purpose: "media",
        reviewNotes: "Approved for production rollout.",
        expiresAt
      }
    });

    expect(approveResponse.statusCode).toBe(200);
    const approved = approveResponse.json();
    expect(approved.token).toContain("upl_");
    expect(approved.tokenName).toBe("portal-prod-media");
    expect(approved.request.status).toBe("APPROVED");
    expect(approved.request.approvedTokenName).toBe("portal-prod-media");
    expect(approved.integrationKit).toContain("sourceService: portal");
    expect(approved.integrationKit).toContain("folderPath mac dinh: portal/avatars");
    expect(approved.integrationKit).toContain(`"accessTokenExpiresAt": "${expiresAt}"`);
    expect(approved.emailDelivery.status).toBe("skipped");
    expect(approved.docs.onboardingUrl).toBe("https://upload.example.com/");

    const listResponse = await app.inject({
      method: "GET",
      url: "/v1/onboarding-requests?status=APPROVED",
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(1);

    await app.close();
  });

  it("deletes onboarding requests and revokes the approved token family when present", async () => {
    const app = await buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Delete Request",
        serviceSlug: "delete-request",
        ownerName: "Delete Owner",
        ownerEmail: "delete@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 30,
        refreshTokenTtlDays: 180,
        defaultFolderPath: "delete-request/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    const requestId = createResponse.json().id as string;
    const approveResponse = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${requestId}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        reviewNotes: "Approve before delete."
      }
    });

    expect(approveResponse.statusCode).toBe(200);
    const approved = approveResponse.json();

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/v1/onboarding-requests/${requestId}`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({
      id: requestId,
      deleted: true,
      revokedTokenFamily: true
    });

    const requestDetails = await app.inject({
      method: "GET",
      url: `/v1/onboarding-requests/${requestId}`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(requestDetails.statusCode).toBe(404);

    const refreshAfterDelete = await app.inject({
      method: "POST",
      url: "/v1/tokens/refresh",
      payload: {
        refreshToken: approved.refreshToken
      }
    });

    expect(refreshAfterDelete.statusCode).toBe(401);

    await app.close();
  });

  it("issues refreshable onboarding credentials and refreshes them via /v1/tokens/refresh", async () => {
    const app = await buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "LMS Media",
        serviceSlug: "lms",
        ownerName: "Nguyen Van D",
        ownerEmail: "admin@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 30,
        refreshTokenTtlDays: 180,
        notifyBeforeDays: 10,
        defaultFolderPath: "lms/submissions",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: true
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const requestId = createResponse.json().id as string;

    const approveResponse = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${requestId}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token",
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      },
      payload: {
        purpose: "media",
        reviewNotes: "Refreshable flow approved."
      }
    });

    expect(approveResponse.statusCode).toBe(200);
    const approved = approveResponse.json();
    expect(approved.tokenMode).toBe("REFRESHABLE");
    expect(approved.accessToken).toContain("upl_");
    expect(approved.refreshToken).toContain("upr_");
    expect(approved.request.approvedRefreshTokenName).toBe("lms-prod-media-refresh");
    expect(approved.accessTokenTtlDays).toBe(30);
    expect(approved.refreshTokenTtlDays).toBe(180);

    const refreshResponse = await app.inject({
      method: "POST",
      url: "/v1/tokens/refresh",
      payload: {
        refreshToken: approved.refreshToken
      }
    });

    expect(refreshResponse.statusCode).toBe(200);
    const refreshed = refreshResponse.json();
    expect(refreshed.mode).toBe("REFRESHABLE");
    expect(refreshed.accessToken).toContain("upl_");
    expect(refreshed.refreshToken).toContain("upr_");
    expect(refreshed.accessToken).not.toBe(approved.accessToken);
    expect(refreshed.refreshToken).not.toBe(approved.refreshToken);

    const secondRefreshWithOldToken = await app.inject({
      method: "POST",
      url: "/v1/tokens/refresh",
      payload: {
        refreshToken: approved.refreshToken
      }
    });

    expect(secondRefreshWithOldToken.statusCode).toBe(401);

    const requestDetails = await app.inject({
      method: "GET",
      url: `/v1/onboarding-requests/${requestId}`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(requestDetails.statusCode).toBe(200);
    expect(requestDetails.json().approvedRefreshTokenName).toBe("lms-prod-media-refresh");
    expect(requestDetails.json().approvedRefreshTokenExpiresAt).toBe(refreshed.refreshTokenExpiresAt);

    await app.close();
  });

  it("rejects manual rotate for REFRESHABLE tokens", async () => {
    const app = await buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Rotate Guard",
        serviceSlug: "rotate-guard",
        ownerName: "Owner Rotate",
        ownerEmail: "rotate@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 30,
        refreshTokenTtlDays: 180,
        defaultFolderPath: "rotate-guard/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    const approveResponse = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${createResponse.json().id}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        reviewNotes: "Refreshable token for rotate guard."
      }
    });

    const approved = approveResponse.json();
    const rotateResponse = await app.inject({
      method: "POST",
      url: `/v1/tokens/${approved.request.approvedTokenId}/rotate`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        scopes: ["upload:write", "file:read"]
      }
    });

    expect(rotateResponse.statusCode).toBe(400);
    expect(rotateResponse.json().message).toBe("Validation failed");
    expect(rotateResponse.json().issues.formErrors[0]).toContain(
      "Manual rotate is not supported for REFRESHABLE tokens"
    );

    await app.close();
  });

  it("revokes the entire REFRESHABLE token family so the refresh token can no longer mint access tokens", async () => {
    const app = await buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Revoke Family",
        serviceSlug: "revoke-family",
        ownerName: "Owner Revoke",
        ownerEmail: "revoke@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 30,
        refreshTokenTtlDays: 180,
        defaultFolderPath: "revoke-family/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    const approveResponse = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${createResponse.json().id}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        reviewNotes: "Refreshable token for revoke guard."
      }
    });

    const approved = approveResponse.json();
    const revokeResponse = await app.inject({
      method: "DELETE",
      url: `/v1/tokens/${approved.request.approvedTokenId}`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(revokeResponse.statusCode).toBe(200);

    const refreshResponse = await app.inject({
      method: "POST",
      url: "/v1/tokens/refresh",
      payload: {
        refreshToken: approved.refreshToken
      }
    });

    expect(refreshResponse.statusCode).toBe(401);
    expect(refreshResponse.json().message).toBe("Missing or invalid refresh token");

    await app.close();
  });

  it("rejects expiresAt when approving a REFRESHABLE onboarding request", async () => {
    const app = await buildApp();

    const createResponse = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Refreshable Hard Expiry",
        serviceSlug: "refreshable-hard-expiry",
        ownerName: "Owner Expiry",
        ownerEmail: "expiry@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 30,
        refreshTokenTtlDays: 180,
        defaultFolderPath: "expiry/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    const approveResponse = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${createResponse.json().id}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        expiresAt: daysFromNow(30)
      }
    });

    expect(approveResponse.statusCode).toBe(400);
    expect(approveResponse.json().issues.fieldErrors.expiresAt).toContain(
      "expiresAt is not supported when tokenMode is REFRESHABLE"
    );

    await app.close();
  });

  it("syncs refreshed credentials to all approved onboarding requests that share the same token name", async () => {
    const app = await buildApp();

    const firstRequest = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Sync A",
        serviceSlug: "shared-sync",
        ownerName: "Owner A",
        ownerEmail: "sync-a@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 30,
        refreshTokenTtlDays: 180,
        defaultFolderPath: "shared-sync/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    const firstApprove = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${firstRequest.json().id}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        reviewNotes: "First shared sync approval."
      }
    });

    expect(firstApprove.statusCode).toBe(200);

    const secondRequest = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Sync B",
        serviceSlug: "shared-sync",
        ownerName: "Owner B",
        ownerEmail: "sync-b@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 30,
        refreshTokenTtlDays: 180,
        defaultFolderPath: "shared-sync/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    const secondApprove = await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${secondRequest.json().id}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        reviewNotes: "Second shared sync approval."
      }
    });

    expect(secondApprove.statusCode).toBe(200);
    const approved = secondApprove.json();

    const refreshResponse = await app.inject({
      method: "POST",
      url: "/v1/tokens/refresh",
      payload: {
        refreshToken: approved.refreshToken
      }
    });

    expect(refreshResponse.statusCode).toBe(200);
    const refreshed = refreshResponse.json();

    const firstDetails = await app.inject({
      method: "GET",
      url: `/v1/onboarding-requests/${firstRequest.json().id}`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });
    const secondDetails = await app.inject({
      method: "GET",
      url: `/v1/onboarding-requests/${secondRequest.json().id}`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(firstDetails.statusCode).toBe(200);
    expect(secondDetails.statusCode).toBe(200);
    expect(firstDetails.json().approvedTokenExpiresAt).toBe(refreshed.accessTokenExpiresAt);
    expect(secondDetails.json().approvedTokenExpiresAt).toBe(refreshed.accessTokenExpiresAt);
    expect(firstDetails.json().approvedRefreshTokenExpiresAt).toBe(refreshed.refreshTokenExpiresAt);
    expect(secondDetails.json().approvedRefreshTokenExpiresAt).toBe(refreshed.refreshTokenExpiresAt);

    await app.close();
  });

  it("finds onboarding requests that need expiry reminders", async () => {
    const app = await buildApp();

    const staticRequest = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Static Reminder",
        serviceSlug: "static-reminder",
        ownerName: "Owner A",
        ownerEmail: "owner-a@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "STATIC",
        accessTokenTtlDays: 3,
        notifyBeforeDays: 7,
        defaultFolderPath: "static/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${staticRequest.json().id}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        accessTokenTtlDays: 3,
        notifyBeforeDays: 7
      }
    });

    const refreshableRequest = await app.inject({
      method: "POST",
      url: "/v1/onboarding-requests",
      payload: {
        appName: "Refresh Reminder",
        serviceSlug: "refresh-reminder",
        ownerName: "Owner B",
        ownerEmail: "owner-b@example.com",
        environment: "prod",
        integrationKind: "backend",
        requestedScopes: ["upload:write", "file:read"],
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 2,
        refreshTokenTtlDays: 5,
        notifyBeforeDays: 7,
        defaultFolderPath: "refresh/files",
        defaultVisibility: "PRIVATE",
        usePresignedUpload: false
      }
    });

    await app.inject({
      method: "POST",
      url: `/v1/onboarding-requests/${refreshableRequest.json().id}/approve`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        tokenMode: "REFRESHABLE",
        accessTokenTtlDays: 2,
        refreshTokenTtlDays: 5,
        notifyBeforeDays: 7
      }
    });

    const reminders = await onboardingService.listRequestsNeedingExpiryReminder(new Date());

    expect(reminders).toHaveLength(2);
    expect(reminders.some((item) => item.reminderType === "ACCESS")).toBe(true);
    expect(reminders.some((item) => item.reminderType === "REFRESH")).toBe(true);

    await app.close();
  });

  it("uploads an image and returns a preview URL", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(app, ["upload:write", "file:read"], "media-service");

    const multipart = createMultipartPayload();

    const uploadResponse = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...multipart.headers,
        authorization: `Bearer ${apiToken}`
      },
      payload: multipart.payload
    });

    expect(uploadResponse.statusCode).toBe(201);
    const uploaded = uploadResponse.json();
    expect(uploaded.isImage).toBe(true);
    expect(uploaded.variants.some((variant: { kind: string }) => variant.kind === "PREVIEW")).toBe(true);
    expect(uploaded.variants.some((variant: { kind: string }) => variant.kind === "COMPRESSED")).toBe(true);

    const previewResponse = await app.inject({
      method: "GET",
      url: `/v1/files/${uploaded.id}/preview-url`,
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });

    expect(previewResponse.statusCode).toBe(200);
    const preview = previewResponse.json();
    expect(preview.variant).toBe("PREVIEW");
    expect(preview.url).toContain("https://mock-s3.local/preview/");

    await app.close();
  });

  it("returns stable public URLs for PUBLIC files", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(app, ["upload:write", "file:read"], "media-service");

    const multipart = createMultipartPayload("PUBLIC");
    const uploadResponse = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...multipart.headers,
        authorization: `Bearer ${apiToken}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      },
      payload: multipart.payload
    });

    expect(uploadResponse.statusCode).toBe(201);
    const uploaded = uploadResponse.json();
    expect(uploaded.visibility).toBe("PUBLIC");

    const previewResponse = await app.inject({
      method: "GET",
      url: `/v1/files/${uploaded.id}/preview-url`,
      headers: {
        authorization: `Bearer ${apiToken}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      }
    });

    expect(previewResponse.statusCode).toBe(200);
    const preview = previewResponse.json();
    expect(preview.url).toBe(`https://upload.example.com/public/files/${uploaded.id}/preview`);
    expect(preview.accessMode).toBe("PUBLIC");

    const publicResponse = await app.inject({
      method: "GET",
      url: `/public/files/${uploaded.id}/preview`
    });

    expect(publicResponse.statusCode).toBe(302);
    expect(publicResponse.headers.location).toContain("https://mock-s3.local/preview/");

    await app.close();
  });

  it("lists files by logical folder and exposes subfolders", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(app, ["upload:write", "file:read"], "media-service");
    const uploadAMultipart = createMultipartPayload("PRIVATE", {
      folder: "docs/invoices",
      filename: "invoice-a.png"
    });

    const uploadA = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...uploadAMultipart.headers,
        authorization: `Bearer ${apiToken}`
      },
      payload: uploadAMultipart.payload
    });

    const uploadBMultipart = createMultipartPayload("PRIVATE", {
      folder: "docs/invoices/approved",
      filename: "invoice-b.png"
    });
    const uploadB = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...uploadBMultipart.headers,
        authorization: `Bearer ${apiToken}`
      },
      payload: uploadBMultipart.payload
    });

    expect(uploadA.statusCode).toBe(201);
    expect(uploadB.statusCode).toBe(201);

    const browseResponse = await app.inject({
      method: "GET",
      url: "/v1/files?folderPath=docs/invoices",
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });

    expect(browseResponse.statusCode).toBe(200);
    const body = browseResponse.json();
    expect(body.folderPath).toBe("docs/invoices");
    expect(body.files).toHaveLength(1);
    expect(body.files[0].folderPath).toBe("docs/invoices");
    expect(body.folders).toEqual([
      {
        name: "approved",
        path: "docs/invoices/approved",
        fileCount: 1
      }
    ]);

    await app.close();
  });

  it("moves and renames a file logically without changing the storage object key", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(app, ["upload:write", "file:read"], "media-service");
    const multipart = createMultipartPayload("PRIVATE", {
      folder: "drafts",
      filename: "draft-contract.png"
    });

    const uploadResponse = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...multipart.headers,
        authorization: `Bearer ${apiToken}`
      },
      payload: multipart.payload
    });

    expect(uploadResponse.statusCode).toBe(201);
    const uploaded = uploadResponse.json();

    const moveResponse = await app.inject({
      method: "POST",
      url: `/v1/files/${uploaded.id}/move`,
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        folderPath: "contracts/final"
      }
    });

    expect(moveResponse.statusCode).toBe(200);
    expect(moveResponse.json().folderPath).toBe("contracts/final");
    expect(moveResponse.json().objectKey).toBe(uploaded.objectKey);

    const renameResponse = await app.inject({
      method: "POST",
      url: `/v1/files/${uploaded.id}/rename`,
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        originalFilename: "contract-final.png"
      }
    });

    expect(renameResponse.statusCode).toBe(200);
    expect(renameResponse.json().originalFilename).toBe("contract-final.png");
    expect(renameResponse.json().objectKey).toBe(uploaded.objectKey);

    await app.close();
  });

  it("applies folder policy for shared folder access", async () => {
    const app = await buildApp();
    const ownerToken = await createScopedToken(app, ["upload:write", "file:read"], "hr-service");
    const sharedToken = await createScopedToken(app, ["upload:write", "file:read"], "hr-portal");

    const policyResponse = await app.inject({
      method: "PUT",
      url: "/v1/folder-policies",
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        folderPath: "shared/hr",
        readServiceNames: ["hr-portal"],
        manageServiceNames: ["hr-service", "hr-portal"]
      }
    });

    expect(policyResponse.statusCode).toBe(200);

    const multipart = createMultipartPayload("PRIVATE", {
      folder: "shared/hr",
      filename: "employee-card.png",
      sourceService: "hr-service"
    });
    const uploadResponse = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...multipart.headers,
        authorization: `Bearer ${ownerToken}`
      },
      payload: multipart.payload
    });

    expect(uploadResponse.statusCode).toBe(201);
    const uploaded = uploadResponse.json();

    const readResponse = await app.inject({
      method: "GET",
      url: `/v1/files/${uploaded.id}/preview-url`,
      headers: {
        authorization: `Bearer ${sharedToken}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      }
    });

    expect(readResponse.statusCode).toBe(200);

    const moveResponse = await app.inject({
      method: "POST",
      url: `/v1/files/${uploaded.id}/move`,
      headers: {
        authorization: `Bearer ${sharedToken}`
      },
      payload: {
        folderPath: "shared/hr/archive"
      }
    });

    expect(moveResponse.statusCode).toBe(200);
    expect(moveResponse.json().folderPath).toBe("shared/hr/archive");

    await app.close();
  });

  it("creates and deletes folder policies", async () => {
    const app = await buildApp();

    const createResponse = await app.inject({
      method: "PUT",
      url: "/v1/folder-policies",
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        folderPath: "shared/legal",
        readServiceNames: ["legal-portal"],
        manageServiceNames: ["legal-service"]
      }
    });

    expect(createResponse.statusCode).toBe(200);
    const created = createResponse.json();

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/v1/folder-policies/${created.id}`,
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({
      deleted: true,
      id: created.id
    });

    const listResponse = await app.inject({
      method: "GET",
      url: "/v1/folder-policies",
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      }
    });

    expect(listResponse.statusCode).toBe(200);
    expect(listResponse.json()).toHaveLength(0);

    await app.close();
  });

  it("supports tags, trash, restore, and bulk operations in the file manager", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(app, ["upload:write", "file:read", "file:delete"], "media-service");

    const firstMultipart = createMultipartPayload("PRIVATE", {
      folder: "bulk/review",
      filename: "review-a.png"
    });
    const secondMultipart = createMultipartPayload("PRIVATE", {
      folder: "bulk/review",
      filename: "review-b.png"
    });

    const firstUpload = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...firstMultipart.headers,
        authorization: `Bearer ${apiToken}`
      },
      payload: firstMultipart.payload
    });
    const secondUpload = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...secondMultipart.headers,
        authorization: `Bearer ${apiToken}`
      },
      payload: secondMultipart.payload
    });

    const firstFile = firstUpload.json();
    const secondFile = secondUpload.json();

    const tagsResponse = await app.inject({
      method: "POST",
      url: "/v1/files/bulk/tags",
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        ids: [firstFile.id, secondFile.id],
        tags: ["review", "approved"]
      }
    });

    expect(tagsResponse.statusCode).toBe(200);
    expect(tagsResponse.json().processedCount).toBe(2);

    const browseTagged = await app.inject({
      method: "GET",
      url: "/v1/files?folderPath=bulk/review&tag=approved",
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });

    expect(browseTagged.statusCode).toBe(200);
    expect(browseTagged.json().files).toHaveLength(2);

    const sortedPaged = await app.inject({
      method: "GET",
      url: "/v1/files?folderPath=bulk/review&tag=approved&metadataKey=image.width&metadataValue=1&sortBy=originalFilename&sortOrder=asc&page=1&pageSize=1",
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });

    expect(sortedPaged.statusCode).toBe(200);
    expect(sortedPaged.json().totalFileCount).toBe(2);
    expect(sortedPaged.json().fileCount).toBe(1);
    expect(sortedPaged.json().page).toBe(1);
    expect(sortedPaged.json().totalPages).toBe(2);
    expect(sortedPaged.json().files[0].originalFilename).toBe("review-a.png");

    const bulkTrash = await app.inject({
      method: "POST",
      url: "/v1/files/bulk/trash",
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        ids: [firstFile.id]
      }
    });

    expect(bulkTrash.statusCode).toBe(200);
    expect(bulkTrash.json().processedCount).toBe(1);

    const normalBrowse = await app.inject({
      method: "GET",
      url: "/v1/files?folderPath=bulk/review",
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });
    expect(normalBrowse.json().files).toHaveLength(1);

    const deletedBrowse = await app.inject({
      method: "GET",
      url: "/v1/files?folderPath=bulk/review&onlyDeleted=true",
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });
    expect(deletedBrowse.json().files).toHaveLength(1);

    const restoreResponse = await app.inject({
      method: "POST",
      url: "/v1/files/bulk/restore",
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        ids: [firstFile.id]
      }
    });

    expect(restoreResponse.statusCode).toBe(200);
    expect(restoreResponse.json().processedCount).toBe(1);

    const bulkMove = await app.inject({
      method: "POST",
      url: "/v1/files/bulk/move",
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        ids: [firstFile.id, secondFile.id],
        folderPath: "bulk/archive"
      }
    });

    expect(bulkMove.statusCode).toBe(200);
    expect(bulkMove.json().processedCount).toBe(2);

    const archiveBrowse = await app.inject({
      method: "GET",
      url: "/v1/files?folderPath=bulk/archive&tag=review",
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });
    expect(archiveBrowse.json().files).toHaveLength(2);

    await app.close();
  });

  it("purges expired trash according to retention policy", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(app, ["upload:write", "file:read", "file:delete"], "media-service");
    const multipart = createMultipartPayload("PRIVATE", {
      folder: "trash/expired",
      filename: "old-trash.png"
    });

    const uploadResponse = await app.inject({
      method: "POST",
      url: "/v1/files/upload",
      headers: {
        ...multipart.headers,
        authorization: `Bearer ${apiToken}`
      },
      payload: multipart.payload
    });

    expect(uploadResponse.statusCode).toBe(201);
    const uploaded = uploadResponse.json();

    const trashResponse = await app.inject({
      method: "POST",
      url: `/v1/files/${uploaded.id}/trash`,
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {}
    });

    expect(trashResponse.statusCode).toBe(200);
    const trashed = state.files.find((file) => file.id === uploaded.id);
    expect(trashed).toBeDefined();
    trashed!.deletedAt = new Date("2020-01-01T00:00:00.000Z");

    const purgeResponse = await app.inject({
      method: "POST",
      url: "/v1/files/trash/purge",
      headers: {
        authorization: "Bearer bootstrap-admin-token"
      },
      payload: {
        retentionDays: 30,
        batchSize: 10
      }
    });

    expect(purgeResponse.statusCode).toBe(200);
    expect(purgeResponse.json().processedCount).toBe(1);
    expect(purgeResponse.json().deletedIds).toEqual([uploaded.id]);
    expect(state.files.find((file) => file.id === uploaded.id)).toBeUndefined();

    await app.close();
  });

  it("restricts INTERNAL files to the owning service", async () => {
    const app = await buildApp();
    const ownerToken = await createScopedToken(app, ["upload:write", "file:read"], "billing-service");
    const otherToken = await createScopedToken(app, ["file:read"], "cms-service");

    const presignResponse = await app.inject({
      method: "POST",
      url: "/v1/files/presign-upload",
      headers: {
        authorization: `Bearer ${ownerToken}`
      },
      payload: {
        filename: "internal-report.pdf",
        contentType: "application/pdf",
        folder: "internal/reports",
        visibility: "INTERNAL"
      }
    });

    const presigned = presignResponse.json();
    state.storedObjects.set(presigned.objectKey, Buffer.from("internal bytes", "utf8"));

    const registerResponse = await app.inject({
      method: "POST",
      url: "/v1/files/register-upload",
      headers: {
        authorization: `Bearer ${ownerToken}`
      },
      payload: {
        objectKey: presigned.objectKey,
        originalFilename: "internal-report.pdf",
        mimeType: "application/pdf",
        checksumSha256: "e4f5d8769e5a9b51a0f620f28d7cc6f3b3fbe6b69ef0b9a01b4ef9fa1f7fe3b4",
        sourceService: "billing-service",
        compressImage: false,
        visibility: "INTERNAL"
      }
    });

    expect(registerResponse.statusCode).toBe(201);
    const registered = registerResponse.json();

    const denied = await app.inject({
      method: "GET",
      url: `/v1/files/${registered.id}/download-url`,
      headers: {
        authorization: `Bearer ${otherToken}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      }
    });

    expect(denied.statusCode).toBe(403);

    const deniedMetadata = await app.inject({
      method: "GET",
      url: `/v1/files/${registered.id}`,
      headers: {
        authorization: `Bearer ${otherToken}`
      }
    });

    expect(deniedMetadata.statusCode).toBe(403);

    const allowed = await app.inject({
      method: "GET",
      url: `/v1/files/${registered.id}/download-url`,
      headers: {
        authorization: `Bearer ${ownerToken}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      }
    });

    expect(allowed.statusCode).toBe(200);
    expect(allowed.json().accessMode).toBe("INTERNAL");

    await app.close();
  });

  it("requires extra scope for SENSITIVE files", async () => {
    const app = await buildApp();
    const ownerToken = await createScopedToken(app, ["upload:write", "file:read"], "ocr-service");
    const sensitiveToken = await createScopedToken(
      app,
      ["upload:write", "file:read", "file:read:sensitive"],
      "ocr-service"
    );

    const presignResponse = await app.inject({
      method: "POST",
      url: "/v1/files/presign-upload",
      headers: {
        authorization: `Bearer ${sensitiveToken}`
      },
      payload: {
        filename: "passport.png",
        contentType: "image/png",
        folder: "sensitive/passports",
        visibility: "SENSITIVE"
      }
    });

    const presigned = presignResponse.json();
    state.storedObjects.set(presigned.objectKey, tinyPngBuffer);

    const registerResponse = await app.inject({
      method: "POST",
      url: "/v1/files/register-upload",
      headers: {
        authorization: `Bearer ${sensitiveToken}`
      },
      payload: {
        objectKey: presigned.objectKey,
        originalFilename: "passport.png",
        mimeType: "image/png",
        checksumSha256: "b62d0a3a2fd8f70eccefd5c3f2f9f6a8f2da7c72f8d09fe8bb7aa4df1a3e6a89",
        sourceService: "ocr-service",
        compressImage: false,
        visibility: "SENSITIVE"
      }
    });

    expect(registerResponse.statusCode).toBe(201);
    const registered = registerResponse.json();

    const denied = await app.inject({
      method: "GET",
      url: `/v1/files/${registered.id}/preview-url`,
      headers: {
        authorization: `Bearer ${ownerToken}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      }
    });

    expect(denied.statusCode).toBe(403);

    const allowed = await app.inject({
      method: "GET",
      url: `/v1/files/${registered.id}/preview-url`,
      headers: {
        authorization: `Bearer ${sensitiveToken}`,
        host: "upload.example.com",
        "x-forwarded-proto": "https"
      }
    });

    expect(allowed.statusCode).toBe(200);
    expect(allowed.json().accessMode).toBe("SENSITIVE");

    await app.close();
  });

  it("creates a presigned upload URL, registers the uploaded object, and deletes it", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(
      app,
      ["upload:write", "file:read", "file:delete"],
      "billing-service"
    );

    const presignResponse = await app.inject({
      method: "POST",
      url: "/v1/files/presign-upload",
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        filename: "invoice-2026-04.pdf",
        contentType: "application/pdf",
        folder: "docs/invoices"
      }
    });

    expect(presignResponse.statusCode).toBe(201);
    const presigned = presignResponse.json();
    expect(presigned.objectKey).toContain("docs/invoices/");
    expect(presigned.uploadUrl).toContain("https://mock-s3.local/upload/");

    state.storedObjects.set(presigned.objectKey, Buffer.from("fake pdf bytes", "utf8"));

    const registerResponse = await app.inject({
      method: "POST",
      url: "/v1/files/register-upload",
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        objectKey: presigned.objectKey,
        originalFilename: "invoice-2026-04.pdf",
        mimeType: "application/pdf",
        checksumSha256: "e4f5d8769e5a9b51a0f620f28d7cc6f3b3fbe6b69ef0b9a01b4ef9fa1f7fe3b4",
        sourceService: "billing-service",
        compressImage: false
      }
    });

    expect(registerResponse.statusCode).toBe(201);
    const registered = registerResponse.json();
    expect(registered.objectKey).toBe(presigned.objectKey);
    expect(registered.isImage).toBe(false);
    expect(registered.status).toBe("READY");

    const deleteResponse = await app.inject({
      method: "DELETE",
      url: `/v1/files/${registered.id}`,
      headers: {
        authorization: `Bearer ${apiToken}`
      }
    });

    expect(deleteResponse.statusCode).toBe(200);
    expect(deleteResponse.json()).toEqual({
      deleted: true,
      id: registered.id
    });
    expect(state.files).toHaveLength(0);
    expect(state.storedObjects.has(presigned.objectKey)).toBe(false);

    await app.close();
  });

  it("returns 404 when the uploaded object cannot be resolved during register-upload", async () => {
    const app = await buildApp();
    const apiToken = await createScopedToken(app, ["upload:write"], "missing-object-service");

    vi.mocked(storageService.headObject).mockRejectedValue({
      name: "NotFound",
      message: "UnknownError",
      $metadata: {
        httpStatusCode: 404
      }
    });

    const registerResponse = await app.inject({
      method: "POST",
      url: "/v1/files/register-upload",
      headers: {
        authorization: `Bearer ${apiToken}`
      },
      payload: {
        objectKey: "docs/missing-object.pdf",
        originalFilename: "missing-object.pdf",
        mimeType: "application/pdf",
        checksumSha256: "e4f5d8769e5a9b51a0f620f28d7cc6f3b3fbe6b69ef0b9a01b4ef9fa1f7fe3b4",
        sourceService: "missing-object-service",
        compressImage: false
      }
    });

    expect(registerResponse.statusCode).toBe(404);
    expect(registerResponse.json()).toEqual({
      message: "Uploaded object not found"
    });

    await app.close();
  });
});
