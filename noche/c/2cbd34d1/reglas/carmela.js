// El Carmela: el primer trozo del juego replanteado. Se baja, se saca lo que vale, se vuelve con prisa. Todo lo suyo vive en e.carmela
// y solo entra en marcha con modo 'carmela': la partida corta, la noche y la lección no pasan por aquí.
import { mover, sitioLibre, ve, salaEn, ruta, cerrada, prep, R_ECO } from './mapa.js';
import { gente, presentes, lim, red, dist, giro, suceso, azar, entre, elige, efi, efiJ, enPie, cogido, objeto, cosaTipo, nuevoObjeto, ponerEn, OYE, TIEMPO } from './comun.js';
import { ruido, cambia, entraEco, anda, sitios, agarra, suelta as sueltaEco } from './eco.js';
import { atracar } from './paradas.js';

export const META = 300, DOBLE = 2;
const AQUI = 'carmela', ALC = 1.9, por = (l) => (e) => l[gente(e)];
export const CAPULLO = 75, RESCATE = 4, MOTOR = 14;
const V = { ronda: 1.35, busca: 1.7, acecha: 2.1, caza: 5.6, arrastra: 1.9 };
const AVISO = por([0, 2, 1.9, 1.7, 1.5, 1.35, 1.25]), CALMA = por([0, 60, 55, 48, 42, 36, 32]), ENTRA = por([0, 85, 85, 80, 76, 72, 70]), PRONTO = 60;   // nunca antes del primer minuto, por mucho ruido que se haga
const SOLO = 1.7;   // lo que pesa un gordo llevado por uno solo
const OIDO = por([0, 0.8, 0.8, 0.85, 0.87, 0.95, 1]), SORDERA = por([0, 5.5, 5.5, 5, 4.8, 3.8, 3.4]), PAGAN = por([0, 1, 1, 1, 1, 0.92, 0.88]);   // con pocos oye algo menos y tarda más en rehacerse
export const FANTASMA = 9;

// Lo que hay para llevarse. f: lo frágil que es (0..1). Los gordos van entre dos, o a rastras
export const BOTIN = [
  { clase: 'cofre', nombre: 'el cofre', valor: 68, f: 0.35, gordo: true, x: 2.1, z: 1.1 },
  { clase: 'telegrafo', nombre: 'el telégrafo', valor: 58, f: 0.6, gordo: true, x: 21, z: 1.6 },
  { clase: 'busto', nombre: 'el busto', valor: 52, f: 1, gordo: true, x: 8.4, z: 2.4 },
  { clase: 'maquina', nombre: 'la máquina de escribir', valor: 42, f: 0.45, gordo: true, x: 11.75, z: -1.2 },
  { clase: 'acordeon', nombre: 'el acordeón', valor: 52, f: 0.5, gordo: true, x: 4.6, z: -2.6 },
  { clase: 'cronometro', nombre: 'el cronómetro', valor: 32, f: 0.8, x: 22.9, z: 0.3, y: 1.02 },
  { clase: 'sextante', nombre: 'el sextante', valor: 26, f: 0.4, x: 5.8, z: 3.05 },
  { clase: 'botella_barco', nombre: 'el barco en botella', valor: 24, f: 1, x: 12.8, z: 3.2 },
  { clase: 'caja_musica', nombre: 'la caja de música', valor: 20, f: 0.7, x: 9.2, z: 1.2, y: 0.8 },
  { clase: 'jaula', nombre: 'la jaula', valor: 16, f: 0.3, x: 19.6, z: -2.2 },
  { clase: 'lampara', nombre: 'la lámpara', valor: 12, f: 0.8, x: 17.6, z: -1 },
  { clase: 'muneca', nombre: 'la muñeca', valor: 12, f: 0.2, x: 8.9, z: -0.4, y: 0.78 },
  { clase: 'protesis', nombre: 'la pierna de palo', valor: 8, f: 0.1, x: 12.6, z: -2.75 },
  { clase: 'sextante', valor: 26, f: 0.4, x: 1.5, z: -2.8 },
  { clase: 'botella_barco', valor: 24, f: 1, x: 22.4, z: -2 },
  { clase: 'caja_musica', valor: 20, f: 0.7, x: 5.6, z: -0.4 },
  { clase: 'jaula', valor: 16, f: 0.3, x: 12.2, z: 0.9 },
  { clase: 'lampara', valor: 12, f: 0.8, x: 14.4, z: -2.6 },
  { clase: 'muneca', valor: 12, f: 0.2, x: 7.1, z: 3.2 },
];
export const nombreDe = (o) => BOTIN.find((b) => b.clase === o?.clase)?.nombre || 'esto';

export function empieza(e, mapas) {
  e.objetos = []; e.averias = []; Object.assign(e.r, { tav: 1e9, tim: 1e9, voz: -1, zaf: 0, tinq: 1e9 });
  const m = mapas.sub, pozo = cosaTipo(mapas, 'sub', 'pozo');
  e.jugadores.forEach((j, i) => { const q = sitioLibre(m, null, pozo.x + 1.9 + 0.7 * (i % 3), pozo.z + [0.9, 0, -0.9][i % 3] + (i > 2 ? 0.45 : 0), 0.28, 2) || m.salida; Object.assign(j, { x: red(q.x), z: red(q.z), rot: red(Math.atan2(pozo.z - q.z, pozo.x - q.x)) }); });
  atracar(e, mapas, AQUI); e.objetos = []; e.sub.tapa = false; e.r.tav = 1e9; e.luces.sub = 1;
  e.carmela = { base: 0, t0: null, codicia: 0, tapa: 0, motor: 0, como: '', resc: {}, abajo: [] };
  for (const b of BOTIN) { const valor = Math.round(b.valor * PAGAN(e)), q = b.y ? b : sitioLibre(mapas[AQUI], null, b.x, b.z, 0.3, 1.5) || b; nuevoObjeto(e, { tipo: 'chatarra', clase: b.clase, valor, v0: valor, f: b.f, peso: b.gordo ? SOLO : 0.15, ...(b.gordo ? { gordo: true } : {}), lugar: AQUI, x: red(q.x), z: red(q.z), y: b.y || 0 }); }
}

