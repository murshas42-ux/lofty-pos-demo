CREATE TABLE `sent_inventory` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`branch_code` text DEFAULT '' NOT NULL,
	`send_date` text NOT NULL,
	`items` text DEFAULT '[]' NOT NULL,
	`status` text DEFAULT 'sent' NOT NULL,
	`created_at` integer NOT NULL,
	`received_at` integer
);
--> statement-breakpoint
CREATE INDEX `sent_inventory_branch_date_idx` ON `sent_inventory` (`branch_code`,`send_date`);
--> statement-breakpoint
CREATE INDEX `sent_inventory_status_idx` ON `sent_inventory` (`status`);
