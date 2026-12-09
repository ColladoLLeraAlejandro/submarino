// Submarino · los tripulantes. Cada jugador elige uno en la sala y lo lleva con su color. Hechos con
// piezas sueltas de three.js y caras pintadas en un lienzo, sin modelos ni imágenes de fuera.
// Cada uno mira hacia +x y tiene el origen en los pies. Se crean con  hacer({ color })  y se mueven con
//   g.userData.animar(t, gesto, voz, { lleva })
// gesto: uno de ESTADOS (gente.js); voz: 0..1, el volumen del micro de ese jugador; lleva: lo que tiene en la mano.
// AÑADIR UN TRIPULANTE: escribir su función como estas y añadir una línea a CATALOGO (al final). Nada más.
import * as THREE from 'three';
import { COLORES, ESTADOS } from './gente.js';
import { herramienta } from './arte.js';
export { COLORES, ESTADOS };
export const ROTULOS = { reposo: 'En reposo', andar: 'Andando', hablar: 'Hablando', susto: 'Susto', soldar: 'Soldando', inundado: 'Inundado', oscuras: 'A oscuras', buzo: 'Buzo fuera', tosiendo: 'Lo sacan tosiendo' };
// Luces propias (foco del casco, baliza, chispazo). Cada luz encarece todo lo que se pinta.
export const AJUSTE = { luces: true };

const { sin: sen, cos, PI, abs, max } = Math;
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2, ...extra });
const luz = (color) => new THREE.MeshBasicMaterial({ color });
function kit(padre0) {
  const pon = (geo, mat, x, y, z, padre = padre0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); padre.add(m); return m; };
  return { pon, caja: (w, h, d, mat, x, y, z, padre) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, padre), cil: (r, h, mat, x, y, z, padre, seg = 20) => pon(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z, padre) };
}
const bola = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b);
const capsula = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
const cupula = (r) => new THREE.SphereGeometry(r, 16, 8, 0, PI * 2, 0, PI / 2);

// Voz fingida para la muestra: frases con sílabas. En el juego sería el volumen del micro de cada uno.
export function vozFalsa(t) { return (sen(t * 0.9) > -0.4 ? 1 : 0) * abs(sen(t * 9.3)) * (0.55 + 0.45 * sen(t * 2.7)); }

