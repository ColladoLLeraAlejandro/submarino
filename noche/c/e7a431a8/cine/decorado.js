// Los dos decorados de las cinemáticas: la superficie y el fondo. Escenas propias, con su luz, su sombra y su foco de cámara.
import * as THREE from 'three';
import { crearClima, material, vestir, foco, apagaFocos, crearSombra, imagenDe, COMUN, FOCOS } from './luz.js';
import { crearMar, montarSub, modelosFuera, aguaA, FAROS, crearNieve } from '../vista/mar.js';
import { crearOceano, crearSalpicon, crearLluvia, ola } from './oceano.js';

export { ola, foco, apagaFocos, aguaA, FAROS, FOCOS };
const V = THREE.Vector3, v = (x, y, z) => new V(x, y, z), raiz = new URL('../', import.meta.url).href;
export function cabo(clima, r = 0.05, x = {}) { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1, true), material(clima, null, { color: [0.05, 0.05, 0.048], rug: 0.5, met: 0.5, sombra: true, ...x })), d = v(); m.frustumCulled = false; m.entre = (a, b) => { d.subVectors(b, a); const l = d.length(); m.scale.set(r, l, r); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); }; return m; }
const UP = v(0, 1, 0);
export const tex = (nombre, color) => imagenDe(`${raiz}../../modelos/tex/${nombre}.webp`, color, 8);

