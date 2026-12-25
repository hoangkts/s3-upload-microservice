import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Prisma, VariantKind } from "@prisma/client";

import { env } from "../../config/env";
import { prisma } from "../../lib/prisma";
import { storageService } from "../../lib/s3";
import { buildCompressedVariant, buildPreviewVariant, inspectImage } from "../../utils/image";
import { removeTempDir, sanitizeFilename } from "../../utils/file-system";
import { createObjectKey } from "../../utils/object-key";

function buildVariantCreateInput(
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

export async function processStoredImage(fileId: string): Promise<void> {
  const file = await prisma.fileAsset.findUnique({
    where: {
      id: fileId
    },
    include: {
      variants: true
    }
  });

  if (!file) {
    throw new Error(`File ${fileId} was not found`);
  }

  if (!file.isImage) {
    await prisma.fileAsset.update({
      where: { id: fileId },
      data: { status: "READY" }
    });
    return;
  }

  const tempDir = await mkdtemp(join(tmpdir(), "upload-service-processing-"));
  const originalPath = join(tempDir, `${file.id}-${sanitizeFilename(file.originalFilename)}`);

  try {
    await storageService.downloadObjectToFile(file.objectKey, originalPath);

    const originalSize = file.sizeBytes;
    const originalDimensions = await inspectImage(originalPath);
    const createVariants: Prisma.FileVariantUncheckedCreateInput[] = [];

    if (!file.variants.some((variant) => variant.kind === "PREVIEW")) {
      const previewVariant = await buildPreviewVariant(originalPath);
      const previewKey = createObjectKey({
        folder: file.sourceService ?? undefined,
        filename: file.originalFilename,
        kind: "preview",
        forcedExtension: previewVariant.extension
      });
      await storageService.uploadBody({
        key: previewKey,
        body: previewVariant.buffer,
        contentType: previewVariant.mimeType,
        contentLength: previewVariant.sizeBytes
      });
      createVariants.push(
        buildVariantCreateInput(
          file.id,
          "PREVIEW",
          previewKey,
          previewVariant.mimeType,
          previewVariant.sizeBytes,
          previewVariant.width,
          previewVariant.height
        )
      );
    }

    if (file.compressRequested && !file.variants.some((variant) => variant.kind === "COMPRESSED")) {
      const compressedVariant = await buildCompressedVariant(originalPath);
      const compressedKey = createObjectKey({
        folder: file.sourceService ?? undefined,
        filename: file.originalFilename,
        kind: "compressed",
        forcedExtension: compressedVariant.extension
      });
      await storageService.uploadBody({
        key: compressedKey,
        body: compressedVariant.buffer,
        contentType: compressedVariant.mimeType,
        contentLength: compressedVariant.sizeBytes
      });
      createVariants.push(
        buildVariantCreateInput(
          file.id,
          "COMPRESSED",
          compressedKey,
          compressedVariant.mimeType,
          compressedVariant.sizeBytes,
          compressedVariant.width,
          compressedVariant.height
        )
      );
    }

    await prisma.$transaction(async (tx) => {
      if (createVariants.length > 0) {
        await tx.fileVariant.createMany({
          data: createVariants,
          skipDuplicates: true
        });
      }

      await tx.fileAsset.update({
        where: {
          id: file.id
        },
        data: {
          status: "READY",
          metadata: {
            ...((file.metadata && typeof file.metadata === "object" && !Array.isArray(file.metadata)
              ? file.metadata
              : {}) as Record<string, unknown>),
            image: {
              width: originalDimensions.width,
              height: originalDimensions.height
            },
            originalSizeBytes: originalSize
          } as Prisma.InputJsonValue
        }
      });
    });
  } finally {
    await removeTempDir(tempDir);
  }
}
