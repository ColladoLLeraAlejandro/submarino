// Tres aguas: el pozo (negra, encendida desde abajo, con ondas de verdad), la inundación (sube, sucia, con reflejo y espuma) y las vías (chorros y goteras).
import * as THREE from 'three';
import { comunes } from './texturas.js';
import { LUZ, GLSL_LUZ } from './luces.js';
import { mezcla, GOTA, ANILLO, VAPOR } from './particulas.js';

const T = comunes();
export const alturaAgua = (a) => (a <= 0.3 ? -9 : 0.015 + 1.40 * Math.pow(a / 100, 0.9));

// Reflejo plano compartido: solo uno a la vez (la inundación o el pozo)
export class Espejo {
  constructor() { this.cam = new THREE.PerspectiveCamera(); this.rt = null; this.m = { value: new THREE.Matrix4() }; this.t = { value: null }; this.con = { value: 0 }; this.plano = new THREE.Plane(); this.v4 = new THREE.Vector4(); }
  // con las mismas muestras que la escena: si no, la tarjeta tiene que preparar cada material dos veces
  medir(w, h, samples = 0) { this.rt?.depthTexture?.dispose(); this.rt?.dispose(); this.rt = w ? new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples }) : null; if (this.rt) { this.rt.depthTexture = new THREE.DepthTexture(w, h); this.rt.depthTexture.type = THREE.FloatType; } this.t.value = this.rt?.texture || null; }
  pintar(renderer, escena, cam, y, ocultos) {
    if (!this.rt || cam.position.y <= y + 0.02) { this.con.value = 0; return; }
    const c = this.cam; c.matrixAutoUpdate = false; const S = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1), F = new THREE.Matrix4().makeScale(1, -1, 1);
    // cámara espejada en y; se voltea su eje vertical para conservar el sentido de las caras
    c.matrixWorld.copy(cam.matrixWorld).premultiply(S).multiply(F); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.fov = cam.fov; c.aspect = cam.aspect; c.near = 0.5; c.far = 40; c.updateProjectionMatrix(); // cerca grande: el plano del agua recorta y así no parpadea la profundidad
    c.matrixWorldAutoUpdate = false;
    this.m.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    this.plano.set(new THREE.Vector3(0, 1, 0), -y + 0.01).applyMatrix4(c.matrixWorldInverse); const p = this.v4.set(this.plano.normal.x, this.plano.normal.y, this.plano.normal.z, this.plano.constant), e = c.projectionMatrix.elements;
    const qx = (Math.sign(p.x) + e[8]) / e[0], qy = (Math.sign(p.y) + e[9]) / e[5], qw = (1 + e[10]) / e[14]; p.multiplyScalar(2 / (p.x * qx + p.y * qy - p.z + p.w * qw)); e[2] = p.x; e[6] = p.y; e[10] = p.z + 1; e[14] = p.w;
    const antes = ocultos.map((o) => o.visible); ocultos.forEach((o) => { o.visible = false; }); const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(escena, c); renderer.shadowMap.autoUpdate = sa; ocultos.forEach((o, i) => { o.visible = antes[i]; }); this.con.value = 1;
  }
}

