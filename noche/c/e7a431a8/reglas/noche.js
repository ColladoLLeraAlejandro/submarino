// La noche entera: el plan, perder y despertar, el que se pierde y vuelve, quien entra y quien se va, la cuenta y los apodos.
import { inundar, sitioLibre } from './mapa.js';
import { MAX, gente, presentes, apunta, gotea, lim, red, dist, azar, suceso, efi, efiJ, aj, enPie, cogido, puedeZafar, objeto, ponerEn, navegando, cosaTipo, nuevoObjeto, PROF } from './comun.js';
import { cambia, entraEco, nidoDe, suelta } from './eco.js';
import { fosa, empiezaTramo, empiezaSubida } from './barco.js';
import { empiezaVuelta } from './vuelta.js';
import { vuelveReclamo } from './reclamo.js';
import { pasoHilos } from './suelos.js';
import { pasoSepara, cortes } from './separa.js';
import { pasoPerla } from './perla.js';
import { pasoGrieta } from './grieta.js';

export const PLAN = ['carmela', 'cota400', 'perla', 'grieta', 'gemelo', 'vuelta'];
export const debe = (n) => 3200 + 400 * n;   // lo que se debe: con más gente se saca más
export const TITULOS = { carmela: 'El Carmela', cota400: 'Cota 400', perla: 'La Perla', grieta: 'La Grieta', gemelo: 'El gemelo', vuelta: 'Cota 400, otra vez', subida: 'La subida' };
export const VUELVE = { capullo: 15, llama: 15, entra: 40, golpe: 8 };   // s que tarda en volver el perdido: en una parada, navegando, y si nadie le abre
const MITAD = 0.6;   // al caer navegando se despierta a este punto del tramo

export function empiezaNoche(e, mapas) {
  const hay = (id) => !!mapas[id === 'vuelta' ? 'cota400' : id]?.salas; let plan = PLAN.filter(hay);
  if (plan.includes('vuelta') && !(PROF[plan[plan.length - 2]] > PROF.cota400)) plan = plan.filter((p) => p !== 'vuelta');
  e.noche = { plan, n: 1, total: plan.length + 1, vueltas: 0, enEste: 0, ayuda: 0, deuda: debe(gente(e)), debe: debe(gente(e)), final: null, premios: null }; e.sub.tapa = true;
}
export const esFinal = (e) => !!e.noche && e.fase === 'subida' && !e.r.hasta;
// Al zarpar: lo que toca ahora
export function siguiente(e, era, mapas) {
  const N = e.noche; N.n++; N.enEste = 0; N.ayuda = 0; delete N.vuelta; delete N.arrancadas; const id = N.plan[N.n - 1]; e.r.zaf = aj(e, 'zafarse') + (gente(e) > 1 && (id === 'gemelo' || id === 'vuelta') ? 0 : 1); const aqui = PROF[era] ?? e.sub.prof;
  vuelveReclamo(e); const falta = (tipo, n, o) => { for (let k = e.objetos.filter((q) => q.tipo === tipo).length; k < n; k++) nuevoObjeto(e, { tipo, ...o, ...e.r.est }); }; falta('parche', 2, { peso: 0.1 }); falta('extintor', 1, { peso: 0.3 });
  if (!id) empiezaSubida(e, aqui, 0); else if (id === 'vuelta') empiezaSubida(e, aqui, PROF.cota400); else empiezaTramo(e, N.n);
}

