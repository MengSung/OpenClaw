import { describe, expect, it, vi } from "vitest";
import { detectNgrokHttpsUrl } from "../../src/setup/ngrok.js";

describe("detectNgrokHttpsUrl", () => {
  it("returns https tunnel url from ngrok api", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tunnels: [
          { proto: "http", public_url: "http://abc.ngrok-free.app" },
          { proto: "https", public_url: "https://abc.ngrok-free.app" }
        ]
      })
    });

    const out = await detectNgrokHttpsUrl(fetcher as any);
    expect(out).toBe("https://abc.ngrok-free.app");
  });
});
