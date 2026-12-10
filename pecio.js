// Submarino · el pecio con forma de barco (arte 3, sesión 3, dirección D «juguete en el abismo»): un carguero hundido,
// partido en dos, con las cuadernas al aire en la rotura, el puente a popa con las ventanas vacías y la chimenea torcida,
// el palo roto a proa, el ancla y su cadena, y la porta entornada (la PUERTA DEL PECIO) con cajas dentro.
// Solo dibujo. Lo que manda es logica.js / buzo.js: el buzo anda por la cubierta (fondo(), x 290–350, |z| < 6) y por el
// fondo de alrededor (fondoNat()). Por eso:
//   · el casco tiene los costados donde acaba la cubierta de las reglas (|z| = 6) y la cubierta a la altura de fondo();
//   · el puente tiene la planta baja reventada (solo pilares): el buzo pasa por debajo, y lo macizo empieza a 2,7 m;
//   · en la rotura no hay chapa, pero sí los baos (las vigas de la cubierta) a la altura por la que se anda.
// Mundo: x hacia proa, y = −profundidad, z de lado (estribor +z, donde está la puerta).
import * as THREE from 'three';
import { fondo, fondoNat } from './logica.js';
import { PECIO } from './buzo.js';
import { fundir } from './mar.js';

const { PI, sin, cos, abs, min, max } = Math;
const X0 = PECIO.x0, X1 = PECIO.x1, A = PECIO.ancho;
export const ROTURA = [313.6, 316.4];          // por aquí se partió: entre la segunda y la tercera caja
const PUENTE = [290.7, 296.0];                 // el puente, a popa, antes de la primera caja (x ≥ 296)
const PALO = 337.6;                            // el palo, entre la cuarta (≤ 334,5) y la quinta caja (≥ 339,5)

let semilla = 11; const az = () => { semilla = (semilla * 1664525 + 1013904223) | 0; return ((semilla >>> 0) % 100000) / 100000; };
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const textura = (c, rep = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.1, ...o });

