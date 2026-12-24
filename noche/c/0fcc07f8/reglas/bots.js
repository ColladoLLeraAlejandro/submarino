// Bots: para probar y para rellenar asientos. Juegan con lo que una persona sabría: ven al Eco solo si lo tienen delante y a la vista,
// lo oyen cerca y con error, y la baliza la sabe quien escucha (o quien acaba de lanzar un ping).
// 'nuevo' no conoce los mapas, corre, habla y se asusta; 'sabe' conoce los sitios y se calla.
import { botC } from './carmela.js';
import { ruta, ve, aGatas, salaEn, cerrada, prep, sitioLibre } from './mapa.js';
import { gente, ocupa, puedeZafar, lim, dist, giro, efi, enPie, objeto, cosaDe, cosaTipo, navegando, velocidad, tiene } from './comun.js';
import { aplicar } from './acciones.js';
import { entregado, puedeZarpar } from './paradas.js';
import { obliga } from './cuidado.js';
import { reclamoDe } from './reclamo.js';
import { corazonEn } from './final.js';
import { esFinal } from './noche.js';
import { arrancada } from './vuelta.js';
import { cerraduras, abierta, cuentan } from './perla.js';
import { nervios } from './grieta.js';
import { hilos } from './suelos.js';

const PREFIERE = ['botiquin', 'cerrojos', 'sordina', 'campana', 'tanque', 'foco', 'arpon', 'radio'];
function rnd(m) { m.rs = (m.rs + 0x6d2b79f5) | 0; let t = Math.imul(m.rs ^ (m.rs >>> 15), 1 | m.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

function percibe(e, i, mapas, m, S) {
  const j = e.jugadores[i], c = e.eco, aqui = c.lugar === j.lugar, d = aqui ? dist(j, c) : 99;
  for (const s of e.sucesos) { if (s.n <= m.n) continue; m.n = s.n;
    if (s.tipo === 'rozado' && s.i === i) { m.roce = e.t; m.aguanta = rnd(m) < (S ? 0.92 : 0.75); }
    if (s.tipo === 'rasca' || (s.tipo === 'casco' && s.fuerza > 0.5)) { m.rasca2 = m.rasca; m.rasca = e.t; } if (s.tipo === 'aborda') { m.tAb = e.t; m.duda = S ? 3 + rnd(m) * 4 : 14 + rnd(m) * 26; } if (s.tipo === 'capullo') m.tCap = e.t; if (s.tipo === 'ruido' && s.de === 'eco') m.dentro = s.lugar;
    if (s.tipo === 'pista' && s.lugar === j.lugar && dist(s, j) < 8 + 8 * s.m) { for (const o of e.objetos) if (o.lugar === s.lugar && dist(o, s) < 1) m.vis[o.id] = 1; for (const o of mapas[s.lugar].cosas) if (dist(o, s) < 1) m.vis[s.lugar + o.id] = 1; }
    if (s.tipo === 'imita' && s.lugar === j.lugar && !S && !tiene(e, 'radio') && s.de !== i && dist(s, j) < 15 && rnd(m) < 0.25) m.engano = { x: s.x, z: s.z, t: e.t };
    if (['golpepuerta', 'cede'].includes(s.tipo) && s.lugar === j.lugar && s.id !== 'tapa') { const p = prep(mapas[j.lugar]).puertas[s.id]; if (p && dist(p, j) < 15) m.eco = { x: p.x, z: p.z, t: e.t, o: true }; } }
  if (aqui && d < 10) { const a = Math.abs(giro(Math.atan2(c.z - j.z, c.x - j.x) - j.rot)); if ((a < 1.05 || d < 2) && ve(mapas[j.lugar], e.puertas[j.lugar], j, c)) { if (!m.eco || e.t - m.eco.t > 6) m.tSusto = e.t; m.eco = { x: c.x, z: c.z, t: e.t, caza: c.estado === 'caza' }; } }
  if (aqui && d < 7 && e.t - (m.tOido || 0) > 0.8 && ['ronda', 'acecha', 'caza', 'arrastra'].includes(c.estado)) { m.tOido = e.t; if (!m.eco || e.t - m.eco.t > 0.8 || m.eco.o) m.eco = { x: c.x + (rnd(m) - 0.5) * 3, z: c.z + (rnd(m) - 0.5) * 3, t: e.t, caza: c.estado === 'caza', o: true }; }
  if (m.eco && (e.t - m.eco.t > (S ? 7 : 4) || !aqui)) m.eco = null;
  const av = efi(e).charla.dicho.eco; if (av && av.t > (m.tRad || 0) && e.t - av.t > 0.8 && j.lugar === e.parada) { m.tRad = av.t; if (!m.eco && dist(av, j) < 12) m.eco = { ...av, t: e.t - 2 }; }
  // Lo que ha visto (los nuevos no saben dónde está nada)
  if (e.t - (m.tMira || 0) > 0.6) { m.tMira = e.t; const s = salaEn(mapas[j.lugar], j.x, j.z); if (s) m.vis[j.lugar + s.id] = 1;
    for (const o of e.objetos) if (o.lugar === j.lugar && !m.vis[o.id] && dist(o, j) < 7 && ve(mapas[j.lugar], e.puertas[j.lugar], j, o)) m.vis[o.id] = 1;
    for (const o of mapas[j.lugar].cosas) if (!m.vis[j.lugar + o.id] && dist(o, j) < 7) m.vis[j.lugar + o.id] = 1; }
}

export function bot(e, i, mapas, m, nivel = 'sabe') {
  const S = nivel === 'sabe', j = e.jugadores[i], O = { mov: { x: 0, z: 0 }, corre: false, agacha: false, acciones: [], voz: 0, tarea: null }; if (!j || j.fuera || e.fase === 'fin' || e.fase === 'caida') return O;
  if (m.rs == null) Object.assign(m, { rs: (e.sem * 7919 + i * 104729 + 13) | 0, n: 0, vis: {}, t: e.t });
  const dt = lim(e.t - m.t, 0.02, 0.25); m.t = e.t; const T = efi(e).charla.tareas, c = e.eco, n = gente(e);
  if (j.estado === 'perdido' && e.noche && navegando(e) && c.lugar === 'fuera') { T[i] = null; O.tarea = 'llama'; if (e.t - (m.tToc || 0) > 8.5) { m.tToc = e.t; O.acciones.push({ t: 'toc' }); } return O; }
  if (j.estado === 'perdido') { T[i] = null; if (e.t - (m.tToc || 0) > (S ? 14 : 9) && c.lugar !== 'fuera') { m.tToc = e.t; let a = rnd(m) * 6.28; if (S) { const g = e.jugadores.filter((o) => enPie(o) && o.lugar === c.lugar).sort((p, q) => dist(p, c) - dist(q, c))[0]; if (g && dist(g, c) < 12) a = Math.atan2(c.z - g.z, c.x - g.x); else return O; } O.acciones.push({ t: 'toc', rot: a }); } O.tarea = 'toc'; return O; }
  if (j.estado === 'capullo') { T[i] = null; if (puedeZafar(e, i)) O.acciones.push({ t: 'rescatar', i, dt }); else if (e.noche) { if (!e.r.forc?.[i]) O.acciones.push({ t: 'rescatar', i, dt }); else if (rnd(m) < 0.004) O.acciones.push({ t: 'toc' }); O.tarea = 'forcejea'; } return O; }
  if (j.estado === 'cogido') { T[i] = null; return O; }
  percibe(e, i, mapas, m, S);
  if (e.t - (m.roce ?? -99) < 3.4 && e.t - m.roce > 0.6 && m.aguanta) { O.voz = 0; O.tarea = 'quieto'; return O; }
  // Quien sabe, le tira lo que lleva al Eco si arrastra a otro y lo tiene a tiro: se planta, apunta y suelta
  if (S && e.noche && j.lleva && j.estado === 'vivo' && c.estado === 'arrastra' && c.presa !== i && c.lugar === j.lugar && dist(c, j) < 4.5 && ve(mapas[j.lugar], e.puertas[j.lugar], j, c)) {
    O.apunta = Math.atan2(c.z - j.z, c.x - j.x); O.tarea = 'tira'; T[i] = null; if (Math.abs(giro(O.apunta - j.rot)) < 0.12) O.acciones.push({ t: 'soltar', tirar: true }); return O;
  }
  const mapa = mapas[j.lugar], est = e.puertas[j.lugar], enSub = j.lugar === 'sub', eco = m.eco, dE = eco ? dist(eco, j) : 99, listo = e.t - (m.tSusto || -9) > (S ? 0.35 : 0.8);
  const otros = (k) => Object.entries(T).some(([q, v]) => +q !== i && v === k && e.jugadores[q] && enPie(e.jugadores[q])); const pide = (k) => { if (otros(k)) return false; if (m.ultT !== k) { m.ultT = k; m.pausa = e.t + (S ? 0.4 + rnd(m) * 1.2 : 1.2 + rnd(m) * 3.2) * (navegando(e) ? 0.6 : 1); } T[i] = k; O.tarea = k; m.pidio = e.t; return true; };
  const levanta = () => { if (j.usando && cosaDe(mapas, j.lugar, j.usando) && ['timon', 'profundidad', 'escucha', 'mapa'].includes(cosaDe(mapas, j.lugar, j.usando).tipo)) O.acciones.push({ t: 'salir' }); };
  const ir = (p, op = {}) => {   // hacia p; devuelve true si ya está a mano
    const r = op.r ?? 1.4; if (dist(j, p) < r && (r < 0.6 || ve(mapa, est, j, p) || dist(j, p) < 1)) return true; levanta();
    if (!m.p || Math.hypot(m.p.x - p.x, m.p.z - p.z) > 0.5 || m.pl !== j.lugar || e.t > m.pc) { const R = ruta(mapas, j.lugar, est, j, sitioLibre(mapa, null, p.x, p.z, 0.28, 1.8) || p, { cerradas: 1.5, gatas: 2.2, evita: eco && dE < 14 ? { x: eco.x, z: eco.z, r: 6, k: 7 } : null }); m.p = { x: p.x, z: p.z }; m.pl = j.lugar; m.pc = e.t + (eco ? 1 : 2.2); m.pr = R ? R.puntos : null; m.pk = 1; if (!R) { m.nada = (m.nada || 0) + 1; return false; } }
    if (!m.pr) return false; while (m.pk < m.pr.length - 1 && dist(j, m.pr[m.pk]) < 0.22) m.pk++; const q = m.pr[Math.min(m.pk, m.pr.length - 1)], d = dist(j, q); if (d > 0.03) O.mov = { x: (q.x - j.x) / d, z: (q.z - j.z) / d };
    if (e.t - (m.tq || 0) > 1) { if (m.qx != null && Math.hypot(j.x - m.qx, j.z - m.qz) < 0.12) { m.zig = e.t + 0.4; m.za = rnd(m) * 6.28; m.pc = 0; } m.qx = j.x; m.qz = j.z; m.tq = e.t; } if (e.t < (m.zig || 0)) O.mov = { x: Math.cos(m.za), z: Math.sin(m.za) };
    for (const s of Object.values(prep(mapa).puertas)) if (s.tipo === 'estanca' && cerrada(est, s.id) && dist(s, j) < 1.15 && (q.x - s.x) * (s.x - j.x) + (q.z - s.z) * (s.z - j.z) > -0.4 && e.t - (m.tPu || 0) > 0.7) { m.tPu = e.t; O.acciones.push({ t: 'puerta', id: s.id }); }
    return false;
  };
  const usa = (co, extra = {}) => { if (!co) return false; if (ir(co)) { if (extra.sienta) { if (j.usando !== co.id) O.acciones.push({ t: 'usar', id: co.id }); } else { levanta(); O.acciones.push({ t: 'usar', id: co.id, dt, ...(extra.k ? { k: extra.k } : {}) }); } return true; } return false; };
  const cosa = (t) => cosaTipo(mapas, j.lugar, t);

  // Hablar: los nuevos más y más alto
  if (e.t < (m.vHasta || 0)) O.voz = m.vol; else if (e.t > (m.vSig || 5)) { m.vSig = e.t + (S ? (n > 2 ? 9 : 20) : 11) + rnd(m) * (S ? 12 : 18); if (n > 1 && !(S && (eco || e.r.abordaje === 'dentro'))) { m.vHasta = e.t + 1.4; m.vol = S ? 0.16 + rnd(m) * (n > 2 ? 0.3 : 0.14) : 0.22 + rnd(m) * 0.35; } }
  if (!S && m.tSusto === e.t && dE < 7 && rnd(m) < 0.35) { m.vHasta = e.t + 0.9; m.vol = 0.8; }

  // Escondido: espera a no oír nada
  if (j.estado === 'escondido') { m.tEsc ??= e.t; O.voz = S ? 0 : O.voz * 0.3; if (e.t - m.tEsc > (S ? 5 : 8) && (!eco || dE > 6) || (!enSub && j.aire < 25 && e.t - m.tEsc > 2)) O.acciones.push({ t: 'salir' }); O.tarea = 'escondido'; return O; }
  const av = enSub && e.averias.filter((a) => !otros('av' + a.id)).sort((a, b) => dist(a, j) - dist(b, j))[0];
  const arregla = (a) => { pide('av' + a.id); O.corre = dist(a, j) > 5 && c.lugar !== 'sub'; usa(prep(mapa).cosas[a.cosa]); };
  // Peligro
  if (eco && listo && c.lugar === j.lugar) {
    if (e.t > (m.decide || 0)) { m.decide = e.t + 5; { const k = rnd(m); m.modo = S ? (k < (n > 1 ? 0.13 : 0.05) ? 'corre' : k < (n > 1 ? 0.33 : 0.13) ? 'despiste' : 'bien') : k < 0.4 ? 'corre' : 'quieto'; } }   // quien sabe también falla: 1 de cada 3 (solo, sin nadie que distraiga, 1 de cada 8)
    const huir = eco.caza && dE < 7 && m.modo !== 'quieto';
    if (huir || (m.modo === 'corre' && dE < 5)) {
      T[i] = null; levanta(); const es = mapa.escondites.filter((s) => dist(s, j) < 6 && dist(s, eco) > 3 && !arrancada(e, j.lugar, s.id) && !ocupa(e, j.lugar, s.id)).sort((a, b) => dist(a, j) - dist(b, j))[0];
      if (es && dE > 3.2 && dist(es, j) < dE + 1) { O.corre = true; O.tarea = 'huye'; if (ir(es)) { m.tEsc = e.t; O.acciones.push({ t: 'esconder', id: es.id }); } return O; }
      if (S && j.aliento < 0.25 && dE > 3) { O.tarea = 'quieto'; return O; }
      if (!m.fuga || e.t > m.fugaT || dist(m.fuga, j) < 1) { let b = null, nb = -99; for (const s of [...mapa.escondites, ...mapa.salas.filter((q) => q.alto > 1.2).map((q) => ({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 }))]) { const v = dist(s, eco) - dist(s, j) * 0.5 + rnd(m) * 2; if (dist(s, j) > 2 && v > nb) { nb = v; b = s; } } m.fuga = b; m.fugaT = e.t + 4; }
      O.corre = true; O.tarea = 'huye'; if (m.fuga) ir(m.fuga, { r: 0.8 }); return O;
    }
    if (m.modo === 'despiste') { if (dE > 2) return sigue(); }
    if (dE < (S ? 3.6 : 3) && !(e.r.despierto && j.lleva)) {   // quieto y callado; si viene de frente, un paso a gatas a un lado
      if (S) O.voz = 0; levanta(); O.tarea = 'quieto'; O.agacha = true;
      if (dE < 2.2 && dE > 1.2 && S) { const a = Math.atan2(j.z - eco.z, j.x - eco.x) + 0.7; O.mov = { x: Math.cos(a), z: Math.sin(a) }; }
      m.tQ = (m.tQ || 0) + dt; if (m.tQ < 14) return O; if (m.tQ > 20) m.tQ = 0;
    }
    if (S && dE < 8) O.agacha = true; else if (!S && dE < 7 && m.modo === 'quieto') O.agacha = true;
    if (S) O.voz = 0;
  }
  return sigue();
  function sigue() {
  if (m.engano && !m.eco) { if (e.t - m.engano.t > 9 || e.fase !== 'parada') m.engano = null; else { O.tarea = 'llamada'; ir(m.engano, { r: 2 }); return O; } }


  if (navegando(e)) navega(); else para();
  if (e.t < (m.pausa || 0)) { O.mov = { x: 0, z: 0 }; O.acciones = O.acciones.filter((a) => a.t === 'mando'); }   // mirar, pensar, decidir
  if (m.pidio !== e.t) T[i] = null; if (O.agacha) O.corre = false; return O;
  }

  function energia(q) {   // ¿alguien tiene que ir al cuadro?
    if (e.sub.bateria <= 0) q = { luces: 0, bomba: 0, escucha: 0 }; const E = e.sub.energia, max = e.sub.bateria > 0 ? 3 : 1, k = Object.keys(q).filter((a) => E[a] !== q[a] && !(q[a] > E[a] && e.averias.some((v) => v.quema === a)) && a !== 'motor'); if (!k.length) return false;
    const total = Object.values(E).reduce((a, b) => a + b, 0), baja = k.find((a) => E[a] > q[a]), sube = k.find((a) => E[a] < q[a]); const v = sube && total < max ? sube : baja; if (!v) return false;
    if (!pide('energia')) return false; O.corre = c.lugar !== 'sub'; if (ir(cosaTipo(mapas, 'sub', 'energia'))) { levanta(); if (e.t - (m.tEn || 0) > (S ? 0.5 : 1.2)) { m.tEn = e.t; O.acciones.push({ t: 'mando', k: v, v: q[v] }); } } return true;
  }
  function navega() {
    const s = e.sub, sube = e.fase === 'subida', ab = e.r.abordaje === 'dentro' || e.r.abordaje === 'agua'; if (s.agua > (S ? 22 : 35)) m.bom = true; if (s.agua < 4) m.bom = false;
    if (e.noche && tapaNoche(ab)) return;
    if (sube) {
      if (e.r.ff && final()) return;
      if (T[i] === 'profundidad' && e.noche && n > 4) { asiento('profundidad'); return; }
      if (T[i] === 'timon' && n > 2 && e.r.lastre) { if (c.estado === 'golpea' && e.t - s.ping > 6) O.acciones.push({ t: 'usar', id: cosaTipo(mapas, 'sub', 'ping').id }); asiento('timon'); return; }
      if (!e.r.lastre && pide('lastre')) { O.corre = true; usa(cosaTipo(mapas, 'sub', 'lastre')); return; }
      if (c.estado === 'golpea' && e.t - s.ping > 6 && (S || e.t - (m.rasca || 0) < 9) && pide('ping')) { O.corre = true; usa(cosaTipo(mapas, 'sub', 'ping')); return; }
      if (av) { arregla(av); return; } if (energia({ bomba: s.agua > 1 ? 1 : 0, luces: 1, escucha: 0 })) return;
      if (s.agua > 2 && pide('bomba')) { usa(cosaTipo(mapas, 'sub', 'bomba')); return; }
      if (n > 1 && pide('timon')) { asiento('timon'); return; } if (e.noche && n > 4 && pide('profundidad')) { asiento('profundidad'); return; } if (pide('retén')) ir(cosaTipo(mapas, 'sub', 'lastre'), { r: 2.5 }); return;
    }
    if (ab) { O.voz *= S ? 0 : 0.6; const ca = e.jugadores.map((o, k) => [o, k]).filter(([o]) => o.estado === 'capullo' && o.lugar === 'sub'); if (ca.length && rescata(ca)) return; if (av && !eco && (e.sub.agua > 12 || S) && e.r.abordaje === 'dentro' && T[i] !== 'cebo' && !(T[i] === 'timon' && solo() > 1)) { arregla(av); return; } if (abordaje()) return; }
    if (S && e.tramo >= 2 && e.tramo <= 3 && !s.tapa && !ab && e.r.abordaje !== 'echado' && e.tramo === 3 && pide('tapa')) { usa(cosaTipo(mapas, 'sub', 'tapa')); return; }
    const libre = !['timon'].includes(T[i]) || n === 1;
    if (libre && av && !(n === 1 && Math.abs(s.desvio) > 0.75) && !(ab && !S && rnd(m) < 0.02)) { arregla(av); return; }
    if ((libre || n === 1) && energia({ luces: m.bom ? 0 : 1, bomba: m.bom ? 1 : 0, escucha: n === 1 ? 0 : 1 })) return;
    const fijo = T[i]; if (['timon', 'escucha', 'profundidad'].includes(fijo) && !otros(fijo)) { asiento(fijo); return; }
    for (const k of ['timon', 'escucha', 'profundidad']) if (!(k === 'profundidad' && n < 3) && pide(k)) { asiento(k); return; }
    if (s.agua > 6 && pide('bomba')) { usa(cosaTipo(mapas, 'sub', 'bomba')); return; }
    if (n > 2 && pide('mapa')) asiento('mapa');
  }
  // La noche: abrir al que llama desde fuera, y cerrar después
  function tapaNoche(ab) {
    if (ab || (e.r.ff && e.r.ff < 4)) return false; const ta = cosaTipo(mapas, 'sub', 'tapa'), ll = Object.keys(e.r.llama || {});
    if (e.sub.tapa && ll.length) { m.abre ??= {}; const k = ll[0] + '-' + e.r.llama[ll[0]]; m.abre[k] ??= S || rnd(m) < 0.6; if (m.abre[k] && !(T[i] === 'timon' && solo() > 1) && pide('tapa')) { usa(ta); return true; } }
    if (!e.sub.tapa && !ll.length && !(T[i] === 'timon' && solo() > 1) && e.r.ff !== 4 && pide('tapa')) { usa(ta); return true; } return false;
  }
  // El final: medio grupo de cada dos tira el corazón
  function final() {
    const r = e.r, co = corazonEn(e), mio = j.lleva && objeto(e, j.lleva)?.tipo === 'corazon', quiere = (e.sem + e.noche.enEste) % 2 === 0;
    const ca = e.jugadores.map((o, k) => [o, k]).filter(([o]) => o.estado === 'capullo' && o.lugar === 'sub'); if (ca.length && rescata(ca)) return true;
    if (r.ff < 4 && quiere && co && (mio || co.de == null) && pide('corazon')) { if (!mio) { if (j.lleva) O.acciones.push({ t: 'soltar' }); else if (ir(co)) O.acciones.push({ t: 'coger', id: co.id }); } else if (e.sub.tapa) usa(cosaTipo(mapas, 'sub', 'tapa')); else usa(cosaTipo(mapas, 'sub', 'pozo')); return true; }
    return (r.ff === 2 || r.ff === 3) && r.lastre && abordaje();
  }
  function asiento(k) {
    O.tarea = k; T[i] = k; m.pidio = e.t; const co = cosaTipo(mapas, 'sub', k), s = e.sub, D = efi(e).charla.dicho; if (!usa(co, { sienta: true }) || j.usando !== co.id) { O.corre = !S && dist(j, co) > 6 && c.lugar !== 'sub'; return; }
    if (k === 'escucha') { if (s.energia.escucha && e.t - (D.t || 0) > 1.6 && !(e.eco.lugar === 'sub')) { D.t = e.t; D.b = s.baliza + (rnd(m) - 0.5) * (S ? 0.07 : 0.3); m.vHasta = e.t + 0.5; m.vol = S ? 0.14 : 0.3; } return; }
    if (k === 'profundidad') { const v = Math.abs(s.trim) < 0.12 ? 0 : -Math.sign(s.trim) * (S ? 0.7 : 1); if (Math.abs(v - s.planos) > 0.1) O.acciones.push({ t: 'mando', k: 'planos', v }); return; }
    if (k !== 'timon') return;
    if (e.t - s.ping < 8) { m.b = s.baliza; m.bt = e.t; } else if (D.t && D.t !== m.dt && e.t - D.t > 0.7) { m.dt = D.t; m.b = D.b; m.bt = e.t; }
    const dd = (s.desvio - (m.dAnt ?? s.desvio)) / dt; m.dAnt = s.desvio; let v = 0;
    if (m.bt && e.t - m.bt < (n === 1 ? 16 : 7)) { const er = giro(m.b - s.rumbo); v = lim(er * (S ? 2.2 : 3.4), -1, 1); if (Math.abs(er) < 0.05) v = 0; }
    else if (s.energia.luces) v = lim(-(s.desvio * 0.9 + dd * 16), -0.6, 0.6); if (!m.bt || e.t - m.bt > (S ? 14 : 24)) if (e.t - s.ping > 9 && !(m.rasca && e.t - m.rasca < 12)) if (!(e.fase === 'subida' && s.energia.luces)) O.acciones.push({ t: 'usar', id: cosaTipo(mapas, 'sub', 'ping').id });
    if (n < 3) { const w = Math.abs(s.trim) > 0.35 ? -Math.sign(s.trim) : 0; if (w !== s.planos) O.acciones.push({ t: 'mando', k: 'planos', v: w }); }
    if (Math.abs(v - s.timon) > 0.06 && e.t - (m.tTi || 0) > (S ? 0.15 : 0.45)) { m.tTi = e.t; O.acciones.push({ t: 'mando', k: 'timon', v }); }
    // Motor: parar cuando se agarra
    const calla = S ? (m.rasca && e.t - m.rasca < 9 && (m.rasca - (m.rasca2 || -99) < 16)) : c.estado === 'golpea' && m.rasca && e.t - m.rasca < 7 && (m.lento = (m.lento || 0) + dt) > 5; if (!S && c.estado !== 'golpea') m.lento = 0;
    const q = calla ? 0 : 1; if (s.energia.motor !== q && e.t - (m.tMo || 0) > 1) { m.tMo = e.t; O.acciones.push({ t: 'mando', k: 'motor', v: q }); }
  }
  function solo() { return e.jugadores.filter(enPie).length; }
  function abordaje() {
    const q = mapas.sub.entradas[0], ta = cosaTipo(mapas, 'sub', 'tapa');
    if (e.r.abordaje === 'agua') { if (!e.sub.tapa && (S || e.t - (m.tAb || 0) > 5) && pide('tapa')) { m.eco = null; O.corre = true; usa(ta); return true; } return false; }
    if (T[i] === 'timon' && solo() > 1) return false;                       // el del timón, sentado y callado
    if (e.t - (m.tAb || e.t) < (m.duda || 5)) { O.tarea = 'quieto'; O.agacha = true; const es = mapa.escondites.filter((s) => dist(s, j) < 5 && !ocupa(e, j.lugar, s.id))[0]; if (es && !eco) { if (ir(es)) { m.tEsc = e.t; O.acciones.push({ t: 'esconder', id: es.id }); } } return true; }
    if (e.t > (m.tCebo || 0) && pide('cebo')) {
      const l = mapa.cosas.filter((o) => o.tipo === 'interfono' && o.sala !== 'pozo' && (!eco || dist(o, eco) > 4)).sort((a, b) => dist(a, j) - dist(b, j))[0]; if (!l) return false; O.agacha = S && !!eco;
      if (ir(l)) { O.acciones.push({ t: 'usar', id: l.id }); m.tCebo = e.t + (S ? 14 : 24 + rnd(m) * 16); } return true;
    }
    if (pide('tapador')) { const es = { x: ta.x + 1.7, z: ta.z }; O.agacha = true; if (!ir(es, { r: 1.2 })) return true; O.tarea = 'quieto'; return true; }
    return false;
  }

  function para() {
    const id = e.parada, vu = !!e.noche?.vuelta, t = e.t - e.r.tpar, r = e.r, fin = entregado(e), lleva = objeto(e, j.lleva), sal = cosaTipo(mapas, id, 'subida');
    const botin = e.objetos.filter((o) => o.lugar === id && o.de == null && o.tipo === 'chatarra' && (S || m.vis[o.id])); const tope = (S ? { carmela: 190, cota400: 250, gemelo: 0, perla: 280, grieta: 200 } : { carmela: 230, cota400: 300, gemelo: 60, perla: 330, grieta: 240 })[id] * (vu ? 0 : 1) * (n < 3 ? 1.15 : 1);
    const cap = e.jugadores.map((o, k) => [o, k]).filter(([o]) => o.estado === 'capullo'); const caja = fin && e.puertas[id]?.caja && !e.puertas[id].caja.abierta && !otros('caja') && t < 420 && e.sem % 2 === 1 && (S || m.vis[id + 'caja']) ? cosaTipo(mapas, id, 'caja') : null, vamos = fin && !caja && (t > tope || !botin.length || id === 'gemelo' || (S && n === 1 && m.dentro === id));
    const vale = (o) => !otros(o.id) && !(S && n === 1 && m.dentro === id) && (o.valor >= 30 || !S), toca = !fin || !!caja || (botin.some(vale) && !(id === 'gemelo' && S && t > 200)) || (!S && t < tope && mapas[id].salas.some((s) => !m.vis[id + s.id])) || cap.some(([o]) => o.lugar === id);
    // Lo obligatorio, a bordo pero por el suelo: alguien sube a dejarlo en el estante
    const suelto = e.noche && e.objetivo?.id === 'estante' ? e.objetos.find((o) => o.lugar === 'sub' && o.de == null && !o.puesto && o.tipo !== 'llave' && obliga(o)) : null;
    if (enSub) {
      if (lleva && !['parche', 'extintor', 'reclamo', 'arpon', 'campana'].includes(lleva.tipo)) { O.tarea = 'entrega'; usa(cosa('estante')); return; }
      if (suelto && !lleva && pide('estante')) { if (ir(suelto)) O.acciones.push({ t: 'coger', id: suelto.id }); return; }
      if (e.oferta && !e.votos[i] && (vamos || S || fin)) { O.tarea = 'votar'; if (ir(cosa('banco'))) O.acciones.push({ t: 'votar', id: S ? PREFIERE.find((k) => e.oferta.includes(k)) : e.oferta[Math.floor(rnd(m) * 3)] }); return; }
      if (cap.length && cap.some(([o]) => o.lugar === 'sub')) { if (rescata(cap.filter(([o]) => o.lugar === 'sub'))) return; }
      if (av && t > 5) { arregla(av); return; }
      if (e.sub.agua > 30 && !e.sub.energia.bomba && energia({ bomba: 1, luces: 0 })) return; if (e.sub.agua < 5 && e.sub.energia.bomba && energia({ bomba: 0, luces: 1 })) return;
      // Todo hecho y uno en un capullo abajo: bajan dos, no todo el barco
      const sobro = n > 3 && vamos && cap.length && (e.jugadores.filter((o) => enPie(o) && o.lugar === id).length > 1 || !(pide('salva0') || pide('salva1')));
      if ((vamos && !cap.length) || sobro || !toca || (e.t < (m.harto || 0) && !cap.length)) {
        if (puedeZarpar(e) && !(e.oferta && !Object.keys(e.votos).length) && pide('zarpar')) { usa(cosa('timon')); return; }
        if (e.sub.agua > 1 && pide('bomba')) { usa(cosa('bomba')); return; } if (!puedeZarpar(e) && pide('escucha')) { oyeFuera(); return; } ir(cosa(['timon', 'profundidad', 'mapa', 'banco', 'tocadiscos', 'bomba'][i]), { r: 1.6 }); return;
      }
      if (n > 2 && e.tramo > 1 && c.lugar === id && !fin && e.sub.energia.escucha && e.jugadores.filter((o) => enPie(o) && o.lugar === id).length > 1 && (T[i] === 'escucha' || t < 40 || e.t - (m.aEsc ?? -99) < 8) && pide('escucha')) { oyeFuera(); return; }
      if (j.aire < 85) return;
      if (id === 'grieta' && !fin && !e.sub.energia.motor && n > 1 && (S || e.sem % 3 === 0) && pide('motor')) { if (ir(cosa('energia'))) O.acciones.push({ t: 'mando', k: e.sub.energia.escucha ? 'escucha' : 'bomba', v: 0 }, { t: 'mando', k: 'motor', v: 1 }); return; }
      if (e.sub.tapa) { pide('tapa'); O.tarea = 'tapa'; usa(cosa('tapa')); return; } O.tarea = 'baja'; const re = e.noche && reclamoDe(e); if (re && re.lugar === 'sub' && re.de == null && !lleva && !fin && (S || e.sem % 3) && pide('reclamo')) { if (ir(re)) O.acciones.push({ t: 'coger', id: re.id }); return; }
      usa(cosa('pozo')); return;
    }
    // En el pecio
    const seco = S ? 32 : 24; if (j.aire < seco) m.seco = true; if (j.aire > 85) m.seco = false; const D = dist(j, sal);
    if (lleva?.tipo === 'botella' && j.aire < 25 && D > 9) O.acciones.push({ t: 'disparar' });
    if (lleva?.tipo === 'reclamo') { m.tRe ??= e.t; if ((D > 7 && (c.lugar === id || e.t - m.tRe > 30)) || e.t - m.tRe > 60) { m.tRe = null; O.acciones.push({ t: 'disparar' }); } }
    if (m.seco) { O.tarea = 'aire'; O.corre = j.aire < 12; usa(sal); return; }
    if (cap.length && !(lleva && lleva.peso > 0.6 && D < 6)) { if (rescata(cap.filter(([o]) => o.lugar === id))) return; }
    if (id === 'perla' && !fin && perla(lleva, sal)) return;
    if (lleva && lleva.tipo !== 'reclamo') { O.tarea = 'trae'; O.corre = e.r.despierto && !S; usa(sal); return; }
    if (suelto && !lleva && pide('estante')) { usa(sal); return; }
    if (vamos) { O.tarea = 'vuelve'; m.harto = e.t + 10; O.corre = !S && rnd(m) < 0.5; usa(sal); return; }
    if (!S && !O.agacha) { if (e.t > (m.tCo || 0)) { m.tCo = e.t + 4 + rnd(m) * 5; m.co = rnd(m) < 0.22; } O.corre = !!m.co; }
    if (id === 'gemelo' && S && n === 1 && t < 40 && !(eco && dE > 9)) { const l = botin.filter((o) => o.x > 11).sort((a, b) => dist(a, j) - dist(b, j))[0]; if (l && pide(l.id)) { if (ir(l)) O.acciones.push({ t: 'coger', id: l.id }); return; } }
    const sabe = (o) => S || m.vis[id + o.id], hace = (tipo, k) => { const o = cosa(tipo); if (!o) return false; if (sabe(o) && pide(k)) { usa(o); return true; } return false; };
    if (!fin) {
      if (id === 'grieta') {   // hasta dos por nervio; los que saben cruzan los hilos agachados
        const cerca = hilos(e, mapas, id).some((h) => j.x > h.x0 - 0.7 && j.x < h.x1 + 0.7 && j.z > h.z0 - 0.7 && j.z < h.z1 + 0.7); if (cerca && e.t > (m.tHil || 0)) { m.tHil = e.t + 3; m.baja = S || rnd(m) < (m.vHilo ? 0.93 : 0.3); m.vHilo = 1; } if (cerca && m.baja) O.agacha = true;
        const l = nervios(mapas).filter((c) => !e.puertas.grieta[c.id].abierta && sabe(c)).sort((a, b) => dist(a, j) - dist(b, j)); for (const v of ['', '*']) for (const c of l) if (pide(c.id + v)) { usa(c); return; }
      }
      if (id === 'cota400' && !vu && !r.gen && hace('generador', 'gen')) return; if (id === 'gemelo' && !r.pal && hace('palanca', 'pal')) return;
      if (id === 'cota400' && !vu && r.gen && !r.sacado && hace('cinta', 'cinta')) return; if (id === 'gemelo' && r.pal && !r.sacado && hace('corazon', 'corazon')) return;
      const ob = e.objetos.filter((o) => o.lugar === id && o.de == null && (e.noche ? obliga(o) : o.tipo !== 'chatarra') && (S || m.vis[o.id])).sort((a, b) => dist(a, j) - dist(b, j)).find((o) => !otros(o.id)); if (ob && lleva) { O.acciones.push({ t: 'disparar' }); return; } if (ob && pide(ob.id)) { if (ir(ob)) O.acciones.push({ t: 'coger', id: ob.id, dt }); return; }
    }
    if (T[i] === 'explora' || !S) {   // el nuevo recorre lo que no conoce
      const falta = !fin; if (falta || !botin.length) { const q = mapa.salas.filter((s) => !m.vis[id + s.id] && !otros('x' + s.id)).sort((a, b) => dist({ x: (a.x0 + a.x1) / 2, z: (a.z0 + a.z1) / 2 }, j) - dist({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 }, j))[0]; if (q && (falta || t < tope)) { pide('x' + q.id); ir({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 }, { r: 0.5 }); if (!m.pr) m.vis[id + q.id] = 1; return; } if (!q && falta) { for (const s of mapa.salas) if (rnd(m) < 0.5) delete m.vis[id + s.id]; } }
    }
    if (!fin && lleva?.tipo === 'reclamo' && (id === 'perla' || id === 'grieta') && D > 12) O.acciones.push({ t: 'disparar' });
    const peligro = id === 'gemelo' && S && n > 1 ? 1 : 0; const l = botin.filter(vale).sort((a, b) => (dist(a, j) - a.valor / 12) - (dist(b, j) - b.valor / 12))[0];
    if (l && (!peligro || t < 200) && pide(l.id)) { if (ir(l)) O.acciones.push({ t: 'coger', id: l.id }); return; }
    if (caja && pide('caja')) { usa(caja); return; }
    if (fin) { O.tarea = 'vuelve'; m.harto = e.t + 10; usa(sal); return; }
    // Acompañar a quien lleva lo importante, a unos metros
    const g = e.jugadores.find((o, k) => k !== i && enPie(o) && o.lugar === id && (objeto(e, o.lleva)?.tipo ?? 'chatarra') !== 'chatarra') || e.jugadores.find((o, k) => k !== i && enPie(o) && o.lugar === id && T[k]); if (g) { if (dist(g, j) > 5) ir(g, { r: 4 }); return; }
    if (n > 2 && !otros('escucha') && e.sub.energia.escucha) { m.aEsc = e.t; O.tarea = 'vuelve'; m.harto = e.t + 10; usa(sal); return; }
    if (ir(sal, { r: 2.5 })) { O.agacha = true; O.tarea = null; } else O.tarea = 'vuelve'; m.harto = e.t + 10;
  }
  function perla(lleva, sal) {
    const P = e.puertas.perla, l = cerraduras(mapas), libres = l.filter((c) => !P[c.id].puesta);
    if (lleva?.tipo === 'llave') { const c = libres[0]; if (!c) return false; O.tarea = 'llave'; usa(c); return true; }
    if (lleva?.tipo === 'cofre') { O.tarea = 'trae'; usa(sal); return true; }
    const q = e.jugadores.find((o, k) => k !== i && enPie(o) && o.lugar === 'perla' && objeto(e, o.lleva)?.tipo === 'cofre'); if (!lleva && q && pide('escolta')) { if (dist(q, j) > 1.2) ir(q, { r: 1.1 }); return true; }
    if (!abierta(e) && !libres.length && !lleva) { const g = l.find((c) => !(P[c.id].hasta > e.t) && !(cuentan(e) > 1 && l.some((q) => q !== c && P[q.id].quien === i && P[q.id].hasta > e.t)) && !otros('c' + c.id)); if (g && pide('c' + g.id)) { const otra = l.find((c) => c !== g), hay = P[otra.id].hasta > e.t || solo() === 1 || e.jugadores.some((o, k) => k !== i && enPie(o) && o.lugar === 'perla' && dist(o, otra) < 2.2); if (ir(g) && (hay || rnd(m) < 0.01)) O.acciones.push({ t: 'usar', id: g.id }); return true; } }
    return false;
  }
  // Quien se queda a la escucha en una parada oye por dónde anda el Eco y lo dice por la radio
  function oyeFuera() { const co = cosaTipo(mapas, 'sub', 'escucha'), D = efi(e).charla.dicho; if (!usa(co, { sienta: true }) || j.usando !== co.id || !e.sub.energia.escucha) return; if (c.lugar === e.parada && e.t - (D.te || 0) > (S ? 3 : 7)) { D.te = e.t; D.eco = { x: c.x + (rnd(m) - 0.5) * 4, z: c.z + (rnd(m) - 0.5) * 4, t: e.t, o: true }; m.vHasta = e.t + 0.8; m.vol = 0.2; } }
  function rescata(l) {
    l = l.filter(([, k]) => !otros('r' + k) && k !== i).sort((a, b) => dist(a[0], j) - dist(b[0], j)); if (!l.length) return false; const [o, k] = l[0]; if (o.lugar !== j.lugar) return false;
    if (e.t - (m.tCap || 0) < (S ? 1 : 5)) return false; if (!S && !m.vis['cap' + k + e.parada] && dist(o, j) > 9 && e.t - (m.tCap || 0) < 12) return false;
    if (S && m.eco && dist(m.eco, o) < 5 && !(o.hasta && o.hasta - e.t < 14)) { O.tarea = 'espera'; O.agacha = true; if (dist(o, j) > 9) ir(o, { r: 8 }); return true; }
    if (j.lleva && objeto(e, j.lleva).peso > 0.3) O.acciones.push({ t: 'soltar' }); pide('r' + k); O.corre = !S && dist(o, j) > 8; if (ir(o)) O.acciones.push({ t: 'rescatar', i: k, dt }); return true;
  }
}

// Hace un paso entero de bot: piensa, se mueve con choques y aplica lo suyo
export function llevarBot(e, i, mapas, m, nivel, dt) {
  const o = e.carmela ? botC(e, i, mapas, m, nivel) : bot(e, i, mapas, m, nivel), j = e.jugadores[i]; if (!j || j.fuera || e.fase === 'fin') return o; if (e.fase === 'caida') { if (e.t - e.caida.t > 4) aplicar(e, i, { t: 'seguir' }, mapas); return o; }
  // Quien ha aguantado el roce se va como lo haría una persona: agachado, callado y sin meterse contra él
  const tr = e.t - (m.roce ?? -99), c = e.eco; if (m.aguanta && tr >= 3.4 && tr < 8.5 && c.lugar === j.lugar && c.estado !== 'caza') { o.agacha = true; o.corre = false; o.voz = 0; if (Math.hypot(c.x - j.x, c.z - j.z) < 1.6 && o.mov.x * (c.x - j.x) + o.mov.z * (c.z - j.z) > 0) o.mov = { x: 0, z: 0 }; }
  const L = Math.hypot(o.mov.x, o.mov.z), and = L > 0.1 && j.estado === 'vivo', pos = o.corre && !o.agacha ? 'corre' : o.agacha ? 'agachado' : 'pie';
  const a = { t: 'pos', lugar: j.lugar, rot: j.rot, mira: 0, postura: pos, anda: and, linterna: j.lugar !== 'sub', voz: o.voz };
  if (and) { const v = velocidad(e, i, mapas, pos) * dt; a.x = j.x + (o.mov.x / L) * v; a.z = j.z + (o.mov.z / L) * v; const q = Math.atan2(o.mov.z, o.mov.x); a.rot = j.rot + lim(giro(q - j.rot), -7 * dt, 7 * dt); }
  if (o.apunta != null) a.rot = j.rot + lim(giro(o.apunta - j.rot), -7 * dt, 7 * dt);
  if (o.acciones.some((x) => x.t === 'salir')) aplicar(e, i, o.acciones.find((x) => x.t === 'salir'), mapas);
  aplicar(e, i, a, mapas); for (const x of o.acciones) if (x.t !== 'salir') aplicar(e, i, x, mapas); return o;
}
