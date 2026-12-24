// Lo que hace que la chapa esté viva: a los materiales de los GLB se les añade el mapa de luz por el brillo de su sala, reflejos
// de la propia sala con corrección de caja, humedad que corre, charcos, marca del agua, cáusticas del pozo y el reflejo de «esto se toca».
import * as THREE from 'three';
import { comunes } from './texturas.js';

const T = comunes();
export const G = {
  uT: { value: 0 }, tRuido: { value: T.ruido }, tChorros: { value: T.chorros }, tCaus: { value: T.causticas },
  uAgua: { value: -9 },            // altura del agua en la sala (m); -9 = seco
  uMarca: { value: -9 },           // hasta dónde llegó
  uHumedad: { value: 0.5 },
  uPozo: { value: new THREE.Vector4(0, -9, 0, 0) },   // x, y, z, fuerza
  uPozoColor: { value: new THREE.Color(0.10, 0.62, 0.55) },
};

const VERT_PARS = `
varying vec3 vPosM; varying vec3 vNorM;
`;
const VERT = `
{ vec4 pM = vec4( transformed, 1.0 ); vec3 nM = objectNormal;
#ifdef USE_INSTANCING
 pM = instanceMatrix * pM; nM = mat3( instanceMatrix ) * nM;
#endif
vPosM = ( modelMatrix * pM ).xyz; vNorM = mat3( modelMatrix ) * nM; }
`;
const FRAG_PARS = `
varying vec3 vPosM; varying vec3 vNorM;
uniform float uT, uAgua, uMarca, uHumedad, uResalte, uDifusa, uMedia, uSeco; uniform vec4 uPozo; uniform vec3 uPozoColor, uBrillo, uCajaMin, uCajaMax, uCajaPos;
uniform sampler2D tRuido, tChorros, tCaus;
float gMojado = 0.0;
`;
const CUERPO = `
{
 vec3 nG = normalize( vNorM ) * ( gl_FrontFacing ? 1.0 : -1.0 );
 vec4 rA = texture2D( tRuido, vPosM.xz * 0.21 + vPosM.y * 0.13 );
 float pared = smoothstep( 0.75, 0.35, abs( nG.y ) ), suelo = smoothstep( 0.75, 0.96, nG.y ), techo = smoothstep( 0.6, 0.95, -nG.y );
 vec3 nMun = inverseTransformDirection( normal, viewMatrix );
 float moja = 0.0;
#ifdef VIVA
 if ( pared > 0.01 ) {
  bool porX = abs( nG.x ) > abs( nG.z ); vec2 uvP = vec2( porX ? vPosM.z : vPosM.x, vPosM.y );
  vec4 ch = texture2D( tChorros, uvP * vec2( 0.62, 0.42 ) );
  float zona = smoothstep( 0.62 - uHumedad * 0.42, 0.95 - uHumedad * 0.30, texture2D( tRuido, uvP * vec2( 0.17, 0.05 ) + 0.37 ).g + 0.12 * ch.a );
  float cuenta = texture2D( tChorros, uvP * vec2( 0.62, 0.42 ) + vec2( 0.0, uT * 0.055 ) ).b + texture2D( tChorros, uvP * vec2( 0.62, 0.42 ) + vec2( 0.31, uT * 0.021 ) ).b;
  float hilo = ch.r * zona, alto = ch.g * zona * ( 0.55 + 0.9 * cuenta );
  moja = max( hilo * 0.95, zona * smoothstep( 0.45, 0.85, ch.a ) * 0.55 ) * pared;
  float dx = dFdx( alto ), dy = dFdy( alto ); vec3 px = dFdx( vPosM ), py = dFdy( vPosM );
  vec3 gr = ( dx * cross( py, nG ) + dy * cross( nG, px ) ) / max( 1e-6, abs( dot( px, cross( py, nG ) ) ) );
  nMun = normalize( mix( nMun, nG, hilo * 0.6 ) - clamp( gr * 0.0032 * pared, -0.55, 0.55 ) );
 }
 if ( techo > 0.01 ) moja = max( moja, techo * smoothstep( 0.62 - uHumedad * 0.25, 0.9, rA.g ) * 0.7 );
 if ( suelo > 0.01 && vPosM.y < 0.3 ) {
  float charco = smoothstep( 0.66 - uHumedad * 0.30, 0.76 - uHumedad * 0.28, rA.r * 0.75 + rA.b * 0.12 + 0.13 * ( 1.0 - diffuseColor.g ) );
  vec2 ond = texture2D( tRuido, vPosM.xz * 1.1 + uT * 0.02 ).rg - texture2D( tRuido, vPosM.xz * 1.1 - uT * 0.017 + 0.4 ).rg;
  nMun = normalize( mix( nMun, vec3( ond.x * 0.05, 1.0, ond.y * 0.05 ), charco * 0.93 * suelo ) );
  moja = max( moja, charco * suelo ); moja = max( moja, suelo * 0.35 * uHumedad );
 }
#endif
 float marca = smoothstep( uMarca + 0.10 + 0.05 * rA.b, uMarca - 0.02, vPosM.y ) * step( -1.0, uMarca );
 moja = max( moja, marca * 0.9 ); moja *= uSeco; gMojado = moja;
 diffuseColor.rgb *= mix( 1.0, 0.52, moja * ( 1.0 - metalnessFactor * 0.6 ) );
 roughnessFactor = mix( roughnessFactor, 0.07, moja * 0.93 );
 normal = normalize( ( viewMatrix * vec4( nMun, 0.0 ) ).xyz );
}
`;
const LUCES = `
#if defined( RE_IndirectDiffuse )
 vec3 luzHorno = vec3( uMedia );
 #ifdef USE_LIGHTMAP
  luzHorno = -log( max( vec3( 0.004 ), 1.0 - texture2D( lightMap, vLightMapUv ).rgb ) ) * 0.8696 * lightMapIntensity; // horneado como 1-exp(-1.15·A), sin color
  { float lM = max( luzHorno.r, max( luzHorno.g, luzHorno.b ) ) / lightMapIntensity, k = smoothstep( 0.8, 3.0, lM ); luzHorno = mix( luzHorno, vec3( dot( luzHorno, vec3( 0.25, 0.4, 0.35 ) ) ), 0.55 * k ) / ( 1.0 + 0.45 * max( 0.0, lM - 1.0 ) ); }   // luz de color muy fuerte: pierde color y no quema (el brocal amarillo salía verde neón)
  irradiance = luzHorno * uBrillo;
 #else
  irradiance = vec3( 0.0 );
 #endif
 #if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV ) && ! defined( USE_LIGHTMAP )
  iblIrradiance += getIBLIrradiance( geometryNormal ) * uBrillo;
 #endif
 if ( uPozo.w > 0.001 ) {
  vec3 aP = uPozo.xyz - vPosM; float d2 = dot( aP, aP ); vec3 dP = aP * inversesqrt( d2 ); vec3 nW = inverseTransformDirection( normal, viewMatrix );
  float sale = smoothstep( 0.02, 0.5, -dP.y );
  vec2 q = dP.xz / max( 0.2, -dP.y ) * 0.42;
  float c1 = texture2D( tCaus, q + uT * vec2( 0.013, 0.009 ) ).r, c2 = texture2D( tCaus, q * 1.31 + 0.37 - uT * vec2( 0.011, 0.015 ) ).r;
  float c = 0.22 + 3.4 * min( c1, c2 ) + 0.55 * c1 * c2; irradiance += uPozoColor * uPozo.w * 0.30 * sale / ( 1.5 + d2 );   // resplandor liso, que llega más lejos que las cáusticas
  irradiance += uPozoColor * uPozo.w * 1.5 * smoothstep( 13.0, 2.0, d2 ) * c * sale * ( 0.16 + max( 0.0, dot( nW, dP ) ) ) / ( 0.6 + d2 );
 }
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
 {
  vec3 rV = reflect( - geometryViewDir, geometryNormal ); rV = normalize( mix( rV, geometryNormal, material.roughness * material.roughness ) );
  rV = inverseTransformDirection( rV, viewMatrix );
  vec3 aMax = ( uCajaMax - vPosM ) / rV, aMin = ( uCajaMin - vPosM ) / rV, lej = max( aMax, aMin );
  float k = min( min( lej.x, lej.y ), lej.z ); rV = vPosM + rV * max( k, 0.05 ) - uCajaPos;
  float tapa = mix( 1.0, clamp( dot( luzHorno, vec3( 0.33 ) ) / max( uMedia, 1e-4 ), 0.12, 1.5 ), 0.75 );
  radiance += textureCubeUV( envMap, normalize( rV ), material.roughness ).rgb * envMapIntensity * uBrillo * tapa;
 }
#endif
`;
const SALIDA = `
 if ( uResalte > 0.001 ) {
  float filo = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.2 );
  filo *= smoothstep( 0.85, 0.25, length( fwidth( normal ) ) );   // donde la pieza es más fina que el píxel, el filo se rompe en puntos
  float onda = fract( ( vPosM.x + vPosM.y * 1.4 + vPosM.z ) * 0.55 - uT * 0.42 ); onda = smoothstep( 0.0, 0.12, onda ) * smoothstep( 0.42, 0.12, onda );
  totalSpecular += vec3( 1.0, 0.93, 0.80 ) * uResalte * ( filo * ( 0.05 + 0.55 * onda ) + 0.012 * onda );
 }
 vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
`;

