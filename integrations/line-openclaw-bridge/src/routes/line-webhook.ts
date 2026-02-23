import type { FastifyInstance, FastifyRequest } from "fastify";
import type { AppConfig } from "../config/load-config.js";
import { logError } from "../observability/logger.js";
import { fallbackText as defaultFallbackText } from "../reply/fallback.js";
import {
  sendLineReply as defaultSendLineReply,
  type SendLineReplyOptions
} from "../reply/line-reply-client.js";
import { verifyLineSignature } from "../security/verify-line-signature.js";
import {
  resolveTenant as resolveTenantLookup,
  type TenantConfig,
  type TenantResolveInput
} from "../tenants/resolve-tenant.js";
import type { LineMessageEvent, LineWebhookBody, LineWebhookEvent } from "../types/line.js";

type Tenant = AppConfig["tenants"][number];

export type VerifySignatureInput = {
  rawBody: string;
  signature: string;
  tenant: Tenant;
};

export type VerifySignatureFn = (input: VerifySignatureInput) => boolean;
export type ResolveTenantFn = (
  input: TenantResolveInput,
  tenants: Tenant[]
) => Tenant | undefined;
export type OpenClawReplyFn = (
  tenantId: string,
  userId: string,
  text: string
) => Promise<string>;
export type SendReplyFn = (options: SendLineReplyOptions) => Promise<void>;
export type FallbackTextFn = (configured?: string) => string;

export interface LineWebhookRouteOptions {
  tenants: Tenant[];
  fallbackReplyText?: string;
  verifySignature?: VerifySignatureFn;
  resolveTenant?: ResolveTenantFn;
  openclawReply?: OpenClawReplyFn;
  sendReply?: SendReplyFn;
  fallbackText?: FallbackTextFn;
}

export function registerLineWebhookRoute(
  app: FastifyInstance,
  options: LineWebhookRouteOptions
): void {
  const verifySignature = options.verifySignature ?? defaultVerifySignature;
  const resolveTenant = options.resolveTenant ?? defaultResolveTenant;
  const openclawReply = options.openclawReply ?? defaultOpenClawReply;
  const sendReply = options.sendReply ?? defaultSendLineReply;
  const fallbackText = options.fallbackText ?? defaultFallbackText;

  app.post("/line/webhook", async (request, reply) => {
    const body = parseBody(request.body);
    const tenant = resolveTenant(
      {
        destination: body.destination,
        host: getHeaderValue(request.headers.host)
      },
      options.tenants
    );

    if (!tenant) {
      return reply.code(200).send({ ok: true, skipped: "tenant_not_found" });
    }

    const signature = getHeaderValue(request.headers["x-line-signature"]);
    const rawBody = getRawBody(request);
    if (!verifySignature({ rawBody, signature, tenant })) {
      return reply.code(403).send({ ok: false, error: "invalid_signature" });
    }

    void processEvents({
      events: body.events ?? [],
      tenant,
      fallbackReplyText: options.fallbackReplyText,
      fallbackText,
      openclawReply,
      sendReply
    }).catch((error) => {
      logError("LINE webhook async processing failed", {
        tenantId: tenant.tenantId,
        phase: "process_events",
        errorMessage: toErrorMessage(error)
      });
    });

    return reply.code(200).send({ ok: true });
  });
}

function defaultVerifySignature(input: VerifySignatureInput): boolean {
  if (!input.signature || !input.rawBody) {
    return false;
  }

  return verifyLineSignature(
    input.rawBody,
    input.signature,
    input.tenant.lineChannelSecret
  );
}

function defaultResolveTenant(input: TenantResolveInput, tenants: Tenant[]): Tenant | undefined {
  const lookupTenants: TenantConfig[] = tenants.map((tenant) => ({
    tenantId: tenant.tenantId,
    lineDestination: tenant.lineDestination,
    hostPattern: tenant.hostPattern,
    enabled: tenant.enabled
  }));
  const resolved = resolveTenantLookup(input, lookupTenants);
  if (!resolved) {
    return undefined;
  }

  return tenants.find((tenant) => tenant.tenantId === resolved.tenantId);
}

async function defaultOpenClawReply(): Promise<string> {
  throw new Error("OpenClaw dependency not configured");
}

function getRawBody(request: FastifyRequest): string {
  const withRawBody = request as FastifyRequest & { rawBody?: string };
  if (typeof withRawBody.rawBody === "string") {
    return withRawBody.rawBody;
  }
  return "";
}

function getHeaderValue(value: string | string[] | undefined): string {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === "string") {
    return value[0];
  }

  return "";
}

function parseBody(body: unknown): LineWebhookBody {
  if (!body || typeof body !== "object") {
    return {};
  }

  const input = body as { destination?: unknown; events?: unknown };
  return {
    destination: typeof input.destination === "string" ? input.destination : undefined,
    events: Array.isArray(input.events) ? (input.events as LineWebhookEvent[]) : []
  };
}

function isTextMessageEvent(event: LineWebhookEvent): event is LineMessageEvent {
  return (
    event.type === "message" &&
    typeof event.replyToken === "string" &&
    event.replyToken.length > 0 &&
    event.message?.type === "text" &&
    typeof event.message.text === "string"
  );
}

type ProcessEventsInput = {
  events: LineWebhookEvent[];
  tenant: Tenant;
  fallbackReplyText?: string;
  fallbackText: FallbackTextFn;
  openclawReply: OpenClawReplyFn;
  sendReply: SendReplyFn;
};

async function processEvents(input: ProcessEventsInput): Promise<void> {
  for (const event of input.events) {
    if (!isTextMessageEvent(event)) {
      continue;
    }

    const userId = event.source?.userId;
    if (!userId || userId.length === 0) {
      continue;
    }

    const fallbackReply = input.fallbackText(input.fallbackReplyText);
    try {
      const openclawText = await input.openclawReply(
        input.tenant.tenantId,
        userId,
        event.message.text
      );
      const replyText = openclawText.trim().length > 0 ? openclawText : fallbackReply;

      await input.sendReply({
        channelAccessToken: input.tenant.lineAccessToken,
        replyToken: event.replyToken,
        text: replyText
      });
    } catch (error) {
      logError("LINE webhook event processing failed", {
        tenantId: input.tenant.tenantId,
        replyToken: event.replyToken,
        phase: "primary_reply",
        errorMessage: toErrorMessage(error)
      });

      try {
        await input.sendReply({
          channelAccessToken: input.tenant.lineAccessToken,
          replyToken: event.replyToken,
          text: fallbackReply
        });
      } catch (fallbackError) {
        logError("LINE webhook event processing failed", {
          tenantId: input.tenant.tenantId,
          replyToken: event.replyToken,
          phase: "fallback_reply",
          errorMessage: toErrorMessage(fallbackError)
        });
      }
    }
  }
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error && typeof error.message === "string") {
    return error.message;
  }

  return String(error);
}
