// Lofty POS server — standalone, free-tier friendly.
// Serves the built POS page and the same action API the page
// already speaks: POST /actions {action, args} -> {data}.
//
// Data PostgreSQL par (owner order 2026-12-22:
// "PostgreSQL mjy pos ka data base y chia" — muft wala
// tareeqa, kharcha bilkul nahi): jab DATABASE_URL set ho,
// saara data server ke bahar PostgreSQL database mein
// rehta hai (muft Neon wala tareeqa README mein hai).
// Render free soye, uthay, restart ho ya naya package
// lage, data PostgreSQL mein waisa hi rehta hai; server
// ki apni mitne wali file istemal hi nahi hoti. Menu
// 149, bill, Cash In/Out, Sync fix, drawer gehra rang —
// sab kaam waisay hi, sirf data ki jagah badli hai.
// DATABASE_URL set na ho to purana tareeqa: data server
// ke andar wali file mein, jo Render free par restart/
// sone par mit jati hai — ye sirf checking/demo ke liye
// hai, asal sale ke liye nahi. DATABASE_URL galat shakal
// mein ho to server shuru hi nahi hota (saaf galti ke
// saath), taake galat setting par chup chaap mitne wali
// file par sale na jaye.
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle as drizzleSqlite } from "drizzle-orm/better-sqlite3";
import pg from "pg";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { getTableConfig } from "drizzle-orm/pg-core";
import { Actions as ActionsSqlite } from "./src/actions";
import { Actions as ActionsPg } from "./src/actions-pg";
import * as schema from "./src/schema";
import * as schemaPg from "./src/schema-pg";

const root = fileURLToPath(new URL("..", import.meta.url));
const publicDir = join(root, "public");
const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || join(root, "lofty-donut-pos.db");

const databaseUrl = (process.env.DATABASE_URL || "").trim();
if (
  databaseUrl &&
  !databaseUrl.startsWith("postgres://") &&
  !databaseUrl.startsWith("postgresql://")
) {
  console.error(
    "DATABASE_URL PostgreSQL wala nahi hai (postgres:// ya postgresql:// se shuru hona chahiye). Server band rakha hai taake sale mitne wali file par na jaye.",
  );
  process.exit(1);
}
const persistentData = Boolean(databaseUrl);
const Actions: any = persistentData ? ActionsPg : ActionsSqlite;

// PostgreSQL ki bari ginti (bigint) driver aam tor par
// lafzon mein deta hai; POS ki har ginti number hai
// (paisay fils, waqt millisecond), is liye number bana
// kar do. Had se bari ginti POS mein hoti hi nahi.
pg.types.setTypeParser(20, (value: string) => Number(value));

function postgresPool() {
  // Neon ki connection string mein kabhi channel_binding
  // wala hissa hota hai jo puranay driver ko rukawat
  // deta hai; woh hissa lazmi nahi, hata kar jodo.
  // sslmode waisa hi rehta hai, jod mehfooz hi rehta hai.
  let connectionString = databaseUrl;
  try {
    const url = new URL(databaseUrl);
    url.searchParams.delete("channel_binding");
    connectionString = url.toString();
  } catch {
    // Shakal oopar check ho chuki hai; jo hai wohi rakho.
  }
  return new pg.Pool({
    connectionString,
    // Ek hi server hai, saari branches usi se aati hain;
    // muft PostgreSQL par zyada jod nahi kholne.
    max: Math.max(1, Math.min(10, Number(process.env.PG_POOL_MAX || 5) || 5)),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
    keepAlive: true,
  });
}
const pool = persistentData ? postgresPool() : null;
if (pool) {
  // Khali betha jod tootay to server na giray; agli
  // darkhwast naya jod bana leti hai.
  pool.on("error", (err: Error) => {
    console.error("PostgreSQL jod ki galti (server chalta rahe ga):", err.message);
  });
}
const sqlite = persistentData ? null : new Database(dbPath);
if (sqlite) sqlite.pragma("journal_mode = WAL");
const db: any = pool
  ? drizzlePg(pool, { schema: schemaPg })
  : drizzleSqlite(sqlite as any, { schema });
