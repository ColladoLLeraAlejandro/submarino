// El barco: rumbo, energía, averías, agua, casco, el Eco por fuera, el abordaje y la subida.
import { gente, ayu, apunta, destino, esNoche, lim, red, giro, dist, azar, entre, elige, suceso, aj, tiene, navegando, enPie, PROF, PARADAS } from './comun.js';
import { ruido, cambia, entraEco } from './eco.js';
import { susto } from './director.js';

export const crearBarco = () => ({ prof: 0, meta: 180, avance: 0, rumbo: 0, desvio: 0, vel: 0, casco: 100, agua: 0, bateria: 100, energia: { motor: 1, luces: 1, bomba: 0, escucha: 1 }, timon: 0, planos: 0, trim: 0, tapa: false, tocadiscos: false, ping: -99, baliza: 0 });
export const DURA = [60, 105, 110, 115, 110, 115], TOPES = { motor: 2, luces: 1, bomba: 1, escucha: 1 }, SUBE = 125;
// La subida, por número de jugadores: daño de cada golpe en la cúpula, agua por las juntas y ritmo de las averías
// La subida que va del gemelo a la segunda Cota, de noche y con tres o más: la peor del barco
const brava = (e) => !!e.noche && !!e.r.hasta && gente(e) > 2 && !e.noche.ayuda;
export const SUBIDA = { golpe: [0, 1.8, 4.2, 8, 6.3, 6.3, 6.3], juntas: [0, 0, 0.15, 0.4, 0.55, 0.6, 0.65], averia: [0, 0.62, 0.5, 0.42, 0.4, 0.4, 0.4], vuelve: [0, 20, 15, 9, 8, 8, 8] };
const SECO = 40;   // en la noche no se zarpa con menos batería: entre la segunda y la última parada nada la carga, y sin ella no hay bomba
export const energiaMax = (e) => (e.sub.bateria > 0 ? 3 : 1);
export const quemado = (e, k) => e.averias.some((a) => a.tipo === 'chispa' && a.quema === k);
export function repartir(e, k, v) {
  const E = e.sub.energia; if (!(k in TOPES)) return false; v = lim(Math.round(v), 0, TOPES[k]); if (v > E[k] && quemado(e, k)) return false;
  const otros = Object.entries(E).reduce((s, [q, n]) => s + (q === k ? 0 : n), 0); if (v > E[k] && otros + v > energiaMax(e)) return false;
  if (E[k] === v) return false; E[k] = v; return true;
}
// La fosa serpentea: rumbo de su eje según lo avanzado (lo usa también quien pinta el mar)
export function fosa(e, avance = e.sub.avance) { const a = avance * 9, s = (e.sem % 89) * 0.7 + e.tramo * 2.1; return (0.55 * Math.sin(a * 0.8 + s) + 0.35 * Math.sin(a * 1.9 + s * 1.7) - 0.55 * Math.sin(s) - 0.35 * Math.sin(s * 1.7)) * aj(e, 'curva'); }
const PROFES = (e) => (e.noche ? PROF[e.noche.plan[e.noche.n - 2]] : [0, 0, PROF.carmela, PROF.cota400][e.tramo]) || 0;

