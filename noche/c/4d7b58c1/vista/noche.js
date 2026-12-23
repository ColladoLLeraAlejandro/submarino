// Lo que la noche larga añade a la imagen: la lucecita de lo que buscáis, las piezas nuevas (reclamo, botella, llave, cofre), la segunda
// Cota 400 (a oscuras, con agua en el suelo, taquillas arrancadas y raíces) y lo que crece en las juntas del barco cada vez que os devuelve.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { azar, campo, normaliza, textura } from './texturas.js';
import { vivificar } from './superficies.js';
import { rayo } from './visibilidad.js';
import { ASCUA, GOTA } from './particulas.js';

const CARA = new THREE.Vector3(), PET = new THREE.Vector3(), PI = Math.PI, lim = (x, a, b) => Math.max(a, Math.min(b, x)), dado = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** ¿Es la segunda Cota 400? Vale también mientras se baja hacia ella, para tenerla vestida al llegar. */
export const esVuelta = (e) => !!e?.noche && (e.noche.vuelta ? e.fase !== 'bajada' || e.noche.plan?.[(e.tramo || 0) - 1] === 'vuelta' : e.noche.plan?.[(e.tramo || 0) - 1] === 'vuelta');
export const AGUA_VUELTA = 0.085;

// ================= piezas sueltas =================
let mats = null; function materiales() {
  if (mats) return mats; const n = 256, g = normaliza(campo(n, 4, 6, 301)), f = normaliza(campo(n, 32, 3, 302)), c = new Uint8Array(n * n * 4), rm = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, suc = 0.52 + 0.62 * g[i] - (f[i] > 0.72 ? 0.16 : 0), dx = (f[y * n + (x + 1) % n] - f[y * n + (x + n - 1) % n]) * 0.9, dy = (f[((y + 1) % n) * n + x] - f[((y + n - 1) % n) * n + x]) * 0.9, l = 1 / Math.hypot(dx, dy, 1);
    for (let k = 0; k < 3; k++) c[i * 4 + k] = 255 * lim(suc * (1 - 0.06 * k * (1 - g[i])), 0, 1); c[i * 4 + 3] = 255; rm[i * 4] = 255; rm[i * 4 + 1] = 255 * lim(0.55 + 0.55 * (1 - g[i]) + 0.2 * (f[i] - 0.5), 0, 1); rm[i * 4 + 2] = 255; rm[i * 4 + 3] = 255; nor[i * 4] = 127.5 - dx * l * 127; nor[i * 4 + 1] = 127.5 - dy * l * 127; nor[i * 4 + 2] = 127.5 + l * 127; nor[i * 4 + 3] = 255; }
  const map = textura(c, n, { srgb: true }), roughnessMap = textura(rm, n), normalMap = textura(nor, n), M = (color, roughness, metalness = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, map, roughnessMap, normalMap, ...x });
  return (mats = { caja: M(0x4c5648, 0.62), negro: M(0x1b1a18, 0.5), crema: M(0xa89c78, 0.6), laton: M(0xb08a48, 0.42, 1), acero: M(0x8d9290, 0.45, 1), oxido: M(0x6b4a34, 0.95, 0.25), amarillo: M(0xb07f22, 0.55), cinta: M(0x3a2015, 0.35), cuero: M(0x4a2c1b, 0.75), hueso: M(0xc9bb95, 0.55),
    apagado: M(0x3a0d08, 0.3), encendido: M(0xff5a2a, 0.3, 0, { emissive: 0xff3a14, emissiveIntensity: 5 }) });
}
const caja = (x, y, z, a, b, c, r = 0.004) => new RoundedBoxGeometry(a, b, c, 2, Math.min(r, a / 2.1, b / 2.1, c / 2.1)).toNonIndexed().translate(x, y, z);
const suelta = (g) => (g.index ? g.toNonIndexed() : g), cil = (r0, r1, h, n = 28, abierto = false) => suelta(new THREE.CylinderGeometry(r0, r1, h, n, 1, abierto)), toro = (R, r, n = 10, m = 36, a = PI * 2) => suelta(new THREE.TorusGeometry(R, r, n, m, a)), gira = (pts, n = 32) => suelta(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n));
function monta(partes) { const M = materiales(), g = new THREE.Group(); for (const [m, l] of Object.entries(partes)) if (l.length) { const q = new THREE.Mesh(mergeGeometries(l), M[m]); q.name = 'parte:' + m; g.add(q); } return g; }
const HAZ = {
  // magnetófono de reportero: caja de chapa verde, tapa negra con las dos bobinas al aire, rejilla del altavoz delante y asa de cuero. +x es el frente
  reclamo() {
    const g = monta({
      caja: [caja(0, 0.052, 0, 0.205, 0.096, 0.285, 0.012)], negro: [caja(0, 0.103, 0, 0.190, 0.010, 0.270, 0.004), caja(0.1035, 0.050, 0.070, 0.006, 0.066, 0.110, 0.003), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => cil(0.011, 0.013, 0.012, 14).translate(a * 0.08, 0.003, b * 0.115)))],
      crema: [...[0, 1, 2, 3].map((i) => caja(0.074, 0.1125, -0.055 + i * 0.026, 0.026, 0.010, 0.020, 0.003)), caja(0.104, 0.074, -0.075, 0.005, 0.030, 0.062, 0.002)],
      acero: [...Array.from({ length: 7 }, (_, i) => caja(0.1075, 0.026 + i * 0.008, 0.070, 0.003, 0.0032, 0.100, 0.001)), caja(0.040, 0.116, 0, 0.034, 0.018, 0.058, 0.004), ...[-0.034, 0.034].map((z) => cil(0.0045, 0.0045, 0.022, 12).translate(0.026, 0.119, z)), ...[-1, 1].map((s) => caja(0, 0.066, s * 0.146, 0.024, 0.026, 0.008, 0.003)), cil(0.010, 0.010, 0.012, 20).rotateZ(PI / 2).translate(0.106, 0.034, -0.058), cil(0.007, 0.007, 0.012, 20).rotateZ(PI / 2).translate(0.106, 0.034, -0.092)],
      cuero: [suelta(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.068, -0.151], [0, 0.120, -0.158], [0, 0.168, -0.110], [0, 0.182, 0], [0, 0.168, 0.110], [0, 0.120, 0.158], [0, 0.068, 0.151]].map((p) => new THREE.Vector3(...p))), 40, 0.0075, 8)).scale(1.5, 1, 1)],
      cinta: [caja(0.030, 0.1165, 0, 0.0012, 0.0062, 0.150, 0.0004)],
    });
    for (const [k, z, lleno] of [['a', -0.068, 0.052], ['b', 0.068, 0.034]]) { const b = new THREE.Group(); b.name = 'gira:' + k; b.position.set(-0.030, 0.113, z); const M = materiales(), plato = new THREE.Shape(); plato.absarc(0, 0, 0.058, 0, PI * 2); for (let i = 0; i < 3; i++) { const h = new THREE.Path(), a = i * PI * 2 / 3; h.absarc(Math.cos(a) * 0.034, Math.sin(a) * 0.034, 0.0135, 0, PI * 2, true); plato.holes.push(h); }
      const cara = suelta(new THREE.ExtrudeGeometry(plato, { depth: 0.0014, bevelEnabled: false, curveSegments: 28 })).rotateX(-PI / 2); b.add(new THREE.Mesh(mergeGeometries([cara.clone().translate(0, 0.0095, 0), cara, cil(0.011, 0.011, 0.016, 18).translate(0, 0.007, 0), ...[0, 1, 2].map((i) => caja(0.011, 0.015, 0, 0.012, 0.003, 0.004, 0.001).rotateY(i * PI * 2 / 3))]), M.acero), new THREE.Mesh(cil(lleno, lleno, 0.0075, 36).translate(0, 0.0055, 0), M.cinta)); g.add(b); }
    const p = new THREE.Mesh(suelta(new THREE.SphereGeometry(0.0085, 16, 10)).scale(1, 0.7, 1), materiales().apagado); p.name = 'piloto'; p.position.set(0.074, 0.111, 0.085); g.add(p); return g;
  },
  // botella de aire: cuerpo amarillo gastado, collarín, grifo de latón con su rueda y correa. De pie
  botella() {
    const R = 0.075; return monta({
      amarillo: [gira([[0.001, 0.012], [R * 0.80, 0.012], [R, 0.040], [R, 0.395], [R * 0.94, 0.432], [R * 0.72, 0.466], [R * 0.42, 0.486], [0.026, 0.494]])], negro: [gira([[0.001, 0], [R * 0.97, 0], [R * 1.05, 0.010], [R * 1.05, 0.070], [R * 1.0, 0.076]]), cil(R * 1.012, R * 1.012, 0.038, 36, true).translate(0, 0.335, 0)],
      crema: [cil(R * 1.006, R * 1.006, 0.030, 36, true).translate(0, 0.285, 0)], laton: [cil(0.021, 0.026, 0.030, 20).translate(0, 0.506, 0), caja(0, 0.540, 0, 0.036, 0.044, 0.036, 0.006), cil(0.013, 0.013, 0.058, 18).rotateX(PI / 2).translate(0, 0.540, 0.040), cil(0.009, 0.011, 0.040, 16).rotateZ(PI / 2).translate(0.034, 0.536, 0), cil(0.017, 0.017, 0.012, 6).rotateZ(PI / 2).translate(0.050, 0.536, 0)],
      acero: [toro(0.027, 0.0055, 8, 30).translate(0, 0.540, 0.072), ...[0, 1, 2].map((i) => caja(0, 0, 0, 0.050, 0.006, 0.006, 0.002).rotateZ(i * PI / 3).translate(0, 0.540, 0.072)), cil(R * 1.03, R * 1.03, 0.018, 36, true).translate(0, 0.155, 0), cil(R * 1.03, R * 1.03, 0.018, 36, true).translate(0, 0.400, 0)],
      cuero: [suelta(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-R * 1.02, 0.155, 0], [-R * 1.55, 0.22, 0.006], [-R * 1.6, 0.34, -0.004], [-R * 1.02, 0.400, 0]].map((p) => new THREE.Vector3(...p))), 24, 0.006, 6)).scale(1, 1, 2.4)],
    });
  },
  // llave de camarote de barco bueno: paletón, caña torneada, anilla en trébol y chapa ovalada colgando. Tumbada
  llave() {
    const y = 0.006; return monta({ laton: [cil(0.0042, 0.0042, 0.085, 14).rotateZ(PI / 2).translate(0.018, y, 0), ...[-0.024, -0.019, 0.052].map((x) => toro(0.0050, 0.0018, 8, 18).rotateY(PI / 2).translate(x, y, 0)), ...[[-0.047, 0], [-0.037, 0.013], [-0.037, -0.013]].map(([x, z]) => toro(0.0098, 0.0031, 8, 24).rotateX(PI / 2).translate(x, y, z)), caja(0.049, y, 0.013, 0.007, 0.0045, 0.021, 0.001), caja(0.037, y, 0.0115, 0.006, 0.0045, 0.018, 0.001), caja(0.043, y, 0.020, 0.018, 0.0040, 0.005, 0.001),
      cil(0.021, 0.021, 0.0028, 32).scale(1.45, 1, 1).translate(-0.095, 0.003, 0.020), toro(0.0085, 0.0011, 6, 20).rotateX(PI / 2).rotateZ(0.5).translate(-0.060, 0.006, 0.006)], negro: [caja(-0.095, 0.0047, 0.020, 0.0035, 0.0008, 0.015, 0.0003), caja(-0.104, 0.0047, 0.020, 0.0035, 0.0008, 0.015, 0.0003), caja(-0.086, 0.0047, 0.020, 0.0035, 0.0008, 0.015, 0.0003)] });
  },
  // el cofre del armador: hierro remachado, flejes de latón, dos cerraduras y asas a los lados
  cofre() {
    const L = 0.40, W = 0.26, H = 0.17, lomo = suelta(new THREE.CylinderGeometry(W / 2, W / 2, L, 28, 1, false, -PI / 2, PI)).rotateX(-PI / 2).rotateY(PI / 2).scale(1, 0.62, 1).translate(0, H + 0.006, 0), fl = (x) => [caja(x, H / 2, 0, 0.026, H + 0.004, W + 0.010, 0.003), suelta(new THREE.CylinderGeometry(W / 2 + 0.005, W / 2 + 0.005, 0.026, 28, 1, false, -PI / 2, PI)).rotateX(-PI / 2).rotateY(PI / 2).scale(1, 0.63, 1).translate(x, H + 0.006, 0)];
    const remaches = []; for (const x of [-0.165, 0, 0.165]) for (const z of [-1, 1]) for (let i = 0; i < 4; i++) remaches.push(suelta(new THREE.SphereGeometry(0.0052, 8, 6)).scale(1, 1, 0.6).translate(x, 0.022 + i * 0.042, z * (W / 2 + 0.006)));
    return monta({ caja: [], oxido: [caja(0, H / 2, 0, L, H, W, 0.008), lomo], laton: [...fl(-0.165), ...fl(0.165), ...remaches, ...[-0.075, 0.075].flatMap((x) => [caja(x, H - 0.012, W / 2 + 0.006, 0.048, 0.062, 0.010, 0.004), cil(0.010, 0.010, 0.010, 18).rotateX(PI / 2).translate(x, H - 0.016, W / 2 + 0.010)])], negro: [caja(0, H + 0.003, 0, L + 0.002, 0.006, W + 0.002, 0.001), ...[-0.075, 0.075].flatMap((x) => [cil(0.0038, 0.0038, 0.004, 12).rotateX(PI / 2).translate(x, H - 0.013, W / 2 + 0.0145), caja(x, H - 0.021, W / 2 + 0.0145, 0.003, 0.012, 0.003, 0.0005)])],
      acero: [-1, 1].flatMap((s) => [caja(s * (L / 2 + 0.004), 0.105, -0.045, 0.010, 0.022, 0.022, 0.003), caja(s * (L / 2 + 0.004), 0.105, 0.045, 0.010, 0.022, 0.022, 0.003), toro(0.045, 0.0055, 8, 24, PI).rotateZ(PI).rotateY(PI / 2).translate(s * (L / 2 + 0.012), 0.103, 0)]) });
  },
};
export const FICHAS = { reclamo: { asa: 0.165, giro: PI / 2 }, botella: { asa: 0.30, lado: 0.035 }, llave: { asa: 0.004 }, cofre: { dos: 1, asa: 0.10, fondo: 0.05 } };
const molde = new Map(); export function piezaNoche(cl) { if (!HAZ[cl]) return null; if (!molde.has(cl)) molde.set(cl, HAZ[cl]()); return molde.get(cl).clone(true); }

