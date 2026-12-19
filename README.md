# Lofty POS — free demo link (Render free)

Updated standalone package of artifact `punching-software` v214
(2026-12-19): live login fix — pehli login screen par hi
"Demo Login · For Checking" wala dabba saaf dikhta hai
(Branch, Owner/Manager, Accounts, Store Keeper — Gmail, phone,
password aur Use Demo Login; ek click mein bhar kar andar khul
jata hai). Logo theek dikhta hai (khaali sunahra gola khatam).
Chhote muft server ke liye login halka: server port foran
kholta hai, page/logo pehle jawab dete hain, data peeche
tayyar hota hai; page gzip mein jata hai; login jawab slow ho
to khud 3 dafa koshish karta hai, ghalat password par saaf
paighaam. Punching ek screen fix (phone + computer check),
Cash In ke baad options band rehne wali kharabi theek.
Data bilkul naya zero (migration 0053), menu 149, inventory
catalog 71, Shop Logout Code OFF, naam koi change nahi.

Demo only. This is not official POS. This is only demo.

WARNING — demo logins/codes are shown on the login screen for
checking, and My Account shows the current passwords/codes in
plain text. Anyone with the link can read them and log in as
Manager. Do not send this link to the manager/owner until the
demo logins/codes are replaced or hidden.

- Live service name is `lofty-donut-pos`. The old leaked
  service/link was permanently deleted (2026-12-19) and must
  never be reused, resumed or sent again.
- Render free web service, plan `free`, $0, no card.
- First open after idle takes about 30–60 seconds (free service wakes up).
- Demo menu and demo logins seed themselves on a fresh start:
  12 branches, 149 menu items, 71 inventory catalog items
  (seeded lazily on first Daily Inventory / Stock open),
  bills 0, har branch Cash In ke liye tayyar (Cash Out band),
  Shop Logout Code OFF. Migration 0053 clears all demo/testing
  data again, so the POS starts bilkul naya zero.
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
`/healthz`. (`render.yaml` carries the same settings, service
name `lofty-donut-pos`.)
