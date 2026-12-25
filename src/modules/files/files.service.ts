import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";

import { FileVariant, Prisma, VariantKind, FileVisibility } from "@prisma/client";
import { extension as mimeExtension, lookup as lookupMimeType } from "mime-types";

import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { storageService } from "../../lib/s3";
import type { AuthContext } from "../../types/fastify";
import { computeSha256FromFile } from "../../utils/checksum";
import { persistMultipartToTemp, removeTempDir } from "../../utils/file-system";
import { buildCompressedVariant, buildPreviewVariant, inspectImage } from "../../utils/image";
import { createObjectKey, isImageMimeType } from "../../utils/object-key";
import { enqueueImageVariantGeneration } from "../../queues/file-processing.queue";
import { processStoredImage } from "./file-processing";

import type { MultipartFile } from "@fastify/multipart";

const prismaUnsafe = prisma as any;

type FileWithVariants = {
  id: string;
  originalFilename: string;
  folderPath: string;
  tags: string[];
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  bucket: string;
  objectKey: string;
  status: string;
  visibility: FileVisibility;
  isImage: boolean;
  sourceService: string | null;
  metadata: Prisma.JsonValue | null;
  compressRequested: boolean;
  perceptualHash: string | null;
  duplicateOfId: string | null;
  uploadedByTokenId: string | null;
  deletedAt: Date | null;
  deletedByTokenId: string | null;
  deletedByService: string | null;
  createdAt: Date;
  updatedAt: Date;
  variants: FileVariant[];
};

type FolderListItem = {
  name: string;
  path: string;
  fileCount: number;
};

type FileSortBy = "createdAt" | "updatedAt" | "originalFilename" | "sizeBytes";
type SortOrder = "asc" | "desc";

type FolderPolicyRecord = {
  id: string;
  folderPath: string;
  readServiceNames: string[];
  manageServiceNames: string[];
  createdAt: Date;
  updatedAt: Date;
};

function normalizeFolderPath(input?: string | null): string {
  return (input ?? "")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/");
}

function resolveMimeType(filename: string, declaredMimeType?: string): string {
  if (declaredMimeType && declaredMimeType !== "application/octet-stream") {
    return declaredMimeType;
  }

  return lookupMimeType(filename) || declaredMimeType || "application/octet-stream";
}

function compareValues(left: number | string, right: number | string): number {
  if (typeof left === "number" && typeof right === "number") {
    return left - right;
  }

  return String(left).localeCompare(String(right), undefined, {
    sensitivity: "base",
    numeric: true
  });
}

function getMetadataCandidates(metadata: Prisma.JsonValue | null, metadataKey?: string): Prisma.JsonValue[] {
  if (metadata === null || metadata === undefined) {
    return [];
  }

  if (!metadataKey) {
    return [metadata];
  }

  const exactPath = metadataKey.split(".").filter(Boolean);
  let current: Prisma.JsonValue | undefined = metadata;

  for (const segment of exactPath) {
    if (!current || Array.isArray(current) || typeof current !== "object" || !(segment in current)) {
      current = undefined;
      break;
    }

    current = (current as Record<string, Prisma.JsonValue>)[segment];
  }

  const matches: Prisma.JsonValue[] = [];
  if (current !== undefined) {
    matches.push(current);
  }

  const stack: Prisma.JsonValue[] = [metadata];
  while (stack.length > 0) {
    const value = stack.pop();

    if (!value || typeof value !== "object") {
      continue;
    }

    if (Array.isArray(value)) {
      stack.push(...value);
      continue;
    }

    for (const [key, child] of Object.entries(value as Record<string, Prisma.JsonValue>)) {
      if (key === metadataKey) {
        matches.push(child);
      }

      stack.push(child);
    }
  }

  return matches;
}

function matchesMetadataFilter(
  metadata: Prisma.JsonValue | null,
  metadataKey?: string,
  metadataValue?: string
): boolean {
  if (!metadataKey && !metadataValue) {
    return true;
  }

  const candidates = getMetadataCandidates(metadata, metadataKey);
  if (candidates.length === 0) {
    return false;
  }

  if (!metadataValue) {
    return true;
  }

  const normalizedValue = metadataValue.trim().toLowerCase();

  return candidates.some((candidate) => JSON.stringify(candidate).toLowerCase().includes(normalizedValue));
}

