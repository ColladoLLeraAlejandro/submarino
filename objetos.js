// Submarino · objetos (10-12, tarde). Alejandro: «sigue habiendo modelados cutres… son de objetos en general, revisa todos,
// los útiles y de decoración». Casi todo lo que no era un puesto eran cajas y cilindros lisos. Aquí se les da cuerpo.
// vestir(malla, tipo): la malla de siempre se queda donde está (es la que se pulsa y la que se enciende o se esconde),
// pero deja de pintarse y lleva colgadas las piezas nuevas, a su medida. Así no cambia ningún sitio donde se pulsa.
// Solo con lo nuevo (TENSION); con ?tension=0 no hace nada.
import * as THREE from 'three';
import { TENSION } from './tension.js';

const OCULTO = new THREE.MeshBasicMaterial({ visible: false });
const S = (color, roughness = 0.6, metalness = 0.3, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
let MM = null;
const mm = () => MM || (MM = {
  acero: S(0x8a9290, 0.35, 0.85), hierro: S(0x23282a, 0.55, 0.6), laton: S(0x9a7436, 0.38, 0.8), cobre: S(0xb06a34, 0.4, 0.75),
  goma: S(0x0c0d0d, 0.95, 0), madera: S(0x5a4630, 0.85, 0.05), tabla: S(0x7a6243, 0.85, 0.05), lona: S(0x6f6548, 0.95, 0),
  rojo: S(0xa5352b, 0.5, 0.2), amarillo: S(0xc9a02c, 0.55, 0.2), pintado: S(0x3d4d45, 0.6, 0.45), verde: S(0x4f6a4a, 0.6, 0.3),
  baquelita: S(0x1a1512, 0.4, 0.2), crema: S(0xb9ad8c, 0.7, 0.1), plomo: S(0x4a4d52, 0.7, 0.5), cable: S(0xb89a50, 0.8, 0.2),
  vidrio: S(0xc9d6cf, 0.1, 0.1, { transparent: true, opacity: 0.32 }), cristal: S(0x0e2226, 0.15, 0.9), tela: S(0x6b5a3c, 1, 0),
  filamento: new THREE.MeshBasicMaterial({ color: 0xd8902a }), dial: new THREE.MeshBasicMaterial({ color: 0x8a6a2a }),
});
const kit = (padre0) => {
  const pon = (geo, mat, x = 0, y = 0, z = 0, padre = padre0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.raycast = () => {}; padre.add(m); return m; };
  return {
    pon,
    caja: (w, h, d, mat, x, y, z, padre) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, padre),
    cil: (r, h, mat, x, y, z, seg = 14, r2 = r, padre) => pon(new THREE.CylinderGeometry(r2, r, h, seg), mat, x, y, z, padre),   // r abajo, r2 arriba
    esf: (r, mat, x, y, z, padre) => pon(new THREE.SphereGeometry(r, 14, 10), mat, x, y, z, padre),
    toro: (R, r, mat, x, y, z, padre) => pon(new THREE.TorusGeometry(R, r, 8, 20), mat, x, y, z, padre),
    cap: (r, l, mat, x, y, z, padre) => pon(new THREE.CapsuleGeometry(r, l, 4, 10), mat, x, y, z, padre),
  };
};
// caja de tablas: cuerpo, listones en las doce aristas y una cruz en las dos caras largas
function cajon(k, w, h, d, M) {
  const t = Math.min(0.035, Math.min(w, h, d) * 0.12);
  k.caja(w - t, h - t, d - t, M.madera, 0, 0, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.caja(t, h, t, M.tabla, sx * (w - t) / 2, 0, sz * (d - t) / 2);
  for (const sy of [-1, 1]) { for (const sz of [-1, 1]) k.caja(w, t, t, M.tabla, 0, sy * (h - t) / 2, sz * (d - t) / 2); for (const sx of [-1, 1]) k.caja(t, t, d, M.tabla, sx * (w - t) / 2, sy * (h - t) / 2, 0); }
  for (const sz of [-1, 1]) { const l = Math.hypot(w - 2 * t, h - 2 * t), b = k.caja(l, t * 0.9, t * 0.5, M.tabla, 0, 0, sz * (d / 2 - t * 0.2)); b.rotation.z = Math.atan2(h - 2 * t, w - 2 * t) * sz; }
  if (h > 0.12) for (let n = 1; n < Math.round(h / 0.14); n++) for (const sz of [-1, 1]) k.caja(w - 2 * t, 0.006, 0.004, M.hierro, 0, -h / 2 + n * (h / Math.round(h / 0.14)), sz * (d - t) / 2);
}
const PIEZAS = {
  fusible(k, p, M) { const r = p.radiusTop, h = p.height; k.cil(r * 0.78, h * 0.7, M.vidrio, 0, 0, 0, 10); k.cil(r * 0.12, h * 0.66, M.filamento, 0, 0, 0, 5);
    for (const s of [-1, 1]) { k.cil(r, h * 0.17, M.laton, 0, s * h * 0.415, 0, 12); k.cil(r * 0.45, h * 0.05, M.acero, 0, s * h * 0.52, 0, 8); } },
  bengala(k, p, M) { const r = p.radiusTop, h = p.height; k.cil(r, h * 0.8, M.rojo, 0, -h * 0.02, 0, 12); k.cil(r * 1.12, h * 0.1, M.amarillo, 0, h * 0.44, 0, 12); k.cil(r * 1.16, h * 0.06, M.hierro, 0, -h * 0.45, 0, 12);
    for (const y of [-0.2, 0.18]) k.cil(r * 1.04, h * 0.025, M.crema, 0, y * h, 0, 12); const a = k.toro(r * 0.7, r * 0.14, M.acero, 0, h * 0.52, 0); a.rotation.y = 0.6; },
  senuelo(k, p, M) { const r = p.radiusTop, h = p.height; k.cil(r, h * 0.6, M.pintado, 0, 0, 0, 16); k.cil(r * 1.03, h * 0.1, M.amarillo, 0, h * 0.12, 0, 16); k.cil(r * 1.03, h * 0.03, M.hierro, 0, -h * 0.2, 0, 16);
    const nariz = k.pon(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.pintado, 0, h * 0.3, 0); nariz.scale.y = 0.75; k.cil(r * 0.2, h * 0.06, M.laton, 0, h * 0.3 + r * 0.74, 0, 8);
    k.cil(r * 0.45, h * 0.2, M.hierro, 0, -h * 0.4, 0, 12, r); for (let n = 0; n < 4; n++) { const a = k.caja(r * 0.9, h * 0.18, 0.006, M.hierro, 0, -h * 0.41, 0); a.rotation.y = n * Math.PI / 4; } },
  cajon(k, p, M) { cajon(k, p.width, p.height, p.depth, M); },
  cajaSenuelos(k, p, M) { cajon(k, p.width, p.height, p.depth, M); for (const s of [-1, 1]) { const a = k.toro(0.07, 0.012, M.cable, s * (p.width / 2 + 0.005), 0.05, 0); a.rotation.y = Math.PI / 2; a.scale.y = 0.7; }
    for (const x of [-0.12, 0.12]) k.toro(0.085, 0.012, M.hierro, x, p.height / 2 + 0.004, -0.1).rotation.x = Math.PI / 2; },
  // armario con puerta de cuarterón, para lo que hace de mesilla en el camarote
  mueble(k, p, M, f = 1) { const w = p.width, h = p.height, d = p.depth; k.caja(w, h, d, M.madera, 0, 0, 0); k.caja(w + 0.04, 0.03, d + 0.04, M.tabla, 0, h / 2 + 0.005, 0); k.caja(w + 0.02, 0.06, d + 0.02, M.tabla, 0, -h / 2 + 0.03, 0);
    for (const s of [-1, 1]) { k.caja(w * 0.42, h * 0.72, 0.012, M.tabla, s * w * 0.235, -0.01, f * (d / 2 + 0.004)); k.caja(w * 0.3, h * 0.56, 0.014, M.madera, s * w * 0.235, -0.01, f * (d / 2 + 0.008)); k.esf(0.016, M.laton, s * 0.045, 0, f * (d / 2 + 0.022)); } },
  cuadro(k, p, M) { const w = p.width, h = p.height, d = p.depth; k.caja(w, h, d * 0.5, M.pintado, 0, 0, -d * 0.25);
    for (const s of [-1, 1]) { k.caja(w + 0.04, 0.035, d + 0.05, M.hierro, 0, s * (h / 2 + 0.005), 0.015); k.caja(0.035, h + 0.04, d + 0.05, M.hierro, s * (w / 2 + 0.005), 0, 0.015); }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) k.esf(0.012, M.acero, sx * (w / 2 + 0.005), sy * (h / 2 + 0.005), d / 2 + 0.04);
    const puerta = k.caja(w * 0.5, h, 0.012, M.pintado, -w / 2 - 0.03 - w * 0.25, 0, 0.045); puerta.rotation.y = -0.1; k.caja(0.05, 0.03, 0.02, M.laton, 0.18, 0, 0.012, puerta);   // la tapa, abierta a un lado
    for (const s of [-0.5, 0.5]) k.cil(0.012, 0.07, M.acero, -w / 2 - 0.02, s * h * 0.6, d / 2 + 0.03, 8);
    for (const x of [-0.3, 0.1, 0.34]) { k.cil(0.022, 0.5, M.hierro, x * w, h / 2 + 0.25, -0.005, 8); k.cil(0.032, 0.04, M.laton, x * w, h / 2 + 0.03, -0.005, 8); }   // los cables suben por tubo
    k.caja(w * 0.9, 0.02, 0.012, M.cobre, 0, h * 0.34, d * 0.02); k.caja(w * 0.9, 0.02, 0.012, M.cobre, 0, -h * 0.4, d * 0.02); },
  zocalo(k, p, M) { const w = p.width, h = p.height, d = p.depth; k.caja(w * 0.86, h * 0.94, d * 0.6, M.crema, 0, 0, -d * 0.2);
    for (const s of [-1, 1]) { k.caja(w * 0.5, h * 0.12, d * 1.3, M.laton, 0, s * h * 0.1 + 0.02, d * 0.2); k.cil(0.012, 0.012, M.acero, 0, s * h * 0.42, d * 0.12, 6).rotation.x = Math.PI / 2; } },
  poste(k, p, M) { const w = p.width, h = p.height; k.caja(w * 1.7, 0.04, w * 1.7, M.hierro, 0, -h / 2 + 0.02, 0); k.caja(w * 0.8, h - 0.08, w * 0.8, M.pintado, 0, -0.02, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.cil(0.014, 0.02, M.acero, sx * w * 0.68, -h / 2 + 0.045, sz * w * 0.68, 6);
    for (const s of [-1, 1]) k.caja(w * 0.2, 0.1, w * 1.1, M.laton, s * w * 0.42, h / 2 + 0.02, 0);
    k.caja(w * 0.95, 0.05, w * 0.95, M.hierro, 0, h / 2 - 0.04, 0); },
  recamara(k, p, M) { const w = p.width; k.cil(w * 0.5, w, M.pintado, 0, 0, 0, 18); for (const s of [-1, 1]) k.cil(w * 0.54, w * 0.08, M.laton, 0, s * w * 0.42, 0, 18);
    const v = k.toro(w * 0.3, 0.014, M.acero, 0, 0, -w * 0.56); for (const a of [0, Math.PI / 2]) k.caja(w * 0.6, 0.014, 0.014, M.acero, 0, 0, -w * 0.56).rotation.z = a; k.cil(0.03, 0.1, M.hierro, 0, 0, -w * 0.5, 8).rotation.x = Math.PI / 2; v.rotation.z = 0.3;
    for (const s of [-1, 1]) k.caja(0.04, w * 0.5, 0.06, M.hierro, s * w * 0.52, 0, 0); },
  tuboLanza(k, p, M) { const r = p.radiusTop, h = p.height; k.cil(r, h, M.acero, 0, 0, 0, 16); for (const y of [-0.46, -0.1, 0.3, 0.47]) k.cil(r * 1.25, h * 0.035, y < -0.4 || y > 0.4 ? M.hierro : M.laton, 0, y * h, 0, 16);
    for (let n = 0; n < 6; n++) k.cil(0.012, 0.03, M.acero, Math.cos(n * 1.047) * r * 1.1, -0.44 * h, Math.sin(n * 1.047) * r * 1.1, 6); },
  tuboSenuelos(k, p, M) { const r = p.radiusTop, h = p.height; k.cil(r, h, M.pintado, 0, 0, 0, 18); for (const s of [-1, 1]) { k.cil(r * 1.3, 0.04, M.hierro, 0, s * (h / 2 - 0.02), 0, 18); for (let n = 0; n < 8; n++) k.cil(0.013, 0.06, M.acero, Math.cos(n * 0.785) * r * 1.14, s * (h / 2 - 0.02), Math.sin(n * 0.785) * r * 1.14, 6); }
    k.cil(r * 1.05, 0.05, M.laton, 0, 0, 0, 18); k.cil(0.02, 0.12, M.acero, r + 0.04, 0.1, 0, 8).rotation.z = Math.PI / 2; k.esf(0.03, M.rojo, r + 0.11, 0.1, 0); },
  trampilla(k, p, M) { const w = p.width, h = p.height, d = p.depth; k.caja(w, h, d, M.hierro, 0, 0, 0);
    for (const s of [-1, 1]) { k.caja(w, h * 1.6, 0.04, M.pintado, 0, h * 0.3, s * (d / 2 - 0.02)); k.caja(0.04, h * 1.6, d, M.pintado, s * (w / 2 - 0.02), h * 0.3, 0); k.cil(0.02, 0.12, M.acero, -w / 2 + 0.02, h, s * d * 0.3, 8).rotation.x = Math.PI / 2; }
    for (let i = 0; i < 4; i++) k.cil(0.085, 0.012, M.goma, 0.12 + (i % 2) * 0.2, h * 0.6, -0.12 + Math.floor(i / 2) * 0.24, 14); },
  carga(k, p, M) { const r = p.radiusTop, h = p.height; k.cil(r, h * 0.7, M.verde, 0, -h * 0.15, 0, 12); const c = k.pon(new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.verde, 0, h * 0.2, 0); c.scale.y = 0.6; k.cil(r * 0.35, h * 0.2, M.laton, 0, h * 0.4, 0, 8); k.cil(r * 1.03, h * 0.08, M.crema, 0, -h * 0.1, 0, 12); },
  cocina(k, p, M, f = 1) { const w = p.width, h = p.height, d = p.depth; k.caja(w, h - 0.06, d, M.crema, 0, -0.03, 0); k.caja(w + 0.03, 0.05, d + 0.03, M.hierro, 0, h / 2 - 0.025, 0);
    for (const s of [-1, 1]) { const a = k.toro(0.1, 0.014, M.hierro, s * w * 0.24, h / 2 + 0.004, 0); a.rotation.x = Math.PI / 2; k.cil(0.05, 0.008, M.baquelita, s * w * 0.24, h / 2 + 0.004, 0, 12); }
    k.caja(w * 0.74, h * 0.46, 0.02, M.hierro, 0, -h * 0.12, f * (d / 2 + 0.006)); k.caja(w * 0.42, h * 0.2, 0.012, M.cristal, 0, -h * 0.08, f * (d / 2 + 0.018)); k.cil(0.012, w * 0.6, M.acero, 0, h * 0.14, f * (d / 2 + 0.04), 8).rotation.z = Math.PI / 2;
    for (let n = 0; n < 4; n++) k.cil(0.022, 0.025, M.baquelita, (n - 1.5) * w * 0.2, h * 0.36, f * (d / 2 + 0.012), 10).rotation.x = Math.PI / 2;
    k.caja(w, 0.3, 0.02, M.pintado, 0, h / 2 + 0.15, -f * (d / 2 - 0.01)); k.cil(0.05, 1.2, M.hierro, w * 0.32, h / 2 + 0.6, -f * (d / 2 - 0.08), 10);
    for (const s of [-1, 1]) k.caja(0.05, 0.05, d * 0.9, M.hierro, s * (w / 2 - 0.05), -h / 2 + 0.025, 0); },
  radio(k, p, M, f = 1) { const w = p.width, h = p.height, d = p.depth; k.caja(w, h, d, M.baquelita, 0, 0, 0); k.caja(w * 0.96, h * 0.9, 0.01, M.madera, 0, 0, f * (d / 2 + 0.002));
    const alt = k.pon(new THREE.CircleGeometry(h * 0.34, 20), M.tela, -w * 0.22, 0, f * (d / 2 + 0.009)); if (f < 0) alt.rotation.y = Math.PI; for (let n = -2; n <= 2; n++) k.caja(0.008, h * 0.6, 0.008, M.laton, -w * 0.22 + n * h * 0.13, 0, f * (d / 2 + 0.014));
    const dl = k.pon(new THREE.PlaneGeometry(w * 0.34, h * 0.22), M.dial, w * 0.22, h * 0.17, f * (d / 2 + 0.009)); if (f < 0) dl.rotation.y = Math.PI; k.caja(0.004, h * 0.2, 0.004, M.rojo, w * 0.27, h * 0.17, f * (d / 2 + 0.012));
    for (const s of [-1, 1]) k.cil(0.028, 0.03, M.crema, w * 0.22 + s * w * 0.1, -h * 0.2, f * (d / 2 + 0.018), 12).rotation.x = Math.PI / 2;
    k.cil(0.004, 0.5, M.acero, w * 0.4, h / 2 + 0.24, -f * d * 0.3, 5).rotation.z = -0.15; for (const s of [-1, 1]) k.caja(0.05, 0.02, 0.05, M.goma, s * w * 0.38, -h / 2 - 0.008, 0); },
  gramofono(k, p, M) { const w = p.width, h = p.height, d = p.depth; k.caja(w, h * 0.8, d, M.madera, 0, -h * 0.1, 0); k.caja(w + 0.03, h * 0.12, d + 0.03, M.tabla, 0, h * 0.34, 0); k.caja(w + 0.03, h * 0.1, d + 0.03, M.tabla, 0, -h * 0.45, 0);
    k.cil(w * 0.36, 0.014, M.baquelita, -0.02, h * 0.42, 0, 24); k.cil(w * 0.12, 0.016, M.rojo, -0.02, h * 0.425, 0, 16); k.cil(0.01, 0.03, M.acero, -0.02, h * 0.44, 0, 6);
    const b = k.cil(0.008, w * 0.42, M.laton, w * 0.2, h * 0.47, d * 0.12, 6); b.rotation.set(Math.PI / 2, 0, 0.9); k.cil(0.018, 0.06, M.laton, w * 0.36, h * 0.45, d * 0.3, 8);
    const m = k.cil(0.008, 0.14, M.acero, w / 2 + 0.07, -h * 0.05, 0, 6); m.rotation.z = Math.PI / 2; k.cil(0.014, 0.06, M.baquelita, w / 2 + 0.14, -h * 0.05 - 0.03, 0, 8); },
  banco(k, p, M, f = 1) { const w = p.width, h = p.height, d = p.depth; k.caja(w + 0.06, 0.07, d + 0.04, M.tabla, 0, h / 2 - 0.035, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.caja(0.07, h - 0.07, 0.07, M.madera, sx * (w / 2 - 0.06), -0.035, sz * (d / 2 - 0.06));
    k.caja(w - 0.1, 0.03, d - 0.1, M.madera, 0, -h * 0.28, 0); for (const s of [-1, 1]) k.caja(0.04, 0.05, d - 0.1, M.madera, s * (w / 2 - 0.06), -h * 0.1, 0);
    k.caja(w * 0.45, 0.14, 0.03, M.madera, w * 0.2, h / 2 - 0.15, f * (d / 2 - 0.02)); k.esf(0.018, M.laton, w * 0.2, h / 2 - 0.15, f * (d / 2 + 0.005));
    // tornillo de banco en una punta, y una caja de herramientas abajo
    const x = -w / 2 + 0.16; k.caja(0.12, 0.05, 0.16, M.hierro, x, h / 2 + 0.025, f * (d / 2 - 0.1)); for (const s of [0, 1]) k.caja(0.12, 0.1, 0.025, M.hierro, x, h / 2 + 0.1, f * (d / 2 - 0.16 + s * 0.11)); k.cil(0.008, 0.2, M.acero, x, h / 2 + 0.07, f * (d / 2 + 0.03), 6).rotation.z = Math.PI / 2 - 0.3; k.cil(0.012, 0.14, M.acero, x, h / 2 + 0.07, f * (d / 2 - 0.02), 6).rotation.x = Math.PI / 2;
    k.caja(0.34, 0.14, 0.18, M.rojo, -w * 0.15, -h * 0.28 + 0.085, 0); k.caja(0.36, 0.02, 0.2, M.hierro, -w * 0.15, -h * 0.28 + 0.165, 0); k.toro(0.05, 0.008, M.acero, -w * 0.15, -h * 0.28 + 0.18, 0).scale.y = 0.6; },
  palanqueta(k, p, M) { const w = p.width; const b = k.cil(0.014, w, M.hierro, 0, 0.03, 0, 8); b.rotation.z = Math.PI / 2; const u = k.cil(0.014, 0.09, M.hierro, w / 2 + 0.02, 0.055, 0, 8); u.rotation.z = 0.6; const c = k.caja(0.07, 0.01, 0.03, M.hierro, -w / 2 - 0.03, 0.03, 0); c.rotation.z = 0.25;
    for (const s of [-1, 1]) { k.caja(0.03, 0.07, 0.1, M.pintado, s * w * 0.3, 0, 0); k.caja(0.03, 0.03, 0.03, M.pintado, s * w * 0.3, 0.045, 0.05); } },
  cubo(k, p, M) { const r = p.radiusTop, h = p.height; k.cil(r * 0.8, h, M.acero, 0, 0, 0, 18, r); k.toro(r, 0.01, M.hierro, 0, h / 2, 0).rotation.x = Math.PI / 2; const a = k.pon(new THREE.TorusGeometry(r, 0.008, 6, 18, Math.PI), M.hierro, 0, h / 2, 0); a.rotation.z = 0; a.rotation.x = 0.5; k.cil(r * 0.78, 0.01, M.goma, 0, h / 2 - 0.03, 0, 18); },
};

export function vestir(m, tipo, f) {
  if (!TENSION || !m || !PIEZAS[tipo]) return m;
  PIEZAS[tipo](kit(m), m.geometry.parameters, mm(), f);
  m.material = OCULTO;
  return m;
}
// esconde las piezas viejas de un grupo (las que no se animan) para colgarle el modelo nuevo
export function tapar(...mallas) { if (TENSION) for (const m of mallas) if (m?.isMesh) m.material = OCULTO; }

// ---------- modelos enteros ----------
// Traje de buzo de escafandra, colgado: mira a −z (hacia la sala). Origen en el suelo.
export function trajeBuzo() {
  const g = new THREE.Group(), k = kit(g), M = mm();
  const torso = k.cap(0.19, 0.36, M.lona, 0, 1.05, 0); torso.scale.z = 0.72;
  for (const s of [-1, 1]) {
    const pr = k.cap(0.085, 0.5, M.lona, s * 0.1, 0.46, 0); pr.scale.z = 0.9;
    k.caja(0.15, 0.1, 0.27, M.plomo, s * 0.1, 0.06, -0.03); k.caja(0.16, 0.025, 0.29, M.hierro, s * 0.1, 0.012, -0.03); k.caja(0.15, 0.02, 0.04, M.laton, s * 0.1, 0.1, -0.1);   // botas de plomo
    const br = k.cap(0.065, 0.46, M.lona, s * 0.27, 1.0, 0); br.rotation.z = s * 0.13; k.cil(0.07, 0.04, M.laton, s * 0.3, 0.74, 0, 12).rotation.z = s * 0.13; k.esf(0.07, M.goma, s * 0.31, 0.66, 0).scale.set(0.8, 1.2, 0.6);
    k.toro(0.065, 0.016, M.laton, s * 0.205, 1.6, 0).rotation.y = Math.PI / 2; k.pon(new THREE.CircleGeometry(0.058, 14), M.cristal, s * 0.21, 1.6, 0).rotation.y = s * Math.PI / 2;   // ventanillas de los lados
  }
  k.caja(0.42, 0.07, 0.26, M.goma, 0, 0.84, 0); for (const s of [-1, 0, 1]) k.caja(0.09, 0.1, 0.05, M.plomo, s * 0.13, 0.84, -0.15);                                                // cinturón de plomos
  k.caja(0.2, 0.16, 0.05, M.plomo, 0, 1.12, -0.16); k.cil(0.004, 0.3, M.cable, -0.08, 1.26, -0.15, 4); k.cil(0.004, 0.3, M.cable, 0.08, 1.26, -0.15, 4);                         // peso del pecho
  k.cil(0.27, 0.1, M.cobre, 0, 1.36, 0, 20, 0.2).scale.z = 0.8; for (let n = 0; n < 12; n++) k.esf(0.013, M.laton, Math.cos(n * 0.5236) * 0.24, 1.335, Math.sin(n * 0.5236) * 0.19);   // peto con sus tuercas
  k.cil(0.15, 0.06, M.laton, 0, 1.43, 0, 18); k.esf(0.21, M.cobre, 0, 1.6, 0);
  k.toro(0.095, 0.022, M.laton, 0, 1.6, -0.19); k.pon(new THREE.CircleGeometry(0.088, 18), M.cristal, 0, 1.6, -0.195).rotation.y = Math.PI;
  for (const a of [0, Math.PI / 2]) k.caja(0.18, 0.008, 0.008, M.laton, 0, 1.6, -0.205).rotation.z = a;                                                                              // reja del visor
  k.cil(0.03, 0.05, M.laton, 0, 1.82, 0, 10); k.cil(0.035, 0.05, M.laton, 0.1, 1.72, 0.14, 10).rotation.set(0.9, 0, -0.5);
  const curva = new THREE.CatmullRomCurve3([new THREE.Vector3(0.1, 1.74, 0.17), new THREE.Vector3(0.2, 1.9, 0.24), new THREE.Vector3(0.1, 1.86, 0.28), new THREE.Vector3(-0.2, 1.4, 0.28), new THREE.Vector3(-0.28, 0.9, 0.26), new THREE.Vector3(-0.2, 0.5, 0.27)]);
  k.pon(new THREE.TubeGeometry(curva, 28, 0.018, 7), M.goma);                                                                                                                       // la manguera del aire, colgando por detrás
  k.cil(0.012, 0.12, M.hierro, 0, 1.9, 0, 6); k.toro(0.03, 0.008, M.hierro, 0, 1.96, 0);
  return g;
}
// Soldador: botella pequeña tumbada, manguera y soplete. Ocupa lo que el de antes (unos 40 cm).
export function soldadorNuevo() {
  const g = new THREE.Group(), k = kit(g), M = mm();
  const bot = k.cil(0.05, 0.2, M.verde, -0.06, -0.01, 0, 14); bot.rotation.z = Math.PI / 2; const culo = k.esf(0.05, M.verde, -0.16, -0.01, 0); culo.scale.x = 0.6; k.cil(0.02, 0.04, M.laton, 0.055, -0.01, 0, 8).rotation.z = Math.PI / 2;
  k.cil(0.016, 0.03, M.rojo, 0.06, 0.02, 0, 8); k.cil(0.022, 0.012, M.acero, 0.06, 0.04, 0, 10);
  for (const s of [-1, 1]) k.caja(0.02, 0.02, 0.12, M.hierro, -0.06 + s * 0.07, -0.065, 0);
  const cu = new THREE.CatmullRomCurve3([new THREE.Vector3(0.075, -0.01, 0), new THREE.Vector3(0.12, -0.05, 0.04), new THREE.Vector3(0.06, -0.06, 0.09), new THREE.Vector3(-0.02, -0.03, 0.1), new THREE.Vector3(-0.04, 0.03, 0.09)]);
  k.pon(new THREE.TubeGeometry(cu, 20, 0.008, 6), M.goma);
  const e = k.cil(0.017, 0.14, M.baquelita, 0.03, 0.045, 0.09, 10); e.rotation.z = Math.PI / 2 - 0.15; k.caja(0.05, 0.012, 0.012, M.rojo, 0.04, 0.025, 0.09).rotation.z = -0.3;
  const c = k.cil(0.007, 0.16, M.cobre, 0.17, 0.068, 0.09, 6); c.rotation.z = Math.PI / 2 - 0.15; const b = k.cil(0.006, 0.05, M.cobre, 0.265, 0.07, 0.09, 6, 0.012); b.rotation.z = Math.PI / 2 + 0.5;
  return g;
}
// Carrete del cable: lo que gira (tambor, cable y manivela) se cuelga de las piezas de antes; el caballete, del grupo.
export function vestirCarrete(car, tambor, vuelta, mani) {
  if (!TENSION) return;
  const M = mm(); tapar(tambor, vuelta, mani);
  const kt = kit(tambor); kt.cil(0.11, 0.4, M.hierro, 0, 0, 0, 14); kt.cil(0.23, 0.34, M.cable, 0, 0, 0, 20);
  for (let n = 0; n < 9; n++) kt.pon(new THREE.TorusGeometry(0.232, 0.012, 5, 20), M.cable, 0, -0.15 + n * 0.0375, 0).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { kt.cil(0.33, 0.02, M.pintado, 0, s * 0.19, 0, 22); kt.pon(new THREE.TorusGeometry(0.33, 0.012, 6, 22), M.hierro, 0, s * 0.19, 0).rotation.x = Math.PI / 2; for (let n = 0; n < 5; n++) kt.cil(0.035, 0.022, M.goma, Math.cos(n * 1.2566) * 0.19, s * 0.19, Math.sin(n * 1.2566) * 0.19, 10); }
  const km = kit(mani); km.caja(0.03, 0.3, 0.014, M.acero, 0, -0.02, -0.01); km.cil(0.02, 0.1, M.baquelita, 0, 0.13, -0.06, 10).rotation.x = Math.PI / 2; km.cil(0.03, 0.05, M.hierro, 0, -0.15, 0, 10).rotation.x = Math.PI / 2;
  const kc = kit(car);
  for (const s of [-1, 1]) { for (const a of [-1, 1]) { const p = kc.caja(0.04, 0.72, 0.03, M.pintado, a * 0.15, -0.25, s * 0.23); p.rotation.z = -a * 0.4; } kc.caja(0.5, 0.04, 0.05, M.hierro, 0, -0.54, s * 0.23); kc.cil(0.05, 0.04, M.laton, 0, 0, s * 0.23, 12).rotation.x = Math.PI / 2; }
  kc.caja(0.06, 0.04, 0.5, M.hierro, -0.22, -0.54, 0); kc.caja(0.06, 0.04, 0.5, M.hierro, 0.22, -0.54, 0);
}
// Extintor: lo que le faltaba al de arte.js (manguera, manómetro y fleje). Origen en la base, como el de antes.
export function rematarExtintor(g) {
  if (!TENSION) return;
  const k = kit(g), M = mm();
  const cu = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.03, 0.37, 0), new THREE.Vector3(-0.11, 0.34, 0.03), new THREE.Vector3(-0.115, 0.2, 0.04), new THREE.Vector3(-0.1, 0.08, 0.03)]);
  k.pon(new THREE.TubeGeometry(cu, 16, 0.012, 6), M.goma); k.cil(0.018, 0.05, M.hierro, -0.1, 0.06, 0.03, 8, 0.012);
  k.cil(0.022, 0.012, M.crema, 0.035, 0.345, 0.03, 12).rotation.x = Math.PI / 2; k.toro(0.022, 0.004, M.laton, 0.035, 0.345, 0.037);
  for (const y of [0.05, 0.24]) k.cil(0.088, 0.016, M.hierro, 0, y, 0, 18); k.cil(0.09, 0.012, M.hierro, 0, 0.006, 0, 18);
  const a = k.toro(0.012, 0.003, M.acero, 0.1, 0.4, 0); a.rotation.y = Math.PI / 2;
}
