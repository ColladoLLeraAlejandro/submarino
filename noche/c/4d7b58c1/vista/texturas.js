// Texturas hechas por código, todas repetibles: ruido, regueros, cáusticas, forma del haz, gotas del casco y chapa de la sala de prueba.
import * as THREE from 'three';

export function azar(sem = 1) { let s = sem >>> 0 || 1; return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ruido de valor repetible, varias octavas, 0..1
export function campo(n, base, octavas, sem) {
  const f = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0; o < octavas; o++) {
    const c = base << o; if (c > n) break;
    const r = azar(sem * 131 + o * 17), g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = r();
    for (let y = 0; y < n; y++) {
      const fy = (y / n) * c, y0 = fy | 0, y1 = (y0 + 1) % c; let ty = fy - y0; ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < n; x++) {
        const fx = (x / n) * c, x0 = fx | 0, x1 = (x0 + 1) % c; let tx = fx - x0; tx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * c + x0], b = g[y0 * c + x1], d = g[y1 * c + x0], e = g[y1 * c + x1];
        f[y * n + x] += amp * (a + (b - a) * tx + (d - a) * ty + (a - b - d + e) * tx * ty);
      }
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < f.length; i++) f[i] /= tot;
  return f;
}
export function normaliza(f) { let a = 1e9, b = -1e9; for (const v of f) { if (v < a) a = v; if (v > b) b = v; } for (let i = 0; i < f.length; i++) f[i] = (f[i] - a) / (b - a); return f; }

export function textura(datos, n, { srgb = false, repite = true, m = n } = {}) {
  const t = new THREE.DataTexture(datos, n, m, THREE.RGBAFormat); t.wrapS = t.wrapT = repite ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
const junta = (n, ...c) => { const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) d[i * 4 + k] = c[k] ? Math.max(0, Math.min(255, c[k][i] * 255)) : 255; return d; };

