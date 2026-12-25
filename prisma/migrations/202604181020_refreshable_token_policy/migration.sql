CREATE TYPE "TokenMode" AS ENUM ('STATIC', 'REFRESHABLE');

ALTER TABLE "ApiToken"
ADD COLUMN     "mode" "TokenMode" NOT NULL DEFAULT 'STATIC';

CREATE TABLE "RefreshToken" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "scopes" TEXT[],
    "serviceSlug" TEXT NOT NULL,
    "accessTokenName" TEXT NOT NULL,
    "accessTokenTtlDays" INTEGER NOT NULL,
    "refreshTokenTtlDays" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "lastUsedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "rotatedAt" TIMESTAMP(3),
    "replacedByRefreshTokenId" TEXT,
    "latestAccessTokenId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "OnboardingRequest"
ADD COLUMN     "tokenMode" "TokenMode" NOT NULL DEFAULT 'STATIC',
ADD COLUMN     "accessTokenTtlDays" INTEGER,
ADD COLUMN     "refreshTokenTtlDays" INTEGER,
ADD COLUMN     "notifyBeforeDays" INTEGER NOT NULL DEFAULT 14,
ADD COLUMN     "approvedRefreshTokenId" TEXT,
ADD COLUMN     "approvedRefreshTokenName" TEXT,
ADD COLUMN     "approvedRefreshTokenExpiresAt" TIMESTAMP(3),
ADD COLUMN     "accessExpiryReminderSentAt" TIMESTAMP(3),
ADD COLUMN     "refreshExpiryReminderSentAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "RefreshToken_prefix_key" ON "RefreshToken"("prefix");
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");
CREATE INDEX "RefreshToken_isActive_idx" ON "RefreshToken"("isActive");
CREATE INDEX "RefreshToken_expiresAt_idx" ON "RefreshToken"("expiresAt");
CREATE INDEX "RefreshToken_replacedByRefreshTokenId_idx" ON "RefreshToken"("replacedByRefreshTokenId");
CREATE INDEX "RefreshToken_accessTokenName_idx" ON "RefreshToken"("accessTokenName");

ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_latestAccessTokenId_fkey" FOREIGN KEY ("latestAccessTokenId") REFERENCES "ApiToken"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_replacedByRefreshTokenId_fkey" FOREIGN KEY ("replacedByRefreshTokenId") REFERENCES "RefreshToken"("id") ON DELETE SET NULL ON UPDATE CASCADE;
