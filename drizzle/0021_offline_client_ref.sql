ALTER TABLE bills ADD COLUMN client_ref TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE cash_movements ADD COLUMN client_ref TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE cash_summaries ADD COLUMN client_ref TEXT NOT NULL DEFAULT '';
