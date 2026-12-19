import { describe, expect, it } from "vitest";
import { PERMISSIONS, permissionsForRole, ROLE_PERMISSION_KEYS } from "./modules/tenancy";

describe("business role permissions", () => {
  it("grants owners all permissions", () => {
    expect(permissionsForRole("owner")).toEqual(Object.values(PERMISSIONS));
  });

  it("limits cashiers to counter operations", () => {
    const permissions = permissionsForRole("cashier");
    expect(permissions).toContain(PERMISSIONS.SALES_CREATE);
    expect(permissions).toContain(PERMISSIONS.PRODUCTS_READ);
    expect(permissions).not.toContain(PERMISSIONS.SETTINGS_MANAGE);
    expect(permissions).not.toContain(PERMISSIONS.SALES_REFUND);
    expect(permissions).not.toContain(PERMISSIONS.MEMBERS_MANAGE);
  });

  it("limits accountants to financial visibility", () => {
    const permissions = permissionsForRole("accountant");
    expect(permissions).toContain(PERMISSIONS.FINANCE_READ);
    expect(permissions).toContain(PERMISSIONS.REPORTS_READ);
    expect(permissions).not.toContain(PERMISSIONS.SALES_CREATE);
  });

  it("gives viewers read-only permissions", () => {
    const permissions = permissionsForRole("viewer");
    expect(permissions).toContain(PERMISSIONS.SALES_READ);
    expect(permissions).not.toContain(PERMISSIONS.EXPENSES_MANAGE);
    expect(permissions).not.toContain(PERMISSIONS.INVENTORY_ADJUST);
  });

  it("fails closed for unknown roles", () => {
    expect(permissionsForRole("unknown-role")).toEqual([]);
    expect(ROLE_PERMISSION_KEYS.cashier.length).toBeGreaterThan(0);
  });
});