// ================= el botín =================
// Cada paso se rehace quién lleva qué: si a uno lo cogen o suelta, el otro se queda con el peso; si se separan, al suelo
function cargas(e, dt, mapas) {
  for (const o of e.objetos) {
    const l = [], eran = o.eran || 0; e.jugadores.forEach((j, i) => { if (j.lleva !== o.id) return; if (j.fuera || j.estado !== 'vivo' || o.puesto || l.length > 1) j.lleva = null; else l.push(i); });
    if (l[1] === o.de) l.reverse(); if (l.length > 1) o.eran = 2; else delete o.eran; if (!l.length && o.de == null && o.de2 == null && !eran) continue;
    o.de = l[0] ?? null; if (l[1] != null) o.de2 = l[1]; else delete o.de2; if (o.gordo) o.peso = l.length > 1 ? 0.45 : SOLO;
    if (!l.length) { alSuelo(e, o, mapas); continue; }
    const a = e.jugadores[l[0]], b = l[1] != null && e.jugadores[l[1]];
    if (eran > 1 && !b) { golpea(e, o, mapas, 0.6, l[0]); continue; }
    if (b && (a.lugar !== b.lugar || dist(a, b) > 2.9)) { for (const i of l) e.jugadores[i].lleva = null; o.de = null; delete o.de2; delete o.eran; alSuelo(e, o, mapas); golpea(e, o, mapas, 1, l[0]); suceso(e, 'escapa', { obj: o.id, x: o.x, z: o.z, lugar: o.lugar }); continue; }
    if (b) { o.x = red((a.x + b.x) / 2); o.z = red((a.z + b.z) / 2); o.y = 0.45; o.lugar = a.lugar; }
    else if (o.gordo) { const p = mover(mapas, a.lugar, e.puertas[a.lugar], a, { x: a.x + Math.cos(a.rot) * 0.75, z: a.z + Math.sin(a.rot) * 0.75 }, 0.2); o.x = red(p.x); o.z = red(p.z); o.y = 0; o.lugar = a.lugar; }
    for (const i of l) choca(e, i, o, dt, mapas);
    if (o.gordo && !b && a.anda) { const x = efi(e), k = 'ar' + o.id; x[k] = (x[k] || 0) + dt; if (x[k] > 0.8) { x[k] = 0; suceso(e, 'arrastra', { obj: o.id, x: o.x, z: o.z, lugar: o.lugar }); ruido(e, mapas, a.lugar, o.x, o.z, 9, l[0], { calla: true }); } }
  }
}
function alSuelo(e, o, mapas) { const q = sitioLibre(mapas[o.lugar], e.puertas[o.lugar], o.x, o.z, 0.2, 2.5) || o; o.x = red(q.x); o.z = red(q.z); o.y = 0; }
// Contra una pared, un marco o un mueble: se nota en cuanto lo de delante deja de caber y vas con prisa
function choca(e, i, o, dt, mapas) {
  const j = e.jugadores[i], x = efiJ(e, i), c = (x.carga ||= { x: j.x, z: j.z, vx: 0, vz: 0, t: 0, id: '' }); if (c.id !== o.id || c.l !== j.lugar) { Object.assign(c, { x: j.x, z: j.z, vx: 0, vz: 0, id: o.id, l: j.lugar, t: e.t + 0.6 }); return; }
  const k = Math.min(1, dt / 0.16); c.vx += ((j.x - c.x) / dt - c.vx) * k; c.vz += ((j.z - c.z) / dt - c.vz) * k; c.x = j.x; c.z = j.z;
  const v = Math.hypot(c.vx, c.vz), tope = o.gordo ? (o.de2 != null ? 1.35 : 9) : o.f > 0.65 ? 2.05 : 2.5; if (v < tope || e.t < c.t || j.lugar !== AQUI) return;
  const s = cosaTipo(mapas, AQUI, 'subida'); if (dist(j, s) < 1.5) return;   // a la salida hay que arrimarse
  const R = o.gordo ? 0.5 : 0.3, p = mover(mapas, j.lugar, e.puertas[j.lugar], j, { x: j.x + (c.vx / v) * R, z: j.z + (c.vz / v) * R }, 0.24);
  if (Math.hypot(p.x - j.x, p.z - j.z) < R * 0.45) { c.t = e.t + 1.1; golpea(e, o, mapas, lim(v / 3, 0.45, 1), i); }
}
export function golpea(e, o, mapas, fuerza, i) {
  const menos = Math.min(o.valor - 5, Math.max(1, Math.round(o.v0 * (0.07 + 0.2 * o.f) * fuerza))); if (menos > 0) o.valor -= menos;
  suceso(e, 'golpecosa', { i, obj: o.id, menos: Math.max(0, menos), queda: o.valor, x: o.x, z: o.z, lugar: o.lugar, fuerza });
  ruido(e, mapas, o.lugar, o.x, o.z, 8 + 5 * fuerza, i, { calla: true });
}
function coger(e, i, a, mapas) {
  const j = e.jugadores[i], o = objeto(e, a.id); if (!o || j.lleva || o.puesto || o.lugar !== j.lugar || o.de2 != null || dist(j, o) > ALC + 0.2) return false;
  if (o.de != null) { if (!o.gordo || dist(j, e.jugadores[o.de]) > 2.5) return false; o.de2 = i; } else o.de = i;
  if (o.gordo) o.peso = o.de2 != null ? 0.45 : SOLO; j.lleva = o.id; suceso(e, 'coge', { i, obj: o.id }); return true;
}
function soltar(e, i, a, mapas) {
  const j = e.jugadores[i], o = objeto(e, j.lleva); if (!o) return false; const eran = o.de2 != null; j.lleva = null; if (o.de === i) o.de = o.de2 ?? null; delete o.de2; delete o.eran; if (o.gordo) o.peso = SOLO;
  suceso(e, 'suelta', { i, obj: o.id, fuerte: false }); if (o.de == null) alSuelo(e, o, mapas);
  if (j.postura !== 'agachado') golpea(e, o, mapas, eran ? 0.6 : 0.3, i);
  return true;
}
function entrega(e, i, mapas) {
  const j = e.jugadores[i], o = objeto(e, j.lleva), C = e.carmela; if (!o) return; for (const q of e.jugadores) if (q.lleva === o.id) q.lleva = null; o.de = null; delete o.de2; delete o.eran;
  const n = e.objetos.filter((q) => q.puesto).length, est = cosaTipo(mapas, 'sub', 'estante'), q = sitioLibre(mapas.sub, null, est.x - 0.9 + (n % 4) * 0.62, est.z - 0.45 - Math.floor(n / 4) * 0.55, 0.2, 1.2) || est;
  Object.assign(o, { puesto: true, lugar: 'sub', x: red(q.x), z: red(q.z), y: 0 }); const antes = e.valor; C.base += o.valor;
  e.valor = C.base <= META ? C.base : META + (C.base - META) * DOBLE; C.codicia = red(lim((e.valor - META) / 500, 0, 1));
  suceso(e, 'botin', { i, obj: o.id, mas: e.valor - antes, total: e.valor }); if (antes < META && e.valor >= META) suceso(e, 'cumplido', { total: e.valor });
}

