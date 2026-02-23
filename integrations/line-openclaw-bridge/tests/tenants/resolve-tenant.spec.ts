import { describe, expect, it } from "vitest";
import { resolveTenant } from "../../src/tenants/resolve-tenant.js";

const tenants = [
  {
    tenantId: "tenant-a",
    lineDestination: "U111",
    hostPattern: "tenant-a.bot.local",
    enabled: true
  },
  {
    tenantId: "tenant-b",
    lineDestination: "U222",
    hostPattern: "tenant-b.bot.local",
    enabled: true
  },
  {
    tenantId: "tenant-disabled",
    lineDestination: "U333",
    hostPattern: "tenant-disabled.bot.local",
    enabled: false
  }
];

describe("resolveTenant", () => {
  it("resolves enabled tenant by destination first", () => {
    const found = resolveTenant(
      {
        destination: "U111",
        host: "tenant-b.bot.local"
      },
      tenants
    );

    expect(found?.tenantId).toBe("tenant-a");
  });

  it("falls back to host when destination is missing or unmatched", () => {
    const foundWithMissingDestination = resolveTenant({ host: "tenant-a.bot.local" }, tenants);
    const foundWithUnmatchedDestination = resolveTenant(
      {
        destination: "UNKNOWN",
        host: "tenant-b.bot.local"
      },
      tenants
    );

    expect(foundWithMissingDestination?.tenantId).toBe("tenant-a");
    expect(foundWithUnmatchedDestination?.tenantId).toBe("tenant-b");
  });

  it("returns undefined when no enabled tenant matches", () => {
    const found = resolveTenant(
      {
        destination: "U333",
        host: "tenant-disabled.bot.local"
      },
      tenants
    );

    expect(found).toBeUndefined();
  });
});
