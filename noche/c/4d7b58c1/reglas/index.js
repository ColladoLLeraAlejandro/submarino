// Submarino 2: reglas. Todo el juego como lógica pura: corre en Node y en el navegador, con semilla.
import { mover, ruta, ve, aGatas, sitioLibre, libre, salaEn, malla, R_JUG, R_ECO } from './mapa.js';
import { empiezaNoche, pasoNoche, pasoCaida, esFinal, cae, llega, perdidos, entra, ausenta, resumenNoche, premios } from './noche.js';
import { pasoCuidado, loQueToca } from './cuidado.js';
import { pasoReclamo } from './reclamo.js';
import { pasoFinal } from './final.js';
import { pisada } from './suelos.js';
import { roza } from './perla.js';
import { BOTIN_DOBLE } from './mejoras.js';
import { MAX, gente, presentes, gotea, destino, lim, red, dist, giro, suceso, efi, efiJ, aj, tiene, enPie, cogido, objeto, cosaDe, cosaTipo, nuevoObjeto, navegando, velocidad, OYE, VEL, VEL_ECO, TIEMPO, PROF, AJUSTE } from './comun.js';
import { crearEco, pasoEco, ruido, entraEco, cambia } from './eco.js';
import { crearBarco, pasoBarco, pasoAbordaje, empiezaTramo, averia, fosa, energiaMax, quemado, ruidoBarco, DURA } from './barco.js';
import { atracar, pasoParada, objetivo, puertasDe, puedeZarpar, textoObjetivo, TEXTO } from './paradas.js';
import { pasoDirector, pasoLuces } from './director.js';
import { pasoMejoras, MEJORAS } from './mejoras.js';
import { aplicar, queHace, ASIENTOS, ALCANCE, libera } from './acciones.js';
import { bot, llevarBot } from './bots.js';
export { aplicar, queHace, bot, llevarBot, mover, ruta, ve, aGatas, sitioLibre, libre, salaEn, fosa, energiaMax, quemado, velocidad, puedeZarpar, textoObjetivo, TEXTO, MEJORAS, VEL, VEL_ECO, OYE, TIEMPO, PROF, AJUSTE, ALCANCE, ruidoBarco, entra, ausenta, resumenNoche, premios, loQueToca, BOTIN_DOBLE };

export function crear({ sem = 1, nombres = ['Uno'], trajes = [], modo = 'partida', mapas }) {
  for (const k in mapas) if (mapas[k]?.salas) { malla(mapas[k], R_JUG); malla(mapas[k], R_ECO); }   // al empezar, para que no dé un tirón a mitad
  const m = mapas.sub, est = cosaTipo(mapas, 'sub', 'estante') || m.salida, tim = cosaTipo(mapas, 'sub', 'timon') || m.salida;
  const e = { v: 2, sem, t: 0, modo, fase: 'bajada', tramo: 1, parada: null, fin: null, jugadores: [], eco: crearEco(), sub: crearBarco(), puertas: { sub: puertasDe(m) }, luces: { sub: 1 }, objetos: [], averias: [], valor: 0, mejoras: [], oferta: null, votos: {}, objetivo: { id: 'baliza', hecho: 0, total: 100 }, director: { tension: 0 }, sucesos: [], cuenta: {},
    // r: lo que solo usan las reglas (reloj del Eco por fuera, ruido del barco, director, azar)
    r: { rs: (sem * 2654435761) | 0, n: 0, no: 0, eco: { t0: 0 }, off: 0, atn: 0, hito: 0, med: 25, aprieta: 0, tsus: -99, tinq: 0, cal: 45, tim: 60, zaf: 0 } };
  const pe = sitioLibre(m, null, est.x, est.z) || est; e.r.est = { x: red(pe.x), z: red(pe.z), y: 0 };
  nombres.slice(0, MAX).forEach((nombre, i) => {
    const q = sitioLibre(m, null, tim.x - 2.6 - i * (i < 4 ? 0.75 : 0.62), tim.z + [0.3, -1.1, 1.2, -0.4, -1.5, 0.9][i], 0.28, 2) || m.salida;
    e.jugadores.push({ id: i, nombre, traje: trajes[i] ?? i, lugar: 'sub', x: red(q.x), z: red(q.z), rot: 0, mira: 0, postura: 'pie', anda: false, lleva: null, linterna: false, aire: 100, aliento: 1, voz: 0, estado: 'vivo', escondite: null, hasta: 0, usando: null });
  });
  e.r.zaf = aj(e, 'zafarse') + (modo === 'noche' ? 1 : 0);
  const cerca = (dx, dz) => { const q = sitioLibre(m, null, pe.x + dx, pe.z + dz, 0.2, 2.5) || pe; return { x: red(q.x), z: red(q.z) }; };
  nuevoObjeto(e, { tipo: 'parche', peso: 0.1, ...cerca(-0.3, 0.5) }); nuevoObjeto(e, { tipo: 'parche', peso: 0.1, ...cerca(-0.6, 0.7) }); nuevoObjeto(e, { tipo: 'extintor', peso: 0.3, ...cerca(-0.2, -0.6) }); nuevoObjeto(e, { tipo: 'chatarra', peso: 0.1, ...cerca(-0.8, 0.1) });
  if (modo === 'noche') empiezaNoche(e, mapas);
  empiezaTramo(e, modo === 'aprender' ? 0 : 1); if (modo === 'aprender') { e.sub.tapa = true; e.r.ap = 0; e.r.tav = 1e9; e.r.tim = 1e9; e.objetivo = { id: 'a-timon', hecho: 0, total: 1 }; }
  return e;
}

