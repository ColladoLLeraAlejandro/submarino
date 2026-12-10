// Submarino · el mar y el barco por fuera, en la dirección D («juguete en el abismo»): un juguete de hojalata de colores
// en un mar negro y enorme. Lo usa exterior.js. Solo dibujo: las reglas (por dónde se anda, el cable, el aire) siguen
// en logica.js y buzo.js.
// Mundo: x hacia delante (proa), y = −profundidad, z de lado. El barco, en coordenadas del submarino (su centro en 0).
import * as THREE from 'three';
import { fondoNat } from './logica.js';

const { PI, sin, cos, abs, min, max } = Math;
import { luz } from './miedo.js';
export const MAR = luz('fuera')?.mar ?? { niebla: 0x04121e, arriba: 0x0f3a5c, medio: 0x061a2b, abajo: 0x010407 };

// ---------------------------------------------------------------- materiales y ayudas
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.35, ...o });
const L = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
const halo = (color, op) => new THREE.MeshBasicMaterial({ color, map: punto(), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const textura = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let semilla = 7; const az = () => { semilla = (semilla * 1664525 + 1013904223) | 0; return ((semilla >>> 0) % 100000) / 100000; };
function punto() { const [c, g] = lienzo(32, 32), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return textura(c); }

// Funde todas las piezas de un grupo por material: cientos de piezas pasan a ser una llamada de dibujo por material.
// Lo que tenga userData.suelto (lo que se mueve o se enciende y apaga) se deja aparte.
export function fundir(raiz) {
  raiz.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert(), porMat = new Map(), sueltos = [];
  raiz.traverse((o) => { if (o === raiz) return; if (o.userData.suelto) { sueltos.push(o); return; }
    for (let p = o.parent; p && p !== raiz; p = p.parent) if (p.userData.suelto) return;
    if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    (porMat.get(o.material) || porMat.set(o.material, []).get(o.material)).push(g); });
  const g = new THREE.Group();
  for (const [mat, gs] of porMat) { let n = 0; for (const x of gs) n += x.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let i = 0;
    for (const x of gs) { pos.set(x.attributes.position.array, i * 3); nor.set(x.attributes.normal.array, i * 3); uv.set(x.attributes.uv.array, i * 2); i += x.attributes.position.count; x.dispose(); }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); b.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); b.computeBoundingSphere();
    g.add(new THREE.Mesh(b, mat)); }
  for (const s of sueltos) { const m = new THREE.Matrix4().multiplyMatrices(inv, s.matrixWorld); s.parent.remove(s); m.decompose(s.position, s.quaternion, s.scale); g.add(s); }
  return g;
}
function kit(p0) {
  const pon = (geo, mat, x = 0, y = 0, z = 0, p = p0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  return { pon,
    caja: (w, h, d, mat, x, y, z, p) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p),
    cil: (r, h, mat, x, y, z, p, seg = 12, r2 = r) => pon(new THREE.CylinderGeometry(r2, r, h, seg), mat, x, y, z, p),
    bola: (r, mat, x, y, z, p, seg = 10) => pon(new THREE.SphereGeometry(r, seg, Math.max(4, seg * 0.6 | 0)), mat, x, y, z, p),
    toro: (r, t, mat, x, y, z, p, arco = PI * 2, seg = 20) => pon(new THREE.TorusGeometry(r, t, 6, seg, arco), mat, x, y, z, p) };
}
const grupo = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

