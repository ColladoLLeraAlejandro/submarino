// Los amigos vistos desde fuera, sus capullos y todos los objetos sueltos o en brazos.
// crearBuzos(cargar) → { grupo, pintar(e, yo, dt, voces), gesto(i, nombre), avatar(i) }. Los objetos se llaman 'objeto:<id>' dentro de grupo.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { FICHAS, piezaNoche } from './noche.js';

const V3 = THREE.Vector3, lim = (x, a, b) => Math.max(a, Math.min(b, x)), suave = (k, dt) => 1 - Math.exp(-k * dt), giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const COLORES = ['#9a3f25', '#b98a2f', '#4f9484', '#cfc6ac', '#46618f', '#74486c'];
// Seis trajes con cuatro cascos y cuatro bultos: el Añil lleva el casco del 1 y el bulto del 3; el Berenjena, el casco del 2 y el bulto del 0. El casco de esos dos va pintado, para que no se confundan con su dueño.
export const CASCO = [0, 1, 2, 3, 1, 2], BULTO = [0, 1, 2, 3, 3, 0], ESMALTE = [null, null, null, null, [0.62, 0.86, 1.55], [1.30, 0.66, 1.12]], trajeDe = (t) => (((t | 0) % 6) + 6) % 6;
export const esSuyo = (clase, n, traje) => +n === (clase === 'extra' ? BULTO : CASCO)[trajeDe(traje)];
// Ficha de cada objeto de objetos.glb: dos = pide las dos manos; asa = altura por la que se coge; radio para que no se clave en el pecho; giro al llevarlo; baja y lado, lo que se aparta del centro en primera persona (manos.js).
export const FICHA = {
  bateria: { dos: 1, asa: 0.27, fondo: 0.02, giro: Math.PI / 2 }, corazon: { dos: 1, asa: 0.20, fondo: 0.06 }, cinta: { asa: 0.03, giro: 0.5 }, parche: { dos: 1, baja: 0.12, asa: 0.10, giro: Math.PI / 2, fondo: 0.03 }, extintor: { asa: 0.40 }, campana: { asa: 0.33 }, arpon: { mano: [0, 0, 0] },
  caja_musica: { asa: 0.02, giro: Math.PI, lado: 0.03 }, protesis: { asa: 0.05 }, sextante: { asa: 0.10 }, busto: { dos: 1, baja: 0.085, asa: 0.16, fondo: 0.03 }, maquina: { dos: 1, baja: 0.07, asa: 0.06, fondo: 0.05, giro: Math.PI }, cronometro: { asa: 0.02, giro: Math.PI, lado: 0.03 }, acordeon: { dos: 1, asa: 0.15, fondo: 0.03, giro: Math.PI / 2 }, muneca: { asa: 0.12 }, botella_barco: { asa: 0.05 }, telegrafo: { dos: 1, asa: 0.32, fondo: 0.03 }, lampara: { asa: 0.33 }, jaula: { asa: 0.42 },
  linterna: {}, martillo: {}, soplete: {}, ...FICHAS,
};
const PESADA = ['busto', 'telegrafo', 'maquina', 'acordeon'], LIGERA = ['caja_musica', 'protesis', 'sextante', 'cronometro', 'muneca', 'botella_barco', 'lampara', 'jaula'];
const cifra = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** Nombre de la pieza que pinta un objeto del estado. La chatarra se reparte por su id y su peso (o por o.clase si las reglas la dan). */
export function claseDe(o) { if (o.tipo !== 'chatarra') return o.tipo; if (o.clase && FICHA[o.clase]) return o.clase; const l = (o.peso ?? 0) >= 0.4 ? PESADA : LIGERA, n = Number(String(o.id).replace(/\D/g, '')); return l[(Number.isFinite(n) && String(o.id).match(/\d/) ? n : cifra(o.id)) % l.length]; }
export function piezaDe(gltf, nombre) { const n = gltf.scene.getObjectByName('obj' + nombre) || gltf.scene.getObjectByName('obj:' + nombre); if (!n) return piezaNoche(nombre); const c = n.clone(true); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); return c; }

