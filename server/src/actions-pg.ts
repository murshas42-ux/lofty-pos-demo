// GENERATED FILE — haath se mat badlo. Ye actions.ts ki
// PostgreSQL shakal hai, scripts/make-postgres-package.mjs
// banati hai. Kaam, naam, menu, demo login sab waisay hi;
// farq sirf database ki boli ka hai (schema-pg, GREATEST,
// bill transaction par advisory lock, restore ke baad
// sequence aagay).
import {
defineAction,
z,
type ActionsModule,
type Ctx,
} from "@hatch/space-sdk";
import { and, asc, desc, eq, getTableName, gt, inArray, lt, lte, ne, sql } from "drizzle-orm";
import * as schema from "./schema-pg";

// Money is stored in fils (1 BD = 1000 fils) so totals never drift.

// Bahrain VAT is fixed at 10%, included in every menu price. It is not a
// shop-editable setting: every bill, receipt, cash summary and VAT report
// uses this rate and the demo VAT ID / TRN below. Demo number only
// (owner order 2026-12-17): the original company TRN is removed
// everywhere — receipts, Cash Out bill, VAT reports, backups — and
// never shows, whatever an old saved setting or backup still carries.
const VAT_PCT = 10;
const VAT_TRN = "200000000000001";

const categorySchema = z.object({
  id: z.number(),
  name: z.string(),
});

// Branch-facing menu item (getState, punching screen). No
// ingredients here on purpose (owner order 2026-12-18):
// ingredients are Owner/Manager only and are never sent to a
// branch login, so they cannot show on punching tiles, the
// order panel, Take Payment or any bill/receipt.
const itemSchema = z.object({
  id: z.number(),
  categoryId: z.number().nullable(),
  name: z.string(),
  priceFils: z.number(),
  active: z.boolean(),
});

// One structured recipe row (owner order 2026-12-18): an
// ingredient and how much of it goes into ONE menu item, e.g.
// Coffee 20 g in a Hot V60. quantityMilli is quantity x 1000.
const recipeUnitSchema = z.enum(["g", "kg", "ml", "litre", "pcs"]);
const recipeRowSchema = z.object({
  name: z.string(),
  quantityMilli: z.number(),
  unit: recipeUnitSchema,
});
type RecipeUnit = z.infer<typeof recipeUnitSchema>;

// Owner/Manager Menu item: the same item plus the ingredients
// the manager wrote for it (empty until written) and its
// structured recipe rows (empty until the manager saves a
// recipe). Only getManagerMenu returns this shape, behind
// requireManager — Accounts and Store Keeper never receive
// it either.
const managerItemSchema = itemSchema.extend({
  ingredients: z.string(),
  recipe: z.array(recipeRowSchema),
});

const billLineSchema = z.object({
  name: z.string(),
  priceFils: z.number(),
  qty: z.number(),
});

// One part of a split payment: BD 90 by Cash + BD 0.600 by Card on a
// BD 90.600 bill. Any payment ways can split (half Card, half Cash,
// Cash + BenefitPay, three ways, …); the parts add up to the total.
const paymentSplitSchema = z.object({
  payment: z.string(),
  amountFils: z.number(),
});
type PaymentSplit = z.infer<typeof paymentSplitSchema>;

const billSchema = z.object({
  id: z.number(),
  branchCode: z.string(),
  billNo: z.number(),
  orderType: z.string(),
  // Single way ("Cash") or the split label ("Cash + Card").
  payment: z.string(),
  // The split parts; one part on a bill paid a single way, empty on a
  // Running (unpaid) order.
  splits: z.array(paymentSplitSchema),
  subtotalFils: z.number(),
  discountPct: z.number(),
  discountFils: z.number(),
  totalFils: z.number(),
  paidFils: z.number(),
  changeFils: z.number(),
  vatFils: z.number(),
  note: z.string(),
  status: z.enum(["open", "paid", "void", "cancelled"]),
  createdAt: z.string(),
  closedAt: z.string().nullable(),
  // The manager's written reason when this bill was voided; empty
  // unless the bill is void.
  voidReason: z.string(),
  // Device entry id (empty on older bills): lets the device
  // name this exact bill for Void/Cancel/Settle and for the
  // data-restore copy after a server restart (v274).
  clientRef: z.string(),
  // Morning/Night sales shift stamped at settle; older paid
  // bills are classified by settled time. Empty while Running.
  shift: z.enum(["", "morning", "night"]),
  lines: z.array(billLineSchema),
});

// Pickup Dashboard order (owner order 2026-12-19): a paid
// Pickup / Car Pickup bill plus where it stands at the
// counter — "waiting" until the worker marks it Ready, then
// "ready", then "picked_up" when the customer takes it.
const pickupOrderSchema = billSchema.extend({
  pickupStatus: z.enum(["waiting", "ready", "picked_up"]),
  pickupReadyAt: z.string().nullable(),
  pickupDoneAt: z.string().nullable(),
});

// The order types that wait at the counter for the customer
// to collect. Sit & Eat / Home Delivery never enter the
// Pickup Dashboard.
const PICKUP_ORDER_TYPES = ["Pickup", "Car Pickup"] as const;

type BillRow = typeof schema.bills.$inferSelect;
type LineRow = typeof schema.billLines.$inferSelect;

// The payment parts a bill was actually paid in. Split bills carry
// their parts in payment_splits; a bill paid one way (or an older row
// from before splits) is one part for the whole total. A Running
// (unpaid) order has no parts yet.
function billSplits(row: BillRow): PaymentSplit[] {
  if (row.paymentSplits) {
    try {
      const parsed = JSON.parse(row.paymentSplits) as unknown;
      if (Array.isArray(parsed)) {
        const parts = parsed.filter(
          (p): p is PaymentSplit =>
            typeof p === "object" &&
            p !== null &&
            typeof (p as PaymentSplit).payment === "string" &&
            typeof (p as PaymentSplit).amountFils === "number" &&
            (p as PaymentSplit).amountFils > 0,
        );
        if (parts.length > 0) return parts;
      }
    } catch {
      /* fall through to the single-way part */
    }
  }
  if (row.payment === "Unpaid") return [];
  return [{ payment: row.payment, amountFils: row.totalFils }];
}

// Works out what a payment saves as: the label, the split parts, the
// amount received and the change. With split parts given they must
// add up to the bill total exactly — the till auto-fills the last
// part with the remaining amount, so a mismatch means the amounts
// were typed over the total. Cash change only exists on a single
// Cash payment (cash given over the total); on a split the cash part
// is the exact cash taken, so there is no change to give.
function resolvePayment(
  payment: string,
  paidFils: number,
  splits: PaymentSplit[],
  totalFils: number,
): {
  label: string;
  splits: PaymentSplit[];
  paidFils: number;
  changeFils: number;
} {
  const parts = splits.filter((s) => s.amountFils > 0);
  if (parts.length > 1 || (parts.length === 1 && parts[0]?.payment !== payment)) {
    const sum = parts.reduce((s, p) => s + p.amountFils, 0);
    if (sum !== totalFils) {
      throw new Error(
        "Split amounts do not add up to the bill total. Fix the split amounts and try again.",
      );
    }
    return {
      label: parts.map((p) => p.payment).join(" + "),
      splits: parts,
      paidFils: totalFils,
      changeFils: 0,
    };
  }
  if (payment === "Cash") {
    if (paidFils < totalFils) {
      throw new Error("Cash received is less than the bill total.");
    }
    return {
      label: payment,
      splits: [{ payment, amountFils: totalFils }],
      paidFils,
      changeFils: paidFils - totalFils,
    };
  }
  return {
    label: payment,
    splits: [{ payment, amountFils: totalFils }],
    paidFils: totalFils,
    changeFils: 0,
  };
}

function toBill(row: BillRow, lines: LineRow[]): z.infer<typeof billSchema> {
  return {
    id: row.id,
    branchCode: row.branchCode,
    billNo: row.billNo,
    orderType: row.orderType,
    payment: row.payment,
    splits: billSplits(row),
    subtotalFils: row.subtotalFils,
    discountPct: row.discountPct,
    discountFils: row.discountFils,
    totalFils: row.totalFils,
    paidFils: row.paidFils,
    changeFils: row.changeFils,
    vatFils: row.vatFils,
    note: row.note,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    voidReason: row.voidReason,
    clientRef: row.clientRef ?? "",
    shift: billSalesShift(row),
    lines: lines.map((l) => ({
      name: l.name,
      priceFils: l.priceFils,
      qty: l.qty,
    })),
  };
}

function toPickupOrder(
  row: BillRow,
  lines: LineRow[],
): z.infer<typeof pickupOrderSchema> {
  return {
    ...toBill(row, lines),
    pickupStatus:
      row.pickupStatus === "ready" || row.pickupStatus === "picked_up"
        ? row.pickupStatus
        : "waiting",
    pickupReadyAt: row.pickupReadyAt
      ? row.pickupReadyAt.toISOString()
      : null,
    pickupDoneAt: row.pickupDoneAt ? row.pickupDoneAt.toISOString() : null,
  };
}

async function loadSettings(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    shopName: map.get("shopName") ?? "Lofty POS",
    companyName: map.get("companyName") ?? "Lofty Donuts Cafe W.L.L",
    // Demo VAT number only: the saved value is never sent, so an
    // old saved original TRN cannot show on any screen or report.
    vatTrn: VAT_TRN,
    receiptNote: map.has("receiptNote")
      ? (map.get("receiptNote") ?? "")
      : "Thank you for choosing Lofty Donuts!",
    branchName: map.get("branchName") ?? "Main Branch",
    vatPct: VAT_PCT,
    branchCode: map.get("branchCode") ?? "",
    branchAddress: map.get("branchAddress") ?? "",
    // Demo branch number only: the logged-in branch fills this
    // in on the client; no stored original number is ever sent.
    branchPhone: "",
    billBase: Number(map.get("billBase") ?? "0") || 0,
  };
}


// Demo branch numbers only (owner order 2026-12-17): the
// original branch phone numbers are removed everywhere —
// receipts, branch details, reports, backups. Every branch
// shows its demo number (+973 3100 0001, 0002, … by bill
// series, the same as its demo login phone), whatever number
// an old saved branch list or backup still carries.
function demoPhoneForBillBase(billBase: number): string {
  const series = Math.max(1, Math.round((billBase - 1) / 100000));
  return `+973 3100 ${String(series).padStart(4, "0")}`;
}
function withDemoBranchPhone(branch: Branch): Branch {
  return { ...branch, phone: demoPhoneForBillBase(branch.billBase) };
}

// Lofty branches: the 12 branches (original 11 from the Lofty
// website plus University of Bahrain), plus any new shop/branch
// the manager adds in Shop Settings (owner rule 2026-12-16).
// The full branch list is stored in settings as branchesJson
// once the manager adds, edits, closes or deletes a branch;
// until then the 12 below are the list. A new
// branch gets the next bill series by itself (1200001 after
// 1100001, and so on), the same menu, its own demo login until
// the manager sets its real Gmail/phone/password in Branch
// Passwords, and it appears in every branch list and report.
// A closed (deactivated) branch cannot log in, but its old bills
// and reports stay. A branch with bills can never be deleted.
// Each branch logs in with its own password, set and changed only
// by the owner/manager in the Manager dashboard (Branch
// Passwords section) — never inside a branch login. Passwords
// are stored hashed in settings as branchPw:<CODE>; the session
// token is derived from the stored hash, so changing the
// password ends old sessions.
type Branch = {
  name: string;
  code: string;
  billBase: number;
  addr: string;
  phone: string;
  area: string;
  active: boolean;
};
const DEFAULT_BRANCHES: Branch[] = [
  { name: "Zallaq", code: "ZAL", billBase: 100001, addr: "62, Zallaq, Block 902", phone: "+973 3100 0001", area: "Zallaq", active: true },
  { name: "Hoora", code: "HOO", billBase: 200001, addr: "Building 236, Road 18, Block 321, Manama (Exhibition Avenue)", phone: "+973 3100 0002", area: "Hoora", active: true },
  { name: "Shakhurah", code: "SHA", billBase: 300001, addr: "Shop 24, Building 34, Street 57, Block 481, Shakhurah", phone: "+973 3100 0003", area: "Shakhurah", active: true },
  { name: "Al Janabiah", code: "JAN", billBase: 400001, addr: "Janabiyah Highway, Block 571", phone: "+973 3100 0004", area: "Al Janabiah", active: true },
  { name: "Riffa", code: "RIF", billBase: 500001, addr: "Al Hajiyat, Riffa", phone: "+973 3100 0005", area: "Riffa", active: true },
  { name: "Galali", code: "GAL", billBase: 600001, addr: "5550, Galali, Block 253", phone: "+973 3100 0006", area: "Galali", active: true },
  { name: "Arad", code: "ARD", billBase: 700001, addr: "40, Arad", phone: "+973 3100 0007", area: "Arad", active: true },
  { name: "Salmabad", code: "SAL", billBase: 800001, addr: "Salmabad", phone: "+973 3100 0008", area: "Salmabad", active: true },
  { name: "Al Hidd", code: "HID", billBase: 900001, addr: "111 Avenue 16, Al Hidd, Block 111", phone: "+973 3100 0009", area: "Al Hidd", active: true },
  { name: "Salman City", code: "SLC", billBase: 1000001, addr: "Building 696M Shop 1, Road 8108, Block 581, Salman City", phone: "+973 3100 0010", area: "Salman City", active: true },
  { name: "Hamad Town", code: "HAM", billBase: 1100001, addr: "Block 1038,Road 3876,Building 3458,Shop 22", phone: "+973 3100 0011", area: "Hamad Town", active: true },
  { name: "University of Bahrain", code: "UNI", billBase: 1200001, addr: "University of Bahrain", phone: "+973 3100 0012", area: "University of Bahrain", active: true },
];

const branchSchema = z.object({
  name: z.string(),
  code: z.string(),
  billBase: z.number(),
  addr: z.string(),
  phone: z.string(),
  // Defaults keep Cash Out summary snapshots saved before
  // area/active existed readable.
  area: z.string().default(""),
  active: z.boolean().default(true),
});

async function loadBranches(ctx: Ctx): Promise<Branch[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, "branchesJson"))
    .limit(1);
  const raw = rows[0]?.value;
  if (!raw) return DEFAULT_BRANCHES.map(withDemoBranchPhone);
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const list = parsed.filter(
        (b): b is Branch =>
          typeof b === "object" &&
          b !== null &&
          typeof (b as Branch).name === "string" &&
          typeof (b as Branch).code === "string" &&
          typeof (b as Branch).billBase === "number",
      );
      if (list.length > 0) {
        return list.map((b) => ({
          name: b.name,
          code: b.code,
          billBase: b.billBase,
          addr: typeof b.addr === "string" ? b.addr : "",
          // Demo number only, even if the saved list still
          // carries an original branch number.
          phone: demoPhoneForBillBase(b.billBase),
          area: typeof b.area === "string" ? b.area : b.name,
          active: b.active !== false,
        }));
      }
    }
  } catch {
    /* a stored list that no longer parses falls back to the original branches */
  }
  return DEFAULT_BRANCHES.map(withDemoBranchPhone);
}

async function saveBranches(ctx: Ctx, branches: Branch[]): Promise<void> {
  const db = ctx.db<typeof schema>();
  const value = JSON.stringify(branches.map(withDemoBranchPhone));
  await db
    .insert(schema.settings)
    .values({ key: "branchesJson", value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}

// Khaali token par "Invalid input" nahi (v292, owner
// tasveer 2026-12-22: RIF bill atke): mehfooz copy se wapas
// aayi entry ka token khaali hota hai; shakal jaanch use
// refuse kar deti thi aur device maujooda login se dobara
// bhej hi nahi paata tha. Ab khaali token asal login jaanch
// tak jaata hai, wahan se saaf "login has expired" aata hai
// aur device maujooda login se khud dobara bhej deta hai.
// Khaali/galat token par koi kaam save nahi hota — jaanch
// waisi hi pakki hai.
const branchAuth = {
  branchCode: z.string().trim().min(1).max(10),
  token: z.string().trim().max(200).default(""),
};

// Receipt & printer settings, copied from the Lofty website's per-branch
// printer system (branch Settings > Receipt & Printer; print stays in the branch). The Lofty counter
// profile is the default for every branch: Thermal 80mm Tax Invoice,
// black & white, no margins, full width. Stored per branch in settings
// as printer:<CODE> so each branch counter keeps its own setup.
const printerSettingsSchema = z.object({
  printOn: z.boolean(),
  autoPrint: z.boolean(),
  printer: z.enum(["thermal80", "thermal58", "a4", "a5", "letter"]),
  copies: z.number().int().min(1).max(3),
  printerName: z.string().trim().max(60),
  orientation: z.enum(["portrait", "landscape"]),
  margin: z.enum(["none", "small", "normal"]),
  fit: z.enum(["fit", "width"]),
  color: z.enum(["color", "bw"]),
  quality: z.enum(["high", "standard"]),
});

type PrinterSettings = z.infer<typeof printerSettingsSchema>;

const DEFAULT_PRINTER_SETTINGS: PrinterSettings = {
  printOn: true,
  autoPrint: true,
  printer: "thermal80",
  copies: 1,
  printerName: "Lofty counter printer",
  orientation: "portrait",
  margin: "none",
  fit: "width",
  color: "bw",
  quality: "high",
};

async function loadPrinterSettings(
  ctx: Ctx,
  branch: Branch,
): Promise<PrinterSettings> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, `printer:${branch.code}`))
    .limit(1);
  const raw = rows[0]?.value;
  if (!raw) return { ...DEFAULT_PRINTER_SETTINGS };
  // Settings band (owner order 2026-12-20, poora recheck:
  // "poori settings ko lock karo, koi setting hilni nahi
  // chahiye"): har hisa alag parha jata hai — ek hisa purana
  // ya kharab ho to sirf wahi starting wala aata hai, baaki
  // save shuda setting waisi hi rehti hai, poori setting
  // kabhi wapas nahi jati. Phone + computer dono.
  try {
    const stored = JSON.parse(raw) as Record<string, unknown>;
    if (!stored || typeof stored !== "object" || Array.isArray(stored))
      return { ...DEFAULT_PRINTER_SETTINGS };
    const merged: Record<string, unknown> = { ...DEFAULT_PRINTER_SETTINGS };
    for (const key of Object.keys(DEFAULT_PRINTER_SETTINGS)) {
      const field = printerSettingsSchema.shape[
        key as keyof PrinterSettings
      ].safeParse(stored[key]);
      if (field.success) merged[key] = field.data;
    }
    const parsed = printerSettingsSchema.safeParse(merged);
    if (parsed.success) return parsed.data;
  } catch {
    /* a stored value that no longer parses falls back to the counter profile */
  }
  return { ...DEFAULT_PRINTER_SETTINGS };
}

// Branch home options setting (owner order 2026-12-20: ye
// setting Owner / Manager walay hisay mein hai — udhar Branch
// Settings option mein har branch chun kar us branch ke saaray
// home dabon ki setting hoti hai, jo dabaa band karo woh us
// branch walay page par nazar nahi aata, jo khula ho woh nazar
// aata hai). Stored per branch in settings as
// branchTiles:<CODE>, printer wali tarah, taake har branch apni
// setting rakhe aur dobara kholne par waisi hi rahe. Saaray 16
// dabay band ho sakte hain, Branch Settings wala dabaa bhi —
// setting wapas Owner / Manager walay hisay se khulti hai,
// branch wala banda is setting ko nahi badal sakta, woh sirf
// apni branch ki setting parhta hai.
const branchTileKeySchema = z.enum([
  "sitEat",
  "pickupOrder",
  "carPickup",
  "homeDelivery",
  "runningOrders",
  "pickupDashboard",
  "cancelBill",
  "payLaterSettle",
  "findOrder",
  "cashIn",
  "cashOut",
  "dailyInventory",
  "logoutBranch",
  "staffCheckIn",
  "branchSettings",
  "advanceOrder",
]);

const branchTileSettingsSchema = z.object({
  hidden: z.array(branchTileKeySchema).max(16),
  // Pickup Dashboard band (owner order 2026-12-20, branch
  // wali tasveer: "isko idhar se abhi band karo lekin iski
  // settings udhar save hi rakhna" + "iska kaam bhi band
  // karo"): Pickup Dashboard har branch ke page se band hai
  // aur us ka kaam bhi band hai, lekin us ki setting Owner /
  // Manager > Branch Settings mein save rehti hai — wahan se
  // ON karne par dabaa aur kaam dono wapas khul jate hain.
  // Ye nishan batata hai ke Owner ne band honay ke baad
  // setting save ki hai; nishan na ho to purani save setting
  // ke bawajood Pickup Dashboard band hi rehta hai.
  pickupDashboardDecided: z.boolean().optional(),
});

type BranchTileSettings = z.infer<typeof branchTileSettingsSchema>;

function cleanBranchTileSettings(
  settings: BranchTileSettings,
  decided = false,
): BranchTileSettings {
  const hidden = [...new Set(settings.hidden)];
  const pickupDashboardDecided =
    decided || settings.pickupDashboardDecided === true;
  if (!pickupDashboardDecided && !hidden.includes("pickupDashboard"))
    hidden.push("pickupDashboard");
  return { hidden, pickupDashboardDecided };
}

async function requirePickupDashboardOn(
  ctx: Ctx,
  branch: Branch,
): Promise<void> {
  const settings = await loadBranchTileSettings(ctx, branch);
  if (settings.hidden.includes("pickupDashboard"))
    throw new Error(
      "Pickup Dashboard is turned off for this branch. Owner/Manager can turn it on in Branch Settings.",
    );
}

async function loadBranchTileSettings(
  ctx: Ctx,
  branch: Branch,
): Promise<BranchTileSettings> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, `branchTiles:${branch.code}`))
    .limit(1);
  const raw = rows[0]?.value;
  if (!raw) return cleanBranchTileSettings({ hidden: [] });
  // Settings band (owner order 2026-12-20, poora recheck):
  // save shuda band dabay waisay hi rehte hain — koi purana
  // ya ajnabi naam aa jaye to sirf wahi chhut-ta hai, saaray
  // dabay khud wapas nazar nahi aate. Jo Owner/Manager ne
  // Branch Settings mein band kiya, woh band hi rehta hai
  // jab tak woh khud na khole. Phone + computer dono.
  try {
    const stored = JSON.parse(raw) as {
      hidden?: unknown;
      pickupDashboardDecided?: unknown;
    };
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      const known = new Set<string>(branchTileKeySchema.options);
      const hidden = (
        Array.isArray(stored.hidden) ? stored.hidden : []
      ).filter(
        (k): k is z.infer<typeof branchTileKeySchema> =>
          typeof k === "string" && known.has(k),
      );
      return cleanBranchTileSettings({
        hidden,
        pickupDashboardDecided: stored.pickupDashboardDecided === true,
      });
    }
  } catch {
    /* a stored value that no longer parses shows every option again */
  }
  return cleanBranchTileSettings({ hidden: [] });
}

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function findBranch(ctx: Ctx, code: string): Promise<Branch> {
  const branches = await loadBranches(ctx);
  const branch = branches.find((b) => b.code === code);
  if (!branch) throw new Error("Branch not found. Choose the branch again.");
  return branch;
}

async function storedPasswordHash(
  ctx: Ctx,
  branch: Branch,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, `branchPw:${branch.code}`))
    .limit(1);
  return rows[0]?.value ?? null;
}

// Owner-requested demo login for checking this demo POS: every branch has
// its own clearly labelled demo password (shown on the login screen),
// e.g. Riffa = "lofty-rif". It only opens that one branch, and it stops
// working as soon as the manager sets that branch's real password.
function demoPassword(branch: Branch): string {
  return `lofty-${branch.code.toLowerCase()}`;
}

// Login identity (owner rule 2026-12-16): manager and every branch
// log in with Gmail OR phone number + password — the same password
// works with either. Real Gmail/phone are stored in settings
// (managerEmail / managerPhone, branchEmail:<CODE> /
// branchPhone:<CODE>); password hashes keep their existing keys, so
// existing sessions and data are unchanged. Until the manager sets
// the real Gmail/phone + password, a small demo login shown on the
// login screen opens it for checking; setting the real login ends
// the demo. A wrong Gmail/phone/password gets one plain error with
// no code or password hint.
const MANAGER_DEMO_EMAIL = "manager@lofty.demo";
const MANAGER_DEMO_PHONE = "+973 3000 0001";
// Accounts demo login for checking (owner rule 2026-12-16): the
// Accounts person has a separate login and only finance options.
// Until the manager sets the real Accounts Gmail/phone + password
// in My Account (Accounts Login), this small demo login shown on
// the Accounts login screen opens it; setting the real login ends
// the demo.
const ACCOUNTS_DEMO_EMAIL = "accounts@lofty.demo";
const ACCOUNTS_DEMO_PHONE = "+973 3000 0002";
// Store Keeper demo login for checking (owner rule 2026-12-16):
// the store keeper has a separate login with only Stock, Daily
// Inventory, Waste Log and Suppliers (view). Until the manager
// sets the real Store Keeper Gmail/phone + password in My Account
// (Store Keeper Login), this small demo login shown on the Store
// Keeper login screen opens it; setting the real login ends it.
const STORE_DEMO_EMAIL = "store@lofty.demo";
const STORE_DEMO_PHONE = "+973 3000 0003";
function demoBranchEmail(branch: Branch): string {
  return `${branch.code.toLowerCase()}@lofty.demo`;
}
function demoBranchPhone(branch: Branch): string {
  const series = Math.max(1, Math.round((branch.billBase - 1) / 100000));
  return `+973 3100 ${String(series).padStart(4, "0")}`;
}
function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}
function normalizePhone(value: string): string {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("973") && digits.length === 11) {
    digits = digits.slice(3);
  }
  return digits;
}
function identifierMatches(
  identifier: string,
  email: string,
  phone: string,
): boolean {
  const id = identifier.trim();
  if (!id) return false;
  if (id.includes("@")) {
    return !!email && normalizeEmail(id) === normalizeEmail(email);
  }
  const given = normalizePhone(id);
  return given.length >= 7 && !!phone && given === normalizePhone(phone);
}
async function storedSetting(
  ctx: Ctx,
  key: string,
): Promise<string> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, key))
    .limit(1);
  return rows[0]?.value ?? "";
}
async function saveSetting(
  ctx: Ctx,
  key: string,
  value: string,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  if (!value) {
    await db.delete(schema.settings).where(eq(schema.settings.key, key));
    return;
  }
  await db
    .insert(schema.settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
}
// Poora check v289 band: ek shift mein Cash In ek hi
// dafa, Cash Out ek hi dafa — do phone/computer se ek
// saath dabay to bhi dohra nahi banta. Band wali parchi
// (settings mein ek line) pehle lagti hai; doosra wala
// wahi parchi dekh kar ruk jata hai. Purani parchiyan
// 7 din baad saaf ho jati hain, fehrist bharti nahi.
async function claimShiftOnce(
  ctx: Ctx,
  key: string,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  await db
    .delete(schema.settings)
    .where(
      and(
        sql`key LIKE 'shiftClaim:%'`,
        sql`value < ${cutoff}`,
      ),
    );
  const inserted = await db
    .insert(schema.settings)
    .values({ key, value: new Date().toISOString() })
    .onConflictDoNothing()
    .returning({ key: schema.settings.key });
  return inserted.length > 0;
}
async function releaseShiftClaim(ctx: Ctx, key: string): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db.delete(schema.settings).where(eq(schema.settings.key, key));
}

// Data epoch (owner naraazgi 2026-12-21: band karke ek
// ghante baad khola to khud Cash Out, manager sale gayab,
// poora data gayab). Asal wajah: muft wala server so kar
// jaagta hai to us ki data file nayi ban jati hai — Cash In,
// bill, sale, login sab zero se shuru, is liye Cash In dobara
// khula dikhta hai (khud Cash Out jaisa) aur manager par sale
// zero. Ye nishan (epoch) data ke saath rehta hai: data file
// nayi bane to nishan badal jata hai, device ye badlaav dekh
// kar apni mehfooz copy (Cash In, bill, Cash Out — jo is
// device par dabaa tha) khud dobara bhej deta hai, tarteeb
// se, clientRef se do baar save hue baghair. Data waisa hi
// ho to nishan waisa hi rehta hai aur kuch dobara nahi jata.
// Demo saaf karne wali migration settings nahi chhuti, is
// liye saaf kiya demo wapas nahi aata.
async function loadDataEpoch(ctx: Ctx): Promise<string> {
  const existing = await storedSetting(ctx, "dataEpoch");
  if (existing) return existing;
  const epoch = `epoch-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 12)}`;
  await saveSetting(ctx, "dataEpoch", epoch);
  return epoch;
}
// Checks a Gmail / phone pair the manager is setting: at least one
// of the two, a real-looking Gmail, a real-looking phone number.
// Returns the cleaned pair to store (phone shown as +973 XXXX XXXX
// for a Bahrain number).
function validateLoginIdentity(
  emailRaw: string,
  phoneRaw: string,
): { email: string; phone: string } {
  const email = normalizeEmail(emailRaw);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a correct Gmail address, e.g. name@gmail.com.");
  }
  let phone = "";
  const rawPhone = phoneRaw.trim();
  if (rawPhone) {
    let digits = rawPhone.replace(/\D/g, "");
    if (digits.startsWith("00")) digits = digits.slice(2);
    if (digits.length === 8) digits = `973${digits}`;
    if (digits.length < 8 || digits.length > 15) {
      throw new Error("Enter a correct phone number, e.g. +973 3333 3333.");
    }
    phone =
      digits.startsWith("973") && digits.length === 11
        ? `+973 ${digits.slice(3, 7)} ${digits.slice(7)}`
        : `+${digits}`;
  }
  if (!email && !phone) {
    throw new Error("Enter a Gmail address, a phone number, or both.");
  }
  return { email, phone };
}
const LOGIN_WRONG = "Gmail / phone number or password is wrong. Try again.";

async function demoSessionToken(branch: Branch): Promise<string> {
  const demoHash = await sha256(
    `lofty-pos:${branch.code}:${demoPassword(branch)}`,
  );
  return sha256(`lofty-session:${branch.code}:${demoHash}`);
}

async function sessionToken(ctx: Ctx, branch: Branch): Promise<string> {
  const hash = await storedPasswordHash(ctx, branch);
  if (!hash) return demoSessionToken(branch);
  return sha256(`lofty-session:${branch.code}:${hash}`);
}

async function requireBranch(
  ctx: Ctx,
  branchCode: string,
  token: string,
): Promise<Branch> {
  const branch = await findBranch(ctx, branchCode);
  if (!branch.active) {
    throw new Error(
      "This branch is closed. Login is off for this branch — the manager can open it again in Shop Settings.",
    );
  }
  // Security system (owner order 2026-12-18): a real server
  // session for this branch, or a pre-security saved login
  // until this branch's first fresh login.
  if (!(await branchAuthKind(ctx, branch, token))) {
    throw new Error("Branch login has expired. Log in again.");
  }
  return branch;
}

async function billWithLines(ctx: Ctx, billId: number) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.bills)
    .where(eq(schema.bills.id, billId))
    .limit(1);
  const bill = rows[0];
  if (!bill) throw new Error("Order not found.");
  const lines = await db
    .select()
    .from(schema.billLines)
    .where(eq(schema.billLines.billId, billId))
    .orderBy(asc(schema.billLines.id));
  return toBill(bill, lines);
}

// Ingredient usage accounting (owner order 2026-12-18): a
// recipe quantity in its written unit -> base unit milli
// (g x 1000 for mass, ml x 1000 for volume, pcs x 1000), so
// 20 g and 0.02 kg both become 20000 and add together.
function recipeBaseMilli(
  quantityMilli: number,
  unit: RecipeUnit,
): { baseUnit: "g" | "ml" | "pcs"; baseMilli: number } {
  if (unit === "kg") return { baseUnit: "g", baseMilli: quantityMilli * 1000 };
  if (unit === "litre")
    return { baseUnit: "ml", baseMilli: quantityMilli * 1000 };
  if (unit === "ml") return { baseUnit: "ml", baseMilli: quantityMilli };
  if (unit === "pcs") return { baseUnit: "pcs", baseMilli: quantityMilli };
  return { baseUnit: "g", baseMilli: quantityMilli };
}

// Snapshot a settled bill's ingredient usage: each sold item's
// recipe (as it stands at settle time) x quantity sold, copied
// onto bill_ingredient_usage so later recipe edits never
// rewrite history. Runs once per bill — a duplicate offline
// sync finds the rows already there and adds nothing, and a
// split payment is still one bill, counted once. Lines carry
// the menu item id; older lines (item_id 0) match by name,
// ignoring Make It Yours choices in brackets.
async function snapshotIngredientUsage(
  ctx: Ctx,
  billId: number,
  branchCode: string,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  const existing = await db
    .select({ id: schema.billIngredientUsage.id })
    .from(schema.billIngredientUsage)
    .where(eq(schema.billIngredientUsage.billId, billId))
    .limit(1);
  if (existing[0]) return;
  const lines = await db
    .select()
    .from(schema.billLines)
    .where(eq(schema.billLines.billId, billId));
  if (lines.length === 0) return;
  const recipes = await db
    .select()
    .from(schema.itemIngredients)
    .orderBy(
      asc(schema.itemIngredients.itemId),
      asc(schema.itemIngredients.sort),
      asc(schema.itemIngredients.id),
    );
  if (recipes.length === 0) return;
  const recipeByItem = new Map<number, typeof recipes>();
  for (const row of recipes) {
    const list = recipeByItem.get(row.itemId) ?? [];
    list.push(row);
    recipeByItem.set(row.itemId, list);
  }
  const items = await db.select().from(schema.items);
  const itemById = new Map(items.map((i) => [i.id, i]));
  const resolveItem = (line: LineRow) => {
    if (line.itemId > 0 && itemById.has(line.itemId))
      return itemById.get(line.itemId);
    const baseName = line.name.split(" (")[0]?.trim().toLowerCase() ?? "";
    const matches = items.filter(
      (i) => i.name.trim().toLowerCase() === baseName,
    );
    // Same name in two categories: the one with a recipe is
    // the one the manager is accounting for.
    return matches.find((i) => recipeByItem.has(i.id)) ?? matches[0];
  };
  type UsageAgg = {
    itemId: number;
    itemName: string;
    ingredientName: string;
    baseUnit: "g" | "ml" | "pcs";
    usageBaseMilli: number;
  };
  const agg = new Map<string, UsageAgg>();
  for (const line of lines) {
    const item = resolveItem(line);
    if (!item) continue;
    const recipe = recipeByItem.get(item.id);
    if (!recipe || line.qty <= 0) continue;
    for (const row of recipe) {
      if (row.quantityMilli <= 0 || !row.name.trim()) continue;
      const { baseUnit, baseMilli } = recipeBaseMilli(
        row.quantityMilli,
        row.unit,
      );
      const key = `${item.id}|${row.name.trim().toLowerCase()}|${baseUnit}`;
      const current = agg.get(key) ?? {
        itemId: item.id,
        itemName: item.name,
        ingredientName: row.name.trim(),
        baseUnit,
        usageBaseMilli: 0,
      };
      current.usageBaseMilli += baseMilli * line.qty;
      agg.set(key, current);
    }
  }
  // Sold quantity per item, counted once from the bill lines
  // (an item listing the same ingredient twice still sold
  // each unit once).
  const qtyByItem = new Map<number, number>();
  for (const line of lines) {
    const item = resolveItem(line);
    if (item) qtyByItem.set(item.id, (qtyByItem.get(item.id) ?? 0) + line.qty);
  }
  const rows = [...agg.values()].map((row) => ({
    billId,
    branchCode,
    itemId: row.itemId,
    itemName: row.itemName,
    itemQty: qtyByItem.get(row.itemId) ?? 0,
    ingredientName: row.ingredientName,
    baseUnit: row.baseUnit,
    usageBaseMilli: row.usageBaseMilli,
  }));
  if (rows.length > 0) {
    await db.insert(schema.billIngredientUsage).values(rows);
  }
}

// Bahrain is UTC+3 year-round; day boundaries use that offset.
const BH_OFFSET_MS = 3 * 60 * 60 * 1000;
function bahrainDayStart(daysAgo: number): Date {
  const nowBh = new Date(Date.now() + BH_OFFSET_MS);
  const startBh = Date.UTC(
    nowBh.getUTCFullYear(),
    nowBh.getUTCMonth(),
    nowBh.getUTCDate() - daysAgo,
  );
  return new Date(startBh - BH_OFFSET_MS);
}
function bahrainDayKey(d: Date): string {
  return new Date(d.getTime() + BH_OFFSET_MS).toISOString().slice(0, 10);
}

// Morning / Night sales split (owner order 2026-12-19): the
// SAME boundary the punching Cashier label and Branch Home
// already use — DAY SHIFT 6:00 am-6:00 pm Bahrain is Morning
// Shift here, NIGHT SHIFT 6:00 pm-6:00 am is Night Shift.
// One rule everywhere; Total Sales itself is unchanged, it is
// only split Morning + Night.
type SalesShift = "morning" | "night";
function salesShiftOfDate(d: Date): SalesShift {
  const hour = new Date(d.getTime() + BH_OFFSET_MS).getUTCHours();
  return hour >= 6 && hour < 18 ? "morning" : "night";
}
function billSalesShift(row: BillRow): "" | SalesShift {
  if (row.shift === "morning" || row.shift === "night") return row.shift;
  if (row.status === "paid" || row.status === "void")
    return salesShiftOfDate(row.closedAt ?? row.createdAt);
  return "";
}
function paidBillSalesShift(row: BillRow): SalesShift {
  const shift = billSalesShift(row);
  return shift === "night" ? "night" : "morning";
}

// Offline entry asal waqt (audit 2026-12-17): a bill / Cash In /
// Cash Out / inventory punched with no internet syncs later, but
// it belongs to the day it was actually done — not the sync day.
// The device queue stamps clientCreatedAt at replay; accept it
// only inside a sane window (not future, not older than 31
// days), otherwise server time wins.
const clientCreatedAtField = z.string().trim().max(40).default("");
function clientDate(value: string): Date {
  const now = new Date();
  if (!value) return now;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return now;
  if (d.getTime() > now.getTime() + 5 * 60 * 1000) return now;
  if (d.getTime() < now.getTime() - 31 * 24 * 60 * 60 * 1000) return now;
  return d;
}

// Poora check v283 band (locked): ek dabaa hua kaam ek hi
// dafa save hota hai. Kharcha / wapas paisay / kharab cheez /
// samaan ki ginti / godam se bhejna / nayi cheez jaisa kaam
// internet band par device kataar mein rehta hai. Server ne
// save kar liya ho lekin jawab phone tak na pohanchay to
// sync wohi kaam dobara bhejta tha — pehle cheez do baar
// ban jati thi (kharcha do baar, samaan ki ginti do baar
// badh jati thi) ya "pehle se hai" wali galti par entry
// hamesha pending atki rehti thi. Ab har aise kaam ke saath
// device ki alag pehchan (clientRef) jaati hai: pehli dafa
// ka jawab processed_client_refs mein save rehta hai, wohi
// pehchan dobara aaye to wohi jawab wapas jaata hai aur
// kaam doosri dafa kabhi nahi hota. Naya kaam hamesha nayi
// pehchan ke saath aata hai, is liye asal doosra kharcha /
// doosri ginti waisa hi save hota hai. Phone + computer
// dono par aisa hi; ye band wapas na hile.
const clientRefField = z.string().trim().max(80).default("");
async function storedClientRefResult<T>(
  ctx: Ctx,
  action: string,
  clientRef: string,
): Promise<T | null> {
  if (!clientRef) return null;
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.processedClientRefs)
    .where(
      and(
        eq(schema.processedClientRefs.action, action),
        eq(schema.processedClientRefs.clientRef, clientRef),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (!row || !row.resultJson) return null;
  try {
    return JSON.parse(row.resultJson) as T;
  } catch {
    return null;
  }
}
async function saveClientRefResult(
  ctx: Ctx,
  action: string,
  clientRef: string,
  result: unknown,
): Promise<void> {
  if (!clientRef) return;
  const db = ctx.db<typeof schema>();
  await db
    .insert(schema.processedClientRefs)
    .values({ action, clientRef, resultJson: JSON.stringify(result) })
    .onConflictDoNothing();
  // Purani pehchan saaf: 90 din se purani entry dobara kabhi
  // nahi aati (kataar 31 din tak rehti hai), table bharta
  // nahi rehta.
  await db
    .delete(schema.processedClientRefs)
    .where(
      lt(
        schema.processedClientRefs.createdAt,
        new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
      ),
    );
}

// Branch Bills clear (owner correction 2026-12-17): the previous
// day's bills disappear from the BRANCH Bills screen and its search
// only when BOTH conditions are met — Cash Out is done AND the
// morning 1:00 AM Bahrain time has come. Before either one, the
// current bills keep showing: Cash Out done at night, bills still
// show until 1:00 AM; 1:00 AM comes but Cash Out is still pending,
// bills still show until that Cash Out is done, and then they
// clear at once. Nothing is deleted — Owner/Manager and Accounts/
// Finance keep every bill exactly as before (listManagerBills and
// the finance reports do not use this cutoff).
//
// Each Cash Out closes one shift segment (everything since the
// previous Cash Out, the same segment buildCashSummary counts).
// That segment's bills hide at the later of its Cash Out time and
// the first 1:00 AM after the shift started (its first Cash In;
// older rows without one fall back to the segment's first bill).
// So a shift cashed out at 11 PM hides at 1:00 AM, a shift cashed
// out late at 2:30 AM hides straight away at Cash Out, and a new
// shift's bills (punched after that Cash Out) keep showing until
// their own Cash Out + 1:00 AM. Returns the ms instant up to which
// bills are hidden (bills settled after it show); 0 = nothing
// hidden yet, every bill shows.
function nextOneAmAfter(from: Date): Date {
  const fromBh = new Date(from.getTime() + BH_OFFSET_MS);
  let oneAmBh = Date.UTC(
    fromBh.getUTCFullYear(),
    fromBh.getUTCMonth(),
    fromBh.getUTCDate(),
    1,
  );
  if (oneAmBh <= fromBh.getTime()) oneAmBh += 24 * 60 * 60 * 1000;
  return new Date(oneAmBh - BH_OFFSET_MS);
}

async function branchBillsHiddenUntilMs(
  ctx: Ctx,
  branch: Branch,
  billRows: BillRow[],
  now = new Date(),
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const cashOuts = await db
    .select()
    .from(schema.cashSummaries)
    .where(eq(schema.cashSummaries.branchCode, branch.code))
    .orderBy(asc(schema.cashSummaries.id));
  if (cashOuts.length === 0) return 0;
  const cashIns = await db
    .select()
    .from(schema.cashMovements)
    .where(
      and(
        eq(schema.cashMovements.branchCode, branch.code),
        eq(schema.cashMovements.kind, "in"),
      ),
    )
    .orderBy(asc(schema.cashMovements.id));
  const effectiveMs = (r: BillRow) =>
    (r.closedAt ?? r.createdAt).getTime();
  let hiddenUntilMs = 0;
  let segmentStartMs = 0;
  for (const cashOut of cashOuts) {
    const cashOutMs = cashOut.createdAt.getTime();
    const firstCashIn = cashIns.find(
      (m) =>
        m.createdAt.getTime() > segmentStartMs &&
        m.createdAt.getTime() <= cashOutMs,
    );
    const segmentBills = billRows.filter(
      (r) => effectiveMs(r) > segmentStartMs && effectiveMs(r) <= cashOutMs,
    );
    const shiftStart = firstCashIn
      ? firstCashIn.createdAt
      : segmentBills.length > 0
        ? new Date(Math.min(...segmentBills.map(effectiveMs)))
        : cashOut.createdAt;
    const hideAtMs = Math.max(
      cashOutMs,
      nextOneAmAfter(shiftStart).getTime(),
    );
    if (now.getTime() >= hideAtMs) {
      hiddenUntilMs = Math.max(hiddenUntilMs, cashOutMs);
    }
    segmentStartMs = cashOutMs;
  }
  return hiddenUntilMs;
}

// Cash In gate (owner rule, pakka 2026-12-17): the cycle is Cash In
// -> work -> Cash Out -> new Cash In, and nothing else moves it.
// Punching and every other option stay locked until the branch does
// Cash In. Once Cash In is done the shift stays open until Cash Out
// closes it — the clock never closes it: not midnight, not 1, 2 or
// 3 AM, not a new date, not any number of hours. Until Cash Out the
// Cash In option does not come back (dim/band, a second Cash In is
// refused) and the shift's sales data does not disappear. Only Cash
// Out closes the shift; then everything locks again and the next
// shift starts with a fresh Cash In. Without Cash In, Cash Out also
// stays band — there is no shift to close.
// Morning / Night Shift Code hashes for the branch device
// (owner correction 2026-12-19): the codes apply ONLY in
// branches — Cash In and every punching option ask for the
// current Bahrain shift's code. Management sales have no
// lock and no code; Owner/Manager only changes the codes in
// Settings > My Account. Hashes (never the codes) travel with
// branch login/session/shift answers so offline checking works
// after one online login; demo codes travel only while the
// demo code is still the real code, for owner checking.
const shiftCodeBundleSchema = z.object({
  morningHash: z.string(),
  nightHash: z.string(),
  morningDemoCode: z.string(),
  nightDemoCode: z.string(),
  // Shop Logout Code (owner order 2026-12-19): ON/OFF state +
  // code HASH for the branch device, so branch Logout can ask
  // for the code online and offline. The plain code never
  // travels to a branch — it shows only in Owner/Manager
  // My Account. Default OFF: branch Logout direct, no code.
  shopLogoutEnabled: z.boolean(),
  shopLogoutHash: z.string(),
});
type ShiftCodeBundle = z.infer<typeof shiftCodeBundleSchema>;

const shiftStatusSchema = z.object({
  unlocked: z.boolean(),
  lastCashInAt: z.string().nullable(),
  lastCashInFils: z.number(),
  lastCashOutAt: z.string().nullable(),
  // A Cash In was done and Cash Out has NOT closed that shift yet,
  // however old it is (owner rule 2026-12-17: sale data must not
  // disappear when the date changes or without Cash Out, chahe
  // raat 1, 2 ya 3 baje ho jaye). While shiftPending the shift is
  // open: punching keeps working, Cash In stays band, the shift's
  // sales stay visible, and only Cash Out closes it.
  shiftPending: z.boolean(),
  // Paid sales of the not-yet-cashed-out shift (since the last
  // Cash Out), across midnight — yesterday's sale included.
  shiftSalesFils: z.number(),
  shiftBills: z.number(),
  // Branch worker PIN hash for the device (branch auth already
  // checked): every shift answer refreshes the device PIN copy,
  // so the Cash In PIN opens offline even if the login/session
  // answer was missed (owner retest 2026-12-17: PIN still stuck
  // on Checking — the hash must reach the device on every path).
  pinHash: z.string(),
  shiftCodes: shiftCodeBundleSchema,
});
type ShiftStatus = z.infer<typeof shiftStatusSchema>;

async function loadShiftStatus(
  ctx: Ctx,
  branch: Branch,
): Promise<ShiftStatus> {
  const db = ctx.db<typeof schema>();
  // Independent reads go together, never one after another —
  // this runs on every branch screen and for every branch on
  // the Owner/Manager dashboard (smooth fix 2026-12-17).
  const [lastInRows, lastOutRows, pinHash, shiftCodes] = await Promise.all([
    db
      .select()
      .from(schema.cashMovements)
      .where(
        and(
          eq(schema.cashMovements.branchCode, branch.code),
          eq(schema.cashMovements.kind, "in"),
        ),
      )
      .orderBy(desc(schema.cashMovements.id))
      .limit(1),
    db
      .select()
      .from(schema.cashSummaries)
      .where(eq(schema.cashSummaries.branchCode, branch.code))
      .orderBy(desc(schema.cashSummaries.id))
      .limit(1),
    workerPinHash(ctx, branch),
    shiftCodeBundle(ctx),
  ]);
  const lastIn = lastInRows[0];
  const lastOut = lastOutRows[0];
  // The one and only shift test: a Cash In after the last Cash Out
  // means the shift is open. No date or hour check — 1, 2, 3 AM or
  // next day, the shift and its sales stay until Cash Out.
  const afterCashOut =
    !!lastIn &&
    (!lastOut || lastIn.createdAt.getTime() > lastOut.createdAt.getTime());
  let shiftSalesFils = 0;
  let shiftBills = 0;
  if (afterCashOut) {
    const sinceMs = lastOut ? lastOut.createdAt.getTime() : 0;
    // The shift total is summed in the database — never every
    // bill row of the branch loaded into memory on a screen load
    // (load test 2026-12-17: that read, on every punch, was a
    // main reason 1,200 simultaneous bills took 84 seconds).
    const [agg] = await db
      .select({
        sales: sql<number>`coalesce(sum(${schema.bills.totalFils}), 0)`,
        n: sql<number>`count(*)`,
      })
      .from(schema.bills)
      .where(
        and(
          eq(schema.bills.branchCode, branch.code),
          eq(schema.bills.status, "paid"),
          sql`coalesce(${schema.bills.closedAt}, ${schema.bills.createdAt}) > ${sinceMs}`,
        ),
      );
    shiftSalesFils = agg?.sales ?? 0;
    shiftBills = agg?.n ?? 0;
  }
  return {
    unlocked: afterCashOut,
    lastCashInAt: lastIn ? lastIn.createdAt.toISOString() : null,
    lastCashInFils: lastIn?.amountFils ?? 0,
    lastCashOutAt: lastOut ? lastOut.createdAt.toISOString() : null,
    shiftPending: afterCashOut,
    shiftSalesFils,
    shiftBills,
    pinHash,
    shiftCodes,
  };
}

// Is the shift open (Cash In done, Cash Out not yet)? Two small
// reads only — this gate runs on every punch, so it never sums
// sales or builds the PIN hash the way loadShiftStatus does for
// the screens.
async function shiftIsOpen(ctx: Ctx, branch: Branch): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const [lastInRows, lastOutRows] = await Promise.all([
    db
      .select({ createdAt: schema.cashMovements.createdAt })
      .from(schema.cashMovements)
      .where(
        and(
          eq(schema.cashMovements.branchCode, branch.code),
          eq(schema.cashMovements.kind, "in"),
        ),
      )
      .orderBy(desc(schema.cashMovements.id))
      .limit(1),
    db
      .select({ createdAt: schema.cashSummaries.createdAt })
      .from(schema.cashSummaries)
      .where(eq(schema.cashSummaries.branchCode, branch.code))
      .orderBy(desc(schema.cashSummaries.id))
      .limit(1),
  ]);
  const lastIn = lastInRows[0];
  const lastOut = lastOutRows[0];
  return (
    !!lastIn &&
    (!lastOut || lastIn.createdAt.getTime() > lastOut.createdAt.getTime())
  );
}

async function requireCashIn(ctx: Ctx, branch: Branch): Promise<void> {
  if (!(await shiftIsOpen(ctx, branch))) {
    throw new Error("Cash In first.");
  }
}

// Cash Out closes the open shift — a Cash In done and not yet
// cashed out, however old (1, 2, 3 AM or next day). Without Cash
// In there is no shift, so Cash Out is refused: pehle Cash In,
// phir kaam, phir Cash Out, phir naya Cash In (owner 2026-12-17).
async function requireCashOutShift(
  ctx: Ctx,
  branch: Branch,
): Promise<void> {
  if (!(await shiftIsOpen(ctx, branch))) {
    throw new Error("Cash In first.");
  }
}

// Sync fix (owner video 2026-12-17: Sync button par 2 pending
// entries, server refused, bar bar Sync dabane par bhi nahi
// gaya): a queued offline entry belongs to the moment it was
// done on the device (clientCreatedAt, stamped by the sync
// engine at replay), not to the sync moment. A bill / inventory
// / Cash Out Entry done while the shift was open must still
// save when it syncs after that shift's Cash Out has already
// reached the server — checking only "is the shift open NOW"
// refused it forever and Sync could never clear it. So the
// gate for a replayed entry is: shift open now, OR shift was
// open at the entry's own time (a Cash In at or before it, with
// no Cash Out between that Cash In and the entry). A direct
// online call carries no clientCreatedAt and keeps the exact
// old gate.
async function shiftWasOpenAt(
  ctx: Ctx,
  branch: Branch,
  at: Date,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const atMs = at.getTime();
  const [inRows, outRows] = await Promise.all([
    db
      .select({ createdAt: schema.cashMovements.createdAt })
      .from(schema.cashMovements)
      .where(
        and(
          eq(schema.cashMovements.branchCode, branch.code),
          eq(schema.cashMovements.kind, "in"),
        ),
      )
      .orderBy(desc(schema.cashMovements.createdAt))
      .limit(20),
    db
      .select({ createdAt: schema.cashSummaries.createdAt })
      .from(schema.cashSummaries)
      .where(eq(schema.cashSummaries.branchCode, branch.code))
      .orderBy(desc(schema.cashSummaries.createdAt))
      .limit(20),
  ]);
  // Small clock difference between device and server is fine.
  const lastIn = inRows.find((r) => r.createdAt.getTime() <= atMs + 5 * 60 * 1000);
  if (!lastIn) return false;
  const lastOutBefore = outRows.find((r) => r.createdAt.getTime() <= atMs);
  return (
    !lastOutBefore ||
    lastIn.createdAt.getTime() > lastOutBefore.createdAt.getTime()
  );
}

// Offline short/over Cash Out stamp check (bug fix
// 2026-12-18): the device-queue stamp alone is not proof the
// entry was really queued offline, so before it can save
// without manager pre-approval the stamp must at least be
// plausible — a real date, not in the future, not older
// than the device queue / journal retention (31 days, sale
// gayab + Sync atka fix 2026-12-22: pehle had 72 ghante thi,
// is liye teen din se purana dabaa hua Cash Out hamesha
// manager code par refuse hota tha aur pending atka rehta
// tha, jabke device copy 31 din tak mehfooz rehti hai), and
// inside an open shift for this branch (Cash In before it,
// no Cash Out between). An implausible stamp falls back to
// the normal manager-code path. A valid branch session can
// still forge a fresh plausible stamp; that residual risk
// is covered by the mandatory branch reason, manager review
// record, bell notification and security audit event on
// every offline short/over save.
async function plausibleOfflineCashOutStamp(
  ctx: Ctx,
  branch: Branch,
  value: string,
): Promise<boolean> {
  if (!value) return false;
  const at = new Date(value);
  if (Number.isNaN(at.getTime())) return false;
  const now = Date.now();
  if (at.getTime() > now + 2 * 60 * 1000) return false;
  if (at.getTime() < now - 31 * 24 * 60 * 60 * 1000) return false;
  return shiftWasOpenAt(ctx, branch, at);
}

async function requireCashInForEntry(
  ctx: Ctx,
  branch: Branch,
  clientCreatedAt: string,
): Promise<void> {
  if (await shiftIsOpen(ctx, branch)) return;
  if (
    clientCreatedAt &&
    (await shiftWasOpenAt(ctx, branch, clientDate(clientCreatedAt)))
  )
    return;
  throw new Error("Cash In first.");
}

// Ruki hui cheez khud jaye, sale kabhi na khoye (owner video
// 2026-12-20: 3 Bill pending atke, Cash In dobara khula dikha
// yani khud Cash Out jaisa laga, manager par sale zero —
// "wtf is this", foran theek karo). Device queue wali entry
// (clientRef + us ke asal waqt ki mohar, jo sirf sync replay
// lagata hai) woh kaam hai jo branch par dabaa kar pehle hi
// ho chuka tha. Server par shift band mile (Cash In wahan
// pohanchi hi nahi, ya Cash Out pehle save ho gaya) to woh
// bill/entry "Cash In first." par hamesha ke liye atki nahi
// rehti aur sale gayab nahi hoti: woh save hoti hai, sale
// dashboard par dikhti hai, aur manager ko review ki khabar
// jaati hai. Seedha online dabana (mohar ke baghair) waisa
// hi Cash In maangta hai — Cash In ke baghair koi option
// nahi khulta, aur Cash Out sirf dabane par hota hai.
function replayStampPlausible(
  clientCreatedAt: string,
  clientRef: string,
): boolean {
  if (!clientRef || !clientCreatedAt) return false;
  const at = new Date(clientCreatedAt);
  if (Number.isNaN(at.getTime())) return false;
  const now = Date.now();
  if (at.getTime() > now + 5 * 60 * 1000) return false;
  if (at.getTime() < now - 31 * 24 * 60 * 60 * 1000) return false;
  return true;
}

// Paisay wali line ka darwaza: shift khula ho (ya entry ke
// waqt khula tha) to aam raasta; band mile lekin entry
// device queue se aayi ho to save + manager review (false
// wapas); seedha online ho to Cash In first.
async function cashEntryGate(
  ctx: Ctx,
  branch: Branch,
  clientCreatedAt: string,
  clientRef: string,
): Promise<boolean> {
  if (await shiftIsOpen(ctx, branch)) return true;
  if (
    clientCreatedAt &&
    (await shiftWasOpenAt(ctx, branch, clientDate(clientCreatedAt)))
  )
    return true;
  if (replayStampPlausible(clientCreatedAt, clientRef)) return false;
  throw new Error("Cash In first.");
}

async function logOfflineEntryReview(
  ctx: Ctx,
  branch: Branch,
  title: string,
  detail: string,
): Promise<void> {
  await logSecurityEvent(ctx, {
    kind: "offline_bill_review",
    role: "branch",
    branchCode: branch.code,
    title,
    detail,
  });
}

// Branch Logout ke baad purana token band ho jata hai, aur
// device par Owner/Manager andar ho to ruki hui branch
// cheezein manager token se bhi nahi jaati theen — pending
// atka rehta tha, sale zero dikhti thi (owner video
// 2026-12-20). Ab device queue wali paisay ki entry (mohar
// wali) Owner/Manager login se bhi sync ho jati hai: manager
// sab se oopar hai, aur ye sirf pehle se dabaa hua kaam
// pohanchana hai. Seedha online branch kaam manager token
// se nahi hota — woh branch login hi maangta hai. Accounts /
// Store Keeper token yahan kabhi nahi chalta.
async function requireBranchForCashReplay(
  ctx: Ctx,
  branchCode: string,
  token: string,
  clientCreatedAt: string,
  clientRef: string,
): Promise<Branch> {
  try {
    return await requireBranch(ctx, branchCode, token);
  } catch (e) {
    if (
      replayStampPlausible(clientCreatedAt, clientRef) &&
      (await managerAuthKind(ctx, token))
    ) {
      const branch = await findBranch(ctx, branchCode);
      if (branch.active) return branch;
    }
    throw e;
  }
}

// Void/Cancel data-restore (v274): server ki data file nayi
// ban jaye to device apni mehfooz copy dobara bhejta hai —
// void wala bill bhi, warna woh sale mein wapas zinda ho
// jata. Ye sirf Owner/Manager login se hota hai (manager
// khud apna pehle se manzoor kiya kaam wapas la raha hai),
// mohar (clientCreatedAt + billClientRef) ke saath. Branch
// login se void waisa hi manager code maangta hai.
async function requireBranchForVoidReplay(
  ctx: Ctx,
  branchCode: string,
  token: string,
  clientCreatedAt: string,
  billClientRef: string,
): Promise<{ branch: Branch; managerRestore: boolean }> {
  try {
    return {
      branch: await requireBranch(ctx, branchCode, token),
      managerRestore: false,
    };
  } catch (e) {
    if (
      replayStampPlausible(clientCreatedAt, billClientRef) &&
      (await managerAuthKind(ctx, token))
    ) {
      const branch = await findBranch(ctx, branchCode);
      if (branch.active) return { branch, managerRestore: true };
    }
    throw e;
  }
}

// Worker PIN: Cash In needs the worker PIN, and every punching option
// (Sit & Eat, Pickup, Car Pickup, Home Delivery, Advance Order, Punch)
// asks for it on click. For now the PIN is 123 everywhere; only the
// owner/manager can change it, in the Manager dashboard Worker PIN
// section, per branch or for all 11 at once (stored hashed).
const DEFAULT_WORKER_PIN = "123";

// Iterated PIN hash (2026.12.17.5): the hash sent to the device
// for offline checking must not be guessable at full SHA speed.
// PINs set from now on store this v2 hash; a PIN stored before
// keeps its legacy hash and still checks (both are accepted),
// and setting the PIN again upgrades it.
// Login hang fix 2026-12-19: one 10,000-round chain is 10,001
// separate awaited digests. On the small live server that took
// minutes when several chains ran together (branch login built
// the PIN hash plus three shift-code hashes), so the login
// button sat on "Logging in…" and never opened. The chains
// themselves stay exactly the same (stored hashes and device
// hashes still match); what changes is that a chain is never
// rebuilt when its answer is already known: demo/default
// answers are constants below, and a typed code/PIN answer is
// remembered in server memory (keyed by a single hash of the
// code, never the plain code) so repeat checks are instant.
const iteratedHashCache = new Map<string, Promise<string>>();
function iteratedHash(
  cacheKey: string,
  first: string,
  code: string,
): Promise<string> {
  let cached = iteratedHashCache.get(cacheKey);
  if (!cached) {
    if (iteratedHashCache.size >= 128) iteratedHashCache.clear();
    cached = (async () => {
      let hash = await sha256(first);
      for (let i = 0; i < 10000; i++) hash = await sha256(`${hash}:${code}`);
      return hash;
    })();
    iteratedHashCache.set(cacheKey, cached);
  }
  return cached;
}
async function workerPinHashV2(branchCode: string, pin: string) {
  return iteratedHash(
    `pin:${branchCode}:${await sha256(pin)}`,
    `lofty-pos:worker-pin-v2:${branchCode}:${pin}`,
    pin,
  );
}

// The default PIN hash never changes for a branch, so it is
// worked out once and kept — never again on every screen load.
// (Hang fix 2026-12-17: the 10,000-round hash was rebuilt for
// every branch on every Owner/Manager dashboard load — 12
// branches x 10,000 hashes in a row kept "Loading all
// branches…" on the phone for seconds, and every branch shift
// check paid the same cost. A PIN the manager sets is stored,
// so it never touches this cache; checking a typed PIN still
// runs the full 10,000 rounds.)
// Default PIN (123) hash per branch, worked out once and
// written here (login hang fix 2026-12-19): the first branch
// login after a server start no longer builds the 10,000-round
// chain at all. A branch the manager adds later still builds
// its chain once and keeps it in memory.
const DEFAULT_PIN_HASHES: Record<string, string> = {
  ZAL: "9284c8ee1b3fa095bc881b1e54adc800861de49f63dd6db9c24992fd45515397",
  HOO: "722c59045795c0a558697cea140b4c200c205fdaedf3a4789abcf5a7fee340ab",
  SHA: "9a2ef2ebf317528ce053acef19f0cb685e6111d098de23229a918afbed48e813",
  JAN: "e2c714494c636d6f490c05042a6ff7bcd422d569183af911cdcb96f8ab8b5b13",
  RIF: "151836497ac2a82dbcb82445cd247e37f25cfd1efdf0ab4624fe9f7b9d2827a4",
  GAL: "e2c439db190c249ba4f9bf721040ad7a7421c1a2e82b96e5eabdd1ee0772fce9",
  ARD: "263ac02abfe7b11ad4eb6df0ee56a24bd2154e44d3ef1fdeec66fa0a92169078",
  SAL: "b77c224b1867db854a1c5ee56f3e21e1d1141cf04d2e73bae15ede8173276918",
  HID: "764bcdf1ae1e107380ad279806a0fbf6c0a25362408c3a69a2cb17ddc434e62d",
  SLC: "ea423b9bd0a9829f46274651a007c27e302416e054af88daebdb881579081927",
  HAM: "5de78b2b3b9fbbf155d5329a2532c7b63350655cf19c6cdc52131c74261d0bcd",
  UNI: "40a3a4835df0a80f3c2941ecc1eb50cef792ba08be1290b9ad31646fa90ee61a",
};
function defaultWorkerPinHash(branchCode: string): Promise<string> {
  const known = DEFAULT_PIN_HASHES[branchCode];
  if (known) return Promise.resolve(known);
  return workerPinHashV2(branchCode, DEFAULT_WORKER_PIN);
}

async function workerPinHash(ctx: Ctx, branch: Branch): Promise<string> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, `workerPin:${branch.code}`))
    .limit(1);
  if (rows[0]?.value) return rows[0].value;
  return defaultWorkerPinHash(branch.code);
}

async function checkWorkerPin(
  ctx: Ctx,
  branch: Branch,
  pin: string,
): Promise<boolean> {
  if (!pin) return false;
  const stored = await workerPinHash(ctx, branch);
  if ((await workerPinHashV2(branch.code, pin)) === stored) return true;
  const legacy = await sha256(`lofty-pos:worker-pin:${branch.code}:${pin}`);
  return legacy === stored;
}

// Branch codes (owner correction 2026-12-19): Morning Shift
// Code and Night Shift Code apply ONLY in branches — Cash In
// and every punching option ask for the current Bahrain
// shift's code (Morning 6:00 am-6:00 pm, Night 6:00 pm-6:00
// am). Management Morning/Night sales have NO lock and NO
// code. Owner/Manager changes all three codes only in
// Settings > My Account > Morning Shift Code / Night Shift
// Code / Manager Code. Manager Code is the existing manager
// approval code (demo 2007) — changing it changes the code
// that approves Void / Running Order Cancel / Cash Out when
// no separate code is set for that job. Codes are numeric so
// the branch 1-2-3 pad can enter them; hashes live in
// security_state (never in a backup file). Demo codes show
// for owner checking only while they are still the real code.
type BranchCodeKind = "morning" | "night" | "manager" | "logout";
const BRANCH_CODE_LABELS: Record<BranchCodeKind, string> = {
  morning: "Morning Shift Code",
  night: "Night Shift Code",
  manager: "Manager Code",
  logout: "Shop Logout Code",
};
const BRANCH_CODE_DEMO: Record<BranchCodeKind, string> = {
  morning: "123",
  night: "321",
  manager: "2007",
  logout: "456",
};
const BRANCH_CODE_KEYS: Record<BranchCodeKind, string> = {
  morning: "morningShiftCodeHash",
  night: "nightShiftCodeHash",
  manager: "managerCodeHash",
  logout: "shopLogoutCodeHash",
};
// Owner order 2026-12-19: the CURRENT code shows in plain text
// at the top of its own My Account screen ("Current Night
// Shift Code: 1234") so the manager never has to guess it.
// The value therefore also lives in security_state next to its
// hash — but it is returned ONLY to an authenticated
// Owner/Manager (getManagerAccount / setBranchCode). Branch,
// Accounts and Store Keeper responses never carry it; branches
// only ever get hashes for the offline pad check.
const BRANCH_CODE_VALUE_KEYS: Record<BranchCodeKind, string> = {
  morning: "morningShiftCodeValue",
  night: "nightShiftCodeValue",
  manager: "managerCodeValue",
  logout: "shopLogoutCodeValue",
};

async function branchCodeHash(kind: BranchCodeKind, code: string) {
  return iteratedHash(
    `code:${kind}:${await sha256(code)}`,
    `lofty-pos:branch-code-v1:${kind}:${code}`,
    code,
  );
}
// Demo code hashes, worked out once and written here (login
// hang fix 2026-12-19): branch login sends the Morning/Night/
// Shop Logout hashes to the device, and building those three
// 10,000-round chains on the first login after a server start
// is what kept the live login button stuck for minutes.
const DEMO_BRANCH_CODE_HASHES: Record<BranchCodeKind, string> = {
  morning:
    "6a3e3aa1eaae8cb5cd9d337ffb23c3de1087fcc3d079e871efc59ae904806eb5",
  night:
    "83ea7e5848313e91261a949e15368064fe00eaabf1aec8e7c4d2e980b1350015",
  manager:
    "49763436ebd69605bef18f24925afea3c21145df77d51403bcebfcb85b4802d5",
  logout:
    "66a67c4ea9764a4422c0aecadcd943c04f2aff408697de4048f346deb4669436",
};
function demoBranchCodeHash(kind: BranchCodeKind): Promise<string> {
  return Promise.resolve(DEMO_BRANCH_CODE_HASHES[kind]);
}
async function storedBranchCodeHash(
  ctx: Ctx,
  kind: BranchCodeKind,
): Promise<string | null> {
  const value = await securitySetting(ctx, BRANCH_CODE_KEYS[kind]);
  return value || null;
}
async function effectiveBranchCodeHash(
  ctx: Ctx,
  kind: BranchCodeKind,
): Promise<string> {
  return (await storedBranchCodeHash(ctx, kind)) ?? demoBranchCodeHash(kind);
}
async function branchCodeDemoActive(
  ctx: Ctx,
  kind: BranchCodeKind,
): Promise<boolean> {
  return (await effectiveBranchCodeHash(ctx, kind)) === (await demoBranchCodeHash(kind));
}
// The code value itself, for the Owner/Manager My Account
// screen only (owner order 2026-12-19: "Current code idrr
// show hona chia taky manger k kia asani rhy", and the
// follow-up: own code set ho phir bhi show hona chahiye —
// this POS is still a demo, so the manager always sees which
// code is running where). Demo active means the demo value;
// an own code's value is stored beside its hash when it is
// set. A legacy own code set before values were stored (hash
// only) is reset to its demo code by ensureCurrentCodeValues
// below when the manager opens My Account, so the screen
// always shows a real current code — never "own code set",
// never "set it once more". Never call this for a Branch /
// Accounts / Store Keeper response.
async function currentBranchCodeValue(
  ctx: Ctx,
  kind: BranchCodeKind,
): Promise<string> {
  if (await branchCodeDemoActive(ctx, kind)) return BRANCH_CODE_DEMO[kind];
  return securitySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind]);
}
// Current values for every other My Account password/code
// (owner order 2026-12-19: har code/password ki current value
// manager ko usi ki screen par plain show ho — demo ho ya own
// set kiya hua). Values live in security_state beside the
// hashes (never in a backup file) and are returned ONLY to an
// authenticated Owner/Manager (getManagerAccount and the
// My Account setters). Branch, Accounts and Store Keeper
// responses never carry them.
const CLEAR_NOTIFICATIONS_VALUE_KEY = "clearNotificationsPasswordValue";
const LOGIN_PASSWORD_VALUE_KEYS = {
  manager: "managerPasswordValue",
  accounts: "accountsPasswordValue",
  store: "storePasswordValue",
} as const;
function approvalCodeValueKey(kind: ApprovalKind): string {
  return `approvalCodeValue:${kind}`;
}
async function currentManagerPasswordValue(ctx: Ctx): Promise<string> {
  if (!(await storedManagerPasswordHash(ctx))) return MANAGER_DEMO_PASSWORD;
  return securitySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.manager);
}
async function currentAccountsPasswordValue(ctx: Ctx): Promise<string> {
  if (!(await storedAccountsPasswordHash(ctx)))
    return ACCOUNTS_DEMO_PASSWORD;
  return securitySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.accounts);
}
async function currentStorePasswordValue(ctx: Ctx): Promise<string> {
  if (!(await storedStorePasswordHash(ctx))) return STORE_DEMO_PASSWORD;
  return securitySetting(ctx, LOGIN_PASSWORD_VALUE_KEYS.store);
}
// The password Clear Notifications actually asks for right
// now: the separate password when one is set, otherwise the
// manager password (demo until the real login is set).
async function currentClearNotificationsPasswordValue(
  ctx: Ctx,
): Promise<string> {
  if (await storedClearNotificationsPasswordHash(ctx))
    return securitySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY);
  return currentManagerPasswordValue(ctx);
}
// The code that approves this job right now: the separate
// code when one is set, otherwise the Manager Code (the
// manager password also approves, as before).
async function currentApprovalCodeValue(
  ctx: Ctx,
  kind: ApprovalKind,
): Promise<string> {
  if (await storedApprovalCodeHash(ctx, kind))
    return securitySetting(ctx, approvalCodeValueKey(kind));
  return currentBranchCodeValue(ctx, "manager");
}
// Legacy hash-only codes (owner order 2026-12-19): a code set
// before current values were stored cannot show on the
// manager's screen, and the manager must never be told to
// set it once more just to see it. When the authenticated
// Owner/Manager opens My Account, any such legacy Morning /
// Night / Manager code is reset to its demo code (123 / 321 /
// 2007) so the demo code is the real current code and shows
// plain; a legacy separate approval code / Clear
// Notifications password is removed so the Manager Code /
// manager password fallback is the real current value and
// shows plain. Every reset is written to Security Events.
// Returns the labels that were reset on this call.
async function ensureCurrentCodeValues(ctx: Ctx): Promise<string[]> {
  const reset: string[] = [];
  for (const kind of ["morning", "night", "manager", "logout"] as const) {
    const hash = await storedBranchCodeHash(ctx, kind);
    if (!hash) {
      // Demo code running: drop any stray stored value.
      if (await securitySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind]))
        await saveSecuritySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind], "");
      continue;
    }
    if (await branchCodeDemoActive(ctx, kind)) continue;
    if (await securitySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind])) continue;
    await saveSecuritySetting(ctx, BRANCH_CODE_KEYS[kind], "");
    await saveSecuritySetting(ctx, BRANCH_CODE_VALUE_KEYS[kind], "");
    reset.push(BRANCH_CODE_LABELS[kind]);
    await logSecurityEvent(ctx, {
      kind: "code_changed",
      role: "manager",
      title: `${BRANCH_CODE_LABELS[kind]} reset to demo code`,
      detail: `This code was set before its current value could show in My Account, so it was reset to the demo code ${BRANCH_CODE_DEMO[kind]}. Current ${BRANCH_CODE_LABELS[kind]}: ${BRANCH_CODE_DEMO[kind]}.`,
    });
  }
  for (const kind of ["void", "cancel", "cashout"] as const) {
    const hash = await storedApprovalCodeHash(ctx, kind);
    if (!hash) {
      if (await securitySetting(ctx, approvalCodeValueKey(kind)))
        await saveSecuritySetting(ctx, approvalCodeValueKey(kind), "");
      continue;
    }
    if (await securitySetting(ctx, approvalCodeValueKey(kind))) continue;
    await saveSetting(ctx, `managerCode:${kind}`, "");
    await saveSecuritySetting(ctx, approvalCodeValueKey(kind), "");
    reset.push(`${APPROVAL_KIND_LABELS[kind]} Code`);
    await logSecurityEvent(ctx, {
      kind: "code_changed",
      role: "manager",
      title: `${APPROVAL_KIND_LABELS[kind]} code reset`,
      detail:
        "This separate code was set before its current value could show in My Account, so it was removed. The Manager Code / manager password approves this job again and shows as the current code.",
    });
  }
  if (
    (await storedClearNotificationsPasswordHash(ctx)) &&
    !(await securitySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY))
  ) {
    await saveSetting(ctx, "clearNotificationsPassword", "");
    await saveSecuritySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY, "");
    reset.push("Clear Notifications Password");
    await logSecurityEvent(ctx, {
      kind: "password_changed",
      role: "manager",
      title: "Clear Notifications password reset",
      detail:
        "This password was set before its current value could show in My Account, so it was removed. Clear Notifications asks for the manager password again and that password shows as the current password.",
    });
  }
  if (reset.length) ctx.invalidateQueries();
  return reset;
}
async function checkBranchCode(
  ctx: Ctx,
  kind: BranchCodeKind,
  code: string,
): Promise<boolean> {
  if (!code) return false;
  return (await branchCodeHash(kind, code)) === (await effectiveBranchCodeHash(ctx, kind));
}
async function checkManagerCode(ctx: Ctx, code: string): Promise<boolean> {
  return checkBranchCode(ctx, "manager", code);
}
// The shift whose code a branch entry must carry: the entry's
// own Bahrain time (an offline Cash In syncing after the shift
// changed still carries the code of the shift it was done in).
function shiftCodeKindAt(at: Date): SalesShift {
  return salesShiftOfDate(at);
}
async function checkShiftCodeAt(
  ctx: Ctx,
  code: string,
  at: Date,
): Promise<boolean> {
  return checkBranchCode(ctx, shiftCodeKindAt(at), code);
}
// Shop Logout Code ON/OFF (owner order 2026-12-19): the
// switch lives in Owner/Manager My Account > Shop Logout
// Code. Default OFF — branch Logout direct with no code,
// exactly as before. ON: branch Logout asks for the Shop
// Logout Code first (server check online, cached hash
// offline). Only Shop/Branch logout; Owner/Manager, Accounts
// and Store Keeper logout never ask for it.
async function shopLogoutCodeEnabled(ctx: Ctx): Promise<boolean> {
  return (await securitySetting(ctx, "shopLogoutCodeEnabled")) === "1";
}
async function shiftCodeBundle(ctx: Ctx): Promise<ShiftCodeBundle> {
  const [morningHash, nightHash, shopLogoutHash, shopLogoutEnabled] =
    await Promise.all([
      effectiveBranchCodeHash(ctx, "morning"),
      effectiveBranchCodeHash(ctx, "night"),
      effectiveBranchCodeHash(ctx, "logout"),
      shopLogoutCodeEnabled(ctx),
    ]);
  // Hashes only (owner order 2026-12-19): the current code —
  // demo or own-set — is never sent plain to a branch; the
  // branch only enters the code. Current values show only in
  // Owner/Manager My Account.
  return {
    morningHash,
    nightHash,
    morningDemoCode: "",
    nightDemoCode: "",
    shopLogoutEnabled,
    shopLogoutHash,
  };
}

// Manager system is separate: the Owner/Manager dashboard sits
// outside branch login, with its own login — it is not inside any
// branch section. One manager password for the whole system, only
// with the owner/manager, never the worker. It is separate from
// the worker PIN and from every branch login password. Voiding a
// bill at any branch asks for this same manager password, and
// after it, writing the void reason is required. The manager
// privately creates the real password the first time the
// Owner/Manager login is opened; creating it also needs the
// manager setup code (owner rule 2026-12-16: the code shows
// only inside the Manager dashboard My Account option — never
// on the Owner/Manager login screen). Only its hash lives here. It
// is changed inside the Owner/Manager dashboard (the current
// manager password is required to change it, stored hashed).
//
// Owner-requested demo login for checking this demo POS (same as
// the branch demo passwords): until the manager creates the real
// manager password, the clearly labelled demo password
// "lofty-manager" (shown on the Owner/Manager login screen) opens
// the dashboard and approves voids. The moment the real manager
// password is created, the demo password stops working.
const MANAGER_SETUP_CODE_HASH =
  "36d9cce0fae4f0be8fc3394f119e0e277857b0ff583e1bcfdd778bd0e9eccc6f";
async function storedManagerPasswordHash(
  ctx: Ctx,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, "managerPassword"))
    .limit(1);
  return rows[0]?.value ?? null;
}

const MANAGER_DEMO_PASSWORD = "lofty-manager";

// The hash the manager login checks against: the real manager
// password once the manager has created it, otherwise the demo
// password hash — so the demo stops working the moment the real
// password exists.
async function effectiveManagerPasswordHash(ctx: Ctx): Promise<string> {
  const stored = await storedManagerPasswordHash(ctx);
  if (stored) return stored;
  return sha256(`lofty-pos:manager-password:${MANAGER_DEMO_PASSWORD}`);
}

async function checkManagerPassword(
  ctx: Ctx,
  password: string,
): Promise<boolean> {
  if (!password) return false;
  const given = await sha256(`lofty-pos:manager-password:${password}`);
  return given === (await effectiveManagerPasswordHash(ctx));
}

// Clear Notifications password (owner order 2026-12-18): pehle
// Clear Notifications manager login password hi verify karta
// tha aur My Account mein is naam ka koi option nahi tha —
// owner ko password mila hi nahi. Ab Owner/Manager My Account
// mein saaf "Clear Notifications Password" option hai: wahan
// set/change/remove hota hai (current manager password
// lazmi), sirf hash save hota hai. Jab tak alag password set
// nahi, maujooda manager password (demo lofty-manager jab tak
// real login set nahi) hi Clear Notifications par chalta hai,
// taake purana tareeqa na toote; alag password set hote hi
// sirf wohi chalta hai, manager password fail ho jata hai.
// Branch, Accounts aur Store Keeper isay dekh/change nahi kar
// sakte — sirf Owner/Manager (requireManager har action mein).
async function storedClearNotificationsPasswordHash(
  ctx: Ctx,
): Promise<string | null> {
  const value = await storedSetting(ctx, "clearNotificationsPassword");
  return value || null;
}
async function checkClearNotificationsPassword(
  ctx: Ctx,
  password: string,
): Promise<boolean> {
  if (!password) return false;
  const stored = await storedClearNotificationsPasswordHash(ctx);
  if (!stored) return checkManagerPassword(ctx, password);
  const given = await sha256(
    `lofty-pos:clear-notifications-password:${password}`,
  );
  return given === stored;
}

// Clear Notifications password ON/OFF (owner order
// 2026-12-20): setting Notification Settings (gear) mein hai.
// OFF (default — owner ne kaha password wala khana abhi hata
// do) par Clear Notifications baghair password saaf ho jata
// hai; ON karne par wahi Clear Notifications password maangta
// hai jo My Account mein set hai. Sirf Owner/Manager ON/OFF
// badal sakta hai; Accounts/Store Keeper ko haalat dikhti hai.
async function clearNotificationsPasswordOn(ctx: Ctx): Promise<boolean> {
  return (await storedSetting(ctx, "clearNotificationsPasswordOn")) === "1";
}

// Owner/Manager session token, derived from the manager password
// hash like branch sessions: creating or changing the real manager
// password ends old (and demo) manager sessions. Completely
// separate from branch login.
async function managerSessionToken(ctx: Ctx): Promise<string> {
  const hash = await effectiveManagerPasswordHash(ctx);
  return sha256(`lofty-manager-session:${hash}`);
}

async function requireManager(ctx: Ctx, token: string): Promise<void> {
  if (!(await managerAuthKind(ctx, token))) {
    throw new Error("Manager login has expired. Log in again.");
  }
}

// Accounts system (owner rule 2026-12-16): a separate login for
// the accounts person, outside branch and Owner/Manager login,
// with only the finance work in its own dashboard — Overview,
// Payments, Expenses, Refunds (status), Profit, VAT, Bills,
// Cash In Details, Cash Received, Cash Out Bills (read-only
// cash reports, owner order 2026-12-18) and Suppliers balance
// due. The manager sets the
// real Accounts Gmail/phone + password in My Account (Accounts
// Login); until then the demo login above opens it for checking
// and setting the real login ends the demo. The Accounts session
// token is derived from the Accounts password hash, so changing
// that password ends old Accounts sessions. Server-side, an
// Accounts token only passes requireFinance below — every other
// manager action (Menu, Branch Passwords, Worker PIN, My
// Account/codes, Staff, Attendance, Stock, Waste Log, supplier
// save/delete, refund add/delete, void/cancel/Cash Out approval)
// still calls requireManager and rejects it, and branch actions
// still need a branch token, so Accounts can never punch or Cash
// In. Hiding options on screen is never the only lock.
const ACCOUNTS_DEMO_PASSWORD = "lofty-accounts";
async function storedAccountsPasswordHash(
  ctx: Ctx,
): Promise<string | null> {
  const value = await storedSetting(ctx, "accountsPassword");
  return value || null;
}
async function effectiveAccountsPasswordHash(ctx: Ctx): Promise<string> {
  const stored = await storedAccountsPasswordHash(ctx);
  if (stored) return stored;
  return sha256(`lofty-pos:accounts-password:${ACCOUNTS_DEMO_PASSWORD}`);
}
async function checkAccountsPassword(
  ctx: Ctx,
  password: string,
): Promise<boolean> {
  if (!password) return false;
  const given = await sha256(`lofty-pos:accounts-password:${password}`);
  return given === (await effectiveAccountsPasswordHash(ctx));
}
async function accountsSessionToken(ctx: Ctx): Promise<string> {
  const hash = await effectiveAccountsPasswordHash(ctx);
  return sha256(`lofty-accounts-session:${hash}`);
}
async function requireAccounts(ctx: Ctx, token: string): Promise<void> {
  if (!(await accountsAuthKind(ctx, token))) {
    throw new Error("Accounts login has expired. Log in again.");
  }
}
// Finance actions shared by Owner/Manager and Accounts: the same
// single data, so an expense or refund status Accounts saves is
// exactly what the Owner/Manager sees — never double counted.
async function requireFinance(ctx: Ctx, token: string): Promise<void> {
  if (
    (await managerAuthKind(ctx, token)) ||
    (await accountsAuthKind(ctx, token))
  ) {
    return;
  }
  throw new Error("Login has expired. Log in again.");
}

// Store Keeper system (owner rule 2026-12-16): a separate login
// for the store keeper, outside branch, Owner/Manager and
// Accounts login, with only the store work in its own dashboard —
// Stock (view, received add, quantity + / -), Daily Inventory
// (count and submit, the same single sheet the branch counts),
// Waste Log (write waste) and Suppliers (view only, Call /
// WhatsApp, no balance due). Low Stock shows clear on top. The
// manager sets the real Store Keeper Gmail/phone + password in
// My Account (Store Keeper Login); until then the demo login
// above opens it for checking and setting the real login ends
// the demo. The Store Keeper session token is derived from the
// Store Keeper password hash, so changing that password ends old
// sessions. Server-side, a Store Keeper token only passes
// requireStore / requireStoreOrManager below (stock list/adjust/
// received, Daily Inventory store sheet, waste list/add, suppliers
// view with balance hidden) — Sales, Profit, VAT, Payments,
// Bills, Expenses, Refunds, Menu, passwords, PIN, Staff,
// Attendance, approvals and branch punching/Cash In/Out all keep
// their own manager/finance/branch checks and reject it. Hiding
// options on screen is never the only lock.
const STORE_DEMO_PASSWORD = "lofty-store";
async function storedStorePasswordHash(ctx: Ctx): Promise<string | null> {
  const value = await storedSetting(ctx, "storePassword");
  return value || null;
}
async function effectiveStorePasswordHash(ctx: Ctx): Promise<string> {
  const stored = await storedStorePasswordHash(ctx);
  if (stored) return stored;
  return sha256(`lofty-pos:store-password:${STORE_DEMO_PASSWORD}`);
}
async function checkStorePassword(
  ctx: Ctx,
  password: string,
): Promise<boolean> {
  if (!password) return false;
  const given = await sha256(`lofty-pos:store-password:${password}`);
  return given === (await effectiveStorePasswordHash(ctx));
}
async function storeSessionToken(ctx: Ctx): Promise<string> {
  const hash = await effectiveStorePasswordHash(ctx);
  return sha256(`lofty-store-session:${hash}`);
}
async function isStoreToken(ctx: Ctx, token: string): Promise<boolean> {
  return (await storeAuthKind(ctx, token)) !== null;
}
async function isManagerToken(ctx: Ctx, token: string): Promise<boolean> {
  return (await managerAuthKind(ctx, token)) !== null;
}
async function requireStore(ctx: Ctx, token: string): Promise<void> {
  if (!(await isStoreToken(ctx, token))) {
    throw new Error("Store Keeper login has expired. Log in again.");
  }
}
// Stock / Waste / Daily Inventory work shared by Owner/Manager
// and Store Keeper: the same single data, so what the store
// keeper counts or writes is exactly what the manager sees.
async function requireStoreOrManager(
  ctx: Ctx,
  token: string,
): Promise<"manager" | "store"> {
  if (await isManagerToken(ctx, token)) return "manager";
  if (await isStoreToken(ctx, token)) return "store";
  throw new Error("Login has expired. Log in again.");
}

// Send Inventory history read (owner rule 2026-12-17, later):
// Store Keeper sees his own Sent History, and Accounts (and
// Owner/Manager) can also view it — what the store keeper sent
// to which branch, with print/download — view only, sending
// stays Store Keeper only (sendStoreInventory requireStore).
async function requireStoreOrFinance(
  ctx: Ctx,
  token: string,
): Promise<void> {
  if (await isStoreToken(ctx, token)) return;
  await requireFinance(ctx, token);
}

// ---- Security system (owner order 2026-12-18) ----
// Owner/Manager Settings > Security: the same protection the
// top POS / websites use, working for real —
// 1. Login Protection: repeated wrong passwords lock that
//    login on the server for a time (even the correct
//    password is refused while locked, with the waiting time
//    shown); a successful login clears the counter. Wrong
//    Gmail/phone and wrong password always get the same plain
//    error, so nothing tells which part was wrong.
// 2. Security Events: an audit log of logins, logouts,
//    password/code/PIN changes, Clear Notifications,
//    approvals, Void Bill, Cancel, Cash Out short/over,
//    refunds and menu changes. Only Owner/Manager reads it;
//    no role can edit or delete an event (no such action).
// 3. Session Security: every login is a real server session
//    (random token, only its hash stored) with an expiry;
//    Owner/Manager sees active sessions and can revoke one or
//    logout all other devices; an auto-lock setting ends an
//    idle Owner/Manager session.
// 4. Two-Factor Authentication: authenticator-app code
//    (TOTP) for Owner/Manager login, OFF until the manager
//    turns it on with the current password + a correct code.
// 5. Password Policy: a newly set password/code/PIN that is
//    weak is refused with the reason; existing demo logins
//    keep working for checking until real ones are set.
// Passwords were already stored hashed (SHA-256 with a
// per-role prefix; worker PIN iterated 10,000 rounds) — never
// plain text — and that stays. Branch, Accounts and Store
// Keeper never see Security and their tokens are refused by
// every security action server-side (requireManager).
type SecurityRole = "manager" | "accounts" | "store" | "branch";
const SECURITY_ROLE_LABELS: Record<SecurityRole, string> = {
  manager: "Owner / Manager",
  accounts: "Accounts",
  store: "Store Keeper",
  branch: "Branch",
};
const LOGIN_MAX_FAILURES = 5;
const LOGIN_LOCK_MINUTES = 15;
// Sab andar rehte hain (owner order 2026-12-20): Branch,
// Owner/Manager, Accounts, Store Keeper — chaaron ki koi
// muddat nahi. Ek dafa andar ho jayein to andar hi rehte
// hain — POS band karke dobara kholo, computer/phone band
// karke dobara kholo, naya wala daalo, phir bhi wahi khula
// milta hai, poora saal bhi bahar nahi hota. Sirf Logout
// dabane par bahar hota hai (manager ka password badalna
// ya Active Sessions se band karna bhi bahar karta hai,
// woh manager ka apna faisla hai; Auto-Lock Never par hai
// jab tak manager khud waqt na chune).
const SESSION_TTL_MS: Record<SecurityRole, number> = {
  manager: 100 * 365 * 24 * 60 * 60 * 1000,
  accounts: 100 * 365 * 24 * 60 * 60 * 1000,
  store: 100 * 365 * 24 * 60 * 60 * 1000,
  branch: 100 * 365 * 24 * 60 * 60 * 1000,
};

async function logSecurityEvent(
  ctx: Ctx,
  event: {
    kind: string;
    role: SecurityRole | "";
    branchCode?: string;
    title: string;
    detail?: string;
  },
): Promise<void> {
  try {
    const db = ctx.db<typeof schema>();
    await db.insert(schema.securityEvents).values({
      kind: event.kind,
      role: event.role,
      branchCode: event.branchCode ?? "",
      title: event.title.slice(0, 160),
      detail: (event.detail ?? "").slice(0, 400),
    });
  } catch {
    /* the audit log must never stop the real work */
  }
}

// The Gmail/phone as typed is never stored whole in the audit
// log: m***@lofty.demo / ***001 is enough to see which login
// was tried.
function maskIdentifier(identifier: string): string {
  const id = identifier.trim();
  if (!id) return "";
  if (id.includes("@")) {
    const [name = "", domain = ""] = id.split("@");
    return `${name.slice(0, 1)}***@${domain}`;
  }
  const digits = id.replace(/\D/g, "");
  return digits.length >= 3 ? `***${digits.slice(-3)}` : "***";
}

async function securitySetting(ctx: Ctx, key: string): Promise<string> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.securityState)
    .where(eq(schema.securityState.key, key))
    .limit(1);
  return rows[0]?.value ?? "";
}

async function saveSecuritySetting(
  ctx: Ctx,
  key: string,
  value: string,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  if (!value) {
    await db
      .delete(schema.securityState)
      .where(eq(schema.securityState.key, key));
    return;
  }
  await db
    .insert(schema.securityState)
    .values({ key, value })
    .onConflictDoUpdate({ target: schema.securityState.key, set: { value } });
}

// Auto-lock minutes for the Owner/Manager session: 0 = Never
// (the starting setting, so checking is never interrupted
// until the manager chooses a time in Security).
async function managerAutoLockMinutes(ctx: Ctx): Promise<number> {
  // Khud bahar kabhi nahi (owner order 2026-12-20: "aisi
  // bandish lagao ke naya wala chal raha ho phir bhi khud
  // bahar na ho, jo bhi ho jaye") — Auto-Lock hamesha
  // Never hai, waqt guzarne par bhi koi bahar nahi hota.
  // Sirf khud Logout dabane par bahar hota hai.
  void ctx;
  return 0;
}

async function managerTwoFactorEnabled(ctx: Ctx): Promise<boolean> {
  return (await securitySetting(ctx, "totpEnabled")) === "1";
}

// ---- Login protection (rate-limit / lockout) ----
function loginAttemptKey(role: SecurityRole, branchCode = ""): string {
  return role === "branch" ? `branch:${branchCode}` : role;
}

async function loginLockRemainingMs(
  ctx: Ctx,
  key: string,
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.loginAttempts)
    .where(eq(schema.loginAttempts.attemptKey, key))
    .limit(1);
  const lockedUntil = rows[0]?.lockedUntil;
  if (!lockedUntil) return 0;
  return Math.max(0, lockedUntil.getTime() - Date.now());
}

function loginLockedMessage(remainingMs: number): string {
  const minutes = Math.max(1, Math.ceil(remainingMs / 60000));
  return `Too many wrong attempts. Login is locked for security — try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

async function requireLoginNotLocked(
  ctx: Ctx,
  key: string,
): Promise<void> {
  const remaining = await loginLockRemainingMs(ctx, key);
  if (remaining > 0) throw new Error(loginLockedMessage(remaining));
}

// One wrong login: counter +1, audit event, and at the limit
// the login locks. Returns the lock time left (0 = not
// locked yet) so the login screen can show the waiting time
// on the attempt that triggered the lock.
async function recordLoginFailure(
  ctx: Ctx,
  args: {
    role: SecurityRole;
    branchCode?: string;
    branchName?: string;
    identifier: string;
    twoFactor?: boolean;
  },
): Promise<number> {
  const key = loginAttemptKey(args.role, args.branchCode ?? "");
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.loginAttempts)
    .where(eq(schema.loginAttempts.attemptKey, key))
    .limit(1);
  const now = new Date();
  const failures = (rows[0]?.failures ?? 0) + 1;
  const locksNow = failures >= LOGIN_MAX_FAILURES;
  const lockedUntil = locksNow
    ? new Date(now.getTime() + LOGIN_LOCK_MINUTES * 60000)
    : (rows[0]?.lockedUntil ?? null);
  const values = {
    attemptKey: key,
    failures: locksNow ? 0 : failures,
    lockedUntil,
    lastFailedAt: now,
    updatedAt: now,
  };
  await db
    .insert(schema.loginAttempts)
    .values(values)
    .onConflictDoUpdate({
      target: schema.loginAttempts.attemptKey,
      set: values,
    });
  const where = args.branchName
    ? `Lofty ${args.branchName} Branch`
    : SECURITY_ROLE_LABELS[args.role];
  await logSecurityEvent(ctx, {
    kind: "login_failed",
    role: args.role,
    branchCode: args.branchCode ?? "",
    title: `Failed ${where} login`,
    detail: args.twoFactor
      ? `Wrong two-factor code · ${maskIdentifier(args.identifier)}`
      : `Wrong Gmail / phone or password · ${maskIdentifier(args.identifier)}`,
  });
  if (locksNow) {
    await logSecurityEvent(ctx, {
      kind: "login_locked",
      role: args.role,
      branchCode: args.branchCode ?? "",
      title: `${where} login locked`,
      detail: `${LOGIN_MAX_FAILURES} wrong attempts — login locked for ${LOGIN_LOCK_MINUTES} minutes.`,
    });
    return LOGIN_LOCK_MINUTES * 60000;
  }
  return 0;
}

async function recordLoginSuccess(
  ctx: Ctx,
  role: SecurityRole,
  branchCode = "",
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db
    .delete(schema.loginAttempts)
    .where(
      eq(schema.loginAttempts.attemptKey, loginAttemptKey(role, branchCode)),
    );
}

// ---- Server sessions ----
type AuthSessionRow = typeof schema.authSessions.$inferSelect;

function randomHex(bytes: number): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Khud bahar kabhi nahi — asal fix (owner order 2026-12-21:
// manager app band karke jaye to kuch waqt baad "login
// expired" aa jata tha; wohi Store Keeper, Accounts aur
// Branch ke saath bhi nahi hona chahiye). Asal wajah waqt
// nahi thi: muft wala server so kar jaagta hai to us ki
// data file nayi ban jati hai aur purani login parchi
// (s1 random token) server par milti hi nahi thi, is liye
// "expired" aa jata tha. Ab login parchi par mohar lagi
// hoti hai (s2 token): role + branch + random number +
// password-hash se bani mohar. Server so kar jaag jaye,
// data file nayi ban jaye, phir bhi parchi pehchani jati
// hai aur session wapas ban jata hai — chaaron andar
// rehte hain jab tak khud Logout na dabayein, phone aur
// computer dono par. Password badalne par mohar badal
// jati hai, purani parchiyan band ho jati hain (manager
// ka apna faisla). Logout / Active Sessions se band ki
// hui parchi band hi rehti hai (revoked row). Demo login
// chalu ho to demo password screen par hi hota hai, is
// liye mohar se koi naya khatra nahi banta; real password
// lagte hi mohar kisi ko maloom nahi hoti.
async function sessionSigningKey(
  ctx: Ctx,
  role: SecurityRole,
  branchCode: string,
): Promise<string | null> {
  if (role === "manager") return effectiveManagerPasswordHash(ctx);
  if (role === "accounts") return effectiveAccountsPasswordHash(ctx);
  if (role === "store") return effectiveStorePasswordHash(ctx);
  const branches = await loadBranches(ctx);
  const branch = branches.find((b) => b.code === branchCode);
  if (!branch) return null;
  const stored = await storedPasswordHash(ctx, branch);
  if (stored) return stored;
  return sha256(`lofty-pos:${branch.code}:${demoPassword(branch)}`);
}
const SESSION_ROLE_CODE: Record<SecurityRole, string> = {
  manager: "m",
  accounts: "a",
  store: "s",
  branch: "b",
};
async function signedSessionToken(
  ctx: Ctx,
  role: SecurityRole,
  branchCode: string,
): Promise<string> {
  const nonce = randomHex(12);
  const key = (await sessionSigningKey(ctx, role, branchCode)) ?? "";
  const sig = (
    await sha256(`lofty-s2:${key}:${role}:${branchCode}:${nonce}`)
  ).slice(0, 40);
  return `s2.${SESSION_ROLE_CODE[role]}.${branchCode || "-"}.${nonce}.${sig}`;
}
// Parchi ki mohar check: sahi ho to role/branch, warna null.
async function verifySignedSessionToken(
  ctx: Ctx,
  token: string,
): Promise<{ role: SecurityRole; branchCode: string } | null> {
  const parts = token.split(".");
  if (parts.length !== 5 || parts[0] !== "s2") return null;
  const role = (Object.keys(SESSION_ROLE_CODE) as SecurityRole[]).find(
    (r) => SESSION_ROLE_CODE[r] === parts[1],
  );
  if (!role) return null;
  const branchCode = parts[2] === "-" ? "" : (parts[2] ?? "");
  if (role === "branch" && !branchCode) return null;
  if (role !== "branch" && branchCode) return null;
  const nonce = parts[3] ?? "";
  const sig = parts[4] ?? "";
  if (!/^[0-9a-f]{24}$/.test(nonce) || !/^[0-9a-f]{40}$/.test(sig))
    return null;
  const key = await sessionSigningKey(ctx, role, branchCode);
  if (!key) return null;
  const expected = (
    await sha256(`lofty-s2:${key}:${role}:${branchCode}:${nonce}`)
  ).slice(0, 40);
  if (expected !== sig) return null;
  return { role, branchCode };
}
async function insertAuthSessionRow(
  ctx: Ctx,
  token: string,
  role: SecurityRole,
  branchCode: string,
  device: string,
): Promise<void> {
  const now = new Date();
  const db = ctx.db<typeof schema>();
  const tokenHash = await sha256(`lofty-session-token:${token}`);
  // Poora check v282 band: ek parchi ki ek hi copy — purani
  // parchi har kaam par dobara copy nahi banati, Active
  // Sessions mein ek hi line rehti hai, data phoolta nahi.
  const existing = await db
    .select({ id: schema.authSessions.id })
    .from(schema.authSessions)
    .where(eq(schema.authSessions.tokenHash, tokenHash))
    .limit(1);
  if (existing.length > 0) return;
  await db.insert(schema.authSessions).values({
    tokenHash,
    role,
    branchCode,
    device: device.trim().slice(0, 80),
    createdAt: now,
    lastSeenAt: now,
    lastActiveAt: now,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS[role]),
  });
}

async function createAuthSession(
  ctx: Ctx,
  role: SecurityRole,
  branchCode: string,
  device: string,
): Promise<string> {
  const token = await signedSessionToken(ctx, role, branchCode);
  await insertAuthSessionRow(ctx, token, role, branchCode, device);
  return token;
}

// The live session behind a token, or null. Revoked
// sessions are dead; no session expires by time (owner
// order 2026-12-20): Branch, Owner/Manager, Accounts and
// Store Keeper all stay logged in until Logout is pressed
// (or the manager changes the password / ends the session
// in Active Sessions). An old session saved with the old
// 12-hour / 30-day expiry is renewed far into the future
// the first time it is used, so time alone can never throw
// anyone out. An idle Owner/Manager session past a
// manager-chosen auto-lock time is ended here on the
// server (Auto-Lock starts at Never), so polling alone
// never keeps it alive — only real user touch
// (touchManagerSession) moves last_active_at.
async function findAuthSession(
  ctx: Ctx,
  token: string,
): Promise<AuthSessionRow | null> {
  if (!token) return null;
  const db = ctx.db<typeof schema>();
  const tokenHash = await sha256(`lofty-session-token:${token}`);
  const rows = await db
    .select()
    .from(schema.authSessions)
    .where(eq(schema.authSessions.tokenHash, tokenHash));
  // Logout / manager ne band ki hui parchi band hi rehti
  // hai — koi bhi band wali copy mil jaye to parchi khatam.
  if (rows.some((r) => r.revokedAt)) return null;
  let row = rows[0];
  if (!row) {
    // Server ki data file nayi ban gayi (so kar jaaga) to
    // session wali copy gayab ho sakti hai, lekin mohar
    // wali parchi (s2) phir bhi pehchani jati hai: chaaron
    // andar rehte hain, "login expired" nahi aata, sirf
    // khud Logout dabane par bahar hote hain.
    const verified = await verifySignedSessionToken(ctx, token);
    if (!verified) return null;
    await insertAuthSessionRow(
      ctx,
      token,
      verified.role,
      verified.branchCode,
      "",
    );
    const restored = await db
      .select()
      .from(schema.authSessions)
      .where(eq(schema.authSessions.tokenHash, tokenHash))
      .limit(1);
    row = restored[0];
    if (!row) return null;
  }
  const now = new Date();
  // Waqt ki wajah se koi bahar nahi hota (chaaron role):
  // muddat guzar bhi gayi ho to session zinda hai, neeche
  // muddat hamesha aagay barha di jati hai. Auto-Lock
  // hamesha Never hai (managerAutoLockMinutes 0 deta hai).
  if (row.role === "manager") {
    const autoLock = await managerAutoLockMinutes(ctx);
    if (
      autoLock > 0 &&
      now.getTime() - row.lastActiveAt.getTime() > autoLock * 60000
    ) {
      await db
        .update(schema.authSessions)
        .set({ revokedAt: now })
        .where(eq(schema.authSessions.tokenHash, tokenHash));
      await logSecurityEvent(ctx, {
        kind: "session_locked",
        role: "manager",
        title: "Owner / Manager session auto-locked",
        detail: `No use for ${autoLock} minute${autoLock === 1 ? "" : "s"} — login is required again.`,
      });
      return null;
    }
  }
  const roleTtl =
    SESSION_TTL_MS[row.role as SecurityRole] ?? SESSION_TTL_MS.branch;
  const renewUntil =
    row.expiresAt.getTime() < now.getTime() + roleTtl / 2
      ? new Date(now.getTime() + roleTtl)
      : null;
  if (now.getTime() - row.lastSeenAt.getTime() > 60000 || renewUntil) {
    await db
      .update(schema.authSessions)
      .set({
        lastSeenAt: now,
        ...(renewUntil ? { expiresAt: renewUntil } : {}),
      })
      .where(eq(schema.authSessions.id, row.id));
    row.lastSeenAt = now;
    if (renewUntil) row.expiresAt = renewUntil;
  }
  return row;
}

// Parchi band hai ya nahi (Logout / manager ne band ki):
// band wali copy kahin bhi ho to parchi dobara zinda nahi
// hoti, purani (legacy) parchi bhi nahi.
async function sessionTokenRevoked(
  ctx: Ctx,
  token: string,
): Promise<boolean> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ revokedAt: schema.authSessions.revokedAt })
    .from(schema.authSessions)
    .where(
      eq(
        schema.authSessions.tokenHash,
        await sha256(`lofty-session-token:${token}`),
      ),
    );
  return rows.some((r) => r.revokedAt);
}

async function revokeSessions(
  ctx: Ctx,
  filter: { role?: SecurityRole; branchCode?: string; exceptId?: number },
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.authSessions);
  const now = new Date();
  let count = 0;
  for (const row of rows) {
    if (row.revokedAt) continue;
    if (filter.role && row.role !== filter.role) continue;
    if (
      filter.branchCode !== undefined &&
      row.branchCode !== filter.branchCode
    )
      continue;
    if (filter.exceptId && row.id === filter.exceptId) continue;
    await db
      .update(schema.authSessions)
      .set({ revokedAt: now })
      .where(eq(schema.authSessions.id, row.id));
    count += 1;
  }
  return count;
}

// Purani save shuda parchi (password-hash se bani) bhi
// andar rehti hai (owner order 2026-12-21): pehle kisi
// doosri jagah naya login hote hi purani parchi "expired"
// ho jati thi — woh raasta band hai. Chaaron (Owner/
// Manager, Accounts, Store Keeper, Branch) andar rehte
// hain jab tak khud Logout na dabayein ya manager Active
// Sessions se band na kare / password na badle. Purani
// parchi pehli dafa aaye to us ki copy session list mein
// ban jati hai, taake manager usay band bhi kar sake.
async function managerAuthKind(
  ctx: Ctx,
  token: string,
): Promise<"session" | "legacy" | null> {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "manager") return "session";
  if (token && token === (await managerSessionToken(ctx))) {
    if (await sessionTokenRevoked(ctx, token)) return null;
    await insertAuthSessionRow(ctx, token, "manager", "", "");
    return "legacy";
  }
  return null;
}

async function accountsAuthKind(
  ctx: Ctx,
  token: string,
): Promise<"session" | "legacy" | null> {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "accounts") return "session";
  if (token && token === (await accountsSessionToken(ctx))) {
    if (await sessionTokenRevoked(ctx, token)) return null;
    await insertAuthSessionRow(ctx, token, "accounts", "", "");
    return "legacy";
  }
  return null;
}

async function storeAuthKind(
  ctx: Ctx,
  token: string,
): Promise<"session" | "legacy" | null> {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "store") return "session";
  if (token && token === (await storeSessionToken(ctx))) {
    if (await sessionTokenRevoked(ctx, token)) return null;
    await insertAuthSessionRow(ctx, token, "store", "", "");
    return "legacy";
  }
  return null;
}

async function branchAuthKind(
  ctx: Ctx,
  branch: Branch,
  token: string,
): Promise<"session" | "legacy" | null> {
  const session = await findAuthSession(ctx, token);
  if (session?.role === "branch" && session.branchCode === branch.code)
    return "session";
  if (token && token === (await sessionToken(ctx, branch))) {
    if (await sessionTokenRevoked(ctx, token)) return null;
    await insertAuthSessionRow(ctx, token, "branch", branch.code, "");
    return "legacy";
  }
  return null;
}

// ---- Password policy (new passwords/codes only) ----
const WEAK_PASSWORDS = new Set([
  "password",
  "password1",
  "password123",
  "12345678",
  "123456789",
  "qwerty123",
  "letmein123",
  "welcome123",
  "admin123",
  "lofty123",
  "donut123",
  "bahrain123",
  "abcd1234",
  "11111111",
  "00000000",
]);

function isSequentialText(value: string): boolean {
  if (value.length < 4) return false;
  let up = true;
  let down = true;
  for (let i = 1; i < value.length; i++) {
    const diff = value.charCodeAt(i) - value.charCodeAt(i - 1);
    if (diff !== 1) up = false;
    if (diff !== -1) down = false;
  }
  return up || down;
}

function requireStrongPassword(password: string, label: string): void {
  if (password.length < 8) {
    throw new Error(
      `New ${label} must be at least 8 characters. It was not saved.`,
    );
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error(
      `New ${label} must have letters and numbers both, e.g. a word with numbers. It was not saved.`,
    );
  }
  const lower = password.toLowerCase();
  if (
    WEAK_PASSWORDS.has(lower) ||
    lower.includes("lofty") ||
    /^(.)\1+$/.test(password) ||
    isSequentialText(password)
  ) {
    throw new Error(
      `New ${label} is too easy to guess. Choose a different password. It was not saved.`,
    );
  }
}

function requireStrongCode(code: string, label: string): void {
  if (
    /^(.)\1+$/.test(code) ||
    isSequentialText(code) ||
    ["1234", "4321", "0000", "1111", "12345", "54321"].includes(code)
  ) {
    throw new Error(
      `New ${label} is too easy to guess. Choose a different code. It was not saved.`,
    );
  }
}

function requireStrongPin(pin: string): void {
  if (/^(.)\1+$/.test(pin) || isSequentialText(pin)) {
    throw new Error(
      "New PIN is too easy to guess. Choose a different PIN. It was not saved.",
    );
  }
}

// ---- Two-factor authentication (authenticator app, TOTP) ----
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function base32Decode(text: string): Uint8Array {
  const clean = text.toUpperCase().replace(/[^A-Z2-7]/g, "");
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const ch of clean) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

async function totpCodeAt(
  secretBase32: string,
  atMs: number,
): Promise<string> {
  const counter = Math.floor(atMs / 30000);
  const msg = new Uint8Array(8);
  let rest = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = rest & 255;
    rest = Math.floor(rest / 256);
  }
  const keyBytes = base32Decode(secretBase32);
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer.slice(
      keyBytes.byteOffset,
      keyBytes.byteOffset + keyBytes.byteLength,
    ) as ArrayBuffer,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const offset = (sig[sig.length - 1] ?? 0) & 15;
  const binary =
    (((sig[offset] ?? 0) & 127) << 24) |
    (((sig[offset + 1] ?? 0) & 255) << 16) |
    (((sig[offset + 2] ?? 0) & 255) << 8) |
    ((sig[offset + 3] ?? 0) & 255);
  return String(binary % 1000000).padStart(6, "0");
}

async function verifyTotp(
  secretBase32: string,
  code: string,
): Promise<boolean> {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6 || !secretBase32) return false;
  const now = Date.now();
  for (const step of [-30000, 0, 30000]) {
    if ((await totpCodeAt(secretBase32, now + step)) === clean)
      return true;
  }
  return false;
}

function newTotpSecret(): string {
  const buf = new Uint8Array(20);
  crypto.getRandomValues(buf);
  return base32Encode(buf);
}

// Manager OPERATIONS / FINANCE helpers (owner rule 2026-12-16):
// Staff, Attendance, Stock, Suppliers, Waste Log, Expenses and
// Refunds are manager-only — every action below calls
// requireManager first, so a branch login can never read or
// change them. Periods match VAT / Profit / Payments: Today,
// Last 7 Days, This Month, Bahrain day keys both ends included.
const managerPeriodSchema = z.enum(["today", "last7", "last30", "month"]);
type ManagerPeriod = z.infer<typeof managerPeriodSchema>;
// Owner/Manager Dashboard home period (owner order 2026-12-18):
// the top Today / 7 Days / 30 Days / This Month strip is gone —
// one small "Today" pill button opens Today / Weekly / Monthly /
// Yearly. Weekly = the last 7 Bahrain days, Monthly = this
// calendar month, Yearly = this calendar year (1 Jan to today).
// Only the dashboard home uses these names; every other report
// keeps its own Today / Last 7 Days / Last 30 Days / This Month
// options unchanged. The old dashboard values stay accepted so a
// device cache warmed before this change still reads back.
const dashboardPeriodSchema = z.enum([
  "today",
  "weekly",
  "monthly",
  "yearly",
  // Calendar (owner order 2026-12-23): menu mein Calendar
  // option, click par calendar khulta hai, pichla koi ek din
  // chuno to usi ek din ki sale dikhti hai — ek ek karke har
  // pichla din. Din "date" mein aata hai (Bahrain day key).
  "day",
  "last7",
  "last30",
  "month",
]);
type DashboardPeriod = z.infer<typeof dashboardPeriodSchema>;
const dayKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date.");

function periodRange(
  period: ManagerPeriod | DashboardPeriod | "yearly",
): { fromDay: string; toDay: string } {
  const toDay = bahrainDayKey(new Date());
  const fromDay =
    period === "today"
      ? toDay
      : period === "last7" || period === "weekly"
        ? bahrainDayKey(bahrainDayStart(6))
        : period === "last30"
          ? bahrainDayKey(bahrainDayStart(29))
          : period === "yearly"
            ? `${toDay.slice(0, 4)}-01-01`
            : `${toDay.slice(0, 7)}-01`;
  return { fromDay, toDay };
}

// Dashboard range with the Calendar day: period "day" needs the
// picked Bahrain date and gives that one day only; a future or
// unreal date is refused plainly. Every other period keeps its
// old range exactly.
function dashboardRange(
  period: DashboardPeriod,
  date?: string,
): { fromDay: string; toDay: string } {
  if (period !== "day") return periodRange(period);
  if (!date) throw new Error("Pick a date from the calendar.");
  const day = requireDayKey(date, "calendar");
  if (day > bahrainDayKey(new Date())) {
    throw new Error(
      "That date is in the future. Pick today or an earlier date from the calendar.",
    );
  }
  return { fromDay: day, toDay: day };
}

function requireDayKey(key: string, label: string): string {
  const [y = 0, m = 0, d = 0] = key.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    throw new Error(`Pick a real ${label} date.`);
  }
  return key;
}

// Poora check v288 band (locked): aane wali tareekh par
// kharcha / waste / refund / haazri / inventory nahi
// banti — pehle 2999 ki tareekh bhi save ho jati thi aur
// woh entry report mein kabhi nazar hi nahi aati thi
// (paisa ghayab jaisa). Aaj ya peeche ki tareekh hi
// chalegi, phone + computer dono par aisa hi.
function requireNotFutureDayKey(key: string, label: string): string {
  const day = requireDayKey(key, label);
  if (day > bahrainDayKey(new Date())) {
    throw new Error(
      `${label[0]?.toUpperCase() ?? ""}${label.slice(1)} date cannot be in the future. Pick today or an earlier date — nothing was saved.`,
    );
  }
  // Poora check v289 band: bohat purani ghalat tareekh
  // (maslan 0202-12-21, saal likhne mein galti) bhi nahi
  // banti — woh entry kisi report mein kabhi nazar nahi
  // aati thi, paisa ghayab jaisa. 2020 se pehle ki
  // tareekh saaf galti ke saath rukti hai.
  if (day < "2020-01-01") {
    throw new Error(
      `${label[0]?.toUpperCase() ?? ""}${label.slice(1)} date is too old. Check the year and pick the real date — nothing was saved.`,
    );
  }
  return day;
}

// Poora check v288 band: dohra naam band — menu, category,
// dukaan, paisay wala dabba aur godam stock mein dohra
// naam pehle se rukta tha, lekin supplier, staff aur
// dukaan stock mein wohi naam do baar ban jata tha (do
// linein, hisaab do jagah bikhra). Ab wohi rok yahan bhi.
function sameRecordName(a: string, b: string): boolean {
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();
  return norm(a) === norm(b);
}

async function requireBranchCode(
  ctx: Ctx,
  code: string,
  what: string,
): Promise<Branch> {
  const branches = await loadBranches(ctx);
  const branch = branches.find((b) => b.code === code);
  if (!branch) throw new Error(`Choose a branch for this ${what}.`);
  return branch;
}

function branchNameOf(code: string, branches?: Branch[]): string {
  return (
    (branches ?? DEFAULT_BRANCHES).find((b) => b.code === code)?.name ?? code
  );
}

const managerAuth = {
  // Khaali token waisay hi asal login jaanch tak (v292,
  // branchAuth wali wajah) — "Invalid input" par kataar
  // kabhi nahi atkegi.
  token: z.string().trim().max(200).default(""),
};

// ---- Daily Inventory (owner rule 2026-12-16) ----
// One sheet per branch per Bahrain day. The branch worker (after
// Cash In, worker PIN on the tile and again checked on save/
// submit) or the Store Keeper counts the branch's Stock items:
// Opening (yesterday's submitted closing comes by itself; the
// first sheet opens from the Stock quantity), Received today
// (what came in), Closing (counted at night). Used is worked out
// by itself: Opening + Received - Closing. Items come from the
// manager's Stock option only — branch and Store Keeper cannot
// add items. Save Draft keeps the counting safe during the day;
// Submit sends the sheet and sets each Stock quantity to the
// closing count, so the low-stock warning follows the counted
// stock. The branch can Edit its own sent form (owner order
// 2026-12-18; Store Keeper + Manager get the edit bell
// notification); the manager can reopen a submitted sheet and
// can edit a sheet too. Accounts sees the same sheets view-only. The unique
// branch+day sheet means branch, Store Keeper, manager and
// Accounts always look at the one same sheet — never a double.
// Quantity text (owner rule 2026-12-16): every Daily Inventory
// quantity field (Received, QTY REQUIRED, REMAINING/Count, and
// the manager's Opening) is a text field with the full ABC + number keyboard, so the worker
// writes the quantity with its unit — "10 kg", "2 box",
// "5 litre", "50 pcs" — and it saves and shows on the form,
// report and print exactly as written. The milli value kept
// beside it is the leading number (stock quantity, low-stock,
// sorting); Used is worked out only when Opening, Received and
// REMAINING are all plain numbers, otherwise Used stays a dash
// and the form still saves/sends — never blocked.
const quantityTextSchema = z.string().trim().max(40);
const inventoryLineInputSchema = z.object({
  stockItemId: z.number().int().positive(),
  openingText: quantityTextSchema.optional(),
  receivedText: quantityTextSchema.default(""),
  closingText: quantityTextSchema.default(""),
  requiredText: quantityTextSchema.default(""),
});
type InventoryLineInput = z.infer<typeof inventoryLineInputSchema>;

// 2500 -> "2.5"; 12000 -> "12".
function qtyMilliLabel(milli: number): string {
  const value = milli / 1000;
  return Number.isInteger(value)
    ? String(value)
    : value.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
}

// Plain number only ("12", "2.5") -> milli; anything with letters
// or empty -> null. This is the Used-calculation test.
// Poora check v287 band: likhi hui ginti ki had band hai —
// 10 lakh (1,000,000) se zyada ginti saaf galti ke saath
// rukti hai. Pehle bohat lambi ginti (maslan 30 hindsay)
// database ki had se bahar jaa kar ajeeb galti deti thi aur
// bina internet wali entry hamesha pending atak sakti thi.
const MAX_QUANTITY_MILLI = 1000000000;
function checkedQuantityMilli(milli: number): number {
  if (!Number.isFinite(milli) || milli > MAX_QUANTITY_MILLI) {
    throw new Error(
      "Quantity is too big. Write the real quantity, e.g. 10 kg or 2 box.",
    );
  }
  return milli;
}
function pureQuantityMilli(text: string): number | null {
  const t = text.trim();
  if (!/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})$/.test(t)) return null;
  return checkedQuantityMilli(Math.round(Number(t) * 1000));
}

// Leading number of a written quantity ("10 kg" -> 10000,
// "2.5 box" -> 2500); no leading number -> null.
function leadingQuantityMilli(text: string): number | null {
  const match = text.trim().match(/^(?:\d+(?:\.\d{1,3})?|\.\d{1,3})/);
  if (!match) return null;
  return checkedQuantityMilli(Math.round(Number(match[0]) * 1000));
}

// Received quantity written in parts ("2 box + 3 box", from more
// than one arrival the same day) adds up part by part; a single
// written quantity ("10 kg") is just its leading number.
function receivedMilliFromText(text: string): number {
  return checkedQuantityMilli(
    text
      .split("+")
      .reduce((sum, part) => sum + (leadingQuantityMilli(part) ?? 0), 0),
  );
}

const inventorySheetLineSchema = z.object({
  stockItemId: z.number(),
  itemName: z.string(),
  unit: z.enum(["pcs", "kg", "litre", "box"]),
  openingMilli: z.number(),
  receivedMilli: z.number(),
  closingMilli: z.number().nullable(),
  requiredMilli: z.number(),
  openingText: z.string(),
  receivedText: z.string(),
  closingText: z.string(),
  requiredText: z.string(),
  usedMilli: z.number().nullable(),
  low: z.boolean(),
  sort: z.number(),
});
// Received Inventory confirm (owner rule 2026-12-16): stock that
// actually arrived at a branch from the store, confirmed by the
// branch worker item by item. Shown to Store Keeper and
// Owner/Manager as its own form with branch, date and time.
const receivedOrderSchema = z.object({
  id: z.number(),
  branchCode: z.string(),
  branchName: z.string(),
  date: z.string(),
  createdAt: z.string(),
  items: z.array(
    z.object({
      stockItemId: z.number(),
      itemName: z.string(),
      unit: z.enum(["pcs", "kg", "litre", "box"]),
      receivedMilli: z.number(),
      receivedText: z.string(),
    }),
  ),
});
type ReceivedOrder = z.infer<typeof receivedOrderSchema>;
// Send Inventory (owner rule 2026-12-17): saaman the Store Keeper
// sent to a branch from his separate Send Inventory option —
// branch, date, exact time, items + quantity as written. Saving
// takes the quantity out of Store Stock; the branch sees the
// send in its Received Inventory ("Sent from Store") and
// confirms arrival there, which marks it received and adds the
// quantity to branch Stock.
const sentInventorySchema = z.object({
  id: z.number(),
  branchCode: z.string(),
  branchName: z.string(),
  date: z.string(),
  createdAt: z.string(),
  status: z.enum(["sent", "received"]),
  receivedAt: z.string().nullable(),
  items: z.array(
    z.object({
      storeStockItemId: z.number(),
      catalogId: z.number(),
      itemName: z.string(),
      unit: z.enum(["pcs", "kg", "litre", "box"]),
      quantityMilli: z.number(),
      quantityText: z.string(),
    }),
  ),
});
type SentInventory = z.infer<typeof sentInventorySchema>;
const inventorySheetSchema = z.object({
  sheetId: z.number(),
  branchCode: z.string(),
  branchName: z.string(),
  date: z.string(),
  status: z.enum(["not_started", "draft", "submitted"]),
  submittedBy: z.string(),
  submittedAt: z.string().nullable(),
  // Branch Edit of the sent form (owner order 2026-12-18).
  editedAt: z.string().nullable(),
  editCount: z.number(),
  itemCount: z.number(),
  lowCount: z.number(),
  lines: z.array(inventorySheetLineSchema),
  receivedOrders: z.array(receivedOrderSchema),
  // Sends from the store to this branch not yet confirmed
  // received (any date, newest first) — the branch Received
  // Inventory shows them as "Sent from Store" to confirm.
  sentInventory: z.array(sentInventorySchema),
});
type InventorySheet = z.infer<typeof inventorySheetSchema>;
type StockRow = typeof schema.stockItems.$inferSelect;
type InventorySheetRow = typeof schema.dailyInventorySheets.$inferSelect;
type InventoryLineRow = typeof schema.dailyInventoryLines.$inferSelect;


// The paper inventory sheet items (owner photo 2026-12-16, Lofty
// Donuts Cafe sheet: ITEMS NAME | QTY REQUIRED | REMAINING, note
// "Always declare correct and proper remaining stocks in hand").
// The same 71 items in every branch, in paper order, quantity
// empty/0 to start — the handwritten Riffa quantities on the
// photo are NOT seeded; the worker fills the count himself. Kg
// items are kg; the rest start pcs and the manager can change
// any item to box/litre in Stock for all branches at once.
const INVENTORY_CATALOG_SEED: { name: string; unit: "pcs" | "kg" }[] = [
  { name: "Pistachio Cream", unit: "kg" },
  { name: "Lotus Sauce", unit: "kg" },
  { name: "Break x 12", unit: "pcs" },
  { name: "Almond Milk", unit: "pcs" },
  { name: "Coconut Milk", unit: "pcs" },
  { name: "Karak", unit: "pcs" },
  { name: "Cashewnuts", unit: "kg" },
  { name: "Coff. Beans", unit: "kg" },
  { name: "Van. Powder", unit: "pcs" },
  { name: "Water", unit: "pcs" },
  { name: "Redbull", unit: "pcs" },
  { name: "S.F Redbull", unit: "pcs" },
  { name: "Fresh Milk", unit: "pcs" },
  { name: "F.F. Milk", unit: "pcs" },
  { name: "Low Fat Milk", unit: "pcs" },
  { name: "Skimmed Milk", unit: "pcs" },
  { name: "Rainbow Milk", unit: "pcs" },
  { name: "Lactofil", unit: "pcs" },
  { name: "Dark Sauce", unit: "pcs" },
  { name: "Caramel Sauce", unit: "pcs" },
  { name: "Caramel Syrup", unit: "pcs" },
  { name: "Van. Syrup", unit: "pcs" },
  { name: "Strawberry Syrup", unit: "pcs" },
  { name: "Hazelnut Syrup", unit: "pcs" },
  { name: "Watermelon Syrup", unit: "pcs" },
  { name: "Bluelagoon Syrup", unit: "pcs" },
  { name: "Peach Syrup", unit: "pcs" },
  { name: "Cherry Syrup", unit: "pcs" },
  { name: "Passion Fruit Syrup", unit: "pcs" },
  { name: "Hot Choco Powder", unit: "pcs" },
  { name: "Sugar Tube", unit: "pcs" },
  { name: "Cream Charger", unit: "pcs" },
  { name: "Astro", unit: "pcs" },
  { name: "Fruitloops", unit: "pcs" },
  { name: "Stream", unit: "pcs" },
  { name: "Dark Chips", unit: "kg" },
  { name: "White Chips", unit: "kg" },
  { name: "Milk Chips", unit: "kg" },
  { name: "Lotus Cup & Lid", unit: "pcs" },
  { name: "16oz Cup & Lid", unit: "pcs" },
  { name: "14oz Cup & Lid", unit: "pcs" },
  { name: "Coff. Cup 8oz & Lid", unit: "pcs" },
  { name: "Coff. Cup 12oz & Lid", unit: "pcs" },
  { name: "Fork", unit: "pcs" },
  { name: "Spoon", unit: "pcs" },
  { name: "Pr. Bag Large", unit: "pcs" },
  { name: "Pr. Plate Small", unit: "pcs" },
  { name: "Napkin", unit: "pcs" },
  { name: "Maxi Roll", unit: "pcs" },
  { name: "Gloves Large", unit: "pcs" },
  { name: "Gloves Medium", unit: "pcs" },
  { name: "2 Cup Holder", unit: "pcs" },
  { name: "4 Cup Holder", unit: "pcs" },
  { name: "Cash Roll", unit: "pcs" },
  { name: "Single Box", unit: "pcs" },
  { name: "1/2 Doz Box", unit: "pcs" },
  { name: "1 Doz Box", unit: "pcs" },
  { name: "Straw", unit: "pcs" },
  { name: "Orange", unit: "kg" },
  { name: "Lemon", unit: "kg" },
  { name: "Mint", unit: "pcs" },
  { name: "Garbage Bag", unit: "pcs" },
  { name: "Nutella", unit: "kg" },
  { name: "Credimax", unit: "pcs" },
  { name: "Eid Divider", unit: "pcs" },
  { name: "Mini Divider", unit: "pcs" },
  { name: "Box of 3", unit: "pcs" },
  { name: "Ice Cream Cup", unit: "pcs" },
  { name: "8 oz Lotus Cup", unit: "pcs" },
  { name: "Store Order Paper", unit: "pcs" },
  { name: "Clorex", unit: "pcs" },
];

// Seeds the paper items once (settings flag, so a manager who
// later deletes catalog items never sees them come back) and
// makes sure every branch — including a branch added later in
// Shop Settings — has its own quantity row (0 to start) for
// every catalog item. Runs on the first Stock / Daily Inventory
// load, never on punching, so the counter stays light.
async function ensureInventoryCatalog(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const seeded = await storedSetting(ctx, "inventoryCatalogSeeded");
  let catalog = await db
    .select()
    .from(schema.inventoryCatalog)
    .orderBy(asc(schema.inventoryCatalog.sort), asc(schema.inventoryCatalog.id));
  if (!seeded && catalog.length === 0) {
    if (INVENTORY_CATALOG_SEED.length > 0)
      await db.insert(schema.inventoryCatalog).values(
        INVENTORY_CATALOG_SEED.map((item, index) => ({
          name: item.name,
          unit: item.unit,
          sort: index + 1,
        })),
      );
    catalog = await db
      .select()
      .from(schema.inventoryCatalog)
      .orderBy(asc(schema.inventoryCatalog.sort), asc(schema.inventoryCatalog.id));
  }
  if (!seeded) await saveSetting(ctx, "inventoryCatalogSeeded", "1");
  if (catalog.length === 0) return;
  const branches = await loadBranches(ctx);
  const stockRows = await db.select().from(schema.stockItems);
  const have = new Set(
    stockRows.filter((r) => r.catalogId > 0).map((r) => `${r.branchCode}:${r.catalogId}`),
  );
  const missingStock = branches.flatMap((branch) =>
    catalog
      .filter((item) => !have.has(`${branch.code}:${item.id}`))
      .map((item) => ({
        name: item.name,
        branchCode: branch.code,
        quantityMilli: 0,
        unit: item.unit,
        lowLimitMilli: 0,
        catalogId: item.id,
        sort: item.sort,
      })),
  );
  if (missingStock.length > 0)
    await db.insert(schema.stockItems).values(missingStock);
}

// Store Stock (owner rule 2026-12-16): central store / godam
// quantity of the same catalog items, separate from branch
// Stock. Rows are created from the catalog at quantity 0 the
// first time Store Stock opens (and when the manager adds a new
// catalog item); name/unit/sort follow the catalog, and a
// catalog item the manager deleted leaves Store Stock too.
type StoreStockRow = typeof schema.storeStockItems.$inferSelect;
async function ensureStoreStock(ctx: Ctx): Promise<StoreStockRow[]> {
  await ensureInventoryCatalog(ctx);
  const db = ctx.db<typeof schema>();
  const catalog = await db
    .select()
    .from(schema.inventoryCatalog)
    .orderBy(asc(schema.inventoryCatalog.sort), asc(schema.inventoryCatalog.id));
  const rows = await db.select().from(schema.storeStockItems);
  const byCatalog = new Map(rows.map((r) => [r.catalogId, r]));
  const catalogIds = new Set(catalog.map((c) => c.id));
  for (const row of rows) {
    // Custom Store Stock rows (catalog_id 0, from a Purchase
    // Required new item) stay; only a deleted catalog item goes.
    if (row.catalogId !== 0 && !catalogIds.has(row.catalogId)) {
      await db
        .delete(schema.storeStockItems)
        .where(eq(schema.storeStockItems.id, row.id));
    }
  }
  for (const item of catalog) {
    const row = byCatalog.get(item.id);
    if (!row) {
      await db.insert(schema.storeStockItems).values({
        catalogId: item.id,
        name: item.name,
        unit: item.unit,
        quantityMilli: 0,
        quantityText: "",
        lowLimitMilli: 0,
        sort: item.sort,
      });
    } else if (
      row.name !== item.name ||
      row.unit !== item.unit ||
      row.sort !== item.sort
    ) {
      await db
        .update(schema.storeStockItems)
        .set({ name: item.name, unit: item.unit, sort: item.sort })
        .where(eq(schema.storeStockItems.id, row.id));
    }
  }
  return db
    .select()
    .from(schema.storeStockItems)
    .orderBy(asc(schema.storeStockItems.sort), asc(schema.storeStockItems.name));
}

const storeStockItemSchema = z.object({
  id: z.number(),
  catalogId: z.number(),
  name: z.string(),
  unit: z.enum(["pcs", "kg", "litre", "box"]),
  quantityMilli: z.number(),
  quantityText: z.string(),
  lowLimitMilli: z.number(),
  low: z.boolean(),
  out: z.boolean(),
  sort: z.number(),
});
function storeStockItemOut(row: StoreStockRow) {
  return {
    id: row.id,
    catalogId: row.catalogId,
    name: row.name,
    unit: row.unit,
    quantityMilli: row.quantityMilli,
    quantityText: row.quantityText.trim()
      ? row.quantityText
      : `${qtyMilliLabel(row.quantityMilli)} ${row.unit}`,
    lowLimitMilli: row.lowLimitMilli,
    low:
      row.quantityMilli > 0 &&
      row.lowLimitMilli > 0 &&
      row.quantityMilli <= row.lowLimitMilli,
    out: row.quantityMilli <= 0,
    sort: row.sort,
  };
}

const purchaseRequestSchema = z.object({
  id: z.number(),
  catalogId: z.number(),
  itemName: z.string(),
  unit: z.enum(["pcs", "kg", "litre", "box"]),
  quantityText: z.string(),
  quantityMilli: z.number(),
  supplierName: z.string(),
  status: z.enum(["pending", "ordered", "received"]),
  createdAt: z.string(),
  receivedAt: z.string().nullable(),
});
type PurchaseRequestRow = typeof schema.purchaseRequests.$inferSelect;
function purchaseRequestOut(row: PurchaseRequestRow) {
  return {
    id: row.id,
    catalogId: row.catalogId,
    itemName: row.itemName,
    unit: row.unit,
    quantityText: row.quantityText,
    quantityMilli: row.quantityMilli,
    supplierName: row.supplierName,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    receivedAt: row.receivedAt ? row.receivedAt.toISOString() : null,
  };
}

async function branchStockItems(
  ctx: Ctx,
  branchCode: string,
): Promise<StockRow[]> {
  const db = ctx.db<typeof schema>();
  return db
    .select()
    .from(schema.stockItems)
    .where(eq(schema.stockItems.branchCode, branchCode))
    .orderBy(asc(schema.stockItems.sort), asc(schema.stockItems.name));
}

async function findInventorySheet(
  ctx: Ctx,
  branchCode: string,
  date: string,
): Promise<InventorySheetRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.dailyInventorySheets)
    .where(
      and(
        eq(schema.dailyInventorySheets.branchCode, branchCode),
        eq(schema.dailyInventorySheets.invDate, date),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

async function inventorySheetLines(
  ctx: Ctx,
  sheetId: number,
): Promise<InventoryLineRow[]> {
  const db = ctx.db<typeof schema>();
  return db
    .select()
    .from(schema.dailyInventoryLines)
    .where(eq(schema.dailyInventoryLines.sheetId, sheetId))
    .orderBy(asc(schema.dailyInventoryLines.id));
}

// Opening for a fresh line: the closing of the latest submitted
// sheet before this day for the same stock item (kal ki closing
// khud aa jaye — exactly as it was written, e.g. "10 kg"); with
// no submitted sheet yet, the Stock quantity the manager set is
// the opening.
async function openingMapForItems(
  ctx: Ctx,
  branchCode: string,
  date: string,
  items: StockRow[],
): Promise<Map<number, { milli: number; text: string }>> {
  const db = ctx.db<typeof schema>();
  const out = new Map<number, { milli: number; text: string }>();
  // Smooth fix 2026-12-17: openings for the whole sheet come
  // from two reads (prior submitted sheets + their lines),
  // never one query round per item — a fresh sheet used to run
  // 71 items x prior-sheet queries in a row, times 12 branches
  // on the report, and the screen sat on Loading.
  const prior = await db
    .select({ id: schema.dailyInventorySheets.id })
    .from(schema.dailyInventorySheets)
    .where(
      and(
        eq(schema.dailyInventorySheets.branchCode, branchCode),
        eq(schema.dailyInventorySheets.status, "submitted"),
        lt(schema.dailyInventorySheets.invDate, date),
      ),
    )
    .orderBy(desc(schema.dailyInventorySheets.invDate));
  if (prior.length > 0) {
    const lines = await db
      .select()
      .from(schema.dailyInventoryLines)
      .where(
        inArray(
          schema.dailyInventoryLines.sheetId,
          prior.map((sheet) => sheet.id),
        ),
      );
    const linesBySheet = new Map<number, typeof lines>();
    for (const line of lines) {
      const list = linesBySheet.get(line.sheetId) ?? [];
      list.push(line);
      linesBySheet.set(line.sheetId, list);
    }
    // Newest submitted sheet first: its closing wins per item.
    for (const sheet of prior) {
      for (const line of linesBySheet.get(sheet.id) ?? []) {
        if (out.has(line.stockItemId)) continue;
        if (line.closingText.trim() || line.closingMilli !== null) {
          const milli = line.closingMilli ?? 0;
          out.set(line.stockItemId, {
            milli,
            text: line.closingText.trim()
              ? line.closingText
              : qtyMilliLabel(milli),
          });
        }
      }
    }
  }
  for (const item of items) {
    if (!out.has(item.id)) {
      out.set(item.id, {
        milli: item.quantityMilli,
        text: qtyMilliLabel(item.quantityMilli),
      });
    }
  }
  return out;
}

async function openingForItem(
  ctx: Ctx,
  branchCode: string,
  date: string,
  item: StockRow,
): Promise<{ milli: number; text: string }> {
  const map = await openingMapForItems(ctx, branchCode, date, [item]);
  return (
    map.get(item.id) ?? {
      milli: item.quantityMilli,
      text: qtyMilliLabel(item.quantityMilli),
    }
  );
}

// The sheet as every screen reads it. Lines saved on the sheet
// keep their counted figures; a Stock item the manager added
// after the sheet started joins with its opening worked out, so
// nothing the manager added is missed from the counting. A line
// whose stock item was deleted stays on an old sheet as counted.
// Received Inventory confirms for a date (one branch, or every
// branch when branchCode is empty), newest first. Shown as their
// own form with branch, date and time, separate from the
// Inventory Required paper form.
async function listReceivedOrders(
  ctx: Ctx,
  date: string,
  branchCode = "",
): Promise<ReceivedOrder[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.inventoryReceipts)
    .where(
      branchCode
        ? and(
            eq(schema.inventoryReceipts.receiptDate, date),
            eq(schema.inventoryReceipts.branchCode, branchCode),
          )
        : eq(schema.inventoryReceipts.receiptDate, date),
    )
    .orderBy(desc(schema.inventoryReceipts.id));
  const branches = await loadBranches(ctx);
  const nameByCode = new Map(branches.map((b) => [b.code, b.name]));
  return rows.map((row) => {
    let items: ReceivedOrder["items"] = [];
    try {
      const parsed: unknown = JSON.parse(row.items);
      if (Array.isArray(parsed)) {
        items = parsed
          .filter(
            (i): i is Record<string, unknown> =>
              !!i &&
              typeof i === "object" &&
              typeof (i as { itemName?: unknown }).itemName === "string",
          )
          .map((i) => {
            const receivedMilli =
              typeof i.receivedMilli === "number" ? i.receivedMilli : 0;
            const unit =
              i.unit === "kg" || i.unit === "litre" || i.unit === "box"
                ? i.unit
                : "pcs";
            return {
              stockItemId:
                typeof i.stockItemId === "number" ? i.stockItemId : 0,
              itemName: String(i.itemName),
              unit,
              receivedMilli,
              receivedText:
                typeof i.receivedText === "string" && i.receivedText.trim()
                  ? i.receivedText
                  : qtyMilliLabel(receivedMilli),
            };
          });
      }
    } catch {
      items = [];
    }
    return {
      id: row.id,
      branchCode: row.branchCode,
      branchName: nameByCode.get(row.branchCode) ?? row.branchCode,
      date: row.receiptDate,
      createdAt: row.createdAt.toISOString(),
      items,
    };
  });
}

// Send Inventory records (owner rule 2026-12-17), newest first:
// one date (Store Keeper history), one branch, and/or one status
// (the branch sheet asks for its still-"sent" sends, any date,
// so yesterday's unconfirmed saaman still shows to confirm).
async function listSentInventory(
  ctx: Ctx,
  opts: { date?: string; branchCode?: string; status?: "sent" | "received" },
): Promise<SentInventory[]> {
  const db = ctx.db<typeof schema>();
  const conditions = [
    ...(opts.date ? [eq(schema.sentInventory.sendDate, opts.date)] : []),
    ...(opts.branchCode
      ? [eq(schema.sentInventory.branchCode, opts.branchCode)]
      : []),
    ...(opts.status ? [eq(schema.sentInventory.status, opts.status)] : []),
  ];
  const rows = await db
    .select()
    .from(schema.sentInventory)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(schema.sentInventory.id));
  const branches = await loadBranches(ctx);
  const nameByCode = new Map(branches.map((b) => [b.code, b.name]));
  return rows.map((row) => {
    let items: SentInventory["items"] = [];
    try {
      const parsed: unknown = JSON.parse(row.items);
      if (Array.isArray(parsed)) {
        items = parsed
          .filter(
            (i): i is Record<string, unknown> =>
              !!i &&
              typeof i === "object" &&
              typeof (i as { itemName?: unknown }).itemName === "string",
          )
          .map((i) => {
            const quantityMilli =
              typeof i.quantityMilli === "number" ? i.quantityMilli : 0;
            const unit =
              i.unit === "kg" || i.unit === "litre" || i.unit === "box"
                ? i.unit
                : "pcs";
            return {
              storeStockItemId:
                typeof i.storeStockItemId === "number"
                  ? i.storeStockItemId
                  : 0,
              catalogId: typeof i.catalogId === "number" ? i.catalogId : 0,
              itemName: String(i.itemName),
              unit,
              quantityMilli,
              quantityText:
                typeof i.quantityText === "string" && i.quantityText.trim()
                  ? i.quantityText
                  : qtyMilliLabel(quantityMilli),
            };
          });
      }
    } catch {
      items = [];
    }
    return {
      id: row.id,
      branchCode: row.branchCode,
      branchName: nameByCode.get(row.branchCode) ?? row.branchCode,
      date: row.sendDate,
      createdAt: row.createdAt.toISOString(),
      status: row.status,
      receivedAt: row.receivedAt ? row.receivedAt.toISOString() : null,
      items,
    };
  });
}

// Quantity texts of a saved line, exactly as written; a row saved
// before quantity text existed (empty text) falls back to its
// milli number.
function savedLineTexts(saved: InventoryLineRow): {
  openingText: string;
  receivedText: string;
  closingText: string;
  requiredText: string;
} {
  return {
    openingText: saved.openingText.trim()
      ? saved.openingText
      : qtyMilliLabel(saved.openingMilli),
    receivedText: saved.receivedText.trim()
      ? saved.receivedText
      : saved.receivedMilli > 0
        ? qtyMilliLabel(saved.receivedMilli)
        : "",
    closingText: saved.closingText.trim()
      ? saved.closingText
      : saved.closingMilli === null
        ? ""
        : qtyMilliLabel(saved.closingMilli),
    requiredText: saved.requiredText.trim()
      ? saved.requiredText
      : saved.requiredMilli > 0
        ? qtyMilliLabel(saved.requiredMilli)
        : "",
  };
}

// Used = Opening + Received - REMAINING, only when every written
// quantity is a plain number (empty Received counts as 0). A
// quantity written with a unit ("10 kg") gives a dash, never a
// blocked form.
function usedFromTexts(
  openingText: string,
  receivedText: string,
  closingText: string,
): number | null {
  const opening = pureQuantityMilli(openingText);
  const received = receivedText.trim()
    ? pureQuantityMilli(receivedText)
    : 0;
  const closing = pureQuantityMilli(closingText);
  if (opening === null || received === null || closing === null) return null;
  return opening + received - closing;
}

async function buildInventorySheet(
  ctx: Ctx,
  branch: Branch,
  date: string,
  // Report / Store forms ensure the catalog once, then build
  // every branch sheet at the same time (smooth fix).
  catalogReady = false,
): Promise<InventorySheet> {
  if (!catalogReady) await ensureInventoryCatalog(ctx);
  const items = await branchStockItems(ctx, branch.code);
  const sheet = await findInventorySheet(ctx, branch.code, date);
  const savedLines = sheet ? await inventorySheetLines(ctx, sheet.id) : [];
  const savedByItem = new Map(savedLines.map((l) => [l.stockItemId, l]));
  const openings = items.some((item) => !savedByItem.has(item.id))
    ? await openingMapForItems(ctx, branch.code, date, items)
    : new Map<number, { milli: number; text: string }>();
  const lines: InventorySheet["lines"] = [];
  for (const item of items) {
    const saved = savedByItem.get(item.id);
    const opening = saved
      ? { milli: saved.openingMilli, text: savedLineTexts(saved).openingText }
      : (openings.get(item.id) ?? {
          milli: item.quantityMilli,
          text: qtyMilliLabel(item.quantityMilli),
        });
    const texts = saved
      ? savedLineTexts(saved)
      : {
          openingText: opening.text,
          receivedText: "",
          closingText: "",
          requiredText: "",
        };
    const closingMilli = saved?.closingMilli ?? null;
    lines.push({
      stockItemId: item.id,
      itemName: item.name,
      unit: item.unit,
      openingMilli: opening.milli,
      receivedMilli: saved?.receivedMilli ?? 0,
      closingMilli,
      requiredMilli: saved?.requiredMilli ?? 0,
      ...texts,
      usedMilli: usedFromTexts(
        texts.openingText,
        texts.receivedText,
        texts.closingText,
      ),
      low:
        item.lowLimitMilli > 0 &&
        (texts.closingText.trim()
          ? (closingMilli ?? 0)
          : item.quantityMilli) <= item.lowLimitMilli,
      sort: item.sort,
    });
    savedByItem.delete(item.id);
  }
  for (const saved of savedByItem.values()) {
    const texts = savedLineTexts(saved);
    lines.push({
      stockItemId: saved.stockItemId,
      itemName: saved.itemName,
      unit: saved.unit,
      openingMilli: saved.openingMilli,
      receivedMilli: saved.receivedMilli,
      closingMilli: saved.closingMilli,
      requiredMilli: saved.requiredMilli,
      ...texts,
      usedMilli: usedFromTexts(
        texts.openingText,
        texts.receivedText,
        texts.closingText,
      ),
      low: false,
      sort: 999,
    });
  }
  return {
    sheetId: sheet?.id ?? 0,
    branchCode: branch.code,
    branchName: branch.name,
    date,
    status: sheet ? sheet.status : "not_started",
    submittedBy: sheet?.submittedBy ?? "",
    submittedAt: sheet?.submittedAt ? sheet.submittedAt.toISOString() : null,
    editedAt: sheet?.editedAt ? sheet.editedAt.toISOString() : null,
    editCount: sheet?.editCount ?? 0,
    itemCount: items.length,
    lowCount: lines.filter((l) => l.low).length,
    lines,
    receivedOrders: await listReceivedOrders(ctx, date, branch.code),
    sentInventory: await listSentInventory(ctx, {
      branchCode: branch.code,
      status: "sent",
    }),
  };
}

// One Received Inventory confirm, saved the same way however it
// came: the branch worker ticking/writing what arrived, or
// confirming a Store Keeper Send Inventory in Received
// Inventory. Saves the Received form (branch, date, time —
// Store Keeper and Owner/Manager see it), adds the quantity to
// branch Stock, and joins today's sheet Received so Opening +
// Received - REMAINING (Used) stays right at night. A sheet
// already sent/locked stays exactly as sent — the receipt
// record and the Stock update carry that arrival.
async function saveReceivedConfirm(
  ctx: Ctx,
  branch: Branch,
  entries: { item: StockRow; receivedText: string; receivedMilli: number }[],
  at: Date = new Date(),
): Promise<void> {
  const today = bahrainDayKey(at);
  const db = ctx.db<typeof schema>();
  const receiptItems: ReceivedOrder["items"] = entries.map(
    ({ item, receivedText, receivedMilli }) => ({
      stockItemId: item.id,
      itemName: item.name,
      unit: item.unit,
      receivedMilli,
      receivedText,
    }),
  );
  await db.insert(schema.inventoryReceipts).values({
    branchCode: branch.code,
    receiptDate: today,
    items: JSON.stringify(receiptItems),
    createdAt: at,
  });
  for (const { item, receivedMilli } of entries) {
    // Poora check v289 band: ginti database ke andar
    // badhti hai — do jagah se ek saath samaan aaye to
    // dono ginti judti hai, ek doosri ko kaatti nahi.
    await db
      .update(schema.stockItems)
      .set({
        quantityMilli: sql`quantity_milli + ${receivedMilli}`,
        updatedAt: new Date(),
      })
      .where(eq(schema.stockItems.id, item.id));
  }
  let sheet = await findInventorySheet(ctx, branch.code, today);
  if (!sheet) {
    const inserted = await db
      .insert(schema.dailyInventorySheets)
      .values({ branchCode: branch.code, invDate: today, status: "draft" })
      .returning();
    sheet = inserted[0] ?? null;
  }
  if (sheet && sheet.status !== "submitted") {
    const lines = await inventorySheetLines(ctx, sheet.id);
    const lineByItem = new Map(lines.map((l) => [l.stockItemId, l]));
    for (const { item, receivedText } of entries) {
      const line = lineByItem.get(item.id);
      if (line) {
        const written = savedLineTexts(line).receivedText.trim();
        const combined = written
          ? `${written} + ${receivedText}`
          : receivedText;
        await db
          .update(schema.dailyInventoryLines)
          .set({
            receivedText: combined,
            receivedMilli: receivedMilliFromText(combined),
          })
          .where(eq(schema.dailyInventoryLines.id, line.id));
      } else {
        const opening = await openingForItem(ctx, branch.code, today, item);
        await db.insert(schema.dailyInventoryLines).values({
          sheetId: sheet.id,
          stockItemId: item.id,
          itemName: item.name,
          unit: item.unit,
          openingMilli: opening.milli,
          openingText: opening.text,
          receivedMilli: receivedMilliFromText(receivedText),
          receivedText,
          closingMilli: null,
        });
      }
    }
    await db
      .update(schema.dailyInventorySheets)
      .set({ updatedAt: new Date() })
      .where(eq(schema.dailyInventorySheets.id, sheet.id));
  }
}

// Saves the counting on the one branch+day sheet. Draft keeps it
// editable; submit locks it and sets every Stock quantity to the
// closing count. A submitted sheet refuses every save except the
// manager's own edit after reopening (managerEdit), so branch and
// Store Keeper can never change a locked sheet. Every current
// Stock item must be on the sheet, and submit needs a closing
// count for each — a counted zero is fine, blank is not.
async function saveInventorySheet(
  ctx: Ctx,
  branch: Branch,
  date: string,
  inputs: InventoryLineInput[],
  mode: "draft" | "submit",
  submittedBy: "branch" | "store" | "manager",
  managerEdit = false,
  // Queued offline entry syncing late (clientCreatedAt stamped
  // at replay): a sheet already sent is the finished work, so
  // the entry clears as synced with the sent sheet instead of
  // staying pending forever behind the lock.
  replay = false,
  // Branch Edit of its own submitted sheet (owner order
  // 2026-12-18): only the branch action passes this, for its
  // own branch (session + PIN already checked there). The same
  // sheet is updated in place — never a duplicate form — and
  // edited_at / edit_count move only when a quantity really
  // changed, so the Store Keeper / Manager edit notification
  // fires once per real edit and never on a no-change save or
  // a lost-answer sync replay.
  branchEdit = false,
): Promise<InventorySheet> {
  const db = ctx.db<typeof schema>();
  await ensureInventoryCatalog(ctx);
  const items = await branchStockItems(ctx, branch.code);
  if (items.length === 0) {
    throw new Error(
      "No stock items for this branch yet. Ask the manager to add items in Stock first.",
    );
  }
  const existing = await findInventorySheet(ctx, branch.code, date);
  const editingSubmitted =
    existing?.status === "submitted" && branchEdit && !managerEdit;
  if (existing?.status === "submitted" && !managerEdit && !branchEdit) {
    if (replay) return buildInventorySheet(ctx, branch, date, true);
    throw new Error(
      "Today's Daily Inventory is already sent. Press Edit on the sent form to change it.",
    );
  }
  if (editingSubmitted && mode !== "submit") {
    throw new Error("Press Save Edit to save the edited inventory form.");
  }
  if (editingSubmitted && existing) {
    // No quantity changed: nothing saves, no edit notification.
    const savedBefore = await inventorySheetLines(ctx, existing.id);
    const savedById = new Map(savedBefore.map((l) => [l.stockItemId, l]));
    const changed = inputs.some((input) => {
      const saved = savedById.get(input.stockItemId);
      if (!saved) return true;
      const texts = savedLineTexts(saved);
      return (
        input.receivedText.trim() !== texts.receivedText.trim() ||
        input.closingText.trim() !== texts.closingText.trim() ||
        input.requiredText.trim() !== texts.requiredText.trim()
      );
    });
    if (!changed) return buildInventorySheet(ctx, branch, date, true);
  }
  const byItem = new Map(inputs.map((l) => [l.stockItemId, l]));
  for (const item of items) {
    const input = byItem.get(item.id);
    if (!input) {
      throw new Error(
        `Count every item first — ${item.name} is missing from the sheet.`,
      );
    }
    if (mode === "submit" && !input.closingText.trim()) {
      throw new Error(
        `Write the REMAINING stock for ${item.name} before submitting (0 if finished).`,
      );
    }
  }
  let sheet = existing;
  if (!sheet) {
    const inserted = await db
      .insert(schema.dailyInventorySheets)
      .values({ branchCode: branch.code, invDate: date, status: "draft" })
      .returning();
    sheet = inserted[0] ?? null;
    if (!sheet) throw new Error("Daily Inventory could not be saved. Try again.");
  }
  const savedLines = await inventorySheetLines(ctx, sheet.id);
  const savedByItem = new Map(savedLines.map((l) => [l.stockItemId, l]));
  // Openings for every unsaved item in two reads, not per item.
  const openings = items.some((item) => !savedByItem.has(item.id))
    ? await openingMapForItems(ctx, branch.code, date, items)
    : new Map<number, { milli: number; text: string }>();
  for (const item of items) {
    const input = byItem.get(item.id);
    if (!input) continue;
    const saved = savedByItem.get(item.id);
    // Opening is worked out by itself and frozen on the sheet;
    // only the manager's edit may correct it.
    const opening =
      managerEdit && input.openingText !== undefined
        ? {
            text: input.openingText.trim() || "0",
            milli: leadingQuantityMilli(input.openingText) ?? 0,
          }
        : saved
          ? {
              milli: saved.openingMilli,
              text: savedLineTexts(saved).openingText,
            }
          : (openings.get(item.id) ?? {
              milli: item.quantityMilli,
              text: qtyMilliLabel(item.quantityMilli),
            });
    const receivedText = input.receivedText.trim();
    const closingText = input.closingText.trim();
    const requiredText = input.requiredText.trim();
    const closingLeading = closingText
      ? leadingQuantityMilli(closingText)
      : null;
    const values = {
      sheetId: sheet.id,
      stockItemId: item.id,
      itemName: item.name,
      unit: item.unit,
      openingMilli: opening.milli,
      openingText: opening.text,
      receivedMilli: receivedMilliFromText(receivedText),
      receivedText,
      // A written REMAINING always counts as counted, even with a
      // unit ("10 kg") or no leading number; blank stays null.
      closingMilli: closingText ? (closingLeading ?? 0) : null,
      closingText,
      requiredMilli: leadingQuantityMilli(requiredText) ?? 0,
      requiredText,
    };
    if (saved) {
      await db
        .update(schema.dailyInventoryLines)
        .set(values)
        .where(eq(schema.dailyInventoryLines.id, saved.id));
    } else {
      await db.insert(schema.dailyInventoryLines).values(values);
    }
    if (mode === "submit" && closingLeading !== null) {
      await db
        .update(schema.stockItems)
        .set({ quantityMilli: closingLeading, updatedAt: new Date() })
        .where(eq(schema.stockItems.id, item.id));
    }
  }
  await db
    .update(schema.dailyInventorySheets)
    .set(
      editingSubmitted && existing
        ? {
            // Same sent form, edited: original send time/by stay,
            // edit time + count move for the bell notification.
            status: "submitted" as const,
            submittedBy: existing.submittedBy || submittedBy,
            submittedAt: existing.submittedAt ?? new Date(),
            editedAt: new Date(),
            editCount: existing.editCount + 1,
            updatedAt: new Date(),
          }
        : {
            status: mode === "submit" ? ("submitted" as const) : ("draft" as const),
            submittedBy: mode === "submit" ? submittedBy : "",
            submittedAt: mode === "submit" ? new Date() : null,
            editedAt: null,
            editCount: 0,
            updatedAt: new Date(),
          },
    )
    .where(eq(schema.dailyInventorySheets.id, sheet.id));
  ctx.invalidateQueries();
  return buildInventorySheet(ctx, branch, date);
}

// Per-action manager codes (owner rule 2026-12-16): the manager's
// own account dashboard (My Account inside the Owner/Manager
// section) lets the manager choose a separate code for each
// approval — Void Bill, Running Order Cancel and Cash Out
// short/over each get their own code, chosen by the manager.
// (Shop Logout Code default OFF: worker logs out direct; manager ON kare to branch Logout code maangta hai — My Account > Shop Logout Code.)
// A
// chosen code is stored hashed (settings key managerCode:<kind>)
// and from then on it is the code that approves that action in
// the Manager section. Until the manager chooses one for an
// action, the manager password (demo lofty-manager until the real
// one is created) or manager code 2007 approves it, exactly as
// before — so nothing breaks before the codes are chosen. The
// manager can clear a chosen code in My Account to go back to
// the manager password / 2007 for that action. Changing or
// clearing a code needs the current manager password, so only
// the owner/manager can set the codes.
type ApprovalKind = "void" | "cancel" | "cashout";

// Cancel reason options (owner order 2026-12-18, reference
// photo): exactly these four, only where manager permission
// is needed — Void Bill and Cash Out short/over. The worker
// selects one at the branch before the approval request is
// sent; without a selection nothing is sent. Never on
// Running Order Cancel.
const APPROVAL_REASON_OPTIONS = [
  "Guest Care",
  "Guest Request",
  "Manager Decision",
  "IR",
] as const;
const isApprovalReasonOption = (value: string): boolean =>
  (APPROVAL_REASON_OPTIONS as readonly string[]).includes(value);
const reasonOptionField = z
  .string()
  .trim()
  .max(30)
  .default("");

// Branch presence (owner order 2026-12-18): branch device
// heartbeat every 20s while logged in; no heartbeat for 60s
// = offline (short flicker debounce). One presence row per
// branch, so refresh / tabs / retries never duplicate the
// Owner/Manager offline / back-online bell notifications.
const BRANCH_OFFLINE_AFTER_MS = 60_000;
type BranchPresenceRow = typeof schema.branchPresence.$inferSelect;
function presenceStatus(
  row: BranchPresenceRow | undefined,
  now: Date,
): { status: "online" | "offline" | "logout" | "unknown"; offlineSince: Date | null } {
  if (!row) return { status: "unknown", offlineSince: null };
  if (row.state === "logout") return { status: "logout", offlineSince: null };
  const silentMs = now.getTime() - row.lastSeenAt.getTime();
  if (silentMs > BRANCH_OFFLINE_AFTER_MS) {
    return {
      status: "offline",
      offlineSince: new Date(row.lastSeenAt.getTime() + BRANCH_OFFLINE_AFTER_MS),
    };
  }
  return { status: "online", offlineSince: null };
}

// Every branch has a presence row (bug fix 2026-12-18: only
// 3 of 12 existed, the manager view showed unknown for the
// rest). Missing rows start as clean "logout" with last-seen
// epoch 0 (never seen — no time is shown for it, and no
// offline notification is built from it). The migration seeds
// the 12 known branches; this covers a branch the manager
// adds later, the first time the manager view reads presence.
async function ensureBranchPresence(
  ctx: Ctx,
  branches: Branch[],
): Promise<BranchPresenceRow[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db.select().from(schema.branchPresence);
  const have = new Set(rows.map((r) => r.branchCode));
  const missing = branches.filter((b) => !have.has(b.code));
  for (const branch of missing) {
    const values = {
      branchCode: branch.code,
      state: "logout" as const,
      lastSeenAt: new Date(0),
      lastOfflineAt: null,
      lastOnlineAt: null,
      updatedAt: new Date(0),
    };
    await db
      .insert(schema.branchPresence)
      .values(values)
      .onConflictDoNothing();
    rows.push(values);
  }
  return rows;
}
const APPROVAL_KIND_LABELS: Record<ApprovalKind, string> = {
  void: "Void Bill",
  cancel: "Running Order Cancel",
  cashout: "Cash Out",
};

async function storedApprovalCodeHash(
  ctx: Ctx,
  kind: ApprovalKind,
): Promise<string | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.settings)
    .where(eq(schema.settings.key, `managerCode:${kind}`))
    .limit(1);
  return rows[0]?.value ?? null;
}

async function checkApprovalCode(
  ctx: Ctx,
  kind: ApprovalKind,
  code: string,
): Promise<boolean> {
  if (!code) return false;
  const stored = await storedApprovalCodeHash(ctx, kind);
  if (stored) {
    const given = await sha256(`lofty-pos:manager-code:${kind}:${code}`);
    return given === stored;
  }
  return (await checkManagerCode(ctx, code)) || (await checkManagerPassword(ctx, code));
}

// Approval-code attempt limit (bug fix 2026-12-18): wrong
// Void Bill / Running Order Cancel / Cash Out codes — in the
// Manager section and on the direct-code paths — count like
// wrong logins: 5 wrong locks that code for that branch for
// 15 minutes, even the correct code is refused while locked,
// and a correct code clears the counter. Counters live in
// login_attempts under approval:<kind>:<branch> keys.
const APPROVAL_MAX_FAILURES = 5;
const APPROVAL_LOCK_MINUTES = 15;

function approvalAttemptKey(kind: string, branchCode: string): string {
  return `approval:${kind}:${branchCode}`;
}

async function approvalLockRemainingMs(
  ctx: Ctx,
  kind: string,
  branchCode: string,
): Promise<number> {
  return loginLockRemainingMs(ctx, approvalAttemptKey(kind, branchCode));
}

function approvalLockedMessage(label: string, remainingMs: number): string {
  const minutes = Math.max(1, Math.ceil(remainingMs / 60000));
  return `Too many wrong ${label} code attempts. The code is locked for security — try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}

async function requireApprovalNotLocked(
  ctx: Ctx,
  kind: string,
  branchCode: string,
  label: string,
): Promise<void> {
  const remaining = await approvalLockRemainingMs(ctx, kind, branchCode);
  if (remaining > 0) throw new Error(approvalLockedMessage(label, remaining));
}

// One wrong approval code: counter +1, audit event, lock at
// the limit. Returns the lock time left (0 = not locked yet)
// and how many tries remain before the lock.
async function recordApprovalFailure(
  ctx: Ctx,
  args: { kind: string; branchCode: string; branchName: string; label: string },
): Promise<{ lockMs: number; triesLeft: number }> {
  const key = approvalAttemptKey(args.kind, args.branchCode);
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.loginAttempts)
    .where(eq(schema.loginAttempts.attemptKey, key))
    .limit(1);
  const now = new Date();
  const failures = (rows[0]?.failures ?? 0) + 1;
  const locksNow = failures >= APPROVAL_MAX_FAILURES;
  const lockedUntil = locksNow
    ? new Date(now.getTime() + APPROVAL_LOCK_MINUTES * 60000)
    : (rows[0]?.lockedUntil ?? null);
  const values = {
    attemptKey: key,
    failures: locksNow ? 0 : failures,
    lockedUntil,
    lastFailedAt: now,
    updatedAt: now,
  };
  await db
    .insert(schema.loginAttempts)
    .values(values)
    .onConflictDoUpdate({ target: schema.loginAttempts.attemptKey, set: values });
  await logSecurityEvent(ctx, {
    kind: "approval_code_failed",
    role: "branch",
    branchCode: args.branchCode,
    title: `Wrong ${args.label} code — Lofty ${args.branchName} Branch`,
    detail: locksNow
      ? `${APPROVAL_MAX_FAILURES} wrong attempts — ${args.label} code locked for ${APPROVAL_LOCK_MINUTES} minutes.`
      : `Wrong code attempt ${failures} of ${APPROVAL_MAX_FAILURES}.`,
  });
  return {
    lockMs: locksNow ? APPROVAL_LOCK_MINUTES * 60000 : 0,
    triesLeft: Math.max(0, APPROVAL_MAX_FAILURES - failures),
  };
}

async function clearApprovalFailures(
  ctx: Ctx,
  kind: string,
  branchCode: string,
): Promise<void> {
  const db = ctx.db<typeof schema>();
  await db
    .delete(schema.loginAttempts)
    .where(
      eq(
        schema.loginAttempts.attemptKey,
        approvalAttemptKey(kind, branchCode),
      ),
    );
}

// Management Morning/Night sales have NO lock and NO code
// (owner correction 2026-12-19): the old Night Shift sales
// password / Unlock Night Shift system is removed whole.
// Morning and Night codes apply only in branches (Cash In /
// punching); Owner/Manager only changes them in My Account.

// Direct-code check with the attempt limit, for the paths
// where a code is given straight to void / cancel / Cash Out
// (no approval request). An empty code is "no code given",
// not a wrong attempt. Throws the locked message while
// locked; returns true only for the correct code.
async function checkApprovalCodeLimited(
  ctx: Ctx,
  kind: ApprovalKind,
  branch: Branch,
  code: string,
  notDone: string,
): Promise<boolean> {
  if (!code) return false;
  await requireApprovalNotLocked(
    ctx,
    kind,
    branch.code,
    APPROVAL_KIND_LABELS[kind],
  );
  const ok =
    (await checkApprovalCode(ctx, kind, code)) ||
    (await checkManagerPassword(ctx, code));
  if (ok) {
    await clearApprovalFailures(ctx, kind, branch.code);
    return true;
  }
  const { lockMs, triesLeft } = await recordApprovalFailure(ctx, {
    kind,
    branchCode: branch.code,
    branchName: branch.name,
    label: APPROVAL_KIND_LABELS[kind],
  });
  if (lockMs > 0)
    throw new Error(
      approvalLockedMessage(APPROVAL_KIND_LABELS[kind], lockMs),
    );
  throw new Error(
    `${APPROVAL_KIND_LABELS[kind]} code is wrong. ${notDone} ${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left before the code locks for ${APPROVAL_LOCK_MINUTES} minutes.`,
  );
}

// Remote manager approval: worker presses Void Bill (paid bill) or
// Cancel on a Running Order (open, unpaid) at the branch, the
// request appears in the manager's separate Owner/Manager section
// (manager can be at home), and the manager types the manager code
// there. While typing, only the character count is stored, so the
// branch screen shows the code being written live as masked dots
// (••••) — the code itself never reaches or shows on the branch
// screen. A correct code approves the request and the branch
// cancel reason options open; voiding/cancelling with the written
// reason consumes the approval. Void / Cancel requests die
// after 15 minutes; Cash Out short/over requests never
// expire (owner order 2026-12-21: manager haan kar de to
// khabar aur Cash Out bill data gayab na ho — pehle 15
// minute baad approved request bhi expired ho jata tha,
// khabar bhi gayab aur Cash Out Bills mein data bhi nahi;
// bill tab banta hai jab branch Finish Cash Out dabaye,
// is liye intezaar wala / manager-approved Cash Out waqt
// guzarne par bhi rehta hai).
// The bill row's status says which kind it is: paid = void,
// open = running-order cancel.
// Cash Out short/over (owner rule 2026-12-16) uses the same
// request: if the counted drawer cash is SHORT or OVER against
// the expected cash, Cash Out cannot save until the manager
// approves with the same code in the Manager section. The
// approval is tied to the exact counted / expected / difference
// figures. An exact Cash Out (difference 0) needs no code, and
// nothing extra is written on the Cash Out receipt.
// Reason / Incident Report (owner rule 2026-12-16, corrected
// same day): the BRANCH worker writes it on the branch Cash Out
// sheet (amount big and clear, reason box required, ABC keyboard
// below) and only then sends the request to the manager. The
// manager side has NO reason box and NO ABC keyboard: on
// Owner/Manager login the pending Cash Out request opens direct
// in front of the manager (Cash Out requests list first) showing
// branch, amount and the branch's written reason read-only, and
// the manager only enters the Cash Out code to Approve or
// Refuse. No branch reason, no approval, server-enforced. The
// reason saves on the approval (manager_reason column, kept name)
// and is copied onto the saved Cash Out record
// (cash_summaries.manager_reason, outside the receipt snapshot),
// shown in the Manager dashboard Cash Out detail with branch,
// short/over amount and date/time. It never appears on the
// branch Cash Out summary receipt, print or download. A pending
// request created before this correction with no reason is not
// trapped: reopening Cash Out at the branch shows the reason box
// there and sending completes that same request.
const VOID_APPROVAL_TTL_MS = 15 * 60 * 1000;
type VoidApprovalRow = typeof schema.voidApprovals.$inferSelect;

async function loadVoidApproval(
  ctx: Ctx,
  id: number,
): Promise<VoidApprovalRow | null> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.voidApprovals)
    .where(eq(schema.voidApprovals.id, id))
    .limit(1);
  const row = rows[0] ?? null;
  if (
    row &&
    row.kind !== "cashout" &&
    (row.status === "pending" || row.status === "approved") &&
    Date.now() - row.createdAt.getTime() > VOID_APPROVAL_TTL_MS
  ) {
    await db
      .update(schema.voidApprovals)
      .set({ status: "expired", dotCount: 0, updatedAt: new Date() })
      .where(eq(schema.voidApprovals.id, id));
    return { ...row, status: "expired", dotCount: 0 };
  }
  return row;
}

// Bahrain cash denominations, biggest first, in fils:
// BD 20, 10, 5, 1, then 500, 100, 50, 25, 10 and 5 fils coins.
const DENOMINATIONS_FILS = [
  20000, 10000, 5000, 1000, 500, 100, 50, 25, 10, 5,
] as const;

const denominationSchema = z.object({
  denomFils: z.number().int().positive(),
  qty: z.number().int().min(0).max(9999),
});
type Denomination = z.infer<typeof denominationSchema>;

// Only real denominations count, one row each, biggest first; the total
// is always worked out here, never trusted from the screen.
function cleanDenominations(rows: Denomination[]): Denomination[] {
  const byDenom = new Map<number, number>();
  for (const row of rows) {
    if (!(DENOMINATIONS_FILS as readonly number[]).includes(row.denomFils)) {
      throw new Error("That cash denomination is not a Bahrain note or coin.");
    }
    byDenom.set(row.denomFils, (byDenom.get(row.denomFils) ?? 0) + row.qty);
  }
  return DENOMINATIONS_FILS.filter((d) => (byDenom.get(d) ?? 0) > 0).map(
    (d) => ({ denomFils: d, qty: byDenom.get(d) ?? 0 }),
  );
}
function denominationsTotalFils(rows: Denomination[]): number {
  return rows.reduce((sum, r) => sum + r.denomFils * r.qty, 0);
}
function parseDenominations(raw: string): Denomination[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is Denomination =>
        typeof r === "object" &&
        r !== null &&
        typeof (r as Denomination).denomFils === "number" &&
        typeof (r as Denomination).qty === "number",
    );
  } catch {
    return [];
  }
}

// Every payment way the till takes, in the order the branch Cash Out
// receipt (Station Sales Report) prints its Sales Breakdown: Card,
// Cash, Jahez, Keeta, Talabat first, exactly as the branch receipt
// shows them, then the rest. Only payment ways with a punched bill
// today are shown — an empty way (Jahez, Other, … with 0 bills) never
// appears. A payment outside this list still gets its own row.
const SUMMARY_PAYMENTS = [
  "Card",
  "Cash",
  "Jahez",
  "Keeta",
  "Talabat",
  "BenefitPay",
  "Apple Pay",
  "On Account",
  "Other",
] as const;

const summaryBillLineSchema = z.object({
  billNo: z.number(),
  orderType: z.string(),
  payment: z.string(),
  // Split parts of a void/cancelled bill; default keeps Cash Out
  // snapshots saved before splits readable.
  splits: z.array(paymentSplitSchema).default([]),
  totalFils: z.number(),
  createdAt: z.string(),
  closedAt: z.string().nullable(),
  // The manager's written void reason. Default keeps Cash Out
  // snapshots saved before this field readable.
  voidReason: z.string().default(""),
  lines: z.array(billLineSchema),
});

const cashSummarySchema = z.object({
  // 0 while it is only a preview; the saved Cash Out gets its real number.
  id: z.number(),
  branch: branchSchema,
  workerName: z.string(),
  generatedAt: z.string(),
  // When this shift's Cash In was done. The Cash Out picture is
  // the whole shift since the last Cash Out (owner 2026-12-17),
  // so a shift that crosses midnight keeps yesterday's sale and
  // drawer cash — the date changing never makes sale disappear.
  // Default keeps snapshots saved before this field readable.
  shiftFrom: z.string().nullable().default(null),
  payments: z.array(
    z.object({
      payment: z.string(),
      count: z.number(),
      totalFils: z.number(),
    }),
  ),
  // Details behind every payment way (owner order 2026-12-18,
  // reference photo): the shift's paid bills punched by that way
  // — bill number, time and amount — so Card Details, Cash
  // Details and every other method's Details list the real bills
  // and add up to that way's total. A split bill lists its part
  // amount under each way it was paid by. Default keeps Cash Out
  // snapshots saved before this field readable.
  paymentBills: z
    .array(
      z.object({
        payment: z.string(),
        bills: z.array(
          z.object({
            billNo: z.number(),
            amountFils: z.number(),
            createdAt: z.string(),
          }),
        ),
      }),
    )
    .default([]),
  totalSalesFils: z.number(),
  totalBills: z.number(),
  vatFils: z.number(),
  discountFils: z.number(),
  // Offer/discount punched today, grouped by percent (20%, 50%, …).
  // The Cash Out receipt writes each percent only when one was
  // punched; no discount means no discount line at all. Default
  // keeps Cash Out snapshots saved before this field readable.
  discounts: z
    .array(
      z.object({
        pct: z.number(),
        count: z.number(),
        totalFils: z.number(),
      }),
    )
    .default([]),
  cashSalesFils: z.number(),
  cashInFils: z.number(),
  cashOutEntryFils: z.number(),
  expectedCashFils: z.number(),
  countedFils: z.number(),
  differenceFils: z.number(),
  // Branch worker's Reason / Incident Report for a SHORT/OVER
  // Cash Out (owner rule 2026-12-16, later same day): written on
  // the Cash Out summary bill itself, under the SHORT/OVER by
  // BD X.XXX line — branch receipt, print, download and the
  // Manager Cash Out bill all carry both lines. Empty on an
  // exact Cash Out (no short/over, no reason). Default keeps
  // snapshots saved before this field readable; those bills get
  // the reason back from cash_summaries.manager_reason on read.
  managerReason: z.string().default(""),
  // Cancel reason option selected at the branch for a
  // short/over Cash Out (Guest Care / Guest Request /
  // Manager Decision / IR), written on the bill with the
  // Reason / Incident Report. Default keeps old snapshots
  // readable; those get it from cash_summaries.reason_option.
  reasonOption: z.string().default(""),
  denominations: z.array(denominationSchema),
  cashInEntries: z.array(
    z.object({
      // Cash movement id, so its Cash In receipt can be printed again.
      // Default keeps Cash Out snapshots saved before this field readable.
      id: z.number().default(0),
      amountFils: z.number(),
      reason: z.string(),
      createdAt: z.string(),
      denominations: z.array(denominationSchema),
    }),
  ),
  cashOutEntries: z.array(
    z.object({
      amountFils: z.number(),
      reason: z.string(),
      createdAt: z.string(),
    }),
  ),
  openOrdersCount: z.number(),
  openOrdersTotalFils: z.number(),
  voidBills: z.array(summaryBillLineSchema),
  voidTotalFils: z.number(),
  cancelledOrders: z.array(summaryBillLineSchema),
  cancelledTotalFils: z.number(),
});
type CashSummary = z.infer<typeof cashSummarySchema>;
// Old Cash Out snapshots saved before the demo-number rule
// carry the branch as it was then; the demo number replaces
// it on every read, so reprints and reports never show an
// original branch number.
function withDemoSummaryPhone(summary: CashSummary): CashSummary {
  return { ...summary, branch: withDemoBranchPhone(summary.branch) };
}

// Manager dashboard Cash Out bills: the same summary bill the
// branch sees — SHORT/OVER line and the branch's written Reason
// / Incident Report are on the bill itself in both places.
const managerCashSummarySchema = cashSummarySchema.extend({
  managerReason: z.string().default(""),
});

// Top dashboard Total Sale cycle (owner rule 2026-12-17, clarified
// same night): the big Total Sale at the top of the Owner/Manager
// dashboard (and the Accounts Overview top) does NOT reset at
// midnight / when the date changes, and does NOT drop when some
// branches Cash Out — 4 or 6 of 12 branches Cash Out, their sale
// stays in the top total exactly as it is. A branch that has done
// Cash Out is DONE for this cycle and stays done: any sale it
// punches after that Cash Out is next-day sale and does NOT show
// in the top total while the other branches are still pending.
// Only when EVERY active branch has done Cash Out does the new
// day start: the top resets and the held next-day sale (punched
// after each branch's Cash Out) becomes the new top total — zero
// if nobody has sold yet. Old bills are never deleted or changed
// — history, Bills, Sales Report and every period report keep
// them; only the top figure moves to the next day. The branch
// count comes from the live branch list, never a fixed number: a
// branch the manager adds must also Cash Out before the new day
// starts, and a closed (deactivated) branch does not hold it back.
//
// Stored state (settings "topSaleCycle"): the cycle start, the
// last reset, and per branch the segment the top is showing —
// startAt (this branch's shown sale starts after this moment),
// doneAt (the Cash Out that closed the shown segment, null while
// waiting) and nextBoundaries (later Cash Outs that already
// closed following segments, kept in order so a branch a day
// ahead is already done when the new day starts). Cash Out rows
// in cash_summaries are reconciled into this state on every load,
// so a Cash Out saved before the state existed still counts.
const topSaleCycleSchema = z.object({
  salesFils: z.number(),
  bills: z.number(),
  vatFils: z.number(),
  payments: z.array(
    z.object({
      payment: z.string(),
      count: z.number(),
      totalFils: z.number(),
    }),
  ),
  // Active branches whose Cash Out is done for this cycle, out of
  // all active branches in the system right now.
  cashOutDone: z.number(),
  cashOutTotal: z.number(),
  pendingBranchNames: z.array(z.string()),
  // When this top-sale cycle started (the last full reset, or the
  // start of today when the system first ran) and when the top
  // last reset after every branch cashed out.
  startedAt: z.string(),
  lastResetAt: z.string().nullable(),
});
type TopSaleCycle = z.infer<typeof topSaleCycleSchema>;

type TopCycleBranchState = {
  startAt: string;
  doneAt: string | null;
  nextBoundaries: string[];
};

async function loadTopSaleCycle(
  ctx: Ctx,
  branches: Branch[],
  billRows: BillRow[],
): Promise<{ cycle: TopSaleCycle; doneCodes: Set<string>; reset: boolean }> {
  const db = ctx.db<typeof schema>();
  const summaryRows = await db
    .select()
    .from(schema.cashSummaries)
    .orderBy(asc(schema.cashSummaries.id));
  const cashOutTimes = new Map<string, number[]>();
  for (const row of summaryRows) {
    const list = cashOutTimes.get(row.branchCode) ?? [];
    list.push(row.createdAt.getTime());
    cashOutTimes.set(row.branchCode, list);
  }
  const active = branches.filter((b) => b.active);
  const iso = (ms: number) => new Date(ms).toISOString();
  const parseMs = (value: unknown): number =>
    typeof value === "string" ? new Date(value).getTime() : NaN;

  let startedAtMs = 0;
  let lastResetAt: string | null = null;
  const branchState = new Map<string, TopCycleBranchState>();
  const raw = await storedSetting(ctx, "topSaleCycle");
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as {
        startedAt?: unknown;
        lastResetAt?: unknown;
        branches?: unknown;
      };
      startedAtMs = parseMs(parsed.startedAt);
      if (typeof parsed.lastResetAt === "string") {
        lastResetAt = parsed.lastResetAt;
      }
      if (
        parsed.branches &&
        typeof parsed.branches === "object" &&
        !Array.isArray(parsed.branches)
      ) {
        for (const [code, value] of Object.entries(
          parsed.branches as Record<string, unknown>,
        )) {
          if (!value || typeof value !== "object") continue;
          const entry = value as {
            startAt?: unknown;
            doneAt?: unknown;
            nextBoundaries?: unknown;
          };
          const startMs = parseMs(entry.startAt);
          if (Number.isNaN(startMs)) continue;
          const doneMs = parseMs(entry.doneAt);
          branchState.set(code, {
            startAt: iso(startMs),
            doneAt: Number.isNaN(doneMs) ? null : iso(doneMs),
            nextBoundaries: Array.isArray(entry.nextBoundaries)
              ? entry.nextBoundaries
                  .map(parseMs)
                  .filter((ms) => !Number.isNaN(ms))
                  .sort((a, b) => a - b)
                  .map(iso)
              : [],
          });
        }
      }
    } catch {
      /* a stored cycle that no longer parses re-seeds below */
    }
  }
  if (!startedAtMs || Number.isNaN(startedAtMs)) {
    // First run of this system: the cycle starts at the beginning
    // of today (Bahrain), so the top figure carries on from the
    // Today sale already showing instead of jumping, and Cash Outs
    // already done today count towards the full set.
    startedAtMs = bahrainDayStart(0).getTime();
    lastResetAt = null;
    branchState.clear();
  }

  // Every branch in the list has a shown segment; a branch added
  // mid-cycle joins the waiting set from the cycle start.
  for (const branch of branches) {
    if (!branchState.has(branch.code)) {
      branchState.set(branch.code, {
        startAt: iso(startedAtMs),
        doneAt: null,
        nextBoundaries: [],
      });
    }
  }

  // Reconcile saved Cash Outs into the state, oldest first: the
  // first Cash Out inside a branch's shown segment closes it
  // (done, sale frozen in the top); any later Cash Out closes a
  // following segment and waits in nextBoundaries. Sale punched
  // after doneAt is next-day sale and stays out of the top until
  // every branch is done and the new day starts.
  for (const branch of branches) {
    const entry = branchState.get(branch.code);
    if (!entry) continue;
    const recorded = new Set(
      [entry.doneAt, ...entry.nextBoundaries]
        .filter((v): v is string => v !== null)
        .map((v) => new Date(v).getTime()),
    );
    const startMs = new Date(entry.startAt).getTime();
    for (const ms of cashOutTimes.get(branch.code) ?? []) {
      if (ms <= startMs || recorded.has(ms)) continue;
      if (entry.doneAt === null) {
        entry.doneAt = iso(ms);
      } else {
        entry.nextBoundaries.push(iso(ms));
      }
      recorded.add(ms);
    }
    entry.nextBoundaries.sort();
  }

  // New day starts only when every active branch is done. Each
  // branch's shown segment then advances past its Cash Out, so
  // the held next-day sale becomes the new top total. Loop in
  // case every branch was already a full segment ahead (e.g. the
  // last pending branch was closed by the manager).
  let reset = false;
  while (
    active.length > 0 &&
    active.every((b) => branchState.get(b.code)?.doneAt !== null)
  ) {
    const resetMs = Math.max(
      ...active.map((b) =>
        new Date(branchState.get(b.code)?.doneAt ?? 0).getTime(),
      ),
    );
    for (const branch of branches) {
      const entry = branchState.get(branch.code);
      if (!entry) continue;
      entry.startAt = entry.doneAt ?? iso(resetMs);
      entry.doneAt = entry.nextBoundaries.shift() ?? null;
    }
    startedAtMs = resetMs;
    lastResetAt = iso(resetMs);
    reset = true;
  }

  const stateJson = JSON.stringify({
    startedAt: iso(startedAtMs),
    lastResetAt,
    branches: Object.fromEntries(branchState),
  });
  if (stateJson !== raw) {
    await saveSetting(ctx, "topSaleCycle", stateJson);
  }

  const doneCodes = new Set(
    active
      .filter((b) => branchState.get(b.code)?.doneAt !== null)
      .map((b) => b.code),
  );
  const cycleBills = billRows.filter((r) => {
    if (r.status !== "paid") return false;
    const entry = branchState.get(r.branchCode);
    if (!entry) return false;
    const ms = (r.closedAt ?? r.createdAt).getTime();
    if (ms <= new Date(entry.startAt).getTime()) return false;
    // After this branch's Cash Out its sale is next-day sale:
    // held out of the top until every branch Cash Out.
    if (entry.doneAt !== null && ms > new Date(entry.doneAt).getTime()) {
      return false;
    }
    return true;
  });

  const payMap = new Map<string, { count: number; totalFils: number }>();
  for (const name of SUMMARY_PAYMENTS) {
    payMap.set(name, { count: 0, totalFils: 0 });
  }
  for (const r of cycleBills) {
    for (const part of billSplits(r)) {
      const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
      cur.count += 1;
      cur.totalFils += part.amountFils;
      payMap.set(part.payment, cur);
    }
  }
  return {
    cycle: {
      salesFils: cycleBills.reduce((s, r) => s + r.totalFils, 0),
      bills: cycleBills.length,
      vatFils: cycleBills.reduce((s, r) => s + r.vatFils, 0),
      payments: [...payMap.entries()]
        .filter(([, v]) => v.count > 0)
        .map(([payment, v]) => ({
          payment,
          count: v.count,
          totalFils: v.totalFils,
        })),
      cashOutDone: doneCodes.size,
      cashOutTotal: active.length,
      pendingBranchNames: active
        .filter((b) => !doneCodes.has(b.code))
        .map((b) => b.name),
      startedAt: iso(startedAtMs),
      lastResetAt,
    },
    doneCodes,
    reset,
  };
}

// The whole Cash Out picture for the current SHIFT at one branch:
// everything since the last Cash Out (or from the first Cash In if
// the branch never cashed out) — sales split by payment way, the
// cash drawer maths, and the void bills and cancelled orders that
// print at the end of the summary bill. Owner rule 2026-12-17: a
// shift that crosses midnight, or was never cashed out, keeps its
// full sale and drawer cash; the date changing must never make
// sale data disappear or the expected drawer cash wrong.
async function buildCashSummary(
  ctx: Ctx,
  branch: Branch,
  counted: Denomination[],
  workerName: string,
  // Device queue wala Cash Out dair se sync ho to summary
  // sirf us Cash Out dabane ke waqt tak ka hisaab hai — us
  // ke baad walay bill/paisay is summary mein nahi aate,
  // warna purana Cash Out nayi shift ki sale bhi band kar
  // deta tha (khud Cash Out jaisa lagta tha).
  untilMs = 0,
): Promise<CashSummary> {
  const db = ctx.db<typeof schema>();
  const lastOutRows = await db
    .select()
    .from(schema.cashSummaries)
    .where(eq(schema.cashSummaries.branchCode, branch.code))
    .orderBy(desc(schema.cashSummaries.id))
    .limit(1);
  const shiftStartMs = lastOutRows[0]
    ? lastOutRows[0].createdAt.getTime()
    : 0;
  const billRows = await db
    .select()
    .from(schema.bills)
    .where(eq(schema.bills.branchCode, branch.code))
    .orderBy(asc(schema.bills.id));
  const allLines = await db.select().from(schema.billLines);
  const linesByBill = new Map<number, LineRow[]>();
  for (const line of allLines) {
    const list = linesByBill.get(line.billId) ?? [];
    list.push(line);
    linesByBill.set(line.billId, list);
  }
  // A bill belongs to the day it was settled / voided / cancelled;
  // older rows without closedAt fall back to when they were punched.
  const effectiveAt = (r: BillRow) => r.closedAt ?? r.createdAt;
  const todayRows = billRows.filter(
    (r) =>
      effectiveAt(r).getTime() > shiftStartMs &&
      (!untilMs || effectiveAt(r).getTime() <= untilMs),
  );
  const paid = todayRows.filter((r) => r.status === "paid");
  const voided = todayRows.filter((r) => r.status === "void");
  const cancelled = todayRows.filter((r) => r.status === "cancelled");
  const open = billRows.filter(
    (r) =>
      r.status === "open" &&
      (!untilMs || r.createdAt.getTime() <= untilMs),
  );

  const payMap = new Map<string, { count: number; totalFils: number }>();
  for (const name of SUMMARY_PAYMENTS) {
    payMap.set(name, { count: 0, totalFils: 0 });
  }
  // Each split part counts under its own payment way: a BD 90 Cash +
  // BD 0.600 Card bill puts 90 under Cash and 0.600 under Card.
  for (const r of paid) {
    for (const part of billSplits(r)) {
      const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
      cur.count += 1;
      cur.totalFils += part.amountFils;
      payMap.set(part.payment, cur);
    }
  }

  const movements = await db
    .select()
    .from(schema.cashMovements)
    .where(eq(schema.cashMovements.branchCode, branch.code))
    .orderBy(asc(schema.cashMovements.id));
  const todayMovements = movements.filter(
    (m) =>
      m.createdAt.getTime() > shiftStartMs &&
      (!untilMs || m.createdAt.getTime() <= untilMs),
  );
  const cashInEntries = todayMovements
    .filter((m) => m.kind === "in")
    .map((m) => ({
      id: m.id,
      amountFils: m.amountFils,
      reason: m.reason,
      createdAt: m.createdAt.toISOString(),
      denominations: parseDenominations(m.denominations),
    }));
  const cashOutEntries = todayMovements
    .filter((m) => m.kind === "out")
    .map((m) => ({
      amountFils: m.amountFils,
      reason: m.reason,
      createdAt: m.createdAt.toISOString(),
    }));

  const cashSalesFils = payMap.get("Cash")?.totalFils ?? 0;
  const cashInFils = cashInEntries.reduce((s, e) => s + e.amountFils, 0);
  const cashOutEntryFils = cashOutEntries.reduce(
    (s, e) => s + e.amountFils,
    0,
  );
  // What the drawer should hold: cash put in + cash sales − cash taken
  // out on entries. Card / Jahez / Talabat / BenefitPay never touch it.
  const expectedCashFils = cashInFils + cashSalesFils - cashOutEntryFils;
  const countedFils = denominationsTotalFils(counted);

  // Offer/discount punched on this shift's paid bills, grouped by percent so
  // the Cash Out receipt can write "Discount 20%" / "Discount 50%"
  // only when that offer was actually punched.
  const discountMap = new Map<number, { count: number; totalFils: number }>();
  for (const r of paid) {
    if (r.discountPct > 0 && r.discountFils > 0) {
      const cur = discountMap.get(r.discountPct) ?? { count: 0, totalFils: 0 };
      cur.count += 1;
      cur.totalFils += r.discountFils;
      discountMap.set(r.discountPct, cur);
    }
  }

  const toSummaryBill = (r: BillRow) => ({
    billNo: r.billNo,
    orderType: r.orderType,
    payment: r.payment,
    splits: billSplits(r),
    totalFils: r.totalFils,
    createdAt: r.createdAt.toISOString(),
    closedAt: r.closedAt ? r.closedAt.toISOString() : null,
    voidReason: r.voidReason,
    lines: (linesByBill.get(r.id) ?? []).map((l) => ({
      name: l.name,
      priceFils: l.priceFils,
      qty: l.qty,
    })),
  });

  return {
    id: 0,
    branch: { ...branch },
    workerName,
    generatedAt: new Date().toISOString(),
    shiftFrom: cashInEntries[0]?.createdAt ?? null,
    payments: [...payMap.entries()]
      .filter(([, v]) => v.count > 0)
      .map(([payment, v]) => ({
        payment,
        count: v.count,
        totalFils: v.totalFils,
      })),
    // The real bills behind each payment way, oldest first, for
    // the Details list on the Cash In / Cash Out overview. Each
    // split part lists under its own way with its part amount,
    // so a way's list always adds up to that way's total above.
    paymentBills: (() => {
      const byPayment = new Map<
        string,
        { billNo: number; amountFils: number; createdAt: string }[]
      >();
      for (const r of paid) {
        for (const part of billSplits(r)) {
          const list = byPayment.get(part.payment) ?? [];
          list.push({
            billNo: r.billNo,
            amountFils: part.amountFils,
            createdAt: effectiveAt(r).toISOString(),
          });
          byPayment.set(part.payment, list);
        }
      }
      return [...byPayment.entries()].map(([payment, bills]) => ({
        payment,
        bills,
      }));
    })(),
    totalSalesFils: paid.reduce((s, r) => s + r.totalFils, 0),
    totalBills: paid.length,
    vatFils: paid.reduce((s, r) => s + r.vatFils, 0),
    discountFils: paid.reduce((s, r) => s + r.discountFils, 0),
    discounts: [...discountMap.entries()]
      .sort(([a], [b]) => a - b)
      .map(([pct, v]) => ({ pct, count: v.count, totalFils: v.totalFils })),
    cashSalesFils,
    cashInFils,
    cashOutEntryFils,
    expectedCashFils,
    countedFils,
    differenceFils: countedFils - expectedCashFils,
    // Preview only — saveCashOut fills the branch's written
    // reason in once the short/over Cash Out is approved.
    managerReason: "",
    reasonOption: "",
    denominations: counted,
    cashInEntries,
    cashOutEntries,
    openOrdersCount: open.length,
    openOrdersTotalFils: open.reduce((s, r) => s + r.totalFils, 0),
    voidBills: voided.map(toSummaryBill),
    voidTotalFils: voided.reduce((s, r) => s + r.totalFils, 0),
    cancelledOrders: cancelled.map(toSummaryBill),
    cancelledTotalFils: cancelled.reduce((s, r) => s + r.totalFils, 0),
  };
}

// Original Lofty menu copied from the Lofty website (111 items, exact BD
// prices in fils). Size choices are separate punch rows: Small/Medium,
// Single/Double (ice cream cup), Stream/Red Bull (mojitos).
// There is NO separate Donut Boxes category: the regular boxes (Box Of 3 /
// 6 / 12 Regular + the two Glaze boxes) sit at the top of Regular Donuts,
// and the special boxes live inside Special Donuts.
// Full donut recount 2026-12-16 (website source, every section): 54 donut
// items — Top Selling 3, Signature Long 5, Special 6, Regular 17, Donut
// Box 8, Mini Premium 1, Mini Balls 5, Ice Cream Donut Cup 4, Mixed
// Boxes 5. There is NO Pizza donut anywhere on the website. Pistachio
// Ring exists at BD 0.700 in Regular Donuts, exactly as on the website.
// Owner rule 2026-12-16: every BD 0.800 donut single sits in Special
// Donuts and every BD 0.700 single in Regular Donuts. So Kunafa Donut,
// Red Velvet, Maybe Nut and BlueBerry Velvet (@ BD 0.800, listed under
// Regular on the website) live in Special here: Special = 11 singles
// @ BD 0.800 (6 website Special + Nutella Eruption from Top Selling +
// those 4) + Crunch Trio + Box Of 3 / 6 / 12 Special — 15 rows.
// Regular = 13 singles @ BD 0.700 + the 5 regular / Glaze boxes —
// 18 rows. Signature Long Donuts (@ BD 0.900) stay their own section.
// There is no All Donuts option on the Punch screen.
const STARTER: { category: string; items: [string, number][] }[] = [
  { category: "Regular Donuts", items: [
    ["Box Of 3 Regular Donuts", 1700],
    ["Box Of 6 Regular Donuts", 2950],
    ["Box Of 12 Regular Donut", 4550],
    ["Glaze Donuts Half Dozen Box", 2200],
    ["Glaze Donuts Box", 3800],
    ["Glaze", 700],
    ["Happy Cereal", 700],
    ["Don Mocha", 700],
    ["Halwa", 700],
    ["Lotus ring", 700],
    ["White Chocolate", 700],
    ["Dark Choco", 700],
    ["Pistachio Ring", 700],
    ["Classic", 700],
    ["Strawberry Jam Tart", 700],
    ["Strawberry Peanut butter", 700],
    ["Nutella Ring", 700],
    ["Strawberry Puree", 700],
  ] },
  { category: "Special Donuts", items: [
    ["Nutella Eruption", 800],
    ["Nutella Tart", 800],
    ["Oreo", 800],
    ["Have A Break", 800],
    ["Lotus Explosion", 800],
    ["Strawberry Puree Tart", 800],
    ["Belgian choco", 800],
    ["Kunafa Donut", 800],
    ["Red Velvet", 800],
    ["Maybe Nut", 800],
    ["BlueBerry Velvet", 800],
    ["Crunch Trio", 1900],
    ["Box Of 3 Special Donut", 1900],
    ["Box Of 6 Special Donuts", 3500],
    ["Box Of 12 Special Donut", 5600],
  ] },
  { category: "Signature Long Donuts", items: [
    ["Signature Long Mocha", 900],
    ["Signature Blueberry Velvet", 900],
    ["Signature Red Velvet", 900],
    ["Signature Long Lotus", 900],
    ["Signature Long Nutella", 900],
  ] },
  { category: "Mixed Boxes", items: [
    ["Big Super Saver Box", 9350],
    ["Lofty Mix Box", 8500],
    ["24 Mini Premium Assorted Donuts", 8500],
    ["Lofty Bites", 4500],
  ] },
  { category: "Zingibari Kunafa", items: [
    ["Giant Zingibari Kunafa Donut Box", 7500],
    ["Zingibari Kunafa Donuts", 4500],
  ] },
  { category: "Mini Premium Donuts", items: [
    ["12 Mini Premium Assorted Donuts", 4500],
  ] },
  { category: "Mini Balls", items: [
    ["6 Pieces Nutella Mini Balls", 1700],
    ["6 Pieces Pistachio Mini Balls", 1800],
    ["6 Pieces Custard Mini Balls", 1600],
    ["6 Pieces Lotus Mini Balls", 1700],
    ["Blue Berry Velvet Mini Balls", 1600],
  ] },
  { category: "Ice Cream Donut Cup", items: [
    ["Kunafa Pistachio Donut Ice Cream with Nutella Topping (Single)", 2000],
    ["Kunafa Pistachio Donut Ice Cream with Nutella Topping (Double)", 2600],
    ["Lotus In Cup (Single)", 1700],
    ["Lotus In Cup (Double)", 2200],
    ["Nutella Chocolate Ice Cream (Single)", 1700],
    ["Nutella Chocolate Ice Cream (Double)", 2200],
    ["Kunafa Donut with Pistachio Ice Cream and Pistachio Layer (Single)", 2000],
    ["Kunafa Donut with Pistachio Ice Cream and Pistachio Layer (Double)", 2600],
  ] },
  { category: "Hot Coffee", items: [
    ["Cappuccino (Small)", 1200],
    ["Cappuccino (Medium)", 1400],
    ["Latte (Small)", 1200],
    ["Latte (Medium)", 1400],
    ["Cortado", 1200],
    ["Flat White", 1100],
    ["Caramel Macchiato (Small)", 1400],
    ["Caramel Macchiato (Medium)", 1600],
    ["Espresso Macchiato (Small)", 1200],
    ["Espresso Macchiato (Medium)", 1400],
    ["Hot Spanish Latte (Small)", 1300],
    ["Hot Spanish Latte (Medium)", 1500],
    ["Espresso", 1100],
    ["Hot Americano (Small)", 1100],
    ["Hot Americano (Medium)", 1300],
    ["Hot Matcha (Small)", 1700],
    ["Hot Matcha (Medium)", 2000],
    ["Hot V60", 2000],
  ] },
  { category: "Ice Coffee", items: [
    ["Ice Spanish Latte (Small)", 1500],
    ["Ice Spanish Latte (Medium)", 1800],
    ["Ice Americano (Small)", 1400],
    ["Ice Americano (Medium)", 1700],
    ["Ice White Mocha (Small)", 1600],
    ["Ice White Mocha (Medium)", 1900],
    ["Ice Matcha (Small)", 1700],
    ["Ice Matcha (Medium)", 2000],
    ["Cold V60", 2100],
    ["Ice Caramel Macchiato (Small)", 1600],
    ["Ice Caramel Macchiato (Medium)", 1900],
    ["Rose Ice Shaken (Small)", 1700],
    ["Rose Ice Shaken (Medium)", 2000],
    ["Ice Latte (Small)", 1500],
    ["Ice Latte (Medium)", 1800],
    ["Ice Cappuccino (Small)", 1500],
    ["Ice Cappuccino (Medium)", 1800],
    ["Lofty Signature (Small)", 1700],
    ["Lofty Signature (Medium)", 2000],
  ] },
  { category: "Frappe", items: [
    ["Vanilla Frappe (Small)", 1700],
    ["Vanilla Frappe (Medium)", 2000],
    ["Chocolate Frappe (Small)", 1700],
    ["Chocolate Frappe (Medium)", 2000],
    ["Cookies And Cream Frappe (Small)", 1700],
    ["Cookies And Cream Frappe (Medium)", 2000],
    ["Caramel Frappe (Small)", 1700],
    ["Caramel Frappe (Medium)", 2000],
  ] },
  { category: "Milkshake", items: [
    ["Cookies And Cream Shake (Small)", 1800],
    ["Cookies And Cream Shake (Medium)", 2100],
    ["Lotus Shake (Small)", 2100],
    ["Lotus Shake (Medium)", 2600],
    ["Nutella Milkshake (Small)", 2100],
    ["Nutella Milkshake (Medium)", 2600],
    ["Pistachio Milkshake (Small)", 2100],
    ["Pistachio Milkshake (Medium)", 2600],
    ["Strawberry Milkshake (Small)", 1800],
    ["Strawberry Milkshake (Medium)", 2100],
  ] },
  { category: "Mojitos & Red Bull", items: [
    ["Blue Lagoon Mojito (Stream)", 1500],
    ["Blue Lagoon Mojito (Red Bull)", 2400],
    ["Strawberry Mojito (Stream)", 1500],
    ["Strawberry Mojito (Red Bull)", 2400],
    ["Peach Mojito (Stream)", 1500],
    ["Peach Mojito (Red Bull)", 2400],
    ["Vimto Mojito (Stream)", 1500],
    ["Vimto Mojito (Red Bull)", 2400],
    ["Watermelon Mojito (Stream)", 1500],
    ["Watermelon Mojito (Red Bull)", 2400],
    ["Passion Fruit Mojito (Stream)", 1500],
    ["Passion Fruit Mojito (Red Bull)", 2400],
    ["Red Bull", 1600],
    ["Red Bull Sugar Free", 1600],
  ] },
  { category: "Fresh Juice", items: [
    ["Orange Juice (Small)", 1300],
    ["Orange Juice (Medium)", 1600],
    ["Lemon Juice (Small)", 1300],
    ["Lemon Juice (Medium)", 1600],
  ] },
  // Owner order 2026-12-17: "Cold Drink wale section mein Water
  // add karo, sab branches ke menu mein, price BD 0.100" — the
  // menu had no Cold Drink section, so the section is made with
  // Water in it; the shared menu puts it in every branch.
  { category: "Cold Drink", items: [
    ["Water", 100],
  ] },
  { category: "Sandwiches", items: [
    ["4 Cheese Sandwich", 1200],
    ["Pesto Grilled Chicken", 1500],
    ["Halloumi Sandwich", 1500],
    ["3 Cheese Sandwich", 1000],
    ["Barbecue Chicken Sandwich", 1500],
  ] },
  { category: "Pastry", items: [
    ["Round Croissant Pistachio", 2000],
    ["Round Croissant Nutella", 1800],
    ["Croissant", 650],
    ["Choco Twist", 750],
    ["Cinnamon Roll", 650],
  ] },
  { category: "Extra Flavors", items: [
    ["Vanilla Flavor", 200],
    ["Hazelnut Flavor", 200],
    ["Caramel Flavor", 200],
    ["Whip Cream", 200],
    ["Chocolate Flavor", 500],
    ["Chocolate Sauce", 300],
    ["Caramel Sauce", 300],
  ] },
];

// Offline mode + Backup (owner rule 2026-12-17): the ON/OFF
// control lives only in Owner/Manager — nothing about it shows in
// a branch. ON (the starting state) means: internet band ho to
// punching, bill aur Cash In-Out device mein save hote hain, aur
// internet aate hi server/Manager tak sync ho jate hain, kuch
// gayab nahi hota. OFF means the old online-only behaviour.
// Backup also lives only in Owner/Manager: one file with the
// whole system data, and Restore brings that file back.
async function offlineModeEnabled(_ctx: Ctx): Promise<boolean> {
  // Offline Mode hamesha ON, band (locked) — owner order
  // 2026-12-20: "ye setting hil jati hai, is ko band kar
  // do ... meri ijazat ke baghair na khule na badle".
  // Purani save shuda "0" bhi ab ON hi parhi jati hai;
  // server, phone aur computer teeno par hamesha ON.
  return true;
}

// Punching payment methods (owner rule 2026-12-17): On Account and
// Other are deleted from punching. The Manager controls the list
// from the Owner/Manager "Payment Methods" option — add a new
// method, turn a method ON/OFF, or delete it — and the punching
// payment screen in every branch shows the ON methods. The list
// lives in settings as paymentMethodsJson; until the manager
// changes it, the starting list below is the list (no On Account,
// no Other). Cash can never be turned OFF or deleted: the Cash
// In / Cash Out drawer maths needs it. Old bills keep whatever
// payment name they were punched with — deleting a method never
// changes an old bill, its Cash Out breakdown or the Payments
// report.
type PaymentMethod = { name: string; active: boolean };
const paymentMethodSchema = z.object({
  name: z.string(),
  active: z.boolean(),
});
const DEFAULT_PAYMENT_METHODS: PaymentMethod[] = [
  "Cash",
  "Card",
  "BenefitPay",
  "Apple Pay",
  "Talabat",
  "Jahez",
  "Keeta",
].map((name) => ({ name, active: true }));

async function loadPaymentMethods(ctx: Ctx): Promise<PaymentMethod[]> {
  const raw = await storedSetting(ctx, "paymentMethodsJson");
  if (!raw) return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("not a list");
    const seen = new Set<string>();
    const methods: PaymentMethod[] = [];
    for (const entry of parsed) {
      if (typeof entry !== "object" || entry === null) continue;
      const name =
        typeof (entry as PaymentMethod).name === "string"
          ? (entry as PaymentMethod).name.trim().slice(0, 30)
          : "";
      const seenKey = name.replace(/\s+/g, " ").toLowerCase();
      if (!name || seen.has(seenKey)) continue;
      seen.add(seenKey);
      methods.push({
        name,
        active: (entry as PaymentMethod).active !== false,
      });
    }
    if (methods.length === 0) throw new Error("empty list");
    // Cash is always there, always ON, always first.
    const cashIndex = methods.findIndex(
      (m) => m.name.toLowerCase() === "cash",
    );
    if (cashIndex === -1) {
      methods.unshift({ name: "Cash", active: true });
    } else {
      const [cash] = methods.splice(cashIndex, 1);
      if (cash) methods.unshift({ name: "Cash", active: true });
    }
    return methods;
  } catch {
    return DEFAULT_PAYMENT_METHODS.map((m) => ({ ...m }));
  }
}

async function savePaymentMethods(
  ctx: Ctx,
  methods: PaymentMethod[],
): Promise<PaymentMethod[]> {
  await saveSetting(ctx, "paymentMethodsJson", JSON.stringify(methods));
  ctx.invalidateQueries();
  return methods;
}

// Notification Settings (owner order 2026-12-18, picture design):
// Owner/Manager only — for each alert kind the manager chooses
// Push and/or Email on or off, then Save Changes saves the whole
// set on the server (settings key notificationSettingsJson), so
// it stays saved after logout, reload and restart. Until the
// manager saves once, Push is ON and Email is OFF for every kind.
const notificationChannelSchema = z.object({
  push: z.boolean(),
  email: z.boolean(),
});
const notificationSettingsSchema = z.object({
  voidBillApproval: notificationChannelSchema,
  cashShortOver: notificationChannelSchema,
  branchOffline: notificationChannelSchema,
  lowStock: notificationChannelSchema,
  dailySalesReport: notificationChannelSchema,
});
type NotificationSettings = z.infer<typeof notificationSettingsSchema>;
const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  voidBillApproval: { push: true, email: false },
  cashShortOver: { push: true, email: false },
  branchOffline: { push: true, email: false },
  lowStock: { push: true, email: false },
  dailySalesReport: { push: true, email: false },
};

async function loadNotificationSettings(
  ctx: Ctx,
): Promise<NotificationSettings> {
  const raw = await storedSetting(ctx, "notificationSettingsJson");
  if (!raw) return structuredClone(DEFAULT_NOTIFICATION_SETTINGS);
  // Settings band (owner order 2026-12-20, poora recheck):
  // har khabar ki qism alag parhi jati hai — nayi qism add ho
  // ya ek hisa kharab ho to sirf wahi starting wala aata hai,
  // baaki save shuda Push/Email waisay hi rehte hain, poori
  // setting kabhi wapas nahi jati. Phone + computer dono.
  try {
    const stored = JSON.parse(raw) as Record<string, unknown>;
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      const merged = structuredClone(DEFAULT_NOTIFICATION_SETTINGS);
      for (const kind of Object.keys(
        DEFAULT_NOTIFICATION_SETTINGS,
      ) as (keyof NotificationSettings)[]) {
        const channel = notificationChannelSchema.safeParse(stored[kind]);
        if (channel.success) merged[kind] = channel.data;
      }
      return merged;
    }
  } catch {
    /* unreadable saved value falls back to the starting set */
  }
  return structuredClone(DEFAULT_NOTIFICATION_SETTINGS);
}

// Themes (owner order 2026-12-21: "Dalo" — rang wala option
// sirf malik wali setting mein; dukaan ke liye alag setting,
// malik ke liye alag setting, saare rang; phir usi din:
// pehli screen ke liye bhi wohi rang, us ka option bhi
// udhar do, neeche Save wala dabba rakho — rang dabaa kar
// Save karein to phir lage). Teen alag rang save hote hain:
// mainTheme (login se pehle wali pehli screen — tasveer
// wali screen, teen lakeeron wala hissa, chaaron login
// page), ownerTheme (Owner / Manager, Accounts aur Store
// Keeper ki screen) aur branchTheme (har branch ki screen).
// Setting sirf Owner / Manager badal sakta hai (My Profile >
// Themes); branch, Accounts aur Store Keeper sirf parhte hain,
// badal nahi sakte. Server par save (settings key
// themeSettingsJson) taake har phone aur computer par wahi
// rang aaye aur logout / reload / restart ke baad bhi rahe.
// Pehle se Lofty Green teenon taraf — jab tak malik na
// badle, sab waisa hi hara sona wala look rehta hai.
const themeIdSchema = z.enum([
  "green",
  "blue",
  "sky",
  "teal",
  "purple",
  "pink",
  "red",
  "orange",
  "yellow",
  "brown",
  "black",
  "white",
]);
const themeSettingsSchema = z.object({
  // Purani queue wali save mein mainTheme / locked na ho to
  // hara / band khula maan kar save ho jata hai, queue
  // atakti nahi.
  mainTheme: themeIdSchema.default("green"),
  ownerTheme: themeIdSchema,
  branchTheme: themeIdSchema,
  // Band (owner order 2026-12-21): band laga ho to rang
  // wapas nahi hilta — server bhi rang badalna rok deta
  // hai jab tak band khul kar save na ho jaye. Band sirf
  // Owner / Manager ki Themes screen mein hai, dukaan
  // wali screen par kahin nahi dikhta.
  locked: z.boolean().default(false),
});
type ThemeSettings = z.infer<typeof themeSettingsSchema>;
const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mainTheme: "green",
  ownerTheme: "green",
  branchTheme: "green",
  locked: false,
};

async function loadThemeSettings(ctx: Ctx): Promise<ThemeSettings> {
  const raw = await storedSetting(ctx, "themeSettingsJson");
  if (!raw) return { ...DEFAULT_THEME_SETTINGS };
  // Har taraf alag parhi jati hai — ek hisa kharab ya ajnabi
  // ho to sirf wahi Lofty Green aata hai, dusri taraf ka save
  // shuda rang waisa hi rehta hai.
  try {
    const stored = JSON.parse(raw) as Record<string, unknown>;
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      const main = themeIdSchema.safeParse(stored.mainTheme);
      const owner = themeIdSchema.safeParse(stored.ownerTheme);
      const branch = themeIdSchema.safeParse(stored.branchTheme);
      return {
        mainTheme: main.success ? main.data : "green",
        ownerTheme: owner.success ? owner.data : "green",
        branchTheme: branch.success ? branch.data : "green",
        locked: stored.locked === true,
      };
    }
  } catch {
    /* unreadable saved value falls back to Lofty Green */
  }
  return { ...DEFAULT_THEME_SETTINGS };
}
const BACKUP_TABLES: { name: string; table: unknown }[] = [
  { name: "categories", table: schema.categories },
  { name: "items", table: schema.items },
  { name: "itemIngredients", table: schema.itemIngredients },
  { name: "bills", table: schema.bills },
  { name: "billLines", table: schema.billLines },
  { name: "billIngredientUsage", table: schema.billIngredientUsage },
  { name: "settings", table: schema.settings },
  { name: "cashMovements", table: schema.cashMovements },
  { name: "voidApprovals", table: schema.voidApprovals },
  { name: "cashSummaries", table: schema.cashSummaries },
  { name: "managerExpenses", table: schema.managerExpenses },
  { name: "staff", table: schema.staff },
  { name: "attendance", table: schema.attendance },
  { name: "staffPunches", table: schema.staffPunches },
  { name: "stockItems", table: schema.stockItems },
  { name: "suppliers", table: schema.suppliers },
  { name: "wasteLog", table: schema.wasteLog },
  { name: "refunds", table: schema.refunds },
  { name: "dailyInventorySheets", table: schema.dailyInventorySheets },
  { name: "dailyInventoryLines", table: schema.dailyInventoryLines },
  { name: "inventoryCatalog", table: schema.inventoryCatalog },
  // Poora check v281 band: additionalOrders bhi copy mein
  // hai — pehle ye hisa copy se bahar tha, wapas daalne
  // par is ka purana kaam waisa hi para rehta tha. Purani
  // copy mein ye hisa na ho to wapas daalne par ye waisa
  // hi rehta hai, kuch mit-ta nahi.
  { name: "additionalOrders", table: schema.additionalOrders },
  { name: "inventoryReceipts", table: schema.inventoryReceipts },
  { name: "storeStockItems", table: schema.storeStockItems },
  { name: "purchaseRequests", table: schema.purchaseRequests },
  { name: "sentInventory", table: schema.sentInventory },
];
// Storage (owner order 2026-12-23: "storage ka alag option
// banao, kitni storage hai, kitni bhar gayi, kitni khaali"):
// sirf Owner/Manager. Used hamesha asal recordon se gina jata
// hai — har table ki har line ka asal size jod kar, koi
// andaza ya jhoota number nahi. Total wohi hai jo manager
// khud likhta hai (jo database/server plan liya, us ki GB);
// total likha hi na ho to Free bhi nahi banta, screen saaf
// bolti hai pehle total likho. Yehi ginti SQLite wali copy
// aur PostgreSQL walay package dono par ek jaisi chalti hai.
// Storage upgrade (owner order 2026-12-23, "Storage ko aur
// upgrade kr"): har record ek hi dafa gina jata hai aur saath
// saath apni branch ke hisay mein bhi jata hai, taake screen
// par branch-wise aur record-wise dono hisaab saaf dikhe.
// Bill ki lines apne bill ki branch mein, inventory lines
// apni sheet ki branch mein. Menu, store stock, backups aur
// system settings kisi ek branch ki nahi hain — woh "Shared /
// System" mein alag dikhti hain, kisi branch par jhoota bojh
// nahi dalta aur kuch do baar nahi gina jata.
type StorageRecordKind = "bills" | "cash" | "inventory" | "staff" | "other";
type StorageBranchKind = "branchCode" | "bill" | "sheet" | "shared";
// Storage select-delete (owner order 2026-12-23: "storage
// mein aisa system rakho, agar main koi cheez delete karna
// chahoon to usko select karke delete bhi kar sakoon"):
// sirf Owner/Manager. Har group ka pakka key hai; delete
// sirf wohi table hoti hai jis par deletable laga hai.
// Menu, logins/passwords, settings aur system hamesha
// Protected hain — Storage se kabhi delete nahi hote,
// galti se tick bhi nahi lag sakta. Naamon wali listain
// (staff ke naam, supplier list, inventory item list,
// Store Stock list) bhi protected hain; sirf un ke record
// (haazri, kharcha, inventory sheet waghera) delete hote
// hain, taake dukaan ka kaam dobara khara ho sake.
type StorageGroupKey =
  | "bills"
  | "cash"
  | "menu"
  | "inventory"
  | "staff"
  | "expenses"
  | "backups"
  | "system";
const storageDeleteCategorySchema = z.enum([
  "bills",
  "cash",
  "inventory",
  "staff",
  "expenses",
  "backups",
]);
type StorageTable = {
  table: unknown;
  branch: StorageBranchKind;
  kind: StorageRecordKind;
  deletable: boolean;
};
const storageTable = (
  table: unknown,
  branch: StorageBranchKind,
  kind: StorageRecordKind,
  deletable = false,
): StorageTable => ({ table, branch, kind, deletable });
const STORAGE_GROUPS: {
  key: StorageGroupKey;
  label: string;
  tables: StorageTable[];
}[] = [
  {
    key: "bills",
    label: "Bills & Orders",
    tables: [
      storageTable(schema.bills, "branchCode", "bills", true),
      storageTable(schema.billLines, "bill", "bills", true),
      storageTable(schema.billIngredientUsage, "branchCode", "bills", true),
    ],
  },
  {
    key: "cash",
    label: "Cash In / Cash Out",
    tables: [
      storageTable(schema.cashMovements, "branchCode", "cash", true),
      storageTable(schema.cashSummaries, "branchCode", "cash", true),
      storageTable(schema.voidApprovals, "branchCode", "cash", true),
    ],
  },
  {
    // Protected: menu kabhi Storage se delete nahi hota.
    key: "menu",
    label: "Menu",
    tables: [
      storageTable(schema.categories, "shared", "other"),
      storageTable(schema.items, "shared", "other"),
      storageTable(schema.itemIngredients, "shared", "other"),
    ],
  },
  {
    key: "inventory",
    label: "Inventory & Stock",
    tables: [
      storageTable(schema.stockItems, "branchCode", "inventory", true),
      storageTable(schema.dailyInventorySheets, "branchCode", "inventory", true),
      storageTable(schema.dailyInventoryLines, "sheet", "inventory", true),
      // Item list protected — naam rehte hain.
      storageTable(schema.inventoryCatalog, "shared", "inventory"),
      storageTable(schema.additionalOrders, "branchCode", "inventory", true),
      storageTable(schema.inventoryReceipts, "branchCode", "inventory", true),
      // Store Stock list protected — naam rehte hain.
      storageTable(schema.storeStockItems, "shared", "inventory"),
      storageTable(schema.purchaseRequests, "shared", "inventory", true),
      storageTable(schema.sentInventory, "branchCode", "inventory", true),
    ],
  },
  {
    key: "staff",
    label: "Staff & Check-In",
    tables: [
      // Staff ke naam protected — sirf haazri/check-in record.
      storageTable(schema.staff, "branchCode", "staff"),
      storageTable(schema.attendance, "branchCode", "staff", true),
      storageTable(schema.staffPunches, "branchCode", "staff", true),
    ],
  },
  {
    key: "expenses",
    label: "Expenses, Suppliers, Waste & Refunds",
    tables: [
      storageTable(schema.managerExpenses, "branchCode", "other", true),
      // Supplier list protected — naam/number rehte hain.
      storageTable(schema.suppliers, "shared", "other"),
      storageTable(schema.wasteLog, "branchCode", "other", true),
      storageTable(schema.refunds, "branchCode", "other", true),
    ],
  },
  {
    key: "backups",
    label: "Backups",
    tables: [storageTable(schema.dailyBackups, "shared", "other", true)],
  },
  {
    // Protected: settings, logins, passwords, security —
    // Storage se kabhi delete nahi hote.
    key: "system",
    label: "Settings & System",
    tables: [
      storageTable(schema.settings, "shared", "other"),
      storageTable(schema.branchPresence, "branchCode", "other"),
      storageTable(schema.securityEvents, "branchCode", "other"),
      storageTable(schema.authSessions, "branchCode", "other"),
      storageTable(schema.loginAttempts, "shared", "other"),
      storageTable(schema.securityState, "shared", "other"),
      storageTable(schema.processedClientRefs, "shared", "other"),
    ],
  },
];
const storageBucketResponse = z.object({
  records: z.number(),
  bytes: z.number(),
  sharePct: z.number(),
  billRecords: z.number(),
  cashRecords: z.number(),
  inventoryRecords: z.number(),
  staffRecords: z.number(),
  otherRecords: z.number(),
});
const storageResponse = z.object({
  totalBytes: z.number(),
  usedBytes: z.number(),
  freeBytes: z.number().nullable(),
  overBytes: z.number(),
  usedPct: z.number().nullable(),
  freePct: z.number().nullable(),
  // Warning ki haddain server se pakki: 75% par warning,
  // 90% par critical, 100% full, us se oopar over. Total
  // likha na ho to not_set — Free ka jhoota number kabhi nahi.
  status: z.enum([
    "not_set",
    "healthy",
    "warning",
    "critical",
    "full",
    "over",
  ]),
  totalRecords: z.number(),
  measuredAt: z.string(),
  groups: z.array(
    z.object({
      key: z.string(),
      label: z.string(),
      records: z.number(),
      bytes: z.number(),
      sharePct: z.number(),
      // Select-delete: is group mein kitna hissa tick karke
      // delete ho sakta hai, aur group delete wala hai bhi
      // ya Protected hai (Menu / Settings & System).
      deletable: z.boolean(),
      deletableRecords: z.number(),
      deletableBytes: z.number(),
    }),
  ),
  // Har saved backup alag bhi select ho sakta hai.
  backups: z.array(
    z.object({
      id: z.number(),
      backupDate: z.string(),
      kind: z.string(),
      totalRecords: z.number(),
      sizeBytes: z.number(),
      bytes: z.number(),
    }),
  ),
  branches: z.array(
    storageBucketResponse.extend({
      code: z.string(),
      name: z.string(),
      active: z.boolean(),
    }),
  ),
  shared: storageBucketResponse,
});
type StorageBucket = {
  records: number;
  bytes: number;
  billRecords: number;
  cashRecords: number;
  inventoryRecords: number;
  staffRecords: number;
  otherRecords: number;
};
const emptyStorageBucket = (): StorageBucket => ({
  records: 0,
  bytes: 0,
  billRecords: 0,
  cashRecords: 0,
  inventoryRecords: 0,
  staffRecords: 0,
  otherRecords: 0,
});
async function measureStorage(
  ctx: Ctx,
): Promise<z.infer<typeof storageResponse>> {
  const db = ctx.db<typeof schema>();
  const encoder = new TextEncoder();
  const branchList = await loadBranches(ctx);
  const branchBuckets = new Map<
    string,
    StorageBucket & { code: string; name: string; active: boolean }
  >(
    branchList.map((branch) => [
      branch.code,
      {
        ...emptyStorageBucket(),
        code: branch.code,
        name: branch.name,
        active: branch.active,
      },
    ]),
  );
  const shared = emptyStorageBucket();
  // Bill lines / inventory lines par branch code nahi hota —
  // un ki branch apne bill / sheet se milti hai.
  const billBranchById = new Map<number, string>();
  for (const row of await db
    .select({ id: schema.bills.id, branchCode: schema.bills.branchCode })
    .from(schema.bills)) {
    billBranchById.set(row.id, row.branchCode.trim());
  }
  const sheetBranchById = new Map<number, string>();
  for (const row of await db
    .select({
      id: schema.dailyInventorySheets.id,
      branchCode: schema.dailyInventorySheets.branchCode,
    })
    .from(schema.dailyInventorySheets)) {
    sheetBranchById.set(row.id, row.branchCode.trim());
  }
  const bucketFor = (code: string): StorageBucket => {
    if (!code) return shared;
    let bucket = branchBuckets.get(code);
    if (!bucket) {
      // Purani / band branch ka code record par reh gaya ho to
      // woh record bhi saaf dikhe, shared mein chhupay nahi.
      bucket = {
        ...emptyStorageBucket(),
        code,
        name: code,
        active: false,
      };
      branchBuckets.set(code, bucket);
    }
    return bucket;
  };
  const groups: {
    key: StorageGroupKey;
    label: string;
    records: number;
    bytes: number;
    deletable: boolean;
    deletableRecords: number;
    deletableBytes: number;
  }[] = [];
  const backupItems: {
    id: number;
    backupDate: string;
    kind: string;
    totalRecords: number;
    sizeBytes: number;
    bytes: number;
  }[] = [];
  let usedBytes = 0;
  let totalRecords = 0;
  for (const group of STORAGE_GROUPS) {
    let records = 0;
    let bytes = 0;
    let deletableRecords = 0;
    let deletableBytes = 0;
    for (const entry of group.tables) {
      const rows = await db
        .select()
        .from(entry.table as typeof schema.bills);
      records += rows.length;
      for (const row of rows) {
        const record = row as Record<string, unknown>;
        const rowBytes = encoder.encode(JSON.stringify(row)).length;
        bytes += rowBytes;
        if (entry.deletable) {
          deletableRecords += 1;
          deletableBytes += rowBytes;
        }
        if (group.key === "backups") {
          backupItems.push({
            id: Number(record.id) || 0,
            backupDate: String(record.backupDate ?? ""),
            kind: String(record.kind ?? ""),
            totalRecords: Number(record.totalRecords) || 0,
            sizeBytes: Number(record.sizeBytes) || 0,
            bytes: rowBytes,
          });
        }
        const code =
          entry.branch === "branchCode"
            ? typeof record.branchCode === "string"
              ? record.branchCode.trim()
              : ""
            : entry.branch === "bill"
              ? (billBranchById.get(Number(record.billId)) ?? "")
              : entry.branch === "sheet"
                ? (sheetBranchById.get(Number(record.sheetId)) ?? "")
                : "";
        const bucket = bucketFor(code);
        bucket.records += 1;
        bucket.bytes += rowBytes;
        if (entry.kind === "bills") bucket.billRecords += 1;
        else if (entry.kind === "cash") bucket.cashRecords += 1;
        else if (entry.kind === "inventory") bucket.inventoryRecords += 1;
        else if (entry.kind === "staff") bucket.staffRecords += 1;
        else bucket.otherRecords += 1;
      }
    }
    groups.push({
      key: group.key,
      label: group.label,
      records,
      bytes,
      deletable: group.tables.some((entry) => entry.deletable),
      deletableRecords,
      deletableBytes,
    });
    usedBytes += bytes;
    totalRecords += records;
  }
  const storedTotal = Number(await storedSetting(ctx, "storageTotalBytes"));
  const totalBytes =
    Number.isFinite(storedTotal) && storedTotal > 0
      ? Math.round(storedTotal)
      : 0;
  const usedPct =
    totalBytes > 0
      ? Math.round((usedBytes / totalBytes) * 100 * 100) / 100
      : null;
  const overBytes =
    totalBytes > 0 ? Math.max(0, usedBytes - totalBytes) : 0;
  const status: z.infer<typeof storageResponse>["status"] =
    totalBytes <= 0
      ? "not_set"
      : overBytes > 0
        ? "over"
        : (usedPct ?? 0) >= 100
          ? "full"
          : (usedPct ?? 0) >= 90
            ? "critical"
            : (usedPct ?? 0) >= 75
              ? "warning"
              : "healthy";
  const sharePct = (bytes: number) =>
    usedBytes > 0 ? Math.round((bytes / usedBytes) * 100 * 100) / 100 : 0;
  return {
    totalBytes,
    usedBytes,
    freeBytes: totalBytes > 0 ? Math.max(0, totalBytes - usedBytes) : null,
    overBytes,
    usedPct,
    freePct:
      usedPct === null
        ? null
        : Math.round(Math.max(0, 100 - usedPct) * 100) / 100,
    status,
    totalRecords,
    measuredAt: new Date().toISOString(),
    groups: groups.map((group) => ({
      ...group,
      sharePct: sharePct(group.bytes),
    })),
    backups: backupItems.sort((a, b) => b.id - a.id),
    branches: [...branchBuckets.values()]
      .map((bucket) => ({ ...bucket, sharePct: sharePct(bucket.bytes) }))
      .sort(
        (a, b) =>
          b.bytes - a.bytes ||
          b.records - a.records ||
          a.name.localeCompare(b.name),
      ),
    shared: { ...shared, sharePct: sharePct(shared.bytes) },
  };
}
const BACKUP_DATE_KEYS = new Set([
  "createdAt",
  "closedAt",
  "updatedAt",
  "submittedAt",
  "editedAt",
  "receivedAt",
  "punchedAt",
  // Pickup waqt (poora check v280): ye do date backup file
  // mein string ban kar aate thay aur wapas laane par date
  // nahi bante thay — Pickup screen par waqt kharab / error
  // aa sakta tha. Ab ye bhi date ban kar hi wapas aate hain,
  // band hai, wapas nahi hile ga.
  "pickupReadyAt",
  "pickupDoneAt",
]);

// Automatic online backups (owner rule 2026-12-17): only two
// kinds — Daily and Weekly. The system itself
// makes each one and keeps it on the server (daily_backups) —
// a scheduled run every night plus a fresh check whenever the
// Owner opens Offline & Backup. One backup per Bahrain day /
// week, refreshed while the period runs so it
// stays fresh; old backups are never deleted. Each kind lists
// separately in Offline & Backup with date, and any backup can
// be downloaded and restored. Before any restore the current
// data is saved as a "before-restore" backup first, so a
// restore can always be undone.
// A backup file must never carry an original branch number or
// the original VAT TRN: the saved branch list, the saved VAT
// number and old Cash Out snapshots inside it get the demo
// numbers before the file is made, downloaded or restored.
//
// Poora check v287 band: code/password backup mein kabhi
// nahi jaata, aur purani copy wapas daalne par aaj ka
// code/password waisa hi rehta hai — screen yehi bolti hai
// aur ab ye sach hai. Pehle settings wali fehrist poori ki
// poori copy mein jaati thi: manager/accounts/store ka
// password (mohar wala), dukaan ka password, worker PIN,
// manzoori wala code — purani copy wapas daalte hi purana
// password wapas aa jata tha aur naya password kaam band
// kar sakta tha, manager bahar band ho sakta tha. Login
// wala Gmail/phone bhi saath band hai, warna password aaj
// ka aur Gmail purana ho kar login toot sakta tha. Data
// file wala nishan (dataEpoch) bhi copy mein nahi jaata aur
// wapas daalne par nahi badalta: pehle nishan badalne par
// device ki mehfooz copy (journal) copy ke baad walay bill
// dobara bhej kar wapas la sakti thi — jo data manager ne
// copy se peeche kiya tha woh khud wapas aa jata tha.
const BACKUP_CREDENTIAL_SETTING_KEYS = new Set([
  "managerPassword",
  "managerEmail",
  "managerPhone",
  "accountsPassword",
  "accountsEmail",
  "accountsPhone",
  "storePassword",
  "storeEmail",
  "storePhone",
  "clearNotificationsPassword",
  "dataEpoch",
]);
const BACKUP_CREDENTIAL_SETTING_PREFIXES = [
  // Shift band wali parchiyan backup mein nahi jaatein —
  // purani copy wapas daalne par woh kisi shift ko
  // band nahi karti (poora check v289).
  "shiftClaim:",
  "branchPw:",
  "branchEmail:",
  "branchPhone:",
  "workerPin:",
  "managerCode:",
];
function isBackupCredentialSettingKey(key: unknown): boolean {
  return (
    typeof key === "string" &&
    (BACKUP_CREDENTIAL_SETTING_KEYS.has(key) ||
      BACKUP_CREDENTIAL_SETTING_PREFIXES.some((p) => key.startsWith(p)))
  );
}
function scrubBranchPhonesInTables(
  tables: Record<string, unknown>,
): Record<string, unknown> {
  const settings = tables["settings"];
  if (Array.isArray(settings)) {
    tables["settings"] = settings.filter(
      (row) =>
        !(
          typeof row === "object" &&
          row !== null &&
          isBackupCredentialSettingKey((row as { key?: unknown }).key)
        ),
    );
    for (const row of tables["settings"] as unknown[]) {
      if (
        typeof row === "object" &&
        row !== null &&
        (row as { key?: unknown }).key === "vatTrn"
      ) {
        (row as { value: string }).value = VAT_TRN;
      }
      if (
        typeof row === "object" &&
        row !== null &&
        (row as { key?: unknown }).key === "branchesJson" &&
        typeof (row as { value?: unknown }).value === "string"
      ) {
        try {
          const list = JSON.parse(
            (row as { value: string }).value,
          ) as unknown;
          if (Array.isArray(list)) {
            (row as { value: string }).value = JSON.stringify(
              list.map((b) =>
                typeof b === "object" &&
                b !== null &&
                typeof (b as Branch).billBase === "number"
                  ? { ...(b as Branch), phone: demoPhoneForBillBase((b as Branch).billBase) }
                  : b,
              ),
            );
          }
        } catch {
          /* an unreadable saved list stays as it is */
        }
      }
    }
  }
  const summaries = tables["cashSummaries"];
  if (Array.isArray(summaries)) {
    for (const row of summaries) {
      if (
        typeof row === "object" &&
        row !== null &&
        typeof (row as { snapshot?: unknown }).snapshot === "string" &&
        (row as { snapshot: string }).snapshot
      ) {
        try {
          const snap = JSON.parse(
            (row as { snapshot: string }).snapshot,
          ) as { branch?: Branch };
          if (snap.branch && typeof snap.branch.billBase === "number") {
            snap.branch = withDemoBranchPhone(snap.branch);
            (row as { snapshot: string }).snapshot = JSON.stringify(snap);
          }
        } catch {
          /* an unreadable snapshot stays as it is */
        }
      }
    }
  }
  return tables;
}
function scrubBackupContent(content: string): string {
  try {
    const parsed = JSON.parse(content) as {
      tables?: Record<string, unknown>;
    };
    if (!parsed.tables) return content;
    parsed.tables = scrubBranchPhonesInTables(parsed.tables);
    return JSON.stringify(parsed);
  } catch {
    return content;
  }
}

async function buildFullBackup(
  ctx: Ctx,
): Promise<{ content: string; totalRecords: number; createdAt: Date }> {
  const db = ctx.db<typeof schema>();
  const tables: Record<string, unknown[]> = {};
  for (const { name, table } of BACKUP_TABLES) {
    const rows = await db.select().from(table as typeof schema.bills);
    tables[name] = rows;
  }
  // Ginti wohi jo file mein asal jaata hai (code/password
  // wali setting file mein hai hi nahi — v287 band).
  const scrubbed = scrubBranchPhonesInTables(tables);
  const totalRecords = Object.values(scrubbed).reduce<number>(
    (sum, rows) => sum + (Array.isArray(rows) ? rows.length : 0),
    0,
  );
  const now = new Date();
  return {
    content: JSON.stringify({
      app: "lofty-pos",
      kind: "full-backup",
      version: 1,
      createdAt: now.toISOString(),
      tables: scrubbed,
    }),
    totalRecords,
    createdAt: now,
  };
}

type DailyBackupInfo = {
  id: number;
  backupDate: string;
  kind: string;
  totalRecords: number;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
};

function dailyBackupInfo(
  row: typeof schema.dailyBackups.$inferSelect,
): DailyBackupInfo {
  return {
    id: row.id,
    backupDate: row.backupDate,
    kind: row.kind,
    totalRecords: row.totalRecords,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function listDailyBackups(ctx: Ctx): Promise<DailyBackupInfo[]> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({
      id: schema.dailyBackups.id,
      backupDate: schema.dailyBackups.backupDate,
      kind: schema.dailyBackups.kind,
      totalRecords: schema.dailyBackups.totalRecords,
      sizeBytes: schema.dailyBackups.sizeBytes,
      createdAt: schema.dailyBackups.createdAt,
      updatedAt: schema.dailyBackups.updatedAt,
    })
    .from(schema.dailyBackups)
    .where(
      inArray(schema.dailyBackups.kind, [
        "daily",
        "weekly",
        "before-restore",
      ]),
    )
    .orderBy(desc(schema.dailyBackups.id));
  return rows.map((row) => ({
    id: row.id,
    backupDate: row.backupDate,
    kind: row.kind,
    totalRecords: row.totalRecords,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

// The two automatic backup kinds (owner rule 2026-12-17):
// Daily (every day) and Weekly (every week) — each made by the
// system itself, one per Bahrain period, listed separately in
// Offline & Backup with date, downloadable and restorable. No
// Monthly, no Yearly.
type BackupKind = "daily" | "weekly";

// Period key for each kind, Bahrain time: today for daily, this
// week's Monday for weekly — both YYYY-MM-DD.
function backupPeriodKeys(now: Date): Record<BackupKind, string> {
  const bh = new Date(now.getTime() + BH_OFFSET_MS);
  const y = bh.getUTCFullYear();
  const m = bh.getUTCMonth();
  const d = bh.getUTCDate();
  const keyOf = (date: Date) => date.toISOString().slice(0, 10);
  const monday = new Date(Date.UTC(y, m, d - ((bh.getUTCDay() + 6) % 7)));
  return {
    daily: keyOf(new Date(Date.UTC(y, m, d))),
    weekly: keyOf(monday),
  };
}

// Make the current Daily / Weekly backups if
// missing, refresh each if older than 30 minutes (or always,
// when forced). The backup content is built once and written to
// every kind that needs it. Old periods are never touched and
// never deleted.
async function ensurePeriodBackups(
  ctx: Ctx,
  force: boolean,
): Promise<{
  daily: DailyBackupInfo;
  periods: Record<BackupKind, string>;
  made: boolean;
}> {
  const db = ctx.db<typeof schema>();
  const periods = backupPeriodKeys(new Date());
  const kinds: BackupKind[] = ["daily", "weekly"];
  const existingByKind = new Map<
    BackupKind,
    typeof schema.dailyBackups.$inferSelect
  >();
  for (const kind of kinds) {
    const row = (
      await db
        .select()
        .from(schema.dailyBackups)
        .where(eq(schema.dailyBackups.backupDate, periods[kind]))
    ).find((r) => r.kind === kind);
    if (row) existingByKind.set(kind, row);
  }
  const needs = kinds.filter((kind) => {
    const existing = existingByKind.get(kind);
    return (
      force ||
      !existing ||
      Date.now() - existing.updatedAt.getTime() > 30 * 60 * 1000
    );
  });
  let daily = existingByKind.get("daily");
  if (needs.length === 0 && daily) {
    return { daily: dailyBackupInfo(daily), periods, made: false };
  }
  const backup = await buildFullBackup(ctx);
  const sizeBytes = new TextEncoder().encode(backup.content).length;
  for (const kind of needs) {
    const existing = existingByKind.get(kind);
    if (existing) {
      await db
        .update(schema.dailyBackups)
        .set({
          content: backup.content,
          totalRecords: backup.totalRecords,
          sizeBytes,
          updatedAt: backup.createdAt,
        })
        .where(eq(schema.dailyBackups.id, existing.id));
      if (kind === "daily") {
        daily = {
          ...existing,
          content: backup.content,
          totalRecords: backup.totalRecords,
          sizeBytes,
          updatedAt: backup.createdAt,
        };
      }
    } else {
      const inserted = await db
        .insert(schema.dailyBackups)
        .values({
          backupDate: periods[kind],
          kind,
          content: backup.content,
          totalRecords: backup.totalRecords,
          sizeBytes,
          createdAt: backup.createdAt,
          updatedAt: backup.createdAt,
        })
        .returning();
      const row = inserted[0];
      if (!row) throw new Error("Backup could not be made. Try again.");
      if (kind === "daily") daily = row;
    }
  }
  if (!daily) throw new Error("Backup could not be made. Try again.");
  await saveSetting(ctx, "lastBackupAt", backup.createdAt.toISOString());
  return { daily: dailyBackupInfo(daily), periods, made: needs.length > 0 };
}

// Save the current data before a restore replaces it, so the
// restore can always be undone from the same list.
async function saveBeforeRestoreBackup(ctx: Ctx): Promise<void> {
  const db = ctx.db<typeof schema>();
  const backup = await buildFullBackup(ctx);
  await db.insert(schema.dailyBackups).values({
    backupDate: bahrainDayKey(backup.createdAt),
    kind: "before-restore",
    content: backup.content,
    totalRecords: backup.totalRecords,
    sizeBytes: new TextEncoder().encode(backup.content).length,
    createdAt: backup.createdAt,
    updatedAt: backup.createdAt,
  });
}

function parseBackupContent(content: string): {
  tables: Record<string, unknown>;
} {
  let parsed: {
    app?: string;
    kind?: string;
    tables?: Record<string, unknown>;
  };
  try {
    parsed = JSON.parse(content) as typeof parsed;
  } catch {
    throw new Error("This is not a Lofty POS backup file.");
  }
  if (
    parsed.app !== "lofty-pos" ||
    parsed.kind !== "full-backup" ||
    !parsed.tables
  ) {
    throw new Error("This is not a Lofty POS backup file.");
  }
  return { tables: parsed.tables };
}

async function restoreBackupTables(
  ctx: Ctx,
  tables: Record<string, unknown>,
  keepToken = "",
): Promise<number> {
  tables = scrubBranchPhonesInTables(tables);
  const db = ctx.db<typeof schema>();
  // Poora check v280 — backup wapas laana band (locked):
  // pehle poori file check hoti hai, phir hi kuch mit-ta hai.
  // Pehle saara data pehle mit jata tha aur kharab file
  // (galat shakal, dohra number, kharab date) beech mein ruk
  // jati thi — data gaya. Ab kharab file saaf mana hoti hai
  // aur maujooda data bilkul nahi hilta. Jo hisa file mein
  // hai hi nahi (purani file) woh bhi nahi mit-ta — sirf
  // file walay hisay badalte hain. Ye band hai, wapas nahi
  // hile ga jab tak owner na kahe.
  const badFile = () => {
    throw new Error(
      "This backup file is damaged, so nothing was restored and no data was changed. Choose a good Lofty POS backup file.",
    );
  };
  const prepared: {
    table: unknown;
    rows: Record<string, unknown>[];
  }[] = [];
  let totalRecords = 0;
  for (const { name, table } of BACKUP_TABLES) {
    if (!(name in tables)) continue;
    const raw = tables[name];
    if (!Array.isArray(raw)) badFile();
    const columns = table as Record<
      string,
      { dataType?: string; notNull?: boolean; hasDefault?: boolean }
    >;
    const columnNames = Object.keys(columns).filter(
      (k) => typeof columns[k] === "object" && columns[k] !== null,
    );
    const seenIds = new Set<unknown>();
    const seenUnique = new Set<string>();
    const rows: Record<string, unknown>[] = [];
    for (const row of raw as unknown[]) {
      if (typeof row !== "object" || row === null || Array.isArray(row))
        badFile();
      const src = row as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of columnNames) {
        if (!(key in src)) continue;
        const value = src[key];
        const col = columns[key];
        if (value === null) {
          if (col?.notNull) badFile();
          out[key] = null;
          continue;
        }
        if (col?.dataType === "date" || BACKUP_DATE_KEYS.has(key)) {
          const d =
            typeof value === "string" || typeof value === "number"
              ? new Date(value)
              : new Date(Number.NaN);
          if (Number.isNaN(d.getTime())) badFile();
          out[key] = d;
        } else if (col?.dataType === "number") {
          if (typeof value !== "number" || !Number.isFinite(value))
            badFile();
          out[key] = value;
        } else if (col?.dataType === "string") {
          if (typeof value !== "string") badFile();
          out[key] = value;
        } else {
          out[key] = value;
        }
      }
      for (const key of columnNames) {
        const col = columns[key];
        if (col?.notNull && !col.hasDefault && !(key in out)) badFile();
      }
      if ("id" in out) {
        if (seenIds.has(out.id)) badFile();
        seenIds.add(out.id);
      }
      if (name === "settings" && "key" in out) {
        if (seenIds.has(`key:${String(out.key)}`)) badFile();
        seenIds.add(`key:${String(out.key)}`);
      }
      // Do jagah ek hi cheez do baar nahi aa sakti (database
      // ki bandish): staff ki ek din ki haazri, dukaan ki ek
      // din ki inventory sheet.
      const uniqueKey =
        name === "attendance"
          ? `${String(out.staffId)}|${String(out.attDate)}`
          : name === "dailyInventorySheets"
            ? `${String(out.branchCode)}|${String(out.invDate)}`
            : "";
      if (uniqueKey) {
        if (seenUnique.has(uniqueKey)) badFile();
        seenUnique.add(uniqueKey);
      }
      rows.push(out);
    }
    prepared.push({ table, rows });
    totalRecords += rows.length;
  }
  if (prepared.length === 0) badFile();
  // Poora check v287 band: aaj ka code/password, login wala
  // Gmail/phone aur data file wala nishan pehle mehfooz kar
  // lo — file walay hisay badalne ke baad ye waisay hi wapas
  // lag jate hain. Purani file mein ye cheezein hon bhi to
  // oopar scrub mein nikal chuki hain, purana password kabhi
  // wapas nahi aata, manager bahar band nahi hota, aur
  // device ki mehfooz copy copy ke baad wala data dobara
  // nahi laati.
  const keptSettings = (await db.select().from(schema.settings)).filter(
    (row) => isBackupCredentialSettingKey(row.key),
  );
  // Check poora: ab file walay hisay badlo. daily_backups
  // backup hisa nahi hai, is liye saved backups kabhi nahi
  // mit-te.
  for (const { table } of [...prepared].reverse()) {
    await db.delete(table as typeof schema.bills);
  }
  for (const { table, rows } of prepared) {
    for (let i = 0; i < rows.length; i += 100) {
      await db
        .insert(table as typeof schema.bills)
        .values(
          rows.slice(i, i + 100) as (typeof schema.bills.$inferInsert)[],
        );
    }
  }
  for (const { table } of prepared) {
    if (!("id" in (table as Record<string, unknown>))) continue;
    const tableName = getTableName(table as typeof schema.bills);
    await db.execute(
      sql`SELECT setval(pg_get_serial_sequence(${tableName}, 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM ${sql.identifier(tableName)}), 1), 1), (SELECT MAX(id) IS NOT NULL FROM ${sql.identifier(tableName)})) WHERE pg_get_serial_sequence(${tableName}, 'id') IS NOT NULL`,
    );
  }
  for (const row of keptSettings) {
    await db
      .insert(schema.settings)
      .values({ key: row.key, value: row.value })
      .onConflictDoUpdate({
        target: schema.settings.key,
        set: { value: row.value },
      });
  }
  // Poora check v289 band: backup wapas laane ke baad purani
  // shift wali parchiyan saaf — wapas aaya hua data apni
  // Cash In / Cash Out khud band nahi karta.
  await db
    .delete(schema.settings)
    .where(sql`key LIKE 'shiftClaim:%'`);
  // Security (owner order 2026-12-18): every other login
  // session ends on a restore and the restore itself lands
  // in Security Events. The audit log, sessions and
  // two-factor secret are not backup tables, so a restore
  // never wipes or revives them; codes/passwords stay as
  // they are now (v287 band above).
  const keep = keepToken ? await findAuthSession(ctx, keepToken) : null;
  await revokeSessions(ctx, { exceptId: keep?.id });
  await logSecurityEvent(ctx, {
    kind: "backup_restored",
    role: "manager",
    title: "Backup restored",
    detail: "All other login sessions were ended.",
  });
  ctx.invalidateQueries();
  return totalRecords;
}


// Notifications list builder (owner order 2026-12-17): har
// section ko apni related notifications — Manager ko manager
// related sab, Finance/Accounts ko finance related, Store
// Keeper ko store related; branch ko kabhi nahi. The list is
// worked out live from the real records; cleared ids (manager
// password se clear ki hui) settings mein rehti hain aur list
// se hat jati hain. Backup notification tab aati hai jab poore
// din / poore week ka data collect ho jaye (din khatm hone ke
// baad wali Daily backup, week khatm hone ke baad wali Weekly).
type NotificationRole = "manager" | "accounts" | "store";
type ManagerNotificationRow = {
  id: string;
  kind: string;
  priority: "urgent" | "warning" | "info";
  title: string;
  detail: string;
  branchCode: string;
  branchName: string;
  target: string;
  amountFils: number;
  createdAt: string;
};

async function notificationRoleOf(
  ctx: Ctx,
  token: string,
): Promise<NotificationRole | null> {
  if (await isManagerToken(ctx, token)) return "manager";
  if ((await accountsAuthKind(ctx, token)) !== null) return "accounts";
  if (await isStoreToken(ctx, token)) return "store";
  return null;
}

async function clearedNotificationIds(
  ctx: Ctx,
  role: NotificationRole,
): Promise<Set<string>> {
  try {
    const raw = await storedSetting(ctx, `notificationsCleared:${role}`);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(
      Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === "string")
        : [],
    );
  } catch {
    return new Set();
  }
}

async function buildNotifications(
  ctx: Ctx,
  role: NotificationRole,
): Promise<ManagerNotificationRow[]> {
  const isManager = role === "manager";
  const isAccounts = role === "accounts";
  const isStore = role === "store";
  const db = ctx.db<typeof schema>();
  const branches = await loadBranches(ctx);
  const todayKey = bahrainDayKey(new Date());
  const todayStart = bahrainDayStart(0);
  const bdLabel = (fils: number) =>
    `BD ${(Math.abs(fils) / 1000).toFixed(3)}`;
  const branchLabel = (code: string) =>
    code ? `Lofty ${branchNameOf(code, branches)} Branch` : "";
  type Notif = {
    id: string;
    kind: string;
    priority: "urgent" | "warning" | "info";
    title: string;
    detail: string;
    branchCode: string;
    branchName: string;
    target: string;
    amountFils: number;
    createdAt: string;
  };
  const list: Notif[] = [];
  const push = (n: Partial<Notif> & Pick<Notif, "id" | "kind" | "title">) =>
    list.push({
      priority: "info",
      detail: "",
      branchCode: "",
      branchName: "",
      target: "",
      amountFils: 0,
      createdAt: todayStart.toISOString(),
      ...n,
    });
  const itemsDetail = (raw: string): string => {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return "";
      return parsed
        .map((it) => {
          const row = it as Record<string, unknown>;
          const name = String(row.itemName ?? "").trim();
          const qty = String(
            row.requiredText ?? row.receivedText ?? row.quantityText ?? "",
          ).trim();
          return name ? (qty ? `${name} — ${qty}` : name) : "";
        })
        .filter(Boolean)
        .slice(0, 6)
        .join(", ");
    } catch {
      return "";
    }
  };

  // ---- Waiting for the manager code (manager only) ----
  if (isManager) {
    const rows = await db
      .select()
      .from(schema.voidApprovals)
      .where(eq(schema.voidApprovals.status, "pending"))
      .orderBy(desc(schema.voidApprovals.id))
      .limit(30);
    const billIds = [
      ...new Set(rows.map((r) => r.billId).filter((id) => id > 0)),
    ];
    const billRows = billIds.length
      ? await db
          .select()
          .from(schema.bills)
          .where(inArray(schema.bills.id, billIds))
      : [];
    const billById = new Map(billRows.map((b) => [b.id, b]));
    // Offline short/over Cash Out sync par summary bill bhi
    // save hota hai aur manager-review approval row bhi banta
    // hai — ek hi Cash Out ki do notifications nahi (owner
    // order 2026-12-18). Saved summary wali notification
    // rehti hai; usi count ki review-approval notification
    // nahi banti.
    const recentSummaries = await db
      .select()
      .from(schema.cashSummaries)
      .orderBy(desc(schema.cashSummaries.id))
      .limit(60);
    for (const r of rows) {
      const live = await loadVoidApproval(ctx, r.id);
      if (!live || live.status !== "pending") continue;
      const base = {
        branchCode: r.branchCode,
        branchName: branchNameOf(r.branchCode, branches),
        target: "approvals",
        priority: "urgent" as const,
        createdAt: r.createdAt.toISOString(),
      };
      if (r.kind === "cashout") {
        const alreadySaved = recentSummaries.some(
          (s) =>
            s.branchCode === r.branchCode &&
            s.countedFils === r.countedFils &&
            s.expectedFils === r.expectedFils &&
            s.differenceFils === r.differenceFils &&
            Math.abs(s.createdAt.getTime() - r.createdAt.getTime()) <
              10 * 60 * 1000,
        );
        if (alreadySaved) continue;
        const shortOver =
          r.differenceFils < 0
            ? `SHORT by ${bdLabel(r.differenceFils)}`
            : `OVER by ${bdLabel(r.differenceFils)}`;
        push({
          ...base,
          id: `approval:${r.id}`,
          kind: "cashout-approval",
          title: `Cash Out problem — ${shortOver}`,
          detail: `${branchLabel(r.branchCode)} · Counted ${bdLabel(r.countedFils)} · Expected ${bdLabel(r.expectedFils)} · Waiting for manager code.${r.reasonOption ? ` Reason: ${r.reasonOption}.` : ""}${
            r.managerReason.trim()
              ? ` ${r.managerReason.trim()}`
              : " Branch has not written the Reason / Incident Report yet."
          }`,
          amountFils: r.differenceFils,
        });
      } else if (r.kind === "logout") {
        // Dead Branch Logout request from before the password
        // was removed: never notified, never approvable.
        continue;
      } else {
        const bill = billById.get(r.billId);
        if (!bill || (bill.status !== "paid" && bill.status !== "open"))
          continue;
        const isCancel = bill.status === "open";
        push({
          ...base,
          id: `approval:${r.id}`,
          kind: isCancel ? "cancel-approval" : "void-approval",
          title: isCancel
            ? "Cancel Order waiting for manager"
            : "Void Bill waiting for manager",
          detail: `${branchLabel(r.branchCode)} · Bill ${bill.billNo} · ${bill.orderType} · ${bdLabel(bill.totalFils)} · Waiting for manager code.${r.reasonOption ? ` Reason: ${r.reasonOption}.` : ""}`,
          amountFils: bill.totalFils,
        });
      }
    }
  }

  // ---- Cash Out manager-approved, branch Finish baaki
  // (owner order 2026-12-21): manager haan kar de to khabar
  // gayab nahi hoti. Pehle khabar sirf pending par thi;
  // manager approve karte hi woh hat jati thi aur saved
  // bill wali khabar tab aati thi jab branch Finish Cash
  // Out dabaye — beech mein khabar bhi gayab, Cash Out
  // Bills mein data bhi gayab. Ab approved Cash Out ki
  // khabar rehti hai (Manager + Accounts, Cash Out qism
  // mein, dabane par Cash Out Bills khulta hai jahan yehi
  // data dikhta hai), aur Finish par saved bill wali
  // khabar us ki jagah le leti hai — ek Cash Out, ek
  // khabar, kabhi gayab nahi. Waqt approval ka hai taake
  // nayi khabar sab se oopar rahe.
  if (!isStore) {
    const approvedRows = await db
      .select()
      .from(schema.voidApprovals)
      .where(
        and(
          eq(schema.voidApprovals.kind, "cashout"),
          eq(schema.voidApprovals.status, "approved"),
        ),
      )
      .orderBy(desc(schema.voidApprovals.id))
      .limit(20);
    if (approvedRows.length) {
      const recentSummaries = await db
        .select()
        .from(schema.cashSummaries)
        .orderBy(desc(schema.cashSummaries.id))
        .limit(60);
      for (const r of approvedRows) {
        const alreadySaved = recentSummaries.some(
          (sum) =>
            sum.branchCode === r.branchCode &&
            sum.countedFils === r.countedFils &&
            sum.expectedFils === r.expectedFils &&
            sum.differenceFils === r.differenceFils &&
            sum.createdAt.getTime() >=
              r.createdAt.getTime() - 10 * 60 * 1000,
        );
        if (alreadySaved) continue;
        const shortOver =
          r.differenceFils < 0
            ? `SHORT by ${bdLabel(r.differenceFils)}`
            : `OVER by ${bdLabel(r.differenceFils)}`;
        push({
          id: `cashout-approved:${r.id}`,
          kind: "cashout-approved",
          priority: "urgent",
          title: `${branchNameOf(r.branchCode, branches)} Branch Cash Out ${shortOver} — Manager approved`,
          detail: `${branchLabel(r.branchCode)} · Counted ${bdLabel(r.countedFils)} · Expected ${bdLabel(r.expectedFils)} · Manager approved — waiting for the branch to press Finish Cash Out. This notification and the Cash Out data stay here; the full Cash Out bill saves in Cash Out Bills on Finish.${r.reasonOption ? ` Reason: ${r.reasonOption}.` : ""}${r.managerReason.trim() ? ` ${r.managerReason.trim()}` : ""}`,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, branches),
          target: "cashout",
          amountFils: r.differenceFils,
          createdAt: r.updatedAt.toISOString(),
        });
      }
    }
  }

  // ---- Cash Out short/over refused / count changed
  // (owner shikayat 2026-12-23: "Mjy notification ni aya
  // jo udr short over hwa"). Pehle khabar sirf pending par
  // thi: manager mana kar de aur branch dobara gin kar
  // exact Cash Out kar de to short/over ki khabar ghanti
  // se bilkul gayab ho jati thi — manager ko pata hi nahi
  // chalta tha ke wahan farq aaya tha. Ab mana ki hui aur
  // ginti badal kar band hui short/over ki khabar bhi
  // rehti hai (Manager + Accounts, pichle 7 din, urgent —
  // badge + sound), branch naam, farq, counted / expected
  // aur branch ki wajah ke saath. Ek hi Cash Out ki do
  // khabrein nahi: wahi ginti Cash Out bill ban kar save
  // ho jaye to saved wali khabar hi rehti hai (offline
  // review mana ho tab bhi), aur ginti badal kar nayi
  // darkhwast ban jaye to purani band wali nahi, nayi
  // wali khabar rehti hai.
  if (!isStore) {
    const weekAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const endedRows = await db
      .select()
      .from(schema.voidApprovals)
      .where(
        and(
          eq(schema.voidApprovals.kind, "cashout"),
          inArray(schema.voidApprovals.status, ["rejected", "cancelled"]),
        ),
      )
      .orderBy(desc(schema.voidApprovals.id))
      .limit(30);
    const endedRecent = endedRows.filter(
      (r) =>
        r.differenceFils !== 0 && r.updatedAt.getTime() >= weekAgoMs,
    );
    if (endedRecent.length) {
      const recentSummaries = await db
        .select()
        .from(schema.cashSummaries)
        .orderBy(desc(schema.cashSummaries.id))
        .limit(60);
      for (const r of endedRecent) {
        const alreadySaved = recentSummaries.some(
          (sum) =>
            sum.branchCode === r.branchCode &&
            sum.countedFils === r.countedFils &&
            sum.expectedFils === r.expectedFils &&
            sum.differenceFils === r.differenceFils &&
            sum.createdAt.getTime() >=
              r.createdAt.getTime() - 10 * 60 * 1000,
        );
        if (alreadySaved) continue;
        if (r.status === "cancelled") {
          // Ginti badal kar nayi darkhwast bani ho to wohi
          // nayi khabar is Cash Out ki khabar hai — purani
          // band ginti ki alag khabar nahi banti.
          const newer = await db
            .select({ id: schema.voidApprovals.id })
            .from(schema.voidApprovals)
            .where(
              and(
                eq(schema.voidApprovals.branchCode, r.branchCode),
                eq(schema.voidApprovals.kind, "cashout"),
                gt(schema.voidApprovals.id, r.id),
              ),
            )
            .limit(1);
          if (newer.length) continue;
        }
        const refused = r.status === "rejected";
        const shortOver =
          r.differenceFils < 0
            ? `SHORT by ${bdLabel(r.differenceFils)}`
            : `OVER by ${bdLabel(r.differenceFils)}`;
        push({
          id: refused ? `cashout-refused:${r.id}` : `cashout-count-changed:${r.id}`,
          kind: refused ? "cashout-refused" : "cashout-count-changed",
          priority: "urgent",
          title: `${branchNameOf(r.branchCode, branches)} Branch Cash Out ${shortOver} — ${refused ? "Manager refused" : "Count changed"}`,
          detail: `${branchLabel(r.branchCode)} · Counted ${bdLabel(r.countedFils)} · Expected ${bdLabel(r.expectedFils)} · ${refused ? "Manager refused this count — Cash Out was not saved with this count, branch recounts." : "This count was closed without saving — Cash Out was not saved with this count."} This short/over notification stays here so the manager can see the difference happened.${r.reasonOption ? ` Reason: ${r.reasonOption}.` : ""}${r.managerReason.trim() ? ` ${r.managerReason.trim()}` : ""}`,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, branches),
          target: "cashout",
          amountFils: r.differenceFils,
          createdAt: r.updatedAt.toISOString(),
        });
      }
    }
  }

  // ---- Security alerts (manager only, owner order
  // 2026-12-18): failed/locked logins, password/code changes,
  // two-factor on/off, refused Clear Notifications and
  // session revoke / logout-all land in the same bell list,
  // from the audit log itself — one event, one notification,
  // tapping opens Settings > Security. Last 7 days only.
  if (isManager) {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const securityKinds = new Set([
      "login_failed",
      "login_locked",
      "password_changed",
      "code_changed",
      "pin_changed",
      "two_factor_on",
      "two_factor_off",
      "clear_notifications_failed",
      "session_revoked",
      "logout_all",
      "session_locked",
      "cashout_offline_review",
      "offline_bill_review",
    ]);
    const eventRows = await db
      .select()
      .from(schema.securityEvents)
      .orderBy(desc(schema.securityEvents.id))
      .limit(80);
    for (const event of eventRows) {
      if (!securityKinds.has(event.kind)) continue;
      if (event.createdAt.getTime() < weekAgo.getTime()) continue;
      push({
        id: `security:${event.id}`,
        kind: `security-${event.kind}`,
        priority:
          event.kind === "login_locked" ||
          event.kind === "clear_notifications_failed"
            ? "urgent"
            : "warning",
        title: event.title,
        detail: event.detail,
        branchCode: event.branchCode,
        branchName: event.branchCode
          ? branchNameOf(event.branchCode, branches)
          : "",
        target: "security",
        createdAt: event.createdAt.toISOString(),
      });
    }
  }

  // ---- Branch offline / back online (manager only, owner
  // order 2026-12-18): heartbeat band = offline notification,
  // heartbeat wapas = back online notification. Ek branch,
  // ek event, ek notification — id transition time se banta
  // hai, refresh / tabs / retries se duplicate nahi.
  if (isManager) {
    const presenceRows = await ensureBranchPresence(ctx, branches);
    const now = new Date();
    const weekAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    const bhTime = (d: Date) =>
      d.toLocaleString("en-GB", {
        timeZone: "Asia/Bahrain",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
    for (const row of presenceRows) {
      const name = branchNameOf(row.branchCode, branches);
      const { status, offlineSince } = presenceStatus(row, now);
      const offlineAt =
        status === "offline"
          ? offlineSince
          : row.lastOfflineAt &&
              row.lastOnlineAt &&
              row.lastOfflineAt.getTime() < row.lastOnlineAt.getTime()
            ? row.lastOfflineAt
            : null;
      if (offlineAt && offlineAt.getTime() > weekAgoMs) {
        // Last seen isi band honay se pehle ki aakhri heartbeat
        // hai (offlineAt se ek minute pehle) — maujooda
        // lastSeenAt nahi, woh baad ki heartbeats se aage badh
        // jata tha aur band wali khabar mein online se baad ka
        // waqt likha aata tha (owner tasveer 2026-12-20:
        // offline 11:35, Last seen 11:45).
        push({
          id: `branch-offline:${row.branchCode}:${offlineAt.getTime()}`,
          kind: "branch-offline",
          priority: "urgent",
          title: `${name} Branch is offline`,
          detail: `${branchLabel(row.branchCode)} · Last seen ${bhTime(new Date(offlineAt.getTime() - BRANCH_OFFLINE_AFTER_MS))}`,
          branchCode: row.branchCode,
          branchName: name,
          target: "branches",
          createdAt: offlineAt.toISOString(),
        });
      }
      if (
        row.lastOnlineAt &&
        row.lastOfflineAt &&
        row.lastOnlineAt.getTime() > row.lastOfflineAt.getTime() &&
        row.lastOnlineAt.getTime() > weekAgoMs
      ) {
        push({
          id: `branch-online:${row.branchCode}:${row.lastOnlineAt.getTime()}`,
          kind: "branch-online",
          priority: "urgent",
          title: `${name} Branch is back online`,
          detail: `${branchLabel(row.branchCode)} · Online ${bhTime(row.lastOnlineAt)}`,
          branchCode: row.branchCode,
          branchName: name,
          target: "branches",
          createdAt: row.lastOnlineAt.toISOString(),
        });
      }
    }
  }

  if (!isStore) {
    // ---- Refunds still to pay ----
    const refundRows = await db
      .select()
      .from(schema.refunds)
      .where(ne(schema.refunds.status, "paid"))
      .orderBy(desc(schema.refunds.id))
      .limit(20);
    for (const r of refundRows) {
      push({
        id: `refund:${r.id}:${r.status}`,
        kind: "refund-pending",
        priority: "warning",
        title:
          r.status === "approved"
            ? "Refund approved — still to pay"
            : "Refund pending",
        detail: `${branchLabel(r.branchCode)} · Bill ${r.billNo} · ${bdLabel(r.amountFils)}${r.reason ? ` · ${r.reason}` : ""} · ${r.refundDate}`,
        branchCode: r.branchCode,
        branchName: branchNameOf(r.branchCode, branches),
        target: "refunds",
        amountFils: r.amountFils,
        createdAt: r.updatedAt.toISOString(),
      });
    }

  }
  if (!isStore) {
    // ---- Cash Out short/over already saved (owner fix
    // 2026-12-18: manager ko notification nahi mila tha).
    // Har short/over Cash Out par notification: approval se
    // save ho, manager code se, ya offline sync se baad mein
    // aaye. Pehle sirf aaj (Bahrain day) ke saved Cash Out
    // aate thay — offline sync purani date ke saath aaye ya
    // din badal jaye to notification gayab ho jata tha, aur
    // priority warning honay se dashboard khulne par sound
    // bhi nahi bajta tha. Ab pichle 7 din, urgent (badge +
    // sound), branch naam title mein. Exact Cash Out par
    // kabhi nahi. Id summary id se hai — duplicate nahi.
    const summaryRows = await db
      .select()
      .from(schema.cashSummaries)
      .orderBy(desc(schema.cashSummaries.id))
      .limit(60);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    for (const s of summaryRows) {
      if (s.createdAt < weekAgo || s.differenceFils === 0) continue;
      push({
        id: `cashout-saved:${s.id}`,
        kind: "cashout-short-over",
        priority: "urgent",
        title:
          s.differenceFils < 0
            ? `${branchNameOf(s.branchCode, branches)} Branch Cash Out SHORT by ${bdLabel(s.differenceFils)}`
            : `${branchNameOf(s.branchCode, branches)} Branch Cash Out OVER by ${bdLabel(s.differenceFils)}`,
        detail: `${branchLabel(s.branchCode)} · Counted ${bdLabel(s.countedFils)} · Expected ${bdLabel(s.expectedFils)}${s.workerName ? ` · ${s.workerName}` : ""}${s.reasonOption ? ` · Reason: ${s.reasonOption}` : ""}${s.managerReason ? ` · ${s.managerReason}` : ""}`,
        branchCode: s.branchCode,
        branchName: branchNameOf(s.branchCode, branches),
        target: "cashout",
        amountFils: s.differenceFils,
        createdAt: s.createdAt.toISOString(),
      });
    }

  }
  if (!isStore) {
    // ---- Void / cancelled bills today, running orders open ----
    // Poora check v289 band: aaj ke Void / Cancelled aur
    // Running Orders ki ginti poori hai — pehle teeno ek hi
    // 200 wali fehrist mein thay, bheed mein ginti kam
    // dikhti thi.
    const billRowsToday = [
      ...(await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.status, "void"))
        .orderBy(desc(schema.bills.id))),
      ...(await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.status, "cancelled"))
        .orderBy(desc(schema.bills.id))),
      ...(await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.status, "open"))
        .orderBy(desc(schema.bills.id))),
    ].filter(
      (b) => b.status === "open" || bahrainDayKey(b.closedAt ?? b.createdAt) === todayKey,
    );
    const todayOf = (b: (typeof billRowsToday)[number]) =>
      bahrainDayKey(b.closedAt ?? b.createdAt) === todayKey;
    const groupBills = (
      status: "void" | "cancelled",
      kind: string,
      title: string,
      target: string,
    ) => {
      const rows = billRowsToday.filter(
        (b) => b.status === status && todayOf(b),
      );
      if (!rows.length) return;
      const total = rows.reduce((sum, b) => sum + b.totalFils, 0);
      const latest = rows[0];
      push({
        id: `${kind}:${todayKey}:${rows.length}:${total}`,
        kind,
        priority: "warning",
        title: `${title} today — ${rows.length}`,
        detail: `${bdLabel(total)} total · ${[...new Set(rows.map((b) => branchLabel(b.branchCode)))].join(", ")}`,
        target,
        amountFils: total,
        createdAt: (latest?.closedAt ?? latest?.createdAt ?? todayStart).toISOString(),
      });
    };
    groupBills(
      "void",
      "void-today",
      "Void Bills",
      isManager ? "void" : "bills",
    );
    groupBills("cancelled", "cancelled-today", "Cancelled Orders", "bills");
    const openRows = billRowsToday.filter((b) => b.status === "open");
    if (openRows.length) {
      const total = openRows.reduce((sum, b) => sum + b.totalFils, 0);
      const newestOpen = openRows[0];
      push({
        id: `running:${openRows.length}:${newestOpen?.id ?? 0}`,
        kind: "running-orders",
        priority: "info",
        title: `Running Orders open — ${openRows.length}`,
        detail: `${bdLabel(total)} unpaid · ${[...new Set(openRows.map((b) => branchLabel(b.branchCode)))].join(", ")}`,
        target: isManager ? "running" : "bills",
        amountFils: total,
        createdAt: (newestOpen?.createdAt ?? todayStart).toISOString(),
      });
    }

  }
  if (!isStore) {
    // ---- Supplier balance due ----
    const supplierRows = await db
      .select()
      .from(schema.suppliers)
      .orderBy(desc(schema.suppliers.balanceDueFils));
    const dueRows = supplierRows.filter((s) => s.balanceDueFils > 0);
    if (dueRows.length) {
      const total = dueRows.reduce((sum, s) => sum + s.balanceDueFils, 0);
      push({
        id: `supplier-due:${dueRows.length}:${total}`,
        kind: "supplier-due",
        priority: "warning",
        title: `Supplier balance due — ${bdLabel(total)}`,
        detail: dueRows
          .slice(0, 5)
          .map((s) => `${s.name} ${bdLabel(s.balanceDueFils)}`)
          .join(", "),
        target: "suppliers",
        amountFils: total,
        createdAt: new Date(
          Math.max(...dueRows.map((s) => s.createdAt.getTime())),
        ).toISOString(),
      });
    }

  }
  // ---- Received Inventory confirms today ----
  const receiptRows = await db
    .select()
    .from(schema.inventoryReceipts)
    .where(eq(schema.inventoryReceipts.receiptDate, todayKey))
    .orderBy(desc(schema.inventoryReceipts.id))
    .limit(10);
  for (const r of receiptRows) {
    push({
      id: `received:${r.id}`,
      kind: "inventory-received",
      title: "Received Inventory confirmed",
      detail: `${branchLabel(r.branchCode)}${itemsDetail(r.items) ? ` · ${itemsDetail(r.items)}` : ""}`,
      branchCode: r.branchCode,
      branchName: branchNameOf(r.branchCode, branches),
      target: isManager ? "stock" : isStore ? "received" : "inventoryReceived",
      createdAt: r.createdAt.toISOString(),
    });
  }

  // ---- Stock sent from store, branch confirm waiting ----
  const sentRows = await db
    .select()
    .from(schema.sentInventory)
    .where(eq(schema.sentInventory.status, "sent"))
    .orderBy(desc(schema.sentInventory.id))
    .limit(10);
  for (const s of sentRows) {
    push({
      id: `sent-waiting:${s.id}`,
      kind: "inventory-sent-waiting",
      priority: "warning",
      title: "Stock sent — branch confirm waiting",
      detail: `Sent to ${branchLabel(s.branchCode)} on ${s.sendDate}${itemsDetail(s.items) ? ` · ${itemsDetail(s.items)}` : ""}`,
      branchCode: s.branchCode,
      branchName: branchNameOf(s.branchCode, branches),
      target: isManager ? "stock" : isStore ? "send" : "inventorySent",
      createdAt: s.createdAt.toISOString(),
    });
  }

  // ---- Waste + expenses today ----
    const wasteRows = await db
      .select()
      .from(schema.wasteLog)
      .where(eq(schema.wasteLog.wasteDate, todayKey))
      .orderBy(desc(schema.wasteLog.id));
    if (wasteRows.length) {
      const total = wasteRows.reduce((sum, w) => sum + w.lossFils, 0);
      push({
        id: `waste:${todayKey}:${wasteRows.length}:${total}`,
        kind: "waste-today",
        title: `Waste today — ${wasteRows.length} entr${wasteRows.length === 1 ? "y" : "ies"}`,
        detail: `Waste loss ${bdLabel(total)} · ${wasteRows
          .slice(0, 4)
          .map((w) => w.itemName)
          .join(", ")}`,
        target: isAccounts ? "profit" : "waste",
        amountFils: total,
        createdAt: (wasteRows[0]?.createdAt ?? todayStart).toISOString(),
      });
    }
    if (!isStore) {
    const expenseRows = await db
        .select()
        .from(schema.managerExpenses)
        .where(eq(schema.managerExpenses.expenseDate, todayKey))
        .orderBy(desc(schema.managerExpenses.id));
      if (expenseRows.length) {
        const total = expenseRows.reduce((sum, e) => sum + e.amountFils, 0);
        push({
          id: `expenses:${todayKey}:${expenseRows.length}:${total}`,
          kind: "expenses-today",
          title: `Expenses today — ${bdLabel(total)}`,
          detail: expenseRows
            .slice(0, 4)
            .map((e) => `${e.name} ${bdLabel(e.amountFils)}`)
            .join(", "),
          target: "expenses",
          amountFils: total,
          createdAt: (expenseRows[0]?.createdAt ?? todayStart).toISOString(),
        });
      }

  }
  if (isManager || isStore) {
    // ---- Daily Inventory sent today ----
    const sheets = await db
      .select()
      .from(schema.dailyInventorySheets)
      .where(
        and(
          eq(schema.dailyInventorySheets.invDate, todayKey),
          eq(schema.dailyInventorySheets.status, "submitted"),
        ),
      )
      .orderBy(desc(schema.dailyInventorySheets.id))
      .limit(20);
    if (sheets.length) {
      const lines = await db
        .select()
        .from(schema.dailyInventoryLines)
        .where(
          inArray(
            schema.dailyInventoryLines.sheetId,
            sheets.map((s) => s.id),
          ),
        );
      for (const s of sheets) {
        const required = lines.filter(
          (l) =>
            l.sheetId === s.id &&
            (l.requiredMilli > 0 || l.requiredText.trim() !== ""),
        );
        push({
          id: `inventory-sent:${s.id}`,
          kind: "inventory-submitted",
          title: "Daily Inventory sent",
          detail: `${branchLabel(s.branchCode)}${s.submittedBy ? ` · sent by ${s.submittedBy}` : ""}${
            required.length
              ? ` · ${required.length} item${required.length === 1 ? "" : "s"} required: ${required
                  .slice(0, 5)
                  .map(
                    (l) =>
                      `${l.itemName}${l.requiredText.trim() ? ` — ${l.requiredText.trim()}` : ""}`,
                  )
                  .join(", ")}`
              : " · nothing required"
          }`,
          branchCode: s.branchCode,
          branchName: branchNameOf(s.branchCode, branches),
          target: isStore ? "received" : "stock",
        createdAt: (s.submittedAt ?? s.updatedAt).toISOString(),
        });
        // Branch edited the sent form (owner order 2026-12-18):
        // one notification per saved edit — the id carries the
        // edit count, so a refresh or sync replay never doubles
        // it, and each new edit rings the bell again. Tap opens
        // the same edited form (branchCode rides along).
        if (s.editCount > 0 && s.editedAt) {
          push({
            id: `inventory-edited:${s.id}:${s.editCount}`,
            kind: "inventory-edited",
            priority: "warning",
            title: "Daily Inventory edited",
            detail: `${branchLabel(s.branchCode)} · sent form edited and saved again${
              required.length
                ? ` · ${required.length} item${required.length === 1 ? "" : "s"} required: ${required
                    .slice(0, 5)
                    .map(
                      (l) =>
                        `${l.itemName}${l.requiredText.trim() ? ` — ${l.requiredText.trim()}` : ""}`,
                    )
                    .join(", ")}`
                : " · nothing required"
            }`,
            branchCode: s.branchCode,
            branchName: branchNameOf(s.branchCode, branches),
            target: isStore ? "received" : "stock",
            createdAt: s.editedAt.toISOString(),
          });
        }
      }
    }

    // ---- Low stock, branch by branch ----
    const stockRows = await db
      .select({
        id: schema.stockItems.id,
        name: schema.stockItems.name,
        branchCode: schema.stockItems.branchCode,
        quantityMilli: schema.stockItems.quantityMilli,
        unit: schema.stockItems.unit,
        lowLimitMilli: schema.stockItems.lowLimitMilli,
        updatedAt: schema.stockItems.updatedAt,
      })
      .from(schema.stockItems);
    const lowByBranch = new Map<string, typeof stockRows>();
    for (const r of stockRows) {
      if (r.lowLimitMilli <= 0 || r.quantityMilli > r.lowLimitMilli)
        continue;
      const arr = lowByBranch.get(r.branchCode) ?? [];
      arr.push(r);
      lowByBranch.set(r.branchCode, arr);
    }
    for (const [code, rows] of lowByBranch) {
      push({
        id: `low-stock:${code}:${rows.map((r) => r.id).join("-")}`,
        kind: "low-stock",
        priority: "warning",
        title: `Low stock — ${branchLabel(code)}`,
        detail: `${rows.length} item${rows.length === 1 ? "" : "s"} at or below the limit: ${rows
          .slice(0, 6)
          .map(
            (r) =>
              `${r.name} ${qtyMilliLabel(r.quantityMilli)} ${r.unit}`,
          )
          .join(", ")}`,
        branchCode: code,
        branchName: branchNameOf(code, branches),
        target: "stock",
        createdAt: new Date(
          Math.max(...rows.map((r) => r.updatedAt.getTime())),
        ).toISOString(),
      });
    }

    // ---- Store stock low / out (only where a limit is set) ----
    const storeRows = await db.select().from(schema.storeStockItems);
    const storeLow = storeRows.filter(
      (r) => r.lowLimitMilli > 0 && r.quantityMilli <= r.lowLimitMilli,
    );
    if (storeLow.length) {
      push({
        id: `store-low:${storeLow.map((r) => r.id).join("-")}`,
        kind: "store-low-stock",
        priority: "warning",
        title: `Store stock low — ${storeLow.length} item${storeLow.length === 1 ? "" : "s"}`,
        detail: storeLow
          .slice(0, 6)
          .map(
            (r) =>
              `${r.name} ${r.quantityText.trim() || `${qtyMilliLabel(r.quantityMilli)} ${r.unit}`}${r.quantityMilli === 0 ? " (OUT OF STOCK)" : ""}`,
          )
          .join(", "),
        target: isStore ? "storeStock" : "stock",
        createdAt: new Date(
          Math.max(...storeLow.map((r) => r.updatedAt.getTime())),
        ).toISOString(),
      });
    }

    // ---- Purchase Required still to buy / ordered ----
    const purchaseRows = await db
      .select()
      .from(schema.purchaseRequests)
      .where(ne(schema.purchaseRequests.status, "received"))
      .orderBy(desc(schema.purchaseRequests.id))
      .limit(20);
    for (const p of purchaseRows) {
      push({
        id: `purchase:${p.id}:${p.status}`,
        kind: "purchase-required",
        priority: "warning",
        title:
          p.status === "ordered"
            ? "Purchase ordered — receiving waiting"
            : "Purchase Required — still to buy",
        detail: `${p.itemName}${p.quantityText.trim() ? ` — ${p.quantityText.trim()}` : ""}${p.supplierName ? ` · Supplier: ${p.supplierName}` : ""}`,
        target: isStore ? "purchase" : "stock",
        createdAt: p.updatedAt.toISOString(),
      });
    }

  }
  if (isManager) {
    // ---- Attendance not marked today ----
    const staffRows = await db
      .select({ id: schema.staff.id })
      .from(schema.staff);
    if (staffRows.length) {
      const markedRows = await db
        .select({ id: schema.attendance.id })
        .from(schema.attendance)
        .where(eq(schema.attendance.attDate, todayKey));
      if (markedRows.length < staffRows.length) {
        push({
          id: `attendance:${todayKey}:${markedRows.length}`,
          kind: "attendance-pending",
          title: "Staff Check-In not marked today",
          detail: `${markedRows.length} of ${staffRows.length} staff marked — ${staffRows.length - markedRows.length} still to mark.`,
          target: "attendance",
          createdAt: todayStart.toISOString(),
        });
      }
    }

  }
  if (!isStore) {
    // ---- Automatic Daily / Weekly backup (owner order
    // 2026-12-17, later): backup notification tab aaye jab
    // poore din ka data collect ho jaye — din khatm hone se
    // pehle wali adhoori Daily backup ki notification nahi.
    // Daily: sab se recent mukammal din ki backup (aaj ki sirf
    // raat 11:55 ke baad, warna kal ki). Weekly: mukammal week
    // ki backup (is week ki sirf Sunday raat 11:55 ke baad,
    // warna pichle week ki). ----
    const backupRows = await db
      .select({
        id: schema.dailyBackups.id,
        backupDate: schema.dailyBackups.backupDate,
        kind: schema.dailyBackups.kind,
        totalRecords: schema.dailyBackups.totalRecords,
        sizeBytes: schema.dailyBackups.sizeBytes,
        createdAt: schema.dailyBackups.createdAt,
        updatedAt: schema.dailyBackups.updatedAt,
      })
      .from(schema.dailyBackups)
      .where(inArray(schema.dailyBackups.kind, ["daily", "weekly"]))
      .orderBy(desc(schema.dailyBackups.backupDate), desc(schema.dailyBackups.id))
      .limit(40);
    const bhNow = new Date(Date.now() + BH_OFFSET_MS);
    const bhMinutes = bhNow.getUTCHours() * 60 + bhNow.getUTCMinutes();
    const dayCollected = bhMinutes >= 23 * 60 + 55;
    const mondayOffset = (bhNow.getUTCDay() + 6) % 7;
    const mondayKey = bahrainDayKey(
      new Date(todayStart.getTime() - mondayOffset * 24 * 60 * 60 * 1000),
    );
    const weekCollected = mondayOffset === 6 && dayCollected;
    const dailyBackup = backupRows.find(
      (b) =>
        b.kind === "daily" &&
        (b.backupDate < todayKey ||
          (b.backupDate === todayKey && dayCollected)),
    );
    const weeklyBackup = backupRows.find(
      (b) =>
        b.kind === "weekly" &&
        (b.backupDate < mondayKey ||
          (b.backupDate === mondayKey && weekCollected)),
    );
    const sizeLabel = (bytes: number) =>
      bytes >= 1024 * 1024
        ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(bytes / 1024))} KB`;
    const backupDayLabel = (key: string) =>
      new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      });
    const collectedAt = (key: string, days: number, updatedAt: Date) => {
      const end = new Date(
        new Date(`${key}T00:00:00Z`).getTime() -
          BH_OFFSET_MS +
          days * 24 * 60 * 60 * 1000,
      );
      return (end.getTime() <= Date.now() ? end : updatedAt).toISOString();
    };
    if (dailyBackup) {
      push({
        id: `backup:daily:${dailyBackup.backupDate}`,
        kind: "backup-daily",
        title: "Daily backup complete — full day data collected",
        detail: `Full day data collected (${backupDayLabel(dailyBackup.backupDate)}) — Daily backup saved online · ${dailyBackup.totalRecords} records · ${sizeLabel(dailyBackup.sizeBytes)}. Tap to open Offline & Backup.`,
        target: "offline",
        createdAt: collectedAt(
          dailyBackup.backupDate,
          1,
          dailyBackup.updatedAt,
        ),
      });
    }
    if (weeklyBackup) {
      push({
        id: `backup:weekly:${weeklyBackup.backupDate}`,
        kind: "backup-weekly",
        title: "Weekly backup complete — full week data collected",
        detail: `Full week data collected (week of ${backupDayLabel(weeklyBackup.backupDate)}) — Weekly backup saved online · ${weeklyBackup.totalRecords} records · ${sizeLabel(weeklyBackup.sizeBytes)}. Tap to open Offline & Backup.`,
        target: "offline",
        createdAt: collectedAt(
          weeklyBackup.backupDate,
          7,
          weeklyBackup.updatedAt,
        ),
      });
    }
  }

  // Newest first, always (owner order 2026-12-19: naya
  // notification sab se top, purana sab se last) — pure time
  // order, descending, for Manager, Accounts and Store Keeper
  // alike; priority only colours the card and rings the bell,
  // it never moves an older notification above a newer one.
  list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return list.slice(0, 80);
}

// Punch one paid bill for a branch — the exact save path the
// counter uses (Cash In gate, bill number in the branch series,
// VAT, split payment, lines). createBill is the only caller.
type PunchBillArgs = {
  orderType: string;
  payment: string;
  splits: { payment: string; amountFils: number }[];
  discountPct: number;
  paidFils: number;
  note: string;
  clientRef: string;
  clientCreatedAt: string;
  lines: { itemId: number; name: string; priceFils: number; qty: number }[];
};

async function punchBill(ctx: Ctx, branch: Branch, args: PunchBillArgs) {
  const db = ctx.db<typeof schema>();
  if (args.clientRef) {
    const existing = await db
      .select()
      .from(schema.bills)
      .where(
        and(
          eq(schema.bills.branchCode, branch.code),
          eq(schema.bills.clientRef, args.clientRef),
        ),
      )
      .limit(1);
    if (existing[0]) {
      // Duplicate offline sync: same bill back, usage counted
      // once (the snapshot is a no-op when rows already exist).
      if (existing[0].status === "paid")
        await snapshotIngredientUsage(ctx, existing[0].id, branch.code);
      return billWithLines(ctx, existing[0].id);
    }
  }
  const gateOpen = await cashEntryGate(
    ctx,
    branch,
    args.clientCreatedAt,
    args.clientRef,
  );
  const subtotalFils = args.lines.reduce(
    (sum, l) => sum + l.priceFils * l.qty,
    0,
  );
  const discountFils = Math.round((subtotalFils * args.discountPct) / 100);
  const totalFils = subtotalFils - discountFils;
  const resolved = resolvePayment(
    args.payment,
    args.paidFils,
    args.splits,
    totalFils,
  );
  const paidFils = resolved.paidFils;
  const changeFils = resolved.changeFils;
  // VAT is fixed at 10% included — never a shop setting.
  const vatFils = totalFils - Math.round(totalFils / (1 + VAT_PCT / 100));
  const punchedAt = clientDate(args.clientCreatedAt);
  // Bill + lines save in ONE transaction (one disk write), and
  // the bill number is allocated inside the insert itself —
  // highest number in the branch series + 1, worked out by the
  // database while it holds the write lock. Bills punched at
  // the same moment can therefore never share a number, and
  // there is no separate counter write slowing the counter
  // (load test 2026-12-17: 12 branches x 100 bills at once —
  // reading max+1 first gave duplicates; a counter row fixed
  // that but added a slow write to every bill).
  const [billRows, lineRows] = await db.transaction(async (tx: any) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(727272)`);
    const billRows = await tx
      .insert(schema.bills)
      .values({
        branchCode: branch.code,
        billNo: sql`(SELECT COALESCE(MAX(bill_no), ${branch.billBase - 1}) + 1 FROM bills WHERE branch_code = ${branch.code} AND bill_no >= ${branch.billBase} AND bill_no < ${branch.billBase + 100000})`,
        orderType: args.orderType,
        payment: resolved.label,
        paymentSplits: totalFils > 0 ? JSON.stringify(resolved.splits) : "",
        subtotalFils,
        discountPct: args.discountPct,
        discountFils,
        totalFils,
        paidFils,
        changeFils,
        vatFils,
        note: args.note,
        status: "paid",
        clientRef: args.clientRef,
        shift: salesShiftOfDate(punchedAt),
        createdAt: punchedAt,
        closedAt: punchedAt,
      })
      .returning();
    const lineRows = await tx
      .insert(schema.billLines)
      .values(
        args.lines.map((line) => ({
          // The bill inserted just above in this same
          // transaction is the branch's newest row; writes
          // serialise, so no other bill can slip between.
          billId: billRows[0].id,
          itemId: line.itemId,
          name: line.name,
          priceFils: line.priceFils,
          qty: line.qty,
        })),
      )
      .returning();
    return [billRows, lineRows];
  });
  const bill = billRows[0];
  if (!bill) throw new Error("Bill could not be saved. Try again.");
  await snapshotIngredientUsage(ctx, bill.id, branch.code);
  if (!gateOpen) {
    // Shift band mila lekin bill device par pehle hi punch
    // ho chuka tha: sale save, dashboard par dikhegi,
    // manager ko review ki khabar — pending atka nahi,
    // sale gayab nahi, khud Cash Out bhi nahi hua.
    await logOfflineEntryReview(
      ctx,
      branch,
      `Offline bill synced — Lofty ${branch.name} Branch`,
      `Bill ${bill.billNo} · BD ${(totalFils / 1000).toFixed(3)} · ${args.orderType} · Punched on the device while internet was off; the shift was closed on the server when it synced, so the sale was saved for manager review instead of being lost.`,
    );
  }
  ctx.invalidateQueries();
  return toBill(bill, lineRows);
}


// Load Test tag: every test bill carries this note and every
// test Cash In this reason, so Delete Test Bills removes
// exactly the test data and nothing real.
const LOAD_TEST_TAG = "LOADTEST-DEMO-20261217";

async function loadTestStatus(ctx: Ctx) {
  const db = ctx.db<typeof schema>();
  const branches = (await loadBranches(ctx)).filter((b) => b.active);
  const rows = await db
    .select()
    .from(schema.bills)
    .where(eq(schema.bills.note, LOAD_TEST_TAG));
  const perBranch = branches.map((branch) => {
    const mine = rows.filter((r) => r.branchCode === branch.code);
    const nos = mine.map((r) => r.billNo);
    return {
      code: branch.code,
      name: branch.name,
      bills: mine.length,
      totalFils: mine.reduce((sum, r) => sum + r.totalFils, 0),
      firstBillNo: nos.length ? Math.min(...nos) : 0,
      lastBillNo: nos.length ? Math.max(...nos) : 0,
      duplicateBillNos: mine.length - new Set(nos).size,
    };
  });
  const perPayment = LOAD_TEST_PAYMENTS.map((payment) => {
    const mine = rows.filter((r) => r.payment === payment);
    return {
      payment,
      bills: mine.length,
      totalFils: mine.reduce((sum, r) => sum + r.totalFils, 0),
    };
  });
  return {
    totalBills: rows.length,
    totalFils: rows.reduce((sum, r) => sum + r.totalFils, 0),
    perBranch,
    perPayment,
  };
}

// Test bills are shared across every payment method (owner
// order 2026-12-17): Cash and Card 15 bills per branch, Jahez,
// Talabat, Keeta, Apple Pay and BenefitPay 14 each — 100 bills
// and BD 1,000 per branch in total.
const LOAD_TEST_PAYMENTS = [
  "Cash",
  "Card",
  "Jahez",
  "Talabat",
  "Keeta",
  "Apple Pay",
  "BenefitPay",
];


// ---- Staff Check-In punches (owner upgrade 2026-12-17) ----
// Professional check-in: staff choose their name from the Staff
// list at the branch and Punch In / Punch Out; every punch is a
// server record (staff_punches), so the branch board (who is in,
// who is out, total hours, late mark) and the Owner/Manager
// report always read the same real punches. A manual name can
// still be typed at the branch (staff_id 0) so nobody is ever
// blocked when the Staff list is not filled yet — it shows in
// the manager report as a manual entry. Duty schedule (owner
// rule 2026-12-17): the manager sets each staff member's duty
// start / end time in the Owner/Manager Staff option only —
// the schedule is never sent to or shown in a branch login.
// Late counts from that staff member's own duty start plus
// the manager's grace minutes (settings, default 15). No duty
// set (or a manual name) = no late mark.
async function loadStaffLateGraceMin(ctx: Ctx): Promise<number> {
  const graceRaw = await storedSetting(ctx, "staffLateGraceMin");
  const grace = graceRaw.trim() === "" ? NaN : Number(graceRaw);
  return Number.isFinite(grace) && grace >= 0 && grace <= 120
    ? Math.round(grace)
    : 15;
}
function dutyStartMinutes(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 60 + min : null;
}
// Minutes after this staff member's duty start the Punch In
// came. Arriving up to 2 hours before the duty start counts
// as early for that duty, never late for yesterday's.
function lateByMinutes(firstIn: Date, dutyStart: string): number {
  const start = dutyStartMinutes(dutyStart);
  if (start === null) return 0;
  const bh = new Date(firstIn.getTime() + BH_OFFSET_MS);
  const t =
    bh.getUTCHours() * 60 + bh.getUTCMinutes() + bh.getUTCSeconds() / 60;
  let relevant = -Infinity;
  for (const candidate of [start - 1440, start, start + 1440]) {
    if (candidate <= t + 120 && candidate > relevant) {
      relevant = candidate;
    }
  }
  return Math.max(0, Math.round(t - relevant));
}

type StaffPunchRow = typeof schema.staffPunches.$inferSelect;
type StaffPersonDay = {
  staffId: number;
  name: string;
  position: string;
  branchCode: string;
  branchName: string;
  manual: boolean;
  // Manager-only duty schedule ("HH:MM" or ""). Internal here:
  // the branch board strips it before answering, only the
  // manager report carries it.
  dutyStart: string;
  dutyEnd: string;
  // in = punched in and not out yet; out = punched in and out;
  // not_in = no Punch In on this day.
  punchStatus: "in" | "out" | "not_in";
  firstInAt: string | null;
  lastOutAt: string | null;
  runningSince: string | null;
  totalMinutes: number;
  late: boolean;
  lateByMinutes: number;
  missingOut: boolean;
  sessions: { inAt: string; outAt: string | null; minutes: number }[];
  punches: { action: "in" | "out"; at: string }[];
};

// One person's day from their punches (previous day included, so
// a night shift crossing midnight counts its hours on both days
// by overlap and a morning Punch Out still closes yesterday's
// Punch In). Hours for a past day with no Punch Out count to
// midnight and are flagged missingOut — never hidden.
function staffPersonDay(
  person: {
    staffId: number;
    name: string;
    position: string;
    branchCode: string;
    branchName: string;
    manual: boolean;
    dutyStart: string;
    dutyEnd: string;
  },
  punches: StaffPunchRow[],
  date: string,
  graceMin: number,
  now: Date,
): StaffPersonDay {
  const sorted = [...punches].sort(
    (a, b) => a.punchedAt.getTime() - b.punchedAt.getTime(),
  );
  const dayStartMs =
    Date.parse(`${date}T00:00:00Z`) - BH_OFFSET_MS;
  const dayEndMs = dayStartMs + 24 * 60 * 60 * 1000;
  const isToday = date === bahrainDayKey(now);
  const uptoMs = isToday ? now.getTime() : dayEndMs;
  const todayPunches = sorted.filter((p) => p.punchDate === date);
  const firstIn = todayPunches.find((p) => p.action === "in");
  const lastOut = [...todayPunches]
    .reverse()
    .find((p) => p.action === "out");
  // Pair In -> Out in order; an Out with no open In is kept in
  // the punch list but adds no hours.
  const sessions: StaffPersonDay["sessions"] = [];
  let openIn: StaffPunchRow | null = null;
  let totalMinutes = 0;
  const overlapMinutes = (fromMs: number, toMs: number): number => {
    const start = Math.max(fromMs, dayStartMs);
    const end = Math.min(toMs, dayEndMs);
    return end > start ? Math.round((end - start) / 60000) : 0;
  };
  for (const punch of sorted) {
    if (punch.punchedAt.getTime() > uptoMs && punch.punchDate !== date) {
      continue;
    }
    if (punch.action === "in") {
      if (
        openIn &&
        punch.punchedAt.getTime() - openIn.punchedAt.getTime() >
          24 * 60 * 60 * 1000
      ) {
        // Yesterday's forgotten Punch Out never blocks today:
        // the old session stays flagged on its own day and the
        // new Punch In opens a fresh session.
        const staleMinutes = overlapMinutes(
          openIn.punchedAt.getTime(),
          dayEndMs,
        );
        if (openIn.punchDate === date || staleMinutes > 0) {
          sessions.push({
            inAt: openIn.punchedAt.toISOString(),
            outAt: null,
            minutes: staleMinutes,
          });
          totalMinutes += staleMinutes;
        }
        openIn = null;
      }
      if (!openIn) openIn = punch;
    } else if (openIn) {
      const minutes = overlapMinutes(
        openIn.punchedAt.getTime(),
        punch.punchedAt.getTime(),
      );
      if (
        openIn.punchDate === date ||
        punch.punchDate === date ||
        minutes > 0
      ) {
        sessions.push({
          inAt: openIn.punchedAt.toISOString(),
          outAt: punch.punchedAt.toISOString(),
          minutes,
        });
        totalMinutes += minutes;
      }
      openIn = null;
    }
  }
  let runningSince: string | null = null;
  let missingOut = false;
  if (openIn && openIn.punchedAt.getTime() <= uptoMs) {
    runningSince = openIn.punchedAt.toISOString();
    const minutes = overlapMinutes(openIn.punchedAt.getTime(), uptoMs);
    sessions.push({
      inAt: openIn.punchedAt.toISOString(),
      outAt: null,
      minutes,
    });
    totalMinutes += minutes;
    missingOut = !isToday;
  }
  const punchStatus: StaffPersonDay["punchStatus"] = runningSince
    ? "in"
    : todayPunches.length > 0
      ? "out"
      : "not_in";
  const lateBy =
    firstIn && todayPunches[0]?.action === "in"
      ? lateByMinutes(firstIn.punchedAt, person.dutyStart)
      : 0;
  return {
    ...person,
    punchStatus,
    firstInAt: firstIn ? firstIn.punchedAt.toISOString() : null,
    lastOutAt: lastOut ? lastOut.punchedAt.toISOString() : null,
    runningSince,
    totalMinutes,
    late: lateBy > graceMin,
    lateByMinutes: lateBy,
    missingOut,
    sessions,
    punches: todayPunches.map((p) => ({
      action: p.action,
      at: p.punchedAt.toISOString(),
    })),
  };
}

const staffPersonDaySchema = z.object({
  staffId: z.number(),
  name: z.string(),
  position: z.string(),
  branchCode: z.string(),
  branchName: z.string(),
  manual: z.boolean(),
  punchStatus: z.enum(["in", "out", "not_in"]),
  firstInAt: z.string().nullable(),
  lastOutAt: z.string().nullable(),
  runningSince: z.string().nullable(),
  totalMinutes: z.number(),
  late: z.boolean(),
  lateByMinutes: z.number(),
  missingOut: z.boolean(),
  sessions: z.array(
    z.object({
      inAt: z.string(),
      outAt: z.string().nullable(),
      minutes: z.number(),
    }),
  ),
  punches: z.array(
    z.object({ action: z.enum(["in", "out"]), at: z.string() }),
  ),
});
// Branch-safe view of a person day: the duty schedule is
// manager-only, so it is stripped before a branch answer.
function branchPersonDay(p: StaffPersonDay) {
  const { dutyStart: _dutyStart, dutyEnd: _dutyEnd, ...rest } = p;
  return rest;
}

// Punches for a day plus the day before (night shift), grouped
// by person key: staff id, or manual name at a branch.
async function loadStaffPunchesAround(
  ctx: Ctx,
  date: string,
  branchCode?: string,
): Promise<StaffPunchRow[]> {
  const db = ctx.db<typeof schema>();
  const prevDate = bahrainDayKey(
    new Date(Date.parse(`${date}T00:00:00Z`) - BH_OFFSET_MS - 86400000),
  );
  const rows = await db
    .select()
    .from(schema.staffPunches)
    .where(
      inArray(schema.staffPunches.punchDate, [prevDate, date]),
    )
    .orderBy(asc(schema.staffPunches.punchedAt));
  return branchCode
    ? rows.filter((r) => r.branchCode === branchCode)
    : rows;
}
function punchesByPerson(
  rows: StaffPunchRow[],
): Map<string, StaffPunchRow[]> {
  const map = new Map<string, StaffPunchRow[]>();
  for (const row of rows) {
    const key =
      row.staffId > 0
        ? `staff:${row.staffId}`
        : `manual:${row.branchCode}:${row.staffName.trim().toLowerCase()}`;
    const list = map.get(key) ?? [];
    list.push(row);
    map.set(key, list);
  }
  return map;
}

export const Actions = {
  listBranches: defineAction({
    description:
      "Every Lofty branch (original branches plus any new shop/branch the manager added in Shop Settings) with name, code, bill series, area, address, phone and active/closed state, plus the shop settings shown on receipts (shop name, company name, VAT ID / TRN, receipt note; VAT stays 10% included fixed). The Branch Login screen lists only active branches; manager and accounts lists include closed branches so old bills and reports stay. Read only — adding, editing, closing or deleting a branch is manager-only in Shop Settings.",
    request: z.object({}),
    response: z.object({
      branches: z.array(branchSchema),
      shopName: z.string(),
      companyName: z.string(),
      vatTrn: z.string(),
      receiptNote: z.string(),
      branchCount: z.number(),
      activeBranchCount: z.number(),
      // Manager-controlled offline mode, read silently by the
      // branch device; never shown in a branch.
      offlineMode: z.boolean(),
    }),
    async handler(ctx) {
      const branches = await loadBranches(ctx);
      const shop = await loadSettings(ctx);
      return {
        branches,
        shopName: shop.shopName,
        companyName: shop.companyName,
        vatTrn: shop.vatTrn,
        receiptNote: shop.receiptNote,
        branchCount: branches.length,
        activeBranchCount: branches.filter((b) => b.active).length,
        offlineMode: await offlineModeEnabled(ctx),
      };
    },
  }),

  branchLogin: defineAction({
    description:
      "Logs in one Lofty branch with its Gmail or phone number plus password (either one works with the same password) and returns the branch with a session token and the branch's live Cash In shift state from the server, so Cash In done on any phone, browser or computer shows open here at once and is never asked again until Cash Out. Until the manager sets the branch's real Gmail/phone + password in the Manager dashboard Branch Passwords section, the small demo login shown on the login screen (per-branch demo Gmail/phone + demo password) opens it for checking. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: z.object({
      branchCode: z.string().trim().min(1).max(10),
      identifier: z
        .string()
        .trim()
        .min(1, "Enter your Gmail or phone number")
        .max(120),
      password: z.string().min(1, "Enter your password").max(60),
      // Device/browser label for Settings > Security > Active
      // Sessions (e.g. "iPhone · Safari"); empty on old apps.
      device: z.string().trim().max(80).default(""),
    }),
    // pinHash: the branch worker PIN hash for the device, so the
    // PIN pad checks on the device itself with no internet and
    // never sits on "Checking PIN…" (owner video 2026-12-17).
    // Only sent after a correct branch login; the PIN itself
    // never leaves the server.
    response: z.object({
      branch: branchSchema,
      token: z.string(),
      pinHash: z.string(),
      shiftCodes: shiftCodeBundleSchema,
      // Ek Cash In har jagah (owner order 2026-12-20): login
      // jawab ke saath server ki asal Cash In halat bhi jaati
      // hai. Ek phone/browser/computer par Cash In ho chuka
      // ho to doosri jagah, Safari ho ya manager khud dukaan
      // mein aaye, wohi khula haal pehli screen par aata hai
      // — Cash In dobara nahi manga jata, sau jagah khulay
      // tab bhi nahi, jab tak Cash Out na ho.
      shift: shiftStatusSchema,
    }),
    async handler(ctx, args) {
      const branch = await findBranch(ctx, args.branchCode);
      if (!branch.active) {
        throw new Error(
          "This branch is closed. Login is off for this branch — the manager can open it again in Shop Settings.",
        );
      }
      // Login Protection (owner order 2026-12-18): repeated
      // wrong attempts lock this branch login on the server.
      await requireLoginNotLocked(
        ctx,
        loginAttemptKey("branch", branch.code),
      );
      const stored = await storedPasswordHash(ctx, branch);
      let loginOk = false;
      if (!stored) {
        loginOk =
          identifierMatches(
            args.identifier,
            demoBranchEmail(branch),
            demoBranchPhone(branch),
          ) && args.password === demoPassword(branch);
      } else {
        const email = await storedSetting(ctx, `branchEmail:${branch.code}`);
        const phone = await storedSetting(ctx, `branchPhone:${branch.code}`);
        const given = await sha256(
          `lofty-pos:${branch.code}:${args.password}`,
        );
        // A branch whose real password was set before Gmail/phone
        // login existed has no stored Gmail/phone yet: the correct
        // password still opens it until the manager sets them.
        const identityOk =
          (!email && !phone) ||
          identifierMatches(args.identifier, email, phone);
        loginOk = given === stored && identityOk;
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "branch",
          branchCode: branch.code,
          branchName: branch.name,
          identifier: args.identifier,
        });
        if (lockMs > 0) throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      // Login jawab foran (2026-12-19): the bookkeeping writes
      // and the token/PIN/shift-code reads run together, never
      // one after another in a queue.
      const [, token, pinHash, shiftCodes, shift] = await Promise.all([
        Promise.all([
          recordLoginSuccess(ctx, "branch", branch.code),
          logSecurityEvent(ctx, {
            kind: "login_success",
            role: "branch",
            branchCode: branch.code,
            title: `Lofty ${branch.name} Branch login`,
            detail: args.device.trim(),
          }),
        ]),
        createAuthSession(ctx, "branch", branch.code, args.device),
        workerPinHash(ctx, branch),
        shiftCodeBundle(ctx),
        loadShiftStatus(ctx, branch),
      ]);
      return { branch: { ...branch }, token, pinHash, shiftCodes, shift };
    },
  }),

  branchLoginStatus: defineAction({
    description:
      "Tells whether a branch is still on its demo login (manager has not set its real Gmail/phone + password yet), so the login screen shows the small demo login box only while the demo is active.",
    request: z.object({ branchCode: z.string().trim().min(1).max(10) }),
    response: z.object({ demoActive: z.boolean() }),
    async handler(ctx, args) {
      const branch = await findBranch(ctx, args.branchCode);
      return {
        demoActive:
          branch.active &&
          (await storedPasswordHash(ctx, branch)) === null,
      };
    },
  }),

  branchSession: defineAction({
    description:
      "Checks a saved branch session token and returns the logged-in branch, the worker PIN hash and Morning/Night Shift Code hashes so the device checks stay current for offline Daily Inventory, Cash In and punching, and the branch's live Cash In shift state from the server so a saved login reopened on any phone, browser or computer shows Cash In already done — never asked again until Cash Out.",
    request: z.object({ ...branchAuth }),
    response: z.object({
      branch: branchSchema,
      pinHash: z.string(),
      shiftCodes: shiftCodeBundleSchema,
      shift: shiftStatusSchema,
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const [pinHash, shiftCodes, shift] = await Promise.all([
        workerPinHash(ctx, branch),
        shiftCodeBundle(ctx),
        loadShiftStatus(ctx, branch),
      ]);
      return { branch: { ...branch }, pinHash, shiftCodes, shift };
    },
  }),

  getPrinterSettings: defineAction({
    description:
      "Loads the logged-in branch's receipt and printer settings (paper, copies, margins, fit, colour, quality); defaults to the Lofty counter Thermal 80mm Tax Invoice profile.",
    request: z.object({ ...branchAuth }),
    response: z.object({ settings: printerSettingsSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return { settings: await loadPrinterSettings(ctx, branch) };
    },
  }),

  savePrinterSettings: defineAction({
    description:
      "Saves the logged-in branch's receipt and printer settings; only that branch's counter is affected. Print tools and print log stay in the branch Settings.",
    request: z.object({
      clientRef: clientRefField,
      ...branchAuth,
      settings: printerSettingsSchema,
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({ settings: printerSettingsSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ settings: z.infer<typeof printerSettingsSchema> }>(ctx, "savePrinterSettings", args.clientRef);
      if (doneV285) return doneV285;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      const db = ctx.db<typeof schema>();
      await db
        .insert(schema.settings)
        .values({
          key: `printer:${branch.code}`,
          value: JSON.stringify(args.settings),
        })
        .onConflictDoUpdate({
          target: schema.settings.key,
          set: { value: JSON.stringify(args.settings) },
        });
      ctx.invalidateQueries();
      const resultV285 = { settings: args.settings };
      await saveClientRefResult(ctx, "savePrinterSettings", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  getBranchTileSettings: defineAction({
    description:
      "Loads the logged-in branch's home options setting: which of the 16 branch home options the Owner / Manager has hidden on that branch's home screen. The branch only reads it; the setting itself lives in Owner / Manager > Branch Settings.",
    request: z.object({ ...branchAuth }),
    response: z.object({ settings: branchTileSettingsSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return { settings: await loadBranchTileSettings(ctx, branch) };
    },
  }),

  // Branch Settings, Owner / Manager only (owner order
  // 2026-12-20: "ye branch setting jab banaoge na owner walay
  // section mein ek option rakho udhar Branch Settings").
  // Manager har branch chun kar us branch ke dabon ki setting
  // karta hai; branch login se ye setting nahi badalti.
  getManagerBranchTileSettings: defineAction({
    description:
      "Owner / Manager > Branch Settings: loads one chosen branch's home options setting — which of its 16 branch home options show and which stay hidden on that branch's home screen.",
    request: z.object({
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
    }),
    response: z.object({ settings: branchTileSettingsSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const branch = await findBranch(ctx, args.branchCode);
      return { settings: await loadBranchTileSettings(ctx, branch) };
    },
  }),

  saveManagerBranchTileSettings: defineAction({
    description:
      "Owner / Manager > Branch Settings: saves one chosen branch's home options setting (which of its 16 branch home options show or stay hidden); only that branch is affected and the setting stays saved when reopened. Pickup Dashboard starts OFF on every branch (owner order 2026-12-20: closed from the branch page and its work closed too, setting saved here) — turning it ON here brings the tile and its work back for that branch.",
    request: z.object({
      clientRef: clientRefField,
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
      settings: branchTileSettingsSchema,
    }),
    response: z.object({ settings: branchTileSettingsSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ settings: z.infer<typeof branchTileSettingsSchema> }>(ctx, "saveManagerBranchTileSettings", args.clientRef);
      if (doneV285) return doneV285;
      const branch = await findBranch(ctx, args.branchCode);
      const settings = cleanBranchTileSettings(args.settings, true);
      const db = ctx.db<typeof schema>();
      await db
        .insert(schema.settings)
        .values({
          key: `branchTiles:${branch.code}`,
          value: JSON.stringify(settings),
        })
        .onConflictDoUpdate({
          target: schema.settings.key,
          set: { value: JSON.stringify(settings) },
        });
      ctx.invalidateQueries();
      const resultV285 = { settings };
      await saveClientRefResult(ctx, "saveManagerBranchTileSettings", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  getState: defineAction({
    description:
      "Loads categories, menu items, shop settings and the Manager-controlled punching payment methods (ON methods show on the payment screen; On Account and Other are deleted) for the punching screen.",
    request: z.object({}),
    response: z.object({
      categories: z.array(categorySchema),
      items: z.array(itemSchema),
      settings: z.object({
        shopName: z.string(),
        companyName: z.string(),
        vatTrn: z.string(),
        receiptNote: z.string(),
        branchName: z.string(),
        vatPct: z.number(),
        branchCode: z.string(),
        branchAddress: z.string(),
        branchPhone: z.string(),
        billBase: z.number(),
      }),
      paymentMethods: z.array(paymentMethodSchema),
      // Data-file nishan (v274): device isay dekh kar pehchanta
      // hai ke server ki data file nayi bani hai ya wahi hai.
      dataEpoch: z.string(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const cats = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.sort), asc(schema.categories.id));
      const items = await db
        .select()
        .from(schema.items)
        .orderBy(
          asc(schema.items.categoryId),
          asc(schema.items.sort),
          asc(schema.items.id),
        );
      return {
        categories: cats.map((c) => ({ id: c.id, name: c.name })),
        items: items.map((i) => ({
          id: i.id,
          categoryId: i.categoryId,
          name: i.name,
          priceFils: i.priceFils,
          active: i.active === 1,
        })),
        settings: await loadSettings(ctx),
        paymentMethods: await loadPaymentMethods(ctx),
        dataEpoch: await loadDataEpoch(ctx),
      };
    },
  }),

  seedStarter: defineAction({
    description:
      "Loads the original Lofty menu (149 items, exact prices) only into an empty system, once. Poori update band hai (owner order 2026-12-20): a menu that already exists is never touched again — no item moves section, no price goes back, nothing un-hides, on phone or computer, however often the POS opens or updates. Manager edits in Menu stay exactly as saved.",
    request: z.object({}),
    response: z.object({ seeded: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      // Poora check v280 — menu ek hi dafa, band (locked):
      // nishan lag jaye to menu kabhi khud wapas nahi aata.
      // Pehle malik saari cheezein mita de to menu khud
      // wapas aa jata tha, aur do jagah ek saath khulne par
      // menu dohra bhi ho sakta tha. Ab nishan pehle lagta
      // hai, menu sirf bilkul khaali system mein ek dafa
      // aata hai; malik ki mitayi hui cheez wapas nahi aati.
      if (await storedSetting(ctx, "menuSeededOnce"))
        return { seeded: false };
      const existingItems = await db.select().from(schema.items).limit(1);
      const existingCats = await db
        .select()
        .from(schema.categories)
        .limit(1);
      if (existingItems.length > 0 || existingCats.length > 0) {
        // Menu pehle se hai: nishan laga do, kuch nahi hilta.
        await saveSetting(ctx, "menuSeededOnce", "1");
        return { seeded: false };
      }
      await saveSetting(ctx, "menuSeededOnce", "1");
      let catSort = 0;
      for (const group of STARTER) {
        const [cat] = await db
          .insert(schema.categories)
          .values({ name: group.category, sort: catSort++ })
          .returning();
        if (!cat) continue;
        if (group.items.length > 0)
          await db.insert(schema.items).values(
            group.items.map(([name, priceFils], itemSort) => ({
              categoryId: cat.id,
              name,
              priceFils,
              active: 1,
              sort: itemSort,
            })),
          );
      }
      ctx.invalidateQueries();
      return { seeded: true };
    },
  }),

  createBill: defineAction({
    description:
      "Saves a punched order as a paid bill and returns the full bill with number, VAT and change. Payment can split across ways (splits: e.g. BD 90 Cash + BD 0.600 Card, half Card half Cash, any combination) — the parts must add up to the bill total, and each part counts under its own payment way in Cash Out and the dashboards.",
    request: z.object({
      ...branchAuth,
      orderType: z.string().trim().min(1).max(30),
      payment: z.string().trim().min(1).max(30),
      // Split payment parts; empty = paid one way (payment above).
      splits: z
        .array(
          z.object({
            payment: z.string().trim().min(1).max(30),
            amountFils: z.number().int().min(0).max(10000000),
          }),
        )
        .max(9)
        .default([]),
      discountPct: z.number().int().min(0).max(100).default(0),
      paidFils: z.number().int().min(0).max(10000000),
      note: z.string().max(200).default(""),
      // Offline device entry id: syncing the same entry twice
      // returns the same bill, never a duplicate.
      clientRef: z.string().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField,
      lines: z
        .array(
          z.object({
            // Menu item id for the ingredient-usage snapshot;
            // 0 from an older queued entry (name match instead).
            itemId: z.number().int().min(0).max(1000000).default(0),
            name: z.string().trim().min(1).max(80),
            priceFils: z.number().int().min(0).max(1000000),
            qty: z.number().int().min(1).max(999),
          }),
        )
        .min(1)
        .max(100),
    }),
    response: z.object({ bill: billSchema }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.clientRef,
      );
      return { bill: await punchBill(ctx, branch, args) };
    },
  }),

  listBills: defineAction({
    description:
      "Branch Bills list, newest first, with their lines and the paid total. The previous day bills clear from the branch screen and its search only when BOTH conditions are met: Cash Out is done AND the morning 1:00 AM Bahrain time has come (owner correction 2026-12-17). Before either one the current bills keep showing — Cash Out at night, bills show until 1:00 AM; 1:00 AM comes with Cash Out still pending, bills show until that Cash Out, then clear at once. Bills punched after that Cash Out (new shift) show until their own Cash Out + 1:00 AM. Bills are NOT deleted — Owner/Manager and Accounts/Finance keep showing every bill. The period field is kept for older callers and does not change the branch list.",
    request: z.object({
      ...branchAuth,
      period: z
        .enum(["today", "last7", "last30", "month", "all"])
        .default("last30"),
      limit: z.number().int().positive().max(500).default(200),
    }),
    response: z.object({
      bills: z.array(billSchema),
      period: z.enum(["today", "last7", "last30", "month", "all"]),
      fromDay: z.string(),
      toDay: z.string(),
      // Bills settled after this instant show on the branch
      // screen: the Cash Out time of the last shift whose bills
      // have cleared (Cash Out done + 1:00 AM come). Epoch when
      // nothing has cleared yet — every bill still shows.
      visibleFrom: z.string(),
      totalBills: z.number(),
      totalPaidBills: z.number(),
      totalPaidFils: z.number(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      const allRows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            eq(schema.bills.branchCode, branch.code),
            ne(schema.bills.status, "open"),
            ne(schema.bills.status, "cancelled"),
          ),
        )
        .orderBy(desc(schema.bills.id));
      // Both conditions together (owner correction 2026-12-17):
      // a shift's bills hide only after its Cash Out is done AND
      // the morning 1:00 AM has come. Until then they show here
      // and in search, whatever period an older caller asks for.
      const hiddenUntilMs = await branchBillsHiddenUntilMs(
        ctx,
        branch,
        allRows,
      );
      const visibleFrom = new Date(hiddenUntilMs);
      const toDay = bahrainDayKey(new Date());
      const inPeriod = allRows.filter(
        (r) => (r.closedAt ?? r.createdAt).getTime() > hiddenUntilMs,
      );
      const fromDay =
        hiddenUntilMs > 0
          ? bahrainDayKey(visibleFrom)
          : inPeriod.length > 0
            ? bahrainDayKey(
                new Date(
                  Math.min(
                    ...inPeriod.map((r) =>
                      (r.closedAt ?? r.createdAt).getTime(),
                    ),
                  ),
                ),
              )
            : toDay;
      const rows = inPeriod.slice(0, args.limit);
      const lines = await db.select().from(schema.billLines);
      const byBill = new Map<number, LineRow[]>();
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      const paidInPeriod = inPeriod.filter((r) => r.status === "paid");
      return {
        bills: rows.map((r) => toBill(r, byBill.get(r.id) ?? [])),
        period: args.period,
        fromDay,
        toDay,
        visibleFrom: visibleFrom.toISOString(),
        totalBills: inPeriod.length,
        totalPaidBills: paidInPeriod.length,
        totalPaidFils: paidInPeriod.reduce((sum, r) => sum + r.totalFils, 0),
      };
    },
  }),

  voidBill: defineAction({
    description:
      "Voids a paid bill so it no longer counts in sales totals; the record stays visible with the written reason. Only the manager can void, remotely: the worker presses Void Bill, the manager enters the manager code in the separate Owner/Manager section (the branch screen only shows masked dots while the manager types), and a correct code approves the request. Voiding then needs that approved request (approvalId) and a written void reason — without either, the bill is not voided. The manager password can also be given directly (managerPassword) instead of an approval.",
    request: z.object({
      ...branchAuth,
      // Real bill id, or 0 with billClientRef when the bill was
      // punched offline and only its device clientRef is known;
      // the server resolves it to the real bill after sync.
      // Neither one = refused with a clean message, never a
      // stuck pending entry (owner photo 2026-12-18).
      id: z.number().int().min(0).default(0),
      billClientRef: z.string().trim().max(80).default(""),
      managerPassword: z.string().max(60).default(""),
      approvalId: z.number().int().min(0).default(0),
      reason: z
        .string()
        .trim()
        .min(1, "Write the void reason — reason is required.")
        .max(200),
      // Cancel reason option selected at the branch (Guest
      // Care / Guest Request / Manager Decision / IR). With
      // an approval it comes from the approved request.
      reasonOption: reasonOptionField,
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const { branch, managerRestore } = await requireBranchForVoidReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.billClientRef,
      );
      const db = ctx.db<typeof schema>();
      if (args.id <= 0 && !args.billClientRef)
        throw new Error(
          "This bill cannot be identified. Refresh Bills and tap Void Bill on the real bill.",
        );
      const rows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            args.id > 0
              ? eq(schema.bills.id, args.id)
              : eq(schema.bills.clientRef, args.billClientRef),
            eq(schema.bills.branchCode, branch.code),
          ),
        )
        .limit(1);
      const bill = rows[0];
      if (!bill)
        throw new Error(
          args.id > 0
            ? "Bill not found. Bill was not voided."
            : "This bill is still on this device — sync first, then void it.",
        );
      // Already void = the work is done. A queued offline void
      // syncing after the void already saved (answer lost, or
      // voided online meanwhile) must clear as synced, not stay
      // pending forever behind a consumed approval.
      if (bill.status === "void") return { ok: true };
      if (!managerRestore)
        await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      let reasonOption = args.reasonOption;
      if (managerRestore) {
        // Manager apna pehle manzoor kiya void wapas la raha
        // hai (data file nayi bani thi) — code dobara nahi.
      } else if (args.approvalId > 0) {
        const approval = await loadVoidApproval(ctx, args.approvalId);
        if (
          !approval ||
          approval.status !== "approved" ||
          approval.branchCode !== branch.code ||
          approval.billId !== bill.id
        ) {
          throw new Error(
            "Manager approval is not ready. Bill was not voided — the manager must enter the correct code in the Manager section first.",
          );
        }
        reasonOption = approval.reasonOption || reasonOption;
      } else if (
        !(await checkApprovalCodeLimited(
          ctx,
          "void",
          branch,
          args.managerPassword,
          "Bill was not voided — only the manager can void a bill.",
        ))
      ) {
        throw new Error(
          "Void Bill code is required. Bill was not voided — only the manager can void a bill.",
        );
      }
      if (bill.status !== "paid") {
        throw new Error("Only a paid bill can be voided.");
      }
      // Reason option lazmi hai (owner order 2026-12-18):
      // Guest Care / Guest Request / Manager Decision / IR —
      // select kiye baghair Void Bill aage nahi badhta.
      if (!isApprovalReasonOption(reasonOption)) {
        throw new Error(
          "Select the reason first — Guest Care, Guest Request, Manager Decision or IR. Bill was not voided.",
        );
      }
      await db
        .update(schema.bills)
        .set({
          status: "void",
          closedAt: new Date(),
          voidReason: reasonOption,
        })
        .where(
          and(
            eq(schema.bills.id, bill.id),
            eq(schema.bills.branchCode, branch.code),
            eq(schema.bills.status, "paid"),
          ),
        );
      if (args.approvalId > 0) {
        await db
          .update(schema.voidApprovals)
          .set({ status: "done", dotCount: 0, updatedAt: new Date() })
          .where(eq(schema.voidApprovals.id, args.approvalId));
      }
      await logSecurityEvent(ctx, {
        kind: "void_bill",
        role: "branch",
        branchCode: branch.code,
        title: `Bill voided — Lofty ${branch.name} Branch`,
        detail: `Bill ${bill.billNo} · BD ${(bill.totalFils / 1000).toFixed(3)} · Reason: ${reasonOption}`,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // ---- Remote manager approval (Void Bill + Running Order Cancel) ----
  requestVoidApproval: defineAction({
    description:
      "Worker pressed Void Bill on a paid bill, or Cancel on a Running (open, unpaid) order, at the branch: sends an approval request to the manager's separate Owner/Manager section. The same manager password/code is required for both. The manager enters the code there (from home too); the branch screen shows only masked dots while the manager types. Returns the request id the branch polls for dots and approval.",
    request: z.object({
      ...branchAuth,
      // Real bill id, or 0 with billClientRef for a bill punched
      // offline (device queue): replay order syncs the bill
      // first, then this request resolves to the real bill —
      // one live request per bill, never a duplicate. Neither
      // one = clean refusal, never a stuck "Bill id: Must be
      // more than 0" pending entry (owner photo 2026-12-18).
      billId: z.number().int().min(0).default(0),
      billClientRef: z.string().trim().max(80).default(""),
      // Cancel reason option selected at the branch before
      // sending (Void Bill only): Guest Care / Guest
      // Request / Manager Decision / IR. Required for a
      // paid bill; Running Order Cancel does not use it.
      reasonOption: reasonOptionField,
      // Sheet khulte hi sirf ye dekhna hai ke is bill ki koi
      // live (pending/approved) request pehle se hai ya nahi —
      // manager approve kar chuka ho aur branch dobara login
      // kare to sheet "Request not sent yet" na bole (audit
      // 2026-12-19). checkOnly kabhi nayi request nahi banata.
      checkOnly: z.boolean().default(false),
    }),
    response: z.object({
      id: z.number(),
      status: z.string(),
      dotCount: z.number(),
      // Real bill id this request is for (resolved from
      // billClientRef for an offline bill), so the branch sheet
      // voids the real bill after manager approval.
      billId: z.number(),
      reasonOption: z.string(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireCashIn(ctx, branch);
      // No warning on the branch screen (owner rule 2026-12-16:
      // simple screen, no red line, no red warning text). The
      // request simply waits; the manager logs in to the
      // Owner/Manager section (demo password until the real one is
      // created), sees this request and approves it there.
      const db = ctx.db<typeof schema>();
      if (args.billId <= 0 && !args.billClientRef)
        throw new Error(
          "This bill cannot be identified. Refresh Bills and tap Void Bill on the real bill.",
        );
      const billRows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            args.billId > 0
              ? eq(schema.bills.id, args.billId)
              : eq(schema.bills.clientRef, args.billClientRef),
            eq(schema.bills.branchCode, branch.code),
          ),
        )
        .limit(1);
      const bill = billRows[0];
      if (!bill)
        throw new Error(
          args.billId > 0
            ? "Bill not found."
            : "This bill is still on this device — sync first, then send the request.",
        );
      // Paid bill = Void Bill; open order = Running Order Cancel.
      // Both need the same manager approval.
      // Void Bill par reason option select kiye baghair request
      // manager ko nahi jati (owner order 2026-12-18).
      if (
        !args.checkOnly &&
        bill.status === "paid" &&
        !isApprovalReasonOption(args.reasonOption)
      ) {
        throw new Error(
          "Select the reason first — Guest Care, Guest Request, Manager Decision or IR.",
        );
      }
      if (bill.status !== "paid" && bill.status !== "open") {
        throw new Error(
          bill.status === "void"
            ? "This bill is already void."
            : "This order is already cancelled.",
        );
      }
      // One live request per bill/order: reuse a fresh pending/approved one.
      const existing = await db
        .select()
        .from(schema.voidApprovals)
        .where(
          and(
            eq(schema.voidApprovals.branchCode, branch.code),
            eq(schema.voidApprovals.billId, bill.id),
          ),
        )
        .orderBy(desc(schema.voidApprovals.id))
        .limit(1);
      const live = existing[0]
        ? await loadVoidApproval(ctx, existing[0].id)
        : null;
      if (live && (live.status === "pending" || live.status === "approved")) {
        // Same live request: the branch's selected reason
        // option stays on it (updated if re-selected).
        if (
          bill.status === "paid" &&
          args.reasonOption &&
          args.reasonOption !== live.reasonOption
        ) {
          await db
            .update(schema.voidApprovals)
            .set({ reasonOption: args.reasonOption, updatedAt: new Date() })
            .where(eq(schema.voidApprovals.id, live.id));
          ctx.invalidateQueries();
        }
        return {
          id: live.id,
          status: live.status,
          dotCount: live.dotCount,
          billId: bill.id,
          reasonOption:
            bill.status === "paid"
              ? args.reasonOption || live.reasonOption
              : live.reasonOption,
        };
      }
      if (args.checkOnly) {
        return {
          id: 0,
          status: "none",
          dotCount: 0,
          billId: bill.id,
          reasonOption: "",
        };
      }
      const inserted = await db
        .insert(schema.voidApprovals)
        .values({
          branchCode: branch.code,
          billId: bill.id,
          reasonOption: bill.status === "paid" ? args.reasonOption : "",
        })
        .returning({ id: schema.voidApprovals.id });
      ctx.invalidateQueries();
      return {
        id: inserted[0]?.id ?? 0,
        status: "pending",
        dotCount: 0,
        billId: bill.id,
        reasonOption: bill.status === "paid" ? args.reasonOption : "",
      };
    },
  }),

  requestCashOutApproval: defineAction({
    description:
      "Worker counted the drawer at Cash Out and the cash is SHORT or OVER against the expected cash: at the BRANCH the sheet shows the amount big and clear (SHORT/OVER by BD X, counted, expected), the worker writes the required Reason / Incident Report there (ABC keyboard below the box) and only then sends this approval request to the manager's separate Owner/Manager section — no reason, no request. Then the Waiting for manager sheet shows (Back and Done on; the worker can leave it; Logout is direct, no password), but while the approval is pending every work option stays dim and disabled — punching (Sit & Eat, Pickup Order, Car Pickup, Home Delivery, Advance Order, Punch tab), Cash In and the other home tiles/tabs — and only Cash Out (reopens the sheet) and Logout stay bright, until the manager enters the correct Cash Out code there (from home too; on manager login the pending Cash Out request opens direct in front of the manager with branch, amount and the branch's written reason read-only — no reason box or keyboard on the manager side — the branch shows only masked dots while the manager types the code, then the branch sheet opens and the worker presses Finish Cash Out — only that press saves it, with the summary bill) or the manager refuses (then the count screen returns for a recount). Reloading or logging the same branch in again while pending returns to the same locked state. An older pending request with no reason yet is completed the same way: reopening Cash Out at the branch shows the reason box and sending saves the reason on that same request. There is no Cancel Request for Cash Out. The counted / expected / difference figures are worked out on the server from the denomination count, and the approval is tied to those exact figures. An exact count (difference 0) needs no manager code and is refused here — Cash Out saves straight away with no approval screen.",
    request: z.object({
      ...branchAuth,
      denominations: z.array(denominationSchema).max(20),
      // Reason / Incident Report written by the worker at the
      // BRANCH before sending. Required to create a request and
      // to complete an older pending request that has none yet;
      // the manager never writes it.
      reason: z.string().trim().max(1000).default(""),
      // Cancel reason option selected at the branch (Guest
      // Care / Guest Request / Manager Decision / IR) —
      // required with the written report before sending.
      reasonOption: reasonOptionField,
    }),
    response: z.object({
      id: z.number(),
      status: z.string(),
      dotCount: z.number(),
      differenceFils: z.number(),
      countedFils: z.number(),
      expectedFils: z.number(),
      reasonOption: z.string(),
      // The branch's written Reason / Incident Report saved on
      // the request ("" only on an older request not completed
      // at the branch yet).
      reason: z.string(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireCashOutShift(ctx, branch);
      const counted = cleanDenominations(args.denominations);
      const summary = await buildCashSummary(ctx, branch, counted, "");
      if (summary.differenceFils === 0) {
        throw new Error(
          "Cash is exact — no manager code needed. Press Cash Out.",
        );
      }
      const db = ctx.db<typeof schema>();
      // One live Cash Out request per branch, tied to the exact
      // figures: same count reopens the same request (or the
      // approved state); a changed count cancels the old request
      // and starts a fresh one the manager must approve again.
      const existing = await db
        .select()
        .from(schema.voidApprovals)
        .where(
          and(
            eq(schema.voidApprovals.branchCode, branch.code),
            eq(schema.voidApprovals.kind, "cashout"),
          ),
        )
        .orderBy(desc(schema.voidApprovals.id))
        .limit(1);
      const live = existing[0]
        ? await loadVoidApproval(ctx, existing[0].id)
        : null;
      if (live && (live.status === "pending" || live.status === "approved")) {
        if (
          live.countedFils === summary.countedFils &&
          live.expectedFils === summary.expectedCashFils &&
          live.differenceFils === summary.differenceFils
        ) {
          // Same count: same request. The branch worker's reason
          // completes it — an older pending/approved request with
          // no reason yet (from before the branch-reason rule) is
          // finished here, never trapped and never saved without
          // the reason. Writing the reason on a reason-less
          // pending request also restarts its waiting window, so
          // the manager gets the full time after the branch sends.
          const nextReason = args.reason || live.managerReason;
          const nextOption = isApprovalReasonOption(args.reasonOption)
            ? args.reasonOption
            : live.reasonOption;
          if (
            (args.reason && args.reason !== live.managerReason) ||
            nextOption !== live.reasonOption
          ) {
            await db
              .update(schema.voidApprovals)
              .set({
                managerReason: nextReason,
                reasonOption: nextOption,
                ...(live.status === "pending" && !live.managerReason.trim()
                  ? { createdAt: new Date() }
                  : {}),
                updatedAt: new Date(),
              })
              .where(eq(schema.voidApprovals.id, live.id));
            ctx.invalidateQueries();
          }
          return {
            id: live.id,
            status: live.status,
            dotCount: live.dotCount,
            differenceFils: summary.differenceFils,
            countedFils: summary.countedFils,
            expectedFils: summary.expectedCashFils,
            reason: nextReason,
            reasonOption: nextOption,
          };
        }
        await db
          .update(schema.voidApprovals)
          .set({ status: "cancelled", dotCount: 0, updatedAt: new Date() })
          .where(eq(schema.voidApprovals.id, live.id));
      }
      // A fresh request is only created with the branch worker's
      // written Reason / Incident Report (reusing the reason from
      // a just-cancelled same-shift request when the figures
      // moved after the worker had already written it).
      const reason =
        args.reason ||
        (live &&
        (live.status === "pending" ||
          live.status === "approved" ||
          live.status === "expired")
          ? live.managerReason
          : "");
      if (!reason.trim()) {
        throw new Error(
          "Write the Reason / Incident Report first at the branch — it is required before sending Cash Out to the manager.",
        );
      }
      const reasonOption = isApprovalReasonOption(args.reasonOption)
        ? args.reasonOption
        : live &&
            (live.status === "pending" ||
              live.status === "approved" ||
              live.status === "expired")
          ? live.reasonOption
          : "";
      if (!isApprovalReasonOption(reasonOption)) {
        throw new Error(
          "Select the reason first — Guest Care, Guest Request, Manager Decision or IR.",
        );
      }
      const inserted = await db
        .insert(schema.voidApprovals)
        .values({
          branchCode: branch.code,
          billId: 0,
          kind: "cashout",
          differenceFils: summary.differenceFils,
          countedFils: summary.countedFils,
          expectedFils: summary.expectedCashFils,
          managerReason: reason,
          reasonOption,
        })
        .returning({ id: schema.voidApprovals.id });
      ctx.invalidateQueries();
      return {
        id: inserted[0]?.id ?? 0,
        status: "pending",
        dotCount: 0,
        differenceFils: summary.differenceFils,
        countedFils: summary.countedFils,
        expectedFils: summary.expectedCashFils,
        reason,
        reasonOption,
      };
    },
  }),

  getVoidApproval: defineAction({
    description:
      "Branch screen polls its manager approval request (Void Bill, Running Order Cancel, or Cash Out short/over): status (pending/approved/rejected/cancelled/expired/done) and dotCount — how many masked dots to show while the manager types the code in the Manager section. The code itself is never returned. For Cash Out it also returns the branch's written Reason / Incident Report saved on the request (empty on an older request the branch has not completed yet, so the branch sheet shows the reason box there) and the counted / expected / difference figures.",
    request: z.object({
      ...branchAuth,
      id: z.number().int().positive(),
    }),
    response: z.object({
      status: z.string(),
      dotCount: z.number(),
      billId: z.number(),
      reason: z.string(),
      reasonOption: z.string(),
      countedFils: z.number(),
      expectedFils: z.number(),
      differenceFils: z.number(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const row = await loadVoidApproval(ctx, args.id);
      if (!row || row.branchCode !== branch.code) {
        throw new Error("Void approval request not found.");
      }
      return {
        status: row.status,
        dotCount: row.dotCount,
        billId: row.billId,
        reason: row.kind === "cashout" ? row.managerReason : "",
        reasonOption: row.reasonOption,
        countedFils: row.kind === "cashout" ? row.countedFils : 0,
        expectedFils: row.kind === "cashout" ? row.expectedFils : 0,
        differenceFils: row.kind === "cashout" ? row.differenceFils : 0,
      };
    },
  }),

  cancelVoidApproval: defineAction({
    description:
      "Worker pressed Cancel Request on the Void Bill / Running Order Cancel waiting sheet: cancels that pending manager approval request so it leaves the manager's Manager section. A Cash Out short/over request can never be cancelled from the branch (its waiting sheet has Back and Done, which only close the sheet to Home with work options dim and disabled; only Cash Out and Logout stay bright) — only the manager entering the correct code, or refusing it, ends that pending state.",
    request: z.object({
      ...branchAuth,
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      // Cash Out short/over lock (owner rule 2026-12-16): the branch
      // cannot cancel its way out — Back/Done only close the waiting
      // sheet to Home with work options dim; only the manager's
      // correct code (then Cash Out saves) or refusal releases it.
      const rows = await db
        .select()
        .from(schema.voidApprovals)
        .where(eq(schema.voidApprovals.id, args.id))
        .limit(1);
      if (rows[0]?.kind === "cashout") {
        throw new Error(
          "Cash Out short/over cannot be cancelled from the branch. The screen stays waiting until the manager enters the correct code or refuses it in the Manager section.",
        );
      }
      await db
        .update(schema.voidApprovals)
        .set({ status: "cancelled", dotCount: 0, updatedAt: new Date() })
        .where(
          and(
            eq(schema.voidApprovals.id, args.id),
            eq(schema.voidApprovals.branchCode, branch.code),
            eq(schema.voidApprovals.status, "pending"),
          ),
        );
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listVoidApprovals: defineAction({
    description:
      "Owner/Manager section: live approval requests from branches waiting for the manager code — Cash Out short/over requests first (counted cash SHORT or OVER against the expected cash, with counted / expected / difference figures; on manager login a pending Cash Out request opens direct in front of the manager, showing branch, amount and the branch worker's written Reason / Incident Report read-only (no reason box or keyboard on the manager side), and the manager only enters the Cash Out code to approve or refuse), then Void Bill requests (paid bills) and Running Order Cancel requests (open, unpaid orders), with branch and amount. The manager enters the same manager code here (from home too) to approve any of them.",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({
      requests: z.array(
        z.object({
          id: z.number(),
          // "void" = paid bill Void Bill; "cancel" = Running
          // Order Cancel; "cashout" = Cash Out short/over.
          kind: z.string(),
          branchCode: z.string(),
          branchName: z.string(),
          billId: z.number(),
          billNo: z.number(),
          orderType: z.string(),
          payment: z.string(),
          totalFils: z.number(),
          // Cash Out short/over figures (0 on void/cancel requests):
          // differenceFils is counted − expected (negative = SHORT,
          // positive = OVER).
          differenceFils: z.number(),
          countedFils: z.number(),
          expectedFils: z.number(),
          // Branch worker's written Reason / Incident Report for
          // Cash Out, read-only for the manager ("" on void /
          // cancel, and on an older Cash Out request the branch
          // has not completed yet — that one cannot be approved
          // until the branch writes it).
          reason: z.string(),
          // Selected cancel reason option (Void Bill / Cash
          // Out short/over): Guest Care / Guest Request /
          // Manager Decision / IR. "" on cancel.
          reasonOption: z.string(),
          status: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.voidApprovals)
        .where(eq(schema.voidApprovals.status, "pending"))
        .orderBy(desc(schema.voidApprovals.id))
        .limit(20);
      const requests: {
        id: number;
        kind: string;
        branchCode: string;
        branchName: string;
        billId: number;
        billNo: number;
        orderType: string;
        payment: string;
        totalFils: number;
        differenceFils: number;
        countedFils: number;
        expectedFils: number;
        reason: string;
        reasonOption: string;
        status: string;
        createdAt: string;
      }[] = [];
      for (const r of rows) {
        const live = await loadVoidApproval(ctx, r.id);
        if (!live || live.status !== "pending") continue;
        const branchName = branchNameOf(
          r.branchCode,
          await loadBranches(ctx),
        );
        if (r.kind === "logout") continue;
        if (r.kind === "cashout") {
          requests.push({
            id: r.id,
            kind: "cashout",
            branchCode: r.branchCode,
            branchName,
            billId: 0,
            billNo: 0,
            orderType: "Cash Out",
            payment: "",
            totalFils: Math.abs(r.differenceFils),
            differenceFils: r.differenceFils,
            countedFils: r.countedFils,
            expectedFils: r.expectedFils,
            reason: r.managerReason,
            reasonOption: r.reasonOption,
            status: live.status,
            createdAt: r.createdAt.toISOString(),
          });
          continue;
        }
        const billRows = await db
          .select()
          .from(schema.bills)
          .where(eq(schema.bills.id, r.billId))
          .limit(1);
        const bill = billRows[0];
        if (!bill || (bill.status !== "paid" && bill.status !== "open"))
          continue;
        requests.push({
          id: r.id,
          kind: bill.status === "open" ? "cancel" : "void",
          branchCode: r.branchCode,
          branchName,
          billId: r.billId,
          billNo: bill.billNo,
          orderType: bill.orderType,
          payment: bill.payment,
          totalFils: bill.totalFils,
          differenceFils: 0,
          countedFils: 0,
          expectedFils: 0,
          reason: "",
          reasonOption: r.reasonOption,
          status: live.status,
          createdAt: r.createdAt.toISOString(),
        });
      }
      // Cash Out short/over direct in front of the manager on
      // login: those requests always list (and auto-open)
      // first, then Void / Cancel, newest first inside each.
      requests.sort((a, b) => {
        const rank = (r: (typeof requests)[number]) =>
          r.kind === "cashout" ? 0 : 1;
        return rank(a) - rank(b) || b.id - a.id;
      });
      return { requests };
    },
  }),

  // Notifications bell (owner order 2026-12-17): bell icon with
  // badge count on the main dashboard, ONLY in Owner/Manager and
  // Finance/Accounts — never in a branch login (branch and Store
  // Keeper tokens are refused here). Every manager-related thing
  // lands in the one list: Cash Out short/over problem waiting,
  // Void Bill / Cancel Order waiting for the
  // manager code, a bill waiting for the manager, Daily Inventory
  // sent, Daily Inventory edited, Received Inventory, stock sent from
  // store waiting to be confirmed, low stock, Purchase Required,
  // refunds still to pay, supplier balance due, void/cancelled
  // bills today, running orders open, waste today, expenses
  // today, attendance not marked, and the automatic Daily /
  // Weekly backup being made. Accounts gets only its finance
  // share (refunds, Cash Out short/over, void/cancelled, running
  // orders, supplier due, received/sent inventory, waste,
  // expenses) — approvals, low stock, purchase, attendance and
  // backup stay manager-only. Each notification carries the
  // section it opens, so tapping it goes straight to that work.
  // Nothing is stored for notifications: the list is worked out
  // live from the real records, so a finished job leaves the
  // list by itself and nothing can go stale or double.
  listManagerNotifications: defineAction({
    description:
      "Notifications bell with badge count in Owner/Manager, Finance/Accounts and Store Keeper (never a branch): each section gets its own related notifications — Manager: Cash Out short/over waiting, Cash Out short/over manager-approved waiting for the branch Finish Cash Out press (the notification stays after manager approval, owner order 2026-12-21 — it never disappears; on Finish the saved Cash Out bill notification replaces it), Cash Out short/over the manager refused or whose count changed before saving (that notification stays for 7 days with branch, SHORT/OVER amount, counted / expected and the branch reason — refusing and recounting exact never makes the short/over notification disappear, owner complaint 2026-12-23; Manager and Accounts both get it, and when that same count later saves as a Cash Out bill the saved-bill notification replaces it so one Cash Out never shows twice), Void Bill / Cancel Order waiting for the manager code, Daily Inventory sent, Daily Inventory edited, Received Inventory, low stock, Purchase Required, refunds still to pay, supplier balance due, void/cancelled bills today, running orders, waste, expenses, staff check-in not marked, and Daily/Weekly backup notification when the full day/week data is collected; Accounts: finance notifications including the Daily/Weekly backup-complete notification (backup controls stay manager-only); Store Keeper: store notifications only (Daily Inventory sent, Daily Inventory edited, Received Inventory, stock sent waiting, low stock, Purchase Required, waste). Each notification names the section it opens on tap. Download is in the list; clearing asks the Clear Notifications password only when that password is switched ON in Notification Settings (default OFF, owner order 2026-12-20; password set in Owner/Manager My Account, manager password until a separate one is set).",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({
      role: z.enum(["manager", "accounts", "store"]),
      clearPasswordOn: z.boolean(),
      total: z.number(),
      urgentCount: z.number(),
      generatedAt: z.string(),
      notifications: z.array(
        z.object({
          id: z.string(),
          kind: z.string(),
          priority: z.enum(["urgent", "warning", "info"]),
          title: z.string(),
          detail: z.string(),
          branchCode: z.string(),
          branchName: z.string(),
          // Dashboard section this notification opens on tap
          // ("approvals" = the approval cards at the top).
          target: z.string(),
          amountFils: z.number(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const role = await notificationRoleOf(ctx, args.token);
      if (!role) throw new Error("Login has expired. Log in again.");
      const cleared = await clearedNotificationIds(ctx, role);
      const notifications = (await buildNotifications(ctx, role)).filter(
        (n) => !cleared.has(n.id),
      );
      return {
        role,
        clearPasswordOn: await clearNotificationsPasswordOn(ctx),
        total: notifications.length,
        urgentCount: notifications.filter((n) => n.priority === "urgent")
          .length,
        generatedAt: new Date().toISOString(),
        notifications,
      };
    },
  }),

  // Clear Notifications (owner order 2026-12-17): download ke
  // baad clear karna chahe to clear ka option — clear ke liye
  // Clear Notifications password lazmi hai, har section mein
  // (Manager, Accounts, Store Keeper). Yeh password
  // Owner/Manager My Account ke "Clear Notifications Password"
  // option mein set/change hota hai; jab tak alag password set
  // nahi, manager password (demo lofty-manager jab tak real
  // login set nahi) hi chalta hai. Sirf usi section ki current
  // notifications clear hoti hain; nayi notification phir
  // aayegi. Approval card dashboard top par rehta hai, sirf
  // bell list se notification hat-ti hai.
  clearManagerNotifications: defineAction({
    description:
      "Clears the current notifications list for the caller's section (Owner/Manager, Finance/Accounts or Store Keeper) after download. The Clear Notifications password is asked only when it is switched ON in Notification Settings (default OFF — owner order 2026-12-20, password box removed); when ON, the password set in Owner/Manager My Account, Clear Notifications Password is required (manager password until a separate one is set) and a wrong password clears nothing. Only that section's current notifications clear; new ones still arrive. Branch logins cannot clear notifications.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      managerPassword: z.string().trim().max(60).optional().default(""),
    }),
    response: z.object({
      ok: z.boolean(),
      role: z.enum(["manager", "accounts", "store"]),
      clearedCount: z.number(),
    }),
    async handler(ctx, args) {
      const role = await notificationRoleOf(ctx, args.token);
      if (!role) throw new Error("Login has expired. Log in again.");
      if (
        (await clearNotificationsPasswordOn(ctx)) &&
        !(await checkClearNotificationsPassword(ctx, args.managerPassword))
      ) {
        await logSecurityEvent(ctx, {
          kind: "clear_notifications_failed",
          role,
          title: "Clear Notifications refused — wrong password",
          detail: `${SECURITY_ROLE_LABELS[role]} section. Nothing was cleared.`,
        });
        throw new Error(
          "Clear Notifications password is wrong — notifications were not cleared.",
        );
      }
      const current = await buildNotifications(ctx, role);
      const cleared = await clearedNotificationIds(ctx, role);
      for (const n of current) cleared.add(n.id);
      await saveSetting(
        ctx,
        `notificationsCleared:${role}`,
        // Poora check v280: saaf ki hui khabar wapas na aaye.
        // Pehle sirf aakhri 500 yaad rehti theen; us se purani
        // saaf khabar dobara dikh sakti thi. Ab 5000 yaad
        // rehti hain — band hai.
        JSON.stringify([...cleared].slice(-5000)),
      );
      await logSecurityEvent(ctx, {
        kind: "clear_notifications",
        role,
        title: "Notifications cleared",
        detail: `${SECURITY_ROLE_LABELS[role]} section · ${current.length} notification${current.length === 1 ? "" : "s"} cleared.`,
      });
      return { ok: true, role, clearedCount: current.length };
    },
  }),

  setClearNotificationsPasswordOn: defineAction({
    description:
      "Owner/Manager only: switches the Clear Notifications password ON or OFF from Notification Settings (the gear on the Notifications page). OFF (the default) clears notifications without a password; ON makes Clear Notifications ask the Clear Notifications password set in My Account. Accounts and Store Keeper see the state but cannot change it.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().trim().min(1).max(200),
      on: z.boolean(),
    }),
    response: z.object({ ok: z.boolean(), clearPasswordOn: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean; clearPasswordOn: boolean }>(ctx, "setClearNotificationsPasswordOn", args.clientRef);
      if (doneV285) return doneV285;
      await saveSetting(
        ctx,
        "clearNotificationsPasswordOn",
        args.on ? "1" : "0",
      );
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `Clear Notifications password switched ${args.on ? "ON" : "OFF"}`,
        detail: args.on
          ? "Clear Notifications now asks the password."
          : "Clear Notifications now clears without a password.",
      });
      const resultV285 = { ok: true, clearPasswordOn: args.on };
      await saveClientRefResult(ctx, "setClearNotificationsPasswordOn", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  updateVoidApprovalDots: defineAction({
    description:
      "While the manager types the code in the Manager section, sends only how many characters are typed, so the branch screen shows the code being written live as masked dots. The code characters themselves are never sent or stored here.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive(),
      dotCount: z.number().int().min(0).max(60),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.voidApprovals)
        .set({ dotCount: args.dotCount, updatedAt: new Date() })
        .where(
          and(
            eq(schema.voidApprovals.id, args.id),
            eq(schema.voidApprovals.status, "pending"),
          ),
        );
      return { ok: true };
    },
  }),

  approveVoidApproval: defineAction({
    description:
      "Manager entered the code in the Owner/Manager section for a branch approval request (Void Bill, Running Order Cancel, or Cash Out short/over). Each action has its own code, chosen by the manager in My Account: once chosen, only that action's code approves it; until then the manager password (demo password lofty-manager until the real one is created) or the manager code (shown only in My Account) approves. A correct code opens the branch reason options or lets the short/over Cash Out save. Cash Out short/over can only be approved when the branch worker's written Reason / Incident Report is already on the request (written at the branch before sending; the manager side has no reason box or keyboard) — an older request without it is refused here until the branch completes it, and the reason then saves on the Cash Out record for the Manager dashboard detail, never on the branch receipt. A wrong code keeps the request waiting, clears the dots on the branch screen, and counts toward the approval-code lockout: 5 wrong codes lock that code for that branch for 15 minutes.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive(),
      code: z.string().min(1, "Enter the manager code").max(60),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const row = await loadVoidApproval(ctx, args.id);
      if (!row || row.status !== "pending" || row.kind === "logout") {
        throw new Error(
          "This request is no longer waiting. The worker must press Void Bill / Cancel / Cash Out again.",
        );
      }
      const db = ctx.db<typeof schema>();
      // Which action's code this request needs: Cash Out
      // short/over has its own, a paid bill is Void Bill, an
      // open order is Running Order Cancel — each code is
      // chosen separately by the manager in My Account.
      // Cash Out short/over: the Reason / Incident Report is
      // written by the worker at the BRANCH before sending; the
      // manager only enters the code. An older request with no
      // branch reason yet cannot be approved — refused before
      // the code is even checked, so the request stays waiting
      // until the branch writes the reason on its Cash Out sheet.
      if (row.kind === "cashout" && !row.managerReason.trim()) {
        throw new Error(
          "The branch has not written the Reason / Incident Report yet — the worker must write it at the branch Cash Out screen first. Cash Out was not approved.",
        );
      }
      // Offline Cash Out review record (already saved on sync):
      // the exact-on-device case has no reason option selected,
      // so it must still be clearable by the manager — otherwise
      // it stayed pending forever and only Refuse cleared it.
      const isOfflineReview =
        row.kind === "cashout" &&
        row.managerReason.startsWith("OFFLINE CASH OUT — MANAGER REVIEW:");
      if (
        row.kind === "cashout" &&
        !isOfflineReview &&
        !isApprovalReasonOption(row.reasonOption)
      ) {
        throw new Error(
          "The branch has not selected the reason yet — Guest Care, Guest Request, Manager Decision or IR must be selected at the branch Cash Out screen first. Cash Out was not approved.",
        );
      }
      let kind: ApprovalKind = "cashout";
      if (row.kind === "bill") {
        const billRows = await db
          .select()
          .from(schema.bills)
          .where(eq(schema.bills.id, row.billId))
          .limit(1);
        kind = billRows[0]?.status === "open" ? "cancel" : "void";
      }
      await requireApprovalNotLocked(
        ctx,
        kind,
        row.branchCode,
        APPROVAL_KIND_LABELS[kind],
      );
      const correct = await checkApprovalCode(ctx, kind, args.code);
      if (!correct) {
        await db
          .update(schema.voidApprovals)
          .set({ dotCount: 0, updatedAt: new Date() })
          .where(eq(schema.voidApprovals.id, args.id));
        const branches = await loadBranches(ctx);
        const { lockMs, triesLeft } = await recordApprovalFailure(ctx, {
          kind,
          branchCode: row.branchCode,
          branchName: branchNameOf(row.branchCode, branches),
          label: APPROVAL_KIND_LABELS[kind],
        });
        if (lockMs > 0)
          throw new Error(
            approvalLockedMessage(APPROVAL_KIND_LABELS[kind], lockMs),
          );
        throw new Error(
          `${APPROVAL_KIND_LABELS[kind]} code is wrong. Not approved — enter the correct ${APPROVAL_KIND_LABELS[kind]} code (chosen in My Account, or the manager password / manager code if no separate code is set). ${triesLeft} ${triesLeft === 1 ? "try" : "tries"} left before the code locks for ${APPROVAL_LOCK_MINUTES} minutes.`,
        );
      }
      await clearApprovalFailures(ctx, kind, row.branchCode);
      // Poora check v289 band: manzoori sirf intezaar
      // wali darkhwast par lagti hai. Manager ne mana kar
      // diya ho ya darkhwast khatam ho gayi ho to baad
      // wali haan usay wapas zinda nahi karti.
      const approvedRows = await db
        .update(schema.voidApprovals)
        .set({
          // A reviewed offline Cash Out is finished work (done),
          // not an approval waiting for the branch to save.
          status: isOfflineReview ? "done" : "approved",
          dotCount: 0,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(schema.voidApprovals.id, args.id),
            eq(schema.voidApprovals.status, "pending"),
          ),
        )
        .returning({ id: schema.voidApprovals.id });
      if (approvedRows.length === 0) {
        throw new Error(
          "This request is no longer waiting. The worker must press Void Bill / Cancel / Cash Out again.",
        );
      }
      await logSecurityEvent(ctx, {
        kind: "approval_approved",
        role: "manager",
        branchCode: row.branchCode,
        title: `${APPROVAL_KIND_LABELS[kind]} approved`,
        detail: `Lofty ${branchNameOf(row.branchCode, await loadBranches(ctx))} Branch${row.reasonOption ? ` · Reason: ${row.reasonOption}` : ""}${isOfflineReview ? " · Offline Cash Out review" : ""}`,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  rejectVoidApproval: defineAction({
    description:
      "Manager refused a branch approval request (Void Bill, Running Order Cancel, or Cash Out short/over) from the Owner/Manager section: the branch screen shows the refusal and the bill stays paid / the order stays open / the Cash Out does not save. A refused Cash Out short/over keeps its notification in the Manager and Accounts bell for 7 days (branch, SHORT/OVER amount, counted / expected, branch reason) — refusing and then recounting exact never makes that notification disappear.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const row = await loadVoidApproval(ctx, args.id);
      await db
        .update(schema.voidApprovals)
        .set({ status: "rejected", dotCount: 0, updatedAt: new Date() })
        .where(
          and(
            eq(schema.voidApprovals.id, args.id),
            eq(schema.voidApprovals.status, "pending"),
          ),
        );
      if (row && row.status === "pending") {
        const label =
          row.kind === "cashout"
            ? "Cash Out (Short / Over)"
            : "Void Bill / Running Order Cancel";
        await logSecurityEvent(ctx, {
          kind: "approval_rejected",
          role: "manager",
          branchCode: row.branchCode,
          title: `${label} refused`,
          detail: `Lofty ${branchNameOf(row.branchCode, await loadBranches(ctx))} Branch`,
        });
      }
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getDashboard: defineAction({
    description:
      "Branch Sales Report with a date filter — Today, Last 7 Days, Last 30 Days or This Month (Bahrain time, void bills excluded): period sales, bills, VAT 10% (TRN 200000000000001), payment split, top items and a day-by-day list for the whole period, plus today's figures, yesterday's sales and the not-yet-cashed-out shift's sales. Sale data stays for the full month and beyond — the date changing only moves it from Today into Last 7 / Last 30 Days, it never disappears, Cash Out or no Cash Out (owner rule 2026-12-17).",
    request: z.object({
      ...branchAuth,
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      periodSalesFils: z.number(),
      periodBills: z.number(),
      periodVatFils: z.number(),
      periodAvgBillFils: z.number(),
      periodPayments: z.array(
        z.object({
          payment: z.string(),
          totalFils: z.number(),
          count: z.number(),
        }),
      ),
      periodTopItems: z.array(
        z.object({ name: z.string(), qty: z.number(), totalFils: z.number() }),
      ),
      daily: z.array(
        z.object({
          day: z.string(),
          totalFils: z.number(),
          vatFils: z.number(),
          count: z.number(),
        }),
      ),
      todaySalesFils: z.number(),
      todayBills: z.number(),
      // Branch Home order split (owner order 2026-12-19):
      // Morning/Night paid order counts only — no sales
      // amount ever goes to Branch Home with these.
      todayMorningOrders: z.number(),
      todayNightOrders: z.number(),
      todayVatFils: z.number(),
      yesterdaySalesFils: z.number(),
      yesterdayBills: z.number(),
      weekVatFils: z.number(),
      vatPct: z.number(),
      vatTrn: z.string(),
      avgBillFils: z.number(),
      payments: z.array(
        z.object({
          payment: z.string(),
          totalFils: z.number(),
          count: z.number(),
        }),
      ),
      topItems: z.array(
        z.object({ name: z.string(), qty: z.number(), totalFils: z.number() }),
      ),
      last7: z.array(
        z.object({
          day: z.string(),
          totalFils: z.number(),
          vatFils: z.number(),
          count: z.number(),
        }),
      ),
      // The shift that was cashed in and not cashed out yet: its
      // sale is safe in the system and comes in Cash Out, even
      // when it started on a previous day.
      shiftPending: z.boolean(),
      shiftSalesFils: z.number(),
      shiftBills: z.number(),
      shiftMorningOrders: z.number(),
      shiftNightOrders: z.number(),
      shiftFrom: z.string().nullable(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      const { fromDay, toDay } = periodRange(args.period);
      const rows = await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.branchCode, branch.code))
        .orderBy(asc(schema.bills.id));
      const paid = rows.filter((r) => r.status === "paid");
      // A bill belongs to the day it was settled (same day rule as
      // Cash Out and the Manager dashboard).
      const dayOf = (r: BillRow) =>
        bahrainDayKey(r.closedAt ?? r.createdAt);
      const todayKey = bahrainDayKey(new Date());
      const yesterdayKey = bahrainDayKey(bahrainDayStart(1));
      const today = paid.filter((r) => dayOf(r) === todayKey);
      const yesterday = paid.filter((r) => dayOf(r) === yesterdayKey);
      const inPeriod = paid.filter((r) => {
        const key = dayOf(r);
        return key >= fromDay && key <= toDay;
      });
      const todaySalesFils = today.reduce((s, r) => s + r.totalFils, 0);
      const periodSalesFils = inPeriod.reduce(
        (s, r) => s + r.totalFils,
        0,
      );

      const splitOf = (list: BillRow[]) => {
        const map = new Map<string, { totalFils: number; count: number }>();
        for (const r of list) {
          for (const part of billSplits(r)) {
            const cur = map.get(part.payment) ?? { totalFils: 0, count: 0 };
            cur.totalFils += part.amountFils;
            cur.count += 1;
            map.set(part.payment, cur);
          }
        }
        return [...map.entries()]
          .map(([payment, v]) => ({ payment, ...v }))
          .sort((a, b) => b.totalFils - a.totalFils);
      };

      const lines = await db.select().from(schema.billLines);
      const topOf = (list: BillRow[]) => {
        const ids = new Set(list.map((r) => r.id));
        const map = new Map<string, { qty: number; totalFils: number }>();
        for (const l of lines) {
          if (!ids.has(l.billId)) continue;
          const cur = map.get(l.name) ?? { qty: 0, totalFils: 0 };
          cur.qty += l.qty;
          cur.totalFils += l.priceFils * l.qty;
          map.set(l.name, cur);
        }
        return [...map.entries()]
          .map(([name, v]) => ({ name, ...v }))
          .sort((a, b) => b.qty - a.qty)
          .slice(0, 8);
      };

      const dayRow = (key: string) => {
        const dayRows = paid.filter((r) => dayOf(r) === key);
        return {
          day: key,
          totalFils: dayRows.reduce((s, r) => s + r.totalFils, 0),
          vatFils: dayRows.reduce((s, r) => s + r.vatFils, 0),
          count: dayRows.length,
        };
      };
      const last7 = [];
      for (let i = 6; i >= 0; i--) {
        last7.push(dayRow(bahrainDayKey(bahrainDayStart(i))));
      }
      // Every day of the chosen period, newest first, so a full
      // month of daily sale is one tap away and nothing hides.
      const daily = [];
      {
        const start = new Date(`${fromDay}T00:00:00Z`).getTime();
        const end = new Date(`${toDay}T00:00:00Z`).getTime();
        for (let t = end; t >= start; t -= 24 * 60 * 60 * 1000) {
          daily.push(dayRow(new Date(t).toISOString().slice(0, 10)));
        }
      }
      const shift = await loadShiftStatus(ctx, branch);
      const countShift = (list: BillRow[], which: SalesShift) =>
        list.filter((r) => paidBillSalesShift(r) === which).length;
      // Open-shift segment = paid bills since the last Cash
      // Out (the same segment shiftBills counts), so Branch
      // Home Morning + Night orders always add up to the
      // Shift Bills count it already shows.
      let shiftSegment = today;
      if (shift.shiftPending) {
        const lastOutRows = await db
          .select()
          .from(schema.cashSummaries)
          .where(eq(schema.cashSummaries.branchCode, branch.code))
          .orderBy(desc(schema.cashSummaries.id))
          .limit(1);
        const sinceMs = lastOutRows[0]?.createdAt.getTime() ?? 0;
        shiftSegment = paid.filter(
          (r) => (r.closedAt ?? r.createdAt).getTime() > sinceMs,
        );
      }

      return {
        period: args.period,
        fromDay,
        toDay,
        periodSalesFils,
        periodBills: inPeriod.length,
        periodVatFils: inPeriod.reduce((s, r) => s + r.vatFils, 0),
        periodAvgBillFils: inPeriod.length
          ? Math.round(periodSalesFils / inPeriod.length)
          : 0,
        periodPayments: splitOf(inPeriod),
        periodTopItems: topOf(inPeriod),
        daily,
        todaySalesFils,
        todayBills: today.length,
        todayMorningOrders: countShift(today, "morning"),
        todayNightOrders: countShift(today, "night"),
        todayVatFils: today.reduce((s, r) => s + r.vatFils, 0),
        yesterdaySalesFils: yesterday.reduce(
          (s, r) => s + r.totalFils,
          0,
        ),
        yesterdayBills: yesterday.length,
        weekVatFils: last7.reduce((s, d) => s + d.vatFils, 0),
        vatPct: VAT_PCT,
        vatTrn: (await loadSettings(ctx)).vatTrn,
        avgBillFils: today.length
          ? Math.round(todaySalesFils / today.length)
          : 0,
        payments: splitOf(today),
        topItems: topOf(today),
        last7,
        shiftPending: shift.shiftPending,
        shiftSalesFils: shift.shiftSalesFils,
        shiftBills: shift.shiftBills,
        shiftMorningOrders: countShift(shiftSegment, "morning"),
        shiftNightOrders: countShift(shiftSegment, "night"),
        shiftFrom: shift.shiftPending ? shift.lastCashInAt : null,
      };
    },
  }),
  saveOpenOrder: defineAction({
    description:
      "Saves the punched but unpaid order as a Running (open) order for the logged-in branch, so leaving the Punch screen never loses it; it is not a paid bill yet.",
    request: z.object({
      ...branchAuth,
      orderType: z.string().trim().min(1).max(30),
      discountPct: z.number().int().min(0).max(100).default(0),
      note: z.string().max(200).default(""),
      clientRef: z.string().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField,
      lines: z
        .array(
          z.object({
            // Menu item id for the ingredient-usage snapshot;
            // 0 from an older queued entry (name match instead).
            itemId: z.number().int().min(0).max(1000000).default(0),
            name: z.string().trim().min(1).max(80),
            priceFils: z.number().int().min(0).max(1000000),
            qty: z.number().int().min(1).max(999),
          }),
        )
        .min(1)
        .max(100),
    }),
    response: z.object({ bill: billSchema }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.clientRef,
      );
      const db = ctx.db<typeof schema>();
      if (args.clientRef) {
        const existing = await db
          .select()
          .from(schema.bills)
          .where(
            and(
              eq(schema.bills.branchCode, branch.code),
              eq(schema.bills.clientRef, args.clientRef),
            ),
          )
          .limit(1);
        if (existing[0])
          return { bill: await billWithLines(ctx, existing[0].id) };
      }
      const gateOpen = await cashEntryGate(
        ctx,
        branch,
        args.clientCreatedAt,
        args.clientRef,
      );
      const settings = await loadSettings(ctx);
      const subtotalFils = args.lines.reduce(
        (sum, l) => sum + l.priceFils * l.qty,
        0,
      );
      const discountFils = Math.round((subtotalFils * args.discountPct) / 100);
      const totalFils = subtotalFils - discountFils;
      const vatFils =
        settings.vatPct > 0
          ? totalFils - Math.round(totalFils / (1 + settings.vatPct / 100))
          : 0;
      const [bill] = await db
        .insert(schema.bills)
        .values({
          branchCode: branch.code,
          billNo: 0,
          orderType: args.orderType,
          payment: "Unpaid",
          subtotalFils,
          discountPct: args.discountPct,
          discountFils,
          totalFils,
          paidFils: 0,
          changeFils: 0,
          vatFils,
          note: args.note,
          status: "open",
          clientRef: args.clientRef,
          createdAt: clientDate(args.clientCreatedAt),
        })
        .returning();
      if (!bill) throw new Error("Order could not be saved. Try again.");
      for (const line of args.lines) {
        await db.insert(schema.billLines).values({
          billId: bill.id,
          itemId: line.itemId,
          name: line.name,
          priceFils: line.priceFils,
          qty: line.qty,
        });
      }
      if (!gateOpen)
        await logOfflineEntryReview(
          ctx,
          branch,
          `Offline running order synced — Lofty ${branch.name} Branch`,
          `${args.orderType} · BD ${(totalFils / 1000).toFixed(3)} · Saved on the device while internet was off; the shift was closed on the server when it synced, so the order was saved for manager review instead of being lost.`,
        );
      ctx.invalidateQueries();
      return { bill: await billWithLines(ctx, bill.id) };
    },
  }),

  listOpenOrders: defineAction({
    description:
      "Lists the logged-in branch's Running (open, unpaid) orders, newest first, with their lines.",
    request: z.object({ ...branchAuth }),
    response: z.object({ orders: z.array(billSchema) }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            eq(schema.bills.branchCode, branch.code),
            eq(schema.bills.status, "open"),
          ),
        )
        .orderBy(desc(schema.bills.id))
        // Poora check v289 band: Running Order 100 se zyada
        // hon to purana wala screen se gayab nahi hota.
        .limit(500);
      const lines = await db.select().from(schema.billLines);
      const byBill = new Map<number, LineRow[]>();
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      return { orders: rows.map((r) => toBill(r, byBill.get(r.id) ?? [])) };
    },
  }),

  listPickupOrders: defineAction({
    description:
      "Pickup Dashboard for the logged-in branch (owner order 2026-12-19; turned OFF on every branch home screen and its work closed too by owner order 2026-12-20 — it only opens again when Owner/Manager turns Pickup Dashboard ON for that branch in Branch Settings, where its setting stays saved; while off this refuses): every paid Pickup Order and Car Pickup bill of this branch with its bill number, items, amount, payment method and time, and where it stands at the counter — waiting, ready or picked_up. A Pickup bill appears here the moment it is punched and paid; Running (unpaid) orders join only after they settle, and Sit & Eat / Home Delivery / void bills never appear. Orders clear from this branch screen under the same rule as Branch Bills: only after Cash Out is done AND the morning 1:00 AM Bahrain time has come — an order still waiting or ready never clears, so nothing waiting for a customer can disappear. Nothing is deleted; the bills stay in history and reports.",
    request: z.object({ ...branchAuth }),
    response: z.object({
      orders: z.array(pickupOrderSchema),
      waitingCount: z.number(),
      readyCount: z.number(),
      pickedUpCount: z.number(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requirePickupDashboardOn(ctx, branch);
      const db = ctx.db<typeof schema>();
      const allRows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            eq(schema.bills.branchCode, branch.code),
            ne(schema.bills.status, "open"),
            ne(schema.bills.status, "cancelled"),
          ),
        )
        .orderBy(desc(schema.bills.id));
      const hiddenUntilMs = await branchBillsHiddenUntilMs(
        ctx,
        branch,
        allRows,
      );
      const rows = allRows
        .filter(
          (r) =>
            r.status === "paid" &&
            (PICKUP_ORDER_TYPES as readonly string[]).includes(r.orderType) &&
            // Picked-up orders clear with the shift's bills
            // (Cash Out + 1:00 AM, same as Branch Bills); an
            // order still waiting or ready stays until the
            // customer takes it, however old it is.
            (r.pickupStatus !== "picked_up" ||
              (r.closedAt ?? r.createdAt).getTime() > hiddenUntilMs),
        )
        .slice(0, 200);
      const lines = await db.select().from(schema.billLines);
      const byBill = new Map<number, LineRow[]>();
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      const orders = rows.map((r) => toPickupOrder(r, byBill.get(r.id) ?? []));
      // Poora check v289 band: ginti saari entry ki hai,
      // sirf screen par aayi hui 200 ki nahi.
      const allPickup = allRows.filter(
        (r) =>
          r.status === "paid" &&
          (PICKUP_ORDER_TYPES as readonly string[]).includes(r.orderType) &&
          (r.pickupStatus !== "picked_up" ||
            (r.closedAt ?? r.createdAt).getTime() > hiddenUntilMs),
      );
      return {
        orders,
        waitingCount: allPickup.filter(
          (r) => r.pickupStatus !== "ready" && r.pickupStatus !== "picked_up",
        ).length,
        readyCount: allPickup.filter((r) => r.pickupStatus === "ready")
          .length,
        pickedUpCount: allPickup.filter(
          (r) => r.pickupStatus === "picked_up",
        ).length,
      };
    },
  }),

  setPickupStatus: defineAction({
    description:
      "Pickup Dashboard step for the logged-in branch (refused while Pickup Dashboard is turned off for the branch in Owner/Manager > Branch Settings — owner order 2026-12-20, its work is closed too, setting stays saved there): marks one paid Pickup / Car Pickup bill Ready (the order is made and waiting at the counter) or Picked Up (the customer took it). Picked Up can be marked straight from Waiting when the customer is already there. The step and its time save on the bill itself, so every screen and a later login see the same state. Only this branch's own paid pickup bills can be marked — another branch's bill, a Sit & Eat / Home Delivery bill, an unpaid Running order or a void bill is refused, and marking the same step twice keeps the first time.",
    request: z.object({
      clientRef: clientRefField,
      ...branchAuth,
      id: z.number().int().min(1),
      status: z.enum(["ready", "picked_up"]),
    }),
    response: z.object({
      ok: z.literal(true),
      id: z.number(),
      pickupStatus: z.enum(["waiting", "ready", "picked_up"]),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{
      ok: true;
      id: number;
      pickupStatus: "waiting" | "ready" | "picked_up";
    }> {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: true; id: number; pickupStatus: "waiting" | "ready" | "picked_up" }>(ctx, "setPickupStatus", args.clientRef);
      if (doneV285) return doneV285;
      await requirePickupDashboardOn(ctx, branch);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            eq(schema.bills.id, args.id),
            eq(schema.bills.branchCode, branch.code),
          ),
        )
        .limit(1);
      const bill = rows[0];
      if (
        !bill ||
        bill.status !== "paid" ||
        !(PICKUP_ORDER_TYPES as readonly string[]).includes(bill.orderType)
      ) {
        throw new Error(
          "This order is not a paid pickup order of this branch. Refresh the Pickup Dashboard.",
        );
      }
      const now = new Date();
      // Same step twice (double tap / offline sync replay)
      // keeps the first stamp; a step never moves backwards.
      if (args.status === "ready" && bill.pickupStatus === "") {
        await db
          .update(schema.bills)
          .set({ pickupStatus: "ready", pickupReadyAt: now })
          .where(eq(schema.bills.id, bill.id));
        ctx.invalidateQueries();
        const resultV285 = { ok: true as const, id: bill.id, pickupStatus: "ready" as const };
        await saveClientRefResult(ctx, "setPickupStatus", args.clientRef, resultV285);
        return resultV285;
      }
      if (args.status === "picked_up" && bill.pickupStatus !== "picked_up") {
        await db
          .update(schema.bills)
          .set({
            pickupStatus: "picked_up",
            pickupReadyAt: bill.pickupReadyAt ?? now,
            pickupDoneAt: now,
          })
          .where(eq(schema.bills.id, bill.id));
        ctx.invalidateQueries();
        const resultV285 = { ok: true as const, id: bill.id, pickupStatus: "picked_up" as const };
        await saveClientRefResult(ctx, "setPickupStatus", args.clientRef, resultV285);
        return resultV285;
      }
      const resultV285 = {
        ok: true as const,
        id: bill.id,
        pickupStatus: (bill.pickupStatus === "ready" ||
        bill.pickupStatus === "picked_up"
          ? bill.pickupStatus
          : "waiting") as "waiting" | "ready" | "picked_up",
      };
      await saveClientRefResult(ctx, "setPickupStatus", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  settleOpenOrder: defineAction({
    description:
      "Settles a Running (open) order from the Running Orders screen: records the payment (which can split across ways, e.g. part Cash part Card, parts adding up to the total), gives it the next bill number in the branch series and returns the paid bill.",
    request: z.object({
      ...branchAuth,
      id: z.number().int().min(0),
      payment: z.string().trim().min(1).max(30),
      splits: z
        .array(
          z.object({
            payment: z.string().trim().min(1).max(30),
            amountFils: z.number().int().min(0).max(10000000),
          }),
        )
        .max(9)
        .default([]),
      paidFils: z.number().int().min(0).max(10000000),
      clientRef: z.string().trim().max(80).default(""),
      // Running Order punched offline has no server id on the
      // device; its saveOpenOrder clientRef names it on sync.
      orderClientRef: z.string().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({ bill: billSchema }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.clientRef || args.orderClientRef,
      );
      const db = ctx.db<typeof schema>();
      if (args.clientRef) {
        const existing = await db
          .select()
          .from(schema.bills)
          .where(
            and(
              eq(schema.bills.branchCode, branch.code),
              eq(schema.bills.clientRef, args.clientRef),
              eq(schema.bills.status, "paid"),
            ),
          )
          .limit(1);
        if (existing[0]) {
          await snapshotIngredientUsage(ctx, existing[0].id, branch.code);
          return { bill: await billWithLines(ctx, existing[0].id) };
        }
      }
      const gateOpen = await cashEntryGate(
        ctx,
        branch,
        args.clientCreatedAt,
        args.clientRef || args.orderClientRef,
      );
      if (args.id <= 0 && !args.orderClientRef)
        throw new Error("This order is not open anymore. Refresh Running Orders.");
      const rows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            args.id > 0
              ? eq(schema.bills.id, args.id)
              : eq(schema.bills.clientRef, args.orderClientRef),
            eq(schema.bills.branchCode, branch.code),
            eq(schema.bills.status, "open"),
          ),
        )
        .limit(1);
      const order = rows[0];
      if (!order) {
        // Already settled (paid) = done. A queued offline settle
        // syncing after the order was settled online clears as
        // synced with that paid bill, never pending forever.
        const doneRows = await db
          .select()
          .from(schema.bills)
          .where(
            and(
              args.id > 0
                ? eq(schema.bills.id, args.id)
                : eq(schema.bills.clientRef, args.orderClientRef),
              eq(schema.bills.branchCode, branch.code),
              eq(schema.bills.status, "paid"),
            ),
          )
          .limit(1);
        if (doneRows[0]) {
          await snapshotIngredientUsage(ctx, doneRows[0].id, branch.code);
          return { bill: await billWithLines(ctx, doneRows[0].id) };
        }
        throw new Error("This order is not open anymore. Refresh Running Orders.");
      }
      const resolved = resolvePayment(
        args.payment,
        args.paidFils,
        args.splits,
        order.totalFils,
      );
      const settledAt = clientDate(args.clientCreatedAt);
      // Poora check v289 band: ek Running Order ek hi dafa
      // settle hota hai. Do jagah se ek saath settle dabay
      // to pehla wala bill number aur paisay wala tareeqa
      // rehta hai; doosra wala wohi paid bill wapas le
      // jaata hai — bill number dobara nahi badalta,
      // paisay wala tareeqa peeche nahi hota.
      const settledRows = await db
        .update(schema.bills)
        .set({
          status: "paid",
          payment: resolved.label,
          paymentSplits:
            order.totalFils > 0 ? JSON.stringify(resolved.splits) : "",
          paidFils: resolved.paidFils,
          changeFils: resolved.changeFils,
          // Number allocated inside the update itself, same as
          // punchBill — simultaneous settles/punches in one
          // branch can never share a bill number.
          billNo: sql`(SELECT COALESCE(MAX(bill_no), ${branch.billBase - 1}) + 1 FROM bills WHERE branch_code = ${branch.code} AND bill_no >= ${branch.billBase} AND bill_no < ${branch.billBase + 100000})`,
          clientRef: args.clientRef || order.clientRef,
          shift: salesShiftOfDate(settledAt),
          closedAt: settledAt,
        })
        .where(
          and(
            eq(schema.bills.id, order.id),
            eq(schema.bills.branchCode, branch.code),
            eq(schema.bills.status, "open"),
          ),
        )
        .returning({ id: schema.bills.id });
      if (settledRows.length === 0) {
        // Doosri jagah se pehle hi settle ho gaya: wohi
        // paid bill wapas, kuch nahi hilta.
        await snapshotIngredientUsage(ctx, order.id, branch.code);
        return { bill: await billWithLines(ctx, order.id) };
      }
      // Settled now: ingredient usage snapshots here, never
      // while the order was running/unpaid.
      await snapshotIngredientUsage(ctx, order.id, branch.code);
      if (!gateOpen)
        await logOfflineEntryReview(
          ctx,
          branch,
          `Offline bill synced — Lofty ${branch.name} Branch`,
          `${order.orderType} · BD ${(order.totalFils / 1000).toFixed(3)} · Settled on the device while internet was off; the shift was closed on the server when it synced, so the sale was saved for manager review instead of being lost.`,
        );
      ctx.invalidateQueries();
      return { bill: await billWithLines(ctx, order.id) };
    },
  }),

  cancelOpenOrder: defineAction({
    description:
      "Cancels a Running (open, unpaid) order — the same manager approval as Void Bill is required: the worker presses Cancel, the manager enters the manager code in the separate Owner/Manager section (the branch screen only shows masked dots while the manager types), and cancelling then needs that approved request (approvalId) and a written cancel reason — without either, the order is not cancelled. The manager password can also be given directly (managerPassword) instead of an approval. The order leaves Running Orders and is kept as a cancelled order with its reason. Settled bills are never touched.",
    request: z.object({
      ...branchAuth,
      // Real order id, or 0 with orderClientRef / billClientRef
      // for a Running Order saved offline; neither = clean
      // refusal, never a stuck pending entry.
      id: z.number().int().min(0).default(0),
      orderClientRef: z.string().trim().max(80).default(""),
      billClientRef: z.string().trim().max(80).default(""),
      managerPassword: z.string().max(60).default(""),
      approvalId: z.number().int().min(0).default(0),
      reason: z
        .string()
        .trim()
        .min(1, "Write the cancel reason — reason is required.")
        .max(200),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const { branch, managerRestore } = await requireBranchForVoidReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.orderClientRef || args.billClientRef,
      );
      const db = ctx.db<typeof schema>();
      const orderRef = args.orderClientRef || args.billClientRef;
      if (args.id <= 0 && !orderRef)
        throw new Error(
          "This order cannot be identified. Refresh Running Orders and tap Cancel on the real order.",
        );
      const anyRows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            args.id > 0
              ? eq(schema.bills.id, args.id)
              : eq(schema.bills.clientRef, orderRef),
            eq(schema.bills.branchCode, branch.code),
          ),
        )
        .limit(1);
      const orderId = anyRows[0]?.id ?? 0;
      // Already cancelled = done; a queued offline cancel
      // syncing late clears as synced (same as Void Bill).
      if (anyRows[0]?.status === "cancelled") return { ok: true };
      if (!managerRestore)
        await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (managerRestore) {
        // Manager restore — upar void wala hi usool.
      } else if (args.approvalId > 0) {
        const approval = await loadVoidApproval(ctx, args.approvalId);
        if (
          !approval ||
          approval.status !== "approved" ||
          approval.branchCode !== branch.code ||
          approval.billId !== orderId
        ) {
          throw new Error(
            "Manager approval is not ready. Order was not cancelled — the manager must enter the correct code in the Manager section first.",
          );
        }
      } else if (
        !(await checkApprovalCodeLimited(
          ctx,
          "cancel",
          branch,
          args.managerPassword,
          "Order was not cancelled — only the manager can cancel a running order.",
        ))
      ) {
        throw new Error(
          "Running Order Cancel code is required. Order was not cancelled — only the manager can cancel a running order.",
        );
      }
      const rows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            eq(schema.bills.id, orderId),
            eq(schema.bills.branchCode, branch.code),
            eq(schema.bills.status, "open"),
          ),
        )
        .limit(1);
      if (!rows[0]) {
        throw new Error("This order is not open anymore. Refresh Running Orders.");
      }
      // Kept, not deleted, with the written cancel reason (same
      // column as the void reason).
      await db
        .update(schema.bills)
        .set({
          status: "cancelled",
          closedAt: new Date(),
          voidReason: args.reason,
        })
        .where(
          and(
            eq(schema.bills.id, orderId),
            eq(schema.bills.branchCode, branch.code),
            eq(schema.bills.status, "open"),
          ),
        );
      if (args.approvalId > 0) {
        await db
          .update(schema.voidApprovals)
          .set({ status: "done", dotCount: 0, updatedAt: new Date() })
          .where(eq(schema.voidApprovals.id, args.approvalId));
      }
      await logSecurityEvent(ctx, {
        kind: "cancel_order",
        role: "branch",
        branchCode: branch.code,
        title: `Running order cancelled — Lofty ${branch.name} Branch`,
        detail: `Bill ${rows[0]?.billNo ?? orderId} · BD ${((rows[0]?.totalFils ?? 0) / 1000).toFixed(3)} · Reason: ${args.reason}`,
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  settleBill: defineAction({
    description:
      "Settles a Pay Later (On Account) bill by recording how it was finally paid: Cash or Card.",
    request: z.object({
      ...branchAuth,
      id: z.number().int().min(0),
      // Poora check v283 band: bill ki device pehchan bhi
      // saath aati hai — server ki data file nayi ban jaye
      // to mehfooz copy (journal) mein ye settle bhi rehta
      // hai aur bill ko usi pehchan se dhoondh kar paisay
      // wala tareeqa wapas lag jata hai; purana number nayi
      // file mein kisi aur bill ko kabhi nahi lagta.
      billClientRef: z.string().trim().max(80).default(""),
      clientRef: clientRefField,
      payment: z.enum(["Cash", "Card", "BenefitPay"]),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      // Device queue / mehfooz copy wala settle Manager
      // login se bhi sync hota hai, baaki paisay walay
      // kaam ki tarah (sale gayab + Sync atka fix
      // 2026-12-22): pehle sirf branch login chalta tha,
      // branch Logout ho aur manager andar ho to ye
      // entry pending atki rehti thi. Seedha online
      // settle waisa hi branch login maangta hai —
      // mohar (clientCreatedAt + pehchan) ke baghair
      // manager token yahan nahi chalta.
      const branch = await requireBranchForCashReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.clientRef || args.billClientRef,
      );
      const doneV283 = await storedClientRefResult<{ ok: boolean }>(ctx, "settleBill", args.clientRef);
      if (doneV283) return doneV283;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.bills)
        .where(
          and(
            args.billClientRef
              ? eq(schema.bills.clientRef, args.billClientRef)
              : eq(schema.bills.id, args.id),
            eq(schema.bills.branchCode, branch.code),
          ),
        )
        .limit(1);
      const bill = rows[0];
      if (!bill) throw new Error("Bill not found.");
      // Poora check v287 band: Pay Later settle sirf paid
      // bill par hota hai. Pehle khula (Running) bill is
      // raaste se guzar jata to us ka paisay wala tareeqa
      // khaali ho jata tha, aur band (void/cancelled) bill
      // ka tareeqa bhi badal sakta tha. Paid bill par On
      // Account hisa na ho to woh pehle hi settle hai —
      // wohi jawab wapas, kuch nahi hilta (kataar / mehfooz
      // copy dobara aaye to pending nahi atkta).
      if (bill.status !== "paid") {
        throw new Error(
          "This bill is not a paid Pay Later bill. Refresh and choose the bill again.",
        );
      }
      if (!billSplits(bill).some((part) => part.payment === "On Account")) {
        const resultV287 = { ok: true };
        await saveClientRefResult(ctx, "settleBill", args.clientRef, resultV287);
        return resultV287;
      }
      // Settling turns the On Account part into the way it was finally
      // paid — on a split bill (part Cash, part On Account) only that
      // part changes, merging into the same way if it is already a
      // part; a bill fully On Account becomes that single way.
      const parts = billSplits(bill).map((part) =>
        part.payment === "On Account"
          ? { payment: args.payment, amountFils: part.amountFils }
          : part,
      );
      const merged: PaymentSplit[] = [];
      for (const part of parts) {
        const existing = merged.find((m) => m.payment === part.payment);
        if (existing) existing.amountFils += part.amountFils;
        else merged.push({ ...part });
      }
      await db
        .update(schema.bills)
        .set({
          payment: merged.map((part) => part.payment).join(" + "),
          paymentSplits: JSON.stringify(merged),
        })
        .where(eq(schema.bills.id, bill.id));
      ctx.invalidateQueries();
      const resultV283 = { ok: true };
      await saveClientRefResult(ctx, "settleBill", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  branchHeartbeat: defineAction({
    description:
      "Branch device heartbeat while the branch login session is active (every 20 seconds, and on reconnect): the server records the branch as online with its last-seen time. If heartbeats stop for over 60 seconds the Owner/Manager bell shows one '<Branch> Branch is offline' notification with badge and sound; when heartbeats resume it shows one '<Branch> Branch is back online'. One presence row per branch, so refresh, multiple tabs/devices and reconnect retries never duplicate either notification. A clean Branch Logout sends state logout and no offline notification follows. Manager Branches shows Online/Offline and last seen from the same record.",
    request: z.object({
      ...branchAuth,
      state: z.enum(["online", "logout"]).default("online"),
    }),
    response: z.object({ ok: z.boolean(), status: z.string() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const rows = await db
        .select()
        .from(schema.branchPresence)
        .where(eq(schema.branchPresence.branchCode, branch.code))
        .limit(1);
      const prev = rows[0];
      if (args.state === "logout") {
        const values = {
          branchCode: branch.code,
          state: "logout" as const,
          lastSeenAt: now,
          lastOfflineAt: prev?.lastOfflineAt ?? null,
          lastOnlineAt: prev?.lastOnlineAt ?? null,
          updatedAt: now,
        };
        if (prev) {
          await db
            .update(schema.branchPresence)
            .set(values)
            .where(eq(schema.branchPresence.branchCode, branch.code));
        } else {
          await db.insert(schema.branchPresence).values(values);
        }
        return { ok: true, status: "logout" };
      }
      // Wapas online: pehle heartbeat se gap threshold se
      // zyada tha aur clean logout nahi tha, to offline +
      // back-online transition ek hi dafa record hota hai.
      const wasOffline =
        prev &&
        prev.state !== "logout" &&
        now.getTime() - prev.lastSeenAt.getTime() >
          BRANCH_OFFLINE_AFTER_MS;
      const values = {
        branchCode: branch.code,
        state: "online" as const,
        lastSeenAt: now,
        lastOfflineAt: wasOffline
          ? new Date(prev.lastSeenAt.getTime() + BRANCH_OFFLINE_AFTER_MS)
          : (prev?.lastOfflineAt ?? null),
        lastOnlineAt: wasOffline ? now : (prev?.lastOnlineAt ?? null),
        updatedAt: now,
      };
      if (prev) {
        await db
          .update(schema.branchPresence)
          .set(values)
          .where(eq(schema.branchPresence.branchCode, branch.code));
      } else {
        await db.insert(schema.branchPresence).values(values);
      }
      if (wasOffline) ctx.invalidateQueries();
      return { ok: true, status: "online" };
    },
  }),

  verifyWorkerPin: defineAction({
    description:
      "Checks the worker PIN for the logged-in branch (for now 123; only the manager changes it, in the Manager dashboard Worker PIN section); clicking Daily Inventory asks for it first, and only the correct PIN opens it. Cash In and punching ask for the Morning/Night Shift Code instead (verifyBranchShiftCode).",
    request: z.object({
      ...branchAuth,
      pin: z.string().trim().min(1, "Enter the worker PIN").max(12),
    }),
    response: z.object({ ok: z.boolean(), pinHash: z.string() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return {
        ok: await checkWorkerPin(ctx, branch, args.pin),
        // Current PIN hash for the device check, so a manager PIN
        // change reaches this device and offline checking follows.
        pinHash: await workerPinHash(ctx, branch),
      };
    },
  }),

  verifyBranchShiftCode: defineAction({
    description:
      "Checks the Morning Shift Code or Night Shift Code for the logged-in branch, whichever Bahrain shift is running now (Morning 6:00 am-6:00 pm, Night 6:00 pm-6:00 am). Clicking Cash In and every punching option (Sit & Eat, Pickup Order, Car Pickup, Home Delivery, Advance Order, Punch) asks for it first; only the current shift's correct code opens the option — the other shift's code is refused. Owner/Manager changes the codes in Settings > My Account; management sales never ask for a code.",
    request: z.object({
      ...branchAuth,
      code: z.string().trim().min(1, "Enter the shift code").max(12),
    }),
    response: z.object({
      ok: z.boolean(),
      shift: z.enum(["morning", "night"]),
      shiftCodes: shiftCodeBundleSchema,
    }),
    async handler(ctx, args) {
      await requireBranch(ctx, args.branchCode, args.token);
      const shift = shiftCodeKindAt(new Date());
      return {
        ok: await checkBranchCode(ctx, shift, args.code),
        shift,
        // Current hashes for the device check, so a code change
        // in My Account reaches this branch on the next online
        // check and offline checking follows the new code.
        shiftCodes: await shiftCodeBundle(ctx),
      };
    },
  }),

  getBranchLogoutSetting: defineAction({
    description:
      "Fresh Shop Logout Code ON/OFF state for the logged-in branch, checked on every Logout press so a manager switch change in My Account applies at once. Returns the code hash bundle for the offline check — never the plain code.",
    request: z.object({ ...branchAuth }),
    response: z.object({
      enabled: z.boolean(),
      shiftCodes: shiftCodeBundleSchema,
    }),
    async handler(ctx, args) {
      await requireBranch(ctx, args.branchCode, args.token);
      const shiftCodes = await shiftCodeBundle(ctx);
      return { enabled: shiftCodes.shopLogoutEnabled, shiftCodes };
    },
  }),

  verifyShopLogoutCode: defineAction({
    description:
      "Checks the Shop Logout Code for the logged-in branch when the manager turned it ON in My Account > Shop Logout Code: only the correct code lets branch Logout happen, a wrong code keeps the branch logged in. When the switch is OFF no code is needed and ok is true. Returns the hash bundle for the offline check — never the plain code.",
    request: z.object({
      ...branchAuth,
      code: z.string().trim().min(1, "Enter the Shop Logout Code").max(12),
    }),
    response: z.object({
      ok: z.boolean(),
      enabled: z.boolean(),
      shiftCodes: shiftCodeBundleSchema,
    }),
    async handler(ctx, args) {
      await requireBranch(ctx, args.branchCode, args.token);
      const enabled = await shopLogoutCodeEnabled(ctx);
      return {
        ok: !enabled || (await checkBranchCode(ctx, "logout", args.code)),
        enabled,
        shiftCodes: await shiftCodeBundle(ctx),
      };
    },
  }),

  verifyManagerPassword: defineAction({
    description:
      "Checks the manager password (the demo password lofty-manager until the manager creates the real one); only the correct manager password opens the bill cancel reason step. The manager system is separate from branch login — the real password is only with the owner/manager.",
    request: z.object({
      ...branchAuth,
      password: z.string().min(1, "Enter the manager password").max(60),
    }),
    response: z.object({ ok: z.boolean(), needsSetup: z.boolean() }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireApprovalNotLocked(
        ctx,
        "managerPassword",
        branch.code,
        "Manager",
      );
      const ok = await checkManagerPassword(ctx, args.password);
      if (ok) {
        await clearApprovalFailures(ctx, "managerPassword", branch.code);
      } else {
        const { lockMs } = await recordApprovalFailure(ctx, {
          kind: "managerPassword",
          branchCode: branch.code,
          branchName: branch.name,
          label: "Manager",
        });
        if (lockMs > 0)
          throw new Error(approvalLockedMessage("Manager", lockMs));
      }
      return {
        ok,
        needsSetup: (await storedManagerPasswordHash(ctx)) === null,
      };
    },
  }),

  // ---- Owner/Manager system: separate from branch login ----
  // Its own login outside the branches, its own dashboard over all
  // 11 branches, and the manager password is changed only here —
  // never inside a branch section.
  managerSetupStatus: defineAction({
    description:
      "Tells whether the manager is still on the demo login. Until the manager sets the real Gmail/phone + password in My Account, the small demo login shown on the Owner/Manager login screen (demo Gmail/phone + demo password) opens the dashboard for checking; setting the real login stops the demo.",
    request: z.object({}),
    response: z.object({
      needsSetup: z.boolean(),
      twoFactorEnabled: z.boolean(),
    }),
    async handler(ctx) {
      return {
        needsSetup: (await storedManagerPasswordHash(ctx)) === null,
        twoFactorEnabled: await managerTwoFactorEnabled(ctx),
      };
    },
  }),

  setupManagerPassword: defineAction({
    description:
      "Creates the real manager password for the first time and opens the Owner/Manager dashboard; the demo password lofty-manager stops working from then on. Needs the manager setup code, which shows only in the Manager dashboard My Account option (never on the login screen). Only the owner/manager should know the new password; it is what Void Bill and the Owner/Manager login ask for. Refused once a manager password already exists.",
    request: z.object({
      setupCode: z
        .string()
        .trim()
        .min(1, "Enter the manager code")
        .max(40),
      password: z.string().min(1, "Enter the new manager password").max(60),
      device: z.string().trim().max(80).default(""),
    }),
    response: z.object({ token: z.string() }),
    async handler(ctx, args) {
      if ((await storedManagerPasswordHash(ctx)) !== null) {
        throw new Error(
          "Manager password is already set. Log in with the manager password.",
        );
      }
      const givenCode = await sha256(
        `lofty-pos:manager-setup:${args.setupCode.toUpperCase()}`,
      );
      if (givenCode !== MANAGER_SETUP_CODE_HASH) {
        throw new Error(
          "Code is wrong. Manager password was not created — enter the manager code shown in My Account in the Manager dashboard.",
        );
      }
      requireStrongPassword(args.password, "manager password");
      const db = ctx.db<typeof schema>();
      const value = await sha256(
        `lofty-pos:manager-password:${args.password}`,
      );
      await db
        .insert(schema.settings)
        .values({ key: "managerPassword", value });
      await saveSecuritySetting(
        ctx,
        LOGIN_PASSWORD_VALUE_KEYS.manager,
        args.password,
      );
      await revokeSessions(ctx, { role: "manager" });
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Manager password created",
        detail: "The demo manager login no longer works.",
      });
      ctx.invalidateQueries();
      return {
        token: await createAuthSession(ctx, "manager", "", args.device),
      };
    },
  }),

  managerLogin: defineAction({
    description:
      "Logs in the Owner/Manager dashboard with the manager Gmail or phone number plus password (either one works with the same password). Until the manager sets the real Gmail/phone + password in My Account, the small demo login shown on the login screen opens it for checking; then only the real login works. Separate from branch login. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: z.object({
      identifier: z
        .string()
        .trim()
        .min(1, "Enter your Gmail or phone number")
        .max(120),
      password: z.string().min(1, "Enter your password").max(60),
      // Two-factor code (authenticator app), only when the
      // manager turned 2FA on in Settings > Security. Empty
      // first: a correct password then answers
      // twoFactorRequired and the login screen asks the code.
      totpCode: z.string().trim().max(10).default(""),
      device: z.string().trim().max(80).default(""),
    }),
    response: z.object({
      token: z.string(),
      twoFactorRequired: z.boolean(),
      twoFactorEnabled: z.boolean(),
    }),
    async handler(ctx, args) {
      await requireLoginNotLocked(ctx, loginAttemptKey("manager"));
      const stored = await storedManagerPasswordHash(ctx);
      let loginOk = false;
      if (!stored) {
        loginOk =
          identifierMatches(
            args.identifier,
            MANAGER_DEMO_EMAIL,
            MANAGER_DEMO_PHONE,
          ) && args.password === MANAGER_DEMO_PASSWORD;
      } else {
        const email = await storedSetting(ctx, "managerEmail");
        const phone = await storedSetting(ctx, "managerPhone");
        const identityOk =
          (!email && !phone) ||
          identifierMatches(args.identifier, email, phone);
        loginOk =
          identityOk &&
          (await checkManagerPassword(ctx, args.password));
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "manager",
          identifier: args.identifier,
        });
        if (lockMs > 0) throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      // Two-factor authentication (owner order 2026-12-18):
      // password correct is not enough while 2FA is ON.
      if (await managerTwoFactorEnabled(ctx)) {
        if (!args.totpCode) {
          return { token: "", twoFactorRequired: true, twoFactorEnabled: true };
        }
        const secret = await securitySetting(ctx, "totpSecret");
        if (!(await verifyTotp(secret, args.totpCode))) {
          const lockMs = await recordLoginFailure(ctx, {
            role: "manager",
            identifier: args.identifier,
            twoFactor: true,
          });
          if (lockMs > 0) throw new Error(loginLockedMessage(lockMs));
          throw new Error(
            "Two-factor code is wrong. Open your authenticator app and enter the current 6-digit code.",
          );
        }
      }
      if (stored)
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.password,
        );
      await Promise.all([
        recordLoginSuccess(ctx, "manager"),
        logSecurityEvent(ctx, {
          kind: "login_success",
          role: "manager",
          title: "Owner / Manager login",
          detail: args.device.trim(),
        }),
      ]);
      return {
        token: await createAuthSession(ctx, "manager", "", args.device),
        twoFactorRequired: false,
        twoFactorEnabled: await managerTwoFactorEnabled(ctx),
      };
    },
  }),

  managerSession: defineAction({
    description:
      "Checks a saved Owner/Manager session token; separate from branch login sessions.",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({
      ok: z.boolean(),
      autoLockMinutes: z.number(),
      twoFactorEnabled: z.boolean(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return {
        ok: true,
        autoLockMinutes: await managerAutoLockMinutes(ctx),
        twoFactorEnabled: await managerTwoFactorEnabled(ctx),
      };
    },
  }),

  // ---- Accounts system: separate finance-only login ----
  accountsSetupStatus: defineAction({
    description:
      "Tells whether Accounts is still on the demo login. Until the manager sets the real Accounts Gmail/phone + password in My Account (Accounts Login), the small demo login shown on the Accounts login screen (demo Gmail/phone + demo password) opens the Accounts dashboard for checking; setting the real login stops the demo.",
    request: z.object({}),
    response: z.object({ needsSetup: z.boolean() }),
    async handler(ctx) {
      return {
        needsSetup: (await storedAccountsPasswordHash(ctx)) === null,
      };
    },
  }),

  accountsLogin: defineAction({
    description:
      "Logs in the Accounts dashboard with the Accounts Gmail or phone number plus password (either one works with the same password). Until the manager sets the real Accounts Gmail/phone + password in My Account, the small demo login shown on the login screen opens it for checking; then only the real login works. Separate from branch and Owner/Manager login, and the Accounts session only opens finance actions server-side. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: z.object({
      identifier: z
        .string()
        .trim()
        .min(1, "Enter your Gmail or phone number")
        .max(120),
      password: z.string().min(1, "Enter your password").max(60),
      device: z.string().trim().max(80).default(""),
    }),
    response: z.object({ token: z.string() }),
    async handler(ctx, args) {
      await requireLoginNotLocked(ctx, loginAttemptKey("accounts"));
      const stored = await storedAccountsPasswordHash(ctx);
      let loginOk = false;
      if (!stored) {
        loginOk =
          identifierMatches(
            args.identifier,
            ACCOUNTS_DEMO_EMAIL,
            ACCOUNTS_DEMO_PHONE,
          ) && args.password === ACCOUNTS_DEMO_PASSWORD;
      } else {
        const email = await storedSetting(ctx, "accountsEmail");
        const phone = await storedSetting(ctx, "accountsPhone");
        const identityOk =
          (!email && !phone) ||
          identifierMatches(args.identifier, email, phone);
        loginOk =
          identityOk &&
          (await checkAccountsPassword(ctx, args.password));
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "accounts",
          identifier: args.identifier,
        });
        if (lockMs > 0) throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      if (stored)
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.accounts,
          args.password,
        );
      await Promise.all([
        recordLoginSuccess(ctx, "accounts"),
        logSecurityEvent(ctx, {
          kind: "login_success",
          role: "accounts",
          title: "Accounts login",
          detail: args.device.trim(),
        }),
      ]);
      return {
        token: await createAuthSession(ctx, "accounts", "", args.device),
      };
    },
  }),

  accountsSession: defineAction({
    description:
      "Checks a saved Accounts session token; separate from branch and Owner/Manager sessions.",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireAccounts(ctx, args.token);
      return { ok: true };
    },
  }),

  getAccountsOverview: defineAction({
    description:
      "Accounts dashboard Overview (Accounts or Owner/Manager) with a date filter — Today, Last 7 Days, Last 30 Days or This Month: period sales, bills count, VAT 10% and payment split for all branches together, plus each branch's period sales, bills and VAT, and today's figures apart. Paid bills only; void, cancelled and running orders never count. Sale data stays for the full month — the date changing never makes it disappear (owner rule 2026-12-17). The top Total Sale (topCycle) is the same cycle as the Owner/Manager top dashboard: it stays until every active branch has done Cash Out, its sale after Cash Out is next-day sale held out of the top until then; only when all branches Cash Out does the new day start and that held sale show, with old bills kept in history/reports. The date changing alone never resets it. Finance summary only — no branch punching, approvals or manager controls.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      generatedAt: z.string(),
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      periodSalesFils: z.number(),
      periodBills: z.number(),
      periodVatFils: z.number(),
      todaySalesFils: z.number(),
      todayBills: z.number(),
      todayVatFils: z.number(),
      topCycle: topSaleCycleSchema,
      payments: z.array(
        z.object({
          payment: z.string(),
          count: z.number(),
          totalFils: z.number(),
        }),
      ),
      branches: z.array(
        z.object({
          name: z.string(),
          code: z.string(),
          periodSalesFils: z.number(),
          periodBills: z.number(),
          periodVatFils: z.number(),
          todaySalesFils: z.number(),
          todayBills: z.number(),
          todayVatFils: z.number(),
          cashOutDone: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const todayKey = bahrainDayKey(new Date());
      const { fromDay, toDay } = periodRange(args.period);
      const billRows = await db
        .select()
        .from(schema.bills)
        .orderBy(desc(schema.bills.id));
      const paidToday = billRows.filter(
        (r) =>
          r.status === "paid" &&
          bahrainDayKey(r.closedAt ?? r.createdAt) === todayKey,
      );
      const paidPeriod = billRows.filter((r) => {
        if (r.status !== "paid") return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      const payMap = new Map<string, { count: number; totalFils: number }>();
      for (const name of SUMMARY_PAYMENTS) {
        payMap.set(name, { count: 0, totalFils: 0 });
      }
      for (const r of paidPeriod) {
        for (const part of billSplits(r)) {
          const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
          cur.count += 1;
          cur.totalFils += part.amountFils;
          payMap.set(part.payment, cur);
        }
      }
      const allBranches = await loadBranches(ctx);
      const top = await loadTopSaleCycle(ctx, allBranches, billRows);
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        periodSalesFils: paidPeriod.reduce((sum, r) => sum + r.totalFils, 0),
        periodBills: paidPeriod.length,
        periodVatFils: paidPeriod.reduce((sum, r) => sum + r.vatFils, 0),
        todaySalesFils: paidToday.reduce((sum, r) => sum + r.totalFils, 0),
        todayBills: paidToday.length,
        todayVatFils: paidToday.reduce((sum, r) => sum + r.vatFils, 0),
        topCycle: top.cycle,
        payments: [...payMap.entries()]
          .filter(([, v]) => v.count > 0)
          .map(([payment, v]) => ({
            payment,
            count: v.count,
            totalFils: v.totalFils,
          })),
        branches: allBranches.map((branch) => {
          const mine = paidToday.filter((r) => r.branchCode === branch.code);
          const minePeriod = paidPeriod.filter(
            (r) => r.branchCode === branch.code,
          );
          return {
            name: branch.name,
            code: branch.code,
            periodSalesFils: minePeriod.reduce(
              (sum, r) => sum + r.totalFils,
              0,
            ),
            periodBills: minePeriod.length,
            periodVatFils: minePeriod.reduce((sum, r) => sum + r.vatFils, 0),
            todaySalesFils: mine.reduce((sum, r) => sum + r.totalFils, 0),
            todayBills: mine.length,
            todayVatFils: mine.reduce((sum, r) => sum + r.vatFils, 0),
            cashOutDone: top.doneCodes.has(branch.code),
          };
        }),
      };
    },
  }),

  setAccountsLogin: defineAction({
    description:
      "Owner/Manager section My Account, Accounts Login: the manager sets or changes the Accounts login Gmail, phone number and password (Gmail or phone number or both; Accounts login works with either plus the same password). The current manager password is required (the demo manager password counts while the manager demo login is active). A new Accounts password is required while the Accounts demo login is active — setting the real login ends the Accounts demo; afterwards the new password can be left blank to keep the current one. Manager only — Accounts itself cannot change its login.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      currentManagerPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      email: z.string().trim().max(120).default(""),
      phone: z.string().trim().max(30).default(""),
      newPassword: z.string().max(60).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentManagerPassword))) {
        throw new Error(
          "Current manager password is wrong. Accounts login was not changed.",
        );
      }
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedAccountsPasswordHash(ctx);
      if (!stored && !args.newPassword) {
        throw new Error(
          "Set a new Accounts password with the Gmail / phone number. The Accounts demo login then stops.",
        );
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "Accounts password");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.currentManagerPassword,
        );
      await saveSetting(ctx, "accountsEmail", identity.email);
      await saveSetting(ctx, "accountsPhone", identity.phone);
      if (args.newPassword) {
        const value = await sha256(
          `lofty-pos:accounts-password:${args.newPassword}`,
        );
        await saveSetting(ctx, "accountsPassword", value);
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.accounts,
          args.newPassword,
        );
        await revokeSessions(ctx, { role: "accounts" });
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Accounts login changed",
        detail: args.newPassword
          ? "New Accounts password set by Owner / Manager."
          : "Accounts Gmail / phone changed by Owner / Manager.",
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  // ---- Store Keeper system: separate store-only login ----
  storeSetupStatus: defineAction({
    description:
      "Tells whether Store Keeper is still on the demo login. Until the manager sets the real Store Keeper Gmail/phone + password in My Account (Store Keeper Login), the small demo login shown on the Store Keeper login screen (demo Gmail/phone + demo password) opens the Store Keeper dashboard for checking; setting the real login stops the demo.",
    request: z.object({}),
    response: z.object({ needsSetup: z.boolean() }),
    async handler(ctx) {
      return {
        needsSetup: (await storedStorePasswordHash(ctx)) === null,
      };
    },
  }),

  storeLogin: defineAction({
    description:
      "Logs in the Store Keeper dashboard with the Store Keeper Gmail or phone number plus password (either one works with the same password). Until the manager sets the real Store Keeper Gmail/phone + password in My Account, the small demo login shown on the login screen opens it for checking; then only the real login works. Separate from branch, Owner/Manager and Accounts login, and the Store Keeper session only opens Stock, Daily Inventory, Waste Log and Suppliers view server-side. A wrong Gmail/phone/password gets one plain error with no hint.",
    request: z.object({
      identifier: z
        .string()
        .trim()
        .min(1, "Enter your Gmail or phone number")
        .max(120),
      password: z.string().min(1, "Enter your password").max(60),
      device: z.string().trim().max(80).default(""),
    }),
    response: z.object({ token: z.string() }),
    async handler(ctx, args) {
      await requireLoginNotLocked(ctx, loginAttemptKey("store"));
      const stored = await storedStorePasswordHash(ctx);
      let loginOk = false;
      if (!stored) {
        loginOk =
          identifierMatches(
            args.identifier,
            STORE_DEMO_EMAIL,
            STORE_DEMO_PHONE,
          ) && args.password === STORE_DEMO_PASSWORD;
      } else {
        const email = await storedSetting(ctx, "storeEmail");
        const phone = await storedSetting(ctx, "storePhone");
        const identityOk =
          (!email && !phone) ||
          identifierMatches(args.identifier, email, phone);
        loginOk =
          identityOk && (await checkStorePassword(ctx, args.password));
      }
      if (!loginOk) {
        const lockMs = await recordLoginFailure(ctx, {
          role: "store",
          identifier: args.identifier,
        });
        if (lockMs > 0) throw new Error(loginLockedMessage(lockMs));
        throw new Error(LOGIN_WRONG);
      }
      if (stored)
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.store,
          args.password,
        );
      await Promise.all([
        recordLoginSuccess(ctx, "store"),
        logSecurityEvent(ctx, {
          kind: "login_success",
          role: "store",
          title: "Store Keeper login",
          detail: args.device.trim(),
        }),
      ]);
      return {
        token: await createAuthSession(ctx, "store", "", args.device),
      };
    },
  }),

  storeSession: defineAction({
    description:
      "Checks a saved Store Keeper session token; separate from branch, Owner/Manager and Accounts sessions.",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      return { ok: true };
    },
  }),

  setStoreLogin: defineAction({
    description:
      "Owner/Manager section My Account, Store Keeper Login: the manager sets or changes the Store Keeper login Gmail, phone number and password (Gmail or phone number or both; Store Keeper login works with either plus the same password). The current manager password is required (the demo manager password counts while the manager demo login is active). A new Store Keeper password is required while the Store Keeper demo login is active — setting the real login ends the Store Keeper demo; afterwards the new password can be left blank to keep the current one. Manager only — Store Keeper itself cannot change its login.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      currentManagerPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      email: z.string().trim().max(120).default(""),
      phone: z.string().trim().max(30).default(""),
      newPassword: z.string().max(60).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentManagerPassword))) {
        throw new Error(
          "Current manager password is wrong. Store Keeper login was not changed.",
        );
      }
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedStorePasswordHash(ctx);
      if (!stored && !args.newPassword) {
        throw new Error(
          "Set a new Store Keeper password with the Gmail / phone number. The Store Keeper demo login then stops.",
        );
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "Store Keeper password");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.currentManagerPassword,
        );
      await saveSetting(ctx, "storeEmail", identity.email);
      await saveSetting(ctx, "storePhone", identity.phone);
      if (args.newPassword) {
        const value = await sha256(
          `lofty-pos:store-password:${args.newPassword}`,
        );
        await saveSetting(ctx, "storePassword", value);
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.store,
          args.newPassword,
        );
        await revokeSessions(ctx, { role: "store" });
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Store Keeper login changed",
        detail: args.newPassword
          ? "New Store Keeper password set by Owner / Manager."
          : "Store Keeper Gmail / phone changed by Owner / Manager.",
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getManagerDashboard: defineAction({
    description:
      "Owner/Manager dashboard (separate from branch login), live figures for all Lofty branches with the dashboard period from the small Today pill button — Today, Weekly (last 7 days), Monthly (this calendar month), Yearly (this calendar year) or Calendar (pick any one past day from the calendar; that one day's sales show, one day at a time): period sales, bills, VAT 10% and payment split for all branches and each branch apart, today's void bills, cancelled orders and running orders, each branch's Cash In/Cash Out shift state including a shift that was never cashed out (its sale stays visible across midnight), and the recent void bills with the manager's written reason for each. Sale data stays for the full month — the date changing never makes it disappear (owner rule 2026-12-17). The top Total Sale (topCycle) stays until EVERY active branch has done Cash Out covering its sale — some branches Cash Out (e.g. 6 of 12) and the top total does not drop; a branch that Cash Outs stays done and its sale after that Cash Out is next-day sale that does not show in the top until every branch has cashed out; only then the new day starts, the top resets and that held next-day sale shows, while old bills stay in history and reports. The date changing alone never resets the top. Branch count comes from the live branch list, so a newly added branch must also Cash Out and a closed branch does not hold the reset back. Every figure opens its detail in the dashboard — branches, bills, void, running and Cash Out sections read listManagerBills / listManagerCashSummaries. The dashboard home cards read salesSeries (Daily Sales line points for the selected period, paid bills only), orderTypes (Total Revenue donut split by Sit & Eat / Pickup / Car Pickup / Home Delivery plus any other real order type), Total Orders = period paid bills, periodOpenOrders (Running Orders opened in the selected period and still unpaid — the all-time openOrdersCount stays for the Sales Report summary) and topSelling (Top Selling list: item name, quantity sold and amount from the selected period's paid bill lines, most-sold first, top 6) — all zero/empty when nothing is sold, never sample figures, and no Best Employees or customer count anywhere (owner order 2026-12-18).",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      period: dashboardPeriodSchema.default("today"),
      // Calendar day (period "day"): the one picked Bahrain
      // date, YYYY-MM-DD. Ignored for every other period.
      date: dayKeySchema.optional(),
    }),
    response: z.object({
      generatedAt: z.string(),
      // Data-file nishan: manager wali jagah par bhi device
      // pehchan le ke server ki data file nayi bani hai, to
      // mehfooz copy (Cash In/bill/sale) khud wapas chali
      // jaye — data gayab nahi rehta.
      dataEpoch: z.string(),
      period: dashboardPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      periodSalesFils: z.number(),
      periodBills: z.number(),
      periodVatFils: z.number(),
      todaySalesFils: z.number(),
      todayBills: z.number(),
      todayVatFils: z.number(),
      // Top dashboard Total Sale cycle: stays until every active
      // branch Cash Out, then resets (see loadTopSaleCycle).
      topCycle: topSaleCycleSchema,
      todayVoidCount: z.number(),
      todayVoidTotalFils: z.number(),
      todayCancelledCount: z.number(),
      todayCancelledTotalFils: z.number(),
      openOrdersCount: z.number(),
      openOrdersTotalFils: z.number(),
      payments: z.array(
        z.object({
          payment: z.string(),
          count: z.number(),
          totalFils: z.number(),
        }),
      ),
      // Dashboard graph cards (owner order 2026-12-18): Daily
      // Sales line points for the selected period (Today = 3-hour
      // buckets, other periods = one point per day) and the
      // Total Revenue donut split by order type — paid bills
      // only, all zero when nothing is sold, never sample data.
      salesSeries: z.array(
        z.object({
          label: z.string(),
          salesFils: z.number(),
          bills: z.number(),
        }),
      ),
      orderTypes: z.array(
        z.object({
          orderType: z.string(),
          count: z.number(),
          totalFils: z.number(),
        }),
      ),
      // Dashboard home Running Orders card: open (unpaid) orders
      // opened inside the selected period, so the card follows
      // the Today pill like every other dashboard card. The
      // all-time openOrdersCount above stays unchanged for the
      // Sales Report summary and the sidebar count.
      periodOpenOrdersCount: z.number(),
      periodOpenOrdersTotalFils: z.number(),
      // Dashboard home Top Selling list (photo's Trending
      // Dishes place, owner order 2026-12-18): item name,
      // quantity sold and amount from the selected period's
      // paid bills only, most-sold first, top 6, no photos.
      // Empty when nothing is sold — never sample dishes.
      topSelling: z.array(
        z.object({
          name: z.string(),
          qty: z.number(),
          salesFils: z.number(),
          bills: z.number(),
        }),
      ),
      branches: z.array(
        z.object({
          name: z.string(),
          code: z.string(),
          periodSalesFils: z.number(),
          periodBills: z.number(),
          todaySalesFils: z.number(),
          todayBills: z.number(),
          todayVoidCount: z.number(),
          todayVoidTotalFils: z.number(),
          todayCancelledCount: z.number(),
          todayCancelledTotalFils: z.number(),
          openOrdersCount: z.number(),
          openOrdersTotalFils: z.number(),
          cashInFils: z.number(),
          cashOutEntryFils: z.number(),
          shiftOpen: z.boolean(),
          shiftPending: z.boolean(),
          shiftSalesFils: z.number(),
          shiftBills: z.number(),
          lastCashInAt: z.string().nullable(),
          lastCashOutAt: z.string().nullable(),
          // This branch's Cash Out is done for the top Total Sale
          // cycle (false = still waiting for its Cash Out).
          cashOutDone: z.boolean(),
          // Branch device presence from its heartbeat:
          // online / offline / logout / unknown (never seen).
          onlineStatus: z.string(),
          lastSeenAt: z.string().nullable(),
        }),
      ),
      recentVoidBills: z.array(
        z.object({
          branchCode: z.string(),
          branchName: z.string(),
          billNo: z.number(),
          orderType: z.string(),
          payment: z.string(),
          totalFils: z.number(),
          voidReason: z.string(),
          closedAt: z.string().nullable(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const todayKey = bahrainDayKey(new Date());
      // Bills, cash movements and the branch list load together,
      // and every branch's shift check runs at the same time —
      // never one branch after another (smooth fix 2026-12-17:
      // the phone sat on "Loading all branches…").
      const [billRows, movementRows, allBranches] = await Promise.all([
        db.select().from(schema.bills).orderBy(desc(schema.bills.id)),
        db
          .select()
          .from(schema.cashMovements)
          .orderBy(desc(schema.cashMovements.id)),
        loadBranches(ctx),
      ]);
      // A bill belongs to the day it was settled / voided / cancelled.
      const effectiveAt = (r: BillRow) => r.closedAt ?? r.createdAt;
      const todayRows = billRows.filter(
        (r) => bahrainDayKey(effectiveAt(r)) === todayKey,
      );
      const { fromDay, toDay } = dashboardRange(args.period, args.date);
      const periodRows = billRows.filter((r) => {
        const key = bahrainDayKey(effectiveAt(r));
        return key >= fromDay && key <= toDay;
      });
      const todayMovements = movementRows.filter(
        (m) => bahrainDayKey(m.createdAt) === todayKey,
      );
      const top = await loadTopSaleCycle(ctx, allBranches, billRows);
      const presenceRows = await ensureBranchPresence(ctx, allBranches);
      const presenceByCode = new Map(
        presenceRows.map((r) => [r.branchCode, r]),
      );
      const branches = await Promise.all(
        allBranches.map(async (branch) => {
        const mine = todayRows.filter((r) => r.branchCode === branch.code);
        const paid = mine.filter((r) => r.status === "paid");
        const voided = mine.filter((r) => r.status === "void");
        const cancelled = mine.filter((r) => r.status === "cancelled");
        const open = billRows.filter(
          (r) => r.branchCode === branch.code && r.status === "open",
        );
        const myMovements = todayMovements.filter(
          (m) => m.branchCode === branch.code,
        );
        const shift = await loadShiftStatus(ctx, branch);
        const periodPaid = periodRows.filter(
          (r) => r.branchCode === branch.code && r.status === "paid",
        );
        return {
          name: branch.name,
          code: branch.code,
          periodSalesFils: periodPaid.reduce((s, r) => s + r.totalFils, 0),
          periodBills: periodPaid.length,
          todaySalesFils: paid.reduce((s, r) => s + r.totalFils, 0),
          todayBills: paid.length,
          todayVoidCount: voided.length,
          todayVoidTotalFils: voided.reduce((s, r) => s + r.totalFils, 0),
          todayCancelledCount: cancelled.length,
          todayCancelledTotalFils: cancelled.reduce(
            (s, r) => s + r.totalFils,
            0,
          ),
          openOrdersCount: open.length,
          openOrdersTotalFils: open.reduce((s, r) => s + r.totalFils, 0),
          cashInFils: myMovements
            .filter((m) => m.kind === "in")
            .reduce((s, m) => s + m.amountFils, 0),
          cashOutEntryFils: myMovements
            .filter((m) => m.kind === "out")
            .reduce((s, m) => s + m.amountFils, 0),
          shiftOpen: shift.unlocked,
          shiftPending: shift.shiftPending,
          shiftSalesFils: shift.shiftSalesFils,
          shiftBills: shift.shiftBills,
          lastCashInAt: shift.lastCashInAt,
          lastCashOutAt: shift.lastCashOutAt,
          cashOutDone: top.doneCodes.has(branch.code),
          onlineStatus: presenceStatus(
            presenceByCode.get(branch.code),
            new Date(),
          ).status,
          lastSeenAt: (() => {
            const seen = presenceByCode.get(branch.code)?.lastSeenAt;
            return seen && seen.getTime() > 0 ? seen.toISOString() : null;
          })(),
        };
        }),
      );
      const paidToday = todayRows.filter((r) => r.status === "paid");
      const paidPeriod = periodRows.filter((r) => r.status === "paid");
      const voidToday = todayRows.filter((r) => r.status === "void");
      const cancelledToday = todayRows.filter(
        (r) => r.status === "cancelled",
      );
      const openAll = billRows.filter((r) => r.status === "open");
      const payMap = new Map<string, { count: number; totalFils: number }>();
      for (const name of SUMMARY_PAYMENTS) {
        payMap.set(name, { count: 0, totalFils: 0 });
      }
      for (const r of paidPeriod) {
        for (const part of billSplits(r)) {
          const cur = payMap.get(part.payment) ?? { count: 0, totalFils: 0 };
          cur.count += 1;
          cur.totalFils += part.amountFils;
          payMap.set(part.payment, cur);
        }
      }
      // Daily Sales graph points (owner order 2026-12-18): paid
      // bills only, Bahrain time. Today shows the day in 3-hour
      // buckets; Weekly and Monthly show one point per day;
      // Yearly shows one point per month (Jan to this month).
      // Empty buckets stay 0, so a zero period is a flat line.
      const salesSeries: { label: string; salesFils: number; bills: number }[] =
        [];
      if (args.period === "today" || args.period === "day") {
        const bucketLabels = [
          "12 AM", "3 AM", "6 AM", "9 AM",
          "12 PM", "3 PM", "6 PM", "9 PM",
        ];
        for (const label of bucketLabels)
          salesSeries.push({ label, salesFils: 0, bills: 0 });
        for (const r of paidPeriod) {
          const hour = new Date(
            effectiveAt(r).getTime() + BH_OFFSET_MS,
          ).getUTCHours();
          const bucket = salesSeries[Math.floor(hour / 3)];
          if (bucket) {
            bucket.salesFils += r.totalFils;
            bucket.bills += 1;
          }
        }
      } else if (args.period === "yearly") {
        const monthLabels = [
          "Jan", "Feb", "Mar", "Apr", "May", "Jun",
          "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
        ];
        const lastMonth = Number(toDay.slice(5, 7));
        for (let m = 1; m <= lastMonth; m++) {
          salesSeries.push({
            label: monthLabels[m - 1] ?? "",
            salesFils: 0,
            bills: 0,
          });
        }
        for (const r of paidPeriod) {
          const month = Number(bahrainDayKey(effectiveAt(r)).slice(5, 7));
          const bucket = salesSeries[month - 1];
          if (bucket) {
            bucket.salesFils += r.totalFils;
            bucket.bills += 1;
          }
        }
      } else {
        const dayMs = 24 * 60 * 60 * 1000;
        const startMs = new Date(`${fromDay}T00:00:00Z`).getTime();
        const endMs = new Date(`${toDay}T00:00:00Z`).getTime();
        const byDay = new Map<string, { salesFils: number; bills: number }>();
        for (const r of paidPeriod) {
          const key = bahrainDayKey(effectiveAt(r));
          const cur = byDay.get(key) ?? { salesFils: 0, bills: 0 };
          cur.salesFils += r.totalFils;
          cur.bills += 1;
          byDay.set(key, cur);
        }
        for (let ms = startMs; ms <= endMs; ms += dayMs) {
          const key = new Date(ms).toISOString().slice(0, 10);
          const cur = byDay.get(key) ?? { salesFils: 0, bills: 0 };
          salesSeries.push({
            label:
              args.period === "last7" || args.period === "weekly"
                ? `${new Date(ms).toLocaleDateString("en-GB", {
                    weekday: "short",
                    timeZone: "UTC",
                  })} ${key.slice(8)}`
                : key.slice(8),
            salesFils: cur.salesFils,
            bills: cur.bills,
          });
        }
      }
      // Total Revenue donut split by order type: the four
      // punching order types always show (0 when none sold);
      // any older/other type on a real bill joins with its own
      // real count and amount.
      const orderTypeMap = new Map<
        string,
        { count: number; totalFils: number }
      >();
      for (const name of [
        "Sit & Eat",
        "Pickup",
        "Car Pickup",
        "Home Delivery",
      ]) {
        orderTypeMap.set(name, { count: 0, totalFils: 0 });
      }
      for (const r of paidPeriod) {
        const name = r.orderType.trim() || "Pickup";
        const cur = orderTypeMap.get(name) ?? { count: 0, totalFils: 0 };
        cur.count += 1;
        cur.totalFils += r.totalFils;
        orderTypeMap.set(name, cur);
      }
      // Dashboard home Running Orders follows the selected
      // period: still-open orders opened inside the period.
      const periodOpen = openAll.filter((r) => {
        const key = bahrainDayKey(r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      // Dashboard home Top Selling: the selected period's paid
      // bill lines only (void / cancelled / running never
      // count), most-sold first, top 6 for the photo-like list.
      const periodLines = paidPeriod.length
        ? await db
            .select()
            .from(schema.billLines)
            .where(
              inArray(
                schema.billLines.billId,
                paidPeriod.map((r) => r.id),
              ),
            )
        : [];
      const topMap = new Map<
        string,
        { name: string; qty: number; salesFils: number; billIds: Set<number> }
      >();
      for (const line of periodLines) {
        const name = line.name.trim() || "Item";
        const row = topMap.get(name) ?? {
          name,
          qty: 0,
          salesFils: 0,
          billIds: new Set<number>(),
        };
        row.qty += line.qty;
        row.salesFils += line.priceFils * line.qty;
        row.billIds.add(line.billId);
        topMap.set(name, row);
      }
      const topSelling = [...topMap.values()]
        .map((r) => ({
          name: r.name,
          qty: r.qty,
          salesFils: r.salesFils,
          bills: r.billIds.size,
        }))
        .sort(
          (a, b) =>
            b.qty - a.qty ||
            b.salesFils - a.salesFils ||
            a.name.localeCompare(b.name),
        )
        .slice(0, 6);
      return {
        generatedAt: new Date().toISOString(),
        dataEpoch: await loadDataEpoch(ctx),
        period: args.period,
        fromDay,
        toDay,
        periodSalesFils: paidPeriod.reduce((s, r) => s + r.totalFils, 0),
        periodBills: paidPeriod.length,
        periodVatFils: paidPeriod.reduce((s, r) => s + r.vatFils, 0),
        todaySalesFils: paidToday.reduce((s, r) => s + r.totalFils, 0),
        todayBills: paidToday.length,
        todayVatFils: paidToday.reduce((s, r) => s + r.vatFils, 0),
        topCycle: top.cycle,
        todayVoidCount: voidToday.length,
        todayVoidTotalFils: voidToday.reduce((s, r) => s + r.totalFils, 0),
        todayCancelledCount: cancelledToday.length,
        todayCancelledTotalFils: cancelledToday.reduce(
          (s, r) => s + r.totalFils,
          0,
        ),
        openOrdersCount: openAll.length,
        openOrdersTotalFils: openAll.reduce((s, r) => s + r.totalFils, 0),
        payments: [...payMap.entries()]
          .filter(([, v]) => v.count > 0)
          .map(([payment, v]) => ({
            payment,
            count: v.count,
            totalFils: v.totalFils,
          })),
        salesSeries,
        orderTypes: [...orderTypeMap.entries()].map(([orderType, v]) => ({
          orderType,
          count: v.count,
          totalFils: v.totalFils,
        })),
        periodOpenOrdersCount: periodOpen.length,
        periodOpenOrdersTotalFils: periodOpen.reduce(
          (s, r) => s + r.totalFils,
          0,
        ),
        topSelling,
        branches,
        recentVoidBills: billRows
          .filter((r) => r.status === "void")
          .slice(0, 30)
          .map((r) => ({
            branchCode: r.branchCode,
            branchName:
              branches.find((b) => b.code === r.branchCode)?.name ??
              r.branchCode,
            billNo: r.billNo,
            orderType: r.orderType,
            payment: r.payment,
            totalFils: r.totalFils,
            voidReason: r.voidReason,
            closedAt: r.closedAt ? r.closedAt.toISOString() : null,
            createdAt: r.createdAt.toISOString(),
          })),
      };
    },
  }),

  // Sales Report (owner rule 2026-12-17): its own option in the
  // Owner/Manager section with three choices inside — Daily Sale
  // (every day with its date, a full month back), Weekly Sale
  // (every week, Monday to Sunday, last 8 weeks) and Monthly Sale
  // (every month, last 6 months). Each row has every branch apart
  // and the all-branches total. Paid bills only; a bill belongs to
  // the day it was settled. Data is never deleted when the date
  // changes or without Cash Out — it only moves into older rows.
  getManagerSalesReport: defineAction({
    description:
      "Owner/Manager Sales Report: Daily Sale (each day with its date, last 31 days), Weekly Sale (each Monday–Sunday week, last 8 weeks) or Monthly Sale (each month, last 6 months) — every row shows each branch's sale apart plus the all-branches total, bills count and VAT 10%. Paid bills only, Bahrain time. Manager only.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      mode: z.enum(["daily", "weekly", "monthly"]),
    }),
    response: z.object({
      mode: z.enum(["daily", "weekly", "monthly"]),
      generatedAt: z.string(),
      rows: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          fromDay: z.string(),
          toDay: z.string(),
          totalSalesFils: z.number(),
          totalBills: z.number(),
          totalVatFils: z.number(),
          branches: z.array(
            z.object({
              code: z.string(),
              name: z.string(),
              salesFils: z.number(),
              bills: z.number(),
              vatFils: z.number(),
            }),
          ),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const branches = await loadBranches(ctx);
      const paid = (await db.select().from(schema.bills)).filter(
        (r) => r.status === "paid",
      );
      const dayOf = (r: BillRow) =>
        bahrainDayKey(r.closedAt ?? r.createdAt);
      const todayKey = bahrainDayKey(new Date());
      const dayMs = 24 * 60 * 60 * 1000;
      const keyOfMs = (ms: number) =>
        new Date(ms).toISOString().slice(0, 10);
      const todayMs = new Date(`${todayKey}T00:00:00Z`).getTime();
      const ranges: { key: string; label: string; fromDay: string; toDay: string }[] = [];
      if (args.mode === "daily") {
        for (let i = 0; i < 31; i++) {
          const key = keyOfMs(todayMs - i * dayMs);
          ranges.push({ key, label: key, fromDay: key, toDay: key });
        }
      } else if (args.mode === "weekly") {
        // Monday of this Bahrain week, then 7 more weeks back.
        const dow = new Date(todayMs).getUTCDay(); // 0 Sun .. 6 Sat
        const mondayMs = todayMs - ((dow + 6) % 7) * dayMs;
        for (let i = 0; i < 8; i++) {
          const from = mondayMs - i * 7 * dayMs;
          ranges.push({
            key: keyOfMs(from),
            label: `${keyOfMs(from)} – ${keyOfMs(from + 6 * dayMs)}`,
            fromDay: keyOfMs(from),
            toDay: keyOfMs(from + 6 * dayMs),
          });
        }
      } else {
        const [y = 2026, m = 1] = todayKey.split("-").map(Number);
        for (let i = 0; i < 6; i++) {
          const d = new Date(Date.UTC(y, m - 1 - i, 1));
          const yy = d.getUTCFullYear();
          const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
          const last = new Date(Date.UTC(yy, d.getUTCMonth() + 1, 0));
          ranges.push({
            key: `${yy}-${mm}`,
            label: `${yy}-${mm}`,
            fromDay: `${yy}-${mm}-01`,
            toDay: keyOfMs(last.getTime()),
          });
        }
      }
      const rows = ranges.map((range) => {
        const inRange = paid.filter((r) => {
          const key = dayOf(r);
          return key >= range.fromDay && key <= range.toDay;
        });
        return {
          ...range,
          totalSalesFils: inRange.reduce((sum, r) => sum + r.totalFils, 0),
          totalBills: inRange.length,
          totalVatFils: inRange.reduce((sum, r) => sum + r.vatFils, 0),
          branches: branches.map((branch) => {
            const mine = inRange.filter(
              (r) => r.branchCode === branch.code,
            );
            return {
              code: branch.code,
              name: branch.name,
              salesFils: mine.reduce((sum, r) => sum + r.totalFils, 0),
              bills: mine.length,
              vatFils: mine.reduce((sum, r) => sum + r.vatFils, 0),
            };
          }),
        };
      });
      return {
        mode: args.mode,
        generatedAt: new Date().toISOString(),
        rows,
      };
    },
  }),

  // Shift-wise sales (owner order 2026-12-19, corrected same
  // day): inside the Sales option only — Owner/Manager Sales
  // Report and Accounts Overview share this one report. Total
  // Sales is the existing paid-bill total, unchanged; it is
  // only split Morning Shift (6:00 am-6:00 pm Bahrain) + Night
  // Shift (6:00 pm-6:00 am), so Morning + Night always equals
  // Total in amount and orders, all branches together and
  // branch by branch. Management sales have NO lock and NO
  // code — Total, Morning and Night figures and every bill
  // detail return straight away for Owner/Manager and
  // Accounts. The Morning/Night codes apply only in branches.
  // Paid bills only; void/cancelled/refunded/unpaid keep
  // existing rules.
  getShiftSalesReport: defineAction({
    description:
      "Morning Shift / Night Shift sales split for Owner/Manager Sales Report and Accounts Overview: Total Sales (existing paid total, unchanged), Morning Shift sales + orders (6:00 am-6:00 pm Bahrain) and Night Shift sales + orders (6:00 pm-6:00 am), all branches together and every branch apart, with the full paid-bill details for print/download. No lock and no code in management — Morning and Night show straight away. Branch and Store Keeper logins cannot open it.",
    request: z.object({
      ...managerAuth,
      period: dashboardPeriodSchema.default("today"),
      // Calendar day (period "day"): the one picked Bahrain date.
      date: dayKeySchema.optional(),
    }),
    response: z.object({
      generatedAt: z.string(),
      period: dashboardPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      total: z.object({
        salesFils: z.number(),
        orders: z.number(),
        vatFils: z.number(),
      }),
      morning: z.object({
        salesFils: z.number(),
        orders: z.number(),
        vatFils: z.number(),
      }),
      night: z.object({
        salesFils: z.number(),
        orders: z.number(),
        vatFils: z.number(),
      }),
      branches: z.array(
        z.object({
          code: z.string(),
          name: z.string(),
          totalSalesFils: z.number(),
          totalOrders: z.number(),
          totalVatFils: z.number(),
          morningSalesFils: z.number(),
          morningOrders: z.number(),
          morningVatFils: z.number(),
          nightSalesFils: z.number(),
          nightOrders: z.number(),
          nightVatFils: z.number(),
        }),
      ),
      bills: z.array(
        z.object({ ...billSchema.shape, branchName: z.string() }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const { fromDay, toDay } = dashboardRange(args.period, args.date);
      const branches = await loadBranches(ctx);
      const paid = (await db.select().from(schema.bills))
        .filter((r) => {
          if (r.status !== "paid") return false;
          const key = bahrainDayKey(r.closedAt ?? r.createdAt);
          return key >= fromDay && key <= toDay;
        })
        .sort(
          (a, b) =>
            (b.closedAt ?? b.createdAt).getTime() -
            (a.closedAt ?? a.createdAt).getTime(),
        );
      const morningBills = paid.filter(
        (r) => paidBillSalesShift(r) === "morning",
      );
      const nightBills = paid.filter(
        (r) => paidBillSalesShift(r) === "night",
      );
      const totalsOf = (list: BillRow[]) => ({
        salesFils: list.reduce((sum, r) => sum + r.totalFils, 0),
        orders: list.length,
        vatFils: list.reduce((sum, r) => sum + r.vatFils, 0),
      });
      const lines = paid.length
        ? await db
            .select()
            .from(schema.billLines)
            .where(
              inArray(
                schema.billLines.billId,
                paid.map((r) => r.id),
              ),
            )
        : [];
      const byBill = new Map<number, LineRow[]>();
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        total: totalsOf(paid),
        morning: totalsOf(morningBills),
        night: totalsOf(nightBills),
        branches: branches.map((branch) => {
          const mine = paid.filter((r) => r.branchCode === branch.code);
          const mineMorning = mine.filter(
            (r) => paidBillSalesShift(r) === "morning",
          );
          const mineNight = mine.filter(
            (r) => paidBillSalesShift(r) === "night",
          );
          const t = totalsOf(mine);
          const m = totalsOf(mineMorning);
          const n = totalsOf(mineNight);
          return {
            code: branch.code,
            name: branch.name,
            totalSalesFils: t.salesFils,
            totalOrders: t.orders,
            totalVatFils: t.vatFils,
            morningSalesFils: m.salesFils,
            morningOrders: m.orders,
            morningVatFils: m.vatFils,
            nightSalesFils: n.salesFils,
            nightOrders: n.orders,
            nightVatFils: n.vatFils,
          };
        }),
        bills: paid.map((r) => ({
          ...toBill(r, byBill.get(r.id) ?? []),
          branchName: branchNameOf(r.branchCode, branches),
        })),
      };
    },
  }),

  setBranchCode: defineAction({
    description:
      "Owner/Manager Settings > My Account only — Morning Shift Code, Night Shift Code and Manager Code settings (the password/code section only, never inside Sales Report or Accounts): change one numeric code with its current code, or reset it back to the demo code for checking. Morning/Night codes then apply in branches at Cash In and punching; Manager Code is the existing manager approval code. The current code always shows plain on its My Account screen for the manager (demo or own-set alike, owner order 2026-12-19). Accounts, Branch and Store Keeper cannot change any code and never receive the current values.",
    request: z.object({
      ...managerAuth,
      kind: z.enum(["morning", "night", "manager", "logout"]),
      currentCode: z
        .string()
        .trim()
        .min(1, "Enter the current code")
        .max(12),
      newCode: z.string().trim().max(12).default(""),
      resetDemo: z.boolean().default(false),
    }),
    response: z.object({
      ok: z.boolean(),
      kind: z.enum(["morning", "night", "manager", "logout"]),
      demoActive: z.boolean(),
      currentCode: z.string(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const label = BRANCH_CODE_LABELS[args.kind];
      if (!(await checkBranchCode(ctx, args.kind, args.currentCode))) {
        throw new Error(
          `Current ${label} is wrong. The ${label} was not changed.`,
        );
      }
      if (args.resetDemo) {
        // Resetting one code must not make it equal to another
        // code that was changed to this demo value meanwhile.
        for (const other of ["morning", "night", "manager", "logout"] as const) {
          if (other === args.kind) continue;
          if (
            await checkBranchCode(ctx, other, BRANCH_CODE_DEMO[args.kind])
          ) {
            throw new Error(
              `${label} demo code is the same as the current ${BRANCH_CODE_LABELS[other]}. Change the ${BRANCH_CODE_LABELS[other]} first, then reset. Nothing was changed.`,
            );
          }
        }
        await saveSecuritySetting(ctx, BRANCH_CODE_KEYS[args.kind], "");
        await saveSecuritySetting(ctx, BRANCH_CODE_VALUE_KEYS[args.kind], "");
      } else {
        if (!/^[0-9]{3,8}$/.test(args.newCode)) {
          throw new Error(
            `New ${label} must be 3 to 8 numbers only, e.g. 2468. It was not saved.`,
          );
        }
        // Morning, Night and Manager codes must all differ, so
        // the other shift's code (or the Manager Code) can
        // never open this shift in a branch.
        for (const other of ["morning", "night", "manager", "logout"] as const) {
          if (other === args.kind) continue;
          if (await checkBranchCode(ctx, other, args.newCode)) {
            throw new Error(
              `New ${label} is the same as the current ${BRANCH_CODE_LABELS[other]}. Choose a different code. It was not saved.`,
            );
          }
        }
        await saveSecuritySetting(
          ctx,
          BRANCH_CODE_KEYS[args.kind],
          await branchCodeHash(args.kind, args.newCode),
        );
        // Plain value beside the hash so the manager's own
        // My Account screen can show the current code (owner
        // order 2026-12-19). Returned to Owner/Manager only.
        await saveSecuritySetting(
          ctx,
          BRANCH_CODE_VALUE_KEYS[args.kind],
          args.newCode,
        );
      }
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `${label} changed`,
        detail: args.resetDemo
          ? `${label} reset to the demo code by Owner / Manager.`
          : `New ${label} set by Owner / Manager.`,
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        kind: args.kind,
        demoActive: await branchCodeDemoActive(ctx, args.kind),
        currentCode: await currentBranchCodeValue(ctx, args.kind),
      };
    },
  }),

  setShopLogoutCodeEnabled: defineAction({
    description:
      "Owner/Manager My Account > Shop Logout Code only: turns the Shop Logout Code ON or OFF. Default OFF — branch Logout direct with no code. ON — pressing Logout in a branch asks for the Shop Logout Code first (checked on the server, cached hash offline) and only the correct code logs the branch out. Only Shop/Branch logout; Owner/Manager, Accounts and Store Keeper logout never ask for it. Branch, Accounts and Store Keeper cannot change this switch and never receive the current code plain.",
    request: z.object({ clientRef: clientRefField, ...managerAuth, enabled: z.boolean() }),
    response: z.object({ ok: z.boolean(), enabled: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean; enabled: boolean }>(ctx, "setShopLogoutCodeEnabled", args.clientRef);
      if (doneV285) return doneV285;
      await saveSecuritySetting(
        ctx,
        "shopLogoutCodeEnabled",
        args.enabled ? "1" : "0",
      );
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: args.enabled
          ? "Shop Logout Code turned ON"
          : "Shop Logout Code turned OFF",
        detail: args.enabled
          ? "Branch Logout now asks for the Shop Logout Code first."
          : "Branch Logout is direct again, no code.",
      });
      ctx.invalidateQueries();
      const resultV285 = { ok: true, enabled: args.enabled };
      await saveClientRefResult(ctx, "setShopLogoutCodeEnabled", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  getTopSellingItems: defineAction({
    description:
      "Top Selling Items for Owner/Manager and Store Keeper (owner order 2026-12-17): which item sold the most, ranked with the most-sold item first, with quantity sold, item sales amount and bills count — all branches together and every branch apart — for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time). Paid bills only; void, cancelled and running orders never count. Branch and Accounts logins cannot open it.",
    request: z.object({
      ...managerAuth,
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      generatedAt: z.string(),
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      totalQty: z.number(),
      totalSalesFils: z.number(),
      totalBills: z.number(),
      items: z.array(
        z.object({
          name: z.string(),
          qty: z.number(),
          salesFils: z.number(),
          bills: z.number(),
        }),
      ),
      branches: z.array(
        z.object({
          code: z.string(),
          name: z.string(),
          totalQty: z.number(),
          totalSalesFils: z.number(),
          totalBills: z.number(),
          items: z.array(
            z.object({
              name: z.string(),
              qty: z.number(),
              salesFils: z.number(),
              bills: z.number(),
            }),
          ),
        }),
      ),
    }),
    async handler(ctx, args) {
      // Manager and Store Keeper share this one option (owner
      // order 2026-12-17); branch/Accounts tokens are refused.
      await requireStoreOrManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const paid = (await db.select().from(schema.bills)).filter((r) => {
        if (r.status !== "paid") return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      const billBranch = new Map(paid.map((r) => [r.id, r.branchCode]));
      const lines = paid.length
        ? await db
            .select()
            .from(schema.billLines)
            .where(
              inArray(
                schema.billLines.billId,
                paid.map((r) => r.id),
              ),
            )
        : [];
      type Agg = {
        name: string;
        qty: number;
        salesFils: number;
        billIds: Set<number>;
      };
      const addLine = (map: Map<string, Agg>, line: LineRow) => {
        const name = line.name.trim() || "Item";
        const row = map.get(name) ?? {
          name,
          qty: 0,
          salesFils: 0,
          billIds: new Set<number>(),
        };
        row.qty += line.qty;
        row.salesFils += line.priceFils * line.qty;
        row.billIds.add(line.billId);
        map.set(name, row);
      };
      const ranked = (map: Map<string, Agg>) =>
        [...map.values()]
          .map((r) => ({
            name: r.name,
            qty: r.qty,
            salesFils: r.salesFils,
            bills: r.billIds.size,
          }))
          .sort(
            (a, b) =>
              b.qty - a.qty ||
              b.salesFils - a.salesFils ||
              a.name.localeCompare(b.name),
          );
      const allMap = new Map<string, Agg>();
      const branchMaps = new Map<string, Map<string, Agg>>();
      for (const line of lines) {
        addLine(allMap, line);
        const code = billBranch.get(line.billId) ?? "";
        const map = branchMaps.get(code) ?? new Map<string, Agg>();
        addLine(map, line);
        branchMaps.set(code, map);
      }
      const items = ranked(allMap);
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        totalQty: items.reduce((s, i) => s + i.qty, 0),
        totalSalesFils: items.reduce((s, i) => s + i.salesFils, 0),
        totalBills: paid.length,
        items,
        branches: branches.map((branch) => {
          const branchItems = ranked(
            branchMaps.get(branch.code) ?? new Map<string, Agg>(),
          );
          return {
            code: branch.code,
            name: branch.name,
            totalQty: branchItems.reduce((s, i) => s + i.qty, 0),
            totalSalesFils: branchItems.reduce(
              (s, i) => s + i.salesFils,
              0,
            ),
            totalBills: paid.filter((r) => r.branchCode === branch.code)
              .length,
            items: branchItems,
          };
        }),
      };
    },
  }),

  getManagerIngredientUsage: defineAction({
    description:
      "Owner/Manager only Ingredient Usage report: how much of each ingredient was actually used, worked out from the recipe snapshot taken when each bill was settled (recipe quantity per item x quantity sold — e.g. Hot V60 with Coffee 20 g sold 20 times = Coffee 400 g). Totals come back in base-unit milli (g x 1000, ml x 1000, pcs x 1000) with a per-item breakdown (menu item, quantity sold, ingredient used) so the manager can verify every total. Today, Last 7 Days, Last 30 Days or This Month (Bahrain time), all branches together or one branch. Paid bills only: running/unpaid orders count only after settling, void and cancelled bills never count, and a paid refund reverses its share of the usage. Later recipe edits never change a settled bill's snapshot. Branch, Accounts and Store Keeper logins cannot open it and never receive recipe or usage data.",
    request: z.object({
      ...managerAuth,
      period: managerPeriodSchema.default("today"),
      branchCode: z.string().trim().max(20).default(""),
    }),
    response: z.object({
      generatedAt: z.string(),
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      branchCode: z.string(),
      branches: z.array(
        z.object({ code: z.string(), name: z.string() }),
      ),
      totalBills: z.number(),
      ingredients: z.array(
        z.object({
          name: z.string(),
          baseUnit: z.enum(["g", "ml", "pcs"]),
          totalBaseMilli: z.number(),
          items: z.array(
            z.object({
              itemName: z.string(),
              qtySold: z.number(),
              usageBaseMilli: z.number(),
            }),
          ),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const branchCode = branches.some((b) => b.code === args.branchCode)
        ? args.branchCode
        : "";
      const paid = (await db.select().from(schema.bills)).filter((r) => {
        if (r.status !== "paid") return false;
        if (branchCode && r.branchCode !== branchCode) return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= toDay;
      });
      const billById = new Map(paid.map((r) => [r.id, r]));
      // A paid refund reverses its share of the bill's usage
      // (full refund = nothing counts; half refund = half).
      const paidRefundByBill = new Map<number, number>();
      if (paid.length > 0) {
        const refundRows = await db
          .select()
          .from(schema.refunds)
          .where(eq(schema.refunds.status, "paid"));
        for (const refund of refundRows) {
          if (!billById.has(refund.billId)) continue;
          paidRefundByBill.set(
            refund.billId,
            (paidRefundByBill.get(refund.billId) ?? 0) + refund.amountFils,
          );
        }
      }
      const usageRows = paid.length
        ? await db
            .select()
            .from(schema.billIngredientUsage)
            .where(
              inArray(
                schema.billIngredientUsage.billId,
                paid.map((r) => r.id),
              ),
            )
        : [];
      type ItemAgg = {
        itemName: string;
        qtySold: number;
        usageBaseMilli: number;
      };
      type IngredientAgg = {
        name: string;
        baseUnit: "g" | "ml" | "pcs";
        totalBaseMilli: number;
        items: Map<string, ItemAgg>;
      };
      const byIngredient = new Map<string, IngredientAgg>();
      const countedBills = new Set<number>();
      for (const row of usageRows) {
        const bill = billById.get(row.billId);
        if (!bill) continue;
        const refunded = paidRefundByBill.get(row.billId) ?? 0;
        const factor =
          bill.totalFils > 0
            ? Math.max(0, 1 - refunded / bill.totalFils)
            : refunded > 0
              ? 0
              : 1;
        if (factor <= 0) continue;
        countedBills.add(row.billId);
        const key = `${row.ingredientName.trim().toLowerCase()}|${row.baseUnit}`;
        const ingredient = byIngredient.get(key) ?? {
          name: row.ingredientName.trim(),
          baseUnit: row.baseUnit,
          totalBaseMilli: 0,
          items: new Map<string, ItemAgg>(),
        };
        const used = Math.round(row.usageBaseMilli * factor);
        ingredient.totalBaseMilli += used;
        const itemKey = `${row.itemId}|${row.itemName}`;
        const item = ingredient.items.get(itemKey) ?? {
          itemName: row.itemName,
          qtySold: 0,
          usageBaseMilli: 0,
        };
        item.qtySold += row.itemQty * factor;
        item.usageBaseMilli += used;
        ingredient.items.set(itemKey, item);
        byIngredient.set(key, ingredient);
      }
      const ingredients = [...byIngredient.values()]
        .map((ingredient) => ({
          name: ingredient.name,
          baseUnit: ingredient.baseUnit,
          totalBaseMilli: ingredient.totalBaseMilli,
          items: [...ingredient.items.values()]
            .map((item) => ({
              itemName: item.itemName,
              qtySold: Math.round(item.qtySold * 1000) / 1000,
              usageBaseMilli: item.usageBaseMilli,
            }))
            .sort(
              (a, b) =>
                b.usageBaseMilli - a.usageBaseMilli ||
                a.itemName.localeCompare(b.itemName),
            ),
        }))
        .filter((ingredient) => ingredient.totalBaseMilli > 0)
        .sort(
          (a, b) =>
            a.name.localeCompare(b.name) ||
            a.baseUnit.localeCompare(b.baseUnit),
        );
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay,
        branchCode,
        branches: branches.map((b) => ({ code: b.code, name: b.name })),
        totalBills: countedBills.size,
        ingredients,
      };
    },
  }),

  getManagerVatReport: defineAction({
    description:
      "Owner/Manager and Accounts dashboard VAT section (finance only, never in a branch login): VAT collected per branch for all Lofty branches plus the total VAT, for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time). Each branch row has sales, VAT collected and bills count; VAT is the same 10% VAT-included figure stored on each paid bill, so it matches bills, receipts and Cash Out. Void, cancelled and running orders never count.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      period: z.enum(["today", "last7", "last30", "month"]).default("today"),
    }),
    response: z.object({
      generatedAt: z.string(),
      period: z.enum(["today", "last7", "last30", "month"]),
      // Bahrain day keys (YYYY-MM-DD) the figures cover, both ends
      // included, so the screen can show the exact dates.
      fromDay: z.string(),
      toDay: z.string(),
      vatPct: z.number(),
      vatTrn: z.string(),
      totalSalesFils: z.number(),
      totalVatFils: z.number(),
      totalBills: z.number(),
      branches: z.array(
        z.object({
          name: z.string(),
          code: z.string(),
          salesFils: z.number(),
          vatFils: z.number(),
          bills: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const todayKey = bahrainDayKey(new Date());
      const fromDay =
        args.period === "today"
          ? todayKey
          : args.period === "last7"
            ? bahrainDayKey(bahrainDayStart(6))
            : args.period === "last30"
              ? bahrainDayKey(bahrainDayStart(29))
              : `${todayKey.slice(0, 7)}-01`;
      const rows = await db.select().from(schema.bills);
      // A bill belongs to the day it was settled (same day rule as
      // the Manager dashboard). Only paid bills carry VAT — void,
      // cancelled and running orders never count.
      const paid = rows.filter((r) => {
        if (r.status !== "paid") return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= todayKey;
      });
      const branches = (await loadBranches(ctx)).map((branch) => {
        const mine = paid.filter((r) => r.branchCode === branch.code);
        return {
          name: branch.name,
          code: branch.code,
          salesFils: mine.reduce((s, r) => s + r.totalFils, 0),
          vatFils: mine.reduce((s, r) => s + r.vatFils, 0),
          bills: mine.length,
        };
      });
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay: todayKey,
        vatPct: VAT_PCT,
        vatTrn: (await loadSettings(ctx)).vatTrn,
        totalSalesFils: branches.reduce((s, b) => s + b.salesFils, 0),
        totalVatFils: branches.reduce((s, b) => s + b.vatFils, 0),
        totalBills: branches.reduce((s, b) => s + b.bills, 0),
        branches,
      };
    },
  }),

  getManagerProfitReport: defineAction({
    description:
      "Owner/Manager and Accounts dashboard Profit & Loss section (finance only, never in a branch login): profit and the full loss figures together in one place for all Lofty branches plus the total, for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time). Owner rule 2026-12-17: Loss holds ONLY these seven options and nothing else — Paid Refunds, Waste Loss (wastage), Short Cash, Over Cash, Void Bills, Cancelled Orders and Pending Refunds. Expenses are NOT in Loss (expenses are their own separate option); discount and supplier due are not in Loss either. Total Loss = Paid Refunds + Waste Loss + Short Cash at Cash Out − Over Cash found at Cash Out; Profit = net sales (paid sales minus the 10% VAT included) minus Total Loss. Void Bills and Cancelled Orders are lost sale (no sale was ever recorded) and Pending Refunds are still to pay, so those three show in Loss with full detail but are not added into Total Loss — a pending refund joins Total Loss only when it is marked paid, in that period, so nothing ever counts twice. Paid refunds count in the period they were marked paid; waste loss in the period of the waste date; short/over cash in the period of the Cash Out; void/cancelled in the period they were voided/cancelled; pending refunds are all dates until paid. Every one of the seven options also returns its full 1-by-1 detail (branch, bill number, amount, reason, date/time, items) for the screen, print, PDF and Backup. There is no item-cost system, so no cost is invented.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      period: z.enum(["today", "last7", "last30", "month"]).default("today"),
    }),
    response: z.object({
      generatedAt: z.string(),
      period: z.enum(["today", "last7", "last30", "month"]),
      fromDay: z.string(),
      toDay: z.string(),
      totalSalesFils: z.number(),
      totalVatFils: z.number(),
      totalNetSalesFils: z.number(),
      totalPaidRefundsFils: z.number(),
      totalPaidRefundsCount: z.number(),
      totalWasteLossFils: z.number(),
      totalWasteCount: z.number(),
      totalShortCashFils: z.number(),
      totalShortCashCount: z.number(),
      totalOverCashFils: z.number(),
      totalOverCashCount: z.number(),
      totalLossFils: z.number(),
      totalProfitFils: z.number(),
      totalBills: z.number(),
      totalVoidCount: z.number(),
      totalVoidTotalFils: z.number(),
      totalCancelledCount: z.number(),
      totalCancelledTotalFils: z.number(),
      totalPendingRefundsFils: z.number(),
      totalPendingRefundsCount: z.number(),
      branches: z.array(
        z.object({
          name: z.string(),
          code: z.string(),
          salesFils: z.number(),
          vatFils: z.number(),
          netSalesFils: z.number(),
          paidRefundsFils: z.number(),
          paidRefundsCount: z.number(),
          wasteLossFils: z.number(),
          wasteCount: z.number(),
          shortCashFils: z.number(),
          shortCashCount: z.number(),
          overCashFils: z.number(),
          overCashCount: z.number(),
          lossFils: z.number(),
          profitFils: z.number(),
          bills: z.number(),
          voidCount: z.number(),
          voidTotalFils: z.number(),
          cancelledCount: z.number(),
          cancelledTotalFils: z.number(),
          pendingRefundsFils: z.number(),
          pendingRefundsCount: z.number(),
        }),
      ),
      // Full 1-by-1 detail of every Loss option (owner rule
      // 2026-12-17) for the screen, print, PDF and Backup.
      details: z.object({
        paidRefunds: z.array(
          z.object({
            id: z.number(),
            branchCode: z.string(),
            branchName: z.string(),
            billNo: z.number(),
            amountFils: z.number(),
            reason: z.string(),
            refundDate: z.string(),
            paidDate: z.string(),
            status: z.string(),
          }),
        ),
        pendingRefunds: z.array(
          z.object({
            id: z.number(),
            branchCode: z.string(),
            branchName: z.string(),
            billNo: z.number(),
            amountFils: z.number(),
            reason: z.string(),
            refundDate: z.string(),
            paidDate: z.string(),
            status: z.string(),
          }),
        ),
        waste: z.array(
          z.object({
            id: z.number(),
            branchCode: z.string(),
            branchName: z.string(),
            itemName: z.string(),
            quantityMilli: z.number(),
            unit: z.string(),
            reason: z.string(),
            lossFils: z.number(),
            wasteDate: z.string(),
          }),
        ),
        shortCash: z.array(
          z.object({
            id: z.number(),
            branchCode: z.string(),
            branchName: z.string(),
            workerName: z.string(),
            countedFils: z.number(),
            expectedFils: z.number(),
            amountFils: z.number(),
            reason: z.string(),
            createdAt: z.string(),
          }),
        ),
        overCash: z.array(
          z.object({
            id: z.number(),
            branchCode: z.string(),
            branchName: z.string(),
            workerName: z.string(),
            countedFils: z.number(),
            expectedFils: z.number(),
            amountFils: z.number(),
            reason: z.string(),
            createdAt: z.string(),
          }),
        ),
        voidBills: z.array(
          z.object({
            id: z.number(),
            branchCode: z.string(),
            branchName: z.string(),
            billNo: z.number(),
            totalFils: z.number(),
            payment: z.string(),
            orderType: z.string(),
            reason: z.string(),
            items: z.string(),
            createdAt: z.string(),
          }),
        ),
        cancelledOrders: z.array(
          z.object({
            id: z.number(),
            branchCode: z.string(),
            branchName: z.string(),
            billNo: z.number(),
            totalFils: z.number(),
            payment: z.string(),
            orderType: z.string(),
            reason: z.string(),
            items: z.string(),
            createdAt: z.string(),
          }),
        ),
      }),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const todayKey = bahrainDayKey(new Date());
      const fromDay =
        args.period === "today"
          ? todayKey
          : args.period === "last7"
            ? bahrainDayKey(bahrainDayStart(6))
            : args.period === "last30"
              ? bahrainDayKey(bahrainDayStart(29))
              : `${todayKey.slice(0, 7)}-01`;
      const inPeriod = (key: string) => key >= fromDay && key <= todayKey;
      const billRows = await db.select().from(schema.bills);
      // A bill belongs to the day it was settled / voided (same day
      // rule as the Manager dashboard and VAT section). Only paid
      // bills are sales; void bills are shown apart and never
      // count in sales or profit.
      const paid = billRows.filter(
        (r) =>
          r.status === "paid" &&
          inPeriod(bahrainDayKey(r.closedAt ?? r.createdAt)),
      );
      const voided = billRows.filter(
        (r) =>
          r.status === "void" &&
          inPeriod(bahrainDayKey(r.closedAt ?? r.createdAt)),
      );
      // Cancelled running orders: lost sale, shown in Loss apart
      // and never counted in Total Loss (no sale was recorded).
      const cancelled = billRows.filter(
        (r) =>
          r.status === "cancelled" &&
          inPeriod(bahrainDayKey(r.closedAt ?? r.createdAt)),
      );
      // Expenses are NOT part of Loss (owner rule 2026-12-17) —
      // expenses are their own separate option, so no expense
      // rows are read here at all.
      // Paid refunds count once, in the period they were marked
      // paid (paid_date). Pending / approved refunds never count
      // in profit.
      const paidRefundRows = (await db.select().from(schema.refunds)).filter(
        (r) =>
          r.status === "paid" && inPeriod(r.paidDate || r.refundDate),
      );
      // Waste loss counts once, in the period of the waste date.
      const wasteRows = (await db.select().from(schema.wasteLog)).filter((w) =>
        inPeriod(w.wasteDate),
      );
      // Short / over cash at Cash Out (owner rule 2026-12-17,
      // Loss hisaab): counted drawer cash against expected cash.
      // Short is money missing — a real loss, counted in Total
      // Loss in the period of the Cash Out. Over is extra cash
      // found — it comes off Total Loss.
      const cashOutRows = (await db.select().from(schema.cashSummaries)).filter(
        (r) => inPeriod(bahrainDayKey(r.createdAt)),
      );
      // Refunds still to pay (pending / approved, any date until
      // paid): shown in Loss with full detail — they join Total
      // Loss only when marked paid, in that period, never twice.
      const pendingRefundRows = (await db.select().from(schema.refunds)).filter(
        (r) => r.status !== "paid",
      );
      const branchList = await loadBranches(ctx);
      const branchNameOf = (code: string) =>
        branchList.find((b) => b.code === code)?.name ?? code;
      const branches = branchList.map((branch) => {
        const mine = paid.filter((r) => r.branchCode === branch.code);
        const myVoid = voided.filter((r) => r.branchCode === branch.code);
        const salesFils = mine.reduce((s, r) => s + r.totalFils, 0);
        const vatFils = mine.reduce((s, r) => s + r.vatFils, 0);
        const netSalesFils = salesFils - vatFils;
        const myPaidRefunds = paidRefundRows.filter(
          (r) => r.branchCode === branch.code,
        );
        const paidRefundsFils = myPaidRefunds.reduce(
          (s, r) => s + r.amountFils,
          0,
        );
        const myWaste = wasteRows.filter(
          (w) => w.branchCode === branch.code,
        );
        const wasteLossFils = myWaste.reduce((s, w) => s + w.lossFils, 0);
        const myCashOuts = cashOutRows.filter(
          (r) => r.branchCode === branch.code,
        );
        const shortRows = myCashOuts.filter((r) => r.differenceFils < 0);
        const overRows = myCashOuts.filter((r) => r.differenceFils > 0);
        const shortCashFils = shortRows.reduce(
          (s, r) => s - r.differenceFils,
          0,
        );
        const overCashFils = overRows.reduce(
          (s, r) => s + r.differenceFils,
          0,
        );
        // Total Loss (owner rule 2026-12-17): only Paid Refunds +
        // Waste Loss + Short Cash − Over Cash. Void Bills and
        // Cancelled Orders never recorded a sale and Pending
        // Refunds are not paid yet, so they show in Loss with
        // detail below but are not added here — nothing counts
        // twice. Expenses are a separate option, never in Loss.
        const lossFils =
          paidRefundsFils + wasteLossFils + shortCashFils - overCashFils;
        const myCancelled = cancelled.filter(
          (r) => r.branchCode === branch.code,
        );
        const myPendingRefunds = pendingRefundRows.filter(
          (r) => r.branchCode === branch.code,
        );
        return {
          name: branch.name,
          code: branch.code,
          salesFils,
          vatFils,
          netSalesFils,
          paidRefundsFils,
          paidRefundsCount: myPaidRefunds.length,
          wasteLossFils,
          wasteCount: myWaste.length,
          shortCashFils,
          shortCashCount: shortRows.length,
          overCashFils,
          overCashCount: overRows.length,
          lossFils,
          profitFils: netSalesFils - lossFils,
          bills: mine.length,
          voidCount: myVoid.length,
          voidTotalFils: myVoid.reduce((s, r) => s + r.totalFils, 0),
          cancelledCount: myCancelled.length,
          cancelledTotalFils: myCancelled.reduce(
            (s, r) => s + r.totalFils,
            0,
          ),
          pendingRefundsFils: myPendingRefunds.reduce(
            (s, r) => s + r.amountFils,
            0,
          ),
          pendingRefundsCount: myPendingRefunds.length,
        };
      });
      const sum = (pick: (b: (typeof branches)[number]) => number) =>
        branches.reduce((s, b) => s + pick(b), 0);
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay: todayKey,
        totalSalesFils: sum((b) => b.salesFils),
        totalVatFils: sum((b) => b.vatFils),
        totalNetSalesFils: sum((b) => b.netSalesFils),
        totalPaidRefundsFils: sum((b) => b.paidRefundsFils),
        totalPaidRefundsCount: sum((b) => b.paidRefundsCount),
        totalWasteLossFils: sum((b) => b.wasteLossFils),
        totalWasteCount: sum((b) => b.wasteCount),
        totalShortCashFils: sum((b) => b.shortCashFils),
        totalShortCashCount: sum((b) => b.shortCashCount),
        totalOverCashFils: sum((b) => b.overCashFils),
        totalOverCashCount: sum((b) => b.overCashCount),
        totalLossFils: sum((b) => b.lossFils),
        totalProfitFils: sum((b) => b.profitFils),
        totalBills: sum((b) => b.bills),
        totalVoidCount: sum((b) => b.voidCount),
        totalVoidTotalFils: sum((b) => b.voidTotalFils),
        totalCancelledCount: sum((b) => b.cancelledCount),
        totalCancelledTotalFils: sum((b) => b.cancelledTotalFils),
        totalPendingRefundsFils: sum((b) => b.pendingRefundsFils),
        totalPendingRefundsCount: sum((b) => b.pendingRefundsCount),
        branches,
        details: await (async () => {
          // Items text for void / cancelled bills, 1 by 1.
          const lineRows = await db.select().from(schema.billLines);
          const itemsOf = (billId: number) =>
            lineRows
              .filter((l) => l.billId === billId)
              .map((l) => `${l.qty} × ${l.name}`)
              .join(", ");
          const refundDetail = (r: (typeof paidRefundRows)[number]) => ({
            id: r.id,
            branchCode: r.branchCode,
            branchName: branchNameOf(r.branchCode),
            billNo: r.billNo,
            amountFils: r.amountFils,
            reason: r.reason,
            refundDate: r.refundDate,
            paidDate: r.paidDate,
            status: r.status,
          });
          const cashDetail = (r: (typeof cashOutRows)[number]) => ({
            id: r.id,
            branchCode: r.branchCode,
            branchName: branchNameOf(r.branchCode),
            workerName: r.workerName,
            countedFils: r.countedFils,
            expectedFils: r.expectedFils,
            amountFils: Math.abs(r.differenceFils),
            reason: r.managerReason,
            createdAt: r.createdAt.toISOString(),
          });
          const billDetail = (r: (typeof voided)[number]) => ({
            id: r.id,
            branchCode: r.branchCode,
            branchName: branchNameOf(r.branchCode),
            billNo: r.billNo,
            totalFils: r.totalFils,
            payment: r.payment,
            orderType: r.orderType,
            reason: r.voidReason,
            items: itemsOf(r.id),
            createdAt: (r.closedAt ?? r.createdAt).toISOString(),
          });
          const newestFirst = <T extends { id: number }>(rows: T[]) =>
            [...rows].sort((a, b) => b.id - a.id).slice(0, 500);
          return {
            paidRefunds: newestFirst(paidRefundRows).map(refundDetail),
            pendingRefunds: newestFirst(pendingRefundRows).map(refundDetail),
            waste: newestFirst(wasteRows).map((w) => ({
              id: w.id,
              branchCode: w.branchCode,
              branchName: branchNameOf(w.branchCode),
              itemName: w.itemName,
              quantityMilli: w.quantityMilli,
              unit: w.unit,
              reason: w.reason,
              lossFils: w.lossFils,
              wasteDate: w.wasteDate,
            })),
            shortCash: newestFirst(
              cashOutRows.filter((r) => r.differenceFils < 0),
            ).map(cashDetail),
            overCash: newestFirst(
              cashOutRows.filter((r) => r.differenceFils > 0),
            ).map(cashDetail),
            voidBills: newestFirst(voided).map(billDetail),
            cancelledOrders: newestFirst(cancelled).map(billDetail),
          };
        })(),
      };
    },
  }),

  addManagerExpense: defineAction({
    description:
      "Owner/Manager and Accounts Expenses section (its own separate option — expenses are NOT part of Profit & Loss / Loss, owner rule 2026-12-17): the manager or Accounts adds an expense (rent, salary, supplier) for one of the branches with its name, amount and date. Finance only — branch logins cannot add expenses; the same single expense data shows in Owner/Manager and Accounts, never double counted.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      branchCode: z.string().trim().min(1).max(10),
      name: z.string().trim().min(1).max(80),
      amountFils: z.number().int().positive().max(1000000000),
      // The expense's own date, Bahrain day key YYYY-MM-DD.
      expenseDate: z
        .string()
        .trim()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Pick the expense date."),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), id: z.number() }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ ok: boolean; id: number }>(ctx, "addManagerExpense", args.clientRef);
      if (doneV283) return doneV283;
      const branch = (await loadBranches(ctx)).find((b) => b.code === args.branchCode);
      if (!branch) throw new Error("Choose a branch for this expense.");
      const [y = 0, m = 0, d = 0] = args.expenseDate.split("-").map(Number);
      const check = new Date(Date.UTC(y, m - 1, d));
      if (
        check.getUTCFullYear() !== y ||
        check.getUTCMonth() !== m - 1 ||
        check.getUTCDate() !== d
      ) {
        throw new Error("Pick a real expense date.");
      }
      requireNotFutureDayKey(args.expenseDate, "expense");
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.managerExpenses)
        .values({
          branchCode: branch.code,
          name: args.name.trim(),
          amountFils: args.amountFils,
          expenseDate: args.expenseDate,
        })
        .returning({ id: schema.managerExpenses.id });
      ctx.invalidateQueries();
const resultV283 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "addManagerExpense", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  deleteManagerExpense: defineAction({
    description:
      "Owner/Manager and Accounts Expenses section (separate from Profit & Loss): the manager or Accounts deletes an added expense. Finance only — branch logins cannot delete expenses.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerExpense", args.clientRef);
      if (doneV285) return doneV285;
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.managerExpenses)
        .where(eq(schema.managerExpenses.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerExpense", args.clientRef, resultV285);
      return resultV285;
    },
  }),


  // ---- Branch Staff Check-In (owner upgrade 2026-12-17) ----
  getBranchStaffCheckIn: defineAction({
    description:
      "Branch Staff Check-In board for today (Bahrain day): the branch staff list from the manager's Staff option, who is Punch In now, who punched out, who has not come in yet, each person's first Punch In, total hours today and late mark, plus manual-name punches. The duty schedule behind the late mark is manager-only and is never sent to the branch. Branch login only, own branch only.",
    request: z.object({
      branchCode: z.string().trim().min(1).max(10),
      token: z.string().trim().min(1).max(200),
    }),
    response: z.object({
      date: z.string(),
      branchCode: z.string(),
      branchName: z.string(),
      summary: z.object({
        inside: z.number(),
        outside: z.number(),
        notIn: z.number(),
        late: z.number(),
        totalStaff: z.number(),
      }),
      people: z.array(staffPersonDaySchema),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const date = bahrainDayKey(now);
      const graceMin = await loadStaffLateGraceMin(ctx);
      const staffRows = await db
        .select()
        .from(schema.staff)
        .where(eq(schema.staff.branchCode, branch.code))
        .orderBy(asc(schema.staff.name));
      const punchRows = await loadStaffPunchesAround(ctx, date, branch.code);
      const byPerson = punchesByPerson(punchRows);
      const people: StaffPersonDay[] = staffRows.map((r) =>
        staffPersonDay(
          {
            staffId: r.id,
            name: r.name,
            position: r.position,
            branchCode: r.branchCode,
            branchName: branch.name,
            manual: false,
            dutyStart: r.dutyStart,
            dutyEnd: r.dutyEnd,
          },
          byPerson.get(`staff:${r.id}`) ?? [],
          date,
          graceMin,
          now,
        ),
      );
      for (const [key, rows] of byPerson) {
        if (!key.startsWith("manual:")) continue;
        const first = rows[0];
        if (!first) continue;
        const person = staffPersonDay(
          {
            staffId: 0,
            name: first.staffName,
            position: "",
            branchCode: branch.code,
            branchName: branch.name,
            manual: true,
            dutyStart: "",
            dutyEnd: "",
          },
          rows,
          date,
          graceMin,
          now,
        );
        if (person.punchStatus !== "not_in") people.push(person);
      }
      const rank = { in: 0, out: 1, not_in: 2 } as const;
      people.sort(
        (a, b) =>
          rank[a.punchStatus] - rank[b.punchStatus] ||
          a.name.localeCompare(b.name),
      );
      return {
        date,
        branchCode: branch.code,
        branchName: branch.name,
        summary: {
          inside: people.filter((x) => x.punchStatus === "in").length,
          outside: people.filter((x) => x.punchStatus === "out").length,
          notIn: people.filter((x) => x.punchStatus === "not_in").length,
          late: people.filter((x) => x.late).length,
          totalStaff: staffRows.length,
        },
        people: people.map(branchPersonDay),
      };
    },
  }),

  punchStaff: defineAction({
    description:
      "Branch Staff Check-In Punch In / Punch Out: saves one real punch on the server for a staff member chosen from the branch staff list (staffId) or a manual name typed at the branch (staffId 0). Double Punch In and Punch Out without Punch In are refused with a plain message. Offline punches sync with their real time and never save twice (clientRef). Branch login only, own branch only.",
    request: z.object({
      branchCode: z.string().trim().min(1).max(10),
      token: z.string().trim().min(1).max(200),
      staffId: z.number().int().min(0).default(0),
      staffName: z.string().trim().max(80).default(""),
      action: z.enum(["in", "out"]),
      clientRef: z.string().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({
      ok: z.boolean(),
      duplicate: z.boolean(),
      name: z.string(),
      action: z.enum(["in", "out"]),
      at: z.string(),
      message: z.string(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      if (args.clientRef) {
        const existing = await db
          .select()
          .from(schema.staffPunches)
          .where(eq(schema.staffPunches.clientRef, args.clientRef))
          .limit(1);
        const dup = existing[0];
        if (dup) {
          return {
            ok: true,
            duplicate: true,
            name: dup.staffName,
            action: dup.action,
            at: dup.punchedAt.toISOString(),
            message: `${dup.staffName} Punch ${dup.action === "in" ? "In" : "Out"} saved.`,
          };
        }
      }
      let name = args.staffName.trim().replace(/\s+/g, " ");
      let staffId = args.staffId;
      if (staffId === 0 && name) {
        // Poora check v289 band: haath se likha naam is
        // dukaan ke staff wala hi ho to wohi banda hai —
        // board par do linein nahi banti, Punch In/Out
        // wohi ek line par rehta hai.
        const staffRows = await db
          .select()
          .from(schema.staff)
          .where(eq(schema.staff.branchCode, branch.code));
        const match = staffRows.find((r) => sameRecordName(r.name, name));
        if (match) {
          staffId = match.id;
          name = match.name;
        }
      }
      if (staffId > 0) {
        const rows = await db
          .select()
          .from(schema.staff)
          .where(eq(schema.staff.id, staffId))
          .limit(1);
        const member = rows[0];
        if (!member || member.branchCode !== branch.code) {
          throw new Error(
            "This staff member is not in this branch staff list. Choose a name from the list.",
          );
        }
        name = member.name;
      } else if (!name) {
        throw new Error("Choose a staff name first, then tap Punch In.");
      }
      const at = clientDate(args.clientCreatedAt);
      // Last punch of this person at this branch decides the
      // guard: no double Punch In, no Punch Out without Punch In.
      // An open Punch In older than 24 hours (forgotten Punch
      // Out) never blocks a fresh Punch In.
      // Poora check v289 band: aakhri punch sirf is
      // banday ka dekha jata hai. Pehle dukaan ke aakhri
      // 500 punch mein dhoondha jata tha — bheed wali
      // dukaan mein is banday ka purana Punch In us se
      // bahar ho to dohra Punch In ban sakta tha.
      const recent =
        staffId > 0
          ? await db
              .select()
              .from(schema.staffPunches)
              .where(
                and(
                  eq(schema.staffPunches.branchCode, branch.code),
                  eq(schema.staffPunches.staffId, staffId),
                ),
              )
              .orderBy(desc(schema.staffPunches.punchedAt))
              .limit(5)
          : await db
              .select()
              .from(schema.staffPunches)
              .where(
                and(
                  eq(schema.staffPunches.branchCode, branch.code),
                  eq(schema.staffPunches.staffId, 0),
                ),
              )
              .orderBy(desc(schema.staffPunches.punchedAt))
              .limit(2000);
      const last = recent.find((r) =>
        staffId > 0
          ? r.staffId === staffId
          : sameRecordName(r.staffName, name),
      );
      const openFresh =
        last?.action === "in" &&
        at.getTime() - last.punchedAt.getTime() <= 24 * 60 * 60 * 1000 &&
        at.getTime() >= last.punchedAt.getTime() - 5 * 60 * 1000;
      // Queued offline punch syncing late, and the same punch
      // already saved online meanwhile (same person, same
      // action, minutes apart): that is the finished work, so
      // the entry clears as synced instead of pending forever.
      const samePunchAlreadySaved =
        !!args.clientCreatedAt &&
        !!last &&
        last.action === args.action &&
        Math.abs(at.getTime() - last.punchedAt.getTime()) <=
          15 * 60 * 1000;
      if (samePunchAlreadySaved && last) {
        return {
          ok: true,
          duplicate: true,
          name,
          action: args.action,
          at: last.punchedAt.toISOString(),
          message: `${name} Punch ${args.action === "in" ? "In" : "Out"} saved.`,
        };
      }
      if (args.action === "in" && openFresh && last) {
        throw new Error(
          `${name} is already Punch In. Punch Out first, then Punch In again.`,
        );
      }
      if (args.action === "out" && !openFresh) {
        throw new Error(`${name} is not Punch In. Punch In first.`);
      }
      await db.insert(schema.staffPunches).values({
        staffId,
        staffName: name,
        branchCode: branch.code,
        action: args.action,
        punchDate: bahrainDayKey(at),
        punchedAt: at,
        clientRef: args.clientRef,
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        duplicate: false,
        name,
        action: args.action,
        at: at.toISOString(),
        message: `${name} Punch ${args.action === "in" ? "In" : "Out"} saved.`,
      };
    },
  }),

  // ---- Manager OPERATIONS: Staff (owner rule 2026-12-16) ----
  // Staff records live only in the Owner/Manager dashboard.
  // The list starts empty — the manager adds the real staff.
  listManagerStaff: defineAction({
    description:
      "Owner/Manager OPERATIONS Staff section (manager only, never in a branch login): every staff member the manager added — name, branch, position, phone, monthly salary and duty schedule (duty start / end time, manager-only) — plus total staff count and staff count per branch for all branches.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      totalStaff: z.number(),
      totalSalaryFils: z.number(),
      branchCounts: z.array(
        z.object({ code: z.string(), name: z.string(), count: z.number() }),
      ),
      staff: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          branchCode: z.string(),
          branchName: z.string(),
          position: z.string(),
          phone: z.string(),
          salaryFils: z.number(),
          dutyStart: z.string(),
          dutyEnd: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.staff)
        .orderBy(asc(schema.staff.name));
      return {
        totalStaff: rows.length,
        totalSalaryFils: rows.reduce((s, r) => s + r.salaryFils, 0),
        branchCounts: allBranches.map((b) => ({
          code: b.code,
          name: b.name,
          count: rows.filter((r) => r.branchCode === b.code).length,
        })),
        staff: rows.map((r) => ({
          id: r.id,
          name: r.name,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, allBranches),
          position: r.position,
          phone: r.phone,
          salaryFils: r.salaryFils,
          dutyStart: r.dutyStart,
          dutyEnd: r.dutyEnd,
        })),
      };
    },
  }),

  saveManagerStaff: defineAction({
    description:
      "Owner/Manager OPERATIONS Staff section: adds a staff member (id 0) or edits one — name, branch (one of the 11), position, phone, monthly salary in fils and the manager-only duty schedule (duty start / end time HH:MM, empty = not set; the Staff Check-In late mark counts from the duty start). Manager only.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().min(0).default(0),
      name: z.string().trim().min(1, "Write the staff name.").max(80),
      branchCode: z.string().trim().min(1).max(10),
      position: z.string().trim().max(60).default(""),
      phone: z.string().trim().max(30).default(""),
      salaryFils: z.number().int().min(0).max(1000000000).default(0),
      dutyStart: z
        .string()
        .trim()
        .regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "Pick the duty start time.")
        .default(""),
      dutyEnd: z
        .string()
        .trim()
        .regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/, "Pick the duty end time.")
        .default(""),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), id: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean; id: number }>(ctx, "saveManagerStaff", args.clientRef);
      if (doneV284) return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "staff member");
      const db = ctx.db<typeof schema>();
      const allStaff = await db.select().from(schema.staff);
      const selfStaff = allStaff.find((r) => r.id === args.id);
      const sameStaff =
        selfStaff &&
        selfStaff.branchCode === branch.code &&
        sameRecordName(selfStaff.name, args.name)
          ? undefined
          : allStaff.find(
              (r) =>
                r.id !== args.id &&
                r.branchCode === branch.code &&
                sameRecordName(r.name, args.name),
            );
      if (sameStaff) {
        throw new Error(
          `${sameStaff.name} is already in the Lofty ${branch.name} Branch staff list. Edit that person instead — if this is a different person, write the full name so both can be told apart. Nothing was saved.`,
        );
      }
      const values = {
        name: args.name.trim(),
        branchCode: branch.code,
        position: args.position.trim(),
        phone: args.phone.trim(),
        salaryFils: args.salaryFils,
        dutyStart: args.dutyStart.trim(),
        dutyEnd: args.dutyEnd.trim(),
      };
      if (args.id > 0) {
        const existing = await db
          .select()
          .from(schema.staff)
          .where(eq(schema.staff.id, args.id))
          .limit(1);
        if (!existing[0]) throw new Error("Staff member not found.");
        await db
          .update(schema.staff)
          .set(values)
          .where(eq(schema.staff.id, args.id));
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: args.id };
        await saveClientRefResult(ctx, "saveManagerStaff", args.clientRef, resultV284);
        return resultV284;
      }
      const inserted = await db
        .insert(schema.staff)
        .values(values)
        .returning({ id: schema.staff.id });
      ctx.invalidateQueries();
      const resultV284 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerStaff", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  deleteManagerStaff: defineAction({
    description:
      "Owner/Manager OPERATIONS Staff section: deletes a staff member and their staff check-in marks. Manager only.",
    request: z.object({
      clientRef: clientRefField,
      ...managerAuth,
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerStaff", args.clientRef);
      if (doneV285) return doneV285;
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.attendance)
        .where(eq(schema.attendance.staffId, args.id));
      await db
        .delete(schema.staffPunches)
        .where(eq(schema.staffPunches.staffId, args.id));
      await db.delete(schema.staff).where(eq(schema.staff.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerStaff", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  // ---- Manager OPERATIONS: Attendance ----
  getManagerAttendance: defineAction({
    description:
      "Owner/Manager OPERATIONS Staff Check-In section (manager only): for one Bahrain day, the full professional report — every staff member (from the Staff option) with saved mark (present, absent or late), manager-only duty schedule, real branch Punch In / Punch Out times, who is in and who is out, total hours, late mark counted from that staff member's duty start, missing Punch Out flag and every punch session, plus manual-name punches and the day summary. Staff with no mark yet are not marked.",
    request: z.object({
      ...managerAuth,
      date: dayKeySchema,
    }),
    response: z.object({
      date: z.string(),
      present: z.number(),
      absent: z.number(),
      late: z.number(),
      notMarked: z.number(),
      graceMin: z.number(),
      punchSummary: z.object({
        inside: z.number(),
        outside: z.number(),
        notIn: z.number(),
        latePunch: z.number(),
        missingOut: z.number(),
        totalMinutes: z.number(),
      }),
      staff: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          branchCode: z.string(),
          branchName: z.string(),
          position: z.string(),
          dutyStart: z.string(),
          dutyEnd: z.string(),
          status: z.enum(["present", "absent", "late"]).nullable(),
          punchStatus: z.enum(["in", "out", "not_in"]),
          firstInAt: z.string().nullable(),
          lastOutAt: z.string().nullable(),
          runningSince: z.string().nullable(),
          totalMinutes: z.number(),
          latePunch: z.boolean(),
          lateByMinutes: z.number(),
          missingOut: z.boolean(),
          sessions: z.array(
            z.object({
              inAt: z.string(),
              outAt: z.string().nullable(),
              minutes: z.number(),
            }),
          ),
          punches: z.array(
            z.object({
              action: z.enum(["in", "out"]),
              at: z.string(),
            }),
          ),
        }),
      ),
      manualPeople: z.array(staffPersonDaySchema),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const date = requireDayKey(args.date, "staff check-in");
      const db = ctx.db<typeof schema>();
      const staffRows = await db
        .select()
        .from(schema.staff)
        .orderBy(asc(schema.staff.name));
      const marks = await db
        .select()
        .from(schema.attendance)
        .where(eq(schema.attendance.attDate, date));
      const byStaff = new Map(marks.map((m) => [m.staffId, m.status]));
      const graceMin = await loadStaffLateGraceMin(ctx);
      const now = new Date();
      const punchRows = await loadStaffPunchesAround(ctx, date);
      const byPerson = punchesByPerson(punchRows);
      const staff = staffRows.map((r) => {
        const day = staffPersonDay(
          {
            staffId: r.id,
            name: r.name,
            position: r.position,
            branchCode: r.branchCode,
            branchName: branchNameOf(r.branchCode, allBranches),
            manual: false,
            dutyStart: r.dutyStart,
            dutyEnd: r.dutyEnd,
          },
          byPerson.get(`staff:${r.id}`) ?? [],
          date,
          graceMin,
          now,
        );
        return {
          id: r.id,
          name: r.name,
          branchCode: r.branchCode,
          branchName: day.branchName,
          position: r.position,
          dutyStart: r.dutyStart,
          dutyEnd: r.dutyEnd,
          status: byStaff.get(r.id) ?? null,
          punchStatus: day.punchStatus,
          firstInAt: day.firstInAt,
          lastOutAt: day.lastOutAt,
          runningSince: day.runningSince,
          totalMinutes: day.totalMinutes,
          latePunch: day.late,
          lateByMinutes: day.lateByMinutes,
          missingOut: day.missingOut,
          sessions: day.sessions,
          punches: day.punches,
        };
      });
      const manualPeople: StaffPersonDay[] = [];
      for (const [key, rows] of byPerson) {
        if (!key.startsWith("manual:")) continue;
        const first = rows[0];
        if (!first) continue;
        const person = staffPersonDay(
          {
            staffId: 0,
            name: first.staffName,
            position: "",
            branchCode: first.branchCode,
            branchName: branchNameOf(first.branchCode, allBranches),
            manual: true,
            dutyStart: "",
            dutyEnd: "",
          },
          rows,
          date,
          graceMin,
          now,
        );
        if (person.punchStatus !== "not_in") manualPeople.push(person);
      }
      manualPeople.sort((a, b) => a.name.localeCompare(b.name));
      const everyone = [...staff, ...manualPeople];
      return {
        date,
        present: staff.filter((s) => s.status === "present").length,
        absent: staff.filter((s) => s.status === "absent").length,
        late: staff.filter((s) => s.status === "late").length,
        notMarked: staff.filter((s) => s.status === null).length,
        graceMin,
        punchSummary: {
          inside: everyone.filter((x) => x.punchStatus === "in").length,
          outside: everyone.filter((x) => x.punchStatus === "out").length,
          notIn: staff.filter((x) => x.punchStatus === "not_in").length,
          latePunch: everyone.filter((x) =>
            "latePunch" in x ? x.latePunch : x.late,
          ).length,
          missingOut: everyone.filter((x) => x.missingOut).length,
          totalMinutes: everyone.reduce((sum, x) => sum + x.totalMinutes, 0),
        },
        staff,
        manualPeople: manualPeople.map(branchPersonDay),
      };
    },
  }),

  saveManagerAttendance: defineAction({
    description:
      "Owner/Manager OPERATIONS Staff Check-In section: saves the day's marks — each staff member present, absent or late for the chosen Bahrain day. Saving again for the same day updates the marks. Manager only.",
    request: z.object({
      ...managerAuth,
      date: dayKeySchema,
      marks: z
        .array(
          z.object({
            staffId: z.number().int().positive(),
            status: z.enum(["present", "absent", "late"]),
          }),
        )
        .max(500),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), saved: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean; saved: number }>(ctx, "saveManagerAttendance", args.clientRef);
      if (doneV284) return doneV284;
      const date = requireNotFutureDayKey(args.date, "staff check-in");
      const db = ctx.db<typeof schema>();
      const staffRows = await db.select().from(schema.staff);
      const staffById = new Map(staffRows.map((r) => [r.id, r]));
      const existing = await db
        .select()
        .from(schema.attendance)
        .where(eq(schema.attendance.attDate, date));
      const existingByStaff = new Map(existing.map((m) => [m.staffId, m]));
      let saved = 0;
      // Poora check v286 band: ek hi banday ki do entry
      // ek saath aaye to do linein nahi banti — aakhri
      // wali haazri rehti hai, ek hi dafa ginti hoti hai.
      const marksByStaff = new Map<
        number,
        (typeof args.marks)[number]
      >();
      for (const mark of args.marks) marksByStaff.set(mark.staffId, mark);
      for (const mark of marksByStaff.values()) {
        const member = staffById.get(mark.staffId);
        if (!member) continue;
        const row = existingByStaff.get(mark.staffId);
        if (row) {
          await db
            .update(schema.attendance)
            .set({
              status: mark.status,
              branchCode: member.branchCode,
              updatedAt: new Date(),
            })
            .where(eq(schema.attendance.id, row.id));
        } else {
          await db.insert(schema.attendance).values({
            staffId: member.id,
            branchCode: member.branchCode,
            attDate: date,
            status: mark.status,
          });
        }
        saved += 1;
      }
      // Poora check v288 band: haazri mein koi banda staff
      // fehrist mein hai hi nahi to jhoota "saved" nahi —
      // saaf galti aati hai, kuch save nahi hota. Kuch
      // banday hon aur kuch ghayab hon to honay walon ki
      // haazri save hoti hai aur ginti sach dikhti hai.
      if (marksByStaff.size > 0 && saved === 0) {
        throw new Error(
          "These staff are not in the staff list any more — Staff Check-In was not saved. Refresh and mark again.",
        );
      }
      ctx.invalidateQueries();
      const resultV284 = { ok: true, saved };
      await saveClientRefResult(ctx, "saveManagerAttendance", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  setStaffShiftTimes: defineAction({
    description:
      "Owner/Manager Staff Check-In late grace (manager only): sets the grace minutes after each staff member's own duty start (set per staff in the Staff option) before a Punch In gets a LATE mark. Saved on the server for every branch; the duty schedule itself never shows in a branch.",
    request: z.object({
      clientRef: clientRefField,
      ...managerAuth,
      graceMin: z.number().int().min(0).max(120),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({ ok: z.boolean(), graceMin: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean; graceMin: number }>(ctx, "setStaffShiftTimes", args.clientRef);
      if (doneV285) return doneV285;
      await saveSetting(ctx, "staffLateGraceMin", String(args.graceMin));
      ctx.invalidateQueries();
      const resultV285 = { ok: true, graceMin: args.graceMin };
      await saveClientRefResult(ctx, "setStaffShiftTimes", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  // ---- Manager OPERATIONS: Stock ----
  listManagerStock: defineAction({
    description:
      "Stock list for Owner/Manager OPERATIONS Stock and the Store Keeper dashboard Stock section (never in a branch login): every stock item per branch — name, branch, quantity, unit (pcs/kg/litre/box), low-stock limit — with a low-stock flag when quantity is at or below the limit, plus the low-stock count. Adding, editing and deleting items stays manager-only. Quantities are milli-units (quantity x 1000).",
    request: z.object({ ...managerAuth }),
    response: z.object({
      lowCount: z.number(),
      items: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          branchCode: z.string(),
          branchName: z.string(),
          quantityMilli: z.number(),
          unit: z.enum(["pcs", "kg", "litre", "box"]),
          lowLimitMilli: z.number(),
          low: z.boolean(),
          catalogId: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      await ensureInventoryCatalog(ctx);
      const allBranches = await loadBranches(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.stockItems)
        .orderBy(
          asc(schema.stockItems.branchCode),
          asc(schema.stockItems.sort),
          asc(schema.stockItems.name),
        );
      const items = rows.map((r) => ({
        id: r.id,
        name: r.name,
        branchCode: r.branchCode,
        branchName: branchNameOf(r.branchCode, allBranches),
        quantityMilli: r.quantityMilli,
        unit: r.unit,
        lowLimitMilli: r.lowLimitMilli,
        low: r.lowLimitMilli > 0 && r.quantityMilli <= r.lowLimitMilli,
        catalogId: r.catalogId,
      }));
      return { lowCount: items.filter((i) => i.low).length, items };
    },
  }),

  saveManagerStock: defineAction({
    description:
      "Owner/Manager OPERATIONS Stock section: adds a stock item (id 0) or edits one — item name, branch, quantity, unit (pcs/kg/litre/box) and low-stock limit. With allBranches on a new item it becomes a Daily Inventory catalog item in every branch at once (each branch quantity starts as given, normally 0); editing a catalog item changes its name/unit in all branches while quantity and low-stock limit stay that branch's own. Quantity and limit are milli-units (x 1000). Manager only — Store Keeper cannot add, edit or delete items.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().min(0).default(0),
      name: z.string().trim().min(1, "Write the stock item name.").max(80),
      branchCode: z.string().trim().min(1).max(10),
      quantityMilli: z.number().int().min(0).max(1000000000).default(0),
      unit: z.enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      lowLimitMilli: z.number().int().min(0).max(1000000000).default(0),
      allBranches: z.boolean().default(false),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), id: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean; id: number }>(ctx, "saveManagerStock", args.clientRef);
      if (doneV284) return doneV284;
      await ensureInventoryCatalog(ctx);
      const branch = await requireBranchCode(ctx, args.branchCode, "stock item");
      const db = ctx.db<typeof schema>();
      // Poora check v288 band: ek dukaan mein ek hi naam +
      // unit ki do stock linein nahi banti (ginti do jagah
      // bikharti thi); saari dukaanon wali cheez bhi wohi
      // naam dobara nahi leti. Apni hi line badalna waisa
      // hi chalta hai.
      {
        const allStock = await db.select().from(schema.stockItems);
        const selfRow =
          args.id > 0 ? allStock.find((r) => r.id === args.id) : undefined;
        const sameNameUnit = (name: string, unit: string) =>
          sameRecordName(name, args.name) && unit === args.unit;
        let clash = false;
        if (
          selfRow &&
          sameRecordName(selfRow.name, args.name) &&
          selfRow.unit === args.unit &&
          (selfRow.catalogId > 0 || selfRow.branchCode === branch.code)
        ) {
          clash = false;
        } else if (selfRow && selfRow.catalogId > 0) {
          const catalogRows = await db
            .select()
            .from(schema.inventoryCatalog);
          clash =
            catalogRows.some(
              (c) => c.id !== selfRow.catalogId && sameNameUnit(c.name, c.unit),
            ) ||
            allStock.some(
              (r) => r.catalogId === 0 && sameNameUnit(r.name, r.unit),
            );
        } else if (args.id === 0 && args.allBranches) {
          const catalogRows = await db
            .select()
            .from(schema.inventoryCatalog);
          clash =
            catalogRows.some((c) => sameNameUnit(c.name, c.unit)) ||
            allStock.some((r) => sameNameUnit(r.name, r.unit));
        } else {
          clash = allStock.some(
            (r) =>
              r.id !== args.id &&
              r.branchCode === branch.code &&
              sameNameUnit(r.name, r.unit),
          );
        }
        if (clash) {
          throw new Error(
            `${args.name.trim()} (${args.unit}) is already in stock. Edit that item instead of adding it again — nothing was saved.`,
          );
        }
      }
      if (args.id > 0) {
        const existing = await db
          .select()
          .from(schema.stockItems)
          .where(eq(schema.stockItems.id, args.id))
          .limit(1);
        const row = existing[0];
        if (!row) throw new Error("Stock item not found.");
        if (row.catalogId > 0) {
          // Catalog item: name/unit change in every branch at
          // once; quantity and low limit are this branch's own.
          await db
            .update(schema.inventoryCatalog)
            .set({ name: args.name.trim(), unit: args.unit, updatedAt: new Date() })
            .where(eq(schema.inventoryCatalog.id, row.catalogId));
          await db
            .update(schema.stockItems)
            .set({ name: args.name.trim(), unit: args.unit, updatedAt: new Date() })
            .where(eq(schema.stockItems.catalogId, row.catalogId));
          await db
            .update(schema.stockItems)
            .set({
              quantityMilli: args.quantityMilli,
              lowLimitMilli: args.lowLimitMilli,
              updatedAt: new Date(),
            })
            .where(eq(schema.stockItems.id, args.id));
        } else {
          await db
            .update(schema.stockItems)
            .set({
              name: args.name.trim(),
              branchCode: branch.code,
              quantityMilli: args.quantityMilli,
              unit: args.unit,
              lowLimitMilli: args.lowLimitMilli,
              updatedAt: new Date(),
            })
            .where(eq(schema.stockItems.id, args.id));
        }
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: args.id };
        await saveClientRefResult(ctx, "saveManagerStock", args.clientRef, resultV284);
        return resultV284;
      }
      if (args.allBranches) {
        const catalogRows = await db.select().from(schema.inventoryCatalog);
        const sort =
          catalogRows.reduce((m, c) => Math.max(m, c.sort), 0) + 1;
        const insertedCatalog = await db
          .insert(schema.inventoryCatalog)
          .values({ name: args.name.trim(), unit: args.unit, sort })
          .returning({ id: schema.inventoryCatalog.id });
        const catalogId = insertedCatalog[0]?.id ?? 0;
        let firstId = 0;
        for (const b of await loadBranches(ctx)) {
          const inserted = await db
            .insert(schema.stockItems)
            .values({
              name: args.name.trim(),
              branchCode: b.code,
              quantityMilli: args.quantityMilli,
              unit: args.unit,
              lowLimitMilli: args.lowLimitMilli,
              catalogId,
              sort,
            })
            .returning({ id: schema.stockItems.id });
          if (b.code === branch.code) firstId = inserted[0]?.id ?? 0;
        }
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: firstId };
        await saveClientRefResult(ctx, "saveManagerStock", args.clientRef, resultV284);
        return resultV284;
      }
      const inserted = await db
        .insert(schema.stockItems)
        .values({
          name: args.name.trim(),
          branchCode: branch.code,
          quantityMilli: args.quantityMilli,
          unit: args.unit,
          lowLimitMilli: args.lowLimitMilli,
          catalogId: 0,
          sort: 999,
        })
        .returning({ id: schema.stockItems.id });
      ctx.invalidateQueries();
      const resultV284 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerStock", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  adjustManagerStock: defineAction({
    description:
      "Stock + / - buttons in Owner/Manager OPERATIONS Stock and the Store Keeper dashboard: changes one stock item's quantity by the given milli-units (never below zero) and returns the new quantity. Owner/Manager or Store Keeper only.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().positive(),
      deltaMilli: z.number().int().min(-1000000000).max(1000000000),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), quantityMilli: z.number() }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ ok: boolean; quantityMilli: number }>(ctx, "adjustManagerStock", args.clientRef);
      if (doneV283) return doneV283;
      if (args.deltaMilli === 0) throw new Error("Quantity change is zero.");
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.stockItems)
        .where(eq(schema.stockItems.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Stock item not found.");
      // Poora check v289 band: + / - ginti database ke
      // andar hoti hai, zero se neeche kabhi nahi — do
      // jagah se ek saath dabay to dono judte hain.
      const updated = await db
        .update(schema.stockItems)
        .set({
          quantityMilli: sql`GREATEST(0, quantity_milli + ${args.deltaMilli})`,
          updatedAt: new Date(),
        })
        .where(eq(schema.stockItems.id, args.id))
        .returning({ quantityMilli: schema.stockItems.quantityMilli });
      const quantityMilli = updated[0]?.quantityMilli ?? row.quantityMilli;
      ctx.invalidateQueries();
const resultV283 = { ok: true, quantityMilli };
      await saveClientRefResult(ctx, "adjustManagerStock", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  addStockReceived: defineAction({
    description:
      "Stock Received add in Owner/Manager OPERATIONS Stock and the Store Keeper dashboard: adds received stock (milli-units) to one stock item's quantity, and the same amount joins today's Daily Inventory Received for that branch, so the night counting and Used stay right. If today's sheet is already submitted and locked, received cannot be added until the manager reopens it. Owner/Manager or Store Keeper only.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().positive(),
      receivedMilli: z.number().int().positive().max(1000000000),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), quantityMilli: z.number() }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ ok: boolean; quantityMilli: number }>(ctx, "addStockReceived", args.clientRef);
      if (doneV283) return doneV283;
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.stockItems)
        .where(eq(schema.stockItems.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Stock item not found.");
      const today = bahrainDayKey(new Date());
      const sheet = await findInventorySheet(ctx, row.branchCode, today);
      if (sheet?.status === "submitted") {
        throw new Error(
          "Today's Daily Inventory for this branch is already submitted and locked. Ask the manager to reopen it before adding received stock.",
        );
      }
      const updatedStock = await db
        .update(schema.stockItems)
        .set({
          quantityMilli: sql`quantity_milli + ${args.receivedMilli}`,
          updatedAt: new Date(),
        })
        .where(eq(schema.stockItems.id, args.id))
        .returning({ quantityMilli: schema.stockItems.quantityMilli });
      const quantityMilli =
        updatedStock[0]?.quantityMilli ??
        row.quantityMilli + args.receivedMilli;
      if (sheet) {
        const lines = await inventorySheetLines(ctx, sheet.id);
        const line = lines.find((l) => l.stockItemId === row.id);
        if (line) {
          const updatedLine = await db
            .update(schema.dailyInventoryLines)
            .set({
              receivedMilli: sql`received_milli + ${args.receivedMilli}`,
            })
            .where(eq(schema.dailyInventoryLines.id, line.id))
            .returning({
              receivedMilli: schema.dailyInventoryLines.receivedMilli,
            });
          const receivedMilli =
            updatedLine[0]?.receivedMilli ??
            line.receivedMilli + args.receivedMilli;
          const written = savedLineTexts(line).receivedText;
          await db
            .update(schema.dailyInventoryLines)
            .set({
              // Keep the worker's written quantity visible: a
              // plain number becomes the new total; a quantity
              // written with a unit keeps its words and the added
              // amount joins after it ("2 box + 3").
              receivedText:
                !written.trim() || pureQuantityMilli(written) !== null
                  ? qtyMilliLabel(receivedMilli)
                  : `${written} + ${qtyMilliLabel(args.receivedMilli)}`,
            })
            .where(eq(schema.dailyInventoryLines.id, line.id));
        } else {
          const branch = await requireBranchCode(ctx, row.branchCode, "stock item");
          const opening = await openingForItem(ctx, branch.code, today, row);
          await db.insert(schema.dailyInventoryLines).values({
            sheetId: sheet.id,
            stockItemId: row.id,
            itemName: row.name,
            unit: row.unit,
            openingMilli: opening.milli,
            openingText: opening.text,
            receivedMilli: args.receivedMilli,
            receivedText: qtyMilliLabel(args.receivedMilli),
            closingMilli: null,
          });
        }
        await db
          .update(schema.dailyInventorySheets)
          .set({ updatedAt: new Date() })
          .where(eq(schema.dailyInventorySheets.id, sheet.id));
      }
      ctx.invalidateQueries();
const resultV283 = { ok: true, quantityMilli };
      await saveClientRefResult(ctx, "addStockReceived", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  deleteManagerStock: defineAction({
    description:
      "Owner/Manager OPERATIONS Stock section: deletes a stock item. A Daily Inventory catalog item is deleted from all branches at once (old submitted sheets keep their counted lines); a branch-only item deletes just that row. Manager only.",
    request: z.object({ ...managerAuth, id: z.number().int().positive(), clientRef: clientRefField }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerStock", args.clientRef);
      if (doneV284) return doneV284;
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.stockItems)
        .where(eq(schema.stockItems.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Stock item not found.");
      if (row.catalogId > 0) {
        await db
          .delete(schema.stockItems)
          .where(eq(schema.stockItems.catalogId, row.catalogId));
        await db
          .delete(schema.inventoryCatalog)
          .where(eq(schema.inventoryCatalog.id, row.catalogId));
      } else {
        await db
          .delete(schema.stockItems)
          .where(eq(schema.stockItems.id, args.id));
      }
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerStock", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  // ---- Manager OPERATIONS: Suppliers ----
  listManagerSuppliers: defineAction({
    description:
      "Suppliers list: Owner/Manager OPERATIONS Suppliers section (full control), Accounts dashboard Suppliers section (balance due view only) and Store Keeper dashboard Suppliers section (view only with Call / WhatsApp, balance due hidden) — never in a branch login; adding, editing and deleting suppliers stays manager-only. Every supplier — name, phone, WhatsApp, what they supply, balance due (zero for a Store Keeper token) — plus the total balance due to all suppliers.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      totalBalanceDueFils: z.number(),
      suppliers: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          phone: z.string(),
          whatsapp: z.string(),
          supplies: z.string(),
          balanceDueFils: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      // Store Keeper sees suppliers to call/WhatsApp them, but the
      // balance due is finance — it is hidden server-side, not
      // just on screen.
      const storeView = await isStoreToken(ctx, args.token);
      if (!storeView) await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.suppliers)
        .orderBy(asc(schema.suppliers.name));
      return {
        totalBalanceDueFils: storeView
          ? 0
          : rows.reduce((s, r) => s + r.balanceDueFils, 0),
        suppliers: rows.map((r) => ({
          id: r.id,
          name: r.name,
          phone: r.phone,
          whatsapp: r.whatsapp,
          supplies: r.supplies,
          balanceDueFils: storeView ? 0 : r.balanceDueFils,
        })),
      };
    },
  }),

  saveManagerSupplier: defineAction({
    description:
      "Owner/Manager OPERATIONS Suppliers section: adds a supplier (id 0) or edits one — name, phone, WhatsApp, what they supply and balance due in fils. Manager only.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().min(0).default(0),
      name: z.string().trim().min(1, "Write the supplier name.").max(80),
      phone: z.string().trim().max(30).default(""),
      whatsapp: z.string().trim().max(30).default(""),
      supplies: z.string().trim().max(160).default(""),
      balanceDueFils: z.number().int().min(0).max(1000000000).default(0),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), id: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean; id: number }>(ctx, "saveManagerSupplier", args.clientRef);
      if (doneV284) return doneV284;
      const db = ctx.db<typeof schema>();
      const allSuppliers = await db.select().from(schema.suppliers);
      const selfSupplier = allSuppliers.find((r) => r.id === args.id);
      const sameSupplier =
        selfSupplier && sameRecordName(selfSupplier.name, args.name)
          ? undefined
          : allSuppliers.find(
              (r) => r.id !== args.id && sameRecordName(r.name, args.name),
            );
      if (sameSupplier) {
        throw new Error(
          `${sameSupplier.name} is already in the supplier list. Edit that supplier instead of adding it again — nothing was saved.`,
        );
      }
      const values = {
        name: args.name.trim(),
        phone: args.phone.trim(),
        whatsapp: args.whatsapp.trim(),
        supplies: args.supplies.trim(),
        balanceDueFils: args.balanceDueFils,
      };
      if (args.id > 0) {
        const existing = await db
          .select()
          .from(schema.suppliers)
          .where(eq(schema.suppliers.id, args.id))
          .limit(1);
        if (!existing[0]) throw new Error("Supplier not found.");
        await db
          .update(schema.suppliers)
          .set(values)
          .where(eq(schema.suppliers.id, args.id));
        ctx.invalidateQueries();
        const resultV284 = { ok: true, id: args.id };
        await saveClientRefResult(ctx, "saveManagerSupplier", args.clientRef, resultV284);
        return resultV284;
      }
      const inserted = await db
        .insert(schema.suppliers)
        .values(values)
        .returning({ id: schema.suppliers.id });
      ctx.invalidateQueries();
      const resultV284 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerSupplier", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  deleteManagerSupplier: defineAction({
    description:
      "Owner/Manager OPERATIONS Suppliers section: deletes a supplier. Manager only.",
    request: z.object({ clientRef: clientRefField, ...managerAuth, id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerSupplier", args.clientRef);
      if (doneV285) return doneV285;
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.suppliers)
        .where(eq(schema.suppliers.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerSupplier", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  // ---- Manager OPERATIONS: Waste Log ----
  listManagerWaste: defineAction({
    description:
      "Waste Log list for Owner/Manager OPERATIONS Waste Log and the Store Keeper dashboard Waste Log section (never in a branch login): waste entries for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time) — branch, item, quantity, reason, loss, date — plus the period total waste loss. The same loss counts once in Profit. Deleting an entry stays manager-only.",
    request: z.object({
      ...managerAuth,
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      totalLossFils: z.number(),
      entries: z.array(
        z.object({
          id: z.number(),
          branchCode: z.string(),
          branchName: z.string(),
          itemName: z.string(),
          quantityMilli: z.number(),
          unit: z.enum(["pcs", "kg", "litre", "box"]),
          reason: z.string(),
          lossFils: z.number(),
          wasteDate: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const { fromDay, toDay } = periodRange(args.period);
      const db = ctx.db<typeof schema>();
      const rows = (await db.select().from(schema.wasteLog))
        .filter((w) => w.wasteDate >= fromDay && w.wasteDate <= toDay)
        .sort((a, b) =>
          a.wasteDate === b.wasteDate
            ? b.id - a.id
            : a.wasteDate < b.wasteDate
              ? 1
              : -1,
        );
      return {
        period: args.period,
        fromDay,
        toDay,
        totalLossFils: rows.reduce((s, w) => s + w.lossFils, 0),
        entries: rows.slice(0, 500).map((w) => ({
          id: w.id,
          branchCode: w.branchCode,
          branchName: branchNameOf(w.branchCode, allBranches),
          itemName: w.itemName,
          quantityMilli: w.quantityMilli,
          unit: w.unit,
          reason: w.reason,
          lossFils: w.lossFils,
          wasteDate: w.wasteDate,
        })),
      };
    },
  }),

  addManagerWaste: defineAction({
    description:
      "Waste Log add in Owner/Manager OPERATIONS Waste Log and the Store Keeper dashboard: adds a waste entry — branch, item name, quantity, unit, reason, loss amount in fils and date. The loss counts once in that branch's Profit for the period of the date. Owner/Manager or Store Keeper only.",
    request: z.object({
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
      itemName: z.string().trim().min(1, "Write the waste item name.").max(80),
      quantityMilli: z.number().int().min(0).max(1000000000).default(0),
      unit: z.enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      reason: z.string().trim().max(200).default(""),
      lossFils: z.number().int().min(0).max(1000000000).default(0),
      wasteDate: dayKeySchema,
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), id: z.number() }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ ok: boolean; id: number }>(ctx, "addManagerWaste", args.clientRef);
      if (doneV283) return doneV283;
      const branch = await requireBranchCode(ctx, args.branchCode, "waste entry");
      const wasteDate = requireNotFutureDayKey(args.wasteDate, "waste");
      if (args.quantityMilli <= 0) {
        throw new Error(
          "Waste quantity must be more than 0. Write how much was wasted — nothing was saved.",
        );
      }
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.wasteLog)
        .values({
          branchCode: branch.code,
          itemName: args.itemName.trim(),
          quantityMilli: args.quantityMilli,
          unit: args.unit,
          reason: args.reason.trim(),
          lossFils: args.lossFils,
          wasteDate,
        })
        .returning({ id: schema.wasteLog.id });
      ctx.invalidateQueries();
const resultV283 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "addManagerWaste", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  deleteManagerWaste: defineAction({
    description:
      "Owner/Manager OPERATIONS Waste Log section: deletes a waste entry, so its loss stops counting in Profit. Manager only.",
    request: z.object({ clientRef: clientRefField, ...managerAuth, id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerWaste", args.clientRef);
      if (doneV285) return doneV285;
      const db = ctx.db<typeof schema>();
      await db.delete(schema.wasteLog).where(eq(schema.wasteLog.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerWaste", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  // ---- Daily Inventory: paper sheet, branch + Store Keeper + report ----
  getBranchDailyInventory: defineAction({
    description:
      "Branch Daily Inventory paper form (LOFTY DONUTS CAFE, branch and date filled by themselves, ITEMS NAME | QTY REQUIRED | REMAINING) for today: the branch's Stock items (the 71 paper items in every branch, quantity empty/0 until counted) with Opening (yesterday's closing by itself), Received today, REMAINING (closing) and QTY REQUIRED, Quantities are written as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre, 50 pcs) and show exactly as written; Used is Opening + Received - Remaining only when every quantity is a plain number, otherwise a dash. Cash In first and the worker PIN are required; items cannot be added at the branch — the manager adds them in Stock. A submitted sheet comes back as Inventory Sent with an Edit option for this branch.",
    request: z.object({
      ...branchAuth,
      pin: z.string().trim().max(12).default(""),
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      await requireCashIn(ctx, branch);
      if (!(await checkWorkerPin(ctx, branch, args.pin))) {
        throw new Error("Worker PIN is wrong. Daily Inventory did not open.");
      }
      return {
        sheet: await buildInventorySheet(
          ctx,
          branch,
          bahrainDayKey(new Date()),
        ),
      };
    },
  }),

  saveBranchDailyInventory: defineAction({
    description:
      "Branch Daily Inventory paper form save: Save Draft keeps Received / REMAINING / QTY REQUIRED counting safe during the day; Send Inventory (submit) locks today's sheet, sets every Stock quantity to the REMAINING count's leading number, and the form reaches the Store Keeper and Owner/Manager dashboards with branch and date, print/download in paper shape. After sending, the branch sees Inventory Sent with an Edit option: edit:true saves the same submitted form with changed quantities (same sheet, never a duplicate) and the Store Keeper and Owner/Manager bell gets one Daily Inventory edited notification per real change — a no-change save sends no notification. Cash In and the worker PIN are required server-side; a branch can only edit its own form.",
    request: z.object({
      ...branchAuth,
      pin: z.string().trim().max(12).default(""),
      mode: z.enum(["draft", "submit"]),
      // Edit of the already-sent form (owner order 2026-12-18):
      // same sheet updated, Store Keeper + Owner/Manager get
      // the edit notification. Only this branch, own form.
      edit: z.boolean().default(false),
      clientCreatedAt: clientCreatedAtField,
      lines: z.array(inventoryLineInputSchema).max(500),
      clientRef: clientRefField,
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const doneV283 = await storedClientRefResult<{ sheet: Awaited<ReturnType<typeof saveInventorySheet>> }>(ctx, "saveBranchDailyInventory", args.clientRef);
      if (doneV283) return doneV283;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (!(await checkWorkerPin(ctx, branch, args.pin))) {
        throw new Error(
          "Worker PIN is wrong. Daily Inventory was not saved.",
        );
      }
const resultV283 = {
        sheet: await saveInventorySheet(
          ctx,
          branch,
          bahrainDayKey(clientDate(args.clientCreatedAt)),
          args.lines,
          args.mode,
          "branch",
          false,
          Boolean(args.clientCreatedAt),
          args.edit,
        ),
      };
      await saveClientRefResult(ctx, "saveBranchDailyInventory", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  confirmBranchReceivedInventory: defineAction({
    description:
      "Branch Received Inventory (the second Daily Inventory option, separate from Send Inventory): the worker confirms stock that actually arrived from the store — item by item, received quantity written as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre). Items the branch asked for in QTY REQUIRED are shown first in the branch list to tick or write the received quantity. Confirming adds the quantity to this branch's Stock, joins today's sheet Received (a sent/locked sheet stays as sent; the arrival still saves and Stock updates), and the confirm reaches the Store Keeper and Owner/Manager as its own Received Inventory form with branch, date and time, print/download. Cash In and the worker PIN are required server-side.",
    request: z.object({
      ...branchAuth,
      pin: z.string().trim().max(12).default(""),
      items: z
        .array(
          z.object({
            stockItemId: z.number().int().positive(),
            receivedText: quantityTextSchema.min(1),
          }),
        )
        .min(1)
        .max(200),
      clientCreatedAt: clientCreatedAtField,
      clientRef: clientRefField,
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const doneV283 = await storedClientRefResult<{ sheet: Awaited<ReturnType<typeof buildInventorySheet>> }>(ctx, "confirmBranchReceivedInventory", args.clientRef);
      if (doneV283) return doneV283;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (!(await checkWorkerPin(ctx, branch, args.pin))) {
        throw new Error(
          "Worker PIN is wrong. Received Inventory was not confirmed.",
        );
      }
      await ensureInventoryCatalog(ctx);
      const stock = await branchStockItems(ctx, branch.code);
      const byId = new Map(stock.map((i) => [i.id, i]));
      // Merge a repeated item into one line ("2 box + 3 box").
      const merged = new Map<
        number,
        { item: StockRow; receivedText: string; receivedMilli: number }
      >();
      for (const input of args.items) {
        const item = byId.get(input.stockItemId);
        if (!item) {
          throw new Error(
            "One item in this Received Inventory is not in this branch's Stock. Refresh and try again.",
          );
        }
        const text = input.receivedText.trim();
        const milli = receivedMilliFromText(text);
        if (milli <= 0) {
          throw new Error(
            `Write received quantity more than 0 for ${item.name}, e.g. 2 box or 10 kg.`,
          );
        }
        const prev = merged.get(item.id);
        if (prev) {
          prev.receivedText = `${prev.receivedText} + ${text}`;
          prev.receivedMilli += milli;
        } else {
          merged.set(item.id, { item, receivedText: text, receivedMilli: milli });
        }
      }
      if (merged.size === 0) {
        throw new Error("Write received quantity for at least one item first.");
      }
      const receivedAt = clientDate(args.clientCreatedAt);
      const today = bahrainDayKey(receivedAt);
      await saveReceivedConfirm(ctx, branch, [...merged.values()], receivedAt);
      ctx.invalidateQueries();
const resultV283 = { sheet: await buildInventorySheet(ctx, branch, today) };
      await saveClientRefResult(ctx, "confirmBranchReceivedInventory", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  confirmBranchSentInventory: defineAction({
    description:
      "Branch confirms a Store Keeper Send Inventory arrived: in the branch Received Inventory, stock the store keeper sent (branch, date, time, items, quantity) shows as Sent from Store; one Confirm Received tap marks that send received, adds every quantity to this branch's Stock, joins today's sheet Received (a sent/locked sheet stays as sent) and saves the usual Received Inventory form the Store Keeper and Owner/Manager see. The same send can never be confirmed twice, so stock is never added double. Cash In and the worker PIN are required server-side.",
    request: z.object({
      clientRef: clientRefField,
      ...branchAuth,
      pin: z.string().trim().max(12).default(""),
      dispatchId: z.number().int().positive(),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ sheet: Awaited<ReturnType<typeof buildInventorySheet>> }>(ctx, "confirmBranchSentInventory", args.clientRef);
      if (doneV285) return doneV285;
      await requireCashInForEntry(ctx, branch, args.clientCreatedAt);
      if (!(await checkWorkerPin(ctx, branch, args.pin))) {
        throw new Error(
          "Worker PIN is wrong. Sent Inventory was not confirmed.",
        );
      }
      await ensureInventoryCatalog(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.sentInventory)
        .where(eq(schema.sentInventory.id, args.dispatchId))
        .limit(1);
      const dispatch = rows[0];
      if (!dispatch || dispatch.branchCode !== branch.code) {
        throw new Error(
          "This Sent Inventory is not for this branch. Refresh and try again.",
        );
      }
      if (dispatch.status === "received") {
        // Already confirmed = done, stock already in once. A
        // queued offline confirm syncing late clears as synced
        // (stock is never added twice either way).
        const resultV285 = {
          sheet: await buildInventorySheet(
            ctx,
            branch,
            bahrainDayKey(new Date()),
          ),
        };
        await saveClientRefResult(ctx, "confirmBranchSentInventory", args.clientRef, resultV285);
        return resultV285;
      }
      const sent = (await listSentInventory(ctx, { branchCode: branch.code }))
        .find((d) => d.id === dispatch.id);
      if (!sent || sent.items.length === 0) {
        throw new Error(
          "This Sent Inventory has no items. Ask the Store Keeper to send it again.",
        );
      }
      // Resolve each sent item to this branch's Stock row: the
      // catalog row for a paper item; a Store Stock item the
      // store keeper added himself (catalog 0) matches by name +
      // unit, or joins this branch's Stock as its own row.
      const stock = await branchStockItems(ctx, branch.code);
      const merged = new Map<
        number,
        { item: StockRow; receivedText: string; receivedMilli: number }
      >();
      for (const sentItem of sent.items) {
        let item =
          sentItem.catalogId > 0
            ? stock.find((i) => i.catalogId === sentItem.catalogId)
            : stock.find(
                (i) =>
                  i.name.trim().toLowerCase() ===
                    sentItem.itemName.trim().toLowerCase() &&
                  i.unit === sentItem.unit,
              );
        if (!item) {
          const inserted = await db
            .insert(schema.stockItems)
            .values({
              name: sentItem.itemName,
              branchCode: branch.code,
              quantityMilli: 0,
              unit: sentItem.unit,
              lowLimitMilli: 0,
              catalogId: sentItem.catalogId,
              sort: 999,
            })
            .returning();
          item = inserted[0];
          if (!item) {
            throw new Error(
              `${sentItem.itemName} could not be added to this branch's Stock. Try again.`,
            );
          }
          stock.push(item);
        }
        const prev = merged.get(item.id);
        if (prev) {
          prev.receivedText = `${prev.receivedText} + ${sentItem.quantityText}`;
          prev.receivedMilli += sentItem.quantityMilli;
        } else {
          merged.set(item.id, {
            item,
            receivedText: sentItem.quantityText,
            receivedMilli: sentItem.quantityMilli,
          });
        }
      }
      // Poora check v289 band: ek bheja hua samaan ek hi
      // dafa confirm hota hai. Do jagah se ek saath
      // Confirm dabay to samaan dukaan ki ginti mein ek
      // hi dafa badhta hai, do dafa kabhi nahi — pehle
      // wala confirm band kar deta hai, doosra wohi
      // haalat wapas le jaata hai.
      const claimed = await db
        .update(schema.sentInventory)
        .set({ status: "received", receivedAt: new Date() })
        .where(
          and(
            eq(schema.sentInventory.id, dispatch.id),
            eq(schema.sentInventory.status, "sent"),
          ),
        )
        .returning({ id: schema.sentInventory.id });
      if (claimed.length === 0) {
        const resultV289 = {
          sheet: await buildInventorySheet(
            ctx,
            branch,
            bahrainDayKey(new Date()),
          ),
        };
        await saveClientRefResult(ctx, "confirmBranchSentInventory", args.clientRef, resultV289);
        return resultV289;
      }
      await saveReceivedConfirm(
        ctx,
        branch,
        [...merged.values()],
        clientDate(args.clientCreatedAt),
      );
      ctx.invalidateQueries();
      const resultV285 = {
        sheet: await buildInventorySheet(
          ctx,
          branch,
          bahrainDayKey(new Date()),
        ),
      };
      await saveClientRefResult(ctx, "confirmBranchSentInventory", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  getStoreDailyInventory: defineAction({
    description:
      "Store Keeper Daily Inventory: today's paper sheet for the chosen branch — the same single sheet the branch worker counts, never a double sheet. Opening, Received, REMAINING, QTY REQUIRED and Used per item, with submitted/locked state. Store Keeper only (the manager uses the Daily Inventory report).",
    request: z.object({
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      return {
        sheet: await buildInventorySheet(
          ctx,
          branch,
          bahrainDayKey(new Date()),
        ),
      };
    },
  }),

  saveStoreDailyInventory: defineAction({
    description:
      "Store Keeper Daily Inventory save: count a branch's sheet and Save Draft, or Send Inventory (submit) to lock it and set Stock quantities to the REMAINING count — the same sheet the branch and Owner/Manager see. A sheet already sent by the branch stays locked until reopened. Store Keeper only.",
    request: z.object({
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
      mode: z.enum(["draft", "submit"]),
      clientCreatedAt: clientCreatedAtField,
      lines: z.array(inventoryLineInputSchema).max(500),
      clientRef: clientRefField,
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ sheet: Awaited<ReturnType<typeof saveInventorySheet>> }>(ctx, "saveStoreDailyInventory", args.clientRef);
      if (doneV284) return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      const resultV284 = {
        sheet: await saveInventorySheet(
          ctx,
          branch,
          bahrainDayKey(clientDate(args.clientCreatedAt)),
          args.lines,
          args.mode,
          "store",
          false,
          Boolean(args.clientCreatedAt),
        ),
      };
      await saveClientRefResult(ctx, "saveStoreDailyInventory", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  getDailyInventoryReport: defineAction({
    description:
      "Inventory Required forms for Owner/Manager OPERATIONS and Received Inventory forms for Owner/Manager and Accounts (view only; Accounts has no Inventory Required option — owner rule 2026-12-16, that option is branch-only, Owner/Manager report aside): for the chosen date, every branch's full paper sheet exactly as sent (print/download), its Received Inventory confirms with branch, date and time (print/download) — the same forms the Store Keeper sees. Sheet detail: every branch's paper sheet — item, Opening, Received, REMAINING, QTY REQUIRED, Used (most-used items first) — with a clear NOT SUBMITTED badge on branches that have not sent that day's inventory. Accounts can only view/print; editing and reopening stay manager (reopen also Store Keeper) server-side.",
    request: z.object({
      ...managerAuth,
      date: dayKeySchema,
      branchCode: z.string().trim().max(10).default(""),
    }),
    response: z.object({
      date: z.string(),
      isToday: z.boolean(),
      submittedCount: z.number(),
      notSubmittedCount: z.number(),
      branches: z.array(inventorySheetSchema),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const date = requireDayKey(args.date, "inventory");
      await ensureInventoryCatalog(ctx);
      const allBranches = await loadBranches(ctx);
      const chosen = args.branchCode
        ? allBranches.filter((b) => b.code === args.branchCode)
        : allBranches;
      if (args.branchCode && chosen.length === 0) {
        throw new Error("Choose a branch for this inventory report.");
      }
      const branches = await Promise.all(
        chosen.map(async (branch) => {
          const sheet = await buildInventorySheet(ctx, branch, date, true);
          // Most-used items first in the report; uncounted last.
          sheet.lines.sort(
            (a, b) => (b.usedMilli ?? -1) - (a.usedMilli ?? -1),
          );
          return sheet;
        }),
      );
      return {
        date,
        isToday: date === bahrainDayKey(new Date()),
        submittedCount: branches.filter((b) => b.status === "submitted")
          .length,
        notSubmittedCount: branches.filter((b) => b.status !== "submitted")
          .length,
        branches,
      };
    },
  }),

  getStoreInventoryForms: defineAction({
    description:
      "Store Keeper Received Inventory and Daily Inventory forms (no Inventory Required option for Store Keeper — owner rule 2026-12-16, that option is branch-only; branch forms show in Daily Inventory, with today's submitted-form count on the Received Inventory button and a 15-second refresh): for the chosen date, every branch's full paper form exactly as the branch sent it (LOFTY DONUTS CAFE, branch, date, ITEMS NAME | QTY REQUIRED | REMAINING, print/download), its Received Inventory confirms (what that branch received, date and time, print/download) and its still-unconfirmed Send Inventory sends — the same forms the Owner/Manager sees. Store Keeper only; the manager uses the Daily Inventory report.",
    request: z.object({
      ...managerAuth,
      date: dayKeySchema,
    }),
    response: z.object({
      date: z.string(),
      isToday: z.boolean(),
      submittedCount: z.number(),
      notSubmittedCount: z.number(),
      branches: z.array(inventorySheetSchema),
    }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const date = requireDayKey(args.date, "inventory");
      await ensureInventoryCatalog(ctx);
      const branches = await Promise.all(
        (await loadBranches(ctx)).map((branch) =>
          buildInventorySheet(ctx, branch, date, true),
        ),
      );
      return {
        date,
        isToday: date === bahrainDayKey(new Date()),
        submittedCount: branches.filter((b) => b.status === "submitted")
          .length,
        notSubmittedCount: branches.filter((b) => b.status !== "submitted")
          .length,
        branches,
      };
    },
  }),

  getStoreSentInventory: defineAction({
    description:
      "Send Inventory history: every send the store keeper saved to a branch on the chosen date — branch, date, exact time, items and quantity as written, and whether the branch has confirmed it received yet (Sent = waiting for the branch to confirm in its Received Inventory; Received = confirmed, with the confirm time). Newest first. Store Keeper sees his Sent History; Accounts and Owner/Manager also view it in their Send Inventory option with print/download so the accountant can see what was sent to each branch — view only, sending stays Store Keeper only.",
    request: z.object({
      ...managerAuth,
      date: dayKeySchema,
    }),
    response: z.object({
      date: z.string(),
      isToday: z.boolean(),
      sentCount: z.number(),
      receivedCount: z.number(),
      dispatches: z.array(sentInventorySchema),
    }),
    async handler(ctx, args) {
      await requireStoreOrFinance(ctx, args.token);
      const date = requireDayKey(args.date, "Send Inventory");
      const dispatches = await listSentInventory(ctx, { date });
      return {
        date,
        isToday: date === bahrainDayKey(new Date()),
        sentCount: dispatches.filter((d) => d.status === "sent").length,
        receivedCount: dispatches.filter((d) => d.status === "received")
          .length,
        dispatches,
      };
    },
  }),

  sendStoreInventory: defineAction({
    description:
      "Store Keeper Send Inventory save (separate Send Inventory option, owner rule 2026-12-17): the store keeper chooses a branch, adds the items and quantity he is sending today (quantity written as text with the full ABC + number keyboard, e.g. 10 kg, 2 box, 5 litre) and saves — branch, items, quantity and the exact date/time are stored in the Send Inventory history, the quantity comes OUT of Store Stock at once (a send bigger than the store quantity is refused, Store Stock never goes below zero; add stock in Store Stock first), and the send shows in that branch's Received Inventory as Sent from Store for the branch to confirm arrival. Store Keeper only.",
    request: z.object({
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
      items: z
        .array(
          z.object({
            storeStockItemId: z.number().int().positive(),
            quantityText: quantityTextSchema.min(1),
          }),
        )
        .min(1)
        .max(200),
      clientCreatedAt: clientCreatedAtField,
      clientRef: clientRefField,
    }),
    response: z.object({ dispatch: sentInventorySchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ dispatch: { id: number; branchCode: string; branchName: string; date: string; createdAt: string; status: "sent"; receivedAt: null; items: typeof items } }>(ctx, "sendStoreInventory", args.clientRef);
      if (doneV283) return doneV283;
      const branch = await requireBranchCode(
        ctx,
        args.branchCode,
        "Send Inventory",
      );
      if (!branch.active) {
        throw new Error(
          `Lofty ${branch.name} Branch is closed — choose an open branch for this Send Inventory. Nothing was sent.`,
        );
      }
      const storeRows = await ensureStoreStock(ctx);
      const byId = new Map(storeRows.map((r) => [r.id, r]));
      // Merge a repeated item into one line ("2 box + 3 box") and
      // check every quantity against Store Stock BEFORE anything
      // is written, so a refused send changes nothing.
      const merged = new Map<
        number,
        { row: StoreStockRow; quantityText: string; quantityMilli: number }
      >();
      for (const input of args.items) {
        const row = byId.get(input.storeStockItemId);
        if (!row) {
          throw new Error(
            "One item in this Send Inventory is not in Store Stock. Refresh and choose again. Nothing was sent.",
          );
        }
        const text = input.quantityText.trim();
        const milli = receivedMilliFromText(text);
        if (milli <= 0) {
          throw new Error(
            `Write quantity more than 0 for ${row.name}, e.g. 2 box or 10 kg. Nothing was sent.`,
          );
        }
        const prev = merged.get(row.id);
        if (prev) {
          prev.quantityText = `${prev.quantityText} + ${text}`;
          prev.quantityMilli += milli;
        } else {
          merged.set(row.id, { row, quantityText: text, quantityMilli: milli });
        }
      }
      if (merged.size === 0) {
        throw new Error(
          "Add at least one item with quantity first, then save Send Inventory.",
        );
      }
      for (const { row, quantityMilli } of merged.values()) {
        if (quantityMilli > row.quantityMilli) {
          throw new Error(
            `Store has only ${qtyMilliLabel(row.quantityMilli)} ${row.unit} of ${row.name} — ${qtyMilliLabel(quantityMilli)} ${row.unit} cannot be sent to Lofty ${branch.name} Branch. Add stock in Store Stock first (+ Add), then send. Nothing was sent.`,
          );
        }
      }
      const db = ctx.db<typeof schema>();
      // Poora check v289 band: godam se samaan pehle
      // ginti mein se nikalta hai, woh bhi band ke saath
      // (ginti bhejni wali se kam ho to kuch nahi
      // nikalta). Do jagah se ek saath bheja jaye to
      // godam ki ginti zero se neeche kabhi nahi jaati
      // aur ek hi samaan do dafa nahi nikalta. Beech
      // mein koi cheez ruk jaye to nikli hui ginti wapas
      // aa jati hai — aadha kaam kabhi nahi rehta.
      const taken: { id: number; quantityMilli: number }[] = [];
      const giveBack = async () => {
        for (const t of taken) {
          const back = await db
            .update(schema.storeStockItems)
            .set({
              quantityMilli: sql`quantity_milli + ${t.quantityMilli}`,
              updatedAt: new Date(),
            })
            .where(eq(schema.storeStockItems.id, t.id))
            .returning({
              quantityMilli: schema.storeStockItems.quantityMilli,
              unit: schema.storeStockItems.unit,
            });
          const backRow = back[0];
          if (backRow)
            await db
              .update(schema.storeStockItems)
              .set({
                quantityText: `${qtyMilliLabel(backRow.quantityMilli)} ${backRow.unit}`,
              })
              .where(eq(schema.storeStockItems.id, t.id));
        }
      };
      for (const { row, quantityMilli } of merged.values()) {
        const updated = await db
          .update(schema.storeStockItems)
          .set({
            quantityMilli: sql`quantity_milli - ${quantityMilli}`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(schema.storeStockItems.id, row.id),
              sql`quantity_milli >= ${quantityMilli}`,
            ),
          )
          .returning({ quantityMilli: schema.storeStockItems.quantityMilli });
        if (updated.length === 0) {
          await giveBack();
          throw new Error(
            `Store has only ${qtyMilliLabel(row.quantityMilli)} ${row.unit} of ${row.name} — ${qtyMilliLabel(quantityMilli)} ${row.unit} cannot be sent to Lofty ${branch.name} Branch. Add stock in Store Stock first (+ Add), then send. Nothing was sent.`,
          );
        }
        taken.push({ id: row.id, quantityMilli });
        const leftMilli = updated[0]?.quantityMilli ?? 0;
        await db
          .update(schema.storeStockItems)
          .set({ quantityText: `${qtyMilliLabel(leftMilli)} ${row.unit}` })
          .where(eq(schema.storeStockItems.id, row.id));
      }
      const items: SentInventory["items"] = [...merged.values()].map(
        ({ row, quantityText, quantityMilli }) => ({
          storeStockItemId: row.id,
          catalogId: row.catalogId,
          itemName: row.name,
          unit: row.unit,
          quantityMilli,
          quantityText,
        }),
      );
      let dispatchRow: typeof schema.sentInventory.$inferSelect | undefined;
      try {
        const inserted = await db
          .insert(schema.sentInventory)
          .values({
            branchCode: branch.code,
            sendDate: bahrainDayKey(clientDate(args.clientCreatedAt)),
            items: JSON.stringify(items),
            status: "sent",
            createdAt: clientDate(args.clientCreatedAt),
          })
          .returning();
        dispatchRow = inserted[0];
      } catch {
        await giveBack();
        throw new Error("Send Inventory could not be saved. Try again.");
      }
      if (!dispatchRow) {
        await giveBack();
        throw new Error("Send Inventory could not be saved. Try again.");
      }
      ctx.invalidateQueries();
const resultV283 = {
        dispatch: {
          id: dispatchRow.id,
          branchCode: branch.code,
          branchName: branch.name,
          // Poora check v286 band: jawab mein wohi tareekh
          // jo entry par save hui — bina internet purani
          // entry baad mein sync ho to aaj ki tareekh
          // jhooti nahi dikhti.
          date: dispatchRow.sendDate,
          createdAt: dispatchRow.createdAt.toISOString(),
          status: "sent" as const,
          receivedAt: null,
          items,
        },
      };
      await saveClientRefResult(ctx, "sendStoreInventory", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  getStoreStock: defineAction({
    description:
      "Store Stock: how much of each inventory item is lying in the central store — the same 71 paper items, quantity per item written as text with its unit (e.g. 10 kg, 2 box), LOW STOCK warning at or below the item's low limit and OUT OF STOCK at zero. Separate from every branch's Stock. Store Keeper and Owner/Manager (view only) — branch and Accounts logins cannot open it.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      items: z.array(storeStockItemSchema),
      lowCount: z.number(),
      outCount: z.number(),
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const items = (await ensureStoreStock(ctx)).map(storeStockItemOut);
      return {
        items,
        lowCount: items.filter((i) => i.low).length,
        outCount: items.filter((i) => i.out).length,
      };
    },
  }),

  adjustStoreStock: defineAction({
    description:
      "Store Stock quantity change, Store Keeper only (Owner/Manager views Store Stock, never edits): add when stock arrives in the store, subtract for a manual stock minus (never below zero; the daily branch send with branch/date/time record is the separate Send Inventory option, which also takes quantity out of Store Stock and shows to the branch in Received Inventory), or set the counted quantity and the item's low-stock limit. Quantity is written as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre) and shows exactly as written on a set; after add/subtract it shows the new total. This is central store stock only — a branch confirms what it received in its own Received Inventory, including Send Inventory sends waiting there as Sent from Store.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().positive(),
      mode: z.enum(["add", "subtract", "set"]),
      quantityText: quantityTextSchema.min(1),
      lowLimitText: quantityTextSchema.optional(),
      clientRef: clientRefField,
    }),
    response: z.object({ item: storeStockItemSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ item: ReturnType<typeof storeStockItemOut> }>(ctx, "adjustStoreStock", args.clientRef);
      if (doneV283) return doneV283;
      await ensureStoreStock(ctx);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.storeStockItems)
        .where(eq(schema.storeStockItems.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Store Stock item not found. Refresh and try again.");
      const text = args.quantityText.trim();
      const milli = receivedMilliFromText(text);
      if (args.mode !== "set" && milli <= 0) {
        throw new Error(
          `Write quantity more than 0 for ${row.name}, e.g. 2 box or 10 kg.`,
        );
      }
      const lowLimitMilli =
        args.lowLimitText === undefined
          ? row.lowLimitMilli
          : receivedMilliFromText(args.lowLimitText.trim());
      let quantityMilli = row.quantityMilli;
      let quantityText = row.quantityText;
      if (args.mode === "set") {
        quantityMilli = milli;
        quantityText = text;
        await db
          .update(schema.storeStockItems)
          .set({
            quantityMilli,
            quantityText,
            lowLimitMilli,
            updatedAt: new Date(),
          })
          .where(eq(schema.storeStockItems.id, row.id));
      } else {
        // Poora check v289 band: godam ki ginti database
        // ke andar badhti/ghat-ti hai — do jagah se ek
        // saath dabay to dono judte hain, ginti zero se
        // neeche kabhi nahi jaati.
        const updated = await db
          .update(schema.storeStockItems)
          .set({
            quantityMilli:
              args.mode === "add"
                ? sql`quantity_milli + ${milli}`
                : sql`quantity_milli - ${milli}`,
            lowLimitMilli,
            updatedAt: new Date(),
          })
          .where(
            args.mode === "add"
              ? eq(schema.storeStockItems.id, row.id)
              : and(
                  eq(schema.storeStockItems.id, row.id),
                  sql`quantity_milli >= ${milli}`,
                ),
          )
          .returning({ quantityMilli: schema.storeStockItems.quantityMilli });
        if (updated.length === 0) {
          throw new Error(
            `Store has only ${qtyMilliLabel(row.quantityMilli)} ${row.unit} of ${row.name} — that much cannot be sent. Check the Store Stock quantity first.`,
          );
        }
        quantityMilli = updated[0]?.quantityMilli ?? row.quantityMilli;
        quantityText = `${qtyMilliLabel(quantityMilli)} ${row.unit}`;
        await db
          .update(schema.storeStockItems)
          .set({ quantityText })
          .where(eq(schema.storeStockItems.id, row.id));
      }
      ctx.invalidateQueries();
const resultV283 = {
        item: storeStockItemOut({
          ...row,
          quantityMilli,
          quantityText,
          lowLimitMilli,
        }),
      };
      await saveClientRefResult(ctx, "adjustStoreStock", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  addStoreStockItem: defineAction({
    description:
      "Store Stock Add New Item, Store Keeper only: add a brand-new item to the central store stock with its name, unit (kg, pcs, box or litre), starting quantity written as text (e.g. 10 kg, 2 box; empty starts at 0) and low-stock limit (empty = no low warning). The new item joins the Store Stock list and search at once, and + Add / Sent to Branch / Edit work on it like every other item. A name already in Store Stock is refused so the same item never doubles — search and use the existing one.",
    request: z.object({
      ...managerAuth,
      name: z.string().trim().min(1).max(80),
      unit: z.enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      quantityText: quantityTextSchema.default(""),
      lowLimitText: quantityTextSchema.default(""),
      clientRef: clientRefField,
    }),
    response: z.object({ item: storeStockItemSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ item: ReturnType<typeof storeStockItemOut> }>(ctx, "addStoreStockItem", args.clientRef);
      if (doneV283) return doneV283;
      const rows = await ensureStoreStock(ctx);
      const name = args.name.trim().replace(/\s+/g, " ");
      const existing = rows.find(
        (r) => r.name.trim().replace(/\s+/g, " ").toLowerCase() === name.toLowerCase(),
      );
      if (existing) {
        throw new Error(
          `${existing.name} is already in Store Stock — search it above and use + Add on that item. A new item was not added.`,
        );
      }
      const quantityWritten = args.quantityText.trim();
      if (quantityWritten && leadingQuantityMilli(quantityWritten) === null) {
        throw new Error(
          `Write quantity as a number for ${name}, e.g. 10 ${args.unit} — or leave it empty to start at 0.`,
        );
      }
      const lowWritten = args.lowLimitText.trim();
      if (lowWritten && leadingQuantityMilli(lowWritten) === null) {
        throw new Error(
          `Write the low-stock limit as a number for ${name}, e.g. 5 ${args.unit} — or leave it empty for no low warning.`,
        );
      }
      const quantityMilli = receivedMilliFromText(quantityWritten);
      const quantityText = !quantityWritten
        ? ""
        : pureQuantityMilli(quantityWritten) !== null
          ? `${qtyMilliLabel(quantityMilli)} ${args.unit}`
          : quantityWritten;
      const lowLimitMilli = receivedMilliFromText(lowWritten);
      const sort = rows.reduce((max, r) => Math.max(max, r.sort), 0) + 1;
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.storeStockItems)
        .values({
          catalogId: 0,
          name,
          unit: args.unit,
          quantityMilli,
          quantityText,
          lowLimitMilli,
          sort,
        })
        .returning();
      const row = inserted[0];
      if (!row) throw new Error("New item could not be saved. Try again.");
      ctx.invalidateQueries();
const resultV283 = { item: storeStockItemOut(row) };
      await saveClientRefResult(ctx, "addStoreStockItem", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  getPurchaseRequests: defineAction({
    description:
      "Purchase Required list: stock that has to be bought for the central store — item, quantity written as text with its unit (e.g. 10 kg, 2 box), supplier name and status Pending / Ordered / Received, pending first. Store Keeper and Owner/Manager; branch and Accounts logins cannot open it.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      requests: z.array(purchaseRequestSchema),
      pendingCount: z.number(),
      orderedCount: z.number(),
    }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.purchaseRequests)
        .orderBy(desc(schema.purchaseRequests.id));
      const rank = { pending: 0, ordered: 1, received: 2 } as const;
      rows.sort((a, b) => rank[a.status] - rank[b.status] || b.id - a.id);
      return {
        requests: rows.map(purchaseRequestOut),
        pendingCount: rows.filter((r) => r.status === "pending").length,
        orderedCount: rows.filter((r) => r.status === "ordered").length,
      };
    },
  }),

  addPurchaseRequest: defineAction({
    description:
      "Purchase Required add, Store Keeper only: stock to buy for the central store — a catalog item or a written new item name, quantity as text with the full ABC + number keyboard (e.g. 10 kg, 2 box, 5 litre) and supplier name. It starts Pending; Owner/Manager sees it and can change its status.",
    request: z.object({
      ...managerAuth,
      catalogId: z.number().int().min(0).default(0),
      itemName: z.string().trim().max(80).default(""),
      unit: z.enum(["pcs", "kg", "litre", "box"]).default("pcs"),
      quantityText: quantityTextSchema.min(1),
      supplierName: z.string().trim().max(80).default(""),
      clientRef: clientRefField,
    }),
    response: z.object({ request: purchaseRequestSchema }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ request: ReturnType<typeof purchaseRequestOut> }>(ctx, "addPurchaseRequest", args.clientRef);
      if (doneV283) return doneV283;
      await ensureInventoryCatalog(ctx);
      const db = ctx.db<typeof schema>();
      let catalogId = 0;
      let itemName = args.itemName.trim();
      let unit = args.unit;
      if (args.catalogId > 0) {
        const rows = await db
          .select()
          .from(schema.inventoryCatalog)
          .where(eq(schema.inventoryCatalog.id, args.catalogId))
          .limit(1);
        const item = rows[0];
        if (!item) {
          throw new Error("That item is not in the inventory list. Refresh and choose again.");
        }
        catalogId = item.id;
        itemName = item.name;
        unit = item.unit;
      }
      if (!itemName) {
        throw new Error("Choose an item or write the new item name first.");
      }
      const quantityText = args.quantityText.trim();
      const quantityMilli = receivedMilliFromText(quantityText);
      if (quantityMilli <= 0) {
        throw new Error(
          `Write quantity more than 0 for ${itemName}, e.g. 2 box or 10 kg.`,
        );
      }
      const inserted = await db
        .insert(schema.purchaseRequests)
        .values({
          catalogId,
          itemName,
          unit,
          quantityText,
          quantityMilli,
          supplierName: args.supplierName.trim(),
          status: "pending",
        })
        .returning();
      const row = inserted[0];
      if (!row) throw new Error("Purchase Required could not be saved. Try again.");
      ctx.invalidateQueries();
const resultV283 = { request: purchaseRequestOut(row) };
      await saveClientRefResult(ctx, "addPurchaseRequest", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  setPurchaseStatus: defineAction({
    description:
      "Purchase Required status change — Store Keeper or Owner/Manager (approve/order): Pending -> Ordered -> Received. Marking Received adds the quantity to Store Stock by itself (a written new item joins Store Stock as its own row) and Received is final, so stock is never added twice.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().positive(),
      status: z.enum(["pending", "ordered", "received"]),
      clientRef: clientRefField,
    }),
    response: z.object({ request: purchaseRequestSchema }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ request: ReturnType<typeof purchaseRequestOut> }>(ctx, "setPurchaseStatus", args.clientRef);
      if (doneV284) return doneV284;
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.purchaseRequests)
        .where(eq(schema.purchaseRequests.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Purchase Required item not found. Refresh and try again.");
      if (row.status === "received") {
        // Poora check v283 band: Received aakhri hai aur
        // samaan ek hi dafa badha hai. Wohi kaam kataar se
        // dobara aaye (jawab phone tak na pohanchay ho) to
        // galti par entry hamesha pending nahi atkegi —
        // wahi Received jawab wapas jaata hai, samaan
        // doosri dafa kabhi nahi badhta, status peeche
        // kabhi nahi jaata.
        const resultV284 = { request: purchaseRequestOut(row) };
        await saveClientRefResult(ctx, "setPurchaseStatus", args.clientRef, resultV284);
        return resultV284;
      }
      if (args.status === "received") {
        // Poora check v289 band: Received ek hi dafa hota
        // hai. Do jagah se ek saath Received dabay to
        // samaan godam ki ginti mein ek hi dafa badhta
        // hai — pehle wala band kar deta hai, doosra wohi
        // Received jawab wapas le jaata hai.
        const claimed = await db
          .update(schema.purchaseRequests)
          .set({ status: "received", receivedAt: new Date(), updatedAt: new Date() })
          .where(
            and(
              eq(schema.purchaseRequests.id, row.id),
              ne(schema.purchaseRequests.status, "received"),
            ),
          )
          .returning({ id: schema.purchaseRequests.id });
        if (claimed.length === 0) {
          const fresh = await db
            .select()
            .from(schema.purchaseRequests)
            .where(eq(schema.purchaseRequests.id, row.id))
            .limit(1);
          const resultV289 = {
            request: purchaseRequestOut(fresh[0] ?? { ...row, status: "received" as const }),
          };
          await saveClientRefResult(ctx, "setPurchaseStatus", args.clientRef, resultV289);
          return resultV289;
        }
        // Quantity joins Store Stock by itself.
        const storeRows = await ensureStoreStock(ctx);
        const existing =
          row.catalogId > 0
            ? storeRows.find((r) => r.catalogId === row.catalogId)
            : storeRows.find(
                (r) =>
                  r.catalogId === 0 &&
                  r.name.trim().toLowerCase() ===
                    row.itemName.trim().toLowerCase() &&
                  r.unit === row.unit,
              );
        if (existing) {
          const updated = await db
            .update(schema.storeStockItems)
            .set({
              quantityMilli: sql`quantity_milli + ${row.quantityMilli}`,
              updatedAt: new Date(),
            })
            .where(eq(schema.storeStockItems.id, existing.id))
            .returning({
              quantityMilli: schema.storeStockItems.quantityMilli,
            });
          const quantityMilli =
            updated[0]?.quantityMilli ??
            existing.quantityMilli + row.quantityMilli;
          await db
            .update(schema.storeStockItems)
            .set({
              quantityText: `${qtyMilliLabel(quantityMilli)} ${existing.unit}`,
            })
            .where(eq(schema.storeStockItems.id, existing.id));
        } else {
          await db.insert(schema.storeStockItems).values({
            catalogId: row.catalogId,
            name: row.itemName,
            unit: row.unit,
            quantityMilli: row.quantityMilli,
            quantityText: row.quantityText,
            lowLimitMilli: 0,
            sort: 999,
          });
        }
      }
      await db
        .update(schema.purchaseRequests)
        .set({
          status: args.status,
          receivedAt: args.status === "received" ? new Date() : row.receivedAt,
          updatedAt: new Date(),
        })
        .where(eq(schema.purchaseRequests.id, row.id));
      ctx.invalidateQueries();
      const resultV284 = {
        request: purchaseRequestOut({
          ...row,
          status: args.status,
          receivedAt:
            args.status === "received" ? new Date() : row.receivedAt,
        }),
      };
      await saveClientRefResult(ctx, "setPurchaseStatus", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  deletePurchaseRequest: defineAction({
    description:
      "Purchase Required delete, Store Keeper only: removes a Pending or Ordered purchase line added by mistake. A Received line cannot be deleted because its quantity is already in Store Stock.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().positive(),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireStore(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean }>(ctx, "deletePurchaseRequest", args.clientRef);
      if (doneV284) return doneV284;
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.purchaseRequests)
        .where(eq(schema.purchaseRequests.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Purchase Required item not found. Refresh and try again.");
      if (row.status === "received") {
        throw new Error(
          `${row.itemName} is already Received — it cannot be deleted.`,
        );
      }
      await db
        .delete(schema.purchaseRequests)
        .where(eq(schema.purchaseRequests.id, row.id));
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "deletePurchaseRequest", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  saveManagerDailyInventory: defineAction({
    description:
      "Owner/Manager Daily Inventory edit: the manager corrects a branch sheet for a date (Opening, Received, REMAINING, QTY REQUIRED) and saves it as draft or sends it (submit, Stock quantities set to REMAINING). A submitted sheet must be reopened first. Manager only — Accounts view-only and Store Keeper use their own sheet actions.",
    request: z.object({
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
      date: dayKeySchema,
      mode: z.enum(["draft", "submit"]),
      lines: z.array(inventoryLineInputSchema).max(500),
      clientRef: clientRefField,
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ sheet: Awaited<ReturnType<typeof saveInventorySheet>> }>(ctx, "saveManagerDailyInventory", args.clientRef);
      if (doneV284) return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      const date = requireNotFutureDayKey(args.date, "inventory");
      const resultV284 = {
        sheet: await saveInventorySheet(
          ctx,
          branch,
          date,
          args.lines,
          args.mode,
          "manager",
          true,
        ),
      };
      await saveClientRefResult(ctx, "saveManagerDailyInventory", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  reopenDailyInventory: defineAction({
    description:
      "Reopens a sent Daily Inventory sheet so the branch worker or Store Keeper can count and send it again that day. Owner/Manager or Store Keeper only — Accounts and branch logins cannot reopen.",
    request: z.object({
      ...managerAuth,
      branchCode: z.string().trim().min(1).max(10),
      date: dayKeySchema,
      clientRef: clientRefField,
    }),
    response: z.object({ sheet: inventorySheetSchema }),
    async handler(ctx, args) {
      await requireStoreOrManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ sheet: Awaited<ReturnType<typeof buildInventorySheet>> }>(ctx, "reopenDailyInventory", args.clientRef);
      if (doneV284) return doneV284;
      const branch = await requireBranchCode(ctx, args.branchCode, "inventory sheet");
      const date = requireDayKey(args.date, "inventory");
      const sheet = await findInventorySheet(ctx, branch.code, date);
      if (!sheet) {
        throw new Error("No Daily Inventory sheet for this branch and date yet.");
      }
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.dailyInventorySheets)
        .set({
          status: "draft",
          submittedBy: "",
          submittedAt: null,
          editedAt: null,
          editCount: 0,
          updatedAt: new Date(),
        })
        .where(eq(schema.dailyInventorySheets.id, sheet.id));
      ctx.invalidateQueries();
      const resultV284 = { sheet: await buildInventorySheet(ctx, branch, date) };
      await saveClientRefResult(ctx, "reopenDailyInventory", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  // ---- Manager FINANCE: Expenses (own option, same data as Profit) ----
  getManagerExpensesReport: defineAction({
    description:
      "Owner/Manager and Accounts FINANCE Expenses section (finance only, never in a branch login): expenses for Today, the Last 7 Days, the Last 30 Days or This Month — manager-added expenses (rent, salary, supplier) plus branch Cash Out Entry amounts, total expenses and branch-wise totals for all branches. Expenses are their own separate option and are NOT part of Profit & Loss / Loss (owner rule 2026-12-17).",
    request: z.object({
      ...managerAuth,
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      totalManagerExpenseFils: z.number(),
      totalCashOutEntryFils: z.number(),
      totalExpensesFils: z.number(),
      branches: z.array(
        z.object({
          code: z.string(),
          name: z.string(),
          managerExpenseFils: z.number(),
          cashOutEntryFils: z.number(),
          totalFils: z.number(),
          count: z.number(),
        }),
      ),
      expenses: z.array(
        z.object({
          id: z.number(),
          branchCode: z.string(),
          branchName: z.string(),
          name: z.string(),
          amountFils: z.number(),
          expenseDate: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const { fromDay, toDay } = periodRange(args.period);
      const inPeriod = (key: string) => key >= fromDay && key <= toDay;
      const db = ctx.db<typeof schema>();
      const expenseRows = (
        await db
          .select()
          .from(schema.managerExpenses)
          .orderBy(desc(schema.managerExpenses.id))
      ).filter((e) => inPeriod(e.expenseDate));
      const cashOutEntries = (await db.select().from(schema.cashMovements)).filter(
        (m) => m.kind === "out" && inPeriod(bahrainDayKey(m.createdAt)),
      );
      const branches = (await loadBranches(ctx)).map((branch) => {
        const mine = expenseRows.filter((e) => e.branchCode === branch.code);
        const managerExpenseFils = mine.reduce((s, e) => s + e.amountFils, 0);
        const cashOutEntryFils = cashOutEntries
          .filter((m) => m.branchCode === branch.code)
          .reduce((s, m) => s + m.amountFils, 0);
        return {
          code: branch.code,
          name: branch.name,
          managerExpenseFils,
          cashOutEntryFils,
          totalFils: managerExpenseFils + cashOutEntryFils,
          count: mine.length,
        };
      });
      const sum = (pick: (b: (typeof branches)[number]) => number) =>
        branches.reduce((s, b) => s + pick(b), 0);
      return {
        period: args.period,
        fromDay,
        toDay,
        totalManagerExpenseFils: sum((b) => b.managerExpenseFils),
        totalCashOutEntryFils: sum((b) => b.cashOutEntryFils),
        totalExpensesFils: sum((b) => b.totalFils),
        branches,
        expenses: expenseRows.slice(0, 500).map((e) => ({
          id: e.id,
          branchCode: e.branchCode,
          branchName: branchNameOf(e.branchCode, allBranches),
          name: e.name,
          amountFils: e.amountFils,
          expenseDate: e.expenseDate,
        })),
      };
    },
  }),

  // ---- Manager FINANCE: Refunds ----
  checkManagerRefundBill: defineAction({
    description:
      "Owner/Manager FINANCE Refunds section: checks a bill number (plain number like 500001, or invoice like LD-RIF-500001) before a refund is added — if the bill is found it returns the bill amount, branch, payment and date, any earlier refunds already on that bill (duplicate warning), how much is already refunded and how much can still be refunded. Manager only.",
    request: z.object({
      ...managerAuth,
      billQuery: z.string().trim().min(1, "Write the bill number.").max(40),
    }),
    response: z.object({
      found: z.boolean(),
      bill: z
        .object({
          id: z.number(),
          billNo: z.number(),
          branchCode: z.string(),
          branchName: z.string(),
          totalFils: z.number(),
          status: z.string(),
          payment: z.string(),
          orderType: z.string(),
          billDate: z.string(),
        })
        .nullable(),
      existingRefunds: z.array(
        z.object({
          id: z.number(),
          amountFils: z.number(),
          status: z.enum(["pending", "approved", "paid"]),
          refundDate: z.string(),
          reason: z.string(),
        }),
      ),
      refundedTotalFils: z.number(),
      remainingFils: z.number(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const raw = args.billQuery.trim().toUpperCase();
      // Poora check v289 band: dukaan ka code hindsay wala
      // bhi ho sakta hai (maslan RIF2) — bill dhoondhte
      // waqt woh bhi pakda jata hai.
      const codeMatch = raw.match(/LD-([A-Z]{3}\d*)-/);
      const digits = raw.match(/\d+/g);
      const billNo = digits ? Number(digits[digits.length - 1]) : 0;
      const empty = {
        found: false,
        bill: null,
        existingRefunds: [],
        refundedTotalFils: 0,
        remainingFils: 0,
      };
      if (!billNo) return empty;
      const db = ctx.db<typeof schema>();
      const rows = (await db.select().from(schema.bills)).filter(
        (r) =>
          r.billNo === billNo &&
          (!codeMatch || r.branchCode === codeMatch[1]),
      );
      // A paid bill is the refundable one; otherwise show what was
      // found so the manager sees why it cannot be refunded.
      const bill =
        rows.find((r) => r.status === "paid") ?? rows[0] ?? null;
      if (!bill) return empty;
      const existing = (await db.select().from(schema.refunds))
        .filter((r) => r.billId === bill.id)
        .sort((a, b) => b.id - a.id);
      const refundedTotalFils = existing.reduce(
        (s, r) => s + r.amountFils,
        0,
      );
      return {
        found: true,
        bill: {
          id: bill.id,
          billNo: bill.billNo,
          branchCode: bill.branchCode,
          branchName: branchNameOf(bill.branchCode, allBranches),
          totalFils: bill.totalFils,
          status: bill.status,
          payment: bill.payment,
          orderType: bill.orderType,
          billDate: bahrainDayKey(bill.closedAt ?? bill.createdAt),
        },
        existingRefunds: existing.map((r) => ({
          id: r.id,
          amountFils: r.amountFils,
          status: r.status,
          refundDate: r.refundDate,
          reason: r.reason,
        })),
        refundedTotalFils,
        remainingFils: Math.max(0, bill.totalFils - refundedTotalFils),
      };
    },
  }),

  addManagerRefund: defineAction({
    description:
      "Owner/Manager FINANCE Refunds section: adds a refund against a checked paid bill — amount in fils, reason, date and status (pending/approved/paid). The refund can never pass the bill total counting earlier refunds on the same bill. Only paid refunds count in Profit, once. Manager only.",
    request: z.object({
      ...managerAuth,
      billId: z.number().int().positive(),
      amountFils: z.number().int().positive().max(1000000000),
      reason: z.string().trim().min(1, "Write the refund reason.").max(200),
      refundDate: dayKeySchema,
      status: z.enum(["pending", "approved", "paid"]).default("pending"),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean(), id: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ ok: boolean; id: number }>(ctx, "addManagerRefund", args.clientRef);
      if (doneV283) return doneV283;
      const refundDate = requireNotFutureDayKey(args.refundDate, "refund");
      const db = ctx.db<typeof schema>();
      const billRows = await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.id, args.billId))
        .limit(1);
      const bill = billRows[0];
      if (!bill) throw new Error("Bill not found. Check the bill number again.");
      if (bill.status !== "paid") {
        throw new Error(
          `This bill is ${bill.status.toUpperCase()}, not PAID — refund can only be added on a paid bill.`,
        );
      }
      // Poora check v289 band: wapas paisay ki tareekh
      // bill se pehle ki nahi hoti — pehle aisi entry
      // ban jati thi aur hisaab ghalat din mein padta tha.
      if (refundDate < bahrainDayKey(bill.closedAt ?? bill.createdAt)) {
        throw new Error(
          "Refund date is before this bill's date. Pick the real refund date — nothing was saved.",
        );
      }
      const existing = (await db.select().from(schema.refunds)).filter(
        (r) => r.billId === bill.id,
      );
      const already = existing.reduce((s, r) => s + r.amountFils, 0);
      if (already + args.amountFils > bill.totalFils) {
        throw new Error(
          already > 0
            ? "Refund is more than the bill. Earlier refunds on this bill already cover part of it — refund only the remaining amount or less."
            : "Refund amount is more than the bill total. Refund cannot pass the bill amount.",
        );
      }
      const inserted = await db
        .insert(schema.refunds)
        .values({
          billId: bill.id,
          billNo: bill.billNo,
          branchCode: bill.branchCode,
          amountFils: args.amountFils,
          reason: args.reason.trim(),
          status: args.status,
          refundDate,
          paidDate:
            args.status === "paid" ? bahrainDayKey(new Date()) : "",
        })
        .returning({ id: schema.refunds.id });
      await logSecurityEvent(ctx, {
        kind: "refund_added",
        role: "manager",
        branchCode: bill.branchCode,
        title: "Refund added",
        detail: `Bill ${bill.billNo} · BD ${(args.amountFils / 1000).toFixed(3)} · Status: ${args.status} · Reason: ${args.reason.trim()}`,
      });
      ctx.invalidateQueries();
const resultV283 = { ok: true, id: inserted[0]?.id ?? 0 };
      await saveClientRefResult(ctx, "addManagerRefund", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  listManagerRefunds: defineAction({
    description:
      "Owner/Manager and Accounts FINANCE Refunds section (finance only, never in a branch login): refunds for Today, the Last 7 Days, the Last 30 Days or This Month by refund date — bill number, branch, amount, reason, status — with the period total refunds and the paid refunds total apart (pending and approved apart too).",
    request: z.object({
      ...managerAuth,
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      totalRefundsFils: z.number(),
      paidRefundsFils: z.number(),
      pendingRefundsFils: z.number(),
      approvedRefundsFils: z.number(),
      refunds: z.array(
        z.object({
          id: z.number(),
          billId: z.number(),
          billNo: z.number(),
          branchCode: z.string(),
          branchName: z.string(),
          amountFils: z.number(),
          reason: z.string(),
          status: z.enum(["pending", "approved", "paid"]),
          refundDate: z.string(),
          paidDate: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const allBranches = await loadBranches(ctx);
      const { fromDay, toDay } = periodRange(args.period);
      const db = ctx.db<typeof schema>();
      const rows = (await db.select().from(schema.refunds))
        .filter((r) => r.refundDate >= fromDay && r.refundDate <= toDay)
        .sort((a, b) =>
          a.refundDate === b.refundDate
            ? b.id - a.id
            : a.refundDate < b.refundDate
              ? 1
              : -1,
        );
      const sumStatus = (status: string) =>
        rows
          .filter((r) => r.status === status)
          .reduce((s, r) => s + r.amountFils, 0);
      return {
        period: args.period,
        fromDay,
        toDay,
        totalRefundsFils: rows.reduce((s, r) => s + r.amountFils, 0),
        paidRefundsFils: sumStatus("paid"),
        pendingRefundsFils: sumStatus("pending"),
        approvedRefundsFils: sumStatus("approved"),
        refunds: rows.slice(0, 500).map((r) => ({
          id: r.id,
          billId: r.billId,
          billNo: r.billNo,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, allBranches),
          amountFils: r.amountFils,
          reason: r.reason,
          status: r.status,
          refundDate: r.refundDate,
          paidDate: r.paidDate,
        })),
      };
    },
  }),

  setManagerRefundStatus: defineAction({
    description:
      "Owner/Manager and Accounts FINANCE Refunds section: the manager or Accounts changes a refund status — Pending, Approved or Paid. Marking Paid stamps today's Bahrain date and the refund then counts once in Profit; moving it back from Paid removes it from Profit. Finance only — adding and deleting refunds stays manager-only.",
    request: z.object({
      ...managerAuth,
      id: z.number().int().positive(),
      status: z.enum(["pending", "approved", "paid"]),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean }>(ctx, "setManagerRefundStatus", args.clientRef);
      if (doneV284) return doneV284;
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.refunds)
        .where(eq(schema.refunds.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Refund not found.");
      await db
        .update(schema.refunds)
        .set({
          status: args.status,
          paidDate:
            args.status === "paid"
              ? row.paidDate || bahrainDayKey(new Date())
              : "",
          updatedAt: new Date(),
        })
        .where(eq(schema.refunds.id, args.id));
      await logSecurityEvent(ctx, {
        kind: "refund_status",
        role: (await isManagerToken(ctx, args.token))
          ? "manager"
          : "accounts",
        branchCode: row.branchCode,
        title: "Refund status changed",
        detail: `Bill ${row.billNo} · BD ${(row.amountFils / 1000).toFixed(3)} · ${row.status} → ${args.status}`,
      });
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "setManagerRefundStatus", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  deleteManagerRefund: defineAction({
    description:
      "Owner/Manager FINANCE Refunds section: deletes a refund entry (for example added by mistake), so it stops counting anywhere. Manager only.",
    request: z.object({ clientRef: clientRefField, ...managerAuth, id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerRefund", args.clientRef);
      if (doneV285) return doneV285;
      const db = ctx.db<typeof schema>();
      await db.delete(schema.refunds).where(eq(schema.refunds.id, args.id));
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerRefund", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  getManagerPaymentsReport: defineAction({
    description:
      "Owner/Manager and Accounts dashboard Payments section (finance only, never in a branch login): payment received per payment way — the Manager's Payment Methods list (Cash, Card, BenefitPay, Apple Pay, Talabat, Jahez, Keeta and any new method the manager added; On Account and Other are deleted from punching, old bills punched with them still report here) — for Today, the Last 7 Days, the Last 30 Days or This Month (Bahrain time), with total received, each way's amount, bills count and percentage, plus every branch's own payment breakdown. Only ways money was actually received by are listed; zero ways never show. A bill paid two ways counts each part under its own way (half Cash, half Card). Void, cancelled and running orders never count. Any old On Account pending amount is reported apart.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      period: z.enum(["today", "last7", "last30", "month"]).default("today"),
    }),
    response: z.object({
      generatedAt: z.string(),
      period: z.enum(["today", "last7", "last30", "month"]),
      fromDay: z.string(),
      toDay: z.string(),
      totalReceivedFils: z.number(),
      totalBills: z.number(),
      // On Account money still to collect in the period (0 = none,
      // the screen hides the pending card then).
      onAccountPendingFils: z.number(),
      onAccountBills: z.number(),
      methods: z.array(
        z.object({
          payment: z.string(),
          amountFils: z.number(),
          bills: z.number(),
          pct: z.number(),
        }),
      ),
      branches: z.array(
        z.object({
          name: z.string(),
          code: z.string(),
          totalFils: z.number(),
          bills: z.number(),
          methods: z.array(
            z.object({
              payment: z.string(),
              amountFils: z.number(),
              bills: z.number(),
              pct: z.number(),
            }),
          ),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const todayKey = bahrainDayKey(new Date());
      const fromDay =
        args.period === "today"
          ? todayKey
          : args.period === "last7"
            ? bahrainDayKey(bahrainDayStart(6))
            : args.period === "last30"
              ? bahrainDayKey(bahrainDayStart(29))
              : `${todayKey.slice(0, 7)}-01`;
      const rows = await db.select().from(schema.bills);
      // Only paid bills are payment received; a bill belongs to
      // the day it was settled (same day rule as VAT / Profit).
      // Void bills never count.
      const paid = rows.filter((r) => {
        if (r.status !== "paid") return false;
        const key = bahrainDayKey(r.closedAt ?? r.createdAt);
        return key >= fromDay && key <= todayKey;
      });
      // The owner's order on the Payments screen; a payment way
      // outside this list still gets its own row at the end.
      const ORDER = [
        "Cash",
        "Card",
        "BenefitPay",
        "Apple Pay",
        "Talabat",
        "Jahez",
        "Keeta",
        "On Account",
        "Other",
      ];
      const summarise = (bills: BillRow[]) => {
        const map = new Map<string, { amountFils: number; bills: number }>();
        for (const r of bills) {
          // Each split part counts under its own way; the bills
          // count is bills that used the way (a half-Cash half-Card
          // bill counts once under Cash and once under Card).
          const seen = new Set<string>();
          for (const part of billSplits(r)) {
            const cur = map.get(part.payment) ?? { amountFils: 0, bills: 0 };
            cur.amountFils += part.amountFils;
            if (!seen.has(part.payment)) {
              cur.bills += 1;
              seen.add(part.payment);
            }
            map.set(part.payment, cur);
          }
        }
        const totalFils = bills.reduce((s, r) => s + r.totalFils, 0);
        const methods = [...map.entries()]
          .filter(([, v]) => v.amountFils > 0)
          .sort((a, b) => {
            const ia = ORDER.indexOf(a[0]);
            const ib = ORDER.indexOf(b[0]);
            return (ia === -1 ? ORDER.length : ia) - (ib === -1 ? ORDER.length : ib);
          })
          .map(([payment, v]) => ({
            payment,
            amountFils: v.amountFils,
            bills: v.bills,
            pct:
              totalFils > 0
                ? Math.round((v.amountFils / totalFils) * 1000) / 10
                : 0,
          }));
        return { totalFils, methods };
      };
      const all = summarise(paid);
      const onAccount = all.methods.find((m) => m.payment === "On Account");
      return {
        generatedAt: new Date().toISOString(),
        period: args.period,
        fromDay,
        toDay: todayKey,
        totalReceivedFils: all.totalFils,
        totalBills: paid.length,
        onAccountPendingFils: onAccount?.amountFils ?? 0,
        onAccountBills: onAccount?.bills ?? 0,
        methods: all.methods,
        branches: (await loadBranches(ctx)).map((branch) => {
          const mine = paid.filter((r) => r.branchCode === branch.code);
          const s = summarise(mine);
          return {
            name: branch.name,
            code: branch.code,
            totalFils: s.totalFils,
            bills: mine.length,
            methods: s.methods,
          };
        }),
      };
    },
  }),

  listManagerBills: defineAction({
    description:
      "Owner/Manager and Accounts dashboard bills: every bill and order across all branches (or one branch), paid, void, running (open) and cancelled, with a date filter — Today, Last 7 Days, Last 30 Days, This Month or All Days — full item lines and the void/cancel reason, so the manager or Accounts can open, print and download any bill. Bills stay saved for the full month and beyond; the date changing never makes them disappear (owner rule 2026-12-17). Search matches bill number, invoice number, order type or payment way.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      // "" = all branches.
      branchCode: z.string().trim().max(10).default(""),
      status: z
        .enum(["all", "paid", "void", "open", "cancelled"])
        .default("all"),
      scope: z
        .enum(["today", "last7", "last30", "month", "yearly", "day", "all"])
        .default("last30"),
      // Calendar day (scope "day"): the one picked Bahrain date.
      date: dayKeySchema.optional(),
      search: z.string().trim().max(60).default(""),
      limit: z.number().int().positive().max(300).default(150),
    }),
    response: z.object({
      bills: z.array(
        z.object({ ...billSchema.shape, branchName: z.string() }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const effectiveAt = (r: BillRow) => r.closedAt ?? r.createdAt;
      const needle = args.search.trim().toLowerCase();
      const rows = (
        await db
          .select()
          .from(schema.bills)
          .orderBy(desc(schema.bills.id))
      ).filter((r) => {
        if (args.branchCode && r.branchCode !== args.branchCode)
          return false;
        if (args.status !== "all" && r.status !== args.status) return false;
        // Running orders stay visible in every date filter even if
        // punched earlier — they are still open right now.
        if (args.scope !== "all" && r.status !== "open") {
          const { fromDay, toDay } =
            args.scope === "day"
              ? dashboardRange("day", args.date)
              : periodRange(args.scope);
          const key = bahrainDayKey(effectiveAt(r));
          if (key < fromDay || key > toDay) return false;
        }
        if (needle) {
          const invoice = `ld-${r.branchCode.toLowerCase()}-${r.billNo}`;
          const hay =
            `${r.billNo} ${invoice} ${r.orderType} ${r.payment}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });
      const picked = rows.slice(0, args.limit);
      const allBranches = await loadBranches(ctx);
      const lines = await db.select().from(schema.billLines);
      const byBill = new Map<number, LineRow[]>();
      for (const line of lines) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      return {
        bills: picked.map((r) => ({
          ...toBill(r, byBill.get(r.id) ?? []),
          branchName: branchNameOf(r.branchCode, allBranches),
        })),
      };
    },
  }),

  listManagerCashSummaries: defineAction({
    description:
      "Owner/Manager and Accounts dashboard Cash Out Bills: saved Cash Out summary bills across all branches (or one branch), optionally only one period (Today / Last 7 Days / Last 30 Days / This Month, Bahrain days; default all recent), each exactly as it came out with counted / expected / short-over difference, so the manager or Accounts can open, print and download any Cash Out bill. Read only — Accounts cannot perform Cash Out or approve a short/over Cash Out. A short/over Cash Out bill itself carries the SHORT by BD X.XXX / OVER by BD X.XXX line and the branch worker's written Reason / Incident Report (managerReason) under it, so the manager's open, print and download show both, same as the branch receipt. An exact Cash Out bill carries neither. approvedCashOuts (owner order 2026-12-21) are short/over Cash Outs the manager has approved while the branch Finish Cash Out press is still left: their counted / expected / difference, reason and approval time stay listed here (branch filter applies, period filter never hides them) so the data never disappears after manager approval; on Finish the full saved bill replaces the entry.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      // "" = all branches.
      branchCode: z.string().trim().max(10).default(""),
      // "all" keeps the old recent-bills behaviour (Manager);
      // Accounts Cash Out Bills passes a real period filter.
      period: z
        .enum(["today", "last7", "last30", "month", "all"])
        .default("all"),
      limit: z.number().int().positive().max(500).default(50),
    }),
    response: z.object({
      summaries: z.array(managerCashSummarySchema),
      // Manager-approved short/over Cash Out, branch Finish
      // baaki (owner order 2026-12-21): data Cash Out Bills
      // mein rehta hai, gayab nahi hota.
      approvedCashOuts: z.array(
        z.object({
          id: z.number(),
          branchCode: z.string(),
          branchName: z.string(),
          countedFils: z.number(),
          expectedFils: z.number(),
          differenceFils: z.number(),
          reason: z.string(),
          reasonOption: z.string(),
          requestedAt: z.string(),
          approvedAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const range =
        args.period === "all" ? null : periodRange(args.period);
      const rows = await db
        .select()
        .from(schema.cashSummaries)
        .orderBy(desc(schema.cashSummaries.id))
        .limit(range ? 2000 : 200);
      const summaries: z.infer<typeof managerCashSummarySchema>[] = [];
      for (const row of rows) {
        if (args.branchCode && row.branchCode !== args.branchCode)
          continue;
        if (range) {
          const key = bahrainDayKey(row.createdAt);
          if (key < range.fromDay || key > range.toDay) continue;
        }
        try {
          const parsed = cashSummarySchema.safeParse(
            JSON.parse(row.snapshot) as unknown,
          );
          if (parsed.success)
            summaries.push({
              ...withDemoSummaryPhone(parsed.data),
              managerReason: row.managerReason,
              reasonOption: row.reasonOption || parsed.data.reasonOption,
            });
        } catch {
          /* a snapshot that no longer parses is skipped, never guessed */
        }
        if (summaries.length >= args.limit) break;
      }
      // Manager-approved, Finish baaki: ye data Cash Out
      // Bills mein rehta hai (owner order 2026-12-21).
      // Branch filter lagta hai, period filter kabhi nahi
      // chhupata — kal approve hua aur Finish aaj baaki hai
      // to aaj ke period mein bhi dikhega. Saved bill ban
      // jaye to entry hat kar pakka bill aa jata hai (ek
      // Cash Out do jagah nahi).
      const branches = await loadBranches(ctx);
      const approvedRows = await db
        .select()
        .from(schema.voidApprovals)
        .where(
          and(
            eq(schema.voidApprovals.kind, "cashout"),
            eq(schema.voidApprovals.status, "approved"),
          ),
        )
        .orderBy(desc(schema.voidApprovals.id))
        .limit(20);
      const approvedCashOuts = approvedRows
        .filter(
          (r) => !args.branchCode || r.branchCode === args.branchCode,
        )
        .filter(
          (r) =>
            !rows.some(
              (sum) =>
                sum.branchCode === r.branchCode &&
                sum.countedFils === r.countedFils &&
                sum.expectedFils === r.expectedFils &&
                sum.differenceFils === r.differenceFils &&
                sum.createdAt.getTime() >=
                  r.createdAt.getTime() - 10 * 60 * 1000,
            ),
        )
        .map((r) => ({
          id: r.id,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, branches),
          countedFils: r.countedFils,
          expectedFils: r.expectedFils,
          differenceFils: r.differenceFils,
          reason: r.managerReason,
          reasonOption: r.reasonOption,
          requestedAt: r.createdAt.toISOString(),
          approvedAt: r.updatedAt.toISOString(),
        }));
      return { summaries, approvedCashOuts };
    },
  }),

  getManagerCashInDetails: defineAction({
    description:
      "Owner/Manager and Accounts Cash In Details: daily Cash In per branch from the real saved Cash In records — every branch every day (BD 0.000 when a branch had no Cash In that day), the day total, and each branch's Cash In entries with time, amount, worker name when saved and the denomination count when saved. Period Today / Last 7 Days / Last 30 Days / This Month (Bahrain days), each day separate. Read only for Accounts — branch and Store Keeper logins cannot read it, Accounts cannot perform Cash In, and the branch blind-count rule is unchanged.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      totalFils: z.number(),
      days: z.array(
        z.object({
          date: z.string(),
          totalFils: z.number(),
          branches: z.array(
            z.object({
              code: z.string(),
              name: z.string(),
              totalFils: z.number(),
              entries: z.array(
                z.object({
                  id: z.number(),
                  createdAt: z.string(),
                  amountFils: z.number(),
                  workerName: z.string(),
                  denominations: z.array(denominationSchema),
                }),
              ),
            }),
          ),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const rows = await db
        .select()
        .from(schema.cashMovements)
        .where(eq(schema.cashMovements.kind, "in"))
        .orderBy(desc(schema.cashMovements.id));
      // Bahrain day keys fromDay..toDay, newest first.
      const dayKeys: string[] = [];
      {
        const [y = 1970, m = 1, d = 1] = toDay.split("-").map(Number);
        const cursor = new Date(Date.UTC(y, m - 1, d));
        for (let i = 0; i < 62; i++) {
          const key = cursor.toISOString().slice(0, 10);
          if (key < fromDay) break;
          dayKeys.push(key);
          cursor.setUTCDate(cursor.getUTCDate() - 1);
        }
      }
      const workerOf = (reason: string): string => {
        const match = reason.match(/^Cash In\s*—\s*([^·]+)/);
        return match?.[1]?.trim() ?? "";
      };
      const denomsOf = (raw: string): Denomination[] => {
        try {
          const parsed = z
            .array(denominationSchema)
            .safeParse(JSON.parse(raw || "[]") as unknown);
          return parsed.success ? parsed.data : [];
        } catch {
          return [];
        }
      };
      let totalFils = 0;
      const days = dayKeys.map((date) => {
        const dayRows = rows.filter(
          (r) => bahrainDayKey(r.createdAt) === date,
        );
        const branchRows = branches.map((branch) => {
          const entries = dayRows
            .filter((r) => r.branchCode === branch.code)
            .map((r) => ({
              id: r.id,
              createdAt: r.createdAt.toISOString(),
              amountFils: r.amountFils,
              workerName: workerOf(r.reason),
              denominations: denomsOf(r.denominations),
            }))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return {
            code: branch.code,
            name: branch.name,
            totalFils: entries.reduce((s, e) => s + e.amountFils, 0),
            entries,
          };
        });
        const dayTotal = branchRows.reduce((s, b) => s + b.totalFils, 0);
        totalFils += dayTotal;
        return { date, totalFils: dayTotal, branches: branchRows };
      });
      return { period: args.period, fromDay, toDay, totalFils, days };
    },
  }),

  getManagerCashReceived: defineAction({
    description:
      "Owner/Manager and Accounts Cash Received: daily cash received per branch from the real saved paid bills — the cash part only (a split Cash + Card bill counts its cash part here), every branch every day (BD 0.000 when a branch received no cash that day), the day total, the all-branches total, and each branch's cash bills with bill number, time and cash amount. Period Today / Last 7 Days / Last 30 Days / This Month (Bahrain days), each day separate. Read only for Accounts — the branch Cash Received tile was removed (owner order 2026-12-18) and branch and Store Keeper logins cannot read this; no record is deleted.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      period: managerPeriodSchema.default("today"),
    }),
    response: z.object({
      period: managerPeriodSchema,
      fromDay: z.string(),
      toDay: z.string(),
      totalFils: z.number(),
      days: z.array(
        z.object({
          date: z.string(),
          totalFils: z.number(),
          branches: z.array(
            z.object({
              code: z.string(),
              name: z.string(),
              totalFils: z.number(),
              entries: z.array(
                z.object({
                  id: z.number(),
                  billNo: z.number(),
                  createdAt: z.string(),
                  amountFils: z.number(),
                }),
              ),
            }),
          ),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const { fromDay, toDay } = periodRange(args.period);
      const branches = await loadBranches(ctx);
      const rows = await db.select().from(schema.bills);
      // Only paid bills are cash received; a bill belongs to the
      // day it was settled (same day rule as Payments). Void,
      // cancelled and running orders never count.
      const cashBills = rows
        .filter((r) => r.status === "paid")
        .map((r) => {
          const at = r.closedAt ?? r.createdAt;
          const cashFils = billSplits(r)
            .filter((part) => part.payment === "Cash")
            .reduce((sum, part) => sum + part.amountFils, 0);
          return { row: r, at, day: bahrainDayKey(at), cashFils };
        })
        .filter((x) => x.cashFils > 0 && x.day >= fromDay && x.day <= toDay);
      // Bahrain day keys fromDay..toDay, newest first.
      const dayKeys: string[] = [];
      {
        const [y = 1970, m = 1, d = 1] = toDay.split("-").map(Number);
        const cursor = new Date(Date.UTC(y, m - 1, d));
        for (let i = 0; i < 62; i++) {
          const key = cursor.toISOString().slice(0, 10);
          if (key < fromDay) break;
          dayKeys.push(key);
          cursor.setUTCDate(cursor.getUTCDate() - 1);
        }
      }
      let totalFils = 0;
      const days = dayKeys.map((date) => {
        const dayBills = cashBills.filter((x) => x.day === date);
        const branchRows = branches.map((branch) => {
          const entries = dayBills
            .filter((x) => x.row.branchCode === branch.code)
            .map((x) => ({
              id: x.row.id,
              billNo: x.row.billNo,
              createdAt: x.at.toISOString(),
              amountFils: x.cashFils,
            }))
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return {
            code: branch.code,
            name: branch.name,
            totalFils: entries.reduce((s, e) => s + e.amountFils, 0),
            entries,
          };
        });
        const dayTotal = branchRows.reduce((s, b) => s + b.totalFils, 0);
        totalFils += dayTotal;
        return { date, totalFils: dayTotal, branches: branchRows };
      });
      return { period: args.period, fromDay, toDay, totalFils, days };
    },
  }),

  getManagerDayRecords: defineAction({
    description:
      "Owner/Manager only, for the calendar in Offline & Backup (owner order 2026-12-23): pick any past date (Bahrain day) and get that one day's full records — every bill with its item lines (paid, void, running, cancelled), every Cash In entry with worker and note/coin count, and every Cash Out summary bill — so that day's sales, bills, Cash In and Cash Out can be printed or downloaded separate and all together, PDF and photo. A future date is refused. Read only; nothing is changed or deleted.",
    request: z.object({
      token: z.string().trim().max(200).default(""),
      // Bahrain calendar day, YYYY-MM-DD.
      date: z
        .string()
        .trim()
        .regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date from the calendar."),
    }),
    response: z.object({
      date: z.string(),
      bills: z.array(
        z.object({ ...billSchema.shape, branchName: z.string() }),
      ),
      cashInEntries: z.array(
        z.object({
          id: z.number(),
          branchCode: z.string(),
          branchName: z.string(),
          createdAt: z.string(),
          amountFils: z.number(),
          workerName: z.string(),
          denominations: z.array(denominationSchema),
        }),
      ),
      cashOutSummaries: z.array(managerCashSummarySchema),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const [y = 1970, m = 1, d = 1] = args.date.split("-").map(Number);
      const check = new Date(Date.UTC(y, m - 1, d));
      if (
        check.getUTCFullYear() !== y ||
        check.getUTCMonth() !== m - 1 ||
        check.getUTCDate() !== d
      ) {
        throw new Error("That date is not a real calendar date.");
      }
      if (args.date > bahrainDayKey(new Date())) {
        throw new Error("That date has not come yet. Choose today or a past date.");
      }
      const db = ctx.db<typeof schema>();
      const branches = await loadBranches(ctx);
      // Bills belong to the Bahrain day they were settled
      // (closed), running orders to the day they were punched —
      // the same day rule as the Manager Bills list.
      const billRows = (
        await db.select().from(schema.bills).orderBy(asc(schema.bills.id))
      ).filter(
        (r) => bahrainDayKey(r.closedAt ?? r.createdAt) === args.date,
      );
      const lineRows =
        billRows.length > 0
          ? await db
              .select()
              .from(schema.billLines)
              .where(
                inArray(
                  schema.billLines.billId,
                  billRows.map((r) => r.id),
                ),
              )
          : [];
      const byBill = new Map<number, LineRow[]>();
      for (const line of lineRows) {
        const list = byBill.get(line.billId) ?? [];
        list.push(line);
        byBill.set(line.billId, list);
      }
      const workerOf = (reason: string): string => {
        const match = reason.match(/^Cash In\s*—\s*([^·]+)/);
        return match?.[1]?.trim() ?? "";
      };
      const denomsOf = (raw: string): Denomination[] => {
        try {
          const parsed = z
            .array(denominationSchema)
            .safeParse(JSON.parse(raw || "[]") as unknown);
          return parsed.success ? parsed.data : [];
        } catch {
          return [];
        }
      };
      const cashInEntries = (
        await db
          .select()
          .from(schema.cashMovements)
          .where(eq(schema.cashMovements.kind, "in"))
          .orderBy(asc(schema.cashMovements.id))
      )
        .filter((r) => bahrainDayKey(r.createdAt) === args.date)
        .map((r) => ({
          id: r.id,
          branchCode: r.branchCode,
          branchName: branchNameOf(r.branchCode, branches),
          createdAt: r.createdAt.toISOString(),
          amountFils: r.amountFils,
          workerName: workerOf(r.reason),
          denominations: denomsOf(r.denominations),
        }));
      const cashOutSummaries: z.infer<typeof managerCashSummarySchema>[] =
        [];
      const summaryRows = await db
        .select()
        .from(schema.cashSummaries)
        .orderBy(asc(schema.cashSummaries.id));
      for (const row of summaryRows) {
        if (bahrainDayKey(row.createdAt) !== args.date) continue;
        try {
          const parsed = cashSummarySchema.safeParse(
            JSON.parse(row.snapshot) as unknown,
          );
          if (parsed.success)
            cashOutSummaries.push({
              ...withDemoSummaryPhone(parsed.data),
              managerReason: row.managerReason,
              reasonOption: row.reasonOption || parsed.data.reasonOption,
            });
        } catch {
          /* a snapshot that no longer parses is skipped, never guessed */
        }
      }
      return {
        date: args.date,
        bills: billRows.map((r) => ({
          ...toBill(r, byBill.get(r.id) ?? []),
          branchName: branchNameOf(r.branchCode, branches),
        })),
        cashInEntries,
        cashOutSummaries,
      };
    },
  }),

  getManagerPrinterSettings: defineAction({
    description:
      "Owner/Manager and Accounts dashboard: one branch's receipt printer profile (read only) (paper, copies, margins and the rest), so a bill the manager or Accounts prints or downloads comes out on that branch's own printer setup, same as at the branch counter.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      branchCode: z.string().trim().min(1).max(10),
    }),
    response: z.object({ settings: printerSettingsSchema }),
    async handler(ctx, args) {
      await requireFinance(ctx, args.token);
      const branch = await findBranch(ctx, args.branchCode);
      return { settings: await loadPrinterSettings(ctx, branch) };
    },
  }),

  // ---- Manager-only branch access (owner rule 2026-12-16) ----
  // Branch Passwords and Worker PIN live only in the Manager
  // dashboard: a branch worker cannot change the branch login
  // password or the worker PIN, and there is no first-time
  // password setup at branch login any more. The manager picks
  // any of the 11 branches and sets its password (the demo
  // password for that branch then stops working and old branch
  // sessions end, because the session token derives from the
  // password hash) or its worker PIN (one branch, or all 11 at
  // once). Setting either needs the manager session plus the
  // current manager password, like the My Account approval
  // codes. Status only is returned — passwords/PINs themselves
  // are hashed and never shown.
  getManagerBranchAccess: defineAction({
    description:
      "Owner/Manager section Branch Passwords and Worker PIN: for each branch, its login Gmail and phone number as set by the manager (empty while the demo login is still active), whether a real branch login password is set, and whether a worker PIN is set (otherwise the default 123), plus the shop name. Passwords and PINs themselves are never shown.",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({
      shopName: z.string(),
      branches: z.array(
        z.object({
          name: z.string(),
          code: z.string(),
          realPasswordSet: z.boolean(),
          workerPinSet: z.boolean(),
          email: z.string(),
          phone: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.settings);
      const keys = new Set(rows.map((r) => r.key));
      const byKey = new Map(rows.map((r) => [r.key, r.value]));
      const shop = await loadSettings(ctx);
      return {
        shopName: shop.shopName,
        branches: (await loadBranches(ctx)).map((b) => ({
          name: b.name,
          code: b.code,
          realPasswordSet: keys.has(`branchPw:${b.code}`),
          workerPinSet: keys.has(`workerPin:${b.code}`),
          email: byKey.get(`branchEmail:${b.code}`) ?? "",
          phone: byKey.get(`branchPhone:${b.code}`) ?? "",
        })),
      };
    },
  }),

  setManagerBranchPassword: defineAction({
    description:
      "Owner/Manager section Branch Passwords: the manager sets or changes any one branch's login Gmail, phone number and password (choose the branch; Gmail or phone number or both, login works with either plus the password). The current manager password is required. A new password is required while the branch is still on its demo login — setting the real login ends the demo and old branch sessions for it; afterwards the new password can be left blank to keep the current one. Branch workers cannot change branch logins.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      branchCode: z.string().trim().min(1).max(10),
      currentManagerPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      email: z.string().trim().max(120).default(""),
      phone: z.string().trim().max(30).default(""),
      newPassword: z.string().max(60).default(""),
    }),
    response: z.object({ ok: z.boolean(), branchName: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentManagerPassword))) {
        throw new Error(
          "Current manager password is wrong. Branch login was not changed.",
        );
      }
      const branch = await findBranch(ctx, args.branchCode);
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedPasswordHash(ctx, branch);
      if (!stored && !args.newPassword) {
        throw new Error(
          "Set a new branch password with the Gmail / phone number. The demo login then stops.",
        );
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "branch password");
      await saveSetting(ctx, `branchEmail:${branch.code}`, identity.email);
      await saveSetting(ctx, `branchPhone:${branch.code}`, identity.phone);
      if (args.newPassword) {
        const value = await sha256(
          `lofty-pos:${branch.code}:${args.newPassword}`,
        );
        await saveSetting(ctx, `branchPw:${branch.code}`, value);
        await revokeSessions(ctx, {
          role: "branch",
          branchCode: branch.code,
        });
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        branchCode: branch.code,
        title: `Lofty ${branch.name} Branch login changed`,
        detail: args.newPassword
          ? "New branch password set by Owner / Manager."
          : "Branch Gmail / phone changed by Owner / Manager.",
      });
      ctx.invalidateQueries();
      return { ok: true, branchName: branch.name };
    },
  }),

  setManagerWorkerPin: defineAction({
    description:
      "Owner/Manager section Worker PIN: the manager sets the worker PIN for one chosen branch, or for all branches at once (branchCode ALL). The current manager password is required. Cash In and every punching option then ask for the new PIN. Branch workers cannot change the worker PIN.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      branchCode: z.string().trim().min(1).max(10),
      currentManagerPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      newPin: z
        .string()
        .trim()
        .regex(/^[0-9]{4,8}$/, "New PIN must be 4 to 8 digits"),
    }),
    response: z.object({ ok: z.boolean(), branchCount: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentManagerPassword))) {
        throw new Error(
          "Current manager password is wrong. Worker PIN was not changed.",
        );
      }
      requireStrongPin(args.newPin);
      const targets =
        args.branchCode === "ALL"
          ? await loadBranches(ctx)
          : [await findBranch(ctx, args.branchCode)];
      const db = ctx.db<typeof schema>();
      for (const branch of targets) {
        const value = await workerPinHashV2(branch.code, args.newPin);
        await db
          .insert(schema.settings)
          .values({ key: `workerPin:${branch.code}`, value })
          .onConflictDoUpdate({
            target: schema.settings.key,
            set: { value },
          });
      }
      await logSecurityEvent(ctx, {
        kind: "pin_changed",
        role: "manager",
        branchCode: args.branchCode === "ALL" ? "" : args.branchCode,
        title:
          args.branchCode === "ALL"
            ? "Worker PIN changed for all branches"
            : `Worker PIN changed — Lofty ${targets[0]?.name ?? args.branchCode} Branch`,
        detail: "Set by Owner / Manager.",
      });
      ctx.invalidateQueries();
      return { ok: true, branchCount: targets.length };
    },
  }),

  saveManagerShopSettings: defineAction({
    description:
      "Owner/Manager section My Account, Shop Settings: the manager changes the shop name, company name and the receipt note shown at the bottom of receipts, for every branch. VAT stays fixed at 10% included and the VAT ID / TRN stays the demo number 200000000000001 — the original company TRN is never shown or saved. Manager only — Accounts and branch workers cannot change shop settings.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().trim().min(1).max(200),
      shopName: z.string().trim().min(1, "Shop name is empty").max(60),
      companyName: z
        .string()
        .trim()
        .min(1, "Company name is empty")
        .max(80)
        .default("Lofty Donuts Cafe W.L.L"),
      vatTrn: z
        .string()
        .trim()
        .min(1, "VAT ID / TRN is empty")
        .max(30)
        .default("200000000000001"),
      receiptNote: z.string().trim().max(120).default(""),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "saveManagerShopSettings", args.clientRef);
      if (doneV285) return doneV285;
      await saveSetting(ctx, "shopName", args.shopName);
      await saveSetting(ctx, "companyName", args.companyName);
      // Demo VAT number only: whatever is sent, only the demo
      // TRN is ever saved, so the original can never come back.
      await saveSetting(ctx, "vatTrn", VAT_TRN);
      const db = ctx.db<typeof schema>();
      await db
        .insert(schema.settings)
        .values({ key: "receiptNote", value: args.receiptNote })
        .onConflictDoUpdate({
          target: schema.settings.key,
          set: { value: args.receiptNote },
        });
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "saveManagerShopSettings", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  addManagerBranch: defineAction({
    description:
      "Owner/Manager section My Account, Shop Settings, Add New Shop / Branch: the manager adds a new branch with its name, area and address (block, road, building, shop); the branch phone is its demo number (+973 3100 series) by itself — original branch numbers are never shown or saved. The branch code and the next bill series are made by themselves (after 1100001 comes 1200001). The new branch appears in Branch Login, Owner/Manager Branches, VAT, Profit, Payments, Staff, Staff Check-In, Stock and every other branch list, with the same menu on its punching screen and a demo login until the manager sets its real Gmail/phone/password in Branch Passwords. Manager only — Accounts and branch workers cannot add a branch.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      name: z.string().trim().min(1, "Write the branch name").max(60),
      area: z.string().trim().max(60).default(""),
      block: z.string().trim().max(30).default(""),
      road: z.string().trim().max(30).default(""),
      building: z.string().trim().max(30).default(""),
      shop: z.string().trim().max(30).default(""),
      phone: z.string().trim().max(30).default(""),
      clientRef: clientRefField,
    }),
    response: z.object({ branch: branchSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ branch: Branch }>(ctx, "addManagerBranch", args.clientRef);
      if (doneV283) return doneV283;
      const branches = await loadBranches(ctx);
      const name = args.name.trim().replace(/\s+/g, " ");
      // Poora check v289 band: khaali jagah zyada likhne se
      // wohi naam doosri dafa nahi banta (dukaan, menu
      // cheez, category — sab jagah wohi band).
      if (branches.some((b) => sameRecordName(b.name, name))) {
        throw new Error(
          `A branch named ${name} already exists. Write a different branch name.`,
        );
      }
      // Branch code from the name: first letters of the words,
      // then letters of the name; a number is added if taken.
      const words = name
        .toUpperCase()
        .replace(/[^A-Z ]/g, " ")
        .split(/\s+/)
        .filter(Boolean);
      let base =
        (words[0] ?? "").length >= 3
          ? (words[0] ?? "NEW").slice(0, 3)
          : words.map((w) => w[0] ?? "").join("").slice(0, 3);
      if (base.length < 3) base = (base + "XXX").slice(0, 3);
      let code = base;
      let suffix = 2;
      while (branches.some((b) => b.code === code)) {
        code = `${base}${suffix}`;
        suffix += 1;
      }
      // Poora check v280: saari dukaanain miti hon to bill
      // number kharab (minus wala) na bane — pehli dukaan
      // wahi 100001 se shuru hoti hai. Band hai.
      const billBase = branches.length
        ? Math.max(...branches.map((b) => b.billBase)) + 100000
        : 100001;
      const addrParts = [
        args.shop.trim() ? `Shop ${args.shop.trim()}` : "",
        args.building.trim() ? `Building ${args.building.trim()}` : "",
        args.road.trim() ? `Road ${args.road.trim()}` : "",
        args.block.trim() ? `Block ${args.block.trim()}` : "",
        args.area.trim(),
      ].filter(Boolean);
      const branch: Branch = {
        name,
        code,
        billBase,
        addr: addrParts.join(", ") || args.area.trim() || name,
        // Demo number only — a typed original number is never saved.
        phone: demoPhoneForBillBase(billBase),
        area: args.area.trim() || name,
        active: true,
      };
      await saveBranches(ctx, [...branches, branch]);
      ctx.invalidateQueries();
const resultV283 = { branch };
      await saveClientRefResult(ctx, "addManagerBranch", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  updateManagerBranch: defineAction({
    description:
      "Owner/Manager section My Account, Shop Settings: the manager edits one branch's name, area and address (the branch phone stays its demo number — original branch numbers are never shown or saved), and can close (deactivate) or re-open it. A closed branch cannot log in, but its old bills and reports stay in every report. The branch code and bill series never change. Manager only — Accounts and branch workers cannot edit a branch.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().trim().min(1).max(200),
      branchCode: z.string().trim().min(1).max(10),
      name: z.string().trim().min(1, "Write the branch name").max(60),
      area: z.string().trim().max(60).default(""),
      addr: z.string().trim().max(160).default(""),
      phone: z.string().trim().max(30).default(""),
      active: z.boolean().default(true),
    }),
    response: z.object({ branch: branchSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ branch: Branch }>(ctx, "updateManagerBranch", args.clientRef);
      if (doneV285) return doneV285;
      const branches = await loadBranches(ctx);
      const index = branches.findIndex((b) => b.code === args.branchCode);
      const current = branches[index];
      if (!current) throw new Error("Branch not found. Choose the branch again.");
      const name = args.name.trim().replace(/\s+/g, " ");
      if (
        branches.some(
          (b) => b.code !== args.branchCode && sameRecordName(b.name, name),
        )
      ) {
        throw new Error(
          `A branch named ${name} already exists. Write a different branch name.`,
        );
      }
      const branch: Branch = {
        ...current,
        name,
        area: args.area.trim() || name,
        addr: args.addr.trim() || current.addr,
        // Demo number only — a typed original number is never saved.
        phone: demoPhoneForBillBase(current.billBase),
        active: args.active,
      };
      const next = [...branches];
      next[index] = branch;
      await saveBranches(ctx, next);
      ctx.invalidateQueries();
      const resultV285 = { branch };
      await saveClientRefResult(ctx, "updateManagerBranch", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  deleteManagerBranch: defineAction({
    description:
      "Owner/Manager section My Account, Shop Settings: the manager deletes a branch only when it has no bills and no Cash Out bills yet. A branch with bills can never be deleted — close (deactivate) it instead, so old bills and reports stay. Manager only — Accounts and branch workers cannot delete a branch.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      branchCode: z.string().trim().min(1).max(10),
      clientRef: clientRefField,
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerBranch", args.clientRef);
      if (doneV284) return doneV284;
      const branches = await loadBranches(ctx);
      const branch = branches.find((b) => b.code === args.branchCode);
      if (!branch) throw new Error("Branch not found. Choose the branch again.");
      const db = ctx.db<typeof schema>();
      // Poora check v280 — dukaan mitana band (locked):
      // sirf bill nahi, dukaan ka koi bhi kaam ho (Cash In,
      // kharcha, staff, stock, inventory, waste, bheji hui
      // inventory, haazri) to dukaan mit-ti nahi, band hoti
      // hai. Pehle sirf bill dekha jata tha: Cash In wali
      // dukaan mit jati thi aur wohi naam dobara banane par
      // purana Cash In / password / PIN wapas aa jata tha.
      const branchTables = [
        schema.bills,
        schema.cashSummaries,
        schema.cashMovements,
        schema.managerExpenses,
        schema.staff,
        schema.attendance,
        schema.stockItems,
        schema.wasteLog,
        schema.dailyInventorySheets,
        schema.sentInventory,
        schema.staffPunches,
        schema.voidApprovals,
        schema.additionalOrders,
        schema.inventoryReceipts,
      ] as const;
      for (const table of branchTables) {
        const rows = await db
          .select()
          .from(table as typeof schema.bills)
          .where(
            eq(
              (table as typeof schema.bills).branchCode,
              branch.code,
            ),
          )
          .limit(1);
        if (rows.length > 0) {
          throw new Error(
            `Lofty ${branch.name} Branch has bills or other saved work, so it cannot be deleted. Close the branch instead — old bills and reports will stay.`,
          );
        }
      }
      // Miti hui dukaan ki apni setting / login / PIN bhi
      // saath jata hai, taake wohi naam dobara bane to
      // purana kuch wapas na aaye.
      for (const key of [
        `printer:${branch.code}`,
        `branchTiles:${branch.code}`,
        `branchPw:${branch.code}`,
        `workerPin:${branch.code}`,
        `branchEmail:${branch.code}`,
        `branchPhone:${branch.code}`,
      ]) {
        await saveSetting(ctx, key, "");
      }
      await db
        .delete(schema.authSessions)
        .where(eq(schema.authSessions.branchCode, branch.code));
      await db
        .delete(schema.branchPresence)
        .where(eq(schema.branchPresence.branchCode, branch.code));
      await saveBranches(
        ctx,
        branches.filter((b) => b.code !== branch.code),
      );
      ctx.invalidateQueries();
      const resultV284 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerBranch", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  setManagerLogin: defineAction({
    description:
      "Owner/Manager section My Account: the manager sets or changes the manager login Gmail, phone number and password (Gmail or phone number or both; login works with either plus the same password). The current manager password is required (the demo password counts while the demo login is active). A new password is required while the demo login is active — setting the real login ends the demo; afterwards the new password can be left blank to keep the current one. Returns a fresh manager session token.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      email: z.string().trim().max(120).default(""),
      phone: z.string().trim().max(30).default(""),
      newPassword: z.string().max(60).default(""),
    }),
    response: z.object({ token: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          "Current manager password is wrong. Manager login was not changed.",
        );
      }
      const identity = validateLoginIdentity(args.email, args.phone);
      const stored = await storedManagerPasswordHash(ctx);
      if (!stored && !args.newPassword) {
        throw new Error(
          "Set a new manager password with the Gmail / phone number. The demo login then stops.",
        );
      }
      if (args.newPassword)
        requireStrongPassword(args.newPassword, "manager password");
      await saveSetting(ctx, "managerEmail", identity.email);
      await saveSetting(ctx, "managerPhone", identity.phone);
      if (args.newPassword) {
        const value = await sha256(
          `lofty-pos:manager-password:${args.newPassword}`,
        );
        await saveSetting(ctx, "managerPassword", value);
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.newPassword,
        );
      } else if (stored) {
        // Current password verified above: keep its plain
        // value so My Account shows it (owner order 2026-12-19).
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.currentPassword,
        );
      }
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Manager login changed",
        detail: args.newPassword
          ? "New manager password set. Other devices were logged out."
          : "Manager Gmail / phone changed.",
      });
      ctx.invalidateQueries();
      if (!args.newPassword) return { token: args.token };
      // Password changed: every other manager session ends,
      // this device gets a fresh session.
      const device =
        (await findAuthSession(ctx, args.token))?.device ?? "";
      await revokeSessions(ctx, { role: "manager" });
      return { token: await createAuthSession(ctx, "manager", "", device) };
    },
  }),

  changeManagerPassword: defineAction({
    description:
      "Changes the manager password from inside the Owner/Manager dashboard after checking the current manager password (the demo password lofty-manager counts as current until the real one is set, so this also ends the demo); returns a fresh manager session token. The new password is what Void Bill and the Owner/Manager login ask for, and only the owner/manager should know it.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      newPassword: z
        .string()
        .min(1, "Enter the new manager password")
        .max(60),
    }),
    response: z.object({ token: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          "Current manager password is wrong. Manager password was not changed.",
        );
      }
      requireStrongPassword(args.newPassword, "manager password");
      const db = ctx.db<typeof schema>();
      const value = await sha256(
        `lofty-pos:manager-password:${args.newPassword}`,
      );
      await db
        .insert(schema.settings)
        .values({ key: "managerPassword", value })
        .onConflictDoUpdate({
          target: schema.settings.key,
          set: { value },
        });
      await saveSecuritySetting(
        ctx,
        LOGIN_PASSWORD_VALUE_KEYS.manager,
        args.newPassword,
      );
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Manager password changed",
        detail: "Other devices were logged out.",
      });
      const device =
        (await findAuthSession(ctx, args.token))?.device ?? "";
      await revokeSessions(ctx, { role: "manager" });
      ctx.invalidateQueries();
      return { token: await createAuthSession(ctx, "manager", "", device) };
    },
  }),

  // ---- Manager menu system (owner rule 2026-12-16) ----
  // The full menu lives in the Owner/Manager section: when the
  // company launches a new item, the manager adds its name and
  // price here (new category too, if needed) and it shows on
  // every branch's punching screen straight away — one menu for
  // all 11 branches. The manager can also edit any name/price,
  // hide an item from punching, or delete it, all from here.
  getManagerMenu: defineAction({
    description:
      "Owner/Manager section Menu: every menu category and item (name, price, category, shown or hidden on punching, the old free-text ingredients if any, and the structured recipe rows — ingredient, quantity per one item and unit, e.g. Coffee 20 g — empty until the manager saves a recipe) for all branches together, so the manager can add a newly launched item, edit prices and recipes, hide or delete items from the Manager section. Ingredients and recipes are management only: branch, Accounts and Store Keeper logins never receive them.",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({
      categories: z.array(categorySchema),
      items: z.array(managerItemSchema),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const cats = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.sort), asc(schema.categories.id));
      const items = await db
        .select()
        .from(schema.items)
        .orderBy(
          asc(schema.items.categoryId),
          asc(schema.items.sort),
          asc(schema.items.id),
        );
      const recipeRows = await db
        .select()
        .from(schema.itemIngredients)
        .orderBy(
          asc(schema.itemIngredients.itemId),
          asc(schema.itemIngredients.sort),
          asc(schema.itemIngredients.id),
        );
      const recipeByItem = new Map<number, z.infer<typeof recipeRowSchema>[]>();
      for (const row of recipeRows) {
        const list = recipeByItem.get(row.itemId) ?? [];
        list.push({
          name: row.name,
          quantityMilli: row.quantityMilli,
          unit: row.unit,
        });
        recipeByItem.set(row.itemId, list);
      }
      return {
        categories: cats.map((c) => ({ id: c.id, name: c.name })),
        items: items.map((i) => ({
          id: i.id,
          categoryId: i.categoryId,
          name: i.name,
          priceFils: i.priceFils,
          active: i.active === 1,
          ingredients: i.ingredients,
          recipe: recipeByItem.get(i.id) ?? [],
        })),
      };
    },
  }),

  saveManagerItem: defineAction({
    description:
      "Owner/Manager section Menu: adds a newly launched item (name and price in fils) or edits an existing item's name, price, category, shown/hidden state and structured recipe (ingredient rows with quantity per one item and unit g/kg/ml/litre/pcs, e.g. Coffee 20 g — management only, never sent to a branch or printed on a bill; saving recipe rows replaces the old recipe and clears the old free-text ingredients, an empty recipe list clears the recipe, and leaving recipe out keeps it unchanged for Hide/Show). The recipe drives the Ingredient Usage report: every settled bill snapshots recipe x quantity sold. It applies to every branch's punching screen at once. A new category name can be given with the item and is created (or reused if it already exists). The same item name twice in one category is refused — edit the existing item instead.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive().nullable(),
      categoryId: z.number().int().positive().nullable(),
      newCategoryName: z.string().trim().max(60).default(""),
      name: z.string().trim().min(1, "Item name is empty").max(80),
      priceFils: z.number().int().min(0).max(1000000),
      active: z.boolean(),
      // Default keeps an offline-queued save from an older app
      // version syncing instead of failing; the current Menu
      // form always sends the field, empty included.
      ingredients: z.string().trim().max(1000).default(""),
      // Structured recipe rows. Left out (older queued save,
      // Hide/Show) = recipe unchanged; given (even empty) =
      // replace the whole recipe. Quantity is per one item,
      // x 1000 (20 g = 20000, 0.5 kg = 500).
      recipe: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(60),
            quantityMilli: z.number().int().min(1).max(100000000),
            unit: recipeUnitSchema,
          }),
        )
        .max(30)
        .optional(),
      clientRef: clientRefField,
    }),
    response: z.object({ id: z.number(), categoryId: z.number().nullable() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ id: number; categoryId: number | null }>(ctx, "saveManagerItem", args.clientRef);
      if (doneV283) return doneV283;
      const db = ctx.db<typeof schema>();
      let categoryId = args.categoryId;
      if (args.newCategoryName) {
        const cats = await db.select().from(schema.categories);
        const existing = cats.find((c) =>
          sameRecordName(c.name, args.newCategoryName),
        );
        if (existing) {
          categoryId = existing.id;
        } else {
          const [row] = await db
            .insert(schema.categories)
            .values({
            name: args.newCategoryName.trim().replace(/\s+/g, " "),
            sort: 999,
          })
            .returning();
          categoryId = row?.id ?? null;
        }
      }
      // Poora check v286 band: jo cheez hai hi nahi usay
      // badalna jhoota save nahi dikhata, aur jo category
      // hai hi nahi us mein cheez pad kar punching se
      // chhupti nahi — dono par saaf galti aati hai, kuch
      // save nahi hota. Band hai, wapas nahi hile ga.
      if (categoryId !== null && !args.newCategoryName) {
        const cats = await db.select().from(schema.categories);
        if (!cats.some((c) => c.id === categoryId)) {
          throw new Error(
            "That category is not in the menu any more. Choose the category again — nothing was saved.",
          );
        }
      }
      const allItems = await db.select().from(schema.items);
      if (args.id && !allItems.some((i) => i.id === args.id)) {
        throw new Error(
          "That menu item is not in the menu any more. Refresh the Menu and try again — nothing was saved.",
        );
      }
      const duplicate = allItems.find(
        (i) =>
          i.id !== args.id &&
          i.categoryId === categoryId &&
          sameRecordName(i.name, args.name),
      );
      if (duplicate) {
        throw new Error(
          `"${duplicate.name}" is already in the menu in this category. Edit that item instead of adding it again.`,
        );
      }
      const recipe = args.recipe;
      const values = {
        categoryId,
        name: args.name.trim().replace(/\s+/g, " "),
        priceFils: args.priceFils,
        active: args.active ? 1 : 0,
        // Saving structured rows retires the old free-text
        // ingredients for this item; with no rows given the
        // old text is kept exactly as sent.
        ingredients:
          recipe && recipe.length > 0 ? "" : args.ingredients,
      };
      let itemId = args.id ?? 0;
      if (args.id) {
        await db
          .update(schema.items)
          .set(values)
          .where(eq(schema.items.id, args.id));
      } else {
        const [row] = await db
          .insert(schema.items)
          .values({ ...values, sort: 999 })
          .returning();
        itemId = row?.id ?? 0;
      }
      if (recipe && itemId > 0) {
        await db
          .delete(schema.itemIngredients)
          .where(eq(schema.itemIngredients.itemId, itemId));
        if (recipe.length > 0) {
          await db.insert(schema.itemIngredients).values(
            recipe.map((row, index) => ({
              itemId,
              name: row.name,
              quantityMilli: row.quantityMilli,
              unit: row.unit,
              sort: index,
            })),
          );
        }
      }
      const oldItem = args.id
        ? allItems.find((i) => i.id === args.id)
        : undefined;
      await logSecurityEvent(ctx, {
        kind: "menu_item_saved",
        role: "manager",
        title: oldItem
          ? `Menu item changed — ${args.name}`
          : `Menu item added — ${args.name}`,
        detail: oldItem
          ? oldItem.priceFils !== args.priceFils
            ? `Price BD ${(oldItem.priceFils / 1000).toFixed(3)} → BD ${(args.priceFils / 1000).toFixed(3)}`
            : `Price BD ${(args.priceFils / 1000).toFixed(3)} · ${args.active ? "Shown" : "Hidden"} on punching`
          : `Price BD ${(args.priceFils / 1000).toFixed(3)}`,
      });
      ctx.invalidateQueries();
const resultV283 = { id: itemId, categoryId };
      await saveClientRefResult(ctx, "saveManagerItem", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  deleteManagerItem: defineAction({
    description:
      "Owner/Manager section Menu: deletes a menu item permanently from every branch's punching screen; old bills keep the item name and price they were punched with.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerItem", args.clientRef);
      if (doneV285) return doneV285;
      const db = ctx.db<typeof schema>();
      const itemRows = await db
        .select()
        .from(schema.items)
        .where(eq(schema.items.id, args.id))
        .limit(1);
      await db
        .delete(schema.itemIngredients)
        .where(eq(schema.itemIngredients.itemId, args.id));
      await db.delete(schema.items).where(eq(schema.items.id, args.id));
      await logSecurityEvent(ctx, {
        kind: "menu_item_deleted",
        role: "manager",
        title: `Menu item deleted — ${itemRows[0]?.name ?? args.id}`,
        detail: itemRows[0]
          ? `Price was BD ${(itemRows[0].priceFils / 1000).toFixed(3)}`
          : "",
      });
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerItem", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  saveManagerCategory: defineAction({
    description:
      "Owner/Manager section Menu: creates a new menu category or renames one, for every branch at once; the same category name twice is refused.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive().nullable(),
      name: z.string().trim().min(1, "Category name is empty").max(60),
      clientRef: clientRefField,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v284 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, dohra nahi banta, pending nahi atkta.
      const doneV284 = await storedClientRefResult<{ id: number }>(ctx, "saveManagerCategory", args.clientRef);
      if (doneV284) return doneV284;
      const db = ctx.db<typeof schema>();
      const cats = await db.select().from(schema.categories);
      const cleanName = args.name.trim().replace(/\s+/g, " ");
      const duplicate = cats.find(
        (c) => c.id !== args.id && sameRecordName(c.name, args.name),
      );
      if (duplicate) {
        throw new Error(
          `Category "${duplicate.name}" already exists. Use that category.`,
        );
      }
      if (args.id) {
        // Poora check v286 band: jo category hai hi nahi
        // us ka naam badalna jhoota save nahi dikhata.
        if (!cats.some((c) => c.id === args.id)) {
          throw new Error(
            "That category is not in the menu any more. Refresh the Menu and try again — nothing was saved.",
          );
        }
        await db
          .update(schema.categories)
          .set({ name: cleanName })
          .where(eq(schema.categories.id, args.id));
        await logSecurityEvent(ctx, {
          kind: "menu_category_saved",
          role: "manager",
          title: `Menu category renamed — ${args.name}`,
          detail: "",
        });
        ctx.invalidateQueries();
        const resultV284 = { id: args.id };
        await saveClientRefResult(ctx, "saveManagerCategory", args.clientRef, resultV284);
        return resultV284;
      }
      const [row] = await db
        .insert(schema.categories)
        .values({ name: cleanName, sort: 999 })
        .returning();
      await logSecurityEvent(ctx, {
        kind: "menu_category_saved",
        role: "manager",
        title: `Menu category added — ${args.name}`,
        detail: "",
      });
      ctx.invalidateQueries();
      const resultV284 = { id: row?.id ?? 0 };
      await saveClientRefResult(ctx, "saveManagerCategory", args.clientRef, resultV284);
      return resultV284;
    },
  }),

  deleteManagerCategory: defineAction({
    description:
      "Owner/Manager section Menu: deletes a menu category; its items stay in the menu without a category until the manager puts them in one.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().trim().min(1).max(200),
      id: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ ok: boolean }>(ctx, "deleteManagerCategory", args.clientRef);
      if (doneV285) return doneV285;
      const db = ctx.db<typeof schema>();
      const catRows = await db
        .select()
        .from(schema.categories)
        .where(eq(schema.categories.id, args.id))
        .limit(1);
      await db
        .update(schema.items)
        .set({ categoryId: null })
        .where(eq(schema.items.categoryId, args.id));
      await db
        .delete(schema.categories)
        .where(eq(schema.categories.id, args.id));
      await logSecurityEvent(ctx, {
        kind: "menu_category_deleted",
        role: "manager",
        title: `Menu category deleted — ${catRows[0]?.name ?? args.id}`,
        detail: "",
      });
      ctx.invalidateQueries();
      const resultV285 = { ok: true };
      await saveClientRefResult(ctx, "deleteManagerCategory", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  // ---- Manager's own account (owner rule 2026-12-16) ----
  // My Account inside the Owner/Manager section: the manager's
  // whole account in one place — login password state, manager
  // code 2007, and a separate code for each approval (Void Bill,
  // Running Order Cancel, Cash Out short/over) that the manager
  // chooses here. Codes themselves are never returned, only
  // whether a separate code is set for each action.
  getManagerAccount: defineAction({
    description:
      "Owner/Manager section My Account: the manager's own account data — the login Gmail and phone number as set by the manager (empty while the demo login is still active), whether the real login password is set or the demo login is still active, the Accounts login Gmail and phone number and whether the real Accounts password is set (Accounts Login section; empty while the Accounts demo login is active), whether a separate manager-chosen code is set for Void Bill, Running Order Cancel and Cash Out short/over and the current code that approves each job right now (the separate code when set, otherwise the Manager Code), the saved Settings Alert Email Address for notification email alerts (empty until the manager saves one in My Account; saving the address is the stored work — no email is claimed sent), whether a separate Clear Notifications password is set in My Account and the current password Clear Notifications asks for right now (the separate password when set, otherwise the manager password), the Morning Shift Code, Night Shift Code and Manager Code current values and whether each is still its demo code, and the current Manager / Accounts / Store Keeper login passwords — every current code/password value shown plain at the top of its own My Account screen and in the My Account rows for the manager's ease, demo or own-set alike (owner order 2026-12-19; Owner/Manager only — Branch, Accounts and Store Keeper never receive them). A legacy code set before current values were stored is reset to its demo code / fallback on this call so a real current value always shows, and the reset labels come back in legacyCodesReset, and menu and branch counts. Shop Logout Code: its ON/OFF state and current code (My Account > Shop Logout Code; default OFF = branch Logout direct with no code, ON = branch Logout asks for the code first; only Shop/Branch logout, never Owner/Manager, Accounts or Store Keeper).",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({
      realPasswordSet: z.boolean(),
      email: z.string(),
      phone: z.string(),
      accountsRealPasswordSet: z.boolean(),
      accountsEmail: z.string(),
      accountsPhone: z.string(),
      storeRealPasswordSet: z.boolean(),
      storeEmail: z.string(),
      storePhone: z.string(),
      settingsAlertEmailAddress: z.string(),
      clearNotificationsPasswordSet: z.boolean(),
      currentClearNotificationsPassword: z.string(),
      currentManagerPassword: z.string(),
      currentAccountsPassword: z.string(),
      currentStorePassword: z.string(),
      legacyCodesReset: z.array(z.string()),
      morningShiftCodeDemoActive: z.boolean(),
      demoMorningShiftCode: z.string(),
      currentMorningShiftCode: z.string(),
      nightShiftCodeDemoActive: z.boolean(),
      demoNightShiftCode: z.string(),
      currentNightShiftCode: z.string(),
      managerCodeDemoActive: z.boolean(),
      demoManagerCode: z.string(),
      currentManagerCode: z.string(),
      shopLogoutCodeEnabled: z.boolean(),
      shopLogoutCodeDemoActive: z.boolean(),
      demoShopLogoutCode: z.string(),
      currentShopLogoutCode: z.string(),
      voidCodeSet: z.boolean(),
      currentVoidCode: z.string(),
      cancelCodeSet: z.boolean(),
      currentCancelCode: z.string(),
      cashoutCodeSet: z.boolean(),
      currentCashoutCode: z.string(),
      itemCount: z.number(),
      activeItemCount: z.number(),
      categoryCount: z.number(),
      branchCount: z.number(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Legacy hash-only codes reset to demo / fallback here
      // (owner order 2026-12-19) so every current value below
      // is a real code/password the manager can read — never
      // blank, never "own code set", never "set it once more".
      const legacyCodesReset = await ensureCurrentCodeValues(ctx);
      const db = ctx.db<typeof schema>();
      const items = await db.select().from(schema.items);
      const cats = await db.select().from(schema.categories);
      return {
        realPasswordSet: (await storedManagerPasswordHash(ctx)) !== null,
        email: await storedSetting(ctx, "managerEmail"),
        phone: await storedSetting(ctx, "managerPhone"),
        accountsRealPasswordSet:
          (await storedAccountsPasswordHash(ctx)) !== null,
        accountsEmail: await storedSetting(ctx, "accountsEmail"),
        accountsPhone: await storedSetting(ctx, "accountsPhone"),
        storeRealPasswordSet:
          (await storedStorePasswordHash(ctx)) !== null,
        storeEmail: await storedSetting(ctx, "storeEmail"),
        storePhone: await storedSetting(ctx, "storePhone"),
        settingsAlertEmailAddress: await storedSetting(
          ctx,
          "settingsAlertEmailAddress",
        ),
        clearNotificationsPasswordSet:
          (await storedClearNotificationsPasswordHash(ctx)) !== null,
        currentClearNotificationsPassword:
          await currentClearNotificationsPasswordValue(ctx),
        currentManagerPassword: await currentManagerPasswordValue(ctx),
        currentAccountsPassword: await currentAccountsPasswordValue(ctx),
        currentStorePassword: await currentStorePasswordValue(ctx),
        legacyCodesReset,
        morningShiftCodeDemoActive: await branchCodeDemoActive(
          ctx,
          "morning",
        ),
        demoMorningShiftCode: (await branchCodeDemoActive(ctx, "morning"))
          ? BRANCH_CODE_DEMO.morning
          : "",
        // Current code values (owner order 2026-12-19): shown
        // plain at the top of each code's own My Account
        // screen so the manager always sees the code that is
        // running. Owner/Manager only — this action already
        // requires the manager token; Branch / Accounts /
        // Store Keeper never receive these fields.
        currentMorningShiftCode: await currentBranchCodeValue(
          ctx,
          "morning",
        ),
        nightShiftCodeDemoActive: await branchCodeDemoActive(ctx, "night"),
        demoNightShiftCode: (await branchCodeDemoActive(ctx, "night"))
          ? BRANCH_CODE_DEMO.night
          : "",
        currentNightShiftCode: await currentBranchCodeValue(ctx, "night"),
        managerCodeDemoActive: await branchCodeDemoActive(ctx, "manager"),
        demoManagerCode: (await branchCodeDemoActive(ctx, "manager"))
          ? BRANCH_CODE_DEMO.manager
          : "",
        currentManagerCode: await currentBranchCodeValue(ctx, "manager"),
        shopLogoutCodeEnabled: await shopLogoutCodeEnabled(ctx),
        shopLogoutCodeDemoActive: await branchCodeDemoActive(ctx, "logout"),
        demoShopLogoutCode: (await branchCodeDemoActive(ctx, "logout"))
          ? BRANCH_CODE_DEMO.logout
          : "",
        currentShopLogoutCode: await currentBranchCodeValue(ctx, "logout"),
        voidCodeSet: (await storedApprovalCodeHash(ctx, "void")) !== null,
        currentVoidCode: await currentApprovalCodeValue(ctx, "void"),
        cancelCodeSet:
          (await storedApprovalCodeHash(ctx, "cancel")) !== null,
        currentCancelCode: await currentApprovalCodeValue(ctx, "cancel"),
        cashoutCodeSet:
          (await storedApprovalCodeHash(ctx, "cashout")) !== null,
        currentCashoutCode: await currentApprovalCodeValue(ctx, "cashout"),
        itemCount: items.length,
        activeItemCount: items.filter((i) => i.active === 1).length,
        categoryCount: cats.length,
        branchCount: (await loadBranches(ctx)).length,
      };
    },
  }),

  setManagerApprovalCode: defineAction({
    description:
      "Owner/Manager section My Account: the manager chooses the separate code for one approval — Void Bill, Running Order Cancel, or Cash Out short/over — and can set or change it any time. The current manager password is required; from then on that action's approval asks for this code. The current code shows plain in My Account for the manager's ease (owner order 2026-12-19); Branch, Accounts and Store Keeper never receive it.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      kind: z.enum(["void", "cancel", "cashout"]),
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      newCode: z
        .string()
        .trim()
        .regex(
          /^[A-Za-z0-9]{4,12}$/,
          "Code must be 4 to 12 letters or digits, no spaces",
        ),
    }),
    response: z.object({ ok: z.boolean(), currentCode: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          `Current manager password is wrong. ${APPROVAL_KIND_LABELS[args.kind]} code was not changed.`,
        );
      }
      requireStrongCode(
        args.newCode,
        `${APPROVAL_KIND_LABELS[args.kind]} code`,
      );
      const db = ctx.db<typeof schema>();
      const value = await sha256(
        `lofty-pos:manager-code:${args.kind}:${args.newCode}`,
      );
      await db
        .insert(schema.settings)
        .values({ key: `managerCode:${args.kind}`, value })
        .onConflictDoUpdate({
          target: schema.settings.key,
          set: { value },
        });
      // Plain value beside the hash so My Account shows the
      // current code (owner order 2026-12-19). Manager only.
      await saveSecuritySetting(
        ctx,
        approvalCodeValueKey(args.kind),
        args.newCode,
      );
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.currentPassword,
        );
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `${APPROVAL_KIND_LABELS[args.kind]} code changed`,
        detail: "Set by Owner / Manager.",
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentCode: await currentApprovalCodeValue(ctx, args.kind),
      };
    },
  }),

  clearManagerApprovalCode: defineAction({
    description:
      "Owner/Manager section My Account: removes the separate code the manager chose for one approval (Void Bill, Running Order Cancel, or Cash Out short/over) — the manager can remove it any time, and that approval goes back to asking for the manager password or the manager code, which then shows as the current code in My Account. The current manager password is required.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      kind: z.enum(["void", "cancel", "cashout"]),
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
    }),
    response: z.object({ ok: z.boolean(), currentCode: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          `Current manager password is wrong. ${APPROVAL_KIND_LABELS[args.kind]} code was not removed.`,
        );
      }
      await ensureCurrentCodeValues(ctx);
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.settings)
        .where(eq(schema.settings.key, `managerCode:${args.kind}`));
      await saveSecuritySetting(ctx, approvalCodeValueKey(args.kind), "");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.currentPassword,
        );
      await logSecurityEvent(ctx, {
        kind: "code_changed",
        role: "manager",
        title: `${APPROVAL_KIND_LABELS[args.kind]} code removed`,
        detail: "Removed by Owner / Manager.",
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentCode: await currentApprovalCodeValue(ctx, args.kind),
      };
    },
  }),

  // Clear Notifications Password (owner order 2026-12-18):
  // Owner/Manager My Account ka apna saaf option — yahi woh
  // password hai jo Notifications ke Clear Now par lagta hai.
  // Set/change/remove ke liye current manager password lazmi
  // hai; sirf hash save hota hai, password kabhi wapas nahi
  // dikhta. Remove karne par Clear Notifications phir manager
  // password maangta hai.
  setClearNotificationsPassword: defineAction({
    description:
      "Owner/Manager section My Account, Clear Notifications Password: the manager sets or changes the password that Clear Notifications asks for in Manager, Accounts and Store Keeper alike. The current manager password is required; from then on only this password clears notifications (the manager password no longer does). The current password shows plain in My Account for the manager's ease (owner order 2026-12-19). Branch, Accounts and Store Keeper cannot see or change it.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      newPassword: z
        .string()
        .trim()
        .min(1, "Enter the new Clear Notifications password")
        .max(60),
    }),
    response: z.object({ ok: z.boolean(), currentPassword: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          "Current manager password is wrong. Clear Notifications password was not changed.",
        );
      }
      requireStrongPassword(
        args.newPassword,
        "Clear Notifications password",
      );
      const value = await sha256(
        `lofty-pos:clear-notifications-password:${args.newPassword}`,
      );
      await saveSetting(ctx, "clearNotificationsPassword", value);
      await saveSecuritySetting(
        ctx,
        CLEAR_NOTIFICATIONS_VALUE_KEY,
        args.newPassword,
      );
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.currentPassword,
        );
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Clear Notifications password changed",
        detail: "Set by Owner / Manager.",
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentPassword:
          await currentClearNotificationsPasswordValue(ctx),
      };
    },
  }),

  clearClearNotificationsPassword: defineAction({
    description:
      "Owner/Manager section My Account, Clear Notifications Password: removes the separate Clear Notifications password — Clear Notifications then asks for the manager password again (demo lofty-manager until the real manager login is set). The current manager password is required. Branch, Accounts and Store Keeper cannot see or change it.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
    }),
    response: z.object({ ok: z.boolean(), currentPassword: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          "Current manager password is wrong. Clear Notifications password was not removed.",
        );
      }
      await ensureCurrentCodeValues(ctx);
      await saveSetting(ctx, "clearNotificationsPassword", "");
      await saveSecuritySetting(ctx, CLEAR_NOTIFICATIONS_VALUE_KEY, "");
      if (await storedManagerPasswordHash(ctx))
        await saveSecuritySetting(
          ctx,
          LOGIN_PASSWORD_VALUE_KEYS.manager,
          args.currentPassword,
        );
      await logSecurityEvent(ctx, {
        kind: "password_changed",
        role: "manager",
        title: "Clear Notifications password removed",
        detail: "Clear Notifications asks for the manager password again.",
      });
      ctx.invalidateQueries();
      return {
        ok: true,
        currentPassword:
          await currentClearNotificationsPasswordValue(ctx),
      };
    },
  }),

  // ---- Security system (owner order 2026-12-18) ----
  // Owner/Manager Settings > Security only. Every action here
  // calls requireManager first, so Branch, Accounts and Store
  // Keeper tokens are refused on the server — hiding the
  // option on their screens is never the only lock.
  getSecurityStatus: defineAction({
    description:
      "Owner/Manager Settings > Security status summary: Login Protection state (wrong attempts allowed, lock minutes, current failed attempts and lock time for the manager login), two-factor authentication ON/OFF, auto-lock setting, last Owner/Manager login time, failed logins today, active sessions count, and which demo logins are still active (manager, Accounts, Store Keeper, branches on demo) so demo credentials are replaced before real branch use. Manager only — Branch, Accounts and Store Keeper are refused.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      loginProtection: z.object({
        maxFailures: z.number(),
        lockMinutes: z.number(),
        managerFailedAttempts: z.number(),
        managerLockedUntil: z.string().nullable(),
      }),
      twoFactorEnabled: z.boolean(),
      autoLockMinutes: z.number(),
      lastManagerLoginAt: z.string().nullable(),
      failedLoginsToday: z.number(),
      activeSessions: z.number(),
      demo: z.object({
        manager: z.boolean(),
        accounts: z.boolean(),
        store: z.boolean(),
        branchesDemo: z.number(),
        branchesTotal: z.number(),
      }),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const attemptRows = await db
        .select()
        .from(schema.loginAttempts)
        .where(eq(schema.loginAttempts.attemptKey, "manager"))
        .limit(1);
      const attempt = attemptRows[0];
      const now = Date.now();
      const events = await db
        .select()
        .from(schema.securityEvents)
        .orderBy(desc(schema.securityEvents.id))
        .limit(500);
      const lastLogin = events.find(
        (e) => e.kind === "login_success" && e.role === "manager",
      );
      const todayStart = bahrainDayStart(0).getTime();
      const sessions = await db.select().from(schema.authSessions);
      const branches = await loadBranches(ctx);
      const settingRows = await db.select().from(schema.settings);
      const settingKeys = new Set(settingRows.map((r) => r.key));
      return {
        loginProtection: {
          maxFailures: LOGIN_MAX_FAILURES,
          lockMinutes: LOGIN_LOCK_MINUTES,
          managerFailedAttempts: attempt?.failures ?? 0,
          managerLockedUntil:
            attempt?.lockedUntil &&
            attempt.lockedUntil.getTime() > now
              ? attempt.lockedUntil.toISOString()
              : null,
        },
        twoFactorEnabled: await managerTwoFactorEnabled(ctx),
        autoLockMinutes: await managerAutoLockMinutes(ctx),
        lastManagerLoginAt: lastLogin
          ? lastLogin.createdAt.toISOString()
          : null,
        failedLoginsToday: events.filter(
          (e) =>
            e.kind === "login_failed" &&
            e.createdAt.getTime() >= todayStart,
        ).length,
        activeSessions: sessions.filter((s) => !s.revokedAt).length,
        demo: {
          manager: (await storedManagerPasswordHash(ctx)) === null,
          accounts: (await storedAccountsPasswordHash(ctx)) === null,
          store: (await storedStorePasswordHash(ctx)) === null,
          branchesDemo: branches.filter(
            (b) => !settingKeys.has(`branchPw:${b.code}`),
          ).length,
          branchesTotal: branches.length,
        },
      };
    },
  }),

  listSecurityEvents: defineAction({
    description:
      "Owner/Manager Settings > Security > Security Events: the audit log, newest first — logins (success, failed, locked), logouts, password/code/PIN changes, Clear Notifications, approvals approved/refused, Void Bill, Running Order Cancel, Cash Out short/over and offline review, refunds, menu changes, two-factor and auto-lock changes, session revoke. Search text and kind filter apply on the server. No role can edit or delete an event. Manager only.",
    request: z.object({
      ...managerAuth,
      search: z.string().trim().max(80).default(""),
      kind: z.string().trim().max(40).default("all"),
    }),
    response: z.object({
      events: z.array(
        z.object({
          id: z.number(),
          kind: z.string(),
          role: z.string(),
          branchCode: z.string(),
          branchName: z.string(),
          title: z.string(),
          detail: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const branches = await loadBranches(ctx);
      const rows = await db
        .select()
        .from(schema.securityEvents)
        .orderBy(desc(schema.securityEvents.id))
        .limit(1000);
      const needle = args.search.toLowerCase();
      const events = rows
        .filter((e) => args.kind === "all" || e.kind === args.kind)
        .filter((e) => {
          if (!needle) return true;
          const branchName = e.branchCode
            ? branchNameOf(e.branchCode, branches)
            : "";
          return `${e.title} ${e.detail} ${e.role} ${e.kind} ${branchName}`
            .toLowerCase()
            .includes(needle);
        })
        .slice(0, 200)
        .map((e) => ({
          id: e.id,
          kind: e.kind,
          role: e.role,
          branchCode: e.branchCode,
          branchName: e.branchCode
            ? branchNameOf(e.branchCode, branches)
            : "",
          title: e.title,
          detail: e.detail,
          createdAt: e.createdAt.toISOString(),
        }));
      return { events };
    },
  }),

  listActiveSessions: defineAction({
    description:
      "Owner/Manager Settings > Security > Active Sessions: every live login session — Owner/Manager, Accounts, Store Keeper and branches — with role, branch, device/browser label from login, login time, last active time and expiry; the caller's own session is marked current. Manager only.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      sessions: z.array(
        z.object({
          id: z.number(),
          role: z.string(),
          roleLabel: z.string(),
          branchCode: z.string(),
          branchName: z.string(),
          device: z.string(),
          createdAt: z.string(),
          lastSeenAt: z.string(),
          expiresAt: z.string(),
          current: z.boolean(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const branches = await loadBranches(ctx);
      const current = await findAuthSession(ctx, args.token);
      const rows = (await db.select().from(schema.authSessions))
        .filter((s) => !s.revokedAt)
        .sort((a, b) => b.lastSeenAt.getTime() - a.lastSeenAt.getTime());
      return {
        sessions: rows.map((s) => ({
          id: s.id,
          role: s.role,
          roleLabel:
            SECURITY_ROLE_LABELS[s.role as SecurityRole] ?? s.role,
          branchCode: s.branchCode,
          branchName: s.branchCode
            ? branchNameOf(s.branchCode, branches)
            : "",
          device: s.device,
          createdAt: s.createdAt.toISOString(),
          lastSeenAt: s.lastSeenAt.toISOString(),
          expiresAt: s.expiresAt.toISOString(),
          current: current?.id === s.id,
        })),
      };
    },
  }),

  revokeSession: defineAction({
    description:
      "Owner/Manager Settings > Security > Active Sessions: ends one login session at once — that device must log in again; its token stops working on the server immediately. Manager only.",
    request: z.object({
      ...managerAuth,
      sessionId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.boolean(), wasCurrent: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.authSessions)
        .where(eq(schema.authSessions.id, args.sessionId))
        .limit(1);
      const row = rows[0];
      if (!row || row.revokedAt) {
        throw new Error("This session is already ended.");
      }
      const current = await findAuthSession(ctx, args.token);
      await db
        .update(schema.authSessions)
        .set({ revokedAt: new Date() })
        .where(eq(schema.authSessions.id, row.id));
      const branches = await loadBranches(ctx);
      await logSecurityEvent(ctx, {
        kind: "session_revoked",
        role: "manager",
        branchCode: row.branchCode,
        title: "Session ended by Owner / Manager",
        detail: `${SECURITY_ROLE_LABELS[row.role as SecurityRole] ?? row.role}${row.branchCode ? ` · Lofty ${branchNameOf(row.branchCode, branches)} Branch` : ""}${row.device ? ` · ${row.device}` : ""}`,
      });
      ctx.invalidateQueries();
      return { ok: true, wasCurrent: current?.id === row.id };
    },
  }),

  logoutAllDevices: defineAction({
    description:
      "Owner/Manager Settings > Security > Active Sessions: Logout All Other Devices — every live session except this Owner/Manager device ends at once (branches, Accounts, Store Keeper and other manager devices must log in again). Manager only.",
    request: z.object({ ...managerAuth }),
    response: z.object({ ok: z.boolean(), revokedCount: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const current = await findAuthSession(ctx, args.token);
      const revokedCount = await revokeSessions(ctx, {
        exceptId: current?.id,
      });
      await logSecurityEvent(ctx, {
        kind: "logout_all",
        role: "manager",
        title: "Logout all other devices",
        detail: `${revokedCount} session${revokedCount === 1 ? "" : "s"} ended by Owner / Manager.`,
      });
      ctx.invalidateQueries();
      return { ok: true, revokedCount };
    },
  }),

  setSecurityAutoLock: defineAction({
    description:
      "Owner/Manager Settings > Security > Auto-Lock is locked on Never (owner order 2026-12-20): the Owner/Manager stays logged in until Logout is pressed — no time is ever saved and nobody is put out by time passing, on phone or computer. The current manager password is required to save. Manager only.",
    request: z.object({
      ...managerAuth,
      minutes: z.union([
        z.literal(0),
        z.literal(1),
        z.literal(5),
        z.literal(15),
        z.literal(30),
      ]),
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
    }),
    response: z.object({ ok: z.boolean(), autoLockMinutes: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          "Current manager password is wrong. Auto-Lock was not changed.",
        );
      }
      // Band (locked) Never: koi waqt kabhi save nahi hota —
      // jo bhi chuna jaye, Auto-Lock Never hi rehta hai aur
      // setting hilti nahi (owner order 2026-12-20).
      void args.minutes;
      await saveSecuritySetting(ctx, "autoLockMinutes", "");
      // This device is in use right now: the new time counts
      // from here, so choosing 1 minute never locks instantly.
      const current = await findAuthSession(ctx, args.token);
      if (current) {
        const db = ctx.db<typeof schema>();
        await db
          .update(schema.authSessions)
          .set({ lastActiveAt: new Date(), lastSeenAt: new Date() })
          .where(eq(schema.authSessions.id, current.id));
      }
      await logSecurityEvent(ctx, {
        kind: "auto_lock_changed",
        role: "manager",
        title: "Auto-Lock changed",
        detail: "Auto-Lock is Never.",
      });
      ctx.invalidateQueries();
      return { ok: true, autoLockMinutes: 0 };
    },
  }),

  startManagerTwoFactorSetup: defineAction({
    description:
      "Owner/Manager Settings > Security > Two-Factor Authentication: starts authenticator-app setup — the current manager password is required; returns the setup secret key and otpauth link to add in Google Authenticator / Microsoft Authenticator / Authy. Nothing turns on until confirmManagerTwoFactor verifies a correct 6-digit code. Manager only.",
    request: z.object({
      ...managerAuth,
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
    }),
    response: z.object({ secret: z.string(), otpauthUrl: z.string() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (await managerTwoFactorEnabled(ctx)) {
        throw new Error(
          "Two-factor authentication is already ON. Turn it off first to set it up again.",
        );
      }
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          "Current manager password is wrong. Two-factor setup was not started.",
        );
      }
      const secret = newTotpSecret();
      await saveSecuritySetting(ctx, "totpPendingSecret", secret);
      await saveSecuritySetting(
        ctx,
        "totpPendingAt",
        String(Date.now()),
      );
      return {
        secret,
        otpauthUrl: `otpauth://totp/Lofty%20POS:Owner%20Manager?secret=${secret}&issuer=Lofty%20POS&digits=6&period=30`,
      };
    },
  }),

  confirmManagerTwoFactor: defineAction({
    description:
      "Owner/Manager Settings > Security > Two-Factor Authentication: verifies the 6-digit authenticator code for the pending setup and turns two-factor authentication ON — Owner/Manager login then asks for the code after the password. Other manager devices are logged out. Manager only.",
    request: z.object({
      ...managerAuth,
      code: z.string().trim().min(1, "Enter the 6-digit code").max(10),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const pending = await securitySetting(ctx, "totpPendingSecret");
      const pendingAt = Number(
        await securitySetting(ctx, "totpPendingAt"),
      );
      if (!pending || Date.now() - pendingAt > 10 * 60 * 1000) {
        throw new Error(
          "Setup time is over. Start two-factor setup again.",
        );
      }
      if (!(await verifyTotp(pending, args.code))) {
        throw new Error(
          "Code is wrong. Open your authenticator app and enter the current 6-digit code. Two-factor authentication was not turned on.",
        );
      }
      await saveSecuritySetting(ctx, "totpSecret", pending);
      await saveSecuritySetting(ctx, "totpEnabled", "1");
      await saveSecuritySetting(ctx, "totpPendingSecret", "");
      await saveSecuritySetting(ctx, "totpPendingAt", "");
      const current = await findAuthSession(ctx, args.token);
      await revokeSessions(ctx, {
        role: "manager",
        exceptId: current?.id,
      });
      await logSecurityEvent(ctx, {
        kind: "two_factor_on",
        role: "manager",
        title: "Two-factor authentication turned ON",
        detail:
          "Owner / Manager login now asks for the authenticator code. Other manager devices were logged out.",
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  disableManagerTwoFactor: defineAction({
    description:
      "Owner/Manager Settings > Security > Two-Factor Authentication: turns two-factor authentication OFF — the current manager password AND a correct authenticator code are both required. Manager only.",
    request: z.object({
      ...managerAuth,
      currentPassword: z
        .string()
        .min(1, "Enter the current manager password")
        .max(60),
      code: z.string().trim().min(1, "Enter the 6-digit code").max(10),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      if (!(await managerTwoFactorEnabled(ctx))) {
        throw new Error("Two-factor authentication is already OFF.");
      }
      if (!(await checkManagerPassword(ctx, args.currentPassword))) {
        throw new Error(
          "Current manager password is wrong. Two-factor authentication stays ON.",
        );
      }
      const secret = await securitySetting(ctx, "totpSecret");
      if (!(await verifyTotp(secret, args.code))) {
        throw new Error(
          "Code is wrong. Two-factor authentication stays ON.",
        );
      }
      await saveSecuritySetting(ctx, "totpSecret", "");
      await saveSecuritySetting(ctx, "totpEnabled", "");
      await saveSecuritySetting(ctx, "totpPendingSecret", "");
      await saveSecuritySetting(ctx, "totpPendingAt", "");
      await logSecurityEvent(ctx, {
        kind: "two_factor_off",
        role: "manager",
        title: "Two-factor authentication turned OFF",
        detail: "Turned off by Owner / Manager with password + code.",
      });
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  touchManagerSession: defineAction({
    description:
      "Owner/Manager auto-lock heartbeat from real user touch (tap/key) on the dashboard: moves the session's last-active time so Auto-Lock counts idle time only. Dashboard polling never calls this. Manager only.",
    request: z.object({ ...managerAuth }),
    response: z.object({ ok: z.boolean(), autoLockMinutes: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const current = await findAuthSession(ctx, args.token);
      if (current) {
        const db = ctx.db<typeof schema>();
        await db
          .update(schema.authSessions)
          .set({ lastActiveAt: new Date(), lastSeenAt: new Date() })
          .where(eq(schema.authSessions.id, current.id));
      }
      return {
        ok: true,
        autoLockMinutes: await managerAutoLockMinutes(ctx),
      };
    },
  }),

  logoutSession: defineAction({
    description:
      "Ends the caller's own login session on the server (any role) and records the logout in Security Events. The device clears its saved login either way; an unknown or already-ended token still answers ok.",
    request: z.object({ token: z.string().trim().min(1).max(200) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const session = await findAuthSession(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const tokenHash = await sha256(
        `lofty-session-token:${args.token}`,
      );
      if (session) {
        // Is parchi ki saari copies band — koi copy reh jaye
        // to Logout ke baad parchi dobara zinda na ho.
        await db
          .update(schema.authSessions)
          .set({ revokedAt: new Date() })
          .where(eq(schema.authSessions.tokenHash, tokenHash));
        const role = session.role as SecurityRole;
        await logSecurityEvent(ctx, {
          kind: "logout",
          role,
          branchCode: session.branchCode,
          title: `${SECURITY_ROLE_LABELS[role] ?? session.role} logout`,
          detail: session.branchCode
            ? `Lofty ${branchNameOf(session.branchCode, await loadBranches(ctx))} Branch${session.device ? ` · ${session.device}` : ""}`
            : session.device,
        });
        ctx.invalidateQueries();
      } else {
        // Copy gayab ho (server data file nayi) lekin parchi
        // mohar wali ho to band wali copy likh do — khud
        // Logout dabane ke baad woh parchi kabhi wapas andar
        // na aaye. Sirf khud Logout par bahar, aur Logout
        // pakka band.
        const verified = await verifySignedSessionToken(ctx, args.token);
        if (verified && !(await sessionTokenRevoked(ctx, args.token))) {
          await insertAuthSessionRow(
            ctx,
            args.token,
            verified.role,
            verified.branchCode,
            "",
          );
          await db
            .update(schema.authSessions)
            .set({ revokedAt: new Date() })
            .where(eq(schema.authSessions.tokenHash, tokenHash));
          ctx.invalidateQueries();
        }
      }
      return { ok: true };
    },
  }),

  getShiftStatus: defineAction({
    description:
      "Cash In gate for the logged-in branch: whether punching and all options are open (Cash In done for this shift) or locked until Cash In, with the last Cash In amount/time and last Cash Out time. Branch Logout is direct with no password.",
    request: z.object({ ...branchAuth }),
    // Aaj ki Daily Inventory sheet bhi isi jawab ke saath jaati
    // hai: branch login/home par yeh jawab device par save ho
    // jata hai, to internet band honay par Daily Inventory
    // form saare items ke saath device se khul jata hai —
    // pehle inventory online khole baghair offline kholne par
    // laal error aata tha (owner screenshot 2026-12-17).
    // Form kholna phir bhi worker PIN se hi hota hai; yeh
    // sirf device copy hai.
    response: shiftStatusSchema.extend({
      inventorySheet: inventorySheetSchema.optional(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const shift = await loadShiftStatus(ctx, branch);
      let inventorySheet: InventorySheet | undefined;
      try {
        inventorySheet = await buildInventorySheet(
          ctx,
          branch,
          bahrainDayKey(new Date()),
        );
      } catch {
        inventorySheet = undefined;
      }
      return { ...shift, inventorySheet };
    },
  }),

  addCashMovement: defineAction({
    description:
      "Records cash put into the drawer (Cash In, counted note by note from BD 20 down to 25 fils; this opens punching and all options for the shift and returns the saved Cash In receipt details — number, exact time, denomination count and total — so the Cash In receipt prints straight away) or cash taken out on an entry, with a reason. A denomination count is totalled on the server. Cash Out entries need Cash In first. Once Cash In is done it stays locked until Cash Out closes the shift — a second Cash In is refused until then.",
    request: z.object({
      ...branchAuth,
      kind: z.enum(["in", "out"]),
      amountFils: z.number().int().min(0).max(10000000),
      reason: z.string().trim().min(1, "Enter a reason").max(120),
      denominations: z.array(denominationSchema).max(20).default([]),
      pin: z.string().trim().max(12).default(""),
      clientRef: z.string().trim().max(80).default(""),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({
      id: z.number(),
      amountFils: z.number(),
      // The saved entry exactly as stored, so a Cash In receipt can
      // print from server figures (number, time, count, total).
      reason: z.string(),
      createdAt: z.string(),
      denominations: z.array(denominationSchema),
      shift: shiftStatusSchema,
    }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.clientRef,
      );
      if (args.clientRef) {
        const db0 = ctx.db<typeof schema>();
        const existing = await db0
          .select()
          .from(schema.cashMovements)
          .where(
            and(
              eq(schema.cashMovements.branchCode, branch.code),
              eq(schema.cashMovements.clientRef, args.clientRef),
            ),
          )
          .limit(1);
        if (existing[0]) {
          const row = existing[0];
          return {
            id: row.id,
            amountFils: row.amountFils,
            reason: row.reason,
            createdAt: row.createdAt.toISOString(),
            denominations: parseDenominations(row.denominations),
            shift: await loadShiftStatus(ctx, branch),
          };
        }
      }
      // Cash In is the key that opens the shift and needs the worker
      // PIN; taking cash out on an entry needs the shift open first.
      // Once Cash In is done it stays locked until Cash Out closes
      // the shift, so a second Cash In is refused until then (the
      // screen shows it dim and not clickable the same way).
      const gateOpen =
        args.kind === "out"
          ? await cashEntryGate(
              ctx,
              branch,
              args.clientCreatedAt,
              args.clientRef,
            )
          : true;
      // Jab tak Cash Out nahi hua, Cash In wala option hi nahi aata:
      // a shift already open (Cash In done, Cash Out pending — chahe
      // raat 1, 2 ya 3 baje ho) refuses a second Cash In outright.
      if (
        args.kind === "in" &&
        (await loadShiftStatus(ctx, branch)).shiftPending
      ) {
        // Queued offline Cash In syncing late, and that same
        // Cash In (same amount) already saved in this open
        // shift: finished work — clear as synced, never
        // pending forever, and never counted twice in the
        // drawer. Sync atka fix (2026-12-20): pehle sirf 15
        // minute ke andar wali nakal saaf hoti thi; server
        // sust/jaag raha ho ya phone dair se khulay to wahi
        // Cash In "already done" par refused likha jata tha
        // aur pending atka rehta tha. Ab is khuli shift ki
        // wahi raqam wali Cash In pehle se save ho to nakal
        // saaf ho jati hai, chahe kitni dair baad aaye.
        if (args.clientCreatedAt) {
          const dbDup = ctx.db<typeof schema>();
          const countedDup = cleanDenominations(args.denominations);
          const amountDup = countedDup.length
            ? denominationsTotalFils(countedDup)
            : args.amountFils;
          const [recentIns, lastOutRows] = await Promise.all([
            dbDup
              .select()
              .from(schema.cashMovements)
              .where(
                and(
                  eq(schema.cashMovements.branchCode, branch.code),
                  eq(schema.cashMovements.kind, "in"),
                ),
              )
              .orderBy(desc(schema.cashMovements.id))
              .limit(10),
            dbDup
              .select({ createdAt: schema.cashSummaries.createdAt })
              .from(schema.cashSummaries)
              .where(eq(schema.cashSummaries.branchCode, branch.code))
              .orderBy(desc(schema.cashSummaries.id))
              .limit(1),
          ]);
          const lastOutAt = lastOutRows[0]?.createdAt;
          const dup = recentIns.find(
            (r) =>
              r.amountFils === amountDup &&
              (!lastOutAt || r.createdAt.getTime() > lastOutAt.getTime()),
          );
          if (dup) {
            return {
              id: dup.id,
              amountFils: dup.amountFils,
              reason: dup.reason,
              createdAt: dup.createdAt.toISOString(),
              denominations: parseDenominations(dup.denominations),
              shift: await loadShiftStatus(ctx, branch),
            };
          }
          // Device queue wali Cash In dair se aaye aur shift
          // pehle se khula ho (raqam alag ho tab bhi): doosri
          // Cash In nahi banti, lekin entry pending mein atki
          // bhi nahi rehti aur peeche walay bill rukte nahi —
          // khuli shift wali Cash In hi jawab hai, manager ko
          // review ki khabar jaati hai.
          if (replayStampPlausible(args.clientCreatedAt, args.clientRef)) {
            const openIn = recentIns.find(
              (r) =>
                !lastOutAt ||
                r.createdAt.getTime() > lastOutAt.getTime(),
            );
            if (openIn) {
              await logOfflineEntryReview(
                ctx,
                branch,
                `Offline Cash In synced — Lofty ${branch.name} Branch`,
                `Device Cash In BD ${(amountDup / 1000).toFixed(3)} arrived after this shift was already open with Cash In BD ${(openIn.amountFils / 1000).toFixed(3)}. No second Cash In was saved; manager review.`,
              );
              return {
                id: openIn.id,
                amountFils: openIn.amountFils,
                reason: openIn.reason,
                createdAt: openIn.createdAt.toISOString(),
                denominations: parseDenominations(openIn.denominations),
                shift: await loadShiftStatus(ctx, branch),
              };
            }
          }
        }
        throw new Error(
          "Cash In is already done for this shift. Cash Out first — then Cash In opens again for the next shift.",
        );
      }
      if (
        args.kind === "in" &&
        // Device queue wali Cash In dabane ke waqt code pad
        // par check ho chuki thi; manager beech mein code
        // badal de to woh entry hamesha refused atki rehti
        // thi aur peeche walay bill bhi ruk jate thay. Mohar
        // wali entry (code saath aaya ho) save hoti hai;
        // seedha online Cash In waisa hi code maangta hai.
        !(
          replayStampPlausible(args.clientCreatedAt, args.clientRef) &&
          args.pin
        ) &&
        !(await checkShiftCodeAt(ctx, args.pin, clientDate(args.clientCreatedAt)))
      ) {
        throw new Error(
          `${BRANCH_CODE_LABELS[shiftCodeKindAt(clientDate(args.clientCreatedAt))]} is wrong. Cash In was not saved — enter the correct code.`,
        );
      }
      const db = ctx.db<typeof schema>();
      const counted = cleanDenominations(args.denominations);
      const amountFils = counted.length
        ? denominationsTotalFils(counted)
        : args.amountFils;
      if (amountFils <= 0) {
        throw new Error(
          args.kind === "in"
            ? "Count the cash first — enter how many of each note and coin."
            : "Enter an amount, e.g. 5.000",
        );
      }
      // Ghari peeche ho to Cash In band na rahe (bug check
      // 2026-12-19): shift khula ya band, ye Cash In aur Cash
      // Out ke waqt ke muqablay se banta hai. Device ki ghari
      // peeche ho to naya Cash In puranay Cash Out se pehle ka
      // likha jata tha — Cash In save, receipt bhi, lekin menu
      // band ka band. Naya Cash In hamesha aakhri Cash Out ke
      // baad ka likha jayega.
      let movementAt = clientDate(args.clientCreatedAt);
      let cashInClaimKey = "";
      if (args.kind === "in" && !args.clientCreatedAt) {
        // Poora check v289 band: do jagah se ek saath
        // Cash In dabay to ek hi banta hai, dohra Cash In
        // drawer ka hisaab kabhi nahi bigaadta.
        const lastOutIdRows = await db
          .select({ id: schema.cashSummaries.id })
          .from(schema.cashSummaries)
          .where(eq(schema.cashSummaries.branchCode, branch.code))
          .orderBy(desc(schema.cashSummaries.id))
          .limit(1);
        cashInClaimKey = `shiftClaim:in:${branch.code}:${lastOutIdRows[0]?.id ?? 0}`;
        if (!(await claimShiftOnce(ctx, cashInClaimKey))) {
          throw new Error(
            "Cash In is already done for this shift. Cash Out first — then Cash In opens again for the next shift.",
          );
        }
      }
      if (args.kind === "in") {
        const lastOutRows = await db
          .select({ createdAt: schema.cashSummaries.createdAt })
          .from(schema.cashSummaries)
          .where(eq(schema.cashSummaries.branchCode, branch.code))
          .orderBy(desc(schema.cashSummaries.id))
          .limit(1);
        const lastOutAt = lastOutRows[0]?.createdAt;
        if (
          lastOutAt &&
          movementAt.getTime() <= lastOutAt.getTime() &&
          // Cash Out is Cash In se bohot baad ka hai to ye
          // purani shift ki Cash In hai: dair se sync ho kar
          // band shift dobara nahi kholegi. Sirf choti ghari
          // ki galti par waqt aage hota hai.
          lastOutAt.getTime() - movementAt.getTime() <= 5 * 60 * 1000
        )
          movementAt = new Date(lastOutAt.getTime() + 1000);
      }
      let row: typeof schema.cashMovements.$inferSelect | undefined;
      try {
        const insertedMovement = await db
          .insert(schema.cashMovements)
          .values({
            branchCode: branch.code,
            kind: args.kind,
            amountFils,
            reason: args.reason,
            denominations: counted.length ? JSON.stringify(counted) : "",
            clientRef: args.clientRef,
            createdAt: movementAt,
          })
          .returning();
        row = insertedMovement[0];
      } catch (e) {
        if (cashInClaimKey) await releaseShiftClaim(ctx, cashInClaimKey);
        throw e;
      }
      if (!gateOpen)
        await logOfflineEntryReview(
          ctx,
          branch,
          `Offline cash entry synced — Lofty ${branch.name} Branch`,
          `Cash Out entry BD ${(amountFils / 1000).toFixed(3)} · ${args.reason} · Done on the device while internet was off; the shift was closed on the server when it synced, so it was saved for manager review instead of being lost.`,
        );
      ctx.invalidateQueries();
      return {
        id: row?.id ?? 0,
        amountFils,
        reason: args.reason,
        createdAt: (row?.createdAt ?? new Date()).toISOString(),
        denominations: counted,
        shift: await loadShiftStatus(ctx, branch),
      };
    },
  }),

  listCashMovements: defineAction({
    description:
      "Lists the logged-in branch's recent cash in/out drawer entries with today's in and out totals (Bahrain time).",
    request: z.object({ ...branchAuth }),
    response: z.object({
      movements: z.array(
        z.object({
          id: z.number(),
          kind: z.enum(["in", "out"]),
          amountFils: z.number(),
          reason: z.string(),
          createdAt: z.string(),
          denominations: z.array(denominationSchema),
        }),
      ),
      todayInFils: z.number(),
      todayOutFils: z.number(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.cashMovements)
        .where(eq(schema.cashMovements.branchCode, branch.code))
        .orderBy(desc(schema.cashMovements.id))
        .limit(60);
      const todayKey = bahrainDayKey(new Date());
      // Poora check v289 band: aaj ka Cash In / Cash Out
      // entry wala hisaab poore din ka hai. Pehle sirf
      // aakhri 60 entry mein se gina jata tha — din mein
      // 60 se zyada entry hon to aaj ka hisaab kam
      // dikhta tha.
      const todayRows = await db
        .select()
        .from(schema.cashMovements)
        .where(
          and(
            eq(schema.cashMovements.branchCode, branch.code),
            sql`created_at >= ${bahrainDayStart(0).getTime()}`,
          ),
        );
      const today = todayRows.filter(
        (r) => bahrainDayKey(r.createdAt) === todayKey,
      );
      return {
        movements: rows.map((r) => ({
          id: r.id,
          kind: r.kind,
          amountFils: r.amountFils,
          reason: r.reason,
          createdAt: r.createdAt.toISOString(),
          denominations: parseDenominations(r.denominations),
        })),
        todayInFils: today
          .filter((r) => r.kind === "in")
          .reduce((s, r) => s + r.amountFils, 0),
        todayOutFils: today
          .filter((r) => r.kind === "out")
          .reduce((s, r) => s + r.amountFils, 0),
      };
    },
  }),

  getCashSummary: defineAction({
    description:
      "Cash Out picture for the logged-in branch's current shift — everything since the last Cash Out, across midnight, so a shift that was never cashed out keeps its full sale: sales split by Cash, Card, BenefitPay, Apple Pay, Talabat, Jahez and more, cash in, cash sales, cash out entries, expected drawer cash, void bills and cancelled orders, plus when the shift's Cash In was done, and each payment way's punched bills (bill number, time, amount) for its Details list. Preview only; nothing is saved.",
    request: z.object({ ...branchAuth }),
    response: z.object({ summary: cashSummarySchema }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      return { summary: await buildCashSummary(ctx, branch, [], "") };
    },
  }),

  saveCashOut: defineAction({
    description:
      "Cash Out: the worker counts the drawer note by note (BD 20 down to 25 fils); this saves the count against the expected cash and returns the one full cash summary bill with the sales split, difference, void bills and cancelled orders. If the counted cash is SHORT or OVER, the manager code is required first, the same as Void Bill: the branch sheet shows the amount big and clear with the required Reason / Incident Report box and ABC keyboard below, the worker writes the reason there and sends the request to the Owner/Manager section, then the Waiting for manager sheet shows with Back and Done on (only masked dots show while the manager types, and Logout is direct, no password), but while the approval is pending punching, Pickup, Cash In and every other work option stay dim and disabled — only Cash Out (reopens the waiting sheet) and Logout stay bright — until the manager enters the correct Cash Out code there (the Reason / Incident Report is written by the worker at the branch before sending and shown to the manager read-only), then the branch presses Finish Cash Out and it saves with that approved request (approvalId) tied to the exact counted / expected / difference figures and the summary bill comes up — Cash Out never saves by itself, only on a press, or the manager refuses and the count screen returns for a recount. Reload / re-login to the same branch while pending returns to the same locked state. Without approval and the written reason, a short/over Cash Out is not saved. The summary bill itself writes the SHORT by BD X.XXX / OVER by BD X.XXX line and, under it, the branch worker's Reason / Incident Report — on the branch receipt, its print and download, and the Manager Cash Out bill alike; an exact Cash Out bill carries neither line. The manager password can also be given directly (managerPassword) instead of an approval, with the branch worker's Reason / Incident Report in reason — both are required that way too. An exact Cash Out (difference 0) needs no manager code and no approval screen; saving Cash Out closes any older waiting / manager-approved short/over request for that branch from before this Cash Out, and that earlier short/over count keeps its notification in the Manager and Accounts bell (it never disappears and never stays waiting forever). Cash Out closes the shift — punching and all options lock again until the next Cash In. Top dashboard Total Sale: this Cash Out alone does not remove the top total — it stays until every active branch has cashed out (branch count from the live branch list); this branch stays done and any sale it punches after this Cash Out is next-day sale held out of the top until every branch has cashed out; when this is the last branch, the new day starts, the top resets and the held next-day sale shows (topSaleReset true), with old bills kept in history/reports.",
    request: z.object({
      ...branchAuth,
      workerName: z.string().trim().max(60).default(""),
      denominations: z.array(denominationSchema).max(20),
      managerPassword: z.string().max(60).default(""),
      approvalId: z.number().int().min(0).default(0),
      // Branch worker's Reason / Incident Report for the
      // direct-code path (no approval request). With an
      // approvalId the reason comes from the approved request
      // instead. Required either way when the cash is
      // short/over; exact cash needs no reason and stores none.
      reason: z.string().trim().max(1000).default(""),
      // Cancel reason option selected at the branch (Guest
      // Care / Guest Request / Manager Decision / IR) for
      // the direct-code / offline paths; with an approvalId
      // it comes from the approved request.
      reasonOption: reasonOptionField,
      clientRef: z.string().trim().max(80).default(""),
      // Internet band honay par device queue mein save hua
      // Cash Out (owner order 2026-12-17: offline mein sab
      // kaam kare, koi option band na ho). Short/over par
      // branch worker ki likhi Reason / Incident Report saath
      // aati hai aur summary bill par SHORT/OVER line ke neeche
      // wahi reason likha aata hai — manager ko sync par sab
      // saaf dikhta hai. Internet hote hue short/over par
      // manager code wali approval waisi hi rehti hai; yeh
      // raasta sirf device queue se sync honay walay Cash Out
      // ke liye hai.
      offlineQueued: z.boolean().default(false),
      clientCreatedAt: clientCreatedAtField,
    }),
    response: z.object({
      summary: cashSummarySchema,
      shift: shiftStatusSchema,
      // Top dashboard Total Sale after this Cash Out: how many of
      // all active branches are done, and whether this Cash Out
      // was the last one and reset the top total to zero.
      topCycle: topSaleCycleSchema,
      topSaleReset: z.boolean(),
    }),
    async handler(ctx, args) {
      const branch = await requireBranchForCashReplay(
        ctx,
        args.branchCode,
        args.token,
        args.clientCreatedAt,
        args.clientRef,
      );
      const db = ctx.db<typeof schema>();
      if (args.clientRef) {
        const existing = await db
          .select()
          .from(schema.cashSummaries)
          .where(
            and(
              eq(schema.cashSummaries.branchCode, branch.code),
              eq(schema.cashSummaries.clientRef, args.clientRef),
            ),
          )
          .limit(1);
        if (existing[0]) {
          const parsed = cashSummarySchema.safeParse(
            JSON.parse(existing[0].snapshot || "{}") as unknown,
          );
          if (parsed.success) {
            const allBillRows = await db.select().from(schema.bills);
            const top = await loadTopSaleCycle(
              ctx,
              await loadBranches(ctx),
              allBillRows,
            );
            return {
              summary: withDemoSummaryPhone(parsed.data),
              shift: await loadShiftStatus(ctx, branch),
              topCycle: top.cycle,
              topSaleReset: false,
            };
          }
        }
      }
      const counted = cleanDenominations(args.denominations);
      // Device queue wala Cash Out (branch par dabaa hua)
      // shift band milne par bhi gum nahi hota: pehle
      // "Cash In first." par woh entry khud clear ho jati
      // thi — Cash Out hua bhi, system mein dikha bhi nahi
      // (owner video 2026-12-20). Ab woh summary ke saath
      // save hota hai aur manager ko review ki khabar jaati
      // hai. Seedha online Cash Out (mohar ke baghair)
      // waisa hi Cash In maangta hai.
      let replayClosedShift = false;
      if (!(await shiftIsOpen(ctx, branch))) {
        // Queued offline Cash Out syncing after this shift's
        // Cash Out already saved: same count = finished work,
        // clear as synced with the saved summary bill. A
        // different count for an already-closed shift cannot
        // save twice — refuse with the plain reason (the Sync
        // status now shows it), never a blind "server refused".
        if (args.clientCreatedAt) {
          const at = clientDate(args.clientCreatedAt);
          const countedFils = denominationsTotalFils(counted);
          const recent = await db
            .select()
            .from(schema.cashSummaries)
            .where(eq(schema.cashSummaries.branchCode, branch.code))
            .orderBy(desc(schema.cashSummaries.id))
            .limit(5);
          const dup = recent.find(
            (r) =>
              r.countedFils === countedFils &&
              r.createdAt.getTime() >= at.getTime() - 5 * 60 * 1000,
          );
          if (dup) {
            const parsed = cashSummarySchema.safeParse(
              JSON.parse(dup.snapshot || "{}") as unknown,
            );
            if (parsed.success) {
              const allBillRows = await db.select().from(schema.bills);
              const top = await loadTopSaleCycle(
                ctx,
                await loadBranches(ctx),
                allBillRows,
              );
              return {
                summary: withDemoSummaryPhone(parsed.data),
                shift: await loadShiftStatus(ctx, branch),
                topCycle: top.cycle,
                topSaleReset: false,
              };
            }
          }
          if (await shiftWasOpenAt(ctx, branch, at)) {
            throw new Error(
              "Cash Out is already saved for this shift. This pending Cash Out count is different, so it was not saved again — manager can check it in Offline & Backup.",
            );
          }
        }
        if (
          args.offlineQueued &&
          replayStampPlausible(args.clientCreatedAt, args.clientRef)
        ) {
          replayClosedShift = true;
        } else {
          throw new Error("Cash In first.");
        }
      }
      const summary = await buildCashSummary(
        ctx,
        branch,
        counted,
        args.workerName,
        // Queue wala Cash Out sirf apne dabane ke waqt tak
        // ka hisaab band karta hai, baad wali sale nahi.
        replayStampPlausible(args.clientCreatedAt, args.clientRef)
          ? clientDate(args.clientCreatedAt).getTime()
          : 0,
      );
      // Short/over gate (owner rule 2026-12-16): any difference
      // needs the manager code, approved in the Manager section
      // for these exact figures, and the branch worker's written
      // Reason / Incident Report. Exact cash needs neither.
      let reason = "";
      let reasonOption = "";
      let offlineReview = false;
      if (summary.differenceFils !== 0) {
        const shortOver =
          summary.differenceFils < 0
            ? `SHORT by BD ${(-summary.differenceFils / 1000).toFixed(3)}`
            : `OVER by BD ${(summary.differenceFils / 1000).toFixed(3)}`;
        const offlineStampOk =
          args.offlineQueued && args.clientRef
            ? await plausibleOfflineCashOutStamp(
                ctx,
                branch,
                args.clientCreatedAt,
              )
            : false;
        if (replayClosedShift) {
          // Dabaa hua Cash Out, shift server par band mila:
          // summary save, manager review — entry gum nahi.
          offlineReview = true;
          reasonOption = isApprovalReasonOption(args.reasonOption)
            ? args.reasonOption
            : "";
          reason =
            args.reason ||
            "Offline Cash Out — pressed on the device while internet was off; the shift was closed on the server when it synced. Manager review.";
        } else if (args.approvalId > 0) {
          const approval = await loadVoidApproval(ctx, args.approvalId);
          if (
            !approval ||
            approval.status !== "approved" ||
            approval.branchCode !== branch.code ||
            approval.kind !== "cashout" ||
            approval.countedFils !== summary.countedFils ||
            approval.expectedFils !== summary.expectedCashFils ||
            approval.differenceFils !== summary.differenceFils
          ) {
            throw new Error(
              `Cash is ${shortOver}. Manager approval is not ready for this count — Cash Out was not saved. The worker must write the Reason / Incident Report at the branch and the manager must enter the correct code in the Manager section first.`,
            );
          }
          reason = approval.managerReason.trim() || args.reason;
          reasonOption = approval.reasonOption;
          if (!isApprovalReasonOption(reasonOption)) {
            throw new Error(
              `Cash is ${shortOver}. Select the reason first — Guest Care, Guest Request, Manager Decision or IR — at the branch Cash Out screen. Cash Out was not saved.`,
            );
          }
          if (!reason) {
            throw new Error(
              `Cash is ${shortOver}. Manager approval is not ready for this count — Cash Out was not saved. The worker must write the Reason / Incident Report at the branch and the manager must enter the correct code in the Manager section first.`,
            );
          }
        } else if (
          offlineStampOk &&
          // Mistake fix 2026-12-18: the offline path now also
          // needs the device-queue replay stamp (clientCreatedAt,
          // stamped only when the queue syncs). A direct online
          // call that only sets offlineQueued + reason no longer
          // skips the manager code — it falls to the code check
          // below like every online short/over Cash Out.
          args.clientCreatedAt &&
          args.reason &&
          isApprovalReasonOption(args.reasonOption)
        ) {
          reasonOption = args.reasonOption;
          // Offline short/over Cash Out: branch reason lazmi hai
          // aur entry device queue se aayi hai (clientRef) — bina
          // reason ke yeh raasta band hai, aur sync par manager
          // review record bhi banta hai (neeche).
          offlineReview = true;
          reason = args.reason;
        } else if (offlineStampOk) {
          // Sync fix (owner video 2026-12-17): count device par
          // exact tha, is liye reason likha hi nahi gaya, lekin
          // sync tak server figures badal gaye (queued bills
          // pehle sync hue / sale aage badhi) aur Cash Out
          // short/over ban gaya. Pehle yeh entry hamesha
          // "Manager code is required" par refuse hoti thi aur
          // Sync kabhi clear nahi kar sakta tha. Ab device
          // queue se aayi entry (clientCreatedAt sirf sync
          // replay stamp karta hai, direct online call mein
          // nahi aata) save hoti hai, summary bill par
          // SHORT/OVER + yeh reason likhta hai, aur manager
          // review record bhi banta hai (neeche).
          offlineReview = true;
          reasonOption = isApprovalReasonOption(args.reasonOption)
            ? args.reasonOption
            : "";
          reason =
            args.reason ||
            "Offline Cash Out — count was exact on the device; difference found on sync. Manager review.";
        } else if (
          !(await checkApprovalCodeLimited(
            ctx,
            "cashout",
            branch,
            args.managerPassword,
            "Cash Out was not saved.",
          ))
        ) {
          throw new Error(
            `Cash is ${shortOver}. Manager code is required — Cash Out was not saved. Write the Reason / Incident Report at the branch, send the request and the manager will enter the code in the Manager section.`,
          );
        } else if (!args.reason) {
          throw new Error(
            `Cash is ${shortOver}. Manager code is required — Cash Out was not saved. The Reason / Incident Report must also be written at the branch before approving.`,
          );
        } else if (!isApprovalReasonOption(args.reasonOption)) {
          throw new Error(
            `Cash is ${shortOver}. Select the reason first — Guest Care, Guest Request, Manager Decision or IR. Cash Out was not saved.`,
          );
        } else {
          reason = args.reason;
          reasonOption = args.reasonOption;
        }
      }
      // Ghari peeche ho to Cash Out ke baad shift band hi
      // rahe (bug check 2026-12-19, Cash In wali hi wajah):
      // Cash Out hamesha aakhri Cash In ke baad ka likha
      // jayega, warna menu khula ka khula reh jata tha.
      let summaryAt = clientDate(args.clientCreatedAt);
      const lastInRows = await db
        .select({
          id: schema.cashMovements.id,
          createdAt: schema.cashMovements.createdAt,
        })
        .from(schema.cashMovements)
        .where(
          and(
            eq(schema.cashMovements.branchCode, branch.code),
            eq(schema.cashMovements.kind, "in"),
          ),
        )
        .orderBy(desc(schema.cashMovements.id))
        .limit(1);
      const lastInAt = lastInRows[0]?.createdAt;
      if (
        lastInAt &&
        summaryAt.getTime() <= lastInAt.getTime() &&
        // Cash In is Cash Out se bohot baad ki hai to woh
        // nayi shift hai: purana queue wala Cash Out usay
        // band nahi karega (khud Cash Out kabhi nahi, sirf
        // dabane par). Sirf choti ghari ki galti par waqt
        // aage hota hai taake band shift band hi rahe.
        lastInAt.getTime() - summaryAt.getTime() <= 5 * 60 * 1000
      )
        summaryAt = new Date(lastInAt.getTime() + 1000);
      // Poora check v289 band: do jagah se ek saath
      // Finish Cash Out dabay to Cash Out bill ek hi
      // banta hai, dohra bill kabhi nahi.
      let cashOutClaimKey = "";
      if (!args.clientCreatedAt && !args.offlineQueued) {
        cashOutClaimKey = `shiftClaim:out:${branch.code}:${lastInRows[0]?.id ?? 0}`;
        if (!(await claimShiftOnce(ctx, cashOutClaimKey))) {
          throw new Error(
            "Cash Out is already saved for this shift. Refresh — the saved Cash Out bill is in Cash Out Bills.",
          );
        }
      }
      let row: typeof schema.cashSummaries.$inferSelect | undefined;
      try {
        const insertedSummary = await db
          .insert(schema.cashSummaries)
          .values({
          branchCode: branch.code,
          workerName: args.workerName,
          countedFils: summary.countedFils,
          expectedFils: summary.expectedCashFils,
          differenceFils: summary.differenceFils,
          denominations: JSON.stringify(counted),
          snapshot: "",
          // Branch-written reason: kept on the record (so bills
          // saved before it joined the snapshot still read back
          // with it) and written into the snapshot below, on
          // the bill itself under the SHORT/OVER line.
          managerReason: reason,
          reasonOption,
          clientRef: args.clientRef,
          createdAt: summaryAt,
          })
          .returning();
        row = insertedSummary[0];
      } catch (e) {
        if (cashOutClaimKey) await releaseShiftClaim(ctx, cashOutClaimKey);
        throw e;
      }
      if (!row) {
        if (cashOutClaimKey) await releaseShiftClaim(ctx, cashOutClaimKey);
        throw new Error("Cash Out could not be saved. Try again.");
      }
      const saved: CashSummary = {
        ...summary,
        managerReason: reason,
        reasonOption,
        id: row.id,
        generatedAt: row.createdAt.toISOString(),
      };
      await db
        .update(schema.cashSummaries)
        .set({ snapshot: JSON.stringify(saved) })
        .where(eq(schema.cashSummaries.id, row.id));
      // Cash Out save ho gaya to is branch ki purani intezaar
      // wali / manager-approved short/over darkhwast band ho
      // jati hai (owner shikayat 2026-12-23): pehle dobara
      // gin kar exact Cash Out save karne par bhi woh
      // darkhwast hamesha "waiting" rehti thi, aur mana
      // karne par khabar hi gayab ho jati thi. Ab band hui
      // ginti ki khabar ghanti mein rehti hai (upar
      // buildNotifications), aur jis darkhwast se ye Cash
      // Out save hua woh neeche done hoti hai. Offline
      // review wali nayi darkhwast is ke baad banti hai,
      // is liye woh is bandish mein nahi aati.
      await db
        .update(schema.voidApprovals)
        .set({ status: "cancelled", dotCount: 0, updatedAt: new Date() })
        .where(
          and(
            eq(schema.voidApprovals.branchCode, branch.code),
            eq(schema.voidApprovals.kind, "cashout"),
            inArray(schema.voidApprovals.status, ["pending", "approved"]),
            ne(schema.voidApprovals.id, args.approvalId),
            // Sirf is Cash Out se pehle bani darkhwast band
            // hoti hai — purani offline ginti sync ho kar
            // nayi shift ki darkhwast band nahi karti.
            lte(schema.voidApprovals.createdAt, summaryAt),
          ),
        );
      if (offlineReview) {
        // Manager review record: offline short/over Cash Out
        // sync hote hi manager ke approval list mein bhi aa
        // jata hai — count, difference aur branch reason ke
        // saath, taake manager dekh kar review kare. Cash Out
        // summary bill par bhi SHORT/OVER + reason likha hai.
        await db.insert(schema.voidApprovals).values({
          branchCode: branch.code,
          billId: 0,
          kind: "cashout",
          differenceFils: summary.differenceFils,
          countedFils: summary.countedFils,
          expectedFils: summary.expectedCashFils,
          managerReason: `OFFLINE CASH OUT — MANAGER REVIEW: ${reason}`,
          reasonOption,
          status: "pending",
        });
      }
      if (args.approvalId > 0 && summary.differenceFils !== 0) {
        await db
          .update(schema.voidApprovals)
          .set({ status: "done", dotCount: 0, updatedAt: new Date() })
          .where(eq(schema.voidApprovals.id, args.approvalId));
      }
      if (replayClosedShift && summary.differenceFils === 0) {
        await logSecurityEvent(ctx, {
          kind: "cashout_offline_review",
          role: "branch",
          branchCode: branch.code,
          title: `Offline Cash Out synced — Lofty ${branch.name} Branch`,
          detail: `Counted BD ${(summary.countedFils / 1000).toFixed(3)} · Expected BD ${(summary.expectedCashFils / 1000).toFixed(3)} · Pressed on the device while internet was off; the shift was closed on the server when it synced, so the Cash Out summary was saved for manager review instead of disappearing.`,
        });
      }
      if (summary.differenceFils !== 0) {
        await logSecurityEvent(ctx, {
          kind: offlineReview
            ? "cashout_offline_review"
            : "cashout_short_over",
          role: "branch",
          branchCode: branch.code,
          title: `Cash Out ${summary.differenceFils < 0 ? "SHORT" : "OVER"} — Lofty ${branch.name} Branch`,
          detail: `${summary.differenceFils < 0 ? "SHORT" : "OVER"} by BD ${(Math.abs(summary.differenceFils) / 1000).toFixed(3)} · Counted BD ${(summary.countedFils / 1000).toFixed(3)} · Expected BD ${(summary.expectedCashFils / 1000).toFixed(3)}${reasonOption ? ` · Reason: ${reasonOption}` : ""}${offlineReview ? " · Saved offline, manager review waiting" : " · Manager approved"}`,
        });
      }
      // Top Total Sale cycle: if this was the last active branch
      // to Cash Out, the top total resets now (next day starts);
      // otherwise it stays exactly as it was.
      const allBillRows = await db.select().from(schema.bills);
      const top = await loadTopSaleCycle(
        ctx,
        await loadBranches(ctx),
        allBillRows,
      );
      ctx.invalidateQueries();
      return {
        summary: saved,
        shift: await loadShiftStatus(ctx, branch),
        topCycle: top.cycle,
        topSaleReset: top.reset,
      };
    },
  }),

  listCashSummaries: defineAction({
    description:
      "Lists the logged-in branch's saved Cash Out summary bills, newest first, each exactly as it came out so it can be shown, printed or downloaded again. A short/over bill carries its SHORT/OVER by BD X.XXX line and the branch worker's written Reason / Incident Report on the bill itself; an exact Cash Out bill carries neither.",
    request: z.object({ ...branchAuth }),
    response: z.object({ summaries: z.array(cashSummarySchema) }),
    async handler(ctx, args) {
      const branch = await requireBranch(ctx, args.branchCode, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.cashSummaries)
        .where(eq(schema.cashSummaries.branchCode, branch.code))
        .orderBy(desc(schema.cashSummaries.id))
        .limit(30);
      const summaries: CashSummary[] = [];
      for (const row of rows) {
        try {
          const parsed = cashSummarySchema.safeParse(
            JSON.parse(row.snapshot) as unknown,
          );
          if (parsed.success)
            summaries.push({
              ...withDemoSummaryPhone(parsed.data),
              // Bills saved before the reason joined the snapshot
              // get it back from the record, so their receipt,
              // print and download carry it too.
              managerReason: row.managerReason || parsed.data.managerReason,
              reasonOption: row.reasonOption || parsed.data.reasonOption,
            });
        } catch {
          /* a snapshot that no longer parses is skipped, never guessed */
        }
      }
      return { summaries };
    },
  }),

  getManagerPaymentMethods: defineAction({
    description:
      "Owner/Manager Payment Methods option: the punching payment methods list with each method ON or OFF. ON methods show on the punching payment screen in every branch; OFF methods stay hidden there. On Account and Other are deleted and do not show. Manager only — branch and Accounts logins cannot read or change this list here (branches receive the ON list with the punching screen data).",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ methods: z.array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return { methods: await loadPaymentMethods(ctx) };
    },
  }),

  getManagerNotificationSettings: defineAction({
    description:
      "Owner/Manager Notification Settings screen: the saved Push / Email on-off choices for Void Bill approval, Cash short or over alert, Branch offline alert, Low stock alert and Daily sales report. Manager only — branch, Accounts and Store Keeper logins cannot read or change these settings.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({ settings: notificationSettingsSchema }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return { settings: await loadNotificationSettings(ctx) };
    },
  }),

  saveManagerNotificationSettings: defineAction({
    description:
      "Owner/Manager Notification Settings screen, Save Changes button: saves the whole Push / Email on-off set for Void Bill approval, Cash short or over alert, Branch offline alert, Low stock alert and Daily sales report on the server, so the choices stay saved after logout, reload and restart. Manager only.",
    request: z.object({
      token: z.string().max(200),
      settings: notificationSettingsSchema,
    }),
    response: z.object({
      settings: notificationSettingsSchema,
      saved: z.literal(true),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{ settings: NotificationSettings; saved: true }> {
      await requireManager(ctx, args.token);
      await saveSetting(
        ctx,
        "notificationSettingsJson",
        JSON.stringify(args.settings),
      );
      ctx.invalidateQueries();
      return { settings: args.settings, saved: true };
    },
  }),

  // Themes parhna: har screen apna rang server se leti hai —
  // pehli screen apna mainTheme, branch apna branchTheme,
  // Owner / Manager / Accounts / Store Keeper apna
  // ownerTheme. Sirf rang ke naam hain, koi khufiya cheez
  // nahi; badalna sirf neeche wala manager action hai.
  getThemeSettings: defineAction({
    description:
      "Loads the saved colour themes: the Main Page Theme for the first screen before login, the Owner Theme for Owner / Manager, Accounts and Store Keeper screens and the separate Branch Theme for every branch screen. Read-only here — themes are changed only in Owner / Manager > My Profile > Themes, and a tapped colour applies only after the Save button below is pressed.",
    request: z.object({}),
    response: z.object({ settings: themeSettingsSchema }),
    async handler(ctx) {
      return { settings: await loadThemeSettings(ctx) };
    },
  }),

  // Themes badalna sirf Owner / Manager (owner order
  // 2026-12-21): My Profile > Themes mein Main Page Theme,
  // Owner Theme aur Branch Theme alag alag chune jate hain;
  // rang dabane se sirf chunna hota hai, neeche Save dabane
  // par hi ye action teenon server par save karta hai aur
  // tab hi rang lagta hai, har phone aur computer par.
  // Branch, Accounts aur Store Keeper ye setting nahi
  // badal sakte.
  saveManagerThemeSettings: defineAction({
    description:
      "Owner/Manager My Profile > Themes screen, Save button: saves the Main Page Theme (first screen before login), the Owner Theme (Owner / Manager, Accounts and Store Keeper screens), the separate Branch Theme (every branch screen) and the Theme Lock on the server — a tapped colour applies only when Save is pressed, and while the Theme Lock is on the colours cannot change at all until it is unlocked and saved — so the chosen colours stay saved after logout, reload and restart and show on every phone and computer. Manager only — branch, Accounts and Store Keeper logins cannot change themes and never see the lock.",
    request: z.object({
      ...managerAuth,
      settings: themeSettingsSchema,
    }),
    response: z.object({
      settings: themeSettingsSchema,
      saved: z.literal(true),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{ settings: ThemeSettings; saved: true }> {
      await requireManager(ctx, args.token);
      // Band laga ho to rang nahi hilta (owner order
      // 2026-12-21): band kholna alag save hai jis mein
      // rang waisay ke waisay rehte hain; band ke saath
      // rang badal kar bhejna server rok deta hai, kuch
      // save nahi hota.
      const current = await loadThemeSettings(ctx);
      if (
        current.locked &&
        (args.settings.mainTheme !== current.mainTheme ||
          args.settings.ownerTheme !== current.ownerTheme ||
          args.settings.branchTheme !== current.branchTheme)
      ) {
        throw new Error(
          "Themes are locked. Unlock the Theme Lock and press Save first, then change the colours.",
        );
      }
      await saveSetting(
        ctx,
        "themeSettingsJson",
        JSON.stringify(args.settings),
      );
      ctx.invalidateQueries();
      return { settings: args.settings, saved: true };
    },
  }),

  // Settings Alert Email Address (owner order 2026-12-18): its
  // own option inside Owner/Manager My Account. The manager
  // writes the email address where notification email alerts
  // are to go and presses Save; the address is stored on the
  // server (settings key settingsAlertEmailAddress) so it
  // stays after reload and login, and can be changed or
  // cleared (empty save) any time. A wrong email is refused
  // and nothing saves. Manager only — branch, Accounts and
  // Store Keeper never see or change it. Saving the address
  // is the real work here; no "email sent" is claimed.
  saveSettingsAlertEmailAddress: defineAction({
    description:
      "Owner/Manager My Account, Settings Alert Email Address option, Save button: saves the email address for notification email alerts on the server so it stays saved after reload and login and can be changed any time; saving an empty address clears it. A wrong email address is refused with a clear error and nothing saves. Manager only — branch, Accounts and Store Keeper cannot read or change it. This saves the address only; it does not claim any email was sent.",
    request: z.object({
      token: z.string().trim().min(1).max(200),
      email: z.string().trim().max(254, "Email address is too long."),
    }),
    response: z.object({
      settingsAlertEmailAddress: z.string(),
      saved: z.literal(true),
    }),
    async handler(
      ctx,
      args,
    ): Promise<{ settingsAlertEmailAddress: string; saved: true }> {
      await requireManager(ctx, args.token);
      const email = args.email.trim();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        throw new Error(
          "Enter a correct email address, like name@example.com. Nothing was saved.",
        );
      }
      await saveSetting(ctx, "settingsAlertEmailAddress", email);
      ctx.invalidateQueries();
      return { settingsAlertEmailAddress: email, saved: true };
    },
  }),

  addManagerPaymentMethod: defineAction({
    description:
      "Owner/Manager Payment Methods option: adds a new payment method for punching (e.g. STC Pay). The new method is ON at once and shows on the punching payment screen in every branch, including in a split payment. A name already on the list is refused. Manager only.",
    request: z.object({
      token: z.string().max(200),
      name: z
        .string()
        .trim()
        .min(1, "Write the payment method name first.")
        .max(30, "Payment method name is too long — keep it short."),
      clientRef: clientRefField,
    }),
    response: z.object({ methods: z.array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const doneV283 = await storedClientRefResult<{ methods: { name: string; active: boolean }[] }>(ctx, "addManagerPaymentMethod", args.clientRef);
      if (doneV283) return doneV283;
      const name = args.name.replace(/\s+/g, " ");
      if (name.includes("+")) {
        throw new Error(
          "Payment method name cannot have a + sign. Write the name without it.",
        );
      }
      // Poora check v289 band: On Account aur Other mitaye
      // hue hain (malik ka hukam) — paisay walay dabbon ki
      // fehrist se woh naam dobara nahi bante.
      if (
        name.toLowerCase() === "unpaid" ||
        name.toLowerCase() === "on account" ||
        name.toLowerCase() === "other"
      ) {
        throw new Error("That name cannot be a payment method. Write another name.");
      }
      const methods = await loadPaymentMethods(ctx);
      if (methods.some((m) => m.name.toLowerCase() === name.toLowerCase())) {
        throw new Error(
          `“${name}” payment method is already on the list.`,
        );
      }
      if (methods.length >= 30) {
        throw new Error(
          "Payment methods list is full. Delete an old method first, then add the new one.",
        );
      }
      methods.push({ name, active: true });
const resultV283 = { methods: await savePaymentMethods(ctx, methods) };
      await saveClientRefResult(ctx, "addManagerPaymentMethod", args.clientRef, resultV283);
      return resultV283;
    },
  }),

  setManagerPaymentMethodActive: defineAction({
    description:
      "Owner/Manager Payment Methods option: turns one punching payment method ON or OFF. OFF hides it from the punching payment screen in every branch (old bills keep their payment name); ON shows it again. Cash cannot be turned OFF — the Cash In / Cash Out drawer needs it. Manager only.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().max(200),
      name: z.string().trim().min(1).max(30),
      active: z.boolean(),
    }),
    response: z.object({ methods: z.array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ methods: { name: string; active: boolean }[] }>(ctx, "setManagerPaymentMethodActive", args.clientRef);
      if (doneV285) return doneV285;
      if (args.name.toLowerCase() === "cash" && !args.active) {
        throw new Error(
          "Cash cannot be turned OFF — the Cash In / Cash Out drawer needs Cash.",
        );
      }
      const methods = await loadPaymentMethods(ctx);
      const method = methods.find(
        (m) => m.name.toLowerCase() === args.name.toLowerCase(),
      );
      if (!method) {
        throw new Error(
          `“${args.name}” payment method is not on the list. Refresh and try again.`,
        );
      }
      method.active = args.active;
      const resultV285 = { methods: await savePaymentMethods(ctx, methods) };
      await saveClientRefResult(ctx, "setManagerPaymentMethodActive", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  deleteManagerPaymentMethod: defineAction({
    description:
      "Owner/Manager Payment Methods option: deletes one punching payment method from the list, so it leaves the punching payment screen in every branch. Old bills, Cash Out breakdowns and the Payments report keep the payment name they were punched with. Cash cannot be deleted — the Cash In / Cash Out drawer needs it. Manager only.",
    request: z.object({
      clientRef: clientRefField,
      token: z.string().max(200),
      name: z.string().trim().min(1).max(30),
    }),
    response: z.object({ methods: z.array(paymentMethodSchema) }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Poora check v285 band: wohi dabaa hua kaam kataar se
      // dobara aaye (jawab phone tak na pohanchay ho) to
      // wohi pehla jawab wapas — kaam doosri dafa nahi
      // hota, purani haalat nayi ko peeche nahi karti,
      // "not found" par pending nahi atkta.
      const doneV285 = await storedClientRefResult<{ methods: { name: string; active: boolean }[] }>(ctx, "deleteManagerPaymentMethod", args.clientRef);
      if (doneV285) return doneV285;
      if (args.name.toLowerCase() === "cash") {
        throw new Error(
          "Cash cannot be deleted — the Cash In / Cash Out drawer needs Cash.",
        );
      }
      const methods = await loadPaymentMethods(ctx);
      const next = methods.filter(
        (m) => m.name.toLowerCase() !== args.name.toLowerCase(),
      );
      if (next.length === methods.length) {
        throw new Error(
          `“${args.name}” payment method is not on the list. Refresh and try again.`,
        );
      }
      const resultV285 = { methods: await savePaymentMethods(ctx, next) };
      await saveClientRefResult(ctx, "deleteManagerPaymentMethod", args.clientRef, resultV285);
      return resultV285;
    },
  }),

  getOfflineBackup: defineAction({
    description:
      "Owner/Manager only: the Offline Mode ON/OFF state (Manager control — nothing about it shows in a branch), whole-system record counts, when the last Backup file was made, and the automatic online backups list with date — Daily and Weekly, each made by the system itself (opening this option only shows the list, it makes no backup — owner order 2026-12-19 after clearing all demo testing backups, so the list stays empty until Backup Now or the nightly automatic backup makes a new one; old backups stay safe and are never deleted by opening).",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      offlineMode: z.boolean(),
      lastBackupAt: z.string(),
      counts: z.record(z.string(), z.number()),
      totalRecords: z.number(),
      dailyBackups: z.array(
        z.object({
          id: z.number(),
          backupDate: z.string(),
          kind: z.string(),
          totalRecords: z.number(),
          sizeBytes: z.number(),
          createdAt: z.string(),
          updatedAt: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Owner order 2026-12-19 ("Backup jo bny hyn unhy b
      // clear kr"): opening Offline & Backup only SHOWS the
      // list — it must not make a backup by itself, or the
      // cleared list would never look empty. New backups
      // still come from Backup Now (makeDailyBackupNow) and
      // the nightly automatic run (runDailyBackup).
      const db = ctx.db<typeof schema>();
      const counts: Record<string, number> = {};
      let totalRecords = 0;
      for (const { name, table } of BACKUP_TABLES) {
        const rows = await db
          .select()
          .from(table as typeof schema.bills);
        counts[name] = rows.length;
        totalRecords += rows.length;
      }
      return {
        offlineMode: await offlineModeEnabled(ctx),
        // Last Backup header (audit fix 2026-12-19): the newest
        // of the exported file time and the automatic Daily /
        // Weekly backups — pehle sirf export file ginta tha, is
        // liye backups hone par bhi header "—"/purana dikhta tha.
        lastBackupAt: await (async () => {
          const stored = await storedSetting(ctx, "lastBackupAt");
          const backups = await listDailyBackups(ctx);
          const newest = backups.reduce(
            (max, b) => (b.updatedAt > max ? b.updatedAt : max),
            stored,
          );
          return newest;
        })(),
        counts,
        totalRecords,
        dailyBackups: await listDailyBackups(ctx),
      };
    },
  }),

  getManagerStorage: defineAction({
    description:
      "Owner/Manager only: the Storage option — total storage (the GB the manager wrote for the database/server plan, 0 until written), used storage counted from the real records on the server right now, free storage, used/free percent and a health status (healthy, warning at 75% full, critical at 90%, full, over the written total, or total not set). The same count breaks down by record group and by branch — every branch with its records, size, share and bill/cash/inventory/staff counts, plus Shared / System (menu, store stock, backups and settings that belong to no one branch) shown separate so nothing counts twice. Each group also says how many of its records can be selected and deleted from Storage and how much size that frees; Menu and Settings & System (logins, passwords, settings) are protected and can never be deleted from Storage, and the saved backups are listed one by one so a single backup can be selected too. Branch, Accounts and Store Keeper never receive it.",
    request: z.object({ token: z.string().max(200) }),
    response: storageResponse,
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return measureStorage(ctx);
    },
  }),

  setManagerStorageTotal: defineAction({
    description:
      "Owner/Manager only: writes the total storage in GB (the size of the database/server plan that was bought) so the Storage option can show Total, Used and Free. Writing 0 clears the total again. It changes no bill or record.",
    request: z.object({
      token: z.string().max(200),
      totalGb: z.number().min(0).max(100000),
    }),
    response: z.object({ totalBytes: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const totalBytes =
        args.totalGb > 0 ? Math.round(args.totalGb * 1000 * 1000 * 1000) : 0;
      await saveSetting(
        ctx,
        "storageTotalBytes",
        totalBytes > 0 ? String(totalBytes) : "",
      );
      ctx.invalidateQueries();
      return { totalBytes };
    },
  }),

  deleteManagerStorageData: defineAction({
    description:
      "Owner/Manager only: deletes exactly what was ticked in Storage — whole record categories (Bills & Orders, Cash In / Cash Out, Inventory & Stock records, Staff attendance/check-in records, Expenses/Waste/Refunds, or all saved Backups) and/or single saved backups picked one by one. Menu, logins, passwords, settings and system records are protected and can never be deleted here; staff names, the supplier list, the inventory item list and the Store Stock list also stay safe — only their records delete. The screen first shows a clear confirmation listing exactly what will delete, with a Backup First option that saves a full backup file on the device before deleting (cancelling the save deletes nothing). The server counts the ticked records again before deleting and refuses, deleting nothing, if the count changed since the confirmation was shown. Branch, Accounts and Store Keeper can never call it.",
    request: z.object({
      token: z.string().max(200),
      categories: z.array(storageDeleteCategorySchema).max(6),
      backupIds: z.array(z.number().int().positive()).max(1000),
      // Confirmation par jo ginti dikhi thi, wohi yahan
      // aati hai — server dobara gin kar milata hai.
      expectedRecords: z.number().int().min(0),
      expectedBytes: z.number().int().min(0),
      backupFirst: z.boolean(),
    }),
    response: z.object({
      deletedRecords: z.number(),
      freedBytes: z.number(),
      deleted: z.array(
        z.object({
          key: z.string(),
          label: z.string(),
          records: z.number(),
          bytes: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const encoder = new TextEncoder();
      const categories = [...new Set(args.categories)];
      // Poora Backups tick ho to alag-alag backup wali
      // tick usi mein aa jati hai, do baar nahi ginti.
      const backupIds = categories.includes("backups")
        ? []
        : [...new Set(args.backupIds)];
      if (categories.length === 0 && backupIds.length === 0)
        throw new Error("Select something to delete first.");
      const changed = () =>
        new Error(
          "Storage changed since this count was shown, so nothing was deleted. Press Refresh, check the ticked items again, then delete.",
        );
      // Pehle poora plan gin lo — kya-kya, kitne record,
      // kitni jagah. Confirmation wali ginti se na mile
      // to kuch bhi delete nahi hota.
      const plan: {
        key: string;
        label: string;
        records: number;
        bytes: number;
        tables: unknown[];
        backupIds: number[];
      }[] = [];
      for (const key of categories) {
        const group = STORAGE_GROUPS.find((g) => g.key === key);
        if (!group) throw changed();
        const tables = group.tables
          .filter((entry) => entry.deletable)
          .map((entry) => entry.table);
        let records = 0;
        let bytes = 0;
        for (const table of tables) {
          const rows = await db
            .select()
            .from(table as typeof schema.bills);
          records += rows.length;
          for (const row of rows)
            bytes += encoder.encode(JSON.stringify(row)).length;
        }
        plan.push({
          key,
          label: group.label,
          records,
          bytes,
          tables,
          backupIds: [],
        });
      }
      if (backupIds.length > 0) {
        const rows = await db
          .select()
          .from(schema.dailyBackups)
          .where(inArray(schema.dailyBackups.id, backupIds));
        if (rows.length !== backupIds.length) throw changed();
        let bytes = 0;
        for (const row of rows)
          bytes += encoder.encode(JSON.stringify(row)).length;
        plan.push({
          key: "backupItems",
          label: "Selected Backups",
          records: rows.length,
          bytes,
          tables: [],
          backupIds,
        });
      }
      const totalRecords = plan.reduce((sum, item) => sum + item.records, 0);
      const totalBytes = plan.reduce((sum, item) => sum + item.bytes, 0);
      if (
        totalRecords !== args.expectedRecords ||
        totalBytes !== args.expectedBytes
      )
        throw changed();
      if (totalRecords === 0)
        throw new Error(
          "There is nothing to delete in the ticked items. Refresh and tick something with records.",
        );
      // Ginti pakki mil gayi — ab sirf tick wala hissa
      // delete hota hai. Protected table is plan mein hai
      // hi nahi, is liye menu/login/settings hil hi nahi
      // sakte.
      for (const item of plan) {
        for (const table of [...item.tables].reverse())
          await db.delete(table as typeof schema.bills);
        if (item.backupIds.length > 0)
          await db
            .delete(schema.dailyBackups)
            .where(inArray(schema.dailyBackups.id, item.backupIds));
      }
      await logSecurityEvent(ctx, {
        kind: "storage_deleted",
        role: "manager",
        title: "Storage data deleted",
        detail: `${plan
          .map((item) => `${item.label}: ${item.records} records`)
          .join("; ")}. Total ${totalRecords} records, ${totalBytes} bytes freed. Backup first: ${
          args.backupFirst ? "yes" : "no"
        }.`,
      });
      ctx.invalidateQueries();
      return {
        deletedRecords: totalRecords,
        freedBytes: totalBytes,
        deleted: plan.map((item) => ({
          key: item.key,
          label: item.label,
          records: item.records,
          bytes: item.bytes,
        })),
      };
    },
  }),

  setOfflineMode: defineAction({
    description:
      "Owner/Manager only: Offline Mode is locked ON (owner order 2026-12-20) — this never turns it OFF. With no internet, punching, bills and Cash In-Out save on the device and sync to the server / Manager when internet returns. It shows only in Owner/Manager, never in a branch.",
    request: z.object({
      token: z.string().max(200),
      enabled: z.boolean(),
    }),
    response: z.object({ offlineMode: z.boolean() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      // Band (locked) ON: OFF ki koshish bhi ON hi save
      // karti hai — setting kabhi nahi hilti.
      void args.enabled;
      await saveSetting(ctx, "offlineMode", "1");
      ctx.invalidateQueries();
      return { offlineMode: true };
    },
  }),

  exportBackup: defineAction({
    description:
      "Owner/Manager only: makes one Backup file with the whole system data — every branch bill, cash, menu, stock, inventory, staff and settings — to download and keep safe. Restore brings this same file back.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      fileName: z.string(),
      content: z.string(),
      totalRecords: z.number(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const backup = await buildFullBackup(ctx);
      await saveSetting(ctx, "lastBackupAt", backup.createdAt.toISOString());
      const stamp = backup.createdAt
        .toISOString()
        .slice(0, 16)
        .replace(/[:T]/g, "-");
      return {
        fileName: `lofty-pos-backup-${stamp}.json`,
        content: backup.content,
        totalRecords: backup.totalRecords,
      };
    },
  }),

  runDailyBackup: defineAction({
    description:
      "Automatic online backups (owner rule 2026-12-17): the system itself runs this every night so the Daily and Weekly full backups are made and kept safe on the server — Daily every day, Weekly every week, old backups never deleted. It only saves the current period backups server-side and returns their dates and record count; listing, downloading and restoring backups stays Owner/Manager only in Offline & Backup.",
    request: z.object({}),
    response: z.object({
      backupDate: z.string(),
      weeklyDate: z.string(),
      totalRecords: z.number(),
      made: z.boolean(),
    }),
    async handler(ctx) {
      const { daily, periods, made } = await ensurePeriodBackups(ctx, false);
      return {
        backupDate: daily.backupDate,
        weeklyDate: periods.weekly,
        totalRecords: daily.totalRecords,
        made,
      };
    },
  }),

  makeDailyBackupNow: defineAction({
    description:
      "Owner/Manager only: makes/refreshes the current Daily and Weekly automatic backups right now from Offline & Backup, so the saved backups carry the latest data. Old backups stay safe.",
    request: z.object({ token: z.string().max(200) }),
    response: z.object({
      backupDate: z.string(),
      weeklyDate: z.string(),
      totalRecords: z.number(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const { daily, periods } = await ensurePeriodBackups(ctx, true);
      ctx.invalidateQueries();
      return {
        backupDate: daily.backupDate,
        weeklyDate: periods.weekly,
        totalRecords: daily.totalRecords,
      };
    },
  }),

  downloadDailyBackup: defineAction({
    description:
      "Owner/Manager only: downloads one saved automatic backup (Daily, Weekly, or a before-restore backup) from Offline & Backup as the backup file, so it can be kept safe or restored from file later. The same content also makes that backup's Full Data PDF in the app.",
    request: z.object({
      token: z.string().max(200),
      id: z.number().int().positive(),
    }),
    response: z.object({
      fileName: z.string(),
      content: z.string(),
      totalRecords: z.number(),
      backupDate: z.string(),
      kind: z.string(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const row = (
        await db
          .select()
          .from(schema.dailyBackups)
          .where(eq(schema.dailyBackups.id, args.id))
      )[0];
      if (
        !row ||
        (row.kind !== "daily" &&
          row.kind !== "weekly" &&
          row.kind !== "before-restore")
      )
        throw new Error("This backup is not on the list. Refresh and try again.");
      return {
        fileName: `lofty-pos-backup-${row.kind}-${row.backupDate}.json`,
        content: scrubBackupContent(row.content),
        totalRecords: row.totalRecords,
        backupDate: row.backupDate,
        kind: row.kind,
      };
    },
  }),

  restoreDailyBackup: defineAction({
    description:
      "Owner/Manager only: restores one saved automatic backup (Daily, Weekly, or before-restore) from Offline & Backup — the whole system data goes back to that backup. Before restoring, the current data is saved by itself as a before-restore backup in the same list, so the restore can always be undone. Old backups are never deleted by a restore.",
    request: z.object({
      token: z.string().max(200),
      id: z.number().int().positive(),
    }),
    response: z.object({
      totalRecords: z.number(),
      backupDate: z.string(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const row = (
        await db
          .select()
          .from(schema.dailyBackups)
          .where(eq(schema.dailyBackups.id, args.id))
      )[0];
      if (
        !row ||
        (row.kind !== "daily" &&
          row.kind !== "weekly" &&
          row.kind !== "before-restore")
      )
        throw new Error("This backup is not on the list. Refresh and try again.");
      const { tables } = parseBackupContent(row.content);
      await saveBeforeRestoreBackup(ctx);
      const totalRecords = await restoreBackupTables(ctx, tables, args.token);
      return { totalRecords, backupDate: row.backupDate };
    },
  }),

  restoreBackup: defineAction({
    description:
      "Owner/Manager only: restores a Lofty POS Backup file made by Backup download — the whole system data in the file replaces the current data. Only a real Lofty POS backup file is accepted. Before restoring, the current data is saved by itself as a before-restore backup in Offline & Backup, so the restore can always be undone.",
    request: z.object({
      token: z.string().max(200),
      content: z.string().min(2).max(60000000),
    }),
    response: z.object({ totalRecords: z.number() }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const { tables } = parseBackupContent(args.content);
      await saveBeforeRestoreBackup(ctx);
      const totalRecords = await restoreBackupTables(ctx, tables, args.token);
      return { totalRecords };
    },
  }),

  // Load Test (owner order 2026-12-17): Owner/Manager SUPPORT
  // option. Punches 100 paid bills of BD 10.000 in every active
  // branch, all at the same time through the real punching path
  // (punchBill) — BD 1,000 sales per branch, BD 12,000 across 12
  // branches — so the owner can see the sales live in the demo
  // and check the system does not hang. Test bills carry the
  // LOADTEST note and a "Load Test Item" line; Delete Test Bills
  // removes exactly those bills, their lines and any test
  // Cash In, nothing else. Running again while test bills are
  // present adds nothing (no double test sales); delete first,
  // then run again for a fresh test. Manager only — branch,
  // Accounts and Store Keeper never see this option.
  getLoadTestStatus: defineAction({
    description:
      "Owner/Manager Load Test option: how many test bills are in the system right now, per branch and in total, with each branch's test sales. Manager only.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      totalBills: z.number(),
      totalFils: z.number(),
      perPayment: z.array(
        z.object({
          payment: z.string(),
          bills: z.number(),
          totalFils: z.number(),
        }),
      ),
      perBranch: z.array(
        z.object({
          code: z.string(),
          name: z.string(),
          bills: z.number(),
          totalFils: z.number(),
          firstBillNo: z.number(),
          lastBillNo: z.number(),
          duplicateBillNos: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      return loadTestStatus(ctx);
    },
  }),

  runLoadTest: defineAction({
    description:
      "Owner/Manager Load Test option: the owner writes how many bills per branch and the bill amount (default 100 bills of BD 10.000), and it punches that many paid bills in every active branch at the same time through the real punching path, shared across Cash, Card, Jahez, Talabat, Keeta, Apple Pay and BenefitPay, so the sales show live on the dashboard. Reports saved bills, errors, duplicate bill numbers and time taken. Running again punches more test bills; Delete Test Bills removes them all. Manager only.",
    request: z.object({
      ...managerAuth,
      billsPerBranch: z
        .number()
        .int("Write bills per branch as a whole number.")
        .min(1, "Write at least 1 bill per branch.")
        .max(500, "Maximum 500 bills per branch in one test.")
        .default(100),
      amountFils: z
        .number()
        .int("Write the bill amount in BD, e.g. 10 or 2.500.")
        .min(100, "Bill amount must be at least BD 0.100.")
        .max(1000000, "Bill amount can be at most BD 1,000.000.")
        .default(10000),
    }),
    response: z.object({
      alreadyDone: z.boolean(),
      attempted: z.number(),
      saved: z.number(),
      errors: z.array(z.string()),
      totalMs: z.number(),
      totalBills: z.number(),
      totalFils: z.number(),
      perPayment: z.array(
        z.object({
          payment: z.string(),
          bills: z.number(),
          totalFils: z.number(),
        }),
      ),
      perBranch: z.array(
        z.object({
          code: z.string(),
          name: z.string(),
          bills: z.number(),
          totalFils: z.number(),
          firstBillNo: z.number(),
          lastBillNo: z.number(),
          duplicateBillNos: z.number(),
        }),
      ),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const before = await loadTestStatus(ctx);
      // Owner writes bills + amount (owner order 2026-12-17):
      // every Run punches exactly that many more test bills,
      // even if earlier test bills are still in the system.
      // Each run gets its own clientRef run id so a second run
      // never collides with the first run's bills.
      const runRef = `${Date.now().toString(36)}${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const branches = (await loadBranches(ctx)).filter((b) => b.active);
      for (const branch of branches) {
        if (!(await shiftIsOpen(ctx, branch))) {
          await db.insert(schema.cashMovements).values({
            branchCode: branch.code,
            kind: "in",
            amountFils: 10000,
            reason: LOAD_TEST_TAG,
            denominations: "",
            clientRef: `${LOAD_TEST_TAG}-cashin-${branch.code}`,
          });
        }
      }
      const jobs: Promise<string>[] = [];
      const t0 = Date.now();
      for (const branch of branches) {
        for (let i = 0; i < args.billsPerBranch; i++) {
          jobs.push(
            punchBill(ctx, branch, {
              orderType: "Take Away",
              payment: LOAD_TEST_PAYMENTS[i % LOAD_TEST_PAYMENTS.length] ?? "Cash",
              splits: [],
              discountPct: 0,
              paidFils: args.amountFils,
              note: LOAD_TEST_TAG,
              clientRef: `${LOAD_TEST_TAG}-${runRef}-${branch.code}-${i}`,
              clientCreatedAt: "",
              lines: [
                { itemId: 0, name: "Load Test Item", priceFils: args.amountFils, qty: 1 },
              ],
            }).then(
              () => "",
              (e: unknown) =>
                `${branch.code}#${i}: ${e instanceof Error ? e.message : String(e)}`,
            ),
          );
        }
      }
      const results = await Promise.all(jobs);
      const totalMs = Date.now() - t0;
      const after = await loadTestStatus(ctx);
      ctx.invalidateQueries();
      return {
        alreadyDone: false,
        attempted: jobs.length,
        saved: after.totalBills - before.totalBills,
        errors: results.filter(Boolean).slice(0, 20),
        totalMs,
        totalBills: after.totalBills,
        totalFils: after.totalFils,
        perPayment: after.perPayment,
        perBranch: after.perBranch,
      };
    },
  }),

  cleanupLoadTest: defineAction({
    description:
      "Owner/Manager Load Test option: deletes every test bill, its lines and any test Cash In, leaving all real bills and sales untouched, and reports how many were deleted. Manager only.",
    request: z.object({ ...managerAuth }),
    response: z.object({
      deletedBills: z.number(),
      deletedLines: z.number(),
      deletedCashIns: z.number(),
      remainingTestBills: z.number(),
    }),
    async handler(ctx, args) {
      await requireManager(ctx, args.token);
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.note, LOAD_TEST_TAG));
      const ids = rows.map((r) => r.id);
      let deletedLines = 0;
      if (ids.length) {
        const lines = await db
          .select()
          .from(schema.billLines)
          .where(inArray(schema.billLines.billId, ids));
        deletedLines = lines.length;
        await db
          .delete(schema.billIngredientUsage)
          .where(inArray(schema.billIngredientUsage.billId, ids));
        await db
          .delete(schema.billLines)
          .where(inArray(schema.billLines.billId, ids));
        await db.delete(schema.bills).where(eq(schema.bills.note, LOAD_TEST_TAG));
      }
      const cashIns = await db
        .select()
        .from(schema.cashMovements)
        .where(eq(schema.cashMovements.reason, LOAD_TEST_TAG));
      await db
        .delete(schema.cashMovements)
        .where(eq(schema.cashMovements.reason, LOAD_TEST_TAG));
      const remaining = await db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.note, LOAD_TEST_TAG));
      ctx.invalidateQueries();
      return {
        deletedBills: rows.length,
        deletedLines,
        deletedCashIns: cashIns.length,
        remainingTestBills: remaining.length,
      };
    },
  }),
} satisfies ActionsModule;
