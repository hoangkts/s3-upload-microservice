import type { FastifyInstance } from "fastify";
import { z } from "zod";

import {
  authSecurity,
  errorResponseSchema,
  exampleValues,
  refreshTokenRequestSchema,
  refreshTokenResponseSchema,
  tokenListItemSchema,
  tokenResponseSchema,
  tokenRotateRequestSchema,
  tokenRevocationSchema,
  validationErrorResponseSchema
} from "../../openapi/schemas";
import { tokenService } from "../../auth/token.service";
import { onboardingService } from "../onboarding/service";

const createTokenSchema = z.object({
  name: z.string().min(2).max(100),
  scopes: z.array(z.string().min(1)).min(1),
  expiresAt: z.iso.datetime().optional().nullable()
});

const rotateTokenSchema = z.object({
  scopes: z.array(z.string().min(1)).min(1).optional(),
  expiresAt: z.iso.datetime().optional().nullable()
});

const refreshAccessTokenSchema = z.object({
  refreshToken: z.string().min(10)
});

function serializeTokenWithSecret(result: Awaited<ReturnType<typeof tokenService.createToken>>) {
  return {
    id: result.record.id,
    name: result.record.name,
    prefix: result.record.prefix,
    scopes: result.record.scopes,
    mode: result.record.mode,
    isActive: result.record.isActive,
    expiresAt: result.record.expiresAt?.toISOString() ?? null,
    token: result.rawToken,
    createdAt: result.record.createdAt.toISOString()
  };
}

function serializeTokenListItem(token: Awaited<ReturnType<typeof tokenService.listTokens>>[number]) {
  return {
    id: token.id,
    name: token.name,
    prefix: token.prefix,
    scopes: token.scopes,
    mode: token.mode,
    isActive: token.isActive,
    expiresAt: token.expiresAt?.toISOString() ?? null,
    lastUsedAt: token.lastUsedAt?.toISOString() ?? null,
    revokedAt: token.revokedAt?.toISOString() ?? null,
    rotatedAt: token.rotatedAt?.toISOString() ?? null,
    replacedByTokenId: token.replacedByTokenId ?? null,
    createdAt: token.createdAt.toISOString()
  };
}

function parseOptionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  return new Date(value);
}

function buildExpiresAtValidationError() {
  return {
    message: "Validation failed",
    issues: {
      formErrors: [],
      fieldErrors: {
        expiresAt: ["expiresAt must be in the future"]
      }
    }
  };
}