export const nulo = { value: 0 };
const cero = new THREE.Vector3();
// sala: { uBrillo, uCajaMin, uCajaMax, uCajaPos, uMedia, env, mapaLuz }
export function vivificar(mat, sala, { luz = false, viva = true, resalte = nulo } = {}) {
  if (!mat.isMeshStandardMaterial) return mat;
  const m = mat.clone(); m.userData = { ...mat.userData, sala, luz, viva, base: mat };
  m.envMap = sala.env || null; m.envMapIntensity = 1;
  if (luz && sala.mapaLuz) { m.lightMap = sala.mapaLuz; m.lightMapIntensity = sala.horno; }
  const conLuz = !!m.lightMap;
  if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0)) { m.userData.brilla = m.emissiveIntensity; sala.brillan.add(m); }
  sala.materiales.add(m);
  // cristal: no tiene color propio (si no, la linterna lo vuelve un disco gris). Deja ver lo de detrás, refleja un punto y lleva algo de roña
  const cristal = /^(cristal|vidrio)$/.test(mat.name) && m.transparent; if (cristal) { m.metalness = 0; m.roughness = 0.07; m.color.setRGB(1, 1, 1); m.depthWrite = false; }
  m.defines = { ...(m.defines || {}) }; if (viva) m.defines.VIVA = '';
  m.onBeforeCompile = (s) => {
    mat.userData.capas?.(s);   // desgaste por capas (arte/comun/capas.js), antes que lo mojado
    Object.assign(s.uniforms, G, { uBrillo: sala.uBrillo, uCajaMin: sala.uCajaMin, uCajaMax: sala.uCajaMax, uCajaPos: sala.uCajaPos, uMedia: sala.uMedia, uResalte: resalte, uDifusa: conLuz ? sala.uDifusa : { value: 1 }, uSeco: { value: m.transparent || mat.userData?.seco ? 0 : 1 } });
    if (cristal) s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `{ float r1 = texture2D( tRuido, vPosM.zy * 0.31 + vPosM.x * 0.11 ).r, r2 = texture2D( tRuido, vPosM.zy * 1.7 + 0.3 ).b; float su = smoothstep( 0.62, 0.92, r1 * 0.72 + r2 * 0.36 ); diffuseColor = vec4( vec3( 0.002 ) + su * vec3( 0.016, 0.018, 0.012 ), 0.05 + 0.16 * su ); }
#include <alphatest_fragment>`);
    s.vertexShader = s.vertexShader.replace('void main() {', VERT_PARS + 'void main() {').replace('#include <project_vertex>', VERT + '#include <project_vertex>');
    const empieza = THREE.ShaderChunk.lights_fragment_begin.replace('#if ( NUM_SPOT_LIGHTS > 0 )', 'reflectedLight.directDiffuse *= uDifusa;\n#if ( NUM_SPOT_LIGHTS > 0 )');
    s.fragmentShader = s.fragmentShader.replace('void main() {', FRAG_PARS + 'void main() {')
      .replace('#include <clearcoat_normal_fragment_begin>', CUERPO + '\n#include <clearcoat_normal_fragment_begin>')
      .replace('#include <lights_physical_fragment>', '{ float cl = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ); diffuseColor.rgb /= 1.0 + 1.5 * max( 0.0, cl - 0.30 ); }   // lo muy claro no quema con la linterna\n#include <lights_physical_fragment>').replace('#include <lights_fragment_begin>', empieza).replace('#include <lights_fragment_maps>', LUCES)
      .replace('vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;', SALIDA);
  };
  m.customProgramCacheKey = () => 'viva8' + (viva ? 'v' : '') + (cristal ? 'x' : '') + (mat.userData.capas ? 'capas' + mat.userData.pinta : '');
  return m;
}

