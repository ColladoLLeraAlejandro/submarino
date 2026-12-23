// Mapas: choques, visibilidad y rutas. Todo son rectángulos alineados con los ejes.
// El centro de un círculo de radio r puede estar en: salas encogidas r, más el paso de cada puerta abierta, menos los sólidos.
export const R_JUG = 0.28, R_ECO = 0.35, CELDA = 0.25;
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

const PREP = new WeakMap();
// Índices y pasos de puerta ya calculados (caché por mapa y radio)
export function prep(mapa) {
  let p = PREP.get(mapa); if (p) return p;
  p = { salas: {}, puertas: {}, cosas: {}, escondites: {}, radios: {}, tapan: (mapa.solidos || []).filter((s) => (s.alto ?? 2) >= 1.5) };
  for (const s of mapa.salas) p.salas[s.id] = s;
  for (const s of mapa.cosas || []) p.cosas[s.id] = s;
  for (const s of mapa.escondites || []) p.escondites[s.id] = s;
  for (const d of mapa.puertas) p.puertas[d.id] = { ...d, ...vano(d, p.salas) };
  PREP.set(mapa, p); return p;
}
// Rectángulo del vano: de la pared de una sala a la de la otra
function vano(d, salas) {
  const [a, b] = d.salas.map((s) => salas[s]); const m = d.ancho / 2, ex = d.eje === 'x';
  const c = ex ? d.x : d.z, k0 = ex ? 'x0' : 'z0', k1 = ex ? 'x1' : 'z1';
  let g0 = c - 0.15, g1 = c + 0.15;
  if (a && b) {
    const borde = (s) => (Math.abs(s[k0] - c) < Math.abs(s[k1] - c) ? s[k0] : s[k1]);
    const u = borde(a), v = borde(b); g0 = Math.min(u, v); g1 = Math.max(u, v);
  }
  return ex ? { x0: g0, x1: g1, z0: d.z - m, z1: d.z + m } : { x0: d.x - m, x1: d.x + m, z0: g0, z1: g1 };
}
function zonas(mapa, r) {
  const p = prep(mapa), k = r.toFixed(2); if (p.radios[k]) return p.radios[k];
  const rs = [];
  for (const s of mapa.salas) rs.push({ x0: s.x0 + r, x1: s.x1 - r, z0: s.z0 + r, z1: s.z1 - r, puerta: null, sala: s.id });
  for (const d of Object.values(p.puertas)) {
    const ex = d.eje === 'x';
    // por un conducto se pasa a gatas (y el Eco, encogido): cabe siempre que el hueco tenga 0,5
    const e = Math.min(r, (ex ? d.z1 - d.z0 : d.x1 - d.x0) / 2 - 0.06);
    rs.push(ex ? { x0: d.x0 - r - 0.01, x1: d.x1 + r + 0.01, z0: d.z0 + e, z1: d.z1 - e, puerta: d.id }
      : { x0: d.x0 + e, x1: d.x1 - e, z0: d.z0 - r - 0.01, z1: d.z1 + r + 0.01, puerta: d.id });
  }
  return (p.radios[k] = { rs, malla: null });
}
export const cerrada = (est, id) => { const s = est && est[id]; return !!s && !s.abierta && !s.rota; };
const dentro = (q, x, z) => x >= q.x0 - 1e-6 && x <= q.x1 + 1e-6 && z >= q.z0 - 1e-6 && z <= q.z1 + 1e-6;