/** ¿Está este jugador abriendo un capullo? Las reglas no lo dicen en usando: se ve por el ruido que hace cada segundo junto a uno. */
export function rescatando(e, i) { const j = e.jugadores[i]; if (!j || j.estado !== 'vivo') return false; const l = e.sucesos || []; for (let k = l.length - 1; k >= 0; k--) { const s = l[k]; if (e.t - s.t > 1.35) return false; if (s.tipo === 'ruido' && s.de === i) return e.jugadores.some((o, q) => q !== i && o.estado === 'capullo' && o.lugar === j.lugar && Math.hypot(o.x - j.x, o.z - j.z) < 2.1); } return false; }
const TORSO = /^(vientre|pecho|cuello|cabeza|clavicula|brazo|antebrazo|mano|dedos|yemas|pulgar)/;
const USO = { timon: 'timon', profundidad: 'sentado', escucha: 'sentado', mapa: 'usar', tapa: 'volante', lastre: 'volante', palanca: 'volante', bomba: 'golpear', generador: 'golpear', corazon: 'rescatar', cinta: 'usar' };
const RUIDO = `float hB(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); } float nB(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hB(i),hB(i+vec3(1,0,0)),f.x),mix(hB(i+vec3(0,1,0)),hB(i+vec3(1,1,0)),f.x),f.y),mix(mix(hB(i+vec3(0,0,1)),hB(i+vec3(1,0,1)),f.x),mix(hB(i+vec3(0,1,1)),hB(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

function brillo(color) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.42)'); g.addColorStop(0.5, 'rgba(255,255,255,.09)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }); }

/** Cristal: casi invisible, con roña en el borde; al hablar se empaña desde la boca y la lamparita lo tiñe. */
function cristal(u) {
  const m = new THREE.MeshStandardMaterial({ color: 0x7f9086, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, side: THREE.FrontSide });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvC; varying vec3 vPc;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vUvC = uv; vPc = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vUvC; varying vec3 vPc; uniform float uVaho, uVoz; ${RUIDO}`).replace('#include <map_fragment>', `
      vec2 pc = vUvC - .5; float r = length(pc) * 2.; float n = nB(vPc * 60.) * .55 + nB(vPc * 170.) * .45; float vaho = uVaho * smoothstep(1.15, .15, length(pc * vec2(1.5, 1.35) + vec2(0., .20)) * 1.5 + (n - .5) * .7) ; float gotas = smoothstep(.70, .78, nB(vec3(vPc.x * 90., vPc.y * 26., vPc.z * 90.))) * .5; vaho *= 1. - gotas * uVaho * .7;
      float rona = smoothstep(.62, 1.02, r + (n - .5) * .35); diffuseColor.rgb = mix(mix(vec3(.10, .13, .12), vec3(.035, .03, .02), rona), vec3(.62, .67, .66), vaho); diffuseColor.a = clamp(.10 + rona * .72 + vaho * .80, 0., .94);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1., .42, .13) * uVoz * (vaho * .55 + .03) * smoothstep(1., -.1, vUvC.y);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .85, clamp(vaho + rona, 0., 1.));'); }; m.customProgramCacheKey = () => 'cristalBuzo'; return m;
}
function carne(mat, u) { const m = mat.clone(); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uVoz;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * (vec3(.004, .005, .005) + vec3(1., .45, .16) * uVoz * .16);'); }; m.customProgramCacheKey = () => 'caraBuzo'; return m; }

// ---------- capullo ----------
let geoCap = null; function geometriaCapullo() {
  if (geoCap) return geoCap; const N = 72, M = 54, p = [], ix = [], rn = (x, y, z) => Math.sin(x * 3.1 + Math.sin(y * 2.3) * 1.7) * Math.cos(z * 2.9 + Math.sin(x * 1.9) * 1.3) + 0.5 * Math.sin(y * 7.3 + x * 5.1 + Math.sin(z * 6.) * 1.2);
  for (let j = 0; j <= M; j++) { const v = j / M, y = 0.02 + v * 2.08; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, base = 0.43 * Math.pow(Math.sin(Math.PI * Math.pow(lim(v * 0.93 + 0.045, 0, 1), 0.86)), 0.62) + (v < 0.12 ? (0.12 - v) * 2.4 : 0) + (v > 0.93 ? (v - 0.93) * 2.2 : 0), c = Math.cos(a), s = Math.sin(a), plie = Math.abs(Math.sin(a * 5 + v * 2.2 + Math.sin(v * 9) * 0.5)); const r = base * (1 + 0.075 * rn(c * 1.4, y * 1.6, s * 1.4)) - 0.028 * Math.pow(1 - plie, 5) + 0.012 * rn(c * 4, y * 6, s * 4); p.push(c * r * 1.02, y, s * r * 0.94); } }
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; ix.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
  const tir = (a, b, r0, r1, cae) => { const K = 22, L = 7, o = p.length / 3, d = new V3().subVectors(b, a), l = d.length(), u = new V3(0, 1, 0).cross(d).normalize(), w = d.clone().cross(u).normalize(); for (let k = 0; k <= K; k++) { const t = k / K, c = a.clone().addScaledVector(d, t); c.y -= cae * l * Math.sin(Math.PI * t); const nu = 0.5 + 0.5 * Math.sin(t * 17 + l * 40), r = (r0 + (r1 - r0) * t) * (1 - 0.72 * Math.pow(Math.min(1, t * 2.2), 0.6) * (1 - 0.5 * t)) * (0.8 + 0.5 * nu * nu); c.x += Math.sin(t * 7 + l * 31) * 0.022 * Math.sin(Math.PI * t); c.z += Math.cos(t * 6 + l * 23) * 0.022 * Math.sin(Math.PI * t); for (let j = 0; j <= L; j++) { const g = j / L * Math.PI * 2; p.push(c.x + (u.x * Math.cos(g) + w.x * Math.sin(g)) * r, c.y + (u.y * Math.cos(g) + w.y * Math.sin(g)) * r, c.z + (u.z * Math.cos(g) + w.z * Math.sin(g)) * r); } } for (let k = 0; k < K; k++) for (let j = 0; j < L; j++) { const q = o + k * (L + 1) + j; ix.push(q, q + 1, q + L + 1, q + 1, q + L + 2, q + L + 1); } };
  for (let k = 0; k < 26; k++) { const a = k * 2.399, y = 0.35 + (k * 0.37 % 1.6), R = 0.34, f = 0.62 + (k * 0.53 % 0.55); tir(new V3(Math.cos(a) * R, y, Math.sin(a) * R), new V3(Math.cos(a + 0.2) * f, k % 3 ? 0.01 : 2.25, Math.sin(a + 0.2) * f), 0.03 + (k * 0.31 % 0.045), 0.004 + (k * 0.47 % 0.009), k % 3 ? 0.10 : 0.04); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return (geoCap = g);
}
function matCapullo(u) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, transparent: true, side: THREE.DoubleSide, depthWrite: false }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vPk; uniform float uT, uVoz, uRoto; ${RUIDO}`).replace('#include <begin_vertex>', `vec3 transformed = position; vPk = position; float den = smoothstep(.62, .3, length(position.xz)); vec3 nn = normalize(vec3(position.x, 0., position.z) + 1e-4);
      float emp = pow(max(0., nB(position * 3.4 + vec3(0., uT * .55, uT * .4)) - .52) * 2.4, 1.5); transformed += nn * den * (emp * (.10 + uVoz * .16) + sin(uT * 1.5) * .006); transformed.xz *= 1. - uRoto * .25 * smoothstep(.2, 1.8, position.y); transformed.y *= 1. - uRoto * .45;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPk; uniform float uT, uVoz, uRoto; ${RUIDO}\n float vena(vec3 p, float e){ float a = nB(p * e + nB(p * e * .55) * 2.2); return 1. - smoothstep(0., .055, abs(a - .5)); }`).replace('#include <map_fragment>', `
      float v1 = vena(vPk * vec3(1., .55, 1.), 5.), v2 = vena(vPk * vec3(1., .7, 1.) + 7., 13.) * .55, v3 = vena(vPk + 3., 30.) * .22; float ve = clamp(v1 + v2 + v3, 0., 1.); float gr = nB(vPk * 9.) * .6 + nB(vPk * 40.) * .4; float lat = .5 + .5 * sin(uT * 2.1 - vPk.y * 3.);
      diffuseColor.rgb = mix(mix(vec3(.27, .20, .15), vec3(.46, .38, .28), gr), mix(vec3(.17, .025, .022), vec3(.34, .045, .035), lat), ve * .88); float fil = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.a = clamp(.50 + .42 * pow(fil, 1.6) + ve * .34 + (gr - .5) * .28, .2, .97) * (1. - smoothstep(.35, 1., uRoto + (gr - .5) * .5));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.16, .5, gr);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1., .38, .16) * uVoz * .16 * smoothstep(.5, .0, abs(vPk.y - 1.45)) * (1. - ve);'); }; m.customProgramCacheKey = () => 'capullo'; return m;
}

// Cerca y lejos: dos mallas con el mismo esqueleto y las mismas texturas. Se cruzan punteadas, cada píxel es de una o de la otra, así que no hay salto.
const LEJOS = 7;
function cruza(m, uCruce, lejos) { const antes = m.onBeforeCompile, clave = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : ''; m.onBeforeCompile = function (s, r) { antes?.call(this, s, r); s.uniforms.uCruce = uCruce;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCruce;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n { float pt = fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ); if ( pt ${lejos ? '>=' : '<'} uCruce ) discard; }`); };
  m.customProgramCacheKey = () => clave + (lejos ? '|lejos' : '|cerca'); return m; }

