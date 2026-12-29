'use strict';
/* Panel de PIKAZO: clientes, claves, piezas, precios, promos y subidas a la carpeta del cliente.
   Todo lo decide el servidor (Apps Script) con la sesión de PIKAZO; aquí solo se muestra y se manda. */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const foto = u => /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
const TIPO = { perfil: 'Foto de perfil', imagen: 'Imagen', historia: 'Historia', video: 'Video', portada: 'Portada destacada', portada_fb: 'Portada de Facebook', portada_wa: 'Portada de WhatsApp' };
const PRECIO_TXT = { precio_perfil: 'Foto de perfil (Q)', precio_imagen: 'Imagen (Q)', precio_historia: 'Historia (Q)', precio_video: 'Video (Q)', precio_portada: 'Portada destacada (Q)', precio_portada_fb: 'Portada de Facebook (Q)', precio_portada_wa: 'Portada de WhatsApp (Q)',
  pack1: 'Pack 1: 1 video + 3 imágenes (Q)', pack_historias: 'Pack Historias: 5 historias (Q)', desc_superpack: 'Descuento del Superpack (0.30 = 30 %)',
  desc_vista_3: 'Descuento «Adquirir esta vista», 3 a 5 piezas', desc_vista_6: 'Descuento «Adquirir esta vista», 6 a 9 piezas', desc_vista_10: 'Descuento «Adquirir esta vista», 10 o más' };
const S = { tal: null, editTal: null, ped: null, com: null, editTip: null, editProv: null, token: '', tab: 'ped', R: null, cli: null, piezas: null, promos: null, clave: '', busy: '', prog: '', err: '', editPromo: null, nuevo: false };
const say = t => { $('aviso').innerHTML = `<div class="toast">${esc(t)}</div>`; clearTimeout(say.t); say.t = setTimeout(() => { $('aviso').innerHTML = ''; }, 3500); };
try { S.token = sessionStorage.getItem('pikazo_admin') || ''; } catch (e) { S.token = ''; }
if (!S.token) location.replace('./');

async function llamar(accion, d, ms = 90000) {
  const ctl = new AbortController(), reloj = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await (await fetch(window.SERVIDOR, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ accion, d: Object.assign({ token: S.token }, d) }) })).json();
    if (r && r.error === 'SESION') { salir(); return null; }
    return r;
  } catch (e) { return { error: e.name === 'AbortError' ? 'El servidor tardó demasiado. Hay que intentar de nuevo.' : 'Sin conexión con el servidor.' }; }
  finally { clearTimeout(reloj); }
}
function salir() { llamar('salir'); try { sessionStorage.removeItem('pikazo_admin'); } catch (e) { /* nada */ } location.replace('./'); }

const fotoChica = (uri, max) => new Promise(ok => {   // para que las fotos quepan de una página a otra
  const i = new Image(); i.onerror = () => ok(''); i.onload = () => { const k = Math.min(1, max / Math.min(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .86)); }; i.src = uri;
});

