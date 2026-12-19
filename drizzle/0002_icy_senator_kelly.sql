ALTER TABLE `products` ADD `barcode` varchar(32) NULL;--> statement-breakpoint
UPDATE `products` SET `barcode` = CASE `sku`
  WHEN 'BEV-001' THEN '810000000001'
  WHEN 'BAK-001' THEN '810000000002'
  WHEN 'BEV-002' THEN '810000000003'
  WHEN 'KIT-001' THEN '810000000004'
  WHEN 'BAK-002' THEN '810000000005'
  WHEN 'PAN-001' THEN '810000000006'
  ELSE CONCAT('810000', LPAD(`id`, 6, '0'))
END WHERE `barcode` IS NULL;--> statement-breakpoint
ALTER TABLE `products` MODIFY `barcode` varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_barcode_unique` UNIQUE(`barcode`);
