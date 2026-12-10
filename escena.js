// Submarino: el interior en 3D, en dos alturas (tanda 2). SONAR, TIMÓN y MÁQUINAS llevan el arte (arte.js);
// lo nuevo (CAMAROTE, TORRETA, BODEGA, SENTINA, ESCLUSA, escalas y bultos) va en gris con placa y nota.
// Ejes: x a lo largo (0 proa, 22 popa), y arriba (suelo de arriba en 0, de abajo en −2,1, torreta en 2,5), z de lado (− babor).
import * as THREE from 'three';
import { CONSOLAS, ESTANTES } from './logica.js';
import { LARGO, SUELO_Y, ALTO_N, PASOS, ZONAS, zonaDe, posturaEn, OJO, nivelAgua, bajoAgua } from './barco.js';
import { montarTrucos } from './trucos.js';
import { montarTuberias } from './tuberias.js';
import { montarEsclusa } from './esclusa.js';
import { montarExterior } from './exterior.js';
import { materialesCasco, salaSonar, salaTimon, salaMaquinas, placa, placaLaton, nota, estante, puertaEstanca, averiaVista, herramienta } from './arte.js';
import { tripulante } from './tripulantes.js';
import { luz, conMiedo, apagar, parpadeo, esCartel, pintarCarteles, relojMiedo, CARTELES_NUEVOS, callarCarteles } from './miedo.js';
import { montarAmbiente } from './ambiente.js';
import { TENSION, montarTension } from './tension.js';
import { vestir } from './objetos.js';
const LZ = luz('dentro');   // luces de la variante de miedo (null: como estaba)
import { montarCasco, SALAS, techoEn } from './casco.js';
import { COLORES, gestoDe, suavizar, TIEMPOS } from './gente.js';

const ALTO = 2.4, ANCHO = 3, Z = ANCHO / 2, YB = SUELO_Y[1], YT = SUELO_Y[2];

