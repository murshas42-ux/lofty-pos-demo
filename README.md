# Lofty POS — free demo link (Render free)

Updated standalone package of artifact `punching-software` v216
(2026-12-19): clear all demo testing — data bilkul naya zero
(migration 0055). Logo fix + login speed fix v215 se waisay hi.

Logo: live link par logo ki jagah khaali hara gola tha. Wajah:
package mein Muse ke andar chalne wali one-file page
(dist-cvm, 1.8 MB) ja rahi thi; woh page har tasveer ko
Muse ke raaste se mangti hai, jo live server par hai hi
nahi, is liye logo/banner/portrait khaali rehte thay. Ab
package mein aam page hai (index.html 5.5 KB + alag code/
style/tasveer files, sab package ke andar, koi bahar ka
link nahi) aur logo page ke code ke andar hi hai (256px
WebP ~7 KB) — login header, side wala hissa, main menu,
neeche wala hissa aur bill par har jagah foran dikhta hai.
Banner/portrait tasveerein bhi halki kar di hain
(187 KB -> 42 KB, 79 KB -> 30 KB), saaf waisi hi.

Login speed: server ab pehle se tayyar bandha hua hai
(server/main.js, ek hi file, chhota kiya hua) — chhota muft
server jaagte hi code parhne/translate karne mein waqt nahi
lagata. Sirf better-sqlite3 bahar se aata hai. Page ka code
gzip mein jata hai (1.19 MB -> ~311 KB). Login jawab sirf
tables tayyar honay ka wait karta hai, menu seed peeche
chalta hai. Phone par login beech mein kata nahi jata
(45-50 second ki had, sirf network girne par ek aur
koshish; ghalat password foran saaf mana). Sust server ki
naqal (10% CPU) par naapa: purana v214 thanda start se
login tak ~14.8 second, naya v215 ~3.1 second; jaage hue
server par login chand second se bhi kam (naapa 3-95ms).
Render free ka apna jaagna (idle ke baad pehli dafa) is ke
upar hai, woh platform ka waqt hai.

Demo Login pehli screen par chaaron role ka waisa hi
(Branch, Owner/Manager, Accounts, Store Keeper — Gmail,
phone, password, Use Demo Login ek click). Data bilkul
naya zero (migration 0055), menu 149, categories 18,
inventory catalog 71 (lazy seed), Shop Logout Code OFF,
naam koi change nahi.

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
- First open after idle: Render free ka apna jaagna lagta
  hai (platform ka waqt); is package ka server us ke baad
  ~3 second mein login ke liye tayyar ho jata hai (sust
  server ki naqal par naapa). Jaaga hua ho to login foran.
- Demo menu and demo logins seed themselves on a fresh start:
  12 branches, 149 menu items, 71 inventory catalog items
  (seeded lazily on first Daily Inventory / Stock open),
  bills 0, har branch Cash In ke liye tayyar (Cash Out band),
  Shop Logout Code OFF. Migration 0055 clears all demo/testing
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
