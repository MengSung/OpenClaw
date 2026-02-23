import { describe, expect, it, vi } from "vitest";
import { pathToFileURL } from "node:url";
import { isMainModule, runCli } from "../../src/setup/cli.js";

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

describe("isMainModule", () => {
  it("returns true when import meta url matches argv[1] file url", () => {
    const argv1 = "/tmp/setup-cli.ts";
    const importMetaUrl = pathToFileURL(argv1).href;

    expect(isMainModule(importMetaUrl, argv1)).toBe(true);
  });

  it("returns false when argv[1] is missing", () => {
    expect(isMainModule("file:///tmp/setup-cli.ts", undefined)).toBe(false);
  });

  it("returns false when import meta url and argv[1] do not match", () => {
    expect(isMainModule("file:///tmp/setup-cli.ts", "/tmp/other.ts")).toBe(false);
  });
});
