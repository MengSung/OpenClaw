import { describe, expect, it, vi } from "vitest";
import { runCli } from "../../src/setup/cli.js";

describe("runCli", () => {
  it("prints webhook url after setup", async () => {
    const logs: string[] = [];

    await runCli({
      runSetup: vi.fn().mockResolvedValue({ webhookUrl: "https://abc.ngrok-free.app/line/webhook" }),
      log: (msg: string) => logs.push(msg)
    });

    expect(logs.join("\n")).toContain("https://abc.ngrok-free.app/line/webhook");
  });
});
