import "dotenv/config";

import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().default("0.0.0.0"),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.string().default("info"),
  CORS_ORIGIN: z.string().optional(),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().optional(),
  S3_ENDPOINT: z.string().url("S3_ENDPOINT must be a valid URL"),
  S3_REGION: z.string().min(1, "S3_REGION is required"),
  S3_BUCKET: z.string().min(1, "S3_BUCKET is required"),
  S3_ACCESS_KEY_ID: z.string().min(1, "S3_ACCESS_KEY_ID is required"),
  S3_SECRET_ACCESS_KEY: z.string().min(1, "S3_SECRET_ACCESS_KEY is required"),
  S3_FORCE_PATH_STYLE: z
    .string()
    .default("true")
    .transform((value) => value !== "false"),
  PRESIGNED_URL_TTL_SECONDS: z.coerce.number().int().positive().default(900),
  MAX_FILE_SIZE_MB: z.coerce.number().int().positive().default(25),
  IMAGE_COMPRESSION_QUALITY: z.coerce.number().int().min(1).max(100).default(80),
  IMAGE_PREVIEW_WIDTH: z.coerce.number().int().positive().default(1600),
  IMAGE_COMPRESSED_MAX_WIDTH: z.coerce.number().int().positive().default(4096),
  TRASH_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(30),
  TRASH_PURGE_BATCH_SIZE: z.coerce.number().int().min(1).max(1000).default(100),
  TRASH_PURGE_INTERVAL_MINUTES: z.coerce.number().int().min(1).max(1440).default(60),
  TOKEN_REMINDER_BATCH_SIZE: z.coerce.number().int().min(1).max(1000).default(100),
  TOKEN_REMINDER_INTERVAL_MINUTES: z.coerce.number().int().min(1).max(1440).default(360),
  PUBLIC_BASE_URL: z.string().url().optional(),
  TOKEN_HASH_SECRET: z.string().min(16, "TOKEN_HASH_SECRET must be at least 16 characters"),
  BOOTSTRAP_ADMIN_TOKEN: z.string().optional(),
  ADMIN_PORTAL_PASSWORD: z.string().optional(),
  ADMIN_PORTAL_SESSION_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(480)
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration", parsed.error.flatten().fieldErrors);
  throw new Error("Environment validation failed");
}

export const env = parsed.data;
