'use strict';
document.addEventListener('contextmenu', e => { if (e.target.tagName === 'IMG') e.preventDefault(); });
document.addEventListener('dragstart', e => e.preventDefault());

/* ===== Datos (llegan del servidor al entrar; no se guardan en el dispositivo) ===== */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vacio = () => ({ nombre: '', arroba: '', wa: '', bio: '', frase: '', colores: ['#d9d7e3'] });
let IMG = {}, VID = {}, CLIENT = vacio(), PRECIO = {}, PACKS = {}, DESC_SUPER = 0, DESC_VISTA = [], ITEMS = [], BY = {}, COMPRAS = null, DIAS_BAUL = 30;
const TIPO = { perfil: 'Foto de perfil', imagen: 'Imagen', historia: 'Historia', video: 'Video', portada: 'Portada destacada', portada_fb: 'Portada de Facebook', portada_wa: 'Portada de WhatsApp' };
const PLURAL = { perfil: 'fotos de perfil', imagen: 'imágenes', historia: 'historias', video: 'videos', portada: 'portadas', portada_fb: 'portadas de Facebook', portada_wa: 'portadas de WhatsApp' };
const RED = { ig: 'Instagram', fb: 'Facebook', tt: 'TikTok', wa: 'WhatsApp' };
const VISTA = { ig: ['perfil', 'imagen', 'historia', 'portada'], fb: ['perfil', 'imagen', 'portada_fb'], tt: ['perfil', 'video'], wa: ['perfil', 'imagen', 'historia', 'portada_wa'] };
const foto = u => /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
const corto = p => { if (p.corto) return p.corto; const w = String(p.n).split(' ').slice(0, 2).join(' '); return w.length > 12 ? w.slice(0, 11) + '…' : w; };
function cargar(d) {
  PRECIO = d.precios; DESC_SUPER = d.descSuper; DESC_VISTA = d.descVista || [];
  PACKS = { p1: { n: 'Pack 1', d: '1 video + 3 imágenes', slots: { video: 1, imagen: 3 }, price: d.packs.p1 },
            p2: { n: 'Pack Historias', d: '5 historias', slots: { historia: 5 }, price: d.packs.p2 } };
  const c = d.cliente;
  CLIENT = { raw: String(c.nombre || ''), nombre: esc(c.nombre), arroba: esc(c.arroba), wa: esc(c.wa), bio: esc(c.bio), frase: esc(c.frase), colores: c.colores.filter(x => /^#[0-9a-f]{6}$/i.test(x)) };
  IMG = {}; VID = {};
  ITEMS = d.piezas.map(p => { IMG[p.id] = foto(p.uri); return { id: p.id, t: p.t, n: esc(p.n), short: esc(corto(p)), texto: esc(p.texto || p.n), pr: typeof p.pr === 'number' && p.pr >= 0 ? p.pr : null }; });
  BY = Object.fromEntries(ITEMS.map(i => [i.id, i]));
}
const ofT = (...ts) => ITEMS.filter(i => ts.includes(i.t)).map(i => i.id);
const PID = () => (ITEMS.find(i => i.t === 'perfil') || {}).id;

/* ===== Servidor ===== */
async function llamar(accion, d, ms = 60000, sigue = false) {   // sigue: termina aunque la página cambie (al irse a pagar)
  if (!window.SERVIDOR) return { error: 'El portal todavía no está conectado. Consultas por WhatsApp al 3096-7362.' };
  const ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await (await fetch(window.SERVIDOR, { method: 'POST', signal: ctl.signal, keepalive: sigue, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion, d: Object.assign({ token: S.token }, d) }) })).json();
    if (r && r.error === 'SESION') { if (S.logged) { salir(); S.err = 'La sesión terminó. Hay que entrar de nuevo.'; render(); } return null; }
    return r;
  } catch (e) { return { error: e && e.name === 'AbortError' ? 'El servidor tardó demasiado. Conviene revisar «Mi baúl» antes de pedir otra vez.' : 'No se pudo conectar. Hay que revisar el internet e intentar de nuevo.' }; }
  finally { clearTimeout(reloj); }
}

/* ===== Estado y reglas ===== */
const INICIO = () => ({ logged: false, token: '', user: '', tab: 'ig', sel: [], pack: null, hoy: '', hasta: null, hastaTmp: '', sheet: null, req: false, carro: false, avi: '', dueno: '', duenoOk: false, deCarro: false, primer: false, sent: false, err: '', busy: '', codigo: '', totalSrv: 0, wel: false, soloNov: false, paso: null, toca: false, inst: false, archivo: null, pagoUrl: '', pagado: false, rev: false, retorno: '', rEstado: '' });
const S = INICIO();
const hoyGT = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guatemala', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const day = s => Math.floor(Date.parse(s + 'T00:00:00Z') / 86400000);
const fmt = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return d + '/' + m + '/' + y; };
const addDays = (s, n) => new Date((day(s) + n) * 86400000).toISOString().slice(0, 10);
const precioDe = id => typeof BY[id].pr === 'number' ? BY[id].pr : PRECIO[BY[id].t];
const loose = ids => ids.reduce((a, id) => a + precioDe(id), 0);   // pr: precio propio que PIKAZO le puso a la pieza
const superPrice = () => Math.round(loose(ITEMS.map(i => i.id)) * (1 - DESC_SUPER) / 5) * 5;
const descVista = n => (DESC_VISTA.find(x => n >= x[0]) || [0, 0])[1];
const vistaPrice = tab => { const ids = ofT(...VISTA[tab]); return Math.round(loose(ids) * (1 - descVista(ids.length))); };
const counts = ids => ids.reduce((o, id) => { const t = BY[id].t; o[t] = (o[t] || 0) + 1; return o; }, {});
const esVista = () => !!S.pack && S.pack.startsWith('v_');
const packFalta = () => { if (!PACKS[S.pack]) return []; const c = counts(S.sel); return Object.entries(PACKS[S.pack].slots).map(([t, n]) => [t, n - (c[t] || 0)]).filter(x => x[1] > 0); };
const total = () => !S.pack ? loose(S.sel) : S.pack === 'super' ? superPrice() : esVista() ? vistaPrice(S.pack.slice(2)) : PACKS[S.pack].price;
const nomPack = () => !S.pack ? '' : S.pack === 'super' ? 'Superpack' : esVista() ? 'Vista ' + RED[S.pack.slice(2)] : PACKS[S.pack].n;
const Q = n => 'Q' + n;
let TARJETA = true;   // ¿el servidor puede cobrar con tarjeta? Si no, se pide el link como antes
const ePagar = () => TARJETA ? 'Pagar con tarjeta' : 'Pedir link de pago';
const say = t => { $('aviso').innerHTML = `<div class="toast">${esc(t)}</div>`; clearTimeout(say.t); say.t = setTimeout(() => { $('aviso').innerHTML = ''; }, 3200); };

/* ===== Memoria del dispositivo: solo la sesión y los contadores del recorrido ===== */
const MEM = {};
const lee = k => { try { return localStorage.getItem(k); } catch (e) { return MEM[k] || null; } };
const pon = (k, v) => { MEM[k] = String(v); try { localStorage.setItem(k, v); } catch (e) { /* modo privado */ } };
const quita = k => { delete MEM[k]; try { localStorage.removeItem(k); } catch (e) { /* modo privado */ } };

/* ===== Carrito: se guarda en el dispositivo hasta que lo paga o lo vacía ===== */
const guardarCarrito = () => pon('pikazo_carrito', JSON.stringify({ u: S.user, sel: S.sel, pack: S.pack }));
function leerCarrito() {   // solo lo de este usuario y lo que todavía está disponible
  let c = null; try { c = JSON.parse(lee('pikazo_carrito') || 'null'); } catch (e) { /* nada */ }
  const mio = c && c.u === S.user && Array.isArray(c.sel) ? c : { sel: [], pack: null };
  S.sel = mio.sel.filter(id => BY[id]); S.pack = PACKS[mio.pack] ? mio.pack : null;
}
function yaPagado(codigo) {   // si lo que se pagó fue el carrito, queda vacío
  if (lee('pikazo_pagando') !== codigo) return;
  quita('pikazo_carrito'); quita('pikazo_pagando'); if (!S.req) leerCarrito();
}

/* ===== Vistas de las redes ===== */
const im = k => IMG[k] ? `<img src="${IMG[k]}" alt="${BY[k] ? BY[k].n : ''}">` : '<div style="aspect-ratio:1;background:#e5e7eb"></div>';
const abre = (id, cls = '') => `class="${cls} pc ${S.sel.includes(id) ? 'sel' : ''}" data-open="${esc(id)}" role="button" tabindex="0"`;
const avatar = (css = '', dentro = '') => PID() ? `<div ${abre(PID())} style="border-radius:50%;${css}"><img class="av" style="${dentro}" src="${IMG[PID()]}" alt="Foto de perfil"></div>` : '';
const av = () => PID() ? `<img src="${IMG[PID()]}" alt="">` : '';
/* Relleno con los colores del cliente: no se toca ni se cobra */
const relleno = (hay, min, cols) => { const t = Math.max(min, Math.ceil(hay / cols) * cols), c = CLIENT.colores; return Array.from({ length: t - hay }, (_, k) => { const i = hay + k; return `<div class="rell" aria-hidden="true" style="background:${c[(i + Math.floor(i / cols)) % c.length]}"></div>`; }).join(''); };
const redondas = ids => ids.map(id => `<div ${abre(id, 'it')}><div class="ring">${im(id)}</div>${BY[id].short}</div>`).join('') || '<div class="empty">Sin historias en este momento</div>';

function vIG() {
  const posts = ofT('imagen'), sts = ofT('historia'), hls = ofT('portada');
  return `<div class="ig">
   <div class="hd">${avatar()}<div class="nums"><div><b>${posts.length}</b>publicaciones</div><div><b>${sts.length}</b>historias</div><div><b>${ofT('video').length}</b>reels</div></div></div>
   <div class="bio"><b>${CLIENT.nombre}</b>${CLIENT.bio}<br>${CLIENT.frase}<br>📲 WhatsApp ${CLIENT.wa}</div>
   <div class="sub">Historias</div><div class="row">${redondas(sts)}</div>
   ${hls.length ? `<div class="sub">Destacadas</div><div class="row">${hls.map(id => `<div ${abre(id, 'it hl')}>${im(id)}${BY[id].short}</div>`).join('')}</div>` : ''}
   <div class="sub">Publicaciones</div>
   <div class="grid">${posts.map(id => `<div ${abre(id)}>${im(id)}</div>`).join('')}${relleno(posts.length, 12, 3)}</div></div>`;
}
function vFB() {
  const posts = ofT('imagen'), cab = `<div class="ph">${av()}<b>${CLIENT.nombre}</b></div>`;
  const cv = ofT('portada_fb')[0];   // la portada de Facebook, si la hay; si no, la primera publicación de relleno
  return `<div class="fb">${cv ? `<div ${abre(cv, 'cover real')}>${im(cv)}</div>` : `<div class="cover" style="background:${CLIENT.colores[0]}">${posts[0] ? im(posts[0]) : ''}</div>`}
   <div class="who">${avatar()}<div><b>${CLIENT.nombre}</b><span>${CLIENT.bio}</span></div></div>
   <div class="acts"><span>Enviar mensaje</span><span class="g">Me gusta</span></div>
   ${posts.map(id => `<div class="post">${cab}<p>${BY[id].texto}</p><div ${abre(id)}><img class="big" src="${IMG[id]}" alt="${BY[id].n}"></div></div>`).join('')}
   <div class="post fin">${cab}<div class="mos">${relleno(0, 4, 2)}</div></div></div>`;
}
function vTT() {
  const vids = ofT('video');
  return `<div class="tt"><div class="hd">${avatar('width:84px;margin:0 auto 8px', 'margin:0')}<b>@${CLIENT.arroba}</b>
   <div class="nums"><div><b>${vids.length}</b>videos</div><div><b>—</b>seguidores</div></div><span class="follow">Seguir</span></div>
   <div class="grid">${vids.map(id => `<div ${abre(id, 'vid')}>${im(id)}<span class="pl">▶ Ver</span></div>`).join('')}${relleno(vids.length, 9, 3)}</div></div>`;
}
function vWA() {
  const posts = ofT('imagen'), cv = ofT('portada_wa')[0];
  return `<div class="wa">${cv ? `<div ${abre(cv, 'cover')}>${im(cv)}</div>` : ''}<div class="bar2">${avatar()}<div><b>${CLIENT.nombre}</b><span>Cuenta de empresa · ${CLIENT.wa}</span></div></div>
   <div class="sec">Estados</div><div class="st">${redondas(ofT('historia'))}</div>
   <div class="sec">Catálogo</div>
   <div class="cat">${posts.map(id => `<div ${abre(id)}>${im(id)}<span>${BY[id].n}</span></div>`).join('')}${relleno(posts.length, 6, 2)}</div>
   <div class="msg in">Hola, ¿qué productos tienen?</div><div class="msg">¡Hola! Con gusto. Escríbanos al ${CLIENT.wa}</div></div>`;
}

/* ===== Packs ===== */
function vPacks() {
  const lp = loose(ITEMS.map(i => i.id)), c = counts(ITEMS.map(i => i.id));
  const card = (key, n, d, price, old, hay) => `<div class="card ${S.pack === key ? 'on' : ''}"><h3>${n}</h3><div class="d">${d}</div>
    <div class="pr">${Q(price)}${old > price ? `<s>${Q(old)}</s><span class="sv">Ahorra ${Q(old - price)}</span>` : ''}</div>
    ${hay && key === 'super' ? `<button class="btn gold" data-todo>${ePagar()}</button>` : hay ? `<button class="btn ${S.pack === key ? 'ghost' : 'gold'}" data-pack="${key}">${S.pack === key ? 'Quitar este pack' : 'Armar este pack'}</button>` : '<p class="note">Por ahora no hay suficientes piezas para este pack.</p>'}</div>`;
  const suelto = p => Object.entries(p.slots).reduce((a, [t, n]) => a + n * PRECIO[t], 0), alcanza = p => Object.entries(p.slots).every(([t, n]) => (c[t] || 0) >= n);
  return `<div class="hello"><h2>Packs</h2><p>Varias piezas juntas, a mejor precio.</p></div><div class="pk">
   ${Object.entries(PACKS).map(([k, p]) => card(k, p.n, p.d, p.price, suelto(p), alcanza(p))).join('')}
   ${card('super', 'Superpack', 'Todo lo que está disponible ahora (' + ITEMS.length + ' piezas)', superPrice(), lp, ITEMS.length > 0)}</div>`;
}

/* ===== Avisos al celular ===== */
const puedeAvisos = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const kAvi = () => 'pikazo_avisos_' + S.user;
const CAMPANA = '<svg class="camp" viewBox="0 0 48 48" width="60" height="60" aria-hidden="true"><path d="M0 0h32a16 16 0 0 1 16 16v32H16A16 16 0 0 1 0 32Z" fill="#201452"/><path d="M24 11a9 9 0 0 0-9 9v7l-3 5h24l-3-5v-7a9 9 0 0 0-9-9Zm-3 24a3 3 0 0 0 6 0" fill="#FFD302"/></svg>';
const PERMISO = '<div class="perm" aria-hidden="true"><p>pikazo-gt.github.io quiere enviar notificaciones</p><span>Bloquear</span><b>Permitir</b></div>';
function vAvisos() {
  if (S.avi === 'iphone') return hoja(`${CAMPANA}<h3>Activar los avisos</h3><p class="meta">En iPhone, los avisos llegan solo con la app instalada. Son 3 pasos y se hace una vez.</p><button class="btn gold" data-inst>Ver cómo instalarla</button><button class="btn ghost" data-avino>Ahora no</button>`, 'Activar los avisos');
  if (S.avi === 'bloqueado') return hoja(`${CAMPANA}<h3>Los avisos están bloqueados</h3><p class="meta">Se activan desde el navegador: tocar el ícono a la izquierda de la dirección (o mantener presionado el ícono de la app), entrar a <b>Permisos</b> o <b>Notificaciones</b> y elegir <b>Permitir</b>.</p><button class="btn" data-avino>Entendido</button>`, 'Avisos bloqueados');
  return hoja(`${CAMPANA}<h3>¿Activar los avisos?</h3><p class="meta">Para enterarse al momento cuando haya imágenes nuevas, cuando se acerque una fecha importante o cuando haya una oferta.</p>
    <p class="meta"><b>Después de tocar «Activar», el teléfono pregunta. Hay que elegir «Permitir»:</b></p>${PERMISO}<button class="btn gold" data-avisi ${S.busy ? 'disabled' : ''}>${S.busy === 'avisos' ? 'Activando…' : 'Activar avisos'}</button><button class="btn ghost" data-avino>Ahora no</button>`, 'Activar los avisos');
}
function ofrecerAvisos(pidio) {   // primero esta ventana y después la del navegador: si ahí tocan «Bloquear», la página ya no puede volver a preguntar
  if (!S.logged || S.wel || S.paso != null || abierta() || S.busy) return;
  const sirve = puedeAvisos(), dado = sirve && Notification.permission === 'granted';
  if (dado) { suscribir(!pidio).then(ok => { if (pidio) say(ok ? 'Los avisos ya están activados.' : 'No se pudieron activar. Hay que intentar de nuevo.'); }); return; }
  if (!pidio && +(lee(kAvi()) || 0) > Date.now()) return;
  const como = sirve ? (Notification.permission === 'denied' ? 'bloqueado' : 'si') : esIOS() && !instalada() ? 'iphone' : '';
  if (!como) { if (pidio) say('Este navegador no permite avisos.'); return; }
  if (como === 'bloqueado' && !pidio) return;
  S.avi = como; render();
}
async function suscribir(callado) {   // registra este dispositivo en el servidor; si ya está, no repite
  try {
    const r = await navigator.serviceWorker.ready; let s = await r.pushManager.getSubscription();
    if (!s) { const k = await llamar('llave'); if (!k || !k.k) return false; s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(k.k.replace(/-/g, '+').replace(/_/g, '/')) }); }
    const marca = (S.dueno ? 'PIKAZO' : S.user) + '|' + s.endpoint; if (callado && lee('pikazo_sus') === marca) return true;
    const x = await llamar('suscribir', { endpoint: s.endpoint, dueno: S.dueno }); if (x && x.error) S.err = x.error;
    if (x && x.ok) { pon('pikazo_sus', marca); return true; }
  } catch (e) { console.warn('Avisos: ' + e); }
  return false;
}
async function activarAvisos() {
  if (S.busy) return; S.err = '';
  const p = await Notification.requestPermission();   // la ventana del teléfono; tiene que salir justo después del toque
  if (p !== 'granted') { S.avi = p === 'denied' ? 'bloqueado' : ''; if (S.dueno && p !== 'granted') S.err = 'Faltó elegir «Permitir».'; if (!S.dueno) pon(kAvi(), Date.now() + 3 * 864e5); return render(); }
  S.busy = 'avisos'; render(); const ok = await suscribir(false); S.busy = '';
  if (S.dueno) { S.duenoOk = ok; if (!ok && !S.err) S.err = 'No se pudo activar. Hay que intentar de nuevo.'; return render(); }
  S.avi = ''; render(); say(ok ? 'Listo: avisos activados.' : 'No se pudieron activar. Hay que intentar de nuevo.');
}
/* Enlace personal de PIKAZO («?dueno=…», llega por correo): este celular recibe los pedidos y pagos */
const vDueno = () => `<section class="ent"><div class="in"><div class="tx"><h1>Pedidos y pagos <span>en este celular</span></h1><p>Cada vez que un cliente pida o pague algo, va a sonar aquí, aunque la app esté cerrada.</p></div>
  <div class="caja"><div class="hoja" aria-hidden="true"></div><div class="card">${CAMPANA}${S.duenoOk ? '<h2>¡Listo!</h2><p>En unos segundos llega un aviso de prueba.</p><button class="btn" data-duenofin>Ir al portal</button>'
    : `<h2>Activar avisos</h2>${puedeAvisos() ? `<p><b>El teléfono va a preguntar. Hay que elegir «Permitir»:</b></p>${PERMISO}` : '<p>Este navegador no permite avisos. En Android, abrir el enlace con Chrome.</p>'}${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}<button class="btn gold" data-avisi ${S.busy || !puedeAvisos() ? 'disabled' : ''}>${S.busy ? 'Activando…' : 'Activar en este celular'}</button>`}</div></div></div></section>`;

