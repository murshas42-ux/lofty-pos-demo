CREATE TABLE daily_inventory_sheets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_code TEXT NOT NULL DEFAULT '',
  inv_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  submitted_by TEXT NOT NULL DEFAULT '',
  submitted_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX daily_inventory_sheets_branch_date
  ON daily_inventory_sheets (branch_code, inv_date);
--> statement-breakpoint
CREATE TABLE daily_inventory_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sheet_id INTEGER NOT NULL,
  stock_item_id INTEGER NOT NULL DEFAULT 0,
  item_name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  opening_milli INTEGER NOT NULL DEFAULT 0,
  received_milli INTEGER NOT NULL DEFAULT 0,
  closing_milli INTEGER,
  required_milli INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX daily_inventory_lines_sheet
  ON daily_inventory_lines (sheet_id);
--> statement-breakpoint
CREATE TABLE inventory_catalog (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'pcs',
  sort INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
ALTER TABLE stock_items ADD COLUMN catalog_id INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE stock_items ADD COLUMN sort INTEGER NOT NULL DEFAULT 999;
