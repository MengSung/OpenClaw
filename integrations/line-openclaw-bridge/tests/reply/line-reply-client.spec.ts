import { describe, expect, it, vi } from "vitest";
import { sendLineReply } from "../../src/reply/line-reply-client.js";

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
      {
        method: "POST",
        headers: {
          authorization: "Bearer line-channel-token",
          "content-type": "application/json"
        },
        body: JSON.stringify({
          replyToken: "reply-token-1",
          messages: [{ type: "text", text: "hello from openclaw" }]
        })
      }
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
});
