// Lo que comparten todas las reglas: azar con semilla, sucesos, constantes y ajuste por número de jugadores.
import { mover, sitioLibre, aGatas, ve } from './mapa.js';
export const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export const red = (v, d = 100) => Math.round(v * d) / d;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const VEL = { pie: 2.3, agachado: 1.2, corre: 3.4, gatas: 1 };      // m/s de una persona
export const VEL_ECO = { ronda: 1.15, acecha: 1.75, caza: 3.1, arrastra: 1.9, gatas: 1 };
export const OYE = { corre: 13, pie: 5, agachado: 1.2, gatas: 1.2, voz: 14, puerta: 8, portazo: 14, cae: 9, arreglo: 5, campana: 14, timbre: 10 };
export const TIEMPO = { capullo: 60, rescate: 4, golpeaPuerta: 6, escucha: 3, cansa: 5, descansa: 8, aire: 200 };
export const PROF = { carmela: 180, cota400: 400, perla: 560, grieta: 670, gemelo: 780 };
export const MAX = 6;   // jugadores
export const PARADAS = [null, 'carmela', 'cota400', 'gemelo'];

// Ajuste por número de jugadores (índice 1..6). A menos gente, bicho más torpe y menos cosas a la vez.
export const AJUSTE = {
  sep: [0, 2.2, 2, 2, 1.4, 1.7, 1.9],            // s entre dos ruidos para que cuenten como distintos
  ronda: [0, 0.8, 0.9, 0.95, 1.1, 1.05, 1.05],            // velocidad de la ronda
  averia: [0, 58, 42, 27, 18, 14.5, 12],           // s entre averías
  aLaVez: [0, 1, 2, 3, 4, 5, 5],
  fuga: [0, 0.32, 0.46, 0.55, 0.65, 0.68, 0.7],     // % de agua por segundo de cada grieta abierta
  golpe: [0, 0.6, 0.9, 1.1, 1.2, 1.25, 1.3],          // daño del Eco al casco
  curva: [0, 0.45, 0.7, 0.9, 1, 1, 1],         // cuánto serpentea la fosa
  atencion: [0, 0.6, 0.8, 0.95, 1.05, 1.05, 1.05],   // lo deprisa que se fija en el ruido del barco
  zafarse: [0, 2, 1, 1, 0, 0, 0],              // veces (de todo el grupo) que se puede salir por su pie del capullo
};
// Los que cuentan: quien se ha ido (j.fuera) duerme en su litera y no suma para nada
export const presentes = (e) => e.jugadores.filter((j) => !j.fuera);
export const gente = (e) => { let n = 0; for (const j of e.jugadores) if (!j.fuera) n++; return lim(n, 1, MAX); };
export const aj = (e, k) => AJUSTE[k][gente(e)];
export const esNoche = (e) => e.modo === 'noche';
// La ayuda callada: tras caer 1, 2 y 3 veces en el mismo sitio. Nunca lo vuelve inofensivo
export const AYUDA = {
  oye: [1, 0.94, 0.85, 0.72], anda: [1, 0.93, 0.85, 0.76], caza: [1, 0.97, 0.93, 0.87], sep: [1, 1.25, 1.6, 2.2],   // el Eco: oído, ronda, carrera y lo que tarda en estar seguro
  lejos: [0, 0.45, 0.8, 1.2], averia: [1, 1.25, 1.6, 2.2], fuga: [1, 0.8, 0.6, 0.4], dano: [1, 0.8, 0.6, 0.4],
};
// La noche es larga: de salida, algo menos fino que en la partida corta
const NOCHE = { oye: 0.92, sep: 1.25, lejos: 0.3, averia: 1.1, dano: 0.85, fuga: 0.75, caza: 0.98 };
export const ayu = (e, k) => (!e.noche ? AYUDA[k][0] : k === 'lejos' ? AYUDA.lejos[e.noche.ayuda] + NOCHE.lejos - 0.6 * pres(e) : AYUDA[k][e.noche.ayuda] * (NOCHE[k] ?? 1));
// Cuánto está encima el Eco en cada sitio de la noche (0..1): el primero suave, la segunda Cota la peor. Se nota en lo que tarda en volver y en lo cerca que ronda
const PRESENCIA = { carmela: 0.15, cota400: 0.5, perla: 0.4, grieta: 0.4, gemelo: 0.85, vuelta: 1 };
export const pres = (e) => (!e.noche ? 0 : Math.max(0, (e.fase === 'subida' ? 0.7 : PRESENCIA[e.noche.vuelta ? 'vuelta' : destino(e)] ?? 0.5) - 0.2 * e.noche.ayuda));
export const destino = (e) => (e.noche ? e.noche.plan[e.noche.n - 1] ?? null : PARADAS[e.tramo]);
// Lo que hace cada uno, para los apodos del final: e.cuenta.j[i]. Solo en la noche
export function apunta(e, i, k, n = 1) { if (!e.noche || typeof i !== 'number' || !e.jugadores[i]) return; const l = (e.cuenta.j ||= []); while (l.length <= i) l.push({}); l[i][k] = (l[i][k] || 0) + n; }
// Lo que va por fracciones se junta aparte y se apunta de uno en uno (menos bytes)
export function gotea(e, i, k, n) { if (!e.noche) return; const x = (efiJ(e, i).got ||= {}); x[k] = (x[k] || 0) + n; if (x[k] >= 1) { const q = Math.floor(x[k]); x[k] -= q; apunta(e, i, k, q); } }

