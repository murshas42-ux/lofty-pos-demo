INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('ZAL', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('HOO', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('SHA', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('JAN', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('RIF', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('GAL', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('ARD', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('SAL', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('HID', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('SLC', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('HAM', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
INSERT OR IGNORE INTO branch_presence (branch_code, state, last_seen_at, last_offline_at, last_online_at, updated_at) VALUES ('UNI', 'logout', 0, NULL, NULL, 0);
--> statement-breakpoint
DELETE FROM settings WHERE key IN ('branchLogoutCode', 'managerCode:logout');
--> statement-breakpoint
UPDATE void_approvals SET status = 'cancelled', dot_count = 0 WHERE kind = 'logout' AND status IN ('pending', 'approved');
