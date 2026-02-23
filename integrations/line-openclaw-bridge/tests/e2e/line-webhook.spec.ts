import { afterEach, describe, expect, it, vi } from "vitest";
import { buildServer } from "../../src/server.js";

const tenant = {
  tenantId: "tenant-1",
  lineDestination: "dest-1",
  lineChannelSecret: "secret-1",
  lineAccessToken: "line-token-1",
  enabled: true
};

const otherTenant = {
  tenantId: "tenant-2",
  lineDestination: "dest-2",
  lineChannelSecret: "secret-2",
  lineAccessToken: "line-token-2",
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
const rawWebhookPayload = JSON.stringify(webhookPayload);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /line/webhook", () => {
  it("returns 403 when signature is invalid and verifies using resolved tenant + raw body", async () => {
    const verifySignature = vi.fn().mockReturnValue(false);
    const resolveTenant = vi.fn().mockReturnValue(tenant);
    const openclawReply = vi.fn();
    const sendReply = vi.fn();

    const app = buildServer({
      lineWebhook: {
        tenants: [tenant, otherTenant],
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
          "content-type": "application/json",
          "x-line-signature": "invalid"
        },
        payload: rawWebhookPayload
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toEqual({ ok: false, error: "invalid_signature" });
      expect(resolveTenant).toHaveBeenCalledTimes(1);
      expect(resolveTenant).toHaveBeenCalledWith(
        expect.objectContaining({ destination: "dest-1" }),
        [tenant, otherTenant]
      );
      expect(verifySignature).toHaveBeenCalledTimes(1);
      expect(verifySignature).toHaveBeenCalledWith({
        rawBody: rawWebhookPayload,
        signature: "invalid",
        tenant
      });
      expect(openclawReply).not.toHaveBeenCalled();
      expect(sendReply).not.toHaveBeenCalled();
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
          "content-type": "application/json",
          "x-line-signature": "valid"
        },
        payload: rawWebhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true, skipped: "tenant_not_found" });
      expect(verifySignature).not.toHaveBeenCalled();
      expect(openclawReply).not.toHaveBeenCalled();
      expect(sendReply).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("acks quickly before async processing completes, then eventually replies", async () => {
    const verifySignature = vi.fn().mockReturnValue(true);
    const resolveTenant = vi.fn().mockReturnValue(tenant);
    const deferred = createDeferred<string>();
    const openclawReply = vi.fn().mockImplementation(() => deferred.promise);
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
      const responsePromise = app.inject({
        method: "POST",
        url: "/line/webhook",
        headers: {
          "content-type": "application/json",
          "x-line-signature": "valid"
        },
        payload: rawWebhookPayload
      });

      await expect(raceWithTimeout(responsePromise, 40)).resolves.toBe("resolved");
      const response = await responsePromise;
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });

      expect(openclawReply).toHaveBeenCalledTimes(1);
      expect(openclawReply).toHaveBeenCalledWith("tenant-1", "U123", "hello");
      expect(sendReply).not.toHaveBeenCalled();

      deferred.resolve("assistant reply");
      await waitFor(() => {
        expect(sendReply).toHaveBeenCalledTimes(1);
      });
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
          "content-type": "application/json",
          "x-line-signature": "valid"
        },
        payload: rawWebhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });
      await waitFor(() => {
        expect(sendReply).toHaveBeenCalledTimes(1);
      });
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
          "content-type": "application/json",
          "x-line-signature": "valid"
        },
        payload: rawWebhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });
      await waitFor(() => {
        expect(sendReply).toHaveBeenCalledTimes(2);
      });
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

  it("emits structured logs when primary and fallback async reply paths both fail", async () => {
    const stderrWrite = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    const verifySignature = vi.fn().mockReturnValue(true);
    const resolveTenant = vi.fn().mockReturnValue(tenant);
    const openclawReply = vi.fn().mockRejectedValue(new Error("openclaw down"));
    const sendReply = vi.fn().mockRejectedValue(new Error("line send failed"));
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
          "content-type": "application/json",
          "x-line-signature": "valid"
        },
        payload: rawWebhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });

      await waitFor(() => {
        expect(stderrWrite.mock.calls.length).toBeGreaterThanOrEqual(2);
      });

      const errorLogs = parseErrorLogs(stderrWrite.mock.calls);
      expect(errorLogs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            message: "LINE webhook event processing failed",
            phase: "primary_reply",
            tenantId: "tenant-1",
            replyToken: "reply-token-1",
            errorMessage: "openclaw down",
            level: "error"
          }),
          expect.objectContaining({
            message: "LINE webhook event processing failed",
            phase: "fallback_reply",
            tenantId: "tenant-1",
            replyToken: "reply-token-1",
            errorMessage: "line send failed",
            level: "error"
          })
        ])
      );
    } finally {
      await app.close();
    }
  });

  it("emits structured logs when background async processing exits unexpectedly", async () => {
    const stderrWrite = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);
    const verifySignature = vi.fn().mockReturnValue(true);
    const resolveTenant = vi.fn().mockReturnValue(tenant);
    const openclawReply = vi.fn().mockResolvedValue("unused");
    const sendReply = vi.fn();
    const fallbackText = vi.fn().mockImplementation(() => {
      throw new Error("fallback formatter crashed");
    });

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
          "content-type": "application/json",
          "x-line-signature": "valid"
        },
        payload: rawWebhookPayload
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ ok: true });
      expect(sendReply).not.toHaveBeenCalled();

      await waitFor(() => {
        const errorLogs = parseErrorLogs(stderrWrite.mock.calls);
        expect(errorLogs).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              message: "LINE webhook async processing failed",
              phase: "process_events",
              tenantId: "tenant-1",
              errorMessage: "fallback formatter crashed",
              level: "error"
            })
          ])
        );
      });
    } finally {
      await app.close();
    }
  });
});

function createDeferred<T>(): {
  promise: Promise<T>;
  resolve: (value: T) => void;
} {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((resolver) => {
    resolve = resolver;
  });

  return { promise, resolve };
}

async function raceWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<string> {
  const timeout = new Promise<string>((resolve) => {
    setTimeout(() => resolve("timeout"), timeoutMs);
  });
  const done = promise.then(() => "resolved");
  return Promise.race([done, timeout]);
}

async function waitFor(assertion: () => void, timeoutMs = 300): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (true) {
    try {
      assertion();
      return;
    } catch (error) {
      if (Date.now() >= deadline) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  }
}

function parseErrorLogs(calls: unknown[][]): Array<Record<string, unknown>> {
  return calls
    .map((call) => call[0])
    .filter((raw): raw is string => typeof raw === "string")
    .map((raw) => raw.trim())
    .filter((raw) => raw.length > 0)
    .map((raw) => JSON.parse(raw) as Record<string, unknown>)
    .filter((entry) => entry.level === "error");
}
