import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  sort: integer("sort").notNull().default(0),
});

export const items = sqliteTable("items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id"),
  name: text("name").notNull(),
  priceFils: integer("price_fils").notNull().default(0),
  active: integer("active").notNull().default(1),
  sort: integer("sort").notNull().default(0),
  // Ingredients (owner order 2026-12-18): written by the manager
  // in Owner/Manager > Menu only, empty until the manager writes
  // them — nothing is pre-filled. Management only: never sent to
  // a branch login (getState leaves this out), never on the
  // punching screen, Take Payment or any bill/receipt.
  ingredients: text("ingredients").notNull().default(""),
});

// Structured recipe per menu item (owner order 2026-12-18):
// the manager writes each ingredient with the quantity used in
// ONE item, e.g. Hot V60 -> Coffee 20 g. quantity_milli is the
// quantity x 1000 so 0.5 kg / 2.5 g stay exact. Management
// only, like items.ingredients above: branch, Accounts and
// Store Keeper payloads never carry recipe rows. Nothing is
// pre-filled — an item has no recipe until the manager saves
// one. The old free-text items.ingredients stays visible to
// the manager until structured rows are saved for that item.
export const itemIngredients = sqliteTable("item_ingredients", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  itemId: integer("item_id").notNull(),
  name: text("name").notNull(),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  unit: text("unit", { enum: ["g", "kg", "ml", "litre", "pcs"] })
    .notNull()
    .default("g"),
  sort: integer("sort").notNull().default(0),
});

export const bills = sqliteTable("bills", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  billNo: integer("bill_no").notNull().default(0),
  orderType: text("order_type").notNull().default("Take Away"),
  payment: text("payment").notNull().default("Cash"),
  // Split payment parts as JSON, e.g.
  // [{"payment":"Cash","amountFils":90000},{"payment":"Card","amountFils":600}]
  // for a BD 90.600 bill paid BD 90 cash + BD 0.600 card. The parts
  // always add up to total_fils. Empty on bills paid one way (and on
  // older rows), where `payment` alone carries the whole total; on a
  // split bill `payment` is the label, e.g. "Cash + Card". Sales
  // breakdowns (Cash Out, dashboards) count each part under its own
  // payment way, so the drawer only ever sees the cash part.
  paymentSplits: text("payment_splits").notNull().default(""),
  subtotalFils: integer("subtotal_fils").notNull().default(0),
  discountPct: integer("discount_pct").notNull().default(0),
  discountFils: integer("discount_fils").notNull().default(0),
  totalFils: integer("total_fils").notNull().default(0),
  paidFils: integer("paid_fils").notNull().default(0),
  changeFils: integer("change_fils").notNull().default(0),
  vatFils: integer("vat_fils").notNull().default(0),
  note: text("note").notNull().default(""),
  // "cancelled" = a Running (open) order the worker cancelled. The row and
  // its lines are kept so the Cash Out summary bill can list it at the end;
  // it never counts as a sale.
  status: text("status", { enum: ["open", "paid", "void", "cancelled"] })
    .notNull()
    .default("paid"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  // When the bill reached its final state: settled, voided or cancelled.
  // Null on older rows, which fall back to createdAt.
  closedAt: integer("closed_at", { mode: "timestamp_ms" }),
  // Why the manager voided this bill, or why a Running Order was
  // cancelled. Both need the same manager approval (only the
  // manager has the password/code) and writing this reason is
  // required — the server refuses a void/cancel without both.
  // Empty on bills never voided/cancelled (and on older rows).
  voidReason: text("void_reason").notNull().default(""),
  // Offline device entry id (owner rule 2026-12-17): a bill punched
  // with no internet is saved on the device first and syncs when
  // internet returns; this id stops the same entry saving twice if
  // a sync answer is lost. Empty on bills punched online the old way.
  clientRef: text("client_ref").notNull().default(""),
  // Sales shift stamped when the bill settles (owner order
  // 2026-12-19): "morning" = 6:00 am-6:00 pm Bahrain (the
  // existing DAY SHIFT rule), "night" = 6:00 pm-6:00 am (the
  // existing NIGHT SHIFT rule). Empty on Running/cancelled
  // orders and older paid bills; older paid bills are
  // classified from their settled date/time by the same rule,
  // never rewritten or deleted.
  shift: text("shift", { enum: ["", "morning", "night"] })
    .notNull()
    .default(""),
  // Pickup Dashboard (owner order 2026-12-19): a paid Pickup /
  // Car Pickup bill waits at the counter until the worker marks
  // it Ready, then Picked Up when the customer takes it.
  // "" = Waiting (every paid pickup bill starts here, including
  // older bills punched before this option existed). Only
  // pickup bills ever carry ready/picked_up; every other order
  // type stays "". The two times stamp when each step was
  // marked; null until then.
  pickupStatus: text("pickup_status", {
    enum: ["", "ready", "picked_up"],
  })
    .notNull()
    .default(""),
  pickupReadyAt: integer("pickup_ready_at", { mode: "timestamp_ms" }),
  pickupDoneAt: integer("pickup_done_at", { mode: "timestamp_ms" }),
});

