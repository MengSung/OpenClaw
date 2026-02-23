import { buildWebhookUrl, SetupInputSchema } from "./schema.js";
import { renderEnvLocal } from "./render-env.js";

type Deps = {
  ask: (q: string) => Promise<string>;
  writeFile: (path: string, content: string) => Promise<void>;
};

export async function runInteractiveSetup(deps: Deps): Promise<{ webhookUrl: string }> {
  const tenantId = await deps.ask("Tenant ID: ");
  const lineDestination = await deps.ask("LINE destination (from webhook payload): ");
  const lineChannelSecret = await deps.ask("LINE Channel Secret: ");
  const lineAccessToken = await deps.ask("LINE Channel Access Token: ");
  const openclawBaseUrl = await deps.ask("OpenClaw base URL: ");
  const openclawToken = await deps.ask("OpenClaw token: ");
  const portText = await deps.ask("Bridge port (default 8080): ");
  const ngrokBaseUrl = await deps.ask("ngrok public https url: ");
  const normalizedPortText = portText.trim();

  const input = SetupInputSchema.parse({
    tenantId,
    lineDestination,
    lineChannelSecret,
    lineAccessToken,
    openclawBaseUrl,
    openclawToken,
    port: Number(normalizedPortText === "" ? "8080" : normalizedPortText),
    ngrokBaseUrl
  });

  await deps.writeFile(".env.local", `${renderEnvLocal(input)}\n`);

  return {
    webhookUrl: buildWebhookUrl(input.ngrokBaseUrl)
  };
}
