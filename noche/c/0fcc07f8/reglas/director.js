// El director: mide la tensión y aprieta o afloja. Nunca dos sustos seguidos ni más de 75 s sin nada que inquiete.
import { gente, apunta, lim, red, dist, azar, entre, elige, suceso, efi, enPie, navegando, cosaTipo } from './comun.js';
export const META = 36;
export const susto = (e) => { e.r.tsus = e.r.tinq = e.r.tev = e.t; e.cuenta.sustos = (e.cuenta.sustos || 0) + 1; };
export const puedeSusto = (e) => e.t - e.r.tsus > 40;

export function tensionAhora(e) {
  const c = e.eco; let v = navegando(e) ? 10 : 14;
  if (c.lugar && c.lugar !== 'fuera') {
    let d = 99; for (const j of e.jugadores) if (enPie(j) && j.lugar === c.lugar) d = Math.min(d, dist(j, c));
    v += 48 * lim(1 - d / 15, 0, 1) + (d < 99 ? 6 : 0) + (c.estado === 'caza' ? 34 : c.estado === 'golpea' ? 22 : c.estado === 'coge' || c.estado === 'arrastra' ? 45 : c.estado === 'acecha' ? 10 : 0);
  } else if (navegando(e)) v += { ronda: 14, acecha: 24, golpea: 42 }[c.estado] || 0;
  v += e.jugadores.filter((j) => j.estado === 'capullo').length * 18 + Math.min(24, e.averias.length * 7);
  if (e.sub.casco < 35) v += 12; if (e.sub.agua > 50) v += 14; if (e.r.despierto) v += 12; if (e.fase === 'subida') v += 24;
  for (const j of e.jugadores) if (j.aire < 30 && enPie(j)) v += 8;
  v += 16 * Math.exp(-(e.t - (e.r.tev ?? -99)) / 12);
  return Math.min(100, v);
}
export function pasoDirector(e, dt, mapas) {
  const d = e.director, a = tensionAhora(e), r = e.r;
  d.tension = red(d.tension + (a - d.tension) * Math.min(1, dt / 3)); r.med += (a - r.med) * Math.min(1, dt / 60);
  // Holgura (0..1), del gemelo en adelante: a un grupo de tres o cuatro al que le va muy bien, el mar le aprieta; a quien va justo, no. En la subida se queda como llegó
  const n = gente(e); if (e.noche?.ayuda) r.hol = 0; else if (e.fase !== 'subida') r.hol = n < 3 || e.tramo < 3 || e.fase === 'bajada' ? 0 : red((n > 3 ? 0.95 : 1) * lim((e.sub.casco - 40) / 40, 0, 1) * lim(1 - 0.5 * ((e.cuenta.cogidas || 0) / n), 0.3, 1));
  r.aprieta = red(lim((META + 22 * r.hol - r.med) / 22, -1, 1) + (r.despierto && gente(e) > 1 ? 0.25 : 0));
  if (d.tension > 45) r.tinq = e.t;
  if (e.t > r.tim) imita(e, mapas);
  // Dos señales antes del minuto 4, que no son un ataque: algo roza el casco (y calla si se para el motor) y una voz que no es de nadie
  if (e.modo !== 'aprender' && !r.roce && e.fase === 'bajada' && e.tramo === 1 && (e.sub.avance > 0.38 || e.t > 150) && e.sub.energia.motor > 0 && e.eco.estado === 'lejos') { r.roce = 1; r.tinq = r.tev = e.t; r.tAtn = Math.max(r.tAtn, e.t + 32); suceso(e, 'roce', { u: 0.2 + 0.6 * azar(e), seg: 30 }); }
  if (e.modo === 'aprender') r.voz = -1;
  else if (!r.voz) r.voz = red(entre(e, 150, 200));
  else if (r.voz > 0 && e.t > r.voz && (e.t - r.tsus > 15 || e.t > 225)) { r.voz = -1; r.tinq = r.tev = e.t; suceso(e, 'voznadie', { v: Math.floor(azar(e) * 3) }); }
  // Demasiado rato sin nada: algo pequeño y mal puesto
  if (e.t - r.tinq > r.cal) { r.tinq = r.tev = e.t; r.cal = red(entre(e, 26, 58)); inquieta(e, mapas); }
}
function inquieta(e, mapas) {
  if (navegando(e)) { const u = red(azar(e)); return azar(e) < 0.5 ? suceso(e, 'rasca', { u }) : suceso(e, 'casco', { u, fuerza: 0.35 }); }
  const c = e.eco, k = azar(e);
  if (e.parada && c.lugar === 'fuera') return k < 0.4 ? suceso(e, 'casco', { u: red(azar(e)), fuerza: 0.4 }) : k < 0.7 ? suceso(e, 'rasca', { u: red(azar(e)) }) : parpadeo(e);
  return parpadeo(e);
}
const parpadeo = (e) => { suceso(e, 'luz'); e.r.tluz = e.t + 1.6; };
// Imita la voz de alguien. El sonido sale de donde está él: no hace trampas.
function imita(e, mapas) {
  const c = e.eco, r = e.r; r.tim = e.t + entre(e, 38, 75) - 12 * r.aprieta;
  if (!c.lugar || c.lugar === 'fuera' || !['ronda', 'escucha'].includes(c.estado) || e.tramo < 2) return;
  const g = e.jugadores.map((j, i) => [j, i]).filter(([j]) => enPie(j) && j.lugar === c.lugar); if (!g.length) return;
  const otros = e.jugadores.map((_, i) => i).filter((i) => !e.jugadores[i].fuera); let de = elige(e, otros); if (gente(e) === 1) de = 0;
  // si hay varios, mejor la voz de quien está lejos de los demás
  if (g.length > 1) { let m = -1; for (const [j, i] of g) { const d = Math.min(...g.filter(([, k]) => k !== i).map(([o]) => dist(o, j))); if (d > m) { m = d; de = i; } } if (m < 6) return; }
  apunta(e, de, 'imita'); suceso(e, 'imita', { lugar: c.lugar, x: c.x, z: c.z, de }); r.tinq = r.tev = e.t; e.cuenta.imita = (e.cuenta.imita || 0) + 1;
}
export function pasoLuces(e) {
  const p = e.t < (e.r.tluz || 0) ? 0.25 + 0.6 * Math.abs(Math.sin(e.t * 23)) : 1, s = e.sub;
  e.luces.sub = red((s.bateria <= 0 ? 0.18 : s.energia.luces ? 1 : 0.35) * p);
  if (e.parada) e.luces[e.parada] = red((e.noche?.vuelta ? 0.05 : e.parada === 'cota400' ? (e.r.gen ? (e.r.despierto ? 0.6 : 1) : 0.15) : e.parada === 'gemelo' ? (e.r.despierto ? 0.75 : 0.3) : 0.35) * p);
}
