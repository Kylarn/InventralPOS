INSERT INTO `businesses` (`id`, `name`, `slug`, `status`, `currency`, `createdAt`, `updatedAt`) VALUES (1, 'Default Business', 'default-business', 'active', 'USD', NOW(), NOW())
ON DUPLICATE KEY UPDATE `name` = `name`;
--> statement-breakpoint
INSERT INTO `branches` (`id`, `businessId`, `name`, `code`, `isDefault`, `status`, `createdAt`, `updatedAt`) VALUES (1, 1, 'Main Branch', 'MAIN', 1, 'active', NOW(), NOW())
ON DUPLICATE KEY UPDATE `name` = `name`;
--> statement-breakpoint
INSERT INTO `businessSettings` (`businessId`, `settings`, `updatedAt`) VALUES (1, '{"currency":"USD","taxRateBps":800,"features":{}}', NOW())
ON DUPLICATE KEY UPDATE `businessId` = `businessId`;
--> statement-breakpoint
INSERT INTO `permissions` (`key`, `description`, `createdAt`) VALUES
  ('products.read', 'View product catalog', NOW()),
  ('products.manage', 'Create and edit products', NOW()),
  ('inventory.read', 'View inventory balances', NOW()),
  ('inventory.adjust', 'Adjust inventory', NOW()),
  ('inventory.reconcile', 'Approve inventory reconciliation', NOW()),
  ('stock.transfer', 'Transfer stock between branches', NOW()),
  ('sales.create', 'Create sales', NOW()),
  ('sales.read', 'View sales', NOW()),
  ('sales.refund', 'Refund sales', NOW()),
  ('payments.verify', 'Verify manual payment evidence', NOW()),
  ('customers.read', 'View customers', NOW()),
  ('customers.manage', 'Create and edit customers', NOW()),
  ('finance.read', 'View finance summaries', NOW()),
  ('expenses.manage', 'Create and edit expenses', NOW()),
  ('members.manage', 'Invite and manage business members', NOW()),
  ('devices.manage', 'Register and revoke POS devices', NOW()),
  ('devices.read', 'View POS devices', NOW()),
  ('settings.manage', 'Edit business settings', NOW()),
  ('modules.manage', 'Enable and disable business modules', NOW()),
  ('reports.read', 'View business reports', NOW())
ON DUPLICATE KEY UPDATE `description` = `description`;
--> statement-breakpoint
INSERT INTO `businessRoles` (`businessId`, `roleKey`, `name`, `isSystem`, `createdAt`, `updatedAt`) VALUES
  (1, 'owner', 'Owner', 1, NOW(), NOW()),
  (1, 'admin', 'Administrator', 1, NOW(), NOW()),
  (1, 'manager', 'Manager', 1, NOW(), NOW()),
  (1, 'cashier', 'Cashier', 1, NOW(), NOW()),
  (1, 'accountant', 'Accountant', 1, NOW(), NOW()),
  (1, 'viewer', 'Viewer', 1, NOW(), NOW())
