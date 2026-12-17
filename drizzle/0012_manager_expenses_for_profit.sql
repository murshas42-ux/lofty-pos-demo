CREATE TABLE manager_expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_code TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  amount_fils INTEGER NOT NULL DEFAULT 0,
  expense_date TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