export function paso(e, dt, mapas) {
  if (e.fase === 'fin' || !presentes(e).length) return; dt = Math.min(dt, 0.25); e.t = red(e.t + dt, 1000);
  if (e.fase === 'caida') { pasoCaida(e, dt, mapas); if (e.fase !== 'caida') e.objetivo = objetivo(e); return; }
  pasoJugadores(e, dt, mapas); pasoBarco(e, dt, mapas); pasoAbordaje(e, dt, mapas); pasoRuidos(e, mapas); pasoEco(e, dt, mapas); pasoParada(e, dt, mapas); pasoMejoras(e);
  if (e.noche) { pasoNoche(e, dt, mapas); pasoReclamo(e, dt, mapas); pasoFinal(e, dt, mapas); pasoCuidado(e, dt, mapas); }
  if (e.modo === 'aprender') pasoAprender(e, dt, mapas); else pasoDirector(e, dt, mapas);
  pasoLuces(e);
  if (e.fase === 'bajada' && e.sub.avance >= 1 && (e.tramo !== 3 || e.r.abordaje === 'echado')) atracar(e, mapas, e.modo === 'aprender' ? 'carmela' : destino(e));
  if (e.fase === 'subida' && e.r.hasta && e.sub.prof <= e.r.hasta) atracar(e, mapas, 'vuelta');
  if (e.fase === 'subida' && e.sub.prof <= 0) { suceso(e, 'superficie'); acaba(e, 'arriba'); }
  if (e.modo !== 'aprender') {
    if (e.sub.casco <= 0) acaba(e, 'casco'); else if (e.sub.agua >= 100) acaba(e, 'agua');
    else if (perdidos(e)) acaba(e, 'cogidos');
  }
  if (e.modo !== 'aprender' || e.fase === 'fin') e.objetivo = objetivo(e);
  const c = e.eco; c.x = red(c.x, 1000); c.z = red(c.z, 1000); c.rot = red(c.rot, 1000); c.abierto = red(c.abierto);
  for (const q of [e.r, e.r.eco]) for (const k in q) if (typeof q[k] === 'number' && !Number.isInteger(q[k])) q[k] = red(q[k], 1000);
  const s = e.sub; for (const k of ['prof', 'casco', 'agua', 'bateria']) s[k] = red(s[k], 1000); for (const k of ['avance', 'rumbo', 'desvio', 'vel']) s[k] = red(s[k], 1e5);
}
function acaba(e, como) {
  if (e.fase === 'fin' || e.fase === 'caida') return;
  if (e.noche) { if (como === 'arriba') llega(e); else if (!esFinal(e)) return cae(e, como); else como = 'vacio'; }   // en la última subida no os devuelve: el barco llega solo
  e.fase = 'fin'; e.fin = como; suceso(e, 'fin', { como }); }