// ---------------------------------------------------------------- el barco por fuera
// Medidas del de dentro (escena.js y barco.js): 22 m de proa (x interior 0) a popa (x interior 22), casco en tubo de 2,8 m
// de radio, torreta sobre x interior 11,3. Fuera: x = 11 − x interior; la PUERTA AL MAR (fondo de la esclusa, x interior
// 21,6) queda en x = −10,6, a 1,2 m por debajo del centro: justo donde buzo.js ancla el cable (ancla()).
export const BARCO = { R: 2.8, eje: 0.3, popa: -10.6, proa: 11.45, torreta: -0.3, puerta: { x: -10.6, y: -1.2 } };
export function barcoFuera() {
  const raiz = new THREE.Group(), k = kit(raiz), R = BARCO.R, Y = BARCO.eje;
  // esmalte de juguete: poco metal (sin reflejos que copiar, el metal se ve negro) y un poco de brillo propio, para que en lo
  // oscuro el juguete se lea como en la lámina D
  const esm = (c, e = 0.12) => M(c, { roughness: 0.35, metalness: 0.12, emissive: c, emissiveIntensity: e });
  const laton = M(0xd9a441, { roughness: 0.3, metalness: 0.55, emissive: 0x6a4a10, emissiveIntensity: 0.35 }), oscuro = M(0x1f3b3a, { roughness: 0.5 }), rojo = esm(0xd8402f), crema = esm(0xefe3bf, 0.08);
  const ambar = L(0xffb24a, { fog: false }), brilloAmbar = halo(0xffb24a, 0.55);
  // casco torneado: popa achatada (ahí está la esclusa), cuerpo en tubo y proa roma; verde arriba, rojo abajo, con tracas y remaches
  const [cv, g] = lienzo(1024, 512); g.fillStyle = '#1d8a82'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#b8362a'; g.fillRect(90, 0, 330, 512); g.fillStyle = '#efe3bf'; g.fillRect(70, 0, 20, 512); g.fillRect(420, 0, 20, 512);
  g.strokeStyle = 'rgba(8,20,22,.55)'; g.lineWidth = 3; for (let y = 0; y < 512; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); for (let x = 8; x < 1024; x += 20) { g.fillStyle = 'rgba(8,20,22,.5)'; g.beginPath(); g.arc(x, y + 7, 2.4, 0, 7); g.fill(); } }
  for (let x = 0; x < 1024; x += 128) for (let y = 0; y < 512; y += 92) { g.beginPath(); g.moveTo(x + (y % 184 ? 64 : 0), y); g.lineTo(x + (y % 184 ? 64 : 0), y + 46); g.stroke(); }
  for (let n = 0; n < 40; n++) { g.fillStyle = `rgba(110,60,30,${0.08 + az() * 0.2})`; g.fillRect(az() * 1024, az() * 512, 4 + az() * 10, 30 + az() * 90); }
  const perfil = [[0.01, -10.62], [1.7, -10.62], [2.05, -10.5], [2.35, -9.4], [2.6, -8], [2.78, -6.4], [2.8, -5], [2.8, 6.2], [2.66, 8.2], [2.3, 9.6], [1.7, 10.6], [0.95, 11.2], [0.3, 11.42], [0.01, 11.45]].map(([r, y]) => new THREE.Vector2(r, y));
  const lg = new THREE.LatheGeometry(perfil, 40); lg.rotateZ(-PI / 2); const pintura = textura(cv); k.pon(lg, M(0xffffff, { map: pintura, roughness: 0.4, metalness: 0.12, emissive: 0xffffff, emissiveMap: pintura, emissiveIntensity: 0.13 }), 0, Y, 0);
  for (const x of [-7.6, -4.4, -1.2, 2, 5.2]) k.toro(R + 0.03 - (x < -7 ? 0.1 : 0), 0.06, laton, x, Y, 0, raiz, PI * 2, 40).rotation.y = PI / 2;
  // tanques de lastre a los costados
  for (const s of [-1, 1]) { const t = k.pon(new THREE.CapsuleGeometry(0.8, 8, 4, 12), rojo, 1.0, Y - 1.2, s * 2.4); t.rotation.z = PI / 2; t.scale.z = 0.55; for (const x of [-2.5, 1, 4.5]) k.toro(0.82, 0.04, crema, x, Y - 1.2, s * 2.4).rotation.y = PI / 2; }
  // la torreta: planta de estadio, barandilla, periscopio, lanzabengalas, antena y un salvavidas
  const st = new THREE.Shape(); st.absarc(-1.4, 0, 0.9, PI / 2, PI * 1.5); st.absarc(1.4, 0, 0.9, -PI / 2, PI / 2); const tg = new THREE.ExtrudeGeometry(st, { depth: 2.1, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 8, bevelSegments: 1 }); tg.rotateX(-PI / 2);
  const to = grupo(raiz, BARCO.torreta, Y + R - 0.5, 0); k.pon(tg, crema, 0, 0, 0, to);
  const br = new THREE.Shape(); br.absarc(-1.4, 0, 0.98, PI / 2, PI * 1.5); br.absarc(1.4, 0, 0.98, -PI / 2, PI / 2); const pts = br.getPoints(16).map((p) => new THREE.Vector3(p.x, 2.75, -p.y));
  k.pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.03, 4, true), laton, 0, 0, 0, to); for (let n = 0; n < pts.length; n += 3) k.cil(0.02, 0.6, laton, pts[n].x, 2.45, pts[n].z, to, 4);
  k.caja(2.9, 0.22, 2.0, rojo, 0, 1.5, 0, to).scale.z = 0.94;
  for (const s of [-1, 1]) for (const x of [-0.9, 0, 0.9]) { k.toro(0.2, 0.045, laton, x, 0.95, s * 0.95, to, PI * 2, 14); k.pon(new THREE.CircleGeometry(0.19, 12), ambar, x, 0.95, s * 0.96, to).rotation.y = s > 0 ? 0 : PI; }
  k.cil(0.09, 2.8, oscuro, 0.6, 3.5, 0.1, to, 8); k.caja(0.16, 0.16, 0.34, oscuro, 0.72, 4.85, 0.1, to); k.cil(0.06, 1.7, oscuro, -0.3, 3.0, -0.3, to, 6);
  const lb = k.cil(0.12, 1.1, rojo, -1.3, 2.7, 0.2, to, 10); lb.rotation.z = 0.6; k.cil(0.018, 3.6, laton, -1.9, 3.9, -0.4, to, 4);
  k.toro(0.3, 0.09, rojo, 2.32, 1.3, 0, to, PI * 2, 16).rotation.y = PI / 2;
  // cubierta de tablas y pasamanos por el lomo
  k.caja(14, 0.06, 1.1, M(0xb5763a, { roughness: 0.8, metalness: 0 }), 0.6, Y + R - 0.02, 0); for (const s of [-1, 1]) { k.cil(0.025, 13, laton, 0.6, Y + R + 0.55, s * 0.62, raiz, 4).rotation.z = PI / 2; for (let x = -5.5; x <= 7; x += 2.5) k.cil(0.02, 0.6, laton, x, Y + R + 0.25, s * 0.62, raiz, 4); }
  // proa: el foco en su jaula, la cúpula del sonar bajo la barbilla y el ancla
  const fo = grupo(raiz, 10.4, -0.8, 0); fo.rotation.z = -0.45; k.cil(0.34, 0.5, oscuro, 0, 0, 0, fo, 14, 0.22).rotation.z = PI / 2; for (let n = 0; n < 3; n++) k.toro(0.35, 0.015, laton, 0.3, 0, 0, fo, PI, 10).rotation.set(n * PI / 3, PI / 2, 0);
  const cristal = k.pon(new THREE.CircleGeometry(0.31, 14), L(0xfff0d0, { fog: false }), 0.26, 0, 0, fo); cristal.rotation.y = PI / 2; cristal.userData.suelto = true; cristal.userData.foco = true;
  k.pon(new THREE.SphereGeometry(0.9, 14, 6, 0, PI * 2, PI / 2, PI / 2), laton, 7.4, Y - R + 0.3, 0); k.toro(0.9, 0.06, oscuro, 7.4, Y - R + 0.3, 0).rotation.x = PI / 2;
  const an = grupo(raiz, 9.4, Y - 0.1, 2.0); an.rotation.set(0.2, -0.5, -0.2); k.cil(0.05, 1.0, oscuro, 0, 0, 0, an, 6); k.toro(0.4, 0.06, oscuro, 0, -0.35, 0, an, PI, 10).rotation.z = PI; k.caja(0.6, 0.07, 0.07, oscuro, 0, 0.42, 0, an);
  // (los ojos de buey van aparte, en ojosFuera(): donde los pone casco.js por dentro)
  // popa: timones en cruz, dos hélices en su aro a los lados de la esclusa, y la llave de dar cuerda en el lomo
  const al = new THREE.Shape(); al.moveTo(0, 0); al.lineTo(2.2, 0); al.lineTo(1.9, 1.5); al.lineTo(1.0, 1.8); al.lineTo(0, 0.5); const ag = new THREE.ExtrudeGeometry(al, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }); ag.translate(-2.2, 0, -0.05);
  const aleta = (rx) => { const f = grupo(raiz, -7.6, Y, 0); f.rotation.x = rx; const a = k.pon(ag, rojo, 0, R - 0.45, 0, f); a.scale.y = 0.9; }; aleta(0); aleta(PI / 2); aleta(-PI / 2);
  const helices = [];
  for (const s of [-1, 1]) { const h = grupo(raiz, -10.25, Y + 0.7, s * 1.75); k.toro(0.85, 0.08, oscuro, 0, 0, 0, h, PI * 2, 24).rotation.y = PI / 2; k.cil(0.08, 1.4, oscuro, 0.6, 0, -s * 0.5, h, 6).rotation.set(PI / 2, 0, 0.3);
    const p = grupo(h, 0, 0, 0); p.userData.suelto = true; helices.push(p); k.pon(new THREE.ConeGeometry(0.18, 0.5, 10), laton, -0.15, 0, 0, p).rotation.z = PI / 2;
    for (let n = 0; n < 4; n++) { const q = grupo(p, 0, 0, 0); q.rotation.x = n * PI / 2; const pa = k.pon(new THREE.SphereGeometry(0.35, 8, 6), laton, 0, 0.42, 0, q); pa.scale.set(0.12, 1.2, 0.7); pa.rotation.y = 0.6; } }
  const llave = grupo(raiz, -3.8, Y + R + 0.05, 0); llave.userData.suelto = true; k.cil(0.16, 1.2, laton, 0, 0.6, 0, llave, 10); for (const s of [-1, 1]) k.toro(0.55, 0.14, laton, s * 0.6, 1.3, 0, llave, PI * 2, 18);
  // la PUERTA AL MAR, en el espejo de popa: collar de latón, hueco, la tapa abombada abierta a babor y el farol
  const P = BARCO.puerta, pz = grupo(raiz, P.x, P.y, 0); pz.rotation.y = -PI / 2;   // mira hacia popa (−x)
  const col = new THREE.CylinderGeometry(0.78, 0.84, 0.4, 20, 1, true); col.rotateX(PI / 2); k.pon(col, crema, 0, 0, 0.12, pz); k.toro(0.8, 0.07, laton, 0, 0, 0.3, pz); for (let n = 0; n < 8; n++) k.bola(0.05, laton, cos(n * PI / 4) * 0.92, sin(n * PI / 4) * 0.92, 0.08, pz, 6);
  const hueco = k.pon(new THREE.CircleGeometry(0.76, 18), L(0x0a1218), 0, 0, 0.02, pz); hueco.userData.suelto = true; hueco.userData.hueco = true;
  const tapa = grupo(pz, -0.82, 0, 0.32); tapa.userData.suelto = true; tapa.userData.tapa = true; const td = k.pon(new THREE.SphereGeometry(1.0, 16, 6, 0, PI * 2, 0, 0.75), crema, 0.82, 0, -0.62, tapa); td.rotation.x = -PI / 2; k.toro(0.22, 0.04, laton, 0.82, 0, 0.12, tapa, PI * 2, 12);
  const farol = grupo(raiz, P.x - 0.15, P.y + 1.15, 0.75); k.cil(0.09, 0.22, oscuro, 0, 0.17, 0, farol, 8); const fl = k.bola(0.1, L(0xffd890, { fog: false }), 0, 0, 0, farol, 10); fl.userData.suelto = true; fl.userData.farol = true; for (let n = 0; n < 3; n++) k.toro(0.12, 0.012, laton, 0, 0, 0, farol, PI * 2, 10).rotation.y = n * PI / 3;
  // peldaños bajo la puerta y parches de chatarra de otro color
  for (let n = 0; n < 2; n++) k.caja(0.06, 0.05, 0.6, laton, P.x - 0.05, P.y - 0.95 - n * 0.35, 0);
  for (const [x, a, c] of [[3.2, 0.95, 0xc9a24a], [-3.6, 0.2, 0x8d9aa3], [6, -0.2, 0xefe3bf]]) { const p = grupo(raiz, x, Y + sin(a) * (R + 0.02), cos(a) * (R + 0.02)); p.rotation.x = -a + PI / 2; k.caja(0.9, 0.04, 0.7, esm(c, 0.08), 0, 0, 0, p).rotation.y = 0.15; }
  const hecho = fundir(raiz);
  hecho.userData.helices = hecho.children.filter((o) => o.userData.suelto && o.children.length && !o.userData.tapa && o.position.x < -9);
  hecho.userData.llave = hecho.children.find((o) => o.userData.suelto && Math.abs(o.position.x + 3.8) < 0.01);
  hecho.userData.tapa = hecho.children.find((o) => o.userData.tapa);
  hecho.userData.hueco = hecho.children.find((o) => o.userData.hueco);
  hecho.userData.farol = hecho.children.find((o) => o.userData.farol);
  hecho.userData.foco = hecho.children.find((o) => o.userData.foco);
  return hecho;
}

