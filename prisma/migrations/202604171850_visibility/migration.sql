-- CreateEnum
CREATE TYPE "FileVisibility" AS ENUM ('PRIVATE', 'PUBLIC', 'INTERNAL', 'SENSITIVE');

-- AlterTable
ALTER TABLE "FileAsset"
ADD COLUMN "visibility" "FileVisibility" NOT NULL DEFAULT 'PRIVATE';

-- CreateIndex
CREATE INDEX "FileAsset_visibility_idx" ON "FileAsset"("visibility");
