CREATE TABLE `additional_orders` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`branch_code` text DEFAULT '' NOT NULL,
	`order_date` text NOT NULL,
	`items` text DEFAULT '[]' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `additional_orders_branch_date_idx` ON `additional_orders` (`branch_code`,`order_date`);