/** Mete las piezas nuevas con las de objetos.glb, para que todos las encuentren igual y se preparen a la vez en la tarjeta. */
export function ponPiezas(escena) { for (const cl in HAZ) if (!escena.getObjectByName('obj:' + cl) && !escena.getObjectByName('obj' + cl)) { const o = piezaNoche(cl); o.name = 'obj:' + cl; o.traverse((h) => { if (h.isMesh) h.castShadow = h.receiveShadow = true; }); escena.add(o); } }

// ================= lo que crece =================
// un tubo que se afila, pegado a los puntos que se le den; todo a un mismo montón para no gastar llamadas
class Monton {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  raiz(pts, r0, r1, lados = 7, sem = 1) {
    const c = new THREE.CatmullRomCurve3(pts), N = Math.max(5, Math.round(pts.length * (r0 > 0.02 ? 3.2 : 2.2))), F = c.computeFrenetFrames(N), base = this.p.length / 3, largo = c.getLength(), P = new THREE.Vector3();
    for (let j = 0; j <= N; j++) { const t = j / N; c.getPointAt(t, P); const nudo = 1 + 0.30 * Math.sin(j * 1.9 + sem) * Math.sin(j * 0.7 + sem * 2), r = (r0 + (r1 - r0) * Math.pow(t, 0.8)) * nudo * (j === N ? 0.15 : 1), A = F.normals[j], B = F.binormals[j];
      for (let k = 0; k <= lados; k++) { const a = k / lados * PI * 2, ar = r * (1 + 0.16 * Math.sin(a * 3 + sem + j * 0.5)), s = Math.sin(a), q = Math.cos(a), nx = A.x * q + B.x * s, ny = A.y * q + B.y * s, nz = A.z * q + B.z * s; this.p.push(P.x + nx * ar, P.y + ny * ar, P.z + nz * ar); this.n.push(nx, ny, nz); this.u.push(k / lados * Math.max(1, Math.round(r0 * 40)) * 0.5, t * largo * 2.2); } }
    for (let j = 0; j < N; j++) for (let k = 0; k < lados; k++) { const a = base + j * (lados + 1) + k, b = a + lados + 1; this.i.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  bulbo(x, y, z, s, sy = 1, sem = 1) { const g = new THREE.SphereGeometry(s, s > 0.03 ? 10 : 7, s > 0.03 ? 8 : 5), base = this.p.length / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; for (let j = 0; j < P.count; j++) { const k = 1 + 0.13 * Math.sin(P.getX(j) / s * 3 + sem) * Math.cos(P.getZ(j) / s * 4 + sem); this.p.push(x + P.getX(j) * k, y + P.getY(j) * k * sy, z + P.getZ(j) * k); this.n.push(N.getX(j), N.getY(j), N.getZ(j)); this.u.push(U.getX(j) * 1.2, U.getY(j) * 0.8); } for (const q of g.index.array) this.i.push(base + q); }
  // un pegote: rejilla polar sobre una superficie. en(da, db, alto) da el punto; fuera, hacia dónde mira la superficie
  costra(en, t, sem, fuera) {
    const A = 26, R = 9, base = this.p.length / 3, W = [], n = (a, k, f) => Math.sin(a * k + sem * f) * Math.sin(a * (k + 1.7) - sem * f * 1.3), v = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const a = (i % A) / A * PI * 2, q = j / R, borde = t * (0.62 + 0.24 * n(a, 2, 1) + 0.20 * n(a, 5, 2.3)), r = borde * q, x = Math.cos(a) * r * 1.35, y = Math.sin(a) * r, bulto = 0.55 + 0.30 * Math.sin(x / t * 7 + sem) * Math.cos(y / t * 8 - sem * 2) + 0.22 * Math.sin(x / t * 17 + sem * 3) * Math.sin(y / t * 15 + sem); W.push(en(x, y, t * 0.30 * Math.pow(1 - q * q, 0.75) * bulto - 0.004)); }
    const g = (j, i) => W[lim(j, 0, R) * (A + 1) + ((i + A) % A)]; for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { u.subVectors(g(j + 1, i), g(j - 1, i)); w.subVectors(g(j || 1, i + 1), g(j || 1, i - 1)); v.crossVectors(u, w); if (v.lengthSq() < 1e-14) v.copy(fuera); v.normalize(); if (v.dot(fuera) < 0) v.negate(); const p = W[j * (A + 1) + i]; this.p.push(p.x, p.y, p.z); this.n.push(v.x, v.y, v.z); this.u.push(j / R * Math.cos(i / A * PI * 2) * t * 2.4 + 0.5, j / R * Math.sin(i / A * PI * 2) * t * 2.4 + 0.5); }
    u.subVectors(g(R, 0), g(0, 0)); w.subVectors(g(R, A >> 2), g(0, 0)); const bien = v.crossVectors(u, w).dot(fuera) > 0; for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = base + j * (A + 1) + i, b = a + A + 1; if (bien) this.i.push(a, b, a + 1, b, b + 1, a + 1); else this.i.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  malla(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return new THREE.Mesh(g, mat); }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// punto del contorno de la sala: lado 0 z0 · 1 z1 · 2 x0 · 3 x1; u a lo largo; hacia dentro (nx, nz)
function borde(R, lado, u) { const x = lado < 2 ? R.x0 + (R.x1 - R.x0) * u : lado === 2 ? R.x0 : R.x1, z = lado < 2 ? (lado ? R.z1 : R.z0) : R.z0 + (R.z1 - R.z0) * u; return { x, z, nx: lado === 2 ? 1 : lado === 3 ? -1 : 0, nz: lado === 0 ? 1 : lado === 1 ? -1 : 0, tx: lado < 2 ? 1 : 0, tz: lado < 2 ? 0 : 1 }; }
const enPuerta = (mapa, x, z, m = 0.75) => mapa.puertas.some((p) => Math.hypot(p.x - x, p.z - z) < p.ancho / 2 + m * 0.5);
// raíces que suben de la junta del suelo, doblan en la del techo y se meten por él, con hijas y bulbos
function enraiza(M, mapa, R, r, cuantas, { gordo = 0.034, soloTecho = false, lejosDe = [], techo = null, largas = false } = {}) {
  const w = R.x1 - R.x0, d = R.z1 - R.z0; for (let k = 0, v = 0; k < cuantas && v < cuantas * 6; v++) {
    const lado = largas || r() * (w + d) < w ? (r() < 0.5 ? 0 : 1) : r() < 0.5 ? 2 : 3, u = 0.06 + 0.88 * r(), b = borde(R, lado, u); if (lejosDe.some((c) => Math.hypot(c.x - b.x, c.z - b.z) < 1.0)) continue; const libre = !enPuerta(mapa, b.x, b.z), g = gordo * (0.55 + 0.75 * r()), pts = [], hy = R.alto - 0.02; k++;
    let s = 0; const der = (r() - 0.5) * 0.7, en = (q, y, off) => V(b.x + b.nx * off + b.tx * q, y, b.z + b.nz * off + b.tz * q);
    if (libre && !soloTecho) for (let j = 0; j < 6; j++) { pts.push(en(s, 0.02 + (hy - 0.12) * j / 5, 0.012 + g * 0.35 + 0.05 * r() * r())); s += der * 0.2 + (r() - 0.5) * 0.24; } else pts.push(en(s, hy - 0.05, 0.02));
    const mete = Math.min(lado < 2 ? d : w, 0.5 + 1.7 * r()) * 0.8; for (let j = 1; j < 6; j++) { pts.push(en(s, hy - 0.012 - g * 0.3 - (j === 5 ? 0.02 : 0), 0.06 + mete * j / 5)); s += (r() - 0.5) * 0.36; }
    if (techo) for (const p of pts) p.y = Math.min(p.y, techo(p.z) - g * 0.25);
    M.raiz(pts, g, g * 0.22, 8, r() * 9);
    // no va sola: dos más finas que se le enroscan y se separan
    for (let h = 0; h < (g > 0.03 ? 2 : 1); h++) { const f = r() * 6, q = pts.map((p, j) => V(p.x + b.tx * g * 2.1 * Math.sin(j * 1.35 + f) + b.nx * g * 0.5 * Math.cos(j * 1.35 + f), p.y - (p.y > hy - 0.1 ? g * 0.4 : 0), p.z + b.tz * g * 2.1 * Math.sin(j * 1.35 + f) + b.nz * g * 0.5 * Math.cos(j * 1.35 + f))).slice(h, pts.length - h); M.raiz(q, g * (0.62 - 0.2 * h), g * 0.12, 5, r() * 9); }
    for (let h = 0; h < 3; h++) { const de = pts[1 + ((r() * (pts.length - 3)) | 0)].clone(), q = [de]; const pared = de.y < hy - 0.1; let x = (r() < 0.5 ? -1 : 1) * 0.12; for (let j = 0; j < 5; j++) { de.x += b.tx * x; de.z += b.tz * x; if (pared) de.y = lim(de.y + (r() - 0.35) * 0.20, 0.03, hy); else { de.x += b.nx * (r() - 0.4) * 0.2; de.z += b.nz * (r() - 0.4) * 0.2; } x *= 0.92 + 0.2 * r(); if (de.x < R.x0 + 0.01 || de.x > R.x1 - 0.01 || de.z < R.z0 + 0.01 || de.z > R.z1 - 0.01 || (pared && enPuerta(mapa, de.x, de.z))) break; if (techo) de.y = techo(de.z) - 0.006; q.push(de.clone()); } if (q.length > 2) M.raiz(q, g * 0.42, 0.0025, 5, r() * 9); }
    for (let h = 0; h < 5; h++) { const p = pts[(r() * pts.length) | 0], s2 = 0.012 + 0.036 * r() ** 2; M.bulbo(p.x + (r() - 0.5) * 0.12 * b.tx + b.nx * 0.01, p.y + (r() - 0.5) * 0.10 - (p.y > hy - 0.1 ? s2 * 0.6 : 0), p.z + (r() - 0.5) * 0.12 * b.tz + b.nz * 0.01, s2, 0.9 + 0.5 * r(), r() * 9); }
  }
}
// una mata pegada a la chapa: bultos apretados en el centro y dedos que se abren por la junta
function mata(M, R, r, cuantas, tam, { techo = null, lejosDe = [], pared = null } = {}) {
  for (let k = 0, v = 0; k < cuantas && v < cuantas * 8; v++) {
    const lado = r() < 0.5 ? 0 : 1, b = borde(R, lado, 0.06 + 0.88 * r()), off = 0.12 + (techo ? 0.95 : 0.35) * r(), h = (q) => (techo ? techo(q) : R.alto - 0.01), z0 = b.z + b.nz * off; if (lejosDe.some((c) => Math.hypot(c.x - b.x, c.z - z0) < 0.8)) continue; k++;
    const t = tam * (0.6 + 0.8 * r()), alto = pared ? 0.1 + (R.alto - 0.3) * r() ** 1.6 : 0, en = (x, z, s) => { x = lim(x, R.x0 + 0.03, R.x1 - 0.03); if (pared) return V(x, lim(alto + z - z0, 0.02, R.alto - 0.05), b.z + b.nz * (s + 0.01)); z = lim(z, R.z0 + 0.03, R.z1 - 0.03); return V(x, h(z) - s, z); }; if (pared && enPuerta(pared, b.x, b.z, 1.2 + t)) continue;
    const fuera = pared ? V(0, 0, b.nz) : V(0, -1, 0); M.costra((x, y, q) => en(b.x + x, z0 + y, q), t, r() * 40, fuera);
    for (let j = 0; j < 6; j++) { const a = r() * 6.28, d = t * 0.75 * r(), s = t * (0.035 + 0.05 * r()), p = en(b.x + Math.cos(a) * d * 1.3, z0 + Math.sin(a) * d, s * 0.2 + t * 0.10 * (1 - d / t)); M.bulbo(p.x, p.y, p.z, s, 0.8, r() * 9); }
    for (let j = 0; j < 9; j++) { let a = j / 9 * 6.28 + r(), x = b.x, z = z0; const l = t * (1.0 + 1.6 * r()), pts = []; for (let i = 0; i < 6; i++) { pts.push(en(x, z, t * 0.035 * (1 - i / 6) + 0.004)); x += Math.cos(a) * l / 5 * 1.4; z += Math.sin(a) * l / 5 * 0.7; a += (r() - 0.5) * 0.9; } M.raiz(pts, t * (0.03 + 0.045 * r()), 0.0025, 5, r() * 9); }
  }
}
// brazos finos que cuelgan de la junta del techo, siempre pegados a la pared: no dan en la cara
function cuelga(M, R, r, cuantos, largo, techo = null) { for (let k = 0; k < cuantos; k++) { const b = borde(R, (r() * 4) | 0, 0.05 + 0.9 * r()), off = 0.05 + 0.13 * r() + (techo ? 0.55 * r() : 0), hy = techo ? techo(b.z + b.nz * off) : R.alto - 0.02, l = largo * (0.3 + 0.7 * r()), pts = []; let x = 0; for (let j = 0; j < 6; j++) { const t = j / 5; pts.push(V(b.x + b.nx * (off + 0.05 * Math.sin(t * 4 + k)) + b.tx * x, hy - l * t, b.z + b.nz * (off + 0.05 * Math.sin(t * 4 + k)) + b.tz * x)); x += (r() - 0.5) * 0.10; } M.raiz(pts, 0.009 + 0.018 * r(), 0.002, 6, r() * 9); } }

// el techo de verdad a cada lado: el casco es curvo y la caja del mapa, no. Se mira en las caras que dan hacia abajo
function bóveda(L, R, id) {
  const N = 30, y = new Float32Array(N).fill(-1), v = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), d = V(0, 0, 0), e = V(0, 0, 0);
  for (const { o, salas } of L.trozos) { if (!salas.includes(id) || !o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) continue; const P = o.geometry.attributes.position, I = o.geometry.index; if (!P) continue; o.updateMatrixWorld(true); const n = I ? I.count : P.count;
    for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(P, I ? I.getX(i) : i); if (a.y < 0.9) continue; b.fromBufferAttribute(P, I ? I.getX(i + 1) : i + 1); v.fromBufferAttribute(P, I ? I.getX(i + 2) : i + 2); a.applyMatrix4(o.matrixWorld); b.applyMatrix4(o.matrixWorld); v.applyMatrix4(o.matrixWorld);
      const x = (a.x + b.x + v.x) / 3; if (x < R.x0 || x > R.x1) continue; d.subVectors(b, a); e.subVectors(v, a); d.cross(e); const l = d.length(); if (l < 0.004 || d.y / l > -0.3) continue;   // caras grandes y que miran abajo: ni tubos ni tornillos
      const z0 = Math.min(a.z, b.z, v.z), z1 = Math.max(a.z, b.z, v.z); for (let k = 0; k < N; k++) { const z = R.z0 + (R.z1 - R.z0) * (k + 0.5) / N; if (z < z0 || z > z1) continue; const h = a.y - (d.x * (x - a.x) + d.z * (z - a.z)) / d.y; if (h > y[k] && h < R.alto + 0.4) y[k] = h; } } }
  for (let k = 0; k < N; k++) if (y[k] < 0) { let q = 1; while (q < N && !(y[k - q] > 0) && !(y[k + q] > 0)) q++; y[k] = y[k - q] > 0 ? y[k - q] : y[k + q] > 0 ? y[k + q] : R.alto; }
  return (z) => { const u = lim((z - R.z0) / (R.z1 - R.z0) * N - 0.5, 0, N - 1.001), i = u | 0; return y[i] + (y[i + 1] - y[i]) * (u - i); };
}
// la carne vieja del nido, más clara y mojada: con la linterna tiene que leerse como algo vivo y no como un cable
const mojado = (m, tono) => { const c = m.clone(); c.name = m.name; c.userData = { ...m.userData }; c.color.setRGB(...tono); c.roughness = Math.min(c.roughness, 0.5); c.vertexColors = false; c.aoMap = c.lightMap = null; return c; };
const orgánico = (L, re, tono) => { const q = L.trozos.find((t) => re.test(t.o.material?.userData?.base?.name || '')); return q ? mojado(q.o.material.userData.base, tono) : new THREE.MeshStandardMaterial({ color: 0x5b4438, roughness: 0.34 }); };
function añade(L, M, sala, mat, x = {}) { if (!M.i.length) return; const S = L.salas.get(sala), o = M.malla(vivificar(mat, S, { luz: false, viva: false })); o.name = 'noche:' + sala; o.receiveShadow = true; o.castShadow = x.sombra ?? !x.menudo; L.grupo.add(o); L.trozos.push({ o, salas: [sala], menudo: false, sombra: !x.menudo, ...x }); return o; }

/** Viste la segunda Cota 400. Se llama antes de preparar el lugar en la tarjeta; una vez. */
function vestirVuelta(L, luces, e) {
  if (L.vuelta) return; L.vuelta = true; const mat = orgánico(L, /^organico/, [0.46, 0.27, 0.27]), nido = L.mapa.salas.find((s) => s.id === 'nido'), nx = nido ? (nido.x0 + nido.x1) / 2 : 30, nz = nido ? (nido.z0 + nido.z1) / 2 : 4;
  for (const s of L.mapa.salas) {
    if (s.id === 'nido' || s.alto < 1.2) continue; const r = azar(4000 + s.id.length * 37 + (s.x0 * 10 | 0)), M = new Monton(), cerca = 1 - lim(Math.hypot((s.x0 + s.x1) / 2 - nx, (s.z0 + s.z1) / 2 - nz) / 32, 0, 1), per = 2 * (s.x1 - s.x0 + s.z1 - s.z0);
    const a = Math.round(per * (0.14 + 0.40 * cerca)); if (s.x1 - s.x0 > 14) { const n = 6; for (let k = 0; k < n; k++) enraiza(M, L.mapa, { ...s, x0: s.x0 + (s.x1 - s.x0) * k / n, x1: s.x0 + (s.x1 - s.x0) * (k + 1) / n }, r, 1 + Math.round(5 * k / n), { gordo: 0.026 + 0.048 * k / n, largas: true }); }   // el pasillo: casi limpio al entrar y tomado al fondo
    else enraiza(M, L.mapa, s, r, Math.max(2, a), { gordo: 0.036 + 0.050 * cerca });
    cuelga(M, s, r, Math.round(per * (0.25 + 0.9 * cerca)), 0.22 + 0.55 * cerca); mata(M, s, r, Math.round(per * (0.05 + 0.16 * cerca)), 0.22 + 0.22 * cerca); mata(M, s, r, Math.round(per * (0.09 + 0.26 * cerca)), 0.24 + 0.24 * cerca, { pared: L.mapa }); añade(L, M, s.id, mat, { sombra: false });
  }
  // sin generador ni baterías: solo queda lo que entra del agua del pozo y lo que brilla solo
  for (const f of luces.fichasDe(L)) { f.cd *= { poza: 0.16, fosforo: 0.45 }[f.tipo] ?? 0; }
  // taquillas arrancadas: la hoja en el suelo, doblada, y el hueco negro
  const cuales = e?.noche?.arrancadas || ['e_eje', 'e_com']; for (const id of cuales) {
    const i = L.armarios?.findIndex((q) => q.id === id) ?? -1, o = L.piezas.get('escondite:' + id), es = (L.mapa.escondites || []).find((q) => q.id === id); if (i < 0 || !o || !es) continue; L.armarios.splice(i, 1);
    if (!o.geometry?.boundingBox) o.geometry?.computeBoundingBox(); const b = o.geometry?.boundingBox; if (!b) { o.visible = false; continue; } const t = b.getSize(V(0, 0, 0)), fino = t.x < t.z ? 'x' : 'z', q = new THREE.Quaternion().setFromAxisAngle(V(fino === 'z' ? 1 : 0, 0, fino === 'x' ? 1 : 0), PI / 2 * (fino === 'z' ? 1 : -1)); const yaw = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.5 + 1.1 * dado(i + 3, id.length)), lad = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0.6).normalize(), 0.09);
    o.quaternion.copy(lad).multiply(yaw).multiply(q); o.position.set(0, 0, 0); o.updateMatrixWorld(true); const c = b.clone().applyMatrix4(new THREE.Matrix4().compose(V(0, 0, 0), o.quaternion, o.scale)), m = c.getCenter(V(0, 0, 0)), s = L.salas.get(es.sala).r, cx = lim(es.x + Math.cos(es.rot) * 0.95, s.x0 + (c.max.x - c.min.x) / 2, s.x1 - (c.max.x - c.min.x) / 2), cz = lim(es.z + Math.sin(es.rot) * 0.95, s.z0 + (c.max.z - c.min.z) / 2, s.z1 - (c.max.z - c.min.z) / 2);
    o.position.set((s.x1 - s.x0 < c.max.x - c.min.x ? (s.x0 + s.x1) / 2 : cx) - m.x, 0.012 - c.min.y, (s.z1 - s.z0 < c.max.z - c.min.z ? (s.z0 + s.z1) / 2 : cz) - m.z); o.updateMatrixWorld(true);
  }
}
/** Lo que crece en las juntas del barco: tres tandas, una por vuelta. Lejos de los mandos y pegado al techo. */
function brotesBarco(L) {
  if (L.brotesNoche) return; L.brotesNoche = true; const mat = orgánico(L, /^carne/, [1.3, 0.85, 0.8]), lejosDe = L.mapa.cosas.filter((c) => c.tipo !== 'adorno'); (L.condicion ||= new Set());
  for (const s of L.mapa.salas) { if (s.alto < 1.2) continue; const per = 2 * (s.x1 - s.x0 + s.z1 - s.z0), techo = bóveda(L, s, s.id); for (let n = 1; n <= 3; n++) { const r = azar(900 + n * 71 + s.id.length * 13 + (s.x0 | 0)), M = new Monton(); enraiza(M, L.mapa, s, r, Math.max(1, Math.round(per * (0.10 + 0.07 * n))), { gordo: 0.018 + 0.012 * n, soloTecho: true, lejosDe, techo }); mata(M, s, r, Math.max(1, Math.round(per * (0.05 + 0.045 * n))), 0.13 + 0.075 * n, { techo, lejosDe }); if (n > 1) cuelga(M, s, r, Math.round(per * 0.30 * n), 0.08 + 0.08 * n, techo); L.condicion.add('noche:' + n); añade(L, M, s.id, mat, { si: 'noche:' + n, menudo: n === 1 }); } }
}
const crecido = (e, n) => (e.noche?.vueltas || 0) >= n;