// ---- Perder: os devuelve
export function cae(e, como) { if (e.fase === 'caida' || e.fase === 'fin') return; e.r.de = e.fase; e.fase = 'caida'; e.caida = { como, t: red(e.t, 10) }; e.r.seg = 0; suceso(e, 'caida', { como }); }
export function pasoCaida(e, dt, mapas) { if ((e.r.seg && e.t - e.caida.t > 0.5) || e.t - e.caida.t > 30) despierta(e, mapas); }
function aBordo(e, mapas) {   // todos en casa, enteros
  const m = mapas.sub, s = m.salas.find((q) => q.id === 'camarote') || m.salas[0], c = { x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2 };
  e.jugadores.forEach((j, i) => {
    if (j.lleva) { const o = objeto(e, j.lleva); if (o) o.de = null; j.lleva = null; } if (j.fuera) return;
    j.escondite = null; j.usando = null; ponerEn(e, mapas, j, 'sub', { x: c.x + [0.6, -0.7, 1.3, -0.1, -1.4, 1.5][i], z: c.z + [-0.7, 0.3, 0.3, 1.1, -0.4, -0.5][i] }); Object.assign(j, { estado: 'vivo', aire: 100, aliento: 1, hasta: 0, voz: 0 }); efiJ(e, i).x = null; efiJ(e, i).hold = null;
  });
  const b = e.sub; b.casco = Math.max(b.casco, 60); b.agua = 0; b.bateria = Math.max(b.bateria, 60); b.timon = 0; b.planos = 0; b.vel = 0; b.desvio = 0; b.tocadiscos = false; e.averias = []; b.tapa = true;
  const r = e.r; r.perd = {}; r.vuel = {}; r.llama = {}; r.abrio = 0; r.off = 0; r.atn = 0; r.tch = 0; r.roz = {}; r.timb = null; r.camp = null; r.rec = null; r.tAtn = e.t + 25; r.tinq = e.t; r.tav = e.t + 22; r.zaf = aj(e, 'zafarse') + 1 + e.noche.ayuda;
}
function despierta(e, mapas) {
  const N = e.noche, r = e.r, de = r.de; N.vueltas++; N.enEste++; N.ayuda = Math.min(3, N.enEste); delete e.caida; e.fase = de; aBordo(e, mapas); efi(e).eco = {}; efi(e).charla.tareas = {};
  const c = e.eco; Object.assign(c, { lugar: 'fuera', presa: null, meta: null, abierto: 0, u: 0.1 }); cambia(e, 'lejos');
  if (de === 'parada') {
    const mitad = Math.floor((r.traido || 0) / 2); e.valor -= mitad; r.traido -= mitad; r.tpar = r.tprog = e.t; r.eco = { t0: e.t, burro: 0, n: 0 }; r.tcr = e.t + 40; e.sub.energia.motor = 0;
    if (e.parada === 'gemelo' || e.parada === 'grieta' || N.vuelta) { entraEco(e, mapas, e.parada, nidoDe(mapas, e.parada)); r.eco.calma = e.t + 25; }
  } else if (de === 'bajada') { e.sub.avance = Math.max(MITAD, e.sub.avance); e.sub.energia = { motor: 1, luces: 1, bomba: 0, escucha: 1 }; if (e.tramo === 3 && r.abordaje !== 'pendiente') r.abordaje = 'echado'; e.sub.rumbo = fosa(e); e.sub.prof = (r.desdeB || 0) + (e.sub.meta - (r.desdeB || 0)) * e.sub.avance; }
  else { const pr = e.sub.prof, p = r.desde - (r.desde - r.hasta) * MITAD; empiezaSubida(e, r.desde, r.hasta); e.sub.prof = Math.min(p, pr); e.r.trabas = []; e.r.tsub = e.t + 25; e.sub.rumbo = fosa(e, (r.desde - e.sub.prof) / (r.desde - r.hasta)); }
  suceso(e, 'devueltos', { veces: N.vueltas });
}
// Desde «vacío»: otra vez al principio de la última subida
export function reintentar(e, mapas) {
  if (!e.noche || e.fase !== 'fin' || e.fin !== 'vacio') return false; const N = e.noche; N.vueltas++; N.enEste++; N.ayuda = Math.min(3, N.enEste); N.final = null; N.premios = null; e.fin = null; aBordo(e, mapas); efi(e).eco = {};
  empiezaSubida(e, e.r.desde, 0); suceso(e, 'devueltos', { veces: N.vueltas }); return true;
}

