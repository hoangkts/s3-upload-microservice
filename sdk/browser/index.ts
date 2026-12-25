import {
  UploadServiceApiError,
  UploadServiceClient,
  type CreateApiTokenRequest,
  type CreateApiTokenResponse,
  type CreatePresignedUploadRequest,
  type CreatePresignedUploadResponse,
  type DeleteFileParams,
  type DeleteFileResponse,
  type GetFileDetailsParams,
  type GetFileDetailsResponse,
  type GetFileDownloadUrlParams,
  type GetFileDownloadUrlResponse,
  type GetFilePreviewUrlParams,
  type GetFilePreviewUrlResponse,
  type GetHealthResponse,
  type ListApiTokensResponse,
  type RegisterUploadedObjectRequest,
  type RegisterUploadedObjectResponse,
  type RequestOptions,
  type RevokeApiTokenParams,
  type RevokeApiTokenResponse,
  type UploadFileResponse,
  type UploadServiceClientOptions
} from "../typescript/index";

export type {
  CreateApiTokenRequest,
  CreateApiTokenResponse,
  CreatePresignedUploadRequest,
  CreatePresignedUploadResponse,
  DeleteFileParams,
  DeleteFileResponse,
  GetFileDetailsParams,
  GetFileDetailsResponse,
  GetFileDownloadUrlParams,
  GetFileDownloadUrlResponse,
  GetFilePreviewUrlParams,
  GetFilePreviewUrlResponse,
  GetHealthResponse,
  ListApiTokensResponse,
  RegisterUploadedObjectRequest,
  RegisterUploadedObjectResponse,
  RequestOptions,
  RevokeApiTokenParams,
  RevokeApiTokenResponse,
  UploadFileResponse,
  UploadServiceClientOptions
} from "../typescript/index";

export interface BrowserClientOptions extends UploadServiceClientOptions {}

export interface BrowserUploadOptions extends RequestOptions {
  folder?: string;
  sourceService?: string;
  compressImage?: boolean;
  filename?: string;
  contentType?: string;
  tags?: string[];
  visibility?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE";
}

export interface BrowserPresignedUploadOptions extends RequestOptions {
  folder?: string;
  sourceService?: string;
  compressImage?: boolean;
  filename?: string;
  contentType?: string;
  checksumSha256?: string;
  tags?: string[];
  visibility?: "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE";
  registerRetryCount?: number;
  registerRetryDelayMs?: number;
}

export interface BrowserUploadResult {
  file: RegisterUploadedObjectResponse;
  presigned: CreatePresignedUploadResponse;
  checksumSha256: string;
}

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

export class UploadServiceBrowserClient {
  readonly api: UploadServiceClient;
  private readonly fetchImpl: typeof fetch;

  constructor(options: BrowserClientOptions) {
    this.api = new UploadServiceClient(options);
    const resolvedFetch = options.fetch ?? globalThis.fetch;
    this.fetchImpl = resolvedFetch.bind(globalThis);
  }