export function empiezaTramo(e, n) {
  e.tramo = n; e.fase = 'bajada'; e.parada = null; const s = e.sub; s.avance = 0; s.meta = n ? PROF[destino(e)] : 40; if (e.noche) { s.casco = Math.max(s.casco, 60); s.agua = Math.min(s.agua, 25); s.bateria = Math.max(s.bateria, SECO); s.tapa = true; } s.vel = 0; s.desvio = 0; s.rumbo = 0; s.timon = 0; s.planos = 0; s.baliza = 0;
  if (e.r.energia) { s.energia = { ...e.r.energia }; let q = Object.values(s.energia).reduce((a, b) => a + b, 0); for (const k of ['bomba', 'luces', 'escucha']) if (q > energiaMax(e) && s.energia[k]) { s.energia[k] = 0; q--; } } else if (s.energia.motor < 1) s.energia.motor = 1;
  Object.assign(e.r, { off: 0, atn: 0, tav: e.t + (n === 1 ? (e.noche && gente(e) > 4 ? 12 : 32) : 16), tAtn: e.t + 20, tch: 0 }); if (n === 3) e.r.abordaje = 'pendiente'; e.r.desdeB = PROFES(e);
  Object.assign(e.eco, { lugar: 'fuera', presa: null, meta: null }); if (e.eco.estado !== 'lejos') cambia(e, 'lejos');
}
export function empiezaSubida(e, desde = 780, hasta = 0) {
  e.fase = 'subida'; e.parada = null; const s = e.sub; s.meta = desde; e.r.desde = desde; e.r.hasta = hasta; e.r.ff = 0; if (e.noche) e.r.abordaje = 'echado'; if (e.noche) { s.casco = Math.max(s.casco, 60); s.agua = Math.min(s.agua, 25); s.bateria = Math.max(s.bateria, SECO); s.tapa = true; s.prof = desde; } s.avance = 0; s.vel = 0; s.desvio = 0; s.rumbo = 0; s.timon = 0; s.planos = 0; s.trim = 0; s.energia = { motor: 1, luces: 0, bomba: 1, escucha: 0 }; e.r.lastre = false; e.r.hol = e.noche ? Math.min(e.r.hol || 0, 0.3) : e.r.hol; e.r.trabas = e.noche ? (hasta ? [desde - (desde - hasta) * 0.45] : [desde * 0.7]) : gente(e) > 2 ? [600, 400, 180] : [520, 240]; e.r.off = 0; e.r.atn = 0; e.r.tav = e.t + 10; e.r.tch = 0; e.r.tsub = e.t + entre(e, 14, 20);
  Object.assign(e.eco, { lugar: 'fuera', presa: null, meta: null, u: 0.9 }); cambia(e, 'lejos');
}
export function danar(e, n) { const s = e.sub; n *= ayu(e, 'dano'); if (e.modo === 'aprender') { s.casco = Math.max(40, s.casco - n * 0.4); return; } s.casco = Math.max(0, s.casco - n); }
export function choque(e, mapas, n, fuerza = 0.6) { danar(e, n * (tiene(e, 'foco') ? 0.5 : 1)); suceso(e, 'choque', { fuerza }); ruidoCasco(e, 22); }
const ruidoCasco = (e, n) => { e.r.atn = Math.min(120, e.r.atn + n * aj(e, 'atencion')); };

export function averia(e, mapas, tipo, cerca) {
  const libres = mapas.sub.cosas.filter((c) => c.tipo === (tipo === 'agua' ? 'grieta' : 'cuadro') && !e.averias.some((a) => a.cosa === c.id)); if (!libres.length) return null;
  const c = cerca != null ? libres.sort((a, b) => Math.abs(a.x - cerca) - Math.abs(b.x - cerca))[0] : elige(e, libres);
  const a = { id: 'a' + ++e.r.no, tipo, lugar: 'sub', cosa: c.id, x: c.x, z: c.z, prog: 0 };
  if (tipo === 'chispa') { a.quema = elige(e, ['luces', 'escucha', 'bomba', 'motor'].filter((k) => e.sub.energia[k] && !quemado(e, k))) || 'luces'; e.sub.energia[a.quema] = 0; }
  e.averias.push(a); suceso(e, 'averia', { id: a.id, tipo2: tipo }); e.cuenta.averias = (e.cuenta.averias || 0) + 1; return a;
}
// Averías a la vez. Con cinco o seis, camino de la Cota 400, una más: hay dos de pie. Camino del Carmela, de una en una hasta que arreglen la primera
const tope = (e, n) => (e.noche && n > 4 && e.fase === 'bajada' && e.tramo === 1 && (e.cuenta.averias || 0) <= e.averias.length ? 1 : aj(e, 'aLaVez') + (e.fase === 'subida' || (e.noche && n > 4 && e.tramo === 2) ? 1 : 0));
const tocaAveria = (e, mapas) => { const k = azar(e); return averia(e, mapas, k < 0.5 ? 'agua' : k < 0.78 ? 'chispa' : 'fuego'); };
export const arreglo = (e, a, j) => {   // segundos de arreglo: con lo suyo en la mano, menos de la mitad
  const o = j.lleva && e.objetos.find((q) => q.id === j.lleva)?.tipo;
  return { agua: o === 'parche' ? 2.5 : 6, fuego: o === 'extintor' ? 2 : 5, chispa: 4 }[a.tipo] * (e.sub.energia.luces ? 1 : 1.35);
};

