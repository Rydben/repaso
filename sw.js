const V = 'repaso-v13';
const CORE = ['./', './index.html', './pwa.js', './js/app.js', './js/core.js', './lib/chess.js', './data/book.json', './engine/sf.js', './engine/sf.wasm', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const url = new URL(r.url);
  const save = res => { if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; };
  if (r.mode === 'navigate' || url.origin !== location.origin) {
    // red primero (para recibir actualizaciones), caché si no hay conexión
    e.respondWith(fetch(r).then(save).catch(() => caches.match(r).then(m => m || caches.match('./index.html'))));
    return;
  }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(save)));
});