// Resalta lo que se apunta: copia los materiales de la pieza una vez y mueve un solo número.
export class Resaltador {
  constructor() { this.u = { value: 0 }; this.nodo = null; this.copias = new Map(); }
  poner(nodo) {
    if (nodo === this.nodo) return;
    if (this.nodo) for (const [o, m] of this.puestos) o.material = m;
    this.nodo = nodo; this.puestos = []; this.u.value = 0; if (!nodo) return;
    nodo.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material) || !o.material.isMeshStandardMaterial) return;
      let c = this.copias.get(o);
      if (!c || c.de !== o.material) {
        const s = o.material.userData.sala; if (!s) return;
        c = { de: o.material, m: vivificar(o.material.userData.base, s, { luz: o.material.userData.luz, viva: o.material.userData.viva, resalte: this.u }) }; this.copias.set(o, c);
      }
      c.m.emissiveIntensity = o.material.emissiveIntensity; this.puestos.push([o, o.material]); o.material = c.m;
    });
  }
  pintar(dt) { this.u.value += ((this.nodo ? 1 : 0) - this.u.value) * Math.min(1, dt * 7); }
}
export function salaNueva(id, r) {
  return { id, r, env: null, mapaLuz: null, horno: Math.PI, brillan: new Set(), materiales: new Set(), uBrillo: { value: new THREE.Color(1, 1, 1) }, uMedia: { value: 0.5 }, uDifusa: { value: 0.25 },
    uCajaMin: { value: new THREE.Vector3(r.x0, 0, r.z0) }, uCajaMax: { value: new THREE.Vector3(r.x1, r.alto, r.z1) }, uCajaPos: { value: new THREE.Vector3((r.x0 + r.x1) / 2, r.alto * 0.55, (r.z0 + r.z1) / 2).add(cero) } };
}
