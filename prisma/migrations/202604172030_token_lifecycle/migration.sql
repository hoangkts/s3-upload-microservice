ALTER TABLE "ApiToken"
ADD COLUMN "expiresAt" TIMESTAMP(3),
ADD COLUMN "revokedAt" TIMESTAMP(3),
ADD COLUMN "rotatedAt" TIMESTAMP(3),
ADD COLUMN "replacedByTokenId" TEXT;

CREATE INDEX "ApiToken_expiresAt_idx" ON "ApiToken"("expiresAt");
CREATE INDEX "ApiToken_replacedByTokenId_idx" ON "ApiToken"("replacedByTokenId");

ALTER TABLE "ApiToken"
ADD CONSTRAINT "ApiToken_replacedByTokenId_fkey"
FOREIGN KEY ("replacedByTokenId") REFERENCES "ApiToken"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;
