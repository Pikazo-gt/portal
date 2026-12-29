'use strict';
/* Arma el QR con usuario y clave, la tarjeta y el sobre. Todo pasa en este dispositivo: no llama al servidor ni guarda la clave.
   Llega desde el panel (botón «Hacer tarjeta con QR») con los datos del cliente, o se escribe a mano. */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const foto = u => /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(u || '') ? u : '';
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const PORTAL = 'https://pikazo-gt.github.io/portal/';
let D = { nombre: '', usuario: '', clave: '', bio: '', wa: '', colores: ['#D9D5E8'], piezas: [] };
try { const x = JSON.parse(sessionStorage.getItem('pikazo_tarjeta') || 'null'); sessionStorage.removeItem('pikazo_tarjeta'); if (x) D = Object.assign(D, x); } catch (e) { /* se escribe a mano */ }
const de = (...t) => D.piezas.filter(p => t.includes(p.t) && foto(p.uri));

/* Lo que lleva el QR va después de «#»: esa parte nunca viaja al servidor ni queda en registros de internet */
const enlace = () => { let b = ''; new TextEncoder().encode(D.usuario + '\n' + D.clave).forEach(x => { b += String.fromCharCode(x); }); return PORTAL + '#e=' + btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const listo = () => !!(D.nombre && /^[a-z0-9._-]{2,40}$/.test(D.usuario) && D.clave.length >= 4);
function codigo(t) { const q = qrcode(0, 'M'); q.addData(t, 'Byte'); q.make(); return q; }
function qrSvg(t) {
  const q = codigo(t), n = q.getModuleCount(); let p = '';
  for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) if (q.isDark(f, c)) { let k = c; while (k < n && q.isDark(f, k)) k++; p += `M${c} ${f}h${k - c}v1h${c - k}z`; c = k; }
  return `<svg viewBox="0 0 ${n} ${n}" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="Código QR"><path d="${p}" fill="#201452"/></svg>`;
}

/* ===== Piezas del dibujo (la línea de las animaciones: color pleno, manchas suaves, confeti, palabra resaltada y cuarto de círculo) ===== */
const mancha = (x, y, w, h, c, r) => `<i class="a" style="left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm;background:${c};border-radius:${r}"></i>`;
const cuarto = (r, c) => `<i class="a" style="right:-${r}mm;bottom:-${r}mm;width:${2 * r}mm;height:${2 * r}mm;border-radius:50%;background:${c}"></i>`;
const F = { circ: 'M5 0a5 5 0 1 0 .01 0z', tri: 'M5 0L10 9H0z', medio: 'M0 5a5 5 0 0 1 10 0z', pil: 'M2 3h6a2 2 0 0 1 0 4H2a2 2 0 0 1 0-4z' };
const conf = (f, x, y, s, c, g = 0) => `<svg class="a" viewBox="0 0 10 10" style="left:${x}mm;top:${y}mm;width:${s}mm;height:${s}mm;transform:rotate(${g}deg)"><path d="${F[f]}" fill="${c}"/></svg>`;
const tam = (t, max, min, lim) => Math.max(min, Math.min(max, max * lim / Math.max(lim, t.length)));   // nombres largos: letra más chica
const cuenta = (n, uno, varios) => n ? n + ' ' + (n === 1 ? uno : varios) : '';

