// Luz propia del exterior: un solo material para todo lo de fuera (agua o aire), con focos, luz del día, ping y haces que se ven.
// No usa las luces de three: así lo de fuera no encarece ni ilumina lo de dentro.
import * as THREE from 'three';

export const FOCOS = 6;
const raizTex = new URL('../../../arte/mar/tex/', import.meta.url).href, texs = new Map();
const comun = (n, color) => textura('../../../modelos/tex/' + n, color);
// las imágenes sueltas se leen fuera del hilo de la página, ya del revés como las quiere la tarjeta. imagenes(): cuando han llegado todas las pedidas
const lee = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), llegan = new Set();
export const imagenes = () => Promise.all(llegan);
export function imagenDe(url, color, aniso) {
  const t = new THREE.Texture(); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (color) t.colorSpace = THREE.SRGBColorSpace;
  const p = lee.loadAsync(url).then((i) => { t.image = i; t.needsUpdate = true; }, () => console.warn('[mar] falta', url.split('/').pop())).finally(() => llegan.delete(p)); llegan.add(p); return t;
}
export function textura(nombre, color) {
  if (texs.has(nombre)) return texs.get(nombre);
  const t = imagenDe(raizTex + nombre + '.webp', color, 4); texs.set(nombre, t); return t;
}
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function crearClima() {
  const n = (f) => Array.from({ length: FOCOS }, f);
  return {
    uSigma: { value: v3(0.16, 0.07, 0.055) },      // absorción por metro
    uCielo: { value: v3() }, uHor: { value: v3() }, uFondo: { value: v3() },   // color del medio mirando arriba, al frente y abajo
    uSolD: { value: v3(0, 1, 0) }, uSolC: { value: v3() }, uHalo: { value: 0 },  // sol o luna
    uArr: { value: v3() }, uAba: { value: v3() },  // ambiente
    uFP: { value: n(() => v3()) }, uFD: { value: n(() => v3(1, 0, 0)) }, uFC: { value: n(() => v3()) }, uFK: { value: n(() => new THREE.Vector4(0.9, 0.8, 1, 0)) }, // cos dentro, cos fuera, haz, —
    uTurbio: { value: 0.05 }, uLejos: { value: 60 }, uMota: { value: 1 }, uPing: { value: new THREE.Vector4(0, 0, 0, -1) }, uPingC: { value: v3(0.25, 1, 0.75) },
    uT: { value: 0 }, uSombra: { value: null }, uSomM: { value: new THREE.Matrix4() }, uSomQue: { value: -1 }, uMojado: { value: 0 }, uFlota: { value: -1e4 }, uCerca: { value: 0 }, uSemi: { value: 0 },
    uMuere: { value: 0 }, uAparte: { value: 0 }, uBlando: { value: new THREE.Vector2(1, 0) },
  };
}
export function foco(c, i, pos, dir, color, fuerza, angulo = 0.4, haz = 1, borde = 0.55) {
  c.uFP.value[i].copy(pos); c.uFD.value[i].copy(dir).normalize(); c.uFC.value[i].set(color[0], color[1], color[2]).multiplyScalar(fuerza); c.uFK.value[i].set(Math.cos(angulo * borde), Math.cos(angulo), haz, 0);
}
export const apagaFocos = (c) => { for (const f of c.uFC.value) f.set(0, 0, 0); };

