'use strict';
/* Panel de PIKAZO: clientes, claves, piezas, precios, promos y subidas a la carpeta del cliente.
   Todo lo decide el servidor (Apps Script) con la sesión de PIKAZO; aquí solo se muestra y se manda. */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const foto = u => /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
const TIPO = { perfil: 'Foto de perfil', imagen: 'Imagen', historia: 'Historia', video: 'Video', portada: 'Portada destacada' };
const PRECIO_TXT = { precio_perfil: 'Foto de perfil (Q)', precio_imagen: 'Imagen (Q)', precio_historia: 'Historia (Q)', precio_video: 'Video (Q)', precio_portada: 'Portada destacada (Q)',
  pack1: 'Pack 1: 1 video + 3 imágenes (Q)', pack_historias: 'Pack Historias: 5 historias (Q)', desc_superpack: 'Descuento del Superpack (0.30 = 30 %)',
  desc_vista_3: 'Descuento «Adquirir esta vista», 3 a 5 piezas', desc_vista_6: 'Descuento «Adquirir esta vista», 6 a 9 piezas', desc_vista_10: 'Descuento «Adquirir esta vista», 10 o más' };
const S = { token: '', tab: 'cli', R: null, cli: null, piezas: null, promos: null, clave: '', busy: '', prog: '', err: '', editPromo: null, nuevo: false };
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
     <button class="btn gold" data-copiar>Copiar mensaje para el cliente</button>` : ''}`}</div>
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
  $('tabs').innerHTML = [['cli', 'Clientes'], ['pre', 'Precios'], ['pro', 'Promos']].map(([k, n]) => `<button class="tab ${S.tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('');
  $('app').innerHTML = S.tab === 'cli' ? vClientes() : S.tab === 'pre' ? vPrecios() : vPromos();
}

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
  tab(k) { S.tab = k; S.err = ''; S.editPromo = null; render(); if (k === 'pro' && !S.promos) cargarPromos(); },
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
render(); cargar();