// ================= lo que oye =================
// Hasta dónde se oye una voz, en metros: susurrar casi no se oye, hablar alcanza una sala y gritar, medio barco
export const alcanceVoz = (v) => (v <= 0.08 ? 0 : v < 0.26 ? 2.5 : red(5 + 12 * (v - 0.26)));
export function oye(e, mapas, lugar, x, z, m, de, o = {}) {
  if (!o.calla) suceso(e, 'ruido', { lugar, x, z, m, de }); const c = e.eco, r = e.r.eco, C = e.carmela;
  if (c.lugar === 'fuera') { if (lugar === AQUI && m >= 8 && r.entra && (r.nb || 0) < 5 && e.t - (r.tb ?? -9) > 1) { r.tb = e.t; r.nb = (r.nb || 0) + 1; r.entra = Math.max(r.entra - 2.5, C.t0 + PRONTO); } return false; }
  if (c.lugar !== lugar || ['coge', 'arrastra', 'aturdido', 'caza'].includes(c.estado) || de === 'eco') return false;
  const d = dist(c, { x, z }); if (d > m * OIDO(e) * (1 + 0.15 * C.codicia)) return false;
  if (r.trampa && d > 4 && m < 12) return false;   // está puesto a la espera
  r.trampa = null; r.tapa = false; r.u = { x: red(x), z: red(z) }; r.tOye = e.t; r.busca = false;
  if (c.estado === 'escucha') { if (d > 0.6) r.fin = Math.max(r.fin, red(e.t + 0.3)); return true; }   // ya va a lanzarse: apunta a lo último que oye. Se le puede despistar tirando algo
  if (e.t - (r.tu ?? -99) > 8) r.n = 0; if (e.t - (r.tu ?? -99) > 0.9) { r.n = (r.n || 0) + 1; r.tu = e.t; }
  if (m >= 12 || d < 4.5 || r.n >= 3) avisa(e); else { c.meta = { ...r.u }; cambia(e, 'acecha'); }
  return true;
}
// Se planta, se le abre la cabeza y chasquea: es el momento de callarse, apartarse o tirar algo lejos
function avisa(e, k = 1) { const r = e.r.eco, c = e.eco; r.n = 0; c.meta = null; efi(e).eco.v = 0; const C = e.carmela; C.avisos = (C.avisos || 0) + 1; r.fin = red(e.t + AVISO(e) * k * ([0, 1.7, 1.35][C.avisos] || 1) * (1 - 0.2 * e.carmela.codicia)); cambia(e, 'escucha'); suceso(e, 'aviso', { lugar: c.lugar, x: c.x, z: c.z }); }