export const billLines = sqliteTable("bill_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  billId: integer("bill_id").notNull(),
  // Menu item this line was punched from (0 on older bills and
  // offline entries queued by an older app version, which fall
  // back to matching the line name). Lets the ingredient-usage
  // snapshot use the exact item's recipe even when two items
  // share a name or the line carries Make It Yours choices.
  itemId: integer("item_id").notNull().default(0),
  name: text("name").notNull(),
  priceFils: integer("price_fils").notNull().default(0),
  qty: integer("qty").notNull().default(1),
});

// Ingredient usage snapshot (owner order 2026-12-18): when a
// bill is settled/paid, the server copies each sold item's
// recipe x quantity sold onto rows here, so editing a recipe
// later never rewrites history. usage_base_milli is the total
// in the base unit x 1000 (g for mass, ml for volume, pcs) —
// a 0.02 kg recipe and a 20 g recipe both land as 20000, so
// the Ingredient Usage report adds them together and shows
// 400 g / 1.5 kg. One row per bill + item + ingredient.
// Running (unpaid) orders have no rows until settled; the
// report counts rows only while their bill is paid, so void /
// cancelled never count and a paid refund reverses its share.
// Management only: never sent to a branch, Accounts or Store
// Keeper, never on a bill/receipt.
export const billIngredientUsage = sqliteTable("bill_ingredient_usage", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  billId: integer("bill_id").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  itemId: integer("item_id").notNull().default(0),
  itemName: text("item_name").notNull().default(""),
  itemQty: integer("item_qty").notNull().default(0),
  ingredientName: text("ingredient_name").notNull(),
  baseUnit: text("base_unit", { enum: ["g", "ml", "pcs"] })
    .notNull()
    .default("g"),
  usageBaseMilli: integer("usage_base_milli").notNull().default(0),
});

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const cashMovements = sqliteTable("cash_movements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  kind: text("kind", { enum: ["in", "out"] }).notNull().default("out"),
  amountFils: integer("amount_fils").notNull().default(0),
  reason: text("reason").notNull().default(""),
  // JSON denomination count for a Cash In, e.g.
  // [{"denomFils":20000,"qty":2},{"denomFils":500,"qty":4}]. Empty for a
  // plain amount entry.
  denominations: text("denominations").notNull().default(""),
  // Offline device entry id, same as bills.client_ref: Cash In /
  // Cash Out Entry saved on the device syncs once, never twice.
  clientRef: text("client_ref").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One row per Cash Out: the counted drawer cash, what the drawer should
// have held, the short/over difference, and a full snapshot of the day's
// sales split, void bills and cancelled orders, so the one summary bill
// can be shown and downloaded again exactly as it came out.
// Remote manager approval: the worker presses Void Bill (paid
// bill) or Cancel on a Running Order (open, unpaid) at the branch
// and a request lands here; the manager, in the separate Manager/
// Owner section (even from home), sees it and types the manager
// code there. Only the number of characters typed (dot_count) is
// stored while typing, so the branch screen shows the code being
// written live as masked dots — the code itself is never stored or
// sent to the branch. A correct code marks the request approved,
// the branch reason options open, and voiding/cancelling consumes
// it (done). The bill row's status says which kind it is.
// kind "cashout" (bill_id 0) is a Cash Out whose counted cash is
// SHORT or OVER against the expected cash: the same manager code
// is required before that Cash Out can save, and the approval is
// tied to the exact counted / expected / difference figures, so
// changing the count afterwards needs a fresh approval. An exact
// Cash Out (difference 0) needs no manager code. The Reason /
// Incident Report (manager_reason column, name kept) is written
// by the worker at the BRANCH before the request is sent; on
// manager login the pending request opens direct in front of
// the manager showing that reason read-only, and the manager
// only enters the code to approve or refuse. The reason is
// copied onto the saved Cash Out record and written on the
// Cash Out summary bill itself, under the SHORT/OVER line.
export const voidApprovals = sqliteTable("void_approvals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  billId: integer("bill_id").notNull().default(0),
  // "bill" = Void Bill / Running Order Cancel (bill_id set);
  // "cashout" = Cash Out short/over (bill_id 0, figures below set);
  // "logout" = Branch Logout (bill_id 0, no figures — the worker
  // cannot log the branch out alone; only the manager's Branch
  // Logout code in the Owner/Manager section logs it out).
  kind: text("kind", { enum: ["bill", "cashout", "logout"] })
    .notNull()
    .default("bill"),
  differenceFils: integer("difference_fils").notNull().default(0),
  countedFils: integer("counted_fils").notNull().default(0),
  expectedFils: integer("expected_fils").notNull().default(0),
  // Branch worker's written Reason / Incident Report for a
  // short/over Cash Out (written at the branch before sending;
  // required before the manager can approve). Empty on Void
  // Bill / Running Order Cancel requests, where the branch
  // writes the reason after approval, and on an older Cash Out
  // request the branch has not completed yet.
  managerReason: text("manager_reason").notNull().default(""),
  // Cancel reason option selected at the branch before the
  // request is sent (owner order 2026-12-18): one of
  // "Guest Care", "Guest Request", "Manager Decision", "IR".
  // Only where manager permission is needed: Void Bill and
  // Cash Out short/over. Never on Branch Logout or Running
  // Order Cancel. Empty on older rows.
  reasonOption: text("reason_option").notNull().default(""),
  status: text("status", {
    enum: ["pending", "approved", "rejected", "done", "cancelled", "expired"],
  })
    .notNull()
    .default("pending"),
  dotCount: integer("dot_count").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const cashSummaries = sqliteTable("cash_summaries", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  workerName: text("worker_name").notNull().default(""),
  countedFils: integer("counted_fils").notNull().default(0),
  expectedFils: integer("expected_fils").notNull().default(0),
  differenceFils: integer("difference_fils").notNull().default(0),
  denominations: text("denominations").notNull().default(""),
  snapshot: text("snapshot").notNull().default(""),
  // Branch worker's Reason / Incident Report copied from the
  // approved short/over Cash Out request. Owner rule 2026-12-16
  // (later same day): the Cash Out summary bill itself writes
  // the SHORT/OVER by BD X.XXX line and this reason under it —
  // branch receipt, print, download and Manager bill alike.
  // The snapshot carries it too; this column stays so bills
  // saved before that still read back with their reason.
  // Empty on exact Cash Outs (no short/over, no reason).
  managerReason: text("manager_reason").notNull().default(""),
  // Cancel reason option selected at the branch for a
  // short/over Cash Out ("Guest Care" / "Guest Request" /
  // "Manager Decision" / "IR"), copied from the approved
  // request and written on the Cash Out bill under the
  // SHORT/OVER line with the Reason / Incident Report.
  // Empty on exact Cash Outs and older rows.
  reasonOption: text("reason_option").notNull().default(""),
  // Offline device entry id, same as bills.client_ref: a Cash Out
  // counted offline syncs once, never twice.
  clientRef: text("client_ref").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Manager-added expenses (owner rules 2026-12-16, 2026-12-17):
// rent, salary, supplier and the like, entered only in the
// Expenses option — branch, expense name, amount and the
// expense's own date (Bahrain day key YYYY-MM-DD). Expenses
// are their own separate option and are NOT part of Profit &
// Loss / Loss. There is no item-cost system, so no cost is
// invented.
export const managerExpenses = sqliteTable("manager_expenses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  name: text("name").notNull(),
  amountFils: integer("amount_fils").notNull().default(0),
  expenseDate: text("expense_date").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Owner/Manager OPERATIONS + FINANCE records (owner rule
// 2026-12-16): Staff, Attendance, Stock, Suppliers, Waste Log,
// Expenses (manager_expenses above, shared with Profit) and
// Refunds live only in the Owner/Manager dashboard — every action
// for them requires the manager session server-side; branch
// logins never see or touch them. All lists start empty; the
// manager adds the real records. No demo rows are seeded.
export const staff = sqliteTable("staff", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  position: text("position").notNull().default(""),
  phone: text("phone").notNull().default(""),
  // Monthly salary in fils.
  salaryFils: integer("salary_fils").notNull().default(0),
  // Duty schedule (owner rule 2026-12-17): the manager sets each
  // staff member's duty start / end time ("HH:MM", Bahrain time)
  // in the Owner/Manager Staff option only — the schedule is
  // never sent to or shown in a branch login. The Staff
  // Check-In LATE mark counts from this duty start (+ the
  // manager's grace minutes). Empty = no duty set yet, so no
  // late mark for that staff member.
  dutyStart: text("duty_start").notNull().default(""),
  dutyEnd: text("duty_end").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One mark per staff member per Bahrain day (YYYY-MM-DD):
// present / absent / late, saved by the manager in the
// Attendance option. branch_code is the staff member's branch
// when marked, so branch filters and summaries stay right even
// if the staff member later moves branch.
export const attendance = sqliteTable("attendance", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  staffId: integer("staff_id").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  attDate: text("att_date").notNull(),
  status: text("status", { enum: ["present", "absent", "late"] })
    .notNull()
    .default("present"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Stock per branch. Quantity and low-stock limit are stored in
// milli-units (quantity x 1000) so kg / litre decimals stay exact
// (2.5 kg = 2500). At or below the low limit the item shows a
// clear LOW STOCK warning in the Stock option.
export const stockItems = sqliteTable("stock_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] })
    .notNull()
    .default("pcs"),
  lowLimitMilli: integer("low_limit_milli").notNull().default(0),
  // Daily Inventory catalog item this branch row belongs to (the
  // paper sheet items, same in every branch); 0 = a branch-only
  // stock item the manager added for one branch. sort keeps the
  // paper sheet order on the counting screen.
  catalogId: integer("catalog_id").notNull().default(0),
  sort: integer("sort").notNull().default(999),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const suppliers = sqliteTable("suppliers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  whatsapp: text("whatsapp").notNull().default(""),
  // What this supplier supplies, e.g. "Milk, flour, sugar".
  supplies: text("supplies").notNull().default(""),
  // Balance still due to the supplier, in fils.
  balanceDueFils: integer("balance_due_fils").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Waste entries: what was thrown away, how much, why, and the
// loss in fils on a Bahrain day. The loss counts once in Loss
// (Waste Loss) for the period the waste date falls in.
export const wasteLog = sqliteTable("waste_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  itemName: text("item_name").notNull(),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] })
    .notNull()
    .default("pcs"),
  reason: text("reason").notNull().default(""),
  lossFils: integer("loss_fils").notNull().default(0),
  wasteDate: text("waste_date").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Refunds against a real paid bill (checked by bill number when
// added; the refund can never pass the bill total, counting
// earlier refunds on the same bill). Status moves
// pending -> approved -> paid by the manager; Paid Refunds and
// Pending Refunds both show in Loss with detail, and only a
// PAID refund is added into Total Loss, once, in the period of
// paid_date (the Bahrain day it was marked paid; empty until
// then).
export const refunds = sqliteTable("refunds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  billId: integer("bill_id").notNull().default(0),
  billNo: integer("bill_no").notNull().default(0),
  branchCode: text("branch_code").notNull().default(""),
  amountFils: integer("amount_fils").notNull().default(0),
  reason: text("reason").notNull().default(""),
  status: text("status", { enum: ["pending", "approved", "paid"] })
    .notNull()
    .default("pending"),
  refundDate: text("refund_date").notNull(),
  paidDate: text("paid_date").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Daily Inventory (owner rule 2026-12-16): one sheet per branch
// per Bahrain day — the branch worker (after Cash In + worker PIN)
// or the Store Keeper counts the branch's Stock items: Opening
// (yesterday's closing comes by itself), Received today, Closing
// counted at night; Used = Opening + Received - Closing. Items
// come from the manager's Stock option only — the branch cannot
// add items. Submit locks the sheet (no more edit) and sets each
// Stock quantity to the closing count; only the manager can
// reopen a submitted sheet. The same single sheet serves branch,
// Store Keeper, Owner/Manager report and Accounts (view only) —
// never a double sheet for the same branch and day.
export const dailyInventorySheets = sqliteTable("daily_inventory_sheets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  // Bahrain day key YYYY-MM-DD.
  invDate: text("inv_date").notNull(),
  status: text("status", { enum: ["draft", "submitted"] })
    .notNull()
    .default("draft"),
  // Who submitted: "branch", "store" or "manager". Empty on a draft.
  submittedBy: text("submitted_by").notNull().default(""),
  submittedAt: integer("submitted_at", { mode: "timestamp_ms" }),
  // Branch Edit of a submitted sheet (owner order 2026-12-18):
  // edited_at = when the branch last saved an edit of the sent
  // form, edit_count = how many edits were saved. The Store
  // Keeper / Owner-Manager "Daily Inventory edited" bell
  // notification is built from these two (one per edit, id
  // carries edit_count, so no duplicates). Null / 0 = never
  // edited after sending.
  editedAt: integer("edited_at", { mode: "timestamp_ms" }),
  editCount: integer("edit_count").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One counted Stock item on a Daily Inventory sheet. Quantities are
// milli-units (x 1000) like Stock. item_name/unit are snapshots so
// an old sheet still reads right if the manager later edits or
// deletes the stock item. closing_milli is null until counted —
// a counted zero is a real 0, not "not counted yet".
export const dailyInventoryLines = sqliteTable("daily_inventory_lines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sheetId: integer("sheet_id").notNull(),
  stockItemId: integer("stock_item_id").notNull().default(0),
  itemName: text("item_name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] })
    .notNull()
    .default("pcs"),
  openingMilli: integer("opening_milli").notNull().default(0),
  receivedMilli: integer("received_milli").notNull().default(0),
  closingMilli: integer("closing_milli"),
  // QTY REQUIRED from the paper sheet: how much the branch needs
  // sent. The Store Keeper sees every branch's required list in
  // one place and sends the stock.
  requiredMilli: integer("required_milli").notNull().default(0),
  // The quantity exactly as the worker wrote it (owner rule
  // 2026-12-16): the full ABC + number keyboard opens on every
  // quantity field, so "10 kg", "2 box", "5 litre", "50 pcs"
  // save and show on the form/report/print exactly as written.
  // The milli columns keep the leading number for stock/low-stock/
  // sorting; Used is only worked out when every quantity is a
  // plain number, otherwise it stays a dash and the form still
  // saves/sends. Empty text on older rows falls back to the
  // milli value when read.
  openingText: text("opening_text").notNull().default(""),
  receivedText: text("received_text").notNull().default(""),
  closingText: text("closing_text").notNull().default(""),
  requiredText: text("required_text").notNull().default(""),
});

// Daily Inventory catalog (owner rule 2026-12-16, paper sheet
// photo): the Lofty Donuts Cafe inventory items — the same items
// in every branch, in paper order. Seeded once with the 71 paper
// items at quantity 0 in every branch (the old handwritten Riffa
// quantities are NOT seeded; the worker fills the count). The
// manager adds/edits/deletes a catalog item for all branches at
// once in Stock; each branch keeps its own quantity row in
// stock_items (catalog_id) with its own low-stock limit.
export const inventoryCatalog = sqliteTable("inventory_catalog", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] })
    .notNull()
    .default("pcs"),
  sort: integer("sort").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Legacy table only (owner order 2026-12-18: Additional Order
// removed from the whole system). Old rows stay saved but are
// never shown, counted, reported or notified anywhere; no new
// row can be created. The branch edits its sent Daily
// Inventory form instead.
export const additionalOrders = sqliteTable("additional_orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  orderDate: text("order_date").notNull(),
  items: text("items").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Received Inventory (owner rule 2026-12-16): the branch's Daily
// Inventory has two separate options — Send Inventory (paper
// form) and Received Inventory. In Received Inventory the worker
// confirms stock that actually arrived from the store, item by
// item, quantity written as text with the full ABC + number
// keyboard (e.g. "10 kg", "2 box"). Each confirm is its own row
// with branch, Bahrain date and time, shown to Store Keeper and
// Owner/Manager; confirming also adds the quantity to the
// branch Stock and joins today's sheet Received (unless today's
// sheet is already sent/locked, when the locked sheet stays as
// sent and this record + Stock carry the arrival). items is
// JSON:
// [{"stockItemId":1,"itemName":"Nutella","unit":"kg","receivedMilli":2000,"receivedText":"2 kg"}]
export const inventoryReceipts = sqliteTable("inventory_receipts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  receiptDate: text("receipt_date").notNull(),
  items: text("items").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Store Stock (owner rule 2026-12-16): the central store / godam
// stock — how much of each inventory item is lying in the store,
// separate from every branch's Stock. Same catalog items as the
// Daily Inventory paper sheet (catalog_id), quantity starting 0
// until the Store Keeper counts it. Only the Store Keeper adds /
// edits quantity (stock arrives in store +, sent to a branch -,
// quantity written as text with the ABC + number keyboard, e.g.
// "10 kg", "2 box") and adds brand-new items with Add New Item
// (owner rule 2026-12-17: name, unit kg/pcs/box/litre, quantity,
// low-stock limit; catalog_id 0, joins list/search, + Add /
// Sent to Branch / Edit work on it, duplicate name refused);
// Owner/Manager only views it. quantity_text
// shows exactly as written on a set/edit; after + / - it becomes
// the new total with the item unit. At or below low_limit_milli
// (when a limit is set) the item shows LOW STOCK; quantity 0
// shows OUT OF STOCK.
export const storeStockItems = sqliteTable("store_stock_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  catalogId: integer("catalog_id").notNull().default(0),
  name: text("name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] })
    .notNull()
    .default("pcs"),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  quantityText: text("quantity_text").notNull().default(""),
  lowLimitMilli: integer("low_limit_milli").notNull().default(0),
  sort: integer("sort").notNull().default(999),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Purchase Required (owner rule 2026-12-16): stock that has to be
// bought for the central store. The Store Keeper adds it (item —
// a catalog item, catalog_id set, or a written new item name with
// catalog_id 0 — quantity written as text with the ABC + number
// keyboard, supplier name) and it moves Pending -> Ordered ->
// Received. Owner/Manager sees the list and can also change the
// status (approve/order/receive). Marking Received adds the
// quantity to Store Stock by itself (a written new item joins
// Store Stock as its own row) and Received is final — it cannot
// go back, so stock is never added twice.
export const purchaseRequests = sqliteTable("purchase_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  catalogId: integer("catalog_id").notNull().default(0),
  itemName: text("item_name").notNull(),
  unit: text("unit", { enum: ["pcs", "kg", "litre", "box"] })
    .notNull()
    .default("pcs"),
  quantityText: text("quantity_text").notNull().default(""),
  quantityMilli: integer("quantity_milli").notNull().default(0),
  supplierName: text("supplier_name").notNull().default(""),
  status: text("status", { enum: ["pending", "ordered", "received"] })
    .notNull()
    .default("pending"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  receivedAt: integer("received_at", { mode: "timestamp_ms" }),
});

// Send Inventory (owner rule 2026-12-17): the Store Keeper's own
// separate option for the saaman he sends to a branch every day.
// One row per send: branch, Bahrain send date, exact date/time
// (created_at) and items JSON:
// [{"storeStockItemId":1,"catalogId":61,"stockItemId":0,
//   "itemName":"Nutella","unit":"kg","quantityMilli":2000,
//   "quantityText":"2 kg"}]
// Saving a send takes the quantity OUT of Store Stock at once
// (never below zero — a send bigger than the store quantity is
// refused). The send then shows in that branch's Received
// Inventory as "Sent from Store" until the branch worker
// confirms it arrived; confirming marks this row received
// (received_at), adds the quantity to the branch Stock and
// saves the usual Received Inventory form — so the same stock
// is never counted twice.
export const sentInventory = sqliteTable("sent_inventory", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  branchCode: text("branch_code").notNull().default(""),
  sendDate: text("send_date").notNull(),
  items: text("items").notNull().default("[]"),
  status: text("status", { enum: ["sent", "received"] })
    .notNull()
    .default("sent"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  receivedAt: integer("received_at", { mode: "timestamp_ms" }),
});

// Automatic online backups (owner rule 2026-12-17): only two
// kinds — Daily (every day) and Weekly (every week, from
// Monday). The system itself makes each one: one row per
// Bahrain day / week, refreshed while that period is running
// so it stays fresh, and old backups are never deleted. The
// Owner/Manager Offline & Backup option lists each kind
// separately with date; any backup can be downloaded (file or
// Full Data PDF) and restored. Before any restore, the current
// data is first saved here as a "before-restore" row, so a
// restore can always be undone. This table is deliberately NOT
// inside the backup content itself, so restoring never wipes
// the backups.
export const dailyBackups = sqliteTable("daily_backups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  // Bahrain period key the backup belongs to: the day itself
  // for daily, the Monday for weekly (both YYYY-MM-DD).
  backupDate: text("backup_date").notNull(),
  kind: text("kind", { enum: ["daily", "weekly", "before-restore"] })
    .notNull()
    .default("daily"),
  // The full backup file content (same JSON as Backup File).
  content: text("content").notNull().default(""),
  totalRecords: integer("total_records").notNull().default(0),
  sizeBytes: integer("size_bytes").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Staff Check-In punches (owner upgrade 2026-12-17): every Punch
// In / Punch Out at a branch is a real server record — staff
// chosen from the manager's Staff list (staff_id set) or a manual
// name typed at the branch (staff_id 0, name kept as written).
// punch_date is the Bahrain day key of punched_at, so the branch
// board (who is in / out today, total hours, late mark) and the
// manager's full report read the same rows. client_ref stops an
// offline punch saving twice when its sync answer is lost.
export const staffPunches = sqliteTable("staff_punches", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  staffId: integer("staff_id").notNull().default(0),
  staffName: text("staff_name").notNull().default(""),
  branchCode: text("branch_code").notNull().default(""),
  action: text("action", { enum: ["in", "out"] }).notNull().default("in"),
  punchDate: text("punch_date").notNull().default(""),
  punchedAt: integer("punched_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  clientRef: text("client_ref").notNull().default(""),
});

// Branch presence (owner order 2026-12-18): the branch device
// sends a heartbeat while the branch login session is active
// and internet is available. The server marks a branch
// offline when heartbeats stop past the threshold (an offline
// branch cannot message the server itself), and back online
// when heartbeats resume. One row per branch, so refresh,
// multiple tabs/devices and reconnect retries never duplicate
// the Owner/Manager offline / back-online notifications.
// state "logout" = clean Branch Logout, no offline
// notification. last_offline_at / last_online_at hold the
// latest transition times the bell notifications are built
// from (stable ids, so no duplicates).
export const branchPresence = sqliteTable("branch_presence", {
  branchCode: text("branch_code").primaryKey(),
  state: text("state", { enum: ["online", "offline", "logout"] })
    .notNull()
    .default("online"),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  lastOfflineAt: integer("last_offline_at", { mode: "timestamp_ms" }),
  lastOnlineAt: integer("last_online_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Security system (owner order 2026-12-18): Owner/Manager
// Settings > Security — login protection (lockout), security
// events audit log, active sessions with revoke, auto-lock and
// authenticator-app two-factor authentication, like the top
// POS/website systems. These four tables are deliberately NOT
// in the backup table list: restoring a backup never wipes the
// audit log, never revives a revoked session and never carries
// the two-factor secret into a backup file. No role can edit
// or delete a security event — there is no such action; only
// the Owner/Manager can read them (requireManager server-side,
// Branch / Accounts / Store Keeper tokens are refused).

// One audit-log row per security event: login success/failure,
// lockout, logout, password/code/PIN change, Clear
// Notifications, approval approved/refused, Void Bill, Running
// Order Cancel, Cash Out short/over (incl. offline review),
// refund add/status, menu item/category change, two-factor
// on/off, auto-lock change, session revoke / logout all.
// detail never carries a password, code or secret.
export const securityEvents = sqliteTable("security_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  kind: text("kind").notNull(),
  // "manager" | "accounts" | "store" | "branch"
  role: text("role").notNull().default(""),
  branchCode: text("branch_code").notNull().default(""),
  title: text("title").notNull(),
  detail: text("detail").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// One row per real login session (every role). The device
// holds a random token; only its SHA-256 hash is stored here,
// so this table alone cannot be used to log in. Sessions
// expire (Owner/Manager, Accounts, Store Keeper 12 hours;
// branch 30 days), the manager auto-lock can end an idle
// Owner/Manager session sooner, and the Owner/Manager can
// revoke any session / logout all other devices from
// Settings > Security > Active Sessions. last_active_at is
// the last real user touch (auto-lock counts from it, never
// from dashboard polling); last_seen_at is the last server
// contact of any kind.
export const authSessions = sqliteTable("auth_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  tokenHash: text("token_hash").notNull(),
  role: text("role").notNull(),
  branchCode: text("branch_code").notNull().default(""),
  device: text("device").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  lastSeenAt: integer("last_seen_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  lastActiveAt: integer("last_active_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
});

// Login protection counters: one row per login identity
// ("manager", "accounts", "store", "branch:<CODE>"). Repeated
// wrong passwords lock that login for a time — even the
// correct password is refused while locked — and a successful
// login clears the counter.
export const loginAttempts = sqliteTable("login_attempts", {
  attemptKey: text("attempt_key").primaryKey(),
  failures: integer("failures").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
  lastFailedAt: integer("last_failed_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Security settings key/value (two-factor secret + on/off,
// pending two-factor setup, auto-lock minutes). Kept out of
// the settings table so a backup file / Full Data PDF can
// never carry the two-factor secret.
export const securityState = sqliteTable("security_state", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

// Poora check v283 band (locked): ek dabaa hua kaam ek hi
// dafa save hota hai. Kharcha, wapas paisay, kharab cheez,
// samaan ki ginti, godam se bhejna jaisa kaam internet band
// par device kataar mein rehta hai; server ne save kar liya
// ho lekin jawab phone tak na pohanchay to sync wohi kaam
// dobara bhejta tha aur cheez do baar ban jati thi (kharcha
// do baar, samaan do baar badh jata tha), ya "pehle se hai"
// wali galti par entry hamesha pending atki rehti thi. Har
// aise kaam ke saath device ki alag pehchan (clientRef)
// jaati hai; pehli dafa ka jawab idhar save rehta hai aur
// wohi pehchan dobara aaye to wohi jawab wapas jaata hai —
// kaam doosri dafa kabhi nahi hota, pending kabhi nahi
// atkta. Phone + computer dono par aisa hi.
export const processedClientRefs = sqliteTable("processed_client_refs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  action: text("action").notNull(),
  clientRef: text("client_ref").notNull(),
  resultJson: text("result_json").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
