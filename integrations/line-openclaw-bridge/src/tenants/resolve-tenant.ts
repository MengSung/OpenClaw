export type TenantConfig = {
  tenantId: string;
  lineDestination: string;
  hostPattern?: string;
  enabled: boolean;
};

export type TenantResolveInput = {
  destination?: string;
  host?: string;
};

export function resolveTenant(
  input: TenantResolveInput,
  tenants: TenantConfig[]
): TenantConfig | undefined {
  const enabledTenants = tenants.filter((tenant) => tenant.enabled);

  if (input.destination) {
    const tenantByDestination = enabledTenants.find(
      (tenant) => tenant.lineDestination === input.destination
    );

    if (tenantByDestination) {
      return tenantByDestination;
    }
  }

  if (input.host) {
    return enabledTenants.find((tenant) => tenant.hostPattern === input.host);
  }

  return undefined;
}