function serializeFile(file: FileWithVariants) {
  return {
    id: file.id,
    originalFilename: file.originalFilename,
    folderPath: file.folderPath,
    tags: file.tags,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    checksumSha256: file.checksumSha256,
    bucket: file.bucket,
    objectKey: file.objectKey,
    status: file.status,
    visibility: file.visibility,
    isImage: file.isImage,
    sourceService: file.sourceService,
    compressRequested: file.compressRequested,
    perceptualHash: file.perceptualHash,
    duplicateOfId: file.duplicateOfId,
    deletedAt: file.deletedAt?.toISOString() ?? null,
    deletedByService: file.deletedByService,
    metadata: file.metadata,
    createdAt: file.createdAt.toISOString(),
    updatedAt: file.updatedAt.toISOString(),
    variants: file.variants.map((variant) => ({
      id: variant.id,
      kind: variant.kind,
      mimeType: variant.mimeType,
      sizeBytes: variant.sizeBytes,
      bucket: variant.bucket,
      objectKey: variant.objectKey,
      width: variant.width,
      height: variant.height,
      createdAt: variant.createdAt.toISOString()
    }))
  };
}

class FileAccessError extends Error {
  constructor(message: string, readonly statusCode: number) {
    super(message);
  }
}

function toJsonValue(value: Record<string, unknown>): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

function createVariantData(
  fileId: string,
  kind: VariantKind,
  key: string,
  mimeType: string,
  sizeBytes: number,
  width: number | null,
  height: number | null
): Prisma.FileVariantUncheckedCreateInput {
  return {
    fileId,
    kind,
    bucket: env.S3_BUCKET,
    objectKey: key,
    mimeType,
    sizeBytes,
    width,
    height
  };
}

