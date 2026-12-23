// Unrushed service worker: offline app shell + self-hosted model/WASM assets.
// Everything served is local; the network is only used for the first fetch.
const CACHE = 'unrushed-v1';

const isVendor = (p) =>
  p.startsWith('/mediapipe/') || p.startsWith('/orwasm/') || p.startsWith('/models/') || p.startsWith('/icons/');

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isVendor(url.pathname)) {
    // Cache-first: models and WASM are immutable and must work offline.
    e.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request)
            .then((res) => {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
              return res;
            })
            .catch(() => hit),
      ),
    );
    return;
  }

  // Network-first for the shell so updates land, cache fallback for offline.
  e.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok && (url.pathname === '/' || url.pathname.endsWith('.html'))) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return res;
      })
      .catch(() =>
        caches.match(request).then((hit) => hit || new Response('offline', { status: 503 })),
      ),
  );
});
