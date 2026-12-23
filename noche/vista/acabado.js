// La cadena de imagen: HDR con suavizado → oclusión y aire iluminado a media resolución → halo → tono de película, casco, ojo y grano.
import * as THREE from 'three';
import { comunes } from './texturas.js';

export const MAX_PUNTOS = 4, MAX_FOCOS = 4;
const V = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;
const MEDIO = `
precision highp float; varying vec2 vUv; uniform sampler2D tProf, tSombra, tHaz, tRuido; uniform mat4 uProyI, uCamM, uSomM; uniform vec2 uTam; uniform float uT, uCerca, uLejos, uPasos, uAire, uConAo, uConSombra, uTurbio;
uniform vec4 uPunto[${MAX_PUNTOS}]; uniform vec3 uPuntoC[${MAX_PUNTOS}]; uniform vec4 uFoco[${MAX_FOCOS}]; uniform vec4 uFocoD[${MAX_FOCOS}]; uniform vec3 uFocoC[${MAX_FOCOS}]; uniform vec3 uProyD;
const vec4 DESEMP = vec4( 1.0 / 256.0 / 256.0 / 256.0, 1.0 / 256.0 / 256.0, 1.0 / 256.0, 1.0 ) * ( 255.0 / 256.0 );
float ign( vec2 p ){ return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
vec3 vista( vec2 uv ){ uv = ( floor( uv / uTam ) + 0.5 ) * uTam; float z = texture2D( tProf, uv ).r; vec4 p = uProyI * vec4( vec3( uv, z ) * 2.0 - 1.0, 1.0 ); return p.xyz / p.w; }
void main(){
 vec3 p = vista( vUv ); float ruido = ign( gl_FragCoord.xy ); float ao = 1.0;
 if ( uConAo > 0.5 && -p.z < 24.0 ) {
  vec3 dx1 = vista( vUv + vec2( uTam.x, 0.0 ) ) - p, dx2 = p - vista( vUv - vec2( uTam.x, 0.0 ) ), dy1 = vista( vUv + vec2( 0.0, uTam.y ) ) - p, dy2 = p - vista( vUv - vec2( 0.0, uTam.y ) );
  vec3 n = normalize( cross( abs( dx1.z ) < abs( dx2.z ) ? dx1 : dx2, abs( dy1.z ) < abs( dy2.z ) ? dy1 : dy2 ) );
  float suma = 0.0, radio = 0.55, esc = clamp( radio * uProyD.x / -p.z, 0.0, 0.22 );
  for ( int i = 0; i < 9; i ++ ) {
   float f = ( float( i ) + ruido ) / 9.0, a = float( i ) * 2.39996 + ruido * 6.2832; vec2 o = vec2( cos( a ), sin( a ) * uProyD.y ) * esc * f;
   vec3 q = vista( vUv + o ) - p; float d2 = dot( q, q ); suma += max( 0.0, dot( q, n ) - 0.022 - 0.012 * -p.z ) / ( d2 + 0.02 ) * smoothstep( radio * radio * 1.6, 0.0, d2 );
  }
  ao = clamp( 1.0 - suma * 0.11, 0.0, 1.0 );
 }
 vec3 aire = vec3( 0.0 );
 if ( uAire > 0.0 ) {
  float largo = min( length( p ), 16.0 ); vec3 dV = normalize( p ), d = mat3( uCamM ) * dV, o = uCamM[ 3 ].xyz;
  for ( int i = 0; i < ${MAX_PUNTOS}; i ++ ) { if ( uPunto[ i ].w <= 0.0 ) continue; vec3 q = o - uPunto[ i ].xyz; float b = dot( d, q ), c = dot( q, q ), s = 1.0 / sqrt( max( c - b * b, 0.0025 ) ); float l = s * ( atan( ( largo + b ) * s ) - atan( b * s ) ); float lc = max( 0.0, -b ); aire += uPuntoC[ i ] * max( 0.0, l - 0.35 ) * uPunto[ i ].w * exp( -lc * ( 0.10 + uTurbio * 2.0 ) ); }
  for ( int k = 0; k < ${MAX_FOCOS}; k ++ ) {
   if ( uFoco[ k ].w <= 0.0 ) continue; vec3 L = uFoco[ k ].xyz, D = uFocoD[ k ].xyz; float cosA = uFocoD[ k ].w;
   float n = uPasos, paso = largo / n; vec3 s = vec3( 0.0 );
   for ( float i = 0.0; i < 20.0; i ++ ) { if ( i >= n ) break;
    float u = ( i + ruido ) / n, t = largo * u * u, dt = largo * ( 2.0 * u ) / n; vec3 q = o + d * t, r = q - L; float r2 = dot( r, r ), rl = sqrt( r2 ), ca = dot( r, D ) / max( rl, 1e-3 );
    if ( ca < cosA ) continue; float v = smoothstep( cosA, mix( cosA, 1.0, 0.5 ), ca ); vec3 c = vec3( v * v );
    if ( k == 0 && uConSombra > 0.5 ) { vec4 sc = uSomM * vec4( q, 1.0 ); sc.xyz /= sc.w; if ( sc.x > 0.0 && sc.x < 1.0 && sc.y > 0.0 && sc.y < 1.0 ) { c = texture2D( tHaz, sc.xy ).rgb; c *= step( sc.z - 0.0006, dot( texture2D( tSombra, sc.xy ), DESEMP ) ); } }
    float bruma = 0.35 + 1.3 * texture2D( tRuido, q.xz * 0.16 + vec2( uT * 0.006, q.y * 0.21 - uT * 0.004 ) ).r * texture2D( tRuido, q.xy * 0.31 - uT * 0.005 ).g * 2.0;
    float g = 0.45 + 0.55 * pow( 0.5 + 0.5 * dot( d, D ), 2.0 );
    s += c * bruma * g * dt / ( 1.1 + r2 ) * smoothstep( 0.2, 3.2, rl ) * exp( -t * uTurbio );
   }
   aire += uFocoC[ k ] * s * uFoco[ k ].w;
  }
  aire *= uAire;
 }
 gl_FragColor = vec4( aire, ao );
}`;
const LIMPIA = `
precision highp float; varying vec2 vUv; uniform sampler2D tA, tProf; uniform vec2 uTam; uniform float uCerca, uLejos;
float z( vec2 u ){ float d = texture2D( tProf, u ).r * 2.0 - 1.0; return 2.0 * uCerca * uLejos / ( uLejos + uCerca - d * ( uLejos - uCerca ) ); }
void main(){ float c = z( vUv ); vec4 s = vec4( 0.0 ); float w = 0.0;
 for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 4; i ++ ) { vec2 u = vUv + ( vec2( float( i ), float( j ) ) - 1.5 ) * uTam; float k = exp( -abs( z( u ) - c ) * 6.0 / ( 0.3 + c * 0.25 ) ) + 1e-3; s += texture2D( tA, u ) * k; w += k; }
 gl_FragColor = s / w; }`;
