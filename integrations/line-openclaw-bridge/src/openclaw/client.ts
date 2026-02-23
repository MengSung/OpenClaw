export interface OpenClawClientOptions {
  baseUrl: string;
  token: string;
  agentPath: string;
  timeoutMs: number;
  fetcher?: typeof fetch;
}

interface OpenClawReplyResponse {
  outputText?: unknown;
}

export class OpenClawClient {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly agentPath: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;

  constructor(options: OpenClawClientOptions) {
    this.baseUrl = options.baseUrl;
    this.token = options.token;
    this.agentPath = options.agentPath;
    this.timeoutMs = options.timeoutMs;
    this.fetcher = options.fetcher ?? fetch;
  }

  async reply(tenantId: string, userId: string, text: string): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    const endpoint = buildEndpointUrl(this.baseUrl, this.agentPath);

    try {
      const response = await this.fetcher(endpoint, {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.token}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({ tenantId, userId, message: text }),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`OpenClaw request failed with status ${response.status}`);
      }

      const payload = (await response.json()) as OpenClawReplyResponse;
      return typeof payload.outputText === "string" ? payload.outputText : "";
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) {
        throw new Error("OpenClaw request timed out");
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function buildEndpointUrl(baseUrl: string, agentPath: string): string {
  if (isAbsoluteHttpUrl(agentPath)) {
    throw new Error(
      "OpenClaw agentPath must be relative, absolute URLs are not allowed"
    );
  }

  const normalizedBaseUrl = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const normalizedAgentPath = agentPath.startsWith("/")
    ? agentPath.slice(1)
    : agentPath;

  return new URL(normalizedAgentPath, normalizedBaseUrl).toString();
}

function isAbsoluteHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}