// Los ojos de buey por fuera, en el mismo sitio que por dentro: uno por sala de arriba, en el lado que eligió escena.js
// para casco.js (globalThis.__casco.ojos: { x interior, lado, y sobre el suelo de arriba }). Por dentro, proa es x 0 y
// el barco está girado media vuelta respecto al de fuera: x fuera = 11 − x, z fuera = −z.
// Si aún no hay casco montado (nunca debería pasar fuera), los del reparto de siempre: sonar y camarote a babor, timón y
// máquinas a estribor.
const CY_DENTRO = 0.2;   // el eje del tubo por dentro (casco.js), sobre el suelo de arriba
export const OJOS_SIEMPRE = [{ x: 3, lado: 1, y: 1.45 }, { x: 9, lado: -1, y: 1.45 }, { x: 14, lado: 1, y: 1.45 }, { x: 19, lado: -1, y: 1.45 }];
export function ojosFuera(lista) {
  const raiz = new THREE.Group(), k = kit(raiz), R = BARCO.R, Y = BARCO.eje, r = 0.38;
  const laton = M(0xd9a441, { roughness: 0.3, metalness: 0.55, emissive: 0x6a4a10, emissiveIntensity: 0.35 }), ambar = L(0xffb24a, { fog: false }), brilloAmbar = halo(0xffb24a, 0.55);
  for (const o of lista) { const a = Math.asin(max(-0.95, min(0.95, (o.y - CY_DENTRO) / R))), z = -Math.sign(o.lado);
    const g = grupo(raiz, 11 - o.x, Y + sin(a) * (R + 0.01), z * cos(a) * (R + 0.01)); g.lookAt(g.position.x, Y + sin(a) * 9, z * cos(a) * 9);
    k.toro(r, r * 0.17, laton, 0, 0, 0, g, PI * 2, 16); k.pon(new THREE.CircleGeometry(r * 0.95, 14), ambar, 0, 0, 0.02, g); k.pon(new THREE.CircleGeometry(r * 2.4, 14), brilloAmbar, 0, 0, 0.06, g); }
  return fundir(raiz);
}