// ---- superficie: noche de temporal o amanecer
export async function crearSuperficie(cargar) {
  const M = await modelosFuera(cargar, true), escena = new THREE.Scene(), clima = crearClima(), mar = crearOceano(clima, { sombra: true }), X = { sombra: true }; escena.add(mar.grupo); clima.uLejos.value = 160;
  const barco = new THREE.Group(), pieza = (n, p, y = {}) => { const o = M(n), m = new THREE.Mesh(o.geometry, material(clima, o.material, { ...X, ...y })); m.name = n; p.add(m); return m; };
  pieza('barco', barco); const pluma = pieza('pluma', barco); pluma.position.set(-8, 11.7, -5); pluma.rotation.y = Math.PI / 2; escena.add(barco); const gancho = pieza('gancho', escena);
  const brillos = []; { const t = new THREE.DataTexture(new Uint8Array(64 * 64 * 4).map((_, i) => { const k = i >> 2, a = (k % 64) / 31.5 - 1, b = (k >> 6) / 31.5 - 1, r = Math.hypot(a, b); return i % 4 === 3 ? 255 : 255 * Math.min(1, Math.max(0, 1 - r) ** 3 * 0.25 + Math.exp(-r * r * 140) + 0.12 * Math.max(0, 1 - Math.abs(b) * 26) * Math.max(0, 1 - Math.abs(a)) ** 2); }), 64, 64); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; for (const [x, y, z, s, c] of [[-4, 13.2, -7.2, 7, [1, .9, .72]], [6.2, 13.2, 6.4, 5, [1, .9, .72]], [-34, 13, -5, 4, [1, .85, .6]], [18.2, 28, 0, 2.2, [1, .1, .05]], [18.2, 25.8, 0, 1.6, [1, 1, .9]]]) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color(...c).multiplyScalar(2.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); p.position.set(x, y, z); p.scale.setScalar(s); p.renderOrder = 45; barco.add(p); brillos.push(p); } }
  const sub = montarSub(M, clima, X); escena.add(sub.grupo);
  const izada = new THREE.Group(); escena.add(izada); const cabos = Array.from({ length: 6 }, (_, i) => { const c = cabo(clima, i < 4 ? 0.05 : 0.045); izada.add(c); return c; }); const OJAL = [[2.6, 5.6, -2.05], [2.6, 5.6, 2.05], [20, 5.6, -2.05], [20, 5.6, 2.05]];
  const lluvia = crearLluvia(clima); escena.add(lluvia); const chof = [crearSalpicon(clima, 1100), crearSalpicon(clima, 700)]; escena.add(...chof); const sombra = crearSombra(2048);
  // agua que chorrea del casco al salir
  const chorros = crearSalpicon(clima, 600); escena.add(chorros);
  const P = v(), Q = v(), A = v(), B = v();
  const o = {
    escena, sombra, clima, mar, barco, pluma, gancho, sub, izada, lluvia, chof, chorros, M, ola, brillos, que: 0, ocultar: () => [mar.grupo, lluvia, ...chof, chorros, sub.cristal, ...brillos],
    noche() { const c = clima; c.uSigma.value.set(0.0032, 0.0030, 0.0028); c.uCielo.value.set(0.010, 0.016, 0.026); c.uHor.value.set(0.040, 0.054, 0.070); c.uFondo.value.set(0.003, 0.005, 0.007); c.uSolD.value.set(0.55, 0.42, -0.72).normalize(); c.uSolC.value.set(0.030, 0.040, 0.058); c.uHalo.value = 0.7; c.uArr.value.set(0.055, 0.075, 0.105); c.uAba.value.set(0.010, 0.015, 0.021); c.uTurbio.value = 0.00055; c.uMota.value = 0.9; c.uMojado.value = 1; c.uCerca.value = 0; mar.u.uDia.value = 0; mar.u.uNube.value = 0.78; mar.u.uNubeC.value.set(0.020, 0.027, 0.036); mar.u.uBravo.value = 1; mar.u.uDisco.value = 0; mar.u.uAgua.value.set(0.003, 0.012, 0.015); lluvia.visible = true; barco.visible = pluma.visible = gancho.visible = izada.visible = true; o.que = 0; },
    alba(k = 1) { const c = clima; c.uSigma.value.set(0.0011, 0.0013, 0.0016); c.uCielo.value.set(0.10, 0.17, 0.27).multiplyScalar(k); c.uHor.value.set(0.62, 0.40, 0.26).multiplyScalar(k); c.uFondo.value.set(0.03, 0.05, 0.06).multiplyScalar(k); c.uSolD.value.set(0.93, 0.085, -0.36).normalize(); c.uSolC.value.set(4.6, 2.5, 1.15).multiplyScalar(k); c.uHalo.value = 1.0; c.uArr.value.set(0.17, 0.21, 0.29).multiplyScalar(k); c.uAba.value.set(0.07, 0.06, 0.055).multiplyScalar(k); c.uTurbio.value = 0; c.uMojado.value = 0.8; c.uCerca.value = 0; apagaFocos(c); mar.u.uDia.value = 1; mar.u.uNube.value = 0.56; mar.u.uNubeC.value.set(0.16, 0.13, 0.16); mar.u.uBravo.value = 0.42; mar.u.uDisco.value = 1; mar.u.uAgua.value.set(0.010, 0.045, 0.05); lluvia.visible = false; barco.visible = pluma.visible = gancho.visible = izada.visible = false; o.que = FOCOS; },
    // focos del barco grúa: 0 el de la banda (con sombra), 1 el de la punta de la pluma, 2 el de popa
    focosBarco(k = 1, hacia = P.set(-20, 8, -26)) { apagaFocos(clima); barco.updateMatrixWorld(); A.set(-4, 13.2, -7.6).applyMatrix4(barco.matrixWorld); foco(clima, 0, A, B.subVectors(hacia, A), [1, 0.88, 0.68], 5200 * k, 0.72, 1, 0.75); A.set(-8, 28.6, -26).applyMatrix4(barco.matrixWorld); foco(clima, 1, A, B.set(-0.15, -1, 0.02), [0.95, 0.95, 0.9], 2300 * k, 0.62, 0.55, 0.5); A.set(6.2, 13.2, 6.4).applyMatrix4(barco.matrixWorld); foco(clima, 2, A, B.set(-0.75, -0.5, -0.3), [1, 0.85, 0.62], 1500 * k, 0.8, 0.4); },
    // el barco grúa en la mar y nuestro barco colgando a la altura y, con vaivén
    colocar(t, y, { mece = 1, suelto = 0 } = {}) {
      const a = ola(0, 0, t), b = ola(30, 0, t), c = ola(-30, 0, t), d = ola(0, 8, t), e = ola(0, -8, t); barco.position.y = -3.0 + (a.y + b.y + c.y) / 3 * 0.55; barco.rotation.set((d.y - e.y) * 0.020 + 0.02, 0, (b.y - c.y) * 0.010); barco.updateMatrixWorld(); const pt = A.set(-8, 29.4, -26.6).applyMatrix4(barco.matrixWorld);
      const vx = mece * (0.9 * Math.sin(t * 0.62) + 0.3 * Math.sin(t * 1.1 + 1)), vz = mece * (1.1 * Math.sin(t * 0.55 + 2) + 0.35 * Math.sin(t * 1.23)); sub.grupo.rotation.order = 'YXZ'; sub.grupo.rotation.set(0.030 * mece * Math.sin(t * 0.55 + 2.4), 0.05 * mece * Math.sin(t * 0.31), 0.022 * mece * Math.sin(t * 0.62 + 0.4)); sub.grupo.position.set(pt.x - 11.3 + vx, y, pt.z + vz); sub.grupo.updateMatrixWorld();
      const h = P.set(11.3, 15.2, 0).applyMatrix4(sub.grupo.matrixWorld); if (suelto) h.y += suelto; gancho.position.copy(h); gancho.rotation.set(vz * 0.02, t * 0.02, vx * 0.02); Q.copy(h).add(B.set(0, -2.6, 0)); OJAL.forEach((q, i) => { cabos[i].visible = !suelto; cabos[i].entre(B.set(...q).applyMatrix4(sub.grupo.matrixWorld), Q); }); for (const i of [4, 5]) cabos[i].entre(B.copy(h).add(D.set(0, 0.8, i === 4 ? -0.3 : 0.3)), E.copy(pt).add(D.set(0, 0, i === 4 ? -0.3 : 0.3)));
    },
    flotar(t, hund = 0, x = 0, z = 0, rumbo = 0) { const a = ola(x + 10, z, t, mar.u.uBravo.value), b = ola(x - 10, z, t, mar.u.uBravo.value), c = ola(x, z + 4, t, mar.u.uBravo.value), d = ola(x, z - 4, t, mar.u.uBravo.value); sub.grupo.position.set(x, (a.y + b.y + c.y + d.y) / 4 - 1.5 - hund, z); sub.grupo.rotation.order = 'YXZ'; sub.grupo.rotation.set((c.y - d.y) * -0.05, rumbo, (a.y - b.y) * 0.04); sub.grupo.translateX(-11.3); sub.grupo.updateMatrixWorld(); },
    reloj(t) { clima.uT.value = t; }, pintar(renderer, cam, centro) { mar.seguir(cam); sombra.pintar(renderer, escena, clima, o.que, o.ocultar(), centro || sub.grupo.position.clone().add(P.set(11, 5, 0)), 26); },
  }; const D = v(), E = v(); return o;
}

