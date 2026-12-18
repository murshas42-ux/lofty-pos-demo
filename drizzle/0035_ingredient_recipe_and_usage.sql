ALTER TABLE bill_lines ADD COLUMN item_id INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE item_ingredients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  quantity_milli INTEGER NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'g',
  sort INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX item_ingredients_item_idx ON item_ingredients (item_id);
--> statement-breakpoint
CREATE TABLE bill_ingredient_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id INTEGER NOT NULL,
  branch_code TEXT NOT NULL DEFAULT '',
  item_id INTEGER NOT NULL DEFAULT 0,
  item_name TEXT NOT NULL DEFAULT '',
  item_qty INTEGER NOT NULL DEFAULT 0,
  ingredient_name TEXT NOT NULL,
  base_unit TEXT NOT NULL DEFAULT 'g',
  usage_base_milli INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE INDEX bill_ingredient_usage_bill_idx ON bill_ingredient_usage (bill_id);
--> statement-breakpoint
CREATE INDEX bill_ingredient_usage_branch_idx ON bill_ingredient_usage (branch_code);