export class Noche {
  constructor({ luces, part, temblar, salpica }) { Object.assign(this, { luces, part, temblar, salpica }); this.roz = null; this.libre = null; this.libres = new Map(); this.presa = null; this.pasa = null; this.hunde = null; this.tira = null; this.fHilo = { pos: V(0, 0, 0), color: new THREE.Color(0.45, 0.9, 0.85), cd: 0, vivo: true, bruma: 0.012 }; this.fRoce = { pos: V(0, 0, 0), color: new THREE.Color(0.74, 0.86, 0.95), cd: 0, vivo: true, bruma: 0.002 }; this.fCor = { pos: V(0, 0, 0), color: new THREE.Color(1, 0.13, 0.07), cd: 0, vivo: true, bruma: 0.01 }; this.n = -1; this.pistas = []; this.hablan = new Map(); this.husmea = null; this.fichas = Array.from({ length: 3 }, () => ({ pos: V(0, 0, 0), color: new THREE.Color(1, 0.56, 0.22), cd: 0, vivo: true, bruma: 0.012 })); this.fPiloto = { pos: V(0, 0, 0), color: new THREE.Color(1, 0.25, 0.09), cd: 0, vivo: true, bruma: 0.004 }; }
  /** Antes de que el lugar se prepare en la tarjeta. */
  vestir(L, e) { if (L.id === 'cota400' && esVuelta(e)) vestirVuelta(L, this.luces, e); if (L.id === 'sub' && e?.noche) brotesBarco(L); }
  crecido(e, n) { return crecido(e, n); }
  // Vuelve la cara hacia un punto con un empujón a yo.rot y yo.mira. En cuanto se nota el ratón o el mando, manda quien juega
  lleva(yo, g, rot, mira, rapidez, dt) {
    if (g.suelto) return; const d = (a) => Math.atan2(Math.sin(a), Math.cos(a)); if (g.rot != null && (Math.abs(d(yo.rot - g.rot)) > 0.02 || Math.abs(yo.mira - g.mira) > 0.02)) { g.suelto = true; return; }
    const k = 1 - Math.exp(-dt * rapidez); yo.rot += d(rot - yo.rot) * k; yo.mira = (yo.mira || 0) + (mira - (yo.mira || 0)) * k; g.rot = yo.rot; g.mira = yo.mira;
  }
  // el centro de la flor tal como está dibujada
  cara(c) {
    const E = this.ecoV, H = E?.grupo.visible && E.huesos; if (!H?.cabeza) return CARA.set(c.x, 1.7, c.z); H.cabeza.getWorldPosition(CARA); let n = 1;
    for (let i = 0; i < 7; i++) { const b = H[`pet${i}_2`]; if (b) { CARA.add(b.getWorldPosition(PET)); n++; } } return CARA.divideScalar(n);
  }
  // choca contigo: la cara se te va hacia él, y el golpe y el acercarse son solo de la imagen. Al que sueltan: del suelo hacia arriba, mirando a quien tiró
  camara(e, yo, dt, t, c) {
    const r = this.roz, q = this.libre; if (yo.puesto || yo.escondido) return null;
    if (q?.mio) { const u = t - q.t0; if (u > 1.6 || (e?.jugadores?.[yo.i]?.estado ?? 'vivo') !== 'vivo') this.libre = null; else { const j = e.jugadores[q.de]; if (j && u > 0.1 && u < 1.3) this.lleva(yo, q.g, Math.atan2(j.z - yo.z, j.x - yo.x), 0.03, 5, dt); const s = lim((u - 0.3) / 0.95, 0, 1), k = s * s * (3 - 2 * s); return { rot: 0, mira: 0, rol: 0.10 * (1 - k) * Math.sin(u * 5 + 1), fov: 0, x: 0, y: Math.min(0, 0.40 + (c.y - 0.40) * k - c.y), z: 0 }; } }
    if (!r?.mio) return null; const u = t - r.t0, E = e?.eco, sigue = !r.fin; r.k += ((sigue ? 1 : 0) - r.k) * (1 - Math.exp(-dt * (sigue ? 17 : r.cogido ? 22 : 4.5))); if (!sigue && r.k < 0.01) { this.roz = null; return null; }
    // se le busca la cabeza dibujada (eco.js lo aparta), y la imagen se echa atrás lo que deje la pared
    if (sigue && E) { const h = this.cara(E), d = Math.max(0.4, Math.hypot(h.x - yo.x, h.z - yo.z)); r.rot = Math.atan2(h.z - yo.z, h.x - yo.x); r.d = d; if (u < 1.1) this.lleva(yo, r.g, r.rot, lim(Math.atan2(h.y - c.y, d + 0.25), -0.3, 0.5), 15, dt); if (r.atras == null) r.atras = this.L ? lim(rayo(this.L.mapa, yo.x, yo.z, -Math.cos(r.rot), -Math.sin(r.rot), () => 0, 0.9, 1) - 0.3, 0, 0.32) : 0; }
    const golpe = Math.exp(-u * 5) * Math.sin(Math.min(1, u * 9) * PI * 0.5), s = 0.010 * r.k, at = (r.atras || 0) * r.k;
    return { rot: s * Math.sin(t * 27), mira: 0.20 * golpe + s * Math.sin(t * 33 + 1), rol: 0.16 * golpe + 0.03 * r.k, fov: 9 * golpe - r.k * (7 + 9 * lim(u / 2.6, 0, 1)), x: -Math.cos(r.rot) * at, y: -0.05 * golpe, z: -Math.sin(r.rot) * at };
  }
  // segundos desde que el Eco soltó a este (o -1): se queda en el suelo y tarda en ponerse de pie
  caido(i, t) { const u = this.libres.has(i) ? t - this.libres.get(i) : -1; return u < 1.5 ? u : -1; }
  // la víctima, vista por los demás: sale hacia atrás y se queda tiesa, temblando
  retro(i, t) { const r = this.roz; if (!r || r.i !== i || r.fin) return 0; const u = t - r.t0; return Math.min(1, u * 9) * (0.42 + 0.58 * Math.exp(-u * 3)) + 0.03 * Math.sin(t * 41); }
  agua(L) { return L.vuelta ? AGUA_VUELTA : -9; }
  pintar(e, yo, dt, t, L, otros) {
    this.L = L; this.ecoV = otros?.eco;
    const llevaba = this.presa; this.presa = ['coge', 'arrastra'].includes(e.eco?.estado) ? e.eco.presa ?? llevaba : null;
    if (!e.noche && !e.sucesos?.length) return []; if ((e.noche && L.id === 'sub' && !L.brotesNoche) || (L.id === 'cota400' && !L.vuelta && e.noche?.vuelta)) this.vestir(L, e);
    const S = e.sucesos || []; if (this.n < 0) this.n = S.length ? S[S.length - 1].n : 0; if (S.length && S[S.length - 1].n < this.n - 45) this.n = 0;
    for (const s of S) { if (s.n <= this.n) continue; this.n = s.n; if ((e.t ?? 0) - s.t > 3) continue;
      if (s.tipo === 'pista') { this.pistas = this.pistas.filter((p) => t - p.t0 < 6).slice(-2); const ob = (e.objetos || []).find((o) => o.lugar === s.lugar && o.de == null && Math.hypot(o.x - s.x, o.z - s.z) < 0.6); this.pistas.push({ lugar: s.lugar, x: s.x, y: (s.y ?? ob?.y ?? 0) + 0.22, z: s.z, m: lim(s.m ?? 1, 1, 3), t0: t, sem: s.n }); }
      else if (s.tipo === 'reclamo') this.hablan.set(s.obj, t + (s.seg ?? 8));
      else if (s.tipo === 'husmea' && s.lugar === L.id) this.husmea = { id: s.escondite, t0: t };
      else if (s.tipo === 'llamatapa' && L.id === 'sub') this.temblar(0.14); else if (s.tipo === 'caida') { this.temblar(1.1); this.luces.golpe = 1; } else if (s.tipo === 'devueltos') { this.temblar(0.5); this.luces.golpe = 1; } else if ((s.tipo === 'rozado' || s.tipo === 'roce') && s.i != null) { const j = e.jugadores?.[s.i]; if (j?.lugar === L.id) { const mio = s.i === yo.i, f = mio ? 1 : Math.max(0.25, 1 - Math.hypot(j.x - yo.x, j.z - yo.z) / 9); this.roz = { i: s.i, mio, t0: t, k: 0, g: {}, rot: Math.atan2(e.eco.z - j.z, e.eco.x - j.x), fin: false }; this.temblar(mio ? 1.6 : 0.95 * f); this.luces.golpe = 1; for (let k = 0; k < 34; k++) { const a = Math.random() * 6.28, v = 0.5 + 1.6 * Math.random(); this.part.suelta(GOTA, (e.eco.x + j.x) / 2, 1.0 + 0.8 * Math.random(), (e.eco.z + j.z) / 2, Math.cos(a) * v, 0.6 + Math.random(), Math.sin(a) * v, 0.9, 0.004, 9.8); } } }
      else if (s.tipo === 'eco' && s.estado === 'aturdido' && ['arrastra', 'coge'].includes(s.antes) && e.eco?.lugar === L.id) { const de = S.findLast((q) => q.tipo === 'suelta' && q.fuerte && s.t - q.t < 1.6)?.i ?? null; if (llevaba != null) { this.libres.set(llevaba, t); if (llevaba === yo.i) this.libre = { mio: true, t0: t, de, g: {} }; } for (let k = 0; k < 26; k++) { const a = Math.random() * 6.28, v = 0.4 + 1.4 * Math.random(); this.part.suelta(GOTA, e.eco.x, 1.3 + 0.4 * Math.random(), e.eco.z, Math.cos(a) * v, 0.8 + Math.random(), Math.sin(a) * v, 0.9, 0.004, 9.8); } this.temblar(0.35); }
      else if (s.tipo === 'hilo' && s.lugar === L.id) { const mio = Math.hypot(s.x - yo.x, s.z - yo.z) < 0.8, c = e.eco?.lugar === L.id ? e.eco : { x: s.x + 1, z: s.z }, d = Math.hypot(c.x - s.x, c.z - s.z) || 1; this.tira = { t0: t, x: s.x, z: s.z, dx: (c.x - s.x) / d, dz: (c.z - s.z) / d }; if (mio) this.temblar(s.primero ? 0.5 : 0.25); for (let k = 0; k < 14; k++) this.part.suelta(ASCUA, s.x + (Math.random() - 0.5) * 0.5, 0.05 + 0.1 * Math.random(), s.z + (Math.random() - 0.5) * 0.5, 0, 0.25 + 0.3 * Math.random(), 0, 0.9, 0.003, -0.1); }
      else if (s.tipo === 'encima' && L.id === 'sub') this.pasa = { t0: t, seg: lim(s.seg || 6, 3, 8), cae: 0 };
      else if (s.tipo === 'tira' && L.id === 'sub') { const j = e.jugadores?.[s.i] || yo; this.hunde = { t0: t, x: s.i === yo.i ? yo.x : j.x, z: s.i === yo.i ? yo.z : j.z, o: otros.buzos?.pieza?.('corazon'), agua: false }; if (this.hunde.o) otros.buzos.grupo.add(this.hunde.o); }
      else if (s.tipo === 'nervio') this.temblar(L.id === 'sub' ? 1.2 : 0.8);
    }
    const sueltas = [];
    if (this.roz) { const r = this.roz, c = e.eco || {}, u = t - r.t0, v = e.jugadores?.[r.i]; if (!r.fin && (c.estado !== 'escucha' || c.lugar !== L.id || u > 4.5) && u > 0.25) { r.fin = true; r.cogido = c.estado === 'coge'; } if (!r.fin && v) { const x = r.mio ? yo.x : v.x, z = r.mio ? yo.z : v.z; const h = this.cara(c); this.fRoce.pos.set(x + (h.x - x) * 0.35, 1.25, z + (h.z - z) * 0.35); this.fRoce.cd = 0.6 * Math.min(1, u * 6); sueltas.push(this.fRoce); } else if (r.fin && !r.mio) this.roz = null; }
    // el hilo pisado se enciende bajo la bota y la luz se va corriendo hacia él
    if (this.tira) { const q = this.tira, u = t - q.t0; if (u > 1.6) this.tira = null; else { const m = Math.max(0, u - 0.25) * 5; this.fHilo.pos.set(q.x + q.dx * m, 0.22, q.z + q.dz * m); this.fHilo.cd = 3.2 * Math.min(1, u * 20) * Math.exp(-u * 1.9) * (0.75 + 0.25 * Math.sin(u * 44)); sueltas.push(this.fHilo); } }
    // algo enorme pasa por encima, de popa a proa: va soltando el óxido del techo, las lámparas ceden a su paso y al final tapa los faros
    if (this.pasa) { const q = this.pasa, u = (t - q.t0) / q.seg, x = 2 + 31.5 * u; if (u > 1.05 || L.id !== 'sub') { this.pasa = null; otros.mar?.tapa?.(0); } else { const n = 1 - lim(Math.abs(x - yo.x) / 7, 0, 1); this.temblar(0.10 + 0.34 * n * n); this.luces.golpe = Math.max(this.luces.golpe, 0.75 * n * (0.7 + 0.3 * Math.sin(t * 19))); q.cae -= dt; if (q.cae < 0 && x < 27.5) { q.cae = 0.045; const z = (Math.random() - 0.5) * 4.4; for (let k = 0; k < 5; k++) this.part.suelta(GOTA, x + (Math.random() - 0.5) * 1.4, 2.25 - z * z * 0.12, z + (Math.random() - 0.5) * 0.3, 0, -0.1, 0, 1.3, 0.0035 + 0.004 * Math.random(), 6); } otros.mar?.tapa?.(lim((x - 21) / 4, 0, 1) * lim((34 - x) / 3, 0, 1)); } }
    // el corazón al agua: vuela, entra y se hunde latiendo, cada vez más abajo. Y algo se va detrás
    if (this.hunde) { const q = this.hunde, P = L.pozo, u = t - q.t0; if (!P || u > 6.5) { q.o?.removeFromParent(); this.hunde = null; } else { const k = lim(u / 0.55, 0, 1), y = u < 0.55 ? 1.15 + (P.y - 1.15) * k * k + 0.5 * k * (1 - k) : P.y - 0.16 - 0.42 * (u - 0.55); if (q.o) { q.o.position.set(q.x + (P.x - q.x) * k, y, q.z + (P.z - q.z) * k); q.o.rotation.set(u * 2.2, u * 0.8, 0); q.o.visible = y > P.y - 0.7; }
      if (k >= 1) { if (!q.agua) { q.agua = true; this.salpica?.(1.7); this.temblar(0.35); } let lat = 0; for (let i = 0; i < 4; i++) { const w = u - 1.55 - i * 1.15; if (w > 0) lat = Math.max(lat, Math.exp(-w * 4.5) * (1 - 0.2 * i)); } this.fCor.pos.set(P.x, P.y + 0.12, P.z); this.fCor.cd = (1.2 + 6 * lat) * lim(1 - (u - 0.6) / 5.2, 0, 1); if (this.fCor.cd > 0.03) sueltas.push(this.fCor); if (u > 3 && !q.va) { q.va = true; this.salpica?.(0.4); this.sigue = true; } if (u > 5.1 && !q.queja) { q.queja = true; this.temblar(0.75); this.luces.golpe = 0.6; } } } }
    // la lucecita: un filamento que no acaba de prender. Tres intentos desiguales en 6 s, y con más fuerza cuanto más ayuda hace falta
    this.pistas = this.pistas.filter((p) => t - p.t0 < 6); this.pistas.forEach((p, i) => { const f = this.fichas[i]; if (!f || p.lugar !== L.id) return; const u = t - p.t0, tanda = Math.max(0, Math.sin(u * 1.55 + 0.35 + 0.5 * dado(p.sem))) ** 0.7, tic = dado(Math.floor(u * 17), p.sem) < 0.30 ? 0.12 : 0.65 + 0.35 * dado(Math.floor(u * 29), p.sem + 1), k = tanda * tic * Math.min(1, u * 5) * Math.min(1, (6 - u) * 2);
      f.pos.set(p.x, p.y, p.z); f.cd = [0, 1.5, 2.8, 4.6][p.m | 0] * k; if (f.cd > 0.05) { sueltas.push(f); if (k > 0.3) this.part.suelta(ASCUA, p.x, p.y, p.z, 0, 0, 0, 0.09, 0.006 + 0.005 * p.m, 0); } });
    // el reclamo: el piloto encendido y las bobinas girando mientras habla; si no, quieto y apagado
    let hablando = false; const mueve = (raiz, id) => { let q = raiz.userData.reclamo; if (!q) { q = raiz.userData.reclamo = { g: [], p: null, w: 0 }; raiz.traverse((h) => { if (h.name.startsWith('gira:')) q.g.push(h); if (h.name === 'piloto') q.p = h; }); }
      const on = (this.hablan.get(id) || 0) > t; q.w += ((on ? 3.4 : 0) - q.w) * Math.min(1, dt * (on ? 3 : 1.6)); q.g.forEach((h, i) => { h.rotation.y -= q.w * dt * (i ? 1.35 : 0.9); }); if (q.p) q.p.material = on ? materiales().encendido : materiales().apagado; return on; };
    for (const o of e.objetos || []) if (o.tipo === 'reclamo') { const suelo = otros.buzos?.grupo.getObjectByName('objeto:' + o.id); if (o.lugar === L.id && suelo && o.de == null && mueve(suelo, o.id)) { hablando = true; this.fPiloto.pos.set(o.x, (o.y || 0) + 0.20, o.z); this.fPiloto.cd = 0.34 * (0.85 + 0.15 * Math.sin(t * 31)); sueltas.push(this.fPiloto); } }
    if (!hablando) this.fPiloto.cd = 0; for (const [id, h] of this.hablan) if (h < t - 3) this.hablan.delete(id);
    // le pega la oreja a la taquilla: la hoja cede un pelo
    if (this.husmea) { const u = t - this.husmea.t0, E = L.armarios?.find((q) => q.id === this.husmea.id); if (u > 2.6 || !E) this.husmea = null; else E.o.rotateY(0.045 * Math.sin(PI * lim(u / 2.6, 0, 1)) * Math.sign(E.max || 1) * (1 + 0.35 * Math.sin(u * 23))); }
    return sueltas;
  }
}
