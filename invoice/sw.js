const NAME = 'counterfoil-1';
const FILES = ['./', 'app.css', 'app.min.js', 'pdf.js', 'qr.js', 'icon-192.png', ...['plain', 'narrow', 'book', 'type', 'soft'].flatMap((f) => ['4.woff2', '7.woff2', '4.woff', '7.woff'].map((x) => f + x))];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('counterfoil') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => { // Fresh when online, saved copy when not.
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(NAME).then((k) => k.put(e.request, c)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
