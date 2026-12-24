// Lo que puede hacer cada jugador: aplicar() valida y ejecuta, queHace() dice qué se puede hacer con lo que miras.
import { mover, sitioLibre, aGatas, salaEn, puertaEn, ve, prep, cerrada } from './mapa.js';
import { esFinal, reintentar, llamaTapa } from './noche.js';
import { naceReclamo, dejaReclamo } from './reclamo.js';
import { trabada } from './separa.js';
import { giraCerradura, ponGramola, abierta, enVilo } from './perla.js';
import { cortaNervio, falta } from './grieta.js';
import { arrancada, respira } from './vuelta.js';
import { puedeTirar, tira, FINAL } from './final.js';
import { gente, apunta, ocupa, puedeZafar, zafaGratis, navegando, lim, red, dist, giro, suceso, efi, efiJ, aj, tiene, enPie, objeto, cosaDe, cosaTipo, dejar, ponerEn, velocidad, OYE, TIEMPO } from './comun.js';
import { ruido, cambia, suelta as sueltaEco } from './eco.js';
import { repartir, ping, arreglo, energiaMax, quemado } from './barco.js';
import { puedeZarpar, zarpar, entregar, entregado } from './paradas.js';
import { votar } from './mejoras.js';
import { empiezaPaso } from './leccion.js';
import { aplicarC, queHaceC, golpea, aparta } from './carmela.js';

export const ALCANCE = 1.9, ASIENTOS = ['timon', 'profundidad', 'escucha', 'mapa'];
const HOLD = { tapa: 1.5, zarpar: 2, generador: 6, palanca: 4, cinta: 3, corazon: 5, bateria: 6, caja: 12, lastre: 3, zafarse: 8, forcejeo: 6 };
const cerca = (j, o, r = ALCANCE) => !!o && Math.hypot(o.x - j.x, o.z - j.z) <= r;
const ocupado = (e, i, id) => e.jugadores.some((o, k) => k !== i && enPie(o) && o.usando === id);
// Mantener: suma lo que llega; si se deja 0,5 s, vuelve a cero. true al completarse
function mantener(e, i, clave, dt, dur) {
  const x = efiJ(e, i); if (!x.hold || x.hold.k !== clave || e.t - x.hold.t > 0.5) x.hold = { k: clave, p: 0, t: e.t }; x.hold.p += lim(dt || 0.05, 0, 0.25); x.hold.t = e.t;
  if (x.hold.p >= dur) { x.hold = null; return true; } return false;
}
// Esfuerzo de la cosa, no de quien empuja: parar no lo pierde, y se suma entre dos (dos como mucho).
// e.r.esf = { de: parada en la que vale, 'lugar:cosa': [segundos hechos, cuándo, [[quién, cuándo]…]] }. Al atracar o repetir un sitio (o con «Otra vez») cambia el sello y se vacía.
// Con las personas (capullo, zafarse) lo hecho dura 20 s sin tocarlo: así no pasa de un capullo al siguiente.
const OLVIDA = 20, sello = (e) => `${e.r.tpar ?? 0}/${e.noche?.vueltas || 0}`, kEsf = (j, id) => `${j.lugar}:${id}`, delEsf = (e, j, id, olvida) => { const l = e.r.esf, v = l && l.de === sello(e) ? l[kEsf(j, id)] : null; return !v || (olvida && e.t - v[1] > olvida) ? null : v; }, hecho = (e, j, id, olvida) => delEsf(e, j, id, olvida)?.[0] || 0;
function empujar(e, i, id, dt, dur, olvida) {
  const j = e.jugadores[i], k = kEsf(j, id), v = delEsf(e, j, id, olvida), van = (v?.[2] || []).filter(([q, t]) => q !== i && e.t - t < 0.6); efiJ(e, i).hold = { k: id, p: 0, t: e.t }; if (van.length >= 2) return false;
  if (e.r.esf?.de !== sello(e)) e.r.esf = { de: sello(e) }; const p = (v?.[0] || 0) + lim(dt || 0.05, 0, 0.25);
  if (p >= dur) { delete e.r.esf[k]; return true; } e.r.esf[k] = [red(p, 1000), red(e.t, 100), [...van, [i, red(e.t, 100)]]]; return false;
}
const cada = (e, i, k, s) => { const x = efiJ(e, i); x.cada ||= {}; if (e.t - (x.cada[k] ?? -99) < s) return false; x.cada[k] = e.t; return true; };
const averiaEn = (e, id) => e.averias.find((a) => a.cosa === id);
const rescateDur = (e) => TIEMPO.rescate * (tiene(e, 'botiquin') ? 0.5 : 1);