export async function tokenRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    "/v1/tokens",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "createApiToken",
        tags: ["Tokens"],
        summary: "Create API token",
        description:
          "Requires `tokens:write` scope or the bootstrap admin token. Endpoint nay chu yeu dung cho STATIC service token va tooling noi bo.",
        security: authSecurity,
        body: {
          type: "object",
          required: ["name", "scopes"],
          properties: {
            name: { type: "string", minLength: 2, maxLength: 100 },
            scopes: { type: "array", items: { type: "string" }, minItems: 1 },
            expiresAt: { type: ["string", "null"], format: "date-time" }
          },
          example: exampleValues.createTokenRequest
        },
        response: {
          201: tokenResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const body = createTokenSchema.parse(request.body);
      const expiresAt = parseOptionalDate(body.expiresAt);

      if (expiresAt && expiresAt.getTime() <= Date.now()) {
        return reply.code(400).send(buildExpiresAtValidationError());
      }

      const result = await tokenService.createToken({
        name: body.name,
        scopes: body.scopes,
        expiresAt
      });

      return reply.code(201).send(serializeTokenWithSecret(result));
    }
  );

  app.get(
    "/v1/tokens",
    {
      preHandler: app.requireScopes(["tokens:read"]),
      schema: {
        operationId: "listApiTokens",
        tags: ["Tokens"],
        summary: "List API tokens",
        description: "Returns token metadata without exposing stored token secrets.",
        security: authSecurity,
        response: {
          200: {
            type: "array",
            items: tokenListItemSchema,
            example: [tokenListItemSchema.example]
          },
          401: errorResponseSchema
        }
      }
    },
    async () => {
      const tokens = await tokenService.listTokens();

      return tokens.map(serializeTokenListItem);
    }
  );

  app.post(
    "/v1/tokens/:id/rotate",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "rotateApiToken",
        tags: ["Tokens"],
        summary: "Rotate API token",
        description:
          "Revokes the current secret, creates a replacement token, and returns the new raw token once. Dung cho STATIC token hoac truong hop van hanh can rotate thu cong.",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "tok_exampleyyyyyyyyyyyyyyyyyy" }
          },
          example: {
            id: "tok_exampleyyyyyyyyyyyyyyyyyy"
          }
        },
        body: tokenRotateRequestSchema,
        response: {
          200: tokenResponseSchema,
          400: validationErrorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = z.object({ id: z.string().min(1) }).parse(request.params);
      const body = rotateTokenSchema.parse(request.body ?? {});
      const expiresAt = parseOptionalDate(body.expiresAt);

      if (expiresAt && expiresAt.getTime() <= Date.now()) {
        return reply.code(400).send(buildExpiresAtValidationError());
      }

      try {
        const result = await tokenService.rotateToken(params.id, {
          scopes: body.scopes,
          expiresAt
        });

        return reply.send(
          serializeTokenWithSecret({
            record: result.newRecord,
            rawToken: result.rawToken
          })
        );
      } catch (error) {
        if (error instanceof Error && "statusCode" in error && error.statusCode === 400) {
          return reply.code(400).send({
            message: "Validation failed",
            issues: {
              formErrors: [error.message],
              fieldErrors: {}
            }
          });
        }

        throw error;
      }
    }
  );

  app.delete(
    "/v1/tokens/:id",
    {
      preHandler: app.requireScopes(["tokens:write"]),
      schema: {
        operationId: "revokeApiToken",
        tags: ["Tokens"],
        summary: "Revoke API token",
        security: authSecurity,
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string", example: "tok_exampleyyyyyyyyyyyyyyyyyy" }
          },
          example: {
            id: "tok_exampleyyyyyyyyyyyyyyyyyy"
          }
        },
        response: {
          200: tokenRevocationSchema,
          400: errorResponseSchema,
          401: errorResponseSchema,
          404: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const params = z.object({ id: z.string().min(1) }).parse(request.params);
      try {
        const token = await tokenService.revokeTokenFamily(params.id);

        return reply.send({
          id: token.id,
          isActive: token.isActive,
          revokedAt: token.revokedAt?.toISOString() ?? null
        });
      } catch (error) {
        if (error instanceof Error && "statusCode" in error) {
          if (error.statusCode === 400) {
            return reply.code(400).send({
              message: error.message
            });
          }

          if (error.statusCode === 404) {
            return reply.code(404).send({
              message: error.message
            });
          }
        }

        throw error;
      }
    }
  );

  app.post(
    "/v1/tokens/refresh",
    {
      schema: {
        operationId: "refreshApiToken",
        tags: ["Tokens"],
        summary: "Refresh access token",
        description:
          "Uses a refresh token issued for a REFRESHABLE onboarding request to rotate both the access token and the refresh token. Sau moi lan refresh, hay luu lai cap token moi va bo cap cu.",
        body: refreshTokenRequestSchema,
        response: {
          200: refreshTokenResponseSchema,
          401: errorResponseSchema
        }
      }
    },
    async (request, reply) => {
      const body = refreshAccessTokenSchema.parse(request.body ?? {});

      try {
        const refreshed = await tokenService.refreshAccessToken(body.refreshToken);
        await onboardingService.syncApprovedCredentialsByTokenName({
          accessTokenName: refreshed.accessRecord.name,
          accessTokenId: refreshed.accessRecord.id,
          accessTokenExpiresAt: refreshed.accessRecord.expiresAt,
          refreshTokenId: refreshed.refreshRecord.id,
          refreshTokenName: refreshed.refreshRecord.name,
          refreshTokenExpiresAt: refreshed.refreshRecord.expiresAt
        });

        return reply.send({
          token: refreshed.rawAccessToken,
          accessToken: refreshed.rawAccessToken,
          accessTokenExpiresAt: refreshed.accessRecord.expiresAt?.toISOString() ?? null,
          tokenName: refreshed.accessRecord.name,
          refreshToken: refreshed.rawRefreshToken,
          refreshTokenName: refreshed.refreshRecord.name,
          refreshTokenExpiresAt: refreshed.refreshRecord.expiresAt.toISOString(),
          scopes: refreshed.accessRecord.scopes,
          mode: refreshed.accessRecord.mode,
          createdAt: refreshed.accessRecord.createdAt.toISOString()
        });
      } catch (error) {
        return reply.code(401).send({
          message: error instanceof Error ? error.message : String(error)
        });
      }
    }
  );
}