console.log(
  persistentData
    ? "Lofty POS data: PostgreSQL (alag pakki jagah) — server so kar uthay to bhi data wahan rahe ga."
    : "Lofty POS data: server ke andar wali file (sirf checking) — Render free par restart/sone par ye data mit sakta hai. Asal sale ke liye DATABASE_URL mein PostgreSQL ki connection string set karo.",
);

// The actions were written against the Muse runtime database,
// which offers D1-style db.batch([...]): several queries saved
// in ONE transaction, results returned in order. Punching a
// bill uses it (bill + lines together). better-sqlite3 has no
// batch, so without this every Take Payment failed live with
// "db.batch is not a function". Run the queries synchronously
// inside one SQLite transaction on the same connection — same
// atomicity, same result order. Queries that return rows
// (SELECT / ... RETURNING) read with .all(); plain writes use
// .run() (.all() throws on statements that return no data).
if (!persistentData) (db as any).batch = async (queries: any[]) => {
  const runAll = (sqlite as any).transaction((qs: any[]) =>
    qs.map((q) => {
      const sqlText = String(q.toSQL?.().sql ?? "")
        .trim()
        .toLowerCase();
      const returnsRows =
        sqlText.startsWith("select") || sqlText.includes(" returning");
      return returnsRows ? q.all() : q.run();
    }),
  );
  return runAll(queries);
};

// PostgreSQL par table schema-pg se bante hain, wohi
// shakal jo code istemal karta hai. Khaali database par
// saaray table ban jate hain; pehle se bane hon to kuch
// nahi hilta, sirf ghayab column jud jata hai (naya
// package puranay data par bhi chal sakay). Data kabhi
// saaf nahi hota, server kitni dafa bhi so kar uthay.
function pgColumnSql(column: any, forCreate: boolean): string {
  const parts = [`"${column.name}"`, column.getSQLType()];
  if (column.generatedIdentity) parts.push("GENERATED BY DEFAULT AS IDENTITY");
  if (forCreate && column.primary) parts.push("PRIMARY KEY");
  if (forCreate && column.notNull) parts.push("NOT NULL");
  if (typeof column.default === "string")
    parts.push(`DEFAULT '${column.default.replaceAll("'", "''")}'`);
  else if (typeof column.default === "number")
    parts.push(`DEFAULT ${column.default}`);
  return parts.join(" ");
}

