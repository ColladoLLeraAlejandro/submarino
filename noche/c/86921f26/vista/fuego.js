// Fuego de aceite: lenguas altas que se rompen, ascuas, humo negro que se pega al techo y su propia luz.
import * as THREE from 'three';
import { comunes } from './texturas.js';
import { mezcla, ASCUA, HUMO } from './particulas.js';

const Q = 7;
export class Fuegos {
  constructor(max = 4) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * Q * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(max * Q * 2), 2); g.setAttribute('aA', this.a); g.setAttribute('aB', this.b); g.instanceCount = 0; this.g = g; this.max = max; this.luces = new Map();
    this.u = { uT: { value: 0 }, tRuido: { value: comunes().ruido } };
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...mezcla, side: THREE.DoubleSide, uniforms: this.u, vertexShader: `attribute vec4 aA; attribute vec2 aB; varying vec2 vP; varying float vS, vF; uniform float uT; void main(){ vP = position.xy; vS = aB.x; vF = aA.w; vec3 c = aA.xyz, d = cameraPosition - c; d.y = 0.0; vec3 L = normalize( vec3( d.z, 0.0, -d.x ) ); float a = aB.y * ( 0.88 + 0.12 * sin( uT * 6.0 + aB.x * 30.0 ) ); vec3 p = c + L * position.x * a * 0.50 + vec3( 0.0, position.y * a * 1.5, 0.0 ); p.x += position.y * position.y * 0.07 * sin( uT * 3.1 + aB.x * 9.0 ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 ); }`,
      fragmentShader: `varying vec2 vP; varying float vS, vF; uniform sampler2D tRuido; uniform float uT; void main(){ vec2 q = vP; float y = q.y; vec2 w = texture2D( tRuido, vec2( q.x * 0.16 + vS, y * 0.20 - uT * 0.42 ) ).rg - 0.5; q.x += w.x * 1.25 * y; float n = texture2D( tRuido, vec2( q.x * 0.22 + vS * 1.7, y * 0.27 - uT * 0.66 ) ).r, m = texture2D( tRuido, vec2( q.x * 0.6 - vS, y * 0.55 - uT * 1.05 ) ).g;
 float ancho = mix( 0.62, 0.10, pow( y, 0.85 ) ) * smoothstep( 0.0, 0.07, y + 0.02 ), f = 1.0 - abs( q.x ) / max( ancho, 0.02 ); f = f * 0.85 + ( n * 0.75 + m * 0.40 - 0.62 ) * ( 0.7 + 1.9 * y ) - y * y * 0.55; f *= vF * smoothstep( 1.0, 0.84, y ) * smoothstep( 1.0, 0.8, abs( vP.x ) ); f = clamp( f, 0.0, 1.0 );
 vec3 c = vec3( 1.0, 0.20, 0.022 ) * smoothstep( 0.02, 0.30, f ) * 1.4 + vec3( 1.0, 0.44, 0.07 ) * smoothstep( 0.20, 0.55, f ) * 3.4 + vec3( 1.0, 0.72, 0.30 ) * smoothstep( 0.5, 0.95, f ) * 5.0; c *= mix( 1.0, 0.45, y ); c += vec3( 0.05, 0.12, 0.6 ) * smoothstep( 0.12, 0.0, y ) * smoothstep( 0.1, 0.3, f ) * 0.7; gl_FragColor = vec4( c, smoothstep( 0.05, 0.5, f ) * 0.30 ); }` })); this.malla.frustumCulled = false; this.malla.renderOrder = 15;
  }
  // focos: [{ id, x, y, z, f }]
  pintar(focos, t, dt, part, alto = 2.2) {
    this.u.uT.value = t; let k = 0; for (const f of focos.slice(0, this.max)) { for (let i = 0; i < Q; i++, k++) { const a = i * 2.4, r = i ? 0.19 : 0; this.a.array.set([f.x + Math.cos(a) * r, f.y, f.z + Math.sin(a) * r * 0.7, f.f], k * 4); this.b.array.set([i * 0.173 + f.x, (i ? 0.30 + 0.30 * ((i * 7) % 5) / 5 : 0.68) * (0.35 + 0.65 * f.f)], k * 2); }
      if (Math.random() < dt * 16 * f.f) part.suelta(ASCUA, f.x + (Math.random() - 0.5) * 0.4, f.y + 0.25, f.z + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5, 1.0 + Math.random(), (Math.random() - 0.5) * 0.5, 1.0 + Math.random() * 1.3, 0.0022, -0.6);
      if (Math.random() < dt * 9 * f.f) part.suelta(HUMO, f.x + (Math.random() - 0.5) * 0.3, f.y + 0.65, f.z + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4, Math.max(0.2, (alto - f.y - 0.9)) * 0.95, (Math.random() - 0.5) * 0.4, 3.4, 0.30);
      let l = this.luces.get(f.id); if (!l) this.luces.set(f.id, (l = { pos: new THREE.Vector3(), color: new THREE.Color(1, 0.40, 0.10), cd: 0, vivo: true, bruma: 0.0035 })); l.t = t; l.pos.set(f.x + Math.sin(t * 9) * 0.04, f.y + 0.5 + Math.sin(t * 13) * 0.05, f.z + Math.cos(t * 7) * 0.04); l.cd = f.f * (7.5 + 2.2 * Math.sin(t * 17) * Math.sin(t * 5.3) + 1.6 * Math.sin(t * 29 + f.x)); }
    for (const [id, l] of this.luces) if (l.t !== t) { l.cd = 0; this.luces.delete(id); } this.g.instanceCount = k; this.malla.visible = k > 0; if (k) this.a.needsUpdate = this.b.needsUpdate = true;
  }
}