  private async wrap<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      throw normalizeBrowserError(error);
    }
  }

  async getHealth(options: RequestOptions = {}): Promise<GetHealthResponse> {
    return this.wrap(() => this.api.getHealth(options));
  }

  async createApiToken(body: CreateApiTokenRequest, options: RequestOptions = {}): Promise<CreateApiTokenResponse> {
    return this.wrap(() => this.api.createApiToken(body, options));
  }

  async listApiTokens(options: RequestOptions = {}): Promise<ListApiTokensResponse> {
    return this.wrap(() => this.api.listApiTokens(options));
  }

  async revokeApiToken(
    params: RevokeApiTokenParams,
    options: RequestOptions = {}
  ): Promise<RevokeApiTokenResponse> {
    return this.wrap(() => this.api.revokeApiToken(params, options));
  }

  async getFileDetails(
    params: GetFileDetailsParams,
    options: RequestOptions = {}
  ): Promise<GetFileDetailsResponse> {
    return this.wrap(() => this.api.getFileDetails(params, options));
  }

  async getFilePreviewUrl(
    params: GetFilePreviewUrlParams,
    options: RequestOptions = {}
  ): Promise<GetFilePreviewUrlResponse> {
    return this.wrap(() => this.api.getFilePreviewUrl(params, options));
  }

  async getFileDownloadUrl(
    params: GetFileDownloadUrlParams,
    options: RequestOptions = {}
  ): Promise<GetFileDownloadUrlResponse> {
    return this.wrap(() => this.api.getFileDownloadUrl(params, options));
  }

  async deleteFile(params: DeleteFileParams, options: RequestOptions = {}): Promise<DeleteFileResponse> {
    return this.wrap(() => this.api.deleteFile(params, options));
  }

  async createPresignedUpload(
    body: CreatePresignedUploadRequest,
    options: RequestOptions = {}
  ): Promise<CreatePresignedUploadResponse> {
    return this.wrap(() => this.api.createPresignedUpload(body, options));
  }

  async registerUploadedObject(
    body: RegisterUploadedObjectRequest,
    options: RequestOptions = {}
  ): Promise<RegisterUploadedObjectResponse> {
    return this.wrap(() => this.api.registerUploadedObject(body, options));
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

    return this.wrap(() =>
      this.api.uploadFile(formData, {
        headers: options.headers,
        signal: options.signal,
        token: options.token
      })
    );
  }

  async uploadWithPresignedUrl(
    file: Blob | File,
    options: BrowserPresignedUploadOptions = {}
  ): Promise<BrowserUploadResult> {
    const metadata = resolveFileMetadata(file, options.filename, options.contentType);
    const registerRetryCount = options.registerRetryCount ?? 3;
    const registerRetryDelayMs = options.registerRetryDelayMs ?? 350;

    const presigned = await this.createPresignedUpload(
      {
        filename: metadata.filename,
        contentType: metadata.contentType,
        folder: options.folder,
        tags: options.tags,
        visibility: options.visibility
      },
      options
    );

    const uploadHeaders = new Headers();
    if (metadata.contentType) {
      uploadHeaders.set("Content-Type", metadata.contentType);
    }

    const uploadBody = file instanceof Blob ? await file.arrayBuffer() : file;

    const uploadResponse = await this.fetchImpl(presigned.uploadUrl, {
      method: "PUT",
      body: uploadBody,
      headers: uploadHeaders,
      signal: options.signal
    });

    if (!uploadResponse.ok) {
      const text = await uploadResponse.text();
      throw new UploadServiceBrowserError(
        text || `Presigned upload failed with status ${uploadResponse.status}`,
        uploadResponse.status,
        text,
        null
      );
    }

    const checksumSha256 = options.checksumSha256 ?? (await computeSha256Hex(file));
    const registerPayload: RegisterUploadedObjectRequest = {
      objectKey: presigned.objectKey,
      originalFilename: metadata.filename,
      folderPath: options.folder,
      tags: options.tags,
      mimeType: metadata.contentType,
      checksumSha256,
      sourceService: options.sourceService,
      compressImage: options.compressImage ?? false,
      visibility: options.visibility
    };

    const registered = await this.registerWithRetry(registerPayload, options, registerRetryCount, registerRetryDelayMs);

    return {
      file: registered,
      presigned,
      checksumSha256
    };
  }

  private async registerWithRetry(
    body: RegisterUploadedObjectRequest,
    options: RequestOptions,
    retryCount: number,
    retryDelayMs: number
  ): Promise<RegisterUploadedObjectResponse> {
    let attempt = 0;
    let lastError: unknown;

    while (attempt < retryCount) {
      attempt += 1;

      try {
        return await this.registerUploadedObject(body, options);
      } catch (error) {
        lastError = error;
        const normalized = normalizeBrowserError(error);

        if (!shouldRetryRegisterError(normalized) || attempt >= retryCount) {
          throw normalized;
        }

        await sleep(retryDelayMs * attempt);
      }
    }

    throw normalizeBrowserError(lastError);
  }
}

export async function computeSha256Hex(file: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new UploadServiceBrowserError(
      "Web Crypto API is not available in this environment",
      null,
      null,
      null
    );
  }

  const buffer = await file.arrayBuffer();
  const digest = await globalThis.crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function normalizeBrowserError(error: unknown): UploadServiceBrowserError {
  if (error instanceof UploadServiceBrowserError) {
    return error;
  }

  if (error instanceof UploadServiceApiError) {
    return new UploadServiceBrowserError(error.message, error.status, error.body, error);
  }

  if (error instanceof Error) {
    return new UploadServiceBrowserError(error.message, null, null, error);
  }

  return new UploadServiceBrowserError("Unknown upload service error", null, null, error);
}

function resolveFileMetadata(file: Blob | File, filename?: string, contentType?: string) {
  const inferredName =
    filename ??
    (typeof File !== "undefined" && file instanceof File && file.name ? file.name : "upload.bin");
  const inferredType =
    contentType || file.type || "application/octet-stream";

  return {
    filename: inferredName,
    contentType: inferredType
  };
}

function shouldRetryRegisterError(error: UploadServiceBrowserError): boolean {
  return error.status === 404 && error.message === "Uploaded object not found";
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}
