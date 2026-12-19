// Lofty POS demo server — standalone, free-tier friendly.
// Serves the built POS page and the same action API the page
// already speaks: POST /actions {action, args} -> {data}.
// Data lives in a local SQLite file. On Render free the disk is
// temporary, so this is a DEMO link for checking: the menu and
// demo logins seed themselves on every fresh start, and demo
// bills reset when the free service restarts. Real branch use
// needs the paid server + database (owner decision, later).
import { createServer } from "node:http";
import { gzipSync } from "node:zlib";
import { readFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { Actions } from "./src/actions";
import * as schema from "./src/schema";

const root = fileURLToPath(new URL("..", import.meta.url));
const publicDir = join(root, "public");
const port = Number(process.env.PORT || 3000);
const dbPath = process.env.DB_PATH || join(root, "lofty-donut-pos.db");

const sqlite = new Database(dbPath);
sqlite.pragma("journal_mode = WAL");
const db = drizzle(sqlite, { schema });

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
(db as any).batch = async (queries: any[]) => {
  const runAll = sqlite.transaction((qs: any[]) =>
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

async function migrate() {
  sqlite.exec(
    "CREATE TABLE IF NOT EXISTS _applied_migrations (name TEXT PRIMARY KEY)",
  );
  const done = new Set(
    sqlite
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
    const runAll = sqlite.transaction(() => {
      for (const stmt of statements) sqlite.exec(stmt);
      sqlite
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

function sendJson(res: any, status: number, body: unknown) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(text);
}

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
  const action = (Actions as Record<string, any>)[name];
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
    const data = await action.handler(ctx, args);
    const checked = action.response.parse(data);
    sendJson(res, 200, { data: checked });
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
const migrated = (async () => {
  await migrate();
  console.log(`Lofty POS tables ready in ${Date.now() - bootStartedAt}ms`);
})();
const ready = (async () => {
  await migrated;
  try {
    await (Actions as Record<string, any>).seedStarter.handler(ctx, {});
  } catch (err) {
    console.error("seedStarter on boot failed:", err);
  }
  console.log(`Lofty POS data ready in ${Date.now() - bootStartedAt}ms`);
})();

createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  if (url.pathname === "/healthz") {
    sendJson(res, 200, { ok: true, service: "lofty-donut-pos" });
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