// ---------- la postura de cada estado, común a las tres (cada candidata le suma lo suyo) ----------
// ad: brazo hacia delante y arriba (0 colgando, PI/2 al frente, PI arriba) · ab: abrir colgando (en negativo abre los
// brazos cuando están en alto) · ay: abrir cuando van al frente · [izquierdo, derecho]
function pose(estado, t, v) {
  const p = { y: 0, lean: 0, roll: 0, tiembla: 0, paso: 0, ad: [0.1 + 0.03 * sen(t * 2), 0.1 + 0.03 * sen(t * 2 + 1)], ab: [0.15, 0.15], ay: [0, 0], yaw: 0, cabeceo: 0, salto: 0, tos: 0 };
  if (estado === 'andar') { p.paso = sen(t * 8); p.ad = [0.1 + 0.6 * p.paso, 0.1 - 0.6 * p.paso]; p.y = abs(p.paso) * 0.04; p.roll = p.paso * 0.07; }
  else if (estado === 'hablar') { p.ad = [0.15, 1.5 + 0.35 * sen(t * 5)]; p.ay = [0, 0.5 + 0.3 * sen(t * 3.3)]; p.y = v * 0.03; p.yaw = 0.25 * sen(t * 1.3); }
  else if (estado === 'susto') { const u = t % 2.4; p.salto = u < 0.4 ? sen(u / 0.4 * PI) : 0; p.y = p.salto * 0.3; p.lean = -0.18; p.tiembla = 0.012; p.ad = [2.7 + 0.25 * sen(t * 31), 2.7 + 0.25 * sen(t * 29 + 1)]; p.ab = [-0.45, -0.45]; }
  else if (estado === 'soldar') { p.lean = 0.22; p.ad = [1.25, 1.25]; p.ay = [-0.25, -0.25]; p.tiembla = 0.004; p.cabeceo = 0.25; }
  else if (estado === 'inundado') { p.y = 0.06 * sen(t * 2); p.roll = 0.08 * sen(t * 1.4); p.ad = [2.5 + 0.3 * sen(t * 3), 2.5 + 0.3 * sen(t * 3 + 2)]; p.ab = [-0.7, -0.7]; p.cabeceo = -0.3; }
  else if (estado === 'oscuras') { p.paso = sen(t * 2.5) * 0.4; p.lean = 0.12; p.ad = [1.4 + 0.25 * sen(t * 2.5), 1.4 - 0.25 * sen(t * 2.5)]; p.ay = [0.3, 0.3]; p.yaw = 0.6 * sen(t * 1.2); }
  else if (estado === 'buzo') { p.y = 0.3 + 0.08 * sen(t * 1.2); p.lean = 0.3 + 0.05 * sen(t * 0.8); p.paso = sen(t * 1.6) * 0.5; p.ad = [0.9 + 0.3 * sen(t * 1.6), 0.9 - 0.3 * sen(t * 1.6)]; p.ay = [0.9, 0.9]; }
  else if (estado === 'tosiendo') { p.tos = max(0, sen(t * 6)) ** 6; p.lean = 0.38 + p.tos * 0.22; p.ad = [0.3, 1.1]; p.ay = [0, -0.6]; p.tiembla = p.tos * 0.01; p.cabeceo = p.tos * 0.15; }
  return p;
}
function esqueleto(g) {
  const cuerpo = new THREE.Group(); g.add(cuerpo); const brazos = [], piernas = [];
  const par = (lista) => (y, z, hacer) => [1, -1].forEach((s) => { const b = new THREE.Group(); b.position.set(0, y, s * z); cuerpo.add(b); hacer(b, s); lista.push(b); });
  const aplicar = (p, t) => {
    cuerpo.position.set(p.tiembla * sen(t * 47), p.y + p.tiembla * sen(t * 53), p.tiembla * sen(t * 41)); cuerpo.rotation.set(p.roll, 0, -p.lean);
    brazos.forEach((b, i) => { const s = i ? -1 : 1; b.rotation.set(-s * p.ab[i], -s * p.ay[i], p.ad[i]); });
    piernas.forEach((b, i) => { b.rotation.z = (i ? -1 : 1) * p.paso * 0.6; });
  };
  return { cuerpo, brazo: par(brazos), pierna: par(piernas), aplicar };
}
// Llevar algo: el brazo derecho al frente y la cosa delante de la barriga. Con las manos ocupadas en otro gesto, se oculta.
const MANOS_LIBRES = new Set(['reposo', 'andar', 'hablar', 'oscuras']);
function enMano(cuerpo, alto) {
  const g = new THREE.Group(); g.position.set(0.34, alto, 0.2); cuerpo.add(g);
  const cosas = {}, color = { fusible: 0xd8d4c8, cuchara: 0xc0c4c8, bengala: 0xe0483c, senuelo: 0xe6a23c };
  const dame = (q) => {
    if (cosas[q] !== undefined) return cosas[q];
    let m = null;
    if (q === 'parche' || q === 'extintor') { m = herramienta(q); m.scale.setScalar(0.75); m.position.y = -0.12; }
    else if (q === 'soldador') m = null;   // el soldador lo lleva cada tripulante en su sitio (ver soldador())
    else if (q !== 'traje') { m = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, q === 'cuchara' ? 0.22 : 0.16, 10), M(color[q] ?? 0x8a7a5a, { roughness: 0.5 })); m.rotation.z = 0.5; }
    if (m) g.add(m); cosas[q] = m; return m;
  };
  return (q, estado, p) => {
    for (const k in cosas) if (cosas[k]) cosas[k].visible = false;
    if (!q || q === 'traje' || !MANOS_LIBRES.has(estado)) return;
    const m = dame(q); if (m) m.visible = true;
    p.ad[0] = 1.0 + 0.05 * Math.sin(p.paso); p.ay[0] = 0.35;
  };
}
// Burbujas, chispas o gotas: doce bolitas que se reciclan. fx(t, 'burbujas'|'chispas'|'gotas'|null, [x, y, z])
function efectos(padre) {
  const n = 12, bolas = [];
  for (let j = 0; j < n; j++) { const m = new THREE.Mesh(bola(1, 6, 5), new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.7, depthWrite: false })); m.visible = false; padre.add(m); bolas.push(m); }
  const chispa = AJUSTE.luces ? new THREE.PointLight(0x9fc8ff, 0, 2.5, 1.6) : { position: new THREE.Vector3(), intensity: 0 }; if (chispa.isLight) padre.add(chispa);
  return (t, modo, o) => {
    chispa.intensity = 0;
    bolas.forEach((m, j) => {
      m.visible = !!modo; if (!modo) return;
      const f = (t * (modo === 'chispas' ? 2.2 : 0.6) + j / n) % 1, a = j * 2.4;
      if (modo === 'burbujas') { m.position.set(o[0] + sen(t * 3 + a) * 0.05 + cos(a) * 0.05, o[1] + f * 1.3, o[2] + sen(a) * 0.08); m.scale.setScalar(0.02 + 0.012 * ((j * 7) % 3)); m.material.color.set(0xcfeaff); m.material.opacity = 0.7 * (1 - f); }
      else if (modo === 'chispas') { const r = f * 0.5; m.position.set(o[0] + cos(a) * r * 0.5 + r * 0.2, o[1] + sen(a * 1.7) * r * 0.6 + r * 0.6 - f * f * 0.7, o[2] + sen(a) * r); m.scale.setScalar(0.016); m.material.color.set(0xffd27a); m.material.opacity = 1 - f; }
      else { m.position.set(o[0] + cos(a) * f * 0.22, o[1] + f * 0.2 - f * f * 0.9, o[2] + sen(a) * f * 0.22); m.scale.setScalar(0.024); m.material.color.set(0x8fd0f0); m.material.opacity = 0.85; }
    });
    if (modo === 'chispas') { chispa.position.set(o[0], o[1], o[2]); chispa.intensity = 0.5 + 0.9 * Math.random(); }
  };
}
function soldador(padre) {
  const g = new THREE.Group(), k = kit(g); g.position.set(0.4, 0.6, 0); g.visible = false; padre.add(g);
  k.cil(0.035, 0.2, M(0x23282b, { roughness: 0.8 }), -0.08, 0, 0).rotation.z = PI / 2; k.cil(0.018, 0.14, M(0xb87333, { metalness: 0.7, roughness: 0.4 }), 0.08, 0, 0).rotation.z = PI / 2;
  k.pon(bola(0.03, 8, 6), luz(0xbfe0ff), 0.16, 0, 0);
  return g;
}
const PUNTA = [0.58, 0.6, 0]; // donde saltan las chispas, en el cuerpo