/* ===== Vistas ===== */
const v = (id, l, val, extra = '') => `<label for="${id}">${l}</label><input id="${id}" value="${esc(val)}" ${extra}>`;
function vClientes() {
  if (!S.R) return '<div class="pn"><p class="m">Cargando…</p></div>';
  if (S.cli || S.nuevo) return vCliente();
  return `<div class="pn"><h2>Clientes</h2><p class="m">Cuenta que sube y guarda: ${esc(S.R.cuenta)}</p>
    ${S.R.clientes.map((c, i) => `<button class="cli" data-abrir="${i}"><span class="dot" style="background:${esc((c.colores.match(/#[0-9a-f]{6}/i) || ['#d9d7e3'])[0])}"></span><span><b>${esc(c.nombre)}</b><small>Usuario: ${esc(c.usuario)} · ${c.piezas} pieza${c.piezas === 1 ? '' : 's'}</small><br>
      ${c.estado !== 'activo' ? '<span class="tag r">Pausado</span>' : ''}${!c.clave ? '<span class="tag r">Sin clave</span>' : ''}${c.carpeta ? '<span class="tag">Carpeta conectada</span>' : ''}${c.pendientes ? `<span class="tag y">${c.pendientes} pedido(s) sin pagar</span>` : ''}</span></button>`).join('')}
    <button class="btn gold" data-nuevo>Agregar cliente</button></div>`;
}
function vCliente() {
  const c = S.cli || { usuario: '', nombre: '', wa: '', bio: '', frase: '', arroba: '', colores: '', estado: 'activo', carpeta: '' };
  const temps = S.R.temporadas.map(t => `<option value="${esc(t.id)}">${esc(t.n)} (hasta ${esc(t.fin)})</option>`).join('');
  return `<div class="pn"><button class="mini" data-volver>← Clientes</button>
   <h2 style="margin-top:12px">${S.nuevo ? 'Cliente nuevo' : esc(c.nombre)}</h2>
   ${v('c-usuario', 'Usuario (en minúsculas, sin espacios)', c.usuario, S.nuevo ? 'autocapitalize="none"' : 'disabled')}
   ${v('c-nombre', 'Nombre del negocio', c.nombre)}${v('c-wa', 'WhatsApp del negocio', c.wa)}${v('c-arroba', 'Usuario en redes (sin @)', c.arroba)}
   ${v('c-bio', 'Descripción del perfil', c.bio)}${v('c-frase', 'Frase', c.frase)}${v('c-colores', 'Colores de su marca (rellenan los espacios vacíos)', c.colores, 'placeholder="#19B5A5, #12304A"')}
   ${v('c-carpeta', 'Carpeta de Drive para sus archivos (enlace)', c.carpeta ? 'https://drive.google.com/drive/folders/' + c.carpeta : '', 'placeholder="Vacío: se usa una carpeta en el Drive de PIKAZO"')}
   <p class="m">Si la carpeta es de otra cuenta, su dueño la comparte como Editor con ${esc(S.R.cuenta)}.</p>
   <label for="c-estado">Estado</label><select id="c-estado"><option value="activo" ${c.estado === 'activo' ? 'selected' : ''}>Activo: puede entrar</option><option value="pausado" ${c.estado !== 'activo' ? 'selected' : ''}>Pausado: no puede entrar</option></select>
   ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}
   <button class="btn" data-guardar ${S.busy ? 'disabled' : ''}>${S.busy === 'guardar' ? 'Guardando…' : 'Guardar datos'}</button>
   ${S.nuevo ? '' : `<button class="btn ghost" data-clave ${S.busy ? 'disabled' : ''}>${c.clave ? 'Darle una clave nueva' : 'Crear su clave'}</button>
   ${S.clave ? `<p class="m">Clave nueva de ${esc(c.usuario)}. Solo se ve ahora: hay que copiarla.</p><div class="clave">${esc(S.clave)}</div>
     <button class="btn gold" data-copiar>Copiar mensaje para el cliente</button>` : ''}
   <button class="btn ghost" data-tarjeta ${S.busy || !S.piezas ? 'disabled' : ''}>${S.busy === 'tarjeta' ? 'Preparando…' : 'Hacer tarjeta con QR'}</button>`}</div>
  ${S.nuevo ? '' : `<div class="pn"><h2>Subir archivos</h2><p class="m">Van a la carpeta del cliente y quedan como piezas de su portafolio.</p>
   <label for="u-tipo">Tipo</label><select id="u-tipo">${Object.entries(TIPO).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select>
   <label for="u-temp">Temporada</label><select id="u-temp"><option value="">Sin temporada (siempre visible)</option>${temps}</select>
   ${v('u-precio', 'Precio propio (vacío = precio normal del tipo)', '', 'inputmode="numeric"')}
   <label for="u-arch">Archivos (imágenes o videos)</label><input id="u-arch" type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm">
   ${S.prog ? `<p class="m">${esc(S.prog)}</p>` : ''}
   <button class="btn gold" data-subir ${S.busy ? 'disabled' : ''}>${S.busy === 'subir' ? 'Subiendo…' : 'Subir'}</button>
   ${c.carpeta ? `<button class="btn ghost" data-leer ${S.busy ? 'disabled' : ''}>Agregar lo que ya está en su carpeta</button>` : ''}</div>
  <div class="pn"><h2>Sus piezas</h2>${vPiezas()}</div>`}`;
}
function vPiezas() {
  if (!S.piezas) return '<p class="m">Cargando piezas…</p>';
  if (!S.piezas.length) return '<p class="m">Todavía no tiene piezas. El portal muestra los espacios con sus colores.</p>';
  const temps = S.R.temporadas;
  return S.piezas.map((p, i) => `<div class="pz">${foto(p.uri) ? `<img class="th" src="${foto(p.uri)}" alt="">` : '<div class="th"></div>'}
   <div><input data-campo="nombre" data-i="${i}" value="${esc(p.n)}" aria-label="Nombre">
    <div class="fila" style="margin-top:6px"><select data-campo="tipo" data-i="${i}" aria-label="Tipo">${Object.entries(TIPO).map(([k, n]) => `<option value="${k}" ${p.t === k ? 'selected' : ''}>${n}</option>`).join('')}</select>
     <select data-campo="temporada" data-i="${i}" aria-label="Temporada"><option value="">Sin temporada</option>${temps.map(t => `<option value="${esc(t.id)}" ${p.temporada === t.id ? 'selected' : ''}>${esc(t.n)}</option>`).join('')}</select></div>
    <div class="fila" style="margin-top:6px"><input data-campo="precio" data-i="${i}" value="${esc(p.precio)}" placeholder="Precio normal" inputmode="numeric" aria-label="Precio propio en quetzales"></div>
    ${p.t === 'video' && !p.vista ? '<p class="m">El cliente no ve este video hasta que tenga su copia con marca de agua.</p>' : ''}
    <div class="acc"><button class="mini ${p.activo === 'si' ? 'on' : ''}" data-disp="${i}">${p.activo === 'si' ? 'Disponible' : 'Agotada'}</button>
     <button class="mini" data-gpz="${i}">Guardar cambios</button>
     ${p.t === 'video' ? `<button class="mini" data-vista="${i}">${p.vista ? 'Cambiar copia con marca' : 'Subir copia con marca'}</button>` : ''}
     <button class="mini dg" data-borrar="${i}">Eliminar</button></div></div></div>`).join('');
}
function vPrecios() {
  if (!S.R) return '<div class="pn"><p class="m">Cargando…</p></div>';
  return `<div class="pn"><h2>Precios del portal</h2><p class="m">Lo que paga el cliente en Mi portafolio. Una pieza con precio propio usa el suyo.</p>
   ${Object.keys(PRECIO_TXT).map(k => v('p-' + k, PRECIO_TXT[k], S.R.config[k] ? S.R.config[k].valor : '', 'inputmode="decimal"')).join('')}
   ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}
   <button class="btn gold" data-precios ${S.busy ? 'disabled' : ''}>${S.busy ? 'Guardando…' : 'Guardar precios'}</button></div>`;
}
function vPromos() {
  if (!S.promos) return '<div class="pn"><p class="m">Cargando…</p></div>';
  const e = S.editPromo;
  if (e) return `<div class="pn"><button class="mini" data-pvolver>← Promos</button><h2 style="margin-top:12px">${e.id ? 'Cambiar promo' : 'Promo nueva'}</h2>
   ${v('m-titulo', 'Nombre', e.t)}${v('m-vigencia', 'Texto de fecha (ej. Hasta el 20 de enero)', e.v)}${v('m-precio', 'Precio (ej. Q399)', e.p)}
   <label for="m-detalle">Qué incluye</label><textarea id="m-detalle">${esc(e.d)}</textarea>
   ${v('m-mensaje', 'Mensaje de WhatsApp al tocar «Apartar»', e.m)}${v('m-fin', 'Se oculta sola después del', e.fin, 'type="date"')}
   <label for="m-activo">Mostrar en la página</label><select id="m-activo"><option value="si" ${e.activo !== false ? 'selected' : ''}>Sí</option><option value="no" ${e.activo === false ? 'selected' : ''}>No, guardarla oculta</option></select>
   ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}
   <button class="btn gold" data-gpromo ${S.busy ? 'disabled' : ''}>${S.busy ? 'Guardando…' : 'Guardar promo'}</button></div>`;
  return `<div class="pn"><h2>Promos de la página</h2><p class="m">Salen en la sección Promociones de pikazo-gt.github.io. Tarda hasta 10 minutos en verse el cambio.</p>
   ${S.promos.map((p, i) => `<div class="cli"><span><b>${esc(p.t)} · ${esc(p.p)}</b><small>${esc(p.v)}${p.fin ? ' · se oculta después del ' + esc(p.fin) : ''}</small><br>${p.activo ? '' : '<span class="tag r">Oculta</span>'}</span></div>
    <div class="acc" style="display:flex;gap:6px;margin-top:6px"><button class="mini" data-epromo="${i}">Cambiar</button><button class="mini dg" data-bpromo="${i}">Eliminar</button></div>`).join('')}
   <button class="btn gold" data-npromo>Agregar promo</button></div>`;
}
function render() {
  $('tabs').innerHTML = [['ped', 'Pedidos'], ['cli', 'Clientes'], ['com', 'Comunidad'], ['tal', 'Talentos'], ['pre', 'Precios'], ['pro', 'Promos'], ['web', 'Cotizar web']].map(([k, n]) => `<button class="tab ${S.tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('');
  $('app').innerHTML = S.tab === 'ped' ? vPedidos() : S.tab === 'cli' ? vClientes() : S.tab === 'com' ? vComunidad() : S.tab === 'tal' ? vTalentos() : S.tab === 'web' ? vWeb() : S.tab === 'pre' ? vPrecios() : vPromos();
}

function vComunidad() {
  if (!S.com) return '<div class="pn"><p class="m">Cargando…</p></div>';
  const ET = { pendiente: '<span class="tag y">Por revisar</span>', aprobado: '<span class="tag">Publicado</span>', rechazado: '<span class="tag r">Rechazado</span>' };
  const EP = { 'por confirmar': '<span class="tag y">Por confirmar</span>', verificado: '<span class="tag">Lo ven los clientes</span>', oculto: '<span class="tag r">Oculto</span>' };
  const sel = (id, ops, v) => `<select id="${id}">${ops.map(o => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  if (S.editTip) return `<div class="pn"><button class="mini" data-comvolver>← Comunidad</button><h2 style="margin-top:12px">${S.editTip.id ? 'Cambiar tip' : 'Tip nuevo'}</h2>
    ${v('t-tema', 'Tema', S.editTip.tema)}<label for="t-texto">Tip</label><textarea id="t-texto">${esc(S.editTip.texto)}</textarea>
    <label for="t-estado">Estado</label>${sel('t-estado', ['pendiente', 'aprobado', 'rechazado'], S.editTip.estado)}
    ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}<button class="btn gold" data-gtip>Guardar tip</button></div>`;
  if (S.editProv) return `<div class="pn"><button class="mini" data-comvolver>← Comunidad</button><h2 style="margin-top:12px">${S.editProv.id ? 'Cambiar proveedor' : 'Proveedor nuevo'}</h2>
    ${v('v-nombre', 'Nombre', S.editProv.nombre)}${v('v-que', 'Qué vende', S.editProv.que)}${v('v-donde', 'Dónde o cómo entrega', S.editProv.donde)}${v('v-contacto', 'Contacto (lo ven los clientes)', S.editProv.contacto)}
    <label for="v-estado">Estado</label>${sel('v-estado', ['por confirmar', 'verificado', 'oculto'], S.editProv.estado)}
    <p class="m">Solo «verificado» lo ven los clientes, dentro de su portafolio.</p>
    ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}<button class="btn gold" data-gprov>Guardar proveedor</button></div>`;
  const pend = S.com.tips.filter(t => t.estado === 'pendiente').length;
  return `<div class="pn"><h2>Tips</h2><p class="m">${pend} por revisar. Los aprobados salen en la página y en el portafolio, sin nombre.</p>
    ${S.com.tips.map((t, i) => `<div class="pz" style="grid-template-columns:1fr"><div><small class="m">${esc(t.tema)} · ${t.de === 'PIKAZO' ? 'escrito por nosotros' : 'propuesto por ' + esc(t.de)}</small> ${ET[t.estado] || ''}<p style="margin-top:4px">${esc(t.texto)}</p>
     <div class="acc">${t.estado !== 'aprobado' ? `<button class="mini on" data-aprobar="${i}">Aprobar</button>` : ''}${t.estado !== 'rechazado' ? `<button class="mini dg" data-rechazar="${i}">Rechazar</button>` : ''}<button class="mini" data-etip="${i}">Cambiar</button></div></div></div>`).join('')}
    <button class="btn gold" data-etip="n">Escribir un tip</button></div>
   <div class="pn"><h2>Proveedores</h2><p class="m">Los de tus notas quedaron por confirmar. Marcá «verificado» solo los que ya revisaste.</p>
    ${S.com.proveedores.map((p, i) => `<div class="cli"><span><b>${esc(p.nombre)}</b><small>${esc(p.que)}${p.donde ? ' · ' + esc(p.donde) : ''}</small><br>${EP[p.estado] || ''}</span></div><div class="acc" style="display:flex;margin-top:6px"><button class="mini" data-eprov="${i}">Cambiar</button></div>`).join('')}
    <button class="btn gold" data-eprov="n">Agregar proveedor</button></div>`;
}
/* Talentos: las fichas que llenan desde talento.html llegan «por revisar»; solo lo aprobado sale en la página */
const LINK_FICHA = 'https://pikazo-gt.github.io/talento.html';
const precioPk = q => { const m = S.talMg || { m: 0.30, iva: 0.12 }; return Math.ceil(Math.round(q * (1 + m.m) * (1 + m.iva) * 100) / 500) * 5; };
const REG = [['invitacion', 'Invitación enviada'], ['interes', 'Le interesa (charla o información)'], ['ficha_enviada', 'Ficha enviada'], ['ficha_respondida', 'Ficha respondida'], ['foto_aprobada', 'Foto aprobada'], ['publicado', 'Perfil publicado']];
function vTalentos() {
  if (!S.tal) return '<div class="pn"><p class="m">Cargando…</p></div>';
  const ET = { pendiente: '<span class="tag y">Por revisar</span>', borrador: '<span class="tag y">Borrador</span>', aprobado: '<span class="tag">Publicado</span>', rechazado: '<span class="tag r">Rechazado</span>' };
  const sel = (id, ops, val0) => `<select id="${id}">${ops.map(o => `<option ${o === val0 ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
  if (S.editTal) { const t = S.editTal; return `<div class="pn"><button class="mini" data-talvolver>← Talentos</button><h2 style="margin-top:12px">${t.id ? esc(t.nombre) : 'Talento nuevo'}</h2>
    ${foto(t.vista) ? `<img src="${foto(t.vista)}" alt="" style="width:120px;height:120px;object-fit:cover;border-radius:50%">` : ''}
    ${(t.fotos || []).length ? `<p class="m">Fotos en Drive: ${t.fotos.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener">${i ? 'trabajo ' + i : 'perfil'}</a>`).join(' · ')}</p>` : ''}
    ${t.id ? `<div class="pn" style="margin:12px 0;padding:12px"><b>Registro del proceso</b>${REG.map(([k, n]) => `<p class="m" style="margin:4px 0">${(t.registro || {})[k] ? '✓' : '○'} ${n}${(t.registro || {})[k] ? ': ' + esc(t.registro[k]) : ''}</p>`).join('')}
      <div class="acc"><button class="mini" data-talinv="${t.registro && t.registro.invitacion ? 'q' : 'si'}">${t.registro && t.registro.invitacion ? 'Quitar invitación' : 'Marcar invitación enviada hoy'}</button><button class="mini on" data-talficha>${t.token ? 'Copiar enlace de su ficha' : 'Crear enlace de su ficha'}</button></div>
      ${t.token ? `<input readonly value="${LINK_FICHA}?f=${esc(t.token)}">` : ''}</div>` : ''}
    ${v('l-nombre', 'Nombre artístico', t.nombre)}${v('l-dedica', 'Título bajo su nombre', t.dedica)}
    <label>Secciones (puede marcar varias)</label><div class="acc" id="l-cats" style="flex-wrap:wrap">${(S.talCats || ['Anfitriones', 'Otro']).map(c => `<label style="display:inline-flex;gap:6px;align-items:center;margin:0 10px 6px 0"><input type="checkbox" value="${esc(c)}" ${String(t.categoria || '').split(',').map(x => x.trim()).indexOf(c) >= 0 ? 'checked' : ''}>${esc(c)}</label>`).join('')}</div>
    ${v('l-ins', 'Insignias (separadas por coma)', t.insignias)}
    <label for="l-prop">Foto que usted le propone ${t.propuesta ? '(ya hay una; subir otra la cambia)' : ''}</label><input id="l-prop" type="file" accept="image/jpeg,image/png,image/webp"><p class="m">En su ficha, el talento elige si la aprueba o sube otra.</p><label for="l-serv">Servicios</label><textarea id="l-serv">${esc(t.servicios)}</textarea><label>Servicios y precios del talento (el cliente ve el precio PIKAZO)</label>
    ${(t.precios && t.precios.length ? t.precios : [{ s: '', q: '', u: '' }]).map((p, i) => `<div style="display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:6px;margin-top:6px"><input id="l-ps-${i}" value="${esc(p.s)}" placeholder="Servicio"><input id="l-pq-${i}" value="${esc(p.q)}" inputmode="numeric" placeholder="Q del talento"><select id="l-pt-${i}"><option value="fijo">Precio fijo</option><option value="hora" ${p.t === 'hora' ? 'selected' : ''}>Por hora</option></select><input id="l-pm-${i}" value="${esc(p.t === 'hora' ? p.min : '')}" inputmode="numeric" placeholder="Mínimo de horas"><input id="l-pu-${i}" value="${esc(p.u)}" placeholder="Detalle" style="grid-column:1/-1"></div><p class="m" style="margin:2px 0 0">${Number(p.q) > 0 ? 'Cliente ve: desde Q' + precioPk(Number(p.q)) + (p.t === 'hora' ? ' por hora' : '') : ''}</p>`).join('')}
    <button class="mini" data-talmasp>+ Servicio</button>
    ${v('l-seg', 'Seguidores en redes (solo si es influencer; ej. 2.8 mil)', t.seguidores)}${v('l-mest', 'Estatura (privado, no sale en la página)', (t.medidas || {}).estatura)}${v('l-mropa', 'Talla de ropa (privado)', (t.medidas || {}).ropa)}${v('l-mzap', 'Talla de zapato (privado)', (t.medidas || {}).zapato)}${v('l-zona', 'Zona', t.zona)}${v('l-redes', 'Redes (enlaces)', t.redes)}${v('l-wa', 'WhatsApp (8 dígitos)', t.whatsapp)}
    ${v('l-furl', 'Foto de perfil desde un enlace (si no subió una)', t.foto_url)}${v('l-fsurl', 'Fotos de trabajos desde enlaces (hasta 3, separadas por espacio)', t.fotos_url)}
    <label for="l-nota">Nota (solo la ve usted)</label><textarea id="l-nota">${esc(t.nota)}</textarea>
    <label for="l-estado">Estado</label>${sel('l-estado', ['pendiente', 'borrador', 'aprobado', 'rechazado'], t.estado)}
    <p class="m">Al aprobar, sus fotos quedan visibles en la página. Si después lo rechaza, vuelven a ser privadas.</p>
    ${S.err ? `<div class="msgbox" role="alert">${esc(S.err)}</div>` : ''}<button class="btn gold" data-gtal ${S.busy === 'tal' ? 'disabled' : ''}>${S.busy === 'tal' ? 'Guardando…' : 'Guardar'}</button></div>`; }
  const pend = S.tal.filter(t => t.estado === 'pendiente' || t.estado === 'borrador').length;
  return `<div class="pn"><h2>Ficha para sus talentos</h2><p class="m">Mándeles este enlace. Lo que llenen le llega aquí y no se publica hasta que lo apruebe.</p>
    <input readonly value="${LINK_FICHA}"><button class="mini" data-talcopiar>Copiar enlace</button></div>
   <div class="pn"><h2>Precio PIKAZO</h2><p class="m">Precio que ve el cliente = precio del talento + margen PIKAZO + impuesto de la factura. <b>Provisional</b> hasta que lo decidás.</p>
    <label for="mg-m">Margen PIKAZO (0.30 = 30 %)</label><input id="mg-m" value="${esc((S.talMg || {}).m)}" inputmode="decimal"><label for="mg-i">Impuesto de la factura (0.12 = 12 %)</label><input id="mg-i" value="${esc((S.talMg || {}).iva)}" inputmode="decimal">
    <button class="mini on" data-talmg>Guardar</button></div>
   <div class="pn"><h2>Talentos</h2><p class="m">${pend} por revisar. Cada aprobado tiene su perfil para compartir.</p>
    ${S.tal.map((t, i) => `<div class="pz" style="grid-template-columns:${foto(t.vista) ? '64px ' : ''}1fr">${foto(t.vista) ? `<img src="${foto(t.vista)}" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:50%">` : ''}<div><b>${esc(t.nombre)}</b> ${ET[t.estado] || ''}<br><small class="m">${esc(t.dedica)}${t.categoria ? ' · ' + esc(t.categoria) : ''} · ${REG.filter(([k]) => (t.registro || {})[k]).length} de 5 pasos</small>
     <div class="acc">${t.estado !== 'aprobado' ? `<button class="mini on" data-talaprobar="${i}">Aprobar</button>` : `<a class="mini" href="${LINK_FICHA}?t=${encodeURIComponent(t.slug)}" target="_blank" rel="noopener">Ver perfil</a>`}${t.estado !== 'rechazado' ? `<button class="mini dg" data-talrechazar="${i}">Rechazar</button>` : ''}<button class="mini" data-etal="${i}">Revisar</button></div></div></div>`).join('') || '<p class="m">Todavía no hay fichas.</p>'}
    <button class="btn gold" data-etal="n">Agregar un talento</button></div>`;
}
async function cargarTal() { const r = await llamar('a_talentos', {}); if (r && !r.error) { S.tal = r.talentos; S.talCats = r.categorias; S.talMg = r.margen; if (S.editTal && S.editTal.id) S.editTal = Object.assign({}, S.tal.find(x => x.id === S.editTal.id) || S.editTal); } else if (r) say(r.error); if (S.tab === 'tal') render(); }
async function subirFotoTal(f) {   // la foto que PIKAZO le propone al talento (va a la carpeta «Talentos»)
  const ini = await llamar('t_subir_ini', { nombre: f.name, mime: f.type, tam: f.size }); if (!ini || ini.error) throw new Error(ini ? ini.error : 'Sin conexión.');
  for (let n = 0; n * ini.parte < f.size; n++) { const r = await llamar('t_subir_parte', { sid: ini.sid, n, b64: b64(new Uint8Array(await f.slice(n * ini.parte, Math.min(f.size, (n + 1) * ini.parte)).arrayBuffer())) }); if (!r || r.error) throw new Error(r ? r.error : 'Sin conexión.'); if (r.archivo) return r.archivo; }
  throw new Error('No se pudo subir la foto.');
}
async function guardarTal(t) {
  S.busy = 'tal'; S.err = ''; render(); const r = await llamar('a_talento', { talento: t }, 120000); S.busy = '';
  if (r && r.ok) { say(r.sinFoto ? 'Guardado, pero no se pudo traer la foto del enlace.' : 'Talento guardado.'); if (!t.foto_propuesta) S.editTal = null; cargarTal(); } else if (r) { S.err = r.error; render(); }
}

/* Cotizar página web: la base y cada función con su ícono y precio, tal como las ve el cliente en «Cotizar» */
const ICONOS_WEB = ['catalogo', 'galeria', 'carrito', 'tarjeta', 'panel', 'promo', 'citas', 'form', 'usuario', 'aviso', 'codigo', 'idioma', 'foco'];
function vWeb() {
  if (!S.web) return '<div class="pn"><p class="m">Cargando…</p></div>';
  const fila = (f, i) => `<div class="pz" style="grid-template-columns:1fr"><div>
    <label for="w-n-${i}">Función</label><input id="w-n-${i}" value="${esc(f.nombre)}" maxlength="80">
    <label for="w-d-${i}">Explicación corta (opcional)</label><input id="w-d-${i}" value="${esc(f.detalle)}" maxlength="160">
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="w-p-${i}">Precio (Q)</label><input id="w-p-${i}" inputmode="decimal" value="${esc(f.precio)}"></div>
    <div><label for="w-i-${i}">Ícono</label><select id="w-i-${i}">${ICONOS_WEB.map(k => `<option ${k === f.icono ? 'selected' : ''}>${k}</option>`).join('')}</select></div></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="w-a-${i}" ${f.activo ? 'checked' : ''} style="width:auto"> Se ve en Cotizar</label>
    <button class="mini" style="margin-top:8px" data-gweb="${i}">Guardar</button></div></div>`;
  return `<div class="pn"><h2>Cotizar página web</h2><p class="m">Esto es lo que ve el cliente al tocar Cotizar > Página web. Marca varias funciones y se le suma el total. Tarda hasta 10 minutos en verse el cambio.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="w-base">Página sencilla (Q)</label><input id="w-base" inputmode="decimal" value="${esc(S.web.base)}"></div>
    <div><label for="w-mes">Al mes (Q)</label><input id="w-mes" inputmode="decimal" value="${esc(S.web.mes)}"></div></div>
    <button class="mini" style="margin-top:8px" data-gbase>Guardar base</button></div>
   <div class="pn"><h2>Funciones</h2>${S.web.funciones.map(fila).join('')}${S.web.nueva ? fila(S.web.nueva, 'n') : '<button class="btn gold" data-nweb>Agregar función</button>'}</div>`;
}
async function cargarWeb() { const r = await llamar('a_web', {}); if (r && !r.error) S.web = r; else if (r) say(r.error); if (S.tab === 'web') render(); }
async function guardarWeb(d) { const r = await llamar('a_web_guardar', d); if (r && r.ok) { say('Guardado. El cliente lo ve en Cotizar.'); cargarWeb(); } else if (r) say(r.error); }
async function cargarCom() { const r = await llamar('a_comunidad', {}); if (r && !r.error) S.com = r; else if (r) say(r.error); render(); }
async function guardarTip(tip) { const r = await llamar('a_tip', { tip }); if (r && r.ok) { say('Tip guardado.'); S.editTip = null; cargarCom(); } else if (r) { S.err = r.error; render(); } }

const PASOS_PED = [['revisado', 'Revisado'], ['cotizado', 'Cotización enviada'], ['aprobado', 'Aprobó el cliente'], ['en_proceso', 'En proceso'], ['listo', 'Listo'], ['entregado', 'Entregado']];
function vPedidos() {
  if (!S.ped) return '<div class="pn"><p class="m">Cargando pedidos…</p></div>';
  if (!S.ped.length) return '<div class="pn"><h2>Pedidos</h2><p class="m">Todavía no hay pedidos. Aquí caen los que hagan los clientes desde «Mis pedidos».</p></div>';
  return `<div class="pn"><h2>Pedidos</h2><p class="m">Marcá cada paso: el cliente ve el estado al instante y le llega el aviso. Los entregados o que no se pueden hacer se borran solos a los 60 días; los de la página que nunca revisaste, a los 30.</p></div>` + S.ped.map((p, i) => `<div class="pn">
   <small class="m">${esc(p.id)} · ${esc(p.fecha)} · ${esc(p.nombre)}</small><h3 style="margin-top:4px">${esc(p.tipo)}</h3><p>${esc(p.detalle)}</p>
   ${p.archivo ? `<p><a href="${esc(p.archivo)}" target="_blank" rel="noopener">Ver la foto o el video en Drive</a></p>` : ''}
   ${p.tel ? `<p><a href="https://wa.me/502${esc(p.tel)}?text=${encodeURIComponent('Hola, le escribimos de PIKAZO por su pedido ' + p.id + '.')}" target="_blank" rel="noopener">Escribirle por WhatsApp (${esc(p.tel)})</a></p>` : ''}
   <p class="m">${p.tel ? 'Pedido desde la página (sin cuenta).' : 'El cliente ve:'} <b>${esc(p.estado)}</b></p>
   <div class="acc"><button class="mini ${p.se_puede === 'si' ? 'on' : ''}" data-puede="${i}|si">Se puede</button><button class="mini dg ${p.se_puede === 'no' ? 'on' : ''}" data-puede="${i}|no">No se puede</button></div>
   <div class="acc">${PASOS_PED.map(([k, n]) => `<button class="mini ${p[k] ? 'on' : ''}" data-marca="${i}|${k}">${p[k] ? '✓ ' : ''}${n}</button>`).join('')}</div>
   <div class="fila" style="margin-top:8px"><input id="pp-${i}" value="${esc(p.precio)}" placeholder="Precio (Q)" inputmode="numeric" aria-label="Precio"><input id="pn-${i}" value="${esc(p.nota)}" placeholder="Nota para el cliente" aria-label="Nota"></div>
   <button class="mini" style="margin-top:8px" data-gped="${i}">Guardar precio y nota</button></div>`).join('');
}
async function cargarPed() { const r = await llamar('a_pedidos', {}); if (r && !r.error) S.ped = r.pedidos; else if (r) say(r.error); if (S.tab === 'ped') render(); }
async function guardarPed(p, cambios) { const r = await llamar('a_pedido', { id: p.id, cambios }); if (r && r.ok) { say('Ahora el cliente ve: ' + r.estado); cargarPed(); } else if (r) say(r.error); }

/* ===== Datos ===== */
async function cargar() { const r = await llamar('a_resumen', {}); if (!r) return; if (r.error) return say(r.error); S.R = r; if (S.cli) S.cli = r.clientes.find(c => c.usuario === S.cli.usuario) || null; render(); }
async function cargarPiezas() { S.piezas = null; render(); const r = await llamar('a_piezas', { usuario: S.cli.usuario }); if (r && !r.error) S.piezas = r.piezas; else if (r) say(r.error); render(); }
async function cargarPromos() { const r = await llamar('a_promos', {}); if (r && !r.error) S.promos = r.promos; else if (r) say(r.error); render(); }
const val = id => ($(id) ? $(id).value.trim() : '');

/* Subida por partes: el servidor abre la subida en Drive y aquí se le mandan pedazos de 4 MB */
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
async function subirArchivo(f, avance) {
  const ini = await llamar('a_subir_ini', { usuario: S.cli.usuario, nombre: f.name, mime: f.type, tam: f.size });
  if (!ini || ini.error) throw new Error(ini ? ini.error : 'Sin sesión.');
  const partes = Math.ceil(f.size / ini.parte); let archivo = '';
  for (let n = 0; n < partes; n++) {
    const pedazo = new Uint8Array(await f.slice(n * ini.parte, Math.min(f.size, (n + 1) * ini.parte)).arrayBuffer());
    let r = null;
    for (let intento = 0; intento < 3 && (!r || r.error); intento++) r = await llamar('a_subir_parte', { sid: ini.sid, n, b64: b64(pedazo) }, 180000);
    if (!r || r.error) throw new Error(r ? r.error : 'Sin sesión.');
    if (r.archivo) archivo = r.archivo;
    avance(Math.round((n + 1) / partes * 100));
  }
  if (!archivo) throw new Error('Drive no confirmó el archivo.');
  return { archivo, carpeta: ini.carpeta };
}
async function subir() {
  const fs = [...($('u-arch').files || [])], tipo = val('u-tipo'), temporada = val('u-temp'), precio = val('u-precio');
  if (!fs.length) return say('Falta elegir los archivos.');
  if (tipo === 'perfil' && fs.length > 1) return say('La foto de perfil va de una en una.');
  S.busy = 'subir'; let hechos = 0;
  for (const f of fs) {
    try {
      const up = await subirArchivo(f, p => { S.prog = `Subiendo ${f.name}: ${p} %`; render(); });
      const r = await llamar('a_registrar', { usuario: S.cli.usuario, tipo, temporada, precio, archivo: up.archivo, nombre: f.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 80) });
      if (!r || r.error) throw new Error(r ? r.error : 'Sin sesión.');
      hechos++; if (r.aviso) say(r.aviso);
    } catch (e) { S.busy = ''; S.prog = `No se subió ${f.name}: ${e.message}`; render(); cargarPiezas(); return; }
  }
  S.busy = ''; S.prog = `Listo: ${hechos} archivo(s) en su carpeta.`; await cargar(); cargarPiezas();
}
function elegirArchivo(accept) { return new Promise(ok => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => ok(i.files[0] || null); i.click(); }); }

/* ===== Toques ===== */
const ACC = {
  tab(k) { S.tab = k; S.err = ''; S.editPromo = null; S.editTip = null; S.editProv = null; S.editTal = null; render(); if (k === 'pro' && !S.promos) cargarPromos(); if (k === 'com' && !S.com) cargarCom(); if (k === 'ped') cargarPed(); if (k === 'web') cargarWeb(); if (k === 'tal') cargarTal(); },
  gweb(i) { const f = i === 'n' ? S.web.nueva : S.web.funciones[+i];
    guardarWeb({ f: { id: f.id || '', nombre: val('w-n-' + i), detalle: val('w-d-' + i), precio: Number(val('w-p-' + i).replace(',', '.')), icono: val('w-i-' + i), activo: $('w-a-' + i).checked } }); if (i === 'n') S.web.nueva = null; },
  gbase() { guardarWeb({ base: Number(val('w-base').replace(',', '.')), mes: Number(val('w-mes').replace(',', '.')) }); },
  nweb() { S.web.nueva = { id: '', nombre: '', detalle: '', precio: 0, icono: 'foco', activo: true }; render(); },
  async marca(v) { const [i, k] = v.split('|'), p = S.ped[+i]; await guardarPed(p, { [k]: !p[k] }); },
  async puede(v) { const [i, x] = v.split('|'), p = S.ped[+i]; await guardarPed(p, { se_puede: p.se_puede === x ? '' : x }); },
  async gped(i) { const p = S.ped[+i]; await guardarPed(p, { precio: val('pp-' + i), nota: val('pn-' + i) }); },
  async aprobar(i) { await guardarTip(Object.assign({}, S.com.tips[+i], { estado: 'aprobado' })); },
  async rechazar(i) { await guardarTip(Object.assign({}, S.com.tips[+i], { estado: 'rechazado' })); },
  etip(i) { S.editTip = i === 'n' ? { tema: '', texto: '', estado: 'pendiente' } : Object.assign({}, S.com.tips[+i]); S.err = ''; render(); },
  async gtip() { await guardarTip(Object.assign({}, S.editTip, { tema: val('t-tema'), texto: val('t-texto'), estado: val('t-estado') })); },
  eprov(i) { S.editProv = i === 'n' ? { nombre: '', que: '', donde: '', contacto: '', estado: 'por confirmar' } : Object.assign({}, S.com.proveedores[+i]); S.err = ''; render(); },
  async gprov() {
    const prov = Object.assign({}, S.editProv, { nombre: val('v-nombre'), que: val('v-que'), donde: val('v-donde'), contacto: val('v-contacto'), estado: val('v-estado') });
    const r = await llamar('a_proveedor', { prov }); if (r && r.ok) { say('Proveedor guardado.'); S.editProv = null; cargarCom(); } else if (r) { S.err = r.error; render(); }
  },
  etal(i) { S.editTal = i === 'n' ? { nombre: '', dedica: '', servicios: '', zona: '', redes: '', whatsapp: '', nota: '', estado: 'borrador', foto_url: '', fotos_url: '' } : Object.assign({}, S.tal[+i]); S.err = ''; scrollTo(0, 0); render(); },
  talvolver() { S.editTal = null; S.talNueva = false; S.err = ''; render(); },
  async talaprobar(i) { await guardarTal(Object.assign({}, S.tal[+i], { estado: 'aprobado' })); },
  async talrechazar(i) { await guardarTal(Object.assign({}, S.tal[+i], { estado: 'rechazado' })); },
  talmasp() { const ps = [...document.querySelectorAll('[id^=l-ps-]')].map(e => { const i = e.id.slice(5); return { s: val('l-ps-' + i), q: val('l-pq-' + i), t: val('l-pt-' + i), min: val('l-pm-' + i), u: val('l-pu-' + i) }; }); ps.push({ s: '', q: '', u: '', t: 'fijo' }); S.editTal = Object.assign({}, S.editTal, { precios: ps, nombre: val('l-nombre'), dedica: val('l-dedica'), servicios: val('l-serv') }); render(); },
  async talmg() { const r = await llamar('a_tal_margen', { m: Number(val('mg-m').replace(',', '.')), iva: Number(val('mg-i').replace(',', '.')) }); if (r && r.ok) { S.talMg = r.margen; say('Margen guardado. Los precios de la página se actualizan solos.'); render(); } else if (r) say(r.error); },
  async talinv(x) { const r = await llamar('a_talento_paso', { id: S.editTal.id, paso: 'invitacion', quitar: x === 'q' }); if (r && r.ok) { say('Registro actualizado.'); cargarTal(); } else if (r) say(r.error); },
  async talficha() { const r = await llamar('a_talento_paso', { id: S.editTal.id, paso: 'ficha' }); if (!r || !r.token) { if (r) say(r.error); return; }
    const u = LINK_FICHA + '?f=' + r.token; try { await navigator.clipboard.writeText(u); say('Enlace de su ficha copiado. Quedó como «ficha enviada».'); } catch (e) { say('Enlace creado: cópielo del cuadro.'); } cargarTal(); },
  async gtal() {
    const fp = $('l-prop') && $('l-prop').files[0]; let foto_propuesta = '';
    if (fp) { try { S.busy = 'tal'; render(); foto_propuesta = await subirFotoTal(fp); } catch (e) { S.busy = ''; S.err = e.message; return render(); } }
    await guardarTal(Object.assign({}, S.editTal, { foto_propuesta, categoria: [...document.querySelectorAll('#l-cats input:checked')].map(c => c.value), insignias: val('l-ins'), nombre: val('l-nombre'), dedica: val('l-dedica'), servicios: val('l-serv'), seguidores: val('l-seg'), medidas: { estatura: val('l-mest'), ropa: val('l-mropa'), zapato: val('l-mzap') }, precios: [...document.querySelectorAll('[id^=l-ps-]')].map(e => { const i = e.id.slice(5); return { s: val('l-ps-' + i), q: Number(val('l-pq-' + i).replace(/[^\d]/g, '')), t: val('l-pt-' + i), min: Number(val('l-pm-' + i)) || 1, u: val('l-pu-' + i) }; }).filter(x => x.s && x.q > 0), zona: val('l-zona'), redes: val('l-redes'), whatsapp: val('l-wa'), foto_url: val('l-furl'), fotos_url: val('l-fsurl'), nota: val('l-nota'), estado: val('l-estado') })); },
  async talcopiar() { try { await navigator.clipboard.writeText(LINK_FICHA); say('Enlace copiado.'); } catch (e) { say('Mantenga presionado el enlace para copiarlo.'); } },
  comvolver() { S.editTip = null; S.editProv = null; S.err = ''; render(); },
  abrir(i) { S.cli = S.R.clientes[+i]; S.nuevo = false; S.clave = ''; S.prog = ''; S.err = ''; scrollTo(0, 0); render(); cargarPiezas(); },
  nuevo() { S.cli = null; S.nuevo = true; S.err = ''; render(); },
  volver() { S.cli = null; S.nuevo = false; S.clave = ''; S.err = ''; S.piezas = null; render(); },
  async guardar() {
    const d = { usuario: S.nuevo ? val('c-usuario').toLowerCase() : S.cli.usuario, nombre: val('c-nombre'), wa: val('c-wa'), arroba: val('c-arroba'), bio: val('c-bio'), frase: val('c-frase'), colores: val('c-colores'), estado: val('c-estado'), carpeta: val('c-carpeta'), quitarCarpeta: !val('c-carpeta') };
    S.busy = 'guardar'; S.err = ''; render(); const r = await llamar('a_cliente', d); S.busy = '';
    if (!r) return; if (r.error) { S.err = r.error; return render(); }
    say('Guardado.'); const u = d.usuario; S.nuevo = false; await cargar(); S.cli = S.R.clientes.find(c => c.usuario === u) || null; render(); if (S.cli) cargarPiezas();
  },
  async clave() {
    if (S.cli.clave && !confirm('La clave anterior deja de servir. ¿Seguir?')) return;
    S.busy = 'clave'; render(); const r = await llamar('a_clave', { usuario: S.cli.usuario }); S.busy = '';
    if (r && r.clave) { S.clave = r.clave; S.cli.clave = true; } else if (r) say(r.error); render();
  },
  async copiar() {
    const t = `Hola, ¿qué tal? Soy de PIKAZO. Sus publicaciones ya están en Mi portafolio: https://pikazo-gt.github.io/portal/\nUsuario: ${S.cli.usuario}\nClave: ${S.clave}`;
    try { await navigator.clipboard.writeText(t); say('Mensaje copiado.'); } catch (e) { say('No se pudo copiar: la clave está arriba.'); }
  },
  async tarjeta() {   // lleva nombre, usuario, fotos chicas y la clave (si se acaba de crear) a la página de la tarjeta; la clave se borra de ahí al abrirla
    const c = S.cli, n = { perfil: 0, imagen: 0, portada: 0 }, tope = { perfil: 1, imagen: 12, portada: 4 }; S.busy = 'tarjeta'; render();
    const piezas = []; for (const p of S.piezas) if (p.activo === 'si') { const usa = p.t in tope && foto(p.uri) && n[p.t] < tope[p.t]; if (usa) n[p.t]++; piezas.push({ t: p.t, n: p.n, corto: p.corto || '', uri: usa ? await fotoChica(p.uri, p.t === 'imagen' ? 420 : 240) : '' }); }
    S.busy = '';
    try { sessionStorage.setItem('pikazo_tarjeta', JSON.stringify({ nombre: c.nombre, usuario: c.usuario, clave: S.clave || '', bio: c.bio, colores: c.colores.match(/#[0-9a-f]{6}/gi) || [], piezas })); location.assign('tarjeta.html'); }
    catch (e) { say('No se pudo preparar la tarjeta en este navegador.'); render(); }
  },
  subir,
  async leer() { S.busy = 'leer'; render(); const r = await llamar('a_leer_carpeta', { usuario: S.cli.usuario }); S.busy = ''; say(r ? r.error || `${r.nuevas} pieza(s) nuevas desde «${r.carpeta}».` : ''); await cargar(); cargarPiezas(); },
  async disp(i) { const p = S.piezas[+i], a = p.activo === 'si' ? 'no' : 'si'; const r = await llamar('a_pieza', { id: p.id, cambios: { activo: a } }); if (r && r.ok) { p.activo = a; render(); } else if (r) say(r.error); },
  async gpz(i) {
    const p = S.piezas[+i], q = k => document.querySelector(`[data-campo="${k}"][data-i="${i}"]`).value.trim();
    const r = await llamar('a_pieza', { id: p.id, cambios: { nombre: q('nombre'), tipo: q('tipo'), temporada: q('temporada'), precio: q('precio') } });
    if (r && r.ok) { say('Pieza guardada.'); cargarPiezas(); } else if (r) say(r.error);
  },
  async vista(i) {
    const p = S.piezas[+i], f = await elegirArchivo('video/mp4'); if (!f) return;
    try { S.busy = 'subir'; const up = await subirArchivo(f, n => { S.prog = `Subiendo la copia: ${n} %`; render(); }); const r = await llamar('a_pieza', { id: p.id, cambios: { vista: up.archivo } }); if (!r || r.error) throw new Error(r ? r.error : ''); say('Copia con marca de agua lista.'); }
    catch (e) { say('No se subió la copia: ' + e.message); }
    S.busy = ''; S.prog = ''; cargarPiezas();
  },
  async borrar(i) {
    const p = S.piezas[+i]; if (!confirm(`¿Eliminar «${p.n}» del portafolio? El archivo sigue en Drive y lo que ya compraron se puede descargar.`)) return;
    const r = await llamar('a_borrar', { id: p.id }); if (r && r.ok) { say('Eliminada del portafolio.'); await cargar(); cargarPiezas(); } else if (r) say(r.error);
  },
  async precios() {
    const valores = {}; Object.keys(PRECIO_TXT).forEach(k => { const x = val('p-' + k); if (x !== '') valores[k] = Number(x.replace(',', '.')); });
    S.busy = 'precios'; S.err = ''; render(); const r = await llamar('a_precios', { valores }); S.busy = '';
    if (r && r.ok) { say('Precios guardados.'); cargar(); } else if (r) { S.err = r.error; render(); }
  },
  npromo() { S.editPromo = { t: '', v: '', p: '', d: '', m: '', fin: '', activo: true }; S.err = ''; render(); },
  epromo(i) { S.editPromo = Object.assign({}, S.promos[+i]); S.err = ''; render(); },
  pvolver() { S.editPromo = null; render(); },
  async gpromo() {
    const promo = { id: S.editPromo.id || '', titulo: val('m-titulo'), vigencia: val('m-vigencia'), precio: val('m-precio'), detalle: val('m-detalle'), mensaje: val('m-mensaje'), fin: val('m-fin'), activo: val('m-activo') !== 'no' };
    S.busy = 'promo'; S.err = ''; render(); const r = await llamar('a_promo', { promo }); S.busy = '';
    if (r && r.ok) { say('Promo guardada.'); S.editPromo = null; cargarPromos(); } else if (r) { S.err = r.error; render(); }
  },
  async bpromo(i) { const p = S.promos[+i]; if (!confirm(`¿Eliminar la promo «${p.t}»?`)) return; const r = await llamar('a_promo_borrar', { id: p.id }); if (r && r.ok) { say('Promo eliminada.'); cargarPromos(); } else if (r) say(r.error); }
};
document.addEventListener('click', e => {
  const t = e.target.closest(Object.keys(ACC).map(k => `[data-${k}]`).join(',')); if (!t || t.disabled) return;
  const k = Object.keys(t.dataset).find(x => Object.prototype.hasOwnProperty.call(ACC, x)); ACC[k](t.dataset[k]);
});
$('salir').onclick = salir;
render(); cargar(); cargarPed();
