import { z } from "zod";

import { fileVisibilitySchema, folderPathSchema } from "../files/schemas";

export const onboardingEnvironmentSchema = z.enum(["local", "dev", "staging", "uat", "prod"]);
export const onboardingIntegrationKindSchema = z.enum([
  "backend",
  "bff",
  "frontend-public",
  "worker",
  "cron"
]);
export const onboardingScopeSchema = z.enum([
  "upload:write",
  "file:read",
  "file:delete",
  "file:read:sensitive",
  "tokens:read",
  "tokens:write"
]);
export const tokenModeSchema = z.enum(["STATIC", "REFRESHABLE"]);

const ttlDaysSchema = z.coerce.number().int().min(1).max(3650);
const notifyBeforeDaysSchema = z.coerce.number().int().min(1).max(365).default(14);

export const serviceSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(/^[a-z0-9-]+$/, "serviceSlug must contain only lowercase letters, numbers, and hyphens");

const requiredFolderPathSchema = folderPathSchema.refine(
  (value) => value.trim().length > 0,
  "defaultFolderPath is required"
);
const additionalFolderPathsSchema = z
  .array(requiredFolderPathSchema)
  .max(100, "Maximum 100 additionalFolderPaths are allowed");

export const onboardingRequestCreateSchema = z.object({
  appName: z.string().trim().min(2).max(120),
  serviceSlug: serviceSlugSchema,
  teamName: z.string().trim().min(2).max(120).optional().nullable(),
  ownerName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().email().max(255),
  requestedByName: z.string().trim().min(2).max(120).optional().nullable(),
  requestedByEmail: z.string().trim().email().max(255).optional().nullable(),
  environment: onboardingEnvironmentSchema,
  domain: z.string().trim().max(255).optional().nullable(),
  integrationKind: onboardingIntegrationKindSchema,
  requestedScopes: z.array(onboardingScopeSchema).min(1),
  tokenMode: tokenModeSchema.default("STATIC"),
  accessTokenTtlDays: ttlDaysSchema.optional().nullable(),
  refreshTokenTtlDays: ttlDaysSchema.optional().nullable(),
  notifyBeforeDays: notifyBeforeDaysSchema,
  defaultFolderPath: requiredFolderPathSchema,
  additionalFolderPaths: additionalFolderPathsSchema.optional().default([]),
  defaultVisibility: fileVisibilitySchema.default("PRIVATE"),
  usePresignedUpload: z.boolean().default(false),
  notes: z.string().trim().max(4000).optional().nullable()
}).superRefine((value, ctx) => {
  if (value.tokenMode === "REFRESHABLE") {
    if (!value.accessTokenTtlDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accessTokenTtlDays"],
        message: "accessTokenTtlDays is required when tokenMode is REFRESHABLE"
      });
    }

    if (!value.refreshTokenTtlDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["refreshTokenTtlDays"],
        message: "refreshTokenTtlDays is required when tokenMode is REFRESHABLE"
      });
    }
  }
});

export const onboardingRequestQuerySchema = z.object({
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional()
});

export const onboardingRequestIdSchema = z.object({
  id: z.string().min(1)
});

export const onboardingApprovalSchema = z.object({
  purpose: z
    .string()
    .trim()
    .min(2)
    .max(64)
    .regex(/^[a-z0-9-]+$/, "purpose must contain only lowercase letters, numbers, and hyphens")
    .optional()
    .nullable(),
  scopes: z.array(onboardingScopeSchema).min(1).optional(),
  tokenMode: tokenModeSchema.optional(),
  accessTokenTtlDays: ttlDaysSchema.optional().nullable(),
  refreshTokenTtlDays: ttlDaysSchema.optional().nullable(),
  notifyBeforeDays: notifyBeforeDaysSchema.optional(),
  expiresAt: z.iso.datetime().optional().nullable(),
  reviewNotes: z.string().trim().max(4000).optional().nullable(),
  defaultFolderPath: requiredFolderPathSchema.optional(),
  additionalFolderPaths: additionalFolderPathsSchema.optional(),
  defaultVisibility: fileVisibilitySchema.optional()
}).superRefine((value, ctx) => {
  if (value.tokenMode === "REFRESHABLE") {
    if (!value.accessTokenTtlDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["accessTokenTtlDays"],
        message: "accessTokenTtlDays is required when tokenMode is REFRESHABLE"
      });
    }

    if (!value.refreshTokenTtlDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["refreshTokenTtlDays"],
        message: "refreshTokenTtlDays is required when tokenMode is REFRESHABLE"
      });
    }

    if (value.expiresAt !== undefined && value.expiresAt !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["expiresAt"],
        message: "expiresAt is not supported when tokenMode is REFRESHABLE"
      });
    }
  }
});

export const onboardingRejectionSchema = z.object({
  reviewNotes: z.string().trim().min(2).max(4000)
});
