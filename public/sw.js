/* MotoDesk — service worker.
 * - /api/* nigdy nie jest cache'owane (dane zawsze świeże, sesje nie wyciekają do cache).
 * - Zasoby z /assets/ (z hashem w nazwie) i ikony: cache-first.
 * - Nawigacja: sieć, a bez internetu ostatnia zapisana wersja aplikacji.
 */
const PREFIX = 'motodesk-';
const CACHE = `${PREFIX}v2`;
/** Katalog aplikacji: „/” na serwerze, „/nazwa-repo/” na GitHub Pages. */
const BASE = new URL('./', self.location.href).pathname;
const SHELL = [BASE, `${BASE}manifest.webmanifest`, `${BASE}icons/icon-192.png`];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// Na github.io wiele stron dzieli jedną pamięć podręczną, więc usuwamy tylko własne wpisy
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(BASE, copy));
          }
          return res;
        })
        .catch(() => caches.match(BASE))
    );
    return;
  }

  if (['assets/', 'icons/', 'images/'].some((dir) => url.pathname.startsWith(BASE + dir))) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});
