import { EnvSchema, TenantSchema } from "./schema.js";

export type AppConfig = {
  port: number;
  openclawBaseUrl: string;
  openclawToken: string;
  openclawAgentPath: string;
  requestTimeoutMs: number;
  fallbackText: string;
  tenants: Array<{
    tenantId: string;
    lineDestination: string;
    lineChannelSecret: string;
    lineAccessToken: string;
    hostPattern?: string;
    enabled: boolean;
  }>;
};

type IntegerBounds = {
  min?: number;
  max?: number;
};

function parseIntegerEnv(name: string, value: string, bounds: IntegerBounds = {}): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || !Number.isFinite(parsed)) {
    throw new Error(`${name} must be a finite integer`);
  }
  if (typeof bounds.min === "number" && parsed < bounds.min) {
    throw new Error(`${name} must be >= ${bounds.min}`);
  }
  if (typeof bounds.max === "number" && parsed > bounds.max) {
    throw new Error(`${name} must be <= ${bounds.max}`);
  }

  return parsed;
}

function parseTenantsJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("TENANTS_JSON must be valid JSON");
  }
}

export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const parsed = EnvSchema.parse(env);
  const tenantsRaw = parseTenantsJson(parsed.TENANTS_JSON);
  const tenants = TenantSchema.array().parse(tenantsRaw);

  return {
    port: parseIntegerEnv("PORT", parsed.PORT, { min: 1, max: 65535 }),
    openclawBaseUrl: parsed.OPENCLAW_BASE_URL,
    openclawToken: parsed.OPENCLAW_TOKEN,
    openclawAgentPath: parsed.OPENCLAW_AGENT_PATH,
    requestTimeoutMs: parseIntegerEnv("REQUEST_TIMEOUT_MS", parsed.REQUEST_TIMEOUT_MS, {
      min: 1,
      max: 2147483647
    }),
    fallbackText: parsed.FALLBACK_TEXT,
    tenants
  };
}