// ================= el bicho =================
const mira = (e, mapas, a, b) => ve(mapas[e.eco.lugar], e.puertas[e.eco.lugar], a, b);
export function pasoBicho(e, dt, mapas) {
  const c = e.eco, r = e.r.eco, C = e.carmela, L = AQUI, m = mapas[L], aqui = e.jugadores.filter((j) => enPie(j) && j.lugar === L);
  if (C.t0 == null) { if (!aqui.length) return; C.t0 = e.t; r.entra = red(e.t + ENTRA(e)); }
  if (c.lugar === 'fuera') { if (e.t < r.entra || !aqui.length) return; const q = [...m.entradas].sort((a, b) => Math.min(...aqui.map((j) => dist(j, b))) - Math.min(...aqui.map((j) => dist(j, a))))[0]; entraEco(e, mapas, L, q); Object.assign(e.r.eco, { tOye: e.t, tTrampa: e.t + entre(e, 40, 60) }); suceso(e, 'entrabicho', { lugar: L, x: c.x, z: c.z }); return; }
  const T = e.t - r.t0, X = efi(e).eco, prisa = (1 + 0.2 * C.codicia) * (1 + 0.12 * lim((e.t - C.t0 - 240) / 240, 0, 1)); let abre = 0;
  for (const j of aqui) if (j.voz > 0.08) C.tVoz = red(e.t);
  const pasa = (q) => { if (q !== 'puerta') { r.pt = null; return; } if (r.pt == null) { r.pt = e.t; suceso(e, 'golpepuerta', { lugar: L, id: X.puerta }); } else if (e.t - r.pt > 1.4) { r.pt = null; const p = e.puertas[L][X.puerta]; p.abierta = true; X.cad = 0; suceso(e, 'puerta', { lugar: L, id: X.puerta, abierta: true, fuerte: true }); } };   // las cerradas las abre a golpes: se le oye venir
  switch (c.estado) {
    case 'ronda': {
      if (r.trampa) { trampa(e, dt, mapas, aqui, prisa); break; }
      if (r.tapa) { aLaTapa(e, dt, mapas, prisa, pasa); break; }
      if (gente(e) > 1 && e.t > (r.tTrampa ?? 1e9) && ponTrampa(e, mapas, aqui)) break;
      if (!r.busca && e.t - (r.tOye || 0) > CALMA(e) * (1 - 0.4 * C.codicia)) { r.busca = true; r.tOye = e.t; c.meta = null; }   // mucho rato sin oír nada: va a tientas adonde hay gente. Callarse no basta
      if (!c.meta) c.meta = siguiente(e, mapas, aqui);
      const q = anda(e, mapas, c.meta, (r.busca ? V.busca : V.ronda) * prisa, dt, 3); pasa(q); if (q === 'llega' || q === 'nada') { c.meta = null; r.busca = false; }
      break;
    }
    case 'acecha': { const q = c.meta ? anda(e, mapas, c.meta, V.acecha * prisa, dt, 3) : 'llega'; pasa(q); if (q === 'llega' || q === 'nada' || T > 12) { c.meta = null; cambia(e, 'ronda'); } break; }
    case 'escucha': {
      abre = 1; if (r.u) { const g = giro(Math.atan2(r.u.z - c.z, r.u.x - c.x) - c.rot); c.rot = giro(c.rot + lim(g, -4 * dt, 4 * dt)); }
      if (e.t >= r.fin) { const u = r.u || c, d = dist(c, u) || 1, p = sitioLibre(m, e.puertas[L], u.x + ((u.x - c.x) / d) * 1.1, u.z + ((u.z - c.z) / d) * 1.1, R_ECO, 0.7); c.meta = p && mira(e, mapas, u, p) ? { x: red(p.x), z: red(p.z) } : { ...u }; X.v = V.caza * 0.6; X.cad = 0; cambia(e, 'caza'); } break;
    }
    case 'caza': {
      const q = c.meta ? anda(e, mapas, c.meta, V.caza, dt, 0.5) : 'llega';
      if (q === 'puerta') { const p = e.puertas[L][X.puerta]; p.rota = p.abierta = true; p.golpe = 1; X.cad = 0; suceso(e, 'cede', { lugar: L, id: X.puerta }); c.meta = null; cambia(e, 'aturdido'); break; }
      if (q === 'llega' || q === 'nada' || T > 2.6) { c.meta = null; cambia(e, 'aturdido'); } break;
    }
    case 'aturdido': if (T > SORDERA(e) * (1 - 0.25 * C.codicia)) { r.n = 0; r.golpe = null; r.tOye = e.t; r.pasa = red(e.t + 4); { const l = sitios(m).sort((a, b) => dist(b, c) - dist(a, c))[0]; c.meta = l ? { x: red(l.x), z: red(l.z) } : null; } cambia(e, 'ronda'); } break;   // sordo un momento: ahora o nunca
    case 'coge': { const j = e.jugadores[c.presa]; if (!j) { cambia(e, 'ronda'); break; } c.rot = Math.atan2(j.z - c.z, j.x - c.x); if (T > 1.5) { c.meta = nido(e, mapas, c); cambia(e, 'arrastra'); } break; }
    case 'arrastra': {
      const j = e.jugadores[c.presa]; if (!j) { cambia(e, 'ronda'); break; } const q = anda(e, mapas, c.meta || (c.meta = nido(e, mapas, c)), V.arrastra, dt, 0.5);
      if (q === 'puerta') { e.puertas[L][X.puerta].abierta = true; X.cad = 0; suceso(e, 'puerta', { lugar: L, id: X.puerta, abierta: true, fuerte: true }); }
      j.x = red(c.x - Math.cos(c.rot) * 0.5); j.z = red(c.z - Math.sin(c.rot) * 0.5);
      if (q === 'llega' || q === 'nada' || T > 30) { const s = sitioLibre(m, null, c.x, c.z) || c; Object.assign(j, { x: red(s.x), z: red(s.z), estado: 'capullo', hasta: red(e.t + CAPULLO, 10) }); C.resc[c.presa] = 0; (e.r.toc ||= {})[c.presa] = red(e.t, 10); suceso(e, 'capullo', { i: c.presa }); r.guarda = { x: j.x, z: j.z }; C.gracia = gente(e) < 3 ? 2 : 1; c.presa = null; { const l = sitios(m).sort((a, b) => dist(b, c) - dist(a, c))[0]; c.meta = l ? { x: red(l.x), z: red(l.z) } : null; } r.n = 0; r.tOye = e.t; cambia(e, 'ronda'); }   // ni harto ni quieto: se va a rondar a la otra punta, y vuelve en cuanto oye algo. Esa es la ventana para el rescate
      break;
    }
  }
  if (c.estado !== 'caza') for (const j of aqui) if (j.estado === 'vivo' && dist(j, c) < HUECO) { const p = aparta(e, mapas, L, e.jugadores.indexOf(j), j); j.x = red(p.x, 1000); j.z = red(p.z, 1000); }   // al pasar, te echa a un lado
  c.abierto = lim(c.abierto + (abre ? 2.4 : -2.5) * dt, 0, 1);
  if (c.estado === 'caza') { for (const [i, j] of e.jugadores.entries()) if (!j.fuera && j.lugar === L && (j.estado === 'vivo' ? dist(j, c) < 0.8 && mira(e, mapas, c, j) : j.estado === 'escondido' && r.u && dist(r.u, j) < 0.9 && dist(j, c) < 1.2)) { r.trampa = null; if (!derriba(e, i, mapas)) agarra(e, i); return; } }
  else if (['ronda', 'acecha'].includes(c.estado) && e.t > (r.pasa || 0)) for (const j of aqui) if (j.estado === 'vivo' && dist(j, c) < 1.1 && mira(e, mapas, c, j)) { r.u = { x: j.x, z: j.z }; r.trampa = null; avisa(e, 0.85); return; }   // se topa contigo: se planta antes de atravesarte
}
const NIDOS = [{ x: 21.6, z: 0 }, { x: 3.4, z: -0.4 }];
function nido(e, mapas, c) { const n = [...NIDOS].sort((a, b) => dist(b, c) - dist(a, c))[0], q = sitioLibre(mapas[AQUI], null, n.x, n.z, R_ECO, 1.5) || n; return { x: red(q.x), z: red(q.z) }; }
function siguiente(e, mapas, aqui) {
  const c = e.eco, r = e.r.eco, l = sitios(mapas[AQUI]).filter((p) => dist(p, c) > 1.5); if (r.busca && aqui.length) { const v = aqui.filter((j) => j.estado === 'vivo'), j = v.length ? elige(e, v) : elige(e, aqui), a = azar(e) * 6.28, q = sitioLibre(mapas[AQUI], null, j.x + Math.cos(a) * 1.2, j.z + Math.sin(a) * 1.2, R_ECO, 1.5); if (q) return { x: red(q.x), z: red(q.z) }; }
  const pres = e.jugadores.some((j) => !j.fuera && j.estado === 'capullo'), foco = pres && r.guarda && azar(e) < 0.6 ? r.guarda : aqui.length ? elige(e, aqui) : null, quiere = foco === r.guarda ? 4 : 6 - 3 * e.carmela.codicia;
  let mejor = l[0], nota = -1e9; for (const p of l) { const n = azar(e) * 4 - (foco ? Math.abs(dist(p, foco) - quiere) : 0) - dist(p, c) * 0.1; if (n > nota) { nota = n; mejor = p; } } return { x: red(mejor.x), z: red(mejor.z) };
}
// El primer choque de la partida enseña la regla: te derriba, te tira lo que llevas y queda sordo. El siguiente se te lleva.
// Y al último que queda en pie le perdona un golpe por cada captura: sin él no hay rescate que valga
function derriba(e, i, mapas) {
  const C = e.carmela, c = e.eco, j = e.jugadores[i], solo = gente(e) > 1 && !e.jugadores.some((q, k) => k !== i && enPie(q)), primero = !C.derribos;
  if (!primero && !(solo && C.gracia)) return false; if (solo && C.gracia) C.gracia--; C.derribos = (C.derribos || 0) + 1; const o = objeto(e, j.lleva); if (o) { soltar(e, i, {}, mapas); } j.usando = null; if (j.estado === 'escondido') { j.estado = 'vivo'; j.escondite = null; }
  const a = Math.atan2(j.z - c.z, j.x - c.x), p = mover(mapas, AQUI, e.puertas[AQUI], j, { x: j.x + Math.cos(a) * 1.4, z: j.z + Math.sin(a) * 1.4 }); j.x = red(p.x); j.z = red(p.z);
  suceso(e, 'derribo', { i, lugar: AQUI, x: j.x, z: j.z, ultimo: !primero }); e.r.eco.u = null; c.meta = null; cambia(e, 'aturdido'); return true;
}
// ----- la trampa: se pone donde no se le ve, calla, y llama con la voz de otro. A quien contesta, no le contesta
function ponTrampa(e, mapas, aqui) {
  const c = e.eco, r = e.r.eco; r.tTrampa = red(e.t + 8); const solo = aqui.filter((j) => j.estado === 'vivo' && aqui.every((o) => o === j || dist(o, j) > 4.5)); if (!solo.length) return false;
  const v = elige(e, solo), otros = e.jugadores.filter((o) => o !== v && !o.fuera && o.estado !== 'perdido'); if (!otros.length) return false; const de = elige(e, otros);
  const l = sitios(mapas[AQUI]).filter((p) => { const d = dist(p, v); return d > 4 && d < 9.5 && aqui.every((j) => !mira(e, mapas, j, p)); }); if (!l.length) return false; const p = l.sort((a, b) => dist(a, c) - dist(b, c))[0];
  r.trampa = { i: v.id, de: de.id, x: red(p.x), z: red(p.z), n: 0, t: 0 }; r.tTrampa = red(e.t + entre(e, 60, 95) * (1 - 0.35 * e.carmela.codicia)); return true;
}
function trampa(e, dt, mapas, aqui, prisa) {
  const c = e.eco, r = e.r.eco, q = r.trampa, cerca = aqui.filter((j) => j.estado === 'vivo' && dist(j, c) < 3 && mira(e, mapas, c, j)).sort((a, b) => dist(a, c) - dist(b, c))[0];
  if (cerca && q.llego) { r.u = { x: cerca.x, z: cerca.z }; r.trampa = null; return avisa(e, 0.6); }
  if (!q.llego) { const s = anda(e, mapas, q, V.busca * prisa, dt, 3); if (s === 'llega') { q.llego = red(e.t); q.t = red(e.t + 1.2); } else if (s === 'nada' || e.t - r.t0 > 25) r.trampa = null; else if (s === 'puerta') { e.puertas[AQUI][efi(e).eco.puerta].abierta = true; efi(e).eco.cad = 0; suceso(e, 'puerta', { lugar: AQUI, id: efi(e).eco.puerta, abierta: true }); } return; }
  const v = e.jugadores[q.i]; if (v) c.rot = giro(c.rot + lim(giro(Math.atan2(v.z - c.z, v.x - c.x) - c.rot), -2 * dt, 2 * dt));
  if (e.t > q.t && e.t - (e.carmela.tVoz ?? -99) > 3.5) { if (q.n >= 3) { r.trampa = null; r.tOye = e.t; return; } q.n++; q.t = red(e.t + entre(e, 5.5, 7.5)); suceso(e, 'llamada', { lugar: AQUI, x: c.x, z: c.z, de: q.de, trampa: true }); }
  if (e.t - q.llego > 26) { r.trampa = null; r.tOye = e.t; }
}
// ----- la vuelta: con la tapa cerrada va a ella y golpea. Puede ser él; puede ser uno de los vuestros
function aLaTapa(e, dt, mapas, prisa, pasa) {
  const c = e.eco, r = e.r.eco, C = e.carmela, s = mapas[AQUI].salida, q = dist(c, s) > 0.6 ? anda(e, mapas, s, V.acecha * prisa, dt, 3) : 'llega'; pasa(q);
  if (q !== 'llega') { if (q === 'nada') r.tapa = false; return; }
  if (e.sub.tapa) { r.asoma = null; if (e.t > (r.tgolpe || 0)) { r.tgolpe = red(e.t + entre(e, 4.5, 7)); suceso(e, 'llamatapa', { lugar: 'sub', x: cosaTipo(mapas, 'sub', 'pozo').x, z: cosaTipo(mapas, 'sub', 'pozo').z }); } return; }
  // le han abierto: asoma y, si sigue abierta, se lleva al que esté junto al pozo
  const p = cosaTipo(mapas, 'sub', 'pozo'); if (r.asoma == null) { r.asoma = e.t; suceso(e, 'asoma', { lugar: 'sub', x: p.x, z: p.z }); }
  if (e.t - r.asoma < 1.3) return; const i = e.jugadores.findIndex((j) => enPie(j) && j.lugar === 'sub' && dist(j, p) < 2.6); if (i < 0) { if (e.t - r.asoma > 6) { r.tapa = false; r.asoma = null; } return; }
  const j = e.jugadores[i]; r.asoma = null; r.tapa = false; if (j.lleva) soltar(e, i, {}, mapas); Object.assign(j, { lugar: AQUI, x: red(c.x + 0.5), z: red(c.z), usando: null, estado: 'vivo', escondite: null }); C.sacados = (C.sacados || 0) + 1; suceso(e, 'sacado', { i }); agarra(e, i);
}

