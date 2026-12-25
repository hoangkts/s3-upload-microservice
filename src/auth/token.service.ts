import { createHash, randomBytes } from "node:crypto";

import { Prisma, TokenMode } from "@prisma/client";
import { nanoid } from "nanoid";

import { env } from "../config/env";
import { prisma } from "../lib/prisma";
import type { AuthContext } from "../types/fastify";
import { adminSessionService } from "./admin-session.service";

type ApiTokenRecord = Prisma.ApiTokenGetPayload<Record<string, never>>;
type RefreshTokenRecord = Prisma.RefreshTokenGetPayload<Record<string, never>>;

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function addDays(days: number): Date {
  return new Date(Date.now() + days * DAY_IN_MS);
}

function createStatusError(message: string, statusCode: number): Error & { statusCode: number } {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
}

export class TokenService {
  private isExpired(token: { expiresAt: Date | null }): boolean {
    return Boolean(token.expiresAt && token.expiresAt.getTime() <= Date.now());
  }

  hashToken(token: string): string {
    return createHash("sha256").update(`${env.TOKEN_HASH_SECRET}:${token}`).digest("hex");
  }

  generateRawToken(prefixBase = "upl"): { value: string; prefix: string } {
    const prefix = `${prefixBase}_${nanoid(10)}`;
    const secret = randomBytes(24).toString("base64url");
    return {
      value: `${prefix}.${secret}`,
      prefix
    };
  }

  buildExpiresAtFromDays(days: number): Date {
    return addDays(days);
  }

  getRefreshTokenName(accessTokenName: string): string {
    return `${accessTokenName}-refresh`;
  }

  async authenticate(rawToken: string | undefined): Promise<AuthContext | null> {
    if (!rawToken) {
      return null;
    }

    const adminSessionAuth = adminSessionService.authenticate(rawToken);
    if (adminSessionAuth) {
      return adminSessionAuth;
    }

    if (env.BOOTSTRAP_ADMIN_TOKEN && rawToken === env.BOOTSTRAP_ADMIN_TOKEN) {
      return {
        tokenId: null,
        name: "bootstrap-admin",
        scopes: ["*"],
        isBootstrapAdmin: true
      };
    }

    const tokenHash = this.hashToken(rawToken);
    const token = await prisma.apiToken.findUnique({
      where: {
        tokenHash
      }
    });

    if (!token || !token.isActive) {
      return null;
    }

    if (this.isExpired(token)) {
      if (token.isActive) {
        await prisma.apiToken.update({
          where: {
            id: token.id
          },
          data: {
            isActive: false
          }
        });
      }

      return null;
    }

    await prisma.apiToken.update({
      where: {
        id: token.id
      },
      data: {
        lastUsedAt: new Date()
      }
    });

    return {
      tokenId: token.id,
      name: token.name,
      scopes: token.scopes,
      isBootstrapAdmin: false
    };
  }

  hasScopes(auth: AuthContext | null, requiredScopes: string[]): boolean {
    if (!auth) {
      return false;
    }

    if (auth.scopes.includes("*")) {
      return true;
    }

    return requiredScopes.every((scope) => auth.scopes.includes(scope));
  }

  async createToken(input: {
    name: string;
    scopes: string[];
    expiresAt?: Date | null;
    mode?: TokenMode;
  }): Promise<{ record: ApiTokenRecord; rawToken: string }> {
    const generated = this.generateRawToken("upl");
    const record = await prisma.apiToken.create({
      data: {
        name: input.name,
        prefix: generated.prefix,
        tokenHash: this.hashToken(generated.value),
        scopes: input.scopes,
        expiresAt: input.expiresAt ?? null,
        mode: input.mode ?? "STATIC"
      } as Prisma.ApiTokenUncheckedCreateInput
    });

    return {
      record,
      rawToken: generated.value
    };
  }

  async listTokens(): Promise<ApiTokenRecord[]> {
    return prisma.apiToken.findMany({
      orderBy: {
        createdAt: "desc"
      }
    });
  }