// ---- tronco de la escotilla, visto desde dentro. Origen en el centro de la boca; se mira hacia +Y
export function crearTronco(M, clima) {
  const g = new THREE.Group(), T = { map: tex('verde_b', true), normalMap: tex('verde_n'), roughnessMap: tex('verde_m'), color: new THREE.Color(1, 1, 1), roughness: 1, metalness: 0 }; for (const t of [T.map, T.normalMap, T.roughnessMap]) t.repeat.set(2, 2.4);
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 3.4, 64, 1, true).translate(0, -1.7, 0), material(clima, T, { side: THREE.BackSide, sombra: true, color: [0.75, 0.8, 0.72] })); g.add(tubo);
  const hier = { map: tex('oxido_b', true), normalMap: tex('oxido_n'), roughnessMap: tex('oxido_m'), color: new THREE.Color(0.7, 0.7, 0.7), roughness: 1, metalness: 0 }, mh = material(clima, hier, { sombra: true }); for (let k = 0; k < 7; k++) { const e = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(-0.17, 0, -0.40), v(-0.165, 0.005, -0.31), v(-0.12, 0.01, -0.295), v(0.12, 0.012, -0.295), v(0.165, 0.005, -0.31), v(0.17, 0, -0.40)]), 28, 0.0135, 9), mh); e.position.y = -0.32 - k * 0.32; e.rotation.z = (k % 3 - 1) * 0.02; g.add(e); }
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.035, 12, 72).rotateX(Math.PI / 2), mh); g.add(aro); const goma = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.014, 10, 72).rotateX(Math.PI / 2), material(clima, null, { color: [0.012, 0.012, 0.012], rug: 0.5, sombra: true })); goma.position.y = 0.02; g.add(goma);
  for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v(0.36, -3.3, 0.14 + k * 0.045), v(0.385, -2, 0.12 + k * 0.045), v(0.365, -0.9, 0.14 + k * 0.04), v(0.38, -0.25, 0.10 + k * 0.03)]), 40, 0.011 + 0.005 * (k & 1), 7), material(clima, null, { color: k === 1 ? [0.09, 0.07, 0.04] : [0.02, 0.02, 0.02], rug: 0.6, sombra: true })); g.add(c); }
  const eje = new THREE.Group(), tapa = new THREE.Mesh(M('sub_escotilla').geometry, material(clima, M('sub_escotilla').material, { sombra: true, side: THREE.DoubleSide })); eje.position.set(0.52, 0.03, 0); eje.add(tapa); g.add(eje);
  const vol = new THREE.Group(); { const r = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.013, 10, 48).rotateX(Math.PI / 2), mh); vol.add(r); for (let k = 0; k < 3; k++) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.15, 8).rotateZ(Math.PI / 2).translate(0.075, 0, 0), mh); q.rotation.y = k * 2.094; vol.add(q); } const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 12).translate(0, 0.06, 0), mh); vol.add(c); } vol.position.set(-0.52, -0.16, 0); eje.add(vol);
  return { grupo: g, abre(a) { eje.rotation.z = -a; }, gira(a) { vol.rotation.y = a; }, eje };
}

