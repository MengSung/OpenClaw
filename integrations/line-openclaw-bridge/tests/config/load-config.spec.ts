import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src/config/load-config.js";

describe("loadConfig", () => {
  it("loads tenants and timeout defaults", () => {
    const cfg = loadConfig({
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
      ])
    });

    expect(cfg.requestTimeoutMs).toBe(8000);
    expect(cfg.tenants).toHaveLength(1);
    expect(cfg.tenants[0].tenantId).toBe("tenant-a");
  });
});
