// Cota 400 otra vez: sin luz ni aire, con las puertas como quedaron, tres botellas que también se respiran, y el Eco mira en los escondites.
import { sitioLibre } from './mapa.js';
import { lim, red, dist, azar, elige, suceso, nuevoObjeto, ocupa, apunta } from './comun.js';
import { cambia, entraEco, nidoDe } from './eco.js';
export const BOTELLAS = 3, TRAGO = 34;
// Un sitio de cada fila: cerca, a medio camino y al fondo
const SITIOS = [[{ x: 11.6, z: 2.1 }, { x: 12.6, z: -5.4 }], [{ x: 24.6, z: -2.4 }, { x: 18.6, z: 6.3 }], [{ x: 32.6, z: -4.3 }, { x: 24.6, z: -8 }, { x: 26.2, z: 7.4 }]];
const MAS = [[{ x: 23.6, z: 1.9 }], [{ x: 19.6, z: 0.4 }, { x: 8.4, z: -2.1 }]];
export function empiezaVuelta(e, mapas) {
  const N = e.noche, m = mapas.cota400, r = e.r; N.vuelta = true;
  [...SITIOS, ...(r.mas ? MAS : [])].forEach((l) => { const p = elige(e, l), q = sitioLibre(m, null, p.x, p.z, 0.28, 2) || m.salida; nuevoObjeto(e, { tipo: 'botella', peso: 0.4, aire: 100, lugar: 'cota400', x: red(q.x), z: red(q.z) }); });
  const l = m.escondites.map((s) => s.id).filter((id) => id !== 'e_mue'); N.arrancadas = []; for (let k = 0; k < 3 && l.length > 5; k++) N.arrancadas.push(l.splice(Math.floor(azar(e) * l.length), 1)[0]);   // taquillas arrancadas: ya no esconden
  entraEco(e, mapas, 'cota400', nidoDe(mapas, 'cota400')); r.eco.calma = e.t + 20;
}
export const arrancada = (e, lugar, id) => lugar === 'cota400' && !!e.noche?.vuelta && !!e.noche.arrancadas?.includes(id);
export const repuesta = (e, mapas) => { const p = SITIOS[0][0], q = sitioLibre(mapas.cota400, null, p.x, p.z, 0.28, 2) || mapas.cota400.salida; return { tipo: 'botella', peso: 0.4, aire: 100, lugar: 'cota400', x: red(q.x), z: red(q.z) }; };
// Un trago: llena los pulmones y le falta a la subida
export function respira(e, i, o) { const j = e.jugadores[i]; if (!(o.aire > 0) || j.aire > 85) return false; o.aire = Math.max(0, o.aire - TRAGO); j.aire = 100; suceso(e, 'respira', { i, obj: o.id }); return true; }

// Tras escuchar: si ha oído algo hace poco, mira en los escondites de donde sonó. La primera vez abre uno vacío: es el aviso
export function buscaEscondite(e, mapas) {
  const c = e.eco, r = e.r.eco, m = mapas[c.lugar]; if (c.lugar !== 'cota400' || !r.u || e.t - (r.tOye ?? -99) > 25 || r.mirado === r.tOye) return false;
  const vivos = m.escondites.filter((s) => !arrancada(e, c.lugar, s.id)), vacio = (s) => !ocupa(e, c.lugar, s.id); let s;
  if (!e.r.avisoEsc) { s = vivos.filter((q) => vacio(q) && dist(q, c) < 12).sort((a, b) => dist(a, c) - dist(b, c))[0]; if (!s) return false; }
  else { s = vivos.filter((q) => dist(q, r.u) < 3).sort((a, b) => dist(a, r.u) - dist(b, r.u))[0]; r.mirado = r.tOye; if (!s) return false; }
  const q = sitioLibre(m, null, s.x + Math.cos(s.rot) * 0.7, s.z + Math.sin(s.rot) * 0.7, 0.35, 1.5); if (!q) return false; cambia(e, 'acecha'); c.meta = { x: red(q.x), z: red(q.z) }; r.hus = { id: s.id, t: 0 }; return true;
}
export function llegaEscondite(e, mapas) { const c = e.eco, s = mapas[c.lugar].escondites.find((q) => q.id === e.r.eco.hus.id); c.rot = Math.atan2(s.z - c.z, s.x - c.x); suceso(e, 'husmea', { lugar: c.lugar, x: s.x, z: s.z, escondite: s.id }); }
export function abreEscondite(e, mapas, agarra) {   // 3 s delante, y lo abre
  const c = e.eco, r = e.r.eco, h = r.hus; if (e.t - h.t < 3) return; r.hus = null; e.r.avisoEsc = 1; const s = mapas[c.lugar].escondites.find((q) => q.id === h.id); suceso(e, 'ruido', { lugar: c.lugar, x: s.x, z: s.z, m: 10, de: 'eco' });
  const k = e.jugadores.findIndex((j) => !j.fuera && j.estado === 'escondido' && j.lugar === c.lugar && j.escondite === h.id); if (k >= 0) agarra(e, k); else { c.meta = null; cambia(e, 'ronda'); }
}