export class FilesService {
  private async sleep(ms: number) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async resolveUploadedObject(key: string) {
    const attempts = [0, 150, 400];
    let lastError: unknown;

    for (let index = 0; index < attempts.length; index += 1) {
      const delayMs = attempts[index]!;
      if (delayMs > 0) {
        await this.sleep(delayMs);
      }

      try {
        const head = await storageService.headObject(key);
        console.info(
          `[register-upload] resolved object key=${key} attempt=${index + 1}/${attempts.length} contentLength=${String(head.ContentLength ?? "unknown")} contentType=${String(head.ContentType ?? "unknown")}`
        );
        return head;
      } catch (error) {
        lastError = error;
        const statusCode =
          typeof error === "object" && error !== null && "$metadata" in error
            ? (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
            : undefined;

        if (statusCode !== 404) {
          console.error(
            `[register-upload] object resolution failed key=${key} attempt=${index + 1}/${attempts.length} status=${String(statusCode ?? "unknown")} error=${error instanceof Error ? error.message : "unknown"}`
          );
          throw error;
        }

        console.warn(
          `[register-upload] object not yet visible key=${key} attempt=${index + 1}/${attempts.length} delayMs=${delayMs}`
        );
      }
    }

    const notFoundError = new FileAccessError("Uploaded object not found", 404);
    if (lastError) {
      (notFoundError as Error & { cause?: unknown }).cause = lastError;
    }
    throw notFoundError;
  }

  private async getApplicableFolderPolicy(folderPath: string): Promise<FolderPolicyRecord | null> {
    const normalized = normalizeFolderPath(folderPath);
    const candidates: string[] = [];
    let current = normalized;

    while (true) {
      candidates.push(current);
      if (!current) {
        break;
      }

      current = current.includes("/") ? current.slice(0, current.lastIndexOf("/")) : "";
    }

    const policies = (await prismaUnsafe.folderPolicy.findMany({
      where: {
        folderPath: {
          in: candidates
        }
      }
    } as never)) as unknown as FolderPolicyRecord[];

    return policies.sort((a, b) => b.folderPath.length - a.folderPath.length)[0] ?? null;
  }

  private async canManageByPolicy(file: FileWithVariants, auth: AuthContext): Promise<boolean> {
    const policy = await this.getApplicableFolderPolicy(file.folderPath);
    if (!policy) {
      return false;
    }

    return policy.manageServiceNames.includes(auth.name);
  }

  private async canReadByPolicy(file: FileWithVariants, auth: AuthContext): Promise<boolean> {
    const policy = await this.getApplicableFolderPolicy(file.folderPath);
    if (!policy) {
      return false;
    }

    return policy.manageServiceNames.includes(auth.name) || policy.readServiceNames.includes(auth.name);
  }

  private isSameOwner(file: FileWithVariants, auth: AuthContext): boolean {
    return Boolean(
      (file.sourceService && file.sourceService === auth.name) ||
        (file.uploadedByTokenId && file.uploadedByTokenId === auth.tokenId)
    );
  }

  private async canRead(file: FileWithVariants, auth: AuthContext): Promise<boolean> {
    if (auth.isBootstrapAdmin) {
      return true;
    }

    if (file.visibility === "PUBLIC") {
      return true;
    }

    const sameOwner = this.isSameOwner(file, auth);
    const policyRead = await this.canReadByPolicy(file, auth);

    if (file.visibility === "PRIVATE") {
      if (policyRead || sameOwner) {
        return true;
      }

      const policy = await this.getApplicableFolderPolicy(file.folderPath);
      return !policy;
    }

    if (!sameOwner && !policyRead) {
      return false;
    }

    if (file.visibility === "SENSITIVE" && !auth.scopes.includes("file:read:sensitive")) {
      return false;
    }

    return true;
  }

  private async assertCanManage(file: FileWithVariants, auth: AuthContext) {
    if (auth.isBootstrapAdmin) {
      return;
    }

    if (this.isSameOwner(file, auth)) {
      return;
    }

    if (await this.canManageByPolicy(file, auth)) {
      return;
    }

    throw new FileAccessError("Forbidden", 403);
  }

  private assertNotDeleted(file: FileWithVariants) {
    if (file.deletedAt) {
      throw new FileAccessError("File is in trash", 409);
    }
  }

  private async assertCanRead(file: FileWithVariants, auth: AuthContext) {
    if (file.deletedAt) {
      throw new FileAccessError("File is in trash", 404);
    }

    if (!(await this.canRead(file, auth))) {
      if (file.visibility === "SENSITIVE" && this.isSameOwner(file, auth)) {
        throw new FileAccessError("Missing sensitive file scope", 403);
      }

      throw new FileAccessError("Forbidden", 403);
    }
  }

  async uploadFromMultipart(input: {
    file: MultipartFile;
    folder?: string;
    tags?: string[];
    compressImage: boolean;
    sourceService?: string;
    visibility: FileVisibility;
    auth: AuthContext;
  }) {
    const tempFile = await persistMultipartToTemp(input.file);

    try {
      const fileStats = await stat(tempFile.path);
      const originalFilename = input.file.filename;
      const mimeType = resolveMimeType(originalFilename, input.file.mimetype);
      const checksumSha256 = await computeSha256FromFile(tempFile.path);
      const isImage = isImageMimeType(mimeType);
      const objectKey = createObjectKey({
        folder: input.folder,
        filename: originalFilename,
        kind: "original",
        forcedExtension: mimeExtension(mimeType) || undefined
      });

      await storageService.uploadBody({
        key: objectKey,
        body: createReadStream(tempFile.path),
        contentType: mimeType,
        contentLength: fileStats.size,
        metadata: {
          sha256: checksumSha256
        }
      });

      const metadata: Record<string, unknown> = {};
      const variants: Prisma.FileVariantUncheckedCreateInput[] = [];

      if (isImage) {
        const imageInfo = await inspectImage(tempFile.path);
        metadata.image = imageInfo;

        const previewVariant = await buildPreviewVariant(tempFile.path);
        const previewKey = createObjectKey({
          folder: input.folder,
          filename: originalFilename,
          kind: "preview",
          forcedExtension: previewVariant.extension
        });
        await storageService.uploadBody({
          key: previewKey,
          body: previewVariant.buffer,
          contentType: previewVariant.mimeType,
          contentLength: previewVariant.sizeBytes
        });
        variants.push(
          createVariantData(
            "",
            "PREVIEW",
            previewKey,
            previewVariant.mimeType,
            previewVariant.sizeBytes,
            previewVariant.width,
            previewVariant.height
          )
        );

        if (input.compressImage) {
          const compressedVariant = await buildCompressedVariant(tempFile.path);
          const compressedKey = createObjectKey({
            folder: input.folder,
            filename: originalFilename,
            kind: "compressed",
            forcedExtension: compressedVariant.extension
          });
          await storageService.uploadBody({
            key: compressedKey,
            body: compressedVariant.buffer,
            contentType: compressedVariant.mimeType,
            contentLength: compressedVariant.sizeBytes
          });
          variants.push(
            createVariantData(
              "",
              "COMPRESSED",
              compressedKey,
              compressedVariant.mimeType,
              compressedVariant.sizeBytes,
              compressedVariant.width,
              compressedVariant.height
            )
          );
        }
      }

      const fileRecord = await prisma.fileAsset.create({
        data: {
          originalFilename,
          folderPath: normalizeFolderPath(input.folder),
          tags: input.tags ?? [],
          mimeType,
          sizeBytes: fileStats.size,
          checksumSha256,
          bucket: env.S3_BUCKET,
          objectKey,
          status: "READY",
          visibility: input.visibility,
          isImage,
          sourceService: input.sourceService ?? input.auth.name,
          metadata: toJsonValue(metadata),
          compressRequested: input.compressImage,
          uploadedByTokenId: input.auth.tokenId,
          variants: {
            create: variants.map((variant) => ({
              kind: variant.kind,
              bucket: variant.bucket,
              objectKey: variant.objectKey,
              mimeType: variant.mimeType,
              sizeBytes: variant.sizeBytes,
              width: variant.width,
              height: variant.height
            }))
          }
        } as never
      }) as unknown as { id: string };

      return this.getFileDetails(fileRecord.id);
    } finally {
      await removeTempDir(tempFile.dir);
    }
  }

  async createPresignedUpload(input: {
    filename: string;
    contentType: string;
    folder?: string;
    tags?: string[];
    visibility: FileVisibility;
  }) {
    const objectKey = createObjectKey({
      folder: input.folder,
      filename: input.filename,
      kind: "original",
      forcedExtension: mimeExtension(input.contentType) || undefined
    });
    const uploadUrl = await storageService.createPresignedUploadUrl(objectKey, input.contentType);

    return {
      objectKey,
      uploadUrl,
      expiresInSeconds: env.PRESIGNED_URL_TTL_SECONDS
    };
  }

  async registerUploadedObject(input: {
    objectKey: string;
    originalFilename: string;
    folderPath?: string;
    tags?: string[];
    mimeType?: string;
    checksumSha256: string;
    sourceService?: string;
    compressImage: boolean;
    visibility: FileVisibility;
    auth: AuthContext;
  }) {
    console.info(
      `[register-upload] starting objectKey=${input.objectKey} filename=${input.originalFilename} sourceService=${input.sourceService ?? input.auth.name} visibility=${input.visibility} compressImage=${String(input.compressImage)}`
    );
    const head = await this.resolveUploadedObject(input.objectKey);
    const mimeType = resolveMimeType(input.originalFilename, input.mimeType || head.ContentType || undefined);
    const sizeBytes = Number(head.ContentLength ?? 0);
    const isImage = isImageMimeType(mimeType);
    const metadata: Record<string, unknown> = {
      registeredVia: "presigned-upload"
    };

    if (isImage) {
      metadata.imageProcessing = "queued-or-inline";
    }

    const file = (await prisma.fileAsset.create({
      data: {
        originalFilename: input.originalFilename,
        folderPath: normalizeFolderPath(input.folderPath),
        tags: input.tags ?? [],
        mimeType,
        sizeBytes,
        checksumSha256: input.checksumSha256,
        bucket: env.S3_BUCKET,
        objectKey: input.objectKey,
        status: isImage ? "PROCESSING" : "READY",
        visibility: input.visibility,
        isImage,
        sourceService: input.sourceService ?? input.auth.name,
        metadata: toJsonValue(metadata),
        compressRequested: input.compressImage,
        uploadedByTokenId: input.auth.tokenId
      },
      include: {
        variants: true
      }
    } as never)) as unknown as FileWithVariants;

    if (isImage) {
      const queued = await enqueueImageVariantGeneration(file.id);
      if (!queued) {
        await processStoredImage(file.id);
      }
    }

    console.info(
      `[register-upload] completed fileId=${file.id} objectKey=${file.objectKey} mimeType=${mimeType} sizeBytes=${sizeBytes} status=${file.status}`
    );

    return this.getFileDetails(file.id);
  }

  async getFileOrThrow(id: string) {
    const file = (await prisma.fileAsset.findUnique({
      where: {
        id
      },
      include: {
        variants: true
      }
    })) as unknown as FileWithVariants | null;

    if (!file) {
      throw new Error("File not found");
    }

    return file;
  }

  async getFileDetails(id: string, auth?: AuthContext) {
    const file = await this.getFileOrThrow(id);
    if (auth) {
      if (!(await this.canRead(file, auth))) {
        if (file.visibility === "SENSITIVE" && this.isSameOwner(file, auth)) {
          throw new FileAccessError("Missing sensitive file scope", 403);
        }

        throw new FileAccessError("Forbidden", 403);
      }
    }

    return serializeFile(file);
  }

  async listFiles(input: {
    folderPath?: string;
    search?: string;
    metadataKey?: string;
    metadataValue?: string;
    tags?: string[];
    includeDeleted?: boolean;
    onlyDeleted?: boolean;
    includeNested?: boolean;
    sortBy: FileSortBy;
    sortOrder: SortOrder;
    page: number;
    pageSize: number;
    auth: AuthContext;
  }) {
    const folderPath = normalizeFolderPath(input.folderPath);
    const allFiles = (await prisma.fileAsset.findMany({
      where: {
        folderPath: folderPath
          ? {
              startsWith: `${folderPath}`
            }
          : undefined
      },
      include: {
        variants: true
      },
      orderBy: [{ folderPath: "asc" }, { createdAt: "desc" }]
    } as never)) as unknown as FileWithVariants[];

    const accessibleFlags = await Promise.all(
      allFiles.map(async (file) => ({
        file,
        canRead: await this.canRead(file, input.auth)
      }))
    );
    const accessibleFiles = accessibleFlags.filter((entry) => entry.canRead).map((entry) => entry.file);

    const deletedFiltered = accessibleFiles.filter((file) => {
      if (input.onlyDeleted) {
        return Boolean(file.deletedAt);
      }

      if (input.includeDeleted) {
        return true;
      }

      return !file.deletedAt;
    });

    const tagFiltered =
      input.tags && input.tags.length > 0
        ? deletedFiltered.filter((file) => input.tags!.every((tag) => file.tags.includes(tag)))
        : deletedFiltered;

    const filteredBySearch = input.search
      ? tagFiltered.filter((file) => {
          const query = input.search!.trim().toLowerCase();
          const metadataText = JSON.stringify(file.metadata ?? {}).toLowerCase();
          return (
            file.originalFilename.toLowerCase().includes(query) ||
            file.tags.some((tag) => tag.toLowerCase().includes(query)) ||
            metadataText.includes(query)
          );
        })
      : tagFiltered;

    const metadataFiltered = filteredBySearch.filter((file) =>
      matchesMetadataFilter(file.metadata, input.metadataKey, input.metadataValue)
    );

    const folderScopedFiles = metadataFiltered.filter((file) => {
      if (input.includeNested) {
        return folderPath ? file.folderPath === folderPath || file.folderPath.startsWith(`${folderPath}/`) : true;
      }

      return normalizeFolderPath(file.folderPath) === folderPath;
    });

    const sortedFiles = folderScopedFiles.sort((left, right) => {
      const direction = input.sortOrder === "asc" ? 1 : -1;

      switch (input.sortBy) {
        case "updatedAt":
          return direction * compareValues(left.updatedAt.getTime(), right.updatedAt.getTime());
        case "originalFilename":
          return direction * compareValues(left.originalFilename, right.originalFilename);
        case "sizeBytes":
          return direction * compareValues(left.sizeBytes, right.sizeBytes);
        case "createdAt":
        default:
          return direction * compareValues(left.createdAt.getTime(), right.createdAt.getTime());
      }
    });

    const totalFileCount = sortedFiles.length;
    const totalPages = totalFileCount === 0 ? 0 : Math.ceil(totalFileCount / input.pageSize);
    const offset = (input.page - 1) * input.pageSize;
    const files = sortedFiles.slice(offset, offset + input.pageSize);

    const folderMap = new Map<string, FolderListItem>();
    const prefix = folderPath ? `${folderPath}/` : "";

    for (const file of metadataFiltered) {
      if (!input.includeNested && normalizeFolderPath(file.folderPath) === folderPath) {
        continue;
      }

      if (folderPath) {
        if (file.folderPath !== folderPath && !file.folderPath.startsWith(`${folderPath}/`)) {
          continue;
        }
      }

      if (!file.folderPath || file.folderPath === folderPath) {
        continue;
      }

      const relative = prefix ? file.folderPath.slice(prefix.length) : file.folderPath;
      const [childName] = relative.split("/");
      if (!childName) {
        continue;
      }

      const childPath = prefix ? `${folderPath}/${childName}` : childName;
      const current = folderMap.get(childPath) ?? {
        name: childName,
        path: childPath,
        fileCount: 0
      };

      if (normalizeFolderPath(file.folderPath) === childPath) {
        current.fileCount += 1;
      }

      folderMap.set(childPath, current);
    }

    return {
      folderPath,
      page: input.page,
      pageSize: input.pageSize,
      totalPages,
      totalFileCount,
      sortBy: input.sortBy,
      sortOrder: input.sortOrder,
      folders: Array.from(folderMap.values()).sort((a, b) => a.path.localeCompare(b.path)),
      files: files.map((file) => serializeFile(file))
    };
  }

  async moveFile(id: string, folderPath: string, auth: AuthContext) {
    const file = await this.getFileOrThrow(id);
    await this.assertCanManage(file, auth);
    this.assertNotDeleted(file);

    const updated = (await prisma.fileAsset.update({
      where: {
        id
      },
      data: {
        folderPath: normalizeFolderPath(folderPath)
      },
      include: {
        variants: true
      }
    } as never)) as unknown as FileWithVariants;

    return serializeFile(updated);
  }

  async renameFile(id: string, originalFilename: string, auth: AuthContext) {
    const file = await this.getFileOrThrow(id);
    await this.assertCanManage(file, auth);
    this.assertNotDeleted(file);

    const updated = (await prisma.fileAsset.update({
      where: {
        id
      },
      data: {
        originalFilename: originalFilename.trim()
      },
      include: {
        variants: true
      }
    } as never)) as unknown as FileWithVariants;

    return serializeFile(updated);
  }

  async listFolders(input: { folderPath?: string; auth: AuthContext }) {
    const result = await this.listFiles({
      folderPath: input.folderPath,
      sortBy: "createdAt",
      sortOrder: "desc",
      page: 1,
      pageSize: 1,
      includeNested: false,
      auth: input.auth
    });

    return {
      folderPath: result.folderPath,
      folders: result.folders
    };
  }

  async getFolderSummary(input: {
    folderPath?: string;
    search?: string;
    metadataKey?: string;
    metadataValue?: string;
    tags?: string[];
    includeDeleted?: boolean;
    onlyDeleted?: boolean;
    includeNested?: boolean;
    sortBy: FileSortBy;
    sortOrder: SortOrder;
    page: number;
    pageSize: number;
    auth: AuthContext;
  }) {
    const result = await this.listFiles({
      folderPath: input.folderPath,
      search: input.search,
      metadataKey: input.metadataKey,
      metadataValue: input.metadataValue,
      tags: input.tags,
      includeDeleted: input.includeDeleted,
      onlyDeleted: input.onlyDeleted,
      includeNested: input.includeNested,
      sortBy: input.sortBy,
      sortOrder: input.sortOrder,
      page: input.page,
      pageSize: input.pageSize,
      auth: input.auth
    });

    return {
      folderPath: result.folderPath,
      folderCount: result.folders.length,
      fileCount: result.files.length,
      totalFileCount: result.totalFileCount,
      page: result.page,
      pageSize: result.pageSize,
      totalPages: result.totalPages,
      sortBy: result.sortBy,
      sortOrder: result.sortOrder,
      folders: result.folders,
      files: result.files
    };
  }

  async getPreviewUrl(id: string, auth: AuthContext, baseUrl: string) {
    const file = await this.getFileOrThrow(id);
    await this.assertCanRead(file, auth);
    const previewVariant = file.variants.find((variant) => variant.kind === "PREVIEW");
    const key = previewVariant?.objectKey ?? file.objectKey;

    if (file.visibility === "PUBLIC") {
      return {
        url: `${baseUrl}/public/files/${file.id}/preview`,
        expiresInSeconds: 0,
        variant: previewVariant?.kind ?? "ORIGINAL",
        accessMode: file.visibility
      };
    }

    return {
      url: await storageService.createSignedInlineUrl(key),
      expiresInSeconds: env.PRESIGNED_URL_TTL_SECONDS,
      variant: previewVariant?.kind ?? "ORIGINAL",
      accessMode: file.visibility
    };
  }

  async getDownloadUrl(id: string, auth: AuthContext, baseUrl: string) {
    const file = await this.getFileOrThrow(id);
    await this.assertCanRead(file, auth);

    if (file.visibility === "PUBLIC") {
      return {
        url: `${baseUrl}/public/files/${file.id}/download`,
        expiresInSeconds: 0,
        accessMode: file.visibility
      };
    }

    return {
      url: await storageService.createSignedGetUrl(file.objectKey, file.originalFilename),
      expiresInSeconds: env.PRESIGNED_URL_TTL_SECONDS,
      accessMode: file.visibility
    };
  }

  async getPublicPreviewRedirectUrl(id: string) {
    const file = await this.getFileOrThrow(id);
    if (file.visibility !== "PUBLIC" || file.deletedAt) {
      throw new FileAccessError("File is not public", 404);
    }

    const previewVariant = file.variants.find((variant) => variant.kind === "PREVIEW");
    return storageService.createSignedInlineUrl(previewVariant?.objectKey ?? file.objectKey);
  }

  async getPublicDownloadRedirectUrl(id: string) {
    const file = await this.getFileOrThrow(id);
    if (file.visibility !== "PUBLIC" || file.deletedAt) {
      throw new FileAccessError("File is not public", 404);
    }

    return storageService.createSignedGetUrl(file.objectKey, file.originalFilename);
  }

  async updateTags(id: string, tags: string[], auth: AuthContext) {
    const file = await this.getFileOrThrow(id);
    await this.assertCanManage(file, auth);
    this.assertNotDeleted(file);

    const updated = (await prisma.fileAsset.update({
      where: {
        id
      },
      data: {
        tags
      },
      include: {
        variants: true
      }
    } as never)) as unknown as FileWithVariants;

    return serializeFile(updated);
  }

  async trashFile(id: string, auth: AuthContext) {
    const file = await this.getFileOrThrow(id);
    await this.assertCanManage(file, auth);

    const updated = (await prisma.fileAsset.update({
      where: {
        id
      },
      data: {
        deletedAt: new Date(),
        deletedByTokenId: auth.tokenId,
        deletedByService: auth.name
      },
      include: {
        variants: true
      }
    } as never)) as unknown as FileWithVariants;

    return serializeFile(updated);
  }

  async restoreFile(id: string, auth: AuthContext) {
    const file = await this.getFileOrThrow(id);
    await this.assertCanManage(file, auth);

    const updated = (await prisma.fileAsset.update({
      where: {
        id
      },
      data: {
        deletedAt: null,
        deletedByTokenId: null,
        deletedByService: null
      },
      include: {
        variants: true
      }
    } as never)) as unknown as FileWithVariants;

    return serializeFile(updated);
  }

  async bulkMoveFiles(ids: string[], folderPath: string, auth: AuthContext) {
    const items = [];
    for (const id of ids) {
      items.push(await this.moveFile(id, folderPath, auth));
    }

    return {
      processedCount: items.length,
      items
    };
  }

  async bulkTrashFiles(ids: string[], auth: AuthContext) {
    const items = [];
    for (const id of ids) {
      items.push(await this.trashFile(id, auth));
    }

    return {
      processedCount: items.length,
      items
    };
  }

  async bulkRestoreFiles(ids: string[], auth: AuthContext) {
    const items = [];
    for (const id of ids) {
      items.push(await this.restoreFile(id, auth));
    }

    return {
      processedCount: items.length,
      items
    };
  }

  async bulkUpdateTags(ids: string[], tags: string[], auth: AuthContext) {
    const items = [];
    for (const id of ids) {
      items.push(await this.updateTags(id, tags, auth));
    }

    return {
      processedCount: items.length,
      items
    };
  }

  async listFolderPolicies() {
    return ((await prismaUnsafe.folderPolicy.findMany({
      orderBy: {
        folderPath: "asc"
      }
    } as never)) as unknown as FolderPolicyRecord[]).map((policy) => ({
      id: policy.id,
      folderPath: policy.folderPath,
      readServiceNames: policy.readServiceNames,
      manageServiceNames: policy.manageServiceNames,
      createdAt: policy.createdAt.toISOString(),
      updatedAt: policy.updatedAt.toISOString()
    }));
  }

  async deleteFolderPolicy(id: string) {
    await prismaUnsafe.folderPolicy.delete({
      where: {
        id
      }
    } as never);

    return {
      deleted: true,
      id
    };
  }

  async upsertFolderPolicy(input: {
    folderPath: string;
    readServiceNames: string[];
    manageServiceNames: string[];
  }) {
    const folderPath = normalizeFolderPath(input.folderPath);
    const existing = (await prismaUnsafe.folderPolicy.findMany({
      where: {
        folderPath: {
          in: [folderPath]
        }
      }
    } as never)) as unknown as FolderPolicyRecord[];

    const policy =
      existing[0]
        ? ((await prismaUnsafe.folderPolicy.update({
            where: {
              id: existing[0].id
            },
            data: {
              folderPath,
              readServiceNames: input.readServiceNames,
              manageServiceNames: input.manageServiceNames
            }
          } as never)) as unknown as FolderPolicyRecord)
        : ((await prismaUnsafe.folderPolicy.create({
            data: {
              folderPath,
              readServiceNames: input.readServiceNames,
              manageServiceNames: input.manageServiceNames
            }
          } as never)) as unknown as FolderPolicyRecord);

    return {
      id: policy.id,
      folderPath: policy.folderPath,
      readServiceNames: policy.readServiceNames,
      manageServiceNames: policy.manageServiceNames,
      createdAt: policy.createdAt.toISOString(),
      updatedAt: policy.updatedAt.toISOString()
    };
  }

  async purgeExpiredTrash(input?: { retentionDays?: number; batchSize?: number }) {
    const retentionDays = input?.retentionDays ?? env.TRASH_RETENTION_DAYS;
    const batchSize = input?.batchSize ?? env.TRASH_PURGE_BATCH_SIZE;
    const threshold = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    const allFiles = (await prisma.fileAsset.findMany({
      include: {
        variants: true
      }
    } as never)) as unknown as FileWithVariants[];

    const expired = allFiles
      .filter((file) => file.deletedAt && file.deletedAt.getTime() <= threshold.getTime())
      .sort((left, right) => left.deletedAt!.getTime() - right.deletedAt!.getTime())
      .slice(0, batchSize);

    const deletedIds: string[] = [];

    for (const file of expired) {
      await this.deleteFile(file.id);
      deletedIds.push(file.id);
    }

    return {
      processedCount: deletedIds.length,
      retentionDays,
      batchSize,
      cutoffAt: threshold.toISOString(),
      deletedIds
    };
  }

  async deleteFile(id: string, auth?: AuthContext) {
    const file = await this.getFileOrThrow(id);
    if (auth) {
      await this.assertCanManage(file, auth);
    }
    const objectKeys = [file.objectKey, ...file.variants.map((variant) => variant.objectKey)];

    for (const key of objectKeys) {
      await storageService.deleteObject(key);
    }

    await prisma.fileAsset.delete({
      where: {
        id
      }
    });

    return {
      deleted: true,
      id
    };
  }
}

export const filesService = new FilesService();