// ---------------------------------------------------------------- el agua: fondo de color, paredes lejanas, nieve y lo que pasa
// El fondo que se pisa sale de fondoNat() (logica.js): a lo largo del cable (|z| < 32, el buzo no llega más lejos) la
// altura es exactamente la de las reglas, con rizos de arena de unos centímetros. Más allá suben las paredes del cañón.
const LIBRE = 32;
export function alturaVista(x, z, sem) {
  const base = -fondoNat(x, sem), rizo = 0.05 * sin(x * 2.1 + sin(z * 0.7) * 1.5) * cos(z * 0.4 + x * 0.2);
  const a = abs(z); if (a <= LIBRE) return base + rizo;
  const f = (a - LIBRE) / 14, lado = z > 0 ? 1 : -1;
  return base + rizo + f * f * 9 + max(0, f - 1) * (6 + 3 * sin(x * 0.07 + lado * 2)) * (1 + 0.4 * sin(x * 0.23 + lado));
}
export function montarAgua(escena, sem) {
  semilla = sem * 13 + 5;
  const X0 = -24, X1 = 424, zs = [];
  for (let z = -LIBRE; z <= LIBRE; z += 2) zs.push(z);
  for (const z of [36, 41, 47, 54, 62, 72, 84, 100]) { zs.push(z); zs.unshift(-z); }
  const nx = Math.round((X1 - X0) / 1.6), nz = zs.length, pos = new Float32Array((nx + 1) * nz * 3), col = new Float32Array((nx + 1) * nz * 3), uv = new Float32Array((nx + 1) * nz * 2), idx = [];
  const arena = new THREE.Color(0x8a9a92), oscura = new THREE.Color(0x46555a), roca = new THREE.Color(0x141c20), c = new THREE.Color();
  for (let i = 0; i <= nx; i++) for (let j = 0; j < nz; j++) {
    const x = X0 + (X1 - X0) * i / nx, z = zs[j], y = alturaVista(x, z, sem), k = (i * nz + j) * 3; pos[k] = x; pos[k + 1] = y; pos[k + 2] = z; uv[(i * nz + j) * 2] = x / 4; uv[(i * nz + j) * 2 + 1] = z / 4;
    const mancha = 0.5 + 0.5 * sin(x * 0.31 + z * 0.17) * cos(z * 0.23 - x * 0.07), sube = min(1, max(0, (abs(z) - LIBRE) / 10));
    c.copy(arena).lerp(oscura, mancha * 0.6).lerp(roca, sube); col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b; }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz - 1; j++) { const a = i * nz + j, b = a + 1, d = a + nz, e = d + 1; idx.push(a, b, d, b, e, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // rizos de arena pintados (no cambian la altura): una textura que se repite cada 4 m, con su relieve de mentira
  const [cr, gr] = lienzo(256, 256); gr.fillStyle = '#8a8a86'; gr.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) for (let x = 0; x < 256; x += 2) { const v = sin((x + sin(y * 0.05) * 14) * 0.2) * 0.5 + 0.5, n = az(); gr.fillStyle = `rgba(${v > 0.6 ? 255 : 0},${v > 0.6 ? 250 : 0},${v > 0.6 ? 235 : 0},${Math.abs(v - 0.6) * 0.35 + n * 0.08})`; gr.fillRect(x, y, 2, 2); }
  for (let n = 0; n < 40; n++) { gr.fillStyle = `rgba(30,25,20,${0.1 + az() * 0.2})`; gr.beginPath(); gr.arc(az() * 256, az() * 256, 1 + az() * 3, 0, 7); gr.fill(); }
  const rizos = textura(cr); rizos.wrapS = rizos.wrapT = THREE.RepeatWrapping; rizos.colorSpace = THREE.NoColorSpace;
  const arenaT = textura(cr); arenaT.wrapS = arenaT.wrapT = THREE.RepeatWrapping;
  const suelo = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: arenaT, bumpMap: rizos, bumpScale: 1.2, roughness: 1, metalness: 0 })); escena.add(suelo);
  // piedras y conchas sueltas para que se note que andas: una sola llamada de dibujo (instancias)
  const geoP = new THREE.IcosahedronGeometry(0.35, 0), pp = geoP.attributes.position; for (let i = 0; i < pp.count; i++) { const n = 1 + 0.25 * sin(pp.getX(i) * 9 + pp.getY(i) * 13); pp.setXYZ(i, pp.getX(i) * n, pp.getY(i) * n * 0.7, pp.getZ(i) * n); } geoP.computeVertexNormals();
  const N = 1400, piedras = new THREE.InstancedMesh(geoP, new THREE.MeshStandardMaterial({ color: 0x4a5a5c, roughness: 1, flatShading: true }), N), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
  for (let n = 0; n < N; n++) { const x = X0 + 20 + az() * (X1 - X0 - 40), z = (az() - 0.5) * 2 * (LIBRE + 8), t = 0.3 + az() * az() * (abs(z) > 12 ? 4 : 1.6);
    e.set(az() * 3, az() * 3, 0); q.setFromEuler(e); v.set(x, alturaVista(x, z, sem) + t * 0.08, z); s.set(t, t * (0.5 + az() * 0.6), t); m4.compose(v, q, s); piedras.setMatrixAt(n, m4); }
  piedras.computeBoundingSphere(); escena.add(piedras);
  // agujas de roca al borde del cañón, a lo lejos: se ven como sombras contra el agua de arriba
  const geoA = new THREE.ConeGeometry(1, 1, 6, 3), pa = geoA.attributes.position; for (let i = 0; i < pa.count; i++) { const y = pa.getY(i), n = 1 + 0.3 * sin(pa.getX(i) * 7 + y * 11); pa.setX(i, pa.getX(i) * n); pa.setZ(i, pa.getZ(i) * n); } geoA.computeVertexNormals();
  const NA = 90, agujas = new THREE.InstancedMesh(geoA, new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: 1, flatShading: true }), NA);
  for (let n = 0; n < NA; n++) { const lado = n % 2 ? 1 : -1, x = X0 + az() * (X1 - X0), z = lado * (LIBRE + 10 + az() * 40), h = 14 + az() * 38, w = 2 + az() * 5;
    e.set((az() - 0.5) * 0.2, az() * 6, (az() - 0.5) * 0.25); q.setFromEuler(e); v.set(x, alturaVista(x, z, sem) + h / 2 - 2, z); s.set(w, h, w * (0.7 + az() * 0.6)); m4.compose(v, q, s); agujas.setMatrixAt(n, m4); }
  agujas.computeBoundingSphere(); escena.add(agujas);
}
// el cielo del agua: más claro arriba (de donde viene la poca luz), negro abajo. Sigue a la cámara.
export function montarCielo(escena) {
  const g = new THREE.SphereGeometry(300, 24, 16), p = g.attributes.position, col = new Float32Array(p.count * 3), a = new THREE.Color(MAR.arriba), m = new THREE.Color(MAR.medio), b = new THREE.Color(MAR.abajo), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const h = p.getY(i) / 300; if (h > 0) c.copy(m).lerp(a, Math.pow(h, 0.7)); else c.copy(m).lerp(b, min(1, -h * 3)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const cielo = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); cielo.renderOrder = -1; cielo.frustumCulled = false; escena.add(cielo); return cielo;
}
// nieve marina: copos que caen despacio alrededor de quien mira
export function montarNieve(escena) {
  const N = 1600, T = 26, g = new THREE.BufferGeometry(), p = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) p[i] = (az() - 0.5) * T;
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const nieve = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe6ff, size: 0.06, map: punto(), transparent: true, opacity: 0.75 * (luz('fuera')?.nieve ?? 1), depthWrite: false })); nieve.frustumCulled = false; escena.add(nieve);
  const base = p.slice();
  return (cam, t) => { for (let i = 0; i < N; i++) { const k = i * 3, dr = sin(t * 0.3 + i) * 0.25;
      p[k] = cam.x + (((base[k] + dr - cam.x) % T + T * 1.5) % T) - T / 2;
      p[k + 1] = cam.y + (((base[k + 1] - t * 0.12 * (0.6 + (i % 5) * 0.15) - cam.y) % T + T * 1.5) % T) - T / 2;
      p[k + 2] = cam.z + (((base[k + 2] - cam.z) % T + T * 1.5) % T) - T / 2; }
    g.attributes.position.needsUpdate = true; };
}
// lo que pasa por encima: algo enorme, muy arriba, con una fila de luces. No mira, no es la criatura del juego: es el mar.
export function montarGigante(escena) {
  const g = new THREE.Group(), cuerpo = L(0x02080e, { fog: false }), luces = [];
  for (let n = 0; n < 26; n++) { const t = n / 25, x = (t - 0.5) * 70, y = sin(t * 4) * 4; const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), cuerpo); b.position.set(x, y, 0); b.scale.set(3.2, 3.6 - abs(t - 0.35) * 3.8, 3.2 - abs(t - 0.35) * 3); g.add(b);
    if (n > 1 && n < 24) for (const s of [-1, 1]) luces.push(x, y - 1.6 + abs(t - 0.35) * 1.2, s * (2.6 - abs(t - 0.35) * 2.4)); }
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(luces, 3));
  g.add(new THREE.Points(gl, new THREE.PointsMaterial({ color: 0x8ff7ff, size: 1.1, map: punto(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
  g.visible = false; escena.add(g);
  const VUELTA = 75, PASA = 40;   // cada 75 s cruza durante 40 s, muy por encima
  return (centro, t) => { const k = globalThis.__giganteK ?? (t % VUELTA) / PASA; /* __giganteK: para las fotos */ g.visible = k < 1; if (!g.visible) return; const a = 0.6 + Math.floor(t / VUELTA) * 1.7;
    g.position.set(centro.x + cos(a) * (k - 0.5) * 220 - sin(a) * 25, centro.y + 48 + sin(k * 3) * 3, cos(a) * 25 + sin(a) * (k - 0.5) * 220); g.rotation.set(0, -a, sin(t * 0.2) * 0.05); };
}
// el haz de una luz en el agua: un cono tenue que suma luz
export function haz(largo, ancho, op = 0.05, color = 0xcfe6ff) {
  const g = new THREE.ConeGeometry(ancho, largo, 20, 1, true); g.translate(0, -largo / 2, 0); g.rotateX(PI / 2);   // punta en el origen, abre hacia −z
  const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const f = 1 - min(1, -p.getZ(i) / largo); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = f; } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; return m;
}
