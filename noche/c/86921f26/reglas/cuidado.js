// Que no se atasque: lo obligatorio que falta existe y se llega a ello; y si el grupo lleva rato sin avanzar, lo que toca suena y parpadea.
import { ruta, sitioLibre } from './mapa.js';
import { gente, red, dist, suceso, objeto, enPie, nuevoObjeto, cosaTipo, navegando, PROF } from './comun.js';
import { cortes } from './separa.js';
import { abierta, cerraduras } from './perla.js';
import { pide, DEF, botinDe } from './paradas.js';
import { repuesta } from './vuelta.js';
import { vuelveReclamo, reclamoDe } from './reclamo.js';
import { esFinal } from './noche.js';

export const PISTA = { desde: 100, cada: 15 };
const OBLIGA = ['bateria', 'cinta', 'corazon', 'botella', 'llave', 'cofre'];
export const obliga = (o) => OBLIGA.includes(o.tipo);
// ¿Se puede ir andando desde la salida hasta tenerlo a mano? Las puertas se abren; lo cerrado con llave, no
export function alcanza(e, mapas, lugar, p) {
  const m = mapas[lugar]; if (!m || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return false; const q = sitioLibre(m, null, p.x, p.z, 0.28, 1.5); if (!q) return false; const R = ruta(mapas, lugar, cortes(e.puertas[lugar]), m.salida, q, { cerradas: 1 }); return !!R && dist(R.puntos[R.puntos.length - 1], p) < 1.7;
}
export function sitioDe(e, mapas, tipo) {   // dónde estaba al principio
  if (tipo === 'botella') return repuesta(e, mapas); const m = mapas[e.parada], l = botinDe(e, mapas, e.parada).filter((b) => b.de === 'obligatorio' && (b.tipo || DEF[e.parada]) === tipo), b = l.find((q) => !e.objetos.some((o) => o.lugar === e.parada && dist(o, q) < 0.8)) || l[0] || m.salida, q = sitioLibre(m, null, b.x, b.z, 0.28, 1.6) || m.salida; return { tipo, peso: b.peso ?? 0.4, lugar: e.parada, x: red(q.x), z: red(q.z) };
}
export function cuida(e, mapas) {
  const r = e.r;
  for (const o of e.objetos) {   // nadie lleva lo que no lleva
    if (o.de != null && e.jugadores[o.de]?.lleva !== o.id) o.de = null; if (o.de != null || o.puesto) continue;
    if (o.lugar === 'perla' && o.tipo === 'cofre' && !abierta(e)) continue; if (o.lugar === 'perla' && o.x > 30.6 && o.x < 34.2 && o.tipo === 'chatarra' && !abierta(e)) continue;
    const ok = (o.lugar === 'sub' || o.lugar === e.parada) && alcanza(e, mapas, o.lugar, o); if (ok) continue;
    if (o.tipo === 'reclamo' || o.lugar === 'sub' || ['parche', 'extintor', 'arpon', 'campana'].includes(o.tipo)) Object.assign(o, { lugar: 'sub', ...r.est }); else if (obliga(o) && e.parada) Object.assign(o, sitioDe(e, mapas, o.tipo)); else { const q = e.parada && sitioLibre(mapas[e.parada], null, o.x, o.z, 0.28, 6); if (q) Object.assign(o, { lugar: e.parada, x: red(q.x), z: red(q.z), y: 0 }); }
  }
  for (const j of e.jugadores) if (j.lleva && objeto(e, j.lleva)?.de !== e.jugadores.indexOf(j)) j.lleva = null;
  if (esFinal(e)) { if (!e.noche.final && r.hubo && !e.objetos.some((o) => o.tipo === 'corazon')) nuevoObjeto(e, { tipo: 'corazon', peso: 0.65, puesto: true, ...r.est, y: 1 }); return; }
  if (e.fase !== 'parada') return; const hay = (t) => e.objetos.filter((o) => o.tipo === t && !o.puesto).length, id = e.parada;
  if (e.noche?.vuelta) { for (let k = hay('botella') + r.entr; k < pide(e); k++) nuevoObjeto(e, repuesta(e, mapas)); return; }
  if (id === 'perla') { const P = e.puertas.perla, pu = cerraduras(mapas).filter((c) => P[c.id].puesta).length; if (!abierta(e)) for (let k = hay('llave') + pu; k < 2; k++) nuevoObjeto(e, sitioDe(e, mapas, 'llave')); for (let k = hay('cofre') + r.entr; k < pide(e); k++) nuevoObjeto(e, { ...sitioDe(e, mapas, 'cofre'), valor: 600 }); return; }
  // Lo que sale de una máquina: si se pierde, la máquina lo vuelve a dar
  for (const t of ['cinta', 'corazon']) if (r.sacado === id && cosaTipo(mapas, id, t) && !hay(t) && !r['dio' + t]) nuevoObjeto(e, sitioDe(e, mapas, t));
  const bat = botinDe(e, mapas, id).filter((b) => b.de === 'obligatorio' && (b.tipo || DEF[id]) === 'bateria').length; if (bat) for (let k = hay('bateria') + (r.diobateria || 0); k < bat; k++) nuevoObjeto(e, sitioDe(e, mapas, 'bateria'));
}
// Lo que toca ahora mismo, y dónde está. Lo usan las pistas, y sonido para quien escucha desde el barco
export function loQueToca(e, mapas) {
  const id = e.parada, o = e.objetivo?.id, en = (lugar, p) => (p ? { lugar, x: red(p.x), z: red(p.z) } : null), sub = (t) => en('sub', cosaTipo(mapas, 'sub', t)), aqui = (t) => en(id, cosaTipo(mapas, id, t)), sal = () => (e.sub.tapa ? sub('tapa') : aqui('subida'));
  if (e.fase === 'bajada') return o === 'tapa' ? sub('tapa') : o === 'echar' ? sub('interfono') : sub('timon');
  if (e.fase === 'subida') return o === 'lastre' ? sub('lastre') : o === 'espantar' ? sub('ping') : o === 'decidir' || o === 'echar' ? sub('pozo') : o === 'tapa' ? sub('tapa') : sub('timon');
  if (e.fase !== 'parada') return null; const lleva = e.jugadores.find((j) => enPie(j) && obliga(objeto(e, j.lleva) || {}) && objeto(e, j.lleva).tipo !== 'llave');
  if (o === 'rescatar') { const j = e.jugadores.find((q) => !q.fuera && q.estado === 'capullo'); return j ? en(j.lugar, j) : null; }
  if (o === 'mejora') return sub('banco'); if (o === 'zarpar') return sub('timon'); if (o === 'volver' || o === 'caja') return sal();
  if (o === 'estante') { const s = e.objetos.find((q) => q.lugar === 'sub' && q.de == null && !q.puesto && q.tipo !== 'llave' && obliga(q)); return en('sub', s); }
  if (e.sub.tapa) return sub('tapa'); if (lleva) return lleva.lugar === 'sub' ? sub('estante') : aqui('subida');
  if (id === 'grieta') { const l = mapas.grieta.cosas.filter((c) => c.tipo === 'nervio' && !e.puertas.grieta[c.id].abierta); return en(id, l[0]); }
  if (id === 'perla') { const P = e.puertas.perla, li = cerraduras(mapas).filter((c) => !P[c.id].puesta); if (o?.startsWith('girar')) return en(id, cerraduras(mapas)[0]); if (o === 'llaves') { const k = e.objetos.find((q) => q.tipo === 'llave' && q.de == null); return k ? en(k.lugar, k) : en(id, li[0]); } }
  if (o === 'generador' || o === 'palanca') return aqui(o); if (o === 'corazon' && !e.r.sacado) return aqui('corazon');
  const suelto = e.objetos.filter((q) => obliga(q) && !q.puesto && q.de == null).sort((a, b) => dist(a, mapas[id].salida) - dist(b, mapas[id].salida))[0]; if (suelto) return en(suelto.lugar, suelto);
  if (id === 'cota400' && !e.r.sacado) return aqui('cinta'); return aqui(id === 'gemelo' ? 'corazon' : 'subida');
}
export function pasoCuidado(e, dt, mapas) {
  const r = e.r; if (e.t > (r.tcui || 0)) { r.tcui = e.t + 3; cuida(e, mapas); }
  const lleva = e.objetos.filter((o) => obliga(o) && o.de != null).length, ob = e.objetivo || {}, k = [e.fase, e.parada, ob.id, navegando(e) ? Math.floor((ob.hecho || 0) / 8) : ob.hecho, lleva, r.entr, +!!r.sacado, r.nerv || 0, +e.sub.tapa].join();
  if (k !== r.pk) { r.pk = k; r.tprog = e.t; r.npis = 0; return; }
  if (e.t - r.tprog < PISTA.desde || e.t < r.tprog + PISTA.desde + r.npis * PISTA.cada) return; const p = loQueToca(e, mapas); r.npis++; if (p) suceso(e, 'pista', { ...p, m: Math.min(3, 1 + Math.floor((r.npis - 1) / 3)) });
}
