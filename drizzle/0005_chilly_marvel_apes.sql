CREATE TABLE `authSessions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`businessId` int,
	`branchId` int,
	`deviceId` int,
	`ipHash` varchar(64),
	`userAgent` varchar(320),
	`lastUsedAt` timestamp NOT NULL DEFAULT (now()),
	`expiresAt` timestamp NOT NULL,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `authSessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `auth_sessions_token_hash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `branches` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`name` varchar(160) NOT NULL,
	`code` varchar(64) NOT NULL,
	`isDefault` int NOT NULL DEFAULT 0,
	`status` enum('active','suspended','closed') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `branches_id` PRIMARY KEY(`id`),
	CONSTRAINT `branches_business_code_unique` UNIQUE(`businessId`,`code`)
);
--> statement-breakpoint
CREATE TABLE `businessCapabilities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`capabilityKey` varchar(96) NOT NULL,
	`enabled` int NOT NULL DEFAULT 0,
	`settings` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businessCapabilities_id` PRIMARY KEY(`id`),
	CONSTRAINT `business_capabilities_business_capability_unique` UNIQUE(`businessId`,`capabilityKey`)
);
--> statement-breakpoint
CREATE TABLE `businessMemberships` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`userId` int NOT NULL,
	`roleKey` varchar(64) NOT NULL,
	`status` enum('active','suspended','invited','removed') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businessMemberships_id` PRIMARY KEY(`id`),
	CONSTRAINT `business_memberships_business_user_unique` UNIQUE(`businessId`,`userId`)
);
--> statement-breakpoint
CREATE TABLE `businessModules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`moduleKey` varchar(96) NOT NULL,
	`enabled` int NOT NULL DEFAULT 0,
	`settings` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businessModules_id` PRIMARY KEY(`id`),
	CONSTRAINT `business_modules_business_module_unique` UNIQUE(`businessId`,`moduleKey`)
);
--> statement-breakpoint
CREATE TABLE `businessRoles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`roleKey` varchar(64) NOT NULL,
	`name` varchar(120) NOT NULL,
	`isSystem` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businessRoles_id` PRIMARY KEY(`id`),
	CONSTRAINT `business_roles_business_key_unique` UNIQUE(`businessId`,`roleKey`)
);
--> statement-breakpoint
CREATE TABLE `businessSettings` (
	`businessId` int NOT NULL,
	`settings` text NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businessSettings_businessId` PRIMARY KEY(`businessId`)
);
--> statement-breakpoint
CREATE TABLE `businesses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(160) NOT NULL,
	`slug` varchar(120) NOT NULL,
	`status` enum('active','suspended','closed') NOT NULL DEFAULT 'active',
	`industry` varchar(64),
	`currency` varchar(8) NOT NULL DEFAULT 'USD',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `businesses_id` PRIMARY KEY(`id`),
	CONSTRAINT `businesses_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `capabilities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(96) NOT NULL,
	`moduleKey` varchar(96) NOT NULL,
	`description` varchar(320),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `capabilities_id` PRIMARY KEY(`id`),
	CONSTRAINT `capabilities_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `devices` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`branchId` int NOT NULL,
	`deviceKey` varchar(96) NOT NULL,
	`label` varchar(160) NOT NULL,
	`status` enum('active','suspended','revoked') NOT NULL DEFAULT 'active',
	`lastSeenAt` timestamp,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `devices_id` PRIMARY KEY(`id`),
	CONSTRAINT `devices_device_key_unique` UNIQUE(`deviceKey`)
);
--> statement-breakpoint
CREATE TABLE `expenses` (
	`id` int AUTO_INCREMENT NOT NULL,
	`description` varchar(160) NOT NULL,
	`amountCents` int NOT NULL,
	`category` varchar(80) NOT NULL DEFAULT 'General',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `expenses_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`email` varchar(320) NOT NULL,
	`roleKey` varchar(64) NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`status` enum('pending','accepted','revoked','expired') NOT NULL DEFAULT 'pending',
	`invitedBy` int NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`acceptedAt` timestamp,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `invitations_id` PRIMARY KEY(`id`),
	CONSTRAINT `invitations_token_hash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `loginAttempts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`identifierHash` varchar(64) NOT NULL,
	`ipHash` varchar(64),
	`success` int NOT NULL DEFAULT 0,
	`reason` varchar(64),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `loginAttempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `modules` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(96) NOT NULL,
	`name` varchar(160) NOT NULL,
	`description` varchar(320),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `modules_id` PRIMARY KEY(`id`),
	CONSTRAINT `modules_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `passwordCredentials` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`passwordHash` text NOT NULL,
	`version` int NOT NULL DEFAULT 1,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `passwordCredentials_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_credentials_user_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `passwordResetTokens` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`expiresAt` timestamp NOT NULL,
	`usedAt` timestamp,
	`revokedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `passwordResetTokens_id` PRIMARY KEY(`id`),
	CONSTRAINT `password_reset_tokens_token_hash_unique` UNIQUE(`tokenHash`)
);
--> statement-breakpoint
CREATE TABLE `permissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`key` varchar(96) NOT NULL,
	`description` varchar(240),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `permissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `permissions_key_unique` UNIQUE(`key`)
);
--> statement-breakpoint
CREATE TABLE `rolePermissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`businessId` int NOT NULL,
	`roleKey` varchar(64) NOT NULL,
	`permissionKey` varchar(96) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `rolePermissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `role_permissions_business_role_permission_unique` UNIQUE(`businessId`,`roleKey`,`permissionKey`)
);
--> statement-breakpoint
CREATE TABLE `userIdentities` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`provider` varchar(32) NOT NULL,
	`identifier` varchar(320) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `userIdentities_id` PRIMARY KEY(`id`),
	CONSTRAINT `user_identities_provider_identifier_unique` UNIQUE(`provider`,`identifier`)
);
--> statement-breakpoint
ALTER TABLE `products` ADD `costCents` int DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `auth_sessions_user_idx` ON `authSessions` (`userId`);--> statement-breakpoint
CREATE INDEX `auth_sessions_device_idx` ON `authSessions` (`deviceId`);--> statement-breakpoint
CREATE INDEX `branches_business_idx` ON `branches` (`businessId`);--> statement-breakpoint
CREATE INDEX `business_memberships_user_idx` ON `businessMemberships` (`userId`);--> statement-breakpoint
CREATE INDEX `businesses_status_idx` ON `businesses` (`status`);--> statement-breakpoint
CREATE INDEX `capabilities_module_idx` ON `capabilities` (`moduleKey`);--> statement-breakpoint
CREATE INDEX `devices_business_branch_idx` ON `devices` (`businessId`,`branchId`);--> statement-breakpoint
CREATE INDEX `invitations_business_idx` ON `invitations` (`businessId`);--> statement-breakpoint
CREATE INDEX `login_attempts_identifier_created_idx` ON `loginAttempts` (`identifierHash`,`createdAt`);--> statement-breakpoint
CREATE INDEX `login_attempts_ip_created_idx` ON `loginAttempts` (`ipHash`,`createdAt`);--> statement-breakpoint
CREATE INDEX `password_reset_tokens_user_idx` ON `passwordResetTokens` (`userId`);--> statement-breakpoint
CREATE INDEX `role_permissions_business_role_idx` ON `rolePermissions` (`businessId`,`roleKey`);--> statement-breakpoint
CREATE INDEX `user_identities_user_idx` ON `userIdentities` (`userId`);