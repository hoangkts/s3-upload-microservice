import { prisma } from "../../lib/prisma";
import { storageService } from "../../lib/s3";
import { OcrClient } from "./client";

export async function processOcrForFile(
  fileId: string, 
  type: "raw" | "cccd" | "document" = "raw",
  force: boolean = false
) {
  const fileAsset = await prisma.fileAsset.findUnique({
    where: { id: fileId },
    include: { ocrResult: true }
  });

  if (!fileAsset) {
    throw new Error(`FileAsset ${fileId} not found`);
  }

  if (fileAsset.ocrResult && !force) {
    return fileAsset.ocrResult;
  }

  // Check if it's an image or pdf (PaddleOCR handles pdfs now, but let's check basic support)
  const isSupported = fileAsset.isImage || fileAsset.mimeType === "application/pdf";
  if (!isSupported) {
    throw new Error(`File type ${fileAsset.mimeType} is not supported for OCR`);
  }

  console.log(`Starting OCR (${type}) for file ${fileId}...`);

  try {
    const buffer = await storageService.downloadObjectBuffer(fileAsset.objectKey);
    const result = await OcrClient.processImage(buffer, fileAsset.originalFilename, fileAsset.mimeType, type);

    // Save result to database
    let rawText = "";
    let confidence = 0;

    if (type === "raw") {
      // result is an array of blocks
      if (Array.isArray(result.result)) {
        rawText = result.result.map((b: any) => b.text).join("\n");
        const confs = result.result.map((b: any) => b.confidence).filter(Boolean);
        if (confs.length > 0) {
          confidence = confs.reduce((a: number, b: number) => a + b, 0) / confs.length;
        }
      }
    } else {
      rawText = JSON.stringify(result.data || {});
      confidence = result.confidence || 0;
    }

    const ocrRecord = await prisma.ocrResult.upsert({
      where: { fileId: fileAsset.id },
      create: {
        fileId: fileAsset.id,
        rawText: rawText,
        structured: result.data || result.result || null,
        confidence: confidence,
        ocrEngine: "paddleocr",
      },
      update: {
        rawText: rawText,
        structured: result.data || result.result || null,
        confidence: confidence,
        processedAt: new Date(),
      }
    });

    console.log(`OCR completed for file ${fileId}`);
    return ocrRecord;

  } catch (error) {
    console.error(`Failed to process OCR for ${fileId}:`, error);
    throw error;
  }
}
