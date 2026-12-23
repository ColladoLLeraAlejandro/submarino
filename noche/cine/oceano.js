// La superficie: marejada (ondas de Gerstner, iguales en la tarjeta y aquí), cielo de noche y de amanecer, espuma, lluvia y salpicaduras.
import * as THREE from 'three';
import { COMUN, FOCOS } from './luz.js';
const { sin, cos, sqrt, PI } = Math;
// dirección, largo (m), alto (m), punta
export const ONDAS = [[0.95, 0.31, 61, 1.05, 0.55], [0.72, 0.69, 37, 0.62, 0.6], [0.99, -0.12, 23, 0.36, 0.7], [0.45, 0.89, 14.3, 0.20, 0.8], [0.88, -0.47, 9.1, 0.12, 0.8], [0.2, 0.98, 5.7, 0.065, 0.8], [0.8, 0.6, 3.6, 0.036, 0.7]];
export function ola(x, z, t, k = 1) {   // altura y pendiente en un punto del mar
  let y = 0, sx = 0, sz = 0; for (const [dx, dz, L, A] of ONDAS) { const q = 2 * PI / L, w = sqrt(9.81 * q), f = q * (dx * x + dz * z) - w * t; y += A * k * sin(f); const c = A * k * q * cos(f); sx += c * dx; sz += c * dz; } return { y, sx, sz };
}
const G = `const int NO = ${ONDAS.length}; const vec4 OA[ ${ONDAS.length} ] = vec4[]( ${ONDAS.map((o) => `vec4( ${o.slice(0, 4).map((n) => n.toFixed(4)).join(', ')} )`).join(', ')} ); const float OP[ ${ONDAS.length} ] = float[]( ${ONDAS.map((o) => o[4].toFixed(3)).join(', ')} );`;
export function crearOceano(clima, { sombra = false } = {}) {
  const R = [], idx = [], N = 260, A = 220; for (let i = 0; i <= N; i++) { const r = i === 0 ? 0 : 0.35 * (Math.pow(1.0265, i) - 1) / 0.0265; for (let j = 0; j < A; j++) { const a = (j + (i & 1) * 0.5) / A * 2 * PI; R.push(cos(a) * r, 0, sin(a) * r); } } for (let i = 0; i < N; i++) for (let j = 0; j < A; j++) { const a = i * A + j, b = i * A + (j + 1) % A; idx.push(a, b, a + A, b, b + A, a + A); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(R, 3)); g.setIndex(idx);
  const u = { uBajo: { value: 0 }, uBravo: { value: 1 }, uAgua: { value: new THREE.Vector3(0.004, 0.018, 0.022) }, uCentro: { value: new THREE.Vector3() }, uEstela: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 1, 0)) } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, defines: { PASOS: 8, ...(sombra ? { SOMBRA: '' } : {}) }, uniforms: { ...clima, ...u },
    vertexShader: `uniform float uT, uBravo; uniform vec3 uCentro; varying vec3 vP; varying vec2 vO; varying float vCr; ${G}
    void main(){ vec2 o = position.xz + uCentro.xz; vO = o; vec3 p = vec3( o.x, 0.0, o.y ); float lejos = length( position.xz ), jac = 0.0; for ( int i = 0; i < NO; i ++ ) { float q = 6.2831853 / OA[ i ].z, w = sqrt( 9.81 * q ), f = q * dot( OA[ i ].xy, o ) - w * uT, a = OA[ i ].w * uBravo * smoothstep( OA[ i ].z * 26.0, OA[ i ].z * 9.0, lejos ); p.y += a * sin( f ); p.xz += OP[ i ] * a * OA[ i ].xy * cos( f ); jac += OP[ i ] * a * q * sin( f ); } vCr = jac; vP = p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
    fragmentShader: `precision highp float; ${COMUN} varying vec3 vP; varying vec2 vO; varying float vCr; uniform float uBravo, uBajo; uniform vec3 uAgua; uniform vec4 uEstela[4]; ${G}
    void main(){ vec3 d = vP - cameraPosition; float dist = length( d ); d /= dist; float sx = 0.0, sz = 0.0; for ( int i = 0; i < NO; i ++ ) { float q = 6.2831853 / OA[ i ].z, w = sqrt( 9.81 * q ), c = OA[ i ].w * uBravo * q * cos( q * dot( OA[ i ].xy, vO ) - w * uT ); sx += c * OA[ i ].x; sz += c * OA[ i ].y; }
     float de = 1.0 / ( 1.0 + dist * 0.02 ); vec2 v1 = vec2( 0.9, 0.35 ) * uT; for ( int k = 0; k < 4; k ++ ) { float f = 0.55 * pow( 2.1, float( k ) ), am = 0.34 * pow( 0.62, float( k ) ) * de * smoothstep( 260.0 / f, 40.0 / f, dist ); vec2 q = vO * f * mat2( 0.8, 0.6, -0.6, 0.8 ) * vec2( 0.55, 1.0 ) + v1 * f * ( 0.8 + 0.15 * float( k ) ); float e = 0.35, a0 = rui2( q ); sx += am * uBravo * ( rui2( q + vec2( e, 0.0 ) ) - a0 ) / e * 0.8; sz += am * uBravo * ( rui2( q + vec2( 0.0, e ) ) - a0 ) / e * 0.8; }
     vec3 n = normalize( vec3( -sx, 1.0, -sz ) ); bool debajo = uBajo > 0.5; if ( debajo ) n = -n; float nv = max( dot( n, -d ), 0.02 ); vec3 col;
     if ( debajo ) { float cr = smoothstep( 0.60, 0.72, nv ); vec3 rf = refract( d, n, 1.33 ); col = mix( medio( reflect( d, n ) ) * 0.7, uArr * 1.6 + uSolC * 1.4 * pow( max( dot( normalize( rf + 1e-4 ), uSolD ), 0.0 ), 24.0 ), cr ); }
     else { float F = 0.02 + 0.98 * pow( 1.0 - nv, 5.0 ); vec3 r = reflect( d, n ); r.y = abs( r.y ); col = medio( r ) * F; float tr = pow( max( 0.0, dot( d, uSolD ) ), 3.0 ) * max( 0.0, vP.y * 0.35 + 0.3 ); col += uAgua * ( uArr * 3.5 + uSolC * ( 0.12 + 1.6 * tr ) ) * ( 1.0 - F );
      float esp = smoothstep( 0.62, 1.05, vCr * 1.25 + ( fbm2( vO * 0.45 + uT * 0.06 ) - 0.42 ) * 1.0 ) * uBravo; esp *= 0.35 + 0.9 * fbm2( vO * 2.6 - uT * 0.15 ); float vetas = pow( fbm2( vO * vec2( 0.16, 0.62 ) + uT * 0.03 ), 3.0 ) * 0.9; esp += vetas * 0.35 * uBravo;
      for ( int i = 0; i < 4; i ++ ) { if ( uEstela[ i ].w <= 0.0 ) continue; float q = length( vP.xz - uEstela[ i ].xy ) / uEstela[ i ].z; float f = fbm2( vO * 1.1 + uT * 0.2 ); esp += uEstela[ i ].w * smoothstep( 1.15, 0.55, q + ( f - 0.45 ) * 0.9 ) * ( 0.3 + 1.1 * fbm2( vO * 3.3 - uT * 0.3 ) ); } esp = clamp( esp, 0.0, 1.0 );
      vec3 li = uArr; for ( int k = 0; k < ${FOCOS} + 1; k ++ ) { vec3 L, l; if ( k == ${FOCOS} ) { L = uSolD; l = uSolC; if ( uSomQue == ${FOCOS}.0 ) l *= suaveSombra( vP + vec3( 0.0, 0.1, 0.0 ) ); } else { if ( uFC[ k ].g <= 0.0 ) continue; vec3 q = vP - uFP[ k ]; float r2 = dot( q, q ), rr = sqrt( r2 ); q /= rr; float c = cono( k, q ); if ( c <= 0.0 ) continue; l = uFC[ k ] * c / ( 0.4 + r2 ); if ( float( k ) == uSomQue ) l *= suaveSombra( vP + vec3( 0.0, 0.1, 0.0 ) ); L = -q; }
       vec3 H = normalize( L - d ); float nh = max( dot( n, H ), 0.0 ), a2 = 0.0065 + 0.02 * ( 1.0 - de ), q = nh * nh * ( a2 - 1.0 ) + 1.0; float D = a2 / ( 3.1416 * q * q ), Fh = 0.02 + 0.98 * pow( 1.0 - max( dot( H, L ), 0.0 ), 5.0 ), nl = max( dot( n, L ), 0.0 ); col += l * min( D * Fh * 0.25 / max( nv, 0.15 ), 30.0 ) * smoothstep( 0.0, 0.08, nl ) * ( 1.0 - esp ); li += l * 0.3183 * max( 0.15, nl ); if ( k < ${FOCOS} ) col += uAgua * l * 1.3 * nl; }
      col = mix( col, li * 0.62, esp * 0.9 ); }
     vec3 T = exp( -uSigma * dist ); vec3 dh = normalize( vec3( d.x, max( d.y, 0.0 ) + 0.004, d.z ) ); col = col * T + medio( debajo ? d : dh ) * ( 1.0 - T ) + haces( cameraPosition, d, dist ); gl_FragColor = vec4( col, 1.0 );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` })); m.frustumCulled = false; m.renderOrder = 5;
  // cielo: nubes rotas y luna, o amanecer. dia 0 noche, 1 amanecer
  const uc = { uDia: { value: 0 }, uNube: { value: 0.5 }, uNubeC: { value: new THREE.Vector3(0.01, 0.012, 0.016) }, uDisco: { value: 1 } };
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, defines: { PASOS: 8, ...(sombra ? { SOMBRA: '' } : {}) }, uniforms: { ...clima, ...uc }, vertexShader: 'varying vec3 vP; void main(){ vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vec4 q = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); gl_Position = vec4( q.xy, q.w * 0.99999, q.w ); }',
    fragmentShader: `precision highp float; ${COMUN} varying vec3 vP; uniform float uDia, uNube, uDisco; uniform vec3 uNubeC; 
    void main(){ vec3 d = normalize( vP - cameraPosition ); vec3 c = medio( d ); float y = max( d.y, 0.0 ); vec2 q = d.xz / ( y + 0.12 ) * 1.1 + uT * 0.006; float n1 = fbm2( q * 1.3 + 4.0 ), n2 = fbm2( q * 4.1 - uT * 0.01 + n1 * 1.6 ); float nb = smoothstep( 1.0 - uNube, 1.12 - uNube * 0.55, n1 * 0.72 + n2 * 0.42 ); float s = max( dot( d, uSolD ), 0.0 );
     float disco = smoothstep( 0.99985, 0.99994, s ) * uDisco; c += uSolC * disco * 14.0 * ( 1.0 - nb * 0.93 ); if ( uDia < 0.5 ) { float e = step( 0.9972, h31( floor( d * 260.0 ) ) ) * h31( floor( d * 260.0 ) + 7.0 ); c += e * 0.05 * ( 1.0 - nb ) * smoothstep( 0.05, 0.3, d.y ); }
     float bor = nb * ( 1.0 - smoothstep( 0.35, 1.0, nb ) ); vec3 nc = mix( uNubeC, c * 0.55, 0.35 ) * ( 0.55 + 0.9 * n2 ) + uSolC * ( pow( s, 10.0 ) * 0.10 + bor * pow( s, 4.0 ) * 0.34 ); c = mix( c, nc, nb * smoothstep( 0.0, 0.10, d.y ) * 0.92 ); c += haces( cameraPosition, d, uLejos ); gl_FragColor = vec4( c, 1.0 );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` })); cielo.frustumCulled = false; cielo.renderOrder = 30;
  const grupo = new THREE.Group(); grupo.add(m, cielo);
  return { grupo, malla: m, cielo, u: { ...u, ...uc }, seguir(cam) { u.uBajo.value = cam.position.y < ola(cam.position.x, cam.position.z, clima.uT.value, u.uBravo.value).y ? 1 : 0; u.uCentro.value.set(Math.round(cam.position.x), 0, Math.round(cam.position.z)); cielo.position.set(cam.position.x, 0, cam.position.z); } };
}
// Chorros de agua, espuma y burbujas: sprites blandos calculados en la tarjeta a partir del instante del golpe
export function crearSalpicon(clima, n = 900) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.abs(Math.sin(i * 127.1 + 3) * 43758.5453) % 1; g.setAttribute('azar', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = { uE: { value: -1 }, uO: { value: new THREE.Vector3() }, uCaja: { value: new THREE.Vector3(16, 0, 4) }, uVel: { value: 9 }, uTam: { value: 1 }, uSube: { value: 0 }, uOp: { value: 0.5 }, uGiroY: { value: 0 }, uBrillo: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...clima, ...u }, defines: { PASOS: 1 },
    vertexShader: `uniform float uE, uVel, uTam, uSube, uGiroY; uniform vec3 uO, uCaja; attribute vec4 azar; varying vec2 vQ; varying float vK, vS; varying vec3 vL; ${COMUN.replaceAll('gl_FragCoord', 'vec4(0.0)')}
    void main(){ float t = uE - azar.w * 0.25; vQ = position.xy; vS = azar.x * 50.0; float vida = mix( 1.0, 2.6, azar.y ) * ( uSube > 0.5 ? 2.2 : 1.0 ); float k = t / vida; vK = ( t < 0.0 || k > 1.0 ) ? 0.0 : pow( 1.0 - k, 1.4 ) * smoothstep( 0.0, 0.05, k );
     float an = azar.x * 6.2831853, bo = azar.z * 2.0 - 1.0; vec3 b = vec3( cos( an ) * uCaja.x, 0.0, sin( an ) * uCaja.z ); vec3 dir = normalize( vec3( cos( an ) * uCaja.z / uCaja.x * 1.5 + bo * 0.4, 0.0, sin( an ) ) ); float v = uVel * ( 0.35 + 0.75 * azar.y * azar.z + 0.25 * azar.w ); vec3 p = b;
     if ( uSube > 0.5 ) { p += vec3( bo * 1.5, 0.0, ( azar.w - 0.5 ) * 3.0 ); p.y += -uCaja.y * azar.y + t * ( 1.0 + 2.2 * azar.z ) ; p.x += 0.4 * sin( t * 3.0 + azar.x * 30.0 ); p.xz += dir.xz * v * 0.12 * ( 1.0 - exp( -t * 2.0 ) ); }
     else { p += dir * v * 0.62 * t; p.y += v * t - 4.9 * t * t; }
     float c = cos( uGiroY ), s = sin( uGiroY ); p.xz = mat2( c, -s, s, c ) * p.xz; p += uO; float ta = uTam * mix( 0.12, 0.85, azar.z * azar.z ) * ( 1.0 + ( uSube > 0.5 ? 0.6 : 1.9 ) * k ); vec4 q = viewMatrix * vec4( p, 1.0 ); float ro = azar.y * 6.28 + t * ( azar.x - 0.5 ) * 2.0; q.xy += mat2( cos( ro ), -sin( ro ), sin( ro ), cos( ro ) ) * position.xy * ta; 
     vec3 l = uArr * 0.9 + uSolC * 0.25; for ( int i = 0; i < ${FOCOS}; i ++ ) { if ( uFC[ i ].g <= 0.0 ) continue; vec3 L = p - uFP[ i ]; float r2 = dot( L, L ), r = sqrt( r2 ), co = cono( i, L / r ); l += uFC[ i ] * co * exp( -uSigma * r ) / ( 1.0 + r2 ) * 0.42; } vL = l * exp( -uSigma * length( p - cameraPosition ) ); gl_Position = projectionMatrix * q; }`,
    fragmentShader: `uniform float uOp, uBrillo; varying vec2 vQ; varying float vK, vS; varying vec3 vL; float h( vec2 p ){ return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); } float r2( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1 ) ), f.x ), f.y ); }
    void main(){ float r = length( vQ ), n = r2( vQ * 2.2 + vS ) * 0.6 + r2( vQ * 6.0 + vS ) * 0.35 + r2( vQ * 15.0 + vS ) * 0.2; float a = smoothstep( 1.0, 0.15, r ) * smoothstep( 0.38, 0.85, n + ( 1.0 - r ) * 0.35 ) * vK * uOp; if ( a < 0.004 ) discard; gl_FragColor = vec4( vL * a * uBrillo, a );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` })); m.frustumCulled = false; m.renderOrder = 40; m.visible = false; return Object.assign(m, { u });
}
// Lluvia fina: rayas que solo se ven donde hay luz
export function crearLluvia(clima, n = 5000) {
  const p = new Float32Array(n * 6), q = new Float32Array(n * 2), az = (i) => Math.abs(Math.sin(i * 91.7 + 1.3) * 47453.545) % 1; for (let i = 0; i < n; i++) { const a = [az(i * 3) * 50, az(i * 3 + 1) * 30, az(i * 3 + 2) * 50]; p.set([...a, ...a], i * 6); q[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('cabo', new THREE.BufferAttribute(q, 1));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...clima }, defines: { PASOS: 1 }, vertexShader: `attribute float cabo; varying vec3 vL; ${COMUN.replaceAll('gl_FragCoord', 'vec4(0.0)')} void main(){ vec3 v = vec3( 3.2, -11.0, 1.1 ); vec3 c = cameraPosition, k = vec3( 50.0, 30.0, 50.0 ); vec3 p = mod( position + v * uT - c + k * 0.5, k ) - k * 0.5 + c; vec3 pp = p; p -= v * 0.028 * cabo; vec3 l = uArr * 0.5; for ( int i = 0; i < ${FOCOS}; i ++ ) { if ( uFC[ i ].g <= 0.0 ) continue; vec3 L = pp - uFP[ i ]; float r2 = dot( L, L ), r = sqrt( r2 ); l += uFC[ i ] * cono( i, L / r ) / ( 1.0 + r2 ) * 0.5; } vL = l * ( 1.0 - cabo ) * smoothstep( 1.0, 4.0, length( pp - c ) ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`, fragmentShader: `varying vec3 vL; void main(){ gl_FragColor = vec4( vL, 1.0 );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }` })); m.frustumCulled = false; m.renderOrder = 41; return m;
}
