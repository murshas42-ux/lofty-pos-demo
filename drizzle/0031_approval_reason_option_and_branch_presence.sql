ALTER TABLE void_approvals ADD COLUMN reason_option text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE cash_summaries ADD COLUMN reason_option text NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE branch_presence (
  branch_code text PRIMARY KEY,
  state text NOT NULL DEFAULT 'online',
  last_seen_at integer NOT NULL,
  last_offline_at integer,
  last_online_at integer,
  updated_at integer NOT NULL
);
