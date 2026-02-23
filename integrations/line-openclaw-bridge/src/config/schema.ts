import { z } from "zod";

const IntegerStringSchema = z
  .string()
  .regex(/^-?\d+$/, { message: "must be an integer value" });

export const TenantSchema = z.object({
  tenantId: z.string().min(1),
  lineDestination: z.string().min(1),
  lineChannelSecret: z.string().min(1),
  lineAccessToken: z.string().min(1),
  hostPattern: z.string().optional(),
  enabled: z.boolean()
});

export const EnvSchema = z.object({
  PORT: IntegerStringSchema.default("8080"),
  OPENCLAW_BASE_URL: z.string().url(),
  OPENCLAW_TOKEN: z.string().min(1),
  OPENCLAW_AGENT_PATH: z.string().default("/agent"),
  REQUEST_TIMEOUT_MS: IntegerStringSchema.default("20000"),
  FALLBACK_TEXT: z.string().default("系統忙碌中，請稍後再試。"),
  TENANTS_JSON: z.string().min(2)
});
