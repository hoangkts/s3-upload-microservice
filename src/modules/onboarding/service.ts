import { Prisma, TokenMode } from "@prisma/client";

import { prisma } from "../../lib/prisma";
import { tokenService } from "../../auth/token.service";
import type { AuthContext } from "../../types/fastify";

type OnboardingRequestRecord = Prisma.OnboardingRequestGetPayload<Record<string, never>>;

const DEFAULT_ACCESS_TOKEN_TTL_DAYS = 30;
const DEFAULT_REFRESH_TOKEN_TTL_DAYS = 180;
const DEFAULT_NOTIFY_BEFORE_DAYS = 14;

function createStatusError(message: string, statusCode: number): Error & { statusCode: number } {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
}

function normalizeOptionalText(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function buildTokenName(input: { serviceSlug: string; environment: string; purpose?: string | null }) {
  return `${input.serviceSlug}-${input.environment}${input.purpose ? `-${input.purpose}` : ""}`;
}

function addDays(days: number): Date {
  return tokenService.buildExpiresAtFromDays(days);
}

export function buildIntegrationKitMarkdown(input: {
  baseUrl: string;
  accessToken: string;
  accessTokenName: string;
  serviceSlug: string;
  defaultFolderPath: string;
  defaultVisibility: string;
  scopes: string[];
  environment: string;
  appName: string;
  docsUrl: string;
  integrationUrl: string;
  onboardingUrl: string;
  demoUrl: string;
  tokenMode: TokenMode;
  accessTokenExpiresAt?: string | null;
  refreshToken?: string | null;
  refreshTokenName?: string | null;
  refreshTokenExpiresAt?: string | null;
  accessTokenTtlDays?: number | null;
  refreshTokenTtlDays?: number | null;
  notifyBeforeDays?: number | null;
}) {
  const lines = [
    "# Upload Service Integration Kit",
    "",
    `- App: ${input.appName}`,
    `- Environment: ${input.environment}`,
    `- Token mode: ${input.tokenMode}`,
    `- Base URL: ${input.baseUrl}`,
    `- API token: ${input.accessToken}`,
    `- Access token name: ${input.accessTokenName}`,
    `- sourceService: ${input.serviceSlug}`,
    `- folderPath mac dinh: ${input.defaultFolderPath}`,
    `- visibility mac dinh: ${input.defaultVisibility}`,
    `- accessTokenExpiresAt: ${input.accessTokenExpiresAt ?? "null"}`,
    `- accessTokenTtlDays: ${input.accessTokenTtlDays ?? "null"}`,
    `- notifyBeforeDays: ${input.notifyBeforeDays ?? "null"}`,
    "- scope duoc cap:",
    ...input.scopes.map((scope) => `  - ${scope}`)
  ];

  if (input.tokenMode === "REFRESHABLE") {
    lines.push(
      `- Refresh token: ${input.refreshToken ?? "null"}`,
      `- Refresh token name: ${input.refreshTokenName ?? "null"}`,
      `- refreshTokenExpiresAt: ${input.refreshTokenExpiresAt ?? "null"}`,
      `- refreshTokenTtlDays: ${input.refreshTokenTtlDays ?? "null"}`,
      "",
      "## Refresh flow",
      "- Khi access token sap het han, app goi `POST /v1/tokens/refresh` voi refresh token hien tai.",
      "- API se tra ve access token moi va refresh token moi.",
      "- Sau moi lan refresh, hay cap nhat ca hai token trong secret manager / config store cua ung dung."
    );
  }

  lines.push(
    "",
    "## Token metadata",
    "```json",
    JSON.stringify(
      {
        tokenMode: input.tokenMode,
        accessTokenName: input.accessTokenName,
        sourceService: input.serviceSlug,
        folderPath: input.defaultFolderPath,
        visibility: input.defaultVisibility,
        accessTokenExpiresAt: input.accessTokenExpiresAt ?? null,
        accessTokenTtlDays: input.accessTokenTtlDays ?? null,
        refreshTokenName: input.refreshTokenName ?? null,
        refreshTokenExpiresAt: input.refreshTokenExpiresAt ?? null,
        refreshTokenTtlDays: input.refreshTokenTtlDays ?? null,
        notifyBeforeDays: input.notifyBeforeDays ?? null
      },
      null,
      2
    ),
    "```",
    "",
    "## Tai lieu",
    `- Swagger: ${input.docsUrl}`,
    `- Integration docs: ${input.integrationUrl}`,
    `- Onboarding page: ${input.onboardingUrl}`,
    `- Demo sandbox: ${input.demoUrl}`,
    "",
    "## Quy tac tich hop",
    "- Khong nhung token nay vao frontend public.",
    "- Neu la frontend web, hay di qua BFF/server route cua chinh app.",
    "- Dung `PRIVATE` mac dinh, chi dung `PUBLIC` neu asset can public that su.",
    "- Luon gui `sourceService`, `folderPath`, `visibility`, `tags` khi upload."
  );

  return lines.join("\n");
}

type FileVisibility = "PRIVATE" | "PUBLIC" | "INTERNAL" | "SENSITIVE";

type ResolvedTokenPolicy = {
  tokenMode: TokenMode;
  accessTokenTtlDays: number | null;
  refreshTokenTtlDays: number | null;
  notifyBeforeDays: number;
  accessExpiresAt: Date | null;
};

function resolvePolicy(input: {
  current: OnboardingRequestRecord;
  tokenMode?: TokenMode;
  accessTokenTtlDays?: number | null;
  refreshTokenTtlDays?: number | null;
  notifyBeforeDays?: number;
  expiresAt?: Date | null;
}): ResolvedTokenPolicy {
  const tokenMode = input.tokenMode ?? input.current.tokenMode ?? "STATIC";
  const notifyBeforeDays = input.notifyBeforeDays ?? input.current.notifyBeforeDays ?? DEFAULT_NOTIFY_BEFORE_DAYS;

  let accessTokenTtlDays = input.accessTokenTtlDays ?? input.current.accessTokenTtlDays ?? null;
  let refreshTokenTtlDays = input.refreshTokenTtlDays ?? input.current.refreshTokenTtlDays ?? null;
  let accessExpiresAt = input.expiresAt ?? null;

  if (tokenMode === "REFRESHABLE") {
    accessTokenTtlDays ??= DEFAULT_ACCESS_TOKEN_TTL_DAYS;
    refreshTokenTtlDays ??= DEFAULT_REFRESH_TOKEN_TTL_DAYS;
    accessExpiresAt = addDays(accessTokenTtlDays);
  } else if (accessExpiresAt === null && accessTokenTtlDays) {
    accessExpiresAt = addDays(accessTokenTtlDays);
  }

  return {
    tokenMode,
    accessTokenTtlDays,
    refreshTokenTtlDays: tokenMode === "REFRESHABLE" ? refreshTokenTtlDays : null,
    notifyBeforeDays,
    accessExpiresAt
  };
}

export class OnboardingService {
  async createRequest(input: {
    appName: string;
    serviceSlug: string;
    teamName?: string | null;
    ownerName: string;
    ownerEmail: string;
    requestedByName?: string | null;
    requestedByEmail?: string | null;
    environment: string;
    domain?: string | null;
    integrationKind: string;
    requestedScopes: string[];
    tokenMode: TokenMode;
    accessTokenTtlDays?: number | null;
    refreshTokenTtlDays?: number | null;
    notifyBeforeDays: number;
    defaultFolderPath: string;
    additionalFolderPaths?: string[];
    defaultVisibility: FileVisibility;
    usePresignedUpload: boolean;
    notes?: string | null;
  }): Promise<OnboardingRequestRecord> {
    return prisma.onboardingRequest.create({
      data: {
        ...input,
        teamName: normalizeOptionalText(input.teamName),
        requestedByName: normalizeOptionalText(input.requestedByName),
        requestedByEmail: normalizeOptionalText(input.requestedByEmail),
        domain: normalizeOptionalText(input.domain),
        notes: normalizeOptionalText(input.notes),
        additionalFolderPaths: input.additionalFolderPaths ?? []
      }
    });
  }

  async listRequests(status?: "PENDING" | "APPROVED" | "REJECTED"): Promise<OnboardingRequestRecord[]> {
    return prisma.onboardingRequest.findMany({
      where: status ? { status } : undefined,
      orderBy: {
        createdAt: "desc"
      }
    });
  }

  async getRequest(id: string): Promise<OnboardingRequestRecord | null> {
    return prisma.onboardingRequest.findUnique({
      where: {
        id
      }
    });
  }

  async syncApprovedCredentialsByTokenName(input: {
    accessTokenName: string;
    accessTokenId: string;
    accessTokenExpiresAt: Date | null;
    refreshTokenId?: string | null;
    refreshTokenName?: string | null;
    refreshTokenExpiresAt?: Date | null;
  }) {
    const records = await prisma.onboardingRequest.findMany({
      where: {
        approvedTokenName: input.accessTokenName,
        status: "APPROVED"
      },
      orderBy: {
        updatedAt: "desc"
      }
    });

    if (records.length === 0) {
      return [];
    }

    return Promise.all(
      records.map((record) =>
        prisma.onboardingRequest.update({
          where: {
            id: record.id
          },
          data: {
            approvedTokenId: input.accessTokenId,
            approvedTokenExpiresAt: input.accessTokenExpiresAt,
            approvedRefreshTokenId: input.refreshTokenId ?? null,
            approvedRefreshTokenName: input.refreshTokenName ?? null,
            approvedRefreshTokenExpiresAt: input.refreshTokenExpiresAt ?? null,
            accessExpiryReminderSentAt: null,
            refreshExpiryReminderSentAt: null
          }
        })
      )
    );
  }

  async approveRequest(
    id: string,
    auth: AuthContext,
    input: {
      purpose?: string | null;
      scopes?: string[];
      tokenMode?: TokenMode;
      accessTokenTtlDays?: number | null;
      refreshTokenTtlDays?: number | null;
      notifyBeforeDays?: number;
      expiresAt?: Date | null;
      reviewNotes?: string | null;
      defaultFolderPath?: string;
      additionalFolderPaths?: string[];
      defaultVisibility?: FileVisibility;
    }
  ) {
    const current = await prisma.onboardingRequest.findUnique({
      where: {
        id
      }
    });

    if (!current) {
      throw new Error("Onboarding request not found");
    }

    if (current.status !== "PENDING") {
      throw new Error("Only pending onboarding requests can be approved");
    }

    const tokenName = buildTokenName({
      serviceSlug: current.serviceSlug,
      environment: current.environment,
      purpose: input.purpose ?? null
    });
    const nextTokenMode = input.tokenMode ?? current.tokenMode ?? "STATIC";

    if (nextTokenMode === "REFRESHABLE" && input.expiresAt !== undefined) {
      throw createStatusError("expiresAt is not supported when tokenMode is REFRESHABLE", 400);
    }

    const policy = resolvePolicy({
      current,
      tokenMode: nextTokenMode,
      accessTokenTtlDays: input.accessTokenTtlDays,
      refreshTokenTtlDays: input.refreshTokenTtlDays,
      notifyBeforeDays: input.notifyBeforeDays,
      expiresAt: input.expiresAt
    });
    const scopes = input.scopes ?? current.requestedScopes;
    const refreshTokenName = tokenService.getRefreshTokenName(tokenName);
    const existingAccessTokens = await tokenService.listActiveTokensByName(tokenName);
    const existingRefreshTokens = await tokenService.listActiveRefreshTokensByName(refreshTokenName);
    const existingAccessToken = existingAccessTokens[0] ?? null;
    const existingRefreshToken = existingRefreshTokens[0] ?? null;

    const credentials =
      policy.tokenMode === "REFRESHABLE"
        ? await tokenService.issueRefreshableTokenSet({
            name: tokenName,
            serviceSlug: current.serviceSlug,
            scopes,
            accessTokenTtlDays: policy.accessTokenTtlDays ?? DEFAULT_ACCESS_TOKEN_TTL_DAYS,
            refreshTokenTtlDays: policy.refreshTokenTtlDays ?? DEFAULT_REFRESH_TOKEN_TTL_DAYS,
            replaceAccessTokenIds: existingAccessTokens.map((token) => token.id),
            revokeRefreshTokenIds: existingRefreshTokens.map((token) => token.id)
          })
        : null;

    const staticTokenResult =
      policy.tokenMode === "STATIC"
        ? existingAccessToken
          ? await tokenService.rotateToken(existingAccessToken.id, {
              scopes,
              expiresAt: policy.accessExpiresAt,
              mode: "STATIC"
            })
          : await tokenService.createToken({
              name: tokenName,
              scopes,
              expiresAt: policy.accessExpiresAt,
              mode: "STATIC"
            })
        : null;

    if (policy.tokenMode === "STATIC" && existingRefreshToken) {
      await tokenService.revokeRefreshToken(existingRefreshToken.id);
    }

    const tokenRecord =
      policy.tokenMode === "REFRESHABLE"
        ? credentials!.accessRecord
        : "newRecord" in staticTokenResult!
          ? staticTokenResult!.newRecord
          : staticTokenResult!.record;
    const rawToken = policy.tokenMode === "REFRESHABLE" ? credentials!.rawAccessToken : staticTokenResult!.rawToken;

    const updated = await prisma.onboardingRequest.update({
      where: {
        id
      },
      data: {
        requestedScopes: scopes,
        tokenMode: policy.tokenMode,
        accessTokenTtlDays: policy.accessTokenTtlDays,
        refreshTokenTtlDays: policy.refreshTokenTtlDays,
        notifyBeforeDays: policy.notifyBeforeDays,
        defaultFolderPath: input.defaultFolderPath ?? current.defaultFolderPath,
        additionalFolderPaths: input.additionalFolderPaths ?? current.additionalFolderPaths,
        defaultVisibility: input.defaultVisibility ?? current.defaultVisibility,
        reviewNotes: normalizeOptionalText(input.reviewNotes),
        status: "APPROVED",
        approvedAt: new Date(),
        approvedByName: auth.name,
        approvedTokenId: tokenRecord.id,
        approvedTokenName: tokenRecord.name,
        approvedTokenExpiresAt: tokenRecord.expiresAt,
        approvedRefreshTokenId: credentials?.refreshRecord.id ?? null,
        approvedRefreshTokenName: credentials?.refreshRecord.name ?? null,
        approvedRefreshTokenExpiresAt: credentials?.refreshRecord.expiresAt ?? null,
        accessExpiryReminderSentAt: null,
        refreshExpiryReminderSentAt: null,
        rejectedAt: null,
        rejectedByName: null
      }
    });

    return {
      request: updated,
      tokenMode: policy.tokenMode,
      rawToken,
      tokenRecord,
      rawRefreshToken: credentials?.rawRefreshToken ?? null,
      refreshTokenRecord: credentials?.refreshRecord ?? null,
      accessTokenTtlDays: policy.accessTokenTtlDays,
      refreshTokenTtlDays: policy.refreshTokenTtlDays,
      notifyBeforeDays: policy.notifyBeforeDays
    };
  }

  async rejectRequest(id: string, auth: AuthContext, reviewNotes: string) {
    const current = await prisma.onboardingRequest.findUnique({
      where: {
        id
      }
    });

    if (!current) {
      throw new Error("Onboarding request not found");
    }

    return prisma.onboardingRequest.update({
      where: {
        id
      },
      data: {
        status: "REJECTED",
        reviewNotes: reviewNotes.trim(),
        rejectedAt: new Date(),
        rejectedByName: auth.name
      }
    });
  }

  async deleteRequest(id: string): Promise<{ id: string; deleted: true; revokedTokenFamily: boolean }> {
    const current = await prisma.onboardingRequest.findUnique({
      where: {
        id
      }
    });

    if (!current) {
      throw new Error("Onboarding request not found");
    }

    let revokedTokenFamily = false;

    if (current.approvedTokenId) {
      try {
        await tokenService.revokeTokenFamily(current.approvedTokenId);
        revokedTokenFamily = true;
      } catch (error) {
        if (!(error instanceof Error && error.message === "Token not found")) {
          throw error;
        }
      }
    }

    await prisma.onboardingRequest.delete({
      where: {
        id
      }
    });

    return {
      id,
      deleted: true,
      revokedTokenFamily
    };
  }

  async listRequestsNeedingExpiryReminder(now = new Date()): Promise<
    Array<{
      request: OnboardingRequestRecord;
      reminderType: "ACCESS" | "REFRESH";
      expiresAt: Date;
    }>
  > {
    const requests = await prisma.onboardingRequest.findMany({
      where: {
        status: "APPROVED"
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return requests.flatMap((request) => {
      const notifyBeforeDays = request.notifyBeforeDays ?? DEFAULT_NOTIFY_BEFORE_DAYS;
      const accessCutoff = new Date(now.getTime() + notifyBeforeDays * 24 * 60 * 60 * 1000);
      const reminders: Array<{
        request: OnboardingRequestRecord;
        reminderType: "ACCESS" | "REFRESH";
        expiresAt: Date;
      }> = [];

      if (
        request.tokenMode === "STATIC" &&
        request.approvedTokenExpiresAt &&
        request.approvedTokenExpiresAt.getTime() <= accessCutoff.getTime() &&
        (!request.accessExpiryReminderSentAt ||
          request.accessExpiryReminderSentAt.getTime() < request.approvedTokenExpiresAt.getTime()) &&
        request.approvedTokenExpiresAt.getTime() > now.getTime()
      ) {
        reminders.push({
          request,
          reminderType: "ACCESS",
          expiresAt: request.approvedTokenExpiresAt
        });
      }

      if (
        request.tokenMode === "REFRESHABLE" &&
        request.approvedRefreshTokenExpiresAt &&
        request.approvedRefreshTokenExpiresAt.getTime() <= accessCutoff.getTime() &&
        (!request.refreshExpiryReminderSentAt ||
          request.refreshExpiryReminderSentAt.getTime() < request.approvedRefreshTokenExpiresAt.getTime()) &&
        request.approvedRefreshTokenExpiresAt.getTime() > now.getTime()
      ) {
        reminders.push({
          request,
          reminderType: "REFRESH",
          expiresAt: request.approvedRefreshTokenExpiresAt
        });
      }

      return reminders;
    });
  }

  async markExpiryReminderSent(id: string, reminderType: "ACCESS" | "REFRESH") {
    return prisma.onboardingRequest.update({
      where: {
        id
      },
      data:
        reminderType === "ACCESS"
          ? {
              accessExpiryReminderSentAt: new Date()
            }
          : {
              refreshExpiryReminderSentAt: new Date()
            }
    });
  }
}

export const onboardingService = new OnboardingService();
