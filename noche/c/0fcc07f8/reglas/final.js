// La última subida, 400 → 0. A −200 vuelve a por el corazón: tirarlo por el pozo, o aguantar con él dentro.
import { gente, red, entre, azar, suceso, apunta, objeto, presentes, tiene } from './comun.js';
import { cambia, entraEco, saleEco } from './eco.js';
import { averia } from './barco.js';
import { susto } from './director.js';
import { esFinal } from './noche.js';
export const FINAL = { prof: 200, espera: 30, tirar: 3, otra: 32 };
// r.ff: 1 golpea la tapa · 2 dentro · 3 ha caído al agua tras un cebo, hay que cerrar · 4 se acabó: lo tiene
export const corazonEn = (e) => e.objetos.find((o) => o.tipo === 'corazon');
export const puedeTirar = (e, i) => esFinal(e) && !e.sub.tapa && e.r.ff !== 4 && objeto(e, e.jugadores[i].lleva)?.tipo === 'corazon';
export function tira(e, i) {
  const j = e.jugadores[i], o = objeto(e, j.lleva); e.objetos.splice(e.objetos.indexOf(o), 1); j.lleva = null; e.noche.final = 'tirado'; e.r.ff = 4; e.r.abordaje = 'echado'; apunta(e, i, 'tira'); suceso(e, 'tira', { i });
  if (e.eco.lugar === 'sub') { if (e.eco.presa != null) { const p = e.jugadores[e.eco.presa]; if (p) p.estado = 'vivo'; e.eco.presa = null; } e.eco.meta = null; cambia(e, 'huye'); } else cambia(e, 'lejos');
  for (const q of e.jugadores) if (!q.fuera && q.estado === 'capullo') { q.estado = 'vivo'; q.hasta = 0; q.aire = Math.max(q.aire, 60); }   // os suelta
}
export function pasoFinal(e, dt, mapas) {
  if (!esFinal(e)) return; const r = e.r, c = e.eco, q = mapas.sub.entradas[0]; if (!r.ff) { if (e.sub.prof > FINAL.prof || !corazonEn(e)) return; r.ff = 1; r.tff = e.t + FINAL.espera + 5 * e.noche.ayuda; r.tg = e.t + 1; r.abordaje = 'pendiente'; Object.assign(c, { lugar: 'fuera', u: 0.4, meta: null }); cambia(e, 'golpea'); susto(e); }
  if (r.ff === 1) {
    if (e.t > r.tg) { r.tg = e.t + entre(e, 1.6, 2.6); suceso(e, 'golpepuerta', { lugar: 'sub', id: 'tapa' }); r.tinq = e.t; }
    if (e.t > r.tff || (!e.sub.tapa && e.t > r.tff - 12)) {
      if (e.sub.tapa) { e.sub.tapa = false; suceso(e, 'cede', { lugar: 'sub', id: 'tapa' }); }
      r.ff = 2; r.abordaje = 'dentro'; e.noche.final = 'dentro'; entraEco(e, mapas, 'sub', q); r.eco.calma = e.t + 8; r.tde = e.t + 25; suceso(e, 'aborda', { entrada: q.id }); susto(e);
    }
  } else if (r.ff === 2) {
    if (r.abordaje === 'agua' || c.lugar === 'fuera') { r.ff = 3; r.abordaje = 'agua'; r.tab = Math.max(r.tab || 0, e.t + 12); return; }
    if (e.t > r.tde) { r.tde = e.t + entre(e, 28, 40); if (['ronda', 'escucha'].includes(c.estado) && e.averias.length < 2) averia(e, mapas, azar(e) < 0.5 ? 'agua' : 'chispa', c.x); }
  } else if (r.ff === 3) {
    if (e.sub.tapa) { r.ff = 1; r.abordaje = 'pendiente'; r.tff = e.t + FINAL.otra + 5 * e.noche.ayuda; r.tg = e.t + 8; suceso(e, 'echado'); cambia(e, 'golpea'); } else if (e.t > r.tab) { r.ff = 2; r.abordaje = 'dentro'; r.tde = e.t + 25; entraEco(e, mapas, 'sub', q); suceso(e, 'aborda', { entrada: q.id }); }
  }
}
