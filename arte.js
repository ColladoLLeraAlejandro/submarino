// Submarino: el arte «chatarra soviética de juguete». Todo se genera aquí (texturas pintadas en lienzo y piezas
// hechas de formas sencillas y cabezonas), sin archivos que descargar: pesa poco y va fluido con tres pestañas.
// Paleta aprobada: metal verde apagado, óxido marrón, rojo y verde de botón, ámbar, hueso y fondo casi negro verdoso.
import * as THREE from 'three';
import { sistemas, fichasUsadas, FICHAS, UMBRAL, hayFuego, rotuloBomba, porQueNoBomba } from './logica.js';
import { esCartel, CARTELES_NUEVOS } from './miedo.js';
import { vestir, rematarExtintor } from './objetos.js';
import { TENSION } from './tension.js';

export const PALETA = { metal: '#4f6a57', oxido: '#7a5132', rojo: '#e0483c', verde: '#3fcf73', ambar: '#e6a23c', hueso: '#e8dfc4', fondo: '#1b2420', cobre: '#b87333', fosforo: '#7dff9a' };
const MANO = '"Bradley Hand", "Segoe Print", "Marker Felt", "Comic Sans MS", cursive';
const MONO = 'ui-monospace, Menlo, Consolas, monospace';
const CHAPA = '"DIN Condensed", "Bahnschrift", "Arial Narrow", Impact, system-ui, sans-serif';

// azar con semilla, para que la chapa salga igual en las tres pantallas
function azar(s) { return () => { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 0) % 100000) / 100000; }; }
function lienzo(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function textura(c, rep) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}

// Chapa pintada: color de base desigual, manchas y chorretones de óxido, juntas y remaches. Devuelve color y relieve.
function chapa({ base = PALETA.metal, semilla = 1, oxido = 1, juntas = true, tam = 512 } = {}) {
  const r = azar(semilla), [c, g] = lienzo(tam, tam), [cr, gr] = lienzo(tam, tam);
  g.fillStyle = base; g.fillRect(0, 0, tam, tam);
  gr.fillStyle = '#808080'; gr.fillRect(0, 0, tam, tam);
  // pintura desigual: brochazos claros y oscuros
  for (let i = 0; i < 90; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,255,235,${0.015 + r() * 0.03})` : `rgba(0,10,5,${0.02 + r() * 0.05})`;
    const w = 60 + r() * 160; g.fillRect(r() * tam - 40, r() * tam, w, 20 + r() * 60);
  }
  // óxido: manchas con borde irregular, más en las juntas, y chorretones hacia abajo
  const mancha = (x, y, R) => {
    for (let k = 0; k < 14; k++) {
      const a = r() * 6.3, d = r() * R * 0.7, rr = R * (0.25 + r() * 0.5);
      const gd = g.createRadialGradient(x + Math.cos(a) * d, y + Math.sin(a) * d, 0, x + Math.cos(a) * d, y + Math.sin(a) * d, rr);
      gd.addColorStop(0, `rgba(122,81,50,${0.5 * oxido})`); gd.addColorStop(0.6, `rgba(96,58,34,${0.3 * oxido})`); gd.addColorStop(1, 'rgba(122,81,50,0)');
      g.fillStyle = gd; g.fillRect(x - R * 2, y - R * 2, R * 4, R * 4);
    }
    const largo = 40 + r() * 150, gd = g.createLinearGradient(0, y, 0, y + largo);
    gd.addColorStop(0, `rgba(110,68,40,${0.45 * oxido})`); gd.addColorStop(1, 'rgba(110,68,40,0)');
    g.fillStyle = gd; g.fillRect(x - 3 - r() * 5, y, 5 + r() * 9, largo);
  };
  for (let i = 0; i < 7 * oxido; i++) mancha(r() * tam, r() * tam, 18 + r() * 40);
  if (juntas) {
    for (let i = 0; i < 6; i++) mancha(r() * tam, r() < 0.5 ? 6 : tam - 8, 14 + r() * 22);
    // juntas de plancha en los bordes del azulejo y remaches a los dos lados
    g.fillStyle = 'rgba(8,14,11,.75)'; g.fillRect(0, 0, tam, 5); g.fillRect(0, 0, 5, tam);
    g.fillStyle = 'rgba(255,255,240,.10)'; g.fillRect(0, 5, tam, 2); g.fillRect(5, 0, 2, tam);
    gr.fillStyle = '#303030'; gr.fillRect(0, 0, tam, 5); gr.fillRect(0, 0, 5, tam);
    const remache = (x, y) => {
      g.fillStyle = 'rgba(10,16,12,.8)'; g.beginPath(); g.arc(x + 1.5, y + 2, 8, 0, 7); g.fill();
      g.fillStyle = '#3c5245'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,230,.28)'; g.beginPath(); g.arc(x - 2, y - 2.5, 2.6, 0, 7); g.fill();
      if (r() < 0.35) { g.fillStyle = 'rgba(122,81,50,.55)'; g.fillRect(x - 2, y + 5, 4, 14 + r() * 30); }
      const gd = gr.createRadialGradient(x, y, 0, x, y, 8); gd.addColorStop(0, '#ffffff'); gd.addColorStop(1, '#808080');
      gr.fillStyle = gd; gr.beginPath(); gr.arc(x, y, 8, 0, 7); gr.fill();
    };
    for (let k = 32; k < tam; k += 64) { remache(k, 22); remache(k, tam - 18); remache(22, k); remache(tam - 18, k); }
  }
  // desconchones: la pintura salta y se ve metal oscuro
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(30,36,32,${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * tam, r() * tam, 1 + r() * 5, 1 + r() * 3, r() * 3, 0, 7); g.fill(); }
  return { color: c, relieve: cr };
}
function matChapa(opts, rep, extra = {}) {
  const { color, relieve } = chapa(opts);
  const bump = new THREE.CanvasTexture(relieve); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; if (rep) bump.repeat.set(rep[0], rep[1]);
  return new THREE.MeshStandardMaterial({ map: textura(color, rep), bumpMap: bump, bumpScale: 1.6, roughness: 0.78, metalness: 0.25, ...extra });
}
function sueloRejilla() {
  const [c, g] = lienzo(256, 256), r = azar(7);
  g.fillStyle = '#272d29'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) for (let x = 0; x < 256; x += 32) {
    g.fillStyle = '#39423c'; g.save(); g.translate(x + 16, y + 16); g.rotate(((x + y) / 32) % 2 ? 0.78 : -0.78); g.fillRect(-10, -2.5, 20, 5); g.restore();
  }
  for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(122,81,50,${0.08 + r() * 0.14})`; g.beginPath(); g.arc(r() * 256, r() * 256, 8 + r() * 26, 0, 7); g.fill(); }
  g.fillStyle = '#12161a'; g.fillRect(0, 0, 256, 3); g.fillRect(0, 0, 3, 256);
  return textura(c);
}

