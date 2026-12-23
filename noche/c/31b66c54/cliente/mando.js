// El mando (Gamepad API). Se juega entero con él sin quitar teclado y ratón: en cuanto tocas el mando, el juego pasa a
// «modo mando» (ayudas con sus botones, se apunta con el centro); en cuanto tocas teclado o ratón, vuelve.
// Los botones se nombran por su SITIO en el rombo de la derecha (abajo, derecha, izquierda, arriba), no por su letra:
// un mando de Nintendo y uno de Xbox ponen letras distintas en el mismo sitio.
// Cada mando tiene su MAPA: qué botón o eje manda en cada pieza. De serie, el estándar del navegador, el del 8BitDo Lite 2
// en modo D (medido con el de Alejandro) o el de los que llegan sin ordenar; lo que se asigna en el panel «Mando» se guarda
// por su id, con la misma clave que el Submarino publicado: quien ya lo asignó allí no lo repite. La parte de arriba no toca la página: la prueba prueba.mjs.

export const ROMBO = ['abajo', 'derecha', 'izquierda', 'arriba'];
export const CRUZ = ['cruzArriba', 'cruzAbajo', 'cruzIzquierda', 'cruzDerecha'];
export const BOTONES = [...ROMBO, 'L', 'R', 'L2', 'R2', 'select', 'start', 'L3', 'R3', ...CRUZ];
export const PALANCAS = ['lx', 'ly', 'rx', 'ry'];
export const PIEZAS = [...PALANCAS, ...BOTONES];   // en el orden en que se piden: con los joysticks sabidos, sus ejes ya no se confunden con botones
export const MUERTA = 0.2;              // zona muerta de los joysticks
export const NOMBRE = { abajo: 'el de ABAJO del rombo', derecha: 'el de la DERECHA del rombo', izquierda: 'el de la IZQUIERDA del rombo', arriba: 'el de ARRIBA del rombo',
  L: 'L (arriba a la izquierda)', R: 'R (arriba a la derecha)', L2: 'L2, el gatillo izquierdo', R2: 'R2, el gatillo derecho', select: 'Select (−)', start: 'Start (+)',
  L3: 'el joystick izquierdo hacia dentro', R3: 'el joystick derecho hacia dentro', cruzArriba: 'ARRIBA en la cruceta', cruzAbajo: 'ABAJO en la cruceta',
  cruzIzquierda: 'IZQUIERDA en la cruceta', cruzDerecha: 'DERECHA en la cruceta', lx: 'joystick izquierdo, a los lados', ly: 'joystick izquierdo, arriba y abajo', rx: 'joystick derecho, a los lados', ry: 'joystick derecho, arriba y abajo' };

// Qué hace cada botón en el juego. En los menús: cruceta o joystick izquierdo para moverse; abajo (o derecha, o R2) elige,
// así no se queda uno atascado aunque lleguen cambiados.
export const REPARTO = [
  ['Joystick izquierdo', 'andar; en un puesto, llevarlo'],
  ['Joystick derecho', 'mirar'],
  ['abajo', 'usar lo que miras (o mantener)'],
  ['Gatillo derecho (R2)', 'lo mismo'],
  ['Gatillo izquierdo (L2)', 'correr; también L3'],
  ['derecha', 'agacharse; en un puesto o escondido, salir'],
  ['izquierda', 'linterna; al timón, lanzar un ping'],
  ['arriba', 'soltar lo que llevas (mantener: tirarlo)'],
  ['Cruceta', 'al timón, arriba y abajo: motor'],
  ['L y R', 'inclinarse a los lados'],
  ['Select (−)', 'silenciar el micro'],
  ['Start (+)', 'pausa'],
];

