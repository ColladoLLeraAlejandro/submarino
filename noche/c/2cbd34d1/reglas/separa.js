// Puertas que se atrancan y pasos que ceden: parten al grupo, y siempre queda otro camino.
import { ruta, sitioLibre, prep } from './mapa.js';
import { gente, dist, enPie, suceso, elige, azar } from './comun.js';
import { ruido } from './eco.js';
import { obliga } from './cuidado.js';
// En cada mapa, lo que puede partirse (los de la noche lo dicen con «parte»)
const PARTE = { carmela: ['c_bod_pas', 'c_nev_coc'], cota400: ['k_eje_com', 'k_eje_pla', 'k_pla_lab'], gemelo: ['pozo-escucha', 'escucha-camarote'] };
// traba: solo se abre desde un lado (-1 o 1). cede: ya no se pasa
export const cortes = (est) => { const l = {}; for (const k in est || {}) if (est[k].cede || est[k].traba || est[k].llave) l[k] = est[k]; return l; };
const ladoDe = (d, p) => Math.sign(d.eje === 'x' ? p.x - d.x : p.z - d.z) || 1;
export const trabada = (e, lugar, id, j, mapas) => { const p = e.puertas[lugar]?.[id]; return !!p && (p.llave || p.cede || (p.traba && ladoDe(prep(mapas[lugar]).puertas[id], j) !== p.traba)); };
export function corta(e, mapas, id, antes) {   // corta un paso si todo sigue teniendo camino («antes»: ese, si se puede, aunque haya alguien a 1 m: el del gemelo está a 1,36 de la entrada). Devuelve cuál
  const m = mapas[id], est = e.puertas[id], P = prep(m).puertas, l = (PARTE[id] || m.puertas.filter((p) => p.parte).map((p) => p.id)).filter((k) => P[k] && !est[k]?.cede && !est[k]?.traba && !est[k]?.rota), dentro = e.jugadores.filter((j) => j.lugar === id && !j.fuera);
  const metas = [...m.botin, ...m.cosas.filter((c) => c.tipo !== 'adorno' && c.tipo !== 'camara'), ...m.entradas, ...e.objetos.filter((o) => o.lugar === id && obliga(o)), ...dentro];
  const sirve = l.filter((k) => { if (e.jugadores.some((j) => j.lugar === id && dist(j, P[k]) < (k === antes ? 1 : 1.6)) || (e.eco.lugar === id && dist(e.eco, P[k]) < 1.2)) return false; const c = { ...cortes(est), [k]: { abierta: false, cede: true } }; return metas.every((p) => { const q = sitioLibre(m, null, p.x, p.z, 0.28, 1.6); return !q || (id === 'perla' && est.camara?.llave && q.x > 30.3) || ruta(mapas, id, c, m.salida, q); }); });
  if (!sirve.length) return null;
  // La que mejor parte al grupo
  const nota = (k) => { const a = dentro.filter((j) => ladoDe(P[k], j) > 0).length; return Math.min(a, dentro.length - a) + azar(e) * 0.5 + (k === antes ? 9 : 0); }; const k = sirve.map((q) => [q, nota(q)]).sort((a, b) => b[1] - a[1])[0][0], d = P[k];
  if (d.tipo === 'estanca') { const a = dentro.filter((j) => ladoDe(d, j) > 0).length; est[k] = { abierta: false, golpe: 0, rota: false, traba: a * 2 > dentro.length ? -1 : 1 }; suceso(e, 'puerta', { lugar: id, id: k, abierta: false, fuerte: true }); } else { est[k] = { abierta: false, golpe: 0, rota: false, cede: true }; suceso(e, 'cede', { lugar: id, id: k }); }
  suceso(e, 'corta', { lugar: id, id: k, x: d.x, z: d.z }); ruido(e, mapas, id, d.x, d.z, 12, 'corta'); return k;
}
export function pasoSepara(e, dt, mapas) {   // con cinco o seis, una vez por parada; en el gemelo, con los que sean, al arrancar el corazón
  const r = e.r; if (e.fase !== 'parada' || r.corte || (gente(e) < 5 && !(e.parada === 'gemelo' && r.sacado)) || e.noche.vuelta || e.parada === 'grieta' || e.t < (r.tcor || 0)) return; r.tcor = e.t + 2; const id = e.parada, n = e.jugadores.filter((j) => enPie(j) && j.lugar === id).length, t = e.t - r.tpar;
  if (gente(e) < 5 ? n < 1 : n < 3 || t < 45 || !(r.entr || r.gen || r.pal || r.sacado || t > 110)) return; r.corte = corta(e, mapas, id, gente(e) < 5 ? 'pozo-escucha' : null) || 0;   // el otro paso del gemelo apenas obliga a rodear
}