function telefono(x, y, w, h) {
  const im = de('imagen'), ds = de('portada').slice(0, 4), pf = de('perfil')[0], col = D.colores.length ? D.colores : ['#D9D5E8'];
  const celdas = Array.from({ length: 12 }, (_, i) => im[i] ? `<img src="${foto(im[i].uri)}" alt="">` : `<i style="background:${esc(col[i % col.length])}"></i>`).join('');
  return `<div class="tel" style="left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm"><div class="in">
   <div style="display:flex;align-items:center;gap:3mm;padding:0 3mm"><div class="av">${pf ? `<img src="${foto(pf.uri)}" alt="">` : `<i style="background:${esc(col[0])}"></i>`}</div>
    ${im.length ? `<div style="display:flex;flex:1;justify-content:space-around;text-align:center"><span><b style="font-size:7pt">${im.length}</b><br>publicaciones</span>${D.piezas.some(p => p.t === 'video') ? `<span><b style="font-size:7pt">${D.piezas.filter(p => p.t === 'video').length}</b><br>videos</span>` : ''}</div>` : ''}</div>
   <div style="padding:1.6mm 3mm 0"><b>${esc(D.nombre)}</b><br>${esc(D.bio)}</div>
   ${ds.length ? `<div class="ds">${ds.map(p => `<div><img src="${foto(p.uri)}" alt="">${esc(p.corto || p.n)}</div>`).join('')}</div>` : ''}
   <div class="gr">${celdas}</div></div></div>`;
}
function frente() {
  const im = de('imagen'), n = D.piezas.filter(p => p.t === 'imagen').length, v = D.piezas.filter(p => p.t === 'video').length;
  const lista = [cuenta(n, 'publicación', 'publicaciones'), cuenta(v, 'video', 'videos')].filter(Boolean).join(' y ');
  const p = (i, x, y, g) => im[i] ? `<div class="post" style="left:${x}mm;top:${y}mm;width:25mm;height:31.2mm;transform:rotate(${g}deg)"><img src="${foto(im[i].uri)}" alt=""></div>` : '';
  return `<div class="cara" style="left:103mm;background:#FFD302">
   ${mancha(56, -22, 66, 58, '#FFE35C', '42% 58% 63% 37%/45% 41% 59% 55%')}${mancha(-26, 92, 52, 60, '#F3C500', '55% 45% 33% 67%/61% 35% 65% 39%')}
   <i class="a" style="left:27mm;top:76mm;width:62mm;height:92mm;background:#201452;border-radius:0 24mm 0 24mm"></i>
   ${cuarto(27, '#D10073')}
   <img class="a" src="img/logo.svg" alt="PIKAZO" style="left:9mm;top:11mm;height:19mm">
   ${conf('circ', 74, 14, 5.4, '#D10073')}${conf('tri', 85, 21, 6, '#5B3FD3', 18)}${conf('pil', 62, 21, 7.4, '#201452', 28)}${conf('medio', 86, 41, 6, '#201452', -22)}
   <span class="a pil" style="left:9mm;top:35mm;background:#201452;color:#fff;font-size:${tam(D.nombre, 9.6, 7.4, 26)}pt;padding:1.3mm 3.6mm;line-height:1.3">${esc(D.nombre)}</span>
   <div class="a t" style="left:9mm;top:45mm;font-size:27pt;line-height:1.1;white-space:nowrap">Así se verían<br><span class="mk" style="background:#D10073;color:#fff">sus redes</span></div>
   <div class="a" style="left:9mm;top:69mm;width:80mm;font:600 9.4pt/1.35 Inter,sans-serif">${lista ? lista + ', listos para ver.' : 'Todo listo para ver en su celular.'}</div>
   ${p(1, 5, 91, -8)}${telefono(26, 79, 50, 104)}${p(4, 70.5, 105, 8)}
  </div>`;
}
function reverso() {
  const hasta = ', por 30 días';
  const ob = Math.max(0, Math.min(20, Math.floor(Number($('t-obs').value) || 0)));
  const val = Math.max(0, Math.min(100000, Math.round(Number($('t-valor').value) || 0)));
  return `<div class="cara" style="left:0;background:#5B3FD3;color:#fff">
   ${mancha(-22, -20, 64, 56, '#6B4FE0', '55% 45% 33% 67%/61% 35% 65% 39%')}${mancha(66, 48, 52, 58, '#4D33BD', '42% 58% 63% 37%/45% 41% 59% 55%')}${cuarto(21, '#FFD302')}
   ${conf('tri', 82, 14, 6, '#D10073', -14)}${conf('circ', 74, 22, 4.4, '#FFD302')}${conf('pil', 84, 27, 7, '#FFD302', 30)}
   <div class="a t" style="left:12mm;top:12mm;font-size:22pt;line-height:1.16;white-space:nowrap">Escanee y toque<br><span class="mk" style="background:#FFD302;color:#201452">Entrar</span></div>
   <div class="a" style="left:12mm;top:36mm;width:45mm;height:45mm;background:#fff;border-radius:0 10mm 0 10mm;padding:5mm">${listo() ? qrSvg(enlace()) : '<div style="width:100%;height:100%;border:.4mm dashed #8E88A8;color:#5a5478;display:grid;place-items:center;text-align:center;font:600 8pt/1.35 Inter,sans-serif">Aquí sale el QR al escribir la clave</div>'}</div>
   <div class="a" style="left:61mm;top:44mm;width:33mm;font:600 9.4pt/1.42 Inter,sans-serif">Abra la cámara de su celular. El código ya lleva su usuario y su clave.</div>
   <div class="a" style="left:12mm;top:87mm;width:79mm;height:32mm;background:#201452;border-radius:0 9mm 0 9mm">
    <div class="a" style="left:6mm;top:4.4mm;font:500 8pt Inter,sans-serif;color:#d3cdea">Usuario</div><div class="a" style="left:6mm;top:7.8mm;font:700 ${tam(D.usuario, 13, 8, 17)}pt/1.25 Inter,sans-serif;white-space:nowrap">${esc(D.usuario)}</div>
    <div class="a" style="left:43mm;top:4.4mm;font:500 8pt Inter,sans-serif;color:#d3cdea">Clave</div><div class="a" style="left:43mm;top:7.8mm;font:700 ${tam(D.clave, 13, 7, 10)}pt/1.25 Inter,sans-serif;white-space:nowrap;letter-spacing:.04em">${esc(D.clave)}</div>
    <div class="a" style="left:6mm;top:18.6mm;font:500 8pt/1.45 Inter,sans-serif;color:#d3cdea">Si prefiere escribirlos, entre a:<br><b style="color:#fff;font-size:9pt">pikazo-gt.github.io/portal</b></div></div>
   ${ob && val ? `<div class="a" style="left:12mm;top:121mm;display:flex;align-items:center;gap:2.4mm;white-space:nowrap;font:700 10pt/1.3 Inter,sans-serif"><span class="pil" style="background:#D10073;color:#fff;padding:1mm 3mm;font-size:8.6pt">Obsequio inicial</span><span>valorado en <span style="color:#FFD302">Q${val.toLocaleString('en-US')}</span></span></div>
   <div class="a" style="left:12mm;top:127.2mm;width:79mm;font:600 8.6pt/1.35 Inter,sans-serif">En material publicitario: ${ob === 1 ? '1 pieza' : ob + ' piezas'} en «Mi baúl»${hasta}, para descargar y publicar.</div>
   <div class="a" style="left:12mm;top:136.2mm;width:79mm;font:500 6.6pt/1.35 Inter,sans-serif;color:#d3cdea">Ese valor solo dice cuánto vale lo que le regalamos: no se entrega en efectivo ni se descuenta de otras compras.</div>`
   : ob ? `<div class="a" style="left:12mm;top:123.6mm;width:76mm;display:flex;align-items:center;gap:2.4mm;font:600 9pt/1.35 Inter,sans-serif"><span class="pil" style="background:#D10073;color:#fff;padding:1mm 3mm;font-size:8.6pt">Obsequio</span><span>${ob === 1 ? 'Tiene 1 pieza gratis' : 'Tiene ' + ob + ' piezas gratis'} en «Mi baúl»${hasta}.</span></div>` : ''}
   <div class="a" style="left:12mm;top:${ob && val ? 143.6 : 138}mm;display:flex;align-items:center;gap:1.8mm;white-space:nowrap;font:500 9pt/1 Inter,sans-serif">¿Alguna duda? <img src="img/nombre.png" alt="PIKAZO" style="height:3.6mm"> <b>3096-7362</b></div>
  </div>`;
}
function hojaTarjeta() {   // abierta 200 x 150 mm con 3 mm de sangrado; se dobla al centro hacia atrás
  const X = 39.7, Y = 32.95; let m = '';
  const l = (x, y, w, h, c = '#000') => { m += `<b class="a" style="left:${x}mm;top:${y}mm;width:${w}mm;height:${h}mm;background:${c}"></b>`; };
  [X, X + 200].forEach(x => { l(x - .05, Y - 10, .1, 6); l(x - .05, Y + 154, .1, 6); }); [Y, Y + 150].forEach(y => { l(X - 10, y - .05, 6, .1); l(X + 204, y - .05, 6, .1); });
  [Y - 10, Y + 154].forEach(y => { m += `<b class="a" style="left:${X + 99.9}mm;top:${y}mm;height:6mm;border-left:.2mm dashed #777"></b>`; });
  return `<div class="a" style="left:${X - 3}mm;top:${Y - 3}mm;width:206mm;height:156mm;overflow:hidden">${reverso()}${frente()}</div>${m}
   <div class="a" style="left:0;right:0;top:12mm;text-align:center;font:500 8.5pt Inter,sans-serif;color:#555">Tarjeta: cortar por las esquinas, doblar al centro hacia atrás y pegar</div>`;
}
const SOLAPA = { fondo: '#FFD302', placa: '' };   // amarilla, elegida por PIKAZO; sobre un fondo oscuro, poner en «placa» el color de la hoja detrás del logo
function hojaSobre() {   // se dibuja vertical y se gira para que las dos hojas salgan horizontales
  const W = 157, H = 107, A = 50, B = 102, S = 14, X = (215.9 - W) / 2, Y = 9 + A, R = X + W, N = Y + H;
  const c = `M${X} ${Y}V${Y - A + 8}Q${X} ${Y - A} ${X + 8} ${Y - A}H${R - 34}Q${R} ${Y - A} ${R} ${Y - A + 34}V${Y}L${R + S} ${Y + 6}V${N - 6}L${R} ${N}V${N + B}H${X}V${N}L${X - S} ${N - 6}V${Y + 6}Z`;
  const sol = `M${X} ${Y + .4}V${Y - A + 8}Q${X} ${Y - A} ${X + 8} ${Y - A}H${R - 34}Q${R} ${Y - A} ${R} ${Y - A + 34}V${Y + .4}Z`;
  const CX = X + W / 2, CY = Y - A / 2 - 1, P = 12.4, q = 10.4;   // el logo va sobre una hoja más clara para que su cuadro azul se distinga
  const placa = SOLAPA.placa ? `<path d="M${CX + P} ${CY + P}H${CX - P + q}A${q} ${q} 0 0 1 ${CX - P} ${CY + P - q}V${CY - P}H${CX + P - q}A${q} ${q} 0 0 1 ${CX + P} ${CY - P + q}Z" fill="${SOLAPA.placa}"/>` : '';
  const g = (x, y, r, t) => `<text transform="translate(${x} ${y}) rotate(${r})">${t}</text>`;
  return `<div class="a" style="left:0;top:215.9mm;width:215.9mm;height:279.4mm;transform-origin:0 0;transform:rotate(-90deg)">
   <div class="a" style="left:${X}mm;top:${Y}mm;width:${W}mm;height:${H}mm;overflow:hidden;background:#fff">
    ${mancha(-20, -26, 74, 58, '#FFE35C', '42% 58% 63% 37%/45% 41% 59% 55%')}${mancha(118, -20, 60, 50, '#ECE9F5', '55% 45% 33% 67%/61% 35% 65% 39%')}
    <i class="a" style="left:-27mm;bottom:-27mm;width:54mm;height:54mm;border-radius:50%;background:#5B3FD3"></i>
    ${conf('tri', 122, 16, 7, '#201452', 16)}${conf('circ', 136, 27, 5, '#FFD302')}${conf('pil', 108, 27, 8, '#5B3FD3', 26)}${conf('medio', 34, 88, 7, '#FFD302', -20)}
    <span class="a pil" style="left:16mm;top:29mm;background:#201452;color:#fff;font-size:11pt;padding:1.4mm 4.4mm;line-height:1.3">Para</span>
    <div class="a t" style="left:16mm;top:41mm;width:134mm;font-size:${tam(D.nombre, 34, 19, 15)}pt;line-height:1.12;color:#201452">${esc(D.nombre)}</div>
    <img class="a" src="img/logo.svg" alt="PIKAZO" style="right:11mm;bottom:10mm;height:21mm"></div>
   <svg class="a" style="left:0;top:0;width:215.9mm;height:279.4mm" viewBox="0 0 215.9 279.4"><path d="${sol}" fill="${SOLAPA.fondo}"/>${placa}<path d="${c}" fill="none" stroke="#6f6a88" stroke-width=".25"/>
    <g stroke="#6f6a88" stroke-width=".25" stroke-dasharray="1.6 1.2"><path d="M${X} ${Y}V${N}M${R} ${Y}V${N}M${X} ${N}H${R}"/><path d="M${X - S - 9} ${Y}H${X - S - 1}M${R + S + 1} ${Y}h8M${X - S - 9} ${N}H${X - S - 1}M${R + S + 1} ${N}h8"/></g>
    <g font-family="Inter" font-size="2.9" fill="#5a5478" text-anchor="middle">${g(X - 6, Y + H / 2, -90, 'pegamento')}${g(R + 6, Y + H / 2, 90, 'pegamento')}${g(R + 11, N + B / 2, 90, 'Sobre: cortar por la línea continua y doblar por')}${g(R + 6.8, N + B / 2, 90, 'las punteadas. Esta parte se pega sobre las pestañas.')}</g></svg>
   <img class="a" src="img/iso.svg" alt="" style="left:${CX - 10}mm;top:${CY - 10}mm;width:20mm;transform:rotate(180deg)"></div>`;
}

