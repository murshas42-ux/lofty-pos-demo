# Lofty POS — free demo link (Render free)

Updated standalone package of artifact `punching-software` v175
(bugs-fix version, 2026-12-18): new dashboard, Security,
Install App fix, ingredients, staff check-in.

Demo only. This is not official POS. This is only demo.

- Render free web service, plan `free`, $0, no card.
- First open after idle takes about 30–60 seconds (free service wakes up).
- Demo menu and demo logins seed themselves on a fresh start:
  12 branches, 149 menu items, 71 inventory catalog items,
  bills 0, Cash In ON / Cash Out blocked per branch.
- Fresh live data does NOT carry over artifact data.
- Free disk is temporary: demo bills/data reset when the free
  service restarts or redeploys. Real branch use needs the paid
  server + database later, only with the owner's approval.
- Service worker: `public/sw.js` (and identical `sw.cjs`, which
  the client tries first) — server serves both as JavaScript.
- Separate from the Lofty website and its manager link. Nothing
  here touches lofty-donut-demo.pages.dev.

Deploy: Render → service `lofty-pos-demo` → resume / Manual Deploy
→ Free plan ($0) → build `npm install --omit=dev`, start `npm start`,
health check `/healthz`.
