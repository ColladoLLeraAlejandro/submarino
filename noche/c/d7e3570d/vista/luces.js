// Las luces de juego: pocas y elegidas. Una linterna propia con sombra y forma de haz, las de los demás baratas, un puñado de
// puntos que saltan a las lámparas y fuegos que más pesan, y la sirena roja del apagón. También el brillo de cada sala.
import * as THREE from 'three';
import { comunes } from './texturas.js';
import { MAX_PUNTOS, MAX_FOCOS } from './acabado.js';

const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4()), v3 = (n) => Array.from({ length: n }, () => new THREE.Vector3());
// de cerca, un foco de verdad no es un punto: sin esto la linterna quema las manos y la pared a un palmo
{ const C = THREE.ShaderChunk, v = 'getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay )';
  if (C.lights_pars_begin.includes(v)) C.lights_pars_begin = C.lights_pars_begin.replace(v, `${v} * ( lightDistance * lightDistance / ( lightDistance * lightDistance + 0.9 ) )`); else console.warn('[vista] three ha cambiado: linterna sin suavizar de cerca'); }
// el número de luces y de sombras no cambia nunca (si cambia, three recompila todo y el juego se para segundos): las apagadas se quedan
// con intensidad 0, y aquí se saltan para que no cuesten
{ const C = THREE.ShaderChunk, v = 'RE_Direct( directLight, geometryPosition'; if (C.lights_fragment_begin.includes(v)) C.lights_fragment_begin = C.lights_fragment_begin.replaceAll(v, `if ( directLight.visible ) ${v}`); else console.warn('[vista] three ha cambiado: las luces apagadas cuestan'); }
// lo comparten el aire iluminado, el polvo, el humo y el agua
export const LUZ = { uPunto: { value: v4(MAX_PUNTOS) }, uPuntoC: { value: v3(MAX_PUNTOS) }, uFoco: { value: v4(MAX_FOCOS) }, uFocoD: { value: v4(MAX_FOCOS) }, uFocoC: { value: v3(MAX_FOCOS) }, uAmb: { value: new THREE.Vector3() } };
export const GLSL_LUZ = `
uniform vec4 uPunto[${MAX_PUNTOS}]; uniform vec3 uPuntoC[${MAX_PUNTOS}]; uniform vec4 uFoco[${MAX_FOCOS}]; uniform vec4 uFocoD[${MAX_FOCOS}]; uniform vec3 uFocoC[${MAX_FOCOS}]; uniform vec3 uAmb;
vec3 luzEn( vec3 p ){ vec3 s = uAmb; for ( int i = 0; i < ${MAX_PUNTOS}; i ++ ) { vec3 q = uPunto[ i ].xyz - p; s += uPuntoC[ i ] / ( 0.12 + dot( q, q ) ); }
 for ( int i = 0; i < ${MAX_FOCOS}; i ++ ) { vec3 q = p - uFoco[ i ].xyz; float d2 = dot( q, q ), c = dot( q, uFocoD[ i ].xyz ) / sqrt( d2 + 1e-4 ); float v = smoothstep( uFocoD[ i ].w, mix( uFocoD[ i ].w, 1.0, 0.6 ), c ); s += uFocoC[ i ] * v * v / ( 0.3 + d2 ); } return s; }
vec3 destello( vec3 p, vec3 N, vec3 V, float pot ){ vec3 s = vec3( 0.0 ); for ( int i = 0; i < ${MAX_PUNTOS}; i ++ ) { vec3 q = uPunto[ i ].xyz - p; float d2 = dot( q, q ); vec3 H = normalize( normalize( q ) + V ); s += uPuntoC[ i ] / ( 0.2 + d2 ) * pow( max( 0.0, dot( N, H ) ), pot ); }
 for ( int i = 0; i < ${MAX_FOCOS}; i ++ ) { vec3 q = p - uFoco[ i ].xyz; float d2 = dot( q, q ); vec3 L = -q / sqrt( d2 + 1e-4 ); float v = smoothstep( uFocoD[ i ].w, 1.0, -dot( L, uFocoD[ i ].xyz ) ); s += uFocoC[ i ] * v / ( 0.3 + d2 ) * pow( max( 0.0, dot( N, normalize( L + V ) ) ), pot ); } return s * pot * 0.06; }
`;
// luz protagonista de cada sala si el modelo no la trae
const FALTA = { puente: [[0xffa24a, 5], [0xffa24a, 3.5]], escucha: [[0x9fe07a, 4]], camarote: [[0xffb469, 9]], pasillo: [[0xcfe6d8, 7]], pozo: [[0xffc98a, 3.5]], maquinas: [[0xff8b2e, 11], [0xff3a12, 5]] };
const c1 = new THREE.Color(), v = new THREE.Vector3(), q1 = new THREE.Quaternion(), ADEL = new THREE.Vector3(0, 0, -1);

