import { describe, expect, it, vi } from "vitest";
import { runInteractiveSetup } from "../../src/setup/wizard.js";

describe("runInteractiveSetup", () => {
  it("writes env file and returns webhook url", async () => {
    const ask = vi
      .fn()
      .mockResolvedValueOnce("tenant-a")
      .mockResolvedValueOnce("U123")
      .mockResolvedValueOnce("secret")
      .mockResolvedValueOnce("token")
      .mockResolvedValueOnce("http://127.0.0.1:18789")
      .mockResolvedValueOnce("oc-token")
      .mockResolvedValueOnce("8080")
      .mockResolvedValueOnce("https://abc.ngrok-free.app");

    const writeFile = vi.fn().mockResolvedValue(undefined);

    const out = await runInteractiveSetup({ ask, writeFile });

    expect(writeFile).toHaveBeenCalledTimes(1);
    expect(out.webhookUrl).toBe("https://abc.ngrok-free.app/line/webhook");
  });
});
