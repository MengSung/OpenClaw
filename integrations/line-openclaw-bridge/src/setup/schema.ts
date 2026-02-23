import { z } from "zod";

export const SetupInputSchema = z.object({
  tenantId: z.string().min(1),
  lineDestination: z.string().min(1),
  lineChannelSecret: z.string().min(1),
  lineAccessToken: z.string().min(1),
  openclawBaseUrl: z.string().url(),
  ngrokBaseUrl: z.string().url(),
  openclawToken: z.string().min(1),
  port: z.number().int().min(1).max(65535)
});

export type SetupInput = z.infer<typeof SetupInputSchema>;

export function buildWebhookUrl(ngrokBaseUrl: string): string {
  const url = new URL(ngrokBaseUrl);
  const basePath = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
  url.pathname = `${basePath}/line/webhook`;
  url.search = "";
  url.hash = "";
  return url.toString();
}
