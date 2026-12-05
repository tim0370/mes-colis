// Fonctionnement hors ligne (https uniquement, désactivé en local).
// Avec internet : on prend la dernière version en ligne (et on la garde de côté). Sans internet : la copie gardée.
// Augmenter VERSION (et celle de js/app.js) et tenir FILES à jour à chaque nouveau fichier.
const VERSION = 'colis-3';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/ui.js', 'js/store.js', 'js/lire.js', 'js/prenoms.js', 'js/pc.js',
  'lib/tesseract/tesseract.min.js', 'lib/tesseract/worker.min.js',
  'lib/tesseract/core/tesseract-core-relaxedsimd-lstm.wasm.js', 'lib/tesseract/core/tesseract-core-simd-lstm.wasm.js', 'lib/tesseract/core/tesseract-core-lstm.wasm.js',
  'lib/tesseract/lang/fra.traineddata.gz',
  'lib/zxing/share.js', 'lib/zxing/reader/index.js', 'lib/zxing/zxing_reader.wasm',
  'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  // Les gros fichiers de lecture ne changent pas : la copie gardée d'abord.
  if (u.pathname.includes('/lib/')) {
    e.respondWith(caches.open(VERSION).then(c => c.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; }))));
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const lent = new Promise((_, rej) => setTimeout(() => rej(new Error('lent')), 5000));
      const res = await Promise.race([fetch(r, { cache: 'no-cache' }), lent]);
      if (res.ok) c.put(r, res.clone());
      return res;
    } catch {
      return (await c.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' && await c.match('./')) || Response.error();
    }
  })());
});