export function aplicar(e, i, a, mapas) {
  const j = e.jugadores[i]; if (!j || !a || j.fuera) return false; if (a.t === 'reintentar') return reintentar(e, mapas);
  if (e.fase === 'caida') { if (a.t !== 'seguir') return false; e.r.seg = 1; return true; } if (e.fase === 'fin') return false;
  if (e.carmela) { const v = aplicarC(e, i, a, mapas); if (v !== undefined) return v; }
  if (a.t === 'leccion') { if (e.modo !== 'aprender' || !Number.isFinite(a.k)) return false; empiezaPaso(e, a.k, mapas, true); return true; }
  if (a.t === 'votar') return j.lugar === 'sub' && enPie(j) && votar(e, i, a.id);
  if (a.t === 'toc') return toc(e, i, a, mapas);
  if (a.t === 'rescatar') return rescatar(e, i, a, mapas);
  if (a.t === 'pos') return pos(e, i, a, mapas);
  if (!enPie(j)) return false;
  if (a.t === 'salir') return salir(e, i, mapas);
  if (j.estado === 'escondido') return false;
  const f = { usar, coger: (e2, i2, a2) => coger(e2, i2, a2, mapas), soltar, puerta, esconder, mando, disparar }[a.t]; return f ? !!f(e, i, a, mapas) : false;
}
function pos(e, i, a, mapas) {
  const j = e.jugadores[i], m = mapas[j.lugar]; if ((a.lugar && a.lugar !== j.lugar) || !m) return false;
  if (Number.isFinite(a.rot)) j.rot = red(giro(a.rot)); if (Number.isFinite(a.mira)) j.mira = red(lim(a.mira, -1.5, 1.5)); if (a.linterna != null) j.linterna = !!a.linterna;
  if (Number.isFinite(a.voz)) j.voz = enPie(j) ? red(lim(a.voz, 0, 1)) : 0;
  if (j.estado !== 'vivo') { j.anda = false; return true; }
  let p = ['pie', 'agachado', 'corre', 'gatas'].includes(a.postura) ? a.postura : j.postura;
  if (Number.isFinite(a.x) && Number.isFinite(a.z) && !(j.usando && ASIENTOS.includes(cosaDe(mapas, j.lugar, j.usando)?.tipo))) {
    let hx = a.x, hz = a.z; const L = Math.hypot(hx - j.x, hz - j.z); if (L > 1.2) { hx = j.x + ((hx - j.x) / L) * 1.2; hz = j.z + ((hz - j.z) / L) * 1.2; }
    const q0 = mover(mapas, j.lugar, e.puertas[j.lugar], j, { x: hx, z: hz }), q = aparta(e, mapas, j.lugar, i, q0); j.x = red(q.x, 1000); j.z = red(q.z, 1000);
  }
  if (aGatas(m, j.x, j.z)) p = 'gatas'; else if (p === 'gatas') p = 'agachado';
  const o = j.lleva && objeto(e, j.lleva); if (p === 'corre' && (j.aliento <= 0.02 || (o && o.peso > 0.6))) p = 'pie';
  j.postura = p; j.anda = !!a.anda; return true;
}
function salir(e, i, mapas) {
  const j = e.jugadores[i];
  if (j.estado === 'escondido') {
    const s = prep(mapas[j.lugar]).escondites[j.escondite]; j.estado = 'vivo'; j.escondite = null; const q = s && (sitioLibre(mapas[j.lugar], e.puertas[j.lugar], s.x + Math.cos(s.rot) * 0.6, s.z + Math.sin(s.rot) * 0.6)); if (q) { j.x = red(q.x); j.z = red(q.z); }
    ruido(e, mapas, j.lugar, j.x, j.z, 2, i, { calla: true }); return true;
  }
  if (j.usando) { if (cosaDe(mapas, 'sub', j.usando)?.tipo === 'timon') e.sub.timon = 0; if (cosaDe(mapas, 'sub', j.usando)?.tipo === 'profundidad') e.sub.planos = 0; j.usando = null; return true; }
  return false;
}
function coger(e, i, a, mapas) {
  const j = e.jugadores[i], o = objeto(e, a.id); if (!o || o.de != null || (o.puesto && !(o.tipo === 'corazon' && esFinal(e))) || j.lleva || o.lugar !== j.lugar || !cerca(j, o)) return false;
  if (o.fija) { if (cada(e, i, 'des', 1.2)) ruido(e, mapas, j.lugar, o.x, o.z, 6, i); if (!empujar(e, i, o.id, a.dt, HOLD.bateria)) return true; delete o.fija; }
  delete o.puesto; o.de = i; j.lleva = o.id; suceso(e, 'coge', { i, obj: o.id }); return true;
}
function soltar(e, i, a, mapas) {
  const j = e.jugadores[i], m = mapas[j.lugar], est = e.puertas[j.lugar], o = objeto(e, j.lleva); if (!o) return false; let x = j.x, z = j.z;
  const L = a.tirar ? 6 - o.peso * 4 : 0.5, c = e.eco, blanco = a.tirar && c.lugar === j.lugar && c.estado === 'arrastra'; let da = false;   // lo pesado no llega lejos
  for (let d = 0.1; d <= L; d += 0.1) {
    const nx = j.x + Math.cos(j.rot) * d, nz = j.z + Math.sin(j.rot) * d; if (!salaEn(m, nx, nz)) { const p = puertaEn(m, nx, nz); if (!p || cerrada(est, p.id)) break; }
    if (m.solidos.some((s) => (s.alto ?? 2) > 1.2 && nx > s.x0 && nx < s.x1 && nz > s.z0 && nz < s.z1)) break; x = nx; z = nz; if (blanco && Math.hypot(c.x - x, c.z - z) < 0.8) { da = true; break; }
  }
  const q = sitioLibre(m, null, x, z, 0.15, 2.5) || j; dejar(e, i, q.x, q.z); suceso(e, 'suelta', { i, obj: o.id, fuerte: !!a.tirar });
  if (da && e.carmela) golpea(e, o, mapas, 1, i);
  if (o.tipo === 'campana' && a.tirar) { e.r.camp = { lugar: j.lugar, x: red(x), z: red(z), t: e.t, n: 5, id: o.id }; ruido(e, mapas, j.lugar, x, z, OYE.campana, 'campana'); }
  else if (da) { const pr = c.presa; sueltaEco(e); Object.assign(e.r.eco, { libra: pr, tlibra: red(e.t + 6), golpe: { x: j.x, z: j.z }, u: { x: j.x, z: j.z }, n: 3, tOye: e.t }); c.meta = null; cambia(e, 'aturdido'); suceso(e, 'ruido', { lugar: j.lugar, x, z, m: OYE.cae, de: i }); }
  else if (e.carmela) golpea(e, o, mapas, 1.2, i);
  else ruido(e, mapas, j.lugar, x, z, a.tirar ? OYE.cae : j.postura === 'agachado' ? 0 : 2, i, { calla: !a.tirar });
  return true;
}
function puerta(e, i, a, mapas) {
  const j = e.jugadores[i], d = prep(mapas[j.lugar]).puertas[a.id], p = e.puertas[j.lugar]?.[a.id]; if (!d || !p || p.rota || !cerca(j, d) || trabada(e, j.lugar, a.id, j, mapas) || !cada(e, i, 'p' + a.id, 0.4)) return false;
  const xp = (efi(e).pu ||= {}), ult = xp[j.lugar + a.id]; if (ult && ult.i !== i && e.t - ult.t < 0.6) return true; xp[j.lugar + a.id] = { i, t: e.t };   // dos a la vez: vale por uno

  delete p.traba; p.abierta = !p.abierta; if (p.abierta) { p.golpe = 0; apunta(e, i, 'abiertas'); } else apunta(e, i, 'cerradas'); suceso(e, 'puerta', { lugar: j.lugar, id: a.id, abierta: p.abierta, fuerte: !!a.fuerte });
  const m = d.ruido || OYE.puerta; ruido(e, mapas, j.lugar, d.x, d.z, a.fuerte ? OYE.portazo : j.postura === 'agachado' ? m * 0.6 : m, i, { calla: true });
  // Nadie se queda dentro de la hoja
  if (!p.abierta) for (const o of e.jugadores) if (o.lugar === j.lugar && o.estado === 'vivo') { const q = mover(mapas, o.lugar, e.puertas[o.lugar], o, o); const s = sitioLibre(mapas[o.lugar], e.puertas[o.lugar], q.x, q.z); if (s) { o.x = red(s.x, 1000); o.z = red(s.z, 1000); } }
  return true;
}
function esconder(e, i, a, mapas) {
  const j = e.jugadores[i], s = prep(mapas[j.lugar]).escondites[a.id]; if (!s || !cerca(j, s) || arrancada(e, j.lugar, s.id) || ocupa(e, j.lugar, s.id)) return false;
  if (j.lleva && objeto(e, j.lleva).peso > 0.6) dejar(e, i, j.x, j.z);
  salir(e, i, mapas); Object.assign(j, { estado: 'escondido', escondite: s.id, x: red(s.x), z: red(s.z), rot: red(s.rot), anda: false, postura: 'agachado' }); ruido(e, mapas, j.lugar, j.x, j.z, 3, i, { calla: true }); return true;
}
function mando(e, i, a, mapas) {
  const j = e.jugadores[i]; if (j.lugar !== 'sub' || !Number.isFinite(a.v)) return false; const en = j.usando && cosaDe(mapas, 'sub', j.usando)?.tipo;
  if (a.k === 'timon') { if (en !== 'timon') return false; e.sub.timon = red(lim(a.v, -1, 1)); return true; }
  if (a.k === 'planos') { const p = cosaTipo(mapas, 'sub', 'profundidad'); if (en !== 'profundidad' && !(en === 'timon' && !ocupado(e, i, p?.id))) return false; e.sub.planos = red(lim(a.v, -1, 1)); return true; }
  if (a.k === 'cascos') { if (en !== 'escucha') return false; e.r.cascos = red(giro(a.v)); return true; }
  if (!(a.k === 'motor' && en === 'timon') && !cerca(j, cosaTipo(mapas, 'sub', 'energia'), 2.1)) return false;
  if (e.fase === 'parada' && a.k === 'motor') return e.parada === 'grieta' && repartir(e, 'motor', Math.min(1, a.v)); return repartir(e, a.k, a.v);
}
function disparar(e, i, a, mapas) {
  const j = e.jugadores[i], o = objeto(e, j.lleva), c = e.eco; if (!o) return false;
  if (o.tipo === 'botella') return cada(e, i, 'trago', 1) && respira(e, i, o); if (o.tipo === 'reclamo') { if (!soltar(e, i, {}, mapas)) return false; dejaReclamo(e, o); return true; }
  if (o.tipo !== 'arpon') return false;
  j.lleva = null; e.objetos.splice(e.objetos.indexOf(o), 1); const d = dist(j, c), da = Math.abs(giro(Math.atan2(c.z - j.z, c.x - j.x) - j.rot));
  const da2 = c.lugar === j.lugar && d < 9 && da < Math.max(0.16, 0.4 / d) && ve(mapas[j.lugar], e.puertas[j.lugar], j, c);
  ruido(e, mapas, j.lugar, j.x, j.z, 12, i); if (da2) { sueltaEco(e); c.meta = null; cambia(e, 'aturdido'); } return true;
}
// El perdido golpea tuberías a unos 6 m del Eco, hacia donde mira
function toc(e, i, a, mapas) {
  if (e.noche && e.jugadores[i].estado === 'capullo') { const j = e.jugadores[i]; if (e.t - (e.r.toc?.[i] ?? -99) < 8) return false; (e.r.toc ||= {})[i] = red(e.t, 10); apunta(e, i, 'toc'); suceso(e, 'toc', { i, lugar: j.lugar, x: j.x, z: j.z }); ruido(e, mapas, j.lugar, j.x, j.z, 7, i, { calla: true }); return true; }   // desde dentro: guía a los suyos, y al Eco
  const j = e.jugadores[i], c = e.eco; if (e.noche && j.estado === 'perdido' && navegando(e) && c.lugar === 'fuera') return llamaTapa(e, i, mapas); if (j.estado !== 'perdido' || !c.lugar || c.lugar === 'fuera' || e.t - (e.r.toc?.[i] ?? -99) < 8) return false; (e.r.toc ||= {})[i] = red(e.t, 10); apunta(e, i, 'toc');
  const r = Number.isFinite(a.rot) ? a.rot : j.rot, q = sitioLibre(mapas[c.lugar], null, c.x + Math.cos(r) * 6, c.z + Math.sin(r) * 6, 0.2, 5) || c; suceso(e, 'toc', { i, lugar: c.lugar, x: q.x, z: q.z }); ruido(e, mapas, c.lugar, q.x, q.z, 9, 'toc', { calla: true }); return true;
}
function rescatar(e, i, a, mapas) {
  const j = e.jugadores[i], k = typeof a.i === 'number' ? a.i : e.jugadores.findIndex((o) => o.id === a.i), o = e.jugadores[k]; if (!o || o.estado !== 'capullo') return false;
  if (k === i) { if (!puedeZafar(e, i)) { if (!e.noche || e.r.forc?.[i]) return false; if (empujar(e, i, 'forc' + i, a.dt, HOLD.forcejeo, OLVIDA)) { (e.r.forc ||= {})[i] = 1; ruido(e, mapas, j.lugar, j.x, j.z, 5, i); } return true; } if (empujar(e, i, 'zaf' + i, a.dt, HOLD.zafarse, OLVIDA)) { if (e.r.zaf > 0 && !zafaGratis(e, i)) e.r.zaf--; libera(e, k, i, mapas); } return true; }
  if (j.estado !== 'vivo' || o.lugar !== j.lugar || !cerca(j, o)) return false;
  if (cada(e, i, 'resc', 1)) ruido(e, mapas, j.lugar, j.x, j.z, OYE.arreglo, i);
  if (o.hasta) o.hasta = Math.max(o.hasta, red(e.t + 1.5));
  if (empujar(e, i, 'r' + k, a.dt, rescateDur(e) * (e.r.forc?.[k] ? 0.5 : 1), OLVIDA)) libera(e, k, i, mapas); return true;
}
export function libera(e, k, por, mapas) { const o = e.jugadores[k]; o.estado = 'vivo'; o.hasta = 0; o.postura = 'agachado'; o.aire = Math.max(o.aire, 60); for (const q of ['r', 'zaf', 'forc']) if (e.r.esf) delete e.r.esf[`${o.lugar}:${q}${k}`]; suceso(e, 'rescate', { i: k, por }); if (k !== por) apunta(e, por, 'rescates'); if (k !== por) e.cuenta.rescates = (e.cuenta.rescates || 0) + 1; else e.cuenta.zafes = (e.cuenta.zafes || 0) + 1; }

