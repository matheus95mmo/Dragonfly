// Garagem: funciona sem internet depois da primeira abertura.
const PREFIXO = 'garagem-';
const VERSAO = PREFIXO + 'v1';
const ARQUIVOS = ['./', './index.html', './manifest.webmanifest', './css/app.css', './js/calculos.js', './js/app.js',
  './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO)
    .then(c => c.addAll(ARQUIVOS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

// Apaga só as versões antigas do Garagem: a mesma origem pode ter outros apps.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIXO) && k !== VERSAO).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Rede primeiro; sem internet, usa a cópia guardada.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' })
    .then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); }
      return r;
    })
    .catch(() => caches.open(VERSAO).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || Response.error())));
});