// ---- El que se pierde solo vuelve pronto
export function enCapullo(e, mapas, i, lugar) {   // en un capullo, a medio camino
  const m = mapas[lugar], D = inundar(m, [m.salida]), j = e.jugadores[i]; let l = m.escondites.concat(m.botin).map((o) => sitioLibre(m, null, o.x, o.z, 0.35, 1.2)).filter((p) => p && !(lugar === 'perla' && p.x > 30.3) && D.en(p.x, p.z) > 6 && D.en(p.x, p.z) < 17 && !e.jugadores.some((o) => o !== j && o.lugar === lugar && dist(o, p) < 1));
  if (e.eco.lugar === lugar) { const q = l.filter((p) => dist(p, e.eco) > 6); if (q.length) l = q; }
  ponerEn(e, mapas, j, lugar, l.length ? l[Math.floor(azar(e) * l.length)] : m.salida); j.estado = 'capullo'; j.hasta = 0; j.aire = 100; (e.r.vuel ||= {})[i] = red(e.t, 10); suceso(e, 'vuelve', { i });
}
function porLaTapa(e, mapas, i) { const j = e.jugadores[i]; ponerEn(e, mapas, j, 'sub', mapas.sub.salida); Object.assign(j, { estado: 'vivo', hasta: 0, aire: 70, postura: 'agachado' }); efiJ(e, i).x = null; delete e.r.llama?.[i]; suceso(e, 'vuelve', { i }); suceso(e, 'entra', { i }); }
export function llamaTapa(e, i, mapas) {
  const r = e.r, j = e.jugadores[i], t0 = r.perd?.[i]; if (!navegando(e) || t0 == null || e.t - t0 < VUELVE.llama || e.t - (r.toc?.[i] ?? -99) < VUELVE.golpe) return false; (r.toc ||= {})[i] = red(e.t, 10); (r.llama ||= {})[i] ??= red(e.t, 10); apunta(e, i, 'toc');
  const t = cosaTipo(mapas, 'sub', 'tapa'); j.lugar = 'sub'; j.x = t.x; j.z = t.z; suceso(e, 'llamatapa', { i }); return true;
}
function pasoPerdidos(e, dt, mapas) {
  const r = e.r; r.perd ||= {};
  e.jugadores.forEach((j, i) => {
    if (j.fuera || j.estado !== 'perdido') { if (r.perd[i] != null) { delete r.perd[i]; if (r.llama) delete r.llama[i]; } if (j.estado !== 'capullo' && r.forc?.[i]) delete r.forc[i]; if (j.estado !== 'capullo' && r.vuel?.[i] != null) delete r.vuel[i]; return; }
    r.perd[i] ??= red(e.t, 10); const t = e.t - r.perd[i];
    if (e.fase === 'parada') { if (t > VUELVE.capullo) enCapullo(e, mapas, i, e.parada); }
    else if (navegando(e)) { if (r.llama?.[i] != null && !e.sub.tapa) porLaTapa(e, mapas, i); else if (t > VUELVE.entra) { suceso(e, 'golpepuerta', { lugar: 'sub', id: 'tapa' }); porLaTapa(e, mapas, i); } }
  });
  // La tapa abierta en marcha hace agua: hay que cerrarla
  if (navegando(e) && !e.sub.tapa && !(e.tramo === 3 && e.fase === 'bajada' && r.abordaje !== 'echado') && !r.ff) e.sub.agua = Math.min(100, e.sub.agua + dt * 0.7);
}