/* ===== Advertencia antes del primer pago ===== */
const kPrimer = () => 'pikazo_primer_pago_' + S.user;
const vPrimer = () => `<div class="primer"><b>Antes del primer pago</b><ul>
  <li>Es posible que el banco pida un <b>código extra</b> para confirmar la compra. Puede llegar por WhatsApp, mensaje o la app del banco.</li>
  <li>A veces <b>tarda hasta 5 minutos</b>. Es normal: mejor no cerrar la página de pago durante la espera.</li>
  <li>Es seguro. El código se escribe <b>solo en la página de pago que se abre desde aquí</b>. No hay que darlo a nadie, ni a PIKAZO, ni pagar por fuera de este portal.</li></ul></div>`;

/* ===== Mi baúl ===== */
function vBaul(solo) {   // solo: una compra (la pantalla de «Pago confirmado»)
  const cab = (solo ? '' : '<div class="hello"><h2>Mi baúl</h2><p>Las compras y los obsequios, en alta calidad.</p></div>') + `<div class="aviso"><b>Hay que descargar y guardar los archivos: a los ${DIAS_BAUL} días se borran de aquí.</b> Los días cuentan desde el pago o desde que se dio el obsequio, aunque la temporada ya haya terminado.</div>`;
  if (!COMPRAS) return cab + '<div class="empty">Cargando…</div>';
  const lista = COMPRAS.filter(c => solo ? c.codigo === solo : c.estado !== 'Cancelada');
  if (!lista.length) return cab + '<div class="empty">Todavía no hay compras. Al tocar una pieza se puede pagar con tarjeta.</div>';
  const una = c => {
    const viva = c.estado === 'Pagado' && c.quedan >= 0, pronto = viva && c.quedan <= 5;
    const et = viva ? (c.quedan === 0 ? 'Se borra hoy' : c.quedan === 1 ? 'Queda 1 día' : 'Quedan ' + c.quedan + ' días') : c.estado === 'Pagado' ? 'Terminó' : esc(c.estado);
    const reg = c.estado === 'Pagado' && c.total === 0;   // obsequio de PIKAZO: sin código ni Q0, con su nombre y su valor
    return `<div class="bau"><div class="h"><b>${reg ? esc(c.pack) : `${esc(c.codigo)} · ${Q(c.total)}`}</b><span class="q ${pronto ? 'y' : viva ? '' : 'g'}">${et}</span></div>
      <small class="meta">${viva ? `${reg ? 'De parte de PIKAZO' : `Pagado el ${fmt(c.pago)}`} · disponible hasta el ${fmt(c.vence)}` : `Pedido el ${fmt(c.fecha)} · ${esc(c.pack)}`}</small>
      ${pronto ? '<div class="msgbox">Quedan pocos días para descargar estos archivos y guardarlos en el celular o la computadora.</div>' : ''}
      ${c.piezas.map(p => { const k = c.codigo + '|' + p.id; return `<div class="li">${foto(p.uri) ? `<img src="${foto(p.uri)}" alt="">` : viva ? '<div class="sin"></div>' : ''}<span>${esc(p.n)}<br><small class="meta">${esc(TIPO[p.t] || '')}</small></span>${viva ? `<button data-bajar="${esc(k)}" ${S.busy ? 'disabled' : ''}>${S.busy === k ? '<span id="avance">Preparando…</span>' : 'Descargar'}</button>` : ''}</div>`; }).join('')}
      ${c.link ? `<a class="btn gold" data-pagar href="${esc(c.link)}">Pagar con tarjeta</a><button class="btn ghost" data-revc="${esc(c.codigo)}">Ya pagué: revisar</button>` : c.estado === 'Pendiente' ? '<p class="note">PIKAZO enviará el link de pago por WhatsApp.</p>' : ''}
      ${c.estado === 'Pendiente' ? `<button class="quitar" data-borrar="${esc(c.codigo)}" ${S.busy ? 'disabled' : ''}>${S.busy === 'borrar ' + c.codigo ? 'Eliminando…' : 'Ya no lo quiero: eliminar'}</button>` : ''}
      ${c.estado === 'Pagado' && !viva ? '<p class="note">Los archivos de esta compra ya se borraron del portal.</p>' : ''}</div>`;
  };
  const deuda = lista.filter(c => c.estado === 'Pendiente'), pagadas = lista.filter(c => c.estado !== 'Pendiente');
  const regalos = solo ? [] : pagadas.filter(c => c.estado === 'Pagado' && c.total === 0), compras = pagadas.filter(c => regalos.indexOf(c) < 0);
  return cab + (regalos.length ? `<div class="hello regalo"><h2>Regalo</h2><p>Un paquete de PIKAZO para que empiece a publicar. Descárguelo y guárdelo: está aquí ${DIAS_BAUL} días.</p></div>` + regalos.map(una).join('') + (compras.length ? '<div class="hello"><h2>Compras</h2></div>' : '') : '') + compras.map(una).join('') + (deuda.length ? `<div class="hello"><h2>Sin pagar</h2><p>Se puede pagar o eliminar; si no, el link se cierra solo. Si el banco pide un código, se escribe solo en la página de pago.</p></div>` + deuda.map(una).join('') : '');
}

/* ===== Mis pedidos: lo que pidió o cotizó, con el estado que PIKAZO va marcando ===== */
let PEDIDOS = null;
async function cargarPedidos() { const r = await llamar('pedidos', {}); PEDIDOS = r && Array.isArray(r.pedidos) ? r.pedidos : []; if (r && r.error) say(r.error); if (S.tab === 'pe') render(); }
const PASOS_P = ['Recibido', 'En revisión', 'Cotización enviada', 'Aprobado', 'En proceso', 'Listo para entregar', 'Entregado'];
function vPedidos() {
  const l = PEDIDOS;
  return `<div class="hello"><h2>Mis pedidos</h2><p>Cotice o pida lo que necesite: servicios digitales, página web, etiquetas, rótulos, impresos y gran formato. Si no encuentra su producto, también lo puede pedir.</p></div>
   <div class="com"><button class="btn gold" data-cotizar>Hacer un pedido o cotización</button>
   ${l === null ? '<p class="note">Cargando…</p>' : !l.length ? '<p class="note">Todavía no tiene pedidos.</p>' : l.map(p => { const i = PASOS_P.indexOf(p.estado), no = p.estado === 'No se puede hacer';
     return `<div class="tipc"><small>${esc(p.id)} · ${esc(fmt(p.fecha))}</small><b style="display:block">${esc(p.tipo)}</b><p>${esc(p.detalle)}</p>
      <div class="pasosp">${no ? '<span class="no">No se puede hacer</span>' : PASOS_P.map((x, k) => `<span class="${k <= i ? 'si' : ''}">${esc(x)}</span>`).join('')}</div>
      ${p.precio !== '' ? `<p><b>Precio: ${Q(p.precio)}</b></p>` : ''}${p.nota ? `<p class="note">${esc(p.nota)}</p>` : ''}</div>`; }).join('')}</div>`;
}
async function subirArchivoPedido(f, avance) {
  const ini = await llamar('p_subir_ini', { nombre: f.name, mime: f.type, tam: f.size });
  if (!ini || ini.error) throw new Error(ini ? ini.error : 'Sin sesión.');
  const partes = Math.ceil(f.size / ini.parte); let archivo = '';
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  for (let n = 0; n < partes; n++) {
    const pedazo = new Uint8Array(await f.slice(n * ini.parte, Math.min(f.size, (n + 1) * ini.parte)).arrayBuffer());
    let r = null; for (let k = 0; k < 3 && (!r || r.error); k++) r = await llamar('p_subir_parte', { sid: ini.sid, n, b64: b64(pedazo) }, 180000);
    if (!r || r.error) throw new Error(r ? r.error : 'Sin sesión.');
    if (r.archivo) archivo = r.archivo; avance('Subiendo ' + Math.round((n + 1) / partes * 100) + ' %');
  }
  return archivo;
}
async function enviarPedido(o) {   // lo llama la ventana de Cotizar
  let archivo = '';
  try { if (o.archivo) archivo = await subirArchivoPedido(o.archivo, o.avance); } catch (e) { return { error: e.message }; }
  const r = await llamar('pedido', { tipo: o.tipo, detalle: o.detalle, archivo });
  if (r && r.ok) { PEDIDOS = null; S.tab = 'pe'; render(); cargarPedidos(); }
  return r || { error: 'Sin conexión.' };
}

/* ===== Comunidad: tips aprobados por PIKAZO (anónimos), proveedores verificados y un tip propio ===== */
const COM = { tips: null, prov: null, enviado: false };
async function cargarComunidad() {
  if (COM.tips) return;
  const [a, b] = await Promise.all([llamar('comunidad', {}), llamar('proveedores', {})]);
  COM.tips = a && Array.isArray(a.tips) ? a.tips : []; COM.prov = b && Array.isArray(b.proveedores) ? b.proveedores : []; if (S.tab === 'co') render();
}
/* ===== Talentos: los mismos del sitio de PIKAZO, también dentro del portal y de la app instalada ===== */
const TALS = { lista: null, filtro: 'Todos' };
async function cargarTalentos() {
  if (TALS.lista) return;
  const r = await llamar('talentos', {}); const L = r && Array.isArray(r.talentos) ? r.talentos : [];
  TALS.lista = L.sort((a, b) => String(a.nombre).replace(/^Licda?\.\s*/, '').localeCompare(String(b.nombre).replace(/^Licda?\.\s*/, ''), 'es', { sensitivity: 'base' }));
  if (S.tab === 'ta') render();
}
const fotoTal = u => /^https:\/\/lh3\.googleusercontent\.com\/d\/[-\w]+=s\d+$/.test(u || '') ? u : '';
const catsTal = x => String(x.categoria || 'Otro').split(',').map(c => c.trim()).filter(Boolean);
function vTalentos() {
  const L = TALS.lista;
  if (L === null) return '<div class="hello"><h2>Talentos</h2><p>Cargando…</p></div>';
  const cats = ['Todos'].concat([...new Set([].concat(...L.map(catsTal)))].filter(c => c !== 'Otro').sort((a, b) => a.localeCompare(b, 'es')));
  const V = L.filter(x => TALS.filtro === 'Todos' || catsTal(x).indexOf(TALS.filtro) >= 0);
  const desde = x => { const p = (x.precios || []).map(y => Number(y.desde)).filter(n => n > 0); return p.length ? Math.min(...p) : 0; };
  return `<div class="hello"><h2>Talentos</h2><p>Personas de confianza para su negocio o su evento. PIKAZO coordina todo: escríbanos y se lo dejamos listo.</p></div>
   <div class="tals"><div class="tchips">${cats.map(c => `<button class="tchip ${c === TALS.filtro ? 'on' : ''}" data-tcat="${esc(c)}">${esc(c)}</button>`).join('')}</div>
   ${V.length ? V.map((x, i) => `<article class="tal" style="--d:${Math.min(i, 6) * 60}ms">${fotoTal(x.foto) ? `<div class="tav" style="background-image:url('${fotoTal(x.foto)}')"></div>` : `<div class="tav ini">${esc(String(x.nombre).trim().charAt(0))}</div>`}
     <div class="tin"><b>${esc(x.nombre)}</b><em>${esc(x.dedica)}</em>${String(x.insignias || '').split(',').map(y => y.trim()).filter(Boolean).slice(0, 3).map(y => `<span class="tins">${esc(y)}</span>`).join('')}
     ${desde(x) ? `<small>Desde ${Q(desde(x))}</small>` : ''}
     <div class="tacc"><a href="${WEB}talento.html?t=${encodeURIComponent(x.slug)}" target="_blank" rel="noopener">Ver perfil</a><a href="${WA}${encodeURIComponent('Hola PIKAZO, me interesa contratar a ' + x.nombre + '.')}" target="_blank" rel="noopener noreferrer">Consultar con PIKAZO</a></div></div></article>`).join('') : '<p class="note">Pronto habrá más talentos aquí.</p>'}
   <p class="note"><a href="${WEB}">Ir a la página principal de PIKAZO</a></p></div>`;
}
/* ===== Comunidad como un muro: cada consejo es una publicación de PIKAZO con su dibujo animado y reacciones ===== */
const NV = '#201452', AM = '#FFD302', LI = '#ECEAF3';
const DIBUJO = {   // un dibujo pequeño por tema; se mueve con CSS (clases .g*)
  'Horarios': `<circle cx="160" cy="80" r="52" fill="#fff" stroke="${NV}" stroke-width="7"/><g class="gman"><line x1="160" y1="80" x2="160" y2="46" stroke="${NV}" stroke-width="7" stroke-linecap="round"/></g><line x1="160" y1="80" x2="186" y2="80" stroke="${AM}" stroke-width="7" stroke-linecap="round"/><circle cx="160" cy="80" r="6" fill="${NV}"/>`,
  'Foto de perfil': `<circle class="gaura" cx="160" cy="80" r="58" fill="none" stroke="${AM}" stroke-width="6"/><circle cx="160" cy="80" r="46" fill="${NV}"/><circle cx="160" cy="68" r="15" fill="${AM}"/><path d="M134 108a26 22 0 0 1 52 0z" fill="${AM}"/>`,
  'Restaurantes': `<g class="gvapor" fill="none" stroke="${NV}" stroke-width="5" stroke-linecap="round" opacity=".55"><path d="M140 62c-8-10 8-16 0-26"/><path d="M160 58c-8-10 8-16 0-26"/><path d="M180 62c-8-10 8-16 0-26"/></g><ellipse cx="160" cy="104" rx="70" ry="14" fill="#fff" stroke="${NV}" stroke-width="6"/><path d="M106 100a54 30 0 0 1 108 0z" fill="${AM}"/>`,
  'Tiendas y boutiques': `<path d="M160 24v38" stroke="${NV}" stroke-width="4"/><g class="gtag"><path d="M160 40l26 20v62h-52V60z" fill="${AM}" stroke="${NV}" stroke-width="6" stroke-linejoin="round"/><circle cx="160" cy="62" r="6" fill="${NV}"/><text x="160" y="104" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="22" fill="${NV}">Q</text></g>`,
  'Productos y etiquetas': `<defs><clipPath id="gbot"><path d="M146 30h28v18c12 6 18 16 18 28v52h-64V76c0-12 6-22 18-28z"/></clipPath></defs><path d="M146 30h28v18c12 6 18 16 18 28v52h-64V76c0-12 6-22 18-28z" fill="#fff" stroke="${NV}" stroke-width="6" stroke-linejoin="round"/><rect x="134" y="80" width="52" height="30" fill="${AM}"/><g clip-path="url(#gbot)"><rect class="gbrillo" x="100" y="20" width="16" height="120" fill="#fff" opacity=".7" transform="skewX(-18)"/></g>`,
  'Salones y barberías': `<g class="gtijl"><circle cx="138" cy="112" r="14" fill="none" stroke="${NV}" stroke-width="6"/><path d="M146 100l44-62" stroke="${NV}" stroke-width="7" stroke-linecap="round"/></g><g class="gtijr"><circle cx="182" cy="112" r="14" fill="none" stroke="${NV}" stroke-width="6"/><path d="M174 100l-44-62" stroke="${AM}" stroke-width="7" stroke-linecap="round"/></g><circle cx="160" cy="76" r="5" fill="${NV}"/>`,
  'Servicios': `<line x1="96" y1="80" x2="224" y2="80" stroke="${NV}" stroke-width="5" stroke-dasharray="6 8"/>${[96, 160, 224].map((x, i) => `<g class="gpaso" style="animation-delay:${i * .45}s"><circle cx="${x}" cy="80" r="22" fill="${AM}" stroke="${NV}" stroke-width="5"/><text x="${x}" y="88" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="22" fill="${NV}">${i + 1}</text></g>`).join('')}`,
  'Videos': `<rect x="130" y="18" width="60" height="124" rx="12" fill="${NV}"/><rect x="137" y="30" width="46" height="100" rx="6" fill="#fff"/><g class="gplay"><circle cx="160" cy="80" r="17" fill="${AM}"/><path d="M155 71l14 9-14 9z" fill="${NV}"/></g>`,
  'Mensajes': `<g class="gbur1"><path d="M96 46h84a12 12 0 0 1 12 12v24a12 12 0 0 1-12 12h-62l-16 12v-12h-6a12 12 0 0 1-12-12V58a12 12 0 0 1 12-12z" fill="#fff" stroke="${NV}" stroke-width="5"/></g><g class="gbur2"><path d="M146 92h76a12 12 0 0 1 12 12v18a12 12 0 0 1-12 12h-4v10l-14-10h-58a12 12 0 0 1-12-12v-18a12 12 0 0 1 12-12z" fill="${AM}" stroke="${NV}" stroke-width="5"/>${[176, 190, 204].map((x, i) => `<circle class="gpunto" style="animation-delay:${i * .18}s" cx="${x}" cy="113" r="5" fill="${NV}"/>`).join('')}</g>`,
  'Temporadas': `<rect x="114" y="30" width="92" height="100" rx="10" fill="#fff" stroke="${NV}" stroke-width="6"/><rect x="114" y="30" width="92" height="26" rx="10" fill="${NV}"/><rect x="132" y="22" width="8" height="18" rx="4" fill="${AM}"/><rect x="180" y="22" width="8" height="18" rx="4" fill="${AM}"/><path class="gcheck" d="M136 90l16 16 34-34" fill="none" stroke="${AM}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" pathLength="1"/>`
};
const IDEA = `<path d="M160 26a34 34 0 0 0-20 62v14h40V88a34 34 0 0 0-20-62z" fill="${AM}" stroke="${NV}" stroke-width="6"/><rect x="142" y="108" width="36" height="12" rx="4" fill="${NV}"/><g class="grayos" stroke="${AM}" stroke-width="6" stroke-linecap="round"><path d="M110 50l-12-8"/><path d="M210 50l12-8"/><path d="M104 80H90"/><path d="M216 80h14"/></g>`;
const REACS = [['sirve', '👍', 'Me sirve'], ['encanta', '❤️', 'Me encanta'], ['idea', '💡', 'Lo voy a probar']];
const fondo = i => [LI, '#FFF6C7', '#E4F0FF'][i % 3];
function barraReac(t) {
  const r = t.r || {}, tot = REACS.reduce((n, [k]) => n + (r[k] || 0), 0);
  return `<div class="rcuenta">${tot ? REACS.filter(([k]) => r[k]).map(([, e]) => e).join('') + ' ' + tot : 'Sea el primero en reaccionar'}</div>
   <div class="rbtns">${REACS.map(([k, e, n]) => `<button class="rbtn ${t.mia === k ? 'si' : ''}" data-reac="${esc(t.id)}|${k}" aria-pressed="${t.mia === k}"><span>${e}</span>${n}</button>`).join('')}</div>`;
}
function postTip(t, i) {
  return `<article class="post" style="--d:${Math.min(i, 6) * 70}ms"><header><img src="img/iso.svg" alt=""><div><b>PIKAZO</b><small>Consejo · ${esc(t.tema)}</small></div></header>
   <p>${esc(t.texto)}</p>
   <svg class="dib" viewBox="0 0 320 160" role="img" aria-label="${esc(t.tema)}"><rect width="320" height="160" rx="18" fill="${fondo(i)}"/>${DIBUJO[t.tema] || IDEA}</svg>
   <div class="reac" data-tip="${esc(t.id)}">${barraReac(t)}</div></article>`;
}
function vComunidad() {
  const tips = COM.tips, prov = COM.prov;
  return `<div class="hello"><h2>Comunidad</h2><p>Tips para vender más en redes y proveedores revisados por PIKAZO. Los tips son anónimos. Encontrará más en la página principal.</p></div>
   <div class="com">${tips === null ? '<p class="note">Cargando…</p>' : tips.length ? `<div class="muro">${tips.map(postTip).join('')}</div>` : '<p class="note">Pronto habrá tips aquí.</p>'}
   <h3>Proveedores</h3>${prov === null ? '' : prov.length ? prov.map(p => `<div class="tipc"><b>${esc(p.n)}</b><p>${esc(p.q)}${p.d ? '<br><small>' + esc(p.d) + '</small>' : ''}${p.c ? '<br><small>' + esc(p.c) + '</small>' : ''}</p></div>`).join('') : '<p class="note">PIKAZO está buscando proveedores de botellas, envases y materia prima.</p>'}
   <h3>Comparta un tip</h3>${COM.enviado ? '<p class="note">Gracias. PIKAZO lo revisa y, si lo aprueba, sale sin su nombre.</p>' : `
   <label for="tip-tema">Tema</label><input id="tip-tema" maxlength="40" placeholder="Ej. Fotos de producto">
   <label for="tip-txt">Su tip</label><textarea id="tip-txt" maxlength="400" placeholder="Ej. Las etiquetas mate salen mejor en las fotos."></textarea>
   <button class="btn" data-mandartip ${S.busy ? 'disabled' : ''}>${S.busy === 'tip' ? 'Enviando…' : 'Enviar a PIKAZO'}</button>`}</div>`;
}