export const COMUN = /* glsl */`
#define PI2 6.2831853
uniform vec3 uSigma, uCielo, uHor, uFondo, uSolD, uSolC, uArr, uAba, uPingC; uniform float uHalo, uTurbio, uLejos, uT, uSomQue, uMojado, uFlota, uMota, uCerca, uSemi, uMuere, uAparte; uniform vec4 uPing; uniform vec2 uBlando;
uniform vec3 uFP[${FOCOS}], uFD[${FOCOS}], uFC[${FOCOS}]; uniform vec4 uFK[${FOCOS}]; uniform highp sampler2D uSombra; uniform mat4 uSomM;
float h31( vec3 p ){ p = fract( p * 0.1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); }
float h21( vec2 p ){ vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float rui( vec3 p ){ vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( h31( i ), h31( i + vec3( 1, 0, 0 ) ), f.x ), mix( h31( i + vec3( 0, 1, 0 ) ), h31( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( h31( i + vec3( 0, 0, 1 ) ), h31( i + vec3( 1, 0, 1 ) ), f.x ), mix( h31( i + vec3( 0, 1, 1 ) ), h31( i + vec3( 1 ) ), f.x ), f.y ), f.z ); }
float rui2( vec2 p ){ vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h21( i ), h21( i + vec2( 1, 0 ) ), f.x ), mix( h21( i + vec2( 0, 1 ) ), h21( i + vec2( 1 ) ), f.x ), f.y ); }
float fbm2( vec2 p ){ float s = 0.0, a = 0.5; for ( int i = 0; i < 5; i ++ ) { s += a * rui2( p ); p = mat2( 1.6, 1.2, -1.2, 1.6 ) * p + 3.1; a *= 0.5; } return s; }
float ign( vec2 p ){ return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
vec3 medio( vec3 d ){ vec3 c = d.y > 0.0 ? mix( uHor, uCielo, d.y * ( 2.0 - d.y ) * uBlando.x + ( 1.0 - uBlando.x ) * pow( d.y, 0.6 ) ) : mix( uHor, uFondo, -d.y * ( 2.0 + d.y ) ); float s = max( dot( d, uSolD ), 0.0 ); return c + uSolC * uHalo * ( 0.05 * pow( s, 5.0 ) + 0.18 * pow( s, 48.0 ) ); }
float enSombra( vec3 p, float sesgo ){
#ifdef SOMBRA
 vec4 s = uSomM * vec4( p, 1.0 ); s.xyz /= s.w; if ( s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0 || s.z > 1.0 || s.w < 0.0 ) return 1.0; return step( s.z - sesgo, texture2D( uSombra, s.xy ).r );
#else
 return 1.0;
#endif
}
float suaveSombra( vec3 p ){
#ifdef SOMBRA
 float a = ign( gl_FragCoord.xy ) * PI2, s = 0.0; vec4 q = uSomM * vec4( p, 1.0 ); q.xyz /= q.w; if ( q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0 || q.w < 0.0 ) return 1.0;
 for ( int i = 0; i < 9; i ++ ) { float f = float( i ), r = sqrt( ( f + 0.5 ) / 9.0 ) * 0.0032; float b = a + f * 2.4; s += step( q.z - 0.0009, texture2D( uSombra, q.xy + r * vec2( cos( b ), sin( b ) ) ).r ); } return s / 9.0;
#else
 return 1.0;
#endif
}
float cono( int i, vec3 dl ){ return smoothstep( uFK[ i ].y, uFK[ i ].x, dot( dl, uFD[ i ] ) ); }
// luz que el agua (o la bruma) devuelve a la cámara a lo largo del rayo. Foco a foco: se corta el rayo con su cono y se reparten los pasos
// por ángulo visto desde la lámpara (así 1/r² desaparece de la cuenta). Cada paso cae donde hay luz, y el grano no se ve
vec3 haces( vec3 o, vec3 d, float largo ){
 if ( uAparte > 0.5 ) return vec3( 0.0 ); vec3 s = vec3( 0.0 ); largo = min( largo, uLejos ); float j = fract( ign( gl_FragCoord.xy ) + uSemi );
 for ( int k = 0; k < ${FOCOS}; k ++ ) {
  float w = uFC[ k ].g * uFK[ k ].z; if ( w <= 0.0 ) continue; vec3 q = o - uFP[ k ]; float t0 = uCerca, t1 = largo, ca = uFK[ k ].y;
  if ( ca > 0.02 ) { float dd = dot( d, uFD[ k ] ), oo = dot( q, uFD[ k ] ), c2 = ca * ca, A = dd * dd - c2, B = dd * oo - c2 * dot( q, d ), C = oo * oo - c2 * dot( q, q ), D = B * B - A * C;
   if ( D <= 0.0 ) { if ( A < 0.0 || oo < 0.0 ) continue; }
   else { D = sqrt( D ); float r1 = ( -B - D ) / A, r2 = ( -B + D ) / A; if ( A < 0.0 ) { float a = min( r1, r2 ), b = max( r1, r2 ); if ( oo + dd * 0.5 * ( a + b ) < 0.0 ) continue; t0 = max( t0, a ); t1 = min( t1, b ); } else if ( dd > 0.0 ) t0 = max( t0, max( r1, r2 ) ); else t1 = min( t1, min( r1, r2 ) ); } }
  if ( t1 <= t0 ) continue;
  float tc = -dot( q, d ), h = sqrt( max( dot( q, q ) - tc * tc, 0.0 ) + 1.8 ), a0 = atan( ( t0 - tc ) / h ), da = ( atan( ( t1 - tc ) / h ) - a0 ) / float( PASOS );
  for ( int i = 0; i < PASOS; i ++ ) {
   float t = clamp( tc + h * tan( a0 + da * ( float( i ) + j ) ), t0, t1 ); vec3 p = o + d * t, L = p - uFP[ k ]; float r = max( length( L ), 1e-3 ), c = cono( k, L / r );
   if ( float( k ) == uSomQue ) c *= enSombra( p, 0.0008 ); if ( uCerca > 0.0 ) c *= sqrt( smoothstep( uCerca, uCerca * 2.8, t ) );
   float n = 1.0 + uMota * ( rui( p * 0.55 + vec3( uT * 0.05, -uT * 0.03, uT * 0.02 ) ) - 0.5 ) * 1.3, g = 0.35 + 1.1 * pow( 0.5 + 0.5 * dot( d, -L / r ), 6.0 );
   s += uFC[ k ] * uFK[ k ].z * smoothstep( 0.0, 1.4, r ) * c * c * max( n, 0.05 ) * g * exp( -( uSigma + uMuere ) * r - uSigma * t ) * da / h;
  }
 }
 return s * uTurbio;
}`;