// La ayuda crece al caer, y también si una parada se alarga o se lleva a mucha gente. Callada: nadie la anuncia
function pasoAyuda(e) { const N = e.noche, r = e.r, par = e.fase === 'parada'; N.ayuda = Math.min(3, Math.max(N.enEste, par ? Math.floor(Math.max(0, e.t - r.tpar0 - 420) / 200) : 0, par ? Math.floor(((e.cuenta.cogidas || 0) - r.cog0) / (gente(e) + 1)) : 0)); }
export function pasoNoche(e, dt, mapas) {
  pasoAyuda(e);
  const N = e.noche; pasoPerdidos(e, dt, mapas); pasoHilos(e, mapas); pasoSepara(e, dt, mapas); if (e.parada === 'perla') pasoPerla(e); pasoGrieta(e, dt, mapas); N.deuda = Math.max(0, N.debe - e.valor);
  e.jugadores.forEach((j, i) => { if (!enPie(j)) return; if (j.estado === 'escondido') gotea(e, i, 'escondido', dt); if (j.voz > 0.08) gotea(e, i, 'voz', dt); if (j.anda && j.postura === 'corre') gotea(e, i, 'corre', dt * 3.4); if (e.t - (efiJ(e, i).tSolo || 0) > 1) { efiJ(e, i).tSolo = e.t; if (j.lugar !== 'sub' && !e.jugadores.some((o) => o !== j && enPie(o) && o.lugar === j.lugar && dist(o, j) < 8)) apunta(e, i, 'solo'); } });
}
export function perdidos(e) { const l = presentes(e); return l.length > 0 && l.every(cogido) && !e.jugadores.some((j, i) => !j.fuera && j.estado !== 'perdido' && puedeZafar(e, i)); }
export function llega(e) {   // arriba
  const N = e.noche; N.final ??= e.objetos.some((o) => o.tipo === 'corazon') ? 'dentro' : 'tirado'; if (N.final === 'dentro') N.deuda = 0; N.premios = premios(e);
  e.jugadores.forEach((j, i) => { if (!j.fuera) suceso(e, 'recuerdo', { de: i }); });
}

// ---- Quien entra y quien se va
const litera = (mapas) => { const l = mapas.sub.escondites, q = l.find((s) => s.tipo === 'cama') || l[0]; return q; };
export function entra(e, { id, nombre = 'Alguien', traje }, mapas) {
  let i = e.jugadores.findIndex((j) => j.id === id); if (i < 0) i = e.jugadores.findIndex((j) => j.fuera && j.nombre === nombre);
  if (i >= 0) { e.jugadores[i].id = id; ausenta(e, i, false, mapas); return i; }
  if (e.jugadores.length >= MAX || e.fase === 'fin') return -1; i = e.jugadores.length;
  const libre = [0, 1, 2, 3, 4, 5].find((t) => !e.jugadores.some((j) => j.traje === t)) ?? i, j = { id, nombre, traje: traje != null && !e.jugadores.some((q) => q.traje === traje) ? traje : libre, lugar: 'sub', x: 0, z: 0, rot: 0, mira: 0, postura: 'pie', anda: false, lleva: null, linterna: false, aire: 100, aliento: 1, voz: 0, estado: 'vivo', escondite: null, hasta: 0, usando: null };
  e.jugadores.push(j); levanta(e, mapas, j, i); return i;
}
function levanta(e, mapas, j, i) { const s = litera(mapas); ponerEn(e, mapas, j, 'sub', { x: s.x + Math.cos(s.rot) * 0.9, z: s.z + Math.sin(s.rot) * 0.9 }); Object.assign(j, { estado: 'vivo', escondite: null, hasta: 0, aire: 100, aliento: 1 }); efiJ(e, i).x = null; suceso(e, 'llega', { i }); }
export function ausenta(e, i, si, mapas) {
  const j = e.jugadores[i]; if (!j || !!j.fuera === !!si) return false;
  if (!si) { delete j.fuera; levanta(e, mapas, j, i); return true; }
  if (j.lleva) { const o = objeto(e, j.lleva), q = sitioLibre(mapas[j.lugar], null, j.x, j.z, 0.28, 2.5) || mapas[j.lugar].salida; if (o) Object.assign(o, { de: null, lugar: j.lugar, x: red(q.x), z: red(q.z), y: 0 }); j.lleva = null; if (o) suceso(e, 'suelta', { i, obj: o.id, fuerte: false }); }
  if (e.eco.presa === i) { suelta(e); e.eco.meta = null; if (e.eco.lugar !== 'fuera') cambia(e, 'ronda'); }
  if (j.usando === 'timon') e.sub.timon = 0; if (j.usando === 'profundidad') e.sub.planos = 0;
  const s = litera(mapas); Object.assign(j, { fuera: true, lugar: 'sub', x: s.x, z: s.z, rot: s.rot, estado: 'escondido', escondite: s.id, usando: null, anda: false, voz: 0, hasta: 0, linterna: false, postura: 'agachado' }); delete e.votos[i];
  if (presentes(e).length && presentes(e).every(cogido)) e.r.zaf = Math.max(e.r.zaf, 1);   // que se vaya uno no hunde al que queda
  suceso(e, 'falta', { i }); return true;
}