// ---------------------------------------------------------------- pinturas
function pinturaCasco() {   // de arriba abajo, 9 m: borda crema, franja roja, casco verde mar desconchado y óxido que chorrea
  const [c, g] = lienzo(512, 512);
  g.fillStyle = '#2f6a66'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#e6d6ae'; g.fillRect(0, 0, 512, 46); g.fillStyle = '#b8402e'; g.fillRect(0, 46, 512, 22);
  const ab = g.createLinearGradient(0, 70, 0, 512); ab.addColorStop(0, 'rgba(0,0,0,0)'); ab.addColorStop(1, 'rgba(10,8,6,.55)'); g.fillStyle = ab; g.fillRect(0, 70, 512, 442);
  g.strokeStyle = 'rgba(10,18,18,.45)'; g.lineWidth = 2;
  for (let y = 70; y < 512; y += 56) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); for (let x = 4; x < 512; x += 12) { g.fillStyle = 'rgba(10,18,18,.45)'; g.fillRect(x, y + 4, 3, 3); } }
  for (let x = 0; x < 512; x += 85) for (let y = 70; y < 512; y += 112) { g.beginPath(); g.moveTo(x + (y % 224 > 100 ? 42 : 0), y); g.lineTo(x + (y % 224 > 100 ? 42 : 0), y + 56); g.stroke(); }
  for (let n = 0; n < 70; n++) { const x = az() * 512, y = 30 + az() * 120, l = 60 + az() * 300; const gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(150,70,30,${0.35 + az() * 0.35})`); gr.addColorStop(1, 'rgba(150,70,30,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + az() * 7, l); }
  for (let n = 0; n < 40; n++) { g.fillStyle = `rgba(${az() < 0.5 ? '120,160,120' : '20,30,30'},${0.15 + az() * 0.25})`; g.beginPath(); g.ellipse(az() * 512, 80 + az() * 430, 6 + az() * 30, 4 + az() * 16, az() * 3, 0, 7); g.fill(); }
  const t = textura(c); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function pinturaCubierta() {   // tablas grises de algas, alguna que falta, y chapa con óxido
  const [c, g] = lienzo(256, 256); g.fillStyle = '#4c5a50'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) { { const v = az() * 22; g.fillStyle = `rgb(${72 + v},${82 + v},${68 + v})`; }; g.fillRect(0, y + 1, 256, 14); g.fillStyle = 'rgba(10,14,12,.8)'; g.fillRect(0, y, 256, 1.5);
    for (let x = az() * 60; x < 256; x += 40 + az() * 60) { g.fillRect(x, y, 1.5, 16); if (az() < 0.12) { g.fillStyle = 'rgba(6,8,8,.9)'; g.fillRect(x, y + 1, 30, 14); g.fillStyle = 'rgba(10,14,12,.8)'; } } }
  for (let n = 0; n < 30; n++) { g.fillStyle = `rgba(140,70,35,${0.15 + az() * 0.3})`; g.beginPath(); g.arc(az() * 256, az() * 256, 3 + az() * 14, 0, 7); g.fill(); }
  return textura(c);
}
function pinturaPuente() {   // chapa crema-menta desconchada con chorretones
  const [c, g] = lienzo(256, 256); g.fillStyle = '#cfe0cc'; g.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 50; n++) { const x = az() * 256, l = 30 + az() * 160, gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, `rgba(140,70,30,${0.3 + az() * 0.4})`); gr.addColorStop(1, 'rgba(140,70,30,0)'); g.fillStyle = gr; g.fillRect(x, az() * 60, 2 + az() * 5, l); }
  for (let n = 0; n < 30; n++) { g.fillStyle = `rgba(${az() < 0.5 ? '70,110,100' : '120,90,60'},${0.2 + az() * 0.3})`; g.beginPath(); g.ellipse(az() * 256, az() * 256, 4 + az() * 18, 3 + az() * 10, az() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(40,50,45,.35)'; g.lineWidth = 2; for (let y = 0; y < 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  return textura(c);
}
function pinturaCaja() {   // caja de juguete: madera ocre con fleje rojo y una estrella
  const [c, g] = lienzo(128, 128); g.fillStyle = '#d9a03a'; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 21) { g.fillStyle = 'rgba(80,40,10,.5)'; g.fillRect(0, y, 128, 2); }
  g.fillStyle = '#c23a28'; g.fillRect(0, 54, 128, 20); g.strokeStyle = '#6a3a12'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120);
  g.fillStyle = '#f4e8c8'; g.beginPath(); for (let n = 0; n < 10; n++) { const r = n % 2 ? 9 : 20, a = -PI / 2 + n * PI / 5; g.lineTo(64 + cos(a) * r, 64 + sin(a) * r); } g.fill();
  return textura(c, false);
}
function letrero(t) { const [c, g] = lienzo(512, 96); g.fillStyle = 'rgba(0,0,0,0)'; g.fillRect(0, 0, 512, 96); g.fillStyle = '#e6d6ae'; g.font = 'bold 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 50); return textura(c, false); }

// ---------------------------------------------------------------- el casco
// media manga en la cubierta (lo que se ve): 6 m, como las reglas; la proa se afila los últimos 7 m y la popa se redondea
// las tracas (las filas de chapa) van rectas, a nivel, desde la altura más alta de la cubierta: donde la cubierta se hunde,
// se ve el casco cortado y doblado, no una montaña rusa pintada
const ARRIBA = -227;
const manga = (x) => x > 343 ? A * (1 - 0.55 * Math.pow((x - 343) / 7, 1.5)) : x < 292.5 ? A * (1 - 0.22 * Math.pow((292.5 - x) / 2.5, 2)) : A;
// un trozo de casco de xa a xb: costados rectos hasta el fondo, y por debajo de la arena se curva hacia la quilla
function trozoCasco(xa, xb, sem, mat) {
  const nx = max(2, Math.round((xb - xa) / 0.5)), NV = 10, pos = [], uv = [], idx = [];
  const fila = (x) => { const cub = -fondo(x, sem), nat = -fondoNat(x, sem), yb = min(cub, nat) - 2.2, w = manga(x), proa = min(1, max(0, (x - 344) / 6)), pts = [];
    for (let s = -1; s <= 1; s += 2) for (let n = 0; n <= NV; n++) { const k = s < 0 ? n : NV - n, t = k / NV, y = cub + (yb - cub) * t;
      const bajo = y < nat ? min(1, (nat - y) / 2.2) : 0, ww = w * (1 - 0.45 * bajo * bajo) * (1 - proa * 0.7 * t);
      pts.push([x, y, s * ww, (ARRIBA - y) / 9]); }
    return pts; };
  let ancho = 0;
  for (let i = 0; i <= nx; i++) { const f = fila(xa + (xb - xa) * i / nx); ancho = f.length; for (const [x, y, z, v] of f) { pos.push(x, y, z); uv.push(x / 7, 1 - min(0.999, v)); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ancho - 1; j++) { if (j === NV) continue; const a = i * ancho + j, b = a + 1, c = a + ancho, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
// la cubierta: una tira a la altura de fondo() (por donde anda el buzo)
function trozoCubierta(xa, xb, sem, mat) {
  const nx = max(2, Math.round((xb - xa) / 0.5)), pos = [], uv = [], idx = [];
  for (let i = 0; i <= nx; i++) { const x = xa + (xb - xa) * i / nx, y = -fondo(x, sem) + 0.02, w = manga(x) - 0.02; for (const z of [-w, 0, w]) { pos.push(x, y, z); uv.push(x / 4, z / 4); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j, b = a + 1, c = a + 3, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export function montarPecio(escena, sem) {
  semilla = sem * 7 + 3;
  const raiz = new THREE.Group();
  const cub = (x) => -fondo(x, sem), nat = (x) => -fondoNat(x, sem);
  const pon = (geo, mat, x = 0, y = 0, z = 0, p = raiz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  const caja = (w, h, d, mat, x, y, z, p) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, p);
  const cil = (r, h, mat, x, y, z, p, seg = 8, r2 = r) => pon(new THREE.CylinderGeometry(r2, r, h, seg, 1, true), mat, x, y, z, p);
  const viga = (a, b, r, mat, seg = 6) => { const v = new THREE.Vector3().subVectors(b, a), m = pon(new THREE.CylinderGeometry(r, r, v.length(), seg, 1, true), mat, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); return m; };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // materiales: pocos, para que se fundan en pocas llamadas de dibujo. Un poco de brillo propio, como el juguete:
  // en lo oscuro, el pecio se lee como silueta de colores apagados antes de que llegue la linterna.
  const pc = pinturaCasco(), pp = pinturaPuente();
  const casco = M(0xffffff, { map: pc, emissive: 0xffffff, emissiveMap: pc, emissiveIntensity: 0.16, side: THREE.DoubleSide });
  const cubierta = M(0xffffff, { map: pinturaCubierta(), roughness: 0.95 });
  const puente = M(0xffffff, { map: pp, emissive: 0xffffff, emissiveMap: pp, emissiveIntensity: 0.14, side: THREE.DoubleSide });
  const hierro = M(0x4a3a30, { roughness: 0.95, emissive: 0x2a1a10, emissiveIntensity: 0.25 });
  const rojo = M(0xb8402e, { emissive: 0xb8402e, emissiveIntensity: 0.08 });
  const hueco = new THREE.MeshBasicMaterial({ color: 0x020608 });
  const borda = M(0xe6d6ae, { emissive: 0xe6d6ae, emissiveIntensity: 0.12 });

  // 1. el casco en dos mitades y la cubierta
  raiz.add(trozoCasco(X0, ROTURA[0], sem, casco), trozoCasco(ROTURA[1], X1, sem, casco));
  // espejo de popa: una chapa que cierra el casco por detrás
  { const w = manga(X0 + 0.05), y0 = cub(X0 + 0.05), y1 = min(y0, nat(X0)) - 1; const s = new THREE.Shape(); s.moveTo(-w, y0); s.lineTo(w, y0); s.lineTo(w * 0.8, y1); s.lineTo(-w * 0.8, y1); s.lineTo(-w, y0);
    const g = new THREE.ShapeGeometry(s); g.rotateY(-PI / 2); pon(g, casco, X0 + 0.05, 0, 0).geometry.computeVertexNormals(); }
  raiz.add(trozoCubierta(X0 + 0.05, ROTURA[0] - 0.3, sem, cubierta), trozoCubierta(ROTURA[1] + 0.3, X1 - 0.05, sem, cubierta));
  // borda: chapa de 20 cm de grueso pegada al costado y con su tapa (el pasamanos crema), seguida, con algún tramo
  // arrancado; cada tramo sigue la cubierta (inclinado como ella), sin piezas sueltas
  const tapaBorda = borda, chapaBorda = M(0x2f5a56, { emissive: 0x2f5a56, emissiveIntensity: 0.12 }), HB = 0.8;
  for (const s2 of [-1, 1]) for (let x = X0 + 0.3; x < X1 - 0.6; x += 1.2) { if (x > ROTURA[0] - 1.3 && x < ROTURA[1] + 0.1) continue; if (az() < 0.08) continue;
    const xb2 = min(X1 - 0.3, x + 1.2), ya = cub(x), yb = cub(xb2), xm = (x + xb2) / 2, l = Math.hypot(xb2 - x, yb - ya), inc = Math.atan2(yb - ya, xb2 - x), zz = s2 * (manga(xm) - 0.1);
    const t = new THREE.Group(); t.position.set(xm, (ya + yb) / 2, zz); t.rotation.set(0, -s2 * Math.atan2(manga(xb2) - manga(x), xb2 - x), inc); raiz.add(t);
    caja(l + 0.02, HB, 0.2, chapaBorda, 0, HB / 2, 0, t); caja(l + 0.04, 0.1, 0.34, tapaBorda, 0, HB + 0.05, 0, t); }
  // luces de fondo (anémonas y algas que brillan) siguiendo la borda, el puente y el palo: de lejos, en lo negro, dibujan
  // la silueta del barco, como las luces del juguete en la lámina D. No alumbran nada: solo se ven.
  const luces = [];
  for (const s2 of [-1, 1]) for (let x = X0 + 0.6; x < X1 - 0.5; x += 1.1 + az() * 1.4) { if (x > ROTURA[0] - 1 && x < ROTURA[1]) continue; luces.push(x, cub(x) + HB + 0.15, s2 * (manga(x) - 0.1)); }
  for (const x of [X0 + 0.3, (X0 + ROTURA[0]) / 2]) for (let y = 0; y < 1; y += 0.12) { const yy = cub(x) + HB + (min(cub(x), nat(x)) - 2 - cub(x)) * y; if (yy < nat(x)) break; for (const s2 of [-1, 1]) if (az() < 0.5) luces.push(x + (az() - 0.5) * 2, yy, s2 * (manga(x) + 0.05)); }
  const lucesFondo = luces;


  // 2. la rotura: cuadernas en U al aire, baos a la altura de la cubierta y chapas arrancadas
  for (let x = ROTURA[0] - 0.2; x <= ROTURA[1] + 0.2; x += 0.7) {
    const c = cub(x), y1 = min(c, nat(x)) - 0.5, w = manga(x) * 0.98, pts = [];
    for (let n = 0; n <= 10; n++) { const t = n / 10, z = -w + 2 * w * t, bajo = 1 - Math.pow(abs(2 * t - 1), 6); pts.push(V(x, c - (c - y1) * bajo, z)); }
    pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.11, 5), hierro);
    caja(0.16, 0.22, 2 * w, hierro, x, c - 0.1, 0);   // el bao: por aquí se anda
  }
  for (const xe of ROTURA) for (let n = 0; n < 7; n++) { const z = (az() - 0.5) * 2 * A, ch = caja(0.9 + az(), 0.05, 0.8 + az() * 1.4, n % 2 ? casco : cubierta, xe + (xe === ROTURA[0] ? 0.2 : -0.2), cub(xe) - 0.1 - az() * 0.4, z); ch.rotation.set(az() - 0.5, az() * 2, (xe === ROTURA[0] ? -1 : 1) * (0.6 + az() * 0.8)); }
  for (const s of [-1, 1]) for (const xe of ROTURA) for (let n = 0; n < 3; n++) { const y = cub(xe) - 1 - n * 2.5 - az(); if (y < nat(xe)) continue; const ch = caja(0.7 + az() * 0.6, 1.2 + az(), 0.06, casco, xe + (xe === ROTURA[0] ? 0.3 : -0.3), y, s * A); ch.rotation.set(0, s * (xe === ROTURA[0] ? 0.5 : -0.5), az() - 0.5); }

  // 3. el puente, a popa: planta baja reventada (pilares; el buzo pasa por debajo), un piso con ojos de buey vacíos,
  //    la timonera con las ventanas vacías, barandilla, y la chimenea torcida
  { const [xa, xb] = PUENTE, ZB = 4.4; let top = -1e9; for (let x = xa; x <= xb; x += 0.25) top = max(top, cub(x)); const y0 = top + 2.7;
    for (const x of [xa, (xa + xb) / 2, xb]) for (const z of [-ZB, 0.0, ZB]) { if (z === 0 && x !== xa && x !== xb) continue; const h = y0 - cub(x); cil(0.13, h, hierro, x, cub(x) + h / 2, z, raiz, 6); }
    caja(xb - xa + 0.3, 0.25, 2 * ZB + 0.3, puente, (xa + xb) / 2, y0, 0);   // suelo del primer piso
    // faldones de chapa rota colgando del piso (quedan por encima de la cabeza del buzo)
    for (const s of [-1, 1]) for (let x = xa + 0.3; x < xb - 0.3; x += 0.75) if (az() < 0.6) { const h = 0.25 + az() * 0.4; const f = caja(0.7, h, 0.05, puente, x + 0.35, y0 - 0.12 - h / 2, s * (ZB + 0.12)); f.rotation.x = s * az() * 0.4; }
    const L1 = 2.3, pz = new THREE.Group(); pz.position.set((xa + xb) / 2, y0 + 0.12, 0); raiz.add(pz);
    caja(xb - xa, L1, 2 * ZB, puente, 0, L1 / 2, 0, pz);
    for (const s of [-1, 1]) for (let n = 0; n < 4; n++) { const o = pon(new THREE.CircleGeometry(0.26, 12), hueco, -1.9 + n * 1.25, L1 * 0.55, s * (ZB + 0.02), pz); o.rotation.y = s > 0 ? 0 : PI; pon(new THREE.TorusGeometry(0.28, 0.05, 4, 12), hierro, -1.9 + n * 1.25, L1 * 0.55, s * (ZB + 0.03), pz).rotation.y = o.rotation.y; }
    for (let n = 0; n < 3; n++) { const o = pon(new THREE.CircleGeometry(0.26, 12), hueco, (xb - xa) / 2 + 0.02, L1 * 0.55, -2.4 + n * 2.4, pz); o.rotation.y = PI / 2; }
    caja(xb - xa + 0.5, 0.12, 2 * ZB + 0.5, rojo, 0, L1 + 0.06, 0, pz);   // cubierta del primer piso, con su canto rojo
    // la timonera: más estrecha, ventanas vacías alrededor y techo que vuela
    const L2 = 2.0, tw = 3.4, tz = 3.0, tx = 0.4, ti = new THREE.Group(); ti.position.set(tx, L1 + 0.12, 0); pz.add(ti);
    caja(tw, 0.85, 2 * tz, puente, 0, 0.42, 0, ti); for (const yy of [1.6, 1.95]) caja(tw, 0.1 + (yy > 1.9 ? 0.1 : 0), 2 * tz, puente, 0, yy, 0, ti);
    for (const [x, z] of [[-tw / 2, -tz], [tw / 2, -tz], [-tw / 2, tz], [tw / 2, tz]]) caja(0.16, L2, 0.16, puente, x, L2 / 2, z, ti);
    for (let n = 0; n < 5; n++) { const z = -tz + 0.6 + n * (2 * tz - 1.2) / 4; caja(0.08, 0.7, 0.1, puente, tw / 2, 1.22, z, ti); caja(0.08, 0.7, 0.1, puente, -tw / 2, 1.22, z, ti); }
    for (let n = 0; n < 3; n++) for (const s of [-1, 1]) caja(0.1, 0.7, 0.08, puente, -tw / 2 + 0.85 + n * 0.85, 1.22, s * tz, ti);
    caja(tw - 0.2, 0.7, 2 * tz - 0.2, hueco, 0, 1.22, 0, ti);   // dentro, negro: se ve por las ventanas vacías
    const techo = caja(tw + 0.7, 0.12, 2 * tz + 0.6, rojo, 0.2, L2 + 0.06, 0, ti); techo.rotation.z = -0.05;
    // barandilla del primer piso
    const bar = []; for (let t = 0; t <= 1; t += 1 / 24) { const a = t * PI * 2, c = cos(a), s2 = sin(a); bar.push(V(c * (xb - xa) / 2 * 0.97, L1 + 1.0, s2 * ZB * 0.97)); }
    pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bar.map((p) => V(max(-(xb - xa) / 2 + 0.1, min((xb - xa) / 2 - 0.1, p.x * 1.4)), p.y, max(-ZB + 0.1, min(ZB - 0.1, p.z * 1.4)))), true), 48, 0.03, 4, true), hierro, 0, 0, 0, pz);
    for (let n = 0; n < 12; n++) { const z = -ZB + 0.15 + n * (2 * ZB - 0.3) / 11; cil(0.025, 0.9, hierro, (xb - xa) / 2 - 0.12, L1 + 0.55, z, pz, 4); cil(0.025, 0.9, hierro, -(xb - xa) / 2 + 0.12, L1 + 0.55, z, pz, 4); }
    // la chimenea, detrás de la timonera, torcida
    const ch = new THREE.Group(); ch.position.set(-1.8, L1 + 0.1, 0.4); ch.rotation.set(0.22, 0, 0.3); pz.add(ch);
    cil(0.75, 3.4, puente, 0, 1.7, 0, ch, 14, 0.66); cil(0.77, 0.6, rojo, 0, 2.6, 0, ch, 14, 0.7); cil(0.69, 0.35, hierro, 0, 3.3, 0, ch, 14, 0.68);
    pon(new THREE.CircleGeometry(0.66, 14), hueco, 0, 3.38, 0, ch).rotation.x = -PI / 2;
    // un bote salvavidas colgando de un pescante roto, a babor
    const bo = pon(new THREE.CapsuleGeometry(0.45, 2.4, 3, 8), rojo, -0.6, L1 * 0.35, -ZB - 0.7, pz); bo.rotation.set(0.5, 0, PI / 2 + 0.25); bo.scale.set(1, 1, 0.7);
    for (const x of [-1.6, 0.8]) viga(V(pz.position.x + x, y0 + L1 + 0.3, -ZB + 0.1), V(pz.position.x + x * 0.8, y0 + L1 * 0.7, -ZB - 0.9), 0.05, hierro); }

  // 4. el palo, a proa: el pie con su cofa, la verga torcida y lo de arriba partido, cruzando la cubierta hasta el agua
  { const c = cub(PALO), H = 5.4; cil(0.2, H, hierro, PALO, c + H / 2, 0, raiz, 8, 0.15);
    const cofa = cil(0.6, 0.6, hierro, PALO, c + 4.5, 0, raiz, 10, 0.45); cofa.material = hierro;
    const vg = caja(0.12, 0.12, 5.5, hierro, PALO, c + 3.6, 0); vg.rotation.x = 0.35;
    viga(V(PALO, c + H, 0), V(PALO + 4.2, c + 0.4, 7.4), 0.14, hierro);   // lo partido: apoyado en la borda, la punta fuera
    for (const [a, b] of [[V(PALO, c + H - 0.1, 0), V(PALO - 6, cub(PALO - 6) + 0.6, -5.7)], [V(PALO, c + H - 0.2, 0), V(PALO + 6, cub(PALO + 6) + 0.6, -5.5)], [V(PALO, c + 3.6, 2.5), V(PALO - 3, cub(PALO - 3) + 0.6, 5.8)]]) {
      const m = a.clone().lerp(b, 0.5); m.y -= 0.8; pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 12, 0.025, 3), hierro); } }

  // 5. el ancla y la cadena: del escobén de estribor, por fuera del casco, hasta el fondo
  { const xe = 347.5, ye = cub(xe) - 0.7, ze = manga(xe) + 0.05, xf = 351.5, yf = nat(xf), xa = 354, za = 9.5, ya = nat(xa) + 0.12;
    const cur = new THREE.CatmullRomCurve3([V(xe, ye, ze), V(xe + 1.4, (ye + yf) / 2 - 1, ze + 0.9), V(xf, yf + 0.1, ze + 2.5), V(xf + 1.5, nat(xf + 1.5) + 0.1, (ze + za) / 2 + 0.6), V(xa - 0.6, ya, za - 0.4)]);
    const NL = 46; for (let n = 0; n <= NL; n++) { const p = cur.getPoint(n / NL), t = cur.getTangent(n / NL), l = pon(new THREE.TorusGeometry(0.15, 0.05, 4, 8), hierro, p.x, p.y, p.z); l.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), t); l.rotateX(n % 2 ? PI / 2 : 0); }
    const an = new THREE.Group(); an.position.set(xa, ya, za); an.rotation.set(PI / 2 - 0.15, 0, 0.6); raiz.add(an);
    cil(0.1, 2.0, hierro, 0, 0, 0, an, 6); pon(new THREE.TorusGeometry(0.85, 0.12, 4, 12, PI), hierro, 0, -0.85, 0, an).rotation.z = PI; caja(1.4, 0.14, 0.14, hierro, 0, 0.9, 0, an);
    pon(new THREE.ConeGeometry(0.2, 0.45, 4), hierro, 0.85, -0.7, 0, an).rotation.z = -0.4; pon(new THREE.ConeGeometry(0.2, 0.45, 4), hierro, -0.85, -0.7, 0, an).rotation.z = 0.4;
    pon(new THREE.TorusGeometry(0.22, 0.05, 4, 8), hierro, xe, ye, ze - 0.03).rotation.y = 0;   // el escobén
    const mol = cil(0.35, 1.1, hierro, 346.2, cub(346.2) + 0.35, 1.8, raiz, 8); mol.rotation.x = PI / 2; }   // el molinete

  // 6. la PUERTA DEL PECIO (la de las reglas: x 298, a estribor, a ras de fondo): una porta entornada, con cajas dentro
  { const px = PECIO.puerta.x, py = nat(px) + 1.1, z = manga(px) + 0.02;
    caja(1.8, 2.4, 0.16, hierro, px, py, z);                                 // el marco
    caja(1.3, 1.95, 0.2, hueco, px, py - 0.05, z + 0.01);                     // el hueco oscuro
    const hj = new THREE.Group(); hj.position.set(px + 0.65, py - 0.05, z + 0.12); hj.rotation.y = -0.95; raiz.add(hj);   // la hoja, entornada hacia fuera
    caja(1.3, 1.95, 0.08, casco, -0.65, 0, 0, hj); for (const y of [-0.55, 0.55]) caja(1.3, 0.1, 0.12, hierro, -0.65, y, 0.04, hj);
    pon(new THREE.TorusGeometry(0.2, 0.035, 4, 12), hierro, -0.75, 0, 0.12, hj);
    for (const [dx, dy, dz, ry] of [[-0.25, -0.62, -0.6, 0.3], [0.3, -0.7, -1.4, -0.2], [0.05, 0.1, -1.0, 0.8]]) { const c = caja(0.8, 0.7, 0.7, rojo, px + dx, py + dy, z + dz); c.rotation.y = ry; }
    const le = pon(new THREE.PlaneGeometry(2.6, 0.5), new THREE.MeshBasicMaterial({ map: letrero('PUERTA DEL PECIO'), transparent: true, opacity: 0.85 }), px, py + 1.6, z + 0.03); le.userData.suelto = true; }

  // 7. lo que se cayó por la rotura, medio enterrado en la arena
  for (const [x, z, s] of [[314.2, 8.5, 1], [316.8, 10.5, 0.8], [313, -9, 1.1], [317.5, -7.6, 0.9]]) { const c = caja(0.95 * s, 0.85 * s, 0.85 * s, rojo, x, nat(x) + 0.15 * s, z); c.rotation.set(0.3, az() * 3, 0.25); }

  // el puente y el palo también llevan su fila de luces
  { const [xa, xb] = PUENTE; let top = -1e9; for (let x = xa; x <= xb; x += 0.25) top = max(top, cub(x)); const y1 = top + 2.7 + 0.12 + 2.3;
    for (let x = xa; x <= xb; x += 0.9) for (const s2 of [-1, 1]) lucesFondo.push(x, y1 + 0.15, s2 * 4.5);
    for (let z = -4.4; z <= 4.4; z += 1.1) lucesFondo.push(xa, y1 + 0.15, z, xb, y1 + 0.15, z);
    for (let y = 0.5; y < 5.4; y += 0.9) lucesFondo.push(PALO + 0.22, cub(PALO) + y, 0); }
  const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.Float32BufferAttribute(lucesFondo, 3));
  const [cp, gp] = lienzo(32, 32), gr = gp.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); gp.fillStyle = gr; gp.fillRect(0, 0, 32, 32);
  const puntos = new THREE.Points(gl, new THREE.PointsMaterial({ color: 0x9ffff0, size: 1.0, map: textura(cp, false), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const hecho = fundir(raiz); hecho.traverse((o) => { if (o.isMesh) o.raycast = () => {}; }); escena.add(hecho); escena.add(puntos);
  return hecho;
}

// las cajas del juego, donde las tiene logica.js (sobre la cubierta, en el centro): se esconden cuando las coge el brazo
export function montarCajas(escena, cajasJuego) {
  const tex = pinturaCaja(), mat = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, roughness: 0.7 }), g = new THREE.BoxGeometry(0.95, 0.85, 0.85);
  const ms = cajasJuego.map((c, i) => { const m = new THREE.Mesh(g, mat); m.position.set(c.x, -c.y - 0.15, (i % 2 ? 0.2 : -0.2)); m.rotation.y = 0.3 + i * 0.9; escena.add(m); return m; });
  return (cajasJuego2) => cajasJuego2.forEach((c, i) => { if (ms[i]) ms[i].visible = !c.cogida; });
}
