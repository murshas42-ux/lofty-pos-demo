-- Demo VAT number only (owner order 2026-12-17): scrub the
-- original company VAT TRN out of every saved copy — saved
-- settings, old Cash Out summary snapshots and saved backup
-- contents — replacing it with the demo VAT number, so it
-- never shows on receipts, Cash Out bills, VAT reports or
-- backups again.
UPDATE settings SET value = replace(value, '220011106000002', '200000000000001');
--> statement-breakpoint
UPDATE cash_summaries SET snapshot = replace(snapshot, '220011106000002', '200000000000001');
--> statement-breakpoint
UPDATE daily_backups SET content = replace(content, '220011106000002', '200000000000001');