/* ===== Bienvenida y recorrido: 2 veces por cada pareja usuario + dispositivo ===== */
const VECES = 2, NOV_ID = '2';   /* al cambiar NOVEDADES, subir NOV_ID: se muestran una vez a cada quien */
const NOVEDADES = [['Pago con tarjeta', 'Un toque y se abre la página segura de pago.'], ['Carrito', 'Para juntar varias piezas y pagarlas de una sola vez.'], ['Mi baúl', 'Lo comprado queda 30 días para descargar. Lo que ya no interesa se puede eliminar.']];
const PASOS = [
  ['.rbar', 'La fecha ya viene puesta', 'Se muestran los próximos 2 meses. Si quiere ver menos, toque «Cambiar fecha».'],
  ['.tabs', 'Las redes en un solo lugar', 'Instagram, Facebook, TikTok y WhatsApp: así quedaría cada una.'],
  ['.phone .grid [data-open], .phone [data-open]', 'Cada pieza se puede tocar', 'Se abre en grande, para pagarla o juntarla con otras.'],
  ['.bar .in', 'El carrito', 'Aquí se junta lo elegido. Al tocarlo se ven o quitan piezas, y todo se paga en un toque.'],
  ['[data-tab="ba"]', 'El baúl de compras', 'Lo comprado aparece aquí en alta calidad durante 30 días.']];
function bienvenida() {
  const kT = 'pikazo_tour_' + S.user, kN = 'pikazo_nov_' + S.user, n = +(lee(kT) || 0);
  S.toca = n < VECES; S.soloNov = !S.toca && lee(kN) !== NOV_ID; S.wel = S.toca || S.soloNov;
  if (S.toca) pon(kT, n + 1);
  if (S.wel) pon(kN, NOV_ID);
}
function vBienvenida() {
  if (S.wel) return `<div class="wel" role="dialog" aria-modal="true" aria-label="Bienvenida"><div class="c"><img src="img/iso.svg" alt=""><h2>${S.soloNov ? 'Hay novedades' : '¡Hola, gente trabajadora!'}</h2><p>${S.soloNov ? 'Esto es lo nuevo en el portal.' : `Este es el espacio de ${CLIENT.nombre}. Aquí se ven las publicaciones listas antes de comprarlas.`}</p><ul>${NOVEDADES.map(n => `<li><b>${n[0]}</b>${n[1]}</li>`).join('')}</ul><button class="btn gold" data-welok>${S.soloNov ? 'Entendido' : 'Empezar'}</button>${S.soloNov ? '' : '<button class="btn ghost" data-welno>Saltar el recorrido</button>'}</div></div>`;
  if (S.paso == null) return '';
  const p = PASOS[S.paso], u = S.paso === PASOS.length - 1;
  return `<div class="tapa"></div><div class="foco" id="foco"></div><div class="paso" id="paso" role="dialog" aria-label="Recorrido"><h3>${p[1]}</h3><p>${p[2]}</p><div class="f"><span>${S.paso + 1} de ${PASOS.length}</span>${u ? '' : '<button data-tfin>Saltar</button>'}<button class="si" data-tsig>${u ? 'Listo' : 'Siguiente'}</button></div></div>`;
}
function ubicar() {
  if (S.paso == null || S.wel) return;
  const f = $('foco'), c = $('paso'); if (!f) return;
  let el = null; for (const q of PASOS[S.paso][0].split(', ')) { el = document.querySelector(q); if (el) break; }
  if (!el) return;
  if (!el.closest('.bar')) el.scrollIntoView({ block: 'center', inline: 'center' });
  const r = el.getBoundingClientRect(), m = 6, x = Math.max(4, r.left - m), w = Math.min(innerWidth - 4, r.right + m) - x;
  Object.assign(f.style, { left: x + 'px', top: (r.top - m) + 'px', width: w + 'px', height: (r.height + 2 * m) + 'px' });
  c.style.top = r.bottom + c.offsetHeight + 24 < innerHeight ? (r.bottom + 18) + 'px' : Math.max(12, r.top - c.offsetHeight - 18) + 'px';
}
addEventListener('resize', ubicar);

