import { createHmac, timingSafeEqual } from "node:crypto";

import { env } from "../config/env";
import type { AuthContext } from "../types/fastify";

type AdminSessionPayload = {
  type: "admin-session";
  sub: "admin-portal";
  exp: number;
  scopes: string[];
};

function toBase64Url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function fromBase64Url<T>(value: string): T {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as T;
}

function createSignature(payloadPart: string) {
  return createHmac("sha256", env.TOKEN_HASH_SECRET).update(`admin-session:${payloadPart}`).digest("base64url");
}

function secureEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}

export class AdminSessionService {
  isEnabled() {
    return Boolean(env.ADMIN_PORTAL_PASSWORD);
  }

  createSessionToken() {
    const payload: AdminSessionPayload = {
      type: "admin-session",
      sub: "admin-portal",
      exp: Date.now() + env.ADMIN_PORTAL_SESSION_TTL_MINUTES * 60 * 1000,
      scopes: ["tokens:read", "tokens:write"]
    };
    const payloadPart = toBase64Url(JSON.stringify(payload));
    const signature = createSignature(payloadPart);

    return {
      token: `adm_${payloadPart}.${signature}`,
      expiresAt: new Date(payload.exp).toISOString()
    };
  }

  login(password: string | undefined) {
    if (!this.isEnabled()) {
      throw new Error("Admin portal login is not configured");
    }

    if (!password || !secureEqual(password, env.ADMIN_PORTAL_PASSWORD!)) {
      return null;
    }

    return this.createSessionToken();
  }

  authenticate(rawToken: string | undefined): AuthContext | null {
    if (!rawToken || !rawToken.startsWith("adm_")) {
      return null;
    }

    const token = rawToken.slice(4);
    const separatorIndex = token.indexOf(".");
    if (separatorIndex <= 0) {
      return null;
    }

    const payloadPart = token.slice(0, separatorIndex);
    const signaturePart = token.slice(separatorIndex + 1);
    const expectedSignature = createSignature(payloadPart);

    if (!secureEqual(signaturePart, expectedSignature)) {
      return null;
    }

    const payload = fromBase64Url<AdminSessionPayload>(payloadPart);
    if (payload.type !== "admin-session" || payload.sub !== "admin-portal") {
      return null;
    }

    if (payload.exp <= Date.now()) {
      return null;
    }

    return {
      tokenId: null,
      name: "admin-portal",
      scopes: payload.scopes,
      isBootstrapAdmin: false
    };
  }
}

export const adminSessionService = new AdminSessionService();