ON DUPLICATE KEY UPDATE `name` = `name`;
--> statement-breakpoint
INSERT INTO `rolePermissions` (`businessId`, `roleKey`, `permissionKey`, `createdAt`) VALUES
  (1, 'owner', 'products.read', NOW()),
  (1, 'owner', 'products.manage', NOW()),
  (1, 'owner', 'inventory.read', NOW()),
  (1, 'owner', 'inventory.adjust', NOW()),
  (1, 'owner', 'inventory.reconcile', NOW()),
  (1, 'owner', 'stock.transfer', NOW()),
  (1, 'owner', 'sales.create', NOW()),
  (1, 'owner', 'sales.read', NOW()),
  (1, 'owner', 'sales.refund', NOW()),
  (1, 'owner', 'payments.verify', NOW()),
  (1, 'owner', 'customers.read', NOW()),
  (1, 'owner', 'customers.manage', NOW()),
  (1, 'owner', 'finance.read', NOW()),
  (1, 'owner', 'expenses.manage', NOW()),
  (1, 'owner', 'members.manage', NOW()),
  (1, 'owner', 'devices.manage', NOW()),
  (1, 'owner', 'devices.read', NOW()),
  (1, 'owner', 'settings.manage', NOW()),
  (1, 'owner', 'modules.manage', NOW()),
  (1, 'owner', 'reports.read', NOW()),
  (1, 'admin', 'products.read', NOW()),
  (1, 'admin', 'products.manage', NOW()),
  (1, 'admin', 'inventory.read', NOW()),
  (1, 'admin', 'inventory.adjust', NOW()),
  (1, 'admin', 'inventory.reconcile', NOW()),
  (1, 'admin', 'stock.transfer', NOW()),
  (1, 'admin', 'sales.create', NOW()),
  (1, 'admin', 'sales.read', NOW()),
  (1, 'admin', 'sales.refund', NOW()),
  (1, 'admin', 'payments.verify', NOW()),
  (1, 'admin', 'customers.read', NOW()),
  (1, 'admin', 'customers.manage', NOW()),
  (1, 'admin', 'finance.read', NOW()),
  (1, 'admin', 'expenses.manage', NOW()),
  (1, 'admin', 'members.manage', NOW()),
  (1, 'admin', 'devices.manage', NOW()),
  (1, 'admin', 'devices.read', NOW()),
  (1, 'admin', 'settings.manage', NOW()),
  (1, 'admin', 'modules.manage', NOW()),
  (1, 'admin', 'reports.read', NOW()),
  (1, 'manager', 'products.read', NOW()),
  (1, 'manager', 'products.manage', NOW()),
  (1, 'manager', 'inventory.read', NOW()),
  (1, 'manager', 'inventory.adjust', NOW()),
  (1, 'manager', 'inventory.reconcile', NOW()),
  (1, 'manager', 'stock.transfer', NOW()),
  (1, 'manager', 'sales.create', NOW()),
  (1, 'manager', 'sales.read', NOW()),
  (1, 'manager', 'sales.refund', NOW()),
  (1, 'manager', 'customers.read', NOW()),
  (1, 'manager', 'customers.manage', NOW()),
  (1, 'manager', 'finance.read', NOW()),
  (1, 'manager', 'expenses.manage', NOW()),
  (1, 'manager', 'devices.read', NOW()),
  (1, 'manager', 'reports.read', NOW()),
  (1, 'cashier', 'products.read', NOW()),
  (1, 'cashier', 'inventory.read', NOW()),
  (1, 'cashier', 'sales.create', NOW()),
  (1, 'cashier', 'sales.read', NOW()),
  (1, 'cashier', 'customers.read', NOW()),
  (1, 'cashier', 'customers.manage', NOW()),
  (1, 'accountant', 'sales.read', NOW()),
  (1, 'accountant', 'finance.read', NOW()),
  (1, 'accountant', 'expenses.manage', NOW()),
  (1, 'accountant', 'reports.read', NOW()),
  (1, 'viewer', 'products.read', NOW()),
  (1, 'viewer', 'inventory.read', NOW()),
  (1, 'viewer', 'sales.read', NOW()),
  (1, 'viewer', 'customers.read', NOW()),
  (1, 'viewer', 'finance.read', NOW()),
  (1, 'viewer', 'reports.read', NOW())