export function pasoBarco(e, dt, mapas) {
  const s = e.sub, E = s.energia, n = gente(e), nav = navegando(e);
  // Batería
  const uso = E.motor + E.luces + E.bomba + E.escucha, habia = s.bateria;
  s.bateria = lim(s.bateria - dt * (nav ? 0.05 + 0.065 * uso : 0.012 * uso) + (e.fase === 'subida' ? 0.04 * dt : 0), 0, 100);
  if (habia > 0 && s.bateria <= 0) { suceso(e, 'apagon'); Object.assign(E, { motor: nav ? 1 : 0, luces: 0, bomba: 0, escucha: 0 }); }
  const habiaAgua = s.agua;
  // Averías abiertas
  for (const a of e.averias) {
    if (a.tipo === 'agua') s.agua += dt * aj(e, 'fuga') * ayu(e, 'fuga') * (1 - a.prog * 0.7);
    else if (a.tipo === 'fuego') danar(e, dt * 0.22);
  }
  if (E.bomba) s.agua -= dt * 1; s.agua = lim(s.agua, 0, e.modo === 'aprender' ? 60 : e.noche && !nav ? Math.max(habiaAgua, 70) : 100);   // amarrado no se hunde: en la noche, nadie pierde por estar todos fuera
  if (e.noche && n > 4 && e.fase === 'bajada' && e.tramo === 1 && e.cuenta.averias === 1 && !e.averias.length) e.r.tav = Math.min(e.r.tav, e.t + 3);   // arreglada la primera, ya sin calma
  if (nav && e.t > e.r.tav) {
    const base = aj(e, 'averia') * (e.fase === 'subida' ? SUBIDA.averia[n] * (e.noche ? (brava(e) ? (n > 4 ? 1 : 0.75) : e.r.hasta ? 1.2 : n > 4 ? 1.9 : 1.5) : 1) : [2, e.noche && n > 4 ? 0.7 : 1.15, e.noche && n > 4 ? 0.57 : 0.95, 0.9, 0.95, e.noche && n > 2 ? 0.7 : 0.9][e.tramo]) * ayu(e, 'averia') * (1 - 0.25 * e.r.aprieta) * (1 - 0.35 * (e.r.hol || 0));
    if (e.averias.length < tope(e, n)) tocaAveria(e, mapas);
    e.r.tav = e.t + base * entre(e, 0.75, 1.25);
  }
  if (!nav) { // Parado: con tres o más, de vez en cuando el barco pide a alguien
    s.vel = 0; if (n < 3 || e.modo === 'aprender') return; const en = e.jugadores.filter((j) => enPie(j) && j.lugar === 'sub').length;
    if (en > 1 && e.jugadores.some((j) => !j.fuera && (j.lugar !== 'sub' || !enPie(j)))) e.r.tav -= dt * Math.min(en - 1, 2) * 2.5;   // quienes esperan a otro tienen faena, cada 15 o 25 s; con todos ya dentro, en calma: antes, con seis salía otra a los 5 s y no se acababa nunca
    if (e.t > e.r.tav) { if (e.averias.length < Math.max(1, en)) averia(e, mapas, e.tramo > 1 && azar(e) < 0.5 ? 'agua' : 'chispa'); e.r.tav = e.t + entre(e, 70, 100); }
    return;
  }
  // Navegar
  s.vel += (E.motor - s.vel) * Math.min(1, dt * 0.35); const v = s.vel;
  if (e.fase === 'bajada') {
    s.rumbo = giro(s.rumbo + s.timon * 0.34 * dt * lim(0.35 + v * 0.65, 0, 1.3));
    const eje = fosa(e); s.baliza = red(giro(eje - s.desvio * 0.5), 1000); const err = giro(s.rumbo - eje);
    s.desvio += Math.sin(err) * v * 0.085 * dt + (n > 1 ? Math.sin(e.t * 0.13 + e.sem) * 0.004 * dt : 0);
    if (Math.abs(s.desvio) >= 1) { choque(e, mapas, 5, 0.7); s.desvio = Math.sign(s.desvio) * 0.72; s.rumbo = giro(eje - Math.sign(s.desvio) * 0.15); s.vel *= 0.4; if (azar(e) < 0.4) averia(e, mapas, 'agua', s.desvio > 0 ? 26 : 22); }
    let tope = 1; if (e.tramo === 3 && e.r.abordaje !== 'echado') tope = e.r.abordaje === 'pendiente' ? 1 : 0.85;
    s.avance = Math.min(tope, s.avance + (dt / DURA[e.tramo]) * v * Math.max(0.1, Math.cos(err)));
    // Trimado: el agua pesa y tira hacia abajo; los planos compensan
    const peso = Math.max(0, s.agua - 15) / 100 * 1.6 + (n > 2 ? 0.35 * Math.sin(e.t * 0.09 + e.sem) : 0);
    e.r.off = lim(e.r.off + (peso * (0.4 + 0.6 * v) + s.planos * 1.6 - (n < 3 ? e.r.off * 0.03 : 0)) * dt, -22, 22);
    s.trim = red(e.r.off / 22);
    if (Math.abs(e.r.off) > 18 && e.t > e.r.tch) { e.r.tch = e.t + 5; choque(e, mapas, 3.5, 0.4); }
    const ideal = PROFES(e) + (s.meta - PROFES(e)) * s.avance, ant = s.prof; s.prof = Math.max(0, ideal + e.r.off);
    for (const m of [50, 140, 300, 500, 700]) if (ant < m && s.prof >= m && e.r.hito < m) { e.r.hito = m; suceso(e, 'profundidad', { m }); if (m === 140) { suceso(e, 'casco', { u: 0.55, fuerza: 0.9 }); susto(e); } }
  } else {
    // La subida: el lastre se traba y hay que volver a soltarlo
    if (e.r.lastre && e.r.trabas.length && s.prof < e.r.trabas[0]) { e.r.trabas.shift(); e.r.lastre = false; suceso(e, 'rasca', { u: 0.1 }); }
    const vy = (e.noche ? velSubida(e) : 780 / SUBE) * (e.r.lastre ? 1 : 0.22) * (0.8 + 0.2 * v) * (1 - s.agua / 160); s.prof = Math.max(0, s.prof - vy * dt); s.avance = lim((e.r.desde - s.prof) / (e.r.desde - e.r.hasta), 0, 1);
    // Con gente de sobra, además hay que llevarlo recto entre las paredes y hace agua por las juntas
    if (n > 1) {
      s.rumbo = giro(s.rumbo + s.timon * 0.34 * dt); const eje = fosa(e); s.baliza = red(giro(eje - s.desvio * 0.5), 1000); s.desvio += Math.sin(giro(s.rumbo - eje)) * (n > 2 ? 0.075 : 0.045) * dt;
      if (Math.abs(s.desvio) >= 1) { choque(e, mapas, 6, 0.7); s.desvio = Math.sign(s.desvio) * 0.72; s.rumbo = giro(eje - Math.sign(s.desvio) * 0.15); }
      // Con cinco o seis, también hay que llevar los planos
      if (e.noche && n > 4) { e.r.off = lim(e.r.off + (0.9 * Math.sin(e.t * 0.11 + e.sem) + s.planos * 1.6) * dt, -22, 22); s.trim = red(e.r.off / 22); if (Math.abs(e.r.off) > 18 && e.t > e.r.tch) { e.r.tch = e.t + 6; choque(e, mapas, 3, 0.4); } }
      s.agua = Math.min(100, s.agua + dt * SUBIDA.juntas[n] * (brava(e) ? (n > 4 ? 0.7 : 1) : e.noche ? (n > 4 ? 0.4 : 0.55) : 1));
    }
  }
  ecoFuera(e, dt, mapas);
}
// En la noche sube en dos partes; en la última, lo que se haya respirado de las botellas falta (nunca baja del 70 %)
export const velSubida = (e) => (e.r.hasta ? 3.4 : 2.3 * (0.7 + 0.3 * (e.noche.aire ?? 1)));
export const ruidoBarco = (e) => { const E = e.sub.energia; return ([0, 2.6, 8][E.motor] * (tiene(e, 'sordina') ? 0.5 : 1)) + E.bomba * 1.6 + (e.sub.tocadiscos ? 3 : 0); };

