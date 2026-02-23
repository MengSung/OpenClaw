import { describe, expect, it } from "vitest";
import { SetupInputSchema, buildWebhookUrl } from "../../src/setup/schema.js";

describe("setup schema", () => {
  it("accepts required line/openclaw inputs", () => {
    const parsed = SetupInputSchema.parse({
      tenantId: "tenant-a",
      lineDestination: "U123",
      lineChannelSecret: "secret",
      lineAccessToken: "token",
      openclawBaseUrl: "http://127.0.0.1:18789",
      openclawToken: "oc-token",
      ngrokBaseUrl: "https://abc.ngrok-free.app",
      port: 8080
    });

    expect(parsed.tenantId).toBe("tenant-a");
  });

  it("rejects empty required fields", () => {
    expect(() =>
      SetupInputSchema.parse({
        tenantId: "",
        lineDestination: "",
        lineChannelSecret: "",
        lineAccessToken: "",
        openclawBaseUrl: "http://127.0.0.1:18789",
        openclawToken: "",
        ngrokBaseUrl: "https://abc.ngrok-free.app",
        port: 8080
      })
    ).toThrow();
  });

  it("rejects invalid urls", () => {
    expect(() =>
      SetupInputSchema.parse({
        tenantId: "tenant-a",
        lineDestination: "U123",
        lineChannelSecret: "secret",
        lineAccessToken: "token",
        openclawBaseUrl: "not-a-url",
        openclawToken: "oc-token",
        ngrokBaseUrl: "not-a-url",
        port: 8080
      })
    ).toThrow();
  });

  it("rejects non-https ngrok base url", () => {
    expect(() =>
      SetupInputSchema.parse({
        tenantId: "tenant-a",
        lineDestination: "U123",
        lineChannelSecret: "secret",
        lineAccessToken: "token",
        openclawBaseUrl: "http://127.0.0.1:18789",
        openclawToken: "oc-token",
        ngrokBaseUrl: "http://abc.ngrok-free.app",
        port: 8080
      })
    ).toThrow();
  });

  it("rejects ports outside 1..65535 and non-integers", () => {
    const base = {
      tenantId: "tenant-a",
      lineDestination: "U123",
      lineChannelSecret: "secret",
      lineAccessToken: "token",
      openclawBaseUrl: "http://127.0.0.1:18789",
      openclawToken: "oc-token",
      ngrokBaseUrl: "https://abc.ngrok-free.app"
    };

    expect(() => SetupInputSchema.parse({ ...base, port: 0 })).toThrow();
    expect(() => SetupInputSchema.parse({ ...base, port: 65536 })).toThrow();
    expect(() => SetupInputSchema.parse({ ...base, port: 8080.5 })).toThrow();
  });

  it("builds webhook url from ngrok base and strips search/hash", () => {
    expect(buildWebhookUrl("https://abc.ngrok-free.app")).toBe(
      "https://abc.ngrok-free.app/line/webhook"
    );
    expect(buildWebhookUrl("https://abc.ngrok-free.app/base?a=1#frag")).toBe(
      "https://abc.ngrok-free.app/base/line/webhook"
    );
  });

  it("does not append webhook path when already present", () => {
    expect(
      buildWebhookUrl("https://abc.ngrok-free.app/base/line/webhook?test=1#frag")
    ).toBe("https://abc.ngrok-free.app/base/line/webhook");
  });
});
