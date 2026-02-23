import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyLineSignature } from "../../src/security/verify-line-signature.js";

describe("verifyLineSignature", () => {
  it("returns true for valid signature", () => {
    const body = JSON.stringify({ hello: "world" });
    const secret = "abc123";
    const signature = createHmac("sha256", secret).update(body).digest("base64");

    expect(verifyLineSignature(body, signature, secret)).toBe(true);
  });

  it("returns false for invalid signature", () => {
    const ok = verifyLineSignature("{}", "bad-signature", "secret");

    expect(ok).toBe(false);
  });

  it("returns false when any input is empty", () => {
    expect(verifyLineSignature("", "sig", "secret")).toBe(false);
    expect(verifyLineSignature("{}", "", "secret")).toBe(false);
    expect(verifyLineSignature("{}", "sig", "")).toBe(false);
  });
});
