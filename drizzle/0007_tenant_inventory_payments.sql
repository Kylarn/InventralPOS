ALTER TABLE `products` ADD `businessId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `inventoryMovements` ADD `businessId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `inventoryMovements` ADD `branchId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `inventoryMovements` MODIFY `reason` enum('sale','restock','adjustment','transfer_in','transfer_out') NOT NULL;--> statement-breakpoint
ALTER TABLE `customers` ADD `businessId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `sales` ADD `businessId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `sales` ADD `branchId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `sales` ADD `idempotencyKey` varchar(96);--> statement-breakpoint
ALTER TABLE `sales` ADD `source` enum('online','offline') NOT NULL DEFAULT 'online';--> statement-breakpoint
ALTER TABLE `sales` ADD `syncedAt` timestamp;--> statement-breakpoint
ALTER TABLE `sales` MODIFY `paymentMethod` enum('cash','card','mobile_money','bank_transfer') NOT NULL DEFAULT 'cash';--> statement-breakpoint
ALTER TABLE `saleItems` ADD `businessId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `saleItems` ADD `branchId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `expenses` ADD `businessId` int NOT NULL DEFAULT 1;--> statement-breakpoint
ALTER TABLE `expenses` ADD `branchId` int;--> statement-breakpoint
CREATE TABLE `inventoryBalances` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`branchId` int NOT NULL,
	`productId` int NOT NULL,
	`quantityOnHand` int NOT NULL DEFAULT 0,
	`reservedQuantity` int NOT NULL DEFAULT 0,
	`reorderLevel` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `inventoryBalances_id` PRIMARY KEY(`id`),
	CONSTRAINT `inventory_balances_scope_product_unique` UNIQUE(`businessId`,`branchId`,`productId`)
);--> statement-breakpoint
CREATE INDEX `inventory_balances_branch_idx` ON `inventoryBalances` (`businessId`,`branchId`);--> statement-breakpoint
CREATE INDEX `inventory_movements_business_branch_idx` ON `inventoryMovements` (`businessId`,`branchId`);--> statement-breakpoint
CREATE INDEX `inventory_movements_product_idx` ON `inventoryMovements` (`productId`);--> statement-breakpoint
CREATE INDEX `customers_business_idx` ON `customers` (`businessId`);--> statement-breakpoint
CREATE INDEX `sales_business_branch_created_idx` ON `sales` (`businessId`,`branchId`,`createdAt`);--> statement-breakpoint
CREATE UNIQUE INDEX `sales_idempotency_key_unique` ON `sales` (`idempotencyKey`);--> statement-breakpoint
CREATE INDEX `sale_items_sale_idx` ON `saleItems` (`saleId`);--> statement-breakpoint
CREATE INDEX `sale_items_business_branch_idx` ON `saleItems` (`businessId`,`branchId`);--> statement-breakpoint
CREATE INDEX `expenses_business_created_idx` ON `expenses` (`businessId`,`createdAt`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`branchId` int NOT NULL,
	`saleId` int NOT NULL,
	`amountCents` int NOT NULL,
	`method` enum('cash','card','mobile_money','bank_transfer') NOT NULL,
	`status` enum('pending','verified','failed','refunded') NOT NULL DEFAULT 'pending',
	`provider` varchar(64),
	`providerReference` varchar(160),
	`evidenceUri` varchar(512),
	`idempotencyKey` varchar(96),
	`verifiedBy` int,
	`verifiedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `payments_id` PRIMARY KEY(`id`),
	CONSTRAINT `payments_idempotency_key_unique` UNIQUE(`idempotencyKey`)
);--> statement-breakpoint
CREATE INDEX `payments_sale_idx` ON `payments` (`saleId`);--> statement-breakpoint
CREATE INDEX `payments_business_branch_idx` ON `payments` (`businessId`,`branchId`);--> statement-breakpoint
CREATE TABLE `paymentAttempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`branchId` int NOT NULL,
	`saleId` int,
	`paymentId` int,
	`provider` varchar(64),
	`status` enum('pending','verified','failed','refunded') NOT NULL DEFAULT 'pending',
	`amountCents` int NOT NULL,
	`payload` text,
	`idempotencyKey` varchar(96),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `paymentAttempts_id` PRIMARY KEY(`id`),
	CONSTRAINT `payment_attempts_idempotency_key_unique` UNIQUE(`idempotencyKey`)
);--> statement-breakpoint
CREATE INDEX `payment_attempts_payment_idx` ON `paymentAttempts` (`paymentId`);--> statement-breakpoint
CREATE INDEX `payment_attempts_business_branch_idx` ON `paymentAttempts` (`businessId`,`branchId`);--> statement-breakpoint
CREATE TABLE `paymentProviderEvents` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`provider` varchar(64) NOT NULL,
	`eventId` varchar(160) NOT NULL,
	`eventType` varchar(96),
	`payloadHash` varchar(64) NOT NULL,
	`payload` text,
	`receivedAt` timestamp NOT NULL DEFAULT (now()),
	`processedAt` timestamp,
	CONSTRAINT `paymentProviderEvents_id` PRIMARY KEY(`id`),
	CONSTRAINT `payment_provider_events_business_event_unique` UNIQUE(`businessId`,`provider`,`eventId`)
);--> statement-breakpoint
CREATE TABLE `refunds` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`branchId` int NOT NULL,
	`saleId` int NOT NULL,
	`paymentId` int,
	`amountCents` int NOT NULL,
	`reason` varchar(240),
	`status` enum('pending','completed','failed') NOT NULL DEFAULT 'pending',
	`idempotencyKey` varchar(96),
	`performedBy` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `refunds_id` PRIMARY KEY(`id`),
	CONSTRAINT `refunds_idempotency_key_unique` UNIQUE(`idempotencyKey`)
);--> statement-breakpoint
CREATE INDEX `refunds_sale_idx` ON `refunds` (`saleId`);--> statement-breakpoint
CREATE INDEX `refunds_business_branch_idx` ON `refunds` (`businessId`,`branchId`);--> statement-breakpoint
INSERT INTO `inventoryBalances` (`businessId`, `branchId`, `productId`, `quantityOnHand`, `reservedQuantity`, `reorderLevel`, `updatedAt`)
SELECT `businessId`, 1, `id`, `stock`, 0, `lowStockThreshold`, NOW() FROM `products`
ON DUPLICATE KEY UPDATE `businessId` = `businessId`;--> statement-breakpoint
UPDATE `inventoryMovements` SET `businessId` = 1 WHERE `businessId` = 0 OR `businessId` IS NULL;--> statement-breakpoint
UPDATE `inventoryMovements` SET `branchId` = 1 WHERE `branchId` = 0 OR `branchId` IS NULL;--> statement-breakpoint
UPDATE `customers` SET `businessId` = 1 WHERE `businessId` = 0 OR `businessId` IS NULL;--> statement-breakpoint
UPDATE `sales` SET `businessId` = 1 WHERE `businessId` = 0 OR `businessId` IS NULL;--> statement-breakpoint
UPDATE `sales` SET `branchId` = 1 WHERE `branchId` = 0 OR `branchId` IS NULL;--> statement-breakpoint
UPDATE `saleItems` SET `businessId` = 1 WHERE `businessId` = 0 OR `businessId` IS NULL;--> statement-breakpoint
UPDATE `saleItems` SET `branchId` = 1 WHERE `branchId` = 0 OR `branchId` IS NULL;--> statement-breakpoint
UPDATE `expenses` SET `businessId` = 1 WHERE `businessId` = 0 OR `businessId` IS NULL;
