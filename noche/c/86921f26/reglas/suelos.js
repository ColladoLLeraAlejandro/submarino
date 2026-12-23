// Lo que suena al pisar: moqueta, madera y cristal (La Perla) y los hilos (La Grieta).
import { gente, red, suceso, efiJ, apunta, enPie, OYE } from './comun.js';
import { ruido, cambia } from './eco.js';
const en = (s, p) => p.x >= s.x0 && p.x <= s.x1 && p.z >= s.z0 && p.z <= s.z1;
const ORDEN = ['cristal', 'moqueta', 'madera'];
export function sueloEn(mapa, x, z) { if (!mapa.suelos) return null; let s = null; for (const q of mapa.suelos) if (q.tipo !== 'hilo' && en(q, { x, z }) && (!s || ORDEN.indexOf(q.tipo) < ORDEN.indexOf(s))) s = q.tipo; return s; }
// Hilos que hay ahora: los de siempre y los que despierta cada nervio cortado
export function hilos(e, mapas, lugar) { const m = mapas[lugar]; let l = (m.suelos || []).filter((s) => s.tipo === 'hilo'); if (m.suelosTras) for (const k in m.suelosTras) if (e.puertas[lugar]?.[k]?.abierta) l = l.concat(m.suelosTras[k]); return l; }
export function pisada(e, i, mapas) {   // metros a los que suena este paso
  const j = e.jugadores[i], s = sueloEn(mapas[j.lugar], j.x, j.z), m = OYE[j.postura]; if (!s) return m;
  if (s === 'moqueta') return m * 0.4; if (s === 'madera') return m * 1.5;
  const x = efiJ(e, i); if (e.t - (x.tCr || -9) > 0.7) { x.tCr = e.t; suceso(e, 'cristal', { lugar: j.lugar, x: j.x, z: j.z }); apunta(e, i, 'cristales'); } return Math.max(11, m);
}
// Un hilo le da el sitio, a cualquier distancia; no la caza. Agachado y despacio no tiembla
export function pasoHilos(e, mapas) {
  if (e.fase !== 'parada' || !mapas[e.parada].suelos?.some((s) => s.tipo === 'hilo')) return; const l = hilos(e, mapas, e.parada), c = e.eco, r = e.r.eco;
  e.jugadores.forEach((j, i) => {
    if (!enPie(j) || j.lugar !== e.parada || !j.anda || j.postura === 'agachado' || j.postura === 'gatas') return; const x = efiJ(e, i); if (e.t - (x.tHi || -9) < (gente(e) < 3 ? 5 : 2.5) || !l.some((s) => en(s, j))) return;
    x.tHi = e.t; const primero = !e.r.hilo; e.r.hilo = 1; suceso(e, 'hilo', { lugar: j.lugar, x: j.x, z: j.z, primero: primero || undefined }); apunta(e, i, 'hilos'); e.r.tinq = e.r.tev = e.t;
    if (c.lugar === j.lugar && ['ronda', 'escucha', 'acecha'].includes(c.estado) && e.t > (r.calma || 0)) { r.u = { x: red(j.x), z: red(j.z) }; r.tOye = e.t; r.hus = null; c.meta = { ...r.u }; cambia(e, 'acecha'); }
  });
}
