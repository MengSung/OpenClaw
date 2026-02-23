import { describe, expect, it, vi } from "vitest";
import { createRequestContext } from "../../src/observability/request-context.js";

describe("createRequestContext", () => {
  it("creates traceId, tenantId, eventType, and startedAt", () => {
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(1700000000000);

    const context = createRequestContext({
      tenantId: "tenant-a",
      eventType: "message.text"
    });

    expect(context.traceId.length).toBeGreaterThan(8);
    expect(context.tenantId).toBe("tenant-a");
    expect(context.eventType).toBe("message.text");
    expect(context.startedAt).toBe(1700000000000);

    nowSpy.mockRestore();
  });
});
