import { UploadServiceClient } from "../sdk/typescript/index";

type Action = "upsert" | "create" | "rotate" | "revoke";

type ParsedArgs = Record<string, string | boolean>;

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {};

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (!value) {
      continue;
    }

    if (!value.startsWith("--")) {
      if (!parsed._action) {
        parsed._action = value;
      }
      continue;
    }

    const key = value.slice(2);
    const next = argv[index + 1];

    if (!next || next.startsWith("--")) {
      parsed[key] = true;
      continue;
    }

    parsed[key] = next;
    index += 1;
  }

  return parsed;
}

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function parseScopes(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function resolveAction(value: string | boolean | undefined): Action {
  if (value === "create" || value === "rotate" || value === "revoke") {
    return value;
  }

  return "upsert";
}

function resolveExpiryIso(input?: string, explicitExpiresAt?: string): string | undefined {
  if (explicitExpiresAt) {
    return new Date(explicitExpiresAt).toISOString();
  }

  const days = Number(input ?? process.env.DEMO_TOKEN_EXPIRES_DAYS ?? "3");
  if (!Number.isFinite(days) || days <= 0) {
    return undefined;
  }

  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + days);
  expiresAt.setHours(23, 59, 59, 0);
  return expiresAt.toISOString();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const action = resolveAction(args._action);
  const baseUrl = String(args.baseUrl ?? process.env.UPLOAD_SERVICE_BASE_URL ?? "https://upload.example.com");
  const adminToken = String(args.adminToken ?? readRequiredEnv("UPLOAD_SERVICE_ADMIN_TOKEN"));
  const name = String(args.name ?? process.env.DEMO_TOKEN_NAME ?? "upload-demo-web");
  const scopes = parseScopes(
    String(args.scopes ?? process.env.DEMO_TOKEN_SCOPES ?? "upload:write,file:read")
  );
  const expiresAt = resolveExpiryIso(
    typeof args.days === "string" ? args.days : undefined,
    typeof args.expiresAt === "string" ? args.expiresAt : undefined
  );

  const client = new UploadServiceClient({
    baseUrl,
    token: adminToken
  });

  const tokens = await client.listApiTokens();
  const current = tokens
    .filter((token) => token.name === name && token.isActive)
    .sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime())[0];

  if (action === "revoke") {
    if (!current) {
      throw new Error(`No active token found for name "${name}"`);
    }

    const revoked = await client.revokeApiToken({ id: current.id });
    console.log(JSON.stringify({ action, name, revoked }, null, 2));
    return;
  }

  let performedAction: "create" | "rotate";
  let result;

  if (action === "create" || (action === "upsert" && !current)) {
    performedAction = "create";
    result = await client.createApiToken({
      name,
      scopes,
      expiresAt: expiresAt ?? null
    });
  } else {
    if (!current) {
      throw new Error(`No active token found for name "${name}"`);
    }

    performedAction = "rotate";
    result = await client.rotateApiToken(
      { id: current.id },
      {
        scopes,
        expiresAt: expiresAt ?? null
      }
    );
  }

  console.log(JSON.stringify({ action: performedAction, baseUrl, ...result }, null, 2));
  console.log("");
  console.log("# Env values");
  console.log(`NEXT_PUBLIC_UPLOAD_SERVICE_BASE_URL=${baseUrl}`);
  console.log(`NEXT_PUBLIC_UPLOAD_SERVICE_TOKEN=${result.token}`);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`manage-demo-token failed: ${message}`);
  process.exitCode = 1;
});
