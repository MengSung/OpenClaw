import { describe, expect, it, vi } from "vitest";
import { renderEnvLocal } from "../../src/setup/render-env.js";
import { runInteractiveSetup } from "../../src/setup/wizard.js";

describe("runInteractiveSetup", () => {
  it("asks prompts in order and writes expected env file", async () => {
    const expectedInput = {
      tenantId: "tenant-a",
      lineDestination: "U123",
      lineChannelSecret: "secret",
      lineAccessToken: "token",
      openclawBaseUrl: "http://127.0.0.1:18789",
      openclawToken: "oc-token",
      port: 8080,
      ngrokBaseUrl: "https://abc.ngrok-free.app"
    };

    const ask = vi
      .fn()
      .mockResolvedValueOnce(expectedInput.tenantId)
      .mockResolvedValueOnce(expectedInput.lineDestination)
      .mockResolvedValueOnce(expectedInput.lineChannelSecret)
      .mockResolvedValueOnce(expectedInput.lineAccessToken)
      .mockResolvedValueOnce(expectedInput.openclawBaseUrl)
      .mockResolvedValueOnce(expectedInput.openclawToken)
      .mockResolvedValueOnce(String(expectedInput.port))
      .mockResolvedValueOnce(expectedInput.ngrokBaseUrl);

    const writeFile = vi.fn().mockResolvedValue(undefined);

    const out = await runInteractiveSetup({ ask, writeFile });

    expect(ask).toHaveBeenCalledTimes(8);
    expect(ask.mock.calls).toEqual([
      ["Tenant ID: "],
      ["LINE destination (from webhook payload): "],
      ["LINE Channel Secret: "],
      ["LINE Channel Access Token: "],
      ["OpenClaw base URL: "],
      ["OpenClaw token: "],
      ["Bridge port (default 8080): "],
      ["ngrok public https url: "]
    ]);

    expect(writeFile).toHaveBeenCalledTimes(1);
    expect(writeFile).toHaveBeenCalledWith(".env.local", `${renderEnvLocal(expectedInput)}\n`);
    expect(out.webhookUrl).toBe("https://abc.ngrok-free.app/line/webhook");
  });

  it("defaults blank port input to 8080", async () => {
    const ask = vi
      .fn()
      .mockResolvedValueOnce("tenant-a")
      .mockResolvedValueOnce("U123")
      .mockResolvedValueOnce("secret")
      .mockResolvedValueOnce("token")
      .mockResolvedValueOnce("http://127.0.0.1:18789")
      .mockResolvedValueOnce("oc-token")
      .mockResolvedValueOnce("   ")
      .mockResolvedValueOnce("https://abc.ngrok-free.app");
    const writeFile = vi.fn().mockResolvedValue(undefined);

    await runInteractiveSetup({ ask, writeFile });

    expect(writeFile).toHaveBeenCalledWith(
      ".env.local",
      `${renderEnvLocal({
        tenantId: "tenant-a",
        lineDestination: "U123",
        lineChannelSecret: "secret",
        lineAccessToken: "token",
        openclawBaseUrl: "http://127.0.0.1:18789",
        openclawToken: "oc-token",
        port: 8080,
        ngrokBaseUrl: "https://abc.ngrok-free.app"
      })}\n`
    );
  });
});
