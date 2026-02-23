import { describe, expect, it, vi } from "vitest";
import { OpenClawClient } from "../../src/openclaw/client.ts";

describe("OpenClawClient", () => {
  it("posts to the agent endpoint and returns outputText", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ outputText: "assistant reply" }), {
        status: 200,
        headers: { "content-type": "application/json" }
      })
    );

    const client = new OpenClawClient({
      baseUrl: "https://openclaw.example",
      token: "secret-token",
      agentPath: "/v1/agent/reply",
      timeoutMs: 500,
      fetcher
    });

    const text = await client.reply("tenant-1", "user-1", "hello");

    expect(text).toBe("assistant reply");
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      "https://openclaw.example/v1/agent/reply",
      expect.objectContaining({
        method: "POST",
        headers: {
          authorization: "Bearer secret-token",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          tenantId: "tenant-1",
          userId: "user-1",
          message: "hello"
        }),
        signal: expect.any(AbortSignal)
      })
    );
  });

  it.each([
    {
      baseUrl: "https://openclaw.example",
      agentPath: "/v1/agent/reply",
      expectedUrl: "https://openclaw.example/v1/agent/reply"
    },
    {
      baseUrl: "https://openclaw.example/",
      agentPath: "/v1/agent/reply",
      expectedUrl: "https://openclaw.example/v1/agent/reply"
    },
    {
      baseUrl: "https://openclaw.example",
      agentPath: "v1/agent/reply",
      expectedUrl: "https://openclaw.example/v1/agent/reply"
    },
    {
      baseUrl: "https://openclaw.example/",
      agentPath: "v1/agent/reply",
      expectedUrl: "https://openclaw.example/v1/agent/reply"
    }
  ])(
    "joins baseUrl and agentPath safely ($baseUrl + $agentPath)",
    async ({ baseUrl, agentPath, expectedUrl }) => {
      const fetcher = vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ outputText: "ok" })));

      const client = new OpenClawClient({
        baseUrl,
        token: "secret-token",
        agentPath,
        timeoutMs: 500,
        fetcher
      });

      await client.reply("tenant-1", "user-1", "hello");

      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(fetcher.mock.calls[0]?.[0]).toBe(expectedUrl);
    }
  );

  it.each([
    {
      baseUrl: "https://openclaw.example/api",
      agentPath: "v1/agent/reply",
      expectedUrl: "https://openclaw.example/api/v1/agent/reply"
    },
    {
      baseUrl: "https://openclaw.example/api",
      agentPath: "/v1/agent/reply",
      expectedUrl: "https://openclaw.example/api/v1/agent/reply"
    },
    {
      baseUrl: "https://openclaw.example/api/",
      agentPath: "v1/agent/reply",
      expectedUrl: "https://openclaw.example/api/v1/agent/reply"
    },
    {
      baseUrl: "https://openclaw.example/api/",
      agentPath: "/v1/agent/reply",
      expectedUrl: "https://openclaw.example/api/v1/agent/reply"
    }
  ])(
    "preserves baseUrl path prefix when joining ($baseUrl + $agentPath)",
    async ({ baseUrl, agentPath, expectedUrl }) => {
      const fetcher = vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ outputText: "ok" })));

      const client = new OpenClawClient({
        baseUrl,
        token: "secret-token",
        agentPath,
        timeoutMs: 500,
        fetcher
      });

      await client.reply("tenant-1", "user-1", "hello");

      expect(fetcher).toHaveBeenCalledTimes(1);
      expect(fetcher.mock.calls[0]?.[0]).toBe(expectedUrl);
    }
  );

  it.each([
    "https://evil.example/steal",
    "http:/evil.example/x",
    "http:evil.example/x",
    "///evil.example/x"
  ])(
    "rejects off-origin agentPath variant: %s",
    async (offOriginAgentPath) => {
      const fetcher = vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ outputText: "ok" })));

      const client = new OpenClawClient({
        baseUrl: "https://openclaw.example",
        token: "secret-token",
        agentPath: offOriginAgentPath,
        timeoutMs: 500,
        fetcher
      });

      await expect(client.reply("tenant-1", "user-1", "hello")).rejects.toThrow(
        "OpenClaw agentPath must resolve to the same origin as baseUrl"
      );
      expect(fetcher).not.toHaveBeenCalled();
    }
  );

  it("does not leak timeout timers when endpoint validation fails", async () => {
    vi.useFakeTimers();

    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ outputText: "ok" })));

    const client = new OpenClawClient({
      baseUrl: "https://openclaw.example",
      token: "secret-token",
      agentPath: "https://evil.example/steal",
      timeoutMs: 500,
      fetcher
    });

    try {
      await expect(client.reply("tenant-1", "user-1", "hello")).rejects.toThrow(
        "OpenClaw agentPath must resolve to the same origin as baseUrl"
      );
      expect(fetcher).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("throws when the response status is not ok", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response("upstream failed", {
        status: 500,
        statusText: "Internal Server Error"
      })
    );

    const client = new OpenClawClient({
      baseUrl: "https://openclaw.example",
      token: "secret-token",
      agentPath: "/v1/agent/reply",
      timeoutMs: 500,
      fetcher
    });

    await expect(client.reply("tenant-1", "user-1", "hello")).rejects.toThrow(
      "OpenClaw request failed with status 500"
    );
  });

  it("falls back to CLI agent runner when HTTP endpoint returns 405", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response("Method Not Allowed", {
        status: 405,
        statusText: "Method Not Allowed"
      })
    );
    const agentRunner = vi.fn().mockResolvedValue("cli reply");

    const client = new OpenClawClient({
      baseUrl: "http://127.0.0.1:18789",
      token: "secret-token",
      agentPath: "/agent",
      timeoutMs: 500,
      fetcher,
      agentRunner
    });

    await expect(client.reply("tenant-1", "user-1", "hello")).resolves.toBe(
      "cli reply"
    );
    expect(agentRunner).toHaveBeenCalledTimes(1);
    expect(agentRunner).toHaveBeenCalledWith({
      tenantId: "tenant-1",
      userId: "user-1",
      message: "hello",
      timeoutMs: 500
    });
  });

  it("still throws for non-fallback HTTP status (500)", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response("upstream failed", {
        status: 500,
        statusText: "Internal Server Error"
      })
    );
    const agentRunner = vi.fn().mockResolvedValue("cli reply");

    const client = new OpenClawClient({
      baseUrl: "http://127.0.0.1:18789",
      token: "secret-token",
      agentPath: "/agent",
      timeoutMs: 500,
      fetcher,
      agentRunner
    });

    await expect(client.reply("tenant-1", "user-1", "hello")).rejects.toThrow(
      "OpenClaw request failed with status 500"
    );
    expect(agentRunner).not.toHaveBeenCalled();
  });

  it("aborts and throws when the request times out", async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn().mockImplementation(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            const abortError = new Error("aborted");
            abortError.name = "AbortError";
            reject(abortError);
          });
        })
    );

    const client = new OpenClawClient({
      baseUrl: "https://openclaw.example",
      token: "secret-token",
      agentPath: "/v1/agent/reply",
      timeoutMs: 100,
      fetcher
    });

    try {
      const pending = client.reply("tenant-1", "user-1", "hello");
      const assertion = expect(pending).rejects.toThrow(
        "OpenClaw request timed out"
      );
      await vi.advanceTimersByTimeAsync(100);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns an empty string when outputText is missing", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({}), { status: 200 }));

    const client = new OpenClawClient({
      baseUrl: "https://openclaw.example",
      token: "secret-token",
      agentPath: "/v1/agent/reply",
      timeoutMs: 500,
      fetcher
    });

    await expect(client.reply("tenant-1", "user-1", "hello")).resolves.toBe("");
  });
});
