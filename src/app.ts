import { readFile } from "node:fs/promises";
import { join } from "node:path";

import Fastify from "fastify";
import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import sensible from "@fastify/sensible";
import staticAssets from "@fastify/static";
import swagger from "@fastify/swagger";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";

import { authPlugin } from "./auth/auth.plugin";
import { env } from "./config/env";
import { getBaseUrl } from "./http/base-url";
import { isOriginAllowed, parseCorsRules } from "./http/cors";
import { prisma } from "./lib/prisma";
import { getRedisConnection } from "./lib/redis";
import { adminRoutes } from "./modules/admin/routes";
import { docsRoutes } from "./modules/docs/routes";
import { fileRoutes } from "./modules/files/routes";
import { healthRoutes } from "./modules/health/routes";
import { onboardingRoutes } from "./modules/onboarding/routes";
import { buildSwaggerUiHtml, buildSwaggerUiInitializer, getSwaggerUiStaticDir } from "./openapi/swagger-ui";
import { tokenRoutes } from "./modules/tokens/routes";
import { ocrRoutes } from "./modules/ocr/routes";

export async function buildApp() {
  const corsRules = parseCorsRules(env.CORS_ORIGIN);
  const app = Fastify({
    ajv: {
      customOptions: {
        strict: false
      }
    },
    logger: {
      level: env.LOG_LEVEL,
      transport:
        env.NODE_ENV === "development"
          ? {
              target: "pino-pretty",
              options: {
                translateTime: "SYS:standard",
                ignore: "pid,hostname"
              }
            }
          : undefined
    }
  });

  app.setErrorHandler((error, request, reply) => {
    if (
      error instanceof ZodError ||
      (typeof error === "object" &&
        error !== null &&
        "issues" in error &&
        Array.isArray((error as { issues?: unknown }).issues))
    ) {
      return reply.code(400).send({
        message: "Validation failed",
        issues:
          error instanceof ZodError
            ? error.flatten()
            : {
                formErrors: [],
                fieldErrors: Object.fromEntries(
                  ((error as { issues: Array<{ path?: unknown[]; message?: string }> }).issues ?? []).map((issue) => [
                    typeof issue.path?.[0] === "string" ? issue.path[0] : "form",
                    [issue.message ?? "Invalid value"]
                  ])
                )
              }
      });
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return reply.code(409).send({
        message: "Resource already exists",
        target: error.meta?.target
      });
    }

    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
      return reply.code(404).send({
        message: "Resource not found"
      });
    }

    if (error instanceof Error && error.message === "File not found") {
      return reply.code(404).send({ message: error.message });
    }

    if (error instanceof Error && "statusCode" in error && typeof error.statusCode === "number") {
      return reply.code(error.statusCode).send({ message: error.message });
    }

    request.log.error(error);

    return reply.code(500).send({
      message: "Internal server error"
    });
  });

  await app.register(sensible);
  await app.register(swagger, {
    openapi: {
      info: {
        title: "Upload Service API",
        version: "0.1.0",
        description:
          "Independent upload API for microservices with S3-compatible storage, image preview, and future OCR/encryption extensions."
      },
      servers: [
        {
          url: `http://localhost:${env.PORT}`,
          description: "Local development server"
        }
      ],
      tags: [
        {
          name: "System",
          description: "Health and runtime information."
        },
        {
          name: "Tokens",
          description: "Create and manage scoped service-to-service API tokens."
        },
        {
          name: "Onboarding",
          description: "Developer onboarding requests and admin approval workflow."
        },
        {
          name: "Admin",
          description: "Admin portal session login for onboarding approval."
        },
        {
          name: "Files",
          description: "Upload, register, preview, download, and delete stored files."
        },
        {
          name: "Docs",
          description: "Developer integration guides and sample JSON payloads."
        }
      ],
      components: {
        securitySchemes: {
          bearerAuth: {
            type: "http",
            scheme: "bearer",
            bearerFormat: "API Token"
          },
          apiTokenHeader: {
            type: "apiKey",
            in: "header",
            name: "x-api-token"
          }
        }
      }
    }
  });
  await app.register(staticAssets, {
    root: getSwaggerUiStaticDir(),
    prefix: "/docs/static/",
    decorateReply: false
  });
  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      if (corsRules.length === 0) {
        callback(null, true);
        return;
      }

      callback(null, isOriginAllowed(origin, corsRules));
    },
    methods: ["GET", "HEAD", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "x-api-token"],
    exposedHeaders: ["Content-Type", "Content-Length"],
    maxAge: 86400
  });
  await app.register(multipart, {
    limits: {
      fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
      files: 1
    }
  });
  await app.register(authPlugin);
  await app.register(healthRoutes);
  await app.register(adminRoutes);
  await app.register(tokenRoutes);
  await app.register(onboardingRoutes);
  await app.register(fileRoutes);
  await app.register(ocrRoutes);
  await app.register(docsRoutes);

  app.get(
    "/docs",
    {
      schema: {
        hide: true
      }
    },
    async (_, reply) => {
      reply.type("text/html; charset=utf-8");
      return buildSwaggerUiHtml();
    }
  );

  app.get(
    "/docs/",
    {
      schema: {
        hide: true
      }
    },
    async (_, reply) => reply.redirect("/docs")
  );

  app.get(
    "/docs/static/swagger-initializer.js",
    {
      schema: {
        hide: true
      }
    },
    async (_, reply) => {
      reply.type("application/javascript; charset=utf-8");
      return buildSwaggerUiInitializer({
        docExpansion: "list",
        deepLinking: false
      });
    }
  );

  app.get(
    "/docs/json",
    {
      schema: {
        hide: true
      }
    },
    async (request) => {
      const document = app.swagger();
      return {
        ...document,
        servers: [
          {
            url: getBaseUrl(request),
            description: "Current server"
          }
        ]
      };
    }
  );

  app.get(
    "/openapi.json",
    {
      schema: {
        hide: true
      }
    },
    async (request) => {
      const document = app.swagger();
      return {
        ...document,
        servers: [
          {
            url: getBaseUrl(request),
            description: "Current server"
          }
        ]
      };
    }
  );

  app.get(
    "/postman/upload-service.postman_collection.json",
    {
      schema: {
        hide: true
      }
    },
    async (_, reply) => {
      const content = await readFile(join(process.cwd(), "postman", "upload-service.postman_collection.json"), "utf8");
      reply.type("application/json; charset=utf-8");
      return content;
    }
  );

  app.addHook("onClose", async () => {
    await prisma.$disconnect();
    const redis = getRedisConnection();
    if (redis) {
      await redis.quit();
    }
  });

  return app;
}
