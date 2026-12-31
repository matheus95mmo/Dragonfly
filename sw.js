// DragonFly: funciona sem internet depois da primeira abertura.
const VERSAO = 'dragonfly-web-v19';
const ARQUIVOS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './js/fx.js',
  './js/arte.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

// Instalação: baixa tudo direto do servidor (sem cache HTTP antigo) e guarda na versão nova.
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSAO)
      .then(c => Promise.all(ARQUIVOS.map(u => fetch(u, { cache: 'reload' }).then(r => {
        if (!r.ok) throw new Error('falhou ' + u);
        return c.put(new URL(u, self.registration.scope).href, r);
      }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Rede primeiro (até 4 s); sem internet, usa a cópia guardada.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  const rede = new Promise((ok, falha) => {
    const t = setTimeout(() => falha(new Error('lento')), 4000);
    fetch(e.request, { cache: 'no-cache' }).then(r => {   // confere no servidor: nunca mistura arquivos de duas versões
      clearTimeout(t);
      if (r && r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(e.request, copia)); }
      ok(r);
    }, err => { clearTimeout(t); falha(err); });
  });
  e.respondWith(
    rede.catch(() => caches.match(e.request, { ignoreSearch: true }).then(res => res || Response.error()))
  );
});
