import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import type { AuthenticatedUser } from "../_core/sdk";
import { getDb } from "../db";
import type { ActiveTenantScope } from "./posInventory";
import {
  businessCapabilities,
  businesses,
  businessMemberships,
  businessModules,
  businessRoles,
  businessSettings,
  branches,
  capabilities,
  modules,
  permissions,
  rolePermissions,
} from "../../drizzle/schema";

export const PERMISSIONS = {
  PRODUCTS_READ: "products.read",
  PRODUCTS_MANAGE: "products.manage",
  INVENTORY_READ: "inventory.read",
  INVENTORY_ADJUST: "inventory.adjust",
  INVENTORY_RECONCILE: "inventory.reconcile",
  STOCK_TRANSFER: "stock.transfer",
  SALES_CREATE: "sales.create",
  SALES_READ: "sales.read",
  SALES_REFUND: "sales.refund",
  PAYMENTS_VERIFY: "payments.verify",
  CUSTOMERS_READ: "customers.read",
  CUSTOMERS_MANAGE: "customers.manage",
  FINANCE_READ: "finance.read",
  EXPENSES_MANAGE: "expenses.manage",
  MEMBERS_MANAGE: "members.manage",
  DEVICES_MANAGE: "devices.manage",
  DEVICES_READ: "devices.read",
  SETTINGS_MANAGE: "settings.manage",
  MODULES_MANAGE: "modules.manage",
  REPORTS_READ: "reports.read",
} as const;

export type PermissionKey = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const ALL_PERMISSIONS: PermissionKey[] = Object.values(PERMISSIONS);

export const ROLE_PERMISSION_KEYS: Record<string, PermissionKey[]> = {
  owner: ALL_PERMISSIONS,
  admin: ALL_PERMISSIONS,
  manager: [
    PERMISSIONS.PRODUCTS_READ,
    PERMISSIONS.PRODUCTS_MANAGE,
    PERMISSIONS.INVENTORY_READ,
    PERMISSIONS.INVENTORY_ADJUST,
    PERMISSIONS.INVENTORY_RECONCILE,
    PERMISSIONS.STOCK_TRANSFER,
    PERMISSIONS.SALES_CREATE,
    PERMISSIONS.SALES_READ,
    PERMISSIONS.SALES_REFUND,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.CUSTOMERS_MANAGE,
    PERMISSIONS.FINANCE_READ,
    PERMISSIONS.EXPENSES_MANAGE,
    PERMISSIONS.DEVICES_READ,
    PERMISSIONS.REPORTS_READ,
  ],
  cashier: [
    PERMISSIONS.PRODUCTS_READ,
    PERMISSIONS.INVENTORY_READ,
    PERMISSIONS.SALES_CREATE,
    PERMISSIONS.SALES_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.CUSTOMERS_MANAGE,
  ],
  accountant: [
    PERMISSIONS.SALES_READ,
    PERMISSIONS.FINANCE_READ,
    PERMISSIONS.EXPENSES_MANAGE,
    PERMISSIONS.REPORTS_READ,
  ],
  viewer: [
    PERMISSIONS.PRODUCTS_READ,
    PERMISSIONS.INVENTORY_READ,
    PERMISSIONS.SALES_READ,
    PERMISSIONS.CUSTOMERS_READ,
    PERMISSIONS.FINANCE_READ,
    PERMISSIONS.REPORTS_READ,
  ],
};

const ROLE_NAMES: Record<string, string> = {
  owner: "Owner",
  admin: "Administrator",
  manager: "Manager",
  cashier: "Cashier",
  accountant: "Accountant",
  viewer: "Viewer",
};

const CORE_MODULES = [
  { key: "core.pos", name: "Point of Sale", description: "Core checkout and receipt workflows" },
  { key: "core.catalog", name: "Catalog", description: "Business product catalog" },
  { key: "core.inventory", name: "Inventory", description: "Branch inventory balances and movements" },
  { key: "core.customers", name: "Customers", description: "Customer directory" },
  { key: "core.payments", name: "Payments", description: "Payment and refund workflows" },
  { key: "core.finance", name: "Finance", description: "Expenses and financial summaries" },
  { key: "core.reports", name: "Reports", description: "Business reporting" },
];

const INDUSTRY_MODULES = [
  { key: "industry.retail", name: "Retail", description: "General retail capabilities" },
  { key: "industry.supermarket", name: "Supermarket", description: "High-volume grocery capabilities" },
  { key: "industry.restaurant", name: "Restaurant", description: "Tables, orders, and kitchen workflows" },
  { key: "industry.pharmacy", name: "Pharmacy", description: "Batch, expiry, and prescription workflows" },
  { key: "industry.wholesale", name: "Wholesale", description: "Bulk pricing and credit capabilities" },
  { key: "industry.fashion", name: "Fashion", description: "Variant and seasonal catalog capabilities" },
  { key: "industry.services", name: "Services", description: "Appointment and service billing capabilities" },
];