function rotulo(texto, { fondo = '#222', color = '#fff', ancho = 512, alto = 128, letra = 64 } = {}) {
  const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
  const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, ancho, alto);
  g.fillStyle = color; g.font = `bold ${letra}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(texto, ancho / 2, alto / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function cartel(texto, w, h, opts) {
  return esCartel(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: rotulo(texto, opts), transparent: !!opts?.transparente })), 'cartel');
}
const nivelDeY = (y) => (y < -0.15 ? 1 : y > ALTO + 0.05 ? 2 : 0);

export function crearEscena(contenedor) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  contenedor.appendChild(r.domElement);
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(0x04080b); conMiedo(escena, 'dentro');
  const nieblaSeca = LZ ? new THREE.Fog(LZ.niebla.color, LZ.niebla.cerca, LZ.niebla.lejos) : new THREE.Fog(0x04080b, 4, 16), nieblaAgua = new THREE.Fog(TENSION ? 0x07201c : 0x0d3550, 0.3, TENSION ? 3.8 : 4.5);
  const colSeca = new THREE.Color(nieblaSeca.color), colHumo = new THREE.Color(0x1c1008), lejosSeca = nieblaSeca.far;
  escena.fog = nieblaSeca;
  const cam = new THREE.PerspectiveCamera(72, 1, 0.05, 60);

  const gris = (v, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(v, v, v), roughness: 0.85, metalness: 0.2, ...extra });
  const G = { pared: gris(0.36), suelo: gris(0.3), techo: gris(0.26), viga: gris(0.22), claro: gris(0.55), tubo: gris(0.45, { metalness: 0.5 }), madera: gris(1, { color: 0x6b5a45 }), ambar: gris(1, { color: 0xd89a3a }) };
  const caja = (w, h, d, mat, x, y, z, padre = escena) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); padre.add(m); return m; };
  const cil = (rr, h, mat, x, y, z, padre = escena, seg = 14) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, h, seg), mat); m.position.set(x, y, z); padre.add(m); return m; };
  const pegar = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; escena.add(m); return m; };
  const BAB = 0, EST = Math.PI, A_PROA = Math.PI / 2, A_POPA = -Math.PI / 2; // hacia dónde mira una placa pegada
  // material con la textura repetida a la medida de la pieza
  const conRep = (mat, w, d) => { if (!mat.map) return mat; const m = mat.clone(); m.map = mat.map.clone(); m.map.needsUpdate = true; m.map.repeat.set(w / 0.75, d / 0.75); return m; };
  // losa horizontal de x0 a x1 y de z0 a z1, con la cara de arriba en y, y agujeros {x, z, w, d} (sin solaparse en x)
  function losa(y, grosor, x0, x1, z0, z1, huecos, mat, rep = false) {
    const pieza = (a, b, c, d) => { if (b - a < 0.01 || d - c < 0.01) return; caja(b - a, grosor, d - c, rep ? conRep(mat, b - a, d - c) : mat, (a + b) / 2, y - grosor / 2, (c + d) / 2); };
    const hs = huecos.filter((h) => h.x + h.w / 2 > x0 && h.x - h.w / 2 < x1).sort((a, b) => a.x - b.x);
    let x = x0;
    for (const h of hs) {
      const a = Math.max(x0, h.x - h.w / 2), b = Math.min(x1, h.x + h.w / 2);
      pieza(x, a, z0, z1); pieza(a, b, z0, h.z - h.d / 2); pieza(a, b, h.z + h.d / 2, z1); x = b;
    }
    pieza(x, x1, z0, z1);
  }
  const hueco = (id, w = 0.75, d = 0.7) => { const p = PASOS.find((q) => q.id === id); return { x: p.x, z: p.z, w, d }; };

  // ================= casco =================
  const mats = materialesCasco(LARGO);
  // arriba: suelo con las trampillas y el hueco de la litera; techo con el paso a la torreta
  losa(0, 0.1, 0, LARGO, -Z, Z, [hueco('escala-proa'), hueco('litera', 0.7, 0.6), hueco('escala-popa')], mats.suelo, true);
  // arriba ya no hay paredes ni techo plano: el tubo, el forro, los mamparos redondos y sus puertas los pone casco.js
  // (al final, cuando ya está todo lo demás). Abajo, los costados y los mamparos de los extremos siguen como estaban.
  caja(0.1, -YB, ANCHO, mats.mamparo, -0.05, YB / 2, 0);
  caja(0.1, -YB, ANCHO, mats.mamparo, LARGO + 0.05, YB / 2, 0);
  const PUERTAS = [[6, 'SONAR', 'TIMÓN'], [12, 'TIMÓN', 'CAMAROTE'], [16, 'CAMAROTE', 'MÁQUINAS']];
  for (const [x, proa, popa] of PUERTAS) {
    // cada cara del mamparo dice a qué sala se pasa por esa puerta (encima del marco)
    pegar(placa(`→ ${popa}`, 1.2, 0.22), x - 0.14, 2.2, 0, A_PROA - Math.PI);
    pegar(placa(`→ ${proa}`, 1.2, 0.22), x + 0.14, 2.2, 0, A_PROA);
  }
  // abajo: suelo, costados, falso techo bajo en la bodega, la sentina (un tubo) y mamparos con el agujero de gatear
  losa(YB, 0.1, 0, LARGO, -Z, Z, [], G.suelo);
  caja(LARGO, -YB - 0.1, 0.1, G.pared, LARGO / 2, (YB - 0.1) / 2, -Z - 0.05);
  caja(LARGO, -YB - 0.1, 0.1, G.pared, LARGO / 2, (YB - 0.1) / 2, Z + 0.05);
  losa(-0.55, 0.45, 0, 9, -Z, Z, [hueco('escala-proa')], G.techo);                     // BODEGA: techo bajo (agachado)
  for (let x = 0.7; x < 9; x += 1.3) if (Math.abs(x - 5.2) > 0.6) caja(0.12, 0.14, ANCHO, G.viga, x, -0.62, 0);
  const YS = YB + 0.85;                                                                 // techo de la sentina
  losa(-0.1, -0.1 - YS, 9, 16, -Z, Z, [hueco('litera', 0.7, 0.6)], G.viga);             // relleno macizo encima del tubo
  for (const s of [-1, 1]) caja(7, YS - YB, 0.06, G.pared, 12.5, (YB + YS) / 2, s * 0.45);
  { const t = cil(0.035, 7, G.tubo, 12.5, YS - 0.06, 0.12); t.rotation.z = Math.PI / 2; } // una gris; las de color las pone tuberias.js

  for (const x of [9, 16]) {   // mamparos de abajo: solo un agujero de gatear
    caja(0.15, -YB - 0.1, Z - 0.45, G.pared, x, (YB - 0.1) / 2, -(Z + 0.45) / 2);
    caja(0.15, -YB - 0.1, Z - 0.45, G.pared, x, (YB - 0.1) / 2, (Z + 0.45) / 2);
    caja(0.15, -0.1 - YS, 0.9, G.pared, x, (YS - 0.1) / 2, 0);
    for (const z of [-0.47, 0.47]) caja(0.2, YS - YB, 0.06, G.ambar, x, (YB + YS) / 2, z);
    caja(0.2, 0.06, 1.0, G.ambar, x, YS, 0);
  }
  // torreta: caseta encima del timón
  const TX0 = 9.6, TX1 = 12, TZ = 1.0, TA = ALTO_N[2];
  caja(TX1 - TX0, TA, 0.1, G.pared, (TX0 + TX1) / 2, YT + TA / 2, -TZ - 0.05);
  caja(TX1 - TX0, TA, 0.1, G.pared, (TX0 + TX1) / 2, YT + TA / 2, TZ + 0.05);
  caja(0.1, TA, 2 * TZ, G.pared, TX0 - 0.05, YT + TA / 2, 0); caja(0.1, TA, 2 * TZ, G.pared, TX1 + 0.05, YT + TA / 2, 0);
  caja(TX1 - TX0 + 0.2, 0.1, 2 * TZ + 0.2, G.techo, (TX0 + TX1) / 2, YT + TA + 0.05, 0);
  for (const zz of [-1, 1]) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.13, 18), new THREE.MeshBasicMaterial({ color: 0x0d2a3a })); pegar(o, 10.4, YT + 1.6, zz * (TZ - 0.005), zz < 0 ? BAB : EST); }

  // ================= escalas, trampillas y el hueco de la litera =================
  const inter = [];
  const invisible = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  function zonaN(n, x) { return zonaDe(x, n).id; }
  function escala(p) {
    const arriba = p.de === 2, y0 = arriba ? SUELO_Y[0] : SUELO_Y[1], y1 = arriba ? YT + 0.9 : SUELO_Y[0] + 0.9;
    for (const s of [-1, 1]) caja(0.05, y1 - y0, 0.05, G.ambar, p.x, (y0 + y1) / 2, p.z + s * 0.24);
    for (let y = y0 + 0.28; y < y1 - 0.1; y += 0.3) caja(0.04, 0.035, 0.5, G.claro, p.x, y, p.z);
    // brocal de la trampilla
    const yH = arriba ? YT : 0;
    for (const [dx, dz, w, d] of [[-0.4, 0, 0.06, 0.8], [0.4, 0, 0.06, 0.8], [0, -0.4, 0.8, 0.06], [0, 0.4, 0.8, 0.06]]) caja(w, 0.06, d, G.ambar, p.x + dx, yH + 0.03, p.z + dz);
    const nUp = arriba ? 2 : 0, nDown = arriba ? 0 : 1;
    const zonaUp = p.arriba, zonaDown = p.abajo;
    // se pulsa: arriba, la boca de la trampilla; abajo, la escala
    const boca = caja(0.8, 0.6, 0.8, invisible, p.x, yH + 0.3, p.z);
    boca.userData = { id: `paso:${p.id}:baja`, zona: zonaUp, cerca: p.x, paso: p.id, baja: true, rotulo: arriba ? `${p.nombre}: BAJAR al ${zonaDown} (2 s)` : `${p.nombre}: BAJAR a la ${zonaDown} (2 s)` };
    inter.push(boca);
    const pie = caja(0.3, 1.4, 0.6, invisible, p.x, SUELO_Y[nDown] + 0.8, p.z);
    pie.userData = { id: `paso:${p.id}:sube`, zona: zonaDown, cerca: p.x, paso: p.id, baja: false, rotulo: `${p.nombre}: SUBIR ${arriba ? 'a la' : p.arriba === 'SONAR' ? 'al' : 'a'} ${zonaUp} (2 s)` };
    inter.push(pie);
    // carteles: arriba dice a dónde baja; abajo, a dónde sube
    const cA = placa(arriba ? '↓ TIMÓN' : `↓ ${zonaDown}  (escala)`, 0.9, 0.18), cB = placa(arriba ? '↑ TORRETA  (escala)' : `↑ ${zonaUp}  (escala)`, 0.9, 0.18);
    if (arriba) { pegar(cA, p.x - 0.42, YT + 0.95, p.z, A_PROA - Math.PI); pegar(cB, p.x - 0.3, ALTO - 0.2, p.z, A_PROA - Math.PI); }
    else {
      const lado = p.z > 0 ? 1 : -1;
      pegar(cA, p.x, 1.35, lado * (Z - 0.01), lado > 0 ? EST : BAB);
      pegar(cB, p.x, SUELO_Y[1] + 1.2, lado * (Z - 0.01), lado > 0 ? EST : BAB);
    }
  }
  for (const p of PASOS) if (!p.soloBajar) escala(p);
  { // el hueco de la litera: debajo de la litera de abajo del camarote; solo de bajada
    const p = PASOS.find((q) => q.id === 'litera');
    const boca = caja(0.7, 0.5, 0.6, invisible, p.x, 0.25, p.z);
    boca.userData = { id: 'paso:litera:baja', zona: 'CAMAROTE', cerca: p.x, paso: 'litera', baja: true, rotulo: 'HUECO DE LA LITERA: dejarse caer a la SENTINA (no se puede subir por aquí)' };
    inter.push(boca);
    for (const [dx, dz, w, d] of [[-0.37, 0, 0.05, 0.66], [0.37, 0, 0.05, 0.66], [0, -0.32, 0.78, 0.05]]) caja(w, 0.05, d, G.ambar, p.x + dx, 0.025, p.z + dz);
    const n = nota(['HUECO → SENTINA', 'solo de bajada.', 'Para volver: gatear', 'a BODEGA o ESCLUSA', 'y subir por la escala'], 0.5, 0.42); n.rotation.x = -Math.PI / 2; n.rotation.z = Math.PI / 2; n.position.set(p.x - 0.6, 0.012, p.z + 0.15); escena.add(n);
    const pl = placa('HUECO DE LA LITERA ↓ SENTINA', 1.0, 0.16); pegar(pl, p.x, 1.0, Z - 0.42, EST);
    if (TENSION) pegar(placa('↓ CUADRO DE FUSIBLES', 0.8, 0.14, { color: '#ffc45e' }), p.x, 0.8, Z - 0.42, EST);
    // abajo: aviso de que por aquí no se sube
    const nb = placa('↑ hueco: NO se sube', 0.5, 0.1); pegar(nb, p.x, YS - 0.15, 0.44, EST);
  }

  // ================= zonas nuevas en gris =================
  const bulto = (texto, w, h, d, mat, x, y, z, notaTxt, ladoNota = 1) => {
    const m = caja(w, h, d, mat, x, y + h / 2, z);
    if (CARTELES_NUEVOS) return m;   // estos bultos no sirven para jugar: sin rótulo ni nota
    const pl = placa(texto, Math.max(0.5, w), 0.13); pegar(pl, x, y + h + 0.1, z - ladoNota * (d / 2 - 0.02), ladoNota > 0 ? EST : BAB); pl.position.z = z - ladoNota * d / 2 - 0.005;
    if (notaTxt) { const n = nota(notaTxt, 0.42, 0.2); pegar(n, x, y + h * 0.55, z - ladoNota * d / 2 - 0.01, ladoNota > 0 ? EST : BAB); }
    return m;
  };
  // CAMAROTE (12–16): litera con el hueco, taquilla (trucos.js), cocina con cafetera, radio, gramófono y bote
  {
    for (const y of [0.55, 1.4]) { caja(1.9, 0.12, 0.75, G.madera, 15.0, y, Z - 0.38); }
    caja(1.9, 0.08, 0.65, gris(1, { color: 0x5a6a5e }), 15.0, 1.5, Z - 0.38);                        // colchón de arriba
    for (const x of [14.05, 15.95]) caja(0.06, 1.6, 0.06, G.viga, x, 0.8, Z - 0.05), caja(0.06, 1.6, 0.06, G.viga, x, 0.8, Z - 0.72);
    vestir(bulto('COCINA', 0.8, 0.9, 0.55, G.claro, 12.7, 0, -Z + 0.3, ['cafetera: de adorno', '(de momento)'], -1), 'cocina', 1);
    cil(0.08, 0.22, G.ambar, 12.6, 1.01, -Z + 0.3); cil(0.02, 0.12, G.claro, 12.7, 1.08, -Z + 0.35).rotation.z = 1.2;
    vestir(bulto('RADIO', 0.55, 0.4, 0.35, G.viga, 14.0, 0.75, -Z + 0.2, ['de adorno'], -1), 'radio', 1);
    vestir(caja(0.7, 0.75, 0.5, G.madera, 14.0, 0.375, -Z + 0.27), 'mueble', 1);
    vestir(bulto('GRAMÓFONO', 0.45, 0.3, 0.45, G.madera, 15.2, 0.75, -Z + 0.25, null, -1), 'gramofono'); vestir(caja(0.6, 0.75, 0.55, G.madera, 15.2, 0.375, -Z + 0.3), 'mueble', 1);
    { const b = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 14, 1, true), G.ambar); b.position.set(15.25, 1.25, -Z + 0.3); b.rotation.z = 0.6; escena.add(b); }
    cil(0.06, 0.12, gris(1, { color: 0x8a9aa0, transparent: true, opacity: 0.7 }), 15.5, 0.81, -Z + 0.4);           // bote del dinero
  }
  // TORRETA: periscopio, bocina, antena (adorno); el lanzabengalas lo pone trucos.js
  {
    let cabezaPeri = null;
    if (TENSION) {   // (10-12, tarde) periscopio con cuerpo: tubo de acero con aros de latón, cabeza con ocular de goma y dos manillas
      const acero = gris(0.62, { metalness: 0.85, roughness: 0.32 }), laton = gris(1, { color: 0x9a7436, metalness: 0.8, roughness: 0.38 }), pintado = gris(1, { color: 0x46584f, metalness: 0.45, roughness: 0.6 }), goma = gris(0.05, { roughness: 0.95, metalness: 0 });
      const X = 10.75, Zp = -0.1, yc = YT + 1.55;
      cil(0.07, TA, acero, X, YT + TA / 2, Zp, escena, 20);
      cil(0.17, 0.07, pintado, X, YT + 0.035, Zp, escena, 20); cil(0.1, 0.05, laton, X, YT + 0.09, Zp, escena, 20);          // pozo del suelo
      cil(0.16, 0.12, pintado, X, YT + TA - 0.06, Zp, escena, 20); cil(0.1, 0.04, laton, X, YT + TA - 0.14, Zp, escena, 20);   // prensa del techo
      for (const y of [0.62, 1.05]) cil(0.082, 0.035, laton, X, YT + y, Zp, escena, 20);
      for (const sz of [-1, 1]) cil(0.007, TA, gris(0.2, { metalness: 0.6 }), X + 0.11, YT + TA / 2, Zp + sz * 0.05, escena, 6);   // cables de izar
      cabezaPeri = cil(0.125, 0.36, pintado, X, yc, Zp, escena, 20);
      for (const sy of [-1, 1]) cil(0.135, 0.03, laton, X, yc + sy * 0.18, Zp, escena, 20);
      caja(0.16, 0.15, 0.17, pintado, X - 0.14, yc + 0.03, Zp);                                                             // caja del ocular
      cil(0.06, 0.09, goma, X - 0.26, yc + 0.03, Zp, escena, 18).rotation.z = Math.PI / 2;
      { const l = new THREE.Mesh(new THREE.CircleGeometry(0.03, 18), new THREE.MeshBasicMaterial({ color: 0x163f40 })); l.position.set(X - 0.306, yc + 0.03, Zp); l.rotation.y = -Math.PI / 2; l.userData.miedo = 'no'; escena.add(l); }
      cil(0.028, 0.05, laton, X - 0.14, yc + 0.13, Zp).rotation.y = 0;                                                       // rueda de enfoque
      for (const sz of [-1, 1]) {
        caja(0.06, 0.06, 0.05, acero, X, yc - 0.12, Zp + sz * 0.14);
        const br = cil(0.017, 0.2, acero, X, yc - 0.14, Zp + sz * 0.25); br.rotation.x = Math.PI / 2 + sz * 0.12;
        const ag = cil(0.03, 0.15, goma, X, yc - 0.16, Zp + sz * 0.4, escena, 12); ag.rotation.x = Math.PI / 2 + sz * 0.12;
      }
    } else {
    cil(0.08, TA, gris(0.6, { metalness: 0.7 }), 10.75, YT + TA / 2, -0.1);
    caja(0.24, 0.2, 0.28, G.viga, 10.75, YT + 1.6, -0.1); cil(0.05, 0.1, gris(0.08), 10.62, YT + 1.62, -0.1).rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) cil(0.025, 0.34, G.claro, 10.75, YT + 1.5, -0.1 + s * 0.24).rotation.x = Math.PI / 2;
    }
    pegar(placa('PERISCOPIO', 0.6, 0.14), 10.75, YT + 1.95, -0.25, BAB);
    pegar(nota(['Periscopio: clic o E para mirar', 'fuera. Se sale andando (W)'], 0.5, 0.18), 10.75, YT + 1.25, -0.25, BAB);
    { const h = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.6), new THREE.MeshBasicMaterial({ visible: false })); h.position.set(10.75, YT + 1.55, -0.1); escena.add(h);
      h.userData = { id: 'periscopio', zona: 'TORRETA', cerca: 10.75, accion: { t: 'periscopio' }, rotulo: 'PERISCOPIO: clic o E para mirar fuera (W para dejarlo)' }; if (cabezaPeri) h.userData.haloDe = cabezaPeri; inter.push(h); }
    const bo = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.35, 14, 1, true), G.ambar); bo.position.set(9.85, YT + 1.8, -0.7); bo.rotation.z = Math.PI / 2; escena.add(bo);
    if (!CARTELES_NUEVOS) pegar(placa('BOCINA (adorno)', 0.6, 0.12), 9.66, YT + 2.0, -0.55, A_PROA - Math.PI);
    if (!CARTELES_NUEVOS) pegar(placa('ANTENA DE LA RADIO ↑', 0.7, 0.12), 11.95, YT + 1.9, -0.55, A_POPA);
  }
  // BODEGA (0–9): huecos de estiba (6) y banco de taller; los señuelos los pone trucos.js
  {
    for (let n = 0; n < 6; n++) { const x = 6.2 + (n % 3) * 0.85, z = -1.15 + Math.floor(n / 3) * 0.8; caja(0.75, 0.02, 0.7, gris(0.18), x, YB + 0.01, z); }
    if (!CARTELES_NUEVOS) pegar(placa('ESTIBA: 6 HUECOS PARA CAJAS (tanda 5)', 1.5, 0.14), 7.05, YB + 1.1, -Z + 0.01, BAB);
    vestir(bulto('BANCO DE TALLER', 1.2, 0.8, 0.55, G.madera, 1.2, YB, Z - 0.3, ['soldador: tanda 3'], 1), 'banco', -1);
    vestir(caja(0.6, 0.5, 0.5, G.madera, 0.8, YB + 0.25, -Z + 0.35), 'cajon'); vestir(caja(0.5, 0.4, 0.5, G.madera, 1.5, YB + 0.2, -Z + 0.35), 'cajon');
  }
  // SENTINA (9–16): tubo de gatear; el cuadro de fusibles y las anillas los pone trucos.js
  {
    if (!CARTELES_NUEVOS) pegar(placa('SENTINA →', 0.6, 0.12), 9 - 0.09, YS + 0.12, -0.8, A_PROA - Math.PI);
    if (!CARTELES_NUEVOS) pegar(placa('← SENTINA', 0.6, 0.12), 16 + 0.09, YS + 0.12, 0.8, A_PROA);
    pegar(placa('SENTINA: a gatas, cabe uno', 0.8, 0.12), 9 - 0.09, YS + 0.3, 0, A_PROA - Math.PI);
    pegar(placa('SENTINA: a gatas, cabe uno', 0.8, 0.12), 16 + 0.09, YS + 0.3, 0, A_PROA);
    pegar(placa('← BODEGA · escala de proa', 0.62, 0.1), 9.6, YB + 0.62, -0.44, BAB);
    pegar(placa('ESCLUSA · escala de popa →', 0.62, 0.1), 15.4, YB + 0.62, -0.44, BAB);
    if (!CARTELES_NUEVOS) for (const x of [10.2, 13.6]) { pegar(placa('SENTINA', 0.6, 0.15), x, YB + 0.62, 0.44, EST); pegar(placa('SENTINA', 0.6, 0.15), x + 1.2, YB + 0.62, -0.44, BAB); }
    // en los mamparos de abajo, encima del agujero: el nombre de la zona en la que estás, bien grande
    pegar(placa('BODEGA', 1.0, 0.24, { color: '#e8dfc4' }), 9 - 0.09, -0.85, 0, A_PROA - Math.PI);
    pegar(placa('ESCLUSA', 1.0, 0.24, { color: '#e8dfc4' }), 16 + 0.09, -0.6, 0, A_PROA);
    pegar(placa('BODEGA', 1.0, 0.24, { color: '#e8dfc4' }), 0.01, -0.85, 0, A_POPA + Math.PI);
    pegar(placa('ESCLUSA', 1.0, 0.24, { color: '#e8dfc4' }), LARGO - 0.01, -0.45, 0, A_POPA);
    // torreta: su nombre en las paredes
    pegar(placa('TORRETA', 0.8, 0.2, { color: '#e8dfc4' }), 11.95, YT + 1.85, 0.3, A_POPA);
    pegar(placa('TORRETA', 0.8, 0.2, { color: '#e8dfc4' }), 10.8, YT + 1.85, -0.99, BAB);
  }
  // ESCLUSA (16–22): pañol y palanqueta (la cámara, el traje y el carrete los pone esclusa.js)
  {
    for (let n = 0; n < 3; n++) caja(0.5, 0.02, 0.5, gris(0.18), 18.3 + n * 0.6, YB + 0.01, -Z + 0.35);
    pegar(placa('PAÑOL: 3 CAJAS', 0.7, 0.12), 18.9, YB + 0.9, -Z + 0.01, BAB);
    vestir(bulto('PALANQUETA', 0.6, 0.05, 0.2, G.claro, 17.9, YB + 0.95, -Z + 0.15, null, -1), 'palanqueta');
  }
  // nombre de cada zona: cartel colgado del techo (por las dos caras) y pintado en el suelo
  for (const zn of ZONAS) {
    const cx = (zn.x0 + zn.x1) / 2 + (zn.id === 'SONAR' ? 0.6 : zn.id === 'TIMÓN' ? -0.8 : 0), y0 = SUELO_Y[zn.n];
    const s = cartel(zn.id, zn.id === 'SENTINA' ? 1.4 : 2.0, 0.5, { fondo: '#000', color: '#8a8f6a', letra: 90, transparente: true });
    s.material.blending = THREE.AdditiveBlending; s.material.opacity = 0.35;
    s.rotation.x = -Math.PI / 2; s.rotation.z = zn.id === 'SENTINA' ? -Math.PI / 2 : 0; s.position.set(cx, y0 + 0.012, zn.id === 'SENTINA' ? 0 : 0.6); if (zn.id === 'SENTINA') s.scale.set(0.5, 0.5, 1); if (zn.n === 0) { s.scale.set(0.55, 0.55, 1); s.material.opacity = 0.2; } if (!(CARTELES_NUEVOS && zn.n === 0)) escena.add(s);   // arriba, discreto (puestos de juguete)
    if (zn.id === 'SENTINA') continue;
    const techo = zn.id === 'BODEGA' ? -0.7 : y0 + ALTO_N[zn.n] - (zn.n === 1 ? 0.1 : 0);
    const zc = zn.id === 'TORRETA' ? -0.65 : -0.35, w = zn.id === 'TORRETA' ? 0.55 : 0.9;
    for (const a of [A_PROA, A_POPA]) { const c = zn.n === 0 ? placaLaton(zn.id, 0.48, 0.09) : placa(zn.id, w, w * 0.22, { color: '#e8dfc4' }); pegar(c, cx + (a === A_PROA ? -0.01 : 0.01), techo - 0.2 - w * 0.11, zc, a - (a === A_PROA ? Math.PI : -Math.PI)); }
    caja(0.02, 0.2, 0.02, G.viga, cx, techo - 0.1, zc);
  }

  // ================= puestos con arte, estantes y objetos de la tanda 1 =================
  const estantes = {};
  for (const [h, x] of Object.entries(ESTANTES)) {
    const { grupo, pieza } = estante(h); grupo.position.set(x, 0, Z); escena.add(grupo); estantes[h] = pieza;
    // (12-12) el estante se apunta entero (una caja invisible): solo se coge o se deja mirándolo, no por estar cerca
    const hueco = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.45, 0.42), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    hueco.position.set(0, 0.75, -0.2); grupo.add(hueco);
    const nombre = h === 'parche' ? 'un PARCHE' : 'el EXTINTOR';
    hueco.userData = { id: 'estante-' + h, zona: zonaDe(x, 0).id, cerca: x,
      accion: (e) => ({ t: e.jugadores[miAs]?.lleva === h ? 'dejar' : 'coger' }),
      rotulo: (e) => { const ll = e.jugadores[miAs]?.lleva;
        if (ll === h) return h === 'parche' ? 'Clic o E: dejar el PARCHE en su estante' : 'Clic o E: dejar el EXTINTOR en su estante';
        if (ll) return 'Llevas las manos ocupadas: deja antes lo que llevas';
        if (h === 'extintor' && e.jugadores.some((o) => o.lleva === 'extintor')) return 'El EXTINTOR lo lleva otro';
        return h === 'parche' ? 'Clic o E: coger un PARCHE (tapa una vía de agua)' : 'Clic o E: coger el EXTINTOR (apaga un fuego)'; } };
    inter.push(hueco);
  }
  escena.add(cam);
  if (globalThis.__foco) { const f = new THREE.PointLight(0xfff2dc, globalThis.__foco, 7, 1.3); cam.add(f); }   // (pruebas: una linterna en la frente para fotografiar los objetos)
  const enMano = { parche: herramienta('parche'), extintor: herramienta('extintor') };
  for (const h of Object.values(enMano)) { h.position.set(0.36, -0.4, -0.62); h.scale.setScalar(0.6); h.rotation.set(0.2, -0.5, 0); h.visible = false; cam.add(h); }
  // penumbra general: un cielo azul de mar arriba y casi nada abajo (dirección D)
  const ambiente = LZ ? new THREE.HemisphereLight(LZ.ambiente.cielo, LZ.ambiente.suelo, LZ.ambiente.fuerza) : new THREE.HemisphereLight(0x4a6a80, 0x2a2620, 0.55); escena.add(ambiente);
  // las salas de arte traían cuadernas cuadradas y techo plano: se les da un material propio para quitarlas luego
  const viejas = { ...mats, cuaderna: mats.cuaderna.clone() };
  const puestos = [salaSonar(escena, inter, { x0: 0, ALTO, ANCHO, mats: viejas }), salaTimon(escena, inter, { x0: 6, ALTO, ANCHO, mats: viejas, sinPeriscopio: true }), salaMaquinas(escena, inter, { x0: 16, ALTO, ANCHO, mats: viejas })];
  const sonar = puestos[0];
  let miAs = 0;
  const trucos = montarTrucos(escena, inter, { ANCHO, miAsiento: () => miAs, LARGO });
  for (const h of Object.values(trucos.mano)) { h.position.set(0.36, -0.4, -0.62); h.visible = false; cam.add(h); }
  const tuberias = montarTuberias(escena, inter, { miAsiento: () => miAs });
  const esclusa = montarEsclusa(escena, inter, { miAsiento: () => miAs });
  const exterior = montarExterior();
  for (const h of Object.values(tuberias.mano)) { h.position.set(0.36, -0.4, -0.62); h.visible = false; cam.add(h); }
  const seVe = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };   // lo escondido no se apunta
  // a qué zona pertenece cada pieza pulsable (por dónde está)
  const zonaPieza = (m) => { if (!m.userData.zonaId) { const v = m.getWorldPosition(new THREE.Vector3()); m.userData.zonaId = m.userData.zona || zonaDe(v.x, nivelDeY(v.y)).id; } return m.userData.zonaId; };
  const rayo = new THREE.Raycaster(), halo = new THREE.MeshBasicMaterial({ color: 0xffd24a, side: THREE.BackSide });
  let apuntado = null, haloM = null;
  const cajaM = new THREE.Box3(), puntoM = new THREE.Vector3(); let marcaVista = false;
  const marca = document.createElement('div'); marca.id = 'marca'; marca.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:3;opacity:0;transition:opacity .1s;';
  for (const [v, h] of [['top', 'left'], ['top', 'right'], ['bottom', 'left'], ['bottom', 'right']]) { const i = document.createElement('i'); i.style.cssText = `position:absolute;${v}:0;${h}:0;width:11px;height:11px;border-${v}:2px solid #ffcf5a;border-${h}:2px solid #ffcf5a;filter:drop-shadow(0 0 3px rgba(255,190,60,.7));`; marca.appendChild(i); }
  if (TENSION) contenedor.appendChild(marca);
  const quitaHalo = () => { if (haloM) { haloM.parent?.remove(haloM); haloM = null; } };
  // ================= el casco en tubo (casco.js) =================
  // 1. fuera la estructura cuadrada de las salas de arte (cuadernas, baos y sus remaches): el tubo trae la suya
  escena.traverse((m) => { if ((m.isMesh && m.material === viejas.cuaderna && m.geometry.type === 'BoxGeometry') || (m.isInstancedMesh && m.material.color?.getHex() === 0x2a3a30)) m.visible = false; });
  escena.updateMatrixWorld(true);
  // 2. lo que colgaba del techo plano se cuelga de la bóveda; y dónde hay pared libre para el ojo de buey de cada sala
  const cajas = []; const bb = new THREE.Box3();
  escena.traverse((m) => { if (!m.isMesh || !seVe(m) || m.material?.visible === false || m.material?.opacity === 0) return; bb.setFromObject(m); if (!bb.isEmpty() && bb.max.y > -0.05) cajas.push(bb.clone()); });
  const conColgar = [];
  for (const c of cajas) {
    if (c.max.y < 2.1 || c.max.y > 2.48 || c.min.y < 0.9 || c.max.y - c.min.y > 0.7) continue;
    const zc = (c.min.z + c.max.z) / 2; if (Math.abs(zc) > 1.0) continue;
    if (c.max.x - c.min.x > 1) for (let x = c.min.x + 0.3; x < c.max.x - 0.2; x += 1.25) conColgar.push([x, c.max.y, zc]); else conColgar.push([(c.min.x + c.max.x) / 2, c.max.y, zc]);
  }
  for (const s of SALAS) {
    const libre = (x, lado, y) => !cajas.some((c) => !(c.max.x - c.min.x > 3 && c.max.y - c.min.y < 0.2) && c.max.x > x - 0.45 && c.min.x < x + 0.45 && c.max.y > y - (y > 1.7 ? 0.3 : 0.42) && c.min.y < y + 0.42 && (lado > 0 ? c.max.z > 1.15 : c.min.z < -1.15))
      && !PASOS.some((p) => Math.abs(p.x - x) < 0.8 && Math.sign(p.z) === lado);
    let mejor = null;
    for (const y of [1.45, 1.78]) { if (mejor) break; for (const lado of [-1, 1]) for (let x = s.x0 + 0.75; x <= s.x1 - 0.75; x += 0.1) if (libre(x, lado, y)) { const d = Math.abs(x - (s.x0 + s.x1) / 2); if (!mejor || d < mejor.d) mejor = { x, lado, y, d }; } }
    s.ojo = mejor;
  }
  const casco = montarCasco(escena, { conColgar }); globalThis.__casco = casco;   // (pruebas: dónde han caído los ojos de buey)
  const vivido = montarAmbiente(escena, inter);   // el barco vivido y el agua y el aire que se mueven (ambiente.js); null si no toca

  // luces de la D: arriba, un charco ámbar sobre cada puesto y una luz del color de cada sala; abajo, como estaban.
  // Y una roja de emergencia por nivel.
  const lamparas = ZONAS.flatMap((zn) => {
    const sd = SALAS.find((q) => q.id === zn.id);
    if (sd) {
      const xp = sd.puesto ?? (zn.x0 + zn.x1) / 2, zp = sd.puesto != null ? -1.25 : 0.3;
      const charco = LZ ? new THREE.SpotLight(LZ.charco.color, LZ.charco.fuerza, 6.5, LZ.charco.angulo, 0.6, 1.3) : new THREE.SpotLight(0xffc27a, 16, 6.5, 0.7, 0.6, 1.3); charco.position.set(xp, 2.75, -0.15); charco.target.position.set(xp, 0.8, zp); escena.add(charco, charco.target);
      const tono = LZ ? new THREE.PointLight(apagar(LZ.tono.color ?? sd.color, LZ.tono.color ? 1 : LZ.tono.sat), 3.2 * LZ.tono.fuerza, 7.5, 1.5) : new THREE.PointLight(sd.color, 3.2, 7.5, 1.5); tono.position.set((zn.x0 + zn.x1) / 2, 2.55, 0.35); escena.add(tono);
      const ls = [charco, tono]; for (const l of ls) { l.userData.fuerza = l.intensity; l.userData.zona = zn; }
      if (zn.id === 'CAMAROTE') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0 })); b.position.set(xp, 2.68, -0.15); escena.add(b); charco.userData.bombilla = b; }
      return ls;
    }
    const y = zn.id === 'SENTINA' ? YS - 0.15 : zn.id === 'BODEGA' ? -0.8 : SUELO_Y[zn.n] + ALTO_N[zn.n] - 0.35;
    const fuerza = (zn.id === 'SENTINA' ? 1.1 : zn.n === 0 ? 5 : zn.id === 'TORRETA' ? 2.2 : 2.6) * (LZ?.lampara.k ?? 1); const l = new THREE.PointLight(LZ?.lampara.color ?? 0xffdfae, fuerza, zn.id === 'SENTINA' ? 5 : 8, 1.4); l.userData.fuerza = fuerza; l.position.set((zn.x0 + zn.x1) / 2, y, 0); escena.add(l);
    if (zn.n !== 0 || zn.id === 'CAMAROTE') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe2b0 })); b.position.set(l.position.x, y + 0.08, 0); escena.add(b); l.userData.bombilla = b; }
    l.userData.zona = zn; return [l];
  });
  // sombras de verdad (prueba, solo con ?sombras=1): las cuatro luces de puesto hacen sombra a lo que no se mueve. Se
  // calculan una vez al empezar, así que jugando solo cuesta leerlas; los tripulantes y lo que se mueve no dan sombra.
  const SOMBRAS = TENSION && new URLSearchParams(location.search).get('sombras') === '1'; let sombrasPend = SOMBRAS ? [3, 45, 120] : [], nFot = 0;
  if (SOMBRAS) {
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    escena.traverse((m) => { if (!m.isMesh || m.isInstancedMesh) return; const mt = Array.isArray(m.material) ? m.material[0] : m.material; if (mt?.isMeshStandardMaterial && !mt.transparent) { m.castShadow = true; m.receiveShadow = true; } });
    for (const l of lamparas) if (l.isSpotLight) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -0.002; l.shadow.normalBias = 0.03; l.shadow.camera.near = 0.25; l.shadow.camera.far = 7; }
  }
  const roja = new THREE.PointLight(0xff2010, 0, 30, 1); roja.position.set(9, ALTO - 0.3, 0); escena.add(roja);
  const rojaB = new THREE.PointLight(0xff2010, 0, 25, 1); rojaB.position.set(11, YB + 1.2, 0); escena.add(rojaB);
  // agua: sube desde la sentina
  const agua = new THREE.Mesh(new THREE.BoxGeometry(LARGO, 1, ANCHO), TENSION ? new THREE.MeshStandardMaterial({ color: 0x0b2420, transparent: true, opacity: 0.8, roughness: 0.06, metalness: 0.35, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: 0x1a4a7a, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  if (TENSION) agua.material.userData.miedo = 'no';
  escena.add(agua);
  const tension = TENSION ? montarTension(escena, contenedor, { ancho: ANCHO }) : null;   // humo, ascuas, reflejos del agua y el remate de la imagen (tension.js)
  const sitioAveria = (a) => { const n = a.n ?? 0, enSent = zonaDe(a.x, n).id === 'SENTINA'; return { x: a.x, y: SUELO_Y[n], z: enSent ? a.lado * 0.25 : a.lado * (Z - 0.2), sentina: enSent }; };
  const averias = new Map(), otros = new Map();
  // memoria de cada jugador para sus gestos (si anda, cuándo lo sacaron, el susto, su voz suavizada)
  const mem = new Map(); let ultimoT = null;
  const memoria = (i) => { if (!mem.has(i)) mem.set(i, { x: 0, andaHasta: -1, tosHasta: -1, sustoHasta: -1, saca: null, voz: 0, gesto: 'reposo' }); return mem.get(i); };
  // susto: un golpe al casco o un embiste asusta a todos; una avería nueva, a los que están en su zona
  let vistoGolpes = null, vistoEmbiste = null; const averiasVistas = new Set();
  function sustos(e) {
    const hasta = e.t + TIEMPOS.susto;
    if (vistoGolpes != null && (e.golpes > vistoGolpes || e.bicho?.ultimoGolpe !== vistoEmbiste)) e.jugadores.forEach((_, i) => { memoria(i).sustoHasta = hasta; });
    vistoGolpes = e.golpes; vistoEmbiste = e.bicho?.ultimoGolpe;
    for (const a of e.averias) {
      if (averiasVistas.has(a.id)) continue; averiasVistas.add(a.id);
      const zn = zonaDe(a.x, a.n ?? 0).id;
      e.jugadores.forEach((j, i) => { if (!j.fuera && zonaDe(j.x, j.n ?? 0).id === zn) memoria(i).sustoHasta = hasta; });
    }
  }
  // el tripulante de cada uno para verlo fuera (por el periscopio)
  const figuras = new Map();
  const figura = (i, quien) => { let f = figuras.get(i); if (!f || f.userData.quien !== quien) { f = tripulante(quien).hacer({ color: COLORES[i % COLORES.length] }); f.userData.quien = quien; f.userData.miedo = 'suave'; figuras.set(i, f); } return f; };

  function tamano() { const w = contenedor.clientWidth, h = contenedor.clientHeight; r.setSize(w, h); cam.aspect = w / h; cam.fov = cam.aspect >= 1.35 ? 72 : Math.min(100, (2 * Math.atan((Math.tan(Math.PI / 5) * 1.35) / cam.aspect) * 180) / Math.PI); cam.updateProjectionMatrix(); }
  tamano(); addEventListener('resize', tamano);

  globalThis.__render = r; // para medir fotogramas y piezas desde las pruebas
  let temblor = 0, ojo = OJO.pie;
  return {
    canvas: r.domElement,
    temblar(f) { temblor = Math.max(temblor, f); },
    lienzos: sonar.lienzos,
    refrescar() { sonar.refrescar(); },
    asiento(sala) { return puestos[sala]?.asiento; },
    // qué pieza pulsable hay bajo el puntero, entre las de la zona en la que estás; la resalta con un borde ámbar
    apuntar(px, py, zona) {
      const b = r.domElement.getBoundingClientRect();
      rayo.setFromCamera(new THREE.Vector2(((px - b.left) / b.width) * 2 - 1, -((py - b.top) / b.height) * 2 + 1), cam);
      rayo.far = 4.2;
      let m = zona ? rayo.intersectObjects(inter.filter((o) => zonaPieza(o) === zona && seVe(o)), true)[0]?.object || null : null;
      while (m && !m.userData.id) m = m.parent;
      if (TENSION) {   // (10-12, tarde) la marca de lo que apuntas son cuatro esquinas finas alrededor de la pieza, no un volumen amarillo
        apuntado = m; let ver = false;
        if (m && !m.userData.puesto && !m.userData.paso && !m.userData.sinHalo) {
          const hm = m.userData.haloDe || m; hm.updateWorldMatrix(true, false);
          if (hm.geometry) { if (!hm.geometry.boundingBox) hm.geometry.computeBoundingBox(); cajaM.copy(hm.geometry.boundingBox).applyMatrix4(hm.matrixWorld); } else cajaM.setFromObject(hm);
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, bien = true;
          for (let i = 0; i < 8; i++) { puntoM.set(i & 1 ? cajaM.max.x : cajaM.min.x, i & 2 ? cajaM.max.y : cajaM.min.y, i & 4 ? cajaM.max.z : cajaM.min.z).project(cam); if (puntoM.z > 1) { bien = false; break; }
            const sx = (puntoM.x * 0.5 + 0.5) * b.width, sy = (0.5 - puntoM.y * 0.5) * b.height; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
          if (bien) { const w = Math.min(b.width * 0.6, Math.max(26, x1 - x0 + 10)), h = Math.min(b.height * 0.6, Math.max(26, y1 - y0 + 10)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
            marca.style.transform = `translate(${Math.round(b.left + cx - w / 2)}px, ${Math.round(b.top + cy - h / 2)}px)`; marca.style.width = Math.round(w) + 'px'; marca.style.height = Math.round(h) + 'px'; ver = true; }
        }
        if (ver !== marcaVista) { marcaVista = ver; marca.style.opacity = ver ? '1' : '0'; }
      } else if (m !== apuntado) {
        quitaHalo(); apuntado = m;
        if (m && !m.userData.puesto && !m.userData.paso && !m.userData.sinHalo) { haloM
 = new THREE.Mesh((m.userData.haloDe || m).geometry, halo); haloM.scale.setScalar(m.userData.haloDe ? 1.08 : 1.14); haloM.raycast = () => {}; (m.userData.haloDe || m).add(haloM); }
      }
      return m ? m.userData : null;
    },
    pulsar(id) { const m = inter.find((o) => o.userData.id === id); if (m && !m.userData.paso) m.userData.t0 = performance.now(); },
    dondeEsta(id) { const m = inter.find((o) => o.userData.id === id); if (!m) return null; const v = m.getWorldPosition(new THREE.Vector3()).project(cam), b = r.domElement.getBoundingClientRect(); return { x: b.left + ((v.x + 1) / 2) * b.width, y: b.top + ((1 - v.y) / 2) * b.height, detras: v.z > 1 }; },
    // e: estado; yo: {x, z, n, rot, mira, dy}; dy: cuánto has subido o bajado en mitad de una escala
    // gente: por asiento, { tripulante: id del catálogo, voz: 0..1 del micro de ese jugador }
    pintar(e, yo, miAsiento, nombres, t, gente = []) {
      miAs = miAsiento;
      const dtG = Math.min(0.1, Math.max(0, t - (ultimoT ?? t))); ultimoT = t;
      for (let i = 0; i < e.jugadores.length; i++) { const m = memoria(i); m.voz = suavizar(m.voz, gente[i]?.voz ?? 0, dtG); }
      sustos(e);
      if (tension) { const d = Math.hypot(e.bicho.x - e.sub.x, e.bicho.y - e.sub.y); tension.capa(t, d < 38 ? 1 - d / 38 : 0); }
      if (yo.fuera || yo.peri) { callarCarteles(); r.domElement.style.transform = yo.peri && e.chapuza === 'periscopio' ? 'scaleX(-1)' : ''; return exterior.pintar(r, e, yo, yo.fuera ? 'buzo' : 'peri', t, cam.aspect, { figura: (i) => figura(i, gente[i]?.tripulante), voz: (i) => memoria(i).voz }); }   // fuera, o por el periscopio (al revés si es la chapuza)
      r.domElement.style.transform = '';
      const oscuro = e.apagado || e.energia.luces < 1 || !e.fusibles?.luces;
      for (const l of lamparas) {
        const zn = l.userData.zona, fuego = e.averias.some((a) => a.tipo === 'fuego' && zonaDe(a.x, a.n ?? 0) === zn);
        l.intensity = oscuro ? 0 : l.userData.fuerza * (fuego ? 0.7 + Math.random() * 0.4 : 1) * (LZ ? parpadeo(t, zn.x0, LZ.parpadeo) : 1);
        l.userData.bombilla?.material.color.set(oscuro ? 0x1a1711 : LZ?.bombilla ?? 0xffe2b0);
      }
      ambiente.intensity = LZ ? (oscuro ? LZ.ambiente.oscuro : LZ.ambiente.fuerza) : oscuro ? 0.12 : 0.55;
      const alarma = e.avisados.agua + e.avisados.bateria + e.avisados.casco > 0 || e.averias.length > 0;
      roja.intensity = (oscuro ? 1.2 : 0) + (alarma ? (Math.sin(t * 6) > 0 ? 2.5 : 0.2) : 0); rojaB.intensity = roja.intensity * 0.7;
      for (const s of puestos) s.animar(e, t, { oscuro, roja: roja.intensity });
      for (const m of inter) if (m.userData.t0) m.scale.y = performance.now() - m.userData.t0 < 130 ? 0.8 : 1;
      const ya = nivelAgua(e.agua), h = Math.max(0.001, ya - YB);
      agua.scale.y = h; agua.position.set(LARGO / 2, YB + h / 2, 0); agua.visible = e.agua > 0.5;
      estantes.extintor.visible = !e.jugadores.some((j) => j.lleva === 'extintor');
      const llevo = e.jugadores[miAsiento]?.lleva; enMano.parche.visible = llevo === 'parche'; enMano.extintor.visible = llevo === 'extintor';
      for (const [hh, m] of Object.entries(trucos.mano)) m.visible = llevo === hh;
      for (const [hh, m] of Object.entries(tuberias.mano)) m.visible = llevo === hh;
      trucos.animar(e, t); tuberias.animar(e, t); esclusa.animar(e, t);
      // averías
      const vivas = new Set(e.averias.filter((a) => a.tipo !== 'tubo').map((a) => a.id));   // los reventones los pinta tuberias.js
      for (const [id, m] of averias) if (!vivas.has(id)) { escena.remove(m); averias.delete(id); }
      for (const a of e.averias) {
        if (a.tipo === 'tubo') continue;
        let m = averias.get(a.id);

        if (!m) {
          m = averiaVista(a.tipo, a.lado);
          const n = a.n ?? 0, enSent = zonaDe(a.x, n).id === 'SENTINA';
          m.position.set(a.x, SUELO_Y[n], enSent ? a.lado * 0.25 : a.lado * (Z - 0.2)); if (enSent) m.scale.setScalar(0.6);
          escena.add(m); averias.set(a.id, m);
        }
        m.userData.animar(t, a.progreso);
      }
      // los otros jugadores, cada uno con su tripulante y su color: de pie, agachados o a gatas según la zona; en mitad de
      // una escala, a media altura. El gesto sale de lo que el juego ya sabe (gente.js) y la boca, de su micro.
      e.jugadores.forEach((j, i) => {
        if (i === miAsiento || i >= nombres.length) return;
        let m = otros.get(i);
        const quien = gente[i]?.tripulante;
        if (m && m.userData.quien !== quien) { escena.remove(m); otros.delete(i); m = null; }
        if (!m) {
          m = new THREE.Group(); const cuerpo = tripulante(quien).hacer({ color: COLORES[i % COLORES.length] }); m.add(cuerpo); m.userData.cuerpo = cuerpo; m.userData.quien = quien; m.userData.miedo = 'suave';
          const n = placa(nombres[i], 0.8, 0.18, { color: COLORES[i % COLORES.length] }); n.position.y = 1.95; m.add(n); m.userData.nombre = n;
          // si la voz con él no conecta (llamada.js), una plaquita debajo del nombre: hay que llamarse por otro lado
          const sv = placa('sin voz', 0.42, 0.1, { color: '#c9c2a8' }); sv.position.y = -0.15; sv.visible = false; n.add(sv); m.userData.sinVoz = sv;   // cuelga del nombre: se gira con él hacia quien mira
          escena.add(m); otros.set(i, m);
        }
        m.userData.sinVoz.visible = !!gente[i]?.sinVoz;
        m.visible = !j.fuera && !j.perdido && !globalThis.__sinTripulantes;   // (__sinTripulantes: pruebas, para medir lo que cuestan)   // el que está fuera se ve por el periscopio (exterior.js)
        if (!m.visible) return;
        const n = j.n ?? 0, post = j.sube ? 'pie' : posturaEn(j.x, n);
        let y = SUELO_Y[n];
        if (j.sube) { const p = PASOS.find((q) => q.id === j.sube.id); if (p) { const de = SUELO_Y[j.sube.de], a = SUELO_Y[j.sube.a]; y = de + (a - de) * 0.5; } }
        const salto = Math.abs(y - m.position.y) > 1 || Math.abs(j.x - m.position.x) > 3;
        m.position.x = salto ? j.x : m.position.x + (j.x - m.position.x) * 0.3; m.position.y = salto ? y : m.position.y + (y - m.position.y) * 0.3;
        m.position.z = post === 'gatas' ? 0 : (i - 1) * 0.5;
        m.rotation.y = -(j.rot ?? 0);
        const c = m.userData.cuerpo;
        if (post === 'gatas') { c.rotation.z = -1.35; c.position.set(-0.55, 0.3, 0); c.scale.setScalar(0.85); m.userData.nombre.position.y = 0.95; }
        else if (post === 'agachado') { c.rotation.z = -0.35; c.position.set(-0.2, -0.25, 0); c.scale.setScalar(0.9); m.userData.nombre.position.y = 1.45; }
        else { c.rotation.z = 0; c.position.set(0, 0, 0); c.scale.setScalar(1); m.userData.nombre.position.y = 1.95; }
        m.userData.nombre.quaternion.copy(m.quaternion).invert().multiply(cam.quaternion);   // de cara a quien mira (descontando el giro del muñeco)
        const me = memoria(i);
        if (Math.abs(j.x - me.x) > 0.01 || j.sube) me.andaHasta = e.t + TIEMPOS.anda; me.x = j.x;
        if ((j.saca || 0) !== me.saca) { if (me.saca != null) me.tosHasta = e.t + TIEMPOS.tos; me.saca = j.saca || 0; }
        const gesto = gestoDe({ t: e.t, tosHasta: j.desmayo > e.t ? j.desmayo : me.tosHasta, buzo: j.lleva === 'traje', ahogado: bajoAgua(j, e.agua),
          sustoHasta: me.sustoHasta, suelda: j.suelda, oscuro, anda: me.andaHasta > e.t, voz: me.voz });
        me.gesto = gesto;
        c.userData.animar(t, gesto, me.voz, { lleva: j.lleva });
      });
      // cámara: primera persona; la altura de los ojos sigue a la postura de la zona, sin saltos
      temblor *= 0.9;
      const n = yo.n ?? 0, quiero = yo.sube ? OJO.pie : OJO[posturaEn(yo.x, n)];
      ojo += (quiero - ojo) * 0.15;
      const balanceo = Math.sin(t * 0.7) * 0.01 + e.sub.vx * 0.004;
      // (10-12, tarde) en la escala se sube a tirones, peldaño a peldaño, con el cuerpo yendo de un lado a otro; antes era un ascensor
      let dyCam = yo.dy || 0, ladoCam = 0;
      if (TENSION && yo.sube) { const pp = PASOS.find((q) => q.id === yo.sube.id), D = SUELO_Y[yo.sube.a] - SUELO_Y[yo.sube.de], f = Math.min(1, yo.sube.t / pp.dur), N = Math.max(3, Math.round(Math.abs(D) / 0.5)), u = f * N, i = Math.floor(u), fr = u - i, k = Math.max(0, (fr - 0.22) / 0.78), tiron = k * k * (3 - 2 * k);
        dyCam = D * Math.min(1, (i + tiron) / N); ladoCam = Math.sin(u * Math.PI) * 0.03 * Math.min(1, f * 6, (1 - f) * 6); }
      cam.position.set(yo.x + (Math.random() - 0.5) * temblor, SUELO_Y[n] + dyCam + ojo + (Math.random() - 0.5) * temblor - Math.abs(ladoCam) * 0.4, yo.z + ladoCam);
      cam.rotation.order = 'YXZ';
      cam.rotation.y = -yo.rot - Math.PI / 2; cam.rotation.x = yo.mira || 0; cam.rotation.z = balanceo;
      // con la cabeza bajo el agua: niebla azul y cerrada
      escena.fog = cam.position.y < ya ? nieblaAgua : nieblaSeca;
      escena.background.set(cam.position.y < ya ? (TENSION ? 0x07201c : 0x0d3550) : LZ?.fondo ?? 0x0b110e);
      if (tension) { const k = tension.animar(e, t, { cam, alto: r.domElement.height, ya, sitio: sitioAveria }); nieblaSeca.color.copy(colSeca).lerp(colHumo, k * 0.85); nieblaSeca.far = lejosSeca + (Math.min(lejosSeca, 7.5) - lejosSeca) * k; nieblaSeca.near = (LZ?.niebla.cerca ?? 4) * (1 - 0.6 * k); if (k > 0.01 && !(cam.position.y < ya)) escena.background.copy(nieblaSeca.color); }
      pintarCarteles(cam);
      if (sombrasPend.length && !oscuro && ++nFot >= sombrasPend[0]) { sombrasPend.shift(); r.shadowMap.needsUpdate = true; }
      if (vivido) { relojMiedo(t); vivido.animar(e, t, { oscuro, alto: r.domElement.height }); }
      r.render(escena, cam);
    },
    gestos() { return [...mem.entries()].map(([i, m]) => ({ i, gesto: m.gesto, voz: m.voz })); },   // para las pruebas
    destruir() { removeEventListener('resize', tamano); marca.remove(); tension?.destruir(); r.dispose(); r.domElement.remove(); },
  };
}