// ---------- los mapas ----------
// Una pieza de botón: { b: i } el botón i · { e: i, v: ±1 } el eje i hacia ese lado (gatillos y crucetas por eje) ·
// { e: i, v: x, h: 1 } el eje i como «sombrero» (la cruceta entera en un eje: ocho posiciones, fuera de ±1 en reposo).
// Una pieza de joystick: { e: i, s: ±1 } (s: hacia dónde es derecha o abajo).
const b = (i) => ({ b: i }), eje = (e, s = 1) => ({ e, s }), hat = (v) => ({ e: 9, v, h: 1 });
const nombrar = (lista, sticks) => ({ ...Object.fromEntries(BOTONES.map((k, i) => [k, typeof lista[i] === 'number' ? b(lista[i]) : lista[i]])), ...Object.fromEntries(PALANCAS.map((k, i) => [k, eje(sticks[i])])) });
const SOMBRERO = [hat(-1), hat(0.143), hat(0.714), hat(-0.429)];
export const ESTANDAR = nombrar([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], [0, 1, 2, 3]);
// Los que Chrome no reconoce y siguen el orden HID (A 0, B 1, [2], X 3, Y 4, [5], L 6, R 7, L2 8, R2 9, − 10, + 11, L3 13, R3 14)
export const HID = nombrar([0, 1, 3, 4, 6, 7, 8, 9, 10, 11, 13, 14, ...SOMBRERO], [0, 1, 2, 5]);
// El 8BitDo Lite 2 en modo D: el mismo orden, pero con las letras de Nintendo (la A a la derecha y la X arriba)
export const LITE2_D = { ...HID, abajo: b(1), derecha: b(0), izquierda: b(4), arriba: b(3) };
const esLite2 = (gp) => /2dc8/i.test(gp?.id || '') && /5112/.test(gp.id) || /8BitDo Lite 2/i.test(gp?.id || '');
const esPro = (gp) => /057e/i.test(gp?.id || '') && /2009/.test(gp.id);
const num = (x) => typeof x === 'number' && Number.isFinite(x);
// el mapa con el que llega un mando si nadie le ha asignado nada. reposo: sus ejes la primera vez que se le vio.
export function deSerie(gp, reposo = gp?.axes) {
  if (!gp || gp.mapping === 'standard') return ESTANDAR;
  const nb = gp.buttons?.length || 0, ne = gp.axes?.length || 0;
  if (ne >= 10 && nb >= 15) return esLite2(gp) ? LITE2_D : HID;
  // con seis ejes o más, el derecho es 2 y 5 (Z y Rz); si alguno descansa a ±1 es un gatillo, y el derecho es 3 y 4
  if (ne >= 6) { const g = [2, 5].some((i) => num(reposo?.[i]) && Math.abs(Math.abs(reposo[i]) - 1) < 0.15); return { ...ESTANDAR, rx: eje(g ? 3 : 2), ry: eje(g ? 4 : 5) }; }
  return ESTANDAR;
}
export const mismaEntrada = (a, c) => !!a && !!c && (a.b != null ? a.b === c.b : a.e === c.e && (a.s != null || c.s != null ? true : Math.abs(a.v - c.v) < 0.1));
const entero = (i) => Number.isInteger(i) && i >= 0 && i < 64;
// solo lo que vale: lo roto o de otra forma se tira
export function limpiarMapa(m) {
  const out = {}; if (!m || typeof m !== 'object') return out;
  for (const k of PALANCAS) { const x = m[k]; if (x && entero(x.e) && Math.abs(x.s) === 1) out[k] = { e: x.e, s: x.s }; }
  for (const k of BOTONES) { const x = m[k]; if (x && entero(x.b)) out[k] = { b: x.b }; else if (x && entero(x.e) && num(x.v) && Math.abs(x.v) <= 1.01) out[k] = { e: x.e, v: x.v, ...(x.h ? { h: 1 } : {}) }; }
  return out;
}
// lo asignado por encima de lo de serie. Lo que se saltó sigue como venía, salvo que eso ya sea otra pieza.
export function completar(serie, mio) {
  const m = limpiarMapa(mio), puestas = Object.values(m), out = { ...m };
  for (const k of PIEZAS) if (!out[k] && serie[k] && !puestas.some((x) => mismaEntrada(x, serie[k]))) out[k] = serie[k];
  return out;
}
// Lo guardado con el formato viejo (cuatro números del rombo, sin decir de qué mando). Solo se respeta donde se entendía bien:
// un mando estándar con sus cuatro primeros botones cruzados. En el Lite 2 (D o S) no: ya viene bien de serie.
export function deViejo(c, gp) {
  if (!Array.isArray(c) || c.length !== 4 || [...c].sort().join() !== '0,1,2,3' || gp?.mapping !== 'standard' || esLite2(gp) || esPro(gp)) return null;
  return Object.fromEntries(ROMBO.map((k, i) => [k, b(c[i])]));
}

// ---------- leer ----------
const PASO = 2 / 7;
// posición del sombrero (0 arriba, 1 arriba-derecha… 7 arriba-izquierda) o -1 si está suelto
export function posSombrero(v) { if (!num(v) || Math.abs(v) > 1.05) return -1; const k = Math.round((v + 1) / PASO); return Math.abs(v - (-1 + k * PASO)) < 0.06 ? k : -1; }
export function activa(gp, x) {
  if (!gp || !x) return false;
  if (x.b != null) { const q = gp.buttons?.[x.b]; return !!q && (q.pressed || q.value > 0.5); }
  const v = gp.axes?.[x.e]; if (!num(v) || Math.abs(v) > 1.05) return false;
  if (x.h) { const p = posSombrero(v), d = Math.abs(p - posSombrero(x.v)); return p >= 0 && Math.min(d, 8 - d) <= 1; }   // las diagonales son dos a la vez
  return Math.sign(v) === Math.sign(x.v) && Math.abs(v) > 0.5;
}
// zona muerta redonda y reescalada: fuera de ella el valor va de 0 a 1 sin salto
export function muerta(x, y, z = MUERTA) {
  const m = Math.hypot(x, y); if (m < z) return [0, 0];
  const k = Math.min(1, (m - z) / (1 - z)) / m; return [x * k, y * k];
}
// lee un mando (o lo que lo imite) con su mapa. centrados: los ejes que ya se han visto cerca del centro; uno que no lo ha
// estado nunca no es un joystick (es un gatillo en reposo) y no mueve nada.
export function leer(gp, mapa = deSerie(gp), centrados = null) {
  const bs = {}; for (const k of BOTONES) bs[k] = activa(gp, mapa[k]);
  const a = (x) => { const v = x && gp?.axes?.[x.e]; return !num(v) || Math.abs(v) > 1.05 || (centrados && !centrados.has(x.e)) ? 0 : v * x.s; };
  const [lx, ly] = muerta(a(mapa.lx), a(mapa.ly)), [rx, ry] = muerta(a(mapa.rx), a(mapa.ry));
  return { b: bs, lx, ly, rx, ry };
}
// botones recién pulsados entre dos lecturas
export function pulsados(antes, ahora) { return Object.keys(ahora.b).filter((k) => ahora.b[k] && !antes?.b?.[k]); }

