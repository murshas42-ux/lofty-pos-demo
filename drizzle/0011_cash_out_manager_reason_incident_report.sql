ALTER TABLE void_approvals ADD COLUMN manager_reason TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE cash_summaries ADD COLUMN manager_reason TEXT NOT NULL DEFAULT '';