// Rótulo de chapa: placa oscura atornillada con letras de plantilla. Sin luz propia no se leería a oscuras: es MeshBasic.
export function placa(texto, w, h, { color = '#ffd24a', fondo = '#141a17', letra = 0.62 } = {}) {
  const [c, g] = lienzo(Math.round(512 * (w / h) / 4) * 2, 256), W = c.width;
  const gastada = CARTELES_NUEVOS;   // sin marco dorado ni amarillo: chapa oscura con letra clara y comida
  if (gastada) { fondo = '#141b1a'; if (color === '#ffd24a') color = '#aaa48a'; }
  g.fillStyle = fondo; g.fillRect(0, 0, W, 256);
  if (gastada) { g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, 248); }
  else { g.strokeStyle = color; g.globalAlpha = 0.55; g.lineWidth = 6; g.strokeRect(12, 12, W - 24, 232); g.globalAlpha = 1; }
  g.fillStyle = color; g.font = `700 ${Math.round(256 * letra)}px ${CHAPA}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(texto, W / 2, 136, W - 90);
  if (gastada) { g.fillStyle = fondo; for (let i = 0; i < W / 5; i++) { g.globalAlpha = 0.5 + Math.random() * 0.5; g.fillRect(Math.random() * W, 40 + Math.random() * 180, 2 + Math.random() * 9, 1 + Math.random() * 4); } g.globalAlpha = 1; }
  g.fillStyle = gastada ? '#3a403c' : '#6b6f66'; for (const [x, y] of [[26, 26], [W - 26, 26], [26, 230], [W - 26, 230]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  return esCartel(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textura(c) })), 'placa');
}
// Nota de papel escrita a mano y pegada con cinta. tachado: una palabra que alguien corrigió.
let texChapita = null;
export function nota(lineas, w, h, { tachado = null, papel = PALETA.hueso, giro = 0.04, letra = MANO } = {}) {
  if (CARTELES_NUEVOS && lineas.length === 1 && !tachado && String(lineas[0]).length <= 18) return placa(String(lineas[0]), w, h, { letra: 0.5 });   // etiqueta corta: se queda escrita, en chapa
  if (CARTELES_NUEVOS) {   // en vez del papel, una chapita de instrucciones; lo que decía sale en pantalla al mirarla de cerca
    if (!texChapita) { const [c, g] = lienzo(128, 88); const gd = g.createLinearGradient(0, 0, 0, 88); gd.addColorStop(0, '#b89a58'); gd.addColorStop(1, '#7a5c26'); g.fillStyle = gd; g.fillRect(0, 0, 128, 88);
      g.strokeStyle = 'rgba(40,26,8,.8)'; g.lineWidth = 5; g.strokeRect(4, 4, 120, 80); g.fillStyle = 'rgba(40,26,8,.75)'; for (const [y, a] of [[24, 84], [40, 70], [56, 80], [72, 52]]) g.fillRect(22, y - 3, a, 6);
      for (const x of [11, 117]) { g.beginPath(); g.arc(x, 44, 4, 0, 7); g.fill(); } texChapita = textura(c); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.09), new THREE.MeshBasicMaterial({ map: texChapita, color: 0xa8a090 }));
    return esCartel(m, 'laton', (tachado ? `«${tachado}», tachado. ` : '') + lineas.join(' ').replace(/\s+/g, ' '));
  }
  const [c, g] = lienzo(512, Math.round(512 * h / w)), H = c.height;
  g.fillStyle = papel; g.fillRect(0, 0, 512, H);
  g.fillStyle = 'rgba(120,90,40,.10)'; for (let i = 0; i < 9; i++) g.fillRect(0, (i * 53) % H, 512, 14);
  g.fillStyle = '#1d2530'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const alto = Math.min(H / (lineas.length + (tachado ? 1.2 : lineas.length > 2 ? 1.0 : 0.4)), 120); g.font = `700 ${Math.round(alto * 0.78)}px ${letra}`;
  let y = H / 2 - (alto * (lineas.length - 1 + (tachado ? 1 : 0))) / 2 + (lineas.length > 2 ? 14 : 4);
  if (tachado) { g.fillText(tachado, 256, y, 440); const m = Math.min(g.measureText(tachado).width, 440); g.strokeStyle = '#b3261e'; g.lineWidth = 7; g.beginPath(); g.moveTo(256 - m / 2 - 12, y + 6); g.lineTo(256 + m / 2 + 12, y - 8); g.stroke(); y += alto; }
  for (const l of lineas) { g.fillText(l, 256, y, 470); y += alto; }
  // cinta americana en dos esquinas
  g.fillStyle = 'rgba(150,156,150,.92)'; g.save(); g.translate(34, 12); g.rotate(-0.6); g.fillRect(-60, -15, 120, 30); g.restore();
  g.save(); g.translate(478, 12); g.rotate(0.6); g.fillRect(-60, -15, 120, 30); g.restore();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textura(c), color: 0xbdbdbd }));
  m.rotation.z = giro; return esCartel(m, 'nota');
}

// ---------- el casco: lo comparten las tres salas ----------
export function materialesCasco(LARGO) {
  return {
    pared: matChapa({ semilla: 11 }, [LARGO / 1.2, 2]),
    techo: matChapa({ semilla: 23, base: '#3d5346', oxido: 1.3 }, [LARGO / 1.2, 2.5]),
    mamparo: matChapa({ semilla: 37, base: '#465f4e' }, [2.5, 2]),
    suelo: new THREE.MeshStandardMaterial({ map: (() => { const t = sueloRejilla(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(LARGO / 0.75, 4); return t; })(), roughness: 0.85, metalness: 0.3 }),
    cuaderna: new THREE.MeshStandardMaterial({ color: 0x34473b, roughness: 0.7, metalness: 0.3 }),
  };
}

// ---------- piezas comunes ----------
const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2, ...extra });
const luz = (color) => new THREE.MeshBasicMaterial({ color });
function kit(padre0) {
  const pon = (geo, mat, x, y, z, padre = padre0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); padre.add(m); return m; };
  return { pon, caja: (w, h, d, mat, x, y, z, padre) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, padre), cil: (r, h, mat, x, y, z, padre, seg = 20) => pon(new THREE.CylinderGeometry(r, r, h, seg), mat, x, y, z, padre) };
}
let MAT = null;
const mat = () => MAT || (MAT = {
  cobre: M(0xb87333, { roughness: 0.42, metalness: 0.7 }), cobreViejo: M(0x7d6a4a, { roughness: 0.6, metalness: 0.5 }),
  hierro: M(0x1c211e, { roughness: 0.55, metalness: 0.5 }), cinta: M(0x9aa09a, { roughness: 0.9 }),
  oscura: M(0x191e1b, { roughness: 0.5, metalness: 0.4 }), cromo: M(0xc9ced0, { metalness: 0.8, roughness: 0.3 }),
  rojo: M(0xe0483c, { roughness: 0.5 }), tinta: luz(0x1a1a18),
});

// ---------- el juguete de hojalata (dirección D): esmalte de color, latón y crema ----------
// esmalte de cada puesto: sonar azul, timón rojo, máquinas verde agua (contrastan con el forro de su sala)
const ESMALTE = [0x2f6fd8, 0xd8452f, 0x22a08f];
let MATJ = null;
const matJ = () => MATJ || (MATJ = {
  laton: M(0xd9a441, { roughness: 0.3, metalness: 0.85, emissive: 0x4a3008, emissiveIntensity: 0.35 }),
  crema: M(0xe4d3ad, { roughness: 0.5, metalness: 0.1, emissive: 0xe4d3ad, emissiveIntensity: 0.03 }),
  cristal: new THREE.MeshStandardMaterial({ color: 0xd8f0ff, transparent: true, opacity: 0.13, roughness: 0.03, metalness: 0.3, depthWrite: false }),
  goma: M(0x221d1a, { roughness: 0.8 }), oscuro: M(0x1d1a18, { roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }),
  invisible: new THREE.MeshBasicMaterial({ visible: false }),   // solo para el clic: no se dibuja
});
const esmalte = (c) => M(c, { roughness: 0.3, metalness: 0.35, emissive: c, emissiveIntensity: 0.07 });
// funde piezas del mismo material en una sola (una llamada de dibujo): [[geometría, x, y, z, rx, ry, rz], ...]
const O3 = new THREE.Object3D();
function fundir(piezas) {
  const pos = [], nor = [], uv = [];
  for (const [g0, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of piezas) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone(); O3.position.set(x, y, z); O3.rotation.set(rx, ry, rz); O3.updateMatrix(); g.applyMatrix4(O3.matrix);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...(g.attributes.uv?.array || new Float32Array(g.attributes.position.count * 2)));
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return r;
}
// placa de latón grabada: el nombre del aparato, pequeño, como en un juguete (luz propia tenue para leerse a oscuras)
export function placaLaton(texto, w, h, { tinta = '#3a2608' } = {}) {
  const [c, g] = lienzo(Math.round(256 * (w / h) / 2) * 2, 128), W = c.width;
  const gd = g.createLinearGradient(0, 0, 0, 128); gd.addColorStop(0, '#f3cf72'); gd.addColorStop(0.5, '#d6a443'); gd.addColorStop(1, '#a8772a');
  g.fillStyle = gd; g.fillRect(0, 0, W, 128); g.strokeStyle = 'rgba(70,45,10,.7)'; g.lineWidth = 5; g.strokeRect(7, 7, W - 14, 114);
  g.fillStyle = tinta; g.font = `700 ${Math.round(128 * 0.66)}px ${CHAPA}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(texto, W / 2, 70, W - 50);
  g.fillStyle = 'rgba(70,45,10,.8)'; for (const x of [20, W - 20]) { g.beginPath(); g.arc(x, 64, 7, 0, 7); g.fill(); }
  return esCartel(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textura(c), color: 0xb8b0a0 })), 'laton');
}

