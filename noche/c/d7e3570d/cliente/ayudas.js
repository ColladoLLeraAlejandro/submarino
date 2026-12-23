// Lo que hace falta saber, cuando hace falta y en pocas palabras: las teclas de cada puesto y las sueltas, de qué lado contesta la baliza
// y en qué sala está lo que falta. Cada cosa deja de decirse cuando ya se ha hecho unas veces (se recuerda en el navegador).
import { rombo, enModoMando } from './mando.js';
import { enModoDedos } from './tactil.js';
const CLAVE = 'submarino2-sabe'; let s = {}; try { s = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch {}
export const sabe = (id) => s[id] || 0;
export function aprende(id) { if (sabe(id) > 8) return; s[id] = sabe(id) + 1; try { localStorage.setItem(CLAVE, JSON.stringify(s)); } catch {} }

// [qué, teclas, botones del mando (con * delante, su sitio en el rombo), qué hace, cómo se nota que se ha usado]
const eje = (k) => (e) => Math.abs(e[k]) > 0.4, SALIR = ['salir', ['E'], ['*derecha'], 'levantarte', () => false];
const PUESTO = {
  timon: [['girar', ['A', 'D'], ['Palanca izq.'], 'girar', eje('ax')], ['hundir', ['W', 'S'], [], 'hundir y subir', eje('az')], ['motor', ['Rueda'], ['Cruceta'], 'motor', (e) => !!(e.rueda || e.cruzV)], ['ping', ['Espacio'], ['*izquierda'], 'ping: contesta la baliza', (e) => e.golpear], SALIR],
  profundidad: [['hundir', ['W', 'S'], ['Palanca izq.'], 'hundir y subir', eje('az')], SALIR],
  energia: [['elegir', ['A', 'D'], ['Palanca ← →'], 'elegir', eje('ax')], ['dar', ['W', 'S'], ['Palanca ↑ ↓'], 'subir y bajar', eje('az')], ['mover', ['E'], ['*abajo'], 'moverla de golpe', (e) => e.usar?.toque], ['salir', ['Q'], ['*derecha'], 'soltar', () => false]],
  escucha: [['oir', ['Ratón'], ['Palanca izq.'], 'girar los cascos', (e) => Math.abs(e.giro) > 0.02 || Math.abs(e.ax) > 0.4], SALIR],
  mapa: [SALIR],
};
const SUELTA = {
  clic: [['Clic'], [], 'para mirar'], andar: [['W', 'A', 'S', 'D'], ['Palanca izq.'], 'andar'], linterna: [['F'], ['*izquierda'], 'linterna'], agachar: [['C'], ['*derecha'], 'agacharte: no se te oye'], hueco: [['C'], ['*derecha'], 'agacharte: por ahí se pasa a gatas'],
  soltar: [['G'], ['*arriba'], 'soltar · mantén: tirar'], correr: [['Mayús'], ['Gatillo izq.'], 'correr: se te oye'],
};
const HOJA = [['Andar', ['W', 'A', 'S', 'D'], ['Palanca izq.']], ['Mirar', ['Ratón'], ['Palanca der.']], ['Usar, abrir, coger', ['E'], ['*abajo']], ['Lo que cuesta, y sin golpe', ['Mantén', 'E'], ['Mantén', '*abajo']], ['Correr', ['Mayús'], ['Gatillo izq.']], ['Agacharte', ['C'], ['*derecha']], ['Asomarte', ['Q', 'R'], ['L', 'R']], ['Linterna', ['F'], ['*izquierda']], ['Soltar; mantén, tirar', ['G'], ['*arriba']], ['Cerrar el micro', ['M'], ['Select']], null,
  ['Al timón: girar', ['A', 'D'], ['Palanca izq.']], ['Hundir y subir', ['W', 'S'], ['Palanca izq.']], ['Más o menos motor', ['Rueda'], ['Cruceta']], ['Ping', ['Espacio'], ['*izquierda']], ['Levantarte', ['E'], ['*derecha']]];
export const cap = (k) => { const n = document.createElement('span'); if (k[0] === '*') { n.className = 'boton'; n.innerHTML = rombo(k.slice(1)); } else { n.className = 'tecla'; n.textContent = k; } return n; };
// la hoja de la pausa
export function nodosTeclas(h) { const m = enModoMando(); return h('section.hoja', {}, h('dl', {}, ...HOJA.flatMap((f) => (f ? [h('dt', {}, f[0]), h('dd', {}, ...f[m ? 2 : 1].map(cap))] : [h('dt.hueco', {}), h('dd', {})])))); }

export function crearAyudas(raiz) {
  let izq = -0.86;   // hasta dónde llega la señal por la izquierda: con el paso de la lección puesto, no se mete debajo
  const p = document.createElement('p'), eco = document.createElement('div'); p.className = 'ayuda'; eco.className = 'vuelve'; eco.innerHTML = '<i></i><i></i><b></b><span></span>'; raiz.append(p, eco); const letra = eco.lastChild;
  let pintado = '', sitio = '', veces = {}, antes = {}, suelta = '', desde = 0, visto = {}, camina = 0, sinRaton = 0, toque = -1, ultPing = null, lado = 0, hasta = 0, primera = false, dicho = '', deDicho = '', hastaDicho = 0, tLuz = -99;
  const pinta = (filas) => { const m = enModoMando(), k = enModoDedos() ? '' : filas.map((f) => f[0]).join() + (filas.length ? m : ''); if (k === pintado) return; pintado = k; p.classList.toggle('ver', !!k); if (!k) return;
    p.replaceChildren(...filas.filter((f) => !m || f[2].length || !f[1].length || f[1][0] === 'Clic').map((f) => { const g = document.createElement('span'); g.className = 'grupo'; g.append(...(m && f[2].length ? f[2] : f[1]).map(cap), f[3]); return g; })); };
  const una = (id) => [[id, ...SUELTA[id]]];
  function puesto(tipo, ent, leccion = false) {
    if (leccion) { sitio = tipo; return pinta((PUESTO[tipo] || []).filter((f) => f[0] === 'salir')); }   // las demás teclas las dice el paso
    if (sitio !== tipo) { sitio = tipo; veces = {}; antes = {}; aprende('en:' + tipo); }
    const l = PUESTO[tipo] || []; for (const f of l) { const v = !!f[4](ent); if (v && !antes[f[0]]) veces[f[0]] = (veces[f[0]] || 0) + 1; antes[f[0]] = v; }
    pinta(sabe('en:' + tipo) > 3 ? l.filter((f) => tipo === 'energia' && f[0] === 'salir') : l.filter((f) => !(veces[f[0]] >= 3)));
  }
  // una a la vez, unos segundos, y solo cuando toca
  // una frase sin tecla, la primera vez que viene al caso
  const di = (id, texto, t, max = 1) => { if (sabe(id) >= max) return; dicho = texto; deDicho = id; hastaDicho = t + 15; };   // cuenta como dicha cuando se ve
  // Una ayuda a la vez, y la de peligro gana: mientras tanto no sale nada, y lo que se calla no cuenta como enseñado
  function callar(yo, t) { if (suelta && t - desde < 2.5 && visto[suelta]) visto[suelta]--; suelta = ''; camina = 0; antes.postura = yo.postura; antes.corre = yo.corriendo; pinta([]); }
  function sueltas({ e, j, yo, ent, mapa, t, dt, raton }) {
    sitio = ''; const corta = e.parada === 'grieta' && yo.lugar === 'sub' && !(e.sub.energia?.motor > 0) && e.jugadores.some((o) => o.lugar === 'grieta' && String(o.usando || '').startsWith('nervio')); if (corta && !antes.corta) di('motor-grieta', 'Están cortando: con el motor dado, tardan la mitad', t, 3); antes.corta = corta; sinRaton = raton ? 0 : sinRaton + dt; if (sinRaton > 0.8 && !enModoMando()) return pinta(una('clic')); if (j.estado !== 'vivo') { suelta = ''; return pinta([]); }
    if (dicho && t >= hastaDicho) dicho = ''; if (dicho && deDicho) { aprende(deDicho); deDicho = ''; hastaDicho = t + 7; } if (dicho) return pinta([[dicho, [], [], dicho]]);
    camina = yo.andando && !yo.corriendo ? camina + dt : camina; if (yo.andando && camina > 1.5 && !sabe('andar')) aprende('andar');
    for (const [k, si] of [['linterna', ent.linterna && yo.linterna], ['agachar', yo.postura === 'agachado' && antes.postura === 'pie'], ['soltar', j.lleva && (ent.soltar || ent.tirar)], ['correr', yo.corriendo && !antes.corre]]) if (si) aprende(k); antes.postura = yo.postura; antes.corre = yo.corriendo;
    const cerca = e.eco?.lugar === yo.lugar && Math.hypot(e.eco.x - yo.x, e.eco.z - yo.z) < 14, gatas = yo.postura === 'pie' && mapa?.puertas.some((q) => q.tipo === 'conducto' && Math.hypot(q.x - yo.x, q.z - yo.z) < 1.5);
    const luz = !yo.linterna && sabe('linterna') < 2 && (suelta === 'linterna' ? t - desde < 8 : t - tLuz > 25), aqui = yo.lugar === 'sub'; if (suelta === 'linterna') tLuz = t;   // si no la enciende, se calla un rato y deja sitio a las demás
    const toca = luz && aqui && e.fase === 'parada' ? 'linterna' : !sabe('andar') ? 'andar' : luz && (!aqui || !e.sub.energia?.luces) ? 'linterna' : sabe('agachar') < 3 && gatas ? 'hueco' : sabe('agachar') < 2 && cerca && yo.postura === 'pie' ? 'agachar' : j.lleva && sabe('soltar') < 2 ? 'soltar' : camina > 6 && yo.andando && sabe('correr') < 2 ? 'correr' : '';
    if (toca !== suelta && (!toca || t - desde > 1.2)) { suelta = toca; desde = t; if (toca) visto[toca] = (visto[toca] || 0) + 1; }
    pinta(suelta && (suelta === 'andar' || (suelta === 'correr' ? visto.correr <= 2 && t - desde < 4 : visto[suelta] <= 3 && t - desde < 8)) ? una(suelta) : []);
  }
  // Tras un ping la baliza contesta cada 2 s, cuatro veces, como en el sonido: el pulso sale en el cristal donde está, o en el borde si queda fuera. No es fija: hay que volver a preguntar
  function baliza(e, yo, delante, t) {
    const tp = e.t - (e.sub.ping ?? -99), n = delante && e.fase === 'bajada' && tp >= 0.9 && tp < 8 ? Math.floor((tp - 0.9) / 2) : -1;
    if (n >= 0 && n !== toque) { lado = e.sub.baliza || 0; hasta = t + 1.9; if (ultPing !== e.sub.ping) { ultPing = e.sub.ping; primera = sabe('baliza') < 4; aprende('baliza'); } eco.classList.remove('va'); void eco.offsetWidth; eco.classList.add('va'); } toque = n;
    if (!delante || t > hasta) { eco.classList.remove('va'); return; }
    const c = yo.camara, a = Math.atan2(Math.sin(lado - (e.sub.rumbo || 0) - c.rot), Math.cos(lado - (e.sub.rumbo || 0) - c.rot)), alto = Math.tan((c.fov || 74) * Math.PI / 360), ancho = alto * innerWidth / innerHeight, x = Math.abs(a) < 1.4 ? Math.tan(a) / ancho : Math.sign(a) * 9, fuera = x > (izq > -0.8 ? 0.78 : 0.86) || x < izq;
    eco.style.left = `${50 + 50 * Math.max(izq, Math.min(izq > -0.8 ? 0.78 : 0.86, x))}%`; eco.style.top = `${Math.max(22, Math.min(60, 38 + 50 * Math.tan(c.mira || 0) / alto))}%`; eco.dataset.lado = fuera ? (a < 0 ? 'izq' : 'der') : '';
    const que = !primera && !fuera ? '' : fuera ? (a < 0 ? '‹ baliza' : 'baliza ›') : Math.abs(a) < 0.12 ? 'baliza, de frente' : 'baliza'; if (letra.textContent !== que) letra.textContent = que;
  }
  // La misma señal, sobre algo del barco que pide el objetivo y no se encuentra: encima si se ve, o en el borde. m: { x, y, z, nombre } o nada
  let mToque = -9, marcando = false;
  function marca(yo, m, t) {
    if (!m) { if (marcando) { marcando = false; mToque = -9; eco.classList.remove('va'); } return false; } marcando = true;
    if (t - mToque > 2) { mToque = t; eco.classList.remove('va'); void eco.offsetWidth; eco.classList.add('va'); }
    const c = yo.camara, dx = m.x - c.x, dz = m.z - c.z, b = Math.atan2(dz, dx) - c.rot, a = Math.atan2(Math.sin(b), Math.cos(b)), alto = Math.tan((c.fov || 74) * Math.PI / 360), ancho = alto * innerWidth / innerHeight, x = Math.abs(a) < 1.4 ? Math.tan(a) / ancho : Math.sign(a) * 9, fuera = x > (izq > -0.8 ? 0.78 : 0.86) || x < izq, baja = (c.mira || 0) - Math.atan2((m.y ?? 1) - (c.y ?? 1.62), Math.hypot(dx, dz) || 0.1);
    eco.style.left = `${50 + 50 * Math.max(izq, Math.min(izq > -0.8 ? 0.78 : 0.86, x))}%`; eco.style.top = `${fuera ? 45 : Math.max(16, Math.min(74, 50 + 50 * Math.tan(Math.max(-1.3, Math.min(1.3, baja))) / alto))}%`; eco.dataset.lado = fuera ? (a < 0 ? 'izq' : 'der') : '';
    const que = fuera ? (a < 0 ? `‹ ${m.nombre}` : `${m.nombre} ›`) : m.nombre + (m.lejos && Math.hypot(dx, dz) > 3 ? ` · ${Math.round(Math.hypot(dx, dz))} m` : ''); if (letra.textContent !== que) letra.textContent = que; return true;
  }
  return { margen(paso) { izq = paso && !enModoDedos() ? -0.16 : -0.86; }, callar, marca, puesto, sueltas, baliza, di, nada() { pinta([]); }, limpiar() { sitio = suelta = dicho = ''; toque = -1; hasta = 0; sinRaton = 0; pinta([]); eco.classList.remove('va'); } };
}

// ---------- en qué sala está lo que falta ----------
const ELLA = /^(cocina|nevera|bodega|galería|enfermería|cubierta|oficina|cámara|escucha)/, ASI = { 'Máquinas': 'en máquinas', 'Comunicaciones': 'en comunicaciones', 'Generador': 'en la sala del generador', 'Lo que guarda': 'en el osario' };
export const enSala = (nombre) => { if (ASI[nombre]) return ASI[nombre]; const n = nombre[0].toLowerCase() + nombre.slice(1); return /^(la|el) /.test(n) ? `en ${n}` : `en ${ELLA.test(n) ? 'la' : 'el'} ${n}`; };
const NUM = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis'], PIDE = { baterias: ['bateria'], cintas: ['bateria', 'cinta'], botellas: ['botella'], cofre: ['cofre'], llaves: ['llave'] };
export function donde(e, mapas) {
  const id = e.objetivo?.id, lugar = e.parada, m = mapas[lugar]; if (!m) return ''; const de = (o, mm = m) => { const r = mm.salas.find((q) => q.id === o.sala) || mm.salas.find((q) => o.x >= q.x0 && o.x <= q.x1 && o.z >= q.z0 && o.z <= q.z1); return r?.nombre ? enSala(r.nombre) : ''; };
  const cosas = (tipo) => m.cosas.filter((c) => c.tipo === tipo), junta = (l) => [...new Set(l.filter(Boolean))].slice(0, 2).join(' y ');
  if (id === 'rescatar') { const j = e.jugadores.find((q) => !q.fuera && q.estado === 'capullo'); const s = j && mapas[j.lugar] && de({ x: j.x, z: j.z }, mapas[j.lugar]); return s ? `${j.nombre} está ${s}` : ''; }
  if (id === 'generador' || id === 'palanca' || id === 'corazon') { const s = junta(cosas(id).map((c) => de(c))); return s && `Está ${s}`; }
  let l = []; if (id === 'nervios') l = cosas('nervio').filter((c) => !e.puertas[lugar]?.[c.id]?.abierta).map((c) => de(c));
  else if (PIDE[id]) { l = e.objetos.filter((o) => PIDE[id].includes(o.tipo) && o.lugar === lugar && o.de == null && !o.puesto).map((o) => de({ x: o.x, z: o.z })); if (id === 'cintas' && !e.r.sacado) l.push(...cosas('cinta').map((c) => de(c))); }
  const s = junta(l), n = Math.min(l.length, id === 'llaves' ? 2 : 9); if (!s) return ''; if (id === 'cofre') return `Está ${s}`; const u = id === 'nervios' ? ['', 'uno'][n] || NUM[n] : NUM[n]; return `${n === 1 ? 'Queda' : 'Quedan'} ${u || n}: ${s}`;
}