function dibujar() {
  D.nombre = $('t-nombre').value.trim(); D.usuario = $('t-usuario').value.trim().toLowerCase(); D.clave = $('t-clave').value.trim();
  $('h1').innerHTML = hojaTarjeta(); $('h2').innerHTML = hojaSobre();
  const ok = listo(); $('falta').textContent = ok ? 'Listo para imprimir.' : 'Falta: ' + [!D.nombre && 'el nombre', !/^[a-z0-9._-]{2,40}$/.test(D.usuario) && 'el usuario', D.clave.length < 4 && 'la clave'].filter(Boolean).join(', ') + '.';
  $('imprimir').disabled = $('bajarqr').disabled = !ok;
}
function medir() { const w = document.querySelector('.vista').clientWidth; document.documentElement.style.setProperty('--z', (w / (279.4 * 96 / 25.4)).toFixed(4)); }
function bajarQr() {   // PNG de 1200 px con margen blanco, para ponerlo en otra pieza
  const q = codigo(enlace()), n = q.getModuleCount(), k = Math.floor(1200 / (n + 8)), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = k * (n + 8);
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#201452';
  for (let f = 0; f < n; f++) for (let g = 0; g < n; g++) if (q.isDark(f, g)) x.fillRect((g + 4) * k, (f + 4) * k, k, k);
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'QR ' + D.usuario + '.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }, 'image/png');
}
$('t-nombre').value = D.nombre; $('t-usuario').value = D.usuario; $('t-clave').value = D.clave; if (D.obsequios) $('t-obs').value = D.obsequios; if (D.valor) $('t-valor').value = D.valor;
['t-nombre', 't-usuario', 't-clave', 't-obs', 't-valor'].forEach(i => $(i).addEventListener('input', dibujar));
$('t-fotos').addEventListener('change', async e => {
  const u = await Promise.all([...e.target.files].slice(0, 12).map(a => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => ok(''); r.readAsDataURL(a); })));
  D.piezas = D.piezas.filter(p => p.t !== 'imagen').concat(u.filter(Boolean).map(x => ({ t: 'imagen', n: '', uri: x }))); dibujar();
});
$('imprimir').addEventListener('click', () => { const t = document.title; document.title = 'Tarjeta ' + D.nombre; print(); document.title = t; });
$('bajarqr').addEventListener('click', bajarQr);
/* Abierta sin el panel: con el usuario y la clave trae del portal las fotos del cliente para el teléfono de la portada (una sola vez por clave) */
let probada = '', reloj = 0;
async function traerFotos() {
  const k = D.usuario + '\n' + D.clave; if (!window.SERVIDOR || !listo() || D.piezas.some(p => p.t === 'imagen' && foto(p.uri)) || probada === k) return; probada = k;
  const post = b => fetch(window.SERVIDOR, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) }).then(r => r.json());
  $('falta').textContent = 'Trayendo las fotos del cliente…';
  try {
    const l = await post({ accion: 'login', d: { usuario: D.usuario, clave: D.clave } });
    if (!l || l.error || !l.token || l.admin) { $('falta').textContent = (l && l.error) || 'No se pudieron traer las fotos. Revise el usuario y la clave.'; return; }
    const hoy = /^\d{4}-\d{2}-\d{2}$/.test(l.hoy || '') ? new Date(l.hoy + 'T12:00:00') : new Date(), h = new Date(hoy.getTime() + 60 * 864e5).toISOString().slice(0, 10);
    const r = await post({ accion: 'perfil', d: { token: l.token, hasta: h } });
    post({ accion: 'salir', d: { token: l.token } }).catch(() => {});
    if (r && Array.isArray(r.piezas)) { D.piezas = r.piezas.map(x => ({ t: String(x.t), n: String(x.n || ''), corto: String(x.corto || ''), uri: String(x.uri || '') })); if (r.cliente && r.cliente.bio && !D.bio) D.bio = String(r.cliente.bio); }
  } catch (e) { probada = ''; }
  dibujar();
}
['t-usuario', 't-clave'].forEach(i => $(i).addEventListener('input', () => { clearTimeout(reloj); reloj = setTimeout(traerFotos, 1400); }));
addEventListener('resize', medir); medir(); dibujar(); traerFotos();