// =====================================================================================================================
// A · ESCAFANDRAS — casco de buzo enorme, cuerpecito y botas de plomo. La cara va pintada en el cristal y se ve a oscuras.
// =====================================================================================================================
function pintarCara(g, S, o) {
  const c = S / 2;
  const gr = g.createRadialGradient(c, c * 0.9, S * 0.08, c, c, S * 0.56); gr.addColorStop(0, '#f6cfa0'); gr.addColorStop(1, '#b9794e'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(226,84,64,.38)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(c + s * S * 0.31, c + S * 0.13, S * 0.085 * (1 + o.mofletes), S * 0.065 * (1 + o.mofletes), 0, 0, 7); g.fill(); }
  g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const ex = c + s * S * 0.175, ey = c - S * 0.07, r = S * 0.115 * o.ojo;
    if (o.x) { g.strokeStyle = '#1a1412'; g.lineWidth = S * 0.035; g.beginPath(); g.moveTo(ex - r * 0.7, ey - r * 0.7); g.lineTo(ex + r * 0.7, ey + r * 0.7); g.moveTo(ex + r * 0.7, ey - r * 0.7); g.lineTo(ex - r * 0.7, ey + r * 0.7); g.stroke(); }
    else {
      const alto = r * (1 - o.parpado * 0.88);
      g.fillStyle = '#fffdf4'; g.beginPath(); g.ellipse(ex, ey, r, alto, 0, 0, 7); g.fill(); g.strokeStyle = '#1a1412'; g.lineWidth = S * 0.014; g.stroke();
      if (o.parpado < 0.7) { g.save(); g.clip(); g.fillStyle = '#1a1412'; g.beginPath(); g.arc(ex + o.mira[0] * r * 0.5, ey + o.mira[1] * r * 0.5, r * 0.42 * o.pupila, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(ex + o.mira[0] * r * 0.5 - r * 0.12, ey + o.mira[1] * r * 0.5 - r * 0.14, r * 0.1, 0, 7); g.fill(); g.restore(); }
    }
    g.strokeStyle = '#3a2416'; g.lineWidth = S * 0.035; g.beginPath(); const cy = ey - S * 0.115 * o.ojo - S * 0.035 - o.cejaAlta * S * 0.05;
    g.moveTo(ex - s * r * 0.9, cy - o.ceja * r * 0.45); g.lineTo(ex + s * r * 0.9, cy + o.ceja * r * 0.45); g.stroke();
  }
  const by = c + S * 0.21, w = S * 0.15 * o.bocaAncho, h = S * 0.17 * o.abre;
  if (o.abre < 0.08) { g.strokeStyle = '#3a1410'; g.lineWidth = S * 0.028; g.beginPath(); if (o.sonrisa > 0) g.arc(c, by - w * 0.8, w, PI * 0.2, PI * 0.8); else if (o.sonrisa < 0) g.arc(c, by + w * 0.9, w, PI * 1.25, PI * 1.75); else { g.moveTo(c - w, by); g.lineTo(c + w, by); } g.stroke(); }
  else { g.fillStyle = '#3a1410'; g.beginPath(); g.ellipse(c, by, w, h + S * 0.015, 0, 0, 7); g.fill(); g.save(); g.clip(); g.fillStyle = '#e2685c'; g.beginPath(); g.ellipse(c, by + h * 0.9, w * 0.75, h * 0.6, 0, 0, 7); g.fill(); g.restore(); }
  if (o.lengua) { g.fillStyle = '#e2685c'; g.strokeStyle = '#3a1410'; g.lineWidth = S * 0.012; g.beginPath(); g.ellipse(c + w * 0.7, by + S * 0.035, S * 0.04, S * 0.055, -0.4, 0, 7); g.fill(); g.stroke(); }
  if (o.agua > 0) { const y0 = S * (1 - o.agua); g.fillStyle = 'rgba(70,160,215,.6)'; g.beginPath(); g.moveTo(0, S); for (let x = 0; x <= S; x += 8) g.lineTo(x, y0 + sen(x * 0.06 + o.t * 4) * S * 0.018); g.lineTo(S, S); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; for (let n = 0; n < 4; n++) { const f = (o.t * 0.7 + n / 4) % 1; g.beginPath(); g.arc(c + sen(n * 2.4) * S * 0.25, S - f * S * o.agua, S * 0.018, 0, 7); g.fill(); } }
  if (o.vaho > 0) { const v = g.createRadialGradient(c, c, S * 0.2, c, c, S * 0.52); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(1, `rgba(245,250,255,${o.vaho * 0.85})`); g.fillStyle = v; g.fillRect(0, 0, S, S); }
  if (o.sudor) { g.fillStyle = 'rgba(150,215,255,.9)'; for (const [dx, dy] of [[-0.36, -0.2], [0.38, -0.12]]) { g.beginPath(); g.ellipse(c + dx * S, c + dy * S + ((o.t * 60) % 14), S * 0.022, S * 0.036, 0, 0, 7); g.fill(); } }
  if (o.flash) { g.fillStyle = `rgba(150,200,255,${o.flash * 0.4})`; g.fillRect(0, 0, S, S); }
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(c - S * 0.23, c - S * 0.27, S * 0.1, S * 0.04, -0.7, 0, 7); g.fill();
}
export function escafandra({ color = COLORES[0] } = {}) {
  const g = new THREE.Group(), col = new THREE.Color(color), { cuerpo, brazo, pierna, aplicar } = esqueleto(g), k = kit(cuerpo);
  const laton = M(0xb87333, { roughness: 0.4, metalness: 0.75 }), esmalte = M(col, { roughness: 0.45, metalness: 0.3 }), lona = M(0xcfc6a8, { roughness: 0.95 }), plomo = M(0x23282b, { roughness: 0.7, metalness: 0.4 });
  pierna(0.3, 0.12, (p) => { k.pon(capsula(0.065, 0.1), lona, 0, -0.1, 0, p); k.caja(0.27, 0.11, 0.18, plomo, 0.045, -0.245, 0, p); k.caja(0.27, 0.025, 0.18, laton, 0.045, -0.2, 0, p); });
  k.pon(capsula(0.19, 0.16), lona, 0, 0.5, 0); k.cil(0.2, 0.05, plomo, 0, 0.42, 0);
  for (let n = 0; n < 6; n++) { const a = n * PI / 3 + 0.5; k.caja(0.06, 0.09, 0.07, plomo, cos(a) * 0.21, 0.42, sen(a) * 0.21).rotation.y = -a; }
  k.cil(0.25, 0.09, laton, 0, 0.74, 0);
  const casco = new THREE.Group(); casco.position.y = 1.1; cuerpo.add(casco); const kc = kit(casco);
  kc.pon(bola(0.36, 28, 20), esmalte, 0, 0, 0);
  kc.cil(0.25, 0.13, laton, 0.3, 0, 0, casco, 28).rotation.z = PI / 2; kc.pon(new THREE.TorusGeometry(0.24, 0.035, 10, 28), laton, 0.365, 0, 0).rotation.y = PI / 2;
  for (let n = 0; n < 8; n++) { const a = n * PI / 4 + 0.39; kc.pon(bola(0.022, 8, 6), laton, 0.39, sen(a) * 0.24, cos(a) * 0.24); }
  const S = 256, lz = document.createElement('canvas'); lz.width = lz.height = S; const ctx = lz.getContext('2d'), tex = new THREE.CanvasTexture(lz); tex.colorSpace = THREE.SRGBColorSpace;
  const cara = kc.pon(new THREE.CircleGeometry(0.222, 32), new THREE.MeshBasicMaterial({ map: tex }), 0.37, 0, 0); cara.rotation.y = PI / 2;
  for (const s of [-1, 1]) { kc.cil(0.1, 0.08, laton, 0, 0.04, s * 0.32).rotation.x = PI / 2; kc.cil(0.07, 0.085, M(0x0d1a1f, { roughness: 0.15, metalness: 0.6 }), 0, 0.04, s * 0.322).rotation.x = PI / 2; }
  kc.cil(0.05, 0.12, laton, -0.05, 0.38, 0); kc.pon(new THREE.TorusGeometry(0.07, 0.014, 6, 14), laton, -0.05, 0.45, 0).rotation.x = PI / 2;
  kc.cil(0.06, 0.1, laton, -0.34, 0.02, 0).rotation.z = PI / 2;
  kc.cil(0.055, 0.07, plomo, 0.2, 0.34, 0).rotation.z = PI / 2 - 0.5; const foco = kc.pon(bola(0.045, 10, 8), luz(0x3a3426), 0.245, 0.325, 0);
  const haz = AJUSTE.luces ? new THREE.PointLight(0xfff0c8, 0, 3.5, 1.5) : null; if (haz) { haz.position.set(0.5, 0.2, 0); casco.add(haz); }
  brazo(0.7, 0.25, (b) => { k.pon(capsula(0.055, 0.2), lona, 0, -0.15, 0, b); k.cil(0.066, 0.04, laton, 0, -0.29, 0, b); k.pon(bola(0.085, 12, 10), esmalte, 0, -0.36, 0, b); });
  const sol = soldador(cuerpo), fx = efectos(cuerpo), llevar = enMano(cuerpo, 0.55);
  let ultCara = -1;
  g.userData.animar = (t, estado, voz, o2 = {}) => {
    const v = voz ?? (estado === 'hablar' ? vozFalsa(t) : 0), p = pose(estado, t, v); llevar(o2.lleva, estado, p); aplicar(p, t);
    // el casco pesa: va un pelín por detrás del cuerpo y cabecea al andar
    casco.rotation.set(-p.roll * 1.6, p.yaw, -p.cabeceo + (estado === 'andar' ? sen(t * 16) * 0.05 : 0)); casco.position.y = 1.1 - p.salto * 0.08 + v * 0.02;
    const o = { t, ojo: 1, pupila: 1, mira: [sen(t * 0.7) * 0.5, 0], parpado: (t % 3.7) < 0.12 ? 1 : 0, ceja: 0, cejaAlta: 0, abre: v * 0.9, bocaAncho: 1, sonrisa: 1, agua: 0, vaho: 0, x: false, lengua: false, mofletes: 0, flash: 0, sudor: false };
    if (estado === 'hablar') { o.cejaAlta = v; o.mira = [0, 0]; }
    else if (estado === 'susto') Object.assign(o, { ojo: 1.45, pupila: 0.4, mira: [0, 0], parpado: 0, cejaAlta: 1.2, abre: 0.85 + 0.15 * sen(t * 30), bocaAncho: 0.8, vaho: 0.6, sudor: true });
    else if (estado === 'soldar') Object.assign(o, { parpado: 0.55, ceja: -0.8, mira: [0, 0.8], abre: 0, sonrisa: 0, lengua: true, flash: Math.random(), vaho: 0.25 });
    else if (estado === 'inundado') Object.assign(o, { agua: 0.56 + 0.03 * sen(t * 2), mofletes: 0.7, mira: [0, -0.9], ojo: 1.2, pupila: 0.7, abre: 0, sonrisa: 0, bocaAncho: 0.45, cejaAlta: 0.8 });
    else if (estado === 'oscuras') Object.assign(o, { ojo: 1.25, pupila: 1.25, mira: [sen(t * 1.2) * 0.9, 0], abre: 0, sonrisa: -1, bocaAncho: 0.6, ceja: 0.5, cejaAlta: 0.5 });
    else if (estado === 'buzo') Object.assign(o, { mira: [sen(t * 0.5) * 0.6, 0.3], abre: 0.25, bocaAncho: 0.5 });
    else if (estado === 'tosiendo') Object.assign(o, { x: true, abre: 0.3 + p.tos * 0.6, lengua: true, agua: 0.2 + 0.05 * sen(t * 6), ceja: 0.6 });
    // la cara se pinta como mucho 30 veces por segundo: es lo más caro de los tres
    if (t - ultCara >= 1 / 30 || t < ultCara) { ultCara = t; pintarCara(ctx, S, o); tex.needsUpdate = true; }
    const aOscuras = estado === 'oscuras' || estado === 'buzo'; foco.material.color.set(aOscuras ? 0xfff2c0 : 0x3a3426); if (haz) haz.intensity = aOscuras ? 2.2 : 0;
    sol.visible = estado === 'soldar' || (o2.lleva === 'soldador' && MANOS_LIBRES.has(estado));
    fx(t, estado === 'soldar' ? 'chispas' : estado === 'buzo' ? 'burbujas' : estado === 'tosiendo' ? 'gotas' : null, estado === 'soldar' ? PUNTA : estado === 'buzo' ? [-0.05, 1.6, 0] : [0.45, 0.85, 0]);
  };
  return g;
}

