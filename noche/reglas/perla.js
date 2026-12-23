// La Perla: dos llaves que se giran casi a la vez, la cámara acorazada, un cofre que roza, la gramola y un Eco que anda cuando andáis.
import { gente, enPie, red, dist, suceso, objeto, dejar, cosaTipo, OYE } from './comun.js';
import { ruido } from './eco.js';
// Con quién se puede contar: en pie y con señales de vida en el último minuto. Ni el que se fue, ni el cogido, ni el perdido, ni quien ha dejado el mando a bordo
export const QUIETO = 60;
export const cuentan = (e) => e.jugadores.filter((j, i) => enPie(j) && e.t - (e.r.act?.[i] ?? e.r.tpar ?? 0) < QUIETO).length;
export const VENTANA = (e) => (cuentan(e) < 2 ? 40 : 15), GRAMOLA = { dura: 60, radio: 9 };
export const cerraduras = (mapas) => mapas.perla.cosas.filter((c) => c.tipo === 'cerradura');
export function empiezaPerla(e, mapas) { const p = e.puertas.perla; e.r.act = []; p.camara = { abierta: false, golpe: 0, rota: false, llave: true }; for (const c of cerraduras(mapas)) p[c.id] = { abierta: false, golpe: 0, rota: false, puesta: false, hasta: 0 }; e.r.gram = 0; }
export const abierta = (e) => !!e.puertas.perla?.camara?.abierta;
// Qué decir con las dos llaves puestas: una cada uno; solo de verdad, las dos; o solo ahí abajo, que baje otro
export const comoGirar = (e) => (cuentan(e) < 2 ? 'girarsolo' : e.jugadores.filter((j) => enPie(j) && j.lugar === 'perla').length < 2 ? 'girarotro' : 'girar');
export const puestas = (e, mapas) => cerraduras(mapas).filter((c) => e.puertas.perla[c.id].puesta).length;
// La llave se queda en la cerradura; girada, aguanta un rato con un tictac y salta. Las dos a la vez, abren
export function giraCerradura(e, i, c, mapas) {
  const P = e.puertas.perla, p = P[c.id], j = e.jugadores[i], o = objeto(e, j.lleva); if (!p || abierta(e) || e.t < p.hasta - 0.5) return false;
  e.r.act ||= []; while (e.r.act.length < i) e.r.act.push(e.r.tpar); e.r.act[i] = red(e.t, 10);
  if (!p.puesta) { if (o?.tipo !== 'llave') return false; p.puesta = true; e.objetos.splice(e.objetos.indexOf(o), 1); j.lleva = null; }
  const seg = VENTANA(e); p.hasta = red(e.t + seg, 10); p.quien = i;
  if (cuentan(e) > 1) for (const q of cerraduras(mapas)) if (q.id !== c.id && P[q.id].quien === i) P[q.id].hasta = 0;   // habiendo otro, la misma mano no vale para las dos
  suceso(e, 'gira', { lugar: 'perla', id: c.id, x: c.x, z: c.z, seg }); ruido(e, mapas, 'perla', c.x, c.z, 6, i, { calla: true });
  if (cerraduras(mapas).every((q) => P[q.id].puesta && P[q.id].hasta > e.t)) { delete P.camara.llave; P.camara.abierta = true; for (const q of cerraduras(mapas)) P[q.id].hasta = 0; const d = mapas.perla.puertas.find((q) => q.id === 'camara'); suceso(e, 'puerta', { lugar: 'perla', id: 'camara', abierta: true, fuerte: true }); suceso(e, 'luz'); ruido(e, mapas, 'perla', d.x, d.z, OYE.portazo, 'camara'); }
  return true;
}
export const gramola = (e, lugar, x, z, mapas) => { if (lugar !== 'perla' || !(e.r.gram > e.t)) return 0; const c = cosaTipo(mapas, 'perla', 'gramola'); return c && dist(c, { x, z }) < GRAMOLA.radio ? 1 : 0; };
export function ponGramola(e, i, c, mapas) { const suena = !(e.r.gram > e.t); e.r.gram = suena ? red(e.t + GRAMOLA.dura, 10) : 0; e.puertas.perla.gramola = { abierta: suena, golpe: 0, rota: false }; suceso(e, 'gramola', { suena, x: c.x, z: c.z }); ruido(e, mapas, 'perla', c.x, c.z, 8, i, { calla: true }); return true; }
export function pasoPerla(e) {
  e.jugadores.forEach((j, i) => { if ((j.anda || j.usando || j.voz > 0.1) && !(e.t - (e.r.act?.[i] ?? -99) < 2)) { e.r.act ||= []; while (e.r.act.length < i) e.r.act.push(e.r.tpar); e.r.act[i] = red(e.t, 10); } });
  const g = e.puertas.perla?.gramola; if (g?.abierta && e.t > e.r.gram) g.abierta = false; }
// El cofre: con otro a menos de 1,6 m va en vilo; solo, roza el suelo
export const enVilo = (e, i) => { const j = e.jugadores[i]; return e.jugadores.some((o, k) => k !== i && enPie(o) && !o.lleva && o.lugar === j.lugar && dist(o, j) < 1.6); };
export const roza = (e, i) => { const j = e.jugadores[i]; return j.lleva && objeto(e, j.lleva)?.tipo === 'cofre' && !enVilo(e, i); };
// Anda cuando andáis y se para cuando os paráis, con un paso de más. Si nadie se mueve en 20 s, sigue
export function espejo(e) {
  const c = e.eco, r = e.r.eco; if (c.lugar !== 'perla' || !['ronda', 'acecha'].includes(c.estado)) return 1;
  if (e.jugadores.some((j) => enPie(j) && j.lugar === 'perla' && j.anda && dist(j, c) < 18) || !e.jugadores.some((j) => enPie(j) && j.lugar === 'perla' && dist(j, c) < 18)) { r.tMov = e.t; return 1; }
  const q = e.t - (r.tMov ?? -99); return q < 0.7 || q > 20 ? 1 : 0;
}
