CREATE TABLE staff_punches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  staff_id INTEGER NOT NULL DEFAULT 0,
  staff_name TEXT NOT NULL DEFAULT '',
  branch_code TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL DEFAULT 'in',
  punch_date TEXT NOT NULL DEFAULT '',
  punched_at INTEGER NOT NULL,
  client_ref TEXT NOT NULL DEFAULT ''
);
--> statement-breakpoint
CREATE INDEX staff_punches_branch_date_idx ON staff_punches (branch_code, punch_date, punched_at);
--> statement-breakpoint
CREATE INDEX staff_punches_staff_date_idx ON staff_punches (staff_id, punch_date, punched_at);
