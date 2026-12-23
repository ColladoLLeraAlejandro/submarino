// El nervio de La Grieta mientras lo cortan. Todo sale del estado.
import * as THREE from 'three';

const PI = Math.PI, lim = (x, a, b) => Math.max(a, Math.min(b, x)), sua = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Nueve cordones trenzados en dos mallas del modelo. Según «golpe» se van soltando uno a uno, a mitad revientan dos a la vez con un tirón, y los
// cabos se encogen hacia el suelo y el techo. Se mueven los puntos en la memoria, solo mientras alguien corta: ni mallas ni sombreadores nuevos.
const SUELTA = [0.05, 0.15, 0.26, 0.37, 0.5, 0.5, 0.64, 0.78, 0.90], TURNO = [4, 0, 7, 2, 5, 8, 1, 6, 3], LADOS = 7;
export function montarNervios(L) {
  L.nervios = []; for (const [n, raiz] of L.piezas) {
    const id = n.split(':')[1], c = L.mapa.cosas.find((q) => q.id === id); if (c?.tipo !== 'nervio') continue; const N = { id, c, mallas: [], g: 0, sac: 0, quieto: false }; let nodo = null; raiz.traverse((o) => { if ((o.userData?.name || o.name).startsWith('estado:cerrada')) nodo ||= o; });
    nodo?.traverse((o) => { if (!o.isMesh || !o.geometry.index) return; const g = o.geometry, p = g.attributes.position, ix = g.index, de = Array.from({ length: p.count }, (_, i) => i), jefe = (i) => { while (de[i] !== i) i = de[i] = de[de[i]]; return i; };
      for (let i = 0; i < ix.count; i += 3) { const a = jefe(ix.getX(i)); de[jefe(ix.getX(i + 1))] = a; de[jefe(ix.getX(i + 2))] = a; } const trozos = new Map(); for (let i = 0; i < p.count; i++) { const k = jefe(i); if (!trozos.has(k)) trozos.set(k, []); trozos.get(k).push(i); }
      const p0 = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { p0[i * 3] = p.getX(i); p0[i * 3 + 1] = p.getY(i); p0[i * 3 + 2] = p.getZ(i); }
      const cordones = [], anillos = []; for (const v of trozos.values()) { const ys = v.map((i) => p0[i * 3 + 1]), alto = Math.max(...ys) - Math.min(...ys); if (alto > 0.4 && v.length % LADOS === 0) { const A = []; for (let i = 0; i < v.length; i += LADOS) { const q = v.slice(i, i + LADOS), m = [0, 1, 2].map((k) => q.slice(0, -1).reduce((s, j) => s + p0[j * 3 + k], 0) / (LADOS - 1)); A.push({ v: q, m }); } if (A[0].m[1] > A[A.length - 1].m[1]) A.reverse(); cordones.push(A); } else if (alto < 0.2) anillos.push({ v, y: ys.reduce((a, b) => a + b, 0) / ys.length }); }
      g.computeBoundingSphere(); g.boundingSphere.radius += 0.45; g.computeBoundingBox(); g.boundingBox.expandByScalar(0.45); g.setAttribute('position', new THREE.BufferAttribute(p0.slice(), 3).setUsage(THREE.DynamicDrawUsage)); g.userData.suelta = true; N.mallas.push({ g, p0, cordones, anillos }); });
    let k = 0; for (const M of N.mallas) for (const A of M.cordones) { const q = TURNO[k++ % 9]; A.gi = SUELTA[q]; A.c = 3 + (q % 2); A.giro = q % 3 - 1; }
    if (k) L.nervios.push(N);
  }
}
function deshaz(N, g, t, tira) {
  for (const { g: G, p0, cordones, anillos } of N.mallas) {
    const P = G.attributes.position.array; P.set(p0);
    for (const A of cordones) { const n = A.length - 1, c = Math.min(A.c, n - 2), k = sua(A.gi, A.gi + 0.07, g), pela = 1 - 0.6 * sua(A.gi - 0.11, A.gi, g), y0 = A[0].m[1], y1 = A[n].m[1], l = Math.hypot(A[c].m[0], A[c].m[2]) || 1, ox = A[c].m[0] / l, oz = A[c].m[2] / l;
      for (let j = 0; j <= n; j++) { const { v, m } = A[j], u = j / n, panza = Math.sin(PI * u), abajo = j <= c, a = abajo ? j / c : (n - j) / (n - c - 1), corte = j === c || j === c + 1; let r = (1 - 0.25 * g * panza) * (corte ? pela * (1 - lim(k * 6, 0, 1)) : 1), x = m[0] * (1 + 0.45 * g * panza), y = m[1], z = m[2] * (1 + 0.45 * g * panza);
        if (k > 0) { const f = k * a * a * (abajo ? 0.17 : 0.11); x += ox * f - oz * A.giro * f * 0.6; z += oz * f + ox * A.giro * f * 0.6; y = abajo ? y0 + (y - y0) * (1 - 0.40 * k) - 0.12 * k * a ** 4 : y1 - (y1 - y) * (1 - 0.45 * k); }
        x += tira * panza * Math.sin(t * 41 + A.gi * 20); z += tira * panza * Math.cos(t * 37 + A.gi * 9); for (const i of v) { P[i * 3] = x + (p0[i * 3] - m[0]) * r; P[i * 3 + 1] = y + (p0[i * 3 + 1] - m[1]) * r; P[i * 3 + 2] = z + (p0[i * 3 + 2] - m[2]) * r; } } }
    const k = sua(0.5, 0.57, g); if (k > 0) for (const { v, y } of anillos) for (const i of v) { const e = 1 + 0.35 * k; P[i * 3] *= e; P[i * 3 + 2] *= e; P[i * 3 + 1] += k * ((y < 0 ? -0.24 : 0.30) + 0.35 * p0[i * 3] * (y < 0 ? 1 : -1)); }
    G.attributes.position.needsUpdate = true;
  }
}
export function pintarNervios(L, e, yo, dt, t, vis, { polvo, tiembla }) {
  if (!L.nervios?.length) return; const pt = e.puertas?.[L.id] || {}, seguido = L.tNervio != null && t >= L.tNervio && t - L.tNervio < 0.6; L.tNervio = t;
  for (const N of L.nervios) {
    const E = pt[N.id], g = E?.abierta ? N.g : lim(E?.golpe || 0, 0, 1); if (E?.abierta) continue; const d = Math.hypot(yo.x - N.c.x, yo.z - N.c.z);
    if (seguido && N.g < 0.5 && g >= 0.5) { N.sac = 1; tiembla(0.9 * lim(1 - d / 9, 0, 1)); polvo(N.c.x, 2.0, N.c.z, 18); } N.sac = Math.max(0, N.sac - dt * 1.7);
    const usa = g > 0 && (e.jugadores || []).some((j) => j.usando === N.id), tira = 0.045 * N.sac * N.sac + (usa ? 0.0035 + 0.004 * g : 0); if (Math.abs(g - N.g) < 1e-5 && !tira && N.quieto) continue;
    if (!vis.has(N.c.sala)) { N.g = g; N.quieto = false; continue; } N.g = g; N.quieto = !tira; deshaz(N, g, t, tira);
  }
}
