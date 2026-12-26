/* PadalaPlan service worker — offline-first app shell + runtime asset cache.
   Bump CACHE_VERSION whenever the caching strategy changes. */
const CACHE_VERSION = 'padalaplan-v5';
const SHELL = [
  './',
  './manifest.webmanifest',
  './favicon.png',
  './favicon.svg',
  './favicon.ico',
  './apple-touch-icon.png',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png',
  './brand/mark-on-light.svg',
  './brand/mark-on-dark.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await cache.addAll(SHELL);
      // Precache the hashed JS/CSS/font files referenced by index.html so the
      // very first offline visit already has the full app.
      try {
        const res = await fetch('./', { cache: 'no-cache' });
        const html = await res.text();
        const urls = [...html.matchAll(/(?:src|href)="((?:\.\/|\/)assets\/[^"]+)"/g)].map((m) => m[1]);
        await Promise.all(urls.map((u) => cache.add(u).catch(() => undefined)));
      } catch (_) {
        /* offline during install: runtime caching fills in later */
      }
    }),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never intercept cross-origin calls (e.g. the live FX rate API); the app
  // handles its own offline fallback for those.
  if (url.origin !== self.location.origin) return;

  // Navigations: network first (fresh build), fall back to cached shell.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Never store an error page or a redirect as the offline app.
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put('./', copy));
          }
          return res;
        })
        .catch(() => caches.match('./')),
    );
    return;
  }

  // Static assets: cache first, then network (and store).
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
        }
        return res;
      });
    }),
  );
});
