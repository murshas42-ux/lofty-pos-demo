ALTER TABLE bills ADD COLUMN branch_code TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE cash_movements ADD COLUMN branch_code TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
UPDATE bills SET branch_code = COALESCE((SELECT value FROM settings WHERE key = 'branchCode'), '') WHERE branch_code = '';
--> statement-breakpoint
UPDATE cash_movements SET branch_code = COALESCE((SELECT value FROM settings WHERE key = 'branchCode'), '') WHERE branch_code = '';