const N = 96;
export class Pozo {
  constructor(espejo) {
    this.a = new Float32Array(N * N); this.b = new Float32Array(N * N); this.d = new Uint8Array(N * N * 4); this.tex = new THREE.DataTexture(this.d, N, N, THREE.RGBAFormat); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.ac = 0; this.activo = false;
    this.u = { uT: { value: 0 }, tOndas: { value: this.tex }, tRuido: { value: T.ruido }, tCaus: { value: T.causticas }, uC: { value: new THREE.Vector4(0, 0, 0, 1) }, uLuz: { value: 1 }, uColor: { value: new THREE.Color(0.10, 0.62, 0.55) }, uBicho: { value: new THREE.Vector3(9, 9, 0) }, tRefl: espejo.t, uReflM: espejo.m, uConRefl: espejo.con, ...LUZ };
    this.malla = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: `varying vec3 vW; uniform vec4 uC; void main(){ vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: `
varying vec3 vW; uniform float uT, uLuz, uConRefl; uniform vec4 uC; uniform vec3 uColor, uBicho; uniform sampler2D tOndas, tRuido, tCaus, tRefl; uniform mat4 uReflM; ${GLSL_LUZ}
void main(){ vec2 q = ( vW.xz - uC.xz ) / uC.w; vec4 o = texture2D( tOndas, q * 0.5 + 0.5 ); vec2 lento = texture2D( tRuido, vW.xz * 0.23 + uT * vec2( 0.011, 0.007 ) ).rg - texture2D( tRuido, vW.xz * 0.23 - uT * vec2( 0.008, 0.012 ) + 0.5 ).rg;
 vec3 n = normalize( vec3( -( o.r - 0.502 ) * 2.6 + lento.x * 0.10, 1.0, -( o.g - 0.502 ) * 2.6 + lento.y * 0.10 ) ), V = normalize( cameraPosition - vW ); float nv = max( 0.0, dot( n, V ) ), F = 0.02 + 0.98 * pow( 1.0 - nv, 5.0 );
 vec3 R = refract( -V, n, 0.75 ); vec3 p = vec3( q.x * uC.w, 0.0, q.y * uC.w ); vec3 foco = vec3( 0.25 * uC.w, -2.3, -0.2 * uC.w ); float t = dot( foco - p, R ); vec3 cerca = p + R * t - foco; float d2 = dot( cerca, cerca );
 vec3 fondo = vec3( 0.0 ); float tr = 1.0; float ru = fract( 52.9829189 * fract( dot( gl_FragCoord.xy + 5.588 * floor( mod( uT * 60.0, 64.0 ) ), vec2( 0.06711056, 0.00583715 ) ) ) );
 for ( int i = 0; i < 24; i ++ ) { float s = ( float( i ) + ru ) * 0.13; vec3 a = p + R * s; float rr = length( a.xz ) / uC.w; vec3 f = foco - a; float l2 = dot( f, f ); vec2 pr = a.xz - f.xz * ( a.y / max( 0.3, -foco.y ) ) * 0.35; float haz = min( texture2D( tCaus, pr * 0.34 + uT * 0.013 ).r, texture2D( tCaus, pr * 0.47 - uT * 0.010 + 0.3 ).r );
  float sil = 1.0 - uBicho.z * smoothstep( 0.62, 0.30, length( ( a.xz + f.xz * 0.25 - uBicho.xy ) * vec2( 0.55, 1.25 ) ) ) * smoothstep( -0.35, -0.8, a.y );
  fondo += uColor * ( 0.03 + 1.7 * haz * haz + 0.25 * haz ) * sil * exp( -s * 0.62 ) * 0.0945 / ( 0.22 + l2 * 0.5 ) * smoothstep( 1.16, 0.86, rr ); }
 fondo += uColor * vec3( 0.7, 1.0, 1.0 ) * exp( -d2 * 2.4 ) * 0.62 * ( 1.0 - 0.9 * uBicho.z * smoothstep( 0.9, 0.2, length( q - uBicho.xy ) ) ); fondo *= uLuz * 1.25;
 vec3 refl = uAmb * 0.20; if ( uConRefl > 0.5 ) { vec4 c = uReflM * vec4( vW, 1.0 ); refl = min( texture2D( tRefl, c.xy / c.w + n.xz * vec2( 0.16, 0.16 ) ).rgb, vec3( 14.0 ) ); }
 float borde = smoothstep( 0.90, 1.0, length( q ) + ( texture2D( tRuido, vW.xz * 0.9 ).r - 0.5 ) * 0.09 );
 vec3 c = fondo * ( 1.0 - F ) + refl * F + destello( vW, n, V, 260.0 ) * 0.30 + luzEn( vW ) * borde * 0.022 * vec3( 0.8, 0.85, 0.7 ); gl_FragColor = vec4( c, 1.0 ); }` }));
    this.malla.renderOrder = 2;
  }
  toca(x, z, f = 1, r = 0.12) { const c = this.u.uC.value, i0 = ((x - c.x) / c.w * 0.5 + 0.5) * N, j0 = ((z - c.z) / c.w * 0.5 + 0.5) * N, rr = Math.max(1.6, r / c.w * 0.5 * N), q = Math.ceil(rr); for (let j = -q; j <= q; j++) for (let i = -q; i <= q; i++) { const a = Math.round(i0) + i, b = Math.round(j0) + j, d = Math.hypot(i, j) / rr; if (d < 1 && a > 0 && b > 0 && a < N - 1 && b < N - 1) this.a[b * N + a] += f * (0.5 + 0.5 * Math.cos(d * Math.PI)); } }
  pintar(t, dt) {
    this.u.uT.value = t; this.ac = Math.min(0.05, this.ac + dt);
    while (this.ac > 1 / 60) { this.ac -= 1 / 60; const { a, b } = this; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; b[k] = ((a[k - 1] + a[k + 1] + a[k - N] + a[k + N]) * 0.5 - b[k]) * 0.985; } this.a = b; this.b = a; }
    const a = this.a, d = this.d; for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const k = j * N + i; d[k * 4] = Math.max(0, Math.min(255, 128 + (a[k + 1] - a[k - 1]) * 300)); d[k * 4 + 1] = Math.max(0, Math.min(255, 128 + (a[k + N] - a[k - N]) * 300)); } for (let i = 0; i < N * N; i += 1) if (i < N || i >= N * N - N || i % N === 0 || i % N === N - 1) d[i * 4] = d[i * 4 + 1] = 128; this.tex.needsUpdate = true;
  }
}

export class Inundacion {
  constructor(espejo) {
    this.u = { uT: { value: 0 }, uY: { value: 0 }, tRuido: { value: T.ruido }, tDist: { value: null }, uDist: { value: new THREE.Vector4() }, tRefl: espejo.t, uReflM: espejo.m, uConRefl: espejo.con, uSube: { value: 0 }, uTinte: { value: new THREE.Color(0.075, 0.085, 0.048) }, uOndas: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) }, ...LUZ };
    this.malla = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ ...mezcla, uniforms: this.u, side: THREE.DoubleSide, vertexShader: `varying vec3 vW; uniform float uY; void main(){ vec3 p = position; p.y = uY; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`, fragmentShader: `
varying vec3 vW; uniform float uT, uY, uConRefl, uSube; uniform vec4 uDist, uOndas[6]; uniform vec3 uTinte; uniform sampler2D tRuido, tDist, tRefl; uniform mat4 uReflM; ${GLSL_LUZ}
vec2 gr( vec2 p, float e ){ return texture2D( tRuido, p * e + uT * vec2( 0.021, 0.013 ) ).rg - texture2D( tRuido, p * e * 1.13 + 0.41 - uT * vec2( 0.017, 0.024 ) ).rg; }
void main(){ vec2 p = vW.xz; vec2 g = gr( p, 0.17 ) * 0.16 + gr( p, 0.61 ) * 0.075;
 for ( int i = 0; i < 6; i ++ ) { vec2 q = p - uOndas[ i ].xy; float r = length( q ) + 1e-3, e = uT - uOndas[ i ].z, k = r - e * 0.85; g += q / r * sin( k * 24.0 ) * exp( -k * k * 9.0 ) * uOndas[ i ].w * exp( -e * 1.3 ) * 0.22 * step( 0.0, e ); }
 vec3 n = normalize( vec3( g.x, 1.0, g.y ) ), V = normalize( cameraPosition - vW ); float s = sign( V.y ); n *= s; float nv = max( 0.02, dot( n, V ) ), F = 0.03 + 0.97 * pow( 1.0 - nv, 5.0 ), hondo = uY / max( 0.10, abs( V.y ) );
 vec2 duv = ( p - uDist.xy ) / uDist.zw; float d = texture2D( tDist, duv ).r * 1.5; vec3 L = luzEn( vW + vec3( 0.0, 0.12, 0.0 ) );
 float turbio = 0.75 + 0.6 * texture2D( tRuido, p * 0.09 + uT * 0.003 ).r; float tapa = 1.0 - exp( -hondo * 3.1 * turbio );
 vec3 refl = uAmb * 0.25; if ( uConRefl > 0.5 ) { vec4 c = uReflM * vec4( vW, 1.0 ); refl = min( texture2D( tRefl, c.xy / c.w + n.xz * vec2( 0.42, 0.30 ) ).rgb, vec3( 16.0 ) ); }
 float e1 = texture2D( tRuido, p * 0.55 + g * 0.8 + uT * 0.008 ).b, e2 = texture2D( tRuido, p * 1.9 - uT * 0.011 ).a, vaiven = 0.02 * sin( uT * 0.9 + p.x * 3.0 + p.y * 2.0 );
 float orilla = smoothstep( 0.17 + vaiven + 0.10 * uSube, 0.01, d + ( e1 - 0.5 ) * 0.22 ), manchas = smoothstep( 0.70 - 0.07 * uSube, 0.80, texture2D( tRuido, p * 0.13 + g * 0.35 + 0.2 ).g ) * 0.55, esp = clamp( orilla + manchas, 0.0, 1.0 ) * smoothstep( 0.30, 0.62, e1 * 0.5 + e2 * 0.55 );
 float aceite = smoothstep( 0.60, 0.74, texture2D( tRuido, p * 0.11 + 0.7 + g * 0.2 ).r ); vec3 iris = 0.5 + 0.5 * cos( 6.28 * ( vec3( 0.0, 0.33, 0.67 ) + texture2D( tRuido, p * 0.2 + g * 0.5 ).r * 3.0 + nv * 1.6 ) );
 vec3 c = uTinte * L * 0.32 * tapa * ( 1.0 - F ) + refl * F * mix( vec3( 1.0 ), 0.55 + 0.9 * iris, aceite * 0.5 ) + destello( vW, n, V, 180.0 ) * 0.30; float a = clamp( tapa + F * ( 1.0 - tapa ), 0.0, 1.0 );
 vec3 ec = vec3( 0.62, 0.58, 0.44 ) * L * 0.20; c = mix( c, ec, esp * 0.72 ); a = max( a, esp * 0.72 ); gl_FragColor = vec4( c, a ); }` }));
    this.malla.frustumCulled = false; this.malla.renderOrder = 5; this.malla.visible = false; this.k = 0;
  }
  lugar(mapa, dist) {
    const p = [], i = []; const r = (x0, x1, z0, z1) => { const k = p.length / 3; p.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1); i.push(k, k + 2, k + 1, k, k + 3, k + 2); };
    for (const s of mapa.salas) if (s.aire !== false) r(s.x0 - 0.02, s.x1 + 0.02, s.z0 - 0.02, s.z1 + 0.02); for (const q of mapa.puertas) q.eje === 'x' ? r(q.x - 0.17, q.x + 0.17, q.z - q.ancho / 2, q.z + q.ancho / 2) : r(q.x - q.ancho / 2, q.x + q.ancho / 2, q.z - 0.13, q.z + 0.13);
    this.malla.geometry.dispose(); const g = this.malla.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i);
    this.u.tDist.value?.dispose(); const t = new THREE.DataTexture(dist.datos, dist.w, dist.h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.u.tDist.value = t; this.u.uDist.value.set(dist.x0, dist.z0, dist.ancho, dist.fondo);
  }
  onda(x, z, t, f = 1) { this.u.uOndas.value[this.k].set(x, z, t, f); this.k = (this.k + 1) % 6; }
}

// Chorros a presión: cintas que siguen la caída del agua, siempre de cara a la cámara
export class Chorros {
  constructor(max = 8) {
    const g = new THREE.InstancedBufferGeometry(), S = 20, p = [], ix = []; for (let i = 0; i <= S; i++) { p.push(-1, i / S, 0, 1, i / S, 0); if (i < S) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.p = new THREE.InstancedBufferAttribute(new Float32Array(max * 5 * 4), 4); this.v = new THREE.InstancedBufferAttribute(new Float32Array(max * 5 * 4), 4); g.setAttribute('aP', this.p); g.setAttribute('aV', this.v); g.instanceCount = 0; this.g = g; this.vias = new Map(); this.u = { uT: { value: 0 }, uSuelo: { value: 0 }, tRuido: { value: T.ruido }, ...LUZ };
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...mezcla, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 aP, aV; uniform float uT, uSuelo; varying vec2 vP; varying vec3 vL, vW; varying float vS, vF; ${GLSL_LUZ}
void main(){ float s = position.y, f = aP.w; float h = max( 0.05, aP.y - uSuelo ), vy = aV.y, tt = ( vy + sqrt( vy * vy + 19.6 * h ) ) / 9.8, t = s * tt; vec3 p = aP.xyz + aV.xyz * t - vec3( 0.0, 4.9 * t * t, 0.0 ), v = aV.xyz - vec3( 0.0, 9.8 * t, 0.0 );
 vec3 C = normalize( cameraPosition - p ), L = normalize( cross( v, C ) ); float an = ( 0.006 + 0.15 * pow( s, 0.8 ) * ( 0.5 + 0.9 * fract( aV.w * 7.3 ) ) ) * ( 0.4 + 0.6 * f ); p += L * ( position.x * an + ( sin( s * 9.0 - uT * 23.0 + aV.w * 40.0 ) * 0.018 + sin( s * 21.0 - uT * 41.0 + aV.w * 17.0 ) * 0.010 ) * s ); vP = position.xy; vS = aV.w; vF = f; vL = luzEn( p ); vW = p; gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`, fragmentShader: `varying vec2 vP; varying vec3 vL, vW; varying float vS, vF; uniform sampler2D tRuido; uniform float uT;
void main(){ float r = abs( vP.x ), s = vP.y; vec2 q = vec2( vP.x * 0.16 + vS, s * ( 0.55 ) - uT * 1.55 ); float a = texture2D( tRuido, q * vec2( 2.2, 1.0 ) ).r, b = texture2D( tRuido, q * vec2( 5.0, 1.7 ) + 0.3 ).b; float rompe = smoothstep( mix( 0.10, 0.52, sqrt( s ) ), mix( 0.40, 0.74, sqrt( s ) ), a * 0.62 + b * 0.48 ), m = rompe * smoothstep( 1.0, 0.25, r + ( b - 0.5 ) * 0.5 ) * smoothstep( 0.0, 0.03, s ) * vF;
 float br = pow( max( 0.0, a * 0.7 + b * 0.6 - 0.35 ), 2.0 ) * 2.6; vec3 c = vL * ( 0.035 + 0.34 * br ); gl_FragColor = vec4( c, 0.26 ) * m * mix( 1.0, 0.5, s ); }` })); this.malla.frustumCulled = false; this.malla.renderOrder = 12;
  }
  // vias: [{ id, x, y, z, dx, dz, f }]
  pintar(vias, t, suelo) { this.u.uT.value = t; this.u.uSuelo.value = suelo; let k = 0; for (const w of vias) for (let q = 0; q < 5 && k < this.p.count; q++, k++) { const a = Math.sin(w.x * 91.7 + w.z * 37.1 + q * 12.9) * 0.5, b = Math.sin(q * 78.2 + w.x) * 0.5, s = (1.5 + 2.0 * w.f) * (0.75 + 0.5 * Math.abs(b)); this.p.array.set([w.x - w.dz * (q - 2) * 0.03, w.y + b * 0.05, w.z + w.dx * (q - 2) * 0.03, w.f], k * 4); this.v.array.set([(w.dx - w.dz * a * 0.55) * s, 0.5 * b + 0.35, (w.dz + w.dx * a * 0.55) * s, q * 0.37 + w.x], k * 4); } this.g.instanceCount = k; this.malla.visible = k > 0; if (k) this.p.needsUpdate = this.v.needsUpdate = true; }
  rocia(vias, part, dt, suelo, t, inund) {
    for (const w of vias) { let n = w.f * 330 * dt + Math.random(); const s = 1.5 + 2.0 * w.f, tv = (0.35 + Math.sqrt(0.12 + 19.6 * Math.max(0.05, w.y - suelo))) / 9.8, cx = w.x + w.dx * s * tv, cz = w.z + w.dz * s * tv; for (; n > 1; n--) { const a = (Math.random() - 0.5) * 0.9, k = s * (0.55 + Math.random() * 0.75); part.suelta(GOTA, w.x, w.y, w.z, (w.dx - w.dz * a) * k, 0.3 + (Math.random() - 0.4) * 1.3, (w.dz + w.dx * a) * k, 0.85, 0.0022 + Math.random() * 0.005, 9.8); }
      if (Math.random() < dt * 34 * w.f) { const x = cx + (Math.random() - 0.5) * 0.45, z = cz + (Math.random() - 0.5) * 0.45; part.suelta(ANILLO, x, suelo, z, 0, 0, 0, 0.35, 0.05 + Math.random() * 0.06); for (let i = 0; i < 3; i++) part.suelta(GOTA, x, suelo + 0.02, z, (Math.random() - 0.5) * 1.6, 0.8 + Math.random() * 1.4, (Math.random() - 0.5) * 1.6, 0.4, 0.002 + Math.random() * 0.003, 9.8); }
      if (Math.random() < dt * 12 * w.f) part.suelta(VAPOR, cx, suelo + 0.12, cz, (Math.random() - 0.5) * 0.5, 0.35, (Math.random() - 0.5) * 0.5, 1.5, 0.22); if (inund && Math.random() < dt * 4) inund.onda(cx, cz, t, 0.7 * w.f); }
  }
}
