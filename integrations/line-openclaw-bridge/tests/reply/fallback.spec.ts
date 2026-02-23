import { describe, expect, it } from "vitest";
import { fallbackText } from "../../src/reply/fallback.js";

describe("fallbackText", () => {
  it("returns configured fallback text when provided", () => {
    expect(fallbackText("請稍後再試，客服處理中。")).toBe(
      "請稍後再試，客服處理中。"
    );
  });

  it("returns the default fallback text when configured text is empty or undefined", () => {
    expect(fallbackText("")).toBe("系統忙碌中，請稍後再試。");
    expect(fallbackText(undefined)).toBe("系統忙碌中，請稍後再試。");
  });
});