const BAJA = `
precision highp float; varying vec2 vUv; uniform sampler2D tA; uniform vec2 uTam; uniform float uPrimera;
vec3 m( float x, float y ){ return min( texture2D( tA, vUv + vec2( x, y ) * uTam ).rgb, vec3( 60.0 ) ); }
float k( vec3 c ){ return 1.0 / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
void main(){ vec3 a = m( -1.0, 1.0 ), b = m( 1.0, 1.0 ), c = m( -1.0, -1.0 ), d = m( 1.0, -1.0 ), e = m( 0.0, 0.0 ), f = m( -2.0, 0.0 ), g = m( 2.0, 0.0 ), h = m( 0.0, 2.0 ), i = m( 0.0, -2.0 );
 if ( uPrimera > 0.5 ) { float ka = k( a ), kb = k( b ), kc = k( c ), kd = k( d ), ke = k( e ); gl_FragColor = vec4( ( a * ka + b * kb + c * kc + d * kd + e * ke ) / ( ka + kb + kc + kd + ke ), 1.0 ); }
 else gl_FragColor = vec4( ( a + b + c + d ) * 0.15 + e * 0.16 + ( f + g + h + i ) * 0.06, 1.0 ); }`;
const SUBE = `
precision highp float; varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 uTam; uniform float uMezcla;
void main(){ vec3 s = texture2D( tA, vUv ).rgb * 4.0; vec2 t = uTam;
 s += ( texture2D( tA, vUv + vec2( t.x, 0.0 ) ).rgb + texture2D( tA, vUv - vec2( t.x, 0.0 ) ).rgb + texture2D( tA, vUv + vec2( 0.0, t.y ) ).rgb + texture2D( tA, vUv - vec2( 0.0, t.y ) ).rgb ) * 2.0;
 s += texture2D( tA, vUv + t ).rgb + texture2D( tA, vUv - t ).rgb + texture2D( tA, vUv + vec2( t.x, -t.y ) ).rgb + texture2D( tA, vUv + vec2( -t.x, t.y ) ).rgb;
 gl_FragColor = vec4( mix( texture2D( tB, vUv ).rgb, s / 16.0, uMezcla ), 1.0 ); }`;
