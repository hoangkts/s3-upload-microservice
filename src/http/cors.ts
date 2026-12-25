type CorsRule =
  | {
      type: "exact";
      origin: string;
    }
  | {
      type: "wildcard";
      protocol: string;
      hostnameSuffix: string;
      port: string;
    };

function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/$/, "");
}

function parseWildcardRule(value: string): CorsRule | null {
  const normalized = normalizeOrigin(value);
  const match = normalized.match(/^(https?):\/\/\*\.([^/:]+(?:\.[^/:]+)*)(?::(\d+))?$/i);

  if (!match) {
    return null;
  }

  return {
    type: "wildcard",
    protocol: match[1].toLowerCase(),
    hostnameSuffix: `.${match[2].toLowerCase()}`,
    port: match[3] ?? ""
  };
}

function parseExactRule(value: string): CorsRule | null {
  const normalized = normalizeOrigin(value);

  try {
    const parsed = new URL(normalized);
    return {
      type: "exact",
      origin: parsed.origin
    };
  } catch {
    return null;
  }
}

export function parseCorsRules(input?: string): CorsRule[] {
  if (!input) {
    return [];
  }

  return input
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => parseWildcardRule(item) ?? parseExactRule(item))
    .filter((rule): rule is CorsRule => rule !== null);
}

export function isOriginAllowed(origin: string, rules: CorsRule[]): boolean {
  const normalized = normalizeOrigin(origin);
  let parsed: URL;

  try {
    parsed = new URL(normalized);
  } catch {
    return false;
  }

  const requestOrigin = parsed.origin;
  const requestProtocol = parsed.protocol.replace(":", "").toLowerCase();
  const requestHostname = parsed.hostname.toLowerCase();
  const requestPort = parsed.port;

  return rules.some((rule) => {
    if (rule.type === "exact") {
      return rule.origin === requestOrigin;
    }

    if (rule.protocol !== requestProtocol) {
      return false;
    }

    if (rule.port && rule.port !== requestPort) {
      return false;
    }

    return requestHostname.endsWith(rule.hostnameSuffix) && requestHostname !== rule.hostnameSuffix.slice(1);
  });
}
