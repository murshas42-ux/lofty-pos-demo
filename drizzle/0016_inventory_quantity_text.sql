ALTER TABLE daily_inventory_lines ADD COLUMN opening_text TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE daily_inventory_lines ADD COLUMN received_text TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE daily_inventory_lines ADD COLUMN closing_text TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE daily_inventory_lines ADD COLUMN required_text TEXT NOT NULL DEFAULT '';
