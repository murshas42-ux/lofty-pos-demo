ALTER TABLE bills ADD COLUMN pickup_status TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE bills ADD COLUMN pickup_ready_at INTEGER;
--> statement-breakpoint
ALTER TABLE bills ADD COLUMN pickup_done_at INTEGER;
--> statement-breakpoint
DELETE FROM bill_ingredient_usage;
--> statement-breakpoint
DELETE FROM bill_lines;
--> statement-breakpoint
DELETE FROM bills;
--> statement-breakpoint
DELETE FROM cash_movements;
--> statement-breakpoint
DELETE FROM cash_summaries;
--> statement-breakpoint
DELETE FROM void_approvals;
--> statement-breakpoint
DELETE FROM staff_punches;
--> statement-breakpoint
DELETE FROM attendance;
--> statement-breakpoint
DELETE FROM manager_expenses;
--> statement-breakpoint
DELETE FROM refunds;
--> statement-breakpoint
DELETE FROM waste_log;
--> statement-breakpoint
DELETE FROM daily_inventory_lines;
--> statement-breakpoint
DELETE FROM daily_inventory_sheets;
--> statement-breakpoint
DELETE FROM additional_orders;
--> statement-breakpoint
DELETE FROM inventory_receipts;
--> statement-breakpoint
DELETE FROM purchase_requests;
--> statement-breakpoint
DELETE FROM sent_inventory;
--> statement-breakpoint
DELETE FROM daily_backups;
--> statement-breakpoint
DELETE FROM security_events;
--> statement-breakpoint
DELETE FROM auth_sessions;
--> statement-breakpoint
DELETE FROM login_attempts;
--> statement-breakpoint
UPDATE branch_presence SET state = 'logout', last_seen_at = 0, last_offline_at = NULL, last_online_at = NULL, updated_at = 0;
--> statement-breakpoint
UPDATE stock_items SET quantity_milli = 0;
--> statement-breakpoint
UPDATE store_stock_items SET quantity_milli = 0, quantity_text = '';
--> statement-breakpoint
UPDATE suppliers SET balance_due_fils = 0;
--> statement-breakpoint
DELETE FROM settings WHERE key IN ('topSaleCycle', 'lastBackupAt') OR key LIKE 'notificationsCleared:%';
--> statement-breakpoint
DELETE FROM sqlite_sequence WHERE name IN ('bills', 'bill_lines', 'bill_ingredient_usage', 'cash_movements', 'cash_summaries', 'void_approvals', 'staff_punches', 'attendance', 'manager_expenses', 'refunds', 'waste_log', 'daily_inventory_sheets', 'daily_inventory_lines', 'additional_orders', 'inventory_receipts', 'purchase_requests', 'sent_inventory', 'daily_backups', 'security_events', 'auth_sessions');
--> statement-breakpoint
DELETE FROM security_state WHERE key = 'shopLogoutCodeEnabled';
--> statement-breakpoint
DELETE FROM settings WHERE key IN ('managerPassword','managerEmail','managerPhone','accountsPassword','accountsEmail','accountsPhone','storePassword','storeEmail','storePhone','clearNotificationsPassword') OR key LIKE 'branchPw:%' OR key LIKE 'branchEmail:%' OR key LIKE 'branchPhone:%' OR key LIKE 'workerPin:%';
--> statement-breakpoint
DELETE FROM security_state;
