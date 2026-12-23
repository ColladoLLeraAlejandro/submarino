// La Grieta: tres nervios sujetan el barco. Cada uno que se corta da un tirón, despierta hilos y cambia el camino de vuelta.
import { gente, enPie, red, lim, dist, entre, elige, suceso, efiJ, apunta, azar } from './comun.js';
import { ruido, cambia, nidoDe } from './eco.js';
import { salaEn, sitioLibre } from './mapa.js';
import { corta } from './separa.js';
export const NERVIO = { dura: 9, seis: 1.7 };
export const nervios = (mapas) => mapas.grieta.cosas.filter((c) => c.tipo === 'nervio');
export function empiezaGrieta(e, mapas) { for (const c of nervios(mapas)) e.puertas.grieta[c.id] = { abierta: false, golpe: 0, rota: false }; e.r.nerv = 0; e.r.tpared = e.t + 40; }
export const quedan = (e) => 3 - (e.r.nerv || 0);
// Segundos que faltan para una persona. Entre dos, la mitad; con el motor tirando desde el barco, la mitad
export const falta = (e, p) => (1 - p.golpe) * NERVIO.dura * (gente(e) > 4 ? NERVIO.seis : 1) * (e.sub.energia.motor > 0 ? 0.5 : 1);
export function cortaNervio(e, i, c, dt, mapas, suena) {
  const p = e.puertas.grieta[c.id], j = e.jugadores[i]; if (!p || p.abierta) return false; if (suena) ruido(e, mapas, 'grieta', c.x, c.z, 7, i);
  p.golpe = red(Math.min(1, p.golpe + lim(dt || 0.05, 0, 0.25) / (NERVIO.dura * (gente(e) > 4 ? NERVIO.seis : 1) * (e.sub.energia.motor > 0 ? 0.5 : 1))), 1e4); if (p.golpe < 1) return true;
  p.abierta = true; e.r.nerv++; for (const o of e.jugadores) if (o.usando === c.id) o.usando = null; apunta(e, i, 'nervios'); suceso(e, 'nervio', { id: c.id, quedan: quedan(e), x: c.x, z: c.z }); suceso(e, 'casco', { u: red(azar(e)), fuerza: 1 }); e.r.tinq = e.r.tev = e.t;
  ruido(e, mapas, 'grieta', c.x, c.z, 13, 'nervio'); const q = e.eco; if (q.lugar === 'grieta' && ['ronda', 'escucha', 'acecha'].includes(q.estado)) { e.r.eco.u = { x: c.x, z: c.z }; e.r.eco.tOye = e.t; q.meta = sitioLibre(mapas.grieta, null, c.x, c.z, 0.35, 2) || q.meta; cambia(e, 'acecha'); }
  if (e.r.nerv < 3) corta(e, mapas, 'grieta'); else e.r.ofr = true; return true;
}
export function pasoGrieta(e, dt, mapas) {   // voces en las paredes: nunca es él, y siempre algo ya dicho
  if (e.fase !== 'parada' || e.parada !== 'grieta' || e.t < e.r.tpared) return; e.r.tpared = e.t + entre(e, 28, 50); const l = e.jugadores.filter((j) => enPie(j) && j.lugar === 'grieta'); if (!l.length) return;
  const j = elige(e, l), s = salaEn(mapas.grieta, j.x, j.z); if (!s) return; const lados = [{ x: s.x0, z: j.z }, { x: s.x1, z: j.z }, { x: j.x, z: s.z0 }, { x: j.x, z: s.z1 }].filter((p) => dist(p, j) > 1.8), p = lados.length ? elige(e, lados) : null; if (!p) return;
  const otros = e.jugadores.map((_, i) => i).filter((i) => !e.jugadores[i].fuera && (e.jugadores[i] !== j || gente(e) === 1)); const de = elige(e, otros); suceso(e, 'pared', { lugar: 'grieta', x: p.x, z: p.z, de }); apunta(e, de, 'imita'); e.r.tinq = e.t;
}