function pasoJugadores(e, dt, mapas) {
  const seco = 100 / (TIEMPO.aire * (tiene(e, 'tanque') ? 1.7 : 1));
  e.jugadores.forEach((j, i) => {
    const x = efiJ(e, i); if (j.lleva) { const o = objeto(e, j.lleva); if (o) { o.x = red(j.x); o.z = red(j.z); o.lugar = j.lugar; } else j.lleva = null; }
    if (x.hold && e.t - x.hold.t > 0.5) x.hold = null;
    if (j.usando && !x.hold) { const c = cosaDe(mapas, j.lugar, j.usando); if (!c || !ASIENTOS.includes(c.tipo) || (e.fase === 'parada' && c.tipo === 'timon')) j.usando = null; }
    if (j.estado === 'capullo') { if (j.hasta && e.t > j.hasta && e.modo !== 'aprender') { j.estado = 'perdido'; j.hasta = 0; suceso(e, 'perdido', { i }); } return; }
    if (!enPie(j)) return;
    // Pasos: el ruido sale de lo que se ha movido de verdad
    if (j.estado === 'vivo') {
      const mo = x.x == null ? 0 : Math.hypot(j.x - x.x, j.z - x.z); x.x = j.x; x.z = j.z; if (j.anda && mo < 2) x.d += mo;
      if (x.d > { corre: 1.3, pie: 0.8, agachado: 0.6, gatas: 0.5 }[j.postura]) { x.d = 0; ruido(e, mapas, j.lugar, j.x, j.z, e.noche ? Math.max(pisada(e, i, mapas), roza(e, i) ? 9 : 0) : OYE[j.postura], i, { calla: true }); }
    }
    const corre = j.postura === 'corre' && j.anda; j.aliento = red(lim(j.aliento + (corre ? -dt / TIEMPO.cansa : dt / TIEMPO.descansa), 0, 1), 1000);
    if (j.voz > 0.08 && e.t - x.tVoz > 0.5) { x.tVoz = e.t; ruido(e, mapas, j.lugar, j.x, j.z, OYE.voz * j.voz, i, { calla: true }); }
    // Aire: dentro del barco y donde lo hay, se recupera
    const sala = j.lugar === 'sub' ? null : salaEn(mapas[j.lugar], j.x, j.z) || x.sala; x.sala = sala;
    j.aire = red(lim(j.aire + dt * (j.lugar === 'sub' || (sala && sala.aire && !e.noche?.vuelta) ? 12 : -seco * (corre ? 1.6 : 1)), 0, 100), 1000);
    if (j.aire <= 0 && e.modo !== 'aprender') { x.ahogo = (x.ahogo || 0) + dt; if (x.ahogo > 12) { x.ahogo = 0; desmaya(e, i, mapas); } } else x.ahogo = 0;
  });
}
// Sin aire: cae ahí mismo y hay que sacarlo igual que de un capullo
function desmaya(e, i, mapas) { const j = e.jugadores[i]; if (j.lleva) { const o = objeto(e, j.lleva); if (o) { o.de = null; o.x = j.x; o.z = j.z; } j.lleva = null; } Object.assign(j, { estado: 'capullo', hasta: red(e.t + TIEMPO.capullo, 10), usando: null, escondite: null, anda: false }); e.cuenta.ahogos = (e.cuenta.ahogos || 0) + 1; suceso(e, 'capullo', { i }); }
function pasoRuidos(e, mapas) {
  const r = e.r; if (r.timb && e.t >= r.timb.t) { ruido(e, mapas, 'sub', r.timb.x, r.timb.z, OYE.timbre, 'interfono'); r.timb = null; }
  if (r.camp && e.t > r.camp.t + 1.6) { r.camp.t = e.t; ruido(e, mapas, r.camp.lugar, r.camp.x, r.camp.z, OYE.campana, 'campana'); if (--r.camp.n <= 0) { e.objetos = e.objetos.filter((o) => o.id !== r.camp.id); r.camp = null; } }
}