// Azar: el estado del generador vive en e.r.rs
export function azar(e) { let s = (e.r.rs = (e.r.rs + 0x6d2b79f5) | 0); let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const entre = (e, a, b) => a + (b - a) * azar(e);
export const elige = (e, l) => l[Math.floor(azar(e) * l.length)];

export function suceso(e, tipo, o = {}) {
  // n es el orden: por él saben los demás qué han visto ya. Ningún dato puede pisarlo
  const s = { n: ++e.r.n, t: red(e.t, 10), tipo };
  for (const k in o) if (o[k] !== undefined && !(k in s)) s[k] = typeof o[k] === 'number' ? red(o[k]) : o[k];
  e.sucesos.push(s); while (e.sucesos.length > 40 || (e.sucesos.length > 6 && e.sucesos[0].t < e.t - 5)) e.sucesos.shift(); return s;   // los 40 últimos, y nada de hace más de 5 s
}
// Cosas que se pueden perder sin romper nada (rutas, relojes de pasos): no viajan por la red
const EFI = new WeakMap();
export function efi(e) { let x = EFI.get(e); if (!x) EFI.set(e, (x = { eco: {}, j: [], charla: { tareas: {}, dicho: {} } })); return x; }
export const efiJ = (e, i) => (efi(e).j[i] ||= { d: 0, x: null, z: null, tVoz: 0, tLat: 0, hold: null });

export const enPie = (j) => !j.fuera && (j.estado === 'vivo' || j.estado === 'escondido');
export const cogido = (j) => !j.fuera && !enPie(j);
export const ocupa = (e, lugar, id) => e.jugadores.some((o) => !o.fuera && o.lugar === lugar && o.escondite === id);
// ¿Puede salir solo del capullo? Con las zafadas del grupo o, en la noche, quien lleva 20 s en él, 30 en los dos peores sitios (5 s si volvió a uno)
export const zafaGratis = (e, i) => !!e.noche && (e.jugadores[i].hasta ? e.t > e.jugadores[i].hasta - TIEMPO.capullo + (pres(e) > 0.7 ? 30 : 20) : e.r.vuel?.[i] != null && e.t - e.r.vuel[i] > 5);
export const puedeZafar = (e, i) => e.r.zaf > 0 || zafaGratis(e, i);
export const navegando = (e) => e.fase === 'bajada' || e.fase === 'subida';
export const tiene = (e, m) => e.mejoras.includes(m);
export const objeto = (e, id) => e.objetos.find((o) => o.id === id);
export const cosaDe = (mapas, lugar, id) => mapas[lugar]?.cosas.find((c) => c.id === id);
export const cosaTipo = (mapas, lugar, tipo) => mapas[lugar].cosas.find((c) => c.tipo === tipo);
// «puesto» solo aparece al dejarlo en el estante (menos bytes)
export const nuevoObjeto = (e, o) => { const q = { id: 'o' + ++e.r.no, tipo: 'chatarra', valor: 0, peso: 0.2, lugar: 'sub', x: 0, z: 0, y: 0, de: null, ...o }; e.objetos.push(q); return q; };
export function dejar(e, i, x, z, y = 0) { const j = e.jugadores[i], o = objeto(e, j.lleva); j.lleva = null; if (o) Object.assign(o, { de: null, lugar: j.lugar, x: red(x), z: red(z), y }); return o; }
export function ponerEn(e, mapas, j, lugar, p) {
  let q = sitioLibre(mapas[lugar], null, p.x, p.z) || p; const choca = (a) => e.jugadores.some((o) => o !== j && enPie(o) && o.lugar === lugar && Math.hypot(o.x - a.x, o.z - a.z) < 0.5);
  for (let k = 0; k < 16 && choca(q); k++) { const a = sitioLibre(mapas[lugar], null, p.x + Math.cos(k * 0.79) * (0.6 + 0.3 * (k >> 3)), p.z + Math.sin(k * 0.79) * (0.6 + 0.3 * (k >> 3)), 0.28, 0.3); if (a && !choca(a)) q = a; }   // dos no aparecen en el mismo punto
  if (choca(q)) for (let k = 0; k < 60; k++) { const r = 0.6 + 0.35 * (k >> 4), a = sitioLibre(mapas[lugar], null, p.x + Math.cos(k * 0.393) * r, p.z + Math.sin(k * 0.393) * r, 0.28, 0.3); if (a && !choca(a) && ve(mapas[lugar], null, q, a)) { q = a; break; } }   // en un rincón estrecho, más lejos pero a la vista
  j.lugar = lugar; j.x = red(q.x); j.z = red(q.z); j.postura = aGatas(mapas[lugar], q.x, q.z) ? 'gatas' : 'pie'; j.anda = false; }
export const paso2 = (mapas, lugar, est, a, b, r) => mover(mapas, lugar, est, a, b, r);
// Velocidad máxima ahora mismo: el peso frena y con lo muy pesado no se corre
export function velocidad(e, i, mapas, quiere) {
  const j = e.jugadores[i], o = j.lleva && objeto(e, j.lleva), p = o ? o.peso : 0, m = mapas[j.lugar];
  let k = quiere || j.postura; if (m && aGatas(m, j.x, j.z)) k = 'gatas'; if (k === 'corre' && (p > 0.6 || j.aliento <= 0.02)) k = 'pie';
  return (VEL[k] || VEL.pie) * (1 - 0.4 * p) * (j.lugar === 'sub' && e.sub.agua > 40 ? 0.8 : 1);
}
