import type { FastifyInstance } from "fastify";

import { getBaseUrl } from "../../http/base-url";
import { sendOnboardingApprovalEmail } from "../../lib/mailer";
import {
  authSecurity,
  errorResponseSchema,
  onboardingApprovalResponseSchema,
  onboardingApproveRequestSchema,
  onboardingCreateRequestBodySchema,
  onboardingRequestDeletionSchema,
  onboardingRequestResponseSchema,
  onboardingRejectionBodySchema,
  validationErrorResponseSchema
} from "../../openapi/schemas";
import {
  onboardingApprovalSchema,
  onboardingRejectionSchema,
  onboardingRequestCreateSchema,
  onboardingRequestIdSchema,
  onboardingRequestQuerySchema
} from "./schemas";
import { buildIntegrationKitMarkdown, onboardingService } from "./service";

function serializeRequest(record: Awaited<ReturnType<typeof onboardingService.createRequest>>) {
  return {
    id: record.id,
    appName: record.appName,
    serviceSlug: record.serviceSlug,
    teamName: record.teamName ?? null,
    ownerName: record.ownerName,
    ownerEmail: record.ownerEmail,
    requestedByName: record.requestedByName ?? null,
    requestedByEmail: record.requestedByEmail ?? null,
    environment: record.environment,
    domain: record.domain ?? null,
    integrationKind: record.integrationKind,
    requestedScopes: record.requestedScopes,
    tokenMode: record.tokenMode,
    accessTokenTtlDays: record.accessTokenTtlDays ?? null,
    refreshTokenTtlDays: record.refreshTokenTtlDays ?? null,
    notifyBeforeDays: record.notifyBeforeDays,
    defaultFolderPath: record.defaultFolderPath,
    additionalFolderPaths: record.additionalFolderPaths,
    defaultVisibility: record.defaultVisibility,
    usePresignedUpload: record.usePresignedUpload,
    notes: record.notes ?? null,
    status: record.status,
    reviewNotes: record.reviewNotes ?? null,
    approvedTokenId: record.approvedTokenId ?? null,
    approvedTokenName: record.approvedTokenName ?? null,
    approvedTokenExpiresAt: record.approvedTokenExpiresAt?.toISOString() ?? null,
    approvedRefreshTokenId: record.approvedRefreshTokenId ?? null,
    approvedRefreshTokenName: record.approvedRefreshTokenName ?? null,
    approvedRefreshTokenExpiresAt: record.approvedRefreshTokenExpiresAt?.toISOString() ?? null,
    approvedAt: record.approvedAt?.toISOString() ?? null,
    approvedByName: record.approvedByName ?? null,
    rejectedAt: record.rejectedAt?.toISOString() ?? null,
    rejectedByName: record.rejectedByName ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  };
}

