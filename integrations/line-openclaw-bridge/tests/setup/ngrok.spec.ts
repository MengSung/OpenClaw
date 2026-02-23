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
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith("http://127.0.0.1:4040/api/tunnels");
  });

  it("throws ngrok_api_unavailable when ngrok api responds non-ok", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: false
    });

    await expect(detectNgrokHttpsUrl(fetcher as any)).rejects.toThrow(
      "ngrok_api_unavailable"
    );
  });

  it("throws ngrok_https_tunnel_not_found when no https tunnel exists", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        tunnels: [{ proto: "http", public_url: "http://abc.ngrok-free.app" }]
      })
    });

    await expect(detectNgrokHttpsUrl(fetcher as any)).rejects.toThrow(
      "ngrok_https_tunnel_not_found"
    );
  });

  it("normalizes transport-level failures to ngrok_api_unavailable", async () => {
    const fetcher = vi.fn().mockRejectedValue(new Error("network down"));

    await expect(detectNgrokHttpsUrl(fetcher as any)).rejects.toThrow(
      "ngrok_api_unavailable"
    );
  });

  it("normalizes ngrok response parse failures to ngrok_api_unavailable", async () => {
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => {
        throw new Error("invalid json");
      }
    });

    await expect(detectNgrokHttpsUrl(fetcher as any)).rejects.toThrow(
      "ngrok_api_unavailable"
    );
  });
});