/* ===== Pantallas ===== */
/* ===== Cabecera y pie: iguales a los de la página de PIKAZO (en la app instalada no hace falta el menú de la web) ===== */
const WEB = '../', WA = 'https://wa.me/50230967362?text=';
const MENU = [['servicios', 'Servicios'], ['talentos', 'Talentos'], ['planes', 'Planes'], ['promos', 'Promos'], ['trabajos', 'Trabajos'], ['grabar', 'Cómo grabar'], ['preguntas', 'Preguntas']];
const vCab = () => { const app = instalada(); return `<div class="cab"><div class="in"><a href="${app ? './' : WEB}" aria-label="PIKAZO, ${app ? 'mi portafolio' : 'página principal'}"><img src="img/logo.svg" alt="PIKAZO · Publicidad Inteligente" width="49" height="46"></a>
  ${`<nav id="menu" aria-label="Secciones"><a href="${WEB}">Inicio</a>${MENU.map(([k, n]) => k === 'talentos' && S.logged ? `<a href="#" data-tab="ta">${n}</a>` : `<a href="${WEB}#${k}">${n}</a>`).join('')}<a class="mio" href="./" aria-current="page"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.6-7 8-7s8 2.5 8 7"/></svg>Mi portafolio</a></nav>`}
  <a class="cot" href="${WA}${encodeURIComponent('Hola Pikazo, quiero cotizar contenido para mi negocio')}" target="_blank" rel="noopener noreferrer">Cotizar</a>
  ${'<button class="ham" type="button" data-ham aria-label="Menú" aria-controls="menu"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path class="l1" d="M4 7h16"/><path class="l2" d="M4 12h16"/><path class="l3" d="M4 17h16"/></svg></button>'}</div></div>
  ${S.logged && CLIENT.nombre ? `<div class="ribbon"><span>Portafolio de ${CLIENT.nombre}</span><button class="ayuda" data-tour aria-label="Ver el recorrido">?</button></div>` : ''}`; };
let CAB = '';
const vPieWeb = () => `<footer class="pw"><div class="in"><img src="img/logo-negativo.svg" alt="PIKAZO · Publicidad Inteligente" width="88" height="84"><div>WhatsApp <a href="${WA}${encodeURIComponent('Hola Pikazo')}" target="_blank" rel="noopener noreferrer">3096-7362</a><br><a href="https://www.facebook.com/Pikazo.gt" target="_blank" rel="noopener noreferrer">facebook.com/Pikazo.gt</a><br>Chiquimula, Guatemala</div>
  <div>${instalada() ? '' : '<button data-inst>Agregar a la pantalla de inicio</button><br>'}<button data-buscar>Buscar actualizaciones</button><br>Versión ${esc(window.VERSION)}</div></div></footer>`;
function vLogin() {
  return `<section class="ent"><div class="in"><div class="tx"><h1>Así quedarían <span>las redes</span></h1>
    <svg class="smile" viewBox="0 0 150 18" aria-hidden="true"><path d="M4 4Q75 26 146 4" fill="none" stroke="#FFD302" stroke-width="6" stroke-linecap="round"/></svg>
    <p>Las imágenes y los videos que ya están listos, puestos como se verían en Instagram, Facebook, TikTok y WhatsApp.</p><p class="esp">Precios especiales en la web y en la app</p></div>
   <div class="caja"><div class="hoja" aria-hidden="true"></div><div class="card"><h2>Mi portafolio</h2>
   <label for="u">Usuario</label><input id="u" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" value="${esc(S.user)}">
   <label for="p">Clave</label><input id="p" type="password" autocomplete="current-password">
   ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : S.qr ? '<p class="cod">Su usuario y su clave ya están puestos. Solo toque «Entrar».</p>' : ''}
   <button class="btn gold" data-login ${S.busy ? 'disabled' : ''}>${S.busy ? 'Entrando…' : 'Entrar'}</button>
   <p class="cod">¿Sin código de cliente? <a href="${instalada() ? WA + encodeURIComponent('Hola Pikazo, quiero mi código de cliente para ver Mi portafolio. Mi negocio es: ') : WEB + '#codigo'}">Pedirlo aquí</a></p></div></div></div></section>`;
}
/* Mientras se arma el perfil: la animación del logo de PIKAZO de las invitaciones (su video «PIKAZO logo 8 - Cara y trazo»), en bucle, sin pedir fecha */
const LOGO_D = {"iso": "M147 13H393A178 178 0 0 1 571 191V436H325A178 178 0 0 1 147 258Z", "body": "M398.50 440.17C396.26 441.48 392.97 441.72 389.47 441.64C385.96 441.55 382.34 441.19 378.79 440.95C375.25 440.70 371.80 440.61 368.43 440.69C365.05 440.76 361.74 440.96 358.41 441.15C355.08 441.35 351.71 441.55 348.31 441.58C344.91 441.62 341.55 441.47 338.62 440.82C335.68 440.18 333.18 439.04 331.48 437.10C329.77 435.16 328.93 432.39 328.41 429.20C327.88 426.01 327.69 422.40 327.29 418.80C326.88 415.21 326.20 411.66 325.07 408.39C323.95 405.12 322.43 402.10 320.51 399.47C318.60 396.85 316.29 394.63 313.62 392.90C310.94 391.17 307.94 389.85 304.78 388.73C301.63 387.61 298.34 386.67 295.08 385.68C291.83 384.69 288.62 383.66 285.46 382.56C282.29 381.46 279.17 380.30 276.09 379.08C273.02 377.86 269.98 376.56 266.98 375.20C263.98 373.84 261.02 372.40 258.10 370.88C255.18 369.36 252.29 367.76 249.44 366.07C246.59 364.38 243.78 362.60 241.02 360.75C238.25 358.89 235.53 356.96 232.86 354.94C230.19 352.93 227.58 350.84 225.02 348.67C222.47 346.51 219.97 344.27 217.54 341.96C215.11 339.65 212.75 337.27 210.47 334.83C208.18 332.38 205.97 329.87 203.84 327.30C201.71 324.72 199.66 322.09 197.71 319.39C195.75 316.70 193.88 313.94 192.11 311.13C190.34 308.32 188.67 305.46 187.10 302.54C185.53 299.62 184.06 296.66 182.69 293.64C181.33 290.63 180.07 287.57 178.90 284.48C177.74 281.38 176.67 278.24 175.70 275.07C174.73 271.91 173.86 268.70 173.07 265.48C172.29 262.25 171.61 258.99 171.01 255.72C170.41 252.44 169.90 249.14 169.48 245.83C169.07 242.52 168.73 239.20 168.49 235.86C168.24 232.53 168.08 229.19 168.00 225.85C167.93 222.50 167.93 219.16 168.01 215.81C168.10 212.47 168.26 209.14 168.50 205.81C168.75 202.48 169.07 199.16 169.47 195.85C169.87 192.54 170.35 189.24 170.90 185.96C171.46 182.68 172.10 179.42 172.81 176.17C173.53 172.92 174.32 169.70 175.19 166.49C176.06 163.29 177.01 160.11 178.04 156.95C179.07 153.80 180.17 150.67 181.36 147.57C182.54 144.47 183.80 141.41 185.14 138.37C186.48 135.34 187.90 132.34 189.39 129.37C190.89 126.41 192.46 123.48 194.11 120.60C195.76 117.71 197.49 114.87 199.28 112.06C201.08 109.26 202.95 106.50 204.88 103.78C206.81 101.06 208.81 98.38 210.87 95.75C212.93 93.12 215.05 90.53 217.23 87.99C219.41 85.45 221.64 82.96 223.93 80.51C226.21 78.07 228.55 75.67 230.93 73.32C233.31 70.97 235.74 68.67 238.21 66.42C240.68 64.17 243.20 61.97 245.75 59.82C248.30 57.68 250.88 55.58 253.50 53.54C256.12 51.50 258.77 49.52 261.46 47.59C264.14 45.67 266.86 43.80 269.62 42.00C272.38 40.19 275.18 38.46 278.01 36.79C280.84 35.12 283.72 33.52 286.63 31.99C289.55 30.47 292.50 29.02 295.50 27.65C298.50 26.27 301.54 24.98 304.63 23.78C307.72 22.57 310.85 21.44 314.03 20.41C317.21 19.38 320.44 18.43 323.72 17.58C327.00 16.73 330.33 15.98 333.71 15.32C337.09 14.67 340.53 14.11 343.98 13.69C347.43 13.27 350.89 13.00 354.30 12.93C357.71 12.87 361.07 13.01 364.33 13.41C367.59 13.81 370.74 14.48 373.74 15.47C376.74 16.46 379.57 17.77 382.20 19.45C384.82 21.14 387.24 23.19 389.41 25.52C391.59 27.85 393.53 30.47 395.21 33.30C396.89 36.12 398.31 39.16 399.44 42.33C400.57 45.50 401.42 48.80 401.95 52.17C402.47 55.53 402.69 58.95 402.57 62.35C402.46 65.76 402.03 69.16 401.31 72.49C400.58 75.82 399.56 79.08 398.26 82.21C396.96 85.34 395.38 88.34 393.55 91.15C391.71 93.97 389.62 96.59 387.29 98.97C384.96 101.35 382.39 103.48 379.64 105.30C376.89 107.11 373.97 108.60 370.96 109.69C367.95 110.79 364.84 111.49 361.72 111.71C358.60 111.93 355.47 111.68 352.40 110.88C349.33 110.08 346.33 108.71 343.46 106.74C340.59 104.77 337.84 102.27 335.05 99.84C332.27 97.41 329.45 95.06 326.45 93.41C323.46 91.75 320.20 90.87 317.08 90.82C313.97 90.77 311.02 91.51 308.72 93.02C306.42 94.52 304.88 96.83 304.18 99.73C303.48 102.63 303.52 106.07 303.97 109.64C304.42 113.22 305.27 116.91 306.19 120.35C307.11 123.78 308.14 127.00 309.20 130.13C310.26 133.25 311.36 136.29 312.44 139.34C313.51 142.40 314.56 145.49 315.54 148.63C316.53 151.77 317.46 154.95 318.30 158.16C319.15 161.38 319.91 164.62 320.56 167.89C321.20 171.17 321.74 174.47 322.14 177.79C322.53 181.11 322.79 184.45 322.88 187.81C322.98 191.16 322.91 194.53 322.65 197.87C322.39 201.21 321.95 204.53 321.30 207.79C320.65 211.05 319.79 214.25 318.70 217.36C317.61 220.47 316.30 223.49 314.73 226.39C313.17 229.29 311.35 232.06 309.27 234.67C307.20 237.28 304.88 239.71 302.35 241.90C299.82 244.10 297.07 246.06 294.15 247.71C291.22 249.37 288.12 250.73 284.92 251.73C281.73 252.73 278.46 253.38 275.18 253.61C271.90 253.85 268.62 253.67 265.40 253.09C262.18 252.50 259.02 251.51 255.98 250.14C252.94 248.76 250.05 246.93 247.24 244.91C244.44 242.89 241.68 240.74 238.81 238.96C235.93 237.18 232.91 235.79 229.64 235.21C226.37 234.64 222.92 234.81 219.77 235.65C216.61 236.49 213.73 238.01 211.59 240.12C209.46 242.23 208.13 244.96 207.39 248.03C206.65 251.11 206.48 254.52 206.60 258.00C206.73 261.47 207.12 264.96 207.66 268.34C208.19 271.73 208.90 275.04 209.78 278.28C210.65 281.51 211.69 284.68 212.89 287.77C214.09 290.86 215.45 293.88 216.96 296.82C218.46 299.77 220.12 302.63 221.91 305.43C223.71 308.22 225.65 310.94 227.72 313.57C229.78 316.20 231.98 318.75 234.29 321.19C236.60 323.63 239.02 325.96 241.55 328.18C244.07 330.40 246.69 332.51 249.41 334.48C252.12 336.45 254.91 338.29 257.79 339.98C260.66 341.68 263.60 343.22 266.60 344.61C269.60 346.00 272.66 347.22 275.77 348.27C278.88 349.32 282.03 350.20 285.21 350.89C288.39 351.57 291.61 352.07 294.84 352.36C298.07 352.65 301.31 352.73 304.57 352.63C307.83 352.53 311.11 352.25 314.40 351.88C317.70 351.50 321.01 351.02 324.35 350.50C327.70 349.98 331.07 349.43 334.47 348.90C337.87 348.37 341.30 347.87 344.77 347.47C348.25 347.06 351.76 346.75 355.25 346.61C358.74 346.46 362.20 346.47 365.57 346.71C368.94 346.95 372.21 347.42 375.32 348.18C378.44 348.94 381.39 349.99 384.10 351.40C386.82 352.81 389.31 354.58 391.50 356.76C393.70 358.94 395.62 361.49 397.27 364.30C398.92 367.12 400.31 370.20 401.45 373.43C402.58 376.66 403.46 380.05 404.10 383.48C404.74 386.91 405.14 390.38 405.31 393.79C405.47 397.19 405.39 400.50 405.16 403.75C404.94 407.00 404.59 410.21 404.27 413.49C403.95 416.78 403.71 420.16 403.56 423.64C403.42 427.12 403.27 430.59 402.60 433.52C401.93 436.46 400.74 438.85 398.50 440.17ZM229.29 173.64a34.14 34.14 0 1 0 68.28 0a34.14 34.14 0 1 0 -68.28 0ZM367.89 73.28C366.82 73.55 365.62 73.50 364.37 73.22C363.11 72.95 361.81 72.46 360.54 71.86C359.28 71.26 358.06 70.57 356.92 69.81C355.78 69.05 354.67 68.22 353.72 67.30C352.76 66.38 352.03 65.35 351.63 64.22C351.24 63.09 351.14 61.88 351.28 60.67C351.43 59.46 351.82 58.26 352.40 57.14C352.99 56.02 353.76 54.99 354.68 54.13C355.59 53.27 356.64 52.58 357.78 52.15C358.92 51.71 360.14 51.53 361.38 51.56C362.62 51.60 363.88 51.86 365.09 52.30C366.31 52.75 367.47 53.39 368.51 54.19C369.56 54.99 370.49 55.95 371.23 57.04C371.98 58.13 372.53 59.36 372.86 60.66C373.20 61.97 373.32 63.34 373.24 64.68C373.17 66.03 372.91 67.34 372.47 68.52C372.03 69.70 371.42 70.76 370.65 71.58C369.88 72.41 368.95 73.01 367.89 73.28Z", "smile": "M409.730 282.969A85.350 85.350 0 0 1 259.010 282.969A18.750 18.750 0 0 1 292.121 265.364A47.850 47.850 0 0 0 376.619 265.364A18.750 18.750 0 0 1 409.730 282.969Z", "txt": "M32.41 626.77C31.09 626.79 29.75 625.72 28.62 624.14C27.48 622.56 26.55 620.49 25.97 618.46C25.39 616.42 25.11 614.34 24.97 612.28C24.82 610.21 24.78 608.18 24.78 606.18C24.78 604.18 24.84 602.22 24.95 600.26C25.05 598.31 25.21 596.36 25.41 594.41C25.62 592.46 25.87 590.50 26.15 588.51C26.43 586.52 26.74 584.51 27.02 582.50C27.30 580.49 27.55 578.47 27.72 576.47C27.89 574.47 27.97 572.47 27.91 570.51C27.86 568.55 27.60 566.61 27.54 564.76C27.48 562.91 27.64 561.17 28.41 559.58C29.18 557.99 30.45 556.54 31.75 555.08C33.05 553.61 34.31 552.11 35.33 550.49C36.34 548.87 37.18 547.16 37.92 545.37C38.66 543.57 39.31 541.70 39.95 539.74C40.58 537.79 41.21 535.76 41.91 533.67C42.61 531.58 43.39 529.45 44.43 527.69C45.47 525.93 46.83 524.59 48.47 523.92C50.11 523.26 51.92 523.20 53.37 523.71C54.82 524.22 55.82 525.33 56.37 526.85C56.92 528.37 57.06 530.29 56.92 532.41C56.78 534.52 56.35 536.83 55.77 539.11C55.18 541.39 54.41 543.65 53.68 545.69C52.94 547.73 52.30 549.56 52.28 551.07C52.26 552.57 53.01 553.73 54.37 554.55C55.73 555.37 57.61 555.87 59.55 556.11C61.48 556.34 63.46 556.32 65.46 556.12C67.46 555.92 69.49 555.54 71.50 555.06C73.52 554.58 75.54 554.01 77.53 553.41C79.52 552.82 81.49 552.22 83.41 551.63C85.34 551.03 87.22 550.42 89.04 549.72C90.87 549.02 92.63 548.24 94.32 547.32C96.02 546.39 97.64 545.31 99.17 544.03C100.71 542.75 102.14 541.28 103.40 539.68C104.67 538.07 105.76 536.33 106.61 534.50C107.47 532.67 108.08 530.75 108.38 528.80C108.68 526.85 108.66 524.85 108.34 522.90C108.02 520.94 107.41 519.02 106.56 517.22C105.70 515.41 104.60 513.72 103.30 512.22C102.00 510.72 100.49 509.43 98.84 508.37C97.18 507.32 95.38 506.48 93.48 505.83C91.58 505.17 89.60 504.71 87.58 504.39C85.56 504.08 83.51 503.92 81.49 503.87C79.46 503.83 77.47 503.90 75.49 504.07C73.51 504.23 71.55 504.49 69.60 504.81C67.65 505.13 65.72 505.52 63.78 505.94C61.85 506.37 59.92 506.83 57.99 507.32C56.06 507.81 54.14 508.33 52.22 508.89C50.31 509.46 48.40 510.06 46.50 510.71C44.61 511.36 42.72 512.06 40.85 512.79C38.97 513.53 37.10 514.28 35.21 514.97C33.31 515.66 31.39 516.28 29.42 516.74C27.45 517.21 25.43 517.53 23.33 517.60C21.23 517.68 19.05 517.52 17.29 516.95C15.53 516.38 14.21 515.38 13.69 513.87C13.16 512.37 13.32 510.45 13.87 508.53C14.42 506.61 15.34 504.76 16.47 503.10C17.60 501.45 18.95 499.94 20.47 498.57C21.98 497.20 23.64 495.97 25.38 494.84C27.12 493.71 28.93 492.69 30.75 491.77C32.56 490.84 34.39 490.00 36.24 489.25C38.08 488.49 39.94 487.82 41.82 487.22C43.70 486.63 45.59 486.11 47.49 485.66C49.40 485.20 51.32 484.82 53.26 484.49C55.20 484.16 57.15 483.90 59.12 483.68C61.08 483.46 63.06 483.30 65.06 483.17C67.05 483.05 69.06 482.97 71.09 482.93C73.11 482.89 75.14 482.89 77.16 482.96C79.19 483.02 81.22 483.14 83.23 483.33C85.25 483.52 87.25 483.78 89.23 484.13C91.21 484.47 93.16 484.90 95.08 485.42C97.01 485.94 98.89 486.55 100.74 487.27C102.58 487.99 104.38 488.82 106.13 489.77C107.87 490.72 109.56 491.79 111.18 492.97C112.81 494.16 114.36 495.45 115.82 496.84C117.28 498.23 118.66 499.71 119.93 501.28C121.20 502.84 122.36 504.48 123.41 506.19C124.45 507.90 125.37 509.67 126.15 511.48C126.94 513.30 127.58 515.16 128.07 517.06C128.55 518.96 128.88 520.88 129.04 522.83C129.19 524.77 129.17 526.73 129.00 528.69C128.82 530.65 128.48 532.60 128.00 534.53C127.52 536.46 126.90 538.37 126.14 540.24C125.39 542.11 124.50 543.94 123.50 545.71C122.51 547.48 121.39 549.18 120.18 550.81C118.97 552.44 117.66 554.00 116.27 555.45C114.87 556.90 113.39 558.26 111.84 559.50C110.29 560.74 108.68 561.87 107.00 562.90C105.32 563.93 103.58 564.87 101.80 565.72C100.01 566.57 98.18 567.33 96.30 568.02C94.43 568.71 92.52 569.33 90.58 569.89C88.65 570.44 86.68 570.93 84.70 571.38C82.73 571.82 80.73 572.21 78.73 572.57C76.73 572.92 74.72 573.24 72.72 573.53C70.73 573.83 68.73 574.11 66.76 574.41C64.79 574.70 62.85 575.02 60.93 575.38C59.02 575.74 57.15 576.15 55.32 576.65C53.50 577.14 51.73 577.73 50.23 578.65C48.73 579.58 47.54 580.90 46.72 582.66C45.90 584.43 45.37 586.54 44.88 588.65C44.39 590.76 43.90 592.81 43.37 594.76C42.85 596.71 42.32 598.59 41.82 600.47C41.32 602.34 40.85 604.21 40.45 606.12C40.06 608.03 39.75 610.01 39.51 612.07C39.27 614.12 39.04 616.24 38.55 618.28C38.07 620.33 37.25 622.39 36.16 624.00C35.06 625.62 33.74 626.74 32.41 626.77ZM150.78 627.51C149.37 627.67 147.71 627.14 146.39 626.01C145.08 624.89 144.06 623.21 143.42 621.33C142.77 619.44 142.44 617.32 142.21 615.18C141.98 613.05 141.82 610.94 141.67 608.92C141.51 606.89 141.37 604.93 141.26 602.99C141.15 601.05 141.07 599.15 141.01 597.24C140.95 595.34 140.92 593.43 140.91 591.50C140.91 589.57 140.94 587.62 140.99 585.65C141.04 583.69 141.13 581.71 141.24 579.72C141.35 577.73 141.48 575.74 141.65 573.74C141.81 571.75 142.00 569.75 142.22 567.76C142.44 565.76 142.68 563.78 142.95 561.80C143.22 559.82 143.51 557.86 143.83 555.91C144.15 553.96 144.50 552.03 144.87 550.12C145.24 548.20 145.63 546.31 146.05 544.43C146.48 542.55 146.92 540.68 147.40 538.82C147.88 536.96 148.38 535.11 148.91 533.25C149.44 531.40 150.01 529.55 150.60 527.70C151.19 525.85 151.81 523.99 152.47 522.13C153.12 520.26 153.80 518.39 154.52 516.50C155.24 514.61 155.99 512.70 156.78 510.80C157.57 508.90 158.40 507.01 159.30 505.16C160.19 503.30 161.15 501.50 162.17 499.77C163.20 498.04 164.30 496.39 165.50 494.85C166.69 493.31 167.97 491.88 169.36 490.60C170.75 489.32 172.24 488.19 173.86 487.24C175.47 486.29 177.21 485.52 179.08 484.97C180.96 484.42 182.96 484.09 184.62 484.28C186.28 484.47 187.53 485.24 188.09 486.71C188.65 488.18 188.64 490.24 188.43 492.39C188.22 494.54 187.85 496.73 187.46 498.79C187.07 500.86 186.64 502.86 186.17 504.82C185.70 506.78 185.21 508.69 184.70 510.59C184.20 512.49 183.69 514.37 183.19 516.25C182.70 518.14 182.21 520.02 181.73 521.91C181.25 523.80 180.77 525.69 180.30 527.58C179.83 529.47 179.36 531.37 178.90 533.27C178.43 535.16 177.96 537.06 177.49 538.96C177.02 540.87 176.55 542.77 176.07 544.68C175.59 546.59 175.11 548.50 174.62 550.42C174.13 552.34 173.63 554.26 173.12 556.18C172.61 558.11 172.09 560.04 171.56 561.96C171.04 563.89 170.51 565.82 169.99 567.74C169.46 569.67 168.93 571.59 168.41 573.50C167.88 575.41 167.36 577.32 166.85 579.22C166.33 581.12 165.83 583.00 165.33 584.88C164.84 586.75 164.36 588.62 163.89 590.46C163.42 592.31 162.97 594.14 162.53 595.97C162.09 597.80 161.66 599.64 161.22 601.52C160.79 603.41 160.35 605.33 159.89 607.34C159.44 609.35 158.97 611.46 158.46 613.64C157.95 615.82 157.40 618.04 156.73 620.03C156.06 622.03 155.28 623.82 154.31 625.14C153.34 626.47 152.19 627.34 150.78 627.51ZM631.92 626.91C629.87 627.02 627.79 627.04 625.70 626.94C623.61 626.84 621.53 626.64 619.47 626.31C617.42 625.98 615.39 625.52 613.44 624.93C611.49 624.33 609.60 623.60 607.83 622.72C606.05 621.84 604.38 620.80 602.83 619.63C601.28 618.45 599.85 617.13 598.53 615.70C597.22 614.28 596.02 612.74 594.94 611.12C593.86 609.50 592.90 607.80 592.05 606.04C591.20 604.28 590.47 602.47 589.86 600.63C589.24 598.79 588.74 596.91 588.34 595.00C587.94 593.10 587.65 591.16 587.45 589.21C587.24 587.25 587.14 585.28 587.11 583.28C587.09 581.29 587.15 579.29 587.28 577.28C587.41 575.27 587.62 573.25 587.90 571.23C588.17 569.21 588.51 567.20 588.90 565.19C589.29 563.18 589.74 561.17 590.23 559.19C590.73 557.20 591.27 555.22 591.84 553.27C592.41 551.32 593.02 549.39 593.67 547.49C594.31 545.58 594.99 543.70 595.70 541.85C596.42 539.99 597.17 538.16 597.97 536.36C598.76 534.56 599.60 532.78 600.48 531.04C601.36 529.29 602.28 527.57 603.25 525.88C604.22 524.20 605.24 522.54 606.30 520.91C607.37 519.28 608.48 517.68 609.64 516.12C610.81 514.55 612.03 513.02 613.30 511.52C614.57 510.02 615.90 508.55 617.28 507.12C618.67 505.69 620.11 504.30 621.60 502.95C623.09 501.60 624.63 500.29 626.22 499.04C627.81 497.79 629.45 496.60 631.13 495.47C632.81 494.34 634.53 493.27 636.29 492.28C638.05 491.29 639.85 490.38 641.68 489.55C643.50 488.72 645.37 487.97 647.26 487.32C649.14 486.67 651.06 486.11 653.00 485.66C654.94 485.20 656.90 484.85 658.88 484.61C660.87 484.38 662.87 484.26 664.87 484.26C666.88 484.26 668.89 484.38 670.87 484.63C672.86 484.89 674.82 485.27 676.72 485.79C678.63 486.32 680.48 486.98 682.25 487.79C684.02 488.59 685.72 489.55 687.30 490.66C688.88 491.77 690.36 493.03 691.73 494.41C693.11 495.79 694.38 497.29 695.54 498.87C696.70 500.46 697.76 502.14 698.72 503.88C699.68 505.61 700.53 507.41 701.28 509.23C702.02 511.05 702.67 512.90 703.21 514.77C703.76 516.63 704.20 518.52 704.56 520.43C704.91 522.33 705.18 524.26 705.35 526.19C705.53 528.12 705.63 530.07 705.64 532.03C705.65 533.99 705.59 535.95 705.46 537.92C705.32 539.89 705.11 541.87 704.84 543.85C704.57 545.82 704.23 547.80 703.83 549.78C703.44 551.76 702.98 553.73 702.47 555.70C701.97 557.67 701.41 559.63 700.80 561.58C700.20 563.53 699.54 565.47 698.85 567.40C698.15 569.33 697.40 571.24 696.61 573.13C695.82 575.02 694.99 576.89 694.11 578.73C693.22 580.58 692.30 582.39 691.33 584.18C690.36 585.97 689.34 587.72 688.28 589.44C687.22 591.17 686.11 592.85 684.97 594.49C683.82 596.14 682.63 597.74 681.39 599.29C680.16 600.85 678.88 602.36 677.56 603.82C676.24 605.27 674.87 606.68 673.47 608.03C672.06 609.38 670.62 610.67 669.13 611.90C667.64 613.14 666.11 614.31 664.53 615.41C662.96 616.51 661.35 617.55 659.70 618.51C658.04 619.47 656.35 620.36 654.61 621.18C652.88 621.99 651.11 622.73 649.29 623.38C647.48 624.04 645.63 624.61 643.73 625.09C641.84 625.58 639.91 625.97 637.94 626.28C635.97 626.58 633.96 626.79 631.92 626.91ZM496.31 514.07C494.33 514.17 492.34 514.23 490.37 514.23C488.40 514.22 486.43 514.15 484.50 513.97C482.56 513.79 480.65 513.51 478.77 513.09C476.90 512.67 475.06 512.10 473.27 511.32C471.47 510.54 469.72 509.55 468.02 508.29C466.31 507.02 464.56 505.42 463.22 503.71C461.87 501.99 461.07 500.21 461.31 498.71C461.55 497.20 462.65 495.91 464.06 494.92C465.46 493.93 467.13 493.26 468.94 492.78C470.76 492.30 472.72 492.03 474.75 491.83C476.78 491.64 478.85 491.53 480.90 491.40C482.95 491.26 484.98 491.12 486.99 490.97C489.00 490.82 491.00 490.66 492.99 490.50C494.97 490.34 496.94 490.17 498.90 490.00C500.87 489.82 502.82 489.64 504.76 489.46C506.71 489.28 508.65 489.10 510.59 488.91C512.53 488.72 514.47 488.53 516.40 488.33C518.34 488.14 520.27 487.95 522.22 487.75C524.16 487.55 526.10 487.36 528.05 487.16C530.01 486.96 531.97 486.77 533.94 486.57C535.91 486.38 537.89 486.19 539.88 485.99C541.88 485.80 543.89 485.61 545.91 485.43C547.93 485.25 549.96 485.09 551.99 484.96C554.01 484.84 556.03 484.75 558.02 484.74C560.02 484.72 561.99 484.77 563.93 484.90C565.87 485.04 567.77 485.27 569.62 485.62C571.47 485.97 573.27 486.43 574.99 487.03C576.72 487.64 578.30 488.41 578.80 489.60C579.30 490.79 578.43 492.59 576.90 494.18C575.36 495.77 573.34 497.11 571.46 498.18C569.58 499.25 567.71 500.08 565.84 500.78C563.97 501.47 562.11 502.02 560.23 502.53C558.36 503.05 556.48 503.54 554.59 504.03C552.70 504.52 550.80 505.01 548.90 505.48C547.00 505.95 545.09 506.42 543.18 506.87C541.26 507.32 539.34 507.76 537.42 508.19C535.49 508.61 533.56 509.02 531.62 509.42C529.69 509.81 527.75 510.18 525.80 510.54C523.85 510.90 521.90 511.23 519.95 511.55C517.99 511.86 516.03 512.15 514.07 512.42C512.10 512.68 510.14 512.92 508.17 513.14C506.20 513.35 504.22 513.54 502.25 513.70C500.27 513.85 498.29 513.98 496.31 514.07ZM417.41 629.77C415.76 629.90 413.96 629.23 412.61 627.99C411.26 626.75 410.52 624.90 410.21 622.84C409.90 620.79 409.89 618.60 409.84 616.61C409.78 614.61 409.77 612.73 409.83 610.84C409.89 608.95 410.04 607.06 410.32 605.05C410.60 603.04 411.06 600.88 411.52 598.67C411.98 596.47 412.41 594.26 412.55 592.27C412.69 590.29 412.53 588.52 411.80 587.20C411.08 585.89 409.77 585.03 408.12 584.49C406.48 583.95 404.49 583.72 402.41 583.67C400.33 583.62 398.18 583.73 396.12 583.89C394.05 584.06 392.04 584.29 390.06 584.58C388.08 584.86 386.13 585.20 384.19 585.55C382.25 585.91 380.33 586.28 378.41 586.66C376.48 587.03 374.55 587.40 372.60 587.75C370.64 588.09 368.67 588.40 366.65 588.66C364.64 588.92 362.58 589.13 360.56 589.42C358.54 589.70 356.56 590.07 354.68 590.64C352.81 591.20 351.05 591.99 349.45 593.07C347.85 594.15 346.40 595.48 345.09 596.96C343.77 598.44 342.59 600.08 341.52 601.77C340.46 603.46 339.52 605.19 338.61 606.93C337.70 608.66 336.82 610.41 335.85 612.13C334.88 613.85 333.83 615.55 332.58 617.20C331.32 618.85 329.87 620.43 328.19 621.75C326.51 623.07 324.51 624.15 322.62 624.66C320.74 625.17 319.07 625.05 317.91 624.17C316.75 623.30 316.02 621.78 315.61 619.94C315.21 618.10 315.13 615.94 315.28 613.78C315.44 611.63 315.83 609.55 316.30 607.54C316.76 605.54 317.28 603.61 317.67 601.69C318.05 599.77 318.30 597.86 318.22 595.93C318.14 594.00 317.76 592.04 317.12 590.06C316.49 588.09 315.54 586.09 314.80 584.15C314.06 582.21 313.60 580.34 313.80 578.67C313.99 577.00 314.76 575.55 316.14 574.46C317.53 573.38 319.47 572.61 321.42 571.79C323.37 570.98 325.25 570.08 327.01 569.05C328.77 568.03 330.44 566.90 332.02 565.68C333.61 564.47 335.11 563.17 336.56 561.81C338.00 560.44 339.38 559.02 340.72 557.55C342.06 556.08 343.36 554.57 344.63 553.05C345.91 551.52 347.16 549.97 348.40 548.41C349.64 546.86 350.87 545.30 352.09 543.73C353.31 542.16 354.52 540.58 355.73 539.00C356.93 537.42 358.13 535.84 359.33 534.26C360.53 532.67 361.73 531.09 362.93 529.50C364.13 527.92 365.33 526.34 366.54 524.76C367.75 523.18 368.97 521.61 370.20 520.04C371.43 518.47 372.66 516.91 373.92 515.36C375.17 513.81 376.43 512.27 377.72 510.74C379.00 509.21 380.31 507.69 381.63 506.18C382.95 504.68 384.30 503.19 385.67 501.72C387.05 500.24 388.44 498.78 389.89 497.38C391.33 495.98 392.83 494.64 394.41 493.42C396.00 492.21 397.67 491.11 399.45 490.19C401.23 489.27 403.10 488.54 404.95 488.13C406.80 487.72 408.62 487.64 410.30 488.01C411.97 488.37 413.47 489.24 414.76 490.58C416.06 491.91 417.17 493.67 418.20 495.58C419.23 497.49 420.18 499.57 421.13 501.55C422.08 503.54 423.06 505.38 424.02 507.14C424.98 508.89 425.92 510.57 426.78 512.26C427.64 513.95 428.42 515.66 429.06 517.47C429.70 519.27 430.22 521.16 430.65 523.11C431.08 525.05 431.43 527.05 431.73 529.07C432.03 531.10 432.29 533.14 432.54 535.18C432.79 537.22 433.04 539.25 433.32 541.24C433.59 543.23 433.91 545.18 434.29 547.07C434.67 548.95 435.13 550.76 435.69 552.53C436.25 554.31 436.92 556.05 437.70 557.81C438.49 559.57 439.42 561.35 440.48 563.20C441.54 565.05 442.71 566.94 443.65 568.81C444.60 570.68 445.32 572.52 445.50 574.26C445.68 575.99 445.21 577.59 444.20 579.08C443.19 580.57 441.71 581.98 440.18 583.43C438.64 584.87 437.05 586.34 435.79 587.96C434.54 589.58 433.68 591.36 433.08 593.23C432.47 595.10 432.11 597.06 431.82 599.03C431.53 601.00 431.32 602.98 431.02 604.89C430.72 606.81 430.35 608.69 429.88 610.57C429.41 612.45 428.83 614.33 428.11 616.25C427.39 618.18 426.52 620.20 425.49 622.15C424.45 624.10 423.26 625.94 421.91 627.33C420.57 628.71 419.06 629.64 417.41 629.77ZM202.82 624.78C201.14 625.15 198.98 624.72 197.26 623.70C195.53 622.68 194.45 621.04 193.88 619.15C193.31 617.26 193.11 615.17 192.96 613.15C192.81 611.13 192.76 609.12 192.78 607.11C192.80 605.10 192.87 603.10 192.96 601.10C193.04 599.10 193.14 597.10 193.23 595.10C193.33 593.11 193.42 591.11 193.53 589.12C193.63 587.13 193.74 585.14 193.86 583.15C193.98 581.16 194.11 579.17 194.25 577.18C194.39 575.19 194.54 573.20 194.70 571.22C194.86 569.23 195.03 567.24 195.22 565.25C195.41 563.26 195.61 561.27 195.84 559.28C196.06 557.30 196.30 555.31 196.56 553.33C196.82 551.35 197.11 549.37 197.41 547.40C197.72 545.42 198.05 543.45 198.41 541.49C198.77 539.53 199.15 537.57 199.57 535.62C199.98 533.67 200.43 531.73 200.90 529.79C201.38 527.86 201.89 525.93 202.44 524.01C202.98 522.10 203.56 520.19 204.18 518.30C204.80 516.40 205.46 514.52 206.16 512.65C206.86 510.78 207.60 508.91 208.40 507.08C209.21 505.24 210.10 503.45 211.16 501.74C212.22 500.03 213.45 498.41 214.95 496.93C216.44 495.44 218.23 494.08 220.03 493.08C221.84 492.08 223.65 491.44 225.17 491.42C226.70 491.40 227.90 492.03 228.60 493.42C229.30 494.82 229.56 496.86 229.62 499.13C229.67 501.40 229.51 503.88 229.36 506.14C229.20 508.40 229.10 510.34 229.01 512.08C228.93 513.82 228.85 515.42 228.67 517.17C228.49 518.92 228.21 520.84 227.77 523.14C227.32 525.43 226.76 528.02 226.33 530.40C225.91 532.79 225.61 534.98 225.71 536.51C225.80 538.03 226.34 538.77 227.28 538.79C228.22 538.81 229.52 538.18 230.98 537.23C232.44 536.29 234.06 535.02 235.64 533.76C237.23 532.49 238.80 531.20 240.35 529.88C241.91 528.55 243.45 527.21 244.98 525.85C246.50 524.49 248.01 523.11 249.50 521.73C250.99 520.34 252.47 518.95 253.93 517.55C255.39 516.15 256.83 514.76 258.25 513.36C259.67 511.97 261.07 510.59 262.48 509.23C263.89 507.87 265.31 506.54 266.77 505.24C268.22 503.95 269.70 502.71 271.25 501.52C272.79 500.33 274.40 499.21 276.09 498.16C277.78 497.11 279.55 496.15 281.43 495.28C283.32 494.41 285.32 493.64 287.38 493.01C289.43 492.38 291.53 491.90 293.60 491.62C295.66 491.34 297.70 491.27 299.62 491.44C301.54 491.62 303.35 492.05 304.97 492.79C306.59 493.53 308.01 494.58 309.17 496.00C310.33 497.41 311.26 499.26 311.58 501.15C311.90 503.05 311.46 504.92 310.28 506.51C309.10 508.11 307.34 509.50 305.66 510.78C303.98 512.06 302.29 513.22 300.60 514.32C298.91 515.42 297.21 516.46 295.52 517.50C293.83 518.54 292.15 519.58 290.48 520.65C288.80 521.72 287.13 522.81 285.46 523.91C283.79 525.00 282.13 526.11 280.46 527.21C278.79 528.32 277.12 529.42 275.45 530.52C273.77 531.61 272.09 532.69 270.40 533.76C268.72 534.82 267.02 535.87 265.31 536.89C263.59 537.91 261.87 538.91 260.14 539.89C258.41 540.88 256.68 541.85 254.93 542.81C253.18 543.77 251.43 544.72 249.67 545.67C247.92 546.62 246.15 547.56 244.38 548.50C242.62 549.45 240.84 550.40 239.07 551.35C237.29 552.30 235.51 553.24 233.73 554.15C231.94 555.07 230.14 555.95 228.33 556.76C226.52 557.58 224.64 558.27 223.03 559.18C221.43 560.09 220.23 561.34 219.47 562.98C218.70 564.62 218.24 566.54 217.72 568.45C217.20 570.36 216.69 572.30 216.19 574.25C215.69 576.21 215.21 578.19 214.74 580.17C214.27 582.15 213.81 584.14 213.39 586.13C212.96 588.11 212.56 590.09 212.19 592.05C211.82 594.01 211.48 595.96 211.19 597.87C210.89 599.79 210.62 601.68 210.36 603.59C210.09 605.51 209.83 607.45 209.53 609.47C209.23 611.49 208.91 613.64 208.47 615.77C208.03 617.91 207.46 619.97 206.57 621.59C205.69 623.22 204.49 624.40 202.82 624.78ZM553.84 626.48C551.85 626.57 549.86 626.65 547.87 626.72C545.88 626.78 543.89 626.84 541.91 626.89C539.92 626.93 537.94 626.96 535.95 626.99C533.97 627.01 531.99 627.02 530.00 627.02C528.02 627.03 526.03 627.02 524.05 627.00C522.06 626.98 520.08 626.96 518.09 626.92C516.11 626.88 514.12 626.84 512.13 626.79C510.14 626.73 508.15 626.67 506.16 626.60C504.17 626.53 502.18 626.46 500.18 626.37C498.19 626.29 496.19 626.20 494.19 626.10C492.19 626.00 490.19 625.90 488.18 625.78C486.17 625.67 484.17 625.56 482.17 625.43C480.17 625.31 478.19 625.19 476.23 625.05C474.27 624.92 472.35 624.79 470.44 624.64C468.54 624.50 466.65 624.34 464.70 624.13C462.75 623.93 460.74 623.68 458.61 623.35C456.48 623.03 454.10 622.67 452.03 622.06C449.96 621.44 448.30 620.52 447.65 619.12C447.00 617.72 447.15 615.92 447.58 614.12C448.01 612.32 448.66 610.54 449.47 608.80C450.28 607.06 451.24 605.35 452.29 603.67C453.34 602.00 454.48 600.36 455.64 598.74C456.81 597.13 458.00 595.56 459.24 594.01C460.47 592.46 461.73 590.94 463.03 589.45C464.32 587.95 465.64 586.49 466.99 585.04C468.34 583.60 469.71 582.17 471.10 580.77C472.50 579.37 473.91 577.98 475.34 576.61C476.78 575.24 478.23 573.89 479.69 572.55C481.16 571.21 482.64 569.88 484.13 568.57C485.62 567.25 487.12 565.94 488.63 564.63C490.14 563.33 491.65 562.03 493.17 560.74C494.69 559.44 496.21 558.15 497.73 556.86C499.25 555.56 500.78 554.27 502.29 552.97C503.81 551.67 505.33 550.37 506.84 549.07C508.36 547.76 509.87 546.46 511.38 545.15C512.89 543.85 514.40 542.55 515.91 541.24C517.42 539.94 518.93 538.64 520.44 537.34C521.95 536.04 523.45 534.74 524.96 533.44C526.47 532.15 527.98 530.86 529.49 529.57C531.00 528.28 532.52 527.00 534.03 525.72C535.54 524.45 537.06 523.18 538.58 521.91C540.09 520.65 541.61 519.39 543.14 518.15C544.66 516.90 546.19 515.66 547.72 514.43C549.25 513.20 550.77 511.97 552.33 510.78C553.89 509.58 555.50 508.43 557.24 507.37C558.99 506.31 560.86 505.35 562.96 504.54C565.06 503.73 567.52 503.00 569.54 502.86C571.56 502.72 572.93 503.34 573.33 504.77C573.73 506.20 573.37 508.25 572.88 510.15C572.40 512.06 571.73 513.88 570.92 515.64C570.12 517.40 569.17 519.09 568.11 520.73C567.06 522.37 565.90 523.96 564.66 525.52C563.43 527.08 562.12 528.60 560.78 530.10C559.44 531.60 558.06 533.09 556.68 534.57C555.30 536.05 553.93 537.53 552.56 539.02C551.20 540.50 549.85 541.99 548.50 543.47C547.16 544.95 545.82 546.44 544.48 547.92C543.14 549.40 541.81 550.88 540.47 552.36C539.14 553.83 537.81 555.31 536.47 556.77C535.14 558.24 533.80 559.70 532.45 561.15C531.11 562.60 529.76 564.05 528.40 565.48C527.04 566.92 525.67 568.34 524.29 569.75C522.92 571.17 521.52 572.57 520.12 573.96C518.71 575.35 517.29 576.73 515.85 578.09C514.42 579.45 512.96 580.80 511.48 582.13C510.01 583.46 508.51 584.77 506.99 586.07C505.48 587.38 503.95 588.68 502.41 590.00C500.87 591.31 499.32 592.64 497.78 594.00C496.23 595.37 494.69 596.76 493.14 598.29C491.60 599.82 489.51 601.79 489.48 602.84C489.45 603.89 491.66 603.89 493.41 604.06C495.17 604.24 496.98 604.35 498.83 604.41C500.69 604.47 502.59 604.47 504.52 604.43C506.46 604.39 508.43 604.30 510.42 604.17C512.42 604.05 514.44 603.88 516.47 603.68C518.50 603.49 520.55 603.26 522.60 603.00C524.65 602.75 526.70 602.47 528.74 602.20C530.79 601.93 532.82 601.68 534.84 601.49C536.85 601.30 538.85 601.18 540.81 601.16C542.77 601.14 544.70 601.23 546.59 601.47C548.48 601.71 550.33 602.11 552.12 602.70C553.91 603.30 555.67 604.09 557.31 605.13C558.94 606.16 560.44 607.43 561.61 608.94C562.78 610.45 563.61 612.20 563.93 614.22C564.25 616.23 564.01 618.64 563.23 620.80C562.45 622.95 561.15 624.68 559.49 625.48C557.82 626.28 555.83 626.39 553.84 626.48ZM634.35 605.01C636.26 604.83 638.15 604.40 639.99 603.77C641.83 603.14 643.63 602.32 645.37 601.33C647.12 600.34 648.81 599.19 650.43 597.93C652.06 596.66 653.62 595.27 655.11 593.80C656.60 592.33 658.01 590.78 659.34 589.19C660.67 587.60 661.91 585.97 663.06 584.33C664.21 582.69 665.27 581.04 666.26 579.37C667.25 577.70 668.17 576.02 669.03 574.31C669.89 572.60 670.69 570.87 671.46 569.12C672.23 567.36 672.95 565.58 673.66 563.76C674.36 561.95 675.05 560.10 675.72 558.22C676.40 556.34 677.08 554.42 677.75 552.46C678.43 550.51 679.08 548.52 679.69 546.52C680.30 544.51 680.86 542.49 681.33 540.47C681.80 538.45 682.19 536.42 682.45 534.41C682.70 532.40 682.84 530.41 682.81 528.44C682.78 526.48 682.60 524.54 682.21 522.65C681.82 520.76 681.23 518.91 680.43 517.15C679.63 515.39 678.63 513.73 677.44 512.24C676.25 510.75 674.88 509.43 673.33 508.35C671.78 507.28 670.05 506.45 668.21 505.87C666.38 505.29 664.44 504.96 662.47 504.85C660.51 504.75 658.53 504.87 656.60 505.21C654.68 505.56 652.81 506.12 651.01 506.86C649.20 507.60 647.45 508.52 645.76 509.59C644.08 510.65 642.45 511.86 640.87 513.18C639.30 514.49 637.79 515.91 636.33 517.39C634.87 518.88 633.47 520.43 632.13 522.02C630.79 523.60 629.50 525.21 628.27 526.82C627.04 528.43 625.87 530.04 624.74 531.65C623.62 533.27 622.55 534.90 621.52 536.54C620.50 538.19 619.52 539.85 618.59 541.53C617.66 543.22 616.77 544.93 615.92 546.67C615.07 548.41 614.26 550.18 613.49 551.99C612.71 553.79 611.97 555.64 611.27 557.53C610.57 559.42 609.91 561.36 609.32 563.32C608.73 565.28 608.20 567.28 607.76 569.31C607.32 571.33 606.96 573.39 606.73 575.45C606.49 577.52 606.38 579.58 606.45 581.60C606.52 583.61 606.78 585.58 607.27 587.45C607.76 589.32 608.50 591.09 609.48 592.73C610.45 594.37 611.65 595.88 613.01 597.25C614.38 598.61 615.92 599.83 617.57 600.87C619.23 601.91 621.01 602.78 622.85 603.46C624.70 604.14 626.61 604.62 628.55 604.89C630.48 605.15 632.43 605.20 634.35 605.01ZM387.68 561.91C389.84 561.69 391.87 561.49 393.84 561.29C395.81 561.09 397.72 560.90 399.63 560.71C401.53 560.51 403.45 560.32 405.43 560.10C407.40 559.88 409.40 559.61 410.97 558.82C412.53 558.04 413.55 556.59 414.12 554.75C414.69 552.91 414.88 550.77 414.99 548.81C415.10 546.85 415.09 544.99 415.00 543.14C414.91 541.29 414.75 539.44 414.56 537.51C414.36 535.58 414.14 533.54 413.91 531.38C413.68 529.22 413.40 526.99 412.94 524.98C412.48 522.98 411.84 521.20 410.86 519.94C409.89 518.67 408.52 517.97 406.88 517.94C405.23 517.91 403.38 518.49 401.73 519.58C400.08 520.66 398.62 522.24 397.30 523.92C395.98 525.59 394.80 527.28 393.71 528.88C392.62 530.49 391.61 532.04 390.61 533.60C389.62 535.16 388.64 536.72 387.62 538.35C386.59 539.97 385.49 541.67 384.39 543.43C383.29 545.19 382.21 547.00 381.27 548.82C380.34 550.64 379.55 552.47 379.03 554.27C378.52 556.07 378.25 557.90 378.55 559.35C378.85 560.80 379.81 561.78 381.51 562.08C383.22 562.37 385.51 562.14 387.68 561.91ZM293.87 625.22C292.14 625.81 290.37 625.93 288.57 625.69C286.78 625.45 284.97 624.85 283.16 624.01C281.35 623.18 279.55 622.10 277.78 620.90C276.01 619.70 274.27 618.37 272.58 617.04C270.90 615.71 269.28 614.39 267.71 613.12C266.15 611.84 264.64 610.58 263.18 609.34C261.71 608.09 260.28 606.84 258.88 605.58C257.48 604.32 256.10 603.05 254.73 601.73C253.36 600.42 251.99 599.07 250.63 597.66C249.26 596.26 247.89 594.80 246.54 593.31C245.19 591.81 243.85 590.28 242.53 588.73C241.22 587.17 239.93 585.59 238.68 584.00C237.43 582.41 236.22 580.80 235.07 579.20C233.91 577.60 232.80 576.01 231.84 574.35C230.88 572.68 230.08 570.95 229.55 569.04C229.02 567.13 228.72 564.94 228.98 562.94C229.24 560.94 230.21 559.24 231.70 558.21C233.20 557.18 235.06 556.81 236.94 557.04C238.81 557.27 240.75 558.04 242.62 559.05C244.48 560.06 246.27 561.28 247.88 562.48C249.49 563.68 250.95 564.91 252.35 566.19C253.74 567.47 255.07 568.81 256.39 570.22C257.71 571.63 259.03 573.11 260.34 574.64C261.66 576.17 262.96 577.73 264.27 579.31C265.57 580.88 266.87 582.46 268.16 584.02C269.46 585.58 270.75 587.12 272.04 588.60C273.32 590.08 274.60 591.50 275.90 592.86C277.19 594.23 278.51 595.55 279.86 596.85C281.21 598.16 282.61 599.44 284.07 600.73C285.54 602.02 287.07 603.32 288.70 604.66C290.32 605.99 292.08 607.36 293.87 608.79C295.66 610.21 297.42 611.69 298.70 613.20C299.99 614.71 300.80 616.26 300.73 617.82C300.66 619.38 299.81 620.93 298.54 622.24C297.28 623.55 295.59 624.62 293.87 625.22Z", "pub": ["M28.491108071135432 647.0Q33.33036935704514 647.0 35.55335157318741 648.983584131327Q37.776333789329684 650.9671682626539 37.776333789329684 654.5410396716826Q37.776333789329684 656.1655266757866 37.2718878248974 657.6275649794802Q36.76744186046511 659.0896032831737 35.62175102599179 660.2096443228454Q34.47606019151847 661.3296853625171 32.60362517099863 661.9794801641588Q30.731190150478795 662.6292749658003 27.995212038303695 662.6292749658003H25.32763337893297V672.0H21.223666210670316V647.0ZM28.217510259917923 650.4028727770178H25.32763337893297V659.2093023255813H27.567715458276336Q29.5 659.2093023255813 30.850889192886456 658.7561559507524Q32.20177838577291 658.3030095759234 32.902872777017784 657.3112175102599Q33.603967168262656 656.3194254445964 33.603967168262656 654.6949384404925Q33.603967168262656 652.5232558139535 32.295827633378934 651.4630642954857Q30.987688098495212 650.4028727770178 28.217510259917923 650.4028727770178Z", "M73.41792065663475 646.829001367989V663.0054719562243Q73.41792065663475 665.6217510259918 72.31497948016417 667.6908344733242Q71.21203830369357 669.7599179206566 68.98905608755129 670.9654582763337Q66.76607387140902 672.1709986320109 63.397400820793436 672.1709986320109Q58.59233926128591 672.1709986320109 56.087209302325576 669.6487688098495Q53.58207934336525 667.126538987688 53.58207934336525 662.9370725034199V646.829001367989H57.68604651162791V662.577975376197Q57.68604651162791 665.7072503419972 59.15663474692202 667.1949384404925Q60.62722298221614 668.6826265389876 63.55129958960328 668.6826265389876Q65.56908344733242 668.6826265389876 66.84302325581396 667.9729822161422Q68.11696306429549 667.2633378932968 68.72400820793433 665.8867989056087Q69.33105335157319 664.5102599179206 69.33105335157319 662.5608755129958V646.829001367989Z", "M91.03967168262653 647.0H98.4781121751026Q103.31737346101231 647.0 105.77975376196991 648.4021887824897Q108.2421340629275 649.8043775649795 108.2421340629275 653.2414500683994Q108.2421340629275 654.6778385772914 107.73768809849521 655.8320793433652Q107.23324213406292 656.9863201094391 106.27564979480164 657.7301641586868Q105.31805745554036 658.4740082079344 103.91586867305062 658.7305061559507V658.9015047879617Q105.36935704514364 659.1580027359781 106.50649794801642 659.8077975376198Q107.64363885088919 660.4575923392613 108.30198358413134 661.671682626539Q108.96032831737347 662.8857729138167 108.96032831737347 664.8180574555404Q108.96032831737347 667.109439124487 107.87448700410397 668.71682626539Q106.78864569083447 670.3242134062928 104.77941176470588 671.1621067031464Q102.7701778385773 672.0 100.0170998632011 672.0H91.03967168262653ZM95.14363885088919 657.3112175102599H99.07660738714091Q101.86388508891929 657.3112175102599 102.94117647058823 656.404924760602Q104.01846785225717 655.4986320109439 104.01846785225717 653.7544459644323Q104.01846785225717 651.9760601915185 102.74452804377565 651.1894664842682Q101.47058823529412 650.4028727770178 98.70041039671682 650.4028727770178H95.14363885088919ZM95.14363885088919 660.6285909712723V668.5629274965801H99.46990424076607Q102.34268125854993 668.5629274965801 103.50547195622434 667.4514363885089Q104.66826265389876 666.3399452804377 104.66826265389876 664.4418604651163Q104.66826265389876 663.2790697674419 104.14671682626539 662.4240766073872Q103.62517099863202 661.5690834473324 102.44528043775651 661.0988372093024Q101.26538987688099 660.6285909712723 99.26470588235294 660.6285909712723Z", "M125.63850889192885 672.0V647.0H129.7424760601915V668.5116279069767H140.36149110807114V672.0Z", "M156.9480164158687 672.0V647.0H161.05198358413134V672.0Z", "M190.37688098495212 650.1378248974008Q188.58139534883722 650.1378248974008 187.17065663474693 650.7876196990424Q185.75991792065665 651.437414500684 184.78522571819428 652.6600547195623Q183.8105335157319 653.8826949384405 183.29753761969906 655.6183310533515Q182.78454172366622 657.3539671682627 182.78454172366622 659.5256497948017Q182.78454172366622 662.4326265389877 183.60533515731873 664.5273597811217Q184.42612859097127 666.6220930232558 186.10191518467855 667.7421340629276Q187.7777017783858 668.8621751025992 190.34268125854993 668.8621751025992Q191.9329685362517 668.8621751025992 193.43775649794802 668.5543775649794Q194.94254445964432 668.2465800273598 196.5499316005472 667.7164842681259V671.2048563611492Q195.0280437756498 671.8033515731875 193.4719562243502 672.076949384405Q191.91586867305062 672.3505471956224 189.8809849521204 672.3505471956224Q186.05061559507524 672.3505471956224 183.52838577291382 670.7602599179206Q181.0061559507524 669.1699726402189 179.76641586867305 666.280095759234Q178.52667578659373 663.390218878249 178.52667578659373 659.5085499316006Q178.52667578659373 656.6699726402189 179.31326949384407 654.310191518468Q180.0998632010944 651.9504103967168 181.6046511627907 650.2318741450068Q183.109439124487 648.5133378932968 185.32387140902875 647.5813953488372Q187.53830369357047 646.6494528043776 190.39398084815323 646.6494528043776Q192.2749658002736 646.6494528043776 194.09610123119018 647.0683994528044Q195.91723666210672 647.4873461012312 197.4733242134063 648.2568399452805L196.03693570451438 651.6426128590971Q194.7373461012312 651.0270177838578 193.31805745554038 650.5824213406293Q191.89876880984954 650.1378248974008 190.37688098495212 650.1378248974008Z", "M214.4480164158687 672.0V647.0H218.55198358413134V672.0Z", "M258.1487688098495 659.2606019151847Q258.1487688098495 663.484268125855 256.5755813953488 666.3142954856362Q255.00239398084815 669.1443228454173 252.00991792065662 670.5721614227086Q249.0174418604651 672.0 244.7937756497948 672.0H237.8512311901505V647.0H245.54616963064296Q249.42783857729137 647.0 252.24931600547194 648.3936388508891Q255.07079343365254 649.7872777017784 256.60978112175104 652.5147058823529Q258.1487688098495 655.2421340629274 258.1487688098495 659.2606019151847ZM253.8738030095759 659.3803009575923Q253.8738030095759 656.3023255813954 252.90766073871407 654.3187414500685Q251.94151846785226 652.3351573187415 250.06908344733242 651.3690150478797Q248.19664842681257 650.4028727770178 245.46067031463747 650.4028727770178H241.95519835841313V668.5629274965801H244.86217510259917Q249.3936388508892 668.5629274965801 251.63372093023256 666.2544459644323Q253.8738030095759 663.9459644322845 253.8738030095759 659.3803009575923Z", "M289.2075923392613 672.0512995896033 286.76231190150475 665.108755129959H277.203488372093L274.7582079343365 672.0512995896033H270.4319425444596L279.73426812585495 646.9487004103968H284.2828317373461L293.5680574555403 672.0512995896033ZM285.7021203830369 661.5861833105336 283.32523939808476 654.7462380300958Q283.18844049247605 654.3016415868674 282.9319425444596 653.4893980848153Q282.6754445964432 652.6771545827634 282.41894664842675 651.8307113543092Q282.1624487004104 650.984268125855 281.99145006839944 650.4028727770178Q281.82045143638845 651.1039671682627 281.5725034199726 651.967510259918Q281.32455540355676 652.8310533515732 281.09370725034194 653.5834473324214Q280.86285909712717 654.3358413132695 280.7431600547195 654.7462380300958L278.3491792065663 661.5861833105336Z", "M328.14876880984957 659.2606019151847Q328.14876880984957 663.484268125855 326.5755813953489 666.3142954856362Q325.0023939808482 669.1443228454173 322.0099179206567 670.5721614227086Q319.01744186046517 672.0 314.79377564979484 672.0H307.8512311901505V647.0H315.54616963064296Q319.4278385772914 647.0 322.249316005472 648.3936388508891Q325.07079343365257 649.7872777017784 326.6097811217511 652.5147058823529Q328.14876880984957 655.2421340629274 328.14876880984957 659.2606019151847ZM323.87380300957597 659.3803009575923Q323.87380300957597 656.3023255813954 322.9076607387141 654.3187414500685Q321.9415184678523 652.3351573187415 320.06908344733245 651.3690150478797Q318.1966484268126 650.4028727770178 315.4606703146375 650.4028727770178H311.95519835841316V668.5629274965801H314.8621751025992Q319.3936388508892 668.5629274965801 321.6337209302326 666.2544459644323Q323.87380300957597 663.9459644322845 323.87380300957597 659.3803009575923Z", "M366.94801641586866 672.0V647.0H371.05198358413134V672.0Z", "M410.93091655266755 672.0H405.8864569083447L393.64295485636114 652.0444596443228H393.48905608755126Q393.55745554035565 653.0533515731875 393.6173050615595 654.1819425444596Q393.6771545827633 655.3105335157319 393.719904240766 656.5075239398085Q393.7626538987688 657.7045143638851 393.79685362517097 658.9357045143639V672.0H390.0690834473324V647.0H395.07934336525307L407.3057455540356 666.8187414500684H407.42544459644324Q407.391244870041 665.9466484268125 407.33994528043775 664.8180574555404Q407.28864569083447 663.6894664842681 407.24589603283175 662.483926128591Q407.203146374829 661.2783857729138 407.1860465116279 660.1497948016416V647.0H410.93091655266755Z", "M437.5690834473324 672.0H433.44801641586866V650.4883720930233H426.1292749658002V647.0H444.8707250341997V650.4883720930233H437.5690834473324Z", "M474.07934336525307 672.0H459.9206566347469V647.0H474.07934336525307V650.454172366621H464.02462380300955V657.2428180574556H473.44664842681254V660.6798905608755H464.02462380300955V668.5287277701779H474.07934336525307Z", "M490.63850889192884 672.0V647.0H494.7424760601915V668.5116279069767H505.3614911080711V672.0Z", "M521.9480164158687 672.0V647.0H526.0519835841313V672.0Z", "M555.4746922024624 658.4312585499316H564.8112175102599V670.982558139535Q562.844733242134 671.6323529411765 560.7414500683994 671.9914500683994Q558.6381668946648 672.3505471956224 556.0218878248974 672.3505471956224Q552.2086183310533 672.3505471956224 549.5666894664843 670.8372093023256Q546.9247606019152 669.3238714090287 545.5567715458276 666.4425444596443Q544.1887824897401 663.5612175102599 544.1887824897401 659.4914500683994Q544.1887824897401 655.5755813953489 545.7106703146375 652.6942544459645Q547.2325581395348 649.8129274965801 550.1395348837209 648.2311901504788Q553.046511627907 646.6494528043776 557.1846785225719 646.6494528043776Q559.2195622435021 646.6494528043776 561.1261969904241 647.0512995896033Q563.0328317373461 647.453146374829 564.6231190150479 648.1542407660738L563.186730506156 651.5400136798905Q561.9213406292749 650.9415184678522 560.3481532147742 650.5311217510259Q558.7749658002735 650.1207250341997 557.0820793433652 650.1207250341997Q554.3974008207935 650.1207250341997 552.4565663474692 651.2835157318741Q550.515731874145 652.4463064295486 549.4726402188783 654.5581395348838Q548.4295485636114 656.6699726402189 548.4295485636114 659.5427496580028Q548.4295485636114 662.3300273597812 549.267441860465 664.4333105335159Q550.1053351573187 666.5365937072504 551.8922708618331 667.7079343365253Q553.6792065663475 668.8792749658003 556.5177838577291 668.8792749658003Q557.9370725034199 668.8792749658003 558.9288645690834 668.7253761969905Q559.9206566347469 668.5714774281806 560.7585499316006 668.3833789329685V661.936730506156H555.4746922024624Z", "M596.0793433652531 672.0H581.9206566347469V647.0H596.0793433652531V650.454172366621H586.0246238030096V657.2428180574556H595.4466484268125V660.6798905608755H586.0246238030096V668.5287277701779H596.0793433652531Z", "M633.9309165526676 672.0H628.8864569083447L616.6429548563611 652.0444596443228H616.4890560875513Q616.5574555403557 653.0533515731875 616.6173050615596 654.1819425444596Q616.6771545827634 655.3105335157319 616.719904240766 656.5075239398085Q616.7626538987688 657.7045143638851 616.796853625171 658.9357045143639V672.0H613.0690834473324V647.0H618.0793433652531L630.3057455540355 666.8187414500684H630.4254445964432Q630.3912448700411 665.9466484268125 630.3399452804377 664.8180574555404Q630.2886456908344 663.6894664842681 630.2458960328318 662.483926128591Q630.203146374829 661.2783857729138 630.1860465116279 660.1497948016416V647.0H633.9309165526676Z", "M660.0690834473324 672.0H655.9480164158687V650.4883720930233H648.6292749658003V647.0H667.3707250341997V650.4883720930233H660.0690834473324Z", "M697.0793433652531 672.0H682.9206566347469V647.0H697.0793433652531V650.454172366621H687.0246238030096V657.2428180574556H696.4466484268125V660.6798905608755H687.0246238030096V668.5287277701779H697.0793433652531Z"]};
function vCarga() {
  return `<div class="cargal" role="status" aria-live="polite"><p class="cargat">Preparando su perfil…<small>Le mostramos los próximos 2 meses. Si quiere otra fecha, la puede cambiar arriba de su perfil.</small></p></div>`;
}
function animaCarga() { const h = document.querySelector('.cargal'); if (h && !h.dataset.anima) { h.dataset.anima = '1'; animaLogoCarga(h); } }
const animaLogoCarga = async host => {   // copia exacta de la animación del logo de las invitaciones (talento.html), para la carga del perfil   // como el video «PIKAZO logo 8»: ojos que aparecen y parpadean, cabeza que se inclina, sonrisa y bolita, figura amarilla, corte a blanco con el isotipo, un trazo que corre y escribe PIKAZO letra por letra
  const ISO = LOGO_D.iso, BODY = LOGO_D.body, SMILE = LOGO_D.smile, TXT = LOGO_D.txt, PUB = LOGO_D.pub.map(d => `<path d="${d}"/>`).join('');   // trazos del logo aprobado (assets/logo.svg), ya dentro de la página para no depender de descargarlo
  if (!ISO || !BODY || !SMILE || !TXT || !document.body.animate) return;   // si el navegador no puede, pasa directo a las frases
  const LET = [[13, 129], [141, 189], [193, 312], [314, 446], [447, 579], [587, 706]];   // dónde va cada letra de PIKAZO en el logo
  const zz = (a, b) => { const w = b - a; return `M${a + w * .1} 470L${a + w * .3} 640L${a + w * .5} 470L${a + w * .7} 640L${a + w * .9} 470L${b} 640`; };
  const masc = LET.map((l, i) => `<mask id="lvm${i}" maskUnits="userSpaceOnUse" x="0" y="440" width="720" height="230"><path class="mz mz${i}" d="${zz(l[0], l[1])}" fill="none" stroke="#fff" stroke-width="${Math.max(44, (l[1] - l[0]) * .34)}" stroke-linecap="round" stroke-linejoin="round"/></mask><mask id="lvn${i}" maskUnits="userSpaceOnUse" x="0" y="440" width="720" height="230"><path class="mn mn${i}" d="${zz(l[0], l[1])}" fill="none" stroke="#fff" stroke-width="${Math.max(44, (l[1] - l[0]) * .34)}" stroke-linecap="round" stroke-linejoin="round"/></mask><clipPath id="lvc${i}"><rect x="${l[0] - 3}" y="470" width="${l[1] - l[0] + 6}" height="175"/></clipPath>`).join('');
  const letras = LET.map((l, i) => `<g clip-path="url(#lvc${i})"><path d="${TXT}" fill="#FFD302" fill-rule="evenodd" mask="url(#lvm${i})"/><path d="${TXT}" fill="#201452" fill-rule="evenodd" mask="url(#lvn${i})"/><path class="lf lf${i}" d="${TXT}" fill="#201452" fill-rule="evenodd" opacity="0"/></g>`).join('');   // capa sólida: al terminar el trazo la letra queda rellena
  const cont = document.createElement('div'); cont.className = 'lv'; cont.innerHTML = `<div class="lvb"></div><svg viewBox="6 6 706 673" role="img" aria-label="PIKAZO, publicidad inteligente"><defs><clipPath id="lvh"><path d="${ISO}"/></clipPath><clipPath id="lvp"><rect class="wp" x="6" y="640" width="706" height="40"/></clipPath>${masc}</defs>
    <g class="cam"><path class="iso" d="${ISO}" fill="#201452"/><g clip-path="url(#lvh)"><path class="cuerpo" d="${BODY}" fill="#FFD302" fill-rule="evenodd"/></g>
    <g class="cara"><circle class="ojo oi" cx="263" cy="173" r="34" fill="#FFD302"/><circle class="ojo od" cx="405.33" cy="173.64" r="34.14" fill="#FFD302"/><path class="sonrisa" d="${SMILE}" fill="#FFFFFF" fill-rule="evenodd"/><circle class="bola" cx="480.41" cy="254.07" r="47.1" fill="#FFD302"/></g>
    <path class="cola" d="M572 300C600 430 470 470 360 462S90 440 40 520" pathLength="1" fill="none" stroke="#FFD302" stroke-width="4" stroke-linecap="round"/><path class="cometa" d="M572 300C600 430 470 470 360 462S90 440 40 520" pathLength="1" fill="none" stroke="#201452" stroke-width="9" stroke-linecap="round"/>
    ${letras}<circle class="aro" cx="480.41" cy="254.07" r="60" pathLength="1" fill="none" stroke="#FFD302" stroke-width="3"/><g clip-path="url(#lvp)" fill="#201452">${PUB}</g></g></svg>`;
  cont.style.visibility = 'hidden'; host.appendChild(cont);   // oculto hasta que arranquen las animaciones, para que no se vea el logo armado un instante
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));   // espera a que el logo esté dibujado antes de arrancar, para no saltarse nada
  const VEL = 1;   // todo va por tiempo (no por cuadros), al mismo ritmo que el video de PIKAZO
  const q = c => cont.querySelector(c), qa = c => [...cont.querySelectorAll(c)], A = (el, k, o) => { o = Object.assign({ fill: 'both', easing: 'cubic-bezier(.3,.7,.2,1)', delay: 0 }, o); o.delay *= VEL; o.duration *= VEL; return el.animate(k, o); };
  const oi = q('.oi'), od = q('.od'), ojos = [oi, od], cam = q('.cam'), cara = q('.cara');
  const parpadeo = (d, dur) => ojos.forEach(o => A(o, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.07)', offset: .4 }, { transform: 'scaleY(.07)', offset: .6 }, { transform: 'scaleY(1)' }], { delay: d, duration: dur || 300, easing: 'ease-in-out', fill: 'none', composite: 'add' }));
  const CARA = 'translate(359px,300px) scale(2.1) translate(-372px,-235px)', ISOC = 'translate(359px,330px) scale(1.8) translate(-359px,-224px)';
  const OJOS = 'translate(359px,300px) scale(2.1) translate(-334px,-180px)';   // al principio la cámara mira solo los ojos; cuando sale la bolita se corre para que quepa toda la cara
  A(cam, [{ transform: OJOS }, { transform: OJOS, offset: 2250 / 3250 }, { transform: CARA }], { duration: 3250, easing: 'ease-in-out' });
  ojos.forEach((o, i) => A(o, [{ transform: 'scale(0)' }, { transform: 'scale(1.18)', offset: .65 }, { transform: 'scale(1)' }], { delay: 140 + i * 90, duration: 260, easing: 'ease-out' }));
  parpadeo(700); parpadeo(1050, 260);
  A(cara, [{ transform: 'rotate(0)' }, { transform: 'rotate(-11deg) translate(-14px,6px)', offset: .3 }, { transform: 'rotate(-11deg) translate(-14px,6px)', offset: .7 }, { transform: 'rotate(0)' }], { delay: 1400, duration: 900, easing: 'ease-in-out', fill: 'none' });
  parpadeo(1620, 300); parpadeo(2150, 260);
  A(q('.sonrisa'), [{ transform: 'scale(.08,.25)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 1 }], { delay: 2250, duration: 280, easing: 'ease-out' });
  A(q('.bola'), [{ transform: 'scale(0)' }, { transform: 'scale(.22)', offset: .25 }, { transform: 'scale(1.12)', offset: .8 }, { transform: 'scale(1)' }], { delay: 2540, duration: 380, easing: 'ease-out' });
  A(cara, [{ transform: 'translate(0,0)', filter: 'blur(0)' }, { transform: 'translate(22px,0)', filter: 'blur(2px)', offset: .5 }, { transform: 'translate(0,0)', filter: 'blur(0)' }], { delay: 2780, duration: 320, easing: 'ease-in-out', fill: 'none', composite: 'add' });
  parpadeo(2960, 300);
  A(q('.cuerpo'), [{ opacity: 0 }, { opacity: 1 }], { delay: 3130, duration: 90, easing: 'linear' });   // aparece la figura amarilla
  A(oi, [{ fill: '#FFD302' }, { fill: '#201452' }], { delay: 3130, duration: 90, easing: 'linear', fill: 'forwards' });
  A(q('.iso'), [{ opacity: 0 }, { opacity: 1 }], { delay: 3250, duration: 60, easing: 'linear' });
  A(q('.lvb'), [{ opacity: 0 }, { opacity: 1 }], { delay: 3250, duration: 60, easing: 'linear' });   // corte a blanco
  A(cam, [{ transform: 'translate(330px,330px) scale(3.3) translate(-372px,-235px)', filter: 'blur(7px)' }, { transform: ISOC, filter: 'blur(0)' }], { delay: 3250, duration: 420, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' });
  A(cam, [{ transform: ISOC }, { transform: 'none' }], { delay: 3670, duration: 560, easing: 'cubic-bezier(.6,0,.25,1)', fill: 'forwards' });
  A(q('.cometa'), [{ strokeDasharray: '0.36 1.4', strokeDashoffset: '0.36' }, { strokeDasharray: '0.36 1.4', strokeDashoffset: '-1' }], { delay: 3580, duration: 650, easing: 'cubic-bezier(.4,0,.4,1)' });
  A(q('.cola'), [{ strokeDasharray: '0.22 1.4', strokeDashoffset: '0.4' }, { strokeDasharray: '0.22 1.4', strokeDashoffset: '-0.95' }], { delay: 3620, duration: 650, easing: 'cubic-bezier(.4,0,.4,1)' });
  LET.forEach((l, i) => { const d = 4100 + i * 190;   // cada letra: primero un trazo amarillo y enseguida queda azul
    [['.mz', 0, 300], ['.mn', 150, 320]].forEach(([c, x, du]) => { const m = q(c + i), L = m.getTotalLength ? m.getTotalLength() + 60 : 900; m.style.strokeDasharray = L + ' ' + L; m.style.strokeDashoffset = L;
      A(m, [{ strokeDashoffset: L + 'px' }, { strokeDashoffset: '0px' }], { delay: d + x, duration: du, easing: 'ease-out' }); });
    A(q('.lf' + i), [{ opacity: 0 }, { opacity: 1 }], { delay: d + 330, duration: 160, easing: 'linear' }); });
  A(q('.aro'), [{ strokeDasharray: '1 1', strokeDashoffset: '1', opacity: 1 }, { strokeDasharray: '1 1', strokeDashoffset: '0', opacity: 1, offset: .6 }, { strokeDasharray: '1 1', strokeDashoffset: '0', opacity: 0 }], { delay: 5450, duration: 650, easing: 'ease-out' });
  A(q('.wp'), [{ width: '0px' }, { width: '706px' }], { delay: 5800, duration: 520, easing: 'ease-out' });
  cont.style.visibility = '';
  host.classList.add('listo'); setTimeout(() => { if (!host.isConnected) return; cont.remove(); host.classList.remove('listo'); animaLogoCarga(host); }, 6750 * VEL + 1800);   // si el perfil sigue cargando, vuelve a empezar
};
function vRango() {
  return `<div class="login"><div class="card"><h1>¿Hasta qué fecha?</h1>
   <p>Se muestran las piezas de temporada desde hoy (${fmt(S.hoy)}) hasta la fecha elegida, las más lejanas arriba.</p>
   <label for="f-hasta">Ver mi perfil hasta el</label>
   <input id="f-hasta" type="date" min="${S.hoy}" max="${addDays(S.hoy, 120)}" value="${esc(S.hastaTmp || fechaInicial())}">
   ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}
   <button class="btn" data-range ${S.busy ? 'disabled' : ''}>${S.busy ? 'Preparando el perfil…' : 'Ver mi perfil'}</button>
   <p class="note">Si no elige otra, se muestran los próximos 2 meses.</p></div></div>`;
}
const kHasta = () => 'pikazo_hasta_' + S.user;   // la última fecha que eligió en este dispositivo: al recargar no se pierde
function fechaInicial() {   // la que eligió antes, si todavía sirve; si no, 2 meses hacia adelante
  const g = lee(kHasta()) || '';
  return /^\d{4}-\d{2}-\d{2}$/.test(g) && day(g) >= day(S.hoy) && day(g) <= day(S.hoy) + 120 ? g : addDays(S.hoy, 60);
}
function vMain() {
  const T = [['ig', 'Instagram'], ['fb', 'Facebook'], ['tt', 'TikTok'], ['wa', 'WhatsApp'], ['pk', 'Packs'], ['ba', 'Mi baúl'], ['pe', 'Mis pedidos'], ['co', 'Comunidad'], ['ta', 'Talentos']];
  let body;
  if (S.tab === 'pk') body = vPacks();
  else if (S.tab === 'ba') body = vBaul();
  else if (S.tab === 'co') body = vComunidad();
  else if (S.tab === 'ta') body = vTalentos();
  else if (S.tab === 'pe') body = vPedidos();
  else {
    const n = ofT(...VISTA[S.tab]).length, lp = loose(ofT(...VISTA[S.tab])), vp = vistaPrice(S.tab);
    body = `<div class="hello"><h2>Así se vería en ${RED[S.tab]}</h2><p>Cada pieza se puede tocar para verla en grande y pagarla.</p></div>
     <div class="phone">${{ ig: vIG, fb: vFB, tt: vTT, wa: vWA }[S.tab]()}</div>
     ${n ? `<div class="buyview"><button class="btn gold" data-view="${S.tab}">Adquirir esta vista · ${Q(vp)}${vp < lp ? ` <small style="font-weight:500">(suelto ${Q(lp)})</small>` : ''}</button></div>` : ''}`;
  }
  return `<div class="rbar"><span>Viendo del <b>${fmt(S.hoy)}</b> al <b>${fmt(S.hasta)}</b></span><button data-cambiar>Cambiar fecha</button></div>
   <nav class="tabs">${T.map(([k, n]) => `<button class="tab ${S.tab === k ? 'on' : ''}" data-tab="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>${n}</button>`).join('')}</nav>` + body;
}
function consejo() {   // qué le falta para el pack, o qué pack le sale mejor
  const n = S.sel.length, falta = packFalta(); let sub = '';
  if (falta.length) sub = 'Faltan: ' + falta.map(([t, k]) => k + ' ' + (k > 1 ? PLURAL[t] : TIPO[t].toLowerCase())).join(', ');
  else if (!S.pack && n >= 2) {
    const c = counts(S.sel), lp = loose(S.sel);
    const fit = Object.values(PACKS).find(p => Object.entries(c).every(([t, x]) => (p.slots[t] || 0) >= x) && p.price < lp);
    if (fit) sub = 'Con el ' + fit.n + ' sale en ' + Q(fit.price) + ' (ahorra ' + Q(lp - fit.price) + ')';
    else if (superPrice() < lp) sub = 'El Superpack sale en ' + Q(superPrice());
  }
  return sub;
}
const piezas = n => n + ' pieza' + (n === 1 ? '' : 's');
const ICONO = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.7 12h11l2.3-8H6"/></svg>';
function vBar() {
  const n = S.sel.length, sub = consejo();
  return `<div class="bar"><div class="in"><button class="tx" data-carro ${n || S.pack ? '' : 'disabled'} aria-label="Ver mi carrito, ${piezas(n)}"><span class="ico">${ICONO}${n ? `<i>${n}</i>` : ''}</span><span><b>${n ? (S.pack ? nomPack() + ' · ' : 'Carrito · ') + Q(total()) : 'Carrito'}</b><small>${sub || (n ? 'Ver o quitar piezas' : 'Aún sin piezas')}</small></span></button>
   <button class="go" data-req ${n && !packFalta().length ? '' : 'disabled'}>${ePagar()}</button></div></div>`;
}
const hoja = (h, etiqueta) => `<div class="ov" data-close><div class="sheet" data-stop role="dialog" aria-modal="true" aria-label="${etiqueta}">${h}</div></div>`;
function vSheet() {
  if (S.avi && !S.inst) return vAvisos();
  if (S.archivo) return hoja(`<h3>El archivo está listo</h3><p class="meta">En el botón aparece «Guardar imagen», «Guardar video» o «Guardar en Archivos».</p><button class="btn gold" data-guardar>Guardar archivo</button><button class="btn ghost" data-close>Cerrar</button>`, 'Guardar archivo');
  if (S.inst) return hoja(`<h3>Agregar PIKAZO a la pantalla de inicio</h3>${esIOS() ? `<p class="meta">En iPhone se hace desde Safari, en 3 pasos:</p><ul class="inst">
     <li><svg viewBox="0 0 24 24" fill="none" stroke="#201452" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg><span>Tocar el botón <b>Compartir</b> de Safari.</span></li>
     <li><svg viewBox="0 0 24 24" fill="none" stroke="#201452" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg><span>Elegir <b>Agregar a inicio</b>.</span></li>
     <li><img src="img/iso.svg" alt="" style="width:52px;height:52px"><span>Tocar <b>Agregar</b> y abrir PIKAZO desde la pantalla de inicio.</span></li></ul>` : `<p class="meta">En Chrome, tocar el menú ⋮ y elegir <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.</p>`}<button class="btn" data-close>Entendido</button>`, 'Pantalla de inicio');
  if (S.req) {
    const lista = `<h3>Compra</h3><p class="meta">${nomPack() || 'Piezas sueltas'}</p>
     ${S.sel.map(id => `<div class="li">${im(id)}<span>${BY[id].n}<br><small class="meta">${TIPO[BY[id].t]}</small></span></div>`).join('')}
     <div class="tot"><span>Total</span><span>${Q(S.sent ? S.totalSrv : total())}</span></div>`;
    const pie = S.primer && S.busy === 'enviar' ? `${vPrimer()}<button class="btn gold" disabled>Preparando el pago…</button>`
      : S.primer && S.sent && S.pagoUrl && !S.pagado ? `${vPrimer()}<a class="btn gold" data-pagar href="${esc(S.pagoUrl)}">Entendido, ir a pagar · ${Q(S.totalSrv)}</a><button class="btn ghost" data-close>Volver</button>`
      : S.busy === 'enviar' ? `<div class="msgbox" role="status">${TARJETA ? 'Abriendo la página segura de pago… Los datos de la tarjeta los ve solo Recurrente, nunca PIKAZO. Si el banco pide un código, es normal.' : 'Enviando el pedido…'}</div><button class="btn gold" disabled>Un momento…</button>`
      : !S.sent ? `${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}<button class="btn gold" data-send ${S.busy ? 'disabled' : ''}>${ePagar()} · ${Q(total())}</button><button class="btn ghost" data-close>Volver</button>`
      : S.pagado ? `<div class="msgbox ok">✓ ¡Pago confirmado! Los archivos de la solicitud ${esc(S.codigo)} ya están en «Mi baúl», listos para descargar.</div><button class="btn gold" data-irbaul>Ir a mi baúl</button>`
      : S.pagoUrl ? `<div class="msgbox ok">Al confirmarse el pago, los archivos quedan en «Mi baúl» por ${DIAS_BAUL} días.</div>
        <a class="btn gold" data-pagar href="${esc(S.pagoUrl)}">Pagar con tarjeta · ${Q(S.totalSrv)}</a>
        <button class="btn" data-yapague ${S.rev ? 'disabled' : ''}>${S.rev ? 'Revisando…' : 'Ya pagué'}</button><button class="btn ghost" data-close>Cerrar</button>`
      : `<div class="msgbox ok">✓ Solicitud ${esc(S.codigo)} enviada. PIKAZO enviará el link de pago por WhatsApp. Después del pago, la compra aparece en «Mi baúl».</div><button class="btn" data-close>Cerrar</button>`;
    return hoja(lista + pie, 'Compra');
  }
  if (S.carro) {
    const falta = packFalta().length > 0, sub = consejo();
    return hoja(`<h3>Carrito</h3><p class="meta">${S.pack ? nomPack() + ' · ' : ''}${piezas(S.sel.length)}</p>
     ${S.sel.map(id => `<div class="li">${im(id)}<span>${BY[id].n}<br><small class="meta">${TIPO[BY[id].t]}${S.pack ? '' : ' · ' + Q(precioDe(id))}</small></span><button class="quitar" data-sacar="${esc(id)}" aria-label="Quitar ${BY[id].n}">Quitar</button></div>`).join('')}
     ${sub ? `<div class="msgbox">${sub}</div>` : ''}<div class="tot"><span>Total</span><span>${Q(total())}</span></div>
     <button class="btn gold" data-req ${falta || !S.sel.length ? 'disabled' : ''}>${ePagar()} · ${Q(total())}</button><button class="btn ghost" data-close>Seguir viendo</button><button class="quitar" data-vaciar>Vaciar carrito</button>`, 'Carrito');
  }
  const i = BY[S.sheet]; if (!i) return '';
  const on = S.sel.includes(i.id), v = i.t === 'video';
  return hoja(`<h3>${i.n}</h3><p class="meta">${TIPO[i.t]} · ${Q(precioDe(i.id))}</p>
     ${v ? (VID[i.id] ? `<video class="big" src="${VID[i.id]}" poster="${IMG[i.id]}" controls playsinline loop controlslist="nodownload noremoteplayback" disablepictureinpicture></video>` : `<img class="big" src="${IMG[i.id]}" alt=""><p class="calidad">Cargando el video…</p>`) : `<img class="big" src="${IMG[i.id]}" alt="${i.n}" draggable="false">`}
     <p class="calidad">Vista previa en baja calidad. Con el pago se descarga ${v ? 'el video en alta calidad y sin marca' : 'el archivo original en alta calidad, listo para publicar'}.</p>
     <button class="btn gold" data-only="${esc(i.id)}">${ePagar()} · ${Q(precioDe(i.id))}</button>
     ${v ? `<button class="btn ghost" data-dlprev ${VID[i.id] ? '' : 'disabled'}>Descargar copia de prueba con marca de agua</button>` : ''}
     <button class="btn ghost" data-toggle="${esc(i.id)}">${on ? 'Quitar del carrito' : 'Agregar al carrito'}</button><button class="btn ghost" data-close>Cerrar</button>`, i.n);
}
const abierta = () => !!(S.avi || S.sheet || S.req || S.carro || S.inst || S.archivo);
const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const esIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function render() {
  document.body.classList.toggle('fuera', !S.logged || !!S.dueno);
  const cab = vCab(); if (cab !== CAB) { CAB = cab; $('hdr').innerHTML = cab; }
  const filas = [...document.querySelectorAll('.phone .row, .phone .st')].map(x => x.scrollLeft), hs = document.querySelector('.sheet'), hy = hs ? hs.scrollTop : 0;
  const pie = `<footer class="pie">${instalada() ? '' : '<button data-inst>Agregar a la pantalla de inicio</button>'}${S.logged ? '<button data-avisos>Avisos</button>' : ''}<button data-buscar>Buscar actualizaciones</button>${S.logged ? '<button data-salir>Salir</button>' : ''}<div>Versión ${esc(window.VERSION)}</div></footer>`;
  $('app').innerHTML = (S.dueno ? vDueno() : !S.logged ? vLogin() : S.retorno ? vRetorno() : !S.hasta ? (S.pideFecha || (S.err && S.busy !== 'perfil') ? vRango() : vCarga()) : vMain()) + (S.logged && !S.dueno ? pie : vPieWeb()) + (S.logged && S.hasta && !['ba', 'co', 'pe'].includes(S.tab) ? vBar() : '') + vSheet() + (S.logged ? vBienvenida() : '');
  document.querySelectorAll('.phone .row, .phone .st').forEach((x, i) => { x.scrollLeft = filas[i] || 0; }); ponerQr(); animaCarga();
  const h2 = document.querySelector('.sheet'); if (h2) h2.scrollTop = hy;
  document.body.style.overflow = abierta() ? 'hidden' : '';
  const t = document.querySelector('.tab.on'); if (t) t.parentNode.scrollLeft = t.offsetLeft - (t.parentNode.clientWidth - t.offsetWidth) / 2;
  ubicar();
  if (abierta() && !(history.state && history.state.hoja)) history.pushState({ hoja: 1 }, '');   /* el botón Atrás cierra la hoja, no la app */
}
const cerrar = () => { if (S.avi) { if (S.avi !== 'bloqueado') pon(kAvi(), Date.now() + 3 * 864e5); S.avi = ''; } S.sheet = null; S.req = false; S.carro = false; S.inst = false; S.archivo = null; S.err = ''; };
addEventListener('popstate', () => { if (abierta()) ACC.close(); });

/* ===== Acciones ===== */
function salir() { const u = S.user; Object.assign(S, INICIO(), { user: u }); quita('pikazo_sesion'); ITEMS = []; BY = {}; IMG = {}; VID = {}; COMPRAS = null; CLIENT = vacio(); COM.tips = null; COM.prov = null; COM.enviado = false; }
function toggle(id) {
  const t = BY[id].t;
  if (S.sel.includes(id)) { S.sel = S.sel.filter(x => x !== id); return true; }
  if (S.pack) {
    const p = PACKS[S.pack], max = p.slots[t] || 0;
    if (!max) { say('Esta pieza no entra en el ' + p.n + '.'); return false; }
    if ((counts(S.sel)[t] || 0) >= max) { say('El pack ya tiene todas las piezas de este tipo.'); return false; }
  }
  S.sel.push(id); return true;
}
function setPack(k) {
  if (S.pack === k) { S.pack = null; guardarCarrito(); return render(); }   // sin el pack, las piezas quedan sueltas en el carrito
  const c = {}; S.pack = k; S.sel = S.sel.filter(id => { const t = BY[id].t; c[t] = (c[t] || 0) + 1; return c[t] <= (PACKS[k].slots[t] || 0); }); guardarCarrito();
  if (packFalta().length) { S.tab = k === 'p1' ? 'tt' : 'ig'; scrollTo(0, 0); say(k === 'p1' ? 'Falta elegir 1 video aquí y 3 imágenes en Instagram.' : 'Falta elegir 5 historias.'); }
  render();
}
/* La tarjeta impresa trae un QR con usuario y clave después de «#e=» (esa parte no viaja al servidor). Se quita de la dirección al entrar. */
const sinHash = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* nada */ } };
function leerQr() {
  const m = /^#e=([A-Za-z0-9_-]{4,400})$/.exec(location.hash); if (!m) return null;
  try { const [u, c] = new TextDecoder().decode(aBytes(m[1].replace(/-/g, '+').replace(/_/g, '/'))).split('\n'); return /^[a-z0-9._-]{2,40}$/.test(u) && c ? { u, c } : null; } catch (e) { return null; }
}
const ponerQr = () => { if (S.qr && !S.logged && $('p')) { $('u').value = S.qr.u; $('p').value = S.qr.c; } };
async function entrar() {
  if (S.busy) return;
  const u = $('u').value.trim().toLowerCase(), c = $('p').value;
  S.user = u; S.err = ''; S.busy = 'login'; if (S.qr) S.qr = { u, c }; render();
  const r = await llamar('login', { usuario: u, clave: c }); S.busy = '';
  if (!r || r.error) { S.err = r ? r.error : 'No se pudo entrar. Hay que intentar de nuevo.'; return render(); }
  if (r.admin) { try { sessionStorage.setItem('pikazo_admin', r.token); } catch (e) { /* nada */ } S.user = ''; return location.assign('panel.html'); }   // PIKAZO entra a su panel
  if (S.qr) { S.qr = null; sinHash(); }
  Object.assign(S, { logged: true, token: r.token, hoy: r.hoy }); CLIENT.nombre = esc(r.nombre);
  pon('pikazo_sesion', JSON.stringify({ token: r.token, user: u, nombre: r.nombre }));
  bienvenida(); render();
  if (S.retorno) volvioDePagar(); else verPerfil(fechaInicial(), true);   // entra directo a su perfil con la fecha ya puesta
}
async function verPerfil(guardada, avisos) {
  if (S.busy) return;
  const h = guardada || ($('f-hasta') || {}).value || fechaInicial(); S.hastaTmp = h;
  if (!h || day(h) < day(S.hoy) || day(h) > day(S.hoy) + 120) { S.err = 'La fecha debe estar entre hoy y el ' + fmt(addDays(S.hoy, 120)) + '.'; return render(); }
  S.err = ''; S.busy = 'perfil'; render();
  const r = await llamar('perfil', { hasta: h }); S.busy = '';
  if (!r) return;
  if (r.error) { S.err = r.error; return render(); }
  TARJETA = r.tarjeta !== false; cargar(r); Object.assign(S, { hoy: r.hoy, hasta: r.hasta, tab: 'ig', sel: [], pack: null, pideFecha: false }); leerCarrito(); pon(kHasta(), r.hasta);
  if (S.toca) { S.paso = 0; S.toca = false; }
  scrollTo(0, 0); render(); if (!guardada || avisos) setTimeout(ofrecerAvisos, 1500);   // al regresar de pagar no se interrumpe
}
async function abrirPieza(id) {
  S.sheet = id; render();
  if (BY[id].t !== 'video' || VID[id]) return;
  const r = await llamar('video', { id, hasta: S.hasta });
  if (r && /^data:video\/mp4;base64,[A-Za-z0-9+/=]+$/.test(r.uri || '')) { VID[id] = r.uri; if (S.sheet === id) render(); } else if (r) say(r.error || 'No se pudo cargar el video.');
}
const irA = u => location.assign(u);
function pagarYa(o) { Object.assign(S, { sheet: null, carro: false, deCarro: !o.sel, req: true, sent: false, pagado: false, pagoUrl: '', err: '' }, o); if (S.busy) render(); else enviar(); }
async function enviar() {
  if (S.busy) return;
  S.err = ''; S.busy = 'enviar'; S.primer = TARJETA && !lee(kPrimer()); render();
  const r = await llamar('solicitar', { hasta: S.hasta, ids: S.sel, pack: S.pack || '' }, 45000); S.busy = '';
  if (!r) return;
  if (r.error) { S.err = r.error; return render(); }
  const url = /^https:\/\/[^\s"'<>]+$/.test(r.pago || '') ? r.pago : '';
  Object.assign(S, { sent: true, codigo: r.codigo, totalSrv: r.total, pagoUrl: url, pagado: !!r.pagado }); COMPRAS = null; render();
  llamar('avisar', { codigo: r.codigo, tipo: r.pagado ? 'pago' : 'pedido' }, 60000, true);
  if (S.deCarro) pon('pikazo_pagando', r.codigo);
  if (r.pagado) yaPagado(r.codigo);   // aparte: el aviso al celular de Pikazo no se espera
  if (url && !r.pagado && !S.primer) { pon('pikazo_vuelta', S.hasta); sondear(r.codigo); irA(url); }   // misma pestaña: así ningún bloqueador de ventanas lo detiene
}
/* ===== Pago con tarjeta: la app nunca decide si pagó; le pregunta al servidor, y el servidor le pregunta a Recurrente ===== */
let sondeo = null;
async function comprobar(codigo) {
  const r = await llamar('verificar', { codigo }, 30000);
  if (!r || r.error) return '';
  if (r.estado === 'Pagado') yaPagado(codigo);
  if (r.estado === 'Pagado' && r.nuevo) llamar('avisar', { codigo, tipo: 'pago' }, 60000, true);
  return r.estado || '';
}
function sondear(codigo) {   // mientras paga en la otra pestaña: revisa cada 4 s, hasta 10 minutos, y solo si esta pestaña se ve
  clearInterval(sondeo); let n = 0;
  sondeo = setInterval(async () => {
    if (++n > 150 || !S.sent || S.codigo !== codigo || S.pagado) return clearInterval(sondeo);
    if (document.hidden || S.rev) return;
    if (await comprobar(codigo) === 'Pagado') { clearInterval(sondeo); S.pagado = true; COMPRAS = null; render(); }
  }, 4000);
}
async function revisarPago(manual) {
  if (S.rev || !S.sent || S.pagado) return;
  S.rev = true; if (manual) render();
  const e = await comprobar(S.codigo); S.rev = false;
  if (e === 'Pagado') { S.pagado = true; COMPRAS = null; clearInterval(sondeo); }
  else if (manual) say('El pago todavía no aparece. Si ya se hizo, puede tardar unos segundos.');
  render();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.sent && S.pagoUrl && !S.pagado) revisarPago(false); });
/* Al volver de Recurrente (dirección «?pago=SOL-0001») se confirma el pago y se avisa */
const vRetorno = () => S.rEstado === 'Pagado'
  ? `<div class="hello"><h2>¡Pago confirmado!</h2><p>Gracias. La compra ya está lista para descargar.</p></div>${vBaul(S.retorno)}<div class="buyview"><button class="btn ghost" data-seguir>Volver a mi portafolio</button></div>`
  : `<div class="login"><div class="card"><h1>Revisando el pago</h1>${S.rEstado === 'Pendiente' ? `<p>El pago todavía no aparece. Si ya se hizo, puede tardar unos segundos: «Revisar de nuevo».</p><button class="btn gold" data-rever>Revisar de nuevo</button><button class="btn ghost" data-seguir>Volver a mi portafolio</button>`
   : '<p>Un momento, estamos confirmando con Recurrente…</p>'}</div></div>`;
async function volvioDePagar() {
  const cod = S.retorno; S.rEstado = ''; render(); let e = '';
  for (let i = 0; i < 4; i++) {   // el banco puede tardar unos segundos en confirmar
    if (i) await new Promise(ok => setTimeout(ok, 2500));
    e = await comprobar(cod); if (e === 'Pagado' || S.retorno !== cod) break;
  }
  if (S.retorno !== cod) return;
  S.rEstado = e === 'Pagado' ? 'Pagado' : 'Pendiente'; COMPRAS = null; if (e === 'Pagado') S.tab = 'ba'; render();
  if (e === 'Pagado') cargarCompras();
}
let VUELTA = '';   // la fecha que estaba viendo cuando se fue a pagar: al regresar no se la pedimos otra vez
const retomar = () => { const h = VUELTA; VUELTA = ''; if (/^\d{4}-\d{2}-\d{2}$/.test(h) && day(h) >= day(S.hoy)) verPerfil(h); else verPerfil(fechaInicial(), true); };   // sin pedir la fecha: la última que eligió o 2 meses
async function cargarCompras() {
  const r = await llamar('compras'); if (!r) return;
  if (r.error) return say(r.error);
  COMPRAS = r.compras; DIAS_BAUL = r.dias; if (S.tab === 'ba') render();
  let cambio = false;   // lo que quedó pendiente con link de tarjeta se confirma ahora (por si pagó y cerró la página)
  for (const c of COMPRAS.filter(x => x.estado === 'Pendiente' && x.link).slice(0, 3)) { const e = await comprobar(c.codigo); if (e === 'Pagado' || e === 'Cancelada') cambio = true; }
  if (cambio) { const r2 = await llamar('compras'); if (r2 && !r2.error) { COMPRAS = r2.compras; if (S.tab === 'ba') render(); } }
}
async function eliminar(codigo) {
  if (S.busy) return;
  S.busy = 'borrar ' + codigo; render();
  const r = await llamar('cancelar', { codigo }); S.busy = ''; if (!r) return;
  if (r.error) { render(); return say(r.error); }
  if (r.estado === 'Pagado') { if (r.nuevo) llamar('avisar', { codigo, tipo: 'pago' }, 60000, true); render(); say('Este pedido ya está pagado: queda en el baúl.'); return cargarCompras(); }
  const c = (COMPRAS || []).find(x => x.codigo === codigo); if (c) c.estado = 'Cancelada';
  render(); say('Pedido eliminado.');
}
const aBytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
function entregar(f) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function listo(f) {   /* en iPhone hace falta un toque más para abrir el menú de guardar */
  if (esIOS() && navigator.canShare && navigator.canShare({ files: [f] })) { cerrar(); S.archivo = f; render(); } else { entregar(f); say('Descarga lista. A guardar bien el archivo.'); }
}
async function bajar(clave) {
  if (S.busy) return;
  const [codigo, id] = clave.split('|'); S.busy = clave; render();
  const partes = []; let r, n = 0, total = 1;
  while (n < total) {
    for (let i = 0; i < 2; i++) { r = await llamar('descargar', { codigo, id, n }); if (!r || !r.error) break; }   /* un reintento por parte */
    if (!r) return;
    if (r.error) { S.busy = ''; render(); return say(r.error); }
    total = r.partes; partes.push(aBytes(r.b64)); n++;
    if ($('avance')) $('avance').textContent = Math.round(n / total * 100) + ' %';
  }
  S.busy = ''; render(); listo(new File(partes, r.nombre, { type: r.mime }));
}

/* ===== Toques ===== */
const ACC = {
  stop() {}, ham() { $('hdr').classList.toggle('open'); }, login: entrar, range: verPerfil, send: enviar,
  welok() { S.wel = false; if (S.hasta && S.toca) { S.paso = 0; S.toca = false; } render(); },
  welno() { S.wel = false; S.toca = false; render(); },
  tour() { cerrar(); if (S.hasta) { S.tab = 'ig'; S.paso = 0; } else { S.wel = true; S.soloNov = false; S.toca = true; } render(); },
  tsig() { S.paso = S.paso < PASOS.length - 1 ? S.paso + 1 : null; if (S.paso === null) { scrollTo(0, 0); setTimeout(ofrecerAvisos, 600); } render(); },
  tfin() { S.paso = null; scrollTo(0, 0); render(); setTimeout(ofrecerAvisos, 600); },
  avisi: activarAvisos, avino() { cerrar(); render(); }, avisos() { ofrecerAvisos(true); },
  duenofin() { S.dueno = ''; S.duenoOk = false; S.err = ''; try { history.replaceState(null, '', location.pathname); } catch (e) { /* nada */ } render(); },
  tab(v) { S.tab = v; $('hdr').classList.remove('open'); scrollTo(0, 0); render(); if (v === 'ba') cargarCompras(); if (v === 'co') cargarComunidad(); if (v === 'ta') cargarTalentos(); if (v === 'pe') cargarPedidos(); },
  tcat(v) { TALS.filtro = v; render(); },
  async reac(v) {   // reacción a un consejo: se ve al instante y se guarda en el servidor
    const [id, k] = String(v).split('|'), t = (COM.tips || []).find(x => x.id === id); if (!t || !t.id) return;
    const antes = { r: Object.assign({}, t.r), mia: t.mia || '' }, quita = t.mia === k; t.r = t.r || {};
    if (t.mia) t.r[t.mia] = Math.max(0, (t.r[t.mia] || 0) - 1); t.mia = quita ? '' : k; if (!quita) t.r[k] = (t.r[k] || 0) + 1;
    const pinta = () => { const b = document.querySelector(`.reac[data-tip="${id}"]`); if (b) b.innerHTML = barraReac(t); }; pinta();
    const r = await llamar('reaccionar', { tip: id, tipo: quita ? '' : k });
    if (r && r.ok) { t.r = r.r; t.mia = r.mia; } else { t.r = antes.r; t.mia = antes.mia; if (r) say(r.error); } pinta();
  },
  async mandartip() {
    const texto = ($('tip-txt') || {}).value || '', tema = ($('tip-tema') || {}).value || '';
    if (texto.trim().length < 15) return say('El tip es muy corto.');
    S.busy = 'tip'; render(); const r = await llamar('tip', { texto, tema }); S.busy = '';
    if (r && r.ok) { COM.enviado = true; say('Gracias. PIKAZO lo revisa antes de publicarlo.'); } else if (r) say(r.error); render();
  },
  open: abrirPieza,
  toggle(v) { const habia = S.sel.includes(v); if (toggle(v)) { guardarCarrito(); S.sheet = null; render(); say(habia ? 'Se quitó del carrito.' : 'Agregado al carrito.'); } },
  carro() { S.sheet = null; S.carro = true; render(); },
  sacar(v) { toggle(v); guardarCarrito(); if (!S.sel.length) { S.pack = null; guardarCarrito(); cerrar(); } render(); },
  vaciar() { S.sel = []; S.pack = null; guardarCarrito(); cerrar(); render(); say('Carrito vacío.'); },
  borrar: eliminar,
  only(v) { pagarYa({ pack: null, sel: [v] }); },
  todo() { pagarYa({ pack: 'super', sel: ITEMS.map(i => i.id) }); },
  pack: setPack,
  view(v) { pagarYa({ pack: 'v_' + v, sel: ofT(...VISTA[v]) }); },
  req() { pagarYa({}); },
  close() { if (S.busy === 'enviar') return; const compra = S.req; if (S.sent) { S.sent = false; S.pagado = false; S.pagoUrl = ''; clearInterval(sondeo); } cerrar(); if (compra) leerCarrito(); render(); },
  cambiar() { Object.assign(S, { hastaTmp: S.hasta, hasta: null, sel: [], pack: null, err: '', pideFecha: true }); render(); },
  salir() { llamar('salir'); salir(); S.user = ''; scrollTo(0, 0); render(); },
  dlprev() { if (VID[S.sheet]) listo(new File([aBytes(VID[S.sheet].split(',')[1])], 'PIKAZO-vista-previa.mp4', { type: 'video/mp4' })); },
  pagar() { if (S.primer) { pon(kPrimer(), 1); S.primer = false; } pon('pikazo_vuelta', S.hasta || ''); if (S.sent) sondear(S.codigo); },
  yapague() { revisarPago(true); },
  irbaul() { S.sent = false; S.pagado = false; S.pagoUrl = ''; cerrar(); leerCarrito(); S.tab = 'ba'; scrollTo(0, 0); render(); cargarCompras(); },
  seguir() { S.retorno = ''; try { history.replaceState(null, '', location.pathname); } catch (e) { /* nada */ } S.tab = 'ig'; render(); retomar(); },
  rever() { volvioDePagar(); },
  async revc(cod) { if (await comprobar(cod) === 'Pagado') { say('Pago confirmado.'); cargarCompras(); } else say('El pago todavía no aparece. Si ya se hizo, puede tardar unos segundos.'); },
  bajar, buscar: () => buscar(true),
  cotizar() { if (window.Cotizar) window.Cotizar.abrir({ portal: true, cliente: CLIENT.raw, enviar: enviarPedido }); else say('No se pudo abrir. Puede escribirnos al 3096-7362.'); },
  async guardar() { try { await navigator.share({ files: [S.archivo] }); cerrar(); render(); } catch (e) { if (e.name !== 'AbortError') entregar(S.archivo); } },
  async inst() { if (instalar) { instalar.prompt(); await instalar.userChoice; instalar = null; } else { S.avi = ''; S.inst = true; render(); } }
};
function toque(e) {
  const t = e.target.closest(Object.keys(ACC).map(k => `[data-${k}]`).join(',')); if (!t || t.disabled) return;
  if (t.tagName === 'A' && t.getAttribute('href') === '#') e.preventDefault();
  const k = Object.keys(t.dataset).find(x => Object.prototype.hasOwnProperty.call(ACC, x)); ACC[k](t.dataset[k]);
}
document.addEventListener('click', toque);
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.target.id === 'u' || e.target.id === 'p')) entrar();
  else if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute('role') === 'button') { e.preventDefault(); toque(e); }
  else if (e.key === 'Escape' && abierta()) ACC.close();
});

/* ===== Instalar y actualizar ===== */
let instalar = null, reg = null, recargar = false;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalar = e; });
let toco = false; for (const x of ['keydown', 'pointerdown']) addEventListener(x, () => { toco = true; }, { once: true, capture: true });
const avisarNueva = () => { if (!toco && performance.now() < 20000 && reg.waiting) { recargar = true; return reg.waiting.postMessage('actualizar'); }   // recién abierta y sin tocar nada: se actualiza sola
  $('nueva').innerHTML = '<div class="nueva" role="alert">Hay una versión nueva<button id="act">Actualizar</button></div>'; $('act').onclick = () => { recargar = true; reg.waiting ? reg.waiting.postMessage('actualizar') : location.reload(); }; };
async function buscar(aviso) {
  if (!reg) { if (aviso) say('Este navegador no permite actualizar desde aquí. Hay que recargar la página.'); return; }
  if (aviso) say('Buscando…');
  try { await reg.update(); } catch (e) { if (aviso) say('No se pudo revisar. Puede ser el internet.'); return; }
  if (reg.waiting) avisarNueva(); else if (aviso && !reg.installing) say('Ya está la versión más reciente.');
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (recargar) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    reg = r;
    r.addEventListener('updatefound', () => { const n = r.installing; n.addEventListener('statechange', () => { if (n.state === 'installed' && navigator.serviceWorker.controller) avisarNueva(); }); });
    buscar(false);
  }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) buscar(false); });
}

/* ===== Arranque: si la sesión sigue viva, no pide la clave otra vez ===== */
const deCobro = /[?&]pago=/.test(location.search) || !!lee('pikazo_vuelta');   // regresa de la página de pago: sin bienvenida encima
try { const s = JSON.parse(lee('pikazo_sesion') || 'null'); if (s && s.token) { Object.assign(S, { logged: true, token: s.token, user: s.user, hoy: hoyGT() }); CLIENT.nombre = esc(s.nombre); if (!deCobro) bienvenida(); } } catch (e) { quita('pikazo_sesion'); }
try { const p = new URLSearchParams(location.search).get('pago'); if (/^SOL-\d{4,}$/.test(p || '')) S.retorno = p; } catch (e) { /* nada */ }
if (S.logged) { VUELTA = lee('pikazo_vuelta') || ''; quita('pikazo_vuelta'); }
try { const d = new URLSearchParams(location.search).get('dueno'); if (/^[a-z0-9]{24}$/.test(d || '')) S.dueno = d; } catch (e) { /* nada */ }
{ const q = leerQr(); if (q) { if (S.logged && S.user === q.u) sinHash(); else { if (S.logged) salir(); S.qr = q; S.user = q.u; } } }   // QR de la tarjeta; si había otra cuenta abierta, entra con la del QR
render();
addEventListener('hashchange', () => { if (leerQr()) location.reload(); });
if (S.logged && !S.dueno) { if (S.retorno) volvioDePagar(); else retomar(); }
