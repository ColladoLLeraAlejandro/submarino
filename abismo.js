// Submarino · el abismo (10-12): el camino hasta el pecio deja de ser un fondo vacío. Sitios que se reconocen, a los lados
// de la ruta, y que casi nunca se ven enteros: se adivinan por los puntos de luz viva que crecen encima.
//   x ≈ 70    el COSTILLAR de algo enorme, medio enterrado (a babor)
//   x 112–150 un CAMPO DE MINAS viejas, flotando de sus cadenas (a los dos lados)
//   x ≈ 205   OTRO SUBMARINO como el tuyo, muerto y escorado; de vez en cuando parpadea una luz dentro (a estribor)
//   x ≈ 252   CHIMENEAS de roca con brasa en la boca y burbujas (a babor)
// y, por todo el fondo y las paredes del cañón, manchas de luz viva que laten despacio: por el periscopio dibujan el
// relieve. De buzo, además, las burbujas de tu propio aire subiendo por delante del cristal.
// Solo dibujo: no se pisa, no choca y el sonar no lo ve. Las reglas siguen en logica.js y buzo.js.
import * as THREE from 'three';
import { alturaVista, fundir, barcoFuera, BARCO } from './mar.js';

const { PI, sin, cos, abs, min, max } = Math;

export function montarAbismo(escena, sem) {
  let s0 = (sem * 31 + 17) | 0; const R = () => { s0 = (s0 * 1664525 + 1013904223) | 0; return ((s0 >>> 0) % 100000) / 100000; }, entre = (a, b) => a + R() * (b - a);
  const raiz = new THREE.Group(); escena.add(raiz);
  const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0.1, ...o });
  const pon = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  const suelo = (x, z) => alturaVista(x, z, sem);
  const vivos = [];   // puntos de luz viva: x, y, z
  const vivo = (x, y, z, n = 1, r = 0.3) => { for (let i = 0; i < n; i++) vivos.push(x + entre(-r, r), y + entre(-r, r) * 0.5, z + entre(-r, r)); };

  // ------------------------------------------------------------ el costillar
  {
    const g = new THREE.Group(), hueso = M(0xb4b09a, { roughness: 0.8 }), X = 70, Z = -13.5; g.position.set(X, suelo(X, Z) - 0.25, Z); g.rotation.y = 0.28; g.rotation.z = 0.04;
    const N = 11, radio = (k) => 2.3 * (1 - 0.6 * Math.pow(k, 1.4)) * (0.75 + 0.25 * sin(k * PI + 0.4));
    const lomo = []; for (let i = 0; i < N; i++) { const k = i / (N - 1), r = radio(k), x = -7 + k * 14, rota = i === 4 || i === 8;   // dos costillas rotas
      for (const lado of [-1, 1]) { const arco = rota && lado > 0 ? PI * 0.2 : PI * 0.47, c = pon(g, new THREE.TorusGeometry(r, 0.075 + 0.03 * (1 - k), 5, 12, arco), hueso, x, 0, 0); c.rotation.y = lado * PI / 2 + (R() - 0.5) * 0.12; }
      lomo.push(new THREE.Vector3(x, r - 0.02, 0)); }
    pon(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lomo), 30, 0.17, 6), hueso);
    for (const p of lomo) pon(g, new THREE.SphereGeometry(0.24, 7, 5), hueso, p.x, p.y, 0);
    const craneo = pon(g, new THREE.SphereGeometry(1, 10, 7), hueso, -8.9, 1.15, 0); craneo.scale.set(1.9, 0.85, 1.15); craneo.rotation.z = -0.25;
    for (const lado of [-1, 1]) { const q = pon(g, new THREE.ConeGeometry(0.22, 4.6, 6), hueso, -11.6, 0.42, lado * 0.75); q.rotation.z = PI / 2 + 0.06; q.rotation.y = lado * 0.13; }
    { const f = fundir(g); f.position.copy(g.position); f.rotation.copy(g.rotation); raiz.add(f); } g.updateMatrixWorld(true);
    for (const p of lomo) { const v = p.clone().applyMatrix4(g.matrixWorld); vivo(v.x, v.y + 0.2, v.z, 3, 0.35); }
    for (let n = 0; n < 26; n++) vivo(X + entre(-9, 8), suelo(X, Z) + entre(0.1, 0.5), Z + entre(-2.6, 2.6));
    const l = new THREE.PointLight(0x4fd8c4, 9, 17, 1.3); l.position.set(X, suelo(X, Z) + 3.2, Z + 0.5); raiz.add(l);
  }

  // ------------------------------------------------------------ el campo de minas
  const minas = [];
  {
    const hierro = M(0x2a2e2a, { roughness: 0.75, metalness: 0.35 }), cuerno = new THREE.CylinderGeometry(0.045, 0.06, 0.26, 5), bola = new THREE.SphereGeometry(0.58, 12, 9);
    for (let n = 0; n < 9; n++) { const x = 112 + n * 4.6 + entre(-1.2, 1.2), z = (n % 2 ? 1 : -1) * entre(8.5, 19), y0 = suelo(x, z), h = entre(4.5, 13);
      const pie = new THREE.Group(); pie.position.set(x, y0, z); raiz.add(pie);
      const g = new THREE.Group(); pon(g, new THREE.BoxGeometry(0.7, 0.3, 0.7), hierro, 0, 0.1, 0).rotation.y = R() * 3;
      pon(g, new THREE.CylinderGeometry(0.022, 0.022, h, 4), hierro, 0, h / 2, 0);
      pon(g, bola, hierro, 0, h + 0.5, 0); pon(g, new THREE.TorusGeometry(0.59, 0.035, 4, 16), hierro, 0, h + 0.5, 0).rotation.x = PI / 2;
      for (let k = 0; k < 9; k++) { const a = k < 4 ? k * PI / 2 + 0.4 : k < 8 ? k * PI / 2 : 0, e = k < 4 ? 0.75 : k < 8 ? -0.25 : PI / 2, d = new THREE.Vector3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); const c = pon(g, cuerno, hierro, d.x * 0.66, h + 0.5 + d.y * 0.66, d.z * 0.66); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); }
      const f = fundir(g); pie.add(f); minas.push({ pie, f: R() * 6, v: entre(0.25, 0.5) });
      if (n % 3 === 0) vivo(x, y0 + h + 1.15, z, 3, 0.2); vivo(x, y0 + 0.3, z, 4, 0.7);
    }
  }

  // ------------------------------------------------------------ el otro submarino
  let ventana = null, luzVentana = null;
  {
    const X = 205, Z = 15.5, y0 = suelo(X, Z), g = new THREE.Group(); g.position.set(X, y0 + 1.15, Z); g.rotation.set(0.5, 0.45, -0.2);
    const b = barcoFuera(), muerto = M(0x2c312c, { roughness: 0.95, metalness: 0.2 }), cuenca = new THREE.MeshBasicMaterial({ color: 0x010203 });
    b.traverse((o) => { if (!o.isMesh) return; if (o.material.blending === THREE.AdditiveBlending) { o.visible = false; return; } o.material = o.material.isMeshBasicMaterial ? cuenca : muerto; });
    g.add(b); raiz.add(g); g.updateMatrixWorld(true);
    // una luz que aún parpadea dentro, en un ojo de buey del costado que mira a la ruta
    ventana = pon(g, new THREE.CircleGeometry(0.33, 12), new THREE.MeshBasicMaterial({ color: 0xffb24a, fog: false, transparent: true, opacity: 0, side: THREE.DoubleSide }), 2.0, BARCO.eje + 1.2, -(BARCO.R - 0.25));
    luzVentana = new THREE.PointLight(0xffb24a, 0, 14, 1.3); luzVentana.position.set(2.0, BARCO.eje + 1.0, -(BARCO.R + 1.6)); g.add(luzVentana);
    ventana.lookAt(ventana.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, -1).applyQuaternion(g.quaternion)));
    for (let n = 0; n < 34; n++) { const v = new THREE.Vector3(entre(-10, 11), BARCO.eje + BARCO.R * entre(0.55, 1.0), entre(-1.6, 1.6)).applyMatrix4(g.matrixWorld); vivo(v.x, v.y, v.z); }
    for (let n = 0; n < 14; n++) vivo(X + entre(-11, 11), y0 + entre(0.1, 0.4), Z + entre(-5, 3));
  }

  // ------------------------------------------------------------ las chimeneas
  const brasas = [];
  let luzBrasa = null;
  {
    const X = 252, Z = -12.5, roca = M(0x1a1d1c, { roughness: 1, flatShading: true }), g = new THREE.Group(), bocas = [];
    for (const [dx, dz, h, r] of [[0, 0, 9.5, 2.1], [2.4, 1.3, 6.2, 1.5], [-2.2, 1.0, 4.4, 1.3], [0.8, -2.3, 7.4, 1.7], [-3.4, -1.8, 3.0, 1.2], [4.2, -1.1, 3.8, 1.1]]) {
      const geo = new THREE.CylinderGeometry(r * 0.24, r, h, 7, 4), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 + 0.22 * sin(p.getX(i) * 5 + y * 3.1 + dx) + 0.12 * cos(p.getZ(i) * 7 + y * 2); p.setX(i, p.getX(i) * k + 0.12 * sin(y * 1.7 + dz)); p.setZ(i, p.getZ(i) * k); } geo.computeVertexNormals();
      const y0 = suelo(X + dx, Z + dz); pon(g, geo, roca, X + dx, y0 + h / 2 - 0.3, Z + dz); bocas.push([X + dx + 0.12 * sin(h * 0.85 + dz), y0 + h - 0.3, Z + dz, r * 0.24]);
    }
    raiz.add(fundir(g));
    for (const [x, y, z, r] of bocas) { const m = pon(raiz, new THREE.SphereGeometry(r * 0.8, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff4a18, fog: false, transparent: true, opacity: 0.8 }), x, y - r * 0.2, z); m.scale.y = 0.45; brasas.push(m); vivo(x, y - 1.2, z, 2, 0.9); }
    luzBrasa = new THREE.PointLight(0xff4a18, 12, 20, 1.3); luzBrasa.position.set(X + 0.6, suelo(X, Z) + 7.6, Z + 1.6); raiz.add(luzBrasa);
    var BOCAS = bocas;
  }

  // ------------------------------------------------------------ luz viva por todo el fondo y por las paredes del cañón
  for (let n = 0; n < 560; n++) { const x = entre(8, 420), pared = R() < 0.35, z = (R() < 0.5 ? -1 : 1) * (pared ? entre(33, 46) : entre(3.5, 31)); if (x > 284 && x < 356 && abs(z) < 9) continue;
    const k = 3 + Math.floor(R() * 10), ab = entre(0.5, 2.4); for (let i = 0; i < k; i++) { const xx = x + entre(-ab, ab), zz = z + entre(-ab, ab); vivos.push(xx, suelo(xx, zz) + entre(0.06, 0.3), zz); } }
  const uni = { uT: { value: 0 }, uTam: { value: 9 }, uB: { value: new THREE.Vector4(0, 0, 0, -99) } };
  {
    const n = vivos.length / 3, sem2 = new Float32Array(n); for (let i = 0; i < n; i++) sem2[i] = R();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(vivos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sem2, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS; uniform float uT, uTam; varying float vA; varying float vS;
        void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = -mv.z, late = sin(uT * (0.35 + aS * 0.5) + aS * 40.0);
          gl_PointSize = clamp(uTam * (2.2 + aS * 2.6) / max(0.3, d), 2.2, 9.0);
          vA = (0.3 + 0.7 * late * late) * (1.0 - smoothstep(30.0, 70.0, d)) * smoothstep(0.8, 3.5, d); vS = aS; }`,
      fragmentShader: `varying float vA; varying float vS; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float k = 1.0 - d; gl_FragColor = vec4(mix(vec3(0.3, 1.0, 0.8), vec3(0.45, 0.75, 1.0), vS), vA * k); }` }));
    m.frustumCulled = false; raiz.add(m);
  }
  // burbujas: las de las chimeneas (siempre) y las de tu aire (uB: dónde y cuándo soltaste la última bocanada)
  {
    const pos = [], sm = [], tp = [];
    for (const [x, y, z] of BOCAS) for (let i = 0; i < 12; i++) { pos.push(x, y, z); sm.push(R()); tp.push(0); }
    for (let i = 0; i < 22; i++) { pos.push(0, 0, 0); sm.push(R()); tp.push(1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(sm, 1)); g.setAttribute('aT', new THREE.Float32BufferAttribute(tp, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aS; attribute float aT; uniform float uT, uTam; uniform vec4 uB; varying float vA;
        void main() { float s = aS * 71.0; vec3 p; float tam;
          if (aT < 0.5) { float v = fract(uT * (0.12 + 0.1 * fract(s)) + aS); p = position + vec3(sin(s + uT * 1.3) * 0.25 * v + sin(s * 3.0) * 0.15, 7.0 * v, cos(s * 1.7 + uT) * 0.25 * v); vA = (1.0 - v) * 0.5; tam = 1.2 + 1.6 * fract(s * 1.3); }
          else { float edad = uT - uB.w - aS * 0.5; float v = clamp(edad / 2.6, 0.0, 1.0); p = uB.xyz + vec3(sin(s) * (0.05 + 0.22 * v) + 0.04 * sin(uT * 6.0 + s), 1.5 * v + 0.25 * v * fract(s * 1.9), cos(s * 1.7) * (0.05 + 0.22 * v)); vA = edad < 0.0 || edad > 2.6 ? 0.0 : (1.0 - v) * 0.4; tam = 1.0 + 1.9 * fract(s * 2.3); }
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uTam * tam / max(0.08, -mv.z), 1.5, 26.0); vA *= 1.0 - smoothstep(18.0, 34.0, -mv.z); }`,
      fragmentShader: `varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float aro = smoothstep(0.45, 0.9, d) * (1.0 - smoothstep(0.9, 1.0, d)) + 0.25 * (1.0 - d); gl_FragColor = vec4(vec3(0.75, 0.92, 1.0), vA * aro); }` }));
    m.frustumCulled = false; raiz.add(m);
  }
  let pideBurbujas = 0, ultima = -99; globalThis.__burbujas = () => { pideBurbujas++; };   // sonido.js avisa de cada bocanada, para que se vean cuando se oyen
  const adelante = new THREE.Vector3();
  return {
    quitar() { escena.remove(raiz); },
    // cam: la cámara de fuera; buzo: true si se mira con los ojos del buzo (entonces hay burbujas propias)
    animar(cam, t, alto, buzo) {
      uni.uT.value = t; uni.uTam.value = alto * 0.0115;
      for (const m of minas) { m.pie.rotation.z = sin(t * m.v + m.f) * 0.035; m.pie.rotation.x = cos(t * m.v * 0.7 + m.f) * 0.03; }
      const k = 0.7 + 0.3 * sin(t * 2.1) * sin(t * 0.7); for (const b of brasas) b.material.opacity = 0.5 + 0.4 * k; luzBrasa.intensity = 9 + 5 * k;
      // la ventana del submarino muerto: casi siempre apagada; cada tanto, unos segundos de luz que duda
      const fase = (t * 0.085) % 1; ventana.material.opacity = (globalThis.__ventanaFija ?? fase > 0.8) ? (sin(t * 31) * sin(t * 13.7) > -0.2 ? 0.85 : 0.1) * min(1, abs(fase - 0.8) * 20) : 0; luzVentana.intensity = ventana.material.opacity * 9;   // (__ventanaFija: para las fotos)
      if (buzo && (pideBurbujas || t - ultima > 4.2)) { pideBurbujas = 0; ultima = t; cam.getWorldDirection(adelante); uni.uB.value.set(cam.position.x + adelante.x * 0.35, cam.position.y - 0.16, cam.position.z + adelante.z * 0.35, t); } else if (!buzo) pideBurbujas = 0;
    },
  };
}
