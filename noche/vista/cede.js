// El tapón de un paso que cede: escombro y chapa; en La Grieta, carne e hilos. Todo sale del estado. Los tapones se hacen al montar el lugar y
// esperan escondidos: así se calientan con lo demás, al caer no hay nada que compilar ni subir, y se sueltan con el lugar.
import * as THREE from 'three';
import { vivificar } from './superficies.js';

const PI = Math.PI, lim = (x, a, b) => Math.max(a, Math.min(b, x)), sua = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dados = (n) => { let s = n >>> 0 || 1; return (a = 0, b = 1) => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296); }; };
const semilla = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h; };

// Un montón de triángulos en el marco del paso: x a través del muro, y arriba, z a lo ancho
class Monton {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, col, na, nb, nc) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...n); if (l < 1e-9) return; n = n.map((q) => q / l);
    const ax = Math.abs(n[0]) > Math.abs(n[1]) ? (Math.abs(n[0]) > Math.abs(n[2]) ? 0 : 2) : Math.abs(n[1]) > Math.abs(n[2]) ? 1 : 2, i = ax === 0 ? 2 : 0, j = ax === 1 ? 2 : 1;
    for (const [q, m] of [[a, na], [b, nb], [c, nc]]) { this.p.push(...q); this.n.push(...(m || n)); this.u.push(q[i] * 0.9, q[j] * 0.9); this.c.push(...col); }
  }
  // rejilla de puntos G[fila][columna]; lisa: normales suavizadas
  tela(G, col, { inv = false, lisa = false } = {}) {
    const F = G.length, C = G[0].length, s = inv ? -1 : 1, N = lisa && G.map((f, i) => f.map((_, j) => { const a = G[Math.min(F - 1, i + 1)][j], b = G[Math.max(0, i - 1)][j], c = G[i][Math.min(C - 1, j + 1)], d = G[i][Math.max(0, j - 1)], u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], v = [c[0] - d[0], c[1] - d[1], c[2] - d[2]], n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...n) || 1; return n.map((q) => q / l * s); }));
    for (let i = 0; i < F - 1; i++) for (let j = 0; j < C - 1; j++) { const k = typeof col === 'function' ? col(i, j) : col, q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([a, b]) => [G[a][b], N ? N[a][b] : null]), t = (a, b, c) => (inv ? this.tri(a[0], c[0], b[0], k, a[1], c[1], b[1]) : this.tri(a[0], b[0], c[0], k, a[1], b[1], c[1])); t(q[0], q[1], q[2]); t(q[0], q[2], q[3]); }
  }
  // un cascote: caja torcida de ocho esquinas
  bloque(o, m, g, r, col, tuerce = 0.22) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...g)), v = new THREE.Vector3(), E = []; for (let i = 0; i < 8; i++) { v.set((i & 1 ? 1 : -1) * m[0] / 2, (i & 2 ? 1 : -1) * m[1] / 2, (i & 4 ? 1 : -1) * m[2] / 2); v.x *= 1 + r(-tuerce, tuerce); v.y *= 1 + r(-tuerce, tuerce); v.z *= 1 + r(-tuerce, tuerce); v.applyMatrix4(M); E.push([o[0] + v.x, Math.max(-0.03, o[1] + v.y), o[2] + v.z]); }
    for (const [a, b, c, d] of [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]]) { const k = r(0.85, 1.1), q = col.map((x) => x * k); this.tri(E[a], E[b], E[c], q); this.tri(E[a], E[c], E[d], q); } }
  tubo(P, R, lados, col) { const T = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; return d.map((q) => q / l); });
    const A = P.map((p, i) => { const t = T[i], h = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; let u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]]; const l = Math.hypot(...u) || 1; u = u.map((q) => q / l); const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]; return Array.from({ length: lados + 1 }, (_, k) => { const g = k / lados * 2 * PI, n = [0, 1, 2].map((q) => u[q] * Math.cos(g) + w[q] * Math.sin(g)); return [[0, 1, 2].map((q) => p[q] + n[q] * R[i]), n]; }); });
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < lados; k++) { const [a, b, c, d] = [A[i][k], A[i][k + 1], A[i + 1][k + 1], A[i + 1][k]]; this.tri(a[0], b[0], c[0], col, a[1], b[1], c[1]); this.tri(a[0], c[0], d[0], col, a[1], c[1], d[1]); } }
  // tope: nada asoma más que esto, que las reglas dejan la cara a 28 cm del muro
  geometria(tope, uv) { for (let i = 0; i < this.u.length; i++) this.u[i] /= i % 2 ? uv.y : uv.x; for (let i = 0; i < this.p.length; i += 3) this.p[i] = lim(this.p[i], -tope, tope); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; }
}