// ---- fondo: la misma fosa que se ve desde la cúpula, con nuestro barco por fuera
export async function crearFondo(cargar) {
  const escena = new THREE.Scene(), clima = crearClima(), sombra = crearSombra(1536), mar = await crearMar(cargar, { clima, climaPropio: true, sombra: true, eco: false }); escena.add(mar.grupo); mar.modo('fuera'); mar.viaje(0, 0, 0, 0, 0, 0, 0.016);
  const chafa = { value: 0 }, sub = montarSub(mar.M, clima, { sombra: true, chafa }); escena.add(sub.grupo); const nube = [crearSalpicon(clima, 700), crearSalpicon(clima, 700)]; for (const q of nube) q.u.uBrillo.value = 0.16; escena.add(...nube); let eco = null, ecoG = new THREE.Group(); ecoG.visible = false; escena.add(ecoG);
  import('../vista/eco.js').then((m) => m.crearEco(cargar)).then((e) => { eco = e; vestir(e.grupo, clima, { trans: 0.6, sombra: true }); e.grupo.traverse((q) => { q.frustumCulled = false; }); ecoG.add(e.grupo); }).catch(() => {});
  const sinSombra = () => { const l = []; mar.grupo.traverseVisible((q) => { if (q.isInstancedMesh && (q.material.uniforms?.uOnda?.value.x || q.userData.menudo)) l.push(q); }); return l; };   // lo menudo no echa sombra: era la mitad de los triángulos
  const P = v(), D = v(), Q = new THREE.Quaternion();
  const o = { escena, chafa, sombra, clima, mar, sub, nube, ecoG, get eco() { return eco; }, M: mar.M, que: 0, extra: [],
    agua(prof, dia = 0) { aguaA(clima, prof, dia); clima.uSigma.value.set(0.095, 0.036, 0.032); clima.uArr.value.add(P.set(0.022, 0.080, 0.098)); clima.uAba.value.add(P.set(0.003, 0.012, 0.016)); clima.uHor.value.add(P.set(0.0008, 0.0072, 0.0092)); clima.uCielo.value.add(P.set(0.0014, 0.0125, 0.0165)); clima.uMota.value = 1; clima.uCerca.value = 0; clima.uPing.value.w = -1; },
    faros(k = 1, haz = 1) { sub.grupo.updateMatrixWorld(); sub.grupo.getWorldQuaternion(Q); FAROS.forEach((p, i) => { P.set(...p).applyMatrix4(sub.grupo.matrixWorld); D.set(1, [-0.10, -0.13, -0.05][i], [0.09, -0.14, -0.02][i]).applyQuaternion(Q); foco(clima, i, P, D, [1, 0.84, 0.62], k * [3200, 2900, 1500][i], [0.24, 0.22, 0.42][i], haz * [0.32, 0.32, 0.22][i]); }); sub.luz(k); P.set(26.3, 2.6, 0).applyMatrix4(sub.grupo.matrixWorld); D.set(0.35, -1, 0.05).applyQuaternion(Q); foco(clima, 5, P, D, [1, 0.62, 0.28], 14 * Math.min(1, k + 0.25), 1.35, 0.15); },
    // contra: fría, de arriba y de atrás, para que el hierro se recorte. Y el agua del cine es más clara que la de verdad: aquí se viene a ver
    contra(pos, a, k = 1, haz = 0.12, abre = 0.62) { foco(clima, 3, P.set(...pos), D.set(a[0] - pos[0], a[1] - pos[1], a[2] - pos[2]), [0.55, 0.95, 1.0], 5200 * k, abre, haz, 0.6); },
    reloj(t) { mar.reloj(t); }, pintar(renderer, cam) { mar.cielo.position.copy(cam.position); sombra.pintar(renderer, escena, clima, o.que, [mar.cielo, mar.nieve, ...nube, sub.cristal, ...o.extra, ...sinSombra()]); } };
  return o;
}
// El título, letras sueltas en el agua que solo existen cuando les da la luz
export function crearTitulo(clima, texto = 'SUBMARINO') {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 2048, 256); x.fillStyle = '#fff'; x.font = '500 150px "Avenir Next Condensed", "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const n = texto.length, paso = 2048 / (n + 0.6); [...texto].forEach((l, i) => x.fillText(l, paso * (i + 0.8), 132));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...clima, tTit: { value: t }, uLuz: { value: 0 }, uX: { value: 0 } }, defines: { PASOS: 1 }, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU = uv; vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }',
    fragmentShader: `precision highp float; ${COMUN} varying vec2 vU; varying vec3 vP; uniform sampler2D tTit; uniform float uLuz, uX; void main(){ vec2 u = vU + ( vec2( rui2( vU * vec2( 24.0, 4.0 ) + uT * 0.35 ), rui2( vU * vec2( 24.0, 4.0 ) + 9.0 - uT * 0.3 ) ) - 0.5 ) * vec2( 0.0012, 0.008 ); float a = texture2D( tTit, u ).r; float b = 0.0; for ( int i = -4; i <= 4; i ++ ) b += texture2D( tTit, u + vec2( float( i ) * 0.0022, 0.0 ) ).r + texture2D( tTit, u + vec2( 0.0, float( i ) * 0.016 ) ).r; b /= 18.0;
     float paso = smoothstep( 0.16, 0.0, abs( vU.x - uX ) ), deja = smoothstep( 0.0, 0.10, uX - vU.x ); float g = 0.72 + 0.42 * rui2( vU * vec2( 210.0, 26.0 ) ); vec3 c = vec3( 0.86, 0.90, 0.82 ) * ( a * g * ( 0.55 * deja + 1.6 * paso ) + b * b * 0.35 * paso + b * 0.05 * deja ) * uLuz; gl_FragColor = vec4( c, max( a * 0.0, 0.0 ) );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`, blending: THREE.AdditiveBlending, premultipliedAlpha: true })); m.renderOrder = 60; m.visible = false; m.u = m.material.uniforms; return m;
}
export { crearNieve, material, vestir, montarSub };
