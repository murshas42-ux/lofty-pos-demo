/* Lofty POS service worker (installable app, owner order 2026-12-18).
 *
 * Job: the installed app opens fast and the app shell is there
 * offline. It must never serve stale business data:
 *  - POST is never touched (bills, Cash In / Cash Out, sync,
 *    logins and approvals always go straight to the network).
 *  - Action / API requests are never cached.
 *  - Freshness checks that ask for no-store / reload pass through.
 *  - Page navigations are network-first, so a new POS version
 *    loads as soon as the device is online; the cached page is
 *    only the offline fallback.
 *  - Static files (hashed code/styles/images, icons, manifest)
 *    are stale-while-revalidate: instant open, refreshed in the
 *    background.
 * Bump CACHE_VERSION whenever this file's logic changes; old
 * Lofty PWA caches are deleted on activate, and so are old
 * "lofty-pos-shell-*" device copies (offline.ts, current
 * lofty-pos-shell-v5) so an offline reopen can never run an
 * old POS version (bug fix 2026-12-18).
 */
const CACHE_VERSION = "v82";
const CACHE_NAME = `lofty-pos-pwa-${CACHE_VERSION}`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(CACHE_NAME);
        // Best effort: app icons + manifest ready for install.
        await Promise.allSettled(
          [
            "./manifest.webmanifest",
            "./assets/icon-192.png",
            "./assets/icon-512.png",
            "./assets/icon-maskable-512.png",
            "./assets/apple-touch-icon.png",
            // Logo page ke andar hai (lofty-logo.ts), alag file
            // nahi — precache ki zaroorat nahi (2026-12-19).
          ].map((url) => cache.add(url)),
        );
      } catch {
        /* precache is best effort; runtime caching fills in */
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        for (const name of await caches.keys()) {
          if (
            (name.startsWith("lofty-pos-pwa-") && name !== CACHE_NAME) ||
            (name.startsWith("lofty-pos-shell-") &&
              name !== "lofty-pos-shell-v5")
          ) {
            await caches.delete(name);
          }
        }
      } catch {
        /* ignore */
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

function isStaticAsset(url, request) {
  if (["script", "style", "image", "font"].includes(request.destination)) {
    return true;
  }
  return (
    url.pathname.includes("/assets/") ||
    url.pathname.includes("/icons/") ||
    /\.(?:js|css|png|jpe?g|webp|gif|svg|ico|woff2?|webmanifest)$/i.test(
      url.pathname,
    )
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // Writes (bills, Cash In / Out, sync, login, approvals) are
  // never cached and never answered by this worker.
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  // The POS's own freshness checks ask past every cache; obey.
  if (
    request.cache === "no-store" ||
    request.cache === "reload" ||
    request.cache === "no-cache"
  ) {
    return;
  }
  // Data / action endpoints: network only, never cached, so
  // sales, cash and sync data can never come back stale.
  if (url.pathname.includes("/actions") || url.pathname.includes("/api/")) {
    return;
  }

  if (request.mode === "navigate") {
    // Network-first: a new version wins immediately online; the
    // saved page only opens the app when there is no internet.
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(request, fresh.clone());
          }
          return fresh;
        } catch {
          const cache = await caches.open(CACHE_NAME);
          const saved =
            (await cache.match(request, { ignoreSearch: true })) ||
            (await cache.match(self.registration.scope, {
              ignoreSearch: true,
            }));
          if (saved) return saved;
          throw new Error("offline and no saved Lofty POS page");
        }
      })(),
    );
    return;
  }

  if (isStaticAsset(url, request)) {
    // Stale-while-revalidate: open instantly from the device,
    // refresh the saved copy in the background. Code/style file
    // names are hashed per version, so a new version's files are
    // new URLs and are never confused with the old ones.
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const saved = await cache.match(request, { ignoreSearch: true });
        const refresh = fetch(request)
          .then(async (fresh) => {
            if (fresh && fresh.ok) {
              await cache.put(request, fresh.clone());
            }
            return fresh;
          })
          .catch(() => null);
        if (saved) {
          event.waitUntil(refresh);
          return saved;
        }
        const fresh = await refresh;
        if (fresh) return fresh;
        throw new Error("offline and file not saved on this device");
      })(),
    );
  }
  // Anything else same-origin: straight to the network.
});