const VERT = /* glsl */`
#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
varying vec3 vP, vN, vL, vNL; varying vec2 vU; varying float vAzar; varying vec3 vCol;
#if defined( TRIPLANAR ) || defined( METAL )
 flat varying mat3 vM;
#endif
uniform float uT, uChafa; uniform vec4 uOnda; uniform vec3 uPieza;
void main(){
 vU = uv; vec3 objectNormal = normal; 
 #include <morphnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <morphtarget_vertex>
 #include <skinning_vertex>
 vNL = objectNormal; vL = transformed; vAzar = 0.0; vCol = vec3( 1.0 );
 #ifdef CHAFA   // el casco cede: se cierra sobre su eje en gajos, se acorta y se parte por la mitad. Vale para todas las piezas a la vez
 if ( uChafa > 0.0 ) { float k = uChafa; vec3 p = transformed + uPieza; vec2 q = p.yz - vec2( 1.15, 0.0 ); float a = atan( q.y, q.x ), lob = cos( a * 3.0 + p.x * 0.55 + 1.7 * sin( p.x * 0.31 ) ), ond = sin( p.x * 1.35 + 2.0 * sin( a * 2.0 + p.x * 0.2 ) );
  q *= 1.0 - k * ( 0.50 + 0.17 * lob + 0.13 * ond ); q.x *= 1.0 - 0.30 * k; q.x -= k * 1.5 * smoothstep( 7.0, 0.0, abs( p.x - 13.0 ) ); p.x = 12.0 + ( p.x - 12.0 ) * ( 1.0 - 0.20 * k ) + k * 0.45 * sin( a * 2.0 + p.x * 0.6 ); p.yz = q + vec2( 1.15, 0.0 ); transformed = p - uPieza; }
 #endif
 mat4 M = modelMatrix;
 #ifdef USE_INSTANCING
  M = M * instanceMatrix; vAzar = fract( instanceMatrix[ 3 ].x * 0.137 + instanceMatrix[ 3 ].z * 0.31 + instanceMatrix[ 0 ].x );
  #ifdef USE_INSTANCING_COLOR
   vCol = instanceColor;
  #endif
 #endif
 #ifdef ONDEA
  transformed.xz += uOnda.x * pow( max( position.y, 0.0 ), 1.5 ) * vec2( sin( uT * uOnda.y + position.y * uOnda.z + vAzar * 40.0 ), cos( uT * uOnda.y * 0.8 + position.y * uOnda.z * 1.2 + vAzar * 25.0 ) );
 #endif
 #ifdef PEZ
  transformed.z += sin( uT * uOnda.y * ( 0.8 + 0.5 * vAzar ) + position.x * uOnda.z + vAzar * 50.0 ) * uOnda.x * ( 0.3 - position.x );
 #endif
 vec4 w = M * vec4( transformed, 1.0 ); vP = w.xyz; mat3 m3 = mat3( M ); vN = normalize( m3 * objectNormal );
 #if defined( TRIPLANAR ) || defined( METAL )
  vM = mat3( normalize( m3[ 0 ] ), normalize( m3[ 1 ] ), normalize( m3[ 2 ] ) ); vL *= length( m3[ 0 ] );
 #endif
 gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */`
precision highp float;
${COMUN}
varying vec3 vP, vN, vL, vNL; varying vec2 vU; varying float vAzar; varying vec3 vCol;
uniform vec3 uColor, uEmis, uNoc; uniform float uChafa, uRug, uMet, uRelieve, uOp, uVerdin, uTrans, uNorK, uDetalle; uniform sampler2D tMap, tNor, tOrm, tEmi, tRoca, tRocaN, tFan, tFanN;
#if defined( TRIPLANAR ) || defined( METAL )
 flat varying mat3 vM;
 vec4 tri( sampler2D t, vec3 p, vec3 w ){ return texture2D( t, p.zy ) * w.x + texture2D( t, p.xz ) * w.y + texture2D( t, p.xy ) * w.z; }
