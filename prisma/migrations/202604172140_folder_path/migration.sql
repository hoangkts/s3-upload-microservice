ALTER TABLE "FileAsset"
ADD COLUMN "folderPath" TEXT NOT NULL DEFAULT '';

CREATE INDEX "FileAsset_folderPath_idx" ON "FileAsset"("folderPath");

UPDATE "FileAsset"
SET "folderPath" = CASE
  WHEN "objectKey" ~ '^[0-9]{4}/[0-9]{2}/[0-9]{2}/' THEN ''
  ELSE regexp_replace("objectKey", '/[0-9]{4}/[0-9]{2}/[0-9]{2}/[^/]+$', '')
END;