// Woh bandishain jo SQLite wali migrations mein theen,
// PostgreSQL par bhi wohi: ek staff ki ek din ki haazri,
// ek branch ki ek din ki inventory sheet, ek offline
// kaam ek hi dafa, bill number branch mein dohra nahi,
// ek hi offline bill do baar nahi. Baaki index sirf
// raftaar ke liye hain. Koi index na ban sakay (purana
// dohra data) to server rukta nahi, saaf likh deta hai.
const PG_INDEXES = [
  "CREATE UNIQUE INDEX IF NOT EXISTS attendance_staff_day ON attendance (staff_id, att_date)",
  "CREATE UNIQUE INDEX IF NOT EXISTS daily_inventory_sheets_branch_date ON daily_inventory_sheets (branch_code, inv_date)",
  "CREATE UNIQUE INDEX IF NOT EXISTS processed_client_refs_action_ref ON processed_client_refs (action, client_ref)",
  "CREATE UNIQUE INDEX IF NOT EXISTS bills_branch_bill_no_unique ON bills (branch_code, bill_no) WHERE bill_no > 0",
  "CREATE UNIQUE INDEX IF NOT EXISTS bills_branch_client_ref_unique ON bills (branch_code, client_ref) WHERE client_ref <> ''",
  "CREATE INDEX IF NOT EXISTS daily_inventory_lines_sheet ON daily_inventory_lines (sheet_id)",
  "CREATE INDEX IF NOT EXISTS additional_orders_branch_date_idx ON additional_orders (branch_code, order_date)",
  "CREATE INDEX IF NOT EXISTS inventory_receipts_branch_date_idx ON inventory_receipts (branch_code, receipt_date)",
  "CREATE INDEX IF NOT EXISTS store_stock_items_catalog_idx ON store_stock_items (catalog_id)",
  "CREATE INDEX IF NOT EXISTS purchase_requests_status_idx ON purchase_requests (status)",
  "CREATE INDEX IF NOT EXISTS sent_inventory_branch_date_idx ON sent_inventory (branch_code, send_date)",
  "CREATE INDEX IF NOT EXISTS sent_inventory_status_idx ON sent_inventory (status)",
  "CREATE INDEX IF NOT EXISTS daily_backups_date_idx ON daily_backups (backup_date, kind)",
  "CREATE INDEX IF NOT EXISTS bills_branch_no_idx ON bills (branch_code, bill_no)",
  "CREATE INDEX IF NOT EXISTS bills_branch_client_ref_idx ON bills (branch_code, client_ref)",
  "CREATE INDEX IF NOT EXISTS bill_lines_bill_idx ON bill_lines (bill_id)",
  "CREATE INDEX IF NOT EXISTS cash_movements_branch_kind_idx ON cash_movements (branch_code, kind, id)",
  "CREATE INDEX IF NOT EXISTS cash_summaries_branch_idx ON cash_summaries (branch_code, id)",
  "CREATE INDEX IF NOT EXISTS staff_punches_branch_date_idx ON staff_punches (branch_code, punch_date, punched_at)",
  "CREATE INDEX IF NOT EXISTS staff_punches_staff_date_idx ON staff_punches (staff_id, punch_date, punched_at)",
  "CREATE INDEX IF NOT EXISTS item_ingredients_item_idx ON item_ingredients (item_id)",
  "CREATE INDEX IF NOT EXISTS bill_ingredient_usage_bill_idx ON bill_ingredient_usage (bill_id)",
  "CREATE INDEX IF NOT EXISTS bill_ingredient_usage_branch_idx ON bill_ingredient_usage (branch_code)",
  "CREATE INDEX IF NOT EXISTS security_events_created_idx ON security_events (created_at)",
  "CREATE INDEX IF NOT EXISTS auth_sessions_token_hash_idx ON auth_sessions (token_hash)",
  // Raftaar v297 (8,400 bill ke baad har screen sust):
  // din/status/branch se chhaant database ke andar ho.
  "CREATE INDEX IF NOT EXISTS bills_status_closed_idx ON bills (status, closed_at)",
  "CREATE INDEX IF NOT EXISTS bills_branch_status_closed_idx ON bills (branch_code, status, closed_at)",
  "CREATE INDEX IF NOT EXISTS bills_closed_idx ON bills (closed_at)",
  "CREATE INDEX IF NOT EXISTS bills_created_idx ON bills (created_at)",
  "CREATE INDEX IF NOT EXISTS bill_lines_name_idx ON bill_lines (name)",
  "CREATE INDEX IF NOT EXISTS cash_movements_created_idx ON cash_movements (created_at)",
  "CREATE INDEX IF NOT EXISTS cash_summaries_created_idx ON cash_summaries (created_at)",
  "CREATE INDEX IF NOT EXISTS refunds_status_idx ON refunds (status)",
  "CREATE INDEX IF NOT EXISTS waste_log_date_idx ON waste_log (waste_date)",
];