#endif
vec3 perturba( vec3 n, vec3 m ){ vec3 q0 = dFdx( vP ), q1 = dFdy( vP ); vec2 s0 = dFdx( vU ), s1 = dFdy( vU ); vec3 a = cross( q1, n ), b = cross( n, q0 ), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float d = max( dot( T, T ), dot( B, B ) ), k = d == 0.0 ? 0.0 : inversesqrt( d ); return normalize( T * m.x * k + B * m.y * k + n * m.z ); }
void main(){
 vec3 d = vP - cameraPosition; float dist = length( d ); d /= dist;
 vec3 n = normalize( vN ); if ( dot( n, d ) > 0.0 && gl_FrontFacing == false ) n = -n; vec3 ng = n;
 #ifdef CHAFA
  if ( uChafa > 0.0 ) { vec3 fl = normalize( cross( dFdx( vP ), dFdy( vP ) ) ); if ( dot( fl, d ) > 0.0 ) fl = -fl; n = normalize( mix( n, fl, clamp( uChafa * 3.0, 0.0, 0.9 ) ) ); ng = n; }
 #endif
 vec3 alb = uColor * vCol; float rug = uRug, met = uMet, ao = 1.0, op = uOp; vec3 emi = uEmis;
 #ifdef CON_MAPA
  vec4 mm = texture2D( tMap, vU ); alb *= mm.rgb;
  #ifdef VENTANAS   // solo brillan los cristales: el horneado los dejó crema claro y todo lo demás es más oscuro
   emi *= vec3( 3.2, 1.0, 0.30 ) * smoothstep( 0.55, 0.80, mm.r ) * smoothstep( 0.12, 0.30, mm.r - mm.b );
  #endif

  #ifdef RECORTE
   if ( mm.a < 0.5 ) discard;
  #endif
 #endif
 #ifdef CON_ORM
  vec3 orm = texture2D( tOrm, vU ).rgb; ao = orm.r; rug *= orm.g; met *= orm.b;
 #endif
 #ifdef CON_NORMAL
  vec3 nm = texture2D( tNor, vU ).xyz * 2.0 - 1.0; 
  #ifdef TRIPLANAR
   ao = nm.z * 0.5 + 0.5; nm.xy *= uNorK; nm.z = sqrt( max( 0.05, 1.0 - dot( nm.xy, nm.xy ) ) );
  #else
   nm.xy *= uNorK;
  #endif
  n = perturba( n, nm );
 #endif
 #ifdef CON_EMI
  emi *= texture2D( tEmi, vU ).rgb;
 #endif
 #ifdef TRIPLANAR
  { vec3 nl = transpose( vM ) * n, w = pow( abs( nl ), vec3( 5.0 ) ); w /= w.x + w.y + w.z; vec3 p = vL * 0.155 + vAzar * 7.0; vec2 sg = vec2( 1.0 );
   vec4 c1 = tri( tRoca, p, w ), k1 = tri( tRocaN, p, w ); vec3 p2 = p.yzx * 4.7 + 0.37, w2 = w.yzx; float cerca = smoothstep( 26.0, 6.0, dist ); vec4 k2 = tri( tRocaN, p2, w2 );
   vec2 t1 = ( k1.xy * 2.0 - 1.0 ) * 1.5, t2 = ( k2.xy * 2.0 - 1.0 ) * 1.1 * cerca; vec2 tt = t1 + t2;
   vec3 dl = vec3( 0.0, tt.y, tt.x ) * w.x + vec3( tt.x, 0.0, tt.y ) * w.y + vec3( tt.x, tt.y, 0.0 ) * w.z; n = normalize( n + vM * dl * uDetalle );
   float cav = k1.z * mix( 1.0, 0.45 + k2.z * 1.1, cerca ); alb = c1.rgb * uColor * vCol * 1.9 * mix( 1.0, 0.45 + 1.1 * k2.z, cerca ); 
   float man = rui( vP * 0.0 + vL * 0.12 + vAzar * 9.0 ); alb *= mix( vec3( 0.62, 0.68, 0.72 ), vec3( 1.25, 1.08, 0.9 ), man );
   float lecho = smoothstep( 0.42, 0.78, n.y * 0.55 + ng.y * 0.5 + ( cav - 0.5 ) * 0.3 + ( man - 0.5 ) * 0.25 ); vec3 fk = texture2D( tFanN, vL.xz * 0.3 ).xyz; vec3 fc = texture2D( tFan, vL.xz * 0.3 ).rgb; alb = mix( alb, fc * uColor * vCol * 1.35, lecho ); n = normalize( mix( n, normalize( ng + vec3( fk.x * 2.0 - 1.0, 0.0, fk.y * 2.0 - 1.0 ) * 0.9 ), lecho * 0.85 ) );
   ao *= mix( 0.35 + 0.8 * cav, 1.0, lecho ); rug = 0.92; }
 #endif
 vec3 panza = vec3( 0.0 ); float bp = 0.0;
 #ifdef PANZA   // bajo la línea de agua, minio viejo: el horneado mezclaba manchas verdes y naranjas y parecía camuflaje
  { float b = smoothstep( -0.42, -0.62, vL.y + 0.10 * ( rui( vL * 1.7 ) - 0.5 ) ), l = dot( alb, vec3( 0.35, 0.5, 0.15 ) ); float baba = smoothstep( 0.45, 0.8, rui( vec3( vL.x * 1.6, vL.y * 0.35, vL.z * 1.6 ) ) * 0.7 + rui( vL * vec3( 5.0, 1.0, 5.0 ) ) * 0.3 ); vec3 mi = mix( vec3( 0.105, 0.030, 0.020 ), vec3( 0.050, 0.024, 0.019 ), baba ) * ( 0.75 + min( l * 4.0, 0.6 ) ); panza = mi; bp = b; alb = mix( alb, mi, b ); rug = mix( rug, max( rug, 0.62 ), b ); }
 #endif
 #ifdef METAL   // detalle de cerca con las texturas comunes del barco: pintura en capas y óxido, según lo que diga el horneado
  { float cerca = smoothstep( 34.0, 7.0, dist ); if ( cerca > 0.0 ) { vec3 nl = transpose( vM ) * ng, w = pow( abs( nl ), vec3( 6.0 ) ); w /= w.x + w.y + w.z; vec3 p = vL * 0.72; float ox = smoothstep( 1.25, 1.9, alb.r / max( alb.g, 0.001 ) ); vec4 a = tri( tRoca, p, w ), b = tri( tRocaN, p * 1.31, w ); vec3 na = mix( tri( tFan, p, w ).xyz, tri( tFanN, p * 1.31, w ).xyz, ox ) * 2.0 - 1.0;
   vec3 det = mix( a.rgb / vec3( 0.060, 0.080, 0.058 ), b.rgb / vec3( 0.085, 0.030, 0.012 ), ox ); alb *= mix( vec3( 1.0 ), clamp( det, 0.25, 2.2 ), cerca * 0.7 ); rug = clamp( rug + ( 0.5 - ( ox > 0.5 ? b.a : a.a ) ) * 0.25 * cerca, 0.12, 1.0 );
   vec3 dl = vec3( 0.0, na.y, na.x ) * w.x + vec3( na.x, 0.0, na.y ) * w.y + vec3( na.x, na.y, 0.0 ) * w.z; n = normalize( n + vM * dl * 0.7 * cerca ); } }
 #endif
 #ifdef PANZA
  alb = mix( alb, panza, bp * 0.86 );
 #endif
 #ifdef VIDA   // costra y crecimientos (el gemelo, los pecios)
  { vec3 q = vL * 1.3; vec3 to = vec3( rui( q * 0.9 ), rui( q.yzx * 0.9 + 5.0 ), rui( q.zxy * 0.9 + 11.0 ) ) * 2.2; float a = rui( ( q + to ) * mat3( 0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6 ) * 0.6 ) * 0.42 + rui( q.zxy * 1.9 + to ) * 0.28 + rui( q * 6.3 + to ) * 0.24 + rui( q * 17.0 ) * 0.16, g = smoothstep( 0.80 - uVerdin * 0.5, 1.06 - uVerdin * 0.45, a + n.y * 0.16 ); float cel = rui( q * 11.0 ), cel2 = rui( q * 27.0 ); vec3 cr = mix( vec3( 0.085, 0.075, 0.060 ), vec3( 0.20, 0.185, 0.155 ), cel ) * ( 0.45 + 0.8 * cel2 ); alb = mix( alb, cr, g ); rug = mix( rug, 0.95, g ); met *= 1.0 - g; ao *= mix( 1.0, 0.5 + 0.6 * cel2, g ); n = normalize( n + g * 0.55 * ( vec3( rui( q * 14.0 ), rui( q * 14.0 + 9.0 ), rui( q * 14.0 + 21.0 ) ) - 0.5 ) ); }
 #endif
 if ( uMojado > 0.0 ) { float ch = smoothstep( 0.35, 0.7, rui( vec3( vL.xy * vec2( 2.0, 0.35 ), vL.z * 2.0 ) + vec3( 0.0, uT * 0.25, 0.0 ) ) ); alb *= 1.0 - 0.45 * uMojado; rug = mix( rug, 0.16 + 0.22 * ch, uMojado * 0.8 ); }
 vec3 dif = alb * ( 1.0 - met ), f0 = mix( vec3( 0.04 ), alb, met ); float a2 = max( rug * rug, 0.02 ); a2 *= a2; float nv = max( dot( n, -d ), 0.001 );
 vec3 col = dif * mix( uAba, uArr, n.y * 0.5 + 0.5 ) * ao;
 col += medio( reflect( d, n ) ) * ( f0 + ( 1.0 - f0 ) * pow( 1.0 - nv, 5.0 ) * 0.6 ) * ao * ( 1.0 - rug * 0.85 );
 for ( int k = 0; k < ${FOCOS} + 1; k ++ ) {
  vec3 L, li; float tr = 0.0;
  if ( k == ${FOCOS} ) { L = uSolD; li = uSolC; if ( uSomQue == ${FOCOS}.0 ) li *= suaveSombra( vP + ng * 0.04 ); }
  else { if ( uFC[ k ].g <= 0.0 ) continue; vec3 q = vP - uFP[ k ]; float r2 = dot( q, q ), r = sqrt( r2 ); q /= r; float c = cono( k, q ); if ( c <= 0.0 ) continue; li = uFC[ k ] * c * exp( -uSigma * r ) / ( 0.4 + r2 ); if ( float( k ) == uSomQue ) li *= suaveSombra( vP + ng * 0.03 ); L = -q; }
  float nl = dot( n, L ); vec3 H = normalize( L - d ); float nh = max( dot( n, H ), 0.0 ), hl = max( dot( H, L ), 0.0 ), q = nh * nh * ( a2 - 1.0 ) + 1.0, D = a2 / ( 3.1416 * q * q ), kk = ( rug + 1.0 ) * ( rug + 1.0 ) / 8.0, nll = max( nl, 0.0 ), G = 0.25 / ( ( nll * ( 1.0 - kk ) + kk ) * ( nv * ( 1.0 - kk ) + kk ) );
  col += li * ( dif * 0.3183 * ( nll + uTrans * ( max( 0.0, -nl ) * vec3( 1.0, 0.45, 0.3 ) + 0.25 ) ) * mix( 1.0, ao, 0.6 ) + min( D * G, 40.0 ) * ( f0 + ( 1.0 - f0 ) * pow( 1.0 - hl, 5.0 ) ) * nll );
 }
 col += emi;
 #ifdef NOCTI
  { float p = smoothstep( 0.62, 0.9, rui( vL * 3.0 + vAzar * 30.0 ) ) ; col += uNoc * p * ( 0.5 + 0.5 * sin( uT * 0.7 + vAzar * 40.0 + vL.y * 1.5 ) ); }
 #endif
 if ( uPing.w > 0.0 ) { float r = distance( vP, uPing.xyz ), k = uPing.w - r; if ( k > 0.0 ) { float aro = exp( -k * 1.3 ), cola = exp( -k * 0.13 ); float bor = pow( 1.0 - abs( dot( n, normalize( vP - uPing.xyz ) ) ), 1.6 ), pt = step( 0.45, h31( floor( vP * 7.0 ) ) ); col += uPingC * ( aro * ( 0.25 + bor ) + cola * ( 0.03 + 0.22 * bor ) * pt ) * exp( -r * 0.028 ) * exp( -uPing.w * 0.016 ) * ( 0.5 + ao * 0.5 ); } }
 vec3 T = exp( -uSigma * dist ); col = col * T + medio( d ) * ( 1.0 - T );
 #ifndef SIN_HAZ
  col += haces( cameraPosition, d, dist );
 #endif
 gl_FragColor = vec4( col, op );
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

const blanca = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; };
let _bl; const bl = () => (_bl ??= blanca());
// de: material de three del que copiar mapas; extra: { triplanar, vida, ondea, pez, nocti, sombra, pasos, … uniformes sueltos }
export function material(clima, de = null, x = {}) {
  const defines = { PASOS: x.pasos ?? 6 }, p = (k, v) => { if (v) defines[k] = ''; };
  const metal = !!de?.map && !x.triplanar && /^sub_c|^barco|^pluma|^gancho|^carmela|^cota$|^ancla/.test(de.name || '') && x.metal !== false; p('METAL', metal); p('TRIPLANAR', x.triplanar); p('VIDA', x.vida); p('ONDEA', x.ondea); p('PEZ', x.pez); p('NOCTI', x.nocti); p('SOMBRA', x.sombra); p('SIN_HAZ', x.sinHaz); p('VENTANAS', x.ventanas); p('CHAFA', x.chafa); p('PANZA', /^sub_casco/.test(de?.name || ''));
  p('CON_MAPA', de?.map); p('CON_NORMAL', de?.normalMap); p('CON_ORM', de?.roughnessMap || de?.metalnessMap); p('CON_EMI', de?.emissiveMap); p('RECORTE', de?.alphaTest > 0);
  const c = de?.color ?? new THREE.Color(1, 1, 1), e = x.emis ?? (de?.emissive && (de.emissiveIntensity ?? 1) > 0 ? de.emissive.toArray().map((v) => v * (de.emissiveIntensity ?? 1)) : [0, 0, 0]);
  return new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, defines, side: x.side ?? de?.side ?? THREE.FrontSide, transparent: !!x.transparente, depthWrite: !x.transparente, blending: x.mezcla ?? THREE.NormalBlending,
    uniforms: { ...clima, uColor: { value: x.color ? v3(...x.color) : v3(c.r, c.g, c.b) }, uEmis: { value: v3(...e) }, uNoc: { value: v3(...(x.noc ?? [0, 0, 0])) }, uRug: { value: x.rug ?? de?.roughness ?? 0.8 }, uMet: { value: x.met ?? de?.metalness ?? 0 }, uRelieve: { value: 1 }, uNorK: { value: x.norK ?? 1 }, uDetalle: { value: x.detalle ?? 1 }, uOp: { value: x.op ?? 1 }, uChafa: x.chafa ?? { value: 0 }, uPieza: { value: v3(...(x.pieza ?? [0, 0, 0])) }, uVerdin: { value: x.verdin ?? 0 }, uTrans: { value: x.trans ?? 0 }, uOnda: { value: new THREE.Vector4(...(x.onda ?? [0, 1, 1, 0])) },
      tMap: { value: de?.map ?? bl() }, tNor: { value: de?.normalMap ?? bl() }, tOrm: { value: de?.roughnessMap ?? de?.metalnessMap ?? bl() }, tEmi: { value: de?.emissiveMap ?? bl() }, ...(metal ? { tRoca: { value: comun('verde_b', true) }, tRocaN: { value: comun('oxido_b', true) }, tFan: { value: comun('verde_n') }, tFanN: { value: comun('oxido_n') } } : { tRoca: { value: textura('roca_c', true) }, tRocaN: { value: textura('roca_n') }, tFan: { value: textura('fango_c', true) }, tFanN: { value: textura('fango_n') } }) },
  });
}
// Viste un modelo entero (de quien sea) con la luz de fuera
export function vestir(obj, clima, x = {}) {
  const hechos = new Map(), uno = (m) => { if (m.isShaderMaterial && !m.uniforms?.tMap) return m; if (!hechos.has(m)) hechos.set(m, material(clima, m, typeof x === 'function' ? x(m) : x)); return hechos.get(m); };
  obj.traverse((o) => { if (o.isLight) o.visible = false; if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(uno) : uno(o.material); }); return obj;
}

