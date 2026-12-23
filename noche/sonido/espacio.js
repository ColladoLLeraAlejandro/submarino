// Por dónde llega el sonido: salas, puertas, paredes. Sin WebAudio (se prueba en Node). Pérdidas en dB.
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export const PERDIDA = { abierta: 1.5, cerrada: 18, rota: 3, conducto: 6, hueco: 1.5, pared: 27, metro: 0.35 };
// Cómo suena cada sala: respuesta, cuánto rebota y hasta qué agudos
export const SALAS = { puente: { w: .22 }, escucha: { w: .10 }, camarote: { w: .20 }, pasillo: { w: .34 }, pozo: { w: .52 }, maquinas: { w: .30 }, conducto: { w: .62 }, nave: { w: .42 }, madera: { w: .22 }, agua: { w: .30 } };
export function tipoSala(lugar, s) {
  if (!s) return 'agua'; if (s.aire === false) return 'agua'; if (SALAS[s.id]) return s.id; if (s.alto < 1.2) return 'conducto';
  const v = (s.x1 - s.x0) * (s.z1 - s.z0) * s.alto, l = Math.max(s.x1 - s.x0, s.z1 - s.z0) / Math.min(s.x1 - s.x0, s.z1 - s.z0);
  if (l > 3.5) return 'pasillo'; if (/dorm|enfer|cama|rancho|patron/.test(s.id)) return 'madera'; return v > 45 ? 'nave' : 'camarote';
}
export function salaDe(mapa, x, z) { let mejor = null, d = 1e9; for (const s of mapa?.salas || []) { const a = Math.max(s.x0 - x, 0, x - s.x1), b = Math.max(s.z0 - z, 0, z - s.z1), q = a * a + b * b; if (q < d) { d = q; mejor = s; if (!q) break; } } return mejor; }
export function estadoPuerta(e, lugar, p) { const s = e?.puertas?.[lugar]?.[p.id]; if (p.tipo === 'hueco') return 'hueco'; if (p.tipo === 'conducto') return 'conducto'; if (!s) return p.abierta === false ? 'cerrada' : 'abierta'; return s.rota ? 'rota' : s.abierta ? 'abierta' : 'cerrada'; }
export function crearEspacio(mapas) {
  let clave = '', arbol = null;   // desde la sala del oyente: por sala, { db, m, puertas: [de cerca del oyente a lejos] }
  function preparar(e, lugar, x, z) {
    const mapa = mapas[lugar], s = salaDe(mapa, x, z); if (!mapa || !s) { arbol = null; clave = ''; return null; }
    const k = lugar + s.id + Math.round(x * 2) + '/' + Math.round(z * 2) + mapa.puertas.map((p) => estadoPuerta(e, lugar, p)[0]).join(''); if (k === clave) return arbol; clave = k;
    const N = { [s.id]: { db: 0, m: 0, puertas: [], x, z } }, cola = [s.id], hecho = new Set();
    while (cola.length) { cola.sort((a, b) => N[a].db - N[b].db); const a = cola.shift(); if (hecho.has(a)) continue; hecho.add(a); const q = N[a];
      for (const p of mapa.puertas) { if (!p.salas.includes(a)) continue; const o = p.salas[0] === a ? p.salas[1] : p.salas[0], m = Math.hypot(p.x - q.x, p.z - q.z), db = q.db + PERDIDA[estadoPuerta(e, lugar, p)] + m * PERDIDA.metro; if (!N[o] || db < N[o].db) { N[o] = { db, m: q.m + m, puertas: [...q.puertas, p], x: p.x, z: p.z }; cola.push(o); } } }
    return (arbol = { sala: s, N, mapa });
  }
  // desde (sx, sz) hasta el oyente (x, z): { db: pérdida sin contar distancia, m: metros de camino, corte: Hz, x, z: de dónde parece venir, tipo: sala de origen }
  function camino(A, lugar, sx, sz, x, z) {
    if (!A) return { db: 0, m: Math.hypot(sx - x, sz - z), corte: 18000, x: sx, z: sz, tipo: 'agua' };
    const s = salaDe(A.mapa, sx, sz), tipo = tipoSala(lugar, s), recta = Math.hypot(sx - x, sz - z), corteDe = (db) => lim(18000 * 2 ** (-db / 4.2), 170, 18000);
    if (s.id === A.sala.id) { let tapa = 0; for (const o of A.mapa.solidos || []) if (o.alto > 1.3 && corta(o, sx, sz, x, z)) tapa = Math.max(tapa, 4); return { db: tapa, m: recta, corte: tapa ? 5200 : 18000, x: sx, z: sz, tipo, misma: true }; }
    const q = A.N[s.id], pared = PERDIDA.pared + 1.2 * Math.max(0, recta - 4);
    if (!q || pared < q.db) return { db: pared, m: recta, corte: 420, x: sx, z: sz, tipo };
    const p = q.puertas[0], ult = q.puertas.at(-1), m = q.m + Math.hypot(sx - ult.x, sz - ult.z); let px = p.x, pz = p.z, corte = corteDe(q.db + 1.5), db = q.db;
    if (q.puertas.length === 1 && q.db < 12) {   // ¿se ve por el hueco? entonces viene de donde está de verdad; si no, del marco, según lo de lado que quede
      const t = p.eje === 'x' ? (p.x - x) / (sx - x || 1e-6) : (p.z - z) / (sz - z || 1e-6), c = p.eje === 'x' ? z + (sz - z) * t - p.z : x + (sx - x) * t - p.x, fuera = Math.max(0, Math.abs(c) - p.ancho / 2), k = Math.exp(-fuera * 1.6); px = p.x + (sx - p.x) * k; pz = p.z + (sz - p.z) * k; corte = 18000 * k + corte * (1 - k); if (fuera) db += 3 * (1 - k);
    }
    return { db, m, corte, x: px, z: pz, tipo };
  }
  return { preparar, camino, mapas };
}
function corta(o, ax, az, bx, bz) { let t0 = 0, t1 = 1; for (const [a, b, u, v] of [[ax, bx, o.x0, o.x1], [az, bz, o.z0, o.z1]]) { const d = b - a; if (Math.abs(d) < 1e-6) { if (a < u || a > v) return false; continue; } let p = (u - a) / d, q = (v - a) / d; if (p > q) [p, q] = [q, p]; t0 = Math.max(t0, p); t1 = Math.min(t1, q); if (t0 > t1) return false; } return t1 - t0 > 0.02; }