async function migratePostgres() {
  const client = await (pool as any).connect();
  try {
    // Do server ek saath uthain to table banane ka kaam
    // ek hi karay, dusra intezaar karay.
    await client.query("SELECT pg_advisory_lock(727273)");
    try {
      const tables = Object.values(schemaPg).filter(
        (value: any) =>
          value &&
          typeof value === "object" &&
          Symbol.for("drizzle:IsDrizzleTable") in value,
      );
      // Pehle se bane column ek hi darkhwast mein dekh
      // lo, taake har jaagne par sainkadon darkhwastain
      // na jayein aur login dair se na khulay.
      const existing = await client.query(
        "SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public'",
      );
      const existingColumns = new Set(
        existing.rows.map(
          (row: any) => `${row.table_name}.${row.column_name}`,
        ),
      );
      for (const table of tables) {
        const config = getTableConfig(table as any);
        const columns = config.columns
          .map((column: any) => pgColumnSql(column, true))
          .join(", ");
        await client.query(
          `CREATE TABLE IF NOT EXISTS "${config.name}" (${columns})`,
        );
        for (const column of config.columns) {
          if (existingColumns.has(`${config.name}.${column.name}`)) continue;
          await client.query(
            `ALTER TABLE "${config.name}" ADD COLUMN IF NOT EXISTS ${pgColumnSql(column, false)}`,
          );
        }
        // Backup restore puranay id ke saath row banata
        // hai; id wali machine (sequence) sab se baray id
        // ke aagay rakho taake nayi bill/item puranay id
        // par kabhi na rukay.
        if (config.columns.some((column: any) => column.name === "id")) {
          await client.query(
            `SELECT setval(pg_get_serial_sequence($1, 'id'), GREATEST(COALESCE((SELECT MAX(id) FROM "${config.name}"), 1), 1), (SELECT MAX(id) IS NOT NULL FROM "${config.name}")) WHERE pg_get_serial_sequence($1, 'id') IS NOT NULL`,
            [config.name],
          );
        }
      }
      for (const statement of PG_INDEXES) {
        try {
          await client.query(statement);
        } catch (err: any) {
          console.error(
            `PostgreSQL index nahi bana (server chalta rahe ga): ${statement} — ${err?.message || err}`,
          );
        }
      }
    } finally {
      await client.query("SELECT pg_advisory_unlock(727273)");
    }
  } finally {
    client.release();
  }
}

async function migrate() {
  if (pool) {
    await migratePostgres();
    return;
  }
  (sqlite as any).exec(
    "CREATE TABLE IF NOT EXISTS _applied_migrations (name TEXT PRIMARY KEY)",
  );
  const done = new Set(
    (sqlite as any)
      .prepare("SELECT name FROM _applied_migrations")
      .all()
      .map((r: any) => r.name as string),
  );
  const files = (await readdir(join(root, "drizzle")))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sqlText = await readFile(join(root, "drizzle", file), "utf8");
    const statements = sqlText
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    const runAll = (sqlite as any).transaction(() => {
      for (const stmt of statements) (sqlite as any).exec(stmt);
      (sqlite as any)
        .prepare("INSERT INTO _applied_migrations (name) VALUES (?)")
        .run(file);
    });
    runAll();
    console.log(`migration applied: ${file}`);
  }
}

const ctx = {
  db: () => db,
  invalidateQueries: () => {},
};

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  // Service worker ships as sw.cjs in the artifact build and as
  // sw.js in this live package; both must serve as JavaScript or
  // registration/install/offline shell breaks on the live host.
  ".cjs": "text/javascript; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".ico": "image/x-icon",
};

function sendJson(res: any, status: number, body: unknown, req?: any) {
  const text = JSON.stringify(body);
  // Bara jawab chhota kar ke bhejo (v297): Top Selling jaisi
  // screen ka jawab 100 KB se zyada tha, phone par sust.
  if (
    text.length > 2048 &&
    String(req?.headers?.["accept-encoding"] || "").includes("gzip")
  ) {
    res.writeHead(status, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "content-encoding": "gzip",
      vary: "accept-encoding",
    });
    res.end(gzipSync(text, { level: 6 }));
    return;
  }
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(text);
}

// Raftaar v297: bhaari parhne wali screenon ka jawab thodi
// dair yaad rakho. Naya bill/Cash In koi bhi likhne wala
// kaam aate hi yaad saaf ho jati hai, is liye manager ko
// naya bill bagair refresh ke phir bhi foran dikhta hai.
// Ek hi sawal ek saath kai dafa aaye to hisaab ek dafa.
const READ_CACHE_ACTIONS = new Set([
  "getManagerDashboard", "getManagerSalesReport", "getShiftSalesReport",
  "getTopSellingItems", "getManagerIngredientUsage", "getManagerVatReport",
  "getManagerProfitReport", "getManagerExpensesReport",
  "getManagerPaymentsReport", "listManagerBills",
  "listManagerCashSummaries", "getManagerCashInDetails",
  "getManagerCashReceived", "getManagerMenu", "getAccountsOverview",
  "getDashboard", "listBills", "getState", "getThemeSettings",
  "listBranches",
]);
const NO_INVALIDATE_ACTIONS = new Set([
  "branchHeartbeat", "touchManagerSession", "seedStarter",
  "branchLogin", "managerLogin", "accountsLogin", "storeLogin",
  "branchSession", "managerSession", "accountsSession", "storeSession",
  "branchLoginStatus", "managerSetupStatus", "accountsSetupStatus",
  "storeSetupStatus",
]);
const readCache = new Map<string, { at: number; data: unknown }>();
const readInFlight = new Map<string, Promise<unknown>>();
const READ_CACHE_MS = 15_000;