// ---------- varios mandos: manda el último que se toca ----------
// sondeo(lista de mandos, mapaDe(gp, reposo)) → { gp, l, nuevos, tocado } del que manda, o null. Cada mando lleva su cuenta.
export function crearSondeo() {
  const cuenta = new Map(); let manda = null;
  const s = (lista, mapaDe) => {
    const hay = lista.filter((g) => g && g.connected !== false);
    for (const i of [...cuenta.keys()]) if (!hay.some((g) => g.index === i && g.id === cuenta.get(i).id)) cuenta.delete(i);
    let tocado = null;
    for (const gp of hay) {
      let c = cuenta.get(gp.index);
      if (!c) cuenta.set(gp.index, c = { id: gp.id, reposo: gp.axes.slice(), centrados: new Set(), antes: null, crudo: [], lejos: false, mapa: null, soltar: false });
      gp.axes.forEach((v, i) => { if (Math.abs(v) < 0.5) c.centrados.add(i); });
      const mapa = mapaDe(gp, c.reposo), crudo = gp.buttons.map((q) => q.pressed || q.value > 0.5);
      if (c.mapa && c.mapa !== mapa) c.soltar = true;   // recién cambiado: lo que siga pulsado no cuenta hasta que se suelte todo
      c.mapa = mapa; c.gp = gp; c.l = leer(gp, mapa, c.centrados);
      if (c.soltar && !crudo.includes(true) && !Object.values(c.l.b).includes(true)) c.soltar = false;
      c.nuevos = c.soltar ? [] : pulsados(c.antes, c.l);
      const lejos = Math.max(Math.hypot(c.l.lx, c.l.ly), Math.hypot(c.l.rx, c.l.ry)) > 0.3;
      if (crudo.some((q, i) => q && !c.crudo[i]) || c.nuevos.length || (lejos && !c.lejos)) tocado = tocado && tocado.gp.index === manda ? tocado : c;
      c.antes = c.l; c.crudo = crudo; c.lejos = lejos;
    }
    if (tocado) manda = tocado.gp.index;
    const c = cuenta.get(manda) || [...cuenta.values()][0]; if (!c) { manda = null; return null; }
    manda = c.gp.index;
    return { gp: c.gp, l: c.l, nuevos: c.nuevos, reposo: c.reposo, tocado: !!tocado || Math.hypot(c.l.lx, c.l.ly, c.l.rx, c.l.ry) > 0 };
  };
  return s;
}

