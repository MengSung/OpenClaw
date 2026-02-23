import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LINE_REPLY_TIMEOUT_MS,
  sendLineReply
} from "../../src/reply/line-reply-client.js";

afterEach(() => {
  vi.useRealTimers();
});

describe("sendLineReply", () => {
  it("posts a text message to LINE Reply API with bearer auth", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));

    await sendLineReply({
      channelAccessToken: "line-channel-token",
      replyToken: "reply-token-1",
      text: "hello from openclaw",
      fetcher
    });

    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      "https://api.line.me/v2/bot/message/reply",
      expect.objectContaining({
        method: "POST",
        headers: {
          authorization: "Bearer line-channel-token",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          replyToken: "reply-token-1",
          messages: [{ type: "text", text: "hello from openclaw" }]
        }),
        signal: expect.any(AbortSignal)
      })
    );
  });

  it("throws when LINE Reply API returns a non-ok response", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response("bad request", { status: 400 }));

    await expect(
      sendLineReply({
        channelAccessToken: "line-channel-token",
        replyToken: "reply-token-1",
        text: "hello",
        fetcher
      })
    ).rejects.toThrow("LINE reply request failed with status 400");
  });

  it("aborts and throws an explicit timeout error when the request hangs", async () => {
    vi.useFakeTimers();

    const fetcher = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        if (!signal) {
          reject(new Error("signal is required"));
          return;
        }

        signal.addEventListener(
          "abort",
          () => {
            const abortError = new Error("request aborted");
            abortError.name = "AbortError";
            reject(abortError);
          },
          { once: true }
        );
      });
    });

    const pending = sendLineReply({
      channelAccessToken: "line-channel-token",
      replyToken: "reply-token-1",
      text: "hello",
      timeoutMs: 25,
      fetcher
    });

    const rejection = expect(pending).rejects.toThrow(
      "LINE reply request timed out after 25ms"
    );
    await vi.advanceTimersByTimeAsync(25);
    await rejection;
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1]).toEqual(
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("uses default timeout when timeoutMs is not provided", async () => {
    vi.useFakeTimers();

    const fetcher = vi.fn().mockImplementation((_url: string, init?: RequestInit) => {
      const signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        if (!signal) {
          reject(new Error("signal is required"));
          return;
        }

        signal.addEventListener(
          "abort",
          () => {
            const abortError = new Error("request aborted");
            abortError.name = "AbortError";
            reject(abortError);
          },
          { once: true }
        );
      });
    });

    const pending = sendLineReply({
      channelAccessToken: "line-channel-token",
      replyToken: "reply-token-1",
      text: "hello",
      fetcher
    });

    const rejection = expect(pending).rejects.toThrow(
      `LINE reply request timed out after ${DEFAULT_LINE_REPLY_TIMEOUT_MS}ms`
    );
    await vi.advanceTimersByTimeAsync(DEFAULT_LINE_REPLY_TIMEOUT_MS);
    await rejection;
  });
});