// ================= el paso =================
export function pasoCarmela(e, dt, mapas) {   // devuelve cómo acaba, o nada
  const C = e.carmela, r = e.r.eco; e.sub.prof = 180; e.sub.casco = 100; e.sub.agua = 0; cargas(e, dt, mapas); pasoBicho(e, dt, mapas);
  for (const k in C.resc) if (e.jugadores[k]?.estado !== 'capullo') delete C.resc[k];
  const fuera = e.jugadores.some((j) => !j.fuera && j.lugar === AQUI && enPie(j));
  // cerrada la tapa, a los pocos segundos, él va para allá
  if (e.sub.tapa && e.eco.lugar === AQUI && e.eco.estado === 'ronda' && !r.trampa && !r.tapa && (!fuera || C.motor) && e.t - (e.r.ttapa ?? 0) > 2.5) { r.tapa = true; e.eco.meta = null; }
  if (!e.sub.tapa && e.eco.lugar === AQUI && ['ronda'].includes(e.eco.estado) && !r.trampa && !r.tapa && C.t0 != null && !fuera && e.t - (C.vacio ??= e.t) > 14) r.tapa = true;   // no quedarse a bordo con la tapa abierta
  if (fuera) C.vacio = undefined; if (C.vacio === undefined) delete C.vacio;
  if (C.motor) {
    if (!e.sub.tapa) { C.motor = 0; suceso(e, 'motorfuera'); } else { e.sub.energia.motor = 2; const q = e.t - C.motor; if (q > (C.tg || 0)) { C.tg = red(q + entre(e, 2.2, 3.6)); suceso(e, 'casco', { u: 0.4, fuerza: red(lim(0.4 + q / MOTOR * 0.5, 0, 0.9)) }); } if (q >= MOTOR) { C.abajo = e.jugadores.map((j, i) => (!j.fuera && j.lugar !== 'sub' ? i : -1)).filter((i) => i >= 0); suceso(e, 'zarpa'); return e.valor >= META ? 'encargo' : 'corto'; } }
  } else e.sub.energia.motor = 0;
  if (presentes(e).length && presentes(e).every(cogido)) { C.abajo = e.jugadores.map((j, i) => (j.fuera ? -1 : i)).filter((i) => i >= 0); return 'cogidos'; }
}

