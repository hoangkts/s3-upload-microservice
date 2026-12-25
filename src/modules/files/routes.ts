import type { FastifyInstance } from "fastify";
import type { Multipart, MultipartFile } from "@fastify/multipart";
import { z } from "zod";

import {
  authSecurity,
  bulkActionResponseSchema,
  deletionResponseSchema,
  errorResponseSchema,
  exampleValues,
  fileBrowserResponseSchema,
  fileResponseSchema,
  fileVisibilityEnumSchema,
  folderPolicyResponseSchema,
  presignUploadResponseSchema,
  signedUrlResponseSchema,
  trashPurgeResponseSchema,
  validationErrorResponseSchema
} from "../../openapi/schemas";
import { getBaseUrl } from "../../http/base-url";
import { filesService } from "./files.service";
import {
  bulkMoveSchema,
  bulkRestoreSchema,
  bulkTagsSchema,
  bulkTrashSchema,
  deleteFolderPolicySchema,
  fileVisibilitySchema,
  folderPolicySchema,
  listFilesSchema,
  moveFileSchema,
  presignUploadSchema,
  purgeTrashSchema,
  queryFileSchema,
  registerUploadSchema,
  renameFileSchema,
  trashFileSchema,
  updateTagsSchema
} from "./schemas";

export async function fileRoutes(app: FastifyInstance): Promise<void> {
  const readFieldValue = (field: Multipart | Multipart[] | undefined): string | undefined => {
    if (!field || Array.isArray(field) || "file" in field) {
      return undefined;
    }

    return typeof field.value === "string" ? field.value : undefined;
  };

  app.post(
    "/v1/files/upload",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "uploadFile",
        tags: ["Files"],
        summary: "Upload file directly",
        description:
          "Uploads any file type through multipart/form-data. Multipart fields: `file`, `folder`, `sourceService`, `compressImage`, `tags`, `visibility`.\n\nUse this endpoint for small and medium internal uploads where sending the file through the Upload Service API is acceptable. It still works with the current API contract and deletes server temp files after each request.\n\nFor heavy images or documents, especially around 80 MB, prefer the presigned flow: `POST /v1/files/presign-upload` -> client `PUT uploadUrl` -> `POST /v1/files/register-upload`. Presigned upload sends the binary directly to S3-compatible storage, so the API does less network work and image preview/compression can run in the background worker.\n\nExample curl:\n`curl -X POST http://localhost:4000/v1/files/upload -H \"Authorization: Bearer <token>\" -F \"file=@./contract.png\" -F \"folder=avatars\" -F \"sourceService=media-service\" -F \"compressImage=true\"`",
        security: authSecurity,
        consumes: ["multipart/form-data"],
        response: {
          201: fileResponseSchema,
          400: errorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const file = await request.file();

      if (!file) {
        return reply.code(400).send({ message: "Multipart file is required" });
      }

      const fields = {
        folder: readFieldValue(file.fields.folder),
        sourceService: readFieldValue(file.fields.sourceService),
        compressImage: ["1", "true", "yes", "on"].includes(
          readFieldValue(file.fields.compressImage)?.toLowerCase() ?? ""
        ),
        tags: readFieldValue(file.fields.tags)
          ?.split(",")
          .map((tag) => tag.trim())
          .filter(Boolean),
        visibility: fileVisibilitySchema.catch("PRIVATE").parse(readFieldValue(file.fields.visibility)?.toUpperCase())
      };

      const created = await filesService.uploadFromMultipart({
        file,
        folder: fields.folder,
        sourceService: fields.sourceService,
        tags: fields.tags,
        compressImage: fields.compressImage,
        visibility: fields.visibility,
        auth: request.auth!
      });

      return reply.code(201).send(created);
    }
  );

  app.get(
    "/v1/files",
    {
      preHandler: app.requireScopes(["file:read"]),
      schema: {
        operationId: "listFilesByFolder",
        tags: ["Files"],
        summary: "List files and subfolders by logical folder path",
        security: authSecurity,
        querystring: {
          type: "object",
          properties: {
            folderPath: { type: "string" },
            search: { type: "string" },
            metadataKey: { type: "string" },
            metadataValue: { type: "string" },
            tag: {
              anyOf: [{ type: "string" }, { type: "array", items: { type: "string" } }]
            },
            includeDeleted: { type: "boolean" },
            onlyDeleted: { type: "boolean" },
            includeNested: { type: "boolean" },
            sortBy: { type: "string", enum: ["createdAt", "updatedAt", "originalFilename", "sizeBytes"] },
            sortOrder: { type: "string", enum: ["asc", "desc"] },
            page: { type: "number" },
            pageSize: { type: "number" }
          },
          example: {
            folderPath: "docs/invoices",
            search: "invoice",
            metadataKey: "registeredVia",
            metadataValue: "presigned-upload",
            tag: ["approved"],
            includeDeleted: false,
            onlyDeleted: false,
            includeNested: false,
            sortBy: "createdAt",
            sortOrder: "desc",
            page: 1,
            pageSize: 50
          }
        },
        response: {
          200: fileBrowserResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const query = listFilesSchema.parse(request.query);
      return filesService.getFolderSummary({
        folderPath: query.folderPath,
        search: query.search,
        metadataKey: query.metadataKey,
        metadataValue: query.metadataValue,
        tags: query.tag,
        includeDeleted: query.includeDeleted,
        onlyDeleted: query.onlyDeleted,
        includeNested: query.includeNested,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        page: query.page,
        pageSize: query.pageSize,
        auth: request.auth!
      });
    }
  );

  app.get(
    "/v1/folder-policies",
    {
      preHandler: app.requireScopes(["tokens:read"]),
      schema: {
        operationId: "listFolderPolicies",
        tags: ["Files"],
        summary: "List folder policies",
        security: authSecurity,
        response: {
          200: {
            type: "array",
            items: folderPolicyResponseSchema,
            example: [folderPolicyResponseSchema.example]
          },
          401: errorResponseSchema
        }
      }
    },
    async () => filesService.listFolderPolicies()
  );

  app.put(
    "/v1/folder-policies",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "upsertFolderPolicy",
        tags: ["Files"],
        summary: "Create or update folder policy",
        security: authSecurity,
        body: {
          type: "object",
          required: ["folderPath"],
          properties: {
            folderPath: { type: "string" },
            readServiceNames: { type: "array", items: { type: "string" } },
            manageServiceNames: { type: "array", items: { type: "string" } }
          },
          example: exampleValues.folderPolicyRequest
        },
        response: {
          200: folderPolicyResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = folderPolicySchema.parse(request.body);
      return filesService.upsertFolderPolicy(body);
    }
  );

  app.delete(
    "/v1/folder-policies/:id",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "deleteFolderPolicy",
        tags: ["Files"],
        summary: "Delete folder policy",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" }
          },
          example: {
            id: "policy_cmc8yw7ly0001a6h3sptqj6rx"
          }
        },
        response: {
          200: deletionResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request) => {
      const params = deleteFolderPolicySchema.parse(request.params);
      return filesService.deleteFolderPolicy(params.id);
    }
  );

  app.post(
    "/v1/files/trash/purge",
    {
      preHandler: app.requireScopes(["tokens:write", "file:delete"]),
      schema: {
        operationId: "purgeExpiredTrash",
        tags: ["Files"],
        summary: "Purge trashed files older than the retention policy",
        security: authSecurity,
        body: {
          type: "object",
          properties: {
            retentionDays: { type: "number" },
            batchSize: { type: "number" }
          },
          example: {
            retentionDays: 30,
            batchSize: 100
          }
        },
        response: {
          200: trashPurgeResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = purgeTrashSchema.parse(request.body ?? {});
      return filesService.purgeExpiredTrash(body);
    }
  );

  app.post(
    "/v1/files/presign-upload",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "createPresignedUpload",
        tags: ["Files"],
        summary: "Create presigned upload URL",
        description:
          "Creates a short-lived signed URL so the client can upload the binary directly to S3-compatible storage. This is the recommended flow for large files, mobile/browser uploads, and images around 80 MB because the Upload Service API does not need to receive the file body. After the client uploads to `uploadUrl`, call `POST /v1/files/register-upload` with the returned `objectKey`.",
        security: authSecurity,
        body: {
          type: "object",
          required: ["filename", "contentType"],
          properties: {
            filename: { type: "string" },
            contentType: { type: "string" },
            folder: { type: "string" },
            tags: { type: "array", items: { type: "string" } },
            visibility: fileVisibilityEnumSchema
          },
          example: exampleValues.presignUploadRequest
        },
        response: {
          201: presignUploadResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const body = presignUploadSchema.parse(request.body);
      const result = await filesService.createPresignedUpload(body);
      return reply.code(201).send(result);
    }
  );

  app.post(
    "/v1/files/register-upload",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "registerUploadedObject",
        tags: ["Files"],
        summary: "Register object uploaded via presigned URL",
        description:
          "Registers metadata for an object that was already uploaded via the presigned `uploadUrl`. Non-image files usually become `READY` immediately. Image files may return `PROCESSING` while the Redis/BullMQ `file-processing` worker creates `PREVIEW` and optional `COMPRESSED` variants in the background. The original file is readable by metadata/download endpoints after registration; apps that need the generated preview variant should poll `GET /v1/files/{id}` or retry `GET /v1/files/{id}/preview-url` until the file status is `READY` or variants are present.",
        security: authSecurity,
        body: {
          type: "object",
          required: ["objectKey", "originalFilename", "checksumSha256", "compressImage"],
          properties: {
            objectKey: { type: "string" },
            originalFilename: { type: "string" },
            folderPath: { type: "string" },
            tags: { type: "array", items: { type: "string" } },
            mimeType: { type: "string" },
            checksumSha256: { type: "string", minLength: 64, maxLength: 64 },
            sourceService: { type: "string" },
            compressImage: { type: "boolean" },
            visibility: fileVisibilityEnumSchema
          },
          example: exampleValues.registerUploadRequest
        },
        response: {
          201: fileResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const body = registerUploadSchema.parse(request.body);
      const result = await filesService.registerUploadedObject({
        ...body,
        auth: request.auth!
      });
      return reply.code(201).send(result);
    }
  );

  app.post(
    "/v1/files/bulk/move",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "bulkMoveFiles",
        tags: ["Files"],
        summary: "Bulk move files to another logical folder",
        security: authSecurity,
        body: {
          type: "object",
          required: ["ids", "folderPath"],
          properties: {
            ids: { type: "array", items: { type: "string" } },
            folderPath: { type: "string" }
          },
          example: {
            ids: ["file_a", "file_b"],
            folderPath: "docs/archive"
          }
        },
        response: {
          200: bulkActionResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = bulkMoveSchema.parse(request.body);
      return filesService.bulkMoveFiles(body.ids, body.folderPath, request.auth!);
    }
  );

  app.post(
    "/v1/files/bulk/trash",
    {
      preHandler: app.requireScopes(["file:delete"]),
      schema: {
        operationId: "bulkTrashFiles",
        tags: ["Files"],
        summary: "Move multiple files to trash",
        security: authSecurity,
        body: {
          type: "object",
          required: ["ids"],
          properties: {
            ids: { type: "array", items: { type: "string" } },
            reason: { type: "string" }
          },
          example: {
            ids: ["file_a", "file_b"],
            reason: "cleanup"
          }
        },
        response: {
          200: bulkActionResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = bulkTrashSchema.parse(request.body);
      return filesService.bulkTrashFiles(body.ids, request.auth!);
    }
  );

  app.post(
    "/v1/files/bulk/restore",
    {
      preHandler: app.requireScopes(["file:delete"]),
      schema: {
        operationId: "bulkRestoreFiles",
        tags: ["Files"],
        summary: "Restore multiple files from trash",
        security: authSecurity,
        body: {
          type: "object",
          required: ["ids"],
          properties: {
            ids: { type: "array", items: { type: "string" } }
          },
          example: {
            ids: ["file_a", "file_b"]
          }
        },
        response: {
          200: bulkActionResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = bulkRestoreSchema.parse(request.body);
      return filesService.bulkRestoreFiles(body.ids, request.auth!);
    }
  );

  app.post(
    "/v1/files/bulk/tags",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "bulkUpdateFileTags",
        tags: ["Files"],
        summary: "Replace tags on multiple files",
        security: authSecurity,
        body: {
          type: "object",
          required: ["ids", "tags"],
          properties: {
            ids: { type: "array", items: { type: "string" } },
            tags: { type: "array", items: { type: "string" } }
          },
          example: {
            ids: ["file_a", "file_b"],
            tags: ["invoice", "approved"]
          }
        },
        response: {
          200: bulkActionResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = bulkTagsSchema.parse(request.body);
      return filesService.bulkUpdateTags(body.ids, body.tags, request.auth!);
    }
  );

  app.get(
    "/v1/files/:id",
    {
      preHandler: app.requireScopes(["file:read"]),
      schema: {
        operationId: "getFileDetails",
        tags: ["Files"],
        summary: "Get file metadata",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          },
          example: {
            id: "file_cmc8yw7ly0001a6h3sptqj6rx"
          }
        },
        response: {
          200: fileResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request) => {
      const params = queryFileSchema.parse(request.params);
      return filesService.getFileDetails(params.id, request.auth!);
    }
  );

  app.post(
    "/v1/files/:id/move",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "moveFileToFolder",
        tags: ["Files"],
        summary: "Move file to another logical folder",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          }
        },
        body: {
          type: "object",
          required: ["folderPath"],
          properties: {
            folderPath: { type: "string" }
          },
          example: exampleValues.moveFileRequest
        },
        response: {
          200: fileResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = queryFileSchema.parse(request.params);
      const body = moveFileSchema.parse(request.body);
      const result = await filesService.moveFile(params.id, body.folderPath, request.auth!);
      return reply.send(result);
    }
  );

  app.post(
    "/v1/files/:id/rename",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "renameFile",
        tags: ["Files"],
        summary: "Rename file metadata without moving storage object",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          }
        },
        body: {
          type: "object",
          required: ["originalFilename"],
          properties: {
            originalFilename: { type: "string" }
          },
          example: exampleValues.renameFileRequest
        },
        response: {
          200: fileResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = queryFileSchema.parse(request.params);
      const body = renameFileSchema.parse(request.body);
      const result = await filesService.renameFile(params.id, body.originalFilename, request.auth!);
      return reply.send(result);
    }
  );

  app.post(
    "/v1/files/:id/tags",
    {
      preHandler: app.requireScopes(["upload:write"]),
      schema: {
        operationId: "updateFileTags",
        tags: ["Files"],
        summary: "Replace file tags",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          }
        },
        body: {
          type: "object",
          required: ["tags"],
          properties: {
            tags: { type: "array", items: { type: "string" } }
          },
          example: {
            tags: ["invoice", "approved"]
          }
        },
        response: {
          200: fileResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = queryFileSchema.parse(request.params);
      const body = updateTagsSchema.parse(request.body);
      const result = await filesService.updateTags(params.id, body.tags, request.auth!);
      return reply.send(result);
    }
  );

  app.post(
    "/v1/files/:id/trash",
    {
      preHandler: app.requireScopes(["file:delete"]),
      schema: {
        operationId: "trashFile",
        tags: ["Files"],
        summary: "Move file to trash",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          }
        },
        body: {
          type: "object",
          properties: {
            reason: { type: "string" }
          }
        },
        response: {
          200: fileResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = queryFileSchema.parse(request.params);
      trashFileSchema.parse(request.body ?? {});
      const result = await filesService.trashFile(params.id, request.auth!);
      return reply.send(result);
    }
  );

  app.post(
    "/v1/files/:id/restore",
    {
      preHandler: app.requireScopes(["file:delete"]),
      schema: {
        operationId: "restoreFile",
        tags: ["Files"],
        summary: "Restore file from trash",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          }
        },
        response: {
          200: fileResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          403: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = queryFileSchema.parse(request.params);
      const result = await filesService.restoreFile(params.id, request.auth!);
      return reply.send(result);
    }
  );

  app.get(
    "/v1/files/:id/preview-url",
    {
      preHandler: app.requireScopes(["file:read"]),
      schema: {
        operationId: "getFilePreviewUrl",
        tags: ["Files"],
        summary: "Get preview URL for inline rendering",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          },
          example: {
            id: "file_cmc8yw7ly0001a6h3sptqj6rx"
          }
        },
        response: {
          200: signedUrlResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request) => {
      const params = queryFileSchema.parse(request.params);
      return filesService.getPreviewUrl(params.id, request.auth!, getBaseUrl(request));
    }
  );

  app.get(
    "/v1/files/:id/download-url",
    {
      preHandler: app.requireScopes(["file:read"]),
      schema: {
        operationId: "getFileDownloadUrl",
        tags: ["Files"],
        summary: "Get signed download URL",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          },
          example: {
            id: "file_cmc8yw7ly0001a6h3sptqj6rx"
          }
        },
        response: {
          200: signedUrlResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request) => {
      const params = queryFileSchema.parse(request.params);
      return filesService.getDownloadUrl(params.id, request.auth!, getBaseUrl(request));
    }
  );

  app.get(
    "/public/files/:id/preview",
    {
      schema: {
        hide: true
      }
    },
    async (request, reply) => {
      const params = queryFileSchema.parse(request.params);
      return reply.redirect(await filesService.getPublicPreviewRedirectUrl(params.id));
    }
  );

  app.get(
    "/public/files/:id/download",
    {
      schema: {
        hide: true
      }
    },
    async (request, reply) => {
      const params = queryFileSchema.parse(request.params);
      return reply.redirect(await filesService.getPublicDownloadRedirectUrl(params.id));
    }
  );

  app.delete(
    "/v1/files/:id",
    {
      preHandler: app.requireScopes(["file:delete"]),
      schema: {
        operationId: "deleteFile",
        tags: ["Files"],
        summary: "Purge file and all generated variants permanently",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "file_cmc8yw7ly0001a6h3sptqj6rx" }
          },
          example: {
            id: "file_cmc8yw7ly0001a6h3sptqj6rx"
          }
        },
        response: {
          200: deletionResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = z.object({ id: z.string().min(1) }).parse(request.params);
      const result = await filesService.deleteFile(params.id, request.auth!);
      return reply.send(result);
    }
  );
}
