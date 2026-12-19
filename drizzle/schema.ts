import { index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const products = mysqlTable("products", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").default(1).notNull(),
  sku: varchar("sku", { length: 64 }).notNull(),
  barcode: varchar("barcode", { length: 32 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  priceCents: int("priceCents").notNull(),
  costCents: int("costCents").default(0).notNull(),
  stock: int("stock").default(0).notNull(),
  lowStockThreshold: int("lowStockThreshold").default(10).notNull(),
  color: varchar("color", { length: 20 }).default("#d8b49b").notNull(),
  isActive: int("isActive").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("products_business_sku_unique").on(table.businessId, table.sku),
  uniqueIndex("products_business_barcode_unique").on(table.businessId, table.barcode),
]);

export const inventoryMovements = mysqlTable("inventoryMovements", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").default(1).notNull(),
  branchId: int("branchId").default(1).notNull(),
  productId: int("productId").notNull(),
  quantityDelta: int("quantityDelta").notNull(),
  reason: mysqlEnum("reason", ["sale", "restock", "adjustment", "transfer_in", "transfer_out"]).notNull(),
  reference: varchar("reference", { length: 80 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("inventory_movements_business_branch_idx").on(table.businessId, table.branchId),
  index("inventory_movements_product_idx").on(table.productId),
]);

export const inventoryBalances = mysqlTable("inventoryBalances", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  branchId: int("branchId").notNull(),
  productId: int("productId").notNull(),
  quantityOnHand: int("quantityOnHand").default(0).notNull(),
  reservedQuantity: int("reservedQuantity").default(0).notNull(),
  reorderLevel: int("reorderLevel").default(0).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("inventory_balances_scope_product_unique").on(table.businessId, table.branchId, table.productId),
  index("inventory_balances_branch_idx").on(table.businessId, table.branchId),
]);

export const customers = mysqlTable("customers", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").default(1).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  phone: varchar("phone", { length: 32 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("customers_business_idx").on(table.businessId),
]);

export const sales = mysqlTable("sales", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").default(1).notNull(),
  branchId: int("branchId").default(1).notNull(),
  orderNumber: varchar("orderNumber", { length: 32 }).notNull().unique(),
  idempotencyKey: varchar("idempotencyKey", { length: 96 }),
  customerId: int("customerId"),
  customerName: varchar("customerName", { length: 160 }).default("Walk-in customer").notNull(),
  subtotalCents: int("subtotalCents").notNull(),
  taxCents: int("taxCents").notNull(),
  totalCents: int("totalCents").notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["cash", "card", "mobile_money", "bank_transfer"]).default("cash").notNull(),
  status: mysqlEnum("status", ["paid", "refunded", "pending"]).default("paid").notNull(),
  source: mysqlEnum("source", ["online", "offline"]).default("online").notNull(),
  syncedAt: timestamp("syncedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("sales_business_idempotency_key_unique").on(table.businessId, table.idempotencyKey),
  index("sales_business_branch_created_idx").on(table.businessId, table.branchId, table.createdAt),
]);

export const saleItems = mysqlTable("saleItems", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").default(1).notNull(),
  branchId: int("branchId").default(1).notNull(),
  saleId: int("saleId").notNull(),
  productId: int("productId").notNull(),
  quantity: int("quantity").notNull(),
  unitPriceCents: int("unitPriceCents").notNull(),
  unitCostCents: int("unitCostCents").default(0).notNull(),
  lineTotalCents: int("lineTotalCents").notNull(),
}, table => [
  index("sale_items_sale_idx").on(table.saleId),
  index("sale_items_business_branch_idx").on(table.businessId, table.branchId),
]);

export const expenses = mysqlTable("expenses", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").default(1).notNull(),
  branchId: int("branchId"),
  description: varchar("description", { length: 160 }).notNull(),
  amountCents: int("amountCents").notNull(),
  category: varchar("category", { length: 80 }).default("General").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("expenses_business_created_idx").on(table.businessId, table.createdAt),
]);

export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  branchId: int("branchId").notNull(),
  saleId: int("saleId").notNull(),
  amountCents: int("amountCents").notNull(),
  method: mysqlEnum("method", ["cash", "card", "mobile_money", "bank_transfer"]).notNull(),
  status: mysqlEnum("status", ["pending", "verified", "failed", "refunded"]).default("pending").notNull(),
  provider: varchar("provider", { length: 64 }),
  providerReference: varchar("providerReference", { length: 160 }),
  evidenceUri: varchar("evidenceUri", { length: 512 }),
  idempotencyKey: varchar("idempotencyKey", { length: 96 }),
  verifiedBy: int("verifiedBy"),
  verifiedAt: timestamp("verifiedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("payments_business_idempotency_key_unique").on(table.businessId, table.idempotencyKey),
  index("payments_sale_idx").on(table.saleId),
  index("payments_business_branch_idx").on(table.businessId, table.branchId),
]);

