// Submarino · escenarios: «el barco vivido» (cosas de la gente que vive aquí) y «agua y aire que se mueven»
// (gotas, charcos, bruma a ras de suelo, vapor y polvo en la luz). Solo dibujo: nada de aquí se pulsa, ni choca,
// ni cambia las reglas. Va con el aspecto de miedo.js; ?vivido=0 lo quita (para comparar) y ?miedo=ahora también.
// Cómo se coloca: cada cosa trae una lista de sitios posibles y se queda en el primero que no pisa nada de lo que ya
// había (mandos, estantes, tubos, ojos de buey) ni el pasillo por el que se anda. Si no cabe en ninguno, no se pone
// (queda apuntado en __ambiente.saltados). Todo lo quieto se funde en una pieza por material: apenas pesa.
import * as THREE from 'three';
import { SUELO_Y, LARGO } from './barco.js';
import { V } from './miedo.js';
import { techoEn, SALAS } from './casco.js';

const q = globalThis.location ? new URLSearchParams(location.search) : null;
export const VIVIDO = !!V && q?.get('vivido') !== '0';

const YB = SUELO_Y[1], PI = Math.PI;
// azar fijo: los tres jugadores ven lo mismo
function azar(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function fundir(geos) {
  let n = 0; for (const g of geos) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.count * 3; g.dispose(); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return G;
}
function lienzo(w, h, pinta) { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

export function montarAmbiente(escena, inter = []) {
  if (!VIVIDO) return null;
  const R = azar(7), entre = (a, b) => a + (b - a) * R();
  // ------------------------------------------------------------ qué está ocupado
  escena.updateMatrixWorld(true);
  const pulsables = new Set(inter), ocupado = [], bb = new THREE.Box3(), tam = new THREE.Vector3();
  const seVe = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  escena.traverse((m) => {
    if (!m.isMesh || !(seVe(m) || pulsables.has(m) || m.userData.id != null)) return;
    for (let p = m; p; p = p.parent) if (p.isCamera) return;
    bb.setFromObject(m); if (bb.isEmpty()) return; bb.getSize(tam);
    if (tam.x > 3 && (tam.y > 1.5 || tam.z > 2)) return;   // casco, forros, suelos y techos: de eso se cuelga y en eso se apoya
    if (tam.y < 0.03 && tam.x > 0.3 && tam.z > 0.3) return;                // rótulos pintados en el suelo y marcas de estiba
    ocupado.push(bb.clone());
  });
  // por donde se anda (barco.js: ZONAS) no se pone nada que llegue a la altura de un cuerpo
  const pasillo = [new THREE.Box3(new THREE.Vector3(0, 0.02, -0.97), new THREE.Vector3(LARGO, 1.95, 1.17)),
    new THREE.Box3(new THREE.Vector3(0, YB + 0.02, -1.07), new THREE.Vector3(9, -1.0, 1.17)),
    new THREE.Box3(new THREE.Vector3(16, YB + 0.02, -1.07), new THREE.Vector3(LARGO, -0.1, 1.17))];
  const cabe = (c) => !ocupado.some((o) => o.intersectsBox(c)) && !pasillo.some((o) => o.intersectsBox(c));
  const puestos = [], saltados = [];

  // ------------------------------------------------------------ piezas quietas, fundidas por material
  const std = (color, roughness = 0.85, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const MAT = {
    tela: std(0xc4bca6, 0.95), tela2: std(0x8f9aa0, 0.95), manta: std(0x6c8070, 1), manta2: std(0x9a5a4e, 1), lana: std(0xa8a290, 1),
    lona: std(0x9a8a3c, 0.45), goma: std(0x15171a, 0.55), esmalte: std(0xc9c8b8, 0.3), cafe: std(0x1a120c, 0.2),
    hierro: std(0x2a3034, 0.5, 0.6), zinc: std(0x7a8488, 0.45, 0.7, { side: THREE.DoubleSide }), rojo: std(0x7a2a22, 0.5, 0.4),
    madera: std(0x5e4a34, 0.9), madera2: std(0x3e3022, 0.9), cuerda: std(0x8a7850, 1), saco: std(0x8a7c62, 1), papel: std(0xb8b09a, 0.9), foto: std(0x2a2a28, 0.6),
    vidrio: std(0x1e3a30, 0.15, 0.1),
  };
  const GEO = { caja: new THREE.BoxGeometry(1, 1, 1), cil: new THREE.CylinderGeometry(1, 1, 1, 10), cono: new THREE.CylinderGeometry(0.8, 1, 1, 8), cubo: new THREE.CylinderGeometry(1, 0.75, 1, 12, 1, true),
    esf: new THREE.SphereGeometry(1, 10, 7), toro: new THREE.TorusGeometry(1, 0.14, 6, 14) };
  const lotes = {}, o = new THREE.Object3D(), base = new THREE.Matrix4(), mm = new THREE.Matrix4();
  // una pieza: geometría, material y dónde (respecto a la cosa que se está montando)
  const p = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, lote = lotes) => {
    o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(sx, sy, sz); o.updateMatrix(); mm.multiplyMatrices(base, o.matrix);
    const g = GEO[geo].toNonIndexed(); g.applyMatrix4(mm); (lote[mat] ||= []).push(g);
  };
  const en = (x, y, z, ry, fn) => { base.makeRotationY(ry).setPosition(x, y, z); fn(); base.identity(); };
  // pone una cosa en el primer sitio libre. caja = [ancho x, alto, fondo z]; sitios = [[x, y, z, ry]...] (y: su base)
  function pon(nombre, [w, h, d], sitios, fn, { sinMirar = false } = {}) {
    for (const [x, y, z, ry = 0] of sitios) {
      const c = new THREE.Box3(new THREE.Vector3(x - w / 2 + 0.01, y + 0.01, z - d / 2 + 0.01), new THREE.Vector3(x + w / 2 - 0.01, y + h - 0.01, z + d / 2 - 0.01));
      if (!sinMirar && !cabe(c)) continue;
      en(x, y, z, ry, () => fn(x, y, z)); ocupado.push(c); puestos.push({ nombre, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) }); return { x, y, z };
    }
    { const [x, y, z] = sitios[0], c = new THREE.Box3(new THREE.Vector3(x - w / 2, y, z - d / 2), new THREE.Vector3(x + w / 2, y + h, z + d / 2)), b = [...ocupado, ...pasillo].find((o) => o.intersectsBox(c)); saltados.push({ nombre, choca: b ? [...b.min.toArray(), ...b.max.toArray()].map((v) => +v.toFixed(2)) : null }); }
    return null;
  }
  // sitios a lo largo de una pared, empezando por el preferido y abriéndose a los lados
  const barrido = (x0, x1, pref, y, z, paso = 0.25) => { const xs = []; for (let x = x0; x <= x1 + 1e-6; x += paso) xs.push(x); return xs.sort((a, b) => Math.abs(a - pref) - Math.abs(b - pref)).map((x) => [x, y, z]); };

  // ---- las cosas (todas con su base en 0,0,0)
  const taza = (dx = 0, dz = 0, mat = 'esmalte') => { p('cil', mat, dx, 0.04, dz, 0, 0, 0, 0.034, 0.08, 0.034); p('toro', mat, dx + 0.045, 0.04, dz, 0, 0, 0, 0.022, 0.022, 0.022); p('cil', 'cafe', dx, 0.078, dz, 0, 0, 0, 0.028, 0.006, 0.028); };
  const lata = (dx, dz, h = 0.11, r = 0.04, mat = 'zinc') => p('cil', mat, dx, h / 2, dz, 0, 0, 0, r, h, r);
  const botella = (dx, dz) => { p('cil', 'vidrio', dx, 0.1, dz, 0, 0, 0, 0.035, 0.2, 0.035); p('cil', 'vidrio', dx, 0.24, dz, 0, 0, 0, 0.013, 0.09, 0.013); };
  const cubo = () => { p('cubo', 'zinc', 0, 0.13, 0, 0, 0, 0, 0.15, 0.26, 0.15); p('cil', 'zinc', 0, 0.012, 0, 0, 0, 0, 0.113, 0.02, 0.113); p('toro', 'hierro', 0, 0.2, 0.03, 1.05, 0, 0, 0.15, 0.15, 0.15); };
  const botas = () => { for (const [s, g] of [[-0.075, 0.25], [0.075, -0.15]]) { p('cil', 'goma', s, 0.16, 0, 0, 0, 0, 0.05, 0.3, 0.05); p('caja', 'goma', s + Math.sin(g) * 0.05, 0.045, 0.05, 0, g, 0, 0.095, 0.09, 0.2); } };
  // colgado de un gancho en la pared; lado: hacia dónde queda la pared (+1 estribor)
  const gancho = (lado, y) => p('cil', 'hierro', 0, y, lado * 0.035, PI / 2, 0, 0, 0.012, 0.09, 0.012);
  const chaqueta = (lado, mat = 'lona') => { gancho(lado, 0.74); p('cono', mat, 0, 0.36, 0, 0, 0, 0, 0.21, 0.66, 0.065); p('esf', mat, 0, 0.71, 0.01 * lado, 0, 0, 0, 0.11, 0.09, 0.07);
    for (const s of [-1, 1]) p('cil', mat, s * 0.21, 0.38, 0, 0, 0, s * 0.13, 0.052, 0.56, 0.045); };
  const trapos = (lado) => { gancho(lado, 0.4); p('caja', 'tela', -0.03, 0.2, 0.02 * lado, 0, 0, 0.1, 0.15, 0.36, 0.014); p('caja', 'manta2', 0.05, 0.22, 0, 0, 0, -0.07, 0.13, 0.3, 0.014); };
  const rollo = (lado, mat = 'cuerda') => { gancho(lado, 0.36); for (let n = 0; n < 3; n++) p('toro', mat, (n - 1) * 0.012, 0.2 - n * 0.008, -lado * n * 0.028, 0, 0, n * 0.4, 0.16, 0.17, 0.11); };
  const prismaticos = (lado) => { gancho(lado, 0.42); p('cil', 'cuerda', 0, 0.26, -lado * 0.02, 0, 0, 0, 0.004, 0.32, 0.004); for (const s of [-1, 1]) { p('cil', 'goma', s * 0.035, 0.07, -lado * 0.03, 0, 0, 0, 0.028, 0.12, 0.028); } p('caja', 'goma', 0, 0.09, -lado * 0.03, 0, 0, 0, 0.05, 0.03, 0.03); };
  const fotos = (lado) => { for (const [dx, dy, g] of [[-0.14, 0.02, 0.06], [0, 0.07, -0.04], [0.13, 0, 0.09], [0.04, -0.09, -0.02]]) { p('caja', 'papel', dx, 0.12 + dy, 0, 0, 0, g, 0.1, 0.076, 0.004); p('caja', 'foto', dx, 0.125 + dy, -lado * 0.003, 0, 0, g, 0.08, 0.052, 0.004); } };
  const cartas = (lado) => { for (let n = 0; n < 3; n++) p('cil', 'papel', (n - 1) * 0.06, 0.43, -lado * n * 0.012, lado * 0.09, 0, (n - 1) * 0.07, 0.022, 0.86, 0.022); };
  const fregona = (lado) => { p('cil', 'madera', 0, 0.62, 0, -lado * 0.1, 0, 0.05, 0.013, 1.25, 0.013); p('caja', 'lana', -0.03, 0.04, -lado * 0.06, 0, 0, 0, 0.24, 0.07, 0.09); };
  const herramientas = () => { p('caja', 'rojo', 0, 0.09, 0, 0, 0, 0, 0.42, 0.18, 0.2); p('caja', 'rojo', 0, 0.19, 0.06, -0.5, 0, 0, 0.42, 0.015, 0.2); p('toro', 'hierro', 0, 0.2, -0.04, 0, 0, 0, 0.05, 0.035, 0.05);
    p('caja', 'hierro', 0.05, 0.19, -0.03, 0, 0.5, 0, 0.24, 0.014, 0.03); p('cil', 'hierro', 0.31, 0.06, 0.02, 0, 0, 0, 0.045, 0.12, 0.045); p('cil', 'hierro', 0.34, 0.15, 0.02, 0, 0, -0.7, 0.008, 0.1, 0.008); };
  const sacos = () => { p('esf', 'saco', -0.2, 0.13, 0, 0, 0.1, 0, 0.27, 0.14, 0.17); p('esf', 'saco', 0.24, 0.13, 0, 0, -0.1, 0, 0.23, 0.14, 0.17); p('esf', 'saco', 0.02, 0.36, 0, 0, 0.15, 0.05, 0.26, 0.13, 0.16); };
  const cajon = (w, h, d, g = 0, dx = 0, dy = 0) => { p('caja', 'madera', dx, dy + h / 2, 0, 0, g, 0, w, h, d); for (const yy of [0.2, 0.8]) p('caja', 'madera2', dx, dy + h * yy, 0, 0, g, 0, w + 0.012, h * 0.13, d + 0.012); };
  const manta = (w, d, mat) => { p('caja', mat, 0, 0.022, 0, 0, 0.03, 0, w, 0.045, d); p('caja', mat, -w * 0.22, 0.055, d * 0.08, 0.06, 0.35, 0.1, w * 0.42, 0.05, d * 0.66); p('caja', mat, w * 0.2, 0.05, -d * 0.1, -0.05, -0.25, -0.08, w * 0.4, 0.045, d * 0.6); p('caja', mat, w * 0.38, 0.07, d * 0.2, 0.1, 0.6, 0.15, w * 0.2, 0.05, d * 0.4); };
  const almohada = (mat = 'tela') => p('esf', mat, 0, 0.065, 0, 0, 0.1, 0, 0.2, 0.065, 0.14);

  // ---- CAMAROTE (12–16): las literas hechas a medias, la cocina usada, botas, fotos y la colada
  pon('litera de arriba', [1.9, 0.2, 0.65], [[15.0, 1.54, 1.12]], () => { en(15.35, 1.54, 1.12, 0, () => manta(1.15, 0.6, 'manta')); en(14.3, 1.54, 1.12, 0, () => almohada()); en(14.62, 1.54, 1.3, 0.3, () => p('caja', 'rojo', 0, 0.02, 0, 0, 0, 0, 0.14, 0.035, 0.2)); }, { sinMirar: true });
  pon('litera de abajo', [1.9, 0.2, 0.65], [[15.0, 0.61, 1.12]], () => { en(15.0, 0.61, 1.12, 0, () => p('caja', 'tela2', 0, 0.035, 0, 0, 0, 0, 1.82, 0.07, 0.62)); en(15.3, 0.68, 1.1, 0, () => manta(1.0, 0.58, 'manta2')); en(14.3, 0.68, 1.12, 0, () => almohada('lana'));
    en(15.45, 0.36, 0.755, 0, () => p('caja', 'manta2', 0, 0.16, 0, 0.04, 0, 0.03, 0.6, 0.32, 0.02)); }, { sinMirar: true });
  pon('cacharros de la cocina', [0.5, 0.3, 0.3], [[12.98, 0.9, -1.12]], () => { en(12.98, 0.9, -1.05, 0.6, () => taza()); en(12.86, 0.9, -1.36, 0, () => { p('cil', 'esmalte', 0, 0.008, 0, 0, 0, 0, 0.1, 0.014, 0.1); p('caja', 'hierro', 0.03, 0.02, 0.01, 0, 0.6, 0, 0.14, 0.006, 0.012); }); en(13.0, 0.9, -1.33, 0, () => { lata(0, 0); lata(0.09, 0.03, 0.09, 0.035); botella(-0.02, -0.1); }); }, { sinMirar: true });
  pon('botas del camarote', [0.32, 0.34, 0.3], [[13.38, 0, -1.3, 0.2], [15.75, 0, -1.3, 0.2], [12.45, 0, 1.33, 2.9], [13.5, 0, 1.33, 2.9]], botas);
  pon('fotos del camarote', [0.45, 0.3, 0.02], [[15.45, 0.92, 1.485], [14.4, 0.92, 1.485], [13.3, 1.35, 1.485], [13.3, 1.35, -1.485]], (x, y, z) => fotos(Math.sign(z)));
  pon('chaqueta del camarote', [0.55, 0.8, 0.16], [...barrido(12.4, 13.7, 13.0, 1.05, 1.4), ...barrido(12.4, 15.6, 13.6, 1.05, -1.4)], (x, y, z) => chaqueta(Math.sign(z)));
  // ---- SONAR (0–6): un chaquetón, cartas enrolladas y un cubo bajo la gotera
  pon('chaquetón del sonar', [0.55, 0.8, 0.16], [...barrido(0.5, 5.5, 3.2, 1.05, 1.4), ...barrido(0.5, 5.5, 4.4, 1.05, -1.4)], (x, y, z) => chaqueta(Math.sign(z), 'tela2'));
  pon('cartas enrolladas', [0.26, 0.9, 0.14], [...barrido(0.4, 5.6, 0.5, 0, 1.4), ...barrido(0.4, 5.6, 5.6, 0, -1.4)], (x, y, z) => cartas(Math.sign(z)));
  // ---- TIMÓN (6–12): prismáticos y un rollo de cabo
  pon('prismáticos del timón', [0.2, 0.46, 0.1], [...barrido(6.5, 11.5, 8.2, 1.3, 1.44), ...barrido(6.5, 11.5, 10.5, 1.3, -1.44)], (x, y, z) => prismaticos(Math.sign(z)));
  pon('rollo de cabo del timón', [0.42, 0.42, 0.14], [...barrido(6.5, 11.5, 10.2, 1.1, 1.42), ...barrido(6.5, 11.5, 7.0, 1.1, -1.42)], (x, y, z) => rollo(Math.sign(z)));
  // ---- MÁQUINAS (16–22): caja de herramientas, trapos de grasa, fregona
  pon('caja de herramientas', [0.8, 0.26, 0.26], [...barrido(16.5, 21.5, 18.6, 0, 1.33), ...barrido(16.5, 21.5, 18.0, 0, -1.33)], herramientas);
  pon('trapos de máquinas', [0.3, 0.44, 0.08], [...barrido(16.5, 21.5, 19.6, 1.15, 1.45), ...barrido(16.5, 21.5, 17.6, 1.15, -1.45)], (x, y, z) => trapos(Math.sign(z)));
  pon('fregona', [0.3, 1.3, 0.2], [...barrido(16.4, 21.6, 21.6, 0, 1.36), ...barrido(16.4, 21.6, 16.4, 0, -1.36)], (x, y, z) => fregona(Math.sign(z)));
  // ---- un cubo bajo una gotera en cada sala de arriba (el primero que quepa junto a una pared)
  const goteras = [];
  for (const [nombre, x0, x1, pref] of [['SONAR', 0.5, 5.5, 4.6], ['TIMÓN', 6.5, 11.5, 7.6], ['CAMAROTE', 12.4, 15.6, 13.4], ['MÁQUINAS', 16.5, 21.5, 20.2]]) {
    const s = pon(`cubo de ${nombre}`, [0.32, 0.3, 0.32], [...barrido(x0, x1, pref, 0, -1.3), ...barrido(x0, x1, pref, 0, 1.33)], cubo);
    if (s) goteras.push({ x: s.x, z: s.z, y0: 0.2, techo: techoEn(s.x, s.z) - 0.04, cubo: true });
  }
  // ---- BODEGA (0–9, techo bajo): sacos, cajones, cabo y el banco con herramienta
  pon('sacos', [0.95, 0.5, 0.36], [...barrido(0.6, 5.4, 3.0, YB, -1.3, 0.1), ...barrido(0.6, 4.4, 3.6, YB, 1.3, 0.1)], sacos);
  pon('cajones de la bodega', [1.0, 0.62, 0.36], [...barrido(0.6, 4.4, 3.8, YB, 1.3, 0.1), ...barrido(0.6, 5.4, 4.4, YB, -1.3, 0.1)], () => { cajon(0.5, 0.4, 0.34, 0.03, -0.22); cajon(0.42, 0.32, 0.32, -0.04, 0.27); cajon(0.4, 0.2, 0.32, 0.1, -0.18, 0.4); });
  pon('herramienta del banco', [0.9, 0.22, 0.2], [[1.25, YB + 0.8, 1.33]], () => { p('caja', 'madera', -0.25, 0.012, 0, 0, 0.4, 0, 0.26, 0.024, 0.03); p('caja', 'hierro', -0.16, 0.02, 0.04, 0, 0.4, 0, 0.04, 0.04, 0.1); lata(0.1, 0.02); lata(0.21, -0.03, 0.14, 0.045, 'rojo'); p('caja', 'hierro', 0.36, 0.06, 0, 0, 0, 0, 0.12, 0.12, 0.1); }, { sinMirar: true });
  // ---- ESCLUSA (16–22): botas de agua, manguera y cubo
  pon('botas de la esclusa', [0.32, 0.34, 0.3], [...barrido(16.5, 20.2, 17.4, YB, 1.3), ...barrido(16.5, 20.2, 20.0, YB, -1.3)].map(([x, y, z]) => [x, y, z, z > 0 ? 2.9 : 0.2]), botas);
  pon('manguera de la esclusa', [0.42, 0.42, 0.14], [...barrido(16.5, 20.4, 18.4, YB + 1.0, 1.42), ...barrido(16.5, 20.4, 17.0, YB + 1.0, -1.42)], (x, y, z) => rollo(Math.sign(z), 'goma'));
  { const s = pon('cubo de la ESCLUSA', [0.32, 0.3, 0.32], [...barrido(16.5, 20.4, 19.4, YB, 1.33), ...barrido(16.5, 20.4, 16.6, YB, -1.3)], cubo); if (s) goteras.push({ x: s.x, z: s.z, y0: YB + 0.2, techo: -0.14, cubo: true }); }

  const grupo = new THREE.Group(); grupo.name = 'ambiente'; grupo.userData.miedo = 'todo'; escena.add(grupo);
  for (const [k, geos] of Object.entries(lotes)) grupo.add(new THREE.Mesh(fundir(geos), MAT[k]));

  // ---- la colada: una cuerda de banda a banda del camarote, con la ropa a los lados (el centro, libre). Se mece.
  const colada = [];
  {
    const X = 15.05, Y = 2.26;
    { const c = new THREE.Mesh(GEO.cil, MAT.cuerda); c.scale.set(0.006, 3.9, 0.006); c.rotation.x = PI / 2; c.position.set(X, Y, 0); grupo.add(c); }
    const prenda = (z, mat, piezas) => { const l = {}; base.identity(); for (const [x, y, w, h, rz = 0] of piezas) p('caja', mat, 0, y, x, rz, 0, 0, 0.012, h, w, l);
      const m = new THREE.Mesh(fundir(l[mat]), MAT[mat]); m.position.set(X, Y, z); grupo.add(m); colada.push(m); };
    prenda(-1.12, 'manta2', [[0, -0.28, 0.32, 0.56]]);                                                             // toalla
    prenda(-0.8, 'lana', [[-0.05, -0.13, 0.07, 0.26], [0.06, -0.15, 0.07, 0.3]]);                                   // calcetines
    prenda(0.95, 'tela', [[0, -0.23, 0.36, 0.44], [-0.23, -0.1, 0.12, 0.17, 0.5], [0.23, -0.1, 0.12, 0.17, -0.5]]);  // camiseta
    prenda(1.32, 'tela2', [[0, -0.1, 0.3, 0.2], [-0.085, -0.42, 0.13, 0.5], [0.085, -0.42, 0.13, 0.5]]);              // calzones largos
  }

  // ------------------------------------------------------------ agua: goteras, charcos
  // goteras sueltas (caen al suelo, con su charco) además de las de los cubos
  for (const [x, z, n] of [[3.4, 0.45, 0], [8.1, -0.35, 0], [18.6, 0.5, 0], [2.9, 0.2, 1], [4.7, -0.55, 1], [18.0, 0.45, 1], [20.3, -0.3, 1]])
    goteras.push({ x, z, y0: SUELO_Y[n] + 0.012, techo: n === 0 ? techoEn(x, z) - 0.04 : x < 9 ? -1.02 : -0.14 });
  const charcoGeo = [];
  const charco = (x, y, z, r) => { const s = new THREE.Shape(), N = 30, f0 = R() * 6; for (let n = 0; n <= N; n++) { const a = (n % N) / N * PI * 2, rr = r * (0.76 + 0.17 * Math.sin(a * 2 + f0) + 0.08 * Math.sin(a * 3 + f0 * 2)); n ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.8) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.8); }
    const g = new THREE.ShapeGeometry(s).toNonIndexed(); g.rotateX(-PI / 2); g.rotateY(R() * PI); g.translate(x, y, z); charcoGeo.push(g); };
  for (const g of goteras) { if (g.cubo) { charco(g.x + entre(-0.1, 0.1), g.y0 - 0.2 + 0.007, g.z - Math.sign(g.z) * 0.22, 0.2); } else { charco(g.x, g.y0 - 0.005, g.z, entre(0.3, 0.45)); charco(g.x + entre(-0.5, 0.5), g.y0 - 0.005, g.z + entre(-0.25, 0.25), entre(0.12, 0.2)); } }
  for (const [x, z, n, r] of [[15.05, -1.0, 0, 0.2], [15.1, 0.95, 0, 0.15], [10.6, 0.7, 0, 0.3], [21.2, -0.2, 0, 0.35], [1.0, 0.3, 0, 0.3], [15.2, -0.5, 0, 0.22], [7.2, 0.6, 1, 0.4], [1.6, -0.3, 1, 0.3], [21.2, 0.4, 1, 0.35], [12.5, 0, 1, 0.16]]) charco(x, SUELO_Y[n] + 0.007, z, r);
  const matCharco = new THREE.MeshStandardMaterial({ color: 0x0a1414, roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  matCharco.userData.miedo = 'no';
  { const m = new THREE.Mesh(fundir(charcoGeo), matCharco); m.renderOrder = 1; grupo.add(m); }
  // el agua de los cubos
  { const l = {}; for (const g of goteras) if (g.cubo) { base.identity(); p('cil', 'a', g.x, g.y0, g.z, 0, 0, 0, 0.137, 0.004, 0.137, l); } if (l.a) grupo.add(new THREE.Mesh(fundir(l.a), matCharco)); }
  // cada gotera: una gota que engorda, cae y deja un aro
  const gotaG = new THREE.SphereGeometry(0.011, 6, 5), aroG = new THREE.RingGeometry(0.75, 1, 20); aroG.rotateX(-PI / 2);
  const gotaM = new THREE.MeshBasicMaterial({ color: 0xa8cfc6, transparent: true, opacity: 0.8 });
  for (const g of goteras) {
    g.gota = new THREE.Mesh(gotaG, gotaM); g.aro = new THREE.Mesh(aroG, new THREE.MeshBasicMaterial({ color: 0xa8cfc6, transparent: true, opacity: 0, depthWrite: false }));
    g.aro.position.set(g.x, g.y0 + 0.004, g.z); g.aro.renderOrder = 2; g.periodo = entre(1.7, 4.2); g.fase = R() * 5; g.cae = Math.sqrt(2 * (g.techo - g.y0) / 9.8);
    grupo.add(g.gota, g.aro);
  }

  // ------------------------------------------------------------ aire: bruma a ras de suelo, polvo en la luz y vapor
  const texBruma = lienzo(256, 128, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    for (let n = 0; n < 46; n++) { const x = R() * w, y = 20 + R() * (h - 40), r = 26 + R() * 40, a = 0.05 + R() * 0.1; for (const dx of [-w, 0, w]) { const gr = c.createRadialGradient(x + dx, y, 0, x + dx, y, r); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(x + dx - r, y - r, 2 * r, 2 * r); } } });
  const brumas = [];
  const bruma = (x0, x1, y, ancho, k, vel) => { const t = texBruma.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 7, 1); t.offset.x = R();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, ancho), new THREE.MeshBasicMaterial({ map: t, color: 0x8fb8b0, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, y, 0); m.renderOrder = 3; m.userData.k = k; m.userData.vel = vel; grupo.add(m); brumas.push(m); };
  bruma(0, LARGO, 0.16, 3.0, 0.16, 0.011); bruma(0, LARGO, 0.42, 3.0, 0.09, -0.007);
  bruma(0, 9, YB + 0.16, 3.0, 0.16, 0.009); bruma(16, LARGO, YB + 0.18, 3.0, 0.16, -0.008); bruma(9, 16, YB + 0.12, 0.9, 0.12, 0.012);

  // polvo: motas que flotan en el cono de luz de cada puesto y bajo las bombillas de abajo (se mueven en el sombreado)
  const uni = { uT: { value: 0 }, uLuz: { value: 1 }, uTam: { value: 9 }, uColor: { value: new THREE.Color(V.dentro.charco.color) } };
  {
    const pos = [], sem = [], bri = [];
    const cono = (ax, ay, az, bx, by, bz, n, abre) => { for (let i = 0; i < n; i++) { const h = entre(0.12, 1), a = R() * PI * 2, rr = Math.sqrt(R()), r = rr * abre * h * 2.2;
      pos.push(ax + (bx - ax) * h + Math.cos(a) * r, ay + (by - ay) * h, az + (bz - az) * h + Math.sin(a) * r); sem.push(R()); bri.push((1 - rr * rr) * (0.35 + 0.65 * R())); } };
    for (const s of SALAS) { const xp = s.puesto ?? (s.x0 + s.x1) / 2, zp = s.puesto != null ? -1.25 : 0.3; cono(xp, 2.7, -0.15, xp, 0.5, zp * 0.8, 150, 0.45); }
    cono(4.5, -1.05, 0, 4.5, YB + 0.1, 0, 60, 0.5); cono(19, -0.5, 0, 19, YB + 0.2, 0, 90, 0.5); cono(10.8, 4.4, 0, 10.8, 2.7, 0, 50, 0.35);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sem, 1)); g.setAttribute('aB', new THREE.Float32BufferAttribute(bri, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS; attribute float aB; uniform float uT, uLuz, uTam; varying float vA;
        void main() { vec3 q = position; float s = aS * 6.2831;
          q.x += 0.14 * sin(uT * 0.21 + s * 7.0); q.z += 0.14 * cos(uT * 0.17 + s * 5.0); q.y += 0.12 * sin(uT * 0.13 + s * 3.0);
          vec4 mv = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uTam / max(0.05, -mv.z), 1.0, 5.0);
          vA = aB * uLuz * (0.55 + 0.45 * sin(uT * 1.1 + s * 11.0)) * smoothstep(0.2, 0.7, -mv.z) * (1.0 - smoothstep(5.0, 8.0, -mv.z)); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(uColor, vA * 0.75 * (1.0 - d * 2.0)); }` }));
    m.frustumCulled = false; m.renderOrder = 4; grupo.add(m);
  }
  // vapor: un escape en máquinas y otro en la esclusa. Cada bocanada nace, sube, se abre y se deshace
  {
    const pos = [], sem = [];
    for (const [x, y, z, n] of [[21.45, 0.12, 1.22, 14], [16.45, YB + 0.12, 1.2, 12], [8.6, YB + 0.1, -1.2, 9]]) for (let i = 0; i < n; i++) { pos.push(x, y, z); sem.push((i + R() * 0.6) / n); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sem, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS; uniform float uT, uLuz, uTam; varying float vA;
        void main() { float v = fract(uT * 0.22 + aS), s = aS * 37.0;
          vec3 q = position + vec3(sin(s) * 0.22 * v + 0.08 * sin(uT * 0.8 + s) * v, 1.15 * v * (1.0 - 0.25 * v), cos(s * 1.7) * 0.1 * v - 0.18 * v);
          vec4 mv = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(uTam * (5.0 + 34.0 * v) / max(0.05, -mv.z), 2.0, 150.0);
          vA = sin(3.1416 * v) * (1.0 - 0.5 * v) * max(uLuz, 0.25) * smoothstep(0.25, 0.9, -mv.z); }`,
      fragmentShader: `uniform vec3 uColor; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float k = 1.0 - d; gl_FragColor = vec4(uColor, vA * 0.11 * k * k); }` }));
    m.frustumCulled = false; m.renderOrder = 4; grupo.add(m);
  }

  globalThis.__ambiente = { puestos, saltados, goteras: goteras.map((g) => [g.x, g.z, g.y0]) };   // (pruebas: qué ha quedado dónde)
  const colorBruma = new THREE.Color(0x8fb8b0);
  return {
    // e: estado; t: reloj; oscuro: luz cortada
    animar(e, t, { oscuro = false, alto = 800 } = {}) {
      uni.uT.value = t; uni.uLuz.value += ((oscuro ? 0.06 : 1) - uni.uLuz.value) * 0.1; uni.uTam.value = alto * 0.0115;
      for (const m of brumas) { m.material.map.offset.x = (m.material.map.offset.x + m.userData.vel * 0.016) % 1; m.material.color.copy(colorBruma).multiplyScalar(0.25 + 0.75 * uni.uLuz.value); }
      const vx = e?.sub?.vx || 0;
      colada.forEach((m, n) => { m.rotation.z = Math.sin(t * 0.8 + n * 1.7) * 0.035 + Math.sin(t * 0.31 + n) * 0.025 - vx * 0.02; });
      for (const g of goteras) {
        const c = (t + g.fase) % (g.periodo + g.cae + 0.6), cuelga = g.periodo * 0.35;
        if (c < g.periodo) { const k = Math.max(0, (c - (g.periodo - cuelga)) / cuelga); g.gota.visible = k > 0; g.gota.position.set(g.x, g.techo - 0.01 * k, g.z); g.gota.scale.set(0.4 + 0.6 * k, 0.4 + 1.1 * k, 0.4 + 0.6 * k); g.aro.material.opacity = 0; g.dio = false; }
        else if (c < g.periodo + g.cae) { const s = c - g.periodo; g.gota.visible = true; g.gota.position.set(g.x, g.techo - 4.9 * s * s, g.z); g.gota.scale.set(0.8, 2.2, 0.8); g.aro.material.opacity = 0; }
        else { const k = (c - g.periodo - g.cae) / 0.6, r = (g.cubo ? 0.02 + 0.1 * k : 0.03 + 0.2 * k); g.gota.visible = false; if (!g.dio) { g.dio = true; globalThis.__gota?.(g.x, g.y0, g.z, !!g.cubo); } g.aro.scale.set(r, 1, r); g.aro.material.opacity = 0.5 * (1 - k) * (0.3 + 0.7 * uni.uLuz.value); }
      }
    },
  };
}
