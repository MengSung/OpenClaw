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

function parseIntegerEnv(name: string, value: string): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || !Number.isFinite(parsed)) {
    throw new Error(`${name} must be a finite integer`);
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
    port: parseIntegerEnv("PORT", parsed.PORT),
    openclawBaseUrl: parsed.OPENCLAW_BASE_URL,
    openclawToken: parsed.OPENCLAW_TOKEN,
    openclawAgentPath: parsed.OPENCLAW_AGENT_PATH,
    requestTimeoutMs: parseIntegerEnv("REQUEST_TIMEOUT_MS", parsed.REQUEST_TIMEOUT_MS),
    fallbackText: parsed.FALLBACK_TEXT,
    tenants
  };
}