// ================= lo que se puede hacer =================
const QUITA = new Set(['escucha', 'profundidad', 'energia', 'ping', 'bomba', 'banco', 'interfono', 'estante', 'lastre', 'tocadiscos']);
const juntoATapa = (e, j) => j.lugar === AQUI;
export function aplicarC(e, i, a, mapas) {   // undefined: que siga lo de siempre
  const j = e.jugadores[i], C = e.carmela;
  if (a.t === 'coger') return j.estado === 'vivo' && coger(e, i, a, mapas);
  if (a.t === 'soltar') {
    if (j.estado !== 'vivo') return false; const o = objeto(e, j.lleva); if (!o) return false; if (!a.tirar || o.gordo) return soltar(e, i, a, mapas);
    o.tira = 1; delete o.tira; return undefined;
  }
  if (a.t === 'rescatar') {
    const o = e.jugadores[a.i]; if (a.i === i || !o || o.estado !== 'capullo' || j.estado !== 'vivo' || o.lugar !== j.lugar || dist(j, o) > ALC) return false;
    const x = efiJ(e, i), qu = j.postura === 'agachado'; x.hold = { k: 'r', p: 0, t: e.t }; if (e.t - (x.tr ?? -9) > 1) { x.tr = e.t; ruido(e, mapas, j.lugar, j.x, j.z, qu ? 3 : 7, i); } if (o.hasta) o.hasta = Math.max(o.hasta, red(e.t + 1.5));
    C.resc[a.i] = red((C.resc[a.i] || 0) + lim(a.dt || 0.05, 0, 0.25) * (qu ? 0.6 : 1), 1000); if (C.resc[a.i] >= RESCATE) { delete C.resc[a.i]; Object.assign(o, { estado: 'vivo', hasta: 0, postura: 'agachado', aire: 100 }); e.cuenta.rescates = (e.cuenta.rescates || 0) + 1; suceso(e, 'rescate', { i: a.i, por: i }); } return true;
  }
  // Fuera: no se mira, se elige una voz guardada y desde dónde suena. Lo oye todo el mundo que esté cerca, y el bicho también
  if (a.t === 'fantasma') {
    if (j.estado !== 'perdido' || !Number.isFinite(a.x) || !Number.isFinite(a.z) || !e.jugadores[a.de] || !salaEn(mapas[AQUI], a.x, a.z) || e.t - (C.dijo?.[i] ?? -99) < FANTASMA) return false; (C.dijo ||= {})[i] = red(e.t, 10);
    suceso(e, 'llamada', { lugar: AQUI, x: a.x, z: a.z, de: a.de, cuando: Number.isFinite(a.cuando) ? a.cuando : undefined, por: i }); ruido(e, mapas, AQUI, a.x, a.z, 12, 'fantasma', { calla: true }); return true;
  }
  if (a.t === 'toc') { if (j.estado !== 'capullo' || e.t - (e.r.toc?.[i] ?? -99) < 6) return false; (e.r.toc ||= {})[i] = red(e.t, 10); suceso(e, 'toc', { i, lugar: j.lugar, x: j.x, z: j.z }); ruido(e, mapas, j.lugar, j.x, j.z, 9, i, { calla: true }); return true; }
  if (a.t === 'usar' && enPie(j)) {
    const c = mapas[j.lugar].cosas.find((q) => q.id === a.id); if (!c || dist(c, j) > ALC) return false; if (QUITA.has(c.tipo)) return false;
    if (c.tipo === 'subida') { if (e.sub.tapa) { if (e.t - (e.r.tllama ?? -9) < 1.5) return false; e.r.tllama = red(e.t); suceso(e, 'llamatapa', { lugar: 'sub', x: cosaTipo(mapas, 'sub', 'pozo').x, z: cosaTipo(mapas, 'sub', 'pozo').z }); suceso(e, 'toc', { i, lugar: j.lugar, x: c.x, z: c.z }); ruido(e, mapas, j.lugar, c.x, c.z, 9, i, { calla: true }); return true; } if (j.lleva) entrega(e, i, mapas); return undefined; }
    if (c.tipo === 'timon') { if (!e.sub.tapa || C.motor) return false; const x = efiJ(e, i); if (!x.hold || x.hold.k !== 'zarpa' || e.t - x.hold.t > 0.5) x.hold = { k: 'zarpa', p: 0, t: e.t }; j.usando = c.id; x.hold.p += lim(a.dt || 0.05, 0, 0.25); x.hold.t = e.t; if (x.hold.p >= 2) { x.hold = null; j.usando = null; C.motor = red(e.t); C.tg = 0; suceso(e, 'motor'); } return true; }
  }
  return undefined;
}
export function queHaceC(e, i, q, mapas) {
  const j = e.jugadores[i], C = e.carmela, h = (texto, accion, mantener = 0, puede = true) => ({ texto, mantener, accion, puede });
  if (j.estado === 'perdido') return null; if (j.estado === 'capullo') return h(e.t - (e.r.toc?.[i] ?? -99) >= 6 ? 'Golpear, para que te encuentren' : 'Has golpeado. Otra vez en un momento', { t: 'toc' }, 0, e.t - (e.r.toc?.[i] ?? -99) >= 6);
  if (j.estado !== 'vivo') return undefined; if (typeof q === 'string') q = { tipo: 'cosa', id: q }; if (!q) return undefined;
  if (q.tipo === 'objeto') {
    const o = objeto(e, q.id); if (!o || o.puesto || o.lugar !== j.lugar || dist(j, o) > ALC + 0.2) return null; const n = nombreDe(o);
    if (o.de === i || o.de2 === i || o.de2 != null) return null; if (o.de != null) return o.gordo ? h(`Coger del otro lado (${o.valor})`, { t: 'coger', id: o.id }, 0, !j.lleva) : null;
    return h(o.gordo ? `Agarrar ${n} (${o.valor}): solo, a rastras` : `Coger ${n} (${o.valor})`, { t: 'coger', id: o.id }, 0, !j.lleva);
  }
  if (q.tipo === 'jugador') { const o = e.jugadores[q.id]; return o?.estado === 'capullo' && o.lugar === j.lugar && dist(j, o) < ALC ? { ...h(j.postura === 'agachado' ? 'Sacarlo sin ruido' : 'Sacarlo (se oye)', { t: 'rescatar', i: q.id }, red(Math.max(0.05, (RESCATE - (C.resc[q.id] || 0)) / (j.postura === 'agachado' ? 0.6 : 1)))), hecho: red((C.resc[q.id] || 0) / RESCATE) } : null; }
  if (q.tipo === 'cosa') {
    const c = prep(mapas[j.lugar]).cosas[q.id]; if (!c || dist(c, j) > ALC) return null; const u = { t: 'usar', id: c.id }; if (QUITA.has(c.tipo)) return null;
    if (c.tipo === 'subida') { const o = objeto(e, j.lleva); return e.sub.tapa ? h('Cerrada. Golpear para que abran', u) : h(o ? `Subir con ${nombreDe(o)} (${o.valor})` : 'Subir al barco', u); }
    if (c.tipo === 'pozo') return h(e.sub.tapa ? 'Tapa cerrada: la palanca está en la pared' : 'Bajar al Carmela', u, 0, !e.sub.tapa);
    if (c.tipo === 'mapa') return j.usando === c.id ? h('Levantarte', { t: 'salir' }) : undefined;
    if (c.tipo === 'timon') return C.motor ? null : !e.sub.tapa ? h('Antes de zarpar, cerrad la tapa', null, 0, false) : h(quedan(e) ? `Zarpar y dejar ${quedan(e) > 1 ? `a ${quedan(e)}` : 'a uno'} abajo` : e.valor >= META ? 'Zarpar' : `Zarpar sin el encargo (${e.valor} de ${META})`, u, 2);
  }
  return undefined;
}
const quedan = (e) => e.jugadores.filter((j) => !j.fuera && j.lugar !== 'sub').length;
export function objetivoC(e) { const C = e.carmela, id = C.motor ? 'aguanta' : e.valor >= META ? (e.sub.tapa ? 'cierra' : 'vuelve') : C.t0 == null ? 'baja' : 'saca'; return { id, hecho: e.valor, total: META }; }
export function textoC(e) {
  return { baja: `El encargo: sacad ${META} en cosas de valor. Se baja por el pozo`, saca: '', vuelve: 'Encargo cumplido. Podéis iros. Lo que saquéis ahora vale el doble', cierra: 'Al timón: a zarpar', aguanta: 'Arrancando. No abráis la tapa' }[e.objetivo?.id] || '';
}

