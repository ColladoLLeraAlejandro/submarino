// La implosión del casco: la chapa se arruga (material con `chafa`), la bolsa de aire se cierra y salta, y quedan planchas cayendo.
import * as THREE from 'three';
import { material, COMUN } from './luz.js';
const { sin, cos, exp, min, max, PI } = Math, az = (n) => Math.abs(sin(n * 127.1 + 311.7) * 43758.5453) % 1, sua = (a, b, x) => { x = max(0, min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const N = 54;
export function crearImplosion(fon) {
  const g = new THREE.Group(); g.visible = false; fon.escena.add(g);
  // planchas: dobladas y rotas por los bordes, ninguna igual de grande
  const geo = new THREE.PlaneGeometry(1.5, 1, 7, 5), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), b = Math.abs(x) > 0.7 || Math.abs(y) > 0.45 ? 1 : 0; p.setXYZ(i, x + b * (az(i) - 0.5) * 0.10, y + b * (az(i + 40) - 0.5) * 0.09, 0.42 * x * x - 0.30 * x * y + 0.12 * sin(x * 5 + y * 3)); } geo.computeVertexNormals();
  const chapa = new THREE.InstancedMesh(geo, material(fon.clima, null, { color: [0.15, 0.19, 0.155], rug: 0.55, met: 0.35, side: THREE.DoubleSide, vida: true, verdin: 0.08 }), N), col = new THREE.Color(); for (let i = 0; i < N; i++) chapa.setColorAt(i, col.setRGB(...(i % 5 === 0 ? [1.9, 0.6, 0.35] : i % 3 === 0 ? [2.4, 2.1, 1.5] : [1, 1, 1]))); chapa.frustumCulled = false; g.add(chapa);
  // la burbuja: solo brilla el borde, por dentro se ve el agua
  const uB = { uR: { value: 1 }, uK: { value: 0 } }, bur = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 24), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...fon.clima, ...uB }, defines: { PASOS: 1 },
    vertexShader: `precision highp float; ${COMUN.replaceAll('gl_FragCoord', 'vec4(0.0)')} uniform float uR; varying vec3 vP; void main(){ vec3 q = position; float a = rui( q * 2.2 + uR * 0.5 ) - 0.5 + 0.5 * ( rui( q * 6.0 - uR ) - 0.5 ); vec4 w = modelMatrix * vec4( q * ( 1.0 + a * 0.75 ), 1.0 ); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `precision highp float; ${COMUN} uniform float uK; varying vec3 vP; void main(){ vec3 n = normalize( cross( dFdx( vP ), dFdy( vP ) ) ), d = normalize( vP - cameraPosition ); float f = pow( 1.0 - abs( dot( n, d ) ), 3.0 ), l = pow( max( 0.0, dot( reflect( d, n * -sign( dot( n, d ) ) ), normalize( vec3( 0.2, 0.9, -0.3 ) ) ) ), 24.0 ); gl_FragColor = vec4( vec3( 0.42, 0.72, 0.74 ) * ( f * 0.16 + l * 0.7 ) * uK * exp( -uSigma * distance( vP, cameraPosition ) ), 1.0 );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` })); bur.frustumCulled = false; bur.renderOrder = 30; g.add(bur); fon.extra.push(bur);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  // im: segundos desde el golpe
  g.pon = (im, sub) => {
    g.visible = im > 0; if (im <= 0) return; sub.updateMatrixWorld();
    for (let i = 0; i < N; i++) {
      const x = 1 + 24 * az(i + 1), a = 2 * PI * az(i + 90), s = im, ida = (1 - exp(-s * 2.6)) * (1.4 + 3.6 * az(i + 7)), r = 1.6 + ida, cae = 0.55 * s * s / (1 + 0.55 * s) * (0.8 + 0.9 * az(i + 11));
      P.set(x + (az(i + 5) - 0.5) * ida * 1.4, 1.15 + cos(a) * r, sin(a) * r).applyMatrix4(sub.matrixWorld); P.y -= cae; P.x += 0.35 * sin(s * 1.6 + i) * s * 0.4;
      const v = 5.5 * exp(-s * 1.3) + 0.55, k = (0.4 + 1.25 * az(i + 3) ** 2) * sua(0.05, 0.14, s); M.compose(P, Q.setFromEuler(E.set(a + s * v * (az(i + 13) - 0.5), i + s * v * (az(i + 17) - 0.5), s * v * (az(i + 19) - 0.5) * 1.3)), S.set(max(1e-3, k * (0.7 + 0.9 * az(i + 23))), max(1e-3, k * (0.45 + 0.6 * az(i + 29))), max(1e-3, k))); chapa.setMatrixAt(i, M);
    }
    chapa.instanceMatrix.needsUpdate = true;
    // salta, se cierra de golpe y rebota una vez, más pequeña
    const R = im < 0.10 ? 3.4 * sua(0, 0.10, im) : im < 0.26 ? 3.4 * (1 - ((im - 0.10) / 0.16) ** 2) + 0.15 : im < 0.62 ? 0.15 + 1.9 * sin(PI * (im - 0.26) / 0.36) : 0; bur.visible = R > 0; uB.uR.value = im * 9; uB.uK.value = im < 0.26 ? 1 : 0.6 * (1 - sua(0.4, 0.62, im)); bur.position.set(12.5, 1.1, 0).applyMatrix4(sub.matrixWorld); bur.scale.set(max(0.01, R * 1.9), max(0.01, R), max(0.01, R));
  };
  return g;
}