// el mismo taller, seis personas: tono de la lona y estatura
const TINTE = [[1.0, 0.70, 0.58], [1.05, 0.88, 0.52], [0.60, 0.92, 0.88], [1.25, 1.25, 1.18], [0.50, 0.70, 1.32], [1.02, 0.54, 0.98]], TALLA = [[1, 1, 1], [1.05, 1.02, 1.07], [0.97, 0.955, 0.98], [0.97, 1.05, 0.95], [1.02, 0.985, 1.03], [0.96, 1.01, 0.94]];

// ---------- un buzo ----------
class Buzo {
  constructor(g, traje, lector) {
    this.g = g; this.raiz = new THREE.Group(); this.mod = SkeletonUtils.clone(g.scene); this.raiz.add(this.mod); this.u = { uVaho: { value: 0 }, uVoz: { value: 0 } }; this.hu = {}; this.mallas = []; this.par = [[], []]; this.uCruce = { value: 0 }; this.esLejos = false; this.fuerza = null; // fuerza: 0 cerca, 1 lejos, para mirarlo en la mesa de luz
    traje = trajeDe(traje); const col = new THREE.Color(COLORES[traje]);
    this.mod.traverse((o) => { if (o.isBone) this.hu[o.name] = o; if (!o.isMesh) return; const lj = /lejos_marca_([a-z]+)_?(\d?)/.exec(o.name + ' ' + (o.parent?.name || '')), n = lj ? lj[1].replace('bulto', 'extra') + lj[2] : (o.name + ' ' + (o.parent?.name || '')); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; const k = /(casco|cristal|extra)(\d)/.exec(n);
      const suyo = !k || esSuyo(k[1], k[2], traje); if (k) o.visible = suyo; if (k?.[1] === 'cristal') { o.material = cristal(this.u); o.castShadow = false; o.renderOrder = 3; } else if (/cara/.test(n)) o.material = carne(o.material, this.u); else if (/marca/.test(n)) { o.material = o.material.clone(); o.material.color = col; o.material.polygonOffset = true; o.material.polygonOffsetFactor = -2; o.material.transparent = true; o.material.depthWrite = false; o.castShadow = false; } else if (/garganta/.test(n)) { o.material = this.mGar = o.material.clone(); this.mGar.emissive = new THREE.Color(0xff6a1c); } else if (/faro_lente/.test(n)) { o.material = this.mFar = o.material.clone(); this.mFar.emissive = new THREE.Color(0xffe2b0); } if (/cuerpo/.test(n)) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color().setRGB(...TINTE[traje])); } if (/cuerpo|casco|extra|cara|marca/.test(n)) { if (/casco|extra/.test(n)) { o.material = o.material.clone(); if (ESMALTE[traje] && k) o.material.color.multiply(new THREE.Color().setRGB(...ESMALTE[traje])); } this.par[lj ? 1 : 0].push([o, suyo, o.castShadow]); } this.mallas.push(o); });
    if (this.par[1].length) for (const l of [0, 1]) for (const [o] of this.par[l]) cruza(o.material, this.uCruce, !!l); this.pose = CASCO[traje]; this.mod.scale.set(...TALLA[traje]);
    this.mez = new THREE.AnimationMixer(this.mod); this.ac = {}; this.w = {}; this.vel = g.scene.userData.vel || g.userData?.vel || { andar: 1.95, correr: 3.2, agachadoAndar: 1.15, gatasAndar: 1, pesadoAndar: 1.35 };
    for (const c of g.animations) { this.ac[c.name] = this.mez.clipAction(c); this.w[c.name] = 0; }
    for (const n of ['ligero', 'arpon', 'usar', 'saludar', 'senalar', 'tirar', 'golpear', 'mania1']) { const c = g.animations.find((x) => x.name === n); if (c) { this.ac['+' + n] = this.mez.clipAction(new THREE.AnimationClip('+' + n, c.duration, c.tracks.filter((t) => TORSO.test(t.name)))); this.w['+' + n] = 0; } }
    this.sG = new THREE.Sprite(brillo(0xff7a30)); this.sF = new THREE.Sprite(brillo(0xffe6bd)); this.sG.scale.setScalar(0.34); this.sF.scale.setScalar(0.55); this.raiz.add(this.sG, this.sF); this.pG = new V3(0.172, 1.46, 0); this.pF = new V3(0.09, 1.53, 0.17); // en reposo; siguen al pecho
    this.mod.updateMatrixWorld(true); const iv = new THREE.Matrix4().copy(this.hu.pecho.matrixWorld).invert(); this.lG = this.pG.clone().applyMatrix4(iv); this.lF = this.pF.clone().applyMatrix4(iv);
    this.lleva = new THREE.Group(); this.raiz.add(this.lleva); this.llevaId = null; this.pos = new V3(); this.rotC = 0; this.rotV = 0; this.v = 0; this.prim = true; this.quieto = 0; this.man = 6 + Math.random() * 8; this.una = null; this.cab = { p: 0, y: 0 }; this.eq = { v: 0, x: 0 };
    if (this.hu.manoI) this.raiz.updateMatrixWorld(true);
  }
  // corte: a cuántos metros pasa al ligero. sombra: si la echa
  talla(ojo, dt, salta, corte = LEJOS, echa = true) { if (!this.par[1].length) return; const d = ojo ? Math.hypot(ojo.x - this.pos.x, ojo.z - this.pos.z) : 0; this.esLejos = d > corte - (salta ? 0.4 : this.esLejos ? Math.min(1, corte * 0.2) : 0); const u = this.uCruce, m = this.esLejos ? 1 : 0;
    u.value = this.fuerza ?? (salta ? m : lim(u.value + Math.sign(m - u.value) * dt / 0.45, 0, 1)); for (const l of [0, 1]) { const si = l ? u.value > 0 : u.value < 1; const da = l ? u.value >= 0.5 : u.value < 0.5; for (const [o, mio, sombra] of this.par[l]) { o.visible = mio && si; o.castShadow = sombra && da && echa; } } }
  color(traje) { return COLORES[trajeDe(traje)]; }
  gesto(n) { const s = '+' + n; const k = this.v > 0.3 && this.ac[s] ? s : n; if (!this.ac[k]) return; this.una = { k, t: 0, d: this.ac[k].getClip().duration }; this.ac[k].reset().play(); this.ac[k].setLoop(THREE.LoopOnce); this.ac[k].clampWhenFinished = true; }
  pintar(j, e, dt, ctx) {
    // sitio y giro con peso
    const salta = this.prim, dx = ctx.x - this.pos.x, dz = ctx.z - this.pos.z; if (this.prim || Math.hypot(dx, dz) > 3) { this.pos.set(ctx.x, 0, ctx.z); this.rotC = this.rotV = ctx.rot; this.prim = false; this.v = 0; } const ax = this.pos.x, az = this.pos.z; this.pos.x += dx * suave(16, dt); this.pos.z += dz * suave(16, dt);
    const vx = (this.pos.x - ax) / Math.max(dt, 1e-3), vz = (this.pos.z - az) / Math.max(dt, 1e-3), vm = Math.hypot(vx, vz); this.v += (vm - this.v) * suave(12, dt); this.rotV += giro(ctx.rot - this.rotV) * suave(18, dt); const and = this.v > 0.12, dif = giro(this.rotV - this.rotC);
    // el cuerpo sigue a la mirada con retraso; de lado o de espaldas anda hacia donde va
    let meta = this.rotV; if (and && !ctx.fijo) { let d = giro(Math.atan2(vz, vx) - this.rotV); this.atras = Math.abs(d) > 1.9; if (this.atras) d = giro(d + Math.PI); meta = this.rotV + lim(d, -0.85, 0.85); } else this.atras = false;
    const gd = giro(meta - this.rotC); this.gira = !and && !ctx.fijo && (Math.abs(gd) > 0.75 || (this.gira && Math.abs(gd) > 0.12)); if (ctx.fijo || and) this.rotC += gd * suave(ctx.fijo ? 14 : 7, dt); else if (this.gira) this.rotC += lim(gd * 5, -3, 3) * dt;
    this.talla(ctx.ojo, dt, salta, ctx.corte, ctx.echa); this.raiz.position.set(this.pos.x, ctx.y || 0, this.pos.z); this.raiz.rotation.y = -this.rotC;
    // elección de clips: {nombre: peso}
    const M = {}, v = this.v, P = j.postura; let vel = 1; const mz = (a, b, t) => { M[a] = 1 - t; M[b] = t; };
    if (ctx.clip) M[ctx.clip] = 1;
    else if (P === 'gatas') { mz('gatas', 'gatasAndar', lim(v / 0.35, 0, 1)); vel = v / this.vel.gatasAndar; }
    else if (ctx.pesado) { mz('pesado', 'pesadoAndar', lim(v / 0.4, 0, 1)); vel = v / this.vel.pesadoAndar; }
    else if (P === 'agachado') { mz('agachado', 'agachadoAndar', lim(v / 0.4, 0, 1)); vel = v / this.vel.agachadoAndar; }
    else { const c = lim((v - 2.45) / 0.55, 0, 1), a = lim(v / 0.45, 0, 1); const q = this.ac['quieto' + this.pose] && !ctx.sobre ? 'quieto' + this.pose : 'quieto'; M[q] = 1 - a; this.repo = q; M.andar = a * (1 - c); M.correr = a * c; vel = v / (this.vel.andar * (1 - c) + this.vel.correr * c); if (this.gira) { M[q] = 0.45; M.andar = 0.55; vel = 0.75; } }
    // manías de aburrimiento
    if (M[this.repo] > 0.95 && !this.una && !ctx.sobre) { this.quieto += dt; if (this.quieto > this.man) { this.quieto = 0; this.man = 9 + Math.random() * 16; this.gesto('mania' + (1 + Math.floor(Math.random() * 3))); } } else if (!this.una) this.quieto = 0;
    if (this.una) { this.una.t += dt; const u = this.una, corta = u.k.startsWith('mania') && v > 0.15; if (u.t > u.d - 0.12 || corta || ctx.clip) this.una = null; else if (u.k[0] === '+') M[u.k] = 1; else { for (const k in M) M[k] = 0; M[u.k] = 1; } }
    if (ctx.sobre && !(this.una?.k[0] === '+') && !ctx.clip) M['+' + ctx.sobre] = 1;
    // pesos: fundido suave y normalizado
    const kf = suave(ctx.brusco ? 16 : 8.5, dt); let sum = 0; for (const n in this.ac) { const m = M[n] || 0; this.w[n] += (m - this.w[n]) * kf; if (this.w[n] < 0.004 && !m) this.w[n] = 0; if (n[0] !== '+') sum += this.w[n]; }
    vel = lim(vel, 0.35, 1.9) * (this.atras ? -1 : 1); this.fase = ((this.fase ?? 0) + dt * vel / (this.ac.andar?.getClip().duration || 0.8) + 4) % 1;
    for (const n in this.ac) { const a = this.ac[n], w = this.w[n], una = this.una?.k === n; if (w <= 0) { if (a.isRunning() || a.enabled) a.stop(); continue; } if (!a.isRunning() && !una && !(a.paused)) { a.reset(); a.setLoop(n === 'caer' ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.play(); if (!/Andar|andar|correr|caer|timon/.test(n)) a.time = (cifra(n) % 100) / 100 * a.getClip().duration; }
      a.setEffectiveWeight(n[0] === '+' ? (w > 0.995 ? 500 : w / (1 - w)) : w / Math.max(sum, 1e-4)); const d = a.getClip().duration;
      if (/^(andar|correr|agachadoAndar|gatasAndar|pesadoAndar)$/.test(n)) { this.eqt ??= {}; const t = ((this.eqt[n] ?? this.fase) + dt * vel / d * (n === 'andar' || n === 'correr' ? (this.ac.andar.getClip().duration * 0 + 1) : 1) + 2) % 1; this.eqt[n] = t; a.time = (n === 'correr' && this.w.andar > 0.02 ? (this.eqt.andar ?? t) : t) * d; a.paused = false; a.timeScale = 0; } else if (n === 'timon') { a.timeScale = 0; a.time = 1 - lim(ctx.timon || 0, -1, 1) * 0.98; } else a.timeScale = ctx.ritmo || 1; }
    this.mez.update(dt);
    // la cabeza va adonde mira cada uno; el pecho acompaña un poco
    this.mirar(ctx, dt, P); const yaw = ctx.sinCabeza ? 0 : lim(giro(this.rotV - this.rotC) + this.oj.y, -1.15, 1.15), pit = ctx.sinCabeza ? 0 : lim((j.mira || 0) + this.oj.p, -0.8, 0.8); this.cab.y += (yaw - this.cab.y) * suave(10, dt); this.cab.p += (pit - this.cab.p) * suave(10, dt); this.raiz.updateMatrixWorld(true);
    this.dobla('pecho', this.cab.y * 0.28, this.cab.p * 0.16); this.dobla('cuello', this.cab.y * 0.25, this.cab.p * 0.24); this.dobla('cabeza', this.cab.y * 0.47, this.cab.p * 0.55);
    // voz: vaho y lamparita
    const voz = lim(ctx.voz || 0, 0, 1); this.vz = (this.vz || 0) + (voz - (this.vz || 0)) * suave(voz > (this.vz || 0) ? 38 : 14, dt); this.u.uVoz.value = this.vz; const vh = this.u.uVaho; vh.value += ((voz > 0.06 ? 0.55 + 0.45 * voz : ctx.jadea ? 0.35 : 0.05) - vh.value) * suave(voz > 0.06 ? 3.2 : 0.55, dt);
    if (this.mGar) this.mGar.emissiveIntensity = 0.03 + this.vz * 9; if (this.mFar) this.mFar.emissiveIntensity = ctx.luz ? 9 : 0.0; this.raiz.updateMatrixWorld(true);
    this.sG.position.copy(this.lG).applyMatrix4(this.hu.pecho.matrixWorld); this.raiz.worldToLocal(this.sG.position); this.sF.position.copy(this.lF).applyMatrix4(this.hu.pecho.matrixWorld); this.raiz.worldToLocal(this.sF.position); this.sG.material.opacity = this.vz * 0.85; this.sF.material.opacity = 0;
    if (ctx.luz && ctx.ojo) { const f = V.set(1, -0.1, 0).applyAxisAngle(ARR, -this.rotC), o = V2.copy(this.raiz.position); o.y = ctx.ojo.y; const c = f.dot(o.subVectors(ctx.ojo, o).normalize()); this.sF.material.opacity = Math.pow(lim(c, 0, 1), 3) * 0.9; }
  }
  // parado, la cabeza no se queda clavada: atiende a quien habla cerca y, si no, repasa el sitio a tirones con pausas
  mirar(ctx, dt) { const o = (this.oj ??= { y: 0, p: 0, ty: 0, tp: 0, t: 1 + Math.random() * 2, q: 0 }); const libre = this.v < 0.15 && !ctx.fijo && !ctx.clip; o.q = libre ? Math.min(1, o.q + dt * 0.8) : Math.max(0, o.q - dt * 5); o.t -= dt;
    if (ctx.habla) { o.ty = lim(giro(ctx.habla - this.rotV), -0.95, 0.95); o.tp = 0; o.t = 0.5; } else if (o.t <= 0) { const r = Math.random(); o.ty = r < 0.3 ? 0 : (Math.random() * 2 - 1) * (r > 0.8 ? 0.95 : 0.5); o.tp = r > 0.55 ? (Math.random() - 0.6) * 0.45 : 0; o.t = 0.7 + Math.random() * 2.6; }
    o.y += (o.ty * o.q - o.y) * suave(7, dt); o.p += (o.tp * o.q - o.p) * suave(6, dt); }
  dobla(n, y, p) { const b = this.hu[n]; if (!b) return; const pq = b.parent.getWorldQuaternion(Q1), der = V.set(0, 0, 1).applyAxisAngle(ARR, -this.rotC); Q2.setFromAxisAngle(ARR, -y).multiply(Q3.setFromAxisAngle(der, p)); b.quaternion.premultiply(pq).premultiply(Q2).premultiply(pq.invert()); b.updateMatrixWorld(true); }
  mano(l, s) { const a = this.hu['dedos' + l].getWorldPosition(V2), b = this.hu['yemas' + l].getWorldPosition(V); return s.copy(a).lerp(b, 0.7); }
}
const V = new V3(), V2 = new V3(), ARR = new V3(0, 1, 0), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion();

