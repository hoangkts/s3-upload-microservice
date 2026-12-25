import type { FastifyInstance } from "fastify";

import { healthResponseSchema } from "../../openapi/schemas";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    "/health",
    {
      schema: {
        operationId: "getHealth",
        tags: ["System"],
        summary: "Health check",
        response: {
          200: healthResponseSchema
        }
      }
    },
    async () => {
      return {
        status: "ok",
        service: "upload-service",
        timestamp: new Date().toISOString()
      };
    }
  );
}