const FINAL = `
precision highp float; varying vec2 vUv; uniform sampler2D tA, tM, tHalo, tBorra, tBorra2, tProf, tRuido, tGotas; uniform vec2 uTam, uPant; uniform mat4 uProyI;
uniform float uT, uExpo, uHalo, uAo, uGrano, uVineta, uAberra, uAhogo, uCasco, uVaho, uEco, uLatido, uFundido, uAfila, uSumergido, uRojo, uSat, uGolpe, uConMedio; uniform vec3 uTinteF, uAbs, uTurbia;
float h( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
vec3 pelicula( vec3 x ){ // curva de película con hombro largo; se mezcla por canal y por brillo para que las bombillas no viren
 vec3 c = ( x * ( 2.51 * x + 0.03 ) ) / ( x * ( 2.43 * x + 0.59 ) + 0.14 ); float l = dot( x, vec3( 0.2126, 0.7152, 0.0722 ) ), L = ( l * ( 2.51 * l + 0.03 ) ) / ( l * ( 2.43 * l + 0.59 ) + 0.14 );
 vec3 t = x * L / max( l, 1e-4 ); return clamp( mix( c, t, 0.35 * ( 1.0 - smoothstep( 0.5, 1.0, L ) ) ), 0.0, 1.0 ); }
void main(){
 vec2 c = vUv - 0.5; float asp = uPant.x / uPant.y; vec2 ca = c * vec2( asp, 1.0 ); float r = length( ca ); vec2 uv = vUv; vec3 brilloC = vec3( 0.0 ); float gota = 0.0, vaho = 0.0;
 if ( uSumergido > 0.0 ) uv += uSumergido * 0.0022 * vec2( sin( vUv.y * 17.0 + uT * 1.1 ) + sin( vUv.y * 7.0 - uT * 0.7 ), cos( vUv.x * 13.0 + uT * 0.9 ) );
 if ( uCasco > 0.0 ) {
  uv += c * ( ( 1.0 + dot( ca, ca ) * 0.13 ) / ( 1.0 + ( asp * asp + 1.0 ) * 0.0325 ) - 1.0 ) * uCasco;
  vec2 g1 = ca * 1.15 + vec2( 0.0, uT * 0.0035 ), g2 = ca * 2.3 + vec2( 0.4, 0.2 ); vec4 a = texture2D( tGotas, g1 ), b = texture2D( tGotas, g2 ); float mg = ( 1.0 - 0.75 * uSumergido ) * smoothstep( 0.52, 0.95, r + ( texture2D( tRuido, ca * 0.7 ).r - 0.5 ) * 0.5 );
  float po = smoothstep( 0.52, 0.66, texture2D( tRuido, g1 * 0.45 + 0.17 ).b ); a.b *= po; b.b *= po; vec2 nn = ( a.rg - 0.502 ) * smoothstep( 0.05, 0.45, a.b ) + ( b.rg - 0.502 ) * 0.2 * smoothstep( 0.05, 0.45, b.b ); gota = clamp( a.b + b.b * 0.5, 0.0, 1.0 ) * mg * uCasco; uv -= nn * 0.030 * mg * uCasco;
  vaho = smoothstep( 0.62, 0.05, length( ( ca - vec2( 0.0, -0.44 ) ) * vec2( 0.62, 1.0 ) ) + ( texture2D( tRuido, ca * 0.9 ).g - 0.5 ) * 0.22 ) * uVaho * uCasco; vaho += smoothstep( 0.52, 0.95, r ) * 0.35 * uVaho * uCasco;
 }
 uv += c * uGolpe * 0.02 * sin( uT * 61.0 );
 float filo = dot( c, c ); vec2 ab = c * filo * ( uAberra + uAhogo * 0.012 + uEco * 0.014 );
 uv = clamp( uv, vec2( 0.002 ), vec2( 0.998 ) ); vec3 col; col.r = texture2D( tA, uv + ab ).r; col.g = texture2D( tA, uv ).g; col.b = texture2D( tA, uv - ab ).b;
 if ( uAfila > 0.0 ) { vec3 v = ( texture2D( tA, uv + vec2( uTam.x, 0.0 ) ).rgb + texture2D( tA, uv - vec2( uTam.x, 0.0 ) ).rgb + texture2D( tA, uv + vec2( 0.0, uTam.y ) ).rgb + texture2D( tA, uv - vec2( 0.0, uTam.y ) ).rgb ) * 0.25; vec3 k = v + 0.02; col = max( vec3( 0.0 ), col + clamp( ( col - v ) / k, -0.6, 0.6 ) * k * uAfila ); }
 float des = clamp( uAhogo * smoothstep( 0.08, 0.62, r ) + vaho * 1.5 + uEco * smoothstep( 0.05, 0.5, r ) * 0.9, 0.0, 1.0 );
 vec3 bo = mix( texture2D( tBorra, uv ).rgb, texture2D( tBorra2, uv ).rgb, smoothstep( 0.4, 1.0, des ) ); col = mix( col, bo, smoothstep( 0.0, 0.35, des ) );
 vec4 m = uConMedio > 0.5 ? texture2D( tM, uv ) : vec4( 0.0, 0.0, 0.0, 1.0 ); float lum = dot( col, vec3( 0.3, 0.6, 0.1 ) );
 col *= mix( 1.0, mix( m.a, 1.0, smoothstep( 0.6, 4.0, lum ) ), uAo );
 if ( uSumergido > 0.0 ) { vec4 pv = uProyI * vec4( vec3( uv, texture2D( tProf, uv ).r ) * 2.0 - 1.0, 1.0 ); float d = min( length( pv.xyz / pv.w ), 40.0 ); vec3 q = exp( -d * uAbs * uSumergido ); col = col * q + uTurbia * ( 1.0 - q ) * uSumergido; }
 col += m.rgb; col = mix( col, texture2D( tHalo, uv ).rgb, uHalo + 0.05 * uCasco + vaho * 0.35 );
 col += texture2D( tHalo, uv ).rgb * gota * 0.05;
 col += ( texture2D( tBorra2, vec2( 0.5 ) + c * 0.3 ).rgb * 0.5 + 0.0025 ) * vaho * 0.75;
 col *= uExpo;
 float vin = 1.0 - uVineta * smoothstep( 0.25, 1.05, r ); col *= vin * vin;
 col *= mix( 1.0, 1.0 - smoothstep( 0.10, 0.62 - 0.05 * uLatido, r + ( texture2D( tRuido, ca * 0.45 + uT * 0.012 ).r - 0.5 ) * 0.22 ), clamp( uEco, 0.0, 0.96 ) );
 if ( uCasco > 0.0 ) { float e = length( ca * vec2( 0.62, 0.90 ) * vec2( 1.78 / max( asp, 1.0 ), 1.0 ) + vec2( 0.0, 0.012 ) ); float aro = smoothstep( 0.53, 0.76, e ); col *= mix( 1.0, 1.0 - 0.94 * aro, uCasco ); vec3 luz = texture2D( tBorra2, vec2( 0.5 ) + c * 0.55 ).rgb; col += luz * uExpo * uCasco * ( 0.10 * smoothstep( 0.030, 0.0, abs( e - 0.655 ) ) * texture2D( tRuido, ca * 1.7 ).r + 0.05 * smoothstep( 0.010, 0.0, abs( e - 0.625 ) ) * smoothstep( 0.35, 0.8, texture2D( tRuido, ca * 0.6 + 0.3 ).g ) ); }
 col = pelicula( col * 0.92 );
 float L = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) ); col = mix( vec3( L ), col, uSat * ( 1.0 - 0.6 * uEco ) );
 col = mix( col, col * uTinteF * 1.02, ( 1.0 - smoothstep( 0.0, 0.42, L ) ) * 0.8 ); col = mix( col, col * vec3( 1.02, 1.0, 0.955 ), smoothstep( 0.35, 0.95, L ) );
 col += vec3( 0.05, 0.0, 0.0 ) * uRojo * ( 1.0 - r );
 col = mix( 12.92 * col, 1.055 * pow( max( col, vec3( 1e-5 ) ), vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, col ) );
 vec2 gp = floor( vUv * uPant / max( 1.0, uPant.y / 1080.0 ) ); float s = fract( uT * 7.13 ) * 91.0; float g = h( gp + s ) + h( gp + s + 17.3 ) - 1.0; g += 0.5 * ( h( floor( gp * 0.5 ) + s + 5.0 ) - 0.5 );
 col += g * uGrano * ( 0.30 + 0.9 * sqrt( max( L, 0.0 ) ) * ( 1.0 - 0.7 * L ) );
 col *= 1.0 - uFundido; gl_FragColor = vec4( col + ( h( gl_FragCoord.xy ) - 0.5 ) / 255.0, 1.0 );
}`;