// =====================================================================================================================
// B · BOYAS — una boya con patas de pato, brazos de cabo y un periscopio con un solo ojo. La baliza parpadea al hablar.
// =====================================================================================================================
export function boya({ color = COLORES[0] } = {}) {
  const g = new THREE.Group(), col = new THREE.Color(color), { cuerpo, brazo, pierna, aplicar } = esqueleto(g), k = kit(cuerpo);
  const pintura = M(col, { roughness: 0.5 }), blanco = M(0xe8dfc4, { roughness: 0.6 }), goma = M(0x15181a, { roughness: 0.95 }), naranja = M(0xe6862c, { roughness: 0.7 }), cabo = M(0xb89a6a, { roughness: 1 }), hierro = M(0x2a302d, { metalness: 0.6, roughness: 0.5 });
  pierna(0.26, 0.13, (p) => { k.cil(0.03, 0.16, naranja, 0, -0.1, 0, p); k.caja(0.25, 0.035, 0.18, naranja, 0.06, -0.24, 0, p); });
  k.pon(new THREE.SphereGeometry(0.31, 22, 10, 0, PI * 2, PI / 2, PI / 2), pintura, 0, 0.5, 0);
  k.cil(0.31, 0.16, pintura, 0, 0.58, 0, cuerpo, 24); k.cil(0.315, 0.2, blanco, 0, 0.76, 0, cuerpo, 24); k.cil(0.31, 0.1, pintura, 0, 0.91, 0, cuerpo, 24);
  k.pon(new THREE.CylinderGeometry(0.17, 0.31, 0.2, 24), pintura, 0, 1.06, 0);
  k.pon(new THREE.TorusGeometry(0.33, 0.05, 8, 24), goma, 0, 0.62, 0).rotation.x = PI / 2;
  const boca = k.caja(0.03, 0.1, 0.27, M(0x2a0f0c, { roughness: 0.9 }), 0.31, 0.75, 0), diente = k.caja(0.02, 0.04, 0.065, M(0xfffbe8, { roughness: 0.4 }), 0.325, 0.78, 0.04);
  const peri = new THREE.Group(); peri.position.set(0.04, 1.16, 0); cuerpo.add(peri);
  const cuello = k.cil(0.045, 1, hierro, 0, 0.5, 0, peri), cab = new THREE.Group(); peri.add(cab);
  k.pon(bola(0.065, 10, 8), hierro, 0, 0, 0, cab); k.cil(0.09, 0.17, hierro, 0.07, 0.02, 0, cab).rotation.z = PI / 2; k.pon(new THREE.TorusGeometry(0.092, 0.018, 8, 18), pintura, 0.15, 0.02, 0, cab).rotation.y = PI / 2;
  const ojo = k.pon(bola(0.1), M(0xffffff, { roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0.35 }), 0.17, 0.02, 0, cab), pupila = k.pon(bola(0.046, 12, 10), luz(0x101214), 0.08, 0, 0, ojo);
  const parpado = k.pon(cupula(0.107), pintura, 0.17, 0.02, 0, cab), visor = k.caja(0.02, 0.2, 0.24, M(0x0b1014, { roughness: 0.1, metalness: 0.7, emissive: 0x9fc8ff, emissiveIntensity: 0 }), 0.3, 0.02, 0, cab);
  k.cil(0.03, 0.06, hierro, -0.11, 1.18, 0); const faro = k.pon(bola(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: col }), -0.11, 1.24, 0), baliza = AJUSTE.luces ? new THREE.PointLight(col, 0, 3.5, 1.5) : null; if (baliza) { baliza.position.set(-0.11, 1.3, 0); cuerpo.add(baliza); }
  brazo(0.9, 0.32, (b) => { k.cil(0.022, 0.36, cabo, 0, -0.18, 0, b, 8); k.pon(new THREE.TorusGeometry(0.05, 0.017, 6, 12), hierro, 0, -0.4, 0, b); });
  const sol = soldador(cuerpo), fx = efectos(cuerpo), llevar = enMano(cuerpo, 0.62);
  // de buzo: una campana de cristal sobre la boya, con su aro de latón; dentro, el periscopio encogido y la baliza de linterna
  const campana = new THREE.Group(); campana.visible = false; cuerpo.add(campana); const kb = kit(campana);
  kb.pon(new THREE.SphereGeometry(0.36, 22, 14, 0, PI * 2, 0, PI * 0.62), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.2, depthWrite: false }), 0.02, 1.14, 0);
  kb.pon(new THREE.TorusGeometry(0.3, 0.04, 8, 24), M(0xb87333, { metalness: 0.7, roughness: 0.4 }), 0.02, 1.1, 0).rotation.x = PI / 2;
  for (let n = 0; n < 6; n++) { const a = n * PI / 3; kb.pon(bola(0.02, 8, 6), M(0xb87333, { metalness: 0.7, roughness: 0.4 }), 0.02 + cos(a) * 0.3, 1.14, sen(a) * 0.3); }
  g.userData.animar = (t, estado, voz, o2 = {}) => {
    const v = voz ?? (estado === 'hablar' ? vozFalsa(t) : 0), p = pose(estado, t, v);
    let L = 0.3 + 0.02 * sen(t * 2), giro = p.yaw + 0.3 * sen(t * 0.6), baja = p.cabeceo, ojoT = 1, pup = 1, cierre = 0.6, abre = v, luzB = 0.25 + v * 2.5, colB = col;
    if ((t % 4.1) < 0.12) cierre = -0.5;
    if (estado === 'susto') { L = 0.03; ojoT = 1.45; pup = 0.45; cierre = 1.1; abre = 0.9; giro = 0; luzB = sen(t * 25) > 0 ? 4 : 0; colB = 0xff2a1a; }
    else if (estado === 'soldar') { L = 0.2; baja = 0.55; cierre = 0.2; giro = 0; abre = 0.05; }
    else if (estado === 'inundado') { L = 0.55; giro = t * 1.2; cierre = 0.9; ojoT = 1.15; abre = 0; p.y += 0.14; p.roll = 0.32 * sen(t * 1.4); p.lean = 0.2 * sen(t * 1.1 + 1); }
    else if (estado === 'oscuras') { L = 0.38 + 0.08 * sen(t * 1.2); giro = 1.1 * sen(t * 1.2); pup = 1.5; cierre = 0.9; luzB = sen(t * 3) > 0.3 ? 3 : 0.15; }
    else if (estado === 'buzo') { L = 0.1 + 0.04 * sen(t * 1.3); giro = 0.7 * sen(t * 0.7); luzB = 3; cierre = 0.7; abre = max(abre, 0.15); }
    else if (estado === 'tosiendo') { p.lean = 1.15 + p.tos * 0.12; p.y = 0.09; p.paso = sen(t * 11); L = 0.12; cierre = 0.15; abre = 0.3 + p.tos * 0.7; pup = 0.8; giro = 0; luzB = 0.1; p.ad = [0.4 + sen(t * 9) * 0.4, 0.4 - sen(t * 9) * 0.4]; }
    llevar(o2.lleva, estado, p); aplicar(p, t);
    cuello.scale.y = L; cuello.position.y = L / 2; cab.position.y = L; cab.rotation.set(0, giro, -baja); ojo.scale.setScalar(ojoT); pupila.scale.setScalar(pup); parpado.scale.setScalar(ojoT); parpado.rotation.z = cierre;
    pupila.position.set(0.08, estado === 'inundado' ? 0.03 : 0, estado === 'tosiendo' ? sen(t * 5) * 0.03 : 0);
    boca.scale.y = 0.14 + abre * 1.25; diente.position.y = 0.75 + 0.05 * boca.scale.y - 0.012; diente.visible = abre > 0.12;
    faro.material.color.set(colB).multiplyScalar(Math.min(1, 0.35 + luzB)); if (baliza) { baliza.color.set(colB); baliza.intensity = luzB > 1 ? luzB * 0.7 : 0; }
    visor.visible = estado === 'soldar'; sol.visible = estado === 'soldar' || (o2.lleva === 'soldador' && MANOS_LIBRES.has(estado)); visor.material.emissiveIntensity = Math.random() * 0.8; campana.visible = estado === 'buzo';
    fx(t, estado === 'soldar' ? 'chispas' : estado === 'buzo' ? 'burbujas' : estado === 'tosiendo' ? 'gotas' : null, estado === 'soldar' ? PUNTA : estado === 'buzo' ? [0.02, 1.5, 0] : [0.36, 0.76, 0]);
  };
  return g;
}