function usar(e, i, a, mapas) {
  const j = e.jugadores[i], c = cosaDe(mapas, j.lugar, a.id), r = e.r, dt = a.dt; if (!c || !cerca(j, c)) return false;
  const av = j.lugar === 'sub' && averiaEn(e, c.id), hold = (d) => { j.usando = c.id; return mantener(e, i, c.id, dt, d); }, tira_ = (d) => { j.usando = c.id; return empujar(e, i, c.id, dt, d); };
  if (av) {
    j.usando = c.id; efiJ(e, i).hold = { k: c.id, p: 0, t: e.t }; av.prog = red(Math.min(1, av.prog + lim(dt || 0.05, 0, 0.25) / arreglo(e, av, j)), 1000); if (cada(e, i, 'arr', 1)) ruido(e, mapas, 'sub', c.x, c.z, OYE.arreglo, i);
    if (av.prog >= 1) { e.averias.splice(e.averias.indexOf(av), 1); j.usando = null; suceso(e, 'arreglada', { id: av.id }); apunta(e, i, 'averias'); const o = objeto(e, j.lleva); if (o && o.tipo === 'parche' && av.tipo === 'agua') { e.objetos.splice(e.objetos.indexOf(o), 1); j.lleva = null; } if (av.quema && repartir(e, av.quema, 1)) suceso(e, 'luz'); }
    return true;
  }
  switch (c.tipo) {
    case 'timon': if (e.fase === 'parada') { if (!puedeZarpar(e)) return false; if (hold(HOLD.zarpar)) { j.usando = null; zarpar(e, mapas); } return true; } // sigue
    case 'profundidad': case 'escucha': case 'mapa': if (j.usando === c.id) return salir(e, i, mapas); if (ocupado(e, i, c.id)) return false; salir(e, i, mapas); j.usando = c.id; return true;
    case 'ping': { const ya = ping(e, mapas, j); if (ya) apunta(e, i, 'ping'); return ya; }
    case 'energia': { const k = a.k; if (!k) return false; const v = e.sub.energia[k]; return e.fase === 'parada' && k === 'motor' ? e.parada === 'grieta' && repartir(e, 'motor', v ? 0 : 1) : repartir(e, k, v + 1) || repartir(e, k, 0); }
    case 'bomba': if (e.sub.agua <= 0) return false; hold(1e9); e.sub.agua = Math.max(0, e.sub.agua - lim(dt || 0.05, 0, 0.25) * 0.6); if (cada(e, i, 'bom', 1.2)) ruido(e, mapas, 'sub', c.x, c.z, 5, i, { calla: true }); return true;
    case 'tapa': {   // dos a la vez valen por uno: quien ya empujaba cuando se movió (o empezó justo después) tiene que soltar antes de moverla otra vez
      const x = efiJ(e, i); if (!x.tapa || e.t - x.tapa[1] > 0.5) x.tapa = [e.t, e.t]; x.tapa[1] = e.t; if (r.ttapa != null && x.tapa[0] < r.ttapa + 0.6) { j.usando = c.id; return true; }
      if (hold(HOLD.tapa)) { r.ttapa = e.t; e.sub.tapa = !e.sub.tapa; j.usando = null; suceso(e, 'puerta', { lugar: 'sub', id: 'tapa', abierta: !e.sub.tapa, fuerte: true }); ruido(e, mapas, 'sub', c.x, c.z, OYE.portazo, i, { calla: true }); } return true;
    }
    case 'pozo': if (puedeTirar(e, i)) { if (cada(e, i, 'tir', 1)) ruido(e, mapas, 'sub', c.x, c.z, 8, i); if (hold(FINAL.tirar)) { j.usando = null; tira(e, i); } return true; } if (e.fase !== 'parada' || e.sub.tapa || e.eco.lugar === 'sub' || !cada(e, i, 'mudar', 2)) return false; ponerEn(e, mapas, j, e.parada, mapas[e.parada].salida); j.rot = red(mapas[e.parada].salida.rot); j.usando = null; mudar(e, i); suceso(e, 'sale', { i }); return true;
    case 'subida': if (e.sub.tapa || !cada(e, i, 'mudar', 2)) return false; ponerEn(e, mapas, j, 'sub', mapas.sub.salida); j.rot = red(mapas.sub.salida.rot); mudar(e, i); suceso(e, 'entra', { i }); return true;
    case 'banco': return a.k ? votar(e, i, a.k) : false;
    case 'tocadiscos': e.sub.tocadiscos = !e.sub.tocadiscos; ruido(e, mapas, 'sub', c.x, c.z, e.sub.tocadiscos ? 8 : 2, i, { calla: true }); return true;
    case 'estante': return j.lleva ? entregar(e, i) : false;
    case 'lastre': if (e.fase !== 'subida' || r.lastre) return false; if (cada(e, i, 'las', 1)) ruido(e, mapas, 'sub', c.x, c.z, 8, i); if (tira_(HOLD.lastre)) { r.lastre = true; j.usando = null; suceso(e, 'lastre'); } return true;
    case 'interfono': { if (r.timb) return false; const l = mapas.sub.cosas.filter((q) => q.tipo === 'interfono'), al = l.find((q) => q.sala === (c.sala === 'pozo' ? 'puente' : 'pozo')) || c; r.timb = { id: al.id, x: al.x, z: al.z, t: red(e.t + 3, 10) }; return true; }   // suena al otro lado a los 3 s
    case 'generador': if (r.gen || e.noche?.vuelta) return false; if (cada(e, i, 'gen', 1)) ruido(e, mapas, j.lugar, c.x, c.z, 9, i); if (tira_(HOLD.generador)) { r.gen = true; r.tgen = red(e.t); j.usando = null; suceso(e, 'luz'); } return true;
    case 'palanca': if (r.pal) return false; if (cada(e, i, 'pal', 1)) ruido(e, mapas, j.lugar, c.x, c.z, 7, i); if (tira_(HOLD.palanca)) { r.pal = true; j.usando = null; suceso(e, 'luz'); } return true;
    case 'caja': {   // opcional: solo con lo obligatorio a bordo; lo forzado no se pierde y entre dos va el doble de rápido
      const p = e.puertas[j.lugar].caja; if (!p || p.abierta || j.lleva || !entregado(e) || e.noche?.vuelta) return false; j.usando = c.id; efiJ(e, i).hold = { k: c.id, p: 0, t: e.t };
      if (cada(e, i, 'caj', 1.2)) ruido(e, mapas, j.lugar, c.x, c.z, 9, i); p.golpe = red(Math.min(1, p.golpe + lim(dt || 0.05, 0, 0.25) / HOLD.caja), 1e4);
      if (p.golpe >= 1) { p.abierta = true; j.usando = null; const o = { id: 'o' + ++r.no, tipo: 'chatarra', valor: 200, peso: 0.65, caja: true, lugar: j.lugar, x: j.x, z: j.z, y: 0, de: i }; e.objetos.push(o); j.lleva = o.id; suceso(e, 'puerta', { lugar: j.lugar, id: 'caja', abierta: true, fuerte: true }); suceso(e, 'coge', { i, obj: o.id }); }
      return true;
    }
    case 'cerradura': return giraCerradura(e, i, c, mapas); case 'gramola': return cada(e, i, 'gra', 1) && ponGramola(e, i, c, mapas);
    case 'nervio': { if (j.lleva && objeto(e, j.lleva).peso > 0.6) return false; if (!e.puertas.grieta[c.id] || e.puertas.grieta[c.id].abierta) return false; j.usando = c.id; efiJ(e, i).hold = { k: c.id, p: 0, t: e.t }; return cortaNervio(e, i, c, dt, mapas, cada(e, i, 'ner', 1.2)); }
    case 'cinta': case 'corazon': {
      const co = c.tipo === 'corazon'; if (j.lleva || !(co ? r.pal : r.gen) || r.sacado || e.noche?.vuelta) return false; if (cada(e, i, 'sac', 1)) ruido(e, mapas, j.lugar, c.x, c.z, co ? 6 : 3, i);
      if (tira_(HOLD[c.tipo])) { r.sacado = e.parada; const o = { id: 'o' + ++r.no, tipo: c.tipo, valor: 0, peso: co ? 0.65 : 0.05, lugar: j.lugar, x: j.x, z: j.z, y: 0, de: i }; e.objetos.push(o); j.lleva = o.id; j.usando = null; suceso(e, 'coge', { i, obj: o.id }); if (!co) naceReclamo(e, mapas, j.lugar, c); if (co) { r.despierto = true; r.eco.calma = 0; suceso(e, 'corazon'); for (const [id, p] of Object.entries(e.puertas[j.lugar])) if (!p.abierta && !p.rota) { p.abierta = true; suceso(e, 'puerta', { lugar: j.lugar, id, abierta: true, fuerte: true }); } } }
      return true;
    }
  }
  return false;
}
const mudar = (e, i) => { const j = e.jugadores[i], o = objeto(e, j.lleva), x = efiJ(e, i); if (o) o.lugar = j.lugar; x.x = null; };

