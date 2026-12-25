ALTER TABLE "FileAsset"
ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "deletedAt" TIMESTAMP(3),
ADD COLUMN "deletedByTokenId" TEXT,
ADD COLUMN "deletedByService" TEXT;

CREATE INDEX "FileAsset_deletedAt_idx" ON "FileAsset"("deletedAt");

CREATE TABLE "FolderPolicy" (
  "id" TEXT NOT NULL,
  "folderPath" TEXT NOT NULL,
  "readServiceNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "manageServiceNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "FolderPolicy_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FolderPolicy_folderPath_key" ON "FolderPolicy"("folderPath");
CREATE INDEX "FolderPolicy_folderPath_idx" ON "FolderPolicy"("folderPath");