async function handleAction(req: any, res: any) {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8_000_000) {
      sendJson(res, 413, { error: "Request too large." });
      return;
    }
  }
  let body: any;
  try {
    body = JSON.parse(raw || "{}");
  } catch {
    sendJson(res, 400, { error: "Bad request." });
    return;
  }
  const name = String(body.action || "");
  const action = Actions[name];
  if (!action) {
    sendJson(res, 404, { error: "Unknown action." });
    return;
  }
  try {
    // Login foran (2026-12-19): login/session/setup jawabon ko
    // sirf tables tayyar honay ka wait hai, menu seed ka nahi —
    // seed peeche chalta rehta hai aur main menu usay dekh
    // leta hai. Baaki har kaam poori tayyari ke baad.
    await (LOGIN_FIRST_ACTIONS.has(name) ? migrated : ready);
    const args = action.request.parse(body.args ?? {});
    if (!READ_CACHE_ACTIONS.has(name) && !NO_INVALIDATE_ACTIONS.has(name)) {
      readCache.clear();
    }
    const cacheKey = READ_CACHE_ACTIONS.has(name)
      ? `${name}:${JSON.stringify(args)}`
      : "";
    let checked: unknown;
    const hit = cacheKey ? readCache.get(cacheKey) : undefined;
    if (hit && Date.now() - hit.at < READ_CACHE_MS) {
      checked = hit.data;
    } else if (cacheKey && readInFlight.has(cacheKey)) {
      checked = await readInFlight.get(cacheKey);
    } else {
      const run = (async () => {
        const data = await action.handler(ctx, args);
        return action.response.parse(data);
      })();
      if (cacheKey) readInFlight.set(cacheKey, run);
      try {
        checked = await run;
        if (cacheKey) {
          if (readCache.size > 200) readCache.clear();
          readCache.set(cacheKey, { at: Date.now(), data: checked });
        }
      } finally {
        if (cacheKey) readInFlight.delete(cacheKey);
      }
    }
    sendJson(res, 200, { data: checked }, req);
  } catch (err: any) {
    // Zod validation issues keep their messages so the page can
    // show the same field errors as inside Muse.
    if (err && Array.isArray(err.issues)) {
      sendJson(res, 422, {
        error: `invalid args: ${JSON.stringify(err.issues)}`,
        issues: err.issues,
      });
      return;
    }
    const message =
      err instanceof Error && err.message
        ? err.message.split("\n")[0].slice(0, 480)
        : "Something went wrong. Please try again.";
    console.error(`action ${name} failed:`, err);
    sendJson(res, 400, { error: message });
  }
}

