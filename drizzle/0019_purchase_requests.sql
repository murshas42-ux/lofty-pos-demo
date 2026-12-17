CREATE TABLE `purchase_requests` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`catalog_id` integer DEFAULT 0 NOT NULL,
	`item_name` text NOT NULL,
	`unit` text DEFAULT 'pcs' NOT NULL,
	`quantity_text` text DEFAULT '' NOT NULL,
	`quantity_milli` integer DEFAULT 0 NOT NULL,
	`supplier_name` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`received_at` integer
);
--> statement-breakpoint
CREATE INDEX `purchase_requests_status_idx` ON `purchase_requests` (`status`);
