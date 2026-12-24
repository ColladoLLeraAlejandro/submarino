// El barco se gasta: arañazos por dentro tras la segunda parada, cosas creciendo en las juntas tras la tercera, y las mejoras del banco montadas.
import * as THREE from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { azar, campo, normaliza, textura } from './texturas.js';
import { vivificar } from './superficies.js';

let tGarra = null;
function garra() { // cuatro surcos: metal vivo en el centro, pintura levantada en los bordes
  if (tGarra) return tGarra; const n = 256, r = azar(91), prof = new Float32Array(n * n), f = normaliza(campo(n, 16, 4, 61)), col = new Uint8Array(n * n * 4), nor = new Uint8Array(n * n * 4), rm = new Uint8Array(n * n * 4);
  for (let g = 0; g < 4; g++) { let x = 50 + g * 42 + r() * 12, dx = (r() - 0.5) * 0.12; const y0 = 14 + r() * 40, y1 = n - 14 - r() * 60, w = 5 + r() * 3.5; for (let y = y0; y < y1; y++) { const k = (y - y0) / (y1 - y0); x += dx + 0.10 * Math.sin(k * 3 + g); const an = w * Math.sin(Math.min(1, k * 1.15) * Math.PI) * (0.75 + 0.5 * f[(y | 0) * n + g * 20]); for (let i = -12; i <= 12; i++) { const X = Math.round(x + i); if (X < 0 || X >= n) continue; const d = Math.abs(i) / Math.max(0.5, an); prof[(y | 0) * n + X] = Math.max(prof[(y | 0) * n + X], Math.max(0, 1.35 - d)); } } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, p = prof[i], dx = (prof[y * n + Math.min(n - 1, x + 1)] - prof[y * n + Math.max(0, x - 1)]) * 1.6, dy = (prof[Math.min(n - 1, y + 1) * n + x] - prof[Math.max(0, y - 1) * n + x]) * 1.6, l = 1 / Math.hypot(dx, dy, 1), vivo = p > 0.5; const c = vivo ? [168, 160, 148] : [70, 44, 28]; for (let k = 0; k < 3; k++) col[i * 4 + k] = c[k] * (0.7 + 0.5 * f[i]); col[i * 4 + 3] = Math.min(255, Math.max(0, (p + (f[i] - 0.5) * 0.35 - 0.12) * 5) * 255); nor[i * 4] = 127.5 + dx * l * 127; nor[i * 4 + 1] = 127.5 + dy * l * 127; nor[i * 4 + 2] = 127.5 + l * 127; nor[i * 4 + 3] = 255; rm[i * 4 + 1] = vivo ? 70 : 200; rm[i * 4 + 2] = vivo ? 255 : 0; rm[i * 4 + 3] = 255; }
  const o = { repite: false }; tGarra = new THREE.MeshStandardMaterial({ map: textura(col, n, { ...o, srgb: true }), normalMap: textura(nor, n, o), roughnessMap: textura(rm, n, o), metalness: 1, roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); tGarra.metalnessMap = tGarra.roughnessMap; return tGarra;
}
const etapa = (e) => (e.fase === 'subida' || e.fase === 'fin' || (e.noche?.vueltas || 0) >= 3 ? 2 : (e.tramo || 0) >= 3 ? 1 : 0);
export class Danos {
  constructor() { this.nivel = -1; }
  montar(L) { this.L = L; this.nivel = L.nivelDano ?? 0; L.danos ||= new THREE.Group(); if (!L.danos.parent) L.grupo.add(L.danos); }
  // nodos del GLB que solo están a veces: mejora:<id> cuando se monta, dano:2 tras la segunda parada, dano:3 en la subida
  puesto(L, que, e) {
    const [tipo, id] = que.split(':'); if (tipo === 'estado') { const [cual, pieza] = id.split('|'), ab = !!e.puertas?.[L.id]?.[pieza]?.abierta; return cual === 'abierta' ? ab : !ab; }
    const si = tipo === 'noche' ? (e.noche?.vueltas || 0) >= +id : tipo === 'mejora' ? !!e.mejoras?.includes(id) : etapa(e) >= (+id || 2) - 1;
    L.puesto ||= new Set(); if (si) L.puesto.add(que); else L.puesto.delete(que); return si;
  }
  pintar(e, dt, t, vis) {
    const L = this.L; if (!L || L.id !== 'sub') return; const n = [...(L.condicion || [])].some((x) => x.startsWith('dano:')) ? 0 : etapa(e); // si el GLB trae sus daños, los míos sobran.   // tramo 3 = tras la segunda parada; subida = tras la tercera
    const pide = Math.max(this.nivel, n);
    if (pide >= 1 && !L.conGarras) { L.conGarras = true; this.garras(L); } if (pide >= 2 && !L.conBrotes) { L.conBrotes = true; this.brotes(L); } this.nivel = L.nivelDano = pide;
    for (const q of L.danos.children) q.visible = vis.has(q.userData.sala); if (L.uCrece) L.uCrece.value = t;
  }
  garras(L) {
    const r = azar(404), rc = new THREE.Raycaster(), d = new THREE.Vector3(), o = new THREE.Vector3(), nn = new THREE.Vector3(); let puestos = 0;
    const sitios = { pozo: 5, pasillo: 4, maquinas: 3, puente: 3, camarote: 2, escucha: 2 };
    for (const [sid, cuantos] of Object.entries(sitios)) { const S = L.salas.get(sid); if (!S) continue; const fijas = L.trozos.filter((q) => q.salas.includes(sid) && /^sala:/.test(q.o.name) || q.salas.includes(sid) && /^sala:/.test(q.o.parent?.name || '')).map((q) => q.o), mat = vivificar(garra(), S, { viva: false }), gs = []; const c = S.uCajaPos.value;
      for (let k = 0, v = 0; k < cuantos && v < 30; v++) { const a = r() * Math.PI * 2; d.set(Math.cos(a), (r() - 0.35) * 0.55, Math.sin(a)).normalize(); o.copy(c); rc.set(o, d); rc.far = 5; const h = rc.intersectObjects(fijas, false)[0]; if (!h || Math.abs(h.face.normal.y) > 0.6) continue; nn.copy(h.face.normal).transformDirection(h.object.matrixWorld); if (nn.dot(d) > 0) nn.negate(); const ob = new THREE.Object3D(); ob.position.copy(h.point); ob.lookAt(h.point.clone().add(nn)); ob.rotateZ((r() - 0.5) * 1.5); const s = 0.45 + r() * 0.5; try { const g = new DecalGeometry(h.object, h.point, ob.rotation, new THREE.Vector3(s, s * 1.5, 0.18)); if (g.attributes.position.count > 3) { gs.push(g); k++; puestos++; } } catch { /* malla rara */ } }
      if (gs.length) { const q = new THREE.Mesh(mergeGeometries(gs), mat); q.userData.sala = sid; q.receiveShadow = true; q.renderOrder = 1; L.danos.add(q); } }
    return puestos;
  }
  brotes(L) { // hilos y bulbos pálidos en las juntas de pared y techo
    const r = azar(777), base = new THREE.MeshStandardMaterial({ color: 0x9a8f7e, roughness: 0.32, metalness: 0 }), fino = new THREE.MeshStandardMaterial({ color: 0x4a3a34, roughness: 0.25 });
    for (const [sid, S] of L.salas) { if (sid === 'conducto') continue; const R = S.r, B = [], H = [], n = sid === 'pozo' ? 5 : 3; for (let k = 0; k < n; k++) { const lado = (r() * 4) | 0, u = 0.15 + r() * 0.7, x = lado < 2 ? R.x0 + (R.x1 - R.x0) * u : lado === 2 ? R.x0 : R.x1, z = lado < 2 ? (lado ? R.z1 : R.z0) : R.z0 + (R.z1 - R.z0) * u, nx = lado === 2 ? 1 : lado === 3 ? -1 : 0, nz = lado === 0 ? 1 : lado === 1 ? -1 : 0, y = r() < 0.75 ? R.alto - 0.04 : 0.05, sy = y > 1 ? -1 : 1;
        for (let i = 0; i < 26; i++) { const a = (r() + r() + r() - 1.5) * 0.75, h = Math.pow(r(), 2) * 0.6, s = 0.012 + 0.055 * Math.pow(r(), 2.5) * (1 - h); B.push(new THREE.SphereGeometry(s, 10, 8).scale(1, 0.8 + r() * 0.7, 1).translate(x + nx * (0.01 + s * 0.3) + (nx ? 0 : a), y + sy * h, z + nz * (0.01 + s * 0.3) + (nz ? 0 : a))); }
        for (let i = 0; i < 14; i++) { let a = (r() - 0.5) * 0.3, h = 0; const l = 0.25 + r() * 0.9, da = (r() - 0.5) * 1.1, pts = []; for (let j = 0; j < 7; j++) { const q = 0.012 + 0.02 * r(); pts.push(new THREE.Vector3(x + nx * q + (nx ? 0 : a), y + sy * h, z + nz * q + (nz ? 0 : a))); a += (da * l) / 7 + (r() - 0.5) * 0.06; h += l / 7; } H.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.003 + r() * 0.005, 5)); } }
      const m = (g, q) => { const x = new THREE.Mesh(mergeGeometries(g), vivificar(q, S, { viva: false })); x.userData.sala = sid; x.receiveShadow = true; L.danos.add(x); }; m(B, base); m(H, fino); }
  }
}
