// Échecs : fonctionnement sans connexion (application, Stockfish et polices gardés en cache)
const V = 'echecs-v16';
const CORE = ['./', './index.html', './manifest.webmanifest', './sf-worker.js', './firebase-config.js', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
const SF = 'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/stockfish-19-asm.js';
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(V);
  await c.addAll(CORE);
  try { const r = await fetch(SF, { mode: 'cors' }); if (r.ok) await c.put(SF, r); } catch (err) {}
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
  await self.clients.claim();
})()));
const keep = (req, res) => caches.open(V).then(c => c.put(req, res)).catch(() => {});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    // la page : réseau d'abord pour recevoir les mises à jour, sinon la copie en cache
    e.respondWith((async () => {
      try {
        const r = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error('lent')), 4000))]);
        if (r && r.ok) { keep('./index.html', r.clone()); return r; }
      } catch (err) {}
      return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
    })());
    return;
  }
  if (url.origin === self.location.origin && url.pathname.endsWith('firebase-config.js')) {
    e.respondWith(fetch(req).then(r => { if (r.ok) keep(req, r.clone()); return r; }).catch(() => caches.match(req)));
    return;
  }
  const ours = url.origin === self.location.origin, cdn = /(^|\.)(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)$/.test(url.hostname);
  if (!ours && !cdn) return;
  e.respondWith((async () => {
    const hit = await caches.match(req.url === SF ? SF : req);
    if (hit) return hit;
    const r = await fetch(req);
    if (r && (r.ok || r.type === 'opaque')) keep(req, r.clone());
    return r;
  })());
});