/** El hueco de un paso: el grueso del muro (gr: medio), dónde está su centro y cuánto mide. */
export function vanoDe(m, d) { const [a, b] = d.salas.map((s) => m.salas.find((q) => q.id === s)), k = d.eje === 'x' ? 'x' : 'z', [p, q] = a[k + '0'] < b[k + '0'] ? [a, b] : [b, a], u = p[k + '1'], v = q[k + '0'], c = d.tipo === 'conducto', techo = Math.min(a.alto, b.alto); return { x: k === 'x' ? (u + v) / 2 : d.x, z: k === 'z' ? (u + v) / 2 : d.z, gr: Math.max(0.05, (v - u) / 2), ancho: d.ancho, alto: c ? 0.92 : m.id === 'grieta' ? 2.3 : Math.min(techo - 0.05, d.ancho > 1.2 ? 2.7 : 2.0) }; }

// Chapa arrugada de lado a lado por cada cara, vigas cruzadas, planchas dobladas y cascotes al pie. Lo de dentro del muro sobra a propósito: así no queda rendija
function escombro(V, r) {
  const A = new Monton(), B = new Monton(), { gr, ancho: w, alto: h } = V, bajo = h < 1.2, e = bajo ? 0.6 : 1;
  for (const s of [-1, 1]) {
    const f = r(0, 9), g = r(2.2, 3.4), G = []; for (let i = 0; i <= 11; i++) { const y = -0.04 + (h + 0.24) * i / 11, F = []; for (let j = 0; j <= 9; j++) { const z = (w + 0.34) * (j / 9 - 0.5), borde = sua(w / 2 + 0.02, w / 2 - 0.16, Math.abs(z)) * sua(h, h - 0.25, y), pl = Math.abs(((y * g + z * 2.1 + f) % 1 + 1) % 1 - 0.5) * 2, q = Math.abs(((y * 1.3 - z * 2.7 + f * 1.7) % 1 + 1) % 1 - 0.5) * 2; F.push([s * (gr * 0.72 + borde * (0.02 + 0.075 * pl + 0.05 * q)), y + (j % 9 ? r(-0.03, 0.03) : 0), z + (j % 9 ? r(-0.03, 0.03) : 0)]); } G.push(F); }
    A.tela(G, () => { const k = r(0.55, 0.95); return [k, k * 0.94, k * 0.86]; }, { inv: s > 0 });
    for (let i = 0; i < (bajo ? 2 : 5); i++) {   // planchas dobladas por la mitad
      const lz = r(0.22, 0.42) * e, ly = r(0.3, 0.6) * e, cz = r(-1, 1) * (w / 2 - lz * 0.55), cy = h * (0.22 + 0.62 * (i + r(0, 0.6)) / 5), a = r(-0.7, 0.7), k = r(0.6, 1.15), H = []; for (let q = 0; q <= 3; q++) { const F = []; for (let j = 0; j <= 3; j++) { const v = (q / 3 - 0.5) * ly, u = (j / 3 - 0.5) * lz * (1 + 0.25 * (q % 2)); F.push([s * (gr + 0.035 + 0.075 * Math.abs(j / 3 - 0.45) + 0.03 * q / 3), lim(cy + v * Math.cos(a) + u * Math.sin(a), 0.02, h - 0.03), lim(cz + u * Math.cos(a) - v * Math.sin(a), -w / 2 + 0.01, w / 2 - 0.01)]); } H.push(F); }
      A.tela(H, [k, k * 0.95, k * 0.88], { inv: s > 0 }); A.tela(H, [k * 0.4, k * 0.36, k * 0.32], { inv: s < 0 }); }
    for (let i = 0; i < 2; i++) { const a = (i ? 1 : -1) * Math.atan2(h * 0.86, w * 0.8), L = Math.hypot(h * 0.86, w * 0.8) * 0.94; B.bloque([s * (gr + 0.02 + 0.035 * i), h * 0.47, 0], [0.055, 0.085, L], [-a, 0, 0], r, [0.62, 0.50, 0.42], 0.05); }
    for (let i = 0; i < (bajo ? 7 : 17); i++) { const t = i / (bajo ? 7 : 17), m = (0.30 - 0.17 * t) * e, z = r(-1, 1) * (w / 2 - m * 0.45); B.bloque([s * (gr * 0.7 + r(0.03, 0.10) + 0.04 * (1 - t)), t * (bajo ? 0.4 : 0.8) * r(0.7, 1) * (1 - 0.35 * Math.abs(z) / w) + m * 0.3, z], [Math.min(0.2, m * r(0.7, 1)), m * r(0.6, 1), m * r(0.8, 1.4)], [r(-0.6, 0.6), r(-0.35, 0.35), r(-0.6, 0.6)], r, [0.70, 0.62, 0.55].map((q) => q * r(0.6, 1.1))); }
  }
  return [A, B];
}
// Pliegues de piel que bajan del dintel, un amasijo al pie y hebras por delante
function carne(V, r) {
  const A = new Monton(), { gr, ancho: w, alto: h } = V, bajo = h < 1.2;
  for (const s of [-1, 1]) {
    const f = r(0, 9), G = []; for (let i = 0; i <= 12; i++) { const y = -0.05 + (h + 0.32) * i / 12, F = [], t = 1 - i / 12; for (let j = 0; j <= 16; j++) { const z = (w + 0.62) * (j / 16 - 0.5); F.push([s * (gr * 0.8 + 0.05 * Math.sin(z * 17 + f + 1.4 * Math.sin(y * 2.1 + f)) + 0.03 * Math.sin(z * 31 - y * 3) + 0.10 * t ** 4), y, z]); } G.push(F); }
    A.tela(G, (i, j) => { const k = 0.50 + 0.22 * Math.sin(j * 1.9 + f) + 0.10 * Math.sin(i * 1.3 + j); return [k, k * 0.86, k * 0.76]; }, { inv: s > 0, lisa: true });
    for (let i = 0; i < (bajo ? 6 : 12); i++) { const z0 = r(-1, 1) * w * 0.52, z1 = lim(z0 + r(-1, 1) * w * (i % 3 ? 0.18 : 0.75), -w * 0.52, w * 0.52), y1 = r(0, 1) < 0.7 ? 0 : h * r(0.1, 0.4), g = r(0.010, 0.030), k = r(0.75, 1.15), P = [], R = [], a = r(0, 6); for (let q = 0; q <= 7; q++) { const t = q / 7; P.push([s * (gr + 0.03 + 0.045 * Math.sin(t * PI) + 0.02 * Math.sin(t * 7 + a)), h * 1.04 * (1 - t) + y1 * t, z0 + (z1 - z0) * t + 0.05 * Math.sin(t * 6 + a)]); R.push(g * (1.7 - 1.5 * Math.sin(t * PI) ** 0.6 * 0.6)); } A.tubo(P, R, 4, [k, k * 0.95, k * 0.86]); }
    for (let i = 0; i < (bajo ? 4 : 9); i++) { const m = r(0.10, 0.19) * (bajo ? 0.7 : 1), z = (i / (bajo ? 3 : 8) - 0.5) * w, y = r(0.02, bajo ? 0.12 : 0.34), k = r(0.5, 0.8), H = []; for (let q = 0; q <= 6; q++) { const F = [], b = PI * q / 6; for (let j = 0; j <= 8; j++) { const l = 2 * PI * j / 8, n = 1 + 0.14 * Math.sin(l * 3 + i + q); F.push([s * (gr * 0.8 + 0.02) + 0.6 * m * n * Math.sin(b) * Math.cos(l), Math.max(-0.03, y - m * 0.9 * Math.cos(b)), z + 1.25 * m * n * Math.sin(b) * Math.sin(l)]); } H.push(F); } A.tela(H, [k, k * 0.80, k * 0.70], { inv: true, lisa: true }); }
  }
  return [A];
}