function sustituto(tipo) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 1), new THREE.MeshStandardMaterial({ color: 0x5a564c, roughness: 0.8 })); m.position.y = 0.1; g.add(m); g.name = tipo; return g; }

export async function crearBuzos(cargar) {
  const grupo = new THREE.Group(); grupo.name = 'buzos'; const gB = await cargar('buzo').catch(() => null), gO = await cargar('objetos').catch(() => null); if (!gB) console.warn('[buzos] sin buzo.glb'); if (!gO) console.warn('[buzos] sin objetos.glb');
  const av = [], obj = new Map(), caps = new Map(), mapas = new Map(); let n = -1, t = 0, nivel = 2; const uCor = { value: 0 };
  const mapa = (l) => { if (!mapas.has(l)) { mapas.set(l, null); fetch(new URL(`../datos/mapas/${l}.json`, import.meta.url)).then((r) => r.json()).then((m) => mapas.set(l, new Map(m.cosas.map((c) => [c.id, c])))).catch(() => {}); } return mapas.get(l); };
  const haz = (cl) => { const o = (gO && piezaDe(gO, cl)) || sustituto(cl); o.traverse((h) => { if (h.isMesh) { h.castShadow = h.receiveShadow = true; if (cl === 'corazon') h.material = latir(h.material, uCor); } }); return o; };
  let retro = null, caido = null; function gesto(i, k) { av[i]?.gesto(k); }
  function pintar(e, yo, dt, voces) {
    dt = Math.min(dt, 0.1); t += dt; const J = e.jugadores || []; uCor.value = t; const ojo = yo && V.set(yo.x, 1.62, yo.z).clone();
    // con mucha gente junta, los detallados son solo los más cercanos, y la sombra también: seis enteros son 350.000 triángulos por pasada
    const aqui = J.map((j, i) => [i, i !== yo?.i && j.lugar === yo?.lugar && j.estado !== 'perdido' && ojo ? Math.hypot(j.x - ojo.x, j.z - ojo.z) - (av[i]?.raiz.visible && !av[i].esLejos ? 0.6 : 0) : 1e3]).sort((a, b) => a[1] - b[1]), juntos = aqui.filter((q) => q[1] < 999).length, orden = []; aqui.forEach(([i], k) => { orden[i] = k; }); const cerca = nivel <= 0 ? 0 : nivel === 1 ? 1 : juntos > 3 ? 2 : 9, sombras = nivel <= 0 ? 1 : nivel === 1 ? 2 : juntos > 3 ? 3 : 9;
    for (let i = J.length; i < av.length; i++) if (av[i]) { av[i].raiz.visible = false; av[i].prim = true; }   // los del ensayo de carga: con menos de seis se quedaban de pie donde nacieron
    J.forEach((j, i) => {
      const ver = gB && (i !== yo?.i || yo?.verme) && j.lugar === yo?.lugar && j.estado !== 'perdido'; if (!av[i] || av[i].traje !== j.traje) { if (!ver) return; if (av[i]) grupo.remove(av[i].raiz); av[i] = new Buzo(gB, j.traje ?? i); av[i].traje = j.traje; av[i].raiz.name = 'buzo:' + i; grupo.add(av[i].raiz); }
      const b = av[i]; b.raiz.visible = !!ver; if (!ver) { b.prim = true; return; }
      const ob = j.lleva && e.objetos?.find((o) => o.id === j.lleva), cl = ob && claseDe(ob), fi = cl && (FICHA[cl] || {}); let habla = 0, cer = 5.5; for (let q = 0; q < J.length; q++) { const h = J[q]; if (q === i || !h || h.lugar !== j.lugar || !((voces?.nivel ? voces.nivel(h.id) ?? h.voz : h.voz) > 0.12)) continue; const d = Math.hypot(h.x - j.x, h.z - j.z); if (d < cer) { cer = d; habla = Math.atan2(h.z - j.z, h.x - j.x) || 1e-3; } } const voz = voces?.nivel ? voces.nivel(j.id) ?? j.voz : j.voz; const ctx = { habla, x: j.x, z: j.z, rot: j.rot, voz, luz: j.linterna && j.estado !== 'capullo', ojo, corte: orden[i] < cerca ? (juntos > 3 ? 4 : LEJOS) : 0.9, echa: orden[i] < sombras, pesado: !!fi?.dos, sobre: ob && !fi.dos ? (ob.tipo === 'arpon' ? 'arpon' : 'ligero') : null, jadea: (j.aliento ?? 1) < 0.4 };
      if (j.estado === 'escondido') { ctx.clip = 'escondido'; ctx.fijo = true; ctx.pesado = false; }
      else if (j.estado === 'cogido') { ctx.fijo = ctx.brusco = ctx.sinCabeza = true; ctx.pesado = false; ctx.sobre = null; const E = e.eco; if (E?.estado === 'arrastra' && E.presa === i) { ctx.clip = 'arrastrado'; const dx = j.x - E.x, dz = j.z - E.z, d = Math.hypot(dx, dz), r = d > 0.25 ? Math.atan2(dz, dx) : giro(E.rot + Math.PI); ctx.rot = r; ctx.x = E.x + Math.cos(r) * 1.55; ctx.z = E.z + Math.sin(r) * 1.55; } else ctx.clip = 'agarrado'; }
      else if (j.estado === 'capullo') { ctx.clip = 'capullo'; ctx.fijo = ctx.sinCabeza = true; ctx.ritmo = 0.55 + (voz || 0) * 1.3; ctx.y = 0.06; }
      else if (rescatando(e, i)) { ctx.clip = 'rescatar'; ctx.fijo = true; ctx.pesado = false; ctx.sobre = null; }
      else if (j.usando != null) { const u = String(j.usando), c = mapa(j.lugar)?.get(j.usando), ti = c?.tipo || u.replace(/[\d_-]+$/, ''); const k = /^(jugador:)?\d+$/.test(u) || u.startsWith('rescat') ? 'rescatar' : e.averias?.some((a) => a.cosa === j.usando) ? 'golpear' : USO[ti] || 'usar'; ctx.fijo = true; if (k === 'usar') { ctx.sobre = ctx.pesado ? null : 'usar'; } else if (!(ctx.pesado && k !== 'timon')) { ctx.clip = k; if (k === 'timon') ctx.timon = e.sub?.timon; if (k === 'timon' || k === 'sentado') ctx.sinCabeza = false; } }
      const su = j.estado === 'vivo' ? caido?.(i) ?? -1 : -1; if (su >= 0) { ctx.fijo = ctx.sinCabeza = true; ctx.pesado = false; ctx.sobre = null; if (su < 0.7) { ctx.clip = 'arrastrado'; ctx.ritmo = 0.12; ctx.rot = b.rotV ?? j.rot; } else if (su < 1.15) { ctx.clip = 'agachado'; } }   // recién soltado: en el suelo, se incorpora y se levanta
      const re = retro?.(i) || 0; if (re) { ctx.x = (ctx.x ?? j.x) - Math.cos(e.eco.rot + Math.PI) * 0.16 * re; ctx.z = (ctx.z ?? j.z) - Math.sin(e.eco.rot + Math.PI) * 0.16 * re; ctx.rot = e.eco.rot + Math.PI; }
      b.pintar(j, e, dt, ctx); b.raiz.rotation.z = 0.24 * re;
      // lo que lleva, colgado entre sus manos
      if ((ob?.id ?? null) !== b.llevaId) { b.llevaId = ob?.id ?? null; b.lleva.clear(); if (ob) { const o = haz(cl); b.lleva.add(o); b.llevaCl = cl; } }
      if (ob && b.lleva.children[0]) { const o = b.lleva.children[0], a = b.mano('I', new V3()), d = b.mano('D', new V3()); b.raiz.worldToLocal(a); b.raiz.worldToLocal(d); if (fi.dos) { b.lleva.position.copy(a).add(d).multiplyScalar(0.5); b.lleva.position.x += fi.fondo || 0; b.lleva.rotation.set(-(a.y - d.y) * 2, fi.giro || 0, 0.10); o.position.set(0, -(fi.asa || 0.2), 0); } else if (ob.tipo === 'arpon') { b.lleva.position.copy(d); b.lleva.quaternion.setFromUnitVectors(V.set(1, 0, 0), a.sub(d).normalize()); o.position.set(0, 0, 0); } else { b.lleva.position.copy(a); b.lleva.rotation.set(0, (fi.giro || 0) + 0.3, 0); o.position.set(0, -(fi.asa ?? 0.05), 0); } }
      // capullo
      if (j.estado === 'capullo') { let c = caps.get(i); if (!c) { const u = { uT: { value: 0 }, uVoz: { value: 0 }, uRoto: { value: 0 } }; c = { u, m: new THREE.Mesh(geometriaCapullo(), matCapullo(u)), s: 0 }; c.m.renderOrder = 4; c.m.name = 'capullo:' + i; grupo.add(c.m); caps.set(i, c); } c.m.visible = true; c.lugar = j.lugar; c.u.uRoto.value = 0; c.s = Math.min(1, c.s + dt * 0.7); c.m.scale.setScalar(0.6 + 0.4 * c.s); c.m.position.set(j.x, 0, j.z); c.m.rotation.y = i * 1.7; c.u.uVoz.value = b.vz || 0; }
    });
    // las manos en primera persona ponen el capullo propio por dentro (lo ve quien está dentro)
    const yoJ = J[yo?.i]; if (yoJ?.estado === 'capullo' && !caps.has(yo.i)) { const u = { uT: { value: 0 }, uVoz: { value: 0 }, uRoto: { value: 0 } }; const c = { u, m: new THREE.Mesh(geometriaCapullo(), matCapullo(u)), s: 1, lugar: yoJ.lugar }; c.m.renderOrder = 4; c.m.name = 'capullo:' + yo.i; grupo.add(c.m); caps.set(yo.i, c); } if (yoJ?.estado === 'capullo') { const c = caps.get(yo.i); c.m.position.set(yo.x, 0, yo.z); c.lugar = yoJ.lugar; c.u.uRoto.value = 0; c.u.uVoz.value = yoJ.voz || 0; }
    for (const [i, c] of caps) { c.u.uT.value = t; c.m.visible = c.lugar === yo?.lugar; if (J[i]?.estado !== 'capullo') { c.u.uRoto.value = Math.min(1.4, c.u.uRoto.value + dt * 0.9); c.s = 0; if (c.u.uRoto.value >= 1.4) { grupo.remove(c.m); c.m.material.dispose(); caps.delete(i); } } }
    // sucesos
    for (const s of e.sucesos || []) { if (s.n <= n) continue; const primero = n < 0; n = Math.max(n, s.n); if (primero) continue; if (s.tipo === 'coge') av[s.i]?.gesto('coger'); else if (s.tipo === 'suelta') { av[s.i]?.gesto(s.fuerte ? 'tirar' : 'coger'); const q = obj.get(s.obj); const de = J[s.i]; if (q && de) q.sale = { x: de.x + Math.cos(de.rot) * 0.35, y: s.fuerte ? 1.5 : 0.9, z: de.z + Math.sin(de.rot) * 0.35, t: 0, f: s.fuerte ? 1 : 0 }; } else if (s.tipo === 'toc') av[s.i]?.gesto('golpear'); else if (s.tipo === 'tira') av[s.i]?.gesto('tirar'); }
    // objetos sueltos
    const vivos = new Set(); for (const o of e.objetos || []) { if (o.lugar !== yo?.lugar) continue; vivos.add(o.id); let q = obj.get(o.id); const cl = claseDe(o); if (!q || q.cl !== cl) { if (q) grupo.remove(q.o); const g = new THREE.Group(), p = haz(cl); g.add(p); g.name = 'objeto:' + o.id; grupo.add(g); q = { o: g, cl, r: (cifra(o.id) % 628) / 100, y: o.y || 0 }; g.rotation.y = q.r; g.position.set(o.x, o.y || 0, o.z); obj.set(o.id, q); }
      q.o.visible = o.de == null; if (o.de != null) { q.sale = null; q.o.position.set(o.x, o.y || 0, o.z); continue; }
      if (q.sale) { const s = q.sale; s.t += dt / (s.f ? 0.55 : 0.36); const k = Math.min(1, s.t), h = (s.y - (o.y || 0)); q.o.position.set(s.x + (o.x - s.x) * k, (o.y || 0) + h * (1 - k * k) + (s.f ? 0.45 * k * (1 - k) * 2 : 0), s.z + (o.z - s.z) * k); q.o.rotation.set(s.f ? k * 5 * (1 - k) : 0, q.r + k * s.f * 3, 0); if (k >= 1) { q.r += s.f * 3; q.sale = null; q.bote = 1; } }
      else { q.bote = Math.max(0, (q.bote || 0) - dt * 3.4); const bt = q.bote; q.o.position.set(o.x, (o.y || 0) + Math.abs(Math.sin(bt * 6.3)) * bt * bt * 0.07, o.z); q.o.rotation.set(Math.sin(bt * 17) * bt * 0.10, q.r, Math.cos(bt * 14) * bt * 0.08 - (bt ? 0.08 * bt : 0)); } }
    for (const [id, q] of obj) if (!vivos.has(id)) { grupo.remove(q.o); obj.delete(id); }
  }
  return { grupo, pintar, gesto, calidad(q) { nivel = q; }, avatar: (i) => av[i], pieza: (cl) => haz(cl), retroDe(f, g) { retro = f; caido = g; }, capullos: caps };
}
/** El corazón late: la luz le corre por dentro, de la cámara grande a los tubos. */
const latidos = new WeakMap(); function latir(mat, u) { if (latidos.has(mat)) return latidos.get(mat); const m = mat.clone(); m.onBeforeCompile = (s) => { s.uniforms.uT = u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl; uniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vPl = position; float lt = fract(uT * .82); float gp = exp(-pow((lt - .10) * 13., 2.)) + .6 * exp(-pow((lt - .34) * 12., 2.)); transformed += normal * gp * .0035 * smoothstep(.02, .10, position.y);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPl; uniform float uT;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float d = length(vPl - vec3(0., .17, 0.)); float l = fract(uT * .82 - d * 1.1); float g = exp(-pow((l - .10) * 9., 2.)) + .6 * exp(-pow((l - .34) * 9., 2.)); totalEmissiveRadiance *= .10 + g * 1.5; }'); }; m.customProgramCacheKey = () => 'corazon'; latidos.set(mat, m); return m; }
