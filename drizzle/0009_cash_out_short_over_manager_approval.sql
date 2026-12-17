ALTER TABLE void_approvals ADD COLUMN kind TEXT NOT NULL DEFAULT 'bill';
--> statement-breakpoint
ALTER TABLE void_approvals ADD COLUMN difference_fils INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE void_approvals ADD COLUMN counted_fils INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE void_approvals ADD COLUMN expected_fils INTEGER NOT NULL DEFAULT 0;