// Sombra de un foco (o del sol, que = FOCOS): una textura de profundidad vista desde la luz
export function crearSombra(tam = 2048) {
  const rt = new THREE.WebGLRenderTarget(tam, tam, { depthBuffer: true }); rt.depthTexture = new THREE.DepthTexture(tam, tam); rt.depthTexture.type = THREE.UnsignedIntType; rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  const plano = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), pc = new THREE.PerspectiveCamera(60, 1, 0.5, 200), oc = new THREE.OrthographicCamera(-20, 20, 20, -20, 0.5, 200), sesgo = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), q = new THREE.Vector3();
  return {
    textura: rt.depthTexture,
    pintar(renderer, escena, clima, que, ocultar = [], centro = null, radio = 20) {
      clima.uSomQue.value = que; if (que < 0) return; let c;
      if (que === FOCOS) { c = oc; c.left = c.bottom = -radio; c.right = c.top = radio; c.updateProjectionMatrix(); c.position.copy(centro).addScaledVector(clima.uSolD.value, 90); c.lookAt(centro); }
      else { c = pc; c.fov = Math.min(150, THREE.MathUtils.radToDeg(Math.acos(clima.uFK.value[que].y)) * 2 + 2); c.updateProjectionMatrix(); c.position.copy(clima.uFP.value[que]); q.copy(c.position).add(clima.uFD.value[que]); c.up.set(Math.abs(clima.uFD.value[que].y) > 0.95 ? 1 : 0, Math.abs(clima.uFD.value[que].y) > 0.95 ? 0 : 1, 0); c.lookAt(q); }
      c.updateMatrixWorld(); clima.uSomM.value.copy(sesgo).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); clima.uSombra.value = null;
      const vis = ocultar.map((o) => o.visible); for (const o of ocultar) o.visible = false; const an = renderer.getRenderTarget(), auto = renderer.autoClear; escena.overrideMaterial = plano; renderer.autoClear = true; renderer.setRenderTarget(rt); renderer.render(escena, c); renderer.setRenderTarget(an); renderer.autoClear = auto; escena.overrideMaterial = null; ocultar.forEach((o, i) => { o.visible = vis[i]; });
      clima.uSombra.value = rt.depthTexture;
    },
    soltar() { rt.dispose(); rt.depthTexture.dispose(); },
  };
}

