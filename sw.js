// Offline shell. Map tiles are kept only as you view them, up to a limit; nothing is bulk downloaded.
const V = 'wayfare-7', TILES = 'wayfare-tiles', MAX = 900;
const SHELL = ['./', 'index.html', 'app.css', 'js/engine.js', 'js/live.js', 'js/track.js', 'js/nav.js', 'js/app.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/instrument-sans.woff2', 'data/rail.json', 'data/tube.json', 'data/thames.json', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-180.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== TILES).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.hostname === 'tile.openstreetmap.org') {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) { c.put(e.request, r.clone()); c.keys().then(k => k.length > MAX && k.slice(0, 100).forEach(x => c.delete(x))); }
      return r;
    }).catch(() => Response.error()));
  } else if (u.origin === location.origin) {
    // Newest version when online, saved copy when not.
    e.respondWith(fetch(e.request).then(r => { if (r.ok) { const x = r.clone(); caches.open(V).then(c => c.put(e.request, x)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
  }
});
