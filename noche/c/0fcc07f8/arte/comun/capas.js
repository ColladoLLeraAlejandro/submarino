// Desgaste por capas sobre los materiales de los GLB hechos con arte/comun: pintura → imprimación → óxido → chapa viva, mugre en los rincones.
//   import { prepararCapas } from '../arte/comun/capas.js';  prepararCapas(gltf.scene, anisotropia)
// Deja en cada material mat.userData.capas = (shader) => {…}, que hay que llamar dentro de onBeforeCompile ANTES de los cambios propios
// (y sumar 'capas'+mat.userData.pinta a customProgramCacheKey). Si nadie lo llama, se ve igual pero sin desgaste.
// Atributo de vértice _mascara: R canto gastado, G mugre, B óxido que asoma, A crecimiento.
import * as THREE from 'three';
const PINTURAS = new Set(['crema', 'verde', 'rojo', 'gris']), tex = new Map();
let oxido = null;
const comparte = (t, an) => { if (!t) return t; const k = (t.name || t.source?.data?.src || t.uuid) + '|' + t.channel + '|' + t.repeat.x + '|' + t.colorSpace; if (!t.name) return t; if (!tex.has(k)) { t.anisotropy = an; tex.set(k, t); } return tex.get(k); };
const PARS = `
varying vec4 vMasc; varying vec3 vMundoC; varying float vParedC; uniform sampler2D tOxido; float cCapa = 0.0, cAcero = 0.0, cMugre = 0.0, cAlto = 0.0, cMetal = 0.0;
`;
const MAPA = `
#ifdef USE_MAP
{
 vec2 uC = vMapUv; float hC = sampledDiffuseColor.a;
#ifdef VARIO
 cMetal = smoothstep( 0.7, 0.9, vColor.a ); float esPinta = 1.0 - smoothstep( 0.1, 0.3, abs( vColor.a - 0.5 ) ); diffuseColor.rgb *= vColor.rgb;
#else
 const float esPinta = 1.0;
#endif
#ifdef PINTA
 vec4 oxC = texture2D( tOxido, uC * 1.23 + 0.13 ); float ancho = texture2D( tOxido, uC * 0.21 + 0.4 ).a, fino = texture2D( tOxido, uC * 2.9 + 0.31 ).a;
 float veta = texture2D( tOxido, vec2( ( vMundoC.x + vMundoC.z ) * 1.7, vMundoC.y * 0.13 ) ).a * vParedC;   // chorretones: solo en lo vertical
 hC = mix( hC, fino, 0.45 );
 float pide = vMasc.r * 1.02 + vMasc.b * 0.85 + ( ancho - 0.55 ) * 0.20 * smoothstep( 0.05, 0.45, vMasc.r + vMasc.b ), dC = mix( -1.0, pide - 0.16 - hC * 0.88, esPinta );
 float imp = smoothstep( -0.075, -0.045, dC ); cCapa = smoothstep( 0.0, 0.03, dC ); cAcero = smoothstep( 0.10, 0.34, dC ) * smoothstep( 0.35, 0.6, oxC.a ) * ( 1.0 - vMasc.b );
 vec3 cImp = vec3( 0.105, 0.052, 0.036 ) * ( 0.7 + 0.6 * oxC.a );
 diffuseColor.rgb = mix( diffuseColor.rgb, cImp, imp * 0.9 );
 diffuseColor.rgb = mix( diffuseColor.rgb, oxC.rgb * vec3( 0.80, 0.95, 1.10 ), cCapa );
 diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.30, 0.285, 0.26 ) * ( 0.55 + 0.6 * oxC.a ), cAcero );
 diffuseColor.rgb *= 1.0 - 0.45 * smoothstep( -0.13, -0.07, dC ) * ( 1.0 - imp );   // sombra del borde levantado
 cAlto = 1.0 - 0.5 * imp - 0.5 * cCapa;
 float cerco = smoothstep( -0.34, -0.05, dC ) * ( 1.0 - imp ) * ( vMasc.b + 0.35 * vMasc.r ); diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.55, 0.32, 0.17 ), cerco * 0.8 );
 diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.50, 0.33, 0.20 ), smoothstep( 0.52, 0.80, veta ) * clamp( 0.18 + vMasc.b * 0.9 + vMasc.g * 0.6, 0.0, 0.75 ) );
 cMugre = smoothstep( 0.12, 0.95, vMasc.g * ( 0.75 + 0.5 * ancho ) + ( hC - 0.5 ) * 0.30 );
#else
 cMugre = smoothstep( 0.18, 1.0, vMasc.g );
#endif
 diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.20, 0.165, 0.12 ), cMugre * 0.85 );
 diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.055, 0.020, 0.024 ), vec3( 0.23, 0.095, 0.085 ), smoothstep( 0.35, 0.85, hC ) ), vMasc.a * 0.96 );   // lo que ha crecido: vino oscuro, no hueso
}
#endif
`;
const nada = { value: null };   // pinta: 0 material suelto · 1 pintura · 2 «vario» (color y clase en los vértices: a 0 nada, 0.5 pintura, 1 metal)
function shader(pinta) {
  return (s) => {
    s.uniforms.tOxido = oxido || nada;
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 _mascara; varying vec4 vMasc; varying vec3 vMundoC; varying float vParedC;\nvoid main() {\n vMasc = _mascara; vMundoC = ( modelMatrix * vec4( position, 1.0 ) ).xyz; vParedC = 1.0 - smoothstep( 0.45, 0.8, abs( normalize( mat3( modelMatrix ) * normal ).y ) );');
    s.fragmentShader = s.fragmentShader.replace('void main() {', (pinta ? '#define PINTA\n' : '') + (pinta === 2 ? '#define VARIO\n' : '') + PARS + 'void main() {').replace('#include <map_fragment>', '#include <map_fragment>\n' + MAPA).replace('#include <color_fragment>', pinta === 2 ? '' : '#include <color_fragment>')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 
#ifdef VARIO
 roughnessFactor = max( roughnessFactor, 0.5 * ( 1.0 - cMetal ) );   // sin destellos en los arañazos de la textura común
#endif
 roughnessFactor = mix( roughnessFactor, roughnessFactor * 0.85, cMetal ); roughnessFactor = mix( mix( mix( roughnessFactor, 0.86, cCapa ), 0.36, cAcero ), 0.93, cMugre * 0.6 );`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor = max( metalnessFactor, 0.82 * cMetal ); metalnessFactor = mix( mix( metalnessFactor, 0.0, cCapa ), 0.85, cAcero ) * ( 1.0 - 0.7 * cMugre );')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef PINTA
 { vec3 pC = -vViewPosition; vec3 xC = dFdx( pC ), yC = dFdy( pC ); float hx = dFdx( cAlto ), hy = dFdy( cAlto ); vec3 r1 = cross( yC, normal ), r2 = cross( normal, xC ); float dt = dot( xC, r1 );
   vec3 gC = sign( dt ) * ( hx * r1 + hy * r2 ) * 0.0011; float cerca = smoothstep( 3.5, 0.6, vViewPosition.z ); normal = normalize( mix( normal, normalize( max( abs( dt ), 1e-9 ) * normal - gC ), cerca ) ); }
#endif`);
  };
}
export function prepararCapas(raiz, anisotropia = 8) {
  const vistos = new Set();
  raiz.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (vistos.has(m) || !m.isMeshStandardMaterial) continue; vistos.add(m);
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) m[k] = comparte(m[k], anisotropia);
      if (o.geometry.attributes._mascara) { m.userData.pinta = m.name === 'vario' && o.geometry.attributes.color ? 2 : PINTURAS.has(m.name) ? 1 : 0; if (m.map && !m.transparent) m.userData.capas = shader(m.userData.pinta); }
      if (m.name === 'oxido' && m.map && !oxido) oxido = { value: m.map };
    }
  });
  if (!oxido) { const t = new THREE.TextureLoader().load(new URL('../../../../modelos/tex/oxido_b.webp', import.meta.url).href); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; oxido = { value: t }; }
  return raiz;
}
// Para quien no tenga su propio onBeforeCompile (pruebas, cine)
export function vestir(m) { if (m.userData.capas) { m.onBeforeCompile = m.userData.capas; m.customProgramCacheKey = () => 'capas' + m.userData.pinta; m.needsUpdate = true; } return m; }
