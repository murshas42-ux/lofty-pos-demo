ALTER TABLE bills ADD COLUMN closed_at INTEGER;
--> statement-breakpoint
ALTER TABLE cash_movements ADD COLUMN denominations TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
CREATE TABLE cash_summaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_code TEXT NOT NULL DEFAULT '',
  worker_name TEXT NOT NULL DEFAULT '',
  counted_fils INTEGER NOT NULL DEFAULT 0,
  expected_fils INTEGER NOT NULL DEFAULT 0,
  difference_fils INTEGER NOT NULL DEFAULT 0,
  denominations TEXT NOT NULL DEFAULT '',
  snapshot TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
