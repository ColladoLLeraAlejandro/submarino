// El Eco. Es ciego: todo lo que sabe le entra por oir(). Nada de lo que decide mira dónde están los jugadores,
// salvo para tocarlos cuando ya los tiene encima.
import { ruta, sitioLibre, aGatas, cerrada, inundar, ve, salaEn, R_ECO, prep } from './mapa.js';
import { buscaEscondite, llegaEscondite, abreEscondite } from './vuelta.js';
import { gramola, espejo } from './perla.js';
import { oye } from './carmela.js';
import { gente, ayu, pres, apunta, ocupa, esNoche, lim, red, dist, giro, azar, entre, elige, suceso, efi, aj, tiene, enPie, dejar, navegando, cosaTipo, paso2, VEL_ECO, OYE, TIEMPO } from './comun.js';

export const crearEco = () => ({ lugar: 'fuera', x: 0, z: 0, rot: 0, estado: 'lejos', abierto: 0, presa: null, meta: null, u: 0.1 });
export function cambia(e, estado) { const c = e.eco; if (estado !== 'escucha') delete e.r.eco.roce; if (c.estado === estado) return; const antes = c.estado; c.estado = estado; e.r.eco.t0 = e.t; suceso(e, 'eco', { estado, antes }); }

// Cuánto tapa el ruido fijo en un punto (0..1)
export function tapa(e, mapas, lugar, x, z) {
  const m = mapas[lugar], s = m && salaEn(m, x, z); if (!m) return 0; let v = 0;
  if (lugar === 'sub') {
    if (s) v = (s.ruido || 0) * (s.id === 'maquinas' ? lim(e.sub.energia.motor, 0, 1) : 1);
    if (e.sub.tocadiscos) { const c = cosaTipo(mapas, 'sub', 'tocadiscos'); if (c && dist(c, { x, z }) < 5) v = 1; }
    if (e.sub.energia.bomba) { const c = cosaTipo(mapas, 'sub', 'bomba'); if (c && dist(c, { x, z }) < 5) v = 1; }
  } else {
    if (s) v = s.ruido || 0;
    if (e.r.gen && lugar === e.parada) { const c = cosaTipo(mapas, lugar, 'generador'); if (c && dist(c, { x, z }) < 6) v = 1; }
  }
  return Math.max(v, gramola(e, lugar, x, z, mapas));
}
// En los sitios de en medio, con uno o dos, algo más torpe
const hondo = (e, lugar) => !!e.noche && gente(e) < 3 && (lugar === 'perla' || lugar === 'grieta');
// Un ruido cualquiera. o.calla: sin suceso (pasos y voces, que cada módulo saca del estado)
export function ruido(e, mapas, lugar, x, z, m, de, o = {}) {
  if (e.carmela) return oye(e, mapas, lugar, x, z, m, de, o);
  if (!o.calla) suceso(e, 'ruido', { lugar, x, z, m, de });
  const tras = !!e.r.eco.tras && e.t < e.r.eco.tras.fin && de === e.r.eco.tras.i; if (tras && m < 3) return false;   // recién rozado, apartarse agachado no delata
  const alto = tras && m >= 3;
  m *= ayu(e, 'oye') * (1 + 0.15 * pres(e)) * (hondo(e, lugar) ? 0.85 : 1);
  const c = e.eco, r = e.r.eco;
  if (c.lugar === 'fuera') {
    if (lugar === 'sub' && navegando(e)) e.r.atn = Math.min(120, e.r.atn + m * (o.calla ? 0.05 : 0.45) * aj(e, 'atencion') * (e.noche && e.tramo < 3 && gente(e) > 4 ? 0.5 : 1));
    else if (lugar === e.parada && m >= 8 && e.t - (r.tb || 0) > 1.2) { r.tb = e.t; r.burro = (r.burro || 0) + (o.calla ? 0.6 : 1); }
    return false;
  }
  if (c.lugar !== lugar || ['coge', 'arrastra', 'aturdido', 'huye'].includes(c.estado) || m <= 0) return false;
  if (r.roce && e.t - r.roce.t < ROCE.gracia) return false;   // el sobresalto no cuenta
  const d = dist(c, { x, z }), f = 1 - 0.5 * Math.max(tapa(e, mapas, lugar, c.x, c.z), tapa(e, mapas, lugar, x, z));
  if (d > m * f) return false;
  // Ha oído algo
  const nuevo = e.t - (r.tu ?? -99) >= aj(e, 'sep') * ayu(e, 'sep') * (1 - 0.25 * (e.r.hol || 0));
  if (e.t - (r.tu ?? -99) > 8) r.n = 0;
  // En la noche, tres ruidos solo lo convencen si salen del mismo sitio: seis repartidos no suman entre ellos
  if (e.noche && nuevo && r.u && dist(r.u, { x, z }) > 6 + 3 * pres(e)) r.n = 0;
  const antes = r.u; r.u = { x: red(x), z: red(z) }; r.tOye = e.t;
  if (nuevo) { r.n = (r.n || 0) + 1; r.tu = e.t; }
  const cerca = d < 2.5; r.busca = null; r.hus = null;
  // ¿hacia dónde va lo que oye? Solo con los dos últimos ruidos
  let ax = 0, az = 0; if (antes && nuevo) { const l = dist(antes, r.u); if (l > 0.8 && l < 9) { ax = (r.u.x - antes.x) / l; az = (r.u.z - antes.z) / l; } r.dir = { x: ax, z: az }; }
  // Recién saciado viene a mirar, pero no se lanza, salvo a un estruendo
  const harto = e.noche && e.t < (r.calma || 0) && m < 15 && c.estado !== 'caza' && !alto;
  if (c.estado === 'caza' || (!harto && (cerca || r.n >= 3))) {
    if (c.estado !== 'caza' && c.estado !== 'golpea') { cambia(e, 'caza'); r.t0caza = e.t; } else if (c.estado === 'golpea' && r.luego !== 'caza') r.luego = 'caza';
    // cortar el paso: si va lejos y oye hacia dónde corre, apunta por delante
    let p = r.u; if (r.dir && d > 4) { const k = Math.min(3, d * 0.35), q = sitioLibre(mapas[lugar], null, x + r.dir.x * k, z + r.dir.z * k, R_ECO, 0.6); if (q && ve(mapas[lugar], e.puertas[lugar], r.u, q)) p = q; }
    c.meta = { x: red(p.x), z: red(p.z) };
  } else if (c.estado !== 'golpea') { cambia(e, 'acecha'); c.meta = { ...r.u }; }
  else if (nuevo) { c.meta = { ...r.u }; cambia(e, 'acecha'); }
  // Cebo: un ruido junto al agujero, con la tapa abierta
  if (lugar === 'sub' && e.r.abordaje === 'dentro' && !e.sub.tapa) { const q = mapas.sub.entradas[0]; r.cebo = !!q && dist(q, r.u) < 3.4; if (r.cebo) c.meta = borde(mapas, q); }
  return true;
}
const borde = (mapas, q) => sitioLibre(mapas.sub, null, q.x, q.z, R_ECO, 2.4) || q;