const MEJ_TXT = { foco: 'Faro', cerrojos: 'Cerrojos', arpon: 'Arpón', sordina: 'Sordina', radio: 'Radio', tanque: 'Tanque', botiquin: 'Botiquín', campana: 'Campanas' };
// q = { tipo:'cosa'|'objeto'|'puerta'|'escondite'|'jugador', id } o null (lo que puede hacer uno sin mirar nada)
export function queHace(e, i, q, mapas) {
  const j = e.jugadores[i]; if (!j || j.fuera || e.fase === 'fin' || e.fase === 'caida') return null; const h = (texto, accion, m = 0, puede = true) => ({ texto, mantener: m, accion, puede }), esf = (texto, accion, id, dur, puede = true, olvida) => { const v = Math.min(dur, hecho(e, j, id, olvida)); return { ...h(texto, accion, red(Math.max(0.05, dur - v)), puede), hecho: red(v / dur) }; };   // hecho: 0..1 de lo que ya está empujado
  if (e.carmela) { const v = queHaceC(e, i, q, mapas); if (v !== undefined) return v; }
  if (j.estado === 'perdido' && e.noche && navegando(e) && e.eco.lugar === 'fuera') { const t = e.t - (e.r.perd?.[i] ?? e.t); return h('Llamar', { t: 'toc' }, 0, t >= 30 && e.t - (e.r.toc?.[i] ?? -99) >= 8); }
  if (j.estado === 'perdido') return h('Golpear tubería', { t: 'toc' }, 0, e.t - (e.r.toc?.[i] ?? -99) >= 8 && e.eco.lugar !== 'fuera');
  if (j.estado === 'capullo') return puedeZafar(e, i) ? esf('Zafarte', { t: 'rescatar', i }, 'zaf' + i, HOLD.zafarse, true, OLVIDA) : !e.noche ? null : !e.r.forc?.[i] ? esf('Forcejear', { t: 'rescatar', i }, 'forc' + i, HOLD.forcejeo, true, OLVIDA) : h('Dar golpes', { t: 'toc' }, 0, e.t - (e.r.toc?.[i] ?? -99) >= 8);
  if (j.estado === 'escondido') return h('Salir', { t: 'salir' }); if (j.estado !== 'vivo') return null;
  if (typeof q === 'string') q = { tipo: 'cosa', id: q };
  if (!q) { if (j.usando && ASIENTOS.includes(cosaDe(mapas, j.lugar, j.usando)?.tipo)) return h('Levantarte', { t: 'salir' }); const o = objeto(e, j.lleva); return o ? (o.tipo === 'arpon' ? h('Disparar', { t: 'disparar' }) : o.tipo === 'reclamo' ? h('Poner en marcha', { t: 'disparar' }) : o.tipo === 'botella' && j.aire <= 85 && o.aire > 0 ? h('Respirar', { t: 'disparar' }) : h('Soltar', { t: 'soltar' })) : null; }
  const m = mapas[j.lugar];
  if (q.tipo === 'puerta') { const d = prep(m).puertas[q.id], p = e.puertas[j.lugar]?.[q.id]; return !d || !p || !cerca(j, d) ? null : p.rota ? h('Rota', null, 0, false) : p.cede ? null : p.llave ? h('Dos cerraduras', null, 0, false) : trabada(e, j.lugar, q.id, j, mapas) ? h('Atrancada', null, 0, false) : p.traba ? h('Desatrancar', { t: 'puerta', id: q.id }) : h(p.abierta ? 'Cerrar' : 'Abrir', { t: 'puerta', id: q.id }); }
  if (q.tipo === 'objeto') { const o = objeto(e, q.id); return !o || o.de != null || (o.puesto && !(o.tipo === 'corazon' && esFinal(e))) || !cerca(j, o) ? null : o.fija ? esf('Desatornillar', { t: 'coger', id: o.id }, o.id, HOLD.bateria, !j.lleva) : h('Coger', { t: 'coger', id: o.id }, 0, !j.lleva); }
  if (q.tipo === 'escondite') { const s = prep(m).escondites[q.id]; return !s || !cerca(j, s) || arrancada(e, j.lugar, s.id) ? null : h('Esconderse', { t: 'esconder', id: s.id }, 0, !ocupa(e, j.lugar, s.id)); }
  if (q.tipo === 'jugador') { const k = typeof q.id === 'number' && e.jugadores[q.id] ? q.id : e.jugadores.findIndex((o) => o.id === q.id), o = e.jugadores[k]; return o && o.estado === 'capullo' && o.lugar === j.lugar && cerca(j, o) ? esf('Abrir capullo', { t: 'rescatar', i: k }, 'r' + k, rescateDur(e) * (e.r.forc?.[k] ? 0.5 : 1), true, OLVIDA) : null; }
  const c = prep(m).cosas[q.id]; if (!c || !cerca(j, c)) return null; const u = { t: 'usar', id: c.id }, r = e.r, av = j.lugar === 'sub' && averiaEn(e, c.id);
  if (av) return { ...h({ agua: 'Tapar la vía', fuego: 'Apagar el fuego', chispa: 'Arreglar el cuadro' }[av.tipo], u, red(arreglo(e, av, j) * (1 - av.prog))), hecho: av.prog };
  const libre = !ocupado(e, i, c.id);
  switch (c.tipo) {
    case 'timon': return e.fase === 'parada' ? (entregado(e) ? h('Zarpar', u, HOLD.zarpar, puedeZarpar(e)) : null) : h('Llevar el timón', u, 0, libre);
    case 'profundidad': return h('Llevar los planos', u, 0, libre); case 'escucha': return h('Escuchar', u, 0, libre); case 'mapa': return h('Mirar el mapa', u, 0, libre);
    case 'ping': return h('Lanzar ping', u, 0, e.t - e.sub.ping >= 6); case 'energia': return h('Repartir energía', u, 0, true);
    case 'bomba': return e.sub.agua > 0 ? h('Achicar a mano', u, 60) : null; case 'tapa': return h(e.sub.tapa ? 'Abrir la tapa' : 'Cerrar la tapa', u, HOLD.tapa);
    case 'pozo': if (esFinal(e) && objeto(e, j.lleva)?.tipo === 'corazon') return h('Tirar el corazón', u, FINAL.tirar, puedeTirar(e, i)); return e.fase === 'parada' ? h('Bajar', u, 0, !e.sub.tapa) : null; case 'subida': return h('Subir al barco', u, 0, !e.sub.tapa);
    case 'banco': return e.oferta ? { ...h('Elegir mejora', u), opciones: e.oferta.map((m2) => ({ id: m2, texto: MEJ_TXT[m2] })) } : null;
    case 'tocadiscos': return h(e.sub.tocadiscos ? 'Parar el disco' : 'Poner el disco', u); case 'estante': return j.lleva ? h('Dejar', u) : null;
    case 'lastre': return e.fase === 'subida' ? esf('Soltar lastre', u, c.id, HOLD.lastre, !r.lastre) : null; case 'interfono': return h('Llamar', u, 0, !r.timb);
    case 'generador': return r.gen || e.noche?.vuelta ? null : esf('Arrancar', u, c.id, HOLD.generador); case 'palanca': return r.pal ? null : esf('Soltar la palanca', u, c.id, HOLD.palanca);
    case 'caja': { const p = e.puertas[j.lugar].caja; return !p || p.abierta || e.noche?.vuelta ? null : { ...h(entregado(e) ? 'Forzar la caja' : 'Antes, lo pedido', u, red(HOLD.caja * (1 - p.golpe)), entregado(e) && !j.lleva), hecho: p.golpe }; }
    case 'camara': return j.lugar === 'perla' && !abierta(e) ? h('Dos cerraduras', null, 0, false) : null;
    case 'cerradura': { const p = e.puertas[j.lugar][c.id]; return !p || abierta(e) ? null : p.hasta > e.t ? h('Girada', null, 0, false) : p.puesta ? h('Girar la llave', u) : h(objeto(e, j.lleva)?.tipo === 'llave' ? 'Meter la llave' : 'Falta la llave', u, 0, objeto(e, j.lleva)?.tipo === 'llave'); }
    case 'gramola': return h(r.gram > e.t ? 'Parar la gramola' : 'Darle cuerda', u);
    case 'nervio': { const p = e.puertas[j.lugar][c.id]; return !p || p.abierta ? null : h('Cortar', u, red(falta(e, p)), !(j.lleva && objeto(e, j.lleva).peso > 0.6)); }
    case 'cinta': return r.sacado || e.noche?.vuelta ? null : esf(r.gen ? 'Sacar la cinta' : 'Falta el generador', u, c.id, HOLD.cinta, r.gen && !j.lleva); case 'corazon': return r.sacado ? null : esf('Arrancar el corazón', u, c.id, HOLD.corazon, r.pal && !j.lleva);
  }
  return null;
}
export { energiaMax, quemado };