  async findLatestActiveTokenByName(name: string): Promise<ApiTokenRecord | null> {
    const [token] = await prisma.apiToken.findMany({
      where: {
        name,
        isActive: true
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 1
    });

    return token ?? null;
  }

  async findLatestActiveRefreshTokenByName(name: string): Promise<RefreshTokenRecord | null> {
    const [token] = await prisma.refreshToken.findMany({
      where: {
        name,
        isActive: true
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 1
    });

    return token ?? null;
  }

  async listActiveTokensByName(name: string): Promise<ApiTokenRecord[]> {
    return prisma.apiToken.findMany({
      where: {
        name,
        isActive: true
      },
      orderBy: {
        createdAt: "desc"
      }
    });
  }

  async listActiveRefreshTokensByName(name: string): Promise<RefreshTokenRecord[]> {
    return prisma.refreshToken.findMany({
      where: {
        name,
        isActive: true
      },
      orderBy: {
        createdAt: "desc"
      }
    });
  }

  async rotateToken(
    id: string,
    input: {
      scopes?: string[];
      expiresAt?: Date | null;
      mode?: TokenMode;
    }
  ): Promise<{ oldRecord: ApiTokenRecord; newRecord: ApiTokenRecord; rawToken: string }> {
    const current = await prisma.apiToken.findUnique({
      where: {
        id
      }
    });

    if (!current) {
      throw createStatusError("Token not found", 404);
    }

    if (current.mode === "REFRESHABLE") {
      throw createStatusError(
        "Manual rotate is not supported for REFRESHABLE tokens. Use /v1/tokens/refresh instead.",
        400
      );
    }

    const generated = this.generateRawToken("upl");
    const now = new Date();
    const nextExpiresAt = input.expiresAt === undefined ? current.expiresAt : input.expiresAt;

    const result = await prisma.$transaction(async (tx) => {
      const newRecord = await tx.apiToken.create({
        data: {
          name: current.name,
          prefix: generated.prefix,
          tokenHash: this.hashToken(generated.value),
          scopes: input.scopes ?? current.scopes,
          expiresAt: nextExpiresAt,
          mode: input.mode ?? current.mode
        } as Prisma.ApiTokenUncheckedCreateInput
      });

      const oldRecord = await tx.apiToken.update({
        where: {
          id: current.id
        },
        data: {
          isActive: false,
          rotatedAt: now,
          replacedByTokenId: newRecord.id
        } as Prisma.ApiTokenUncheckedUpdateInput
      });

      return { oldRecord, newRecord };
    });

    return {
      ...result,
      rawToken: generated.value
    };
  }

  async revokeToken(id: string): Promise<ApiTokenRecord> {
    return prisma.apiToken.update({
      where: {
        id
      },
      data: {
        isActive: false,
        revokedAt: new Date()
      } as Prisma.ApiTokenUncheckedUpdateInput
    });
  }

  async revokeTokenFamily(id: string): Promise<ApiTokenRecord> {
    const current = await prisma.apiToken.findUnique({
      where: {
        id
      }
    });

    if (!current) {
      throw createStatusError("Token not found", 404);
    }

    const now = new Date();
    const refreshTokenName = this.getRefreshTokenName(current.name);

    return prisma.$transaction(async (tx) => {
      const currentRecord =
        current.isActive || !current.revokedAt
          ? await tx.apiToken.update({
              where: {
                id: current.id
              },
              data: {
                isActive: false,
                revokedAt: current.revokedAt ?? now
              } as Prisma.ApiTokenUncheckedUpdateInput
            })
          : current;

      await tx.apiToken.updateMany({
        where: {
          name: current.name,
          isActive: true,
          NOT: {
            id: current.id
          }
        },
        data: {
          isActive: false,
          revokedAt: now
        } as Prisma.ApiTokenUncheckedUpdateManyInput
      });

      await tx.refreshToken.updateMany({
        where: {
          name: refreshTokenName,
          isActive: true
        },
        data: {
          isActive: false,
          revokedAt: now
        } as Prisma.RefreshTokenUncheckedUpdateManyInput
      });

      return currentRecord;
    });
  }

  async revokeRefreshToken(id: string): Promise<RefreshTokenRecord> {
    return prisma.refreshToken.update({
      where: {
        id
      },
      data: {
        isActive: false,
        revokedAt: new Date()
      } as Prisma.RefreshTokenUncheckedUpdateInput
    });
  }

  async issueRefreshableTokenSet(input: {
    name: string;
    serviceSlug: string;
    scopes: string[];
    accessTokenTtlDays: number;
    refreshTokenTtlDays: number;
    replaceAccessTokenIds?: string[];
    revokeRefreshTokenIds?: string[];
  }): Promise<{
    accessRecord: ApiTokenRecord;
    rawAccessToken: string;
    refreshRecord: RefreshTokenRecord;
    rawRefreshToken: string;
  }> {
    const accessGenerated = this.generateRawToken("upl");
    const refreshGenerated = this.generateRawToken("upr");
    const accessExpiresAt = this.buildExpiresAtFromDays(input.accessTokenTtlDays);
    const refreshExpiresAt = this.buildExpiresAtFromDays(input.refreshTokenTtlDays);
    const refreshTokenName = this.getRefreshTokenName(input.name);
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const accessRecord = await tx.apiToken.create({
        data: {
          name: input.name,
          prefix: accessGenerated.prefix,
          tokenHash: this.hashToken(accessGenerated.value),
          scopes: input.scopes,
          expiresAt: accessExpiresAt,
          mode: "REFRESHABLE"
        } as Prisma.ApiTokenUncheckedCreateInput
      });

      for (const previousAccessTokenId of input.replaceAccessTokenIds ?? []) {
        await tx.apiToken.update({
          where: {
            id: previousAccessTokenId
          },
          data: {
            isActive: false,
            rotatedAt: now,
            replacedByTokenId: accessRecord.id
          } as Prisma.ApiTokenUncheckedUpdateInput
        });
      }

      const refreshRecord = await tx.refreshToken.create({
        data: {
          name: refreshTokenName,
          prefix: refreshGenerated.prefix,
          tokenHash: this.hashToken(refreshGenerated.value),
          scopes: input.scopes,
          serviceSlug: input.serviceSlug,
          accessTokenName: input.name,
          accessTokenTtlDays: input.accessTokenTtlDays,
          refreshTokenTtlDays: input.refreshTokenTtlDays,
          expiresAt: refreshExpiresAt,
          latestAccessTokenId: accessRecord.id
        } as Prisma.RefreshTokenUncheckedCreateInput
      });

      for (const previousRefreshTokenId of input.revokeRefreshTokenIds ?? []) {
        await tx.refreshToken.update({
          where: {
            id: previousRefreshTokenId
          },
          data: {
            isActive: false,
            revokedAt: now
          } as Prisma.RefreshTokenUncheckedUpdateInput
        });
      }

      return { accessRecord, refreshRecord };
    });

    return {
      ...result,
      rawAccessToken: accessGenerated.value,
      rawRefreshToken: refreshGenerated.value
    };
  }