// ---- Lo que se cuenta
export function resumenNoche(e) {
  const N = e.noche; if (!N) return null; const l = [...N.plan, 'subida'], k = Math.min(N.n, l.length) - 1, prof = (id) => (id === 'vuelta' ? PROF.cota400 : PROF[id] || 0), fin = e.fase === 'fin' && e.fin === 'arriba';
  return { paso: k + 1, total: N.total, lugar: l[k], titulo: TITULOS[l[k]], prof: prof(l[k]), deuda: N.deuda, vueltas: N.vueltas, lista: l.map((id, q) => ({ titulo: TITULOS[id], prof: prof(id), hecho: q < k || fin })) };
}
const veces = (n) => (n === 1 ? 'una vez' : n + ' veces');
const APODOS = [   // [cuenta, desde cuánto, lo normal en una noche, apodo, dato]
  ['tira', 1, 0.7, 'El que lo tiró', () => 'Soltó el corazón por el pozo'],
  ['imita', 2, 6, 'La voz favorita', (n) => `La usó ${veces(n)}`], ['cogidas', 2, 4, 'Carne de capullo', (n) => `Lo cogió ${veces(n)}`], ['rescates', 2, 3, 'El abrelatas', (n) => `Abrió ${n} capullos`],
  ['abiertas', 6, 25, 'Nació en una iglesia', (n) => `Dejó ${n} puertas abiertas`], ['escondido', 40, 120, 'El del armario', (n) => `Escondido ${n} segundos`], ['corre', 120, 500, 'Pies ligeros', (n) => `Corrió ${n} metros`],
  ['voz', 60, 400, 'Radio Fosa', (n) => `Habló ${n} segundos`], ['valor', 150, 600, 'El chatarrero', (n) => `Trajo ${n} de chatarra`], ['entregas', 2, 4, 'La mula', (n) => `Cargó con ${n} encargos`],
  ['nervios', 2, 2.5, 'Tijeras', (n) => `Cortó ${n} nervios`], ['cristales', 4, 10, 'Pies de cristal', (n) => `Pisó cristales ${veces(n)}`], ['hilos', 3, 6, 'El que avisa', (n) => `Pisó ${n} hilos`],
  ['averias', 3, 12, 'El manitas', (n) => `Arregló ${n} averías`], ['ping', 3, 10, 'Dedo flojo', (n) => `Lanzó ${n} pings`], ['toc', 3, 8, 'El de las tuberías', (n) => `Golpeó ${veces(n)}`], ['solo', 120, 500, 'El que se va solo', (n) => `${n} segundos sin nadie cerca`],
];
export function premios(e) {
  const l = e.cuenta.j || [], q = []; e.jugadores.forEach((j, i) => { for (const [k, min, normal, titulo, dato] of APODOS) { const n = l[i]?.[k] || 0; if (n < min) continue; const max = Math.max(...e.jugadores.map((_, o) => (o === i ? 0 : l[o]?.[k] || 0))); q.push({ i, titulo, dato: dato(n), nota: n / normal + (n > max ? 1.5 : 0) }); } });
  q.sort((a, b) => b.nota - a.nota); const sale = [], vistos = new Set(); for (const p of q) if (!sale.some((s) => s.i === p.i) && !vistos.has(p.titulo)) { vistos.add(p.titulo); sale.push({ i: p.i, titulo: p.titulo, dato: p.dato }); }
  e.jugadores.forEach((_, i) => { if (!sale.some((s) => s.i === i)) sale.push({ i, titulo: 'El discreto', dato: 'Nadie se acuerda de nada suyo' }); }); return sale.sort((a, b) => a.i - b.i);
}