// ================= quien juega solo, para probar =================
export function botC(e, i, mapas, m, nivel) {
  const j = e.jugadores[i], o = { mov: { x: 0, z: 0 }, corre: false, agacha: false, acciones: [], voz: 0, apunta: null, tarea: '' }, C = e.carmela, c = e.eco; if (!j || j.fuera || nivel === 'quieto') return o;
  if (j.estado === 'capullo') { if (e.t - (m.toc ?? -9) > 7) { m.toc = e.t; o.acciones.push({ t: 'toc' }); } return o; } if (j.estado === 'escondido') { o.acciones.push({ t: 'salir' }); return o; } if (j.estado !== 'vivo') return o;
  const mapa = mapas[j.lugar], pu = e.puertas[j.lugar], usa = (tipo, r = 1.2) => { const q = cosaTipo(mapas, j.lugar, tipo); if (dist(j, q) < r) { o.apunta = Math.atan2(q.z - j.z, q.x - j.x); return q; } hacia(q); return null; };
  function hacia(p) { const k = `${j.lugar}${p.x},${p.z}`; if (m.k !== k || e.t > (m.cad || 0)) { m.k = k; m.cad = e.t + 1; const f = sitioLibre(mapa, pu, p.x, p.z, 0.28, 1.5) || p, R = ruta(mapas, j.lugar, pu, j, f, { cerradas: 2 }); m.r = R?.puntos || null; m.n = 1; } if (!m.r) return; while (m.n < m.r.length - 1 && dist(j, m.r[m.n]) < 0.25) m.n++; const q = m.r[Math.min(m.n, m.r.length - 1)]; if (dist(j, q) > 0.12) o.mov = { x: q.x - j.x, z: q.z - j.z };
    for (const d of Object.values(prep(mapa).puertas)) if (d.tipo === 'estanca' && cerrada(pu, d.id) && dist(d, j) < 1.1 && e.t - (m.pu ?? -9) > 1) { m.pu = e.t; o.acciones.push({ t: 'puerta', id: d.id }); } }
  const lleva = objeto(e, j.lleva), fin = e.valor >= (nivel === 'nuevo' ? META : META + 100) || e.t - (C.t0 ?? e.t) > 720, caido = e.jugadores.findIndex((q) => !q.fuera && q.estado === 'capullo'), abordo = i === e.jugadores.length - 1 && e.jugadores.length > 2;
  if (j.lugar === 'sub') {
    const todos = e.jugadores.every((q) => q.fuera || q.estado === 'perdido' || q.lugar === 'sub');
    if (C.motor) return o; if (fin && (todos || e.t - (C.t0 || 0) > 800)) { if (!e.sub.tapa) { const q = i === 0 || abordo ? usa('tapa') : null; if (q) o.acciones.push({ t: 'usar', id: q.id, dt: 0.05 }); } else if (i === 0 || abordo) { const q = usa('timon'); if (q) o.acciones.push({ t: 'usar', id: q.id, dt: 0.05 }); } return o; }
    if (fin && caido < 0) return o; if (abordo && caido < 0) return o; const q = usa('pozo'); if (q && !e.sub.tapa) o.acciones.push({ t: 'usar', id: q.id }); return o;
  }
  const d = c.lugar === AQUI ? dist(c, j) : 99, sabe = nivel !== 'nuevo';
  if (d < 9 && c.estado === 'escucha' && sabe) { const u = e.r.eco.u; if (u && dist(u, j) < 2.5) { const l = Math.hypot(u.x - c.x, u.z - c.z) || 1; o.mov = { x: -(u.z - c.z) / l * (i % 2 ? 1 : -1), z: (u.x - c.x) / l * (i % 2 ? 1 : -1) }; o.agacha = dist(c, j) > 2.5; o.corre = !o.agacha; } return o; }
  const huye = c.estado === 'aturdido'; o.agacha = sabe && d < 6 && !huye; o.corre = huye && d < 6 && (lleva?.peso || 0) < 0.6; if (sabe && d < (huye ? 2 : 3)) { o.mov = { x: j.x - c.x, z: j.z - c.z }; return o; }
  if (caido >= 0 && !lleva && !['coge', 'arrastra'].includes(c.estado)) { const q = e.jugadores[caido]; if (dist(j, q) < 1.3) o.acciones.push({ t: 'rescatar', i: caido, dt: 0.05 }); else hacia(q); return o; }
  if (lleva && lleva.de2 === i) { const q = e.jugadores[lleva.de]; if (q && dist(j, q) > 1.2) o.mov = { x: q.x - j.x, z: q.z - j.z }; return o; }
  if (lleva || fin) { const q = usa('subida'); if (q) o.acciones.push({ t: 'usar', id: q.id }); return o; }
  const ayuda = e.objetos.find((q) => q.gordo && q.de != null && q.de2 == null && dist(q, j) < 8), libre = e.objetos.filter((q) => q.lugar === AQUI && q.de == null && !e.jugadores.some((p, k) => k < i && p.lugar === AQUI && !p.lleva && dist(p, q) < dist(j, q))).sort((a, b) => dist(a, j) - a.valor / 25 - dist(b, j) + b.valor / 25)[0], meta = ayuda || libre || null;
  // una persona no va derecha a las cosas: mira, duda y habla
  if (e.t > (m.habla ?? 6)) { m.habla = e.t + (sabe ? 9 : 6) + (i * 1.7) % 4; m.hablo = e.t; } if (e.t - (m.hablo ?? -9) < 1.2 && !(sabe && d < 7)) o.voz = sabe ? 0.3 : 0.5;
  if (meta && m.meta !== meta.id) { m.meta = meta.id; m.piensa = e.t + (sabe ? 5 : 11) + (e.jugadores.length * 1.3 + i * 2.1) % 4; } if (meta && e.t < m.piensa && !huye) { m.vaga ||= {}; const l = mapa.salas; if (e.t > (m.vaga.t || 0)) { m.vagan = (m.vagan || i) + 1; const q = l[(m.vagan * 3 + i) % l.length]; m.vaga = { t: e.t + 5, x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2 }; } hacia(m.vaga); return o; }
  if (!meta) { const q = usa('subida'); if (q) o.acciones.push({ t: 'usar', id: q.id }); return o; } if (dist(meta, j) < 1.3) o.acciones.push({ t: 'coger', id: meta.id }); else hacia(meta); return o;
}

// Nadie lo atraviesa: ni él se mete en tu cara ni tú en él. Lo usan las reglas y el cuerpo del cliente
export const HUECO = 0.72;
export function aparta(e, mapas, lugar, i, p) {
  const c = e.eco; if (!e.carmela || c.lugar !== lugar || c.presa === i || c.estado === 'caza') return p; const d = Math.hypot(p.x - c.x, p.z - c.z); if (d >= HUECO) return p;
  const a = d > 0.01 ? Math.atan2(p.z - c.z, p.x - c.x) : c.rot; return mover(mapas, lugar, e.puertas[lugar], p, { x: c.x + Math.cos(a) * HUECO, z: c.z + Math.sin(a) * HUECO });
}