  async refreshAccessToken(rawRefreshToken: string): Promise<{
    accessRecord: ApiTokenRecord;
    rawAccessToken: string;
    refreshRecord: RefreshTokenRecord;
    rawRefreshToken: string;
    previousRefreshRecord: RefreshTokenRecord;
  }> {
    const tokenHash = this.hashToken(rawRefreshToken);
    const current = await prisma.refreshToken.findUnique({
      where: {
        tokenHash
      }
    });

    if (!current || !current.isActive) {
      throw new Error("Missing or invalid refresh token");
    }

    if (this.isExpired(current)) {
      await prisma.refreshToken.update({
        where: {
          id: current.id
        },
        data: {
          isActive: false,
          revokedAt: new Date()
        } as Prisma.RefreshTokenUncheckedUpdateInput
      });
      throw new Error("Refresh token expired");
    }

    const accessGenerated = this.generateRawToken("upl");
    const refreshGenerated = this.generateRawToken("upr");
    const accessExpiresAt = this.buildExpiresAtFromDays(current.accessTokenTtlDays);
    const refreshExpiresAt = this.buildExpiresAtFromDays(current.refreshTokenTtlDays);
    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
      const accessRecord = await tx.apiToken.create({
        data: {
          name: current.accessTokenName,
          prefix: accessGenerated.prefix,
          tokenHash: this.hashToken(accessGenerated.value),
          scopes: current.scopes,
          expiresAt: accessExpiresAt,
          mode: "REFRESHABLE"
        } as Prisma.ApiTokenUncheckedCreateInput
      });

      if (current.latestAccessTokenId) {
        await tx.apiToken.update({
          where: {
            id: current.latestAccessTokenId
          },
          data: {
            isActive: false,
            rotatedAt: now,
            replacedByTokenId: accessRecord.id
          } as Prisma.ApiTokenUncheckedUpdateInput
        });
      }

      const refreshRecord = await tx.refreshToken.create({
        data: {
          name: current.name,
          prefix: refreshGenerated.prefix,
          tokenHash: this.hashToken(refreshGenerated.value),
          scopes: current.scopes,
          serviceSlug: current.serviceSlug,
          accessTokenName: current.accessTokenName,
          accessTokenTtlDays: current.accessTokenTtlDays,
          refreshTokenTtlDays: current.refreshTokenTtlDays,
          expiresAt: refreshExpiresAt,
          latestAccessTokenId: accessRecord.id
        } as Prisma.RefreshTokenUncheckedCreateInput
      });

      const previousRefreshRecord = await tx.refreshToken.update({
        where: {
          id: current.id
        },
        data: {
          isActive: false,
          lastUsedAt: now,
          rotatedAt: now,
          replacedByRefreshTokenId: refreshRecord.id
        } as Prisma.RefreshTokenUncheckedUpdateInput
      });

      return { accessRecord, refreshRecord, previousRefreshRecord };
    });

    return {
      ...result,
      rawAccessToken: accessGenerated.value,
      rawRefreshToken: refreshGenerated.value
    };
  }
}

export const tokenService = new TokenService();