// ---------- asignar: qué se acaba de tocar ----------
// cap.lee(gp, t en ms, pieza, hechas, { palos, repite }) en cada cuadro → null o { x } (la entrada) | { media } (va la mitad del
// joystick) | { aviso } | { saltar }. hechas: { pieza: entrada } lo ya asignado; palos: los ejes de los joysticks.
// - Botón: vale al pulsarlo. Un eje espera a estar quieto (un gatillo da eje y botón: gana el botón). Los de los joysticks no cuentan.
// - Joystick: hay que llevarlo a un lado Y al otro. Un gatillo no puede: descansa en una punta o solo va hacia un lado.
// - Entre pieza y pieza, nada hasta que se suelta todo. Mantener 1 s un botón (ya asignado, o cualquiera si se pide un joystick) la salta.
const AIRE = { usado: 'Ese ya está asignado. Pulsa otro (o mantenlo un segundo para saltar este paso).', gatillo: 'Eso parece un gatillo, no un joystick.', palo: 'Ese joystick ya está asignado: mueve el otro, o en la otra dirección.', otra: 'Era otro. Otra vez desde el principio.', recto: 'Muévelo recto, sin ir en diagonal.' };
// reposo: los ejes la primera vez que se vio el mando; uno que siga ahí ya se da por quieto, sin esperar.
// ya: escuchar desde ya (se acaba de tocar ese mando y lo que se está moviendo cuenta).
export function crearCaptador(reposo = [], ya0 = false) {
  let base = ya0 ? reposo.slice() : null, esperando = !ya0, cand = null, mitad = null, mant = null, choque = 0, antes = [], t0 = null; const quieto = [], pegados = new Map(), dejados = new Set();
  const libre = () => { esperando = true; cand = mitad = mant = null; choque = 0; };
  const rep = (i) => (num(base?.[i]) ? base[i] : 0);
  function lee(gp, t, pieza, hechas = {}, { palos = new Set(), repite = false } = {}) {
    const ax = gp.axes, puls = gp.buttons.map((q) => !!(q.pressed || q.value > 0.5)), ya = Object.values(hechas).filter(Boolean), esPalo = PALANCAS.includes(pieza);
    t0 ??= t;
    ax.forEach((v, i) => { if (!quieto[i] || Math.abs(v - quieto[i].v) > 0.04) quieto[i] = { v, t }; });
    puls.forEach((q, i) => { if (!q) { pegados.delete(i); dejados.delete(i); } else if (!pegados.has(i)) pegados.set(i, t); });
    const lleva = (i) => t - quieto[i].t;
    if (esperando) {
      // un botón que lleva 3 s pulsado sin más está pegado: se deja de esperar por él
      puls.forEach((q, i) => { if (q && t - pegados.get(i) > 3000) dejados.add(i); });
      const suelto = !puls.some((q, i) => q && !dejados.has(i));
      const bien = ax.every((v, i) => {
        if (!esPalo && palos.has(i) && base) return true;
        if (base ? Math.abs(v - rep(i)) < 0.3 || (Math.abs(v) > 1.05 && Math.abs(rep(i)) > 1.05) : Math.abs(v) < 0.3 || Math.abs(v) > 1.05 || Math.abs(v - reposo[i]) < 0.05) return true;
        // quieto en otro sitio: es su reposo, salvo que sea algo ya asignado que sigue apretado
        return lleva(i) > 900 && (!base || !ya.some((x) => x.e === i && (x.s != null || activa({ axes: ax }, x))));
      });
      if (suelto && bien && t - t0 > 150) { base = ax.map((v, i) => (!base || esPalo || !palos.has(i) ? v : rep(i))); esperando = false; antes = puls; }
      return null;
    }
    const nuevos = puls.map((q, i) => (q && !antes[i] && !dejados.has(i) ? i : -1)).filter((i) => i >= 0); antes = puls;
    if (mant != null) {
      if (!puls[mant]) mant = null;
      else if (t - pegados.get(mant) > 1000) { libre(); return { saltar: true }; }
    }
    if (esPalo) {
      if (nuevos.length) mant = nuevos[0];
      if (puls.some((q, i) => q && !dejados.has(i))) { cand = null; return null; }   // con un botón pulsado puede ser un gatillo
      const usado = (i) => !repite && ya.some((x) => x.s != null && x.e === i);
      const mueve = ax.map((v, i) => (Math.abs(v) > 1.05 || Math.abs(rep(i)) > 1.05 ? 0 : Math.abs(v - rep(i))));
      const orden = mueve.map((m, i) => [m, i]).sort((p, q) => q[0] - p[0]), [m, i] = orden[0] || [0, -1], [m2] = orden[1] || [0];
      if (m < 0.65) { cand = null; choque = 0; return null; }
      if (cand?.i !== i) { cand = { i, t }; return null; }
      if (usado(i)) { if (t - cand.t > 250 && !choque) { choque = 1; return { aviso: AIRE.palo }; } return null; }
      if (Math.abs(rep(i)) > 0.6) { if (!choque) { choque = 1; return { aviso: AIRE.gatillo }; } return null; }
      if (m2 > m * 0.6) { if (t - cand.t > 600 && !choque) { choque = 1; return { aviso: AIRE.recto }; } return null; }
      if (t - cand.t < 70) return null;
      const lado = Math.sign(ax[i] - rep(i));
      if (!mitad) { mitad = { e: i, s: lado }; return { media: true }; }
      if (mitad.e !== i) { libre(); return { aviso: AIRE.otra }; }
      if (lado === mitad.s) return null;
      const x = mitad; libre(); return { x };
    }
    // un botón
    const esta = (x) => !repite && ya.some((y) => (y.h && x.h ? y.e === x.e && posSombrero(y.v) === posSombrero(x.v) : mismaEntrada(y, x)));
    if (nuevos.length) {
      const n = nuevos.find((i) => !esta({ b: i }));
      if (n != null) { libre(); return { x: { b: n } }; }
      mant = nuevos[0]; cand = null; return { aviso: AIRE.usado };
    }
    if (puls.some((q, i) => q && !dejados.has(i))) { cand = null; return null; }
    const lectura = (i) => {
      const v = ax[i], r = rep(i); if (Math.abs(v) > 1.05) return null;
      const p = posSombrero(v);
      if (Math.abs(r) > 1.05) return p >= 0 && p % 2 === 0 ? { e: i, v: Math.round(v * 1000) / 1000, h: 1 } : null;
      if (Math.abs(v - r) < 0.05) return null;
      if (p > 0 && p % 2 === 0 && lleva(i) > 100) return { e: i, v: Math.round(v * 1000) / 1000, h: 1 };   // sombrero cuyo reposo decía 0
      return Math.abs(v - r) > 0.6 ? { e: i, v: Math.sign(v - r) } : null;
    };
    const coger = (x) => { if (esta(x)) { if (!choque) { choque = 1; return { aviso: AIRE.usado }; } return null; } libre(); return { x }; };
    if (cand) {
      const x = lectura(cand.i);
      if (!x) { const u = cand; cand = null; choque = 0; return u.t && t - u.t > 30 ? coger(u.x) : null; }   // un toque rápido
      if (cand.x.v !== x.v || !!cand.x.h !== !!x.h) cand = { i: cand.i, x, t };
      return t - cand.t > 130 && lleva(cand.i) > 60 ? coger(x) : null;
    }
    const i = ax.findIndex((_, k) => !palos.has(k) && lectura(k)); if (i >= 0) cand = { i, x: lectura(i), t };
    return null;
  }
  return { lee, listo: () => !esperando, aMedias: () => !!mitad, otra: libre };
}

// Dibujo del rombo con el botón de ese sitio relleno (vale para cualquier mando)
const PUNTO = { abajo: [10, 16], derecha: [16, 10], izquierda: [4, 10], arriba: [10, 4] };
export function rombo(sitio, encendidos) {
  const c = ROMBO.map((s) => { const [x, y] = PUNTO[s], on = encendidos ? encendidos[s] : s === sitio; return `<circle cx="${x}" cy="${y}" r="3.2" class="${on ? 'lleno' : ''}"/>`; }).join('');
  return `<svg class="rombo" viewBox="0 0 20 20" aria-label="botón de ${sitio || 'la cara'}">${c}</svg>`;
}

