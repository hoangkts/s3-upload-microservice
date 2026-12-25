import sharp from "sharp";

import { env } from "../config/env";

export type BuiltImageVariant = {
  buffer: Buffer;
  mimeType: string;
  extension: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
};

export async function inspectImage(input: Buffer | string): Promise<{ width: number | null; height: number | null }> {
  const metadata = await sharp(input).metadata();
  return {
    width: metadata.width ?? null,
    height: metadata.height ?? null
  };
}

export async function buildPreviewVariant(input: Buffer | string): Promise<BuiltImageVariant> {
  const { data, info } = await sharp(input)
    .rotate()
    .resize({
      width: env.IMAGE_PREVIEW_WIDTH,
      withoutEnlargement: true,
      fit: "inside"
    })
    .webp({ quality: env.IMAGE_COMPRESSION_QUALITY })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    mimeType: "image/webp",
    extension: "webp",
    width: info.width ?? null,
    height: info.height ?? null,
    sizeBytes: data.byteLength
  };
}

export async function buildCompressedVariant(input: Buffer | string): Promise<BuiltImageVariant> {
  const { data, info } = await sharp(input)
    .rotate()
    .resize({
      width: env.IMAGE_COMPRESSED_MAX_WIDTH,
      withoutEnlargement: true,
      fit: "inside"
    })
    .webp({ quality: env.IMAGE_COMPRESSION_QUALITY })
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: data,
    mimeType: "image/webp",
    extension: "webp",
    width: info.width ?? null,
    height: info.height ?? null,
    sizeBytes: data.byteLength
  };
}
