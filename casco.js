// Submarino · el casco en tubo de la dirección D (arte 3, sesión 1): un tubo de 2,8 m de radio que abraza las dos
// cubiertas, con bóveda arriba, cuadernas en T, mamparos redondos con puerta estanca, el forro de las salas de arriba,
// un ojo de buey por sala y las luces (penumbra, un charco por puesto, un color por sala).
// Regla: NO cambia por dónde se anda. El forro va donde estaba la pared (z = ±1,5) y las puertas tienen el mismo hueco.
// Solo dibujo: nada de aquí se pulsa ni choca.
import * as THREE from 'three';
import { LARGO, SUELO_Y } from './barco.js';
import { luz } from './miedo.js';

export const R = 2.8, CY = 0.2;                  // radio y altura del eje del tubo
const ZF = 1.5, HF = 2.1;                         // cara del forro (donde estaba la pared) y su altura
const TX0 = 9.6, TX1 = 12, YT = SUELO_Y[2];      // tronco de la torreta: ahí la bóveda se abre y hay techo plano
const ZT = Math.sqrt(R * R - (YT - CY) ** 2);    // dónde corta la bóveda la altura del suelo de la torreta (±1,6)
const MAMPAROS = [6, 12, 16];
// cada sala de arriba, su color (el de su luz y el del esmalte de su forro)
export const SALAS = [
  { id: 'SONAR', x0: 0, x1: 6, color: 0x35d08a, forro: '#1d4a3a', puesto: 1.6 },
  { id: 'TIMÓN', x0: 6, x1: 12, color: 0x3a8cff, forro: '#1d3550', puesto: 9 },
  { id: 'CAMAROTE', x0: 12, x1: 16, color: 0xffa040, forro: '#4a3220', puesto: null },
  { id: 'MÁQUINAS', x0: 16, x1: 22, color: 0xff5a2a, forro: '#4a2420', puesto: 20.6 },
];
// altura de la bóveda (o del techo plano de la torreta) sobre un punto del pasillo
export const techoEn = (x, z) => (x > TX0 && x < TX1 && Math.abs(z) < ZT ? YT : CY + Math.sqrt(Math.max(0, R * R - z * z)));

