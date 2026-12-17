CREATE INDEX bills_branch_no_idx ON bills (branch_code, bill_no);
--> statement-breakpoint
CREATE INDEX bills_branch_client_ref_idx ON bills (branch_code, client_ref);
--> statement-breakpoint
CREATE INDEX bill_lines_bill_idx ON bill_lines (bill_id);
--> statement-breakpoint
CREATE INDEX cash_movements_branch_kind_idx ON cash_movements (branch_code, kind, id);
--> statement-breakpoint
CREATE INDEX cash_summaries_branch_idx ON cash_summaries (branch_code, id);
