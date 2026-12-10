// El mando (Gamepad API). Se juega entero con él sin quitar teclado y ratón: en cuanto tocas el mando, el juego pasa a
// «modo mando» (ayudas con sus botones, se apunta con el centro); en cuanto tocas teclado o ratón, vuelve.
// Los botones se nombran por su SITIO en el rombo de la derecha (abajo, derecha, izquierda, arriba), no por su letra:
// un mando de Nintendo y uno de Xbox ponen letras distintas en el mismo sitio. Si llegan cambiados (8BitDo), se arregla
// desde el panel «Mando» (Start) pulsándolos en orden. La parte de arriba no toca la página: la prueba prueba.mjs.

// Índices de la «distribución estándar» del navegador
export const IDX = { abajo: 0, derecha: 1, izquierda: 2, arriba: 3, L: 4, R: 5, L2: 6, R2: 7, select: 8, start: 9, L3: 10, R3: 11, cruzArriba: 12, cruzAbajo: 13, cruzIzquierda: 14, cruzDerecha: 15 };
export const ROMBO = ['abajo', 'derecha', 'izquierda', 'arriba'];
export const DE_SERIE = [0, 1, 2, 3];   // sitio del rombo → índice que manda el mando
export const MUERTA = 0.2;              // zona muerta de los joysticks

// Qué hace cada botón (en el juego). En los menús: cruceta o joystick izquierdo para moverse; abajo (o derecha, o R2) elige,
// así no se queda uno atascado aunque lleguen cambiados.
export const REPARTO = [
  ['Joystick izquierdo', 'andar y desplazarte de lado'],
  ['Joystick derecho', 'mirar'],
  ['abajo', 'usar lo que marca el punto (mantener: arreglar, soldar, manivela, traje, carrete, inundar); coger y dejar; escalas'],
  ['Gatillo derecho (R2)', 'lo mismo que el botón de abajo'],
  ['derecha', 'dejar el periscopio'],
  ['izquierda', 'linterna del buzo'],
  ['Select (−)', 'silenciar el micro'],
  ['Start (+)', 'este panel: ver los botones y arreglarlos si llegan cambiados'],
];

// zona muerta redonda y reescalada: fuera de ella el valor va de 0 a 1 sin salto
export function muerta(x, y, z = MUERTA) {
  const m = Math.hypot(x, y); if (m < z) return [0, 0];
  const k = Math.min(1, (m - z) / (1 - z)) / m; return [x * k, y * k];
}
// lee un mando (o lo que lo imite) con el cambio de botones puesto
export function leer(gp, cambio = DE_SERIE) {
  const b = (i) => { const q = gp?.buttons?.[i]; return !!q && (q.pressed || q.value > 0.5); };
  const v = {}; for (const [k, i] of Object.entries(IDX)) v[k] = b(i);
  ROMBO.forEach((s, n) => { v[s] = b(cambio[n] ?? DE_SERIE[n]); });
  const a = gp?.axes || [];
  const [lx, ly] = muerta(a[0] || 0, a[1] || 0), [rx, ry] = muerta(a[2] || 0, a[3] || 0);
  return { b: v, lx, ly, rx, ry };
}
// botones recién pulsados entre dos lecturas
export function pulsados(antes, ahora) { return Object.keys(ahora.b).filter((k) => ahora.b[k] && !antes?.b?.[k]); }
// un cambio válido: cuatro índices distintos
export function cambioValido(c) { return Array.isArray(c) && c.length === 4 && new Set(c).size === 4 && c.every((i) => Number.isInteger(i) && i >= 0 && i < 32); }