export function salaEn(mapa, x, z) {
  for (const s of mapa.salas) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) return s;
  return null;
}
export function puertaEn(mapa, x, z) {
  for (const d of Object.values(prep(mapa).puertas)) if (dentro(d, x, z)) return d;
  return null;
}
// ¿Hay que ir a gatas en este punto?
export function aGatas(mapa, x, z) {
  const s = salaEn(mapa, x, z); if (s) return s.alto < 1.2;
  const d = puertaEn(mapa, x, z); return !!d && d.tipo === 'conducto';
}
export function libre(mapa, est, x, z, r = R_JUG) {
  let ok = false;
  for (const q of zonas(mapa, r).rs) if (dentro(q, x, z) && !(q.puerta && cerrada(est, q.puerta))) { ok = true; break; }
  if (!ok) return false;
  for (const s of mapa.solidos || []) {
    const dx = x - lim(x, s.x0, s.x1), dz = z - lim(z, s.z0, s.z1);
    if (dx * dx + dz * dz < r * r - 1e-6) return false;
  }
  return true;
}
// Lleva un punto a lo más cercano por donde se puede estar
function encajar(mapa, est, x, z, r) {
  for (let v = 0; v < 3; v++) {
    for (const s of mapa.solidos || []) {
      const cx = lim(x, s.x0, s.x1), cz = lim(z, s.z0, s.z1); let dx = x - cx, dz = z - cz; const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-6) { x = cx + (dx / d) * r; z = cz + (dz / d) * r; } else {
        const l = [x - s.x0, s.x1 - x, z - s.z0, s.z1 - z], m = l.indexOf(Math.min(...l));
        if (m === 0) x = s.x0 - r; else if (m === 1) x = s.x1 + r; else if (m === 2) z = s.z0 - r; else z = s.z1 + r;
      }
    }
    let mejor = Infinity, bx = x, bz = z;
    for (const q of zonas(mapa, r).rs) {
      if (q.puerta && cerrada(est, q.puerta)) continue;
      const px = lim(x, q.x0, q.x1), pz = lim(z, q.z0, q.z1), d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < mejor) { mejor = d; bx = px; bz = pz; if (d === 0) break; }
    }
    if (mejor === 0) break; x = bx; z = bz;
  }
  return { x, z };
}
export function mover(mapas, lugar, est, desde, hasta, radio = R_JUG) {
  const mapa = mapas[lugar]; if (!mapa) return { x: hasta.x, z: hasta.z };
  let { x, z } = desde; const L = Math.hypot(hasta.x - x, hasta.z - z), n = Math.max(1, Math.ceil(L / 0.12));
  const ix = (hasta.x - x) / n, iz = (hasta.z - z) / n;
  for (let k = 0; k < n; k++) {
    const nx = x + ix, nz = z + iz;
    if (libre(mapa, est, nx, nz, radio)) { x = nx; z = nz; continue; }
    const p = encajar(mapa, est, nx, nz, radio);
    // nunca salta una pared ni acaba dentro de algo
    if (Math.hypot(p.x - x, p.z - z) < 0.3 && libre(mapa, est, p.x, p.z, radio - 0.02)) { x = p.x; z = p.z; }
    else if (!libre(mapa, est, x, z, radio - 0.02)) { if (libre(mapa, est, p.x, p.z, radio - 0.02)) { x = p.x; z = p.z; } } else break;
  }
  return { x, z };
}
export function sitioLibre(mapa, est, x, z, r = R_JUG, max = 1.6) {
  if (libre(mapa, est, x, z, r)) return { x, z };
  for (let d = 0.15; d <= max; d += 0.15) for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (libre(mapa, est, px, pz, r)) return { x: px, z: pz };
  }
  return null;
}
// Línea de vista: cruza salas y vanos abiertos, sin sólidos altos en medio
export function ve(mapa, est, a, b) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 0.15), p = prep(mapa);
  for (let k = 1; k < n; k++) {
    const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n;
    if (!salaEn(mapa, x, z)) { const d = puertaEn(mapa, x, z); if (!d || cerrada(est, d.id)) return false; }
    for (const s of p.tapan) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return false;
  }
  return true;
}
// Malla para rutas: 0 no se pasa, 1 suelo, 2 a gatas; pu = índice de puerta + 1
export function malla(mapa, r = R_JUG) {
  const zs = zonas(mapa, r); if (zs.malla) return zs.malla;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const s of mapa.salas) { x0 = Math.min(x0, s.x0); x1 = Math.max(x1, s.x1); z0 = Math.min(z0, s.z0); z1 = Math.max(z1, s.z1); }
  const w = Math.ceil((x1 - x0) / CELDA) + 1, h = Math.ceil((z1 - z0) / CELDA) + 1;
  const g = new Uint8Array(w * h), pu = new Uint8Array(w * h), ids = mapa.puertas.map((d) => d.id);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + i * CELDA, z = z0 + j * CELDA, k = j * w + i;
    if (!libre(mapa, null, x, z, r)) continue;
    g[k] = aGatas(mapa, x, z) ? 2 : 1;
    if (!zs.rs.some((q) => !q.puerta && dentro(q, x, z))) { const q = zs.rs.find((q2) => q2.puerta && dentro(q2, x, z)); if (q) pu[k] = ids.indexOf(q.puerta) + 1; }
  }
  return (zs.malla = { x0, z0, w, h, g, pu, ids, coste: new Float32Array(w * h), de: new Int32Array(w * h), marca: new Int32Array(w * h), vez: 0 });
}
function celdaCerca(m, x, z) {
  const ci = Math.round((x - m.x0) / CELDA), cj = Math.round((z - m.z0) / CELDA); let mejor = -1, md = Infinity;
  for (let r = 0; r <= 6; r++) {
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r || i < 0 || j < 0 || i >= m.w || j >= m.h) continue;
      const k = j * m.w + i; if (!m.g[k]) continue;
      const d = (m.x0 + i * CELDA - x) ** 2 + (m.z0 + j * CELDA - z) ** 2; if (d < md) { md = d; mejor = k; }
    }
    if (mejor >= 0 && r > 0) break;
  }
  return mejor;
}
const VEC = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
// A*. op: { radio, cerradas: coste de cruzar una puerta cerrada (0 = no se cruza), gatas: multiplicador a gatas, evita: {x,z,r,k} }
// Devuelve null o { puntos:[{x,z}], largo, coste }
export function ruta(mapas, lugar, est, desde, hasta, op = {}) {
  const mapa = mapas[lugar] || mapas, r = op.radio ?? R_JUG, m = malla(mapa, r), gat = op.gatas ?? 2, pasaCer = op.cerradas ?? 0, ev = op.evita;
  const s = celdaCerca(m, desde.x, desde.z), f = celdaCerca(m, hasta.x, hasta.z); if (s < 0 || f < 0) return null;
  const { w, h, g, pu, coste, de, marca } = m, vez = (m.vez += 2);   // marca: vez = abierto, vez+1 = cerrado
  const fi = f % w, fj = (f / w) | 0, H = (k) => { const a = Math.abs((k % w) - fi), b = Math.abs(((k / w) | 0) - fj); return Math.max(a, b) + 0.414 * Math.min(a, b); };
  const cer = m.ids.map((id) => (cerrada(est, id) ? (est[id].cede || est[id].traba || est[id].llave ? 2 : 1) : 0));   // 2: ni empujando
  const mk = [], mf = [];
  const mete = (k, c) => { let i = mk.length; mk.push(k); mf.push(c); while (i) { const p = (i - 1) >> 1; if (mf[p] <= c) break; mk[i] = mk[p]; mf[i] = mf[p]; i = p; } mk[i] = k; mf[i] = c; };
  const saca = () => {
    const t = mk[0], k = mk.pop(), c = mf.pop(), n = mk.length;
    if (n) { let i = 0; for (;;) { let q = 2 * i + 1; if (q >= n) break; if (q + 1 < n && mf[q + 1] < mf[q]) q++; if (mf[q] >= c) break; mk[i] = mk[q]; mf[i] = mf[q]; i = q; } mk[i] = k; mf[i] = c; }
    return t;
  };
  coste[s] = 0; de[s] = -1; marca[s] = vez; mete(s, H(s)); let hay = false;
  while (mk.length) {
    const k = saca(); if (marca[k] === vez + 1) continue; marca[k] = vez + 1; if (k === f) { hay = true; break; }
    const i = k % w, j = (k / w) | 0;
    for (const [dx, dz, c0] of VEC) {
      const a = i + dx, b = j + dz; if (a < 0 || b < 0 || a >= w || b >= h) continue;
      const q = b * w + a; if (!g[q] || marca[q] === vez + 1) continue;
      if (dx && dz && (!g[j * w + a] || !g[b * w + i])) continue;
      let c = c0 * (g[q] === 2 ? gat : 1);
      if (pu[q] && cer[pu[q] - 1]) { if (!pasaCer || cer[pu[q] - 1] === 2) continue; if (!pu[k]) c += pasaCer / CELDA; }
      if (ev) { const d = Math.hypot(m.x0 + a * CELDA - ev.x, m.z0 + b * CELDA - ev.z); if (d < ev.r) c += ev.k * (1 - d / ev.r); }
      const n = coste[k] + c; if (marca[q] === vez && n >= coste[q]) continue;
      marca[q] = vez; coste[q] = n; de[q] = k; mete(q, n + H(q));
    }
  }
  if (!hay) return null;
  const pts = []; for (let k = f; k >= 0; k = de[k]) pts.push({ x: m.x0 + (k % w) * CELDA, z: m.z0 + ((k / w) | 0) * CELDA });
  pts.reverse(); let largo = 0; for (let i = 1; i < pts.length; i++) largo += dist(pts[i], pts[i - 1]);
  const ct = coste[f] * CELDA;
  if (ev) return { puntos: pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1), largo, coste: ct };
  const tieso = (a, b) => { const n = Math.ceil(dist(a, b) / 0.12); for (let i = 1; i < n; i++) if (!libre(mapa, null, a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n, r)) return false; return true; };
  const out = [pts[0]]; let i = 0;
  while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 24); while (j > i + 1 && !tieso(pts[i], pts[j])) j = j > i + 6 ? j - 3 : j - 1; out.push(pts[j]); i = j; }
  if (libre(mapa, null, hasta.x, hasta.z, r)) out[out.length - 1] = { x: hasta.x, z: hasta.z };
  return { puntos: out, largo, coste: ct };
}
// Distancias andando desde uno o varios puntos (en metros) a todas las celdas
export function inundar(mapa, puntos, r = R_JUG) {
  const m = malla(mapa, r), D = new Float32Array(m.w * m.h).fill(Infinity); let cola = [];
  for (const p of puntos) { const k = celdaCerca(m, p.x, p.z); if (k >= 0) { D[k] = 0; cola.push(k); } }
  while (cola.length) {
    const sig = [];
    for (const k of cola) { const i = k % m.w, j = (k / m.w) | 0; for (const [dx, dz, c] of VEC) { const a = i + dx, b = j + dz; if (a < 0 || b < 0 || a >= m.w || b >= m.h) continue; const q = b * m.w + a, n = D[k] + c * CELDA; if (m.g[q] && n < D[q] - 1e-4) { D[q] = n; sig.push(q); } } }
    cola = sig;
  }
  return { D, m, en: (x, z) => { const k = celdaCerca(m, x, z); return k < 0 ? Infinity : D[k]; } };
}
