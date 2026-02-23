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
    const endpoint = buildEndpointUrl(this.baseUrl, this.agentPath);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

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
  const base = new URL(baseUrl);
  const trimmedAgentPath = agentPath.trim();

  if (
    isSchemeLikePath(trimmedAgentPath) ||
    trimmedAgentPath.startsWith("//")
  ) {
    throw new Error(
      "OpenClaw agentPath must resolve to the same origin as baseUrl"
    );
  }

  const normalizedBasePath = base.pathname.replace(/\/+$/, "");
  const normalizedAgentPath = trimmedAgentPath.replace(/^\/+/, "");
  const joinedPath =
    normalizedAgentPath.length > 0
      ? `${normalizedBasePath}/${normalizedAgentPath}`
      : `${normalizedBasePath || "/"}`;
  const endpoint = new URL(base.toString());
  endpoint.pathname = joinedPath.startsWith("/") ? joinedPath : `/${joinedPath}`;
  endpoint.search = "";
  endpoint.hash = "";

  if (endpoint.origin !== base.origin) {
    throw new Error(
      "OpenClaw agentPath must resolve to the same origin as baseUrl"
    );
  }

  return endpoint.toString();
}

function isSchemeLikePath(value: string): boolean {
  return /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(value);
}
