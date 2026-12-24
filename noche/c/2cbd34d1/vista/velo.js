// Debajo de la lona, o detrás de la tela que cuelga de una cama o una mesa: por dentro la tela es una red. La linterna la atraviesa y se ve al Eco de verdad al otro lado; cuando se arrima, la red se abomba hacia ti.
// Solo la ve así quien está escondido ahí: a los demás les sigue tapando la tela del modelo. Es solo aspecto, no cambia ninguna regla.
import * as THREE from 'three';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), pasa = (a, b, x) => { x = lim((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const TELA = { lona: 1, bajo: 1, cama: 1, mesa: 2, hueco: 2 };   // 2: también si es una cortina que se abre
const LEJOS = 0.42, VERT = `uniform float uT; uniform vec3 uMano; varying vec2 vP; varying vec3 vW;
float yema(vec2 p, vec2 c, float r){ vec2 q = (p - c) / r; return exp(-dot(q, q)); }
void main(){ vec2 p = position.xy; float vH = yema(p, uMano.xy, 0.24) * uMano.z;
  vec3 q = position; q.z += 0.012 * sin(p.x * 13.0 + p.y * 3.0) + 0.006 * sin(uT * 0.8 + p.x * 5.0) + vH * 0.09; vP = p; vec4 w = modelMatrix * vec4(q, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `uniform vec3 uDe, uA, uAmb; uniform float uLuz, uVer; varying vec2 vP; varying vec3 vW;
float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
void main(){ vec2 g = abs(fract(vP * 105.0) - 0.5), an = fwidth(vP * 105.0); float hilo = max(smoothstep(0.30 - an.x, 0.30 + an.x, g.x), smoothstep(0.30 - an.y, 0.30 + an.y, g.y));
  float mancha = smoothstep(0.55, 0.8, ruido(vP * 6.0) * 0.7 + ruido(vP * 21.0) * 0.3), borde = smoothstep(0.30, 0.50, abs(vP.x)) + smoothstep(0.24, 0.42, vP.y);
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), l = uDe - vW; float d2 = dot(l, l); l /= sqrt(d2); float cae = smoothstep(0.80, 0.97, dot(-l, uA)) * uLuz * abs(dot(N, l)) / (0.25 + d2 * 3.0);
  vec3 c = vec3(0.20, 0.27, 0.24) * (1.0 - 0.6 * mancha); float a = mix(0.10, 0.80, hilo) + 0.35 * mancha + 0.5 * borde;
  gl_FragColor = vec4(c * (uAmb * 0.35 + cae * 0.16), clamp(a, 0.0, 0.97) * uVer); }`;

export class Velo {
  constructor(escena, luces) {
    this.luces = luces; this.u = { uT: { value: 0 }, uMano: { value: new THREE.Vector3() }, uDe: { value: new THREE.Vector3() }, uA: { value: new THREE.Vector3(1, 0, 0) }, uAmb: { value: new THREE.Vector3() }, uLuz: { value: 0 }, uVer: { value: 0 } };
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.15, 96, 72), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.m.name = 'velo'; this.m.renderOrder = 5; this.m.visible = false; this.m.frustumCulled = false; escena.add(this.m); this.toca = 0; this.espera = 0; this.lado = 1; this.v = new THREE.Vector3();
  }
  pintar(L, e, yo, dt, t, cam) {
    const j = e.jugadores?.[yo.i], E = j?.estado === 'escondido' && j.lugar === L.id ? L.mapa.escondites?.find((q) => q.id === j.escondite && TELA[q.tipo]) : null, o = E && L.piezas.get('escondite:' + E.id), u = this.u, luz = this.luces;
    if (!o || (o.userData?.abre != null && TELA[E.tipo] < 2)) { if (this.o) { this.o.visible = true; this.o = null; } this.m.visible = false; u.uVer.value = 0; luz.velo = 1; this.toca = this.espera = 0; return; }
    const cx = Math.cos(E.rot), cz = Math.sin(E.rot), d0 = Math.hypot(cam.position.x - E.x, cam.position.z - E.z); this.o = o; u.uVer.value += ((d0 < 0.12 ? 1 : 0) - u.uVer.value) * Math.min(1, dt * 7); if (d0 < 0.12) o.visible = false;
    this.m.visible = true; const alto = E.tipo === 'lona' ? 1.15 : (o.position.y || (E.tipo === 'cama' ? 0.6 : 1.4)) - 0.03, le = E.tipo === 'lona' ? LEJOS : E.tipo === 'cama' ? 0.5 : Math.max(0.3, (o.position.x - E.x) * cx + (o.position.z - E.z) * cz); this.m.scale.y = alto / 1.15; this.m.position.set(E.x + cx * le, E.tipo === 'lona' ? 0.78 : alto / 2 + 0.03, E.z + cz * le); this.m.rotation.y = Math.atan2(-cx, -cz);
    const s = luz.linterna; u.uT.value = t; u.uDe.value.copy(s.position); this.v.copy(s.target.position).sub(s.position).normalize(); u.uA.value.copy(this.v); u.uLuz.value = s.intensity / 300; u.uAmb.value.set(0.05, 0.10, 0.10);
    // el Eco: a menos de 3,5 m la linterna falla; a menos de 1,9, empuja la red
    const c = e.eco, d = c?.lugar === L.id ? Math.hypot(c.x - E.x, c.z - E.z) : 99, k = pasa(3.6, 1.4, d); this.espera -= dt;
    if (d < 1.9 && !this.toca && this.espera <= 0) { this.toca = 1e-3; const q = (c.x - E.x) * -cz + (c.z - E.z) * cx; this.lado = q < 0 ? 1 : -1; } if (this.toca) { this.toca += dt; if (this.toca > 4.4) { this.toca = 0; this.espera = 2.2; } }
    const h = this.toca, z = h ? pasa(0, 0.8, h) * (1 - pasa(3.3, 4.4, h)) * (0.9 + 0.1 * Math.sin(h * 9)) : 0; u.uMano.value.set(this.lado * (0.20 - 0.24 * pasa(1.0, 3.2, h)), 0.02 + 0.05 * Math.sin(h * 1.3), z);
    const falla = Math.sin(t * 31) * Math.sin(t * 7.3) + 0.6 * Math.sin(t * 13.7); luz.velo = 1 - k * (falla > 0.55 ? 0.6 : 0.05) - 0.12 * z;
  }
}