// Dibujo del rombo con el botón de ese sitio relleno (vale para cualquier mando)
const PUNTO = { abajo: [10, 16], derecha: [16, 10], izquierda: [4, 10], arriba: [10, 4] };
export function rombo(sitio, encendidos) {
  const c = ROMBO.map((s) => { const [x, y] = PUNTO[s], on = encendidos ? encendidos[s] : s === sitio; return `<circle cx="${x}" cy="${y}" r="3.2" class="${on ? 'lleno' : ''}"/>`; }).join('');
  return `<svg class="rombo" viewBox="0 0 20 20" aria-label="botón de ${sitio || 'la cara'}">${c}</svg>`;
}
const pastilla = (t) => `<b class="boton-mando">${t}</b>`;
// Las ayudas del juego hablan de teclado y ratón («Clic o E», «E: subir…», «mantén E»). Con el mando se cambian por sus
// botones. Recibe texto llano y devuelve HTML (escapado).
export function ayuda(texto, conMando) {
  let t = String(texto ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  if (!conMando) return t;
  const A = rombo('abajo'), B = rombo('derecha'), X = rombo('izquierda');
  return t
    .replace(/(m|M)ant[eé]n el clic \(o E\)/g, (_, m) => `${m}antén ${A}`)
    .replace(/(m|M)ant[eé]n (?:el )?clic o E/g, (_, m) => `${m}antén ${A}`)
    .replace(/(m|M)ant[eé]n E\b/g, (_, m) => `${m}antén ${A}`)
    .replace(/[Cc]lic o E/g, A)
    .replace(/^E: /, `${A} `)
    .replace(/\(E\)/g, `(${A})`)
    .replace(/\(W para dejarlo\)/g, `(${B} para dejarlo)`)
    .replace(/^Clic: /, `${A} `)
    .replace(/\(M para volver a hablar\)/g, `(${pastilla('Select')} para volver a hablar)`)
    .replace(/\(F\)/g, `(${X})`);
}

// ================= EN LA PÁGINA =================
// Lo de abajo solo corre en el navegador.
const hayPagina = typeof document !== 'undefined';
let cambio = DE_SERIE.slice();
if (hayPagina) { try { const c = JSON.parse(localStorage.getItem('submarino-mando') || 'null'); if (cambioValido(c)) cambio = c; } catch {} }
export const cambioActual = () => cambio.slice();
export function ponerCambio(c) { cambio = cambioValido(c) ? c.slice() : DE_SERIE.slice(); try { localStorage.setItem('submarino-mando', JSON.stringify(cambio)); } catch {} }

let usado = false;   // modo mando: se usó el mando lo último
export const enModoMando = () => usado;
export function modo(si) { if (usado === si) return; usado = si; document.body.classList.toggle('mando', si); }

// el primer mando conectado (Chrome solo lo enseña tras pulsar un botón)
export function mandoConectado() {
  const l = navigator.getGamepads ? [...navigator.getGamepads()] : [];
  return l.find((g) => g && g.connected !== false) || null;
}

// ---------- moverse por los menús con el mando ----------
const ENFOCABLES = 'button:not([disabled]), input:not([readonly]), [data-mando]';
const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
export function enfocables(raiz) { return raiz ? [...raiz.querySelectorAll(ENFOCABLES)].filter(visible) : []; }
export function enfocar(el) { if (!el) return; try { el.focus({ focusVisible: true }); } catch { el.focus(); } el.scrollIntoView?.({ block: 'nearest' }); }
// el más cercano en esa dirección (dx, dy: -1, 0 o 1)
export function vecino(desde, lista, dx, dy) {
  const a = desde.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let mejor = null, nota = Infinity;
  for (const el of lista) {
    if (el === desde) continue;
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    // lo de lado cuenta por el hueco entre los dos (0 si se solapan): así de «Empezar» se baja a la lista de debajo
    const hueco = (a0, a1, b0, b1) => Math.max(0, b0 - a1, a0 - b1);
    const principal = dx ? (x - ax) * dx : (y - ay) * dy, lado = dx ? hueco(a.top, a.bottom, r.top, r.bottom) : hueco(a.left, a.right, r.left, r.right);
    if (principal <= 4) continue;
    const n = principal + lado * 2.5; if (n < nota) { nota = n; mejor = el; }
  }
  return mejor;
}

// ---------- el teclado de letras para el nombre y el código ----------
const LETRAS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
export function tecladoHTML() {
  return `<div class="teclado-mando solo-mando"><p class="suave">Con el mando: elige las letras con la cruceta y el botón ${rombo('abajo')}. Sin nombre, te llamamos «Marinero».</p>
    <div class="teclas">${[...LETRAS].map((l) => `<button data-tecla="${l}">${l}</button>`).join('')}<button data-tecla=" " class="ancha">espacio</button><button data-tecla="borrar" class="ancha">borrar</button></div></div>`;
}
let destinoTexto = null;
if (hayPagina) document.addEventListener('focusin', (ev) => { if (ev.target.tagName === 'INPUT' && ev.target.type !== 'range') destinoTexto = ev.target; });
export function enganchaTeclado(raiz) {
  for (const b of raiz.querySelectorAll('[data-tecla]')) b.onclick = () => {
    const el = destinoTexto && document.contains(destinoTexto) ? destinoTexto : raiz.querySelector('#nombre');
    if (!el) return;
    const t = b.dataset.tecla, max = Number(el.maxLength) > 0 ? Number(el.maxLength) : 20;
    el.value = t === 'borrar' ? el.value.slice(0, -1) : (el.value + t).slice(0, max);
    el.dispatchEvent(new Event('input'));
  };
}

// ---------- el panel «Mando» (Start) ----------
let panel = null, aprendiendo = null;   // aprendiendo: { paso, nuevo[] }
export const panelAbierto = () => !!panel;
export const aprendiendoAhora = () => !!aprendiendo;
export function abrirPanel() {
  if (panel) return;
  if (document.pointerLockElement) document.exitPointerLock();
  panel = document.createElement('div'); panel.id = 'panel-mando';
  document.body.appendChild(panel); pintarPanel();
}
export function cerrarPanel() { panel?.remove(); panel = null; aprendiendo = null; }
function pintarPanel(nota = '') {
  if (!panel) return;
  const filas = REPARTO.map(([b, q]) => `<tr><td>${ROMBO.includes(b) ? rombo(b) + ' ' + b : esc(b)}</td><td>${esc(q)}</td></tr>`).join('');
  const paso = aprendiendo ? ROMBO[aprendiendo.paso] : '';
  panel.innerHTML = `<div class="tarjeta">
    <h2>Mando</h2>
    ${aprendiendo
      ? `<p class="grande-mando">Pulsa el botón de <b>${paso.toUpperCase()}</b> ${rombo(paso)}</p><p class="suave">Paso ${aprendiendo.paso + 1} de 4. Start para dejarlo.</p>`
      : `<div class="fila"><div id="rombo-vivo" class="rombo-grande" data-mando tabindex="0" title="Aquí se prueban los botones">${rombo('', {})}</div>
         <p class="suave" style="flex:1;min-width:220px">Pulsa los botones de la derecha del mando: se enciende el que pulsas. Si se enciende <b>otro sitio</b>, llegan cambiados: elige «Los botones llegan cambiados».</p></div>
         ${nota ? `<p class="bien">${esc(nota)}</p>` : ''}
         <table class="reparto">${filas}</table>
         <div class="fila"><button id="mando-cambiados">Los botones llegan cambiados</button><button id="mando-serie">Volver a lo de serie</button><button id="mando-listo" class="grande">Listo</button></div>
         <p class="suave">Moverse: cruceta o joystick izquierdo. Elegir: ${rombo('abajo')}. Salir: Start o «Listo».</p>`}
  </div>`;
  panel.querySelector('#mando-cambiados')?.addEventListener('click', () => { aprendiendo = { paso: 0, nuevo: [] }; pintarPanel(); });
  panel.querySelector('#mando-serie')?.addEventListener('click', () => { ponerCambio(DE_SERIE); pintarPanel('Botones como vienen de serie'); });
  panel.querySelector('#mando-listo')?.addEventListener('click', () => cerrarPanel());
  enfocar(panel.querySelector('#rombo-vivo') || panel.querySelector('#mando-listo'));
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// el panel recibe el mando entero mientras está abierto. crudo: el mando sin cambiar; antesCrudo, la lectura anterior.
export function manejarPanel(gp, antesCrudo) {
  if (!panel) return;
  const crudo = (i) => { const q = gp?.buttons?.[i]; return !!q && (q.pressed || q.value > 0.5); };
  const nuevos = gp ? gp.buttons.map((_, i) => i).filter((i) => crudo(i) && !antesCrudo?.[i]) : [];
  if (aprendiendo) {
    if (nuevos.includes(IDX.start)) { aprendiendo = null; return pintarPanel(); }
    const i = nuevos.find((k) => k !== IDX.start && k !== IDX.select && !aprendiendo.nuevo.includes(k));
    if (i == null) return;
    aprendiendo.nuevo.push(i); aprendiendo.paso++;
    if (aprendiendo.paso >= 4) { const c = aprendiendo.nuevo; aprendiendo = null; ponerCambio(c); return pintarPanel('Arreglado: ahora cada botón va a su sitio'); }
    return pintarPanel();
  }
  const r = panel.querySelector('#rombo-vivo');
  if (r && gp) { const l = leer(gp, cambio), clave = ROMBO.map((s) => +l.b[s]).join(''); if (r.dataset.clave !== clave) { r.dataset.clave = clave; r.innerHTML = rombo('', l.b); } }
}
// para que una tecla Esc también cierre el panel
if (hayPagina) addEventListener('keydown', (ev) => { if (panel && ev.key === 'Escape') cerrarPanel(); });
