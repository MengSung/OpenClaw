import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { promisify } from "node:util";

export interface OpenClawClientOptions {
  baseUrl: string;
  token: string;
  agentPath: string;
  timeoutMs: number;
  fetcher?: typeof fetch;
  agentRunner?: OpenClawAgentRunner;
}

interface OpenClawReplyResponse {
  outputText?: unknown;
}

type AgentRunnerInput = {
  tenantId: string;
  userId: string;
  message: string;
  timeoutMs: number;
};

type AgentRunnerOutput = {
  payloads?: Array<{ text?: unknown }>;
};

export type OpenClawAgentRunner = (
  input: AgentRunnerInput
) => Promise<string>;

const execFileAsync = promisify(execFile);

export class OpenClawClient {
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly agentPath: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;
  private readonly agentRunner?: OpenClawAgentRunner;

  constructor(options: OpenClawClientOptions) {
    this.baseUrl = options.baseUrl;
    this.token = options.token;
    this.agentPath = options.agentPath;
    this.timeoutMs = options.timeoutMs;
    this.fetcher = options.fetcher ?? fetch;
    this.agentRunner = options.agentRunner ?? createDefaultAgentRunner();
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

      const agentRunner = this.agentRunner;
      if (
        !response.ok &&
        agentRunner &&
        (response.status === 404 || response.status === 405)
      ) {
        return await agentRunner({
          tenantId,
          userId,
          message: text,
          timeoutMs: this.timeoutMs
        });
      }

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

function createDefaultAgentRunner(): OpenClawAgentRunner | undefined {
  const command = resolveOpenClawCliPath();
  if (!command) {
    return undefined;
  }

  return async ({ tenantId, userId, message, timeoutMs }) => {
    const sessionId = buildSessionId(tenantId, userId);
    const { stdout } = await execFileAsync(
      command,
      [
        "agent",
        "--local",
        "--session-id",
        sessionId,
        "--message",
        message,
        "--json"
      ],
      {
        timeout: timeoutMs,
        maxBuffer: 1024 * 1024
      }
    );

    const payload = JSON.parse(stdout) as AgentRunnerOutput;
    const textValue = payload.payloads?.find((item) => typeof item.text === "string")?.text;
    return typeof textValue === "string" ? textValue : "";
  };
}

function resolveOpenClawCliPath(): string | undefined {
  const fromEnv = process.env.OPENCLAW_BRIDGE_OPENCLAW_CLI;
  if (fromEnv && existsSync(fromEnv)) {
    return fromEnv;
  }

  const currentDir = process.cwd();
  let cursor = currentDir;
  for (let i = 0; i < 10; i += 1) {
    const candidate = join(cursor, "scripts", "openclaw.sh");
    if (existsSync(candidate)) {
      return candidate;
    }
    const parent = dirname(cursor);
    if (parent === cursor) {
      break;
    }
    cursor = parent;
  }

  return undefined;
}

function buildSessionId(tenantId: string, userId: string): string {
  const sanitize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 24);

  const tenantPart = sanitize(tenantId) || "tenant";
  const userPart = sanitize(userId) || "user";
  return `line-bridge-${tenantPart}-${userPart}`.slice(0, 80);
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
