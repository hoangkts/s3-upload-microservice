import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { pipeline } from "node:stream/promises";

import type { MultipartFile } from "@fastify/multipart";

export function sanitizeFilename(input: string): string {
  const normalized = basename(input).replace(/[^a-zA-Z0-9._-]/g, "-");
  return normalized.length > 0 ? normalized : "file";
}

export async function persistMultipartToTemp(file: MultipartFile): Promise<{ dir: string; path: string }> {
  const dir = await mkdtemp(join(tmpdir(), "upload-service-"));
  const tempPath = join(dir, `${randomUUID()}-${sanitizeFilename(file.filename)}`);

  await pipeline(file.file, createWriteStream(tempPath));

  return { dir, path: tempPath };
}

export async function removeTempDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
}
