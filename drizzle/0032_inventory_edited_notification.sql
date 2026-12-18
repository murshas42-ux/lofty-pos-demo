ALTER TABLE daily_inventory_sheets ADD COLUMN edited_at integer;
--> statement-breakpoint
ALTER TABLE daily_inventory_sheets ADD COLUMN edit_count integer NOT NULL DEFAULT 0;