const CAPABILITIES = [
  { key: PERMISSIONS.SALES_CREATE, moduleKey: "core.pos" },
  { key: PERMISSIONS.SALES_READ, moduleKey: "core.pos" },
  { key: PERMISSIONS.SALES_REFUND, moduleKey: "core.pos" },
  { key: PERMISSIONS.PRODUCTS_READ, moduleKey: "core.catalog" },
  { key: PERMISSIONS.PRODUCTS_MANAGE, moduleKey: "core.catalog" },
  { key: PERMISSIONS.INVENTORY_READ, moduleKey: "core.inventory" },
  { key: PERMISSIONS.INVENTORY_ADJUST, moduleKey: "core.inventory" },
  { key: PERMISSIONS.STOCK_TRANSFER, moduleKey: "core.inventory" },
  { key: PERMISSIONS.CUSTOMERS_READ, moduleKey: "core.customers" },
  { key: PERMISSIONS.CUSTOMERS_MANAGE, moduleKey: "core.customers" },
  { key: PERMISSIONS.PAYMENTS_VERIFY, moduleKey: "core.payments" },
  { key: PERMISSIONS.FINANCE_READ, moduleKey: "core.finance" },
  { key: PERMISSIONS.EXPENSES_MANAGE, moduleKey: "core.finance" },
  { key: PERMISSIONS.REPORTS_READ, moduleKey: "core.reports" },
  { key: PERMISSIONS.MEMBERS_MANAGE, moduleKey: "core.pos" },
  { key: PERMISSIONS.DEVICES_MANAGE, moduleKey: "core.pos" },
  { key: PERMISSIONS.SETTINGS_MANAGE, moduleKey: "core.pos" },
];

export function permissionsForRole(roleKey: string): PermissionKey[] {
  return ROLE_PERMISSION_KEYS[roleKey] ?? [];
}

function forbidden(message: string): never {
  throw new TRPCError({ code: "FORBIDDEN", message });
}

export async function getActiveMemberships(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(businessMemberships)
    .where(and(eq(businessMemberships.userId, userId), eq(businessMemberships.status, "active")));
}

export async function assertBusinessAccess(userId: number, businessId: number) {
  if (!Number.isInteger(businessId) || businessId <= 0) {
    forbidden("Invalid business");
  }
  const [membership] = await getActiveMemberships(userId).then(rows =>
    rows.filter(row => row.businessId === businessId)
  );
  if (!membership) {
    forbidden("No active membership for this business");
  }
  return membership;
}

export async function assertBranchAccess(userId: number, businessId: number, branchId: number) {
  const membership = await assertBusinessAccess(userId, businessId);
  if (!Number.isInteger(branchId) || branchId <= 0) {
    forbidden("Invalid branch");
  }
  const db = await getDb();
  if (!db) forbidden("Database is not available");
  const [branch] = await db
    .select()
    .from(branches)
    .where(and(
      eq(branches.id, branchId),
      eq(branches.businessId, businessId),
      eq(branches.status, "active")
    ))
    .limit(1);
  if (!branch) {
    forbidden("No active access to this branch");
  }
  return { membership, branch };
}

export async function getUserPermissions(userId: number, businessId: number): Promise<string[]> {
  await assertBusinessAccess(userId, businessId);
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({ permissionKey: rolePermissions.permissionKey })
    .from(rolePermissions)
    .innerJoin(
      businessMemberships,
      and(
        eq(rolePermissions.businessId, businessMemberships.businessId),
        eq(rolePermissions.roleKey, businessMemberships.roleKey)
      )
    )
    .where(and(
      eq(businessMemberships.userId, userId),
      eq(businessMemberships.businessId, businessId),
      eq(businessMemberships.status, "active")
    ));
  if (rows.length > 0) {
    return rows.map(row => row.permissionKey);
  }
  const memberships = await getActiveMemberships(userId);
  const membership = memberships.find(row => row.businessId === businessId);
  return membership ? permissionsForRole(membership.roleKey) : [];
}

export async function hasPermission(userId: number, businessId: number, permissionKey: PermissionKey): Promise<boolean> {
  const userPermissions = await getUserPermissions(userId, businessId);
  return userPermissions.includes(permissionKey);
}

export async function requirePermission(userId: number, businessId: number, permissionKey: PermissionKey) {
  if (!(await hasPermission(userId, businessId, permissionKey))) {
    forbidden("Missing required permission");
  }
}

