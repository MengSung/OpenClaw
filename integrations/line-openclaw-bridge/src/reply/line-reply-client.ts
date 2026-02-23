const LINE_REPLY_API_URL = "https://api.line.me/v2/bot/message/reply";
export const DEFAULT_LINE_REPLY_TIMEOUT_MS = 8000;

export interface SendLineReplyOptions {
  channelAccessToken: string;
  replyToken: string;
  text: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
}

export async function sendLineReply(
  options: SendLineReplyOptions
): Promise<void> {
  const fetcher = options.fetcher ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_LINE_REPLY_TIMEOUT_MS;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetcher(LINE_REPLY_API_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${options.channelAccessToken}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        replyToken: options.replyToken,
        messages: [{ type: "text", text: options.text }]
      }),
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`LINE reply request failed with status ${response.status}`);
    }
  } catch (error) {
    if (controller.signal.aborted || isAbortError(error)) {
      throw new Error(`LINE reply request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}
