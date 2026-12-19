ALTER TABLE `products` DROP INDEX `products_sku_unique`;--> statement-breakpoint
ALTER TABLE `products` DROP INDEX `products_barcode_unique`;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_business_sku_unique` UNIQUE (`businessId`, `sku`);--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_business_barcode_unique` UNIQUE (`businessId`, `barcode`);--> statement-breakpoint
ALTER TABLE `sales` DROP INDEX `sales_idempotency_key_unique`;--> statement-breakpoint
ALTER TABLE `sales` ADD CONSTRAINT `sales_business_idempotency_key_unique` UNIQUE (`businessId`, `idempotencyKey`);--> statement-breakpoint
ALTER TABLE `payments` DROP INDEX `payments_idempotency_key_unique`;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_business_idempotency_key_unique` UNIQUE (`businessId`, `idempotencyKey`);--> statement-breakpoint
ALTER TABLE `paymentAttempts` DROP INDEX `payment_attempts_idempotency_key_unique`;--> statement-breakpoint
ALTER TABLE `paymentAttempts` ADD CONSTRAINT `payment_attempts_business_idempotency_key_unique` UNIQUE (`businessId`, `idempotencyKey`);--> statement-breakpoint
ALTER TABLE `refunds` DROP INDEX `refunds_idempotency_key_unique`;--> statement-breakpoint
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_business_idempotency_key_unique` UNIQUE (`businessId`, `idempotencyKey`);--> statement-breakpoint
ALTER TABLE `saleItems` ADD `unitCostCents` int NOT NULL DEFAULT 0;
