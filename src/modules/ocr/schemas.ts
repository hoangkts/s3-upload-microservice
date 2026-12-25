import { z } from "zod";

export const TriggerOcrSchema = z.object({
  fileId: z.string().describe("ID of the FileAsset to process OCR on"),
  type: z.enum(["raw", "cccd", "document"]).default("raw").describe("Type of OCR processing"),
  force: z.boolean().optional().default(false).describe("If true, re-process even if OCR result already exists")
});

export type TriggerOcrInput = z.infer<typeof TriggerOcrSchema>;
