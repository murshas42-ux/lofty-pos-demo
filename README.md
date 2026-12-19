# Lofty POS — free demo link (Render free)

Updated standalone package of artifact `punching-software` v207
(2026-12-19, after the big final check): shop-style punching
process with Lofty's own option names and green/gold look,
Morning/Night Shift Sales, full-screen Payment Method,
pagination, dark-green branch keyboard, Install App kept
(Full Screen option removed), Shop Logout Code in My Account
(default OFF). Everything else carries over: dashboard,
Security, ingredients, staff check-in, offline sync.

Demo only. This is not official POS. This is only demo.

WARNING — demo logins/codes are shown on the login screen for
checking, and My Account shows the current passwords/codes in
plain text. Anyone with the link can read them and log in as
Manager. Do not send this link to the manager/owner until the
demo logins/codes are replaced or hidden.

- The old Render service/link was permanently deleted
  (2026-12-19). This package needs a NEW Render web service;
  the old link will not come back.
- Render free web service, plan `free`, $0, no card.
- First open after idle takes about 30–60 seconds (free service wakes up).
- Demo menu and demo logins seed themselves on a fresh start:
  12 branches, 149 menu items, 71 inventory catalog items
  (seeded lazily on first Daily Inventory / Stock open),
  bills 0, Cash In ON / Cash Out blocked per branch,
  Shop Logout Code OFF.
- Fresh live data does NOT carry over artifact data.
- Free disk is temporary: demo bills/data reset when the free
  service restarts or redeploys. Real branch use needs the paid
  server + database later, only with the owner's approval.
- Service worker: `public/sw.js` (and identical `sw.cjs`, which
  the client tries first) — server serves both as JavaScript
  with `service-worker-allowed: /` and no-store, so Install App
  and offline shell work on the live host.
- Separate from the Lofty website and its manager link. Nothing
  here touches lofty-donut-demo.pages.dev.

Deploy: put this package at the root of a GitHub repo, then
Render → New → Web Service → Free plan ($0) → build
`npm install --omit=dev`, start `npm start`, health check
`/healthz`. (`render.yaml` carries the same settings.)
