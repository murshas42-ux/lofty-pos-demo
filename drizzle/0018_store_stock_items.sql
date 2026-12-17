CREATE TABLE `store_stock_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`catalog_id` integer DEFAULT 0 NOT NULL,
	`name` text NOT NULL,
	`unit` text DEFAULT 'pcs' NOT NULL,
	`quantity_milli` integer DEFAULT 0 NOT NULL,
	`quantity_text` text DEFAULT '' NOT NULL,
	`low_limit_milli` integer DEFAULT 0 NOT NULL,
	`sort` integer DEFAULT 999 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `store_stock_items_catalog_idx` ON `store_stock_items` (`catalog_id`);