let guardadas = null;
export function comunes() {
  if (guardadas) return guardadas;
  const n = 256;
  const ruido = textura(junta(n, normaliza(campo(n, 4, 6, 1)), normaliza(campo(n, 4, 6, 2)), normaliza(campo(n, 16, 4, 3)), normaliza(campo(n, 64, 2, 4))), n);

  // regueros: R = hilo mojado, G = altura del hilo, B = cuentas que bajan (se desplaza aparte), A = mancha ancha de humedad
  const m = 512, R = new Float32Array(m * m), G = new Float32Array(m * m), B = new Float32Array(m * m), r = azar(77), A = normaliza(campo(m, 4, 5, 9));
  const pinta = (f, x, y, rad, v) => { const q = Math.ceil(rad); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const d = Math.hypot(i, j) / rad; if (d >= 1) continue; const k = (((y + j) | 0) + m) % m * m + (((x + i) | 0) + m) % m; f[k] = Math.max(f[k], v * (1 - d * d)); } };
  for (let h = 0; h < 34; h++) {
    let x = r() * m, y = r() * m, dx = 0; const largo = 120 + r() * 380, g = 1.6 + r() * 2.6;
    for (let k = 0; k < largo; k++) { dx = dx * 0.9 + (r() - 0.5) * 0.35; x += dx; y -= 1; const v = Math.min(1, k / 30) * Math.min(1, (largo - k) / 12); pinta(R, x + m, y + m * 2, g * 1.6, v); pinta(G, x + m, y + m * 2, g, v); }
    pinta(G, x + m, y + m * 2, g * 1.7, 1); pinta(R, x + m, y + m * 2, g * 2, 1);
  }
  for (let k = 0; k < 260; k++) { const x = r() * m, y = r() * m, l = 4 + r() * 22; for (let q = 0; q < l; q++) pinta(B, x + m, y + q + m, 1 + 2.4 * (1 - q / l), 1 - q / l); }
  const chorros = textura(junta(m, R, G, B, A), m);

  // gotas sueltas (cristal del casco y condensación): RG = normal, B = máscara
  const gd = new Uint8Array(m * m * 4), alt = new Float32Array(m * m), rg = azar(5);
  for (let k = 0; k < 900; k++) { const x = rg() * m, y = rg() * m, s = 1.5 + 13 * Math.pow(rg(), 5); const q = Math.ceil(s); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const d = Math.hypot(i, j * (0.82 + 0.1 * Math.sign(j))) / s; if (d >= 1) continue; const c = (((y + j) | 0) + m) % m * m + (((x + i) | 0) + m) % m; alt[c] = Math.max(alt[c], Math.sqrt(1 - d * d) * s * 0.55); } }
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = y * m + x, dx = alt[y * m + (x + 1) % m] - alt[y * m + (x + m - 1) % m], dy = alt[((y + 1) % m) * m + x] - alt[((y + m - 1) % m) * m + x]; gd[i * 4] = Math.max(0, Math.min(255, 128 + dx * 40)); gd[i * 4 + 1] = Math.max(0, Math.min(255, 128 + dy * 40)); gd[i * 4 + 2] = Math.min(255, alt[i] * 120); gd[i * 4 + 3] = 255; }
  const gotas = textura(gd, m);

  // cáusticas: filo de células deformadas (repetible)
  const c = 256, pts = [], rc = azar(21); for (let i = 0; i < 46; i++) pts.push([rc() * c, rc() * c]);
  const w1 = campo(c, 4, 3, 31), w2 = campo(c, 4, 3, 32), caus = new Float32Array(c * c);
  for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) {
    const i = y * c + x, px = x + (w1[i] - 0.5) * 60, py = y + (w2[i] - 0.5) * 60; let a = 1e9, b = 1e9;
    for (const [qx, qy] of pts) { let dx = Math.abs(px - qx) % c, dy = Math.abs(py - qy) % c; if (dx > c / 2) dx = c - dx; if (dy > c / 2) dy = c - dy; const d = Math.hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    caus[i] = Math.pow(Math.max(0, 1 - (b - a) / 17), 3.2) + 0.12 * Math.max(0, 1 - a / 30);
  }
  const causticas = textura(junta(c, caus, caus, caus), c);

  // forma del haz: foco de reflector viejo, con aro, grietas de brillo y borde sucio
  const k = 512, ck = new Uint8Array(k * k * 4), nk = normaliza(campo(k, 8, 5, 41)), na = campo(k, 32, 2, 42);
  for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) {
    const u = (x + 0.5) / k * 2 - 1, v = (y + 0.5) / k * 2 - 1, d = Math.hypot(u * 1.02, v) + (nk[y * k + x] - 0.5) * 0.045, a = Math.atan2(v, u);
    const centro = Math.exp(-d * d * 15) * 1.0, medio = Math.exp(-d * d * 3.6) * 0.40, aro = Math.exp(-Math.pow((d - 0.5) / 0.05, 2)) * 0.055, aro2 = Math.exp(-Math.pow((d - 0.80) / 0.055, 2)) * 0.05;
    const estria = 1 + 0.07 * Math.sin(a * 9 + 1.3) * Math.min(1, d * 2) + 0.05 * Math.sin(a * 23) * d;
    const borde = 1 - THREE.MathUtils.smoothstep(d, 0.80, 0.97), s = (centro + medio + aro + aro2) * estria * (0.88 + 0.24 * na[y * k + x]) * borde;
    const q = Math.max(0, Math.min(1, s)), i = (y * k + x) * 4;
    // se guarda en raíz para no hacer escalones en la parte tenue (la textura es sRGB)
    const g = (z) => Math.round(255 * Math.pow(Math.max(0, Math.min(1, z)), 1 / 2.2));
    ck[i] = g(q); ck[i + 1] = g(q * (0.965 - 0.05 * d)); ck[i + 2] = g(q * (0.90 - 0.16 * d)); ck[i + 3] = 255;
  }
  const haz = textura(ck, k, { srgb: true, repite: false });
  guardadas = { ruido, chorros, gotas, causticas, haz }; return guardadas;
}

