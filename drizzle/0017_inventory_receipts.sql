CREATE TABLE `inventory_receipts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`branch_code` text DEFAULT '' NOT NULL,
	`receipt_date` text NOT NULL,
	`items` text DEFAULT '[]' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `inventory_receipts_branch_date_idx` ON `inventory_receipts` (`branch_code`,`receipt_date`);
