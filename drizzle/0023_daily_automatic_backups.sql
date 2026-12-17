CREATE TABLE `daily_backups` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`backup_date` text NOT NULL,
	`kind` text DEFAULT 'daily' NOT NULL,
	`content` text DEFAULT '' NOT NULL,
	`total_records` integer DEFAULT 0 NOT NULL,
	`size_bytes` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `daily_backups_date_idx` ON `daily_backups` (`backup_date`,`kind`);