// El Eco por el casco: se acerca con el ruido, se agarra, golpea; con silencio se suelta
function ecoFuera(e, dt, mapas) {
  const c = e.eco, s = e.sub, r = e.r; if (c.lugar !== 'fuera') return;
  if (e.fase === 'subida' && e.r.ff) return;   // el final lo lleva final.js
  if (e.fase === 'subida') {   // agarrado a la cúpula: el silencio ya no vale, solo el ping de cerca
    if (c.estado !== 'golpea') { if (e.t > r.tsub) { c.u = 0.95; cambia(e, 'golpea'); r.tg = e.t + 1.5; } }
    else if (e.t > r.tg) { r.tg = e.t + entre(e, 4, 5.5); suceso(e, 'casco', { u: c.u, fuerza: 0.8 }); danar(e, SUBIDA.golpe[gente(e)] * (brava(e) ? (gente(e) > 4 ? 1.3 : gente(e) > 3 ? 1.8 : 2.3) : 1) * (0.35 + 1.05 * (e.r.hol || 0)) * (tiene(e, 'foco') ? 0.7 : 1)); if (azar(e) < 0.12) averia(e, mapas, 'agua', 26); }
    return;
  }
  if (e.tramo === 0) return;
  r.atn = lim(r.atn + (ruidoBarco(e) * aj(e, 'atencion') - 4) * dt, 0, 120);
  const meta = c.estado === 'lejos' ? 0.08 : r.uMeta ?? 0.5; c.u = red(lim(c.u + lim(meta - c.u, -0.12 * dt, 0.12 * dt), 0, 1), 1000);
  if (r.abordaje === 'dentro' || r.abordaje === 'agua') return;
  if (c.estado === 'lejos') { if (r.atn > 50 && e.t > r.tAtn) { cambia(e, 'ronda'); r.uMeta = red(azar(e)); r.tg = e.t + 3; } }
  else if (c.estado === 'ronda' || c.estado === 'acecha') {
    if (e.t > r.tg) { r.tg = e.t + entre(e, 4, 7); suceso(e, 'rasca', { u: c.u }); r.uMeta = red(azar(e)); }
    if (r.atn > 80 && c.estado === 'ronda') cambia(e, 'acecha'); if (r.atn >= 100) { cambia(e, 'golpea'); r.tg = e.t + 1.5; susto(e); }
    if (r.atn < 22) { cambia(e, 'lejos'); r.tAtn = e.t + 15; }
  } else if (c.estado === 'golpea') {
    if (e.t > r.tg) { r.tg = e.t + entre(e, 3.4, 4.8); suceso(e, 'casco', { u: c.u, fuerza: 1 }); danar(e, (e.tramo === 1 ? 2 : 3) * aj(e, 'golpe')); if (azar(e) < 0.16) averia(e, mapas, 'agua', c.u * 28); }
    if (r.atn < 60) { cambia(e, 'lejos'); r.tAtn = e.t + 24; r.atn = 10; }
  }
}
// Ping: dice dónde está la baliza durante 8 s, pero suena. En la subida, lo espanta de la cúpula.
export function ping(e, mapas, j) {
  const s = e.sub; if (e.t - s.ping < 6) return false; s.ping = red(e.t, 10); suceso(e, 'ping');
  if (e.fase === 'subida') { if (e.eco.lugar === 'fuera' && e.eco.estado === 'golpea') { cambia(e, 'lejos'); e.eco.u = 0.5; e.r.tsub = e.t + SUBIDA.vuelve[gente(e)] * (brava(e) ? 0.55 : 1) * (1 - 0.4 * (e.r.hol || 0)) * entre(e, 0.8, 1.4); } } else ruidoCasco(e, 11);
  ruido(e, mapas, 'sub', j.x, j.z, 9, 'ping'); return true;
}