const base = (L, ...res) => { for (const re of res) { const t = L.trozos.find((q) => re.test([].concat(q.o.material)[0]?.userData?.base?.name || '')); if (t) return [].concat(t.o.material)[0].userData.base; } return null; };
// los modelos comprimidos traen la escala de las coordenadas en la textura (1/2048): sin deshacerla, todo sale de un solo punto
const escala = (m) => (m.map?.repeat.x && m.map.repeat.y ? m.map.repeat : { x: 1, y: 1 });
export function montarTapones(L) {
  L.tapones = new Map(); if (L.id === 'sub') return; const viva = L.id === 'grieta', bs = viva ? [base(L, /^organico/)] : [base(L, /^chapa/, /^hierro/, /^acero/), base(L, /^oxido/, /^hierro/)];
  const mats = bs.map((b) => { const m = b ? b.clone() : new THREE.MeshStandardMaterial({ color: 0x6b5547, roughness: 0.6 }); if (b) { m.name = b.name; m.userData = { ...b.userData }; } m.vertexColors = true; m.aoMap = m.lightMap = null; m.side = THREE.DoubleSide; if (viva) m.roughness = Math.min(m.roughness, 0.5); else m.metalness = Math.min(m.metalness, 0.45); return m; });
  for (const d of L.mapa.puertas) {
    const V = vanoDe(L.mapa, d), r = dados(semilla(L.id + d.id)), g = new THREE.Group(), S = L.salas.get(d.salas[0]); g.name = 'tapon:' + d.id; g.position.set(V.x, 0, V.z); if (d.eje !== 'x') g.rotation.y = -PI / 2; g.visible = false;
    (viva ? carne : escombro)(V, r).forEach((M, i) => { const o = new THREE.Mesh(M.geometria(V.gr + 0.17, escala(mats[i])), vivificar(mats[i], S, { luz: false, viva: false })); o.name = 'tapon:' + d.id + ':' + i; o.castShadow = o.receiveShadow = true; g.add(o); });
    L.grupo.add(g); L.tapones.set(d.id, { g, d, V, a: 0, v: 0, puesto: false, cae: false });
  }
}
/** ¿Tapado del todo? Entonces tampoco hace falta pintar lo de detrás. */
export const tapado = (L, id) => { const T = L?.tapones?.get(id); return !!T?.puesto && !T.cae; };
// polvo(x, y, z, n), tiembla(f)
export function pintarTapones(L, e, yo, dt, t, vis, { polvo, tiembla }) {
  if (!L.tapones?.size) return; const pt = e.puertas?.[L.id] || {}, seguido = L.tTapon != null && t >= L.tTapon && t - L.tTapon < 0.6; L.tTapon = t;   // si no lo estaba viendo ahora mismo, ya se cayó
  for (const [id, T] of L.tapones) {
    const si = !!pt[id]?.cede; if (si !== T.puesto) { T.puesto = si; T.cae = si && seguido; T.a = T.cae ? 0 : 1; T.v = 0; T.golpe = false; if (T.cae) polvo(T.V.x, T.V.alto - 0.1, T.V.z, 16); }
    if (!si) { T.g.visible = false; continue; }
    if (T.cae) { T.v += 8.6 * dt; T.a += T.v * dt; if (T.a >= 1) { T.a = 1; if (!T.golpe) { T.golpe = true; tiembla(0.8 * lim(1 - Math.hypot(yo.x - T.V.x, yo.z - T.V.z) / 12, 0, 1)); for (const y of [0.3, 1.0]) polvo(T.V.x, y, T.V.z, 16); } if (Math.abs(T.v) < 0.5) T.cae = false; else { T.v *= -0.16; } } }
    const k = T.a, h = T.V.alto; if (L.id === 'grieta') { T.g.scale.set(0.5 + 0.5 * k, Math.max(0.02, k), 1); T.g.position.y = (h + 0.27) * (1 - k); } else { T.g.scale.set(0.35 + 0.65 * k * k, 1, 1); T.g.position.y = (h + 0.1) * (1 - k); }   // cae por dentro del muro y al asentarse asoma
    T.g.visible = T.d.salas.some((s) => vis.has(s)); if (T.g.visible) { const s = Math.hypot(yo.x - T.V.x, yo.z - T.V.z) < 9; for (const o of T.g.children) o.castShadow = s; }
  }
}