// Gzip har text file ke liye, ek dafa bana kar yaad rakho
// (2026-12-19): page ka code ~1.2 MB hai; bina gzip ke phone
// par pehli dafa khulna hi sust tha. Gzip mein wohi code
// takreeban chothai reh jata hai.
const gzipCache = new Map<string, Buffer>();
const GZIP_EXTS = new Set([".html", ".js", ".cjs", ".css", ".json", ".webmanifest", ".svg"]);
async function serveStatic(urlPath: string, req: any, res: any) {
  const clean = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, "");
  let filePath = join(publicDir, clean === "/" ? "index.html" : clean);
  if (!filePath.startsWith(publicDir) || !existsSync(filePath)) {
    // A missing asset (logo, icon, script) must be a real 404,
    // never index.html dressed as an image (bug fix 2026-12-19:
    // khaali sunahra gola logo). Only page routes fall back.
    if (extname(clean)) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Not found");
      return;
    }
    filePath = join(publicDir, "index.html");
  }
  try {
    const data = await readFile(filePath);
    const type = MIME[extname(filePath)] || "application/octet-stream";
    const isHtml = filePath.endsWith("index.html");
    // Service worker + manifest must never be immutable-cached,
    // or an installed app keeps an old worker after an update.
    const isPwaShell =
      filePath.endsWith("sw.js") ||
      filePath.endsWith("sw.cjs") ||
      filePath.endsWith("manifest.webmanifest");
    const headers: Record<string, string> = {
      "content-type": type,
      "cache-control":
        isHtml || isPwaShell
          ? "no-store"
          : "public, max-age=31536000, immutable",
      ...(isPwaShell ? { "service-worker-allowed": "/" } : {}),
    };
    if (
      GZIP_EXTS.has(extname(filePath)) &&
      String(req.headers["accept-encoding"] || "").includes("gzip")
    ) {
      let gz = gzipCache.get(filePath);
      if (!gz) {
        gz = gzipSync(data, { level: 6 });
        gzipCache.set(filePath, gz);
      }
      headers["content-encoding"] = "gzip";
      headers["vary"] = "accept-encoding";
      res.writeHead(200, headers);
      res.end(req.method === "HEAD" ? undefined : gz);
      return;
    }
    res.writeHead(200, headers);
    res.end(req.method === "HEAD" ? undefined : data);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not found");
  }
}

// Listen FIRST, prepare data behind it (bug fix 2026-12-19:
// live chhote server par login jawab hi nahi deta tha kyunke
// server migrations + seed khatam honay tak port hi nahi
// kholta tha — health check aur login screen dono atke rehte
// thay). Now /healthz and the login page + logo answer at
// once. Login jawab sirf tables (migrated) ka wait karta hai,
// menu seed peeche chalta hai — pehla login bhi foran.
const LOGIN_FIRST_ACTIONS = new Set([
  "branchLogin",
  "managerLogin",
  "accountsLogin",
  "storeLogin",
  "branchSession",
  "managerSession",
  "accountsSession",
  "storeSession",
  "branchLoginStatus",
  "managerSetupStatus",
  "accountsSetupStatus",
  "storeSetupStatus",
]);
const bootStartedAt = Date.now();
let tablesReady = false;
let bootError = "";
const migrated = (async () => {
  try {
    await migrate();
    tablesReady = true;
    console.log(`Lofty POS tables ready in ${Date.now() - bootStartedAt}ms`);
  } catch (err: any) {
    // Database se jod na banay (galat DATABASE_URL, band
    // database) to saaf likho aur /healthz par bhi batao;
    // chup chaap mitne wali file par kabhi nahi jana.
    bootError = String(err?.message || err).slice(0, 300);
    console.error("Lofty POS data tayyar nahi hua:", err);
    throw err;
  }
})();
// Darkhwast wala rasta migrated ka intezaar karke galti
// khud dikha deta hai; ye pakar sirf is liye hai ke
// khaali betha server galti par gir na jaye.
migrated.catch(() => {});
const ready = (async () => {
  await migrated.catch(() => {});
  try {
    if (tablesReady) await Actions.seedStarter.handler(ctx, {});
  } catch (err) {
    console.error("seedStarter on boot failed:", err);
  }
  console.log(`Lofty POS data ready in ${Date.now() - bootStartedAt}ms`);
})();

createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/healthz") {
    sendJson(res, bootError ? 503 : 200, {
      ok: !bootError,
      service: "lofty-donut-pos",
      data: persistentData ? "persistent" : "temporary-file",
      database: persistentData ? "postgresql" : "temporary-file",
      tablesReady,
      ...(bootError ? { error: "database se jod nahi bana — DATABASE_URL check karo" } : {}),
    });
    return;
  }
  if (url.pathname === "/actions" && req.method === "POST") {
    void handleAction(req, res);
    return;
  }
  if (req.method === "GET" || req.method === "HEAD") {
    void serveStatic(url.pathname, req, res);
    return;
  }
  res.writeHead(405, { "content-type": "text/plain" });
  res.end("Method not allowed");
}).listen(port, () => {
  console.log(`Lofty POS demo listening on port ${port}`);
});
