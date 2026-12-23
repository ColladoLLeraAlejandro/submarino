// El reclamo: un magnetófono que se deja en el suelo, espera 4 s y habla 10 s con vuestras voces. Se recoge y vale otra vez.
import { sitioLibre } from './mapa.js';
import { red, suceso, objeto, nuevoObjeto } from './comun.js';
import { ruido } from './eco.js';
export const RECLAMO = { espera: 4, suena: 10, cada: 1.5, ruido: 14 };
export const reclamoDe = (e) => e.objetos.find((o) => o.tipo === 'reclamo');
// Sale de la cinta: nace en el suelo junto a la máquina y se dispara solo una vez. Así se aprende
export function naceReclamo(e, mapas, lugar, p) {
  if (!e.noche || reclamoDe(e)) return; const q = sitioLibre(mapas[lugar], null, p.x, p.z, 0.2, 2) || p, o = nuevoObjeto(e, { tipo: 'reclamo', peso: 0.15, lugar, x: red(q.x), z: red(q.z) }); e.r.recl = 1; marcha(e, o, 6);
}
function marcha(e, o, espera) { o.marcha = red(e.t + espera, 10); e.r.rec = { id: o.id, t: e.t + espera, fin: 0, tr: 0 }; }   // o.marcha: cuándo empieza a hablar
export function dejaReclamo(e, o) { marcha(e, o, RECLAMO.espera); }
export function pasoReclamo(e, dt, mapas) {
  const c = e.r.rec; if (!c) return; const o = objeto(e, c.id); if (!o || o.de != null) { if (o) delete o.marcha; e.r.rec = null; return; }   // quien lo coge, lo calla
  if (e.t < c.t) return;
  if (!c.fin) { c.fin = e.t + RECLAMO.suena; suceso(e, 'reclamo', { lugar: o.lugar, x: o.x, z: o.z, obj: o.id, seg: RECLAMO.suena }); e.cuenta.reclamos = (e.cuenta.reclamos || 0) + 1; }
  if (e.t >= c.fin) { delete o.marcha; e.r.rec = null; return; }
  if (e.t >= c.tr) { c.tr = e.t + RECLAMO.cada; ruido(e, mapas, o.lugar, o.x, o.z, RECLAMO.ruido, 'reclamo', { calla: true }); }
}
// Si se queda atrás, reaparece en el estante
export function vuelveReclamo(e) { const o = reclamoDe(e); if (o) { if (o.lugar !== 'sub') Object.assign(o, { lugar: 'sub', de: null, ...e.r.est }); delete o.marcha; e.r.rec = null; } else if (e.r.recl) { nuevoObjeto(e, { tipo: 'reclamo', peso: 0.15, ...e.r.est }); } }
