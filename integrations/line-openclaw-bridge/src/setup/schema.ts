import { z } from "zod";

export const SetupInputSchema = z.object({
  tenantId: z.string().min(1),
  lineDestination: z.string().min(1),
  lineChannelSecret: z.string().min(1),
  lineAccessToken: z.string().min(1),
  openclawBaseUrl: z.string().url(),
  ngrokBaseUrl: z
    .string()
    .url()
    .refine((value) => new URL(value).protocol === "https:", {
      message: "ngrokBaseUrl must be an https URL"
    }),
  openclawToken: z.string().min(1),
  port: z.number().int().min(1).max(65535)
});

export type SetupInput = z.infer<typeof SetupInputSchema>;

export function buildWebhookUrl(ngrokBaseUrl: string): string {
  const url = new URL(ngrokBaseUrl);
  const webhookPath = "/line/webhook";
  const basePath = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
  const nextPath = basePath.endsWith(webhookPath) ? basePath : `${basePath}${webhookPath}`;
  url.pathname = nextPath;
  url.search = "";
  url.hash = "";
  return url.toString();
}
