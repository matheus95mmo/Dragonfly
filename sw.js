// DragonFly: funciona sem internet depois da primeira abertura.
const VERSAO = 'dragonfly-web-v3';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './js/world.js',
  './js/fx.js',
  './js/sprites.js',
  './js/dragon.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(res => res || fetch(e.request).then(r => {
      if (r && r.ok && new URL(e.request.url).origin === self.location.origin) {
        caches.open(VERSAO).then(c => c.put(e.request, r.clone()));
      }
      return r;
    }))
  );
});