export const paymentAttempts = mysqlTable("paymentAttempts", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  branchId: int("branchId").notNull(),
  saleId: int("saleId"),
  paymentId: int("paymentId"),
  provider: varchar("provider", { length: 64 }),
  status: mysqlEnum("status", ["pending", "verified", "failed", "refunded"]).default("pending").notNull(),
  amountCents: int("amountCents").notNull(),
  payload: text("payload"),
  idempotencyKey: varchar("idempotencyKey", { length: 96 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("payment_attempts_business_idempotency_key_unique").on(table.businessId, table.idempotencyKey),
  index("payment_attempts_payment_idx").on(table.paymentId),
  index("payment_attempts_business_branch_idx").on(table.businessId, table.branchId),
]);

export const paymentProviderEvents = mysqlTable("paymentProviderEvents", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  provider: varchar("provider", { length: 64 }).notNull(),
  eventId: varchar("eventId", { length: 160 }).notNull(),
  eventType: varchar("eventType", { length: 96 }),
  payloadHash: varchar("payloadHash", { length: 64 }).notNull(),
  payload: text("payload"),
  receivedAt: timestamp("receivedAt").defaultNow().notNull(),
  processedAt: timestamp("processedAt"),
}, table => [
  uniqueIndex("payment_provider_events_business_event_unique").on(table.businessId, table.provider, table.eventId),
]);

export const refunds = mysqlTable("refunds", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  branchId: int("branchId").notNull(),
  saleId: int("saleId").notNull(),
  paymentId: int("paymentId"),
  amountCents: int("amountCents").notNull(),
  reason: varchar("reason", { length: 240 }),
  status: mysqlEnum("status", ["pending", "completed", "failed"]).default("pending").notNull(),
  idempotencyKey: varchar("idempotencyKey", { length: 96 }),
  performedBy: int("performedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("refunds_business_idempotency_key_unique").on(table.businessId, table.idempotencyKey),
  index("refunds_sale_idx").on(table.saleId),
  index("refunds_business_branch_idx").on(table.businessId, table.branchId),
]);

export const businesses = mysqlTable("businesses", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 120 }).notNull(),
  status: mysqlEnum("status", ["active", "suspended", "closed"]).default("active").notNull(),
  industry: varchar("industry", { length: 64 }),
  currency: varchar("currency", { length: 8 }).default("USD").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("businesses_slug_unique").on(table.slug),
  index("businesses_status_idx").on(table.status),
]);

export const branches = mysqlTable("branches", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  code: varchar("code", { length: 64 }).notNull(),
  isDefault: int("isDefault").default(0).notNull(),
  status: mysqlEnum("status", ["active", "suspended", "closed"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("branches_business_code_unique").on(table.businessId, table.code),
  index("branches_business_idx").on(table.businessId),
]);

export const businessMemberships = mysqlTable("businessMemberships", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  userId: int("userId").notNull(),
  roleKey: varchar("roleKey", { length: 64 }).notNull(),
  status: mysqlEnum("status", ["active", "suspended", "invited", "removed"]).default("active").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("business_memberships_business_user_unique").on(table.businessId, table.userId),
  index("business_memberships_user_idx").on(table.userId),
]);

export const businessRoles = mysqlTable("businessRoles", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  roleKey: varchar("roleKey", { length: 64 }).notNull(),
  name: varchar("name", { length: 120 }).notNull(),
  isSystem: int("isSystem").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("business_roles_business_key_unique").on(table.businessId, table.roleKey),
]);

export const permissions = mysqlTable("permissions", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 96 }).notNull(),
  description: varchar("description", { length: 240 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("permissions_key_unique").on(table.key),
]);