export class Acabado {
  constructor(renderer) {
    const t = comunes(); this.r = renderer; this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.es = new THREE.Scene(); this.es.add(this.q); this.cam = new THREE.Camera(); this.rt = null;
    const mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending });
    const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4()), v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3());
    this.negra = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.negra.needsUpdate = true;
    this.mMedio = mat(MEDIO, { tProf: null, tSombra: this.negra, tHaz: t.haz, tRuido: t.ruido, uProyI: new THREE.Matrix4(), uCamM: new THREE.Matrix4(), uSomM: new THREE.Matrix4(), uTam: new THREE.Vector2(), uT: 0, uCerca: 0.05, uLejos: 60, uPasos: 14, uAire: 1, uConAo: 1, uConSombra: 0, uTurbio: 0, uPunto: v4(MAX_PUNTOS), uPuntoC: v3(MAX_PUNTOS), uFoco: v4(MAX_FOCOS), uFocoD: v4(MAX_FOCOS), uFocoC: v3(MAX_FOCOS), uProyD: new THREE.Vector3() });
    this.mLimpia = mat(LIMPIA, { tA: null, tProf: null, uTam: new THREE.Vector2(), uCerca: 0.05, uLejos: 60 });
    this.mBaja = mat(BAJA, { tA: null, uTam: new THREE.Vector2(), uPrimera: 0 }); this.mSube = mat(SUBE, { tA: null, tB: null, uTam: new THREE.Vector2(), uMezcla: 0.6 });
    this.mFinal = mat(FINAL, { tA: null, tM: null, tHalo: null, tBorra: null, tBorra2: null, tProf: null, tRuido: t.ruido, tGotas: t.gotas, uTam: new THREE.Vector2(), uPant: new THREE.Vector2(), uProyI: new THREE.Matrix4(), uT: 0, uExpo: 1, uHalo: 0.06, uAo: 1, uGrano: 0.045, uVineta: 0.34, uAberra: 0.006, uAhogo: 0, uCasco: 0, uVaho: 0, uEco: 0, uLatido: 0, uFundido: 0, uAfila: 0.12, uSumergido: 0, uRojo: 0, uSat: 0.95, uGolpe: 0, uConMedio: 1, uTinteF: new THREE.Vector3(0.90, 1.0, 1.05), uAbs: new THREE.Vector3(0.20, 0.085, 0.080), uTurbia: new THREE.Vector3(0.0, 0.0002, 0.00025) });
    this.f = this.mFinal.uniforms; this.m = this.mMedio.uniforms;
  }
  medir(w, h, pw, ph, { muestras = 4, medio = true, divide = 2 }) {
    this.soltar(); const HF = THREE.HalfFloatType, o = { type: HF, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.w = w; this.h = h; this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: muestras }); this.rt.depthTexture = new THREE.DepthTexture(w, h); this.rt.depthTexture.type = THREE.FloatType;
    const mw = Math.ceil(w / divide), mh = Math.ceil(h / divide); this.conMedio = medio; this.medioA = medio ? new THREE.WebGLRenderTarget(mw, mh, o) : null; this.medioB = medio ? new THREE.WebGLRenderTarget(mw, mh, o) : null;
    this.bajos = []; this.altos = []; let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.bajos.push(new THREE.WebGLRenderTarget(a, b, o)); this.altos.push(i < 5 ? new THREE.WebGLRenderTarget(a, b, o) : null); }
    this.f.uPant.value.set(pw, ph); this.f.uTam.value.set(1 / w, 1 / h);
  }
  soltar() { for (const r of [this.rt, this.medioA, this.medioB, ...(this.bajos || []), ...(this.altos || [])]) r?.dispose(); this.rt?.depthTexture?.dispose(); }
  // una pasada entera de verdad: deja compilados los pases con el destino que usan (compilados aparte salían otros)
  probar(camara, linterna) { this.r.setRenderTarget(this.rt); this.r.clear(); this.acabar(camara, 0, linterna); this.r.setRenderTarget(null); this.r.clear(); }
  pasa(mat, destino) { this.q.material = mat; this.r.setRenderTarget(destino); this.r.render(this.es, this.cam); }
  // la escena ya está en this.rt
  acabar(camara, t, linterna) {
    const m = this.m, f = this.f, prof = this.rt.depthTexture; f.uT.value = t % 1000; f.uProyI.value.copy(camara.projectionMatrixInverse); f.tProf.value = prof;
    if (this.conMedio) {
      m.tProf.value = prof; m.uProyI.value.copy(camara.projectionMatrixInverse); m.uCamM.value.copy(camara.matrixWorld); m.uT.value = t % 1000; m.uCerca.value = camara.near; m.uLejos.value = camara.far; m.uTam.value.set(1 / this.w, 1 / this.h);
      m.uProyD.value.set(camara.projectionMatrix.elements[0] * 0.5, camara.aspect, 0); const map = linterna?.shadow?.map; m.uConSombra.value = map && linterna.shadow.autoUpdate ? 1 : 0; m.tSombra.value = map ? map.texture : this.negra; if (map) m.uSomM.value.copy(linterna.shadow.matrix);
      this.pasa(this.mMedio, this.medioA); const l = this.mLimpia.uniforms; l.tA.value = this.medioA.texture; l.tProf.value = prof; l.uTam.value.set(1 / this.medioA.width, 1 / this.medioA.height); l.uCerca.value = camara.near; l.uLejos.value = camara.far; this.pasa(this.mLimpia, this.medioB);
    }
    const b = this.mBaja.uniforms, s = this.mSube.uniforms; let de = this.origen || this.rt; const imagen = de.texture;   // origen: si otro ya ha pasado la escena por sus pases (cine), se lee de ahí
    for (let i = 0; i < 6; i++) { b.tA.value = de.texture; b.uTam.value.set(1 / de.width, 1 / de.height); b.uPrimera.value = i ? 0 : 1; this.pasa(this.mBaja, this.bajos[i]); de = this.bajos[i]; }
    for (let i = 4; i >= 0; i--) { s.tA.value = de.texture; s.tB.value = this.bajos[i].texture; s.uTam.value.set(1 / de.width, 1 / de.height); s.uMezcla.value = 0.62; this.pasa(this.mSube, this.altos[i]); de = this.altos[i]; }
    f.tA.value = imagen; f.uConMedio.value = this.conMedio ? 1 : 0; f.tM.value = this.conMedio ? this.medioB.texture : this.negra; f.tHalo.value = this.altos[0].texture; f.tBorra.value = this.bajos[1].texture; f.tBorra2.value = this.altos[2].texture;
    this.pasa(this.mFinal, null);
  }
}