export async function onboardingRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/v1/onboarding-requests",
    {
      schema: {
        operationId: "createOnboardingRequest",
        tags: ["Onboarding"],
        summary: "Create onboarding request",
        description:
          "Public intake form for app teams. Co the chon tokenMode=STATIC de nhan access token co vong doi co dinh, hoac tokenMode=REFRESHABLE de duoc cap access token ngan han + refresh token.",
        body: onboardingCreateRequestBodySchema,
        response: {
          201: onboardingRequestResponseSchema,
          400: validationErrorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const body = onboardingRequestCreateSchema.parse(request.body);
      const created = await onboardingService.createRequest(body);
      return reply.code(201).send(serializeRequest(created));
    }
  );

  app.get(
    "/v1/onboarding-requests",
    {
      preHandler: app.requireScopes(["tokens:read"]),
      schema: {
        operationId: "listOnboardingRequests",
        tags: ["Onboarding"],
        summary: "List onboarding requests",
        security: authSecurity,
        querystring: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["PENDING", "APPROVED", "REJECTED"] }
          }
        },
        response: {
          200: {
            type: "array",
            items: onboardingRequestResponseSchema
          },
          401: errorResponseSchema
        }
      }
    },
    async (request) => {
      const query = onboardingRequestQuerySchema.parse(request.query ?? {});
      const items = await onboardingService.listRequests(query.status);
      return items.map(serializeRequest);
    }
  );

  app.get(
    "/v1/onboarding-requests/:id",
    {
      preHandler: app.requireScopes(["tokens:read"]),
      schema: {
        operationId: "getOnboardingRequest",
        tags: ["Onboarding"],
        summary: "Get onboarding request",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" }
          }
        },
        response: {
          200: onboardingRequestResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = onboardingRequestIdSchema.parse(request.params);
      const item = await onboardingService.getRequest(params.id);
      if (!item) {
        return reply.code(404).send({
          message: "Onboarding request not found"
        });
      }

      return serializeRequest(item);
    }
  );

  app.delete(
    "/v1/onboarding-requests/:id",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "deleteOnboardingRequest",
        tags: ["Onboarding"],
        summary: "Delete onboarding request",
        description:
          "Deletes an onboarding request from the system. Neu request da duoc approve va van con token dang active, endpoint nay se revoke token family truoc khi xoa record.",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" }
          }
        },
        response: {
          200: onboardingRequestDeletionSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = onboardingRequestIdSchema.parse(request.params);

      try {
        return await onboardingService.deleteRequest(params.id);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return reply.code(404).send({ message });
      }
    }
  );

  app.post(
    "/v1/onboarding-requests/:id/approve",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "approveOnboardingRequest",
        tags: ["Onboarding"],
        summary: "Approve onboarding request",
        description:
          "Approves a pending onboarding request and creates credentials using the standard naming convention. STATIC cap access token thong thuong. REFRESHABLE cap access token + refresh token de app goi /v1/tokens/refresh.",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" }
          }
        },
        body: onboardingApproveRequestSchema,
        response: {
          200: onboardingApprovalResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = onboardingRequestIdSchema.parse(request.params);
      const body = onboardingApprovalSchema.parse(request.body ?? {});
      const expiresAt = body.expiresAt ? new Date(body.expiresAt) : body.expiresAt === null ? null : undefined;
      const current = await onboardingService.getRequest(params.id);

      if (!current) {
        return reply.code(404).send({
          message: "Onboarding request not found"
        });
      }

      if (expiresAt && expiresAt.getTime() <= Date.now()) {
        return reply.code(400).send({
          message: "Validation failed",
          issues: {
            fieldErrors: {
              expiresAt: ["expiresAt must be in the future"]
            }
          }
        });
      }

      if ((body.tokenMode ?? current.tokenMode) === "REFRESHABLE" && expiresAt !== undefined) {
        return reply.code(400).send({
          message: "Validation failed",
          issues: {
            fieldErrors: {
              expiresAt: ["expiresAt is not supported when tokenMode is REFRESHABLE"]
            }
          }
        });
      }

      try {
        const approved = await onboardingService.approveRequest(params.id, request.auth!, {
          purpose: body.purpose ?? null,
          scopes: body.scopes,
          tokenMode: body.tokenMode,
          accessTokenTtlDays: body.accessTokenTtlDays ?? undefined,
          refreshTokenTtlDays: body.refreshTokenTtlDays ?? undefined,
          notifyBeforeDays: body.notifyBeforeDays,
          expiresAt,
          reviewNotes: body.reviewNotes ?? null,
          defaultFolderPath: body.defaultFolderPath,
          additionalFolderPaths: body.additionalFolderPaths,
          defaultVisibility: body.defaultVisibility
        });
        const baseUrl = getBaseUrl(request);
        const docsUrl = `${baseUrl}/docs`;
        const integrationUrl = `${baseUrl}/integration`;
        const onboardingUrl = `${baseUrl}/`;
        const demoUrl = "https://upload-demo.example.com";
        const integrationKit = buildIntegrationKitMarkdown({
          baseUrl,
          accessToken: approved.rawToken,
          accessTokenName: approved.tokenRecord.name,
          serviceSlug: approved.request.serviceSlug,
          defaultFolderPath: approved.request.defaultFolderPath,
          defaultVisibility: approved.request.defaultVisibility,
          scopes: approved.tokenRecord.scopes,
          environment: approved.request.environment,
          appName: approved.request.appName,
          docsUrl,
          integrationUrl,
          onboardingUrl,
          demoUrl,
          tokenMode: approved.tokenMode,
          accessTokenExpiresAt: approved.tokenRecord.expiresAt?.toISOString() ?? null,
          refreshToken: approved.rawRefreshToken,
          refreshTokenName: approved.refreshTokenRecord?.name ?? null,
          refreshTokenExpiresAt: approved.refreshTokenRecord?.expiresAt?.toISOString() ?? null,
          accessTokenTtlDays: approved.accessTokenTtlDays ?? null,
          refreshTokenTtlDays: approved.refreshTokenTtlDays ?? null,
          notifyBeforeDays: approved.notifyBeforeDays
        });
        const emailDelivery = await sendOnboardingApprovalEmail({
          request: approved.request,
          tokenName: approved.tokenRecord.name,
          tokenMode: approved.tokenMode,
          integrationKit,
          docs: {
            baseUrl,
            docsUrl,
            integrationUrl,
            onboardingUrl,
            demoUrl
          }
        });

        return reply.send({
          request: serializeRequest(approved.request),
          token: approved.rawToken,
          accessToken: approved.rawToken,
          tokenName: approved.tokenRecord.name,
          accessTokenExpiresAt: approved.tokenRecord.expiresAt?.toISOString() ?? null,
          tokenMode: approved.tokenMode,
          refreshToken: approved.rawRefreshToken,
          refreshTokenName: approved.refreshTokenRecord?.name ?? null,
          refreshTokenExpiresAt: approved.refreshTokenRecord?.expiresAt?.toISOString() ?? null,
          accessTokenTtlDays: approved.accessTokenTtlDays ?? null,
          refreshTokenTtlDays: approved.refreshTokenTtlDays ?? null,
          notifyBeforeDays: approved.notifyBeforeDays,
          integrationKit,
          emailDelivery,
          docs: {
            baseUrl,
            docsUrl,
            integrationUrl,
            onboardingUrl,
            demoUrl
          }
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const statusCode = message.includes("not found") ? 404 : 400;
        return reply.code(statusCode).send({ message });
      }
    }
  );

  app.post(
    "/v1/onboarding-requests/:id/reject",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "rejectOnboardingRequest",
        tags: ["Onboarding"],
        summary: "Reject onboarding request",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" }
          }
        },
        body: onboardingRejectionBodySchema,
        response: {
          200: onboardingRequestResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = onboardingRequestIdSchema.parse(request.params);
      const body = onboardingRejectionSchema.parse(request.body ?? {});

      try {
        const rejected = await onboardingService.rejectRequest(params.id, request.auth!, body.reviewNotes);
        return reply.send(serializeRequest(rejected));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return reply.code(404).send({ message });
      }
    }
  );
}
