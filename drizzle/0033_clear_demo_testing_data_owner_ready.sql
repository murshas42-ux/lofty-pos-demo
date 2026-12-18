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
DELETE FROM suppliers;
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
DELETE FROM branch_presence;
--> statement-breakpoint
UPDATE stock_items SET quantity_milli = 0;
--> statement-breakpoint
UPDATE store_stock_items SET quantity_milli = 0, quantity_text = '';
--> statement-breakpoint
DELETE FROM settings WHERE key IN ('topSaleCycle', 'lastBackupAt') OR key LIKE 'notificationsCleared:%';
