CREATE TYPE "OnboardingRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

CREATE TABLE "OnboardingRequest" (
    "id" TEXT NOT NULL,
    "appName" TEXT NOT NULL,
    "serviceSlug" TEXT NOT NULL,
    "teamName" TEXT,
    "ownerName" TEXT NOT NULL,
    "ownerEmail" TEXT NOT NULL,
    "requestedByName" TEXT,
    "requestedByEmail" TEXT,
    "environment" TEXT NOT NULL,
    "domain" TEXT,
    "integrationKind" TEXT NOT NULL,
    "requestedScopes" TEXT[],
    "defaultFolderPath" TEXT NOT NULL,
    "additionalFolderPaths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "defaultVisibility" "FileVisibility" NOT NULL DEFAULT 'PRIVATE',
    "usePresignedUpload" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "status" "OnboardingRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNotes" TEXT,
    "approvedTokenId" TEXT,
    "approvedTokenName" TEXT,
    "approvedTokenExpiresAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    "approvedByName" TEXT,
    "rejectedAt" TIMESTAMP(3),
    "rejectedByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OnboardingRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OnboardingRequest_status_idx" ON "OnboardingRequest"("status");
CREATE INDEX "OnboardingRequest_serviceSlug_idx" ON "OnboardingRequest"("serviceSlug");
CREATE INDEX "OnboardingRequest_environment_idx" ON "OnboardingRequest"("environment");