// =====================================================================================================================
// C · BIGOTES — el marinero de juguete de ahora, llevado al absurdo: barriga, jersey de rayas, gorro de lana y un
// bigote más ancho que la cabeza, que hace de cara.
// =====================================================================================================================
export function bigotes({ color = COLORES[0] } = {}) {
  const i = Math.max(0, COLORES.indexOf(color)), g = new THREE.Group(), col = new THREE.Color(color), { cuerpo, brazo, pierna, aplicar } = esqueleto(g), k = kit(cuerpo);
  const rayas = document.createElement('canvas'); rayas.width = 4; rayas.height = 64; const gr = rayas.getContext('2d'); for (let n = 0; n < 8; n++) { gr.fillStyle = n % 2 ? '#e8dfc4' : '#' + col.getHexString(); gr.fillRect(0, n * 8, 4, 8); }
  const tr = new THREE.CanvasTexture(rayas); tr.colorSpace = THREE.SRGBColorSpace; tr.magFilter = THREE.NearestFilter;
  const mono = M(col, { roughness: 0.9, side: THREE.DoubleSide }), jersey = M(0xffffff, { roughness: 0.9, map: tr }), piel = M(0xe8b98e, { roughness: 0.7 }), pelo = M([0x2a1c12, 0xb5551f, 0x111214, 0xd8d4c8][i % 4], { roughness: 0.9 }), punta = pelo.clone(), bota = M(0x23282b, { roughness: 0.9 }), tela = M(0xf2efe6, { roughness: 0.8 });
  pierna(0.34, 0.11, (p) => { k.pon(capsula(0.075, 0.16), bota, 0, -0.17, 0, p); k.caja(0.2, 0.07, 0.13, bota, 0.04, -0.305, 0, p); });
  k.pon(bola(0.27, 20, 16), jersey, 0, 0.58, 0).scale.set(1, 1.15, 1.05); k.cil(0.265, 0.05, bota, 0, 0.5, 0, cuerpo, 24).scale.z = 1.05; k.caja(0.02, 0.07, 0.09, M(0xe6a23c, { metalness: 0.6, roughness: 0.4 }), 0.265, 0.5, 0);
  const cab = new THREE.Group(); cab.position.y = 1.12; cuerpo.add(cab); const kc = kit(cab);
  kc.pon(bola(0.3, 22, 18), piel, 0, 0, 0); kc.pon(bola(0.065, 12, 10), M(0xd98f78, { roughness: 0.6 }), 0.3, -0.01, 0);
  for (const s of [-1, 1]) kc.pon(bola(0.07, 10, 8), piel, 0, -0.02, s * 0.29);
  const ojos = [], pupilas = [], parpados = [], cejas = [], bigote = [];
  for (const s of [-1, 1]) {
    const o = kc.pon(bola(0.08, 14, 12), luz(0xfffdf4), 0.245, 0.1, s * 0.1); ojos.push(o); pupilas.push(kc.pon(bola(0.033, 10, 8), luz(0x101214), 0.068, 0, 0, o));
    const pp = kc.pon(cupula(0.086), piel, 0.245, 0.1, s * 0.1); parpados.push(pp);
    cejas.push(kc.caja(0.035, 0.035, 0.14, pelo, 0.3, 0.23, s * 0.1));
    const p1 = new THREE.Group(); p1.position.set(0.3, -0.1, s * 0.02); cab.add(p1); kc.pon(capsula(0.06, 0.2), pelo, 0, 0, s * 0.13, p1).rotation.x = PI / 2;
    const p2 = new THREE.Group(); p2.position.set(0, 0, s * 0.27); p1.add(p2); kc.pon(new THREE.ConeGeometry(0.055, 0.26, 10), punta, 0, 0, s * 0.12, p2).rotation.x = s * PI / 2;
    bigote.push([p1, p2, s]);
  }
  const boca = kc.pon(bola(0.06, 12, 10), luz(0x2a0f0c), 0.265, -0.17, 0);
  const gorra = new THREE.Group(); cab.add(gorra); const kg = kit(gorra); kg.pon(cupula(0.3), mono, 0, 0, 0).scale.y = 0.85; kg.pon(new THREE.TorusGeometry(0.285, 0.05, 8, 24), mono, 0, 0, 0).rotation.x = PI / 2; kg.pon(bola(0.06, 10, 8), tela, 0, 0.27, 0);
  const gafas = new THREE.Group(); gafas.visible = false; cab.add(gafas); const kf = kit(gafas), negro = M(0x0b1014, { roughness: 0.15, metalness: 0.7 });
  for (const s of [-1, 1]) kf.cil(0.095, 0.05, negro, 0.32, 0.1, s * 0.1).rotation.z = PI / 2; kf.pon(new THREE.TorusGeometry(0.305, 0.02, 6, 24), bota, 0, 0.1, 0).rotation.x = PI / 2;
  const pecera = kc.pon(bola(0.43, 24, 18), new THREE.MeshStandardMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, depthWrite: false }), 0.03, 0.03, 0); pecera.visible = false;
  const aro = k.cil(0.27, 0.07, M(0xb87333, { metalness: 0.7, roughness: 0.4 }), 0, 0.86, 0); aro.visible = false;
  brazo(0.78, 0.28, (b) => { k.pon(capsula(0.06, 0.22), mono, 0, -0.16, 0, b); k.pon(bola(0.075, 12, 10), piel, 0, -0.35, 0, b); });
  const sol = soldador(cuerpo), fx = efectos(cuerpo), llevar = enMano(cuerpo, 0.62);
  g.userData.animar = (t, estado, voz, o2 = {}) => {
    const v = voz ?? (estado === 'hablar' ? vozFalsa(t) : 0), p = pose(estado, t, v); llevar(o2.lleva, estado, p); aplicar(p, t);
    let sube = 0.15 + 0.05 * sen(t * 2), rizo = 0.6, aleteo = v * 0.5, ojoT = 1, pup = 1, cierre = 0.7, ceja = 0, cejaY = 0, abre = v, gy = 0.14, gz = 0.45, gx = 0, infla = 1, mx = sen(t * 0.7) * 0.03, my = 0;
    if ((t % 3.3) < 0.12) cierre = -0.5;
    if (estado === 'susto') { sube = 1.25 + 0.06 * sen(t * 40); rizo = 0.1; ojoT = 1.6; pup = 0.5; cierre = 1.3; cejaY = 0.02; abre = 1; gy = 0.3 + p.salto * 0.5; gz = 0.45 + p.salto * 5; mx = 0; }
    else if (estado === 'soldar') { sube = 0.35; ceja = -0.5; abre = 0; }
    else if (estado === 'inundado') { infla = 1.1 + 0.02 * sen(t * 5); sube = 0.9 + 0.2 * sen(t * 2); rizo = -0.3 + 0.3 * sen(t * 2.6); gy = 0.5 + 0.04 * sen(t * 2); gz = 0.7; gx = 0.2 * sen(t * 1.3); my = 0.035; mx = 0; ojoT = 1.2; cierre = 1.1; abre = 0; }
    else if (estado === 'oscuras') { ojoT = 1.3; pup = 1.3; mx = sen(t * 1.2) * 0.04; cierre = 1.1; ceja = 0.5; cejaY = 0.04; sube = -0.1 + 0.04 * sen(t * 18); abre = 0.15; }
    else if (estado === 'buzo') { sube = 0.05; rizo = 1.3; abre = 0.2; }
    else if (estado === 'tosiendo') { sube = -1.0; rizo = -0.4; cierre = 0.1; pup = 0.7; abre = 0.4 + p.tos; ceja = 0.5; gz = -0.25; gy = 0.17; }
    cab.rotation.set(-p.roll, p.yaw, -p.cabeceo); cab.scale.setScalar(infla);
    bigote.forEach(([p1, p2, s]) => { p1.rotation.x = -s * (sube + aleteo * sen(t * 22 + s)); p2.rotation.x = -s * rizo; p1.position.x = estado === 'buzo' ? 0.34 : 0.3; });
    ojos.forEach((o, n) => { o.scale.setScalar(ojoT); pupilas[n].scale.setScalar(pup); pupilas[n].position.set(0.068, my, mx); parpados[n].scale.setScalar(ojoT); parpados[n].rotation.z = cierre; cejas[n].position.y = 0.23 + cejaY + (ojoT - 1) * 0.08; cejas[n].rotation.x = (n ? 1 : -1) * ceja; });
    boca.scale.set(1, 0.2 + abre * 1.1, 0.6 + abre * 0.5);
    gorra.position.set(0, gy, 0); gorra.rotation.set(gx, 0, gz); gorra.visible = estado !== 'buzo';
    gafas.visible = estado === 'soldar'; sol.visible = estado === 'soldar' || (o2.lleva === 'soldador' && MANOS_LIBRES.has(estado)); pecera.visible = aro.visible = estado === 'buzo';
    punta.emissive.set(0xff6a1a); punta.emissiveIntensity = estado === 'soldar' ? 0.7 + 0.6 * Math.random() : 0;
    fx(t, estado === 'soldar' ? 'chispas' : estado === 'buzo' || estado === 'inundado' ? 'burbujas' : estado === 'tosiendo' ? 'gotas' : null, estado === 'soldar' ? PUNTA : estado === 'tosiendo' ? [0.5, 0.75, 0] : [0.2, 1.5, 0]);
  };
  return g;
}

// El catálogo: lo que se elige en la sala. Para añadir uno, una línea más (id único, nombre, frase y su función).
export const CATALOGO = [
  { id: 'escafandras', nombre: 'Escafandras', hacer: escafandra, frase: 'Casco de buzo con la cara en el cristal. Se le ve a oscuras.' },
  { id: 'boyas', nombre: 'Boyas', hacer: boya, frase: 'Boya con patas de pato y un ojo en el periscopio. La baliza parpadea al hablar.' },
  { id: 'bigotes', nombre: 'Bigotes', hacer: bigotes, frase: 'Marinero con gorro de lana y un bigote que hace de cara.' },
];
export const IDS = CATALOGO.map((c) => c.id);
export const tripulante = (id) => CATALOGO.find((c) => c.id === id) || CATALOGO[0];