// Chapa pintada de la sala de prueba: cuerpo de abajo verde plomo, de arriba crema tabaco, óxido en los bordes. v = altura (0..1 → 0..2.4 m)
export function chapa(tipo = 'pared', n = 512) {
  const r = azar(tipo.length * 7 + 3), g = normaliza(campo(n, 4, 7, 51)), f = normaliza(campo(n, 32, 4, 52)), m2 = normaliza(campo(n, 8, 6, 53)), alt = new Float32Array(n * n), col = new Uint8Array(n * n * 4), rm = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4);
  const remaches = []; if (tipo !== 'suelo') for (let i = 0; i < 16; i++) { remaches.push([(i + 0.5) * n / 16, n * 0.012 + 6], [(i + 0.5) * n / 16, n * 0.52]); remaches.push([8, (i + 0.5) * n / 16]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, v = y / n; let h = f[i] * 0.10 + g[i] * 0.25, junta = 0;
    if (tipo === 'suelo') { const a = ((x + y) % 64) - 32, b = ((x - y + n * 4) % 64) - 32, cel = (Math.floor((x + y) / 64) + Math.floor((x - y + n * 4) / 64)) & 1; const d = cel ? Math.hypot(a / 22, b / 5) : Math.hypot(a / 5, b / 22); h += Math.max(0, 1 - d * d) * 0.55; }
    else { junta = Math.max(0, 1 - Math.min(x, n - x) / 5) + Math.max(0, 1 - Math.abs(y - n * 0.5) / 5); h -= junta * 0.8; }
    alt[i] = h;
    const des = Math.max(0, Math.min(1, (g[i] * 0.55 + f[i] * 0.45 - (tipo === 'suelo' ? 0.42 : 0.60) + junta * 0.22 + (v < 0.09 ? (0.09 - v) * 2.6 : 0)) * 14)), ox = Math.max(0, Math.min(1, des * (0.4 + m2[i])));
    let c = tipo === 'suelo' ? [44, 47, 45] : tipo === 'techo' ? [150, 141, 110] : v < 0.5 ? [58, 78, 66] : [158, 146, 108];
    const suc = 0.62 + 0.5 * m2[i], met = des > 0.75 && f[i] > 0.62 ? 1 : 0, o = [96 + f[i] * 40, 48 + f[i] * 20, 24];
    for (let k = 0; k < 3; k++) { let z = c[k] * suc; z += (o[k] * (0.5 + 0.6 * f[i]) - z) * ox; if (met) z = 105 + f[i] * 40; col[i * 4 + k] = z; }
    col[i * 4 + 3] = 255; alt[i] -= des * 0.16;
    rm[i * 4] = 255; rm[i * 4 + 1] = 255 * Math.min(1, met ? 0.34 : ox > 0.4 ? 0.86 : 0.36 + 0.34 * m2[i]); rm[i * 4 + 2] = met ? 230 : tipo === 'suelo' && ox < 0.4 ? 120 : 0; rm[i * 4 + 3] = 255;
  }
  for (const [rx, ry] of remaches) for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const d = Math.hypot(i, j) / 6.5; if (d < 1) { const k = ((ry + j + n) | 0) % n * n + ((rx + i + n) | 0) % n; alt[k] += Math.sqrt(1 - d * d) * 0.9; } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, dx = (alt[y * n + (x + 1) % n] - alt[y * n + (x + n - 1) % n]) * 2.2, dy = (alt[((y + 1) % n) * n + x] - alt[((y + n - 1) % n) * n + x]) * 2.2, l = 1 / Math.hypot(dx, dy, 1); nor[i * 4] = 127.5 - dx * l * 127.5; nor[i * 4 + 1] = 127.5 - dy * l * 127.5; nor[i * 4 + 2] = 127.5 + l * 127.5; nor[i * 4 + 3] = 255; }
  const rug = textura(rm, n); return { map: textura(col, n, { srgb: true }), normalMap: textura(nor, n), roughnessMap: rug, metalnessMap: rug };
}
