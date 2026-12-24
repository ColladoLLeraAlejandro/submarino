// Tus manos: guantes, linterna y lo que lleves. Cada brazo tiene su propio gesto y su fundido; campo de visión propio, y nunca atraviesan una pared.
// crearManos(cargar, camara) → { grupo, pintar(e, yo, dt), gesto(nombre), cual() }
import * as THREE from 'three';
import { FICHA, claseDe, piezaDe, rescatando } from './buzos.js';
import { MANOS } from './cargar.js';
import { prepararCapas } from '../arte/comun/capas.js';

const V3 = THREE.Vector3, v = new V3(), v2 = new V3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4();
const lim = (x, a, b) => Math.max(a, Math.min(b, x)), suave = (k, dt) => 1 - Math.exp(-k * dt), CAMPO = 66;
export const SITIO = [0, 0.022, -0.05]; // dónde cuelga el conjunto respecto a la cámara (derecha, arriba, atrás)
const uEsc = { value: 1.25 }, uReb = { uRebote: { value: new THREE.Color(0, 0, 0) }, uCielo: { value: new THREE.Color(0.1, 0.12, 0.13) } };

// Proyección propia (otro objetivo), profundidad aplastada contra la cámara y luz con tope para que la linterna no las queme.
const hechos = new WeakMap();
export function deMano(mat) {
  if (hechos.has(mat)) return hechos.get(mat);
  const m = mat.clone(), capas = mat.userData?.capas; m.onBeforeCompile = (s) => {
    if (capas) { capas(s); s.vertexShader = s.vertexShader.replace(/vParedC = [^;]+;/, 'vParedC = 0.0;'); }   // las manos de Trasto llevan el desgaste por capas del barco (sin chorretones, que van con el mundo)
    s.uniforms.uEscMano = uEsc; s.vertexShader = 'uniform float uEscMano;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.xy *= uEscMano; gl_Position.z = gl_Position.z * 0.08 - gl_Position.w * 0.92;');
    // si un foco queda pegado al guante (la linterna propia) casi no cuenta; a cambio le llega el rebote de lo que alumbra: un filo mojado por delante y otro suave por arriba
    Object.assign(s.uniforms, uReb); s.fragmentShader = 'uniform vec3 uRebote, uCielo;\n' + s.fragmentShader.replace('#include <lights_pars_begin>', THREE.ShaderChunk.lights_pars_begin.replace(/max\(\s*pow\(\s*lightDistance,\s*decayExponent\s*\),\s*0\.01\s*\)/, 'max( pow( lightDistance, decayExponent ), 0.01 ) * mix( 0.03, 1.0, smoothstep( 0.35, 1.1, lightDistance ) )'))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 1.0, 0.10 * ( 1.0 - metalnessFactor ) );')   // goma mojada, no cromo
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
      { IncidentLight rb; rb.visible = true; rb.color = uRebote; rb.direction = normalize( vec3( -0.25, 0.62, -0.75 ) ); RE_Direct( rb, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        rb.color = uRebote * 0.55; rb.direction = normalize( vec3( 0.85, 0.15, -0.5 ) ); RE_Direct( rb, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
        rb.color = uCielo; rb.direction = normalize( vec3( -0.35, 0.9, 0.35 ) ); RE_Direct( rb, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }`);
  }; m.customProgramCacheKey = () => 'mano' + (capas ? mat.userData.pinta : ''); hechos.set(mat, m); hechos.set(m, m); return m;
}
const vestir = (o) => { o.traverse((h) => { if (h.isMesh) { h.material = Array.isArray(h.material) ? h.material.map(deMano) : deMano(h.material); h.frustumCulled = false; h.castShadow = false; h.receiveShadow = true; h.renderOrder = 5; } }); return o; };

class Brazo {
  constructor(l, raiz, clips) { this.l = l; this.mez = new THREE.AnimationMixer(raiz); this.ac = new Map(); this.act = null; this.una = null; this.mano = raiz.getObjectByName('mano' + l);
    for (const c of clips) { const t = c.tracks.filter((x) => new RegExp(l + '\\.(quaternion|position)$').test(x.name)); if (t.length) this.ac.set(c.name, this.mez.clipAction(new THREE.AnimationClip(c.name, c.duration, t))); } }
  pon(n, { f = 0.22, una = false, vel = 1, t = 0 } = {}) {
    const a = this.ac.get(n); if (!a) return false; if (this.act === a && !una) { a.timeScale = vel; return true; }
    a.reset(); a.setLoop(una ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = true; a.timeScale = vel; a.time = t; a.setEffectiveWeight(1); a.play();
    if (this.act && this.act !== a) this.act.crossFadeTo(a, f, false); this.act = a; this.nombre = n; this.una = una ? a : null; return true;
  }
  libre() { return !this.una || this.una.time > this.una.getClip().duration - 0.16; }
}

// Qué hace cada brazo con cada cosa mientras se usa. Lo que es un toque (ping, interfono, tocadiscos, sentarse a la escucha) no va aquí: aquí se repetiría sin parar; lo cuenta yo.pulsa, una vez por toque
const USO = { timon: 'volante', profundidad: 'volante', tapa: 'valvula', lastre: 'valvula', palanca: 'palanca', bomba: 'golpear', generador: 'golpear', cinta: 'valvula', corazon: 'rescatar', grieta: 'tapar', cuadro: 'soldar', estante: 'coger' };
const DOS = new Set(['volante', 'valvula', 'empujar', 'pesado', 'extintor', 'arpon', 'disparo', 'soldar', 'tapar', 'agarrado', 'arrastrado', 'capullo', 'rescatar', 'gatas']), REPITE = new Set(['palanca', 'boton', 'coger']);

const LEJOS = 0.17;   // cuánto se estira el brazo para agarrar algo del cuadro: más lejos, la mano tapa menos
export async function crearManos(cargar, camara) {
  const g = await cargar(MANOS), grupo = new THREE.Group(); grupo.name = 'manos'; const raiz = g.scene; if (MANOS !== 'manos') prepararCapas(raiz); grupo.add(raiz); vestir(raiz);
  const objetos = await cargar('objetos').catch(() => null), I = new Brazo('I', raiz, g.animations), D = new Brazo('D', raiz, g.animations);
  I.pon('libre'); D.pon('abajo'); I.mez.update(0); D.mez.update(0);
  // herramientas en la mano derecha: se colocan mirando adelante en su gesto y ya van pegadas al hueso
  const util = {}; let vidrio = null; const enDerecha = (nombre, gesto, t, pos, rot, B = D) => {
    const o = objetos && piezaDe(objetos, nombre); if (!o) return; vestir(o); const p = new THREE.Group(); p.add(o); B.pon(gesto, { f: 0 }); B.mez.stopAllAction(); B.act = null; B.pon(gesto, { f: 0, t }); B.mez.update(0); grupo.updateMatrixWorld(true);
    m4.copy(raiz.matrixWorld).invert().multiply(B.mano.matrixWorld); const des = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)), pm = new V3(0, 0, 0).applyMatrix4(new THREE.Matrix4().multiplyMatrices(m4, new THREE.Matrix4())); const palma = palmaDe(B, new V3()); raiz.worldToLocal(palma); des.setPosition(palma.x + pos[0], palma.y + pos[1], palma.z + pos[2]);
    new THREE.Matrix4().copy(m4).invert().multiply(des).decompose(p.position, p.quaternion, p.scale); B.mano.add(p); p.visible = false; util[nombre] = p;
  };
  // centro de lo que se agarra: entre la palma y las primeras falanges
  const medio = (B, k) => raiz.getObjectByName(k + B.l).getWorldPosition(new V3());
  function palmaDe(B, s) { const a = medio(B, 'medio1'), b = medio(B, 'medio2'), c = medio(B, 'medio3'), w = B.mano.getWorldPosition(new V3()); return s.copy(a).multiplyScalar(0.30).addScaledVector(b, 0.18).addScaledVector(c, 0.42).addScaledVector(w, 0.10); }
  enDerecha('linterna', 'linterna', 0, [0, 0, 0], [0, 0, 0.02]); enDerecha('martillo', 'golpear', 0.48, [0, 0, 0], [0, 0, 0]); enDerecha('soplete', 'soldar', 0, [0, 0, 0], [0, 0, 0]);
  // lente encendida: disco que brilla dentro del faro
  if (util.linterna) { vidrio = new THREE.Mesh(new THREE.CircleGeometry(0.0345, 28).rotateY(Math.PI / 2), deMano(new THREE.MeshBasicMaterial({ color: 0xffe9c4, toneMapped: true }))); vidrio.position.x = 0.1262; vidrio.frustumCulled = false; vidrio.renderOrder = 6; util.linterna.add(vidrio); }
  const hombro = raiz.getObjectByName('brazoI');
  const llevado = new THREE.Group(); raiz.add(llevado); let idLlevado = null, ficha = null;
  D.mez.stopAllAction(); D.act = null; D.pon('abajo');
  const estado = { giro: new THREE.Quaternion(), prim: true, sx: 0, sy: 0, vx: 0, vy: 0, paso: 0, baja: 0, ult: 0, util: null, cola: null, lev: new V3(), aterriza: 0, asoma: 1 }, mapas = new Map(), vistos = { n: -1 };
  const mapa = (l) => { if (!mapas.has(l)) { mapas.set(l, null); fetch(new URL(`../datos/mapas/${l}.json`, import.meta.url)).then((r) => r.json()).then((m) => mapas.set(l, new Map(m.cosas.map((c) => [c.id, c.tipo])))).catch(() => {}); } return mapas.get(l); };
  const tipoCosa = (l, id) => mapa(l)?.get(id) || String(id).replace(/[\d_-]+$/, '');

  function pinta(o, si) { if (util[o]) util[o].visible = si; }
  function gesto(n) { // gesto suelto (saludar, senalar, puerta, toc, tirar, disparo, coger, boton, palanca)
    if (DOS.has(n)) { I.pon(n, { una: true, f: 0.06 }); D.pon(n, { una: true, f: 0.06 }); } else if (I.libre() || n === 'tirar') I.pon(n, { una: true, f: 0.14 });
  }
  function pintar(e, yo, dt) {
    const j = e.jugadores?.[yo.i]; if (!j) { grupo.visible = false; return; }
    const est = j.estado, S = estado; grupo.visible = est !== 'perdido' && e.fase !== 'fin'; dt = Math.min(dt, 0.1);
    // sucesos: una vez cada uno
    for (const s of e.sucesos || []) { if (s.n <= vistos.n) continue; const viejo = vistos.n < 0; vistos.n = Math.max(vistos.n, s.n); if (viejo) continue;
      if (s.tipo === 'coge' && s.i === yo.i) gesto('coger'); else if (s.tipo === 'suelta' && s.i === yo.i) { if (s.fuerte) { S.quita = 0; S.tirado = idLlevado; I.pon('tirar', { una: true, f: 0.05, t: 0.36 }); } else gesto('coger'); } else if (s.tipo === 'toc' && s.i === yo.i) gesto('toc'); else if (s.tipo === 'tira' && s.i === yo.i) gesto('tirar'); else if (s.tipo === 'puerta' && s.lugar === yo.lugar && s.id !== 'tapa') { const de = s.i ?? s.de; if (de === yo.i || (de == null && s.x == null && mirando(e, yo, s.id))) { if (!yo.mango?.puerta) gesto('puerta'); } } }
    // qué toca
    if (yo.pulsa && yo.pulsa !== S.pulsa) gesto('boton'); S.pulsa = yo.pulsa;
    const usa = yo.usando ?? j.usando, ob = j.lleva && e.objetos?.find((o) => o.id === j.lleva), fi = ob ? FICHA[claseDe(ob)] || {} : null; let i = 'libre', d = 'libreD', t = null, vel = 1, fijo = null, quiereUtil = null;
    if (j.linterna) { d = 'linterna'; quiereUtil = 'linterna'; }
    if (ob) { if (ob.tipo === 'arpon') { i = d = 'arpon'; quiereUtil = null; } else if (fi.dos) { i = d = 'pesado'; quiereUtil = null; } else i = 'ligero'; }
    const gat = yo.postura === 'gatas'; if (gat && !fi?.dos) { i = d = 'gatas'; vel = yo.andando ? lim((yo.vel || 1) / 1, 0.4, 1.6) : 0; quiereUtil = null; }
    if (est === 'escondido' || yo.escondido) { i = 'abajo'; d = j.linterna ? 'linterna' : 'abajo'; }
    if (usa != null && !yo.mango) {
      const ay = /^(jugador:)?\d+$/.test(String(usa)) || String(usa).startsWith('rescat'); let n = ay ? 'rescatar' : USO[tipoCosa(yo.lugar, usa)]; const av = e.averias?.find((a) => a.cosa === usa); if (av) n = av.tipo === 'fuego' ? (ob?.tipo === 'extintor' ? 'extintor' : 'tapar') : av.tipo === 'agua' ? 'tapar' : 'soldar'; if (/^(coger|boton|palanca)$/.test(n) && fi?.dos) n = null;
      if (n === 'volante') { const tt = tipoCosa(yo.lugar, usa) === 'timon' ? e.sub?.timon : e.sub?.planos; fijo = 1 - lim(tt || 0, -1, 1) * 0.98; i = d = n; quiereUtil = null; }
      else if (n === 'golpear') { d = n; quiereUtil = 'martillo'; } else if (n && DOS.has(n)) { i = d = n; quiereUtil = n === 'soldar' ? 'soplete' : null; } else if (n) { if (I.libre() && S.ult <= 0) { I.pon(n, { una: true }); S.ult = I.act.getClip().duration + 0.12; } }
    }
    let mango = est === 'vivo' && !fi?.dos ? yo.mango : null; if (mango?.puerta) { camara.worldToLocal(v.set(mango.x, mango.y, mango.z)); if (v.z > -0.3 || Math.abs(v.x) > -v.z * 1.25 || Math.abs(v.y) > -v.z * 0.9) mango = null; }   // si la puerta queda a un lado o detrás, no se retuerce el brazo
     if (mango) { i = 'ligero'; if (d !== 'linterna') { d = 'abajo'; quiereUtil = null; } }   // la izquierda, en el puño de la palanca; la linterna sigue en la otra
    if (usa == null && yo.esfuerzo > 0 && yo.apunta?.tipo === 'objeto' && !ob && est === 'vivo') { i = d = 'valvula'; quiereUtil = null; }   // desatornillar la batería: las dos manos en ella
    if (rescatando(e, yo.i)) { i = d = 'rescatar'; quiereUtil = null; }
    if (est === 'cogido') { i = d = e.eco?.estado === 'arrastra' ? 'arrastrado' : 'agarrado'; quiereUtil = null; } if (est === 'capullo') { i = d = 'capullo'; vel = 0.7 + 0.8 * (j.voz || 0); quiereUtil = null; }
    S.ult -= dt;
    // la mano derecha baja a buscar o a dejar la herramienta antes de cambiar
    const sub = est === 'cogido' ? 0.08 : 0.24; if (quiereUtil !== S.util) { if (S.cambia == null) { S.cambia = 0.17; D.pon('abajo', { f: 0.15 }); } S.cambia -= dt; if (S.cambia <= 0) { pinta(S.util, false); S.util = quiereUtil; pinta(S.util, true); S.cambia = null; } } else S.cambia = null;
    // antes de tirar, el brazo coge impulso mientras se mantiene la tecla
    if (yo.carga > 0 && ob && !fi?.dos && est === 'vivo') { if (I.nombre !== 'tirar' || !I.act.paused) I.pon('tirar', { una: true, f: 0.1 }); I.act.paused = true; I.act.time = 0.34 * yo.carga; S.carga = true; } else if (S.carga) { S.carga = false; if (I.act.paused) { I.act.paused = false; I.una = null; } }
    if (I.libre() && !S.carga) I.pon(i, { f: sub, vel }); if (S.cambia == null && D.libre()) D.pon(d, { f: sub, vel });
    if (fijo != null) for (const B of [I, D]) if (B.nombre === 'volante') { S.vol = S.vol == null ? fijo : S.vol + (fijo - S.vol) * suave(7, dt); B.act.paused = true; B.act.time = S.vol; }
    if (fijo == null) S.vol = null;
    if (S.des) hombro.position.sub(S.des); I.mez.update(dt); D.mez.update(dt); if (S.des) hombro.position.add(S.des);

    // lo que llevas
    const clv = ob ? ob.id + ':' + ob.tipo : null; if (S.tirado && clv !== S.tirado) S.tirado = null; llevado.visible = !S.tirado;   // ya va por el aire: que no se vea también en la mano
    if (clv !== idLlevado) { S.quita = (S.quita ?? 0.2) - dt; if (S.quita <= 0 || ob) { idLlevado = clv; S.quita = null; llevado.clear(); ficha = fi; if (ob && objetos && !ob.gordo) { const o = piezaDe(objetos, claseDe(ob)); if (o) { vestir(o); llevado.add(o); S.aparece = 0; } } } }
    grupo.updateMatrixWorld(true);
    if (llevado.children.length) {
      const pi = palmaDe(I, new V3()), o = llevado.children[0], F = ficha || {}; raiz.worldToLocal(pi); S.aparece = Math.min(1, S.aparece + dt / 0.28); const sube = (1 - S.aparece) ** 2 * -0.30;
      if (F.dos || ob?.tipo === 'arpon') { const pd = palmaDe(D, new V3()); raiz.worldToLocal(pd); if (ob?.tipo === 'arpon') { llevado.position.copy(pd); v.copy(pi).sub(pd).normalize(); llevado.quaternion.setFromUnitVectors(v2.set(1, 0, 0), v); o.position.set(...(F.mano || [0, 0, 0])); } else { llevado.position.copy(pi).add(pd).multiplyScalar(0.5); llevado.quaternion.setFromEuler(new THREE.Euler(-(pi.y - pd.y) * 2, F.giro || 0, 0)); o.position.set(0, -(F.asa || 0.2), 0); } }
      else { llevado.position.copy(pi); llevado.quaternion.setFromEuler(new THREE.Euler(0.10, (F.giro || 0) + 0.35, 0.06)); o.position.set(-(F.cx || 0), -(F.asa ?? 0.05), -(F.cz || 0)); }
      llevado.position.y += sube - (F.baja || 0); llevado.position.z -= F.lado || 0;      // solo en primera persona: que no tapen el centro
    }

    // inercia: el conjunto se queda atrás al girar, se hunde al pisar y respira
    const cq = camara.getWorldQuaternion(q); if (S.prim) { S.giro.copy(cq); S.prim = false; } const peso = fi?.dos ? 7 : 12; S.giro.slerp(cq, suave(peso, dt)); q2.copy(cq).invert().multiply(S.giro); const lx = lim(q2.y * 2, -0.35, 0.35), ly = lim(q2.x * 2, -0.3, 0.3);
    const k = 90, c = 11; S.vx += ((lx - S.sx) * k - S.vx * c) * dt; S.sx += S.vx * dt; S.vy += ((ly - S.sy) * k - S.vy * c) * dt; S.sy += S.vy * dt;
    const vv = yo.andando ? yo.vel || 2 : 0; S.lv = (S.lv || 0) + (vv - (S.lv || 0)) * suave(8, dt); S.paso += dt * (1.1 + S.lv * 1.15) * Math.PI * (gat ? 0 : 1) * (S.lv > 0.1 ? 1 : 0); const am = lim(S.lv / 2.3, 0, 1.6) * (fi?.dos ? 1.4 : 1) * (gat ? 0.3 : 1), corre = lim((S.lv - 2.5) / 0.8, 0, 1);
    const tt = (S.t = (S.t || 0) + dt), jad = 1 + (1 - (j.aliento ?? 1)) * 2.6; S.baja += ((yo.postura === 'agachado' ? 0.012 : 0) - S.baja) * suave(6, dt);
    grupo.position.copy(camara.getWorldPosition(v)); grupo.quaternion.copy(cq); // ejes del modelo: +x adelante
    raiz.rotation.set(-S.sx * 0.35 + Math.sin(S.paso * 0.5) * 0.018 * am, Math.PI / 2 + S.sx * 0.55, 0); raiz.rotation.order = 'YXZ'; raiz.rotation.z = S.sy * 0.55 - corre * 0.10;
    raiz.position.set(SITIO[0] + S.sx * 0.10 + Math.sin(S.paso * 0.5) * 0.013 * am, SITIO[1] + S.sy * -0.08 - Math.abs(Math.sin(S.paso * 0.5)) * 0.014 * am + 0.006 * am + Math.sin(tt * 1.5 * jad) * 0.0026 * jad - corre * 0.012 - S.baja, SITIO[2] + Math.sin(S.paso) * 0.006 * am + corre * 0.02);
    S.luz = (S.luz ?? 0) + ((j.linterna ? 1 : 0) - (S.luz ?? 0)) * suave(14, dt); const z = 0.12 + 1.6 * S.luz; uReb.uRebote.value.setRGB(z, z * 0.93, z * 0.80); const c0 = 0.24 + 0.36 * S.luz; uReb.uCielo.value.setRGB(c0 * 0.86, c0 * 0.97, c0);
    { const h = (b) => !b.nombre || /^(linterna|libre|libreD)$/.test(b.nombre), r = h(I) && h(D) ? 1 : 0; S.rep = (S.rep ?? 1) + (r - (S.rep ?? 1)) * suave(r ? 4 : 9, dt); raiz.position.y -= 0.098 * S.rep; raiz.position.z -= 0.13 * S.rep; raiz.position.x += 0.035 * S.rep; }
    llevado.visible = !mango; uEsc.value = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(CAMPO / 2)); grupo.updateMatrixWorld(true);
    // el puño, pegado al mango: se lleva el brazo entero hasta que, visto por el objetivo de las manos, caiga donde se ve el mango
    S.ag = lim((S.ag || 0) + (mango ? dt / (mango.puerta ? 0.15 : 0.28) : -dt / 0.22), 0, 1); if (S.ag > 0) {
      S.des ||= new V3(); if (mango) { const pv = camara.worldToLocal(palmaDe(I, new V3())), tv = camara.worldToLocal(new V3(mango.x, mango.y, mango.z)), z = pv.z - (LEJOS - (S.pz || 0)), r = -z / Math.max(0.2, -tv.z) / uEsc.value; v.set(tv.x * r - pv.x, tv.y * r - pv.y, z - pv.z).applyQuaternion(cq); const a0 = hombro.parent.worldToLocal(new V3()), a1 = hombro.parent.worldToLocal(v.clone()); S.meta = a1.sub(a0).add(S.des); }
      const w = S.ag * S.ag * (3 - 2 * S.ag), nue = S.meta.clone().multiplyScalar(mango ? 1 : w); if (mango && S.ag < 1) nue.multiplyScalar(w); hombro.position.add(nue).sub(S.des); S.des.copy(nue); S.pz = LEJOS * w; grupo.updateMatrixWorld(true);
    } else if (S.des) { hombro.position.sub(S.des); S.des = null; S.pz = 0; }
  }
  // la puerta la abrió quien la tiene a menos de 1,6 m y delante
  const puertas = new Map(); function mirando(e, yo, id) { if (!puertas.has(yo.lugar)) { puertas.set(yo.lugar, null); fetch(new URL(`../datos/mapas/${yo.lugar}.json`, import.meta.url)).then((r) => r.json()).then((m) => puertas.set(yo.lugar, m.puertas)).catch(() => {}); return false; } const p = puertas.get(yo.lugar)?.find((x) => x.id === id); if (!p) return false; const dx = p.x - yo.x, dz = p.z - yo.z, L = Math.hypot(dx, dz); return L < 1.7 && (dx * Math.cos(yo.rot) + dz * Math.sin(yo.rot)) / (L || 1) > 0.5; }
  // boca de la linterna tal como se ve en pantalla (el objetivo de las manos es otro): de aquí debe salir el haz
  const boca = new V3(), dir = new V3(); const lente = new V3();
  function ponBoca() { const l = util.linterna; if (!l || !l.visible) return false; l.localToWorld(lente.set(0.128, 0, 0)); camara.worldToLocal(lente); lente.x *= uEsc.value; lente.y *= uEsc.value; boca.copy(lente).applyMatrix4(camara.matrixWorld); return true; }
  return { grupo, pintar, gesto, boca, ponBoca, cual: () => [I.nombre, D.nombre], brazos: { I, D }, util, raiz, llevado };
}
