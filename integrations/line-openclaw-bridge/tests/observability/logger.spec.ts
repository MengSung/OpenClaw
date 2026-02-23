import { afterEach, describe, expect, it, vi } from "vitest";
import { logError, logInfo } from "../../src/observability/logger.js";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("observability logger", () => {
  it("prevents caller fields from overriding reserved keys for info logs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-23T12:00:00.000Z"));

    const stdoutWrite = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);

    logInfo("real-info-message", {
      tenantId: "tenant-a",
      timestamp: "1999-01-01T00:00:00.000Z",
      level: "error",
      message: "fake-message"
    });

    expect(stdoutWrite).toHaveBeenCalledTimes(1);

    const firstCall = stdoutWrite.mock.calls[0];
    const rawLine = firstCall[0];
    expect(typeof rawLine).toBe("string");

    const parsed = JSON.parse(rawLine as string) as Record<string, unknown>;
    expect(parsed.timestamp).toBe("2026-02-23T12:00:00.000Z");
    expect(parsed.level).toBe("info");
    expect(parsed.message).toBe("real-info-message");
    expect(parsed.tenantId).toBe("tenant-a");
  });

  it("prevents caller fields from overriding reserved keys for error logs", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-23T12:05:00.000Z"));

    const stderrWrite = vi
      .spyOn(process.stderr, "write")
      .mockImplementation(() => true);

    logError("real-error-message", {
      traceId: "trace-1",
      timestamp: "1999-01-01T00:00:00.000Z",
      level: "info",
      message: "fake-message"
    });

    expect(stderrWrite).toHaveBeenCalledTimes(1);

    const firstCall = stderrWrite.mock.calls[0];
    const rawLine = firstCall[0];
    expect(typeof rawLine).toBe("string");

    const parsed = JSON.parse(rawLine as string) as Record<string, unknown>;
    expect(parsed.timestamp).toBe("2026-02-23T12:05:00.000Z");
    expect(parsed.level).toBe("error");
    expect(parsed.message).toBe("real-error-message");
    expect(parsed.traceId).toBe("trace-1");
  });
});
