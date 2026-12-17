-- Demo branch numbers only (owner order 2026-12-17): scrub the
-- original branch phone numbers out of every saved copy — the
-- saved branch list, old Cash Out summary snapshots and saved
-- backup contents — replacing each with its branch demo number.
-- Login phone settings (branchPhone:<CODE>) are not touched.
UPDATE settings SET value = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(value, '+973 1724 4461', '+973 3100 0001'), '+973 1704 1229', '+973 3100 0002'), '+973 1722 6686', '+973 3100 0003'), '+973 1700 5565', '+973 3100 0004'), '+973 1700 3599', '+973 3100 0005'), '+973 7708 9013', '+973 3100 0006'), '+973 3899 9916', '+973 3100 0007'), '+973 7708 9017', '+973 3100 0008'), '+973 3899 9917', '+973 3100 0009'), '+973 3899 9905', '+973 3100 0010') WHERE key = 'branchesJson';
--> statement-breakpoint
UPDATE cash_summaries SET snapshot = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(snapshot, '+973 1724 4461', '+973 3100 0001'), '+973 1704 1229', '+973 3100 0002'), '+973 1722 6686', '+973 3100 0003'), '+973 1700 5565', '+973 3100 0004'), '+973 1700 3599', '+973 3100 0005'), '+973 7708 9013', '+973 3100 0006'), '+973 3899 9916', '+973 3100 0007'), '+973 7708 9017', '+973 3100 0008'), '+973 3899 9917', '+973 3100 0009'), '+973 3899 9905', '+973 3100 0010');
--> statement-breakpoint
UPDATE daily_backups SET content = replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(content, '+973 1724 4461', '+973 3100 0001'), '+973 1704 1229', '+973 3100 0002'), '+973 1722 6686', '+973 3100 0003'), '+973 1700 5565', '+973 3100 0004'), '+973 1700 3599', '+973 3100 0005'), '+973 7708 9013', '+973 3100 0006'), '+973 3899 9916', '+973 3100 0007'), '+973 7708 9017', '+973 3100 0008'), '+973 3899 9917', '+973 3100 0009'), '+973 3899 9905', '+973 3100 0010');
