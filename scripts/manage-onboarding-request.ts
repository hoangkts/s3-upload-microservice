type Action = "list" | "approve" | "reject";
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

function resolveAction(value: string | boolean | undefined): Action {
  if (value === "approve" || value === "reject") {
    return value;
  }

  return "list";
}

function readRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json") ? await response.json() : await response.text();

  if (!response.ok) {
    const text = typeof body === "string" ? body : JSON.stringify(body, null, 2);
    throw new Error(`Request failed (${response.status}): ${text}`);
  }

  return body as T;
}

function parseScopes(value?: string): string[] | undefined {
  if (!value) {
    return undefined;
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const action = resolveAction(args._action);
  const baseUrl = String(args.baseUrl ?? process.env.UPLOAD_SERVICE_BASE_URL ?? "https://upload.example.com");
  const adminToken = String(args.adminToken ?? readRequiredEnv("UPLOAD_SERVICE_ADMIN_TOKEN"));
  const headers = {
    Authorization: `Bearer ${adminToken}`,
    "Content-Type": "application/json"
  };

  if (action === "list") {
    const status = String(args.status ?? "PENDING");
    const items = await requestJson<unknown[]>(`${baseUrl}/v1/onboarding-requests?status=${encodeURIComponent(status)}`, {
      headers
    });
    console.log(JSON.stringify({ action, status, items }, null, 2));
    return;
  }

  const id = String(args.id ?? "").trim();
  if (!id) {
    throw new Error("--id is required for approve/reject");
  }

  if (action === "reject") {
    const reviewNotes = String(args.reviewNotes ?? "").trim();
    if (!reviewNotes) {
      throw new Error("--reviewNotes is required for reject");
    }

    const result = await requestJson(`${baseUrl}/v1/onboarding-requests/${id}/reject`, {
      method: "POST",
      headers,
      body: JSON.stringify({ reviewNotes })
    });
    console.log(JSON.stringify({ action, id, result }, null, 2));
    return;
  }

  const purpose = typeof args.purpose === "string" ? args.purpose : undefined;
  const reviewNotes = typeof args.reviewNotes === "string" ? args.reviewNotes : undefined;
  const expiresAt = typeof args.expiresAt === "string" ? new Date(args.expiresAt).toISOString() : undefined;
  const tokenMode = typeof args.tokenMode === "string" ? args.tokenMode : undefined;
  const accessTokenTtlDays =
    typeof args.accessTokenTtlDays === "string" ? Number(args.accessTokenTtlDays) : undefined;
  const refreshTokenTtlDays =
    typeof args.refreshTokenTtlDays === "string" ? Number(args.refreshTokenTtlDays) : undefined;
  const notifyBeforeDays =
    typeof args.notifyBeforeDays === "string" ? Number(args.notifyBeforeDays) : undefined;
  const defaultFolderPath = typeof args.defaultFolderPath === "string" ? args.defaultFolderPath : undefined;
  const additionalFolderPaths =
    typeof args.additionalFolderPaths === "string"
      ? args.additionalFolderPaths
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : undefined;
  const defaultVisibility = typeof args.defaultVisibility === "string" ? args.defaultVisibility : undefined;
  const scopes = parseScopes(typeof args.scopes === "string" ? args.scopes : undefined);

  const result = await requestJson<{
    token: string;
    tokenName: string;
    integrationKit: string;
  }>(`${baseUrl}/v1/onboarding-requests/${id}/approve`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      purpose,
      reviewNotes,
      expiresAt,
      tokenMode,
      accessTokenTtlDays,
      refreshTokenTtlDays,
      notifyBeforeDays,
      defaultFolderPath,
      additionalFolderPaths,
      defaultVisibility,
      scopes
    })
  });

  console.log(JSON.stringify({ action, id, tokenName: result.tokenName, token: result.token }, null, 2));
  console.log("");
  console.log(result.integrationKit);
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`manage-onboarding-request failed: ${message}`);
  process.exitCode = 1;
});