export function entraEco(e, mapas, lugar, entrada) {
  const c = e.eco, q = sitioLibre(mapas[lugar], null, entrada.x, entrada.z, R_ECO, 2.4) || entrada;
  Object.assign(c, { lugar, x: q.x, z: q.z, presa: null, meta: null, abierto: 0 }); e.r.eco = { t0: e.t, burro: 0, n: 0, tEntra: e.t }; efi(e).eco = {};
  cambia(e, 'ronda');
}
export function saleEco(e) { Object.assign(e.eco, { lugar: 'fuera', presa: null, meta: null, u: red(azar(e)) }); efi(e).eco = {}; cambia(e, 'lejos'); }

// ¿La recta de a hacia b pasa por el hueco de esta puerta? (con el siguiente punto lejos, si no, empujaría sin verla)
function cruza(a, b, s) { const X = s.eje === 'x', den = X ? b.x - a.x : b.z - a.z, t = den ? ((X ? s.x - a.x : s.z - a.z)) / den : -1; return t > 0 && t < 1 && Math.abs(X ? a.z + (b.z - a.z) * t - s.z : a.x + (b.x - a.x) * t - s.x) < 0.8; }
// Camina hacia un punto con inercia. Devuelve 'llega' | 'puerta' | null
export function anda(e, mapas, p, vel, dt, cerradas) {
  const c = e.eco, x = efi(e).eco, est = e.puertas[c.lugar], clave = `${c.lugar}${p.x.toFixed(1)},${p.z.toFixed(1)},${cerradas}`;
  if (x.clave !== clave || e.t > (x.cad || 0)) { const R = ruta(mapas, c.lugar, est, c, p, { radio: R_ECO, cerradas, gatas: 3 }); x.clave = clave; x.cad = e.t + 1.5; x.r = R ? R.puntos : null; x.k = 1; }
  if (!x.r) return 'nada';
  while (x.k < x.r.length - 1 && dist(c, x.r[x.k]) < 0.25) x.k++;
  const q = x.r[Math.min(x.k, x.r.length - 1)], d = dist(c, q);
  if (x.k >= x.r.length - 1 && d < 0.3) { x.v = 0; return 'llega'; }
  const a = Math.atan2(q.z - c.z, q.x - c.x), dg = giro(a - c.rot); c.rot = giro(c.rot + lim(dg, -5 * dt, 5 * dt));
  const gat = aGatas(mapas[c.lugar], c.x, c.z), tope = Math.min(vel, gat ? VEL_ECO.gatas : 99) * (Math.abs(dg) > 1.2 ? 0.45 : 1);
  x.v = Math.min(tope, (x.v || 0) + 5 * dt);
  // puerta cerrada en el camino, a un paso
  for (const s of Object.values(prep(mapas[c.lugar]).puertas)) if (s.tipo === 'estanca' && cerrada(est, s.id) && Math.hypot(s.x - c.x, s.z - c.z) < 0.95 && ((s.eje === 'x' ? (q.x - s.x) * (s.x - c.x) : (q.z - s.z) * (s.z - c.z)) >= -0.02) && (Math.hypot(s.x - q.x, s.z - q.z) < 3 || cruza(c, q, s))) { x.puerta = s.id; x.v = 0; return 'puerta'; }
  if (x.suelta) { if (x.suelta !== `${q.x},${q.z}` || d < 0.1) x.suelta = null; else { const l = Math.min(d, x.v * dt); c.x += ((q.x - c.x) / d) * l; c.z += ((q.z - c.z) / d) * l; return null; } }   // encajado: va recto al siguiente punto de la ruta, que ya se sabe libre
  const L = Math.min(d, x.v * dt), n = paso2(mapas, c.lugar, est, c, { x: c.x + ((q.x - c.x) / d) * L, z: c.z + ((q.z - c.z) / d) * L }, R_ECO);
  if (Math.hypot(n.x - c.x, n.z - c.z) < L * 0.2) { x.atasco = (x.atasco || 0) + dt; if (x.atasco > 0.6) { x.cad = 0; x.atasco = 0; const s = sitioLibre(mapas[c.lugar], est, q.x, q.z, R_ECO, 0.5); if (s && dist(s, c) < 0.6) { c.x = s.x; c.z = s.z; } else x.suelta = `${q.x},${q.z}`; } } else x.atasco = 0;
  c.x = n.x; c.z = n.z; return null;
}
// Sitios por los que ronda: centros de sala, escondites y entradas
export function sitios(mapa) {
  const p = prep(mapa); if (p.ronda) return p.ronda; const l = [];
  const mete = (x, z) => { const q = sitioLibre(mapa, null, x, z, R_ECO, 1.6); if (q && !l.some((o) => dist(o, q) < 1.5)) l.push(q); };
  for (const s of mapa.salas) if (s.alto >= 1.2) { mete((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2); if (s.x1 - s.x0 > 7) { mete(s.x0 + 1.5, (s.z0 + s.z1) / 2); mete(s.x1 - 1.5, (s.z0 + s.z1) / 2); } }
  for (const s of [...mapa.escondites, ...mapa.entradas]) mete(s.x, s.z);
  return (p.ronda = l);
}
// Próximo punto de ronda. El director solo dice «hacia la zona de la gente» o «lejos de ella» (e.r.aprieta), nunca un sitio exacto.
function siguienteRonda(e, mapas) {
  if (e.eco.lugar === 'grieta') return nidoDe(mapas, 'grieta');   // quieto en el centro
  const c = e.eco, r = e.r.eco, l = sitios(mapas[c.lugar]), v = r.vistos || (r.vistos = []);
  const gente = e.jugadores.filter((j) => enPie(j) && j.lugar === c.lugar); let mejor = null, nota = -Infinity; let solos = gente; if (gente.length > 3) { const s = (j) => Math.min(...gente.map((o) => (o === j ? 99 : dist(o, j)))); const m = Math.max(...gente.map(s)); solos = m > 6 ? gente.filter((j) => s(j) === m) : gente; }   // con muchos, la zona de quien va solo
  // Con el corazón ya a bordo no se planta en la salida para siempre: pasado un minuto, la mitad del tiempo ronda lejos. Hay que aprovechar cuando se aparta
  const deja = e.noche && e.r.despierto && e.r.tfin && e.t - e.r.tfin > 60 && (e.t - e.r.tfin) % 60 < 30;
  const k = deja || e.t < (r.calma || 0) ? -1.3 : e.r.aprieta - ayu(e, 'lejos');
  const D = inundar(mapas[c.lugar], [c], R_ECO);
  l.forEach((p, i) => {
    if (v.includes(i)) return; const d = D.en(p.x, p.z); if (d < 1.5 || d === Infinity) return; let n = azar(e) * 9 - d * 0.35;
    if (gente.length) { const g = Math.min(...solos.map((j) => dist(j, p))); n += -k * Math.abs(g - (k > 0 ? 5 : 0)) * 0.7; }
    if (n > nota) { nota = n; mejor = i; }
  });
  if (mejor == null) { r.vistos = []; return l[Math.floor(azar(e) * l.length)]; }
  v.push(mejor); if (v.length > Math.min(4, l.length - 2)) v.shift(); return l[mejor];
}
function puedeCoger(e, mapas, j, lejos) { const c = e.eco, r = e.r.eco; return !(r.libra != null && e.jugadores[r.libra] === j && e.t < r.tlibra) && !j.fuera && j.lugar === c.lugar && j.estado === 'vivo' && dist(j, c) < lejos && ve(mapas[c.lugar], e.puertas[c.lugar], c, j); }
export function agarra(e, i) {
  const j = e.jugadores[i], c = e.eco; if (j.lleva) { const o = dejar(e, i, j.x, j.z); suceso(e, 'suelta', { i, obj: o?.id, fuerte: false }); }
  j.estado = 'cogido'; j.usando = null; j.escondite = null; j.anda = false; j.voz = 0; c.presa = i; c.meta = null; e.cuenta.cogidas = (e.cuenta.cogidas || 0) + 1;
  apunta(e, i, 'cogidas'); cambia(e, 'coge'); suceso(e, 'cogido', { i });
}
// El roce (solo en la noche): la primera vez choca contigo y se queda escuchando, cara con cara. Quieto y callado, se va; si te mueves o hablas, te coge.
// Un ruido de otro se lo lleva. A quien ya ha rozado hace poco, lo coge sin más
export const ROCE = { gracia: 1, dura: 3.2, olvida: 40, calma: 14, tras: 5 };   // tras: lo que dura la salida, con él aún al lado
function toca(e, i) {
  if (!e.noche) return agarra(e, i); const r = e.r.eco, z = (e.r.roz ||= {}), hace = e.t - (z[i] ?? -999); if (hace < ROCE.gracia) return;
  if (hace < ROCE.olvida * (1 + pres(e) * (gente(e) > 3 ? 0.3 : 1))) return agarra(e, i);
  z[i] = red(e.t, 10); r.roce = { i, t: red(e.t, 10) }; r.n = 0; r.busca = null; r.hus = null; e.eco.meta = null; efi(e).eco.v = 0; e.eco.rot = Math.atan2(e.jugadores[i].z - e.eco.z, e.jugadores[i].x - e.eco.x); apunta(e, i, 'roces'); cambia(e, 'escucha'); r.t0 = e.t; suceso(e, 'rozado', { i });
}
// Acabado el roce, echa a andar hacia el lado contrario del rozado: si no, a menudo se iba detrás de quien se aparta
function alOtroLado(e, mapas, j) { const c = e.eco, l = sitios(mapas[c.lugar]).filter((p) => dist(p, c) > 2 && (p.x - c.x) * (j.x - c.x) + (p.z - c.z) * (j.z - c.z) < 0).sort((a, b) => dist(b, j) - dist(a, j))[0]; return l && c.lugar !== 'grieta' ? { x: l.x, z: l.z } : null; }
export function nidoDe(mapas, lugar) { const n = mapas[lugar].nido; return sitioLibre(mapas[lugar], null, n.x, n.z, R_ECO, 1.5) || n; }
export function suelta(e) { const c = e.eco; if (c.presa != null) { const j = e.jugadores[c.presa]; if (j && j.estado === 'cogido') j.estado = 'vivo'; c.presa = null; } }

export function pasoEco(e, dt, mapas) {
  const c = e.eco, r = e.r.eco; if (c.lugar === 'fuera' || c.lugar == null) { c.abierto = 0; return; }
  if (!espejo(e)) { efi(e).eco.v = 0; r.t0 += dt; c.abierto = lim(c.abierto + dt, 0, 0.5); return; }
  const T = e.t - r.t0, est = e.puertas[c.lugar]; let abre = 0;
  if (e.modo === 'aprender' && c.estado === 'caza' && T > 6) { cambia(e, 'ronda'); r.calma = e.t + 20; }
  switch (c.estado) {
    case 'ronda': {
      if (!c.meta) c.meta = siguienteRonda(e, mapas);
      const q = anda(e, mapas, c.meta, VEL_ECO.ronda * aj(e, 'ronda') * ayu(e, 'anda') * (e.r.despierto && gente(e) > 1 ? 1.25 : 1), dt, 0);
      if (q === 'nada') { const w = anda(e, mapas, c.meta, VEL_ECO.ronda, dt, 6); if (w === 'puerta') { r.luego = 'ronda'; cambia(e, 'golpea'); } else if (w === 'nada') c.meta = null; }
      else if (q === 'llega') { c.meta = null; if (c.lugar === 'grieta' || azar(e) < 0.6) cambia(e, 'escucha'); }
      break;
    }
    case 'escucha':
      abre = 1; if (r.hus?.t) { abreEscondite(e, mapas, agarra); if (c.estado !== 'escucha') return; break; }
      if (r.roce) { const j = e.jugadores[r.roce.i]; if (T > ROCE.gracia && j.anda && j.lugar === c.lugar && enPie(j) && dist(j, c) < 4) { r.u = { x: red(j.x), z: red(j.z) }; r.tOye = r.t0caza = e.t; r.calma = 0; r.sigue = { i: r.roce.i, fin: red(e.t + 2.5, 10) }; c.meta = { ...r.u }; cambia(e, 'caza'); break; }   // pasado el sobresalto, moverse delata aunque sea agachado
        if (T > ROCE.dura) { r.tras = { i: r.roce.i, fin: red(e.t + ROCE.tras, 10), x: j.x, z: j.z }; delete r.roce; r.calma = Math.max(r.calma || 0, e.t + ROCE.calma * (1 - 0.6 * pres(e))); r.n = 0; c.meta = alOtroLado(e, mapas, j); cambia(e, 'ronda'); } break; }
      if (T > TIEMPO.escucha) {
        if (e.noche?.vuelta && buscaEscondite(e, mapas)) break;
        if (r.busca && r.busca.length) { c.meta = r.busca.shift(); cambia(e, 'acecha'); r.buscando = true; } else { r.busca = null; r.buscando = false; r.n = 0; c.meta = null; cambia(e, 'ronda'); }
      } break;
    case 'acecha': {
      if (!c.meta) { cambia(e, 'escucha'); break; }
      const q = anda(e, mapas, c.meta, VEL_ECO.acecha * ayu(e, 'anda') * (hondo(e, c.lugar) ? 0.85 : 1), dt, 8);
      if (q === 'puerta') { if (r.n >= 2 && !r.buscando) { r.luego = 'acecha'; cambia(e, 'golpea'); } else { c.meta = null; r.busca = null; cambia(e, 'escucha'); } } // escucha pegado a la puerta
      else if (q === 'llega' && r.hus) { c.meta = null; r.hus.t = e.t; cambia(e, 'escucha'); llegaEscondite(e, mapas); }
      else if (q === 'llega' || q === 'nada') { c.meta = null; r.hus = null; if (r.cebo && alPozo(e, mapas)) break; cambia(e, 'escucha'); }
      break;
    }
    case 'caza': {
      if (r.sigue) { const j = e.jugadores[r.sigue.i]; if (e.t > r.sigue.fin || !enPie(j) || j.lugar !== c.lugar || dist(j, c) > 4) delete r.sigue; else if (j.anda) { r.u = { x: red(j.x), z: red(j.z) }; c.meta = { ...r.u }; } }   // lo tenía delante: no lo pierde por ir agachado
      const q = c.meta ? anda(e, mapas, c.meta, VEL_ECO.caza * ayu(e, 'caza'), dt, 5) : 'llega';
      if (q === 'puerta') { r.luego = 'caza'; cambia(e, 'golpea'); break; }
      if (q === 'llega' || q === 'nada') {
        if (r.cebo && alPozo(e, mapas)) break;
        // lo ha perdido: escucha y luego mira en dos o tres sitios de alrededor
        const u = r.u || c, l = sitios(mapas[c.lugar]).filter((p) => dist(p, u) < 8 && dist(p, c) > 1.5).sort((a, b) => dist(a, u) - dist(b, u)).slice(0, 4);
        r.busca = []; for (let k = 0; k < (gente(e) < 3 ? 1 : 2) && l.length; k++) r.busca.push(l.splice(Math.floor(azar(e) * l.length), 1)[0]);
        r.n = 0; c.meta = null; cambia(e, 'escucha'); break;
      }
      break;
    }
    case 'golpea': {
      const id = efi(e).eco.puerta, p = id && est[id]; if (!p || p.abierta || p.rota) { cambia(e, r.luego || 'ronda'); break; }
      const s = TIEMPO.golpeaPuerta * (c.lugar === 'sub' && tiene(e, 'cerrojos') ? 3 : 1); p.golpe = Math.min(1, p.golpe + dt / s);
      if (e.t - (r.tg || 0) > 1.15) { r.tg = e.t; suceso(e, 'golpepuerta', { lugar: c.lugar, id }); }
      if (r.luego !== 'caza' && T > 2.5 && r.luego !== 'ronda' && e.t - (r.tOye || 0) > 3) { c.meta = null; cambia(e, 'escucha'); break; }   // no estaba seguro: lo deja
      if (p.golpe >= 1) { p.rota = true; p.abierta = true; suceso(e, 'cede', { lugar: c.lugar, id }); efi(e).eco.cad = 0; cambia(e, r.luego || 'ronda'); if (!c.meta) c.meta = r.u; }
      break;
    }
    case 'coge': { const j = e.jugadores[c.presa]; if (j) c.rot = Math.atan2(j.z - c.z, j.x - c.x); if (T > 1.5) { c.meta = nidoDe(mapas, c.lugar); cambia(e, 'arrastra'); } break; }
    case 'arrastra': {
      const j = e.jugadores[c.presa]; if (!j) { cambia(e, 'ronda'); break; }
      const q = anda(e, mapas, c.meta || (c.meta = nidoDe(mapas, c.lugar)), VEL_ECO.arrastra, dt, 0.5);
      if (q === 'puerta') { const id = efi(e).eco.puerta; est[id].abierta = true; suceso(e, 'puerta', { lugar: c.lugar, id, abierta: true, fuerte: true }); efi(e).eco.cad = 0; }
      j.x = red(c.x - Math.cos(c.rot) * 0.5); j.z = red(c.z - Math.sin(c.rot) * 0.5);
      if (q === 'llega' || q === 'nada' || T > (e.noche ? 14 : 40)) {
        const s = sitioLibre(mapas[c.lugar], null, c.x, c.z) || c; Object.assign(j, { x: red(s.x), z: red(s.z), estado: 'capullo', hasta: red(e.t + TIEMPO.capullo, 10) }); suceso(e, 'capullo', { i: c.presa });
        c.presa = null; c.meta = null; r.n = 0; r.u = null; r.calma = e.t + (e.noche ? [0, 48, 46, 60, 85, 100, 110][gente(e)] * (e.r.despierto && !e.r.tfin && !e.noche.ayuda ? 0.25 : 1 - 0.6 * pres(e)) + 8 * e.noche.ayuda : 25); cambia(e, 'ronda');
      }
      break;
    }
    case 'aturdido': if (r.golpe) { if (T > 2.2) { c.meta = r.golpe; r.golpe = null; cambia(e, 'caza'); } break; } if (T > 8) { r.n = 0; c.meta = null; cambia(e, 'escucha'); } break;
    case 'huye': {
      if (!c.meta) { let m = null, d = 1e9; for (const q of mapas[c.lugar].entradas) { const k = dist(q, c); if (k < d) { d = k; m = q; } } c.meta = sitioLibre(mapas[c.lugar], null, m.x, m.z, R_ECO, 2.4) || m; }
      const q = anda(e, mapas, c.meta, VEL_ECO.acecha, dt, 0.5); if (q === 'puerta') { est[efi(e).eco.puerta].abierta = true; efi(e).eco.cad = 0; } if (q === 'llega' || q === 'nada' || T > 30) { saleEco(e); return; } break;
    }
  }
  if (c.lugar === 'fuera') return;
  c.abierto = lim(c.abierto + (abre ? 1.6 : -2.5) * dt, 0, 1);
  // En la salida del roce, al que se mete contra él lo coge; al que se aparta, no
  if (r.tras) { const q = r.tras, j = e.jugadores[q.i], dx = j.x - q.x, dz = j.z - q.z, d = dist(j, c); q.x = j.x; q.z = j.z; if (e.t > q.fin) delete r.tras; else if (j.anda && puedeCoger(e, mapas, j, 0.62) && dx * (c.x - j.x) + dz * (c.z - j.z) > 0.5 * d * Math.hypot(dx, dz) && Math.hypot(dx, dz) > 0) { agarra(e, q.i); return; } }
  // Tocar: cazando, a quien tenga encima; acechando, solo a quien se mueve pegado a él. Quieto y callado, nunca.
  if (e.t > (r.calma || 0) || c.estado === 'caza') {
    if (c.estado === 'caza') {
      for (let i = 0; i < e.jugadores.length; i++) { const j = e.jugadores[i]; const reciente = r.u && dist(r.u, j) < 1.3; if ((!e.noche || j.anda || reciente) && puedeCoger(e, mapas, j, reciente ? 0.85 : 0.5)) { toca(e, i); return; } if (j.estado === 'escondido' && !j.fuera && j.lugar === c.lugar && reciente && dist(j, c) < 1.2) { toca(e, i); return; } }
    } else if (c.estado === 'acecha' || c.estado === 'ronda' || c.estado === 'escucha') for (let i = 0; i < e.jugadores.length; i++) { const j = e.jugadores[i]; if (j.anda && puedeCoger(e, mapas, j, 0.62)) { toca(e, i); return; } }
  }
}
// Se tira al agua detrás del cebo
function alPozo(e, mapas) {
  const q = mapas.sub.entradas[0]; if (!q || e.sub.tapa || dist(q, e.eco) > 3.5) { e.r.eco.cebo = false; return false; }
  cambia(e, 'huye'); suceso(e, 'ruido', { lugar: 'sub', x: q.x, z: q.z, m: 12, de: 'eco' }); saleEco(e); e.r.abordaje = 'agua'; e.r.tab = e.t + [0, 20, 16, 13, 12, 12, 12][gente(e)]; return true;
}
export { OYE };