ON DUPLICATE KEY UPDATE `businessId` = `businessId`;
--> statement-breakpoint
INSERT INTO `businessMemberships` (`businessId`, `userId`, `roleKey`, `status`, `createdAt`, `updatedAt`)
SELECT 1, `id`, CASE WHEN `role` = 'admin' THEN 'owner' ELSE 'cashier' END, 'active', NOW(), NOW()
FROM `users`
ON DUPLICATE KEY UPDATE `status` = `status`;
--> statement-breakpoint
INSERT INTO `modules` (`key`, `name`, `description`, `createdAt`) VALUES
  ('core.pos', 'Point of Sale', 'Core checkout and receipt workflows', NOW()),
  ('core.catalog', 'Catalog', 'Business product catalog', NOW()),
  ('core.inventory', 'Inventory', 'Branch inventory balances and movements', NOW()),
  ('core.customers', 'Customers', 'Customer directory', NOW()),
  ('core.payments', 'Payments', 'Payment and refund workflows', NOW()),
  ('core.finance', 'Finance', 'Expenses and financial summaries', NOW()),
  ('core.reports', 'Reports', 'Business reporting', NOW()),
  ('industry.retail', 'Retail', 'General retail capabilities', NOW()),
  ('industry.supermarket', 'Supermarket', 'High-volume grocery capabilities', NOW()),
  ('industry.restaurant', 'Restaurant', 'Tables, orders, and kitchen workflows', NOW()),
  ('industry.pharmacy', 'Pharmacy', 'Batch, expiry, and prescription workflows', NOW()),
  ('industry.wholesale', 'Wholesale', 'Bulk pricing and credit capabilities', NOW()),
  ('industry.fashion', 'Fashion', 'Variant and seasonal catalog capabilities', NOW()),
  ('industry.services', 'Services', 'Appointment and service billing capabilities', NOW())
ON DUPLICATE KEY UPDATE `name` = `name`;
--> statement-breakpoint
INSERT INTO `businessModules` (`businessId`, `moduleKey`, `enabled`, `settings`, `createdAt`, `updatedAt`) VALUES
  (1, 'core.pos', 1, NULL, NOW(), NOW()),
  (1, 'core.catalog', 1, NULL, NOW(), NOW()),
  (1, 'core.inventory', 1, NULL, NOW(), NOW()),
  (1, 'core.customers', 1, NULL, NOW(), NOW()),
  (1, 'core.payments', 1, NULL, NOW(), NOW()),
  (1, 'core.finance', 1, NULL, NOW(), NOW()),
  (1, 'core.reports', 1, NULL, NOW(), NOW()),
  (1, 'industry.retail', 1, NULL, NOW(), NOW())
ON DUPLICATE KEY UPDATE `enabled` = `enabled`;
--> statement-breakpoint
INSERT INTO `capabilities` (`key`, `moduleKey`, `description`, `createdAt`) VALUES
  ('sales.create', 'core.pos', 'Create sales', NOW()),
  ('sales.read', 'core.pos', 'Read sales', NOW()),
  ('sales.refund', 'core.pos', 'Refund sales', NOW()),
  ('products.read', 'core.catalog', 'Read products', NOW()),
  ('products.manage', 'core.catalog', 'Manage products', NOW()),
  ('inventory.read', 'core.inventory', 'Read inventory', NOW()),
  ('inventory.adjust', 'core.inventory', 'Adjust inventory', NOW()),
  ('stock.transfer', 'core.inventory', 'Transfer stock', NOW()),
  ('customers.read', 'core.customers', 'Read customers', NOW()),
  ('customers.manage', 'core.customers', 'Manage customers', NOW()),
  ('payments.verify', 'core.payments', 'Verify payments', NOW()),
  ('finance.read', 'core.finance', 'Read finance', NOW()),
  ('expenses.manage', 'core.finance', 'Manage expenses', NOW()),
  ('reports.read', 'core.reports', 'Read reports', NOW()),
  ('members.manage', 'core.pos', 'Manage members', NOW()),
  ('devices.manage', 'core.pos', 'Manage devices', NOW()),
  ('settings.manage', 'core.pos', 'Manage settings', NOW())
ON DUPLICATE KEY UPDATE `description` = `description`;
--> statement-breakpoint
INSERT INTO `businessCapabilities` (`businessId`, `capabilityKey`, `enabled`, `settings`, `createdAt`, `updatedAt`)
SELECT 1, `key`, 1, NULL, NOW(), NOW() FROM `capabilities`
ON DUPLICATE KEY UPDATE `enabled` = `enabled`;
