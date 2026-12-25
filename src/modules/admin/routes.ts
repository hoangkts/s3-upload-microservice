import type { FastifyInstance } from "fastify";
import { z } from "zod";

import { adminSessionService } from "../../auth/admin-session.service";
import { sendSmtpTestEmail } from "../../lib/mailer";
import { authSecurity, errorResponseSchema } from "../../openapi/schemas";
import { smtpSettingsService } from "./smtp-settings.service";

const adminLoginSchema = z.object({
  password: z.string().min(1)
});

const smtpSettingsSchema = z.object({
  enabled: z.boolean(),
  host: z.string().trim().min(1),
  port: z.coerce.number().int().min(1).max(65535),
  secure: z.boolean(),
  username: z.string().trim().optional().nullable(),
  password: z.string().optional().nullable(),
  clearPassword: z.boolean().optional().default(false),
  fromEmail: z.string().trim().email(),
  fromName: z.string().trim().optional().nullable(),
  replyToEmail: z.string().trim().email().optional().nullable(),
  rejectUnauthorized: z.boolean().default(true)
});

const smtpTestSchema = z.object({
  recipient: z.string().trim().email()
});

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/v1/admin/session/login",
    {
      schema: {
        operationId: "loginAdminSession",
        tags: ["Admin"],
        summary: "Login admin portal session",
        description: "Authenticates with the admin portal password and returns a short-lived session token for onboarding approval screens.",
        body: {
          type: "object",
          required: ["password"],
          properties: {
            password: { type: "string" }
          },
          example: {
            password: "your-admin-password"
          }
        },
        response: {
          200: {
            type: "object",
            required: ["token", "expiresAt", "name", "scopes"],
            properties: {
              token: { type: "string" },
              expiresAt: { type: "string", format: "date-time" },
              name: { type: "string" },
              scopes: { type: "array", items: { type: "string" } }
            },
            example: {
              token: "adm_xxx.yyy",
              expiresAt: "2026-04-18T12:00:00.000Z",
              name: "admin-portal",
              scopes: ["tokens:read", "tokens:write"]
            }
          },
          401: errorResponseSchema,
          503: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      if (!adminSessionService.isEnabled()) {
        return reply.code(503).send({
          message: "Admin portal login is not configured"
        });
      }

      const body = adminLoginSchema.parse(request.body);
      const session = adminSessionService.login(body.password);

      if (!session) {
        return reply.code(401).send({
          message: "Invalid admin password"
        });
      }

      return reply.send({
        ...session,
        name: "admin-portal",
        scopes: ["tokens:read", "tokens:write"]
      });
    }
  );

  app.get(
    "/v1/admin/session/me",
    {
      preHandler: app.requireScopes(["tokens:read"]),
      schema: {
        operationId: "getAdminSessionProfile",
        tags: ["Admin"],
        summary: "Get current admin session profile",
        security: authSecurity,
        response: {
          200: {
            type: "object",
            required: ["name", "scopes"],
            properties: {
              name: { type: "string" },
              scopes: { type: "array", items: { type: "string" } }
            },
            example: {
              name: "admin-portal",
              scopes: ["tokens:read", "tokens:write"]
            }
          },
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      return {
        name: request.auth?.name ?? "unknown",
        scopes: request.auth?.scopes ?? []
      };
    }
  );

  app.get(
    "/v1/admin/smtp-settings",
    {
      preHandler: app.requireScopes(["tokens:read"]),
      schema: {
        operationId: "getAdminSmtpSettings",
        tags: ["Admin"],
        summary: "Get SMTP settings",
        security: authSecurity,
        response: {
          200: {
            type: "object",
            required: ["enabled", "secure", "hasPassword", "rejectUnauthorized"],
            properties: {
              enabled: { type: "boolean" },
              host: { type: ["string", "null"] },
              port: { type: ["number", "null"] },
              secure: { type: "boolean" },
              username: { type: ["string", "null"] },
              hasPassword: { type: "boolean" },
              fromEmail: { type: ["string", "null"] },
              fromName: { type: ["string", "null"] },
              replyToEmail: { type: ["string", "null"] },
              rejectUnauthorized: { type: "boolean" },
              updatedByName: { type: ["string", "null"] },
              updatedAt: { type: ["string", "null"], format: "date-time" }
            }
          }
        }
      }
    },
    async () => smtpSettingsService.getPublicSettings()
  );

  app.put(
    "/v1/admin/smtp-settings",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "updateAdminSmtpSettings",
        tags: ["Admin"],
        summary: "Create or update SMTP settings",
        security: authSecurity,
        body: {
          type: "object",
          required: ["enabled", "host", "port", "secure", "fromEmail", "rejectUnauthorized"],
          properties: {
            enabled: { type: "boolean" },
            host: { type: "string" },
            port: { type: "number" },
            secure: { type: "boolean" },
            username: { type: ["string", "null"] },
            password: { type: ["string", "null"] },
            clearPassword: { type: "boolean" },
            fromEmail: { type: "string" },
            fromName: { type: ["string", "null"] },
            replyToEmail: { type: ["string", "null"] },
            rejectUnauthorized: { type: "boolean" }
          }
        },
        response: {
          200: {
            type: "object",
            required: ["enabled", "secure", "hasPassword", "rejectUnauthorized"],
            properties: {
              enabled: { type: "boolean" },
              host: { type: ["string", "null"] },
              port: { type: ["number", "null"] },
              secure: { type: "boolean" },
              username: { type: ["string", "null"] },
              hasPassword: { type: "boolean" },
              fromEmail: { type: ["string", "null"] },
              fromName: { type: ["string", "null"] },
              replyToEmail: { type: ["string", "null"] },
              rejectUnauthorized: { type: "boolean" },
              updatedByName: { type: ["string", "null"] },
              updatedAt: { type: ["string", "null"], format: "date-time" }
            }
          },
          400: errorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = smtpSettingsSchema.parse(request.body);
      return smtpSettingsService.upsertSettings({
        ...body,
        updatedByName: request.auth?.name ?? "unknown"
      });
    }
  );

  app.post(
    "/v1/admin/smtp-settings/test",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "sendAdminSmtpTestEmail",
        tags: ["Admin"],
        summary: "Send SMTP test email",
        security: authSecurity,
        body: {
          type: "object",
          required: ["recipient"],
          properties: {
            recipient: { type: "string" }
          }
        },
        response: {
          200: {
            type: "object",
            required: ["status", "recipients"],
            properties: {
              status: { type: "string", enum: ["sent", "skipped", "failed"] },
              recipients: { type: "array", items: { type: "string" } },
              messageId: { type: "string" },
              reason: { type: "string" },
              error: { type: "string" }
            }
          },
          400: errorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const body = smtpTestSchema.parse(request.body);
      return sendSmtpTestEmail({
        recipient: body.recipient
      });
    }
  );
}
