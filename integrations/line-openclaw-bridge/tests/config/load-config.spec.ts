import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config/load-config.js";

function makeEnv(overrides: Record<string, string> = {}): Record<string, string> {
  return {
    PORT: "8080",
    OPENCLAW_BASE_URL: "http://127.0.0.1:18789",
    OPENCLAW_TOKEN: "token-1",
    TENANTS_JSON: JSON.stringify([
      {
        tenantId: "tenant-a",
        lineDestination: "U111",
        lineChannelSecret: "secret-a",
        lineAccessToken: "access-a",
        enabled: true
      }
    ]),
    ...overrides
  };
}

describe("loadConfig", () => {
  it("loads tenants and timeout defaults", () => {
    const cfg = loadConfig(makeEnv());

    expect(cfg.requestTimeoutMs).toBe(20000);
    expect(cfg.tenants).toHaveLength(1);
    expect(cfg.tenants[0].tenantId).toBe("tenant-a");
  });

  it("throws when PORT is not a valid integer", () => {
    expect(() => loadConfig(makeEnv({ PORT: "abc" }))).toThrow(/PORT/i);
  });

  it("throws when PORT is lower than 1", () => {
    expect(() => loadConfig(makeEnv({ PORT: "0" }))).toThrow(/PORT/i);
  });

  it("throws when PORT is greater than 65535", () => {
    expect(() => loadConfig(makeEnv({ PORT: "65536" }))).toThrow(/PORT/i);
  });

  it("throws when REQUEST_TIMEOUT_MS is not a valid integer", () => {
    expect(() => loadConfig(makeEnv({ REQUEST_TIMEOUT_MS: "8s" }))).toThrow(
      /REQUEST_TIMEOUT_MS/i
    );
  });

  it("throws when REQUEST_TIMEOUT_MS is less than 1", () => {
    expect(() => loadConfig(makeEnv({ REQUEST_TIMEOUT_MS: "0" }))).toThrow(
      /REQUEST_TIMEOUT_MS/i
    );
  });

  it("throws when REQUEST_TIMEOUT_MS is greater than max setTimeout bound", () => {
    expect(() => loadConfig(makeEnv({ REQUEST_TIMEOUT_MS: "3000000000" }))).toThrow(
      /REQUEST_TIMEOUT_MS/i
    );
  });

  it("throws when TENANTS_JSON is malformed", () => {
    expect(() => loadConfig(makeEnv({ TENANTS_JSON: "{not-json" }))).toThrow(
      /TENANTS_JSON/i
    );
  });
});