export const rolePermissions = mysqlTable("rolePermissions", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  roleKey: varchar("roleKey", { length: 64 }).notNull(),
  permissionKey: varchar("permissionKey", { length: 96 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("role_permissions_business_role_permission_unique").on(table.businessId, table.roleKey, table.permissionKey),
  index("role_permissions_business_role_idx").on(table.businessId, table.roleKey),
]);

export const businessSettings = mysqlTable("businessSettings", {
  businessId: int("businessId").primaryKey().notNull(),
  settings: text("settings").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const invitations = mysqlTable("invitations", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  roleKey: varchar("roleKey", { length: 64 }).notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
  status: mysqlEnum("status", ["pending", "accepted", "revoked", "expired"]).default("pending").notNull(),
  invitedBy: int("invitedBy").notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  acceptedAt: timestamp("acceptedAt"),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("invitations_token_hash_unique").on(table.tokenHash),
  index("invitations_business_idx").on(table.businessId),
]);

export const userIdentities = mysqlTable("userIdentities", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  provider: varchar("provider", { length: 32 }).notNull(),
  identifier: varchar("identifier", { length: 320 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("user_identities_provider_identifier_unique").on(table.provider, table.identifier),
  index("user_identities_user_idx").on(table.userId),
]);

export const passwordCredentials = mysqlTable("passwordCredentials", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  passwordHash: text("passwordHash").notNull(),
  version: int("version").default(1).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("password_credentials_user_unique").on(table.userId),
]);

export const authSessions = mysqlTable("authSessions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
  businessId: int("businessId"),
  branchId: int("branchId"),
  deviceId: int("deviceId"),
  ipHash: varchar("ipHash", { length: 64 }),
  userAgent: varchar("userAgent", { length: 320 }),
  lastUsedAt: timestamp("lastUsedAt").defaultNow().notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("auth_sessions_token_hash_unique").on(table.tokenHash),
  index("auth_sessions_user_idx").on(table.userId),
  index("auth_sessions_device_idx").on(table.deviceId),
]);

export const passwordResetTokens = mysqlTable("passwordResetTokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  tokenHash: varchar("tokenHash", { length: 64 }).notNull(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("password_reset_tokens_token_hash_unique").on(table.tokenHash),
  index("password_reset_tokens_user_idx").on(table.userId),
]);

export const loginAttempts = mysqlTable("loginAttempts", {
  id: int("id").autoincrement().primaryKey(),
  identifierHash: varchar("identifierHash", { length: 64 }).notNull(),
  ipHash: varchar("ipHash", { length: 64 }),
  success: int("success").default(0).notNull(),
  reason: varchar("reason", { length: 64 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  index("login_attempts_identifier_created_idx").on(table.identifierHash, table.createdAt),
  index("login_attempts_ip_created_idx").on(table.ipHash, table.createdAt),
]);

export const devices = mysqlTable("devices", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  branchId: int("branchId").notNull(),
  deviceKey: varchar("deviceKey", { length: 96 }).notNull(),
  label: varchar("label", { length: 160 }).notNull(),
  status: mysqlEnum("status", ["active", "suspended", "revoked"]).default("active").notNull(),
  lastSeenAt: timestamp("lastSeenAt"),
  revokedAt: timestamp("revokedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("devices_device_key_unique").on(table.deviceKey),
  index("devices_business_branch_idx").on(table.businessId, table.branchId),
]);

export const modules = mysqlTable("modules", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 96 }).notNull(),
  name: varchar("name", { length: 160 }).notNull(),
  description: varchar("description", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("modules_key_unique").on(table.key),
]);

export const businessModules = mysqlTable("businessModules", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  moduleKey: varchar("moduleKey", { length: 96 }).notNull(),
  enabled: int("enabled").default(0).notNull(),
  settings: text("settings"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("business_modules_business_module_unique").on(table.businessId, table.moduleKey),
]);

export const capabilities = mysqlTable("capabilities", {
  id: int("id").autoincrement().primaryKey(),
  key: varchar("key", { length: 96 }).notNull(),
  moduleKey: varchar("moduleKey", { length: 96 }).notNull(),
  description: varchar("description", { length: 320 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [
  uniqueIndex("capabilities_key_unique").on(table.key),
  index("capabilities_module_idx").on(table.moduleKey),
]);

export const businessCapabilities = mysqlTable("businessCapabilities", {
  id: int("id").autoincrement().primaryKey(),
  businessId: int("businessId").notNull(),
  capabilityKey: varchar("capabilityKey", { length: 96 }).notNull(),
  enabled: int("enabled").default(0).notNull(),
  settings: text("settings"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [
  uniqueIndex("business_capabilities_business_capability_unique").on(table.businessId, table.capabilityKey),
]);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Product = typeof products.$inferSelect;
export type Sale = typeof sales.$inferSelect;
