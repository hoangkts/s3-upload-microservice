import type { FastifyRequest } from "fastify";

import { env } from "../config/env";

export function getBaseUrl(request?: FastifyRequest): string {
  const explicit = process.env.PUBLIC_BASE_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/$/, "");
  }

  if (!request) {
    return `http://localhost:${env.PORT}`;
  }

  const forwardedProto = request.headers["x-forwarded-proto"];
  const forwardedHost = request.headers["x-forwarded-host"];
  const protocol =
    (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto) ??
    request.protocol ??
    "http";
  const host =
    (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) ??
    request.headers.host ??
    `localhost:${env.PORT}`;

  return `${protocol}://${host}`;
}