const M = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.4, ...extra });
function lienzo(w, h, pinta) { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
// chapa del casco: planchas con juntas y remaches pintados (de cerca los de bulto van en las cuadernas)
const texChapa = (base, junta, remache) => lienzo(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 1 + Math.random() * 3); }
  g.strokeStyle = junta; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  g.fillStyle = remache; for (let x = 10; x < w; x += 20) for (const y of [7, h / 2 - 6, h / 2 + 6, h - 7]) { g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
});
// esmalte del forro: paneles con su marco y un filete claro, como un juguete de hojalata
const texForro = (base) => lienzo(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
  g.strokeStyle = 'rgba(255,235,190,.22)'; g.lineWidth = 2; g.strokeRect(16, 16, w - 32, h - 32);
  g.fillStyle = 'rgba(255,220,150,.35)'; for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
});
// el mar por el ojo de buey, como el de fuera (mar.js): azul oscuro arriba que se apaga a negro abajo, y nieve marina
// en otra capa que sube despacio (se mueve la textura, no hay piezas: no pesa)
const texMar = () => lienzo(64, 128, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#12476e'); gr.addColorStop(0.45, '#071d30'); gr.addColorStop(1, '#010407');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const texNieve = () => lienzo(256, 256, (g, w, h) => {
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { const r = 0.6 + Math.random() * 1.5, a = 0.25 + Math.random() * 0.55; g.fillStyle = `rgba(200,228,245,${a})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, r, 0, 7); g.fill(); }
});

// mamparo redondo: el disco del tubo entre las alturas y0 e y1, con un hueco de puerta (w × h, esquinas rr) o sin él
function formaMamparo(y0, y1, hueco) {
  const s = new THREE.Shape(), a0 = Math.asin((y0 - CY) / R), a1 = Math.asin(Math.min(1, (y1 - CY) / R));
  s.moveTo(-R * Math.cos(a0), y0); s.lineTo(R * Math.cos(a0), y0);
  if (a1 >= Math.PI / 2 - 1e-6) s.absarc(0, CY, R, a0, Math.PI - a0, false);
  else { s.absarc(0, CY, R, a0, a1, false); s.lineTo(-R * Math.cos(a1), y1); s.absarc(0, CY, R, Math.PI - a1, Math.PI - a0, false); }
  if (hueco) s.holes.push(caminoPuerta(hueco.w, hueco.h, hueco.rr, true));
  return s;
}
function caminoPuerta(w, h, rr, comoHueco) {
  const s = comoHueco ? new THREE.Path() : new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - rr); s.absarc(w / 2 - rr, h - rr, rr, 0, Math.PI / 2); s.lineTo(-w / 2 + rr, h); s.absarc(-w / 2 + rr, h - rr, rr, Math.PI / 2, Math.PI); s.lineTo(-w / 2, 0);
  return s;
}
// geometría plana (en z,y) puesta de canto en el plano x: la forma mira hacia proa y popa
const deCanto = (g) => { g.rotateY(-Math.PI / 2); return g; };

export function montarCasco(escena, { conColgar = [] } = {}) {
  const grupo = new THREE.Group(); grupo.name = 'casco'; escena.add(grupo);
  const pon = (geo, mat, x = 0, y = 0, z = 0, padre = grupo) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); padre.add(m); return m; };
  const caja = (w, h, d, mat, x, y, z, padre) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, padre);

  const tChapa = texChapa('#16242c', 'rgba(0,0,0,.55)', 'rgba(150,180,190,.28)'); tChapa.repeat.set(LARGO / 1.0, 9);
  const acero = M(0xffffff, { map: tChapa, roughness: 0.5, metalness: 0.5, side: THREE.BackSide });
  const rojo = M(0x9a2c22, { roughness: 0.4, metalness: 0.45 });
  const verde = M(0x1d7a72, { roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide });
  const hierro = M(0x1a262a, { roughness: 0.5, metalness: 0.6 });
  const laton = M(0xd9a441, { roughness: 0.3, metalness: 0.85 });
  const esmalte = M(0xd8402f, { roughness: 0.35, metalness: 0.3 });

  // ---------- el tubo: entero salvo encima del tronco de la torreta, donde se abre y hay techo plano
  const tubo = (x0, x1, t0 = 0, tl = Math.PI * 2) => { const g = new THREE.CylinderGeometry(R, R, x1 - x0, 64, 1, true, t0, tl); g.rotateZ(Math.PI / 2); return pon(g, acero, (x0 + x1) / 2, CY, 0); };
  const bt = Math.acos(ZT / R);   // ángulo (desde el costado) donde empieza el hueco de la torreta
  tubo(-0.1, TX0); tubo(TX0, TX1, Math.PI - bt, Math.PI + 2 * bt); tubo(TX1, LARGO + 0.1);
  // techo plano del tronco de la torreta, con el hueco de su escala (x 11,3, z 0,45; 0,7 × 0,7)
  { const s = new THREE.Shape(); s.moveTo(TX0, -ZT); s.lineTo(TX1, -ZT); s.lineTo(TX1, ZT); s.lineTo(TX0, ZT); s.lineTo(TX0, -ZT);
    const h = new THREE.Path(); h.moveTo(10.95, 0.1); h.lineTo(10.95, 0.8); h.lineTo(11.65, 0.8); h.lineTo(11.65, 0.1); h.lineTo(10.95, 0.1); s.holes.push(h);
    const g = new THREE.ShapeGeometry(s); g.rotateX(Math.PI / 2); pon(g, M(0x1c2b30, { roughness: 0.6, metalness: 0.5, side: THREE.DoubleSide }), 0, YT - 0.01, 0);
    // brocal del tronco: un aro de chapa que baja un palmo de la bóveda
    for (const x of [TX0, TX1]) caja(0.12, 0.22, 2 * ZT, rojo, x, YT - 0.1, 0); }
  // largueros a lo largo de la bóveda (fuera del tronco de la torreta)
  for (const a of [0.62, 1.0, Math.PI - 1.0, Math.PI - 0.62]) {
    const z = Math.cos(a) * (R - 0.05), y = CY + Math.sin(a) * (R - 0.05), corta = Math.abs(z) < ZT + 0.05;
    for (const [x0, x1] of corta ? [[0, TX0], [TX1, LARGO]] : [[0, LARGO]]) { const m = caja(x1 - x0, 0.05, 0.1, hierro, (x0 + x1) / 2, y, z); m.rotation.x = -(a - Math.PI / 2); }
  }

  // ---------- cuadernas en T cada metro (alma y ala), fundidas en dos piezas; y sus remaches
  const xsC = []; for (let x = 0.5; x < LARGO; x += 1) if (!(x > TX0 - 0.1 && x < TX1 + 0.1) && !MAMPAROS.some((m) => Math.abs(m - x) < 0.3)) xsC.push(x);
  // solo la mitad de arriba (sobre el suelo de arriba): por debajo se meterían en la bodega, la sentina y la esclusa
  const c0 = -0.11, cl = Math.PI + 0.22;
  const alma = deCanto(new THREE.RingGeometry(R - 0.22, R, 40, 1, c0, cl)), ala = new THREE.CylinderGeometry(R - 0.22, R - 0.22, 0.12, 40, 1, true, c0, cl); ala.rotateZ(Math.PI / 2);
  const remG = new THREE.SphereGeometry(0.022, 6, 4), o = new THREE.Object3D(), rems = [];
  const instancias = (geo, mat, posiciones) => { const im = new THREE.InstancedMesh(geo, mat, posiciones.length); posiciones.forEach(([x, y, z], n) => { o.position.set(x, y, z); o.updateMatrix(); im.setMatrixAt(n, o.matrix); }); grupo.add(im); return im; };
  instancias(alma, M(0x9a2c22, { roughness: 0.4, metalness: 0.45, side: THREE.DoubleSide }), xsC.map((x) => [x, CY, 0]));
  instancias(ala, M(0x9a2c22, { roughness: 0.4, metalness: 0.45, side: THREE.DoubleSide }), xsC.map((x) => [x, CY, 0]));
  for (const x of xsC) for (let n = 0; n <= 12; n++) { const a = 0.1 + n * (Math.PI - 0.2) / 12; rems.push([x + 0.065, CY + Math.sin(a) * (R - 0.11), Math.cos(a) * (R - 0.11)]); }

  // ---------- mamparos redondos: el de proa y el de popa, ciegos; los de las puertas, con su hueco, marco y hoja
  const PU = { w: 1.2, h: 1.9, rr: 0.18 };       // el mismo hueco que antes (z de −0,6 a 0,6, 1,9 de alto)
  const disco = (x, hueco, y1 = R + CY) => { const g = deCanto(new THREE.ExtrudeGeometry(formaMamparo(-0.02, y1, hueco), { depth: 0.1, bevelEnabled: false, curveSegments: 40 })); return pon(g, verde, x + 0.05, 0, 0); };
  disco(0); disco(LARGO + 0.1);
  for (const x of MAMPAROS) {
    disco(x, PU, x === TX1 ? YT - 0.02 : R + CY);   // el de popa del timón no se mete en la torreta
    // marco (brazola) rojo alrededor del hueco, por las dos caras, y una corona de remaches de latón
    const marco = caminoPuerta(PU.w + 0.24, PU.h + 0.12, PU.rr + 0.12, false); marco.holes.push(caminoPuerta(PU.w, PU.h, PU.rr, true));
    pon(deCanto(new THREE.ExtrudeGeometry(marco, { depth: 0.24, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 10 })), rojo, x + 0.12, 0, 0);
    for (let n = 0; n < 7; n++) { const a = n * Math.PI / 6; for (const lado of [-1, 1]) rems.push([x + lado * 0.135, PU.h - PU.rr + 0.06 + Math.sin(a) * 0.05 + (Math.sin(a)) * 0.0, Math.cos(a) * (PU.w / 2 + 0.06)]); }
    for (const lado of [-1, 1]) for (const y of [0.35, 0.85, 1.35]) rems.push([x + lado * 0.135, y, lado * 0 + (PU.w / 2 + 0.06)], [x + lado * 0.135, y, -(PU.w / 2 + 0.06)]);
    // la hoja, abierta contra el mamparo por el lado de proa, como estaba la de antes
    const hj = hoja(PU, { esmalte, laton, hierro }); hj.position.set(x - 0.17, 0, PU.w / 2 + 0.08); hj.rotation.y = -Math.PI / 2; grupo.add(hj);
  }
  instancias(remG, laton, rems);

  // ---------- el forro de las salas de arriba (donde estaba la pared), con su hueco para el ojo de buey
  const ojos = [];
  for (const s of SALAS) {
    const t = texForro(s.forro); const mat = M(0xffffff, { map: t, roughness: 0.6, metalness: 0.25 });
    const panel = (x0, x1, y0, y1, lado) => { if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return; const m = mat.clone(); m.map = t.clone(); m.map.needsUpdate = true; m.map.repeat.set((x1 - x0) / 0.9, (y1 - y0) / 1.05); caja(x1 - x0, y1 - y0, 0.06, m, (x0 + x1) / 2, (y0 + y1) / 2, lado * (ZF + 0.03)); };
    const ojo = s.ojo;   // { x, lado, y } lo decide escena.js mirando dónde hay pared libre
    for (const lado of [-1, 1]) {
      const x0 = s.x0 + (s.x0 ? 0.05 : 0), x1 = s.x1 - (s.x1 < LARGO ? 0.05 : 0);
      if (ojo && ojo.lado === lado) {
        const a = ojo.x - 0.38, b = ojo.x + 0.38;
        panel(x0, a, 0, HF, lado); panel(b, x1, 0, HF, lado); panel(a, b, 0, ojo.y - 0.38, lado); panel(a, b, ojo.y + 0.38, HF, lado);
      } else panel(x0, x1, 0, HF, lado);
      // remate del forro: un listón de latón arriba y un zócalo oscuro abajo
      caja(x1 - x0, 0.05, 0.12, laton, (x0 + x1) / 2, HF + 0.025, lado * (ZF + 0.04));
      caja(x1 - x0, 0.14, 0.03, hierro, (x0 + x1) / 2, 0.07, lado * (ZF - 0.012));
    }
    if (ojo) ojos.push({ ...ojo, sala: s });
  }
  const mar = new THREE.MeshBasicMaterial({ map: texMar(), color: luz('dentro')?.ojo ?? 0xffffff }), tNieve = texNieve();
  tNieve.repeat.set(1.4, 1.4);
  const nieve = new THREE.MeshBasicMaterial({ map: tNieve, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const mueveNieve = () => { const t = performance.now() / 1000; tNieve.offset.set(Math.sin(t * 0.13) * 0.03, -t * 0.018); };
  for (const { x, lado, y, sala } of ojos) {
    const g = new THREE.Group(); g.position.set(x, y, lado * ZF); g.rotation.y = lado > 0 ? Math.PI : 0; grupo.add(g);   // local z: hacia dentro de la sala
    const fondo = 0.34;                                                        // el grueso del forro y el casco
    // marco cuadrado del forro con hueco redondo
    const pl = new THREE.Shape(); pl.moveTo(-0.38, -0.38); pl.lineTo(0.38, -0.38); pl.lineTo(0.38, 0.38); pl.lineTo(-0.38, 0.38); pl.lineTo(-0.38, -0.38);
    const ag = new THREE.Path(); ag.absarc(0, 0, 0.29, 0, Math.PI * 2, true); pl.holes.push(ag);
    pon(new THREE.ShapeGeometry(pl, 24), M(0x2a1a14, { roughness: 0.6, metalness: 0.4 }), 0, 0, 0.005, g);
    const tun = new THREE.CylinderGeometry(0.29, 0.29, fondo, 28, 1, true); tun.rotateX(Math.PI / 2); pon(tun, M(0x9a2c22, { roughness: 0.4, metalness: 0.4, side: THREE.BackSide }), 0, 0, -fondo / 2, g);
    const aro = new THREE.TorusGeometry(0.31, 0.04, 8, 32); pon(aro, laton, 0, 0, 0.02, g); pon(new THREE.TorusGeometry(0.25, 0.03, 8, 28), laton, 0, 0, -fondo + 0.05, g);
    for (let n = 0; n < 10; n++) pon(remG, laton, Math.cos(n * Math.PI / 5) * 0.31, Math.sin(n * Math.PI / 5) * 0.31, 0.06, g);
    pon(new THREE.BoxGeometry(0.05, 0.15, 0.06), laton, 0.36, 0, 0.04, g);   // la palometa del cierre
    pon(new THREE.CircleGeometry(0.29, 28), mar, 0, 0, -fondo + 0.02, g);
    pon(new THREE.CircleGeometry(0.29, 28), nieve, 0, 0, -fondo + 0.03, g).onBeforeRender = mueveNieve;
    g.userData.cristal = mar;
  }

  // ---------- colgar de la bóveda lo que antes colgaba del techo plano (tubos, lámparas, carteles)
  const varillas = [], vistas = new Set();
  for (const [x, y, z] of conColgar) {
    const top = techoEn(x, z) - 0.02; if (top - y < 0.04) continue;
    const k = `${Math.round(x / 0.6)}:${Math.round(z / 0.3)}`; if (vistas.has(k)) continue; vistas.add(k);
    varillas.push([x, (y + top) / 2, z, top - y]);
  }
  if (varillas.length) { const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 6), hierro, varillas.length);
    varillas.forEach(([x, y, z, h], n) => { o.position.set(x, y, z); o.scale.set(1, h, 1); o.updateMatrix(); im.setMatrixAt(n, o.matrix); }); o.scale.set(1, 1, 1); grupo.add(im); }

  // nada del casco se apunta
  grupo.traverse((m) => { if (m.isMesh) m.raycast = () => {}; });
  return { grupo, ojos };
}

// hoja de puerta estanca: esmalte con volante de latón, cierres y mirilla; origen en la bisagra, abre hacia +x local
function hoja({ w, h, rr }, { esmalte, laton, hierro }) {
  const g = new THREE.Group(), pon = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const geo = new THREE.ExtrudeGeometry(caminoPuerta(w + 0.08, h + 0.05, rr + 0.04, false), { depth: 0.06, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 8 }); geo.translate(w / 2 + 0.04, 0, 0); pon(geo, esmalte, 0, 0, 0);
  const v = new THREE.Group(); v.position.set(w / 2, h * 0.52, 0.14); g.add(v);
  v.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 8, 24), laton)); for (let n = 0; n < 5; n++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 6), laton); s.geometry.translate(0, 0.1, 0); s.rotation.z = n * Math.PI * 2 / 5; v.add(s); }
  pon(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 8), laton, w / 2, h * 0.52, 0.08).rotation.x = Math.PI / 2;
  for (const [x, y] of [[0.12, 0.3], [0.12, h - 0.5], [w - 0.02, 0.3], [w - 0.02, h - 0.5]]) pon(new THREE.BoxGeometry(0.05, 0.16, 0.05), hierro, x, y, 0.09).rotation.z = 0.5;
  pon(new THREE.TorusGeometry(0.1, 0.022, 6, 20), laton, w / 2, h * 0.8, 0.085); pon(new THREE.CircleGeometry(0.09, 18), new THREE.MeshBasicMaterial({ color: 0x154060 }), w / 2, h * 0.8, 0.088);
  for (const y of [0.35, h - 0.45]) pon(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), hierro, 0, y, 0.03);
  return g;
}
