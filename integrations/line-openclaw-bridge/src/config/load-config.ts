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

export function loadConfig(env: Record<string, string | undefined>): AppConfig {
  const parsed = EnvSchema.parse(env);
  const tenantsRaw = JSON.parse(parsed.TENANTS_JSON);
  const tenants = TenantSchema.array().parse(tenantsRaw);

  return {
    port: Number(parsed.PORT),
    openclawBaseUrl: parsed.OPENCLAW_BASE_URL,
    openclawToken: parsed.OPENCLAW_TOKEN,
    openclawAgentPath: parsed.OPENCLAW_AGENT_PATH,
    requestTimeoutMs: Number(parsed.REQUEST_TIMEOUT_MS),
    fallbackText: parsed.FALLBACK_TEXT,
    tenants
  };
}