// En las cinemáticas los haces no los calcula cada material: se hacen una sola vez, a media resolución y con la profundidad ya pintada.
// Con clima.uAparte a 1 los materiales no los suman. pintar(renderer, A, cam, tmp) los echa encima de A.rt
export function crearHaces(clima, cop) {
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', base = { vertexShader: VS, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }, inv = { value: new THREE.Matrix4() }, ojo = { value: new THREE.Vector3() }, prof = { value: null }, nf = { value: new THREE.Vector2() }; let rt = null;
  const LEJOS = 'uniform vec2 uNF; float zeta( float r ){ float d = r * 2.0 - 1.0; return 2.0 * uNF.x * uNF.y / ( uNF.y + uNF.x - d * ( uNF.y - uNF.x ) ); }';
  const mH = new THREE.ShaderMaterial({ ...base, defines: { PASOS: 8, SOMBRA: '' }, uniforms: { ...clima, uAparte: { value: 0 }, tP: prof, uInv: inv, uOjo: ojo, uNF: nf }, fragmentShader: `precision highp float; ${COMUN} ${LEJOS} varying vec2 vUv; uniform sampler2D tP; uniform mat4 uInv; uniform vec3 uOjo;
    void main(){ ivec2 q = ivec2( gl_FragCoord.xy ) * 2; float r = texelFetch( tP, min( q, textureSize( tP, 0 ) - 1 ), 0 ).r; vec4 w = uInv * vec4( vUv * 2.0 - 1.0, r * 2.0 - 1.0, 1.0 ); vec3 d = w.xyz / w.w - uOjo; float l = length( d ); gl_FragColor = vec4( haces( uOjo, d / l, l ), zeta( r ) ); }` });
  const mS = new THREE.ShaderMaterial({ ...base, uniforms: { tA: { value: null }, tH: { value: null }, tP: prof, uNF: nf }, fragmentShader: `precision highp float; ${LEJOS} varying vec2 vUv; uniform sampler2D tA, tH, tP;
    void main(){ ivec2 t = textureSize( tH, 0 ); vec2 q = vUv * vec2( t ) - 0.5; ivec2 b = ivec2( floor( q ) ); float z = zeta( texelFetch( tP, ivec2( gl_FragCoord.xy ), 0 ).r ); vec4 s = vec4( 0.0 );
     for ( int y = -1; y <= 2; y ++ ) for ( int x = -1; x <= 2; x ++ ) { ivec2 c = b + ivec2( x, y ); vec4 h = texelFetch( tH, clamp( c, ivec2( 0 ), t - 1 ), 0 ); vec2 e = vec2( c ) - q; float w = exp( -dot( e, e ) * 0.75 ) / ( 0.02 + abs( h.a - z ) / z ); s += vec4( h.rgb * w, w ); }
     vec4 a = texture2D( tA, vUv ); gl_FragColor = vec4( a.rgb + s.rgb / s.a, a.a ); }` });
  return { calienta: [mH, mS], suelta() { rt?.dispose(); rt = null; }, pintar(r, A, cam, tmp, copia) {
    const w = A.w + 1 >> 1, h = A.h + 1 >> 1; if (!rt || rt.width !== w || rt.height !== h) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); }
    inv.value.copy(cam.matrixWorld).multiply(cam.projectionMatrixInverse); ojo.value.setFromMatrixPosition(cam.matrixWorld); prof.value = A.rt.depthTexture; nf.value.set(cam.near, cam.far); mS.uniforms.tA.value = A.rt.texture; mS.uniforms.tH.value = rt.texture;
    A.pasa(mH, rt); A.pasa(mS, tmp); copia(); prof.value = null; } };
}