export async function getTenantContext(
  userId: number,
  preferredBusinessId?: number | null,
  preferredBranchId?: number | null
) {
  const memberships = await getActiveMemberships(userId);
  if (memberships.length === 0) {
    return {
      businesses: [],
      branches: [],
      permissions: [] as string[],
      activeBusinessId: null,
      activeBranchId: null,
      roleKey: null,
      businessName: null,
    };
  }

  const activeBusinessId = preferredBusinessId && memberships.some(row => row.businessId === preferredBusinessId)
    ? preferredBusinessId
    : memberships[0].businessId;

  const db = await getDb();
  const branchRows = db
    ? await db
        .select()
        .from(branches)
        .where(and(eq(branches.businessId, activeBusinessId), eq(branches.status, "active")))
    : [];

  const activeBranchId = preferredBranchId && branchRows.some(row => row.id === preferredBranchId)
    ? preferredBranchId
    : branchRows.find(row => row.isDefault === 1)?.id ?? branchRows[0]?.id ?? null;

  const permissions = await getUserPermissions(userId, activeBusinessId);
  const activeMembership = memberships.find(row => row.businessId === activeBusinessId);
  const [business] = db
    ? await db.select({ name: businesses.name }).from(businesses).where(eq(businesses.id, activeBusinessId)).limit(1)
    : [undefined];

  return {
    businessName: business?.name ?? null,
    businesses: memberships.map(row => ({ businessId: row.businessId, roleKey: row.roleKey })),
    branches: branchRows.map(row => ({
      id: row.id,
      businessId: row.businessId,
      name: row.name,
      code: row.code,
      isDefault: row.isDefault,
    })),
    permissions,
    activeBusinessId,
    activeBranchId,
    roleKey: activeMembership?.roleKey ?? null,
  };
}

export async function requireActiveScope(
  user: AuthenticatedUser | null,
  session?: { businessId?: number | null; branchId?: number | null } | null
): Promise<ActiveTenantScope> {
  if (!user) forbidden("Authentication is required");
  const context = await getTenantContext(
    user.id,
    session?.businessId ?? undefined,
    session?.branchId ?? undefined
  );
  const businessId = context.activeBusinessId;
  const branchId = context.activeBranchId;
  if (!businessId || !branchId) forbidden("No active business branch is available");
  await assertBranchAccess(user.id, businessId, branchId);
  return { businessId, branchId };
}

export async function seedBusinessDefaults(db: any, businessId: number) {
  const now = new Date();

  for (const permission of Object.values(PERMISSIONS)) {
    await db.insert(permissions).values({
      key: permission,
      description: permission,
      createdAt: now,
    }).onDuplicateKeyUpdate({ set: { description: permission } });
  }

  for (const [roleKey, name] of Object.entries(ROLE_NAMES)) {
    await db.insert(businessRoles).values({
      businessId,
      roleKey,
      name,
      isSystem: 1,
      createdAt: now,
      updatedAt: now,
    }).onDuplicateKeyUpdate({ set: { name, isSystem: 1 } });
  }

  for (const [roleKey, permissionKeys] of Object.entries(ROLE_PERMISSION_KEYS)) {
    for (const permissionKey of permissionKeys) {
      await db.insert(rolePermissions).values({
        businessId,
        roleKey,
        permissionKey,
        createdAt: now,
      }).onDuplicateKeyUpdate({ set: { businessId } });
    }
  }

  await db.insert(businessSettings).values({
    businessId,
    settings: JSON.stringify({ currency: "USD", taxRateBps: 800, features: {} }),
    updatedAt: now,
  }).onDuplicateKeyUpdate({ set: { businessId } });

  for (const module of CORE_MODULES) {
    await db.insert(modules).values({
      key: module.key,
      name: module.name,
      description: module.description,
      createdAt: now,
    }).onDuplicateKeyUpdate({ set: { name: module.name, description: module.description } });
    await db.insert(businessModules).values({
      businessId,
      moduleKey: module.key,
      enabled: 1,
      settings: null,
      createdAt: now,
      updatedAt: now,
    }).onDuplicateKeyUpdate({ set: { enabled: 1 } });
  }

  for (const module of INDUSTRY_MODULES) {
    await db.insert(modules).values({
      key: module.key,
      name: module.name,
      description: module.description,
      createdAt: now,
    }).onDuplicateKeyUpdate({ set: { name: module.name, description: module.description } });
  }

  for (const capability of CAPABILITIES) {
    await db.insert(capabilities).values({
      key: capability.key,
      moduleKey: capability.moduleKey,
      description: capability.key,
      createdAt: now,
    }).onDuplicateKeyUpdate({ set: { moduleKey: capability.moduleKey, description: capability.key } });
    await db.insert(businessCapabilities).values({
      businessId,
      capabilityKey: capability.key,
      enabled: 1,
      settings: null,
      createdAt: now,
      updatedAt: now,
    }).onDuplicateKeyUpdate({ set: { enabled: 1 } });
  }
}
