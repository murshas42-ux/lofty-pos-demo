# Lofty POS — free demo link (Render free)

Updated standalone package of artifact `punching-software` v213
(2026-12-19): login hang fix — har role (Branch,
Owner/Manager, Accounts, Store Keeper) ka login foran khulta
hai, "Logging in…" par atakna khatam; server jawab na de to
15 second mein saaf paighaam aur dobara tap. Poora POS check
ho chuka hai. Punching screen bilkul fix, ek hi screen, bill
wala hissa dukaan jaisa patla, code ek click par foran
khulta hai. Payment Method wali window dukaan walay POS jaisi
bilkul — window beech mein khulti hai, peeche punching halka
dikhta hai, phone aur computer dono par. Bayein 3 column mein
bare dabay, sirf naam, koi icon nahi. Dayein patla hisaab:
Order ID, Ticket Number, Order Type, Cashier Name, phir Total
Amount, Amount Paid, Balance, sab se neeche laal Close. Upar
Saved · Online nahi, doosra total nahi, item wali line nahi,
hidayat wala dabba nahi — scroll nahi karna parta. Tareeqay
sirf wohi 7 jo ON hain: Cash, Card, BenefitPay, Apple Pay,
Talabat, Jahez, Keeta. Cash dabane par raqam wali choti
window, Confirm/Cancel, Give Back bara, No par wapas wahi
window, Yes par receipt aur Done se seedha main menu.
Punching mein Saved/dot/Sync kuch nahi, dot aur Sync sirf
main menu par. Baqi sab waisa hi hai: shop-style punching
process with Lofty's own option names and green/gold look,
Morning/Night Shift Sales, pagination, dark-green branch
keyboard, Install App kept (Full Screen option removed),
Shop Logout Code in My Account (default OFF), dashboard,
Security, ingredients, staff check-in, offline sync.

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
  Shop Logout Code OFF. Migration 0052 clears all demo/testing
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
