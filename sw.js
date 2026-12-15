/* ArrowMind Service Worker – hält die Seite offline verfügbar (Netz zuerst, sonst Cache) */
const C = 'arrowmind-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const own = u.origin === self.location.origin, lib = /(^|\.)cdn\.jsdelivr\.net$|^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!own && !lib) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok || res.type === 'opaque') { const cl = res.clone(); caches.open(C).then(c => c.put(r, cl)) }
    return res;
  }).catch(async () => (await caches.match(r)) || (r.mode === 'navigate' ? (await caches.match('./')) || (await caches.match('./index.html')) : Response.error())));
});
