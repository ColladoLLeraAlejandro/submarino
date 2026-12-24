// Todo lo que vuela, en dos llamadas de dibujo: polvo en suspensión y un anillo de partículas (chispas, gotas, humo, vapor, ascuas, salpicones).
import * as THREE from 'three';
import { comunes } from './texturas.js';
import { LUZ, GLSL_LUZ } from './luces.js';

export const CHISPA = 0, GOTA = 1, HUMO = 2, VAPOR = 3, ASCUA = 4, ANILLO = 5, BURBUJA = 6, EXTINTOR = 3.3;   // el polvo del extintor: vapor, pero espeso y blanco
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
const mezcla = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };

export class Particulas {
  constructor(n = 1800, polvo = 900) {
    this.n = n; this.k = 0; this.grupo = new THREE.Group(); const g = quad(); this.a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.c = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    for (const x of [this.a, this.b, this.c]) x.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < n; i++) this.a.array[i * 4 + 3] = -999; g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.setAttribute('aC', this.c); g.instanceCount = n;
    this.u = { uT: { value: 0 }, uSuelo: { value: 0 }, tRuido: { value: comunes().ruido }, ...LUZ };
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...mezcla, uniforms: this.u, vertexShader: `
attribute vec4 aA, aB, aC; uniform float uT, uSuelo; varying vec2 vP; varying vec4 vC; varying float vTipo, vSem, vE; ${GLSL_LUZ}
void main(){ float e = uT - aA.w, vida = aB.w, k = e / vida; vTipo = aC.x; vSem = aC.z; vE = k; vP = position.xy; vC = vec4( 0.0 );
 if ( k < 0.0 || k >= 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
 float g = aC.w; vec3 p, vel; float roce = vTipo > 1.5 && vTipo < 4.5 ? 1.6 : 0.25, ex = ( 1.0 - exp( -roce * e ) ) / roce; p = aA.xyz + aB.xyz * ex + vec3( 0.0, -0.5 * g * e * e, 0.0 ); vel = aB.xyz * exp( -roce * e ) + vec3( 0.0, -g * e, 0.0 );
 if ( vTipo > 1.5 && vTipo < 4.5 ) p += 0.10 * k * vec3( sin( e * 2.1 + vSem * 40.0 ), 0.0, cos( e * 1.7 + vSem * 70.0 ) );
 float suelo = step( uSuelo, p.y ); vec4 mv; float s = aC.y;
 if ( vTipo < 1.5 || ( vTipo > 3.5 && vTipo < 4.5 ) ) { // estiradas con la velocidad
  vec4 c = viewMatrix * vec4( p, 1.0 ); vec3 vv = mat3( viewMatrix ) * vel; vec2 d = normalize( vv.xy + 1e-4 ); float l = s + length( vv.xy ) * ( vTipo < 0.5 ? 0.020 : 0.013 ); float px = -c.z * 0.0011; float an = max( s, px ); vC.a = s / an; c.xy += d * position.y * l + vec2( -d.y, d.x ) * position.x * an; mv = c;
 } else if ( vTipo > 4.5 && vTipo < 5.5 ) { p.y = uSuelo + 0.012; p.xz += position.xy * s * ( 0.25 + 1.4 * sqrt( k ) ); mv = viewMatrix * vec4( p, 1.0 ); suelo = 1.0; vC.a = 1.0; }
 else { float r = s * ( vTipo < 3.5 ? 0.45 + 2.0 * sqrt( k ) : 1.0 ), a = vSem * 6.28 + e * ( vSem - 0.5 ) * 0.9; mat2 R = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ); mv = viewMatrix * vec4( p, 1.0 ); mv.xy += R * position.xy * r; vC.a = vTipo > 3.2 && vTipo < 3.5 ? smoothstep( 0.15, 0.45, -mv.z ) : smoothstep( 0.25, 1.0, -mv.z ); }
 vC.rgb = ( vTipo < 0.5 || ( vTipo > 3.5 && vTipo < 4.5 ) ) ? vec3( 1.0 ) : luzEn( p );
 gl_Position = suelo > 0.5 ? projectionMatrix * mv : vec4( 2.0, 2.0, 2.0, 1.0 ); }`, fragmentShader: `
varying vec2 vP; varying vec4 vC; varying float vTipo, vSem, vE; uniform sampler2D tRuido; uniform float uT;
void main(){ float r = length( vP ); vec4 o = vec4( 0.0 );
 if ( vTipo < 0.5 ) { float a = ( 1.0 - abs( vP.x ) ) * smoothstep( 1.0, 0.2, abs( vP.y ) ); vec3 c = mix( vec3( 1.0, 0.86, 0.60 ), vec3( 1.0, 0.26, 0.04 ), smoothstep( 0.1, 0.8, vE ) ); o.rgb = c * a * 26.0 * ( 1.0 - vE ) * vC.a; }
 else if ( vTipo < 1.5 ) { float a = ( 1.0 - vP.x * vP.x ) * smoothstep( 1.0, 0.3, abs( vP.y ) ) * vC.a; o = vec4( vC.rgb * ( 0.16 + 0.9 * pow( max( 0.0, 1.0 - abs( vP.x + 0.35 ) * 1.6 ), 3.0 ) ), 0.16 ) * a; }
 else if ( vTipo < 3.5 ) { float n = texture2D( tRuido, vP * 0.17 + vSem * 9.0 + vec2( 0.0, vE * 0.16 ) ).r, m = texture2D( tRuido, vP * 0.36 + vSem * 5.0 - vE * 0.1 ).g; float a = smoothstep( 1.0, 0.1, r + ( n - 0.5 ) * 1.1 ) * smoothstep( 0.2, 0.75, n * 0.6 + m * 0.5 ) * smoothstep( 0.0, 0.10, vE ) * ( 1.0 - vE ) * ( 1.0 - vE ) * vC.a;
  if ( vTipo < 2.5 ) o = vec4( vC.rgb * 0.030 + vec3( 0.9, 0.24, 0.04 ) * 0.25 * pow( 1.0 - vE, 9.0 ), 1.0 ) * a * 0.62; else if ( vTipo > 3.2 ) o = vec4( vC.rgb * 0.30 + 0.05, 0.92 ) * min( 1.0, a * 1.9 ); else o = vec4( vC.rgb * 0.17, 0.75 ) * a * 0.34; }
 else if ( vTipo < 4.5 ) { float a = max( 0.0, 1.0 - r ); o.rgb = vec3( 1.0, 0.32, 0.06 ) * a * 9.0 * ( 1.0 - vE ) * ( 0.6 + 0.4 * sin( uT * 21.0 + vSem * 90.0 ) ) * vC.a; }
 else if ( vTipo < 5.5 ) { float a = smoothstep( 0.18, 0.0, abs( r - 0.78 ) ) * ( 1.0 - vE ) * ( 1.0 - vE ); o = vec4( vC.rgb * 0.16, 0.10 ) * a; }
 else { float a = smoothstep( 1.0, 0.86, r ) * ( 0.10 + 0.9 * pow( r, 5.0 ) ) + 0.9 * smoothstep( 0.24, 0.0, length( vP - vec2( -0.35, 0.4 ) ) ); o = vec4( vC.rgb * 0.22, 0.05 ) * a * vC.a; }
 gl_FragColor = o; }` }));
    this.malla.frustumCulled = false; this.malla.renderOrder = 20; this.grupo.add(this.malla);

    const gp = quad(), s = new Float32Array(polvo * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random(); gp.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); gp.instanceCount = polvo; this.maxPolvo = polvo;
    this.p = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uMar: { value: 0 }, uCajaA: { value: new THREE.Vector3() }, uCajaB: { value: new THREE.Vector3() }, uPx: { value: 0.001 }, ...LUZ };
    this.polvo = new THREE.Mesh(gp, new THREE.ShaderMaterial({ ...mezcla, uniforms: this.p, vertexShader: `
attribute vec4 aS; uniform float uT, uMar, uPx; uniform vec3 uCam; varying vec2 vP; varying vec3 vC; varying float vS; ${GLSL_LUZ}
void main(){ vP = position.xy; vS = aS.w; vec3 L = vec3( 6.0, 3.2, 6.0 ); vec3 q = aS.xyz * L + vec3( sin( uT * 0.13 + aS.w * 40.0 ), 0.0, cos( uT * 0.11 + aS.x * 40.0 ) ) * 0.35 + vec3( uT * 0.012, -uT * ( 0.006 + 0.02 * aS.w + uMar * 0.035 ), uT * 0.009 );
 vec3 p = mod( q - uCam + L * 0.5, L ) - L * 0.5 + uCam; vec4 mv = viewMatrix * vec4( p, 1.0 ); float s = mix( 0.0011 + 0.0022 * aS.w * aS.w, 0.0022 + 0.011 * pow( aS.w, 5.0 ), uMar ), px = -mv.z * uPx, r = max( s, px * 0.85 ); float cub = s * s / ( r * r );
 vec3 b = abs( p - uCam ) / ( L * 0.5 ); float borde = 1.0 - smoothstep( 0.75, 1.0, max( b.x, max( b.y, b.z ) ) ); vC = luzEn( p ) * cub * borde * smoothstep( 0.15, 0.6, -mv.z ) * mix( 0.16, 0.42, uMar ); vC = min( vC, vec3( 1.6 ) ); mv.xy += position.xy * r; gl_Position = projectionMatrix * mv; }`, fragmentShader: `varying vec2 vP; varying vec3 vC; varying float vS; void main(){ float r = length( vP * vec2( 1.0, 0.8 + 0.5 * vS ) ); float a = smoothstep( 1.0, 0.25, r ); gl_FragColor = vec4( vC * a, 0.0 ); }` }));
    this.polvo.frustumCulled = false; this.polvo.renderOrder = 21; this.grupo.add(this.polvo);
  }
  suelta(tipo, x, y, z, vx, vy, vz, vida, tam, g = 0) { const i = this.k * 4; this.k = (this.k + 1) % this.n; this.a.array.set([x, y, z, this.t], i); this.b.array.set([vx, vy, vz, vida], i); this.c.array.set([tipo, tam, Math.random(), g], i); this.sucio = true; }
  // chorro de chispas de un cuadro
  chispas(x, y, z, dx, dz, n = 40, f = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = Math.pow(Math.random(), 0.6) * 2.3 * f, s = 1.1 + Math.random() * 2.6 * f; this.suelta(CHISPA, x, y, z, dx * s + Math.cos(a) * r * 0.7, Math.random() * 2.6 * f - 0.4, dz * s + Math.sin(a) * r * 0.7, 0.25 + Math.random() * 0.75, 0.0016 + Math.random() * 0.0018, 9.8); } for (let i = 0; i < 3; i++) this.suelta(HUMO, x, y, z, dx * 0.3, 0.3, dz * 0.3, 1.6, 0.10, -0.2); }
  salpica(x, y, z, n = 26, f = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = (0.4 + Math.random() * 1.2) * f; this.suelta(GOTA, x + Math.cos(a) * 0.3 * f, y, z + Math.sin(a) * 0.3 * f, Math.cos(a) * r, (1.4 + Math.random() * 2.4) * f, Math.sin(a) * r, 0.5 + Math.random() * 0.5, 0.004 + Math.random() * 0.007, 9.8); } }
  pintar(t, camara, alto, bajoAgua, suelo) {
    this.t = t; this.u.uT.value = t; this.u.uSuelo.value = suelo; this.p.uT.value = t; this.p.uCam.value.copy(camara.position); this.p.uMar.value = bajoAgua ? 1 : 0; this.p.uPx.value = 2 * Math.tan(camara.fov * Math.PI / 360) / alto;
    if (this.sucio) { this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; this.sucio = false; }
  }
}
export { mezcla };
