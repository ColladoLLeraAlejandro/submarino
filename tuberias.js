// Submarino, tanda 3: las tres tuberías vistas, sus volantes, el soldador del banco, los reventones, los parches en hondo
// y la puerta del camarote que se cierra sola (chapuza). En gris salvo el color de cada tubería, que es lo que se grita.
// Cada pieza pulsable lleva en userData: id, accion (o función del estado), rotulo, cerca (x) y zona; las de soldar, mantener.
import * as THREE from 'three';
import { placa, nota } from './arte.js';
import { TUBOS, COLORES, BANCO, SOLDAR, SALTA, PUERTA_X, sinColor, FORMA, nombreValvula } from './logica.js';
import { SUELO_Y, zonaDe } from './barco.js';
import { vestir, soldadorNuevo } from './objetos.js';
import { TENSION } from './tension.js';
const YB = SUELO_Y[1], YT = SUELO_Y[2];
const COLOR = { roja: 0xb8382c, azul: 0x2f62b8, amarilla: 0xd8b02a };
// además del color, cada válvula tiene su FORMA (FORMA, en logica.js): ROJA círculo, AZUL cuadrado, AMARILLA triángulo
const formaGeo = (c, r) => (c === 'roja' ? new THREE.CircleGeometry(r, 24) : c === 'azul' ? new THREE.PlaneGeometry(r * 1.7, r * 1.7) : new THREE.CircleGeometry(r * 1.15, 3));
const gris = (v, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(v, v, v), roughness: 0.7, metalness: 0.35, ...extra });

// Recorrido de cada tubería: lista de puntos (x, y, z) por los que pasa. Y dónde revienta y dónde tiene la válvula.
const YS = YB + 0.78;   // por el techo de la sentina, a la altura de quien va a gatas
export const RECORRIDO = {
  roja: [[0.3, -1.4, 1.38], [8.75, -1.4, 1.38], [8.75, -1.4, -0.3], [8.75, YS, -0.3], [16.25, YS, -0.3], [16.25, -0.42, -1.35], [21.7, -0.42, -1.35]],
  azul: [[5.8, 1.95, 1.32], [0.45, 1.95, 1.32], [0.45, -1.3, 1.32], [0.45, -1.3, -1.38], [8.65, -1.3, -1.38], [8.65, YS - 0.13, -0.36], [13.4, YS - 0.13, -0.36]],
  amarilla: [[11.2, YT + 1.9, -0.86], [11.2, 2.3, -0.86], [11.2, 2.3, -1.32], [21.7, 2.3, -1.32]],
};
// punto de la tubería más cercano a x en el nivel n (para colgar el reventón y el volante encima)
function puntoEn(c, x, n) {
  const pts = RECORRIDO[c]; let mejor = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    if (Math.abs(a[1] - b[1]) > 0.01) continue;   // solo tramos horizontales
    const nivel = a[1] > YT ? 2 : a[1] > -0.05 ? 0 : 1;
    if (nivel !== n || Math.abs(a[2] - b[2]) > 0.01) continue;
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), xx = Math.max(x0, Math.min(x1, x));
    if (!mejor || Math.abs(xx - x) < Math.abs(mejor[0] - x)) mejor = [xx, a[1], a[2]];
  }
  if (!mejor && n === 2) mejor = [x, YT + 1.3, pts[0][2]];   // en la torreta, el tramo vertical
  return mejor;
}