// ================= EN LA PÁGINA =================
// Lo de abajo solo corre en el navegador.
const hayPagina = typeof document !== 'undefined';
const leerJSON = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
let guardados = {}, viejo = null; const armados = new Map();
if (hayPagina) {
  const d = leerJSON('submarino-mandos'); viejo = leerJSON('submarino-mando');   // el viejo ni se toca ni se borra
  if (d?.v === 1 && d.mandos && typeof d.mandos === 'object') for (const [id, m] of Object.entries(d.mandos)) { const l = limpiarMapa(m); if (Object.keys(l).length) guardados[id] = l; }
}
// el mapa de un mando: lo suyo guardado, y si no, el de serie. El mismo objeto mientras no cambie.
export function mapaDe(gp, reposo) {
  const clave = `${gp.id}|${gp.index}|${gp.mapping}`; if (armados.has(clave)) return armados.get(clave);
  const serie = deSerie(gp, reposo), mio = guardados[gp.id] || deViejo(viejo, gp), m = mio ? completar(serie, mio) : serie;
  armados.set(clave, m); return m;
}
export const tieneMapa = (gp) => !!guardados[gp?.id];
export function guardarMapa(id, mapa) {   // mapa null: volver a lo de serie
  if (mapa) guardados[id] = limpiarMapa(mapa); else { delete guardados[id]; if (viejo) { viejo = null; try { localStorage.removeItem('submarino-mando'); } catch {} } }
  armados.clear(); try { localStorage.setItem('submarino-mandos', JSON.stringify({ v: 1, mandos: guardados })); } catch {}
}

let usado = false;   // modo mando: se usó el mando lo último
export const enModoMando = () => usado;
export function modo(si) { if (usado === si) return; usado = si; document.body.classList.toggle('mando', si); }

// el mando que manda: el último que se ha tocado (Chrome solo los enseña tras pulsar un botón)
const sondeo = crearSondeo();
// Un toque corto puede caer entero entre dos cuadros (si uno se alarga) y no verse. Por eso se mira también entre cuadros y los toques se guardan hasta que alguien los recoge.
// juntar(lectura, toques guardados) → la lectura con esos toques, y con el botón puesto ese cuadro aunque ya se haya soltado.
export function juntar(m, guardados) {
  if (!m || !guardados?.size) return m; const faltan = [...guardados].filter((k) => !m.l.b[k]); const nuevos = [...new Set([...m.nuevos, ...guardados])];
  return { ...m, nuevos, tocado: true, l: faltan.length ? { ...m.l, b: { ...m.l.b, ...Object.fromEntries(faltan.map((k) => [k, true])) } } : m.l };
}
const toques = new Set(); let deQuien = '';
const mirar = () => { const m = sondeo(navigator.getGamepads ? [...navigator.getGamepads()] : [], mapaDe), q = m ? `${m.gp.index}|${m.gp.id}` : ''; if (q !== deQuien) { deQuien = q; toques.clear(); } if (m) for (const k of m.nuevos) toques.add(k); return m; };
export function sondear() { const m = juntar(mirar(), toques); toques.clear(); return m; }
if (hayPagina && !/[?&]entrecuadros=0/.test(location.search)) setInterval(() => { if (deQuien) mirar(); }, 8);

export function vibrar(gp, fuerza = 0.5, ms = 220) { if (!usado) return; try { gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, fuerza), weakMagnitude: Math.min(1, fuerza * 0.6) })?.catch?.(() => {}); } catch {} }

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
    const n = principal + lado * 2.5 + (dx && lado ? 150 : 0);   // a los lados, antes el de la misma fila que el de encima
    if (n < nota) { nota = n; mejor = el; }
  }
  return mejor;
}

