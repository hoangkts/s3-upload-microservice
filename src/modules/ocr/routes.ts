import { FastifyPluginAsync } from "fastify";
import { TriggerOcrSchema } from "./schemas";
import { processOcrForFile } from "./service";

export const ocrRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post(
    "/files/:id/ocr",
    {
      schema: {
        operationId: "processStoredFileOcr",
        tags: ["Files"],
        summary: "Process OCR for a stored file",
        description: "Sends the file to the internal Python OCR service and saves the result.",
        params: {
          type: "object",
          properties: {
            id: { type: "string" }
          },
          required: ["id"]
        },
        body: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["raw", "cccd", "document"], default: "raw" },
            force: { type: "boolean", default: false }
          }
        },
        response: {
          200: {
            type: "object",
            properties: {
              success: { type: "boolean" },
              data: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  rawText: { type: "string" },
                  structured: { type: "object", additionalProperties: true },
                  confidence: { type: "number" },
                  ocrEngine: { type: "string" },
                  processedAt: { type: "string" }
                }
              }
            }
          }
        }
      }
    },
    async (request, reply) => {
      const { id } = request.params as { id: string };
      const { type, force } = request.body as { type: "raw" | "cccd" | "document", force: boolean } || { type: "raw", force: false };

      const result = await processOcrForFile(id, type, force);
      
      return reply.send({
        success: true,
        data: result
      });
    }
  );
};