// las que dependen del generador siguen al brillo de la sala; las rojas de emergencia laten cuando falta luz; pantallas, tanques y agua van por su cuenta
const SUYAS = new Set(['pantalla', 'tanque', 'poza', 'mar', 'piloto', 'grabadora', 'reflejo', 'cenital', 'boquete', 'rendija', 'portillo']);
// no salen de una lámpara que se vea: sin halo en el aire, que parecería una bola suelta
const SIN_LAMPARA = new Set(['fosforo', 'reflejo', 'poza', 'mar', 'cenital', 'boquete', 'rendija', 'portillo', 'grabadora']);
const fuerza = (f, s, base, t) => (f.tipo === 'emergencia' && !f.gen ? (base < 0.4 ? 0.62 + 0.38 * Math.sin(t * 2.6 + f.pos.x) : 0.25) : SUYAS.has(f.tipo) ? (f.tipo === 'pantalla' ? 0.9 + 0.1 * Math.sin(t * 47) * Math.sin(t * 3) : 1) : s?.nivel ?? 1);

export class Luces {
  constructor(escena) {
    this.escena = escena; this.fichas = []; this.puntos = []; this.nPuntos = 0;
    const l = this.linterna = new THREE.SpotLight(0xffffff, 0, 26, 0.56, 0.75, 2); l.map = comunes().haz; l.castShadow = true; l.shadow.bias = -0.00045; l.shadow.normalBias = 0.012; l.shadow.radius = 2.2; l.shadow.camera.near = 0.45; l.shadow.camera.far = 24; l.shadow.mapSize.set(1536, 1536);
    escena.add(l, l.target); this.giro = new THREE.Quaternion(); this.primera = true; this.encendida = 0; this.cerca = 1;
    this.sirena = new THREE.SpotLight(0xff1a08, 0, 14, 0.62, 0.8, 1.6); escena.add(this.sirena, this.sirena.target);
    this.otras = []; for (let i = 0; i < 3; i++) { const s = new THREE.SpotLight(0xfff0d8, 0, 20, 0.46, 0.75, 2); escena.add(s, s.target); this.otras.push(s); }
    for (let i = 0; i < MAX_PUNTOS; i++) { const p = new THREE.PointLight(0xffffff, 0, 11, 2); p.userData.f = null; p.userData.v = 0; escena.add(p); this.puntos.push(p); }
    for (const x of [l, this.sirena, ...this.otras, ...this.puntos]) x.layers.enableAll();
    this.emergencia = 0; this.chispazo = 0; this.golpe = 0; this.falla = new Map();
  }
  cuantas(n) { this.nPuntos = Math.min(n, MAX_PUNTOS); this.puntos.forEach((p, i) => { if (i >= n) { p.intensity = 0; p.userData.f = null; p.userData.v = 0; } }); }
  // fichas fijas del lugar: { pos, color, cd, sala, tipo }
  delLugar(lugar) { for (const p of this.puntos) { p.userData.f = null; p.userData.v = 0; p.intensity = 0; } this.fichas = lugar ? this.fichasDe(lugar) : []; }
  fichasDe(lugar) {
    if (lugar.fichas) return lugar.fichas; const con = new Set(), F = lugar.fichas = [];
    for (const f of lugar.lamparas) { con.add(f.sala); if (SIN_LAMPARA.has(f.tipo)) f.bruma = 0; F.push(f); }
    for (const s of lugar.mapa.salas) if (!con.has(s.id) && FALTA[s.id]) FALTA[s.id].forEach(([c, cd], i, a) => F.push({ pos: new THREE.Vector3(s.x0 + (s.x1 - s.x0) * (i + 1) / (a.length + 1), s.alto - 0.32, (s.z0 + s.z1) / 2 + (a.length > 1 ? (i ? 1.4 : -1.4) : 0)), color: new THREE.Color(c), cd, sala: s.id, tipo: 'falta' }));
    return F;
  }
  chispa(f = 1) { this.chispazo = Math.max(this.chispazo, f); }
  // brillo vivo de una sala
  brillo(id, base, t, dt) {
    let f = this.falla.get(id); if (!f) this.falla.set(id, (f = { v: base, prox: 2 + Math.random() * 9, hasta: 0, m: 1 })); let m = 1;
    if (id === 'pasillo' || id.startsWith('p-')) { const k = Math.sin(t * 1.7) + Math.sin(t * 4.1 + 2) + Math.sin(t * 0.63); m = k > 1.75 ? (Math.sin(t * 71) > -0.1 ? 0.12 : 0.9) : 0.94 + 0.06 * Math.sin(t * 100); }
    if (t > f.prox) { f.hasta = t + 0.08 + Math.random() * 0.35; f.prox = t + 6 + Math.random() * (base > 0.7 ? 26 : 5); }
    if (t < f.hasta || this.golpe > 0.05) m *= Math.random() < 0.55 ? 0.25 + 0.5 * Math.random() : 1;
    const meta = base * m * (1 - 0.05 * (0.5 + 0.5 * Math.sin(t * 0.9 + id.length))); f.v += (meta - f.v) * Math.min(1, dt * (meta < f.v ? 26 : 13)); return f.v;
  }
  pintar({ base = 1, e, yo, dt, t, camara, salas, lugar, visibles, sueltas, lejosPared, cuerpo = 1, trajeEnPecio, boca = null, roce = false }) {
    this.chispazo = Math.max(0, this.chispazo - dt * 7); this.golpe = Math.max(0, this.golpe - dt * 1.6);
    // linterna: sigue a la cabeza con un pelo de retraso y tiembla al andar
    const j = e.jugadores?.[yo.i], enc = j && j.linterna && !['cogido', 'capullo', 'perdido'].includes(j.estado) ? 1 : 0; this.encendida += (enc - this.encendida) * Math.min(1, dt * 22);
    if (this.primera || dt > 0.3) { this.giro.copy(camara.quaternion); this.primera = false; } else this.giro.slerp(camara.quaternion, 1 - Math.exp(-dt * 13));
    const l = this.linterna; v.set(0.13, -0.18, -0.10).applyQuaternion(camara.quaternion); if (boca) l.position.copy(boca); else l.position.copy(camara.position).add(v);
    const an = yo.andando ? 1 : 0.25; q1.copy(this.giro); v.copy(ADEL); v.x += -0.035 + Math.sin(t * 4.3) * 0.006 * an + Math.sin(t * 1.1) * 0.004; v.y += 0.012 + Math.sin(t * 8.6) * 0.006 * an + Math.sin(t * 0.8) * 0.004; v.applyQuaternion(q1).normalize(); l.target.position.copy(l.position).add(v); this.dir = v.clone();
    this.cerca += (Math.min(1, Math.max(0.10, cuerpo), Math.max(0.16, Math.pow(lejosPared / 3.0, 1.35))) - this.cerca) * Math.min(1, dt * 6);
    const pilas = 0.985 + 0.015 * Math.sin(t * 37) * Math.sin(t * 3.1); l.intensity = (trajeEnPecio ? 300 : 90) * this.encendida * this.cerca * pilas * (this.velo ?? 1) * (this.kRoce = (this.kRoce ?? 1) + ((roce && trajeEnPecio ? 0.3 : 1) - (this.kRoce ?? 1)) * Math.min(1, dt * 9)); l.color.setRGB(1, 0.955, 0.86); l.shadow.autoUpdate = this.sombra !== false && l.intensity > 0.5;
    // las de los demás
    const vivos = (e.jugadores || []).map((o, i) => ({ o, i })).filter(({ o, i }) => i !== yo.i && o.lugar === yo.lugar && o.linterna && (o.estado === 'vivo' || o.estado === 'escondido')).map((q) => Object.assign(q, { d: Math.hypot(q.o.x - camara.position.x, q.o.z - camara.position.z) - (this.otras.some((s) => s.userData.de === q.i) ? 1.2 : 0) })).sort((a, b) => a.d - b.d);
    const caben = Math.min(this.tope ?? 3, Math.max(0, (e.jugadores?.length || 1) - 1)); { const son = vivos.slice(0, caben), sin = son.filter((q) => !this.otras.some((s) => s.userData.de === q.i)); for (const s of this.otras) if (!son.some((q) => q.i === s.userData.de)) { const q = sin.shift(); s.userData.de = q ? q.i : null; s.userData.v = 0; s.userData.p = s.userData.d = null; } }   // las tres más cercanas; cada foco sigue con quien estaba y el que cambia entra fundiendo
    this.otras.forEach((s) => {
      const a = s.userData.de == null ? null : vivos.find((q) => q.i === s.userData.de); if (!a) { s.intensity = 0; return; } s.userData.v = Math.min(1, s.userData.v + dt * 4); const { o } = a, y = o.postura === 'gatas' ? 0.55 : o.postura === 'agachado' ? 0.85 : 1.3, c = Math.cos(o.mira || 0);
      v.set(Math.cos(o.rot) * c, Math.sin(o.mira || 0) - 0.05, Math.sin(o.rot) * c).normalize(); const p = o._luz || (s.userData.p ||= new THREE.Vector3(o.x, y, o.z)); if (p.distanceToSquared(new THREE.Vector3(o.x, y, o.z)) > 4) p.set(o.x, y, o.z); p.lerp(new THREE.Vector3(o.x, y, o.z), Math.min(1, dt * 12));
      s.userData.d ||= v.clone(); s.userData.d.lerp(v, Math.min(1, dt * 10)).normalize(); s.position.copy(p).addScaledVector(s.userData.d, 0.28); s.target.position.copy(s.position).add(s.userData.d); s.intensity = 34 * s.userData.v;
    });
    // puntos: gana el que más pesa cerca de la cámara; cambia fundiendo
    const cand = []; for (const f of this.fichas) { const s = salas.get(f.sala); if (!visibles.has(f.sala)) continue; cand.push({ f, w: f.cd * Math.max(0.04, fuerza(f, s, base, t)) / (1.2 + f.pos.distanceToSquared(camara.position)), cd: f.cd * fuerza(f, s, base, t) }); }
    for (const f of sueltas) if (f.cd > 0.01) cand.push({ f, w: 3 * f.cd / (1.2 + f.pos.distanceToSquared(camara.position)), cd: f.cd });
    cand.sort((a, b) => b.w - a.w); const elegidas = cand.slice(0, this.nPuntos), libres = [];
    for (let i = 0; i < this.nPuntos; i++) { const p = this.puntos[i], u = p.userData, k = elegidas.findIndex((x) => x.f === u.f); if (k >= 0) { u.v = Math.min(1, u.v + dt * 5); u.cd = elegidas[k].cd; elegidas.splice(k, 1); } else { u.v = Math.max(0, u.v - dt * 7); if (u.v <= 0 || !u.f) libres.push(p); } }
    for (const p of libres) { const x = elegidas.shift(); p.userData.f = x ? x.f : null; p.userData.v = 0; p.userData.cd = x ? x.cd : 0; if (x) { p.position.copy(x.f.pos); p.color.copy(x.f.color); } }
    for (let i = 0; i < this.nPuntos; i++) { const p = this.puntos[i], u = p.userData; if (u.f?.vivo) { p.position.copy(u.f.pos); p.color.copy(u.f.color); } p.intensity = u.f ? u.v * u.cd : 0; }
    // sirena: el foco rojo gira en el techo de donde estás
    const s = salas.get(lugar); const em = this.emergencia; if (s) { const r = s.r; this.sirena.position.set((r.x0 + r.x1) / 2, r.alto - 0.22, (r.z0 + r.z1) / 2); const a = t * 3.3; this.sirena.target.position.set(this.sirena.position.x + Math.cos(a), this.sirena.position.y - 0.36, this.sirena.position.z + Math.sin(a)); this.sirena.intensity = 15 * em; }
    // copia para el aire, el polvo, el agua
    const P = LUZ.uPunto.value, C = LUZ.uPuntoC.value, F = LUZ.uFoco.value, D = LUZ.uFocoD.value, K = LUZ.uFocoC.value;
    for (let i = 0; i < MAX_PUNTOS; i++) { const p = i < this.nPuntos ? this.puntos[i] : null; if (p && p.intensity > 0.001) { P[i].set(p.position.x, p.position.y, p.position.z, p.userData.f.bruma ?? (trajeEnPecio ? 0.0022 : 0.0014)); C[i].set(p.color.r, p.color.g, p.color.b).multiplyScalar(p.intensity); } else { P[i].set(0, 0, 0, 0); C[i].set(0, 0, 0); } }
    const pon = (k, x, g) => { if (!x || x.intensity < 0.01) { F[k].set(0, -99, 0, 0); K[k].set(0, 0, 0); D[k].set(0, 1, 0, 0.99); return; } v.copy(x.target.position).sub(x.position).normalize(); F[k].set(x.position.x, x.position.y, x.position.z, g); D[k].set(v.x, v.y, v.z, Math.cos(x.angle)); K[k].set(x.color.r, x.color.g, x.color.b).multiplyScalar(x.intensity); };
    pon(0, l, (trajeEnPecio ? 0.0013 : yo.lugar === 'sub' ? 0.0004 : 0.0024) * (this.bruma ?? 1)); pon(1, this.otras[0], 0.012); pon(2, this.otras[1], 0.012); pon(3, this.sirena.intensity > 0.01 ? this.sirena : this.otras[2], 0.0045);
  }
}
export { c1 };
