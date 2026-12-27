const NAME = 'noontin-1';
const FILES = ['./', 'app.css', 'app.min.js', 'room.webp', 'sansita-800.woff2', 'mukta-400.woff2', 'mukta-600.woff2', 'icon-192.png', ...['egg', 'corn', 'tomato', 'orzo', 'prawn', 'soup', 'berries', 'rice', 'kale', 'leaf'].map((d) => `${d}.webp`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('noontin') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { // Fresh when online, saved copy when not.
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(NAME).then((k) => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