// El chorro de una tubería reventada: gotas que salen a presión de la junta hacia el pasillo, caen con su peso, salpican
// en el suelo y dejan bruma. Puntos que se ven igual de cerca que de lejos (antes: una pila de conos blancos).
// h: altura de la tubería sobre el suelo; lado: pared en la que está (el chorro va hacia el otro lado).
function fugaVista(h, lado) {
  const JET = 900, SALP = 140, BRUMA = 40, N = JET + SALP + BRUMA, sem = new Float32Array(N), cla = new Float32Array(N);
  for (let i = 0; i < N; i++) { sem[i] = (i + Math.random() * 0.8) / N; cla[i] = i < JET ? 0 : i < JET + SALP ? 1 : 2; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('aS', new THREE.BufferAttribute(sem, 1)); geo.setAttribute('aK', new THREE.BufferAttribute(cla, 1));
  const uni = { uT: { value: 0 }, uF: { value: 1 }, uL: { value: lado }, uH: { value: h } };
  const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, vertexShader: `
    attribute float aS; attribute float aK; uniform float uT, uF, uL, uH; varying float vA;
    float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
    void main() { float r1 = h(aS * 7.0 + 1.0), r2 = h(aS * 13.0 + 2.0), r3 = h(aS * 29.0 + 3.0), d = -uL, tam = 1.0; vec3 p;
      // dónde cae el chorro medio (para la salpicadura): sale con 0,15 m/s hacia abajo y 1,3 m/s hacia el pasillo
      float tc = (-0.15 + sqrt(0.0225 + 19.6 * uH)) / 9.8, zc = d * 1.3 * tc;
      if (aK < 0.5) { float T = 0.9, v = fract(uT / T * (0.8 + 0.4 * r3) + aS * 37.0), tt = v * T;
        vec3 v0 = vec3((r2 - 0.5) * 0.5, -0.15 + (r3 - 0.5) * 0.7, d * (0.9 + 0.8 * r1)) * (0.6 + 0.4 * uF);
        p = v0 * tt + vec3(0.0, -4.9 * tt * tt, 0.0); p.z += d * 0.05;
        vA = 0.65 * smoothstep(0.0, 0.03, v) * step(-uH, p.y); tam = 0.5 + 0.9 * v; }
      else if (aK < 1.5) { float v = fract(uT * (1.4 + r3) + aS * 53.0), a = r1 * 6.283, rr = (0.08 + 0.4 * r2) * v;
        p = vec3(cos(a) * rr, -uH + 0.02 + sin(v * 3.1416) * (0.05 + 0.2 * r3), zc + sin(a) * rr * 0.7); vA = 0.45 * (1.0 - v); tam = 0.6; }
      else { float v = fract(uT * 0.3 * (0.6 + r3) + aS * 71.0);
        p = vec3((r2 - 0.5) * 0.6, -0.2 - v * 0.5 * uH, d * (0.2 + 0.5 * r1)); vA = 0.06 * sin(v * 3.1416); tam = 10.0 + 8.0 * v; }
      vA *= uF; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp((aK > 1.5 ? 27.0 : 11.0) * tam / max(0.05, -mv.z), 1.5, 120.0); }`,
    fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(0.72, 0.88, 0.95, vA * (1.0 - d * d)); }` }));
  pts.frustumCulled = false; pts.renderOrder = 5;
  // charco bajo el chorro
  const charco = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshBasicMaterial({ color: 0x9cc8d8, transparent: true, opacity: 0.18, depthWrite: false }));
  charco.rotation.x = -Math.PI / 2; const tc = (-0.15 + Math.sqrt(0.0225 + 19.6 * h)) / 9.8; charco.position.set(0, -h + 0.012, -lado * 1.3 * tc); charco.scale.set(0.8, 1.2, 1);
  const g = new THREE.Group(); g.add(pts, charco);
  g.userData.animar = (t, f) => { uni.uT.value = t; uni.uF.value = f; pts.visible = f > 0; charco.material.opacity = 0.18 * f + 0.06; };
  return g;
}

export function montarTuberias(escena, inter, { miAsiento = () => 0 } = {}) {
  const anim = [];
  const yoLlevo = (e) => e.jugadores[miAsiento()]?.lleva;
  const registra = (m, ud) => { m.userData = { ...m.userData, ...ud }; inter.push(m); return m; };
  const pon = (m, x, y, z, padre = escena) => { m.position.set(x, y, z); padre.add(m); return m; };
  const mat = Object.fromEntries(COLORES.map((c) => [c, gris(1, { color: COLOR[c] })]));
  const matValv = Object.fromEntries(COLORES.map((c) => [c, gris(1, { color: COLOR[c], emissive: 0x000000 })]));
  for (const c of COLORES) mat[c].userData.miedo = matValv[c].userData.miedo = 'suave';   // el color de cada tubo es parte del juego: no se apaga (miedo.js)
  const invisible = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const tramo = (a, b, r, m) => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), l = va.distanceTo(vb); if (l < 1e-3) return;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 10), m); t.position.copy(va).add(vb).multiplyScalar(0.5);
    t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); escena.add(t);
  };
  const codo = (p, r, m) => pon(new THREE.Mesh(new THREE.SphereGeometry(r * 1.3, 10, 8), m), ...p);

  // ---------- las tres tuberías, de punta a punta, con abrazaderas y su nombre pintado cada pocos metros ----------
  for (const c of COLORES) {
    const pts = RECORRIDO[c], r = 0.045;
    for (let i = 0; i < pts.length - 1; i++) tramo(pts[i], pts[i + 1], r, mat[c]);
    for (const p of pts) codo(p, r, mat[c]);
    for (let i = 0; i < pts.length - 1; i++) {   // rótulos a lo largo: «ROJA · ACHIQUE»
      const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (Math.abs(a[1] - b[1]) > 0.01 || Math.abs(b[0] - a[0]) < 2) continue;
      for (let s = 1.2; s < l - 0.6; s += 3.2) {
        const x = a[0] + Math.sign(b[0] - a[0]) * s, lado = a[2] < 0 ? -1 : 1;
        const pl = placa(`${TUBOS[c].nombre} · ${TUBOS[c].uso.toUpperCase()}`, 0.5, 0.07, { color: '#' + COLOR[c].toString(16).padStart(6, '0'), letra: 0.6 });
        pl.position.set(x, a[1] - 0.09, a[2] - lado * 0.06); pl.rotation.y = lado < 0 ? 0 : Math.PI; escena.add(pl);
        anim.push((e) => { pl.visible = !sinColor(e, c); });
      }
    }
  }

  // ---------- los volantes: cada uno en otra zona que su tubería ----------
  const volantes = {};
  for (const c of COLORES) {
    const v = TUBOS[c].valvula, p = puntoEn(c, v.x, v.n), lado = p[2] < 0 ? -1 : 1;
    const yV = v.n === 2 ? YT + 1.15 : v.n === 1 ? (zonaDe(v.x, 1).id === 'SENTINA' ? YB + 0.45 : YB + 0.82) : 1.2;
    const zV = v.n === 1 && zonaDe(v.x, 1).id === 'SENTINA' ? -0.36 : p[2];
    // bajante desde la tubería hasta el volante, y el cuerpo de la válvula
    tramo([v.x, p[1], p[2]], [v.x, yV, zV], 0.04, mat[c]); tramo([v.x, p[1], p[2]], [v.x, p[1], zV], 0.04, mat[c]);
    const cuerpo = pon(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.14), gris(0.35)), v.x, yV, zV);
    const g = new THREE.Group(); g.position.set(v.x, yV, zV - lado * (zonaDe(v.x, v.n).id === 'SENTINA' ? 0.08 : 0.14)); escena.add(g);

    const aro = pon(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 8, 24), matValv[c]), 0, 0, 0, g);
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) { const r = pon(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.022, 0.022), matValv[c]), 0, 0, 0, g); r.rotation.z = a; }
    const golpe = registra(pon(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 16), invisible), 0, 0, 0, g), {
      id: 'valvula-' + c, cerca: v.x, zona: zonaDe(v.x, v.n).id,
      accion: (e) => ({ t: 'valvula', c, v: !e.valvulas[c] }),
      rotulo: (e) => {
        const nom = nombreValvula(e, c);
        const rota = e.averias.some((a) => a.tipo === 'tubo' && a.color === c);
        if (e.valvulas[c]) return `${nom}: ABIERTA. Clic o E para CERRAR` + (rota ? ' — ¡su tubería está reventada!' : ` (${TUBOS[c].corta})`);
        return `${nom}: CERRADA (${TUBOS[c].corta}). Clic o E para ABRIR` + (rota ? ' — ojo: sigue reventada' : '');
      },
    });
    golpe.rotation.x = Math.PI / 2;
    // la forma, en grande en el centro del volante (gira con él) y con borde claro para que se lea sobre el metal
    const tapa = new THREE.Group(); tapa.position.z = -lado * 0.03; g.add(tapa); if (lado > 0) tapa.rotation.y = Math.PI;
    pon(new THREE.Mesh(formaGeo(c, 0.1), new THREE.MeshBasicMaterial({ color: 0xece4cc })), 0, 0, 0, tapa);
    const signo = pon(new THREE.Mesh(formaGeo(c, 0.078), new THREE.MeshBasicMaterial({ color: COLOR[c] })), 0, 0, 0.002, tapa);
    if (c === 'amarilla') tapa.children.forEach((m) => { m.rotation.z = Math.PI / 2; });   // el triángulo, de pie
    const pl = placa(`${FORMA[c].signo} VÁLVULA ${TUBOS[c].nombre} ${FORMA[c].signo}`, 0.62, 0.11, { color: '#' + new THREE.Color(COLOR[c]).offsetHSL(0, 0, 0.12).getHexString() }), plGris = placa('VÁLVULA ?', 0.62, 0.11, { color: '#9a9a9a' });
    const bajo = zonaDe(v.x, v.n).id === 'BODEGA';   // en la bodega el techo es bajo: la placa, debajo del volante
    for (const q of [pl, plGris]) { q.position.set(v.x, yV + (bajo ? -0.27 : 0.27), zV - lado * 0.02); q.rotation.y = lado < 0 ? 0 : Math.PI; escena.add(q); }
    // banderín que sale de la pared, de canto a ella: se lee desde las dos puntas del pasillo (el volante, de lejos, se ve de canto)
    const ban = new THREE.Group(); ban.position.set(v.x, yV + (bajo ? -0.34 : 0.38), zV - lado * 0.32); escena.add(ban);
    for (const r of [Math.PI / 2, -Math.PI / 2]) { const q = placa(`${FORMA[c].signo} ${TUBOS[c].nombre}`, 0.5, 0.16, { color: '#' + new THREE.Color(COLOR[c]).offsetHSL(0, 0, 0.12).getHexString() }); q.rotation.y = r; q.position.x = r > 0 ? 0.004 : -0.004; ban.add(q); }
    pon(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.32), gris(0.4)), 0, 0.09, lado * 0.16, ban);
    const no = nota([`Corta la tubería ${TUBOS[c].nombre}`, `(revienta en ${[...new Set(TUBOS[c].revienta.map((s) => zonaDe(s.x, s.n).id))].join(' o ')})`, `Cerrada: ${TUBOS[c].corta}`], 0.46, 0.24, { giro: 0.03 });
    no.position.set(v.x + (v.n === 1 && zonaDe(v.x, 1).id === 'SENTINA' ? 0.45 : 0.5), yV, zV - lado * 0.02); no.rotation.y = lado < 0 ? 0 : Math.PI; escena.add(no);
    volantes[c] = g;
    let giro = 0;
    anim.push((e, t, dt) => {
      const cerrada = !e.valvulas[c], objetivo = cerrada ? Math.PI * 3 : 0;   // tres vueltas para cerrarla
      giro += Math.sign(objetivo - giro) * Math.min(Math.abs(objetivo - giro), dt * 12); g.rotation.z = giro;
      const sc = sinColor(e, c);
      aro.material.color.set(sc ? 0x8a8a8a : COLOR[c]); pl.visible = !sc; plGris.visible = sc; no.visible = !sc; tapa.visible = ban.visible = !sc;   // sin color, tampoco forma (es la gracia de la chapuza)
      // cerrada sin avería: el volante parpadea (alguien la tiene que abrir)
      const olvido = cerrada && !e.averias.some((a) => a.tipo === 'tubo' && a.color === c);
      aro.material.emissive.set(olvido && Math.sin(t * 5) > 0 ? 0x603000 : sc ? 0x000000 : COLOR[c]); aro.material.emissiveIntensity = olvido ? 1 : 0.35;   // algo de luz propia: el color se ve a oscuras
    });
  }

  // ---------- el soldador, en el banco de taller de la BODEGA ----------
  const soldador = () => {
    if (TENSION) return soldadorNuevo();
    const g = new THREE.Group();
    pon(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.12), gris(0.3)), 0, 0, 0, g);
    const boq = pon(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 0.26, 10), gris(0.6)), 0.17, 0.03, 0, g); boq.rotation.z = Math.PI / 2;
    pon(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.05), gris(1, { color: 0xc0463a })), -0.05, -0.1, 0, g);
    return g;
  };
  const enBanco = soldador(); enBanco.position.set(BANCO.x, YB + 0.88, 1.2); enBanco.rotation.y = -0.4; escena.add(enBanco);
  const cargas = [0, 1, 2].map((n) => vestir(pon(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 10), gris(1, { color: 0x6a8a5a })), BANCO.x + 0.25 + n * 0.08, YB + 0.86, 1.3), 'carga'));
  registra(pon(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.35, 0.4), invisible), BANCO.x, YB + 0.95, 1.2), {
    id: 'soldador', cerca: BANCO.x, zona: 'BODEGA',
    accion: (e) => (yoLlevo(e) === 'soldador' ? { t: 'dejar', h: 'soldador' } : { t: 'coger', h: 'soldador' }),
    rotulo: (e) => {
      if (yoLlevo(e) === 'soldador') return `Dejar el SOLDADOR en el banco (le quedan ${e.soldador.cargas} cargas)`;
      if (e.jugadores.some((j) => j.lleva === 'soldador')) return 'El soldador no está: lo lleva otro';
      if (yoLlevo(e)) return 'Llevas las manos ocupadas: deja antes lo que llevas';
      return `Coger el SOLDADOR (${e.soldador.cargas} cargas): tuberías con la válvula cerrada (6 s), parches en hondo (4 s), grietas del casco (8 s)`;
    },
  });
  { const pl = placa('SOLDADOR  (E)', 0.6, 0.12); pl.position.set(BANCO.x, YB + 1.3, 1.47); pl.rotation.y = Math.PI; escena.add(pl);
    const no = nota(['SOLDADOR: 3 cargas', 'Tubería: CIERRA ANTES', 'su válvula, suelda', '(mantén E) y ÁBRELA', 'otra vez'], 0.5, 0.34); no.position.set(BANCO.x + 0.62, YB + 1.25, 1.47); no.rotation.y = Math.PI; escena.add(no); }
  anim.push((e) => { enBanco.visible = !e.jugadores.some((j) => j.lleva === 'soldador'); cargas.forEach((c, n) => { c.visible = n < e.soldador.cargas; }); });

  // ---------- reventones: uno por sitio posible, escondidos hasta que revienta ----------
  for (const c of COLORES) TUBOS[c].revienta.forEach((s, k) => {
    const p = puntoEn(c, s.x, s.n), g = new THREE.Group(); g.position.set(p[0], p[1], p[2]); escena.add(g);
    const lado = p[2] < 0 ? -1 : 1;
    // la JUNTA (brida con tornillos) donde puede reventar: se ve siempre, así la fuga sale de un sitio que tiene sentido
    const junta = new THREE.Group(); junta.position.set(p[0], p[1], p[2]); escena.add(junta);
    const brida = pon(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 14), gris(0.3, { metalness: 0.6 })), 0, 0, 0, junta); brida.rotation.z = Math.PI / 2;
    for (let n = 0; n < 6; n++) { const a = (n / 6) * Math.PI * 2; pon(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.018), gris(0.6, { metalness: 0.7 })), 0, Math.cos(a) * 0.068, Math.sin(a) * 0.068, junta); }
    const chorro = fugaVista(p[1] - SUELO_Y[s.n] + (zonaDe(s.x, s.n).id === 'SENTINA' ? 1.1 : 0), lado); g.add(chorro);   // (la sentina tiene el suelo más bajo)
    const roto = pon(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), gris(0.1)), 0, 0, 0, g); roto.rotation.y = Math.PI / 2;
    const cart = placa(`¡TUBERÍA ${TUBOS[c].nombre} REVENTADA!`, 0.95, 0.15, { color: '#fff', fondo: '#5a0f0a' });
    const cartGris = placa('¡TUBERÍA REVENTADA!', 0.95, 0.15, { color: '#fff', fondo: '#5a0f0a' });
    for (const q of [cart, cartGris]) { q.position.set(0.75, s.n === 1 && zonaDe(s.x, 1).id === 'SENTINA' ? -0.2 : -0.3, -lado * 0.1); q.rotation.y = lado < 0 ? 0 : Math.PI; g.add(q); }   // al lado del chorro, no dentro
    const golpe = registra(pon(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.6), invisible), 0, -0.35, -lado * 0.2, g), {
      id: `tubo-${c}-${k}`, cerca: p[0], zona: zonaDe(s.x, s.n).id, mantener: true, sinHalo: true,

      accion: (e) => { const av = e.averias.find((a) => a.tipo === 'tubo' && a.color === c && Math.abs(a.x - s.x) < 0.1); return av ? { t: 'soldar', id: av.id } : { t: 'nada' }; },
      rotulo: (e) => {
        const av = e.averias.find((a) => a.tipo === 'tubo' && a.color === c && Math.abs(a.x - s.x) < 0.1);
        const nom = sinColor(e, c) ? 'Tubería (sin color en la válvula)' : `Tubería ${TUBOS[c].nombre}`;
        if (!av) return `${nom} (${TUBOS[c].uso}): bien`;
        if (e.valvulas[c]) return `¡${nom.toUpperCase()} REVENTADA! Sale agua a presión: primero CIERRA su válvula (${sinColor(e, c) ? 'una de las dos sin color' : zonaDe(TUBOS[c].valvula.x, TUBOS[c].valvula.n).id})`;
        if (yoLlevo(e) !== 'soldador') return `${nom} reventada y cerrada: trae el SOLDADOR del banco de la BODEGA`;
        if (!e.soldador.cargas) return 'Al soldador no le quedan cargas';
        return `SOLDAR la ${nom.toLowerCase()}: mantén clic o E (${Math.round(av.progreso * 100)} %). Luego, ¡ABRE la válvula!`;
      },
    });
    anim.push((e, t) => {
      const av = e.averias.find((a) => a.tipo === 'tubo' && a.color === c && Math.abs(a.x - s.x) < 0.1), sale = av && e.valvulas[c];
      g.visible = !!av; golpe.visible = true;
      const sc = sinColor(e, c); cart.visible = !!av && !sc; cartGris.visible = !!av && sc;
      chorro.userData.animar(t, sale ? 1 : 0);
      roto.material.emissive?.set(av && !sale && av.progreso > 0 ? (Math.sin(t * 40) > 0 ? 0xffc060 : 0x402000) : 0x000000);
    });
  });

  // ---------- parches puestos en hondo: una chapa con su cuenta atrás; se sueldan encima ----------
  const parches = [0, 1, 2, 3].map((k) => {
    const g = new THREE.Group(); escena.add(g); g.visible = false;
    const chapa = pon(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.03), gris(0.55, { emissive: 0x000000 })), 0, 1.55, 0, g);
    const cart = placa('PARCHE EN HONDO: ¡SUÉLDALO!', 0.9, 0.13, { color: '#fff', fondo: '#6a3a0a' }); cart.position.set(0, 1.95, 0); g.add(cart);
    registra(chapa, {
      id: 'parche-hondo-' + k, cerca: 0, mantener: true, zona: '',
      accion: (e) => { const pa = e.parches[k]; return pa ? { t: 'soldar', id: pa.id } : { t: 'nada' }; },
      rotulo: (e) => { const pa = e.parches[k]; if (!pa) return ''; const queda = Math.max(0, pa.salta - e.t).toFixed(0); return yoLlevo(e) === 'soldador' ? `SOLDAR ENCIMA DEL PARCHE: mantén clic o E (salta en ${queda} s)` : `Parche puesto en hondo: salta en ${queda} s si no se suelda encima (soldador en la BODEGA)`; },
    });
    return { g, chapa };
  });
  anim.push((e, t) => parches.forEach(({ g, chapa }, k) => {
    const pa = e.parches[k]; g.visible = !!pa; if (!pa) return;
    const n = pa.n ?? 0, sent = zonaDe(pa.x, n).id === 'SENTINA', lado = pa.lado ?? 1;
    g.position.set(pa.x, SUELO_Y[n] + (sent ? -1.1 : 0), sent ? lado * 0.4 : lado * 1.28); g.rotation.y = lado < 0 ? 0 : Math.PI;

    chapa.userData.cerca = pa.x; chapa.userData.zona = zonaDe(pa.x, n).id; chapa.userData.zonaId = chapa.userData.zona;
    chapa.material.emissive.set(pa.salta - e.t < 20 && Math.sin(t * 8) > 0 ? 0x803000 : 0x000000);
  }));

  // ---------- la puerta del camarote (lado del timón): solo con la chapuza; se cierra sola ----------
  const hoja = pon(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.0, 0.92), gris(0.38)), PUERTA_X, 1.0, 0); hoja.visible = false;
  for (const s of [-1, 1]) {   // se empuja desde los dos lados: una zona de golpe en cada cara
    registra(pon(new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.92), invisible), s * 0.06, 0, 0, hoja), { id: 'puerta-camarote' + s, cerca: PUERTA_X, zona: s < 0 ? 'TIMÓN' : 'CAMAROTE', accion: { t: 'puerta' }, rotulo: 'La PUERTA se ha cerrado sola: clic o E para empujarla' });
    const pl = placa('PUERTA: SE CIERRA SOLA', 0.7, 0.1); pl.position.set(s * 0.04, 0.6, 0); pl.rotation.y = s * Math.PI / 2; hoja.add(pl);
  }
  anim.push((e) => { hoja.visible = !!e.puerta?.cerrada; });


  // ---------- el soldador en la mano ----------
  const mano = { soldador: (() => { const g = soldador(); g.scale.setScalar(0.9); g.rotation.set(0.1, 0.5, 0); return g; })() };
  let antes = 0;
  return {
    mano,
    animar(e, t) { const dt = Math.min(0.1, t - antes || 0); antes = t; for (const f of anim) f(e, t, dt); },
    // los parches y la puerta se pueden apuntar desde cualquier zona cercana (su zona cambia según dónde estén)
  };
}