// Tira de fósforo: una lectura de texto que cambia (una o dos líneas). Luz propia: se lee a oscuras.
export function tira(w, h, { color = '#8dfaa6', px = 384 } = {}) {
  const [c, g] = lienzo(px, Math.max(32, Math.round(px * h / w))), t = textura(c), W = c.width, H = c.height;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
  let antes = null;
  m.userData.pon = (txt, col = color) => {
    if (txt + col === antes) return; antes = txt + col;
    g.fillStyle = '#07110b'; g.fillRect(0, 0, W, H); g.strokeStyle = '#26352c'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
    g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
    let lineas = [txt], tam = H * 0.6; g.font = `700 ${tam}px ${MONO}`;
    if (g.measureText(txt).width > (W - 24) * 1.2 && txt.includes(' ')) {
      const pal = txt.split(' '); let mejor = 1, dif = 1e9;
      for (let i = 1; i < pal.length; i++) { const d = Math.abs(pal.slice(0, i).join(' ').length - pal.slice(i).join(' ').length); if (d < dif) { dif = d; mejor = i; } }
      lineas = [pal.slice(0, mejor).join(' '), pal.slice(mejor).join(' ')]; tam = H * 0.38; g.font = `700 ${tam}px ${MONO}`;
    }
    lineas.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lineas.length - 1) / 2) * tam * 1.12 + 2, W - 22));
    t.needsUpdate = true;
  };
  m.userData.pon(''); return m;
}
// Indicador de aguja color hueso. rojo: tramo de la escala (0 a 1) pintado de rojo. Devuelve un grupo con pon(fracción, t).
const A0 = Math.PI * 0.88, BARRIDO = Math.PI * 1.24;
export function reloj(titulo, r, { rojo = null, marcas = null } = {}) {
  const [c, g] = lienzo(256, 256), grupo = new THREE.Group(), k = kit(grupo);
  g.fillStyle = PALETA.hueso; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
  if (rojo) { g.strokeStyle = PALETA.rojo; g.lineWidth = 20; g.beginPath(); g.arc(128, 128, 96, A0 + rojo[0] * BARRIDO, A0 + rojo[1] * BARRIDO); g.stroke(); }
  g.strokeStyle = '#2a2a26'; g.lineWidth = 5;
  for (let i = 0; i <= 10; i++) { const a = A0 + (i / 10) * BARRIDO; g.beginPath(); g.moveTo(128 + Math.cos(a) * 84, 128 + Math.sin(a) * 84); g.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); g.stroke(); }
  g.fillStyle = '#2a2a26'; g.textAlign = 'center'; g.font = `700 34px ${CHAPA}`; g.fillText(titulo, 128, 204, 150);
  if (marcas) { g.font = `700 24px ${CHAPA}`; g.fillText(marcas[0], 76, 152); g.fillText(marcas[1], 172, 152); }
  k.cil(r * 1.1, 0.06, mat().oscura, 0, 0, -0.002, grupo, 26).rotation.x = Math.PI / 2;
  k.pon(new THREE.TorusGeometry(r * 1.06, r * 0.09, 8, 28), matJ().laton, 0, 0, 0.04);
  k.pon(new THREE.CircleGeometry(r, 26), new THREE.MeshBasicMaterial({ map: textura(c), color: 0xbcbcbc }), 0, 0, 0.035);
  { const cr = k.pon(new THREE.SphereGeometry(r * 1.5, 18, 5, 0, Math.PI * 2, 0, 0.72), matJ().cristal, 0, 0, 0.045 - r * 1.5 * Math.cos(0.72)); cr.rotation.x = Math.PI / 2; cr.renderOrder = 2; }
  const aguja = new THREE.Group(); aguja.position.z = 0.04; grupo.add(aguja);
  k.caja(r * 0.86, r * 0.08, 0.004, mat().tinta, r * 0.34, 0, 0, aguja);
  k.pon(new THREE.CircleGeometry(r * 0.12, 10), mat().tinta, 0, 0, 0.045);
  grupo.userData.pon = (f, t = 0) => { aguja.rotation.z = -A0 - Math.min(1, Math.max(0, f)) * BARRIDO + Math.sin(t * 23) * 0.012; };
  return grupo;
}
// Símbolo o palabra pintada encima de una tecla
const GLIFOS = new Map();
function glifo(texto, w, d) {
  const clave = texto + w + d; if (GLIFOS.has(clave)) return GLIFOS.get(clave);
  const [c, g] = lienzo(Math.max(64, Math.round(128 * w / d)), 128);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${texto.length > 2 ? 76 : 88}px ${CHAPA}`;
  g.fillText(texto, c.width / 2, 70, c.width - 16);
  const t = textura(c); GLIFOS.set(clave, t); return t;
}

// Taller de controles de un puesto. Cada control se monta mirando «hacia arriba» (eje y) dentro de un soporte:
// en el tablero queda tumbado y en el frente, de cara a la sala. inter: lista de piezas que se pueden pulsar.
function taller(inter, sala) {
  const sop = (padre, x, y, z, frontal) => { const g = new THREE.Group(); g.position.set(x, y, z); if (frontal) g.rotation.x = Math.PI / 2; padre.add(g); return g; };
  const registra = (m, id, accion, rotulo) => { m.userData = { ...m.userData, id, accion, rotulo, sala }; inter.push(m); return m; };
  // botón gordo redondo
  const boton = (g, { r = 0.1, alto = 0.06, color, id, accion, rotulo }) => {
    const k = kit(g); k.cil(r * 1.25, 0.03, matJ().laton, 0, 0.015, 0, g, 24);
    const b = k.cil(r, alto, M(color, { roughness: 0.35, emissive: color, emissiveIntensity: 0.25 }), 0, 0.03 + alto / 2, 0, g, 24);
    k.pon(new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), b.material, 0, alto / 2, 0, b).scale.y = 0.45;
    return registra(b, id, accion, rotulo);
  };
  // tecla cuadrada de baquelita con su símbolo o palabra; activa(sí) la enciende en ámbar
  const tecla = (g, texto, { w = 0.11, d = 0.11, id, accion, rotulo }) => {
    const k = kit(g), cuerpo = M(0x1b201d, { roughness: 0.45, metalness: 0.3 });
    k.caja(w + 0.03, 0.02, d + 0.03, matJ().laton, 0, 0.01, 0);
    const b = k.caja(w, 0.05, d, cuerpo, 0, 0.045, 0);
    const gl = k.pon(new THREE.PlaneGeometry(w * 0.92, d * 0.92), new THREE.MeshBasicMaterial({ map: glifo(texto, w, d), transparent: true, color: 0xe8dfc4 }), 0, 0.0262, 0, b); gl.rotation.x = -Math.PI / 2;
    b.userData.activa = (si) => { cuerpo.color.set(si ? 0xe6a23c : 0x1b201d); cuerpo.emissive.set(si ? 0xe6a23c : 0x000000); cuerpo.emissiveIntensity = si ? 0.55 : 0; gl.material.color.set(si ? 0x1a1408 : 0xe8dfc4); };
    return registra(b, id, accion, rotulo);
  };
  // etiqueta escrita a mano (tumbada en el tablero o pegada al frente)
  const etiqueta = (padre, lineas, w, h, x, y, z, { frontal = true, giro = 0, ...o } = {}) => { const n = nota(lineas, w, h, { giro, letra: frontal ? MANO : CHAPA, ...o }); if (!frontal) n.rotation.x = -Math.PI / 2; n.position.set(x, y, z); padre.add(n); return n; };
  return { sop, boton, tecla, etiqueta, registra };
}

// El mueble de un puesto, de juguete de hojalata: perfil con zócalo, frente, mesa inclinada, cara de instrumentos en
// crema y visera arriba con su tira de luz; todo en esmalte del color del puesto con filetes de latón y una llave de
// dar cuerda en el costado. Ancho 2,6 m, contra la pared de babor. Las piezas que se pulsan y los bloques del clic
// («ponerte al puesto») están donde estaban: solo cambia lo que se ve.
const ZF = 0.145, INCL = 0.5; // z del frente de aparatos e inclinación del tablero
function consola(sala, inter, i, { x, titulo, nombre }) {
  const con = new THREE.Group(); con.position.set(x, 0, -1.5); sala.add(con); // z local: 0 en la pared, + hacia la sala
  const k = kit(con), J = matJ(), esm = esmalte(ESMALTE[i]);
  // perfil de lado (z, y), extruido a lo ancho con los cantos redondeados
  const pf = new THREE.Shape(), P = [[0, 0], [0.52, 0], [0.52, 0.09], [0.6, 0.11], [0.6, 0.79], [0.585, 0.815], [0.105, 1.06], [0.105, 2.1], [0.31, 2.19], [0.32, 2.29], [0.2, 2.33], [0, 2.33]];
  P.forEach(([a, b], n) => (n ? pf.lineTo(a, b) : pf.moveTo(a, b)));
  const geo = new THREE.ExtrudeGeometry(pf, { depth: 2.55, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 4 });
  geo.rotateY(-Math.PI / 2); geo.translate(1.275, 0, 0); k.pon(geo, esm, 0, 0, 0);
  // cara de instrumentos y mesa en crema; zócalo oscuro
  k.caja(2.46, 1.06, 0.012, J.crema, 0, 1.57, 0.139);
  k.caja(2.6, 0.07, 0.52, J.crema, 0, 0.94, 0.33).rotation.x = INCL;
  k.caja(2.62, 0.09, 0.04, J.goma, 0, 0.045, 0.53);
  // latón fundido en una pieza: filetes de la mesa y de la visera, remaches de la cara, rejilla y pomo de la portezuela
  const L = [[new THREE.CylinderGeometry(0.018, 0.018, 2.62, 10), 0, 0.822, 0.605, 0, 0, Math.PI / 2], [new THREE.CylinderGeometry(0.016, 0.016, 2.62, 10), 0, 2.24, 0.345, 0, 0, Math.PI / 2],
    [new THREE.CylinderGeometry(0.014, 0.014, 2.5, 8), 0, 2.1, 0.15, 0, 0, Math.PI / 2], [new THREE.SphereGeometry(0.03, 10, 8), 0.7, 0.42, 0.625]];
  for (const sx of [-1.19, 1.19]) for (const y of [1.08, 1.57, 2.06]) L.push([new THREE.SphereGeometry(0.022, 8, 6), sx, y, 0.15]);
  for (let n = 0; n < 5; n++) L.push([new THREE.BoxGeometry(0.5, 0.022, 0.02), -0.8, 0.3 + n * 0.07, 0.61]);
  k.pon(fundir(L), J.laton, 0, 0, 0);
  k.caja(0.56, 0.46, 0.015, J.crema, 0.7, 0.42, 0.605);
  // la tira de luz bajo la visera: la cara del puesto tiene luz propia
  const tiraLuz = k.caja(2.3, 0.018, 0.03, luz(0xffe3a8), 0, 2.165, 0.25);
  // placa del nombre, pequeña, en la visera
  { const p = placaLaton(nombre, 0.42, 0.07); p.position.set(0, 2.24, 0.372); con.add(p); }
  // llave de dar cuerda en el costado (gira despacio)
  const llave = new THREE.Group(); llave.position.set(1.32, 0.55, 0.3); con.add(llave);
  k.cil(0.025, 0.14, J.laton, 0.07, 0, 0, llave, 10).rotation.z = Math.PI / 2;
  const asa = new THREE.Group(); asa.position.x = 0.15; llave.add(asa);
  for (const s of [-1, 1]) k.pon(new THREE.TorusGeometry(0.06, 0.017, 8, 18), J.laton, 0, s * 0.07, 0, asa).rotation.y = Math.PI / 2;
  // el clic de «ponerte al puesto»: los mismos bloques que antes, sin dibujarse
  const cuerpo = k.caja(2.6, 0.86, 0.56, J.invisible, 0, 0.43, 0.3), frenteM = k.caja(2.6, 1.14, 0.14, J.invisible, 0, 1.55, 0.07);
  for (const m of [cuerpo, frenteM]) { m.userData = { id: 'puesto' + i, puesto: true, rotulo: `Clic: ponerte al ${titulo}`, sala: i }; inter.push(m); }
  const tab = new THREE.Group(); tab.position.set(0, 0.975, 0.33); tab.rotation.x = INCL; con.add(tab);
  // apagado, la tira de luz de la visera se queda en un rescoldo
  llave.userData.oscuro = (o) => tiraLuz.material.color.set(o ? 0x2a2214 : 0xffe3a8);
  return { con, tab, k, kt: kit(tab), t: taller(inter, i), llave, esm };
}
// pantalla con su marco oscuro y una visera de latón encima
const marco = (k, w, h, x, y, padre) => { k.caja(w + 0.05, h + 0.05, 0.03, mat().oscura, x, y, ZF + 0.005, padre); return k.caja(w + 0.07, 0.014, 0.07, matJ().laton, x, y + h / 2 + 0.032, ZF + 0.045, padre); };
const enFrente = (con, m, x, y, dz = 0.022) => { m.position.set(x, y, ZF + dz); con.add(m); return m; };
// placa de latón de un aparato, en el frente
const placaEn = (con, texto, w, x, y) => enFrente(con, placaLaton(texto, w, 0.075), x, y, 0.008);

// lámpara de techo con jaula; devuelve la bombilla para apagarla
function lampara(sala, x, ALTO) {
  const k = kit(sala); k.cil(0.16, 0.05, mat().hierro, x, ALTO - 0.03, 0);
  const b = k.pon(new THREE.SphereGeometry(0.11, 14, 10), luz(0xffe2b0), x, ALTO - 0.13, 0); b.scale.y = 0.8;
  for (let i = 0; i < 4; i++) { const a = k.pon(new THREE.TorusGeometry(0.145, 0.008, 5, 16, Math.PI), mat().hierro, x, ALTO - 0.06, 0); a.rotation.x = Math.PI; a.rotation.y = i * Math.PI / 4; }
  return b;
}
// cuadernas con remaches de bulto y tuberías de techo, de x0 a x0+6; saltar: no pone cartela de babor sobre el mueble
function estructura(sala, { x0, ALTO, ANCHO, mats, xConsola }) {
  const k = kit(sala), zB = -ANCHO / 2, zE = ANCHO / 2, rems = [];
  for (let x = x0 + 0.5; x < x0 + 6; x += 1.25) {
    for (const z of [zB + 0.06, zE - 0.06]) { k.caja(0.12, ALTO, 0.12, mats.cuaderna, x, ALTO / 2, z); for (let y = 0.3; y < ALTO - 0.3; y += 0.36) rems.push([x, y, z + (z < 0 ? 0.065 : -0.065)]); }
    if (Math.abs(x - xConsola) < 1.4) k.caja(0.12, 0.12, ANCHO - 0.6, mats.cuaderna, x, ALTO - 0.06, 0.3); else k.caja(0.12, 0.12, ANCHO, mats.cuaderna, x, ALTO - 0.06, 0);
    for (const s of [-1, 1]) { if (s < 0 && Math.abs(x - xConsola) < 1.4) continue; k.caja(0.1, 0.1, 0.62, mats.cuaderna, x, ALTO - 0.27, s * (ANCHO / 2 - 0.27)).rotation.x = s * Math.PI / 4; }
  }
  const rem = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 8, 6), M(0x2a3a30, { metalness: 0.4 }), rems.length), o = new THREE.Object3D();
  rems.forEach(([x, y, z], n) => { o.position.set(x, y, z); o.updateMatrix(); rem.setMatrixAt(n, o.matrix); }); sala.add(rem);
  const tubo = (r, y, z, m) => { const a = x0 + 0.08, b = x0 + 5.92; k.cil(r, b - a, m, (a + b) / 2, y, z).rotation.z = Math.PI / 2; for (let x = a + 0.4; x < b; x += 1.25) k.cil(r * 1.55, 0.07, mat().cobreViejo, x, y, z).rotation.z = Math.PI / 2; };
  tubo(0.07, ALTO - 0.22, 0.95, mat().cobre); tubo(0.045, ALTO - 0.2, 0.72, mat().cobreViejo); tubo(0.055, ALTO - 0.24, -0.55, mat().cobre);
}

// ---------- la sala de SONAR ----------
// Devuelve animar(e, t, ctx) para lo que se mueve y lienzos {sonar, camara}: el juego pinta en ellos el sonar y la cámara de verdad.
export function salaSonar(escena, inter, { x0 = 0, ALTO = 2.4, ANCHO = 3, mats }) {
  const sala = new THREE.Group(); escena.add(sala);
  const k = kit(sala), zB = -ANCHO / 2, zE = ANCHO / 2, xC = x0 + 1.6;
  const { cobre, cobreViejo, hierro, cinta, oscura } = mat();
  estructura(sala, { x0, ALTO, ANCHO, mats, xConsola: xC });
  // bajante con llave de paso roja
  const xB = x0 + 4.02;
  k.cil(0.055, 1.3, cobre, xB, ALTO - 0.89, zB + 0.2); k.pon(new THREE.SphereGeometry(0.075, 12, 10), cobreViejo, xB, ALTO - 0.24, zB + 0.2);
  k.cil(0.055, 0.75, cobre, xB, ALTO - 0.24, zB + 0.57).rotation.x = Math.PI / 2;
  const llave = new THREE.Group(); llave.position.set(xB, 1.35, zB + 0.34); sala.add(llave);
  k.pon(new THREE.TorusGeometry(0.13, 0.025, 8, 20), mat().rojo, 0, 0, 0, llave);
  for (const a of [0, Math.PI / 2]) k.caja(0.26, 0.03, 0.03, mat().rojo, 0, 0, 0, llave).rotation.z = a;
  k.cil(0.03, 0.14, hierro, xB, 1.35, zB + 0.27).rotation.x = Math.PI / 2;
  // la chapuza: un empalme con cinta americana que gotea, y un cubo debajo
  const xGota = x0 + 4.3, zGota = 0.95;
  k.cil(0.085, 0.3, cinta, xGota, ALTO - 0.22, zGota).rotation.z = Math.PI / 2; k.cil(0.09, 0.07, cinta, xGota + 0.06, ALTO - 0.22, zGota).rotation.z = Math.PI / 2 + 0.25;
  { const n = nota(['CASI'], 0.3, 0.2, { tachado: 'ARREGLADO', giro: -0.08 }); n.position.set(xGota + 0.45, ALTO - 0.55, zE - 0.13); n.rotation.y = Math.PI; sala.add(n); }
  const cubo = new THREE.Group(); cubo.position.set(xGota, 0, zGota + 0.1); sala.add(cubo);
  k.pon(new THREE.CylinderGeometry(0.2, 0.15, 0.3, 18, 1, true), M(0x8b97a0, { roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide }), 0, 0.15, 0, cubo);
  k.cil(0.15, 0.02, M(0x8b97a0, { metalness: 0.6 }), 0, 0.01, 0, cubo); k.cil(0.185, 0.01, M(0x2f5f78, { roughness: 0.15 }), 0, 0.22, 0, cubo);
  { const a = k.pon(new THREE.TorusGeometry(0.2, 0.012, 6, 18, Math.PI), hierro, 0, 0.3, 0, cubo); a.rotation.y = 0.5; a.rotation.x = 0.5; }
  const gota = k.pon(new THREE.SphereGeometry(0.013, 8, 6), M(0x86b4c8, { roughness: 0.1, emissive: 0x86b4c8, emissiveIntensity: 0.15 }), xGota, 2, zGota); gota.scale.y = 1.8;
  // mamparo de proa: una escotilla redonda condenada, con su volante y su aviso
  const xP = x0 + 0.06;
  k.cil(0.62, 0.08, mats.cuaderna, xP, 1.15, 0.45, sala, 28).rotation.z = Math.PI / 2;
  k.cil(0.5, 0.1, M(0x55705c, { roughness: 0.7, metalness: 0.3 }), xP + 0.03, 1.15, 0.45, sala, 28).rotation.z = Math.PI / 2;
  const volante = new THREE.Group(); volante.position.set(xP + 0.16, 1.15, 0.45); volante.rotation.y = Math.PI / 2; sala.add(volante);
  k.pon(new THREE.TorusGeometry(0.2, 0.03, 8, 22), hierro, 0, 0, 0, volante);
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) k.caja(0.4, 0.035, 0.035, hierro, 0, 0, 0, volante).rotation.z = a;
  for (let n = 0; n < 10; n++) { const a = n * Math.PI / 5; k.cil(0.035, 0.05, hierro, xP + 0.08, 1.15 + Math.sin(a) * 0.56, 0.45 + Math.cos(a) * 0.56, sala, 6).rotation.z = Math.PI / 2; }
  { const n = nota(['Fuera hay mar.'], 0.5, 0.3, { tachado: 'NO ABRIR', giro: 0.06 }); n.position.set(xP + 0.02, 1.98, 0.5); n.rotation.y = Math.PI / 2; sala.add(n); }
  { const p = placa('PROA', 0.5, 0.16, { color: '#e8dfc4' }); p.position.set(xP + 0.02, 2.2, -0.2); p.rotation.y = Math.PI / 2; sala.add(p); }

  // ---------- la consola: aquí se juega ----------
  const { con, tab, k: kc, kt, t, llave: llaveC } = consola(sala, inter, 0, { x: xC, titulo: 'PUESTO DE SONAR', nombre: 'SONAR' });
  // pantalla redonda de fósforo: el sonar de verdad
  const [lSonar] = lienzo(300, 300), [lCam] = lienzo(260, 190);
  const tSonar = textura(lSonar), tCam = textura(lCam);
  const X1 = -0.74, Y1 = 1.68;
  kc.pon(new THREE.TorusGeometry(0.39, 0.05, 10, 32), oscura, X1, Y1, ZF + 0.02); kc.pon(new THREE.TorusGeometry(0.43, 0.018, 8, 36), matJ().laton, X1, Y1, ZF + 0.05);
  { const v = new THREE.CylinderGeometry(0.44, 0.44, 0.16, 28, 1, true, Math.PI / 2, Math.PI); v.rotateX(Math.PI / 2); kc.pon(v, matJ().oscuro, X1, Y1, ZF + 0.09); }   // visera
  const mSonar = new THREE.MeshBasicMaterial({ map: tSonar });
  kc.pon(new THREE.CircleGeometry(0.385, 36), mSonar, X1, Y1, ZF + 0.012);
  for (let n = 0; n < 4; n++) { const a = Math.PI / 4 + n * Math.PI / 2; kc.pon(new THREE.SphereGeometry(0.028, 8, 6), hierro, X1 + Math.cos(a) * 0.47, Y1 + Math.sin(a) * 0.47, ZF + 0.03); }
  const brillo = new THREE.PointLight(0x5dff8a, 1.4, 3.2, 1.6); brillo.position.set(X1, Y1, 0.6); con.add(brillo);
  marco(kc, 0.84, 0.1, X1, 1.19); const tSonarTxt = enFrente(con, tira(0.84, 0.1, { px: 512 }), X1, 1.19);
  // monitor de la cámara del brazo
  const X2 = 0.22;
  placaEn(con, 'CÁMARA DEL BRAZO', 0.5, X2, 2.04);
  kc.caja(0.72, 0.56, 0.06, oscura, X2, 1.7, ZF + 0.01);
  kc.pon(fundir([[new THREE.BoxGeometry(0.76, 0.02, 0.14), 0, 0.29, 0.07], [new THREE.BoxGeometry(0.02, 0.58, 0.1), -0.37, 0, 0.05], [new THREE.BoxGeometry(0.02, 0.58, 0.1), 0.37, 0, 0.05]]), matJ().oscuro, X2, 1.7, ZF + 0.03);   // visera
  const mCam = new THREE.MeshBasicMaterial({ map: tCam }); enFrente(con, new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.453), mCam), X2, 1.7, 0.045);
  marco(kc, 0.72, 0.15, X2, 1.3); const tBrazoTxt = enFrente(con, tira(0.72, 0.15, { px: 512 }), X2, 1.3);
  // a la derecha: aguja de ruido, pilotos y la leyenda del sonar en una nota
  const rRuido = reloj('RUIDO', 0.16, { rojo: [UMBRAL / 100, 1] }); rRuido.position.set(0.86, 1.93, ZF); con.add(rRuido);
  const pilotos = [[1.13, 2.02, 0x3fcf73], [1.13, 1.93, 0xe6a23c], [1.13, 1.84, 0xe0483c]].map(([x, y, c]) => {
    kc.cil(0.036, 0.03, matJ().laton, x, y, ZF, con, 12).rotation.x = Math.PI / 2;
    const p = kc.pon(new THREE.SphereGeometry(0.026, 10, 8), luz(c), x, y, ZF + 0.02); p.userData.c = new THREE.Color(c); return p;
  });
  enFrente(con, leyendaSonar(0.6, 0.58), 0.93, 1.43, 0.012).rotation.z = -0.03;
  // en el tablero: el botón rojo del pulso, y la cruz del brazo con la pinza verde en medio
  t.boton(t.sop(tab, X1 + 0.1, 0, 0.07), { r: 0.12, alto: 0.07, color: 0xe0483c, id: 'pulso', accion: { t: 'pulso' }, rotulo: 'LANZAR PULSO de sonar (hace ruido)' });
  t.etiqueta(tab, ['PULSO', '(hace ruido)'], 0.3, 0.17, X1 - 0.32, 0.012, 0.07, { frontal: false, giro: 0.04 });
  for (const [dx, dy, s] of [[0, -1, '▲'], [-1, 0, '◀'], [1, 0, '▶'], [0, 1, '▼']])
    t.tecla(t.sop(tab, X2 + dx * 0.14, 0, dy * 0.13), s, { w: 0.12, d: 0.11, id: `brazo:${dx},${dy}`, accion: { t: 'brazo', dx, dy }, rotulo: `Mover el BRAZO ${s}` });
  t.boton(t.sop(tab, X2, 0, 0), { r: 0.052, alto: 0.04, color: 0x3fcf73, id: 'pinza', accion: { t: 'pinza' }, rotulo: 'PINZA: cerrar para coger la caja' });
  t.etiqueta(tab, ['MOVER', 'EL BRAZO →'], 0.3, 0.17, X2 - 0.42, 0.012, 0.0, { frontal: false, giro: 0.05 });
  t.etiqueta(tab, ['← PINZA', '(el verde)'], 0.3, 0.17, X2 + 0.42, 0.012, 0.0, { frontal: false, giro: -0.04 });
  { const tz = kt.pon(new THREE.CylinderGeometry(0.045, 0.038, 0.09, 14), M(0xe8dfc4, { roughness: 0.5 }), 1.08, 0.045, -0.08); kt.pon(new THREE.TorusGeometry(0.03, 0.01, 6, 12), tz.material, 1.13, 0.045, -0.08); }
  // cables, y las instrucciones en una nota grande pegada a la pared junto al puesto
  kc.pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.3, 1.6, 0.12), new THREE.Vector3(-1.2, 1.2, 0.2), new THREE.Vector3(-1.28, 0.4, 0.14)]), 10, 0.022, 6), M(0x7a2a22), 0, 0, 0);
  { const n = nota(['Guía al TIMÓN hasta', 'una caja: que quede', 'debajo, a unos 6 m.', 'Cógela con el BRAZO.', 'El brazo pide ENERGÍA', 'y la cámara, LUCES:', 'pídeselo a MÁQUINAS.'], 0.62, 0.66, { giro: 0.03 }); n.position.set(xC + 1.86, 1.6, zB + 0.07); sala.add(n); }
  { const n = nota(['Si rasca por fuera,', 'NO es la tubería.'], 0.5, 0.26, { giro: -0.05 }); n.position.set(xP + 0.02, 1.55, -0.85); n.rotation.y = Math.PI / 2; sala.add(n); }

  // lámpara y luz de emergencia roja junto a la puerta
  const bombilla = lampara(sala, x0 + 3, ALTO);
  const emer = emergencia(sala, x0 + 5.88, ALTO);

  const negro = new THREE.Color(0x06100a), tmp = new THREE.Color();
  return {
    lienzos: { sonar: lSonar, camara: lCam }, asiento: { x: xC, z: 0.5 },
    refrescar() { tSonar.needsUpdate = true; tCam.needsUpdate = true; },
    animar(e, t, { oscuro, roja }) {
      const en = sistemas(e), fuego = hayFuego(e, 0);
      mSonar.color.setScalar(en.sonar >= 1 && !fuego ? 1 : 0.15); mCam.color.setScalar(e.apagado || fuego ? 0.1 : 1);
      brillo.intensity = en.sonar >= 1 ? 1.2 + Math.sin(t * 9) * 0.12 : 0.1;
      const mal = '#ff8a70';
      if (fuego) { tSonarTxt.userData.pon('¡FUEGO! NO FUNCIONA', mal); tBrazoTxt.userData.pon('Extintor: está en MÁQUINAS', mal); }
      else {
        if (en.sonar < 1) tSonarTxt.userData.pon('SIN ENERGÍA: pídela a MÁQUINAS', mal); else tSonarTxt.userData.pon(e.t - e.pulso.t < 2.5 ? 'recargando el pulso…' : `PULSO LISTO · alcance ${en.sonar >= 2 ? 160 : 90} m`);
        if (en.brazo < 1) tBrazoTxt.userData.pon('BRAZO SIN ENERGÍA: pídela a MÁQUINAS', mal); else if (en.luces < 1) tBrazoTxt.userData.pon('SIN LUCES no se ve: pídelas a MÁQUINAS', mal); else tBrazoTxt.userData.pon('BRAZO LISTO: pinza sobre la caja y cierra');
      }
      rRuido.userData.pon(e.ruido / 100, t); llaveC.rotation.x = t * 0.6; llaveC.userData.oscuro(oscuro);
      pilotos[0].material.color.copy(en.sonar >= 1 ? pilotos[0].userData.c : negro);
      pilotos[1].material.color.copy(tmp.copy(pilotos[1].userData.c).multiplyScalar(e.apagado ? 0.08 : 0.6 + 0.4 * Math.sin(t * 3)));
      pilotos[2].material.color.copy(e.ruido > UMBRAL && Math.sin(t * 10) > 0 ? pilotos[2].userData.c : negro);
      bombilla.material.color.set(oscuro ? 0x1a1711 : 0xffe2b0);
      emer(roja);
      const f = (t * 0.55) % 1; gota.position.y = ALTO - 0.3 - f * f * (ALTO - 0.55); gota.visible = f < 0.95;
    },
  };
}
// La leyenda del sonar, en una nota: qué es cada cosa de la pantalla
function leyendaSonar(w, h) {
  const [c, g] = lienzo(512, Math.round(512 * h / w)), H = c.height;
  if (CARTELES_NUEVOS) {   // con los carteles nuevos no queda papel: la leyenda es una chapa oscura grabada, como las placas
    g.fillStyle = '#141b1a'; g.fillRect(0, 0, 512, H); g.strokeStyle = '#2c3633'; g.lineWidth = 6; g.strokeRect(9, 9, 494, H - 18);
    for (let n = 0; n < 60; n++) { g.fillStyle = `rgba(${n % 2 ? '90,60,35' : '0,0,0'},${0.08 + (n * 37 % 10) / 60})`; g.fillRect((n * 197) % 512, (n * 113) % H, 3 + (n * 7) % 16, 2 + (n * 5) % 5); }
    for (const [x, y] of [[26, 26], [486, 26], [26, H - 26], [486, H - 26]]) { g.fillStyle = '#3a3f38'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); g.strokeStyle = '#0c0f0e'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 5, y - 3); g.lineTo(x + 5, y + 3); g.stroke(); }
    g.fillStyle = '#aaa48a'; g.font = `700 44px ${CHAPA}`; g.textBaseline = 'middle'; g.fillText('EN LA PANTALLA', 46, 84);
    [['▲', '#d6ffd9', 'el submarino (mira →)'], ['≈', '#7dff9a', 'verde: el fondo del mar'], ['—', '#7dff9a', 'raya recta: la superficie'], ['■', '#ffd24a', 'las cajas del carguero'], ['●', '#ff5a4a', 'ALGO VIVO']].forEach(([sim, col, txt], n) => {
      const y = 162 + n * ((H - 200) / 5 + 6);
      g.fillStyle = '#060a09'; g.fillRect(36, y - 30, 62, 60); g.fillStyle = col; g.font = `700 48px ${MONO}`; g.textAlign = 'center'; g.fillText(sim, 67, y + 3);
      g.fillStyle = '#aaa48a'; g.textAlign = 'left'; g.font = `700 34px ${CHAPA}`; g.fillText(txt, 118, y + 2, 372);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textura(c), color: 0xc4c4c4 })); esCartel(m, 'placa'); return m;
  }
  g.fillStyle = PALETA.hueso; g.fillRect(0, 0, 512, H);
  g.fillStyle = '#1d2530'; g.font = `700 50px ${MANO}`; g.textBaseline = 'middle'; g.fillText('En la pantalla:', 40, 84);
  const filas = [['▲', '#d6ffd9', 'el submarino (mira →)'], ['≈', '#7dff9a', 'verde: el fondo del mar'], ['—', '#7dff9a', 'raya recta: la superficie'], ['■', '#ffd24a', 'las cajas del carguero'], ['●', '#ff5a4a', 'ALGO VIVO']];
  filas.forEach(([s, col, txt], n) => {
    const y = 162 + n * ((H - 200) / 5 + 6);
    g.fillStyle = '#10201a'; g.fillRect(32, y - 32, 66, 64); g.fillStyle = col; g.font = `700 50px ${MONO}`; g.textAlign = 'center'; g.fillText(s, 65, y + 3);
    g.fillStyle = '#1d2530'; g.textAlign = 'left'; g.font = `700 38px ${MANO}`; g.fillText(txt, 116, y + 2, 380);
  });
  g.fillStyle = 'rgba(150,156,150,.92)'; g.save(); g.translate(60, 18); g.rotate(-0.5); g.fillRect(-70, -18, 140, 36); g.restore(); g.save(); g.translate(452, 20); g.rotate(0.45); g.fillRect(-70, -18, 140, 36); g.restore();
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textura(c), color: 0xc4c4c4 }));
}
// luz de emergencia roja con jaula, en el mamparo
function emergencia(sala, x, ALTO, haciaProa = true) {
  const k = kit(sala), s = haciaProa ? -1 : 1;
  k.caja(0.06, 0.16, 0.22, mat().hierro, x, ALTO - 0.72, -0.95);
  const m = k.pon(new THREE.SphereGeometry(0.075, 12, 10), luz(0x551008), x + s * 0.06, ALTO - 0.72, -0.95);
  for (const a of [0, Math.PI / 2]) k.pon(new THREE.TorusGeometry(0.095, 0.007, 5, 14), mat().hierro, x + s * 0.06, ALTO - 0.72, -0.95).rotation.y = a;
  const c = new THREE.Color(); return (roja) => m.material.color.copy(c.setRGB(0.25 + Math.min(1, roja / 2) * 0.75, 0.05, 0.03));
}
const notaPared = (sala, lineas, w, h, x, y, z, rotY = 0, o = {}) => { const n = nota(lineas, w, h, o); n.position.set(x, y, z); n.rotation.y = rotY; sala.add(n); return n; };

// ---------- la sala del TIMÓN: azulada, con agujas grandes, palanca de profundidad y telégrafo de motor ----------
export function salaTimon(escena, inter, { x0 = 6, ALTO = 2.4, ANCHO = 3, mats, sinPeriscopio = false }) {
  const sala = new THREE.Group(); escena.add(sala);
  const k = kit(sala), zB = -ANCHO / 2, zE = ANCHO / 2, xC = x0 + 3;
  const { hierro, oscura, cromo, cobre } = mat();
  estructura(sala, { x0, ALTO, ANCHO, mats, xConsola: xC });
  const { con, tab, k: kc, kt, t, llave } = consola(sala, inter, 1, { x: xC, titulo: 'PUESTO DE TIMÓN', nombre: 'TIMÓN' });
  // profundidad: aguja grande y número
  const rProf = reloj('PROFUNDIDAD', 0.27, { marcas: ['0', '300 m'] }); rProf.position.set(-0.88, 1.76, ZF); con.add(rProf);
  marco(kc, 0.5, 0.14, -0.88, 1.27); const tProf = enFrente(con, tira(0.5, 0.14, { px: 256 }), -0.88, 1.27);
  // avance, velocidad y avisos
  placaEn(con, 'AVANCE DESDE EL PUERTO', 0.56, -0.12, 2.05);
  marco(kc, 0.66, 0.15, -0.12, 1.91); const tPos = enFrente(con, tira(0.66, 0.15), -0.12, 1.91);
  placaEn(con, 'VELOCIDAD', 0.3, -0.12, 1.775);
  marco(kc, 0.66, 0.15, -0.12, 1.64); const tVel = enFrente(con, tira(0.66, 0.15, { px: 512 }), -0.12, 1.64);
  marco(kc, 0.66, 0.2, -0.12, 1.33); const tTxt = enFrente(con, tira(0.66, 0.2, { px: 512 }), -0.12, 1.33);
  // profundidad: tres teclas y la palanca de pomo ámbar que marca cuál está puesta
  placaEn(con, 'PROFUNDIDAD', 0.4, 0.8, 2.05);
  const YL = { '-1': 1.9, 0: 1.73, 1: 1.56 };
  const tLastre = [[-1, '▲ SUBIR'], [0, 'MANTENER'], [1, '▼ BAJAR']].map(([v, s]) => t.tecla(t.sop(con, 0.68, YL[v], ZF, true), s, { w: 0.4, d: 0.13, id: `lastre:${v}`, accion: { t: 'lastre', v }, rotulo: `PROFUNDIDAD: ${s}` }));
  kc.caja(0.07, 0.52, 0.03, matJ().laton, 1.05, 1.73, ZF + 0.005); kc.caja(0.025, 0.46, 0.035, oscura, 1.05, 1.73, ZF + 0.012);
  const palL = new THREE.Group(); palL.position.set(1.05, 1.73, ZF); con.add(palL);
  kc.cil(0.018, 0.16, cromo, 0, 0, 0.08, palL, 10).rotation.x = Math.PI / 2;
  kc.pon(new THREE.SphereGeometry(0.06, 16, 12), M(0xe6a23c, { roughness: 0.3, emissive: 0xe6a23c, emissiveIntensity: 0.3 }), 0, 0, 0.18, palL);
  const rRuido = reloj('RUIDO', 0.14, { rojo: [UMBRAL / 100, 1] }); rRuido.position.set(0.8, 1.32, ZF); con.add(rRuido);
  // en el tablero: el telégrafo del motor, cinco teclas y un pomo rojo que corre por la ranura
  const XM = [-0.62, -0.28, 0.06, 0.4, 0.74];
  t.etiqueta(tab, ['MOTOR'], 0.26, 0.11, -1.06, 0.012, 0.06, { frontal: false, giro: 0.04 });
  const tMotor = [[-2, '◀◀ ATRÁS'], [-1, '◀'], [0, '■ PARAR'], [1, '▶'], [2, '▶▶ AVANTE']].map(([v, s], n) => t.tecla(t.sop(tab, XM[n], 0, 0.07), s, { w: 0.3, d: 0.14, id: `motor:${v}`, accion: { t: 'motor', v }, rotulo: `MOTOR: ${s}${Math.abs(v) === 2 ? ' (más ruido)' : ''}` }));
  kt.caja(1.72, 0.014, 0.05, oscura, 0.06, 0.007, -0.13);
  const palM = new THREE.Group(); palM.position.set(0.06, 0, -0.13); tab.add(palM);
  kt.cil(0.018, 0.14, cromo, 0, 0.07, 0, palM, 10); kt.pon(new THREE.SphereGeometry(0.055, 16, 12), M(0xe0483c, { roughness: 0.3, emissive: 0xe0483c, emissiveIntensity: 0.25 }), 0, 0.16, 0, palM);
  t.etiqueta(tab, ['más potencia', '= más ruido'], 0.26, 0.15, 1.08, 0.012, 0.05, { frontal: false, giro: -0.05, letra: MANO });
  // en las paredes: lo que hay que saber, y la rueda, que está de adorno y lo dice
  notaPared(sala, ['Conduces A CIEGAS.', 'El del SONAR ve;', 'tú no. Pregúntale.', 'Objetivo: bajar a las', 'cajas y volver ARRIBA.'], 0.6, 0.56, xC - 2.0, 1.62, zB + 0.07, 0, { giro: -0.03 });
  const rueda = new THREE.Group(); rueda.position.set(xC + 2.0, 1.45, zB + 0.2); sala.add(rueda);
  const madera = M(0xa0602e, { roughness: 0.45, emissive: 0xa0602e, emissiveIntensity: 0.06 });
  { const R = []; R.push([new THREE.TorusGeometry(0.3, 0.032, 10, 36)]);
    for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4, c = Math.cos(a), s2 = Math.sin(a);
      R.push([new THREE.CylinderGeometry(0.016, 0.02, 0.3, 8), c * 0.17, s2 * 0.17, 0, 0, 0, a - Math.PI / 2]);
      R.push([new THREE.CylinderGeometry(0.022, 0.03, 0.12, 10), c * 0.38, s2 * 0.38, 0, 0, 0, a - Math.PI / 2]); R.push([new THREE.SphereGeometry(0.028, 10, 8), c * 0.445, s2 * 0.445, 0]); }
    k.pon(fundir(R), madera, 0, 0, 0, rueda); }
  k.cil(0.075, 0.08, matJ().laton, 0, 0, 0, rueda, 18).rotation.x = Math.PI / 2; k.pon(new THREE.TorusGeometry(0.06, 0.012, 6, 16), matJ().laton, 0, 0, 0.045, rueda);
  k.cil(0.035, 0.2, matJ().laton, xC + 2.0, 1.45, zB + 0.1).rotation.x = Math.PI / 2;
  k.cil(0.12, 0.03, esmalte(ESMALTE[1]), xC + 2.0, 1.45, zB + 0.015, sala, 20).rotation.x = Math.PI / 2;
  notaPared(sala, ['La rueda no hace nada.', 'Se dejó por bonita.'], 0.5, 0.24, xC + 2.0, 0.8, zB + 0.07, 0, { giro: 0.05 });
  // periscopio que no sube, junto a estribor
  const xPe = x0 + 4.7, zPe = 1.2;
  if (!sinPeriscopio) { // tanda 2: el periscopio de verdad está arriba, en la TORRETA
  k.cil(0.07, 1.0, cromo, xPe, ALTO - 0.5, zPe); k.cil(0.1, 0.1, hierro, xPe, ALTO - 0.05, zPe); k.caja(0.2, 0.16, 0.22, hierro, xPe, 1.4, zPe);
  k.cil(0.02, 0.5, hierro, xPe, 1.36, zPe).rotation.x = Math.PI / 2; k.cil(0.045, 0.08, oscura, xPe, 1.42, zPe - 0.14).rotation.x = Math.PI / 2;
  notaPared(sala, ['No sube.', 'No insistir.'], 0.36, 0.26, xPe + 0.5, 1.65, zE - 0.13, Math.PI, { tachado: 'PERISCOPIO', giro: 0.05 });
  }
  const bombilla = lampara(sala, x0 + 3, ALTO), emer = emergencia(sala, x0 + 5.88, ALTO);
  return {
    asiento: { x: xC, z: 0.5 }, refrescar() {},
    animar(e, tt, { oscuro, roja }) {
      const en = sistemas(e), fuego = hayFuego(e, 1), mal = '#ff8a70';
      const prof = e.sub.y + (e.chapuza === 'aguja' ? 25 : 0); // la chapuza del indicador que miente
      rProf.userData.pon(prof / 300, tt); tProf.userData.pon(Math.round(prof) + ' m'); tPos.userData.pon(Math.round(e.sub.x) + ' m');
      tVel.userData.pon((e.sub.vx >= 0 ? '▶ ' : '◀ ') + Math.abs(e.sub.vx).toFixed(1) + ' m/s' + (Math.abs(e.sub.vy) > 0.2 ? (e.sub.vy > 0 ? ' · bajando' : ' · subiendo') : ''));
      if (fuego) tTxt.userData.pon('¡FUEGO! NO FUNCIONA: extintor en MÁQUINAS', mal);
      else if (e.apagado) tTxt.userData.pon('TODO APAGADO desde MÁQUINAS', mal);
      else if (en.motor < 1) tTxt.userData.pon('MOTOR SIN ENERGÍA: pídela a MÁQUINAS', mal);
      else tTxt.userData.pon(en.motor < 2 ? 'Media potencia: ▶▶ va como ▶' : 'Toda potencia: ▶▶ hace mucho ruido');
      tMotor.forEach((m, n) => m.userData.activa(n - 2 === e.mando.motor)); tLastre.forEach((m, n) => m.userData.activa(n - 1 === e.mando.lastre));
      palM.position.x += (XM[e.mando.motor + 2] - palM.position.x) * 0.25;
      const atascada = e.t < (e.mando.palancaHasta || 0);
      palL.position.y += (YL[e.mando.lastre] - palL.position.y) * 0.25; palL.rotation.z = atascada ? Math.sin(tt * 40) * 0.12 : 0;
      rRuido.userData.pon(e.ruido / 100, tt); rueda.rotation.z = e.sub.x * 0.05; llave.rotation.x = tt * 0.6; llave.userData.oscuro(oscuro);
      bombilla.material.color.set(oscuro ? 0x1a1711 : 0xffe2b0); emer(roja);
    },
  };
}

// franjas amarillas y negras de peligro
function franjas() { const [c, g] = lienzo(128, 128); g.fillStyle = '#e6b800'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#15150f'; for (let i = -128; i < 256; i += 44) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 22, 0); g.lineTo(i + 22 + 128, 128); g.lineTo(i + 128, 128); g.fill(); } return textura(c); }

// ---------- la sala de MÁQUINAS: cobriza, con calderas, cables, el reparto de energía y el botón rojo grande ----------
export function salaMaquinas(escena, inter, { x0 = 12, ALTO = 2.4, ANCHO = 3, mats }) {
  const sala = new THREE.Group(); escena.add(sala);
  const k = kit(sala), zB = -ANCHO / 2, zE = ANCHO / 2, xC = x0 + 4.6;
  const { hierro, oscura, cromo, cobre, cobreViejo, cinta } = mat();
  estructura(sala, { x0, ALTO, ANCHO, mats, xConsola: xC });
  const { con, tab, k: kc, kt, t, llave } = consola(sala, inter, 2, { x: xC, titulo: 'PUESTO DE MÁQUINAS', nombre: 'MÁQUINAS' });
  const ETQ = (e, q) => (e.chapuza === 'etiquetas' ? { motor: 'LUCES', luces: 'MOTOR' }[q] : null) || q.toUpperCase();
  // reparto de energía: por cada sistema, su etiqueta, − , sus luces y +
  placaEn(con, 'CADA LUZ ES 1 · SOLO HAY 3', 0.8, -0.68, 2.06);
  marco(kc, 0.98, 0.13, -0.68, 1.92); const tFichas = enFrente(con, tira(0.98, 0.13, { px: 512, color: '#ffc45e' }), -0.68, 1.92);
  const SIS = ['motor', 'sonar', 'luces', 'brazo'], filas = {};
  const matEtq = Object.fromEntries(['MOTOR', 'SONAR', 'LUCES', 'BRAZO'].map((n) => [n, nota([n], 0.3, 0.11, { giro: 0, letra: CHAPA }).material]));
  SIS.forEach((q, n) => {
    const y = 1.75 - n * 0.155, max = q === 'motor' || q === 'sonar' ? 2 : 1;
    const et = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.11), matEtq[q.toUpperCase()]); et.rotation.z = (n % 2 ? 1 : -1) * 0.03; enFrente(con, et, -1.04, y, 0.008);
    t.tecla(t.sop(con, -0.78, y, ZF, true), '−', { w: 0.12, d: 0.12, id: `en:${q}:-1`, accion: { t: 'energia', k: q, d: -1 }, rotulo: (e) => `Quitar energía a ${ETQ(e, q)}` });
    const luces = []; for (let j = 0; j < max; j++) { kc.cil(0.05, 0.03, matJ().laton, -0.61 + j * 0.12, y, ZF, con, 14).rotation.x = Math.PI / 2; luces.push(kc.pon(new THREE.SphereGeometry(0.04, 12, 10), luz(0x0c0a06), -0.61 + j * 0.12, y, ZF + 0.025)); }
    t.tecla(t.sop(con, -0.32, y, ZF, true), '+', { w: 0.12, d: 0.12, id: `en:${q}:1`, accion: { t: 'energia', k: q, d: 1 }, rotulo: (e) => `Dar energía a ${ETQ(e, q)}` });
    filas[q] = { et, luces };
  });
  // agujas: batería, casco, agua y ruido
  const agujas = [['BATERÍA', 0.14, 1.9, [0, 0.3]], ['CASCO', 0.54, 1.9, [0, 0.45]], ['AGUA', 0.14, 1.43, [0.7, 1]]].map(([n, x, y, rojo]) => {
    const r = reloj(n, 0.14, { rojo }); r.position.set(x, y, ZF); con.add(r); marco(kc, 0.3, 0.09, x, y - 0.23); return [r, enFrente(con, tira(0.3, 0.09, { px: 192 }), x, y - 0.23)];
  });
  const rRuido = reloj('RUIDO', 0.14, { rojo: [UMBRAL / 100, 1] }); rRuido.position.set(0.54, 1.4, ZF); con.add(rRuido);
  // a la derecha: estado de la bomba y la caja de fusibles, con su nota
  marco(kc, 0.44, 0.13, 1.0, 1.98); const tBomba = enFrente(con, tira(0.44, 0.13, { px: 256 }), 1.0, 1.98);
  kc.caja(0.4, 0.4, 0.05, oscura, 1.0, 1.62, ZF + 0.01); kc.caja(0.44, 0.44, 0.03, matJ().laton, 1.0, 1.62, ZF);
  for (let n = 0; n < 4; n++) kc.cil(0.03, 0.12, n === 2 ? cinta : M(0xd8d2bd, { roughness: 0.4 }), 0.865 + n * 0.09, 1.62, ZF + 0.05, con, 10);
  t.etiqueta(con, ['Fusible bueno:', 'este. Creo.'], 0.4, 0.2, 1.0, 1.28, ZF + 0.012, { giro: -0.05 });
  // en el tablero: la bomba de achique y el botón rojo grande de apagar todo, sobre franjas de peligro
  const bBomba = t.boton(t.sop(tab, -0.98, 0, 0.02), { r: 0.085, alto: 0.06, color: 0xe6a23c, id: 'bomba', accion: { t: 'bomba' }, rotulo: rotuloBomba });
  { const pb = placa('BOMBA', 0.46, 0.15); pb.rotation.x = -Math.PI / 2; pb.position.set(-0.98, 0.013, 0.2); tab.add(pb); }   // el botón naranja, que nadie encontraba
  t.etiqueta(tab, ['BOMBA DE ACHIQUE', 'saca agua · gasta 1 de energía · RUIDO'], 0.62, 0.17, -0.55, 0.012, 0.03, { frontal: false, giro: 0.03 });
  kt.caja(0.5, 0.03, 0.44, new THREE.MeshStandardMaterial({ map: franjas(), roughness: 0.7 }), 0.62, 0.015, 0);
  const bApagar = t.boton(t.sop(tab, 0.62, 0.03, 0), { r: 0.17, alto: 0.08, color: 0xe0483c, id: 'apagar', accion: { t: 'apagar' }, rotulo: (e) => (e.apagado ? 'ENCENDER todo otra vez' : 'APAGAR TODO: silencio y oscuridad') });
  const eApagar = t.etiqueta(tab, ['APAGAR', 'TODO'], 0.3, 0.2, 1.06, 0.012, 0.02, { frontal: false, giro: -0.04 });
  const eEncender = t.etiqueta(tab, ['ENCENDER'], 0.3, 0.2, 1.06, 0.012, 0.02, { frontal: false, giro: -0.04 });
  notaPared(sala, ['APAGAR TODO:', 'silencio y oscuridad.', 'Nada funciona, pero', 'lo de fuera deja', 'de oíros.'], 0.6, 0.56, xC - 2.0, 1.62, zB + 0.07, 0, { giro: 0.03 });
  // calderas a estribor: dos depósitos con aros, portezuela con brasa y chimenea
  const chapaCaldera = matChapa({ semilla: 83, base: '#5b4a3a', juntas: false, oxido: 1.6, tam: 256 }, null);
  const deposito = (r, x1, x2, y) => { k.cil(r, x2 - x1, chapaCaldera, (x1 + x2) / 2, y, zE).rotation.z = Math.PI / 2; for (const x of [x1, x2]) k.pon(new THREE.SphereGeometry(r, 16, 12), chapaCaldera, x, y, zE).scale.x = 0.5; for (let x = x1 + 0.3; x < x2; x += 0.7) k.cil(r + 0.02, 0.06, cobreViejo, x, y, zE).rotation.z = Math.PI / 2; };
  deposito(0.36, x0 + 2.6, x0 + 5.5, 0.5); deposito(0.26, x0 + 3.0, x0 + 5.1, 1.2);
  k.cil(0.16, 0.05, hierro, x0 + 4.0, 0.5, zE - 0.37, sala, 18).rotation.x = Math.PI / 2;
  const brasa = k.pon(new THREE.CircleGeometry(0.11, 16), luz(0xff7a1a), x0 + 4.0, 0.5, zE - 0.4); brasa.rotation.y = Math.PI;
  k.cil(0.08, ALTO - 1.4, hierro, x0 + 5.0, (ALTO + 1.4) / 2, zE - 0.1);
  const rCald = reloj('PRESIÓN', 0.1, { rojo: [0.75, 1] }); rCald.position.set(x0 + 3.3, 1.2, zE - 0.3); rCald.rotation.y = Math.PI; sala.add(rCald);
  notaPared(sala, ['Si silba, es normal.', 'Si deja de silbar, corre.'], 0.56, 0.24, x0 + 4.4, 1.78, zE - 0.13, Math.PI, { giro: 0.04 });
  const calor = new THREE.PointLight(0xff7a2a, 1.2, 4, 1.6); calor.position.set(x0 + 4.0, 0.6, 0.6); sala.add(calor);
  // cables colgando y, en el mamparo de popa, el cuadro con el interruptor de cuchilla
  for (const [z, c, bajo] of [[-0.2, 0x7a2a22, 0.45], [0.25, 0x1c211e, 0.3], [0.5, 0xb8962e, 0.55]])
    k.pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x0 + 0.6, ALTO - 0.1, z), new THREE.Vector3(x0 + 2.2, ALTO - bajo, z + 0.1), new THREE.Vector3(x0 + 3.9, ALTO - 0.12, z - 0.1), new THREE.Vector3(x0 + 5.9, ALTO - bajo * 0.8, z)]), 24, 0.018, 6), M(c), 0, 0, 0);
  const xPo = x0 + 5.94;
  k.caja(0.06, 0.7, 0.6, oscura, xPo, 1.5, 0.55); k.caja(0.05, 0.36, 0.04, cobre, xPo - 0.06, 1.56, 0.45).rotation.z = 0.5; k.pon(new THREE.SphereGeometry(0.05, 10, 8), mat().rojo, xPo - 0.16, 1.72, 0.45);
  for (let n = 0; n < 3; n++) k.cil(0.035, 0.05, M(0xd8d2bd), xPo - 0.04, 1.3, 0.38 + n * 0.14).rotation.z = Math.PI / 2;
  notaPared(sala, ['(tampoco con el pie)'], 0.5, 0.28, xPo - 0.04, 2.05, 0.55, -Math.PI / 2, { tachado: 'NO TOCAR', giro: -0.05 });
  { const p = placa('POPA', 0.5, 0.16, { color: '#e8dfc4' }); p.position.set(xPo - 0.04, 2.2, -0.4); p.rotation.y = -Math.PI / 2; sala.add(p); }
  const bombilla = lampara(sala, x0 + 3, ALTO), emer = emergencia(sala, x0 + 0.12, ALTO, false);
  const ambar = new THREE.Color(0xffc24a), apag = new THREE.Color(0x0c0a06), pc = (v) => Math.round(v) + ' %', mal = '#ff8a70';
  return {
    asiento: { x: xC, z: 0.5 }, refrescar() {},
    animar(e, tt, { oscuro, roja }) {
      const fuego = hayFuego(e, 2);
      tFichas.userData.pon(`ENERGÍA EN USO ${fichasUsadas(e)}/${FICHAS}`, fichasUsadas(e) >= FICHAS ? '#ff8a70' : '#ffc45e');
      for (const q of SIS) { const f = filas[q]; f.et.material = matEtq[ETQ(e, q)]; f.luces.forEach((l, j) => { const on = j < e.energia[q] && !e.apagado; l.material.color.copy(on ? ambar : apag); l.scale.setScalar(on ? 1.15 : 0.8); }); }
      [[e.bateria, e.bateria < 30], [e.casco, e.casco < 45], [e.agua, e.agua > 70]].forEach(([v, malo], n) => { agujas[n][0].userData.pon(v / 100, tt); agujas[n][1].userData.pon(pc(v), malo ? mal : undefined); });
      llave.rotation.x = tt * 0.6; llave.userData.oscuro(oscuro); rRuido.userData.pon(e.ruido / 100, tt); rCald.userData.pon(e.apagado ? 0.05 : 0.45 + e.energia.motor * 0.18 + Math.sin(tt * 2) * 0.03, tt);
      tBomba.userData.pon(e.bomba ? (porQueNoBomba(e) ? 'BOMBA: NO SACA AGUA' : 'BOMBA: EN MARCHA') : fichasUsadas(e) >= FICHAS ? 'BOMBA: SIN ENERGÍA' : 'BOMBA: apagada',
        e.bomba ? (porQueNoBomba(e) ? mal : '#ffc45e') : fichasUsadas(e) >= FICHAS ? mal : undefined);
      bBomba.material.emissiveIntensity = e.bomba ? 0.9 : 0.15;
      // apagado, el botón grande pasa a verde y late: es lo único que hay que encontrar a oscuras
      bApagar.material.color.set(e.apagado ? 0x3fcf73 : 0xe0483c); bApagar.material.emissive.set(e.apagado ? 0x3fcf73 : 0xe0483c); bApagar.material.emissiveIntensity = e.apagado ? 0.7 + Math.sin(tt * 4) * 0.3 : 0.3;
      eApagar.visible = !e.apagado; eEncender.visible = e.apagado;
      brasa.material.color.setRGB(1, 0.42 + Math.sin(tt * 7) * 0.08, 0.1).multiplyScalar(e.apagado ? 0.35 : 1); calor.intensity = e.apagado ? 0.4 : 1.1 + Math.sin(tt * 7) * 0.15;
      if (fuego) tFichas.userData.pon('¡FUEGO! NO FUNCIONA', mal);
      bombilla.material.color.set(oscuro ? 0x1a1711 : 0xffe2b0); emer(roja);
    },
  };
}
// ---------- herramientas, estantes, puertas, averías y marineros ----------
// Herramienta suelta: 'parche' (chapas con goma y remaches) o 'extintor' (rojo, cabezón). Unos 35 cm de alto, origen en la base.
export function herramienta(tipo) {
  const g = new THREE.Group(), k = kit(g);
  if (tipo === 'parche') {
    for (let n = 0; n < 3; n++) { const p = k.caja(0.3, 0.035, 0.3, M(0x7f9bb0, { roughness: 0.45, metalness: 0.6 }), (n - 1) * 0.012, 0.02 + n * 0.045, 0); p.rotation.y = (n - 1) * 0.18; k.caja(0.26, 0.012, 0.26, M(0x1a1c1e, { roughness: 0.95 }), 0, -0.022, 0, p); }
    for (const [x, z] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) k.pon(new THREE.SphereGeometry(0.018, 8, 6), mat().hierro, x + 0.012, 0.13, z);
    k.pon(new THREE.TorusGeometry(0.06, 0.012, 6, 14, Math.PI), mat().hierro, 0.012, 0.128, 0);
  } else {
    const rojo = M(0xe0483c, { roughness: 0.35, emissive: 0xe0483c, emissiveIntensity: 0.12 });
    k.cil(0.085, 0.28, rojo, 0, 0.14, 0, g, 18); k.pon(new THREE.SphereGeometry(0.085, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), rojo, 0, 0.28, 0);
    k.cil(0.03, 0.06, mat().cromo, 0, 0.37, 0); k.caja(0.14, 0.025, 0.035, mat().hierro, 0.03, 0.41, 0); k.caja(0.12, 0.02, 0.03, mat().hierro, 0.04, 0.37, 0).rotation.z = -0.35;
    k.pon(new THREE.ConeGeometry(0.035, 0.1, 10), mat().hierro, -0.09, 0.36, 0).rotation.z = Math.PI / 2;
    k.caja(0.1, 0.09, 0.005, luz(0xe8dfc4), 0, 0.16, 0.0845);
    rematarExtintor(g);
  }
  return g;
}
// Estante de herramientas contra la pared de estribor (mira hacia -z). Devuelve el grupo y la herramienta que hay encima.
export function estante(tipo) {
  const g = new THREE.Group(), k = kit(g), ang = M(0x2e3a33, { roughness: 0.6, metalness: 0.5 });
  for (const sx of [-0.42, 0.42]) for (const z of [-0.36, -0.04]) k.caja(0.04, 1.5, 0.04, ang, sx, 0.75, z);
  for (const y of [0.45, 0.95]) k.caja(0.9, 0.04, 0.38, M(0x6b5a45, { roughness: 0.8 }), 0, y, -0.2);
  k.caja(0.9, 0.3, 0.02, ang, 0, 1.3, -0.03);
  const h = herramienta(tipo); h.position.set(tipo === 'parche' ? -0.12 : 0, 0.97, -0.2); h.scale.setScalar(tipo === 'parche' ? 1 : 1.15); g.add(h);
  if (tipo === 'parche') { const h2 = herramienta('parche'); h2.position.set(0.22, 0.47, -0.2); h2.rotation.y = 0.5; g.add(h2); const h3 = herramienta('parche'); h3.position.set(0.24, 0.97, -0.2); h3.rotation.y = -0.4; g.add(h3); }
  else { vestir(k.cil(0.16, 0.26, M(0x8b97a0, { metalness: 0.6, roughness: 0.4 }), -0.15, 0.6, -0.2), 'cubo'); const n = nota(['¡Devuélvelo aquí!'], 0.34, 0.12, { giro: 0.05 }); n.position.set(0.2, 0.58, -0.39); n.rotation.y = Math.PI; g.add(n); }
  const p = placa(tipo === 'parche' ? 'PARCHES  (E)' : 'EXTINTOR  (E)', 0.86, 0.2, { color: tipo === 'parche' ? '#7fd0ff' : '#ff9a70' }); p.position.set(0, 1.3, -0.045); p.rotation.y = Math.PI; g.add(p);
  return { grupo: g, pieza: h };
}
// Hoja de puerta estanca, abierta y recogida contra el mamparo, con su volante
export function puertaEstanca(mats) {
  const g = new THREE.Group(), k = kit(g);
  k.caja(0.07, 1.72, 0.82, mats.mamparo, 0, 0.95, 0); k.caja(0.09, 1.8, 0.06, mats.cuaderna, 0, 0.95, -0.41); k.caja(0.09, 1.8, 0.06, mats.cuaderna, 0, 0.95, 0.41);
  for (const y of [0.08, 1.82]) k.caja(0.09, 0.06, 0.88, mats.cuaderna, 0, y, 0);
  const v = new THREE.Group(); v.position.set(-0.1, 1.0, 0); v.rotation.y = Math.PI / 2; g.add(v);
  k.pon(new THREE.TorusGeometry(0.17, 0.025, 8, 20), mat().hierro, 0, 0, 0, v); for (const a of [0, Math.PI / 2]) k.caja(0.34, 0.03, 0.03, mat().hierro, 0, 0, 0, v).rotation.z = a;
  k.cil(0.03, 0.1, mat().hierro, -0.05, 1.0, 0).rotation.z = Math.PI / 2;
  for (const y of [0.4, 1.5]) k.cil(0.035, 0.16, mat().hierro, 0, y, 0.44);
  return g;
}
// Avería que se ve: vía de agua (grieta con chorro y salpicaduras) o fuego (llamas que bailan). animar(t, progreso 0..1)
export function averiaVista(tipo, lado) {
  const g = new THREE.Group(), k = kit(g), partes = [];
  if (tipo === 'fuego') {
    const cols = [0xff5a1a, 0xff8a1a, 0xffc23c, 0xff6a00, 0xffe27a];
    for (let n = 0; n < 7; n++) { const c = k.pon(new THREE.ConeGeometry(0.13 + (n % 3) * 0.04, 0.5 + (n % 4) * 0.14, 7), new THREE.MeshBasicMaterial({ color: cols[n % 5], transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), (n - 3) * 0.11, 0.3, ((n * 7) % 5 - 2) * 0.05); c.userData.f = 6 + n * 1.7; partes.push(c); }
    k.cil(0.4, 0.02, M(0x0c0c0a, { roughness: 1 }), 0, 0.012, 0);
    const l = TENSION ? new THREE.PointLight(0xff5a10, 7, 9.5, 1.6) : new THREE.PointLight(0xff5500, 4, 6); l.position.y = 0.8; g.add(l);
    g.userData.animar = (t, pr) => { const s = 1 - pr * 0.7; partes.forEach((c, n) => { const a = 0.75 + 0.35 * Math.sin(t * c.userData.f + n); c.scale.set(s, s * a, s); c.position.y = 0.26 * s * a + 0.05; c.rotation.z = Math.sin(t * 3 + n) * 0.15; }); l.intensity = TENSION ? (6 + Math.sin(t * 17) * 1.4 + Math.sin(t * 7.3) * 1.7 + (Math.sin(t * 41) > 0.55 ? 1.8 : 0)) * s : (3 + Math.sin(t * 17) * 1.2) * s; };
  } else {
    // grieta en la pared a media altura, chorro hacia dentro y charco
    const y0 = 1.55, dentro = -lado;
    for (const [a, w] of [[0.5, 0.34], [-0.7, 0.22], [2.2, 0.26]]) k.caja(w, 0.035, 0.02, luz(0x050607), Math.cos(a) * w * 0.3, y0 + Math.sin(a) * w * 0.3, lado * 0.17).rotation.z = a;
    if (TENSION) {
      // (10-12, tarde) agua a presión: un abanico de gotas que sale de la grieta, salpica donde cae y deja bruma; la pared chorrea y el charco hace ondas
      const JET = 620, SALP = 90, BRUMA = 44, N = JET + SALP + BRUMA, sem = new Float32Array(N), cla = new Float32Array(N);
      for (let i = 0; i < N; i++) { sem[i] = (i + Math.random() * 0.8) / N; cla[i] = i < JET ? 0 : i < JET + SALP ? 1 : 2; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('aS', new THREE.BufferAttribute(sem, 1)); geo.setAttribute('aK', new THREE.BufferAttribute(cla, 1));
      const uni = { uT: { value: 0 }, uS: { value: 1 }, uL: { value: lado }, uTam: { value: 9 } };
      const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, vertexShader: `
        attribute float aS; attribute float aK; uniform float uT, uS, uL, uTam; varying float vA;
        float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
        void main() { float r1 = h(aS * 7.0 + 1.0), r2 = h(aS * 13.0 + 2.0), r3 = h(aS * 29.0 + 3.0), d = -uL, tam = 1.0; vec3 p;
          if (aK < 0.5) { float T = 0.62, v = fract(uT / T * (0.85 + 0.3 * r3) + aS * 37.0), tt = v * T, v0 = (0.95 + 0.6 * r1) * uS;
            p = vec3((r2 - 0.5) * 0.7 * tt, ${y0.toFixed(2)} + (r3 - 0.35) * 0.9 * tt - 4.9 * tt * tt, uL * 0.15 + d * v0 * tt);
            vA = 0.5 * smoothstep(0.0, 0.04, v) * step(0.03, p.y); tam = 0.22 + 0.5 * v + 0.5 * r2 * v; }
          else if (aK < 1.5) { float v = fract(uT * (1.6 + r3) + aS * 53.0), a = r1 * 6.283, rr = (0.12 + 0.42 * r2) * v;
            p = vec3(cos(a) * rr, 0.03 + sin(v * 3.1416) * (0.08 + 0.26 * r3), d * 0.72 * uS + sin(a) * rr * 0.8); vA = 0.4 * (1.0 - v); tam = 0.3; }
          else { float v = fract(uT * 0.35 * (0.6 + r3) + aS * 71.0);
            p = r1 > 0.5 ? vec3((r2 - 0.5) * 0.4 * (0.3 + v), ${y0.toFixed(2)} + (r3 - 0.5) * 0.3 + v * 0.25, uL * 0.12 + d * v * 0.5) : vec3((r2 - 0.5) * 0.6, 0.12 + v * 0.6, d * 0.7 * uS + (r3 - 0.5) * 0.6);
            vA = 0.07 * sin(v * 3.1416); tam = 9.0 + 8.0 * v; }
          vA *= uS; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * tam * 3.0 / max(0.05, -mv.z), 1.5, 150.0); }`,
        fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(0.6, 0.78, 0.74, vA * (1.0 - d)); }` }));
      pts.frustumCulled = false; pts.renderOrder = 5; g.add(pts);
      // la pared chorrea por debajo de la grieta
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; { const c = cv.getContext('2d'); for (let n = 0; n < 9; n++) { const x = 8 + n * 6 + (n % 3) * 2, l = 50 + ((n * 37) % 70), gr = c.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(120,165,158,.3)'); gr.addColorStop(1, 'rgba(120,165,158,0)'); c.fillStyle = gr; c.fillRect(x, 0, 2 + (n % 2), l); } }
      const tx = new THREE.CanvasTexture(cv); tx.wrapT = THREE.RepeatWrapping;
      const reguero = k.pon(new THREE.PlaneGeometry(0.42, 1.5), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }), 0, y0 - 0.76, lado * 0.155);
      const charco = k.pon(new THREE.CircleGeometry(0.55, 22), new THREE.MeshBasicMaterial({ color: 0x16302c, transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.02, dentro * 0.7); charco.rotation.x = -Math.PI / 2;
      const ondas = [0, 1, 2].map(() => { const o = k.pon(new THREE.RingGeometry(0.955, 1, 32), new THREE.MeshBasicMaterial({ color: 0x8fc0b6, transparent: true, opacity: 0, depthWrite: false }), 0, 0.025, dentro * 0.72); o.rotation.x = -Math.PI / 2; return o; });
      g.userData.animar = (t, pr) => { const s = 1 - pr * 0.75; uni.uT.value = t; uni.uS.value = s; uni.uTam.value = (globalThis.innerHeight || 800) * 0.0115;
        reguero.material.opacity = 0.5 * s; tx.offset.y = (t * 0.6) % 1; charco.scale.setScalar(0.75 + 0.25 * s);
        ondas.forEach((o, n) => { const f = (t * 0.9 + n / 3) % 1; o.scale.setScalar(0.08 + 0.5 * f); o.position.z = dentro * 0.72 * s; o.material.opacity = 0.16 * (1 - f) * s; }); };
    } else {
    const agua = () => new THREE.MeshBasicMaterial({ color: TENSION ? 0x5f8d86 : 0xa8dcf2, transparent: true, opacity: 0.55, depthWrite: false });
    for (let n = 0; n < 4; n++) { const c = k.pon(new THREE.CylinderGeometry(0.02 + n * 0.012, 0.035 + n * 0.02, 0.5, 8, 1, true), agua(), 0, 0, 0); partes.push(c); }
    const gotas = []; for (let n = 0; n < 10; n++) gotas.push(k.pon(new THREE.SphereGeometry(0.025, 6, 5), agua(), 0, 0, 0));
    const charco = k.pon(new THREE.CircleGeometry(0.45, 18), new THREE.MeshBasicMaterial({ color: TENSION ? 0x16302c : 0x4f8fb0, transparent: true, opacity: TENSION ? 0.6 : 0.4, depthWrite: false }), 0, 0.02, dentro * 0.75); charco.rotation.x = -Math.PI / 2;
    g.userData.animar = (t, pr) => {
      const s = 1 - pr * 0.75;
      // el chorro sale de la grieta y cae en parábola, en cuatro tramos
      partes.forEach((c, n) => { const u = (n + 0.5) / 4, z = lado * 0.15 + dentro * u * 0.85 * s, y = y0 - u * u * 1.45; c.position.set(Math.sin(t * 31 + n) * 0.012, y, z); c.rotation.x = Math.atan2(-dentro * 0.85 * s, 2 * u * 1.45); c.scale.set(s, 1, s); c.material.opacity = 0.4 + 0.2 * Math.sin(t * 23 + n * 2); });
      gotas.forEach((d, n) => { const f = (t * 1.3 + n / 10) % 1, a = n * 2.4; d.position.set(Math.cos(a) * f * 0.35, 0.05 + Math.sin(f * Math.PI) * 0.22, dentro * 0.78 * s + Math.sin(a) * f * 0.3); d.visible = s > 0.3; });
      charco.scale.setScalar(0.7 + 0.3 * s + Math.sin(t * 5) * 0.04);
    };
    }
  }
  const c = placa(tipo === 'fuego' ? '¡FUEGO!  extintor + E' : '¡VÍA DE AGUA!  parche + E', 1.2, 0.2, { color: '#fff', fondo: '#5a0f0a' }); c.position.set(0, tipo === 'fuego' ? 1.25 : 2.0, lado * 0.1); c.rotation.y = lado < 0 ? 0 : Math.PI; g.add(c);
  return g;
}
// Marinero de juguete, cabezón: mira hacia +x. Lleva en la mano lo que cargue (llevar('parche'|'extintor'|null)).
export function marinero(i) {
  const g = new THREE.Group(), k = kit(g), mono = M([0x5f8a6e, 0x5f7896, 0xa8744a][i % 3], { roughness: 0.8 });
  k.pon(new THREE.CapsuleGeometry(0.2, 0.55, 4, 12), mono, 0, 0.72, 0);
  for (const s of [-1, 1]) { k.pon(new THREE.CapsuleGeometry(0.075, 0.3, 3, 8), M(0x23282b, { roughness: 0.9 }), 0, 0.2, s * 0.1); k.pon(new THREE.CapsuleGeometry(0.06, 0.3, 3, 8), mono, 0.06, 0.82, s * 0.25).rotation.z = 0.5; }
  const piel = M(0xe8c9a0, { roughness: 0.7 });
  k.pon(new THREE.SphereGeometry(0.27, 18, 14), piel, 0, 1.38, 0);
  k.cil(0.25, 0.1, M(0x26364a, { roughness: 0.8 }), 0, 1.62, 0).scale.set(1, 1, 1); k.cil(0.27, 0.03, M(0x1a2532), 0.06, 1.57, 0);
  for (const s of [-1, 1]) k.pon(new THREE.SphereGeometry(0.035, 8, 6), luz(0x15181a), 0.245, 1.4, s * 0.1);
  k.pon(new THREE.SphereGeometry(0.05, 8, 6), M(0xd9a98a), 0.27, 1.33, 0);
  const mano = { parche: herramienta('parche'), extintor: herramienta('extintor') };
  for (const h of Object.values(mano)) { h.position.set(0.3, 0.75, 0.22); h.scale.setScalar(0.8); h.visible = false; g.add(h); }
  g.userData.llevar = (q) => { mano.parche.visible = q === 'parche'; mano.extintor.visible = q === 'extintor'; };
  return g;
}
