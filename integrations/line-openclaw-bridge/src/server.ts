import Fastify, { type FastifyInstance } from "fastify";
import type { AppConfig } from "./config/load-config.js";
import { OpenClawClient } from "./openclaw/client.js";
import { registerHealthRoute } from "./routes/health.js";
import {
  registerLineWebhookRoute,
  type LineWebhookRouteOptions
} from "./routes/line-webhook.js";

type BuildLineWebhookOptions = Omit<Partial<LineWebhookRouteOptions>, "tenants"> & {
  tenants?: LineWebhookRouteOptions["tenants"];
};

export interface BuildServerOptions {
  config?: AppConfig;
  lineWebhook?: BuildLineWebhookOptions;
}

export function buildServer(options: BuildServerOptions = {}): FastifyInstance {
  const app = Fastify();

  app.addContentTypeParser(
    "application/json",
    { parseAs: "string" },
    (request, body, done) => {
      const rawBody = typeof body === "string" ? body : body.toString();
      const withRawBody = request as typeof request & { rawBody?: string };
      withRawBody.rawBody = rawBody;

      try {
        done(null, JSON.parse(rawBody));
      } catch (error) {
        done(error as Error);
      }
    }
  );

  registerHealthRoute(app);
  registerLineWebhookRoute(app, createLineWebhookOptions(options));

  return app;
}

function createLineWebhookOptions(options: BuildServerOptions): LineWebhookRouteOptions {
  const lineWebhook = options.lineWebhook ?? {};
  const tenants = lineWebhook.tenants ?? options.config?.tenants ?? [];

  return {
    ...lineWebhook,
    tenants,
    fallbackReplyText: lineWebhook.fallbackReplyText ?? options.config?.fallbackText,
    openclawReply:
      lineWebhook.openclawReply ?? createDefaultOpenClawReply(options.config)
  };
}

function createDefaultOpenClawReply(
  config?: AppConfig
): LineWebhookRouteOptions["openclawReply"] {
  if (!config) {
    return undefined;
  }

  const client = new OpenClawClient({
    baseUrl: config.openclawBaseUrl,
    token: config.openclawToken,
    agentPath: config.openclawAgentPath,
    timeoutMs: config.requestTimeoutMs
  });

  return client.reply.bind(client);
}
