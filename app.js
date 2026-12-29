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
function vComunidad() {
  const tips = COM.tips, prov = COM.prov;
  return `<div class="hello"><h2>Comunidad</h2><p>Tips para vender más en redes y proveedores revisados por PIKAZO. Los tips son anónimos. Encontrará más en la página principal.</p></div>
   <div class="com">${tips === null ? '<p class="note">Cargando…</p>' : tips.length ? tips.map(t => `<div class="tipc"><small>${esc(t.tema)}</small><p>${esc(t.texto)}</p></div>`).join('') : '<p class="note">Pronto habrá tips aquí.</p>'}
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
  ${app ? '' : `<nav id="menu" aria-label="Secciones">${MENU.map(([k, n]) => `<a href="${WEB}#${k}">${n}</a>`).join('')}<a class="mio" href="./" aria-current="page"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.5 3.6-7 8-7s8 2.5 8 7"/></svg>Mi portafolio</a></nav>`}
  <a class="cot" href="${WA}${encodeURIComponent('Hola Pikazo, quiero cotizar contenido para mi negocio')}" target="_blank" rel="noopener noreferrer">Cotizar</a>
  ${app ? '' : '<button class="ham" type="button" data-ham aria-label="Menú" aria-controls="menu"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path class="l1" d="M4 7h16"/><path class="l2" d="M4 12h16"/><path class="l3" d="M4 17h16"/></svg></button>'}</div></div>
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
/* Mientras se arma el perfil: la cara del logo de PIKAZO con la misma animación de las invitaciones (ojos que aparecen y parpadean, la cabeza se inclina, sonrisa, bolita y la figura amarilla), sin pedir fecha */
const LOGO_CARA = {"iso": "M147 13H393A178 178 0 0 1 571 191V436H325A178 178 0 0 1 147 258Z", "body": "M398.50 440.17C396.26 441.48 392.97 441.72 389.47 441.64C385.96 441.55 382.34 441.19 378.79 440.95C375.25 440.70 371.80 440.61 368.43 440.69C365.05 440.76 361.74 440.96 358.41 441.15C355.08 441.35 351.71 441.55 348.31 441.58C344.91 441.62 341.55 441.47 338.62 440.82C335.68 440.18 333.18 439.04 331.48 437.10C329.77 435.16 328.93 432.39 328.41 429.20C327.88 426.01 327.69 422.40 327.29 418.80C326.88 415.21 326.20 411.66 325.07 408.39C323.95 405.12 322.43 402.10 320.51 399.47C318.60 396.85 316.29 394.63 313.62 392.90C310.94 391.17 307.94 389.85 304.78 388.73C301.63 387.61 298.34 386.67 295.08 385.68C291.83 384.69 288.62 383.66 285.46 382.56C282.29 381.46 279.17 380.30 276.09 379.08C273.02 377.86 269.98 376.56 266.98 375.20C263.98 373.84 261.02 372.40 258.10 370.88C255.18 369.36 252.29 367.76 249.44 366.07C246.59 364.38 243.78 362.60 241.02 360.75C238.25 358.89 235.53 356.96 232.86 354.94C230.19 352.93 227.58 350.84 225.02 348.67C222.47 346.51 219.97 344.27 217.54 341.96C215.11 339.65 212.75 337.27 210.47 334.83C208.18 332.38 205.97 329.87 203.84 327.30C201.71 324.72 199.66 322.09 197.71 319.39C195.75 316.70 193.88 313.94 192.11 311.13C190.34 308.32 188.67 305.46 187.10 302.54C185.53 299.62 184.06 296.66 182.69 293.64C181.33 290.63 180.07 287.57 178.90 284.48C177.74 281.38 176.67 278.24 175.70 275.07C174.73 271.91 173.86 268.70 173.07 265.48C172.29 262.25 171.61 258.99 171.01 255.72C170.41 252.44 169.90 249.14 169.48 245.83C169.07 242.52 168.73 239.20 168.49 235.86C168.24 232.53 168.08 229.19 168.00 225.85C167.93 222.50 167.93 219.16 168.01 215.81C168.10 212.47 168.26 209.14 168.50 205.81C168.75 202.48 169.07 199.16 169.47 195.85C169.87 192.54 170.35 189.24 170.90 185.96C171.46 182.68 172.10 179.42 172.81 176.17C173.53 172.92 174.32 169.70 175.19 166.49C176.06 163.29 177.01 160.11 178.04 156.95C179.07 153.80 180.17 150.67 181.36 147.57C182.54 144.47 183.80 141.41 185.14 138.37C186.48 135.34 187.90 132.34 189.39 129.37C190.89 126.41 192.46 123.48 194.11 120.60C195.76 117.71 197.49 114.87 199.28 112.06C201.08 109.26 202.95 106.50 204.88 103.78C206.81 101.06 208.81 98.38 210.87 95.75C212.93 93.12 215.05 90.53 217.23 87.99C219.41 85.45 221.64 82.96 223.93 80.51C226.21 78.07 228.55 75.67 230.93 73.32C233.31 70.97 235.74 68.67 238.21 66.42C240.68 64.17 243.20 61.97 245.75 59.82C248.30 57.68 250.88 55.58 253.50 53.54C256.12 51.50 258.77 49.52 261.46 47.59C264.14 45.67 266.86 43.80 269.62 42.00C272.38 40.19 275.18 38.46 278.01 36.79C280.84 35.12 283.72 33.52 286.63 31.99C289.55 30.47 292.50 29.02 295.50 27.65C298.50 26.27 301.54 24.98 304.63 23.78C307.72 22.57 310.85 21.44 314.03 20.41C317.21 19.38 320.44 18.43 323.72 17.58C327.00 16.73 330.33 15.98 333.71 15.32C337.09 14.67 340.53 14.11 343.98 13.69C347.43 13.27 350.89 13.00 354.30 12.93C357.71 12.87 361.07 13.01 364.33 13.41C367.59 13.81 370.74 14.48 373.74 15.47C376.74 16.46 379.57 17.77 382.20 19.45C384.82 21.14 387.24 23.19 389.41 25.52C391.59 27.85 393.53 30.47 395.21 33.30C396.89 36.12 398.31 39.16 399.44 42.33C400.57 45.50 401.42 48.80 401.95 52.17C402.47 55.53 402.69 58.95 402.57 62.35C402.46 65.76 402.03 69.16 401.31 72.49C400.58 75.82 399.56 79.08 398.26 82.21C396.96 85.34 395.38 88.34 393.55 91.15C391.71 93.97 389.62 96.59 387.29 98.97C384.96 101.35 382.39 103.48 379.64 105.30C376.89 107.11 373.97 108.60 370.96 109.69C367.95 110.79 364.84 111.49 361.72 111.71C358.60 111.93 355.47 111.68 352.40 110.88C349.33 110.08 346.33 108.71 343.46 106.74C340.59 104.77 337.84 102.27 335.05 99.84C332.27 97.41 329.45 95.06 326.45 93.41C323.46 91.75 320.20 90.87 317.08 90.82C313.97 90.77 311.02 91.51 308.72 93.02C306.42 94.52 304.88 96.83 304.18 99.73C303.48 102.63 303.52 106.07 303.97 109.64C304.42 113.22 305.27 116.91 306.19 120.35C307.11 123.78 308.14 127.00 309.20 130.13C310.26 133.25 311.36 136.29 312.44 139.34C313.51 142.40 314.56 145.49 315.54 148.63C316.53 151.77 317.46 154.95 318.30 158.16C319.15 161.38 319.91 164.62 320.56 167.89C321.20 171.17 321.74 174.47 322.14 177.79C322.53 181.11 322.79 184.45 322.88 187.81C322.98 191.16 322.91 194.53 322.65 197.87C322.39 201.21 321.95 204.53 321.30 207.79C320.65 211.05 319.79 214.25 318.70 217.36C317.61 220.47 316.30 223.49 314.73 226.39C313.17 229.29 311.35 232.06 309.27 234.67C307.20 237.28 304.88 239.71 302.35 241.90C299.82 244.10 297.07 246.06 294.15 247.71C291.22 249.37 288.12 250.73 284.92 251.73C281.73 252.73 278.46 253.38 275.18 253.61C271.90 253.85 268.62 253.67 265.40 253.09C262.18 252.50 259.02 251.51 255.98 250.14C252.94 248.76 250.05 246.93 247.24 244.91C244.44 242.89 241.68 240.74 238.81 238.96C235.93 237.18 232.91 235.79 229.64 235.21C226.37 234.64 222.92 234.81 219.77 235.65C216.61 236.49 213.73 238.01 211.59 240.12C209.46 242.23 208.13 244.96 207.39 248.03C206.65 251.11 206.48 254.52 206.60 258.00C206.73 261.47 207.12 264.96 207.66 268.34C208.19 271.73 208.90 275.04 209.78 278.28C210.65 281.51 211.69 284.68 212.89 287.77C214.09 290.86 215.45 293.88 216.96 296.82C218.46 299.77 220.12 302.63 221.91 305.43C223.71 308.22 225.65 310.94 227.72 313.57C229.78 316.20 231.98 318.75 234.29 321.19C236.60 323.63 239.02 325.96 241.55 328.18C244.07 330.40 246.69 332.51 249.41 334.48C252.12 336.45 254.91 338.29 257.79 339.98C260.66 341.68 263.60 343.22 266.60 344.61C269.60 346.00 272.66 347.22 275.77 348.27C278.88 349.32 282.03 350.20 285.21 350.89C288.39 351.57 291.61 352.07 294.84 352.36C298.07 352.65 301.31 352.73 304.57 352.63C307.83 352.53 311.11 352.25 314.40 351.88C317.70 351.50 321.01 351.02 324.35 350.50C327.70 349.98 331.07 349.43 334.47 348.90C337.87 348.37 341.30 347.87 344.77 347.47C348.25 347.06 351.76 346.75 355.25 346.61C358.74 346.46 362.20 346.47 365.57 346.71C368.94 346.95 372.21 347.42 375.32 348.18C378.44 348.94 381.39 349.99 384.10 351.40C386.82 352.81 389.31 354.58 391.50 356.76C393.70 358.94 395.62 361.49 397.27 364.30C398.92 367.12 400.31 370.20 401.45 373.43C402.58 376.66 403.46 380.05 404.10 383.48C404.74 386.91 405.14 390.38 405.31 393.79C405.47 397.19 405.39 400.50 405.16 403.75C404.94 407.00 404.59 410.21 404.27 413.49C403.95 416.78 403.71 420.16 403.56 423.64C403.42 427.12 403.27 430.59 402.60 433.52C401.93 436.46 400.74 438.85 398.50 440.17ZM229.29 173.64a34.14 34.14 0 1 0 68.28 0a34.14 34.14 0 1 0 -68.28 0ZM367.89 73.28C366.82 73.55 365.62 73.50 364.37 73.22C363.11 72.95 361.81 72.46 360.54 71.86C359.28 71.26 358.06 70.57 356.92 69.81C355.78 69.05 354.67 68.22 353.72 67.30C352.76 66.38 352.03 65.35 351.63 64.22C351.24 63.09 351.14 61.88 351.28 60.67C351.43 59.46 351.82 58.26 352.40 57.14C352.99 56.02 353.76 54.99 354.68 54.13C355.59 53.27 356.64 52.58 357.78 52.15C358.92 51.71 360.14 51.53 361.38 51.56C362.62 51.60 363.88 51.86 365.09 52.30C366.31 52.75 367.47 53.39 368.51 54.19C369.56 54.99 370.49 55.95 371.23 57.04C371.98 58.13 372.53 59.36 372.86 60.66C373.20 61.97 373.32 63.34 373.24 64.68C373.17 66.03 372.91 67.34 372.47 68.52C372.03 69.70 371.42 70.76 370.65 71.58C369.88 72.41 368.95 73.01 367.89 73.28Z", "smile": "M409.730 282.969A85.350 85.350 0 0 1 259.010 282.969A18.750 18.750 0 0 1 292.121 265.364A47.850 47.850 0 0 0 376.619 265.364A18.750 18.750 0 0 1 409.730 282.969Z"};
function vCarga() {
  return `<div class="cargap" role="status" aria-live="polite"><svg viewBox="140 6 438 438" aria-hidden="true"><defs><clipPath id="cgh"><path d="${LOGO_CARA.iso}"/></clipPath></defs>
  <path d="${LOGO_CARA.iso}" fill="#201452"/><g clip-path="url(#cgh)"><path class="cuerpo" d="${LOGO_CARA.body}" fill="#FFD302" fill-rule="evenodd"/></g>
  <g class="cara"><circle class="ojo oi" cx="263" cy="173" r="34" fill="#FFD302"/><circle class="ojo od" cx="405.33" cy="173.64" r="34.14" fill="#FFD302"/><path class="sonrisa" d="${LOGO_CARA.smile}" fill="#FFFFFF" fill-rule="evenodd"/><circle class="bola" cx="480.41" cy="254.07" r="47.1" fill="#FFD302"/></g></svg>
  <p>Preparando su perfil…</p><small>Le mostramos los próximos 2 meses. Si quiere otra fecha, la puede cambiar arriba de su perfil.</small></div>`;
}
function animaCarga() {   // una vuelta dura 4.6 s y se repite mientras se carga el perfil
  const sv = document.querySelector('.cargap svg'); if (!sv || sv.dataset.anima || !sv.animate) return; sv.dataset.anima = '1';
  const q = c => sv.querySelector(c), oi = q('.oi'), od = q('.od'), ojos = [oi, od], cara = q('.cara'), CICLO = 4600;
  const A = (el, k, o) => el.animate(k, Object.assign({ duration: CICLO, iterations: Infinity, fill: 'both', easing: 'linear' }, o));
  const t = ms => ms / CICLO;   // momento dentro de la vuelta
  const parp = [700, 1050, 1620, 2150, 2960];
  const kOjo = [{ transform: 'scale(0)', offset: 0 }, { transform: 'scale(0)', offset: t(140) }, { transform: 'scale(1.18)', offset: t(310) }, { transform: 'scale(1)', offset: t(400) }];
  parp.forEach(p => kOjo.push({ transform: 'scale(1)', offset: t(p) }, { transform: 'scale(1,.07)', offset: t(p + 120) }, { transform: 'scale(1,.07)', offset: t(p + 180) }, { transform: 'scale(1)', offset: t(p + 300) }));
  kOjo.push({ transform: 'scale(1)', offset: t(4250) }, { transform: 'scale(0)', offset: 1 });
  ojos.forEach((o, i) => A(o, kOjo, { delay: i * 90 }));
  A(oi, [{ fill: '#FFD302', offset: 0 }, { fill: '#FFD302', offset: t(3130) }, { fill: '#201452', offset: t(3220) }, { fill: '#201452', offset: 1 }]);
  A(cara, [{ transform: 'rotate(0)', offset: 0 }, { transform: 'rotate(0)', offset: t(1400) }, { transform: 'rotate(-11deg) translate(-14px,6px)', offset: t(1670) }, { transform: 'rotate(-11deg) translate(-14px,6px)', offset: t(2030) }, { transform: 'rotate(0)', offset: t(2300) }, { transform: 'rotate(0)', offset: 1 }]);
  A(q('.sonrisa'), [{ transform: 'scale(.08,.25)', opacity: 0, offset: 0 }, { transform: 'scale(.08,.25)', opacity: 0, offset: t(2250) }, { transform: 'scale(1.06)', opacity: 1, offset: t(2450) }, { transform: 'scale(1)', opacity: 1, offset: t(2530) }, { transform: 'scale(1)', opacity: 1, offset: t(4250) }, { transform: 'scale(1)', opacity: 0, offset: 1 }]);
  A(q('.bola'), [{ transform: 'scale(0)', offset: 0 }, { transform: 'scale(0)', offset: t(2540) }, { transform: 'scale(.22)', offset: t(2635) }, { transform: 'scale(1.12)', offset: t(2845) }, { transform: 'scale(1)', offset: t(2920) }, { transform: 'scale(1)', offset: t(4250) }, { transform: 'scale(0)', offset: 1 }]);
  A(q('.cuerpo'), [{ opacity: 0, offset: 0 }, { opacity: 0, offset: t(3130) }, { opacity: 1, offset: t(3220) }, { opacity: 1, offset: t(4250) }, { opacity: 0, offset: 1 }]);
}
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
  const T = [['ig', 'Instagram'], ['fb', 'Facebook'], ['tt', 'TikTok'], ['wa', 'WhatsApp'], ['pk', 'Packs'], ['ba', 'Mi baúl'], ['pe', 'Mis pedidos'], ['co', 'Comunidad']];
  let body;
  if (S.tab === 'pk') body = vPacks();
  else if (S.tab === 'ba') body = vBaul();
  else if (S.tab === 'co') body = vComunidad();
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
  tab(v) { S.tab = v; scrollTo(0, 0); render(); if (v === 'ba') cargarCompras(); if (v === 'co') cargarComunidad(); if (v === 'pe') cargarPedidos(); },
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
