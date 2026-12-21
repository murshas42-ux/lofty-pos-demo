CREATE TABLE IF NOT EXISTS processed_client_refs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  action TEXT NOT NULL,
  client_ref TEXT NOT NULL,
  result_json TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS processed_client_refs_action_ref
  ON processed_client_refs (action, client_ref);
