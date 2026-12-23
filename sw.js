/* Guarda solo la página (nunca datos del cliente). Al publicar cambios: subir la versión aquí y en config.js. */
const V = 'pikazo-1.4.0';
const BASE = ['./', 'index.html', 'estilo.css', 'config.js', 'app.js', 'manifest.webmanifest', 'img/iso.svg', 'img/logo.svg', 'img/logo-negativo.svg', 'img/icono-192.png', 'fuentes/inter.woff2', 'fuentes/bricolage-700.woff2', 'fuentes/bricolage-800.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pikazo-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
