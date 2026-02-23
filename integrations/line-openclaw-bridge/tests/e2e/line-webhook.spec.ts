import { describe, expect, it, vi } from "vitest";
import { buildServer } from "../../src/server.js";

const tenant = {
  tenantId: "tenant-1",
  lineDestination: "dest-1",
  lineChannelSecret: "secret-1",
  lineAccessToken: "line-token-1",
  enabled: true
};

const webhookPayload = {
  destination: "dest-1",
  events: [
    {
      type: "message",
      replyToken: "reply-token-1",
      source: {
        type: "user",
        userId: "U123"
      },
      message: {
        type: "text",
        text: "hello"
      }
    }
  ]
};

describe("POST /line/webhook", () => {
  it("returns 403 when signature is invalid", async () => {
    const verifySignature = vi.fn().mockReturnValue(false);
    const resolveTenant = vi.fn();

    const app = buildServer({
      lineWebhook: {
        tenants: [tenant],
        verifySignature,
        resolveTenant
      }
    });

    try {
      const response = await app.inject({
        method: "POST",
        url: "/line/webhook",
        headers: {
          "x-line-signature": "invalid"
        },
        payload: webhookPayload
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ ok: false, error: "invalid_signature" });
      expect(resolveTenant).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("acks and skips when tenant cannot be resolved", async () => {
    const verifySignature = vi.fn().mockReturnValue(true);
    const resolveTenant = vi.fn().mockReturnValue(undefined);
    const openclawReply = vi.fn();
    const sendReply = vi.fn();

    const app = buildServer({
      lineWebhook: {
        tenants: [tenant],
        verifySignature,
        resolveTenant,
        openclawReply,
        sendReply
      }
    });

    try {
      const response = await app.inject({
        method: "POST",
        url: "/line/webhook",
        headers: {
          "x-line-signature": "valid"
        },
        payload: webhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true, skipped: "tenant_not_found" });
      expect(openclawReply).not.toHaveBeenCalled();
      expect(sendReply).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("calls OpenClaw and LINE reply for text message events with replyToken", async () => {
    const verifySignature = vi.fn().mockReturnValue(true);
    const resolveTenant = vi.fn().mockReturnValue(tenant);
    const openclawReply = vi.fn().mockResolvedValue("assistant reply");
    const sendReply = vi.fn().mockResolvedValue(undefined);

    const app = buildServer({
      lineWebhook: {
        tenants: [tenant],
        verifySignature,
        resolveTenant,
        openclawReply,
        sendReply
      }
    });

    try {
      const response = await app.inject({
        method: "POST",
        url: "/line/webhook",
        headers: {
          "x-line-signature": "valid"
        },
        payload: webhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });

      expect(openclawReply).toHaveBeenCalledTimes(1);
      expect(openclawReply).toHaveBeenCalledWith("tenant-1", "U123", "hello");

      expect(sendReply).toHaveBeenCalledTimes(1);
      expect(sendReply).toHaveBeenCalledWith({
        channelAccessToken: "line-token-1",
        replyToken: "reply-token-1",
        text: "assistant reply"
      });
    } finally {
      await app.close();
    }
  });

  it("sends fallback text and still acks when OpenClaw reply fails", async () => {
    const verifySignature = vi.fn().mockReturnValue(true);
    const resolveTenant = vi.fn().mockReturnValue(tenant);
    const openclawReply = vi.fn().mockRejectedValue(new Error("openclaw down"));
    const sendReply = vi.fn().mockResolvedValue(undefined);
    const fallbackText = vi.fn().mockReturnValue("fallback text");

    const app = buildServer({
      lineWebhook: {
        tenants: [tenant],
        verifySignature,
        resolveTenant,
        openclawReply,
        sendReply,
        fallbackText
      }
    });

    try {
      const response = await app.inject({
        method: "POST",
        url: "/line/webhook",
        headers: {
          "x-line-signature": "valid"
        },
        payload: webhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });
      expect(sendReply).toHaveBeenCalledTimes(1);
      expect(sendReply).toHaveBeenCalledWith({
        channelAccessToken: "line-token-1",
        replyToken: "reply-token-1",
        text: "fallback text"
      });
    } finally {
      await app.close();
    }
  });

  it("retries with fallback text when LINE reply send fails", async () => {
    const verifySignature = vi.fn().mockReturnValue(true);
    const resolveTenant = vi.fn().mockReturnValue(tenant);
    const openclawReply = vi.fn().mockResolvedValue("assistant reply");
    const sendReply = vi
      .fn()
      .mockRejectedValueOnce(new Error("line send failed"))
      .mockResolvedValueOnce(undefined);
    const fallbackText = vi.fn().mockReturnValue("fallback text");

    const app = buildServer({
      lineWebhook: {
        tenants: [tenant],
        verifySignature,
        resolveTenant,
        openclawReply,
        sendReply,
        fallbackText
      }
    });

    try {
      const response = await app.inject({
        method: "POST",
        url: "/line/webhook",
        headers: {
          "x-line-signature": "valid"
        },
        payload: webhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });
      expect(sendReply).toHaveBeenCalledTimes(2);
      expect(sendReply).toHaveBeenNthCalledWith(1, {
        channelAccessToken: "line-token-1",
        replyToken: "reply-token-1",
        text: "assistant reply"
      });
      expect(sendReply).toHaveBeenNthCalledWith(2, {
        channelAccessToken: "line-token-1",
        replyToken: "reply-token-1",
        text: "fallback text"
      });
    } finally {
      await app.close();
    }
  });
});
