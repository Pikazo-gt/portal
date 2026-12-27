/* Guarda solo la página (nunca datos del cliente). Al publicar cambios: subir la versión aquí y en config.js. */
const V = 'pikazo-1.7.0';
const BASE = ['./', 'index.html', 'panel.html', 'panel.js', 'panel.css', 'estilo.css', 'config.js', 'app.js', 'manifest.webmanifest', 'img/iso.svg', 'img/logo.svg', 'img/logo-negativo.svg', 'img/icono-192.png', 'img/insignia.png', 'fuentes/inter.woff2', 'fuentes/bricolage-700.woff2', 'fuentes/bricolage-800.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('pikazo-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'actualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});

/* Avisos: llega un toque sin contenido y aquí se le pide el texto al servidor */
self.window = self; importScripts('config.js');
const DICE = { t: 'PIKAZO', x: 'Hay novedades en Mi portafolio.', u: '' };
async function mostrarAvisos() {
  let m = [];
  try {
    const s = await self.registration.pushManager.getSubscription(), ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), 20000);
    const r = await fetch(self.SERVIDOR, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion: 'mensajes', d: { endpoint: s.endpoint } }) });
    clearTimeout(reloj); m = (await r.json()).mensajes || [];
  } catch (e) { m = []; }
  await Promise.all((m.length ? m : [DICE]).map((x, i) => self.registration.showNotification(String(x.t), { body: String(x.x), icon: 'img/icono-192.png', badge: 'img/insignia.png', lang: 'es', tag: 'pikazo-' + Date.now() + i, vibrate: [90, 60, 90, 60, 320], data: { u: String(x.u || '') } })));
}
self.addEventListener('push', e => e.waitUntil(mostrarAvisos()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const u = e.notification.data && /^https:\/\//.test(e.notification.data.u) ? e.notification.data.u : self.registration.scope;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(v => { const ya = v.find(x => x.url.startsWith(self.registration.scope)); return ya && u.startsWith(self.registration.scope) ? ya.focus() : self.clients.openWindow(u); }));
});