// ---------- el teclado de letras para el nombre y el código ----------
const LETRAS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
export function tecladoHTML() {
  return `<div class="teclado-mando solo-mando"><p class="suave">Elige con la cruceta y ${rombo('abajo')}</p>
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

// ---------- el panel «Mando» (desde el inicio, la sala o la pausa) ----------
// Tres estados: 'menu' (se ve el mando en vivo, qué hace cada botón, y se elige), 'comprobar' (todo lo que se pulsa solo
// enciende su sitio, hasta tenerlo todo) y 'asignar' (pide pieza a pieza). De los tres se sale con teclado (Esc) y ratón.
let panel = null, estado = 'menu', nota = '', asig = null, vistos = new Set(), vistoDe = '', mantenido = 0, ultimo = null, abiertoCon = null;
const TODAS = [...BOTONES, ...['l', 'r'].flatMap((p) => ['izq', 'der', 'arr', 'aba'].map((d) => p + d))];   // 16 botones y 4 lados de cada joystick
const HACIA = { lx: ['a la DERECHA', 'a la IZQUIERDA'], ly: ['hacia ABAJO', 'hacia ARRIBA'], rx: ['a la DERECHA', 'a la IZQUIERDA'], ry: ['hacia ABAJO', 'hacia ARRIBA'] };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nombreCorto = (id) => (String(id || '').replace(/\(.*?\)/g, '').replace(/^[0-9a-f]{3,4}-[0-9a-f]{3,4}-/i, '').trim() || 'Mando').slice(0, 32);
export const panelAbierto = () => !!panel;
export const estadoPanel = () => (panel ? estado : '');
export function abrirPanel() {
  if (panel) return;
  if (document.pointerLockElement) document.exitPointerLock();
  estado = 'menu'; nota = ''; asig = null; vistos = new Set(); vistoDe = ''; mantenido = 0; abiertoCon = document.activeElement;
  panel = document.createElement('div'); panel.id = 'panel-mando'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Mando');
  document.body.appendChild(panel); pintarPanel();
}
export function cerrarPanel() { if (!panel) return; panel.remove(); panel = null; asig = null; estado = 'menu'; if (abiertoCon?.isConnected && abiertoCon !== document.body) enfocar(abiertoCon); abiertoCon = null; }

// el mando entero. Cada pieza lleva data-k; las bolas de los joysticks (data-bola) se mueven con ellos.
const circ = (k, x, y, r) => `<circle class="p" data-k="${k}" cx="${x}" cy="${y}" r="${r}"/>`;
const caja = (k, x, y, w, h, t) => `<rect class="p" data-k="${k}" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/><text x="${x + w / 2}" y="${y + h / 2 + 5}">${t}</text>`;
const flecha = (k, x, y, g) => `<path class="p lado" data-k="${k}" transform="translate(${x} ${y}) rotate(${g})" d="M0 -6 L7 5 L-7 5 Z"/>`;
const joy = (p, x, y) => circ(p === 'l' ? 'L3' : 'R3', x, y, 25) + flecha(p + 'arr', x, y - 35, 0) + flecha(p + 'der', x + 35, y, 90) + flecha(p + 'aba', x, y + 35, 180) + flecha(p + 'izq', x - 35, y, 270) + `<circle class="bola" data-bola="${p}" cx="${x}" cy="${y}" r="13"/>`;
const DIBUJO = `<svg id="mando-dibujo" viewBox="0 0 440 262" aria-label="Tu mando, en vivo"><rect class="cuerpo" x="8" y="62" width="424" height="194" rx="52"/>
  ${caja('L2', 34, 4, 78, 24, 'L2')}${caja('L', 34, 33, 100, 24, 'L')}${caja('R2', 328, 4, 78, 24, 'R2')}${caja('R', 306, 33, 100, 24, 'R')}
  ${caja('cruzArriba', 74, 78, 28, 28, '↑')}${caja('cruzAbajo', 74, 134, 28, 28, '↓')}${caja('cruzIzquierda', 46, 106, 28, 28, '←')}${caja('cruzDerecha', 102, 106, 28, 28, '→')}
  ${circ('arriba', 352, 90, 16)}${circ('izquierda', 324, 118, 16)}${circ('derecha', 380, 118, 16)}${circ('abajo', 352, 146, 16)}
  ${caja('select', 172, 84, 36, 24, '−')}${caja('start', 232, 84, 36, 24, '+')}${joy('l', 160, 196)}${joy('r', 280, 196)}</svg>`;

function pintarPanel() {
  if (!panel) return;
  const gp = ultimo?.gp, tabla = REPARTO.map(([k, q]) => `<tr><td>${ROMBO.includes(k) ? rombo(k) + ' ' + k : esc(k)}</td><td>${esc(q)}</td></tr>`).join('');
  let lado = '';
  if (estado === 'asignar') {
    const k = asig.pasos[asig.paso], palo = HACIA[k], una = asig.pasos.length <= 2;
    lado = `<p class="suave" id="mando-cuenta">${una ? 'Repetir' : 'Asignar'}: ${asig.paso + 1} de ${asig.pasos.length}</p>
      <p class="grande-mando" id="mando-pide">${palo ? `Joystick ${k[0] === 'l' ? 'IZQUIERDO' : 'DERECHO'}:<br>${asig.media ? 'y ahora' : 'llévalo'} <b>${palo[asig.media ? 1 : 0]}</b>` : `Pulsa <b>${esc(NOMBRE[k])}</b>`}</p>
      <p class="aviso-mando" id="mando-aviso">${esc(asig.aviso || '')}</p>
      <div class="fila"><button id="mando-saltar">Mi mando no lo tiene: saltar (S)</button><button id="mando-repetir" ${asig.paso ? '' : 'disabled'}>Repetir el anterior (R)</button><button id="mando-dejar">Dejarlo sin guardar (Esc)</button></div>
      <p class="suave">Solo con el mando: para saltar, mantén un segundo un botón ${palo ? 'cualquiera' : 'ya asignado'}.</p>`;
  } else if (estado === 'comprobar') {
    lado = `<p class="grande-mando" id="mando-pide">Pulsa todo y gira los dos joysticks</p><p id="mando-cuenta"></p><p class="suave" id="mando-faltan"></p>
      <p class="suave">Si se enciende otro sitio, haz clic en el que está mal para repetir solo ese.</p>
      <div class="fila"><button id="mando-parar">Terminar (Esc)</button></div><p class="suave">Solo con el mando: mantén un botón cualquiera dos segundos.</p>`;
  } else {
    lado = `${nota ? `<p class="bien" id="mando-nota">${esc(nota)}</p>` : ''}
      <div class="fila"><button id="mando-asignar" class="grande" ${gp ? '' : 'disabled'}>Asignar todos los botones</button><button id="mando-comprobar" ${gp ? '' : 'disabled'}>Comprobar todo</button><button id="mando-serie" ${gp ? '' : 'disabled'}>Volver a lo de serie</button><button id="mando-listo">Listo</button></div>
      <p class="suave">Si al pulsar un botón se enciende otro sitio, asígnalos. Para repetir solo uno, haz clic en él en el dibujo (en la bola, si es el joystick).</p>
      <table class="reparto">${tabla}</table>`;
  }
  const manda = panel.querySelector('#mando-dibujo') ? null : `<div class="tarjeta"><h2>Mando <span class="suave" id="mando-nombre"></span></h2><div class="dos-mando"><div id="mando-vivo" data-mando tabindex="0">${DIBUJO}<p class="suave" id="mando-llega"></p></div><div id="mando-lado"></div></div>
    <p class="suave" id="mando-pie">Para salir: Start, Esc o «Listo».</p></div>`;
  if (manda) {
    panel.innerHTML = manda;
    panel.querySelector('#mando-dibujo').addEventListener('click', (ev) => {   // repetir una pieza sola
      const el = ev.target.closest('[data-k], [data-bola]'); if (!el || estado === 'asignar' || !ultimo) return;
      const p = el.dataset.bola || (el.classList.contains('lado') ? el.dataset.k[0] : ''); empezarAsignar(p ? [p + 'x', p + 'y'] : [el.dataset.k]);
    });
  }
  panel.dataset.estado = estado;
  panel.querySelector('#mando-lado').innerHTML = lado;
  panel.querySelector('#mando-pie').style.visibility = estado === 'menu' ? '' : 'hidden';
  const al = (id, f) => panel.querySelector(id)?.addEventListener('click', f);
  al('#mando-asignar', () => empezarAsignar(PIEZAS)); al('#mando-comprobar', () => empezarComprobar()); al('#mando-listo', cerrarPanel);
  al('#mando-serie', () => { if (!ultimo) return; guardarMapa(ultimo.gp.id, null); vistos.clear(); alMenu('Vuelto a como viene de serie.'); });
  al('#mando-saltar', saltar); al('#mando-repetir', repetir); al('#mando-dejar', () => alMenu('Sin cambios: no se ha guardado nada.')); al('#mando-parar', () => alMenu());
  if (estado === 'menu') enfocar(panel.querySelector('#mando-vivo')); else document.activeElement?.blur?.();
  pintarVivo();
}
function alMenu(txt = '') { estado = 'menu'; asig = null; nota = txt; pintarPanel(); }
function empezarComprobar() { estado = 'comprobar'; asig = null; vistos = new Set(); mantenido = 0; pintarPanel(); }
function empezarAsignar(pasos, ya = false) {
  const { gp } = ultimo, sola = pasos.length <= 2;
  estado = 'asignar'; asig = { id: gp.id, index: gp.index, pasos, paso: 0, sola, mapa: sola ? { ...mapaDe(gp) } : {}, serie: deSerie(gp, ultimo.reposo), reposo: ultimo.reposo, cap: crearCaptador(ultimo.reposo, ya), aviso: '', media: false };
  pintarPanel();
}
function seguir() {
  asig.media = false; asig.aviso = '';
  if (++asig.paso < asig.pasos.length) return pintarPanel();
  const { id, mapa, sola } = asig, n = Object.keys(mapa).length; if (n) guardarMapa(id, mapa);
  if (!n) return alMenu('Sin cambios: lo has saltado todo.');
  if (sola) return alMenu('Guardado.');
  empezarComprobar();   // y ahora a verlo todo encenderse en su sitio
}
function saltar() { if (!asig) return; asig.cap.otra(); seguir(); }
function repetir() {
  if (!asig || !asig.paso) return;
  asig.paso--; if (!asig.sola) delete asig.mapa[asig.pasos[asig.paso]]; asig.cap.otra(); asig.media = false; asig.aviso = ''; pintarPanel();
}
// una pieza repetida sola que ya era de otra: se cambian entre ellas
function poner(k, x) {
  const m = asig.mapa;
  if (asig.sola) { const antes = m[k]; for (const o of PIEZAS) if (o !== k && PALANCAS.includes(o) === PALANCAS.includes(k) && mismaEntrada(m[o], x)) { if (antes) m[o] = antes; else delete m[o]; } }
  m[k] = x;
}

const llega = (gp) => [...gp.buttons.map((q, i) => (q.pressed || q.value > 0.5 ? `botón ${i}` : '')).filter(Boolean), ...gp.axes.map((v, i) => (Math.abs(v) > 0.3 && Math.abs(v) <= 1.05 ? `eje ${i} (${v.toFixed(1)})` : '')).filter(Boolean)].join(', ') || 'nada';
function pintarVivo() {
  if (!panel) return;
  const pon = (id, t) => { const el = panel.querySelector(id); if (el && el.textContent !== t) el.textContent = t; };
  const gp = ultimo?.gp, l = ultimo?.l;
  pon('#mando-nombre', gp ? `· ${nombreCorto(gp.id)}${tieneMapa(gp) ? ' (asignado por ti)' : ''}` : '');
  pon('#mando-llega', gp ? `Llega del mando: ${llega(gp)}` : asig ? 'Se ha desconectado. Enciéndelo y pulsa un botón: se sigue donde ibas.' : 'No veo ningún mando. Enciéndelo y pulsa un botón con esta ventana delante.');
  const on = new Set(gp ? BOTONES.filter((k) => l.b[k]) : []), bolas = { l: [l?.lx || 0, l?.ly || 0], r: [l?.rx || 0, l?.ry || 0] };
  for (const p of ['l', 'r']) { const [x, y] = bolas[p]; if (x > 0.7) on.add(p + 'der'); if (x < -0.7) on.add(p + 'izq'); if (y > 0.7) on.add(p + 'aba'); if (y < -0.7) on.add(p + 'arr'); }
  if (estado !== 'asignar') for (const k of on) vistos.add(k);
  const pide = asig?.pasos[asig.paso], pideK = HACIA[pide] ? pide[0] + { x: ['der', 'izq'], y: ['aba', 'arr'] }[pide[1]][asig.media ? 1 : 0] : pide;
  const hecha = (k) => { if (!asig) return vistos.has(k); if (BOTONES.includes(k)) return !asig.sola && !!asig.mapa[k]; return !asig.sola && !!asig.mapa[k[0] + (/izq|der/.test(k) ? 'x' : 'y')]; };
  for (const el of panel.querySelectorAll('[data-k]')) {
    const k = el.dataset.k, c = el.classList; c.toggle('on', !asig && on.has(k)); c.toggle('ok', hecha(k)); c.toggle('pide', k === pideK);
  }
  for (const el of panel.querySelectorAll('[data-bola]')) { const [x, y] = asig ? [0, 0] : bolas[el.dataset.bola]; el.setAttribute('transform', `translate(${(x * 14).toFixed(1)} ${(y * 14).toFixed(1)})`); }
  if (estado === 'comprobar') {
    const faltan = TODAS.filter((k) => !vistos.has(k)), LADO = { izq: 'a la izquierda', der: 'a la derecha', arr: 'arriba', aba: 'abajo' };
    pon('#mando-cuenta', `Comprobado: ${TODAS.length - faltan.length} de ${TODAS.length}`);
    pon('#mando-faltan', faltan.length ? 'Falta: ' + faltan.map((k) => NOMBRE[k] || `joystick ${k[0] === 'l' ? 'izquierdo' : 'derecho'} ${LADO[k.slice(1)]}`).join(' · ') : '');
    if (!faltan.length) alMenu('Todo comprobado: cada botón y los dos joysticks, en su sitio.');
  }
}
// El panel recibe en cada cuadro lo que sondea el juego (o null si no hay mando). Devuelve true si el mando puede moverse por él.
export function manejarPanel(m, lista, t) {
  if (!panel) return false;
  const habia = !!ultimo, cambia = m && ultimo && m.gp.id !== ultimo.gp.id;
  if (asig) {
    // se asigna UN mando: el que se eligió. Si aún no se ha hecho nada y se toca otro, ese.
    if (m?.tocado && !asig.paso && !asig.media && (m.gp.index !== asig.index || m.gp.id !== asig.id)) { ultimo = m; empezarAsignar(asig.pasos, true); }
    const gp = lista.find((g) => g && g.connected !== false && g.id === asig.id && g.index === asig.index) || lista.find((g) => g && g.connected !== false && g.id === asig.id);
    if (!gp) { ultimo = null; pintarVivo(); return false; }
    if (gp.index !== asig.index || !ultimo) { asig.index = gp.index; asig.cap = crearCaptador(asig.reposo); asig.media = false; }
    ultimo = { gp, l: leer(gp, mapaDe(gp)), reposo: asig.reposo };
    const k = asig.pasos[asig.paso], palos = new Set(PALANCAS.map((p) => (asig.mapa[p] || asig.serie[p])?.e).filter((e) => e != null && !Object.values(asig.mapa).some((x) => x.v != null && x.e === e)));
    const r = asig.cap.lee(gp, t, k, asig.mapa, { palos, repite: asig.sola });
    if (r?.x) { poner(k, r.x); seguir(); } else if (r?.saltar) seguir();
    else if (r?.media) { asig.media = true; asig.aviso = ''; pintarPanel(); } else if (r?.aviso) { asig.aviso = r.aviso; asig.media = asig.cap.aMedias(); pintarPanel(); }
    else pintarVivo();
    return false;
  }
  ultimo = m; const de = m ? `${m.gp.index}|${m.gp.id}` : '';
  if (m && de !== vistoDe) { vistoDe = de; vistos = new Set(); }
  if (habia !== !!m || cambia) { if (estado === 'comprobar' && !m) estado = 'menu'; if (cambia) nota = ''; pintarPanel(); }
  pintarVivo();
  if (!panel || estado !== 'comprobar') return !!panel && !!m;
  // comprobando no se navega (todo se prueba): mantener dos segundos un botón cualquiera sale
  if (!m.gp.buttons.some((q) => q.pressed)) mantenido = t; else if (!mantenido) mantenido = t;
  if (t - mantenido > 2000) alMenu();
  return false;
}
// Con el panel abierto, el teclado es suyo: nada llega al juego (este módulo se carga antes, así que oye primero).
if (hayPagina) addEventListener('keydown', (ev) => {
  if (!panel) return;
  ev.stopImmediatePropagation(); const k = ev.key.toLowerCase();
  if (k === 'escape') { ev.preventDefault(); return estado === 'menu' ? cerrarPanel() : alMenu(estado === 'asignar' ? 'Sin cambios: no se ha guardado nada.' : ''); }
  if (estado === 'asignar' && !ev.repeat && k === 's') saltar();
  if (estado === 'asignar' && !ev.repeat && k === 'r') repetir();
});
