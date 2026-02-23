import { describe, expect, it } from "vitest";
import { fallbackText } from "../../src/reply/fallback.js";

describe("fallbackText", () => {
  it("returns the default fallback text", () => {
    expect(fallbackText()).toBe("系統忙碌中，請稍後再試。");
  });
});
