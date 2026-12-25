import { randomUUID } from "node:crypto";
import { extname } from "node:path";

export function sanitizeFolder(folder?: string): string {
  if (!folder) {
    return "";
  }

  return folder
    .split("/")
    .map((segment) => segment.trim().replace(/[^a-zA-Z0-9_-]/g, "-"))
    .filter(Boolean)
    .join("/");
}

export function createObjectKey(params: {
  folder?: string;
  filename: string;
  kind?: "original" | "preview" | "compressed";
  forcedExtension?: string;
}): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  const safeFolder = sanitizeFolder(params.folder);
  const extension = params.forcedExtension ?? extname(params.filename).replace(/[^a-zA-Z0-9]/g, "");
  const suffix = extension ? `.${extension}` : "";
  const kind = params.kind ?? "original";

  return [safeFolder, year, month, day, `${randomUUID()}-${kind}${suffix}`]
    .filter(Boolean)
    .join("/");
}

export function isImageMimeType(mimeType: string): boolean {
  return mimeType.toLowerCase().startsWith("image/");
}
