import fp from "fastify-plugin";

import { tokenService } from "./token.service";

function extractToken(headers: Record<string, unknown>): string | undefined {
  const authHeader = headers.authorization;
  if (typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  const fallback = headers["x-api-token"];
  return typeof fallback === "string" ? fallback.trim() : undefined;
}

export const authPlugin = fp(async (app) => {
  app.decorateRequest("auth", null);

  app.addHook("preHandler", async (request) => {
    request.auth = await tokenService.authenticate(extractToken(request.headers));
  });

  app.decorate("requireScopes", (scopes: string[] = []) => {
    return async (request, reply) => {
      const isAllowed = tokenService.hasScopes(request.auth, scopes);

      if (!isAllowed) {
        return reply.code(401).send({
          message: scopes.length > 0 ? "Missing or invalid API token" : "Unauthorized"
        });
      }
    };
  });
});