// El abordaje del tramo 3
export function pasoAbordaje(e, dt, mapas) {
  const r = e.r, c = e.eco, s = e.sub; if (e.tramo !== 3 || e.fase !== 'bajada' || r.abordaje === 'echado') return;
  const q = mapas.sub.entradas[0];
  if (r.abordaje === 'pendiente' && s.avance > 0.3) { r.abordaje = 'golpea'; r.tab = e.t + 6 * (tiene(e, 'cerrojos') ? 3 : 1); if (c.estado !== 'lejos') cambia(e, 'lejos'); if (!s.tapa) r.tab = e.t + 4; }
  if (r.abordaje === 'golpea') {
    if (s.tapa && e.t > (r.tg2 || 0)) { r.tg2 = e.t + 1.2; suceso(e, 'golpepuerta', { lugar: 'sub', id: 'tapa' }); }
    if (e.t > r.tab) { if (s.tapa) { s.tapa = false; suceso(e, 'cede', { lugar: 'sub', id: 'tapa' }); } r.abordaje = 'dentro'; r.tde = e.t + 30; entraEco(e, mapas, 'sub', q); e.r.eco.calma = e.t + 7; e.r.eco.tEntra = e.t; suceso(e, 'aborda', { entrada: q.id }); susto(e); }
  }
  if (r.abordaje === 'dentro') {
    if (c.lugar === 'fuera') { r.abordaje = 'agua'; r.tab = e.t + 14; return; }
    if (e.t > r.tde) { r.tde = e.t + entre(e, 26, 38); if (['ronda', 'escucha'].includes(c.estado) && e.averias.length < 2) averia(e, mapas, azar(e) < 0.4 ? 'agua' : 'chispa', c.x); }   // destroza lo que encuentra
  }
  if (r.abordaje === 'agua') {
    if (s.tapa) { r.abordaje = 'echado'; suceso(e, 'echado'); c.u = 0.3; r.atn = 0; r.tAtn = e.t + 30; e.cuenta.echado = red(e.t); }
    else if (e.t > r.tab) { r.abordaje = 'dentro'; r.tde = e.t + 30; entraEco(e, mapas, 'sub', q); suceso(e, 'aborda', { entrada: q.id }); }
  }
}