// Aprender: en solitario, sin perder. Los objetivos avanzan solos al hacer las cosas.
const LECCION = ['a-timon', 'a-ping', 'a-rumbo', 'a-averia', 'a-energia', 'a-tapa', 'a-bajar', 'a-agacha', 'baterias', 'a-esconder', 'baterias', 'volver', 'zarpar'];
function pasoAprender(e, dt, mapas) {
  const r = e.r, s = e.sub, j = e.jugadores[0], id = LECCION[r.ap], u = j.usando && cosaDe(mapas, j.lugar, j.usando)?.tipo; let ya = false, h = 0, total = 1;
  if (e.fase === 'bajada' && r.ap < 5) s.avance = Math.min(s.avance, 0.15 + r.ap * 0.14); else if (e.fase === 'bajada') s.avance = Math.max(s.avance, 0.7);
  if (e.fase === 'parada' && r.ap < 5) r.ap = 5;
  if (e.eco.lugar === 'fuera' && r.ap === 3 && r.k !== 3) { r.k = 3; averia(e, mapas, 'agua', 23); s.agua = Math.max(s.agua, 12); }
  if (id === 'a-timon') ya = u === 'timon'; else if (id === 'a-ping') ya = s.ping > 0;
  else if (id === 'a-rumbo') { r.ok = Math.abs(giro(s.rumbo - s.baliza)) < 0.16 ? (r.ok || 0) + dt : 0; ya = r.ok > 2.5; }
  else if (id === 'a-averia') ya = !e.averias.length; else if (id === 'a-energia') ya = s.energia.bomba > 0;
  else if (id === 'a-tapa') ya = e.fase === 'parada' && !s.tapa; else if (id === 'a-bajar') ya = j.lugar === 'carmela';
  else if (id === 'a-agacha') { if (j.anda && j.postura === 'agachado') r.ok2 = (r.ok2 || 0) + dt; ya = r.ok2 > 3; }
  else if (id === 'baterias') { h = r.entr; total = 2; ya = r.ap === 8 ? r.entr >= 1 : r.entr >= 2; }
  else if (id === 'a-esconder') {
    if (e.eco.lugar === 'fuera' && r.k !== 9 && j.lugar === 'carmela') {   // escondido, entra por la más cercana de las que no caen encima; si no te escondes, a los 12 s, por la más lejana
      r.ok5 = (r.ok5 || 0) + dt; const l = mapas.carmela.entradas.map((q) => [dist(q, j), q]).sort((a, b) => a[0] - b[0]), es = j.estado === 'escondido' && r.ok3 > 1.5;
      if (es || r.ok5 > 12) { r.k = 9; entraEco(e, mapas, 'carmela', (es && l.find((q) => q[0] > 3.6) || l.at(-1))[1]); r.eco.calma = e.t + 8; }
    }
    r.ok3 = j.estado === 'escondido' ? (r.ok3 || 0) + dt : r.ok3 || 0;
    // viene a rondar el escondite, para que se note de qué te escondes; ahí, en la lección, no te saca. Se pasa cuando ha estado encima un momento, o si tarda demasiado
    if (j.estado === 'escondido' && e.eco.lugar === j.lugar) { r.eco.calma = Math.max(r.eco.calma || 0, e.t + 6); const d = dist(e.eco, j); if (e.eco.estado === 'ronda' && d > 2) e.eco.meta = { x: j.x, z: j.z }; if (d < 1.9) r.ok4 = (r.ok4 || 0) + dt; }
    ya = r.ok3 > 5 && (r.ok4 > 5.5 || r.ok3 > 30); if (ya && e.eco.lugar !== 'fuera') { e.eco.meta = null; cambia(e, 'huye'); }
  } else if (id === 'volver') { if (!r.toc9) r.toc9 = 1; ya = j.lugar === 'sub'; } else if (id === 'zarpar') ya = false;
  if (ya && r.ap < LECCION.length - 1) r.ap++;
  if (j.estado === 'capullo' && e.t > j.hasta - TIEMPO.capullo + 4) { libera(e, 0, 0, mapas); if (e.eco.lugar !== 'fuera') { e.eco.meta = null; cambia(e, 'huye'); } }
  j.aire = Math.max(j.aire, 35); if (s.tapa === true && e.fase === 'bajada' && r.ap < 5) r.tapa = 1;
  e.objetivo = { id: LECCION[r.ap], hecho: h, total }; if (e.fin) e.objetivo = { id: 'fin', hecho: 1, total: 1 };
}
