const LINE_REPLY_API_URL = "https://api.line.me/v2/bot/message/reply";

export interface SendLineReplyOptions {
  channelAccessToken: string;
  replyToken: string;
  text: string;
  fetcher?: typeof fetch;
}

export async function sendLineReply(
  options: SendLineReplyOptions
): Promise<void> {
  const fetcher = options.fetcher ?? fetch;

  const response = await fetcher(LINE_REPLY_API_URL, {
    method: "POST",
    headers: {
      authorization: `Bearer ${options.channelAccessToken}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      replyToken: options.replyToken,
      messages: [{ type: "text", text: options.text }]
    })
  });

  if (!response.ok) {
    throw new Error(`LINE reply request failed with status ${response.status}`);
  }
}
