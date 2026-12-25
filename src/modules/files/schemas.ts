import { z } from "zod";

export const fileVisibilitySchema = z.enum(["PRIVATE", "PUBLIC", "INTERNAL", "SENSITIVE"]);
export const folderPathSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/^\/+|\/+$/g, "").replace(/\/{2,}/g, "/"))
  .refine((value) => !value.includes(".."), "folderPath must not contain '..'");
export const tagSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9:_-]+$/, "tag contains unsupported characters");
export const tagsSchema = z.array(tagSchema).max(50).default([]);
export const metadataKeySchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_.-]+$/, "metadataKey contains unsupported characters");
export const fileSortBySchema = z.enum(["createdAt", "updatedAt", "originalFilename", "sizeBytes"]);
export const sortOrderSchema = z.enum(["asc", "desc"]);

export const presignUploadSchema = z.object({
  filename: z.string().min(1),
  contentType: z.string().min(1),
  folder: folderPathSchema.optional(),
  tags: tagsSchema.optional(),
  visibility: fileVisibilitySchema.default("PRIVATE")
});

export const registerUploadSchema = z.object({
  objectKey: z.string().min(1),
  originalFilename: z.string().min(1),
  mimeType: z.string().optional(),
  checksumSha256: z.string().length(64),
  sourceService: z.string().optional(),
  compressImage: z.boolean().default(false),
  folderPath: folderPathSchema.optional(),
  tags: tagsSchema.optional(),
  visibility: fileVisibilitySchema.default("PRIVATE")
});

export const queryFileSchema = z.object({
  id: z.string().min(1)
});

export const listFilesSchema = z.object({
  folderPath: folderPathSchema.optional().default(""),
  search: z.string().trim().min(1).optional(),
  metadataKey: metadataKeySchema.optional(),
  metadataValue: z.string().trim().min(1).max(255).optional(),
  tag: z
    .preprocess((value) => {
      if (Array.isArray(value)) {
        return value;
      }

      if (typeof value === "string" && value.trim().length > 0) {
        return [value];
      }

      return [];
    }, z.array(tagSchema))
    .default([]),
  includeDeleted: z.preprocess(
    (value) => {
      if (typeof value === "boolean") {
        return value;
      }

      return ["1", "true", "yes", "on"].includes(String(value ?? "").toLowerCase());
    },
    z.boolean()
  ),
  onlyDeleted: z.preprocess(
    (value) => {
      if (typeof value === "boolean") {
        return value;
      }

      return ["1", "true", "yes", "on"].includes(String(value ?? "").toLowerCase());
    },
    z.boolean()
  ),
  includeNested: z.preprocess(
    (value) => {
      if (typeof value === "boolean") {
        return value;
      }

      return ["1", "true", "yes", "on"].includes(String(value ?? "").toLowerCase());
    },
    z.boolean()
  ),
  sortBy: fileSortBySchema.default("createdAt"),
  sortOrder: sortOrderSchema.default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50)
});

export const moveFileSchema = z.object({
  folderPath: folderPathSchema.default("")
});

export const renameFileSchema = z.object({
  originalFilename: z.string().trim().min(1).max(255)
});

export const updateTagsSchema = z.object({
  tags: tagsSchema
});

export const trashFileSchema = z.object({
  reason: z.string().trim().max(255).optional()
});

export const bulkMoveSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  folderPath: folderPathSchema.default("")
});

export const bulkTrashSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  reason: z.string().trim().max(255).optional()
});

export const bulkRestoreSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100)
});

export const bulkTagsSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
  tags: tagsSchema
});

export const folderPolicySchema = z.object({
  folderPath: folderPathSchema.default(""),
  readServiceNames: z.array(z.string().trim().min(1)).max(100).default([]),
  manageServiceNames: z.array(z.string().trim().min(1)).max(100).default([])
});

export const deleteFolderPolicySchema = z.object({
  id: z.string().min(1)
});

export const purgeTrashSchema = z.object({
  retentionDays: z.coerce.number().int().min(1).max(3650).optional(),
  batchSize: z.coerce.number().int().min(1).max(1000).optional()
});
