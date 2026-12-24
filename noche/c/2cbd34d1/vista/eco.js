// El Eco. crearEco(cargar) → { grupo, pintar(e, yo, dt), lucir(estado, t) }.
// Los clips vienen de arte/eco/animar.py; aquí se mezclan, se atan al avance real (los pies no patinan) y encima van a mano la
// cabeza que busca el ruido, la oreja, las manos en la pared y algún fotograma roto. En lucir() el grupo no se toca: lo coloca quien llama.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { rayo } from './visibilidad.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sua = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const EJE = V(0.62, 0.78, 0).normalize(), GR = Math.PI / 180, red = (a) => Math.atan2(Math.sin(a), Math.cos(a)), COLUMNA = ['torax2', 'cuello1', 'cuello2', 'cuello3', 'cabeza'], REPARTO = [0.12, 0.18, 0.22, 0.24, 0.24];
const LEJOS = 1.38, RETRASO = [0.20, 0.14, 0.08, 0.02, 0.0, 0.10, 0.24];
const PASOS = ['andar', 'puerta', 'gatas', 'reptar', 'correr', 'arrastra', 'trepa'];
const ALIAS = { ronda: 'andar', acecha: 'gatas', caza: 'correr', coge: 'agarra', huye: 'correr', lejos: 'cupula', cristal: 'cupula', entra: 'sale_pozo', pozo: 'sale_pozo', conducto: 'reptar' };
const raiz = new URL('../', import.meta.url).href, mapas = new Map();
function mapa(id) { if (!mapas.has(id)) { mapas.set(id, null); fetch(`${raiz}datos/mapas/${id}.json`).then((r) => (r.ok ? r.json() : null)).then((m) => mapas.set(id, m)).catch(() => {}); } return mapas.get(id); }
const ruido = (t, s) => (Math.sin(t * 1.0 + s) + Math.sin(t * 2.31 + s * 1.7) + Math.sin(t * 4.97 + s * 2.9)) / 3;

// ---- piel: mojada a contraluz, membranas que dejan pasar la luz y casi nada de frente
function vestir(mat, U, petalo) {
  const m = mat.clone(); m.metalness = 0; m.metalnessMap = m.roughnessMap; m.normalScale = new THREE.Vector2(1, 1).multiplyScalar(petalo ? 1.1 : 1.3); m.aoMapIntensity = 1; m.envMapIntensity = 0.4; m.defines = { ...(m.defines || {}), ECO_PETALO: petalo ? 1 : 0 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
 uniform float uAire, uTe; varying vec3 vRep;
 #if ECO_PETALO == 1
 attribute vec3 _abre; uniform float uAbre;
 #endif`).replace('#include <shadowmap_vertex>', petalo ? THREE.ShaderChunk.shadowmap_vertex.replace('inverseTransformDirection( transformedNormal, viewMatrix )', 'normalize( cameraPosition - worldPosition.xyz ) * 1.5') : '#include <shadowmap_vertex>').replace('#include <begin_vertex>', `#include <begin_vertex>
 vRep = position;
 #if ECO_PETALO == 1
 transformed += _abre * ( 1.0 - uAbre );
 #else
 { float c = smoothstep( 1.50, 1.75, position.y ) * ( 1.0 - smoothstep( 2.0, 2.16, position.y ) ) * ( 1.0 - smoothstep( 0.12, 0.2, abs( position.z ) ) ); transformed += normal * c * uAire * 0.011;
   float v = smoothstep( 1.42, 1.52, position.y ) * ( 1.0 - smoothstep( 1.60, 1.72, position.y ) ) * ( 1.0 - smoothstep( 0.1, 0.15, abs( position.z ) ) ); transformed -= normal * v * uAire * 0.012;
   float g = smoothstep( 2.15, 2.2, position.y ) * ( 1.0 - smoothstep( 2.36, 2.42, position.y ) ); transformed += normal * g * 0.0035 * sin( uTe * 5.0 - position.y * 60.0 ); }
 #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
 uniform float uTe, uBorde, uBrillo2, uAgua; uniform vec3 uFondo; varying vec3 vRep; float gFino, gMoja; vec3 gSangre;
 float azE( vec3 p ){ p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
 float ruE( vec3 p ){ vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( mix( azE( i ), azE( i + vec3( 1, 0, 0 ) ), f.x ), mix( azE( i + vec3( 0, 1, 0 ) ), azE( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( azE( i + vec3( 0, 0, 1 ) ), azE( i + vec3( 1, 0, 1 ) ), f.x ), mix( azE( i + vec3( 0, 1, 1 ) ), azE( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.0; gFino = texture2D( roughnessMap, vRoughnessMapUv ).b;')
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 { float gr = ruE( vRep * 420.0 ), gota = smoothstep( 0.60, 0.80, ruE( vRep * vec3( 95.0, 30.0, 95.0 ) + vec3( 0.0, uTe * 0.35, 0.0 ) ) ); gota *= smoothstep( 0.62, 0.40, roughnessFactor ); float hilo = smoothstep( 0.74 - 0.30 * uAgua, 0.90 - 0.22 * uAgua, ruE( vRep * vec3( 70.0, 5.0, 70.0 ) + vec3( 0.0, uTe * 0.8, 0.0 ) ) ) * smoothstep( 0.25, 0.6, ruE( vRep * vec3( 9.0, 14.0, 9.0 ) + vec3( 0.0, uTe * 1.7, 0.0 ) ) + 0.35 * uAgua ); gota = max( gota, hilo * saturate( uAgua * 1.3 ) ); gMoja = max( gota, smoothstep( 0.46, 0.24, roughnessFactor ) ); roughnessFactor = clamp( roughnessFactor * ( 0.85 + 0.35 * gr ) - 0.20 * gota, 0.12, 1.0 ); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
 gSangre = vec3( 0.78, 0.46, 0.40 );
 #if ECO_PETALO == 1
  diffuseColor.rgb *= 1.15;
 #else
  { float ba = 1.0 - smoothstep( 0.75, 1.30, vRep.y ), li = ruE( vRep * vec3( 14.0, 5.0, 14.0 ) ) * 0.6 + ruE( vRep * vec3( 40.0, 16.0, 40.0 ) ) * 0.4; diffuseColor.rgb *= mix( vec3( 1.0 ), mix( vec3( 0.46, 0.48, 0.43 ), vec3( 0.80, 0.76, 0.69 ), smoothstep( 0.35, 0.65, li ) ), ba ); }
 #endif`)
      .replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
 void RE_Direct_Eco( const in IncidentLight luz, const in vec3 P, const in vec3 N, const in vec3 VV, const in vec3 Nc, const in PhysicalMaterial mt, inout ReflectedLight rl ) {
   float nl = dot( N, luz.direction ), nv = saturate( dot( N, VV ) ), de = saturate( dot( VV, luz.direction ) ); vec3 cl = luz.color;
   float env = saturate( ( nl + 0.28 * gFino ) / ( 1.0 + 0.28 * gFino ) ); float fre = pow( 1.0 - nv, 4.0 );
   rl.directDiffuse += env * cl * BRDF_Lambert( mt.diffuseColor ) * mix( vec3( 1.0 ), gSangre * 1.5, 0.35 * gFino * ( 1.0 - saturate( nl ) ) ) * mix( 0.62, 1.0, 1.0 - de * nv );
   rl.directSpecular += saturate( nl ) * cl * BRDF_GGX( luz.direction, VV, N, mt );
   vec3 H = normalize( luz.direction + VV ); float nh = saturate( dot( N, H ) ); float a2 = 0.012; float D = a2 / ( PI * pow2( nh * nh * ( a2 - 1.0 ) + 1.0 ) ); rl.directSpecular += saturate( nl ) * cl * D * ( 0.02 + 0.98 * pow( 1.0 - saturate( dot( VV, H ) ), 5.0 ) ) * 0.20 * gMoja * uBrillo2;   // agua encima
   float tras = pow( saturate( dot( VV, - normalize( luz.direction + N * 0.35 ) ) ), 2.5 ) + 0.22 * saturate( - nl ); rl.directDiffuse += cl * tras * gFino * gFino * gSangre * ( 0.25 + mt.diffuseColor ) * ${petalo ? '0.55' : '0.22'};
   rl.directSpecular += cl * fre * saturate( 0.25 - dot( VV, luz.direction ) ) * 0.16;     // borde mojado a contraluz
 }
 #undef RE_Direct
 #define RE_Direct RE_Direct_Eco`)
      .replace('#include <opaque_fragment>', `{ float nv = saturate( dot( normalize( vViewPosition ), normal ) ); outgoingLight += uFondo * uBorde * pow( 1.0 - nv, 3.0 ); }
 #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'eco' + (petalo ? 'p' : 'c'); m.shadowSide = petalo ? THREE.DoubleSide : THREE.FrontSide; return m;
}

// ---- cinemática inversa de dos huesos con los ejes en reposo alineados (cada giro de mundo es relativo al reposo)
const QI = new THREE.Quaternion(), m4 = new THREE.Matrix4(), a1 = V(), a2 = V(), a3 = V(), a4 = V(), a5 = V(), a6 = V(), qa = Q(), qb = Q(), qc = Q(), qd = Q();
const marco = (d, n, o) => { a5.copy(d).normalize(); a6.copy(n).addScaledVector(a5, -n.dot(a5)).normalize(); const c = V().crossVectors(a5, a6); return o.setFromRotationMatrix(m4.makeBasis(a5, a6, c)); };

export async function crearEco(cargar) {
  const gltf = await cargar('eco'), grupo = new THREE.Group(); grupo.name = 'eco'; const cuerpo = clone(gltf.scene); grupo.add(cuerpo);
  const U = { uAbre: { value: 0 }, uAire: { value: 0 }, uTe: { value: 0 }, uBorde: { value: 0 }, uBrillo2: { value: 1 }, uAgua: { value: 0.35 }, uFondo: { value: new THREE.Color(0.10, 0.30, 0.34) } }, H = {}; let datos = {}, oreja = null;
  cuerpo.traverse((o) => { if (o.userData?.clips) { datos = o.userData.clips; oreja = o.userData.oreja; } if (o.isBone) H[o.name] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.material = vestir(o.material, U, /petalo/.test(o.name + o.material.name)); } });
  const rep = {}; for (const k in H) rep[k] = H[k].position.clone();
  const mz = new THREE.AnimationMixer(cuerpo), A = {}; for (const c of gltf.animations) { const a = mz.clipAction(c); a.play(); a.paused = true; a.setEffectiveWeight(0); A[c.name] = { a, T: c.duration, w: 0, t: 0, ciclo: !!datos[c.name]?.ciclo, S: datos[c.name]?.zancada || 0 }; }
  const pet = oreja ? oreja.q.map((q, i) => ({ b: [0, 1, 2, 3].map((k) => H[`pet${i}_${k}`]), q: q.map((a) => new THREE.Quaternion(...a)), eje: oreja.eje[i].map((a) => V(...a)), x: 0, v: 0 })) : [];
  const FR = {}; for (const [l, s] of [['D', 1], ['I', -1]]) { const f = rep['mano' + l].clone().normalize(), lat = V(1, 0, 0).addScaledVector(f, -f.x).normalize(), p = V().crossVectors(f, lat); if (p.z * s > 0) p.negate(); FR[l] = { f, p, s, q0: marco(f, p, Q()).invert(), w: 0, pl: null, de: V(), k: 1, act: V() }; }

  const api = { grupo, clips: datos, huesos: H, U, alGotear: null };      // alGotear(x, y, z): lo pone vista para soltar una gota
  const X = { t: 0, fase: 0, voz: 0, ab: 0, mira: V(), hayMira: false, yaw: 0, pit: 0, vy: 0, vp: 0, roto: 0, sig: 25, rotos: [], pos: V(), rot: 0, vr: 0, vel: 0, nuevo: true, lugar: null, est: '', tEst: 0, n: -1, pozo: 0, gatas: false, alto: 2.3, puerta: 0, lad: 0, girado: 0 };
  const wq = (b, o) => b.getWorldQuaternion(o), inv = Q(), gq = Q();
  function giraMundo(b, dq) { wq(b.parent, qa); qb.copy(qa).invert().multiply(dq).multiply(qa); b.quaternion.premultiply(qb); b.updateWorldMatrix(false, false); }

  // reparte pesos y pone los tiempos; `metas` = { clip: peso }
  function mezclar(metas, dt, avance, vivo = 7) {
    let s = 0, S = 0; for (const k in A) { const c = A[k], q = metas[k] || 0; c.w += (q - c.w) * (dt >= 1 ? 1 : 1 - Math.exp(-dt * vivo)); if (c.w < 0.002 && !q) c.w = 0; s += c.w; if (PASOS.includes(k)) S += c.w * c.S; }
    let sp = 0; for (const k of PASOS) sp += A[k]?.w || 0; if (sp > 0.001) X.fase = (X.fase + avance / Math.max(0.4, S / sp)) % 1; if (X.fase < 0) X.fase += 1;
    for (const k in A) { const c = A[k]; if (PASOS.includes(k)) c.t = X.fase * c.T; else c.t = c.ciclo ? (c.t + Math.min(dt, 0.1)) % c.T : Math.min(c.T, c.t + Math.min(dt, 0.1)); c.a.time = Math.min(c.t, c.T - 1e-4); c.a.setEffectiveWeight(s > 0 ? c.w / s : 0); }
    // el mezclador no reescribe un hueso que en el clip no se mueve: sin devolverlo antes, lo añadido a mano se suma cuadro a cuadro (acababa tumbado)
    for (const [b, q] of limpios) b.quaternion.copy(q); mz.update(0); for (const [b, q] of limpios) q.copy(b.quaternion);
  }
  const limpios = Object.values(H).filter((b) => b?.quaternion).map((b) => [b, b.quaternion.clone()]);
  const uno = (k) => { if (A[k]) A[k].t = 0; };

  // cabeza: orienta el oído hacia un punto de mundo, repartiendo por el cuello
  function mirarA(p, peso, dt, viva, sube = 1.5) {
    const c = H.cabeza; cuerpo.updateWorldMatrix(true, true); c.getWorldPosition(a1); a2.copy(EJE).applyQuaternion(wq(c, qa)); a3.copy(p).sub(a1); if (a3.lengthSq() < 0.05) return; a3.normalize();
    inv.copy(wq(cuerpo, gq)).invert(); a2.applyQuaternion(inv); a3.applyQuaternion(inv);     // en ejes del cuerpo
    const yA = Math.atan2(a2.z, a2.x), pA = Math.asin(lim(a2.y, -1, 1)), plano = Math.hypot(a2.x, a2.z); let dy = red(Math.atan2(a3.z, a3.x) - yA) * lim(plano * 2.2), dp = Math.asin(lim(a3.y, -1, 1)) - pA; dy = lim(dy, -1.75, 1.75) * peso; dp = lim(dp, -0.6, sube) * peso;
    const k = viva, z = 2 * Math.sqrt(k) * 0.62; dt = Math.min(dt, 0.05); X.vy += ((dy - X.yaw) * k - X.vy * z) * dt; X.vp += ((dp - X.pit) * k - X.vp * z) * dt; X.yaw += X.vy * dt; X.pit += X.vp * dt;
  }
  function ponerMira() {
    if (Math.abs(X.yaw) + Math.abs(X.pit) < 0.003) return; wq(cuerpo, gq); inv.copy(gq).invert(); a2.copy(EJE).applyQuaternion(wq(H.cabeza, qa)).applyQuaternion(inv); const lado = V(-a2.z, 0, a2.x); if (lado.lengthSq() < 0.02) lado.set(0, 0, 1); lado.normalize();
    COLUMNA.forEach((n, i) => { const g = REPARTO[i]; qc.setFromAxisAngle(a4.set(0, 1, 0), -X.yaw * g); qd.setFromAxisAngle(lado, X.pit * g); qc.multiply(qd); qd.copy(gq).multiply(qc).multiply(inv); giraMundo(H[n], qd); });
  }
  // la oreja: cada varilla se suelta a su tiempo, primero la base y al final la punta, que da un latigazo; abierta, tiembla con la voz
  function petalos(ab, voz, dt) {
    const t = X.t, d = Math.min(dt, 0.04), ola = 0.5 + 0.5 * Math.sin(t * 0.83); let s = 0; pet.forEach((p, i) => {
      const meta = lim((ab * 1.3 - RETRASO[i]) / 1.06); p.v += ((meta - p.x) * 60 - p.v * 9) * d; p.x += p.v * d; if (dt >= 1) { p.x = meta; p.v = 0; } const x = lim(p.x, 0, 1.15), cerr = (1 - Math.min(1, x * 3)) * (0.045 * ola + 0.03 * ruido(t * 1.3, i * 2)); s += lim(x);
      for (let k = 0; k < 4; k++) { const o = lim(sua(k * 0.12, 0.62 + k * 0.126, x) + cerr * (1 + k * 0.5)), vivo = lim(x * 1.4 - 0.2), g = vivo * ((ruido(t * 25 + i * 9 - k * 1.1, i) * (0.25 + 5.5 * voz) + ruido(t * 8 + i * 5 - k * 0.8, i * 3) * (0.5 + 3 * voz)) * (0.35 + 0.5 * k) + ruido(t * 0.7, i * 4.1) * 3.5 + Math.max(0, x - 1) * 60); p.b[k].quaternion.copy(p.q[k]).slerp(QI, o); qa.setFromAxisAngle(p.eje[k], -g * GR); p.b[k].quaternion.multiply(qa); }
    }); U.uAbre.value = pet.length ? s / pet.length : 0;
  }
  // lleva la mano `l` a un punto (mundo) con los dedos hacia `F` y la palma hacia `N`
  function mano(l, P, F, N, w) {
    const s = FR[l], br = H['brazo' + l], an = H['ante' + l], an2 = H['ante2' + l], ma = H['mano' + l]; br.updateWorldMatrix(true, true); const g0 = br.quaternion.clone(), g1 = an.quaternion.clone(), g2 = an2.quaternion.clone(), g3 = ma.quaternion.clone(); an2.quaternion.identity();
    inv.copy(wq(cuerpo, gq)).invert(); const S = br.getWorldPosition(V()), D = P.clone().sub(S).applyQuaternion(inv), d1 = rep['ante' + l], d2 = V().copy(rep['ante2' + l]).add(rep['mano' + l]), l1 = d1.length(), l2 = d2.length(); let L = Math.min(D.length(), (l1 + l2) * 0.985); L = Math.max(L, 0.2); D.normalize();
    const polo = V(-0.55, -0.75, s.s * 0.7); polo.addScaledVector(D, -polo.dot(D)).normalize(); const ca = lim((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), sa = Math.sqrt(1 - ca * ca), B = D.clone().multiplyScalar(l1 * ca).addScaledVector(polo, l1 * sa), C = D.clone().multiplyScalar(L).sub(B), n = V().crossVectors(D, polo).normalize();
    const c0 = V().copy(d1).add(d2).normalize(), b0 = V(-1, 0, 0).addScaledVector(c0, c0.x).normalize(), n0 = V().crossVectors(c0, b0).normalize(); const w1 = marco(B, n, Q()).multiply(marco(d1, n0, Q()).invert()), w2 = marco(C, n, Q()).multiply(marco(d2, n0, Q()).invert());
    const wm = marco(V().copy(F).applyQuaternion(inv), V().copy(N).applyQuaternion(inv), Q()).multiply(s.q0), pw = wq(br.parent, Q()).premultiply(inv);
    br.quaternion.copy(pw.invert().multiply(w1)); an.quaternion.copy(w1.clone().invert().multiply(w2)); ma.quaternion.copy(w2.clone().invert().multiply(wm));
    br.quaternion.copy(g0.slerp(br.quaternion, w)); an.quaternion.copy(g1.slerp(an.quaternion, w)); an2.quaternion.copy(g2.slerp(an2.quaternion, w)); ma.quaternion.copy(g3.slerp(ma.quaternion, w)); br.updateWorldMatrix(false, true);
  }
  // apoya las manos en la pared de al lado: planta la palma y no la mueve hasta que el paso la deja atrás
  function paredes(m, dt, deja) {
    const sala = m && m.salas.find((s) => X.pos.x > s.x0 && X.pos.x < s.x1 && X.pos.z > s.z0 && X.pos.z < s.z1), c = Math.cos(X.rot), s = Math.sin(X.rot);
    // una sola mano a la vez, la de la pared más cercana: con las dos parece que está en cruz
    if (sala) { const h = (sg) => { const lx = -s * sg, lz = c * sg; return Math.abs(lx) > Math.abs(lz) ? (lx > 0 ? sala.x1 - X.pos.x : X.pos.x - sala.x0) : (lz > 0 ? sala.z1 - X.pos.z : X.pos.z - sala.z0); }, d = h(1), i = h(-1); if (!X.manoL) X.manoL = d < i ? 'D' : 'I'; else if (X.manoL === 'D' ? i < d - 0.35 : d < i - 0.35) X.manoL = X.manoL === 'D' ? 'I' : 'D'; }
    for (const l of ['D', 'I']) {
      const r = FR[l], lx = -s * r.s, lz = c * r.s; let meta = 0;
      if (sala && deja && l === X.manoL && Math.abs(lx) + Math.abs(lz) > 0) {
        const px = X.pos.x + c * 0.42, pz = X.pos.z + s * 0.42; let d = 9, nx = 0, nz = 0; const ve = (q, ax, az) => { if (q > 0.02 && q < d) { d = q; nx = ax; nz = az; } };
        if (lx > 0.5) ve((sala.x1 - px) / lx, 1, 0); if (lx < -0.5) ve((sala.x0 - px) / lx, -1, 0); if (lz > 0.5) ve((sala.z1 - pz) / lz, 0, 1); if (lz < -0.5) ve((sala.z0 - pz) / lz, 0, -1);
        const x = px + lx * d, z = pz + lz * d, libre = d < 0.88 && x > sala.x0 - 0.05 && x < sala.x1 + 0.05 && z > sala.z0 - 0.05 && z < sala.z1 + 0.05 && !(m.puertas || []).some((p) => Math.hypot(p.x - x, p.z - z) < p.ancho * 0.5 + 0.22);
        if (libre) { meta = 1; const y = Math.min(sala.alto - 0.5, 1.32 + 0.14 * r.s), dest = V(x - nx * 0.035, y, z - nz * 0.035), lejos = r.pl ? (r.pl.x - X.pos.x) * c + (r.pl.z - X.pos.z) * s : 9; if (!r.pl || r.w < 0.02) { r.pl = dest; r.de.copy(dest); r.k = 1; } else if (lejos < -0.28 || r.pl.distanceTo(dest) > 1.1) { r.de.copy(r.act); r.pl = dest.add(V(c * 0.18, 0, s * 0.18)); r.k = 0; } r.nx = nx; r.nz = nz; }
      }
      r.w += (meta - r.w) * (1 - Math.exp(-dt * (meta ? 3.2 : 5))); if (r.w < 0.02 || !r.pl) { if (!meta) r.pl = null; continue; } r.k = Math.min(1, r.k + dt / 0.42); const u = r.k * r.k * (3 - 2 * r.k), h = Math.sin(Math.PI * u) * 0.10;
      r.act.lerpVectors(r.de, r.pl, u); r.act.x -= r.nx * h; r.act.z -= r.nz * h; r.act.y += h * 0.5; mano(l, r.act, V(c * 0.45, 0.85, s * 0.45), V(r.nx, 0, r.nz), r.w * 0.96);
    }
  }
  // al correr se impulsa con manotazos: pared, techo o nada, uno cada zancada y media
  const golpes = { l: 'D', n: -1, tipo: 0, u: 1, w: 0, p: V(), nx: 0, ny: 0, nz: 0 };
  function manotazos(m, dt, corre) {
    const g = golpes, sala = m && m.salas.find((s) => X.pos.x > s.x0 && X.pos.x < s.x1 && X.pos.z > s.z0 && X.pos.z < s.z1), c = Math.cos(X.rot), s = Math.sin(X.rot); g.u += dt;
    if (corre && sala && g.u > 0.62) {
      g.u = 0; g.n++; g.tipo = 0; const az = ruido(g.n * 7.3, 5); g.l = g.n % 2 ? 'I' : 'D'; const sg = g.l === 'D' ? 1 : -1, lx = -s * sg, lz = c * sg, ax = X.pos.x + c * 0.95, zz = X.pos.z + s * 0.95, enX = Math.abs(lx) > Math.abs(lz), d = enX ? (lx > 0 ? sala.x1 - ax : ax - sala.x0) : (lz > 0 ? sala.z1 - zz : zz - sala.z0);
      const x = enX ? ax + Math.sign(lx) * (d - 0.035) : ax, z = enX ? zz : zz + Math.sign(lz) * (d - 0.035), puerta = (m.puertas || []).some((p) => Math.hypot(p.x - x, p.z - z) < p.ancho * 0.5 + 0.25), dentro = ax > sala.x0 && ax < sala.x1 && zz > sala.z0 && zz < sala.z1;
      if (dentro && az > 0.35 && sala.alto < 2.45) { g.tipo = 2; g.p.set(ax + lx * 0.22, sala.alto - 0.05, zz + lz * 0.22); g.nx = 0; g.ny = 1; g.nz = 0; } else if (dentro && !puerta && d > 0.1 && d < 1.0) { g.tipo = 1; g.p.set(x, 0.95 + 0.2 * az, z); g.nx = enX ? Math.sign(lx) : 0; g.ny = 0; g.nz = enX ? 0 : Math.sign(lz); }
    }
    if (!g.tipo || g.u > 0.62) return; const w = sua(0, 0.13, g.u) * (1 - sua(0.34, 0.56, g.u)) * (corre ? 1 : 0); if (w > 0.01) mano(g.l, g.p, V(c * 0.9, g.tipo === 1 ? 0.45 : 0, s * 0.9), V(g.nx, g.ny, g.nz), w);
  }
  // sombra de contacto: cuatro manchas bajo los pies y las manos, para que se vea dónde pisa
  const huella = (() => {
    const n = 32, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const r = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5; d[i * 4 + 3] = 255 * Math.pow(Math.max(0, 1 - r), 1.4); } const tx = new THREE.DataTexture(d, n, n); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
    const g = new THREE.BufferGeometry(), uv = [], ix = []; for (let i = 0; i < 4; i++) { uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(64), 4)); g.setIndex(ix);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, color: 0, transparent: true, vertexColors: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide })); o.frustumCulled = false; o.name = 'eco:huella'; o.renderOrder = 1; grupo.add(o); return o;
  })();
  function pisadas(si) {
    huella.visible = si; if (!si) return; grupo.updateWorldMatrix(true, true); const P = huella.geometry.attributes.position, C = huella.geometry.attributes.color;
    [['pieD', 'puntaD'], ['pieI', 'puntaI'], ['manoD', 'dm3D'], ['manoI', 'dm3I']].forEach(([a, b], i) => {
      const p = grupo.worldToLocal(H[a].getWorldPosition(V())), q = grupo.worldToLocal(H[b].getWorldPosition(V())), alto = Math.min(p.y - (i < 2 ? 0.085 : 0.05), q.y), op = 0.85 * (1 - sua(0.0, 0.26, alto)), ancho = (i < 2 ? 0.085 : 0.075) * (1 + 2.5 * Math.max(0, alto)), dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l, e = 0.055;
      [[p, -1, -1], [q, 1, -1], [q, 1, 1], [p, -1, 1]].forEach(([o, s, t], k) => { P.setXYZ(i * 4 + k, o.x + ux * e * s - uz * ancho * t, 0.012, o.z + uz * e * s + ux * ancho * t); C.setXYZW(i * 4 + k, 0, 0, 0, op); });
    }); P.needsUpdate = C.needsUpdate = true;
  }
  // lo que no se mueve con él (huellas, charcos y mirilla) cuelga de `fijo`, que deshace el sitio del grupo
  const fijo = new THREE.Group(); fijo.name = 'eco:fijo'; grupo.add(fijo);
  const ancla = () => { fijo.quaternion.copy(grupo.quaternion).invert(); fijo.position.copy(grupo.position).negate().applyQuaternion(fijo.quaternion); };
  // agua: chorrea al salir del pozo y se va secando; cada pie y cada mano deja su huella, y parado hace charco
  const NH = 72, agua = { v: 0.35, k: 0, pisa: [0, 0, 0, 0], quieto: 0, ch: -1, sig: 0, gota: 0 }; const huellas = (() => {
    const n = 64, d = new Uint8Array(n * 3 * n * 4), cap = (x, y, ax, ay, bx, by, ra, rb) => { const dx = bx - ax, dy = by - ay, k = lim(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy + 1e-9)); return Math.hypot(x - ax - k * dx, y - ay - k * dy) - (ra + (rb - ra) * k); };
    for (let c = 0; c < 3; c++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, ru = ruido(x * 5 + c * 9, 3 + Math.floor((y + 1) * 9)) * 0.03; let s;
      if (c === 0) { s = Math.min(cap(x, y, -0.72, 0, -0.5, 0, 0.17, 0.13), cap(x, y, -0.5, 0.05, 0.25, 0.05, 0.07, 0.20)); for (let q = 0; q < 4; q++) s = Math.min(s, cap(x, y, 0.42, -0.26 + q * 0.17, 0.82 - Math.abs(q - 1) * 0.07, -0.30 + q * 0.2, 0.055, 0.03)); }
      else if (c === 1) { s = cap(x, y, -0.72, 0, -0.42, 0, 0.13, 0.20); for (let q = 0; q < 4; q++) s = Math.min(s, cap(x, y, -0.38, -0.16 + q * 0.107, 0.86 - Math.abs(q - 1.4) * 0.12, -0.50 + q * 0.32, 0.05, 0.022)); s = Math.min(s, cap(x, y, -0.6, 0.14, -0.1, 0.62, 0.05, 0.025)); }
      else { const a = Math.atan2(y, x); s = Math.hypot(x, y) - 0.66 - 0.10 * Math.sin(a * 3 + 1) - 0.07 * Math.sin(a * 5 + 2) - 0.04 * Math.sin(a * 11); }
      d[(j * n * 3 + c * n + i) * 4 + 3] = 255 * sua(0.05, -0.04, s + ru);
    }
    const tx = new THREE.DataTexture(d, n * 3, n); tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); g.setAttribute('aMoja', new THREE.InstancedBufferAttribute(new Float32Array(NH * 2), 2)); const m = new THREE.MeshStandardMaterial({ color: 0x07090a, roughness: 0.07, metalness: 0, transparent: true, depthWrite: false, map: tx, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, envMapIntensity: 1.2 });
    m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aMoja; varying float vMoja;').replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv.x = ( vMapUv.x + aMoja.y ) / 3.0; vMoja = aMoja.x;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vMoja;').replace('#include <map_fragment>', 'diffuseColor.a = texture2D( map, vMapUv ).a * vMoja;'); }; m.customProgramCacheKey = () => 'eco-huella';
    const o = new THREE.InstancedMesh(g, m, NH); o.name = 'eco:huellas'; o.frustumCulled = false; o.renderOrder = 1; o.datos = Array.from({ length: NH }, () => ({ v: 0, seca: 40, c: 0, x: 0, z: 0, rot: 0, a: 0, b: 0 })); fijo.add(o); return o;
  })();
  function huellaEn(c, x, z, rot, a, b, v, seca) { const i = agua.k; agua.k = (agua.k + 1) % NH; Object.assign(huellas.datos[i], { v, seca, c, x, z, rot, a, b }); return i; }
  const mI = new THREE.Matrix4(), pI = V(), eI = V(), UP = V(0, 1, 0);
  function mojar(dt, saliendo, parado) {
    const w = agua; w.v += ((saliendo ? 1 : 0.35) - w.v) * (1 - Math.exp(-dt / (saliendo ? 0.4 : 20))); U.uAgua.value = w.v; grupo.updateWorldMatrix(true, true);
    [['pieD', 'puntaD'], ['pieI', 'puntaI'], ['manoD', 'dm3D'], ['manoI', 'dm3I']].forEach(([a, b], i) => {
      H[a].getWorldPosition(a1); H[b].getWorldPosition(a2); const alto = a1.y - (i < 2 ? 0.085 : 0.056); if (alto > 0.05) w.pisa[i] = 0; else if (alto < 0.022 && a2.y < 0.045 && !w.pisa[i]) { w.pisa[i] = 1; const dx = a2.x - a1.x, dz = a2.z - a1.z; huellaEn(i < 2 ? 0 : 1, (a1.x + a2.x) / 2, (a1.z + a2.z) / 2, Math.atan2(-dz, dx), i < 2 ? 0.17 : 0.18, i < 2 ? 0.075 : 0.13, 0.5 + 0.5 * w.v, 16 + 40 * w.v); }
    });
    if (saliendo && A.sale_pozo.t > 5.3) { w.sig -= dt; if (w.sig < 0) { w.sig = 0.6; H.pelvis.getWorldPosition(a1); huellaEn(2, a1.x + ruido(X.t * 9, 1) * 0.2, a1.z + ruido(X.t * 9, 2) * 0.25, X.t * 5, 0.36 + 0.14 * ruido(X.t * 7, 3), 0.30, 0.7, 60); } }
    w.quieto = parado && !saliendo ? w.quieto + dt : 0; if (w.quieto < 0.6) w.ch = -1; else { if (w.ch < 0) { H.pelvis.getWorldPosition(a1); w.ch = huellaEn(2, a1.x + Math.cos(X.rot) * 0.12, a1.z + Math.sin(X.rot) * 0.12, X.t * 3, 0.05, 0.05, 0.7, 50); } const q = huellas.datos[w.ch], R = 0.14 + 0.42 * w.v * (1 - Math.exp(-(w.quieto - 0.6) / 3)); q.a = R; q.b = R * 0.82; q.v = 0.7; }
    const M = huellas.geometry.attributes.aMoja; huellas.datos.forEach((q, i) => { q.v = Math.max(0, q.v - dt / q.seca); mI.compose(pI.set(q.x, 0.016, q.z), qa.setFromAxisAngle(UP, q.rot), eI.set(q.v ? q.a : 0, 1, q.v ? q.b : 0)); huellas.setMatrixAt(i, mI); M.setXY(i, Math.min(0.88, q.v * 1.6), q.c); }); huellas.instanceMatrix.needsUpdate = M.needsUpdate = true;
    if (api.alGotear) { w.gota += dt * (saliendo ? 70 : 26 * Math.max(0, w.v - 0.36) + 1.2); while (w.gota > 1) { w.gota--; const n = GOTEA[Math.floor(Math.random() * GOTEA.length)]; H[n].getWorldPosition(a1); if (a1.y > 0.08) api.alGotear(a1.x + (Math.random() - 0.5) * 0.05, a1.y - 0.03, a1.z + (Math.random() - 0.5) * 0.05); } }
  }
  const GOTEA = ['manoD', 'manoI', 'dm3D', 'dm3I', 'di3D', 'da3I', 'anteD', 'anteI', 'cabeza', 'pet4_3', 'pet3_3', 'torax1', 'pelvis', 'tibiaD', 'tibiaI'];
  // mirilla: pega la oreja a la puerta cerrada y tapa el cristal. Desde el otro lado, negro; luego algo resbala, y se ven las venas
  const uM = { uMap: { value: null }, uK: { value: 0 }, uTe: U.uTe, uVoz: { value: 0 }, uLuz: { value: 0 }, uVe: { value: 0 } }; cuerpo.traverse((o) => { if (o.isMesh && /petalo/.test(o.name + o.material.name)) uM.uMap.value = o.material.map; });
  const mirilla = new THREE.Mesh(new THREE.CircleGeometry(0.071, 40), new THREE.ShaderMaterial({ uniforms: uM, vertexShader: 'varying vec2 vP; varying vec3 vV; void main(){ vP = position.xy / 0.071; vec4 w = modelMatrix * vec4( position, 1.0 ); vV = transpose( mat3( modelMatrix ) ) * ( cameraPosition - w.xyz ); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMap; uniform float uK, uTe, uVoz, uLuz, uVe; varying vec2 vP; varying vec3 vV;
 float o1( float a, float b ){ return smoothstep( a, b, uK ); }
 void main(){
  vec2 par = - vV.xy / max( 0.05, vV.z ); float r = length( vP ); float pulso = 0.5 + 0.5 * sin( uTe * 5.3 + 0.8 * sin( uTe * 2.1 ) );
  float va = 0.55 * o1( 1.7, 1.95 ) + 0.22 * o1( 2.9, 3.05 ) + 0.75 * o1( 3.9, 5.6 ) + 0.10 * sin( uTe * 0.9 ) * o1( 2.0, 4.0 ) + 0.012 * sin( uTe * 71.0 ) * ( 0.3 + 6.0 * uVoz );
  vec2 p = vP * ( 0.96 + 0.03 * pulso ) + par * 0.10 + vec2( va, 0.35 * va );
  float pli = sin( p.x * 5.0 + 1.6 * sin( p.y * 2.3 + va ) ); float cresta = smoothstep( 0.55, 1.0, pli );
  vec2 q = vec2( 0.5 + 0.030 * p.x * 4.0, 0.03 + 0.30 + 0.085 * p.y ); q.x = ( 2.0 + clamp( fract( q.x ), 0.04, 0.96 ) ) * 0.25; q.y = q.y * 0.5; vec3 c = texture2D( uMap, q ).rgb; float ve = smoothstep( 0.02, 0.16, dot( c, vec3( 0.333 ) ) );
  float ve0 = o1( 1.6, 2.6 ) * uVe; float vn = abs( sin( p.x * 3.1 + 1.3 * sin( p.y * 3.7 + 1.0 ) + 0.5 * sin( p.y * 9.0 ) ) ), v2 = abs( sin( p.y * 4.3 + 1.7 * sin( p.x * 4.1 ) + 0.4 * sin( p.x * 13.0 ) ) ); float vena = max( 1.0 - smoothstep( 0.0, 0.13, vn ), 0.7 * ( 1.0 - smoothstep( 0.0, 0.09, v2 ) ) ); vec3 piel = c * vec3( 1.0, 0.66, 0.54 ) * ( 0.015 + 0.17 * uLuz ) * ( 0.50 + 0.50 * pli ) * ( 1.0 - 0.72 * vena ) + vec3( 0.16, 0.055, 0.035 ) * ve * ( 1.0 - 0.8 * vena ) * ( 0.05 + 0.10 * pulso ) * o1( 3.2, 4.6 ) * ( 0.4 + 0.6 * smoothstep( -0.2, 0.9, p.x - 0.4 ) );
  float hueco = o1( 4.6, 6.2 ) * smoothstep( 0.62, 0.86, ( vP.x + par.x * 0.3 ) * 0.8 + 0.30 * vP.y + 0.10 * sin( vP.y * 7.0 + uTe * 0.7 ) );      // el borde, que deja una rendija
  piel = mix( piel, vec3( 0.035, 0.060, 0.050 ), hueco ); piel += vec3( 0.30 ) * cresta * uLuz * 0.05 * ve0; piel *= ve0 * ( 1.0 - 0.75 * smoothstep( 0.55, 1.0, r ) );
  float brillo = pow( max( 0.0, 1.0 - length( vP - vec2( -0.35, 0.42 ) + par * 0.2 ) * 2.6 ), 3.0 ) * 0.10 * uLuz;
  gl_FragColor = vec4( piel + brillo, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }` })); mirilla.name = 'eco:mirilla'; mirilla.visible = false; fijo.add(mirilla); const mir = { id: null, t: 0, cierra: {} };
  // hoja de cada puerta estanca: 20,5 cm a un lado del mamparo (arte/barco/casco.py, puerta_estanca)
  const cerrada = (e, l, p) => { const q = e.puertas?.[l]?.[p.id]; return p.tipo === 'estanca' && !(q?.abierta || q?.rota); };
  function mira(e, yo, dt, m) {      // la condición y los tiempos están copiados en mirilla(), de sonido/eco.js: si cambian aquí, avisar a sonido
    const c = e.eco; let p = null; for (const q of m?.puertas || []) if (q.tipo === 'estanca') { const k = c.lugar + q.id; mir.cierra[k] = cerrada(e, c.lugar, q) ? (mir.cierra[k] ?? 0) + dt : 0; }
    if (m && ['sub', 'gemelo'].includes(c.lugar) && (c.estado === 'escucha' || c.estado === 'golpea')) for (const q of m.puertas) if (mir.cierra[c.lugar + q.id] > 1.2 && Math.abs(q.eje === 'x' ? c.z - q.z : c.x - q.x) < 0.6 && Math.abs(q.eje === 'x' ? c.x - q.x : c.z - q.z) < 1.5) p = q;
    if (!p) {      // si se va a medias, la membrana se apaga a negro y luego queda el cristal; si abren la puerta, fuera al momento
      mir.sale = (mir.sale || 0) + dt; if (!mirilla.visible || mir.sale > 0.4 || !mir.cierra[mir.lugar + mir.id]) { mirilla.visible = false; mir.id = null; } else uM.uVe.value = 1 - sua(0, 0.28, mir.sale); return; }
    mir.sale = 0; mir.lugar = c.lugar; if (mir.id !== p.id) { mir.id = p.id; mir.t = 0; uM.uK.value = 0; } mir.t += dt; const ex = p.eje === 'x', sE = Math.sign(ex ? c.x - p.x : c.z - p.z) || 1, sY = Math.sign(ex ? yo.x - p.x : yo.z - p.z); mirilla.visible = sY === -sE; if (!mirilla.visible) return;
    const hoja = 0.205 * (ex ? 1 : c.lugar === 'gemelo' ? 1 : -1) + sY * 0.0195; mirilla.position.set(ex ? p.x + hoja : p.x, 1.56, ex ? p.z : p.z + hoja); mirilla.rotation.set(0, ex ? sY * Math.PI / 2 : sY > 0 ? 0 : Math.PI, 0);
    const d = Math.hypot(yo.x - p.x, yo.z - p.z); uM.uK.value = c.estado === 'golpea' ? Math.max(uM.uK.value, 2.4 + 2.6 * sua(1.9, 2.5, A.golpea.t)) : mir.t * 2.1;      // cabe entero en los 3 s que dura `escucha`
    uM.uVe.value = 1; uM.uVoz.value = X.voz; uM.uLuz.value = yo.linterna ? 1 / (1 + d * d) : 0.05;
  }
  function rompe(dt, cerca) {     // muy de vez en cuando, dos fotogramas con los huesos en otro sitio
    X.sig -= dt; if (X.sig < 0 && X.roto <= 0) { X.sig = 24 + Math.random() * 50; if (!cerca) { X.roto = 0.05; X.rotos = [['cuello2', 34], ['cabeza', 40], ['torax2', 16], ['brazoI', 30]].map(([b, g]) => [b, qa.setFromAxisAngle(V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), g * GR * (Math.random() < 0.5 ? -1 : 1)).clone()]); } }
    if (X.roto > 0) { X.roto -= dt; for (const [b, q] of X.rotos) H[b].quaternion.multiply(q); }
  }

  function aparta(e, m, c, v) {
    const a0 = Math.hypot(c.x - v.x, c.z - v.z) > 0.15 ? Math.atan2(c.z - v.z, c.x - v.x) : c.rot + Math.PI, abre = (p) => (cerrada(e, c.lugar, p) ? 0 : 1); let mejor = null, nota = -9;
    for (let k = 0; k < 11; k++) { const g = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, dx = Math.cos(a0 + g), dz = Math.sin(a0 + g); let d = LEJOS; for (const l of [-0.3, 0, 0.3]) d = Math.min(d, rayo(m, v.x - dz * l, v.z + dx * l, dx, dz, abre, 0.3, LEJOS + 0.6) - 0.5); const n = d - 0.14 * Math.abs(g); if (n > nota) { nota = n; mejor = { x: v.x + dx * d, z: v.z + dz * d, d }; } }
    return mejor.d > Math.hypot(c.x - v.x, c.z - v.z) ? mejor : { x: c.x, z: c.z, d: 0 };
  }
  const PESOS = { escucha: 1, acecha: 0.75, ronda: 0.3, caza: 0.3, golpea: 0.35, huye: 0.2 };
  function pintar(e, yo, dt) {
    const c = e.eco; if (!c || !c.lugar || (c.lugar === 'fuera' ? yo.lugar !== 'sub' : c.lugar !== yo.lugar)) { grupo.visible = false; X.nuevo = true; X.lugar = c?.lugar; return; }
    dt = Math.min(0.1, Math.max(0.0001, dt)); X.t += dt; U.uTe.value = X.t; U.uAire.value = 0.5 + 0.5 * Math.sin(X.t * 1.5 + 0.8 * Math.sin(X.t * 0.6)); const entra = X.lugar === 'fuera' && c.lugar === 'sub'; if (X.lugar !== c.lugar) { X.nuevo = true; X.lugar = c.lugar; }
    if (X.est !== c.estado) { X.antes = X.est; X.est = c.estado; X.tEst = 0; if (c.estado === 'coge') uno('agarra'); if (c.estado === 'escucha') uno('parar'); if (c.estado === 'acecha') X.gatas = ((e.sem || 1) * 7 + Math.floor((e.t || 0) * 3)) % 10 < 7; } X.tEst += dt;
    if (c.lugar === 'fuera') return fuera(e, yo, dt);
    const m = mapa(c.lugar); fijo.visible = true; U.uBorde.value = 0; cuerpo.rotation.set(0, 0, 0); cuerpo.position.set(0, 0, 0);
    // último ruido que le interesa
    for (const s of e.sucesos || []) if (s.n > X.n) { X.n = s.n; if ((s.tipo === 'rozado' || s.tipo === 'roce') && s.i != null) { X.roce = s.i; X.tRoce = X.t; } if (s.lugar === c.lugar && ['ruido', 'puerta', 'golpepuerta', 'toc'].includes(s.tipo) && s.de !== 'eco' && s.x != null) { X.mira.set(s.x, 1.35, s.z); X.hayMira = true; X.tMira = X.t; } }
    if (c.estado === 'aturdido' && X.tEst < 0.02 && ['arrastra', 'coge'].includes(X.antes)) { const s = (e.sucesos || []).findLast((q) => q.tipo === 'suelta' && q.fuerte && (e.t ?? 0) - q.t < 1.6); X.tiro = s ? s.i : null; if (s) { X.roto = 0.14; X.rotos = [['cuello2', 38], ['cabeza', 46], ['torax2', 24]].map(([b, g]) => [b, qa.setFromAxisAngle(V(0.2, 1, 0.5).normalize(), g * GR * (s.n % 2 ? 1 : -1)).clone()]); } }
    if (c.estado !== 'aturdido') X.tiro = null; const busca = X.tiro != null && X.tEst > 1.05; if (X.roce != null && c.estado !== 'escucha' && X.t - X.tRoce > 0.3) X.roce = null; if (busca || X.roce != null) { const q = busca ? X.tiro : X.roce, j = q === (yo.i ?? 0) ? yo : e.jugadores?.[q]; if (j?.lugar === c.lugar) { X.mira.set(j.x, 1.55, j.z); X.hayMira = true; X.tMira = X.t; } }
    let voz = 0; for (const j of e.jugadores || []) if (j.lugar === c.lugar && j.voz > 0.02) { const d = Math.hypot(j.x - c.x, j.z - c.z), v = j.voz / (1 + d / 7); if (v > voz) { voz = v; if (v > 0.08) { X.mira.set(j.x, 1.5, j.z); X.hayMira = true; X.tMira = X.t; } } } X.voz += (Math.min(1, voz * 1.4) - X.voz) * (1 - Math.exp(-dt * (voz > X.voz ? 30 : 5)));
    if (c.estado === 'coge' && c.presa != null && e.jugadores[c.presa]) { const j = e.jugadores[c.presa]; X.mira.set(j.x, 1.55, j.z); X.hayMira = true; }
    // sitio: muelle hacia lo que dicen las reglas; al salir del pozo manda la animación y luego alcanza
    const P = m?.entradas?.find((q) => q.tipo === 'pozo'); if (entra && P && c.estado === 'ronda') { X.pozo = A.sale_pozo.T / 1.2; uno('sale_pozo'); X.rot = c.x >= P.x ? 0 : Math.PI;      // solo a proa o a popa: a los lados están las hojas de la tapa
       X.pos.set(P.x, 0, P.z); X.nuevo = false; X.vel = 0; for (const k in A) A[k].w = 0; if (A.sale_pozo) A.sale_pozo.w = 1; }
    let tx = c.x, tz = c.z, trot = c.rot; if (c.estado === 'golpea' && m) { const p = m.puertas.reduce((a, q) => { const d = Math.hypot(q.x - c.x, q.z - c.z); return d < a[1] ? [q, d] : a; }, [null, 2])[0]; if (p) { trot = p.eje === 'x' ? (p.x > c.x ? 0 : Math.PI) : (p.z > c.z ? Math.PI / 2 : -Math.PI / 2); if (p.eje === 'x') { tx = p.x - Math.cos(trot) * 0.70; tz = p.z; } else { tz = p.z - Math.sin(trot) * 0.70; tx = p.x; } } }
    if (c.estado === 'escucha' && m) for (const p of m.puertas) if (cerrada(e, c.lugar, p)) { const ex = p.eje === 'x', d = ex ? p.x - c.x : p.z - c.z, al = Math.abs(ex ? p.z - c.z : p.x - c.x); if (al < 0.5 && Math.abs(d) < 1.3 && (ex ? Math.cos(c.rot) : Math.sin(c.rot)) * Math.sign(d) > 0.5) { if (ex) { tx = p.x - Math.sign(d) * 1.0; tz = p.z; } else { tz = p.z - Math.sign(d) * 1.0; tx = p.x; } } }
    // roce: las reglas lo tienen encima; en el dibujo rebota hasta donde se le ve la cabeza entera, por el lado con más sitio y sin tocar pared
    if (X.roce == null || c.estado !== 'escucha') X.sitio = null; else { const v = X.roce === (yo.i ?? 0) ? yo : e.jugadores?.[X.roce]; if (v && v.lugar === c.lugar) { if (!X.sitio && m) X.sitio = aparta(e, m, c, v); if (X.sitio) { tx = X.sitio.x; tz = X.sitio.z; trot = Math.atan2(v.z - X.pos.z, v.x - X.pos.x); } } }
    const primero = X.nuevo; if (X.nuevo) { X.manoL = null; X.pos.set(tx, 0, tz); X.rot = trot; X.vel = 0; X.vr = 0; X.nuevo = false; X.yaw = X.pit = X.vy = X.vp = 0; for (const l in FR) { FR[l].w = 0; FR[l].pl = null; } }
    const ax = X.pos.x, az = X.pos.z; let av = 0;
    if (X.pozo > 0) { X.pozo -= dt; if (A.sale_pozo) A.sale_pozo.t += dt * 0.2; if (X.pozo <= 0) { X.pos.x += Math.cos(X.rot) * 1.84; X.pos.z += Math.sin(X.rot) * 1.84; X.salto = 1; X.prisa = 6; X.humedo = 14; } }
    else { const dx = tx - X.pos.x, dz = tz - X.pos.z, d = Math.hypot(dx, dz); if (X.prisa > 0) { X.prisa -= dt; if (d < 0.4) X.prisa = 0; } const tras = X.prisa > 0;      // viene del pozo con retraso: alcanza su sitio a cuatro patas
      if (d > (tras ? 12 : 4)) X.pos.set(tx, 0, tz); else { const paso = Math.min(d, d * (1 - Math.exp(-dt * 9)), (tras ? 3 : 4.2) * dt); if (d > 1e-5) { X.pos.x += dx / d * paso; X.pos.z += dz / d * paso; } } av = (X.pos.x - ax) * Math.cos(X.rot) + (X.pos.z - az) * Math.sin(X.rot); if (Math.abs(av) > 1) av = 0;
      const dr = red(trot - X.rot), kr = c.estado === 'caza' ? 90 : 34; X.vr += (dr * kr - X.vr * 2 * Math.sqrt(kr) * 0.95) * dt; X.rot = red(X.rot + X.vr * dt); }
    const total = Math.hypot(X.pos.x - ax, X.pos.z - az); X.vel += (total / dt - X.vel) * (1 - Math.exp(-dt * 8)); X.lad += (lim(X.vr * 0.05 * X.vel, -0.2, 0.2) - X.lad) * (1 - Math.exp(-dt * 6)); grupo.visible = true; grupo.position.copy(X.pos); grupo.rotation.set(0, -X.rot, 0);
    // qué clip toca
    const sala = m?.salas.find((s) => X.pos.x >= s.x0 - 0.1 && X.pos.x <= s.x1 + 0.1 && X.pos.z >= s.z0 - 0.1 && X.pos.z <= s.z1 + 0.1); let bajo = sala ? sala.alto < 1.2 : false, dp = 9, conducto = false;
    for (const p of m?.puertas || []) { const d = Math.abs(p.eje === 'x' ? X.pos.x - p.x : X.pos.z - p.z) + 1.5 * Math.max(0, Math.abs(p.eje === 'x' ? X.pos.z - p.z : X.pos.x - p.x) - p.ancho * 0.4); if (d < dp) { dp = d; conducto = p.tipo === 'conducto'; } } if (conducto && dp < 0.9) bajo = true;
    const w = {}, anda = sua(0.06, 0.30, X.vel), techo = sala && sala.alto < 2.2, agacha = techo ? 1 : 1 - sua(0.55, 1.25, dp); let viva = 7, abre = c.abierto || 0;
    const quieto = (k) => { w[techo ? 'escucha' : k] = 1 - anda; };      // con vigas bajas no se yergue nunca
    if (X.pozo > 0) { w.sale_pozo = 1; abre = Math.max(abre, sua(1.4, 0.9, X.pozo) * 0.4); }
    else if (bajo) { w.reptar = 1; }
    else if (X.prisa > 0) { w.gatas = 1; }
    else switch (c.estado) {
      case 'escucha': if (X.tEst < 0.85 && X.antes === 'ronda' && !techo) w.parar = 1; else w.escucha = 1; viva = X.tEst < 0.3 ? 12 : 6; break;
      case 'acecha': if (X.gatas) w.gatas = 1; else { w.andar = anda * (1 - agacha); w.puerta = anda * agacha; quieto('quieto'); } viva = 4.5; break;
      case 'caza': case 'huye': w.correr = Math.max(0.0, anda); w.gatas = 1 - anda; viva = 9; break;
      case 'golpea': w.golpea = 1; break; case 'coge': w.agarra = 1; viva = 16; abre = Math.max(abre, sua(0.25, 0.5, X.tEst)); break;
      case 'arrastra': w.arrastra = 1; break; case 'aturdido': if (busca) { w.escucha = 1; viva = 5; abre = sua(1.15, 1.8, X.tEst); } else { w.aturdido = 1; viva = 14; abre = 0.45 + 0.3 * ruido(X.t * 7, 3); } break;   // le han tirado algo: se recompone, busca quién ha sido y se abre hacia él
      default: w.andar = anda * (1 - agacha); w.puerta = anda * agacha; quieto('quieto');
    }
    X.humedo = Math.max(0, (X.humedo || 0) - dt); if (X.humedo > 0 && P && c.estado === 'ronda' && X.pozo <= 0 && Math.hypot(X.pos.x - P.x, X.pos.z - P.z) < 1.75) { for (const k in w) delete w[k]; w.gatas = 1; }      // no se yergue hasta salir de entre los postes del pozo
    if (X.salto) { X.salto = 0; for (const k in A) A[k].w = 0; A.gatas.w = 1; X.fase = 0; }
    if (primero) mezclar(w, 1, 0); else mezclar(w, dt, av, viva); X.alto = sala?.alto || 2.3;
    if (X.lad) { qc.setFromAxisAngle(a4.set(1, 0, 0), X.lad); H.pelvis.quaternion.premultiply(qc); }
    const cam = Math.hypot(yo.x - c.x, yo.z - c.z); rompe(dt, cam < 2.2 || !['ronda', 'escucha'].includes(c.estado));
    const fresco = X.hayMira ? Math.exp(-Math.max(0, X.t - (X.tMira || 0) - 4) / 5) : 0; if (X.hayMira) mirarA(X.mira, (busca ? 1 : PESOS[c.estado] ?? 0.0) * (c.estado === 'coge' ? 0 : 1) * fresco, dt, c.estado === 'escucha' ? 130 : 45, c.estado === 'caza' ? 0.3 : 1.5); else mirarA(X.mira.set(X.pos.x + Math.cos(X.rot + 0.35 * Math.sin(X.t * 0.31)) * 3, 1.4, X.pos.z + Math.sin(X.rot + 0.35 * Math.sin(X.t * 0.31)) * 3), c.estado === 'escucha' ? 0.9 : 0, dt, 45); ponerMira();
    paredes(m, dt, !bajo && !(X.sitio && sala && Math.min(sala.x1 - sala.x0, sala.z1 - sala.z0) < 1.6) && X.pozo <= 0 && dp > 0.9 && (['ronda', 'escucha'].includes(c.estado) || (c.estado === 'acecha' && !X.gatas))); manotazos(m, dt, !bajo && (c.estado === 'caza' || c.estado === 'huye') && X.vel > 1.6); petalos(abre, X.voz, dt); pisadas(X.pozo <= 0); ancla(); mojar(dt, X.pozo > 0, X.vel < 0.08); mira(e, yo, dt, m);
  }
  // por el casco: se le ve desde la cúpula. La cúpula la pinta vista/mar.js con lucir()
  function fuera(e, yo, dt) {
    const c = e.eco, u = c.u ?? 0; if (c.estado === 'nadie' || u > 0.88 || e.fase === 'subida' || e.fase === 'parada') { grupo.visible = false; X.nuevo = true; return; }
    const x = 1 + u * 27, lado = Math.sin((e.sem || 1) * 3.7 + Math.floor((e.t || 0) / 47)) > 0 ? 1 : -1; if (X.nuevo || X.lado !== lado || Math.abs(x - X.pos.x) > 6) { X.pos.set(x, 1.0, 0); X.nuevo = false; X.lado = lado; X.sen = 1; } const v = lim((x - X.pos.x) * 1.5, -1.6, 1.6); X.pos.x += v * dt; if (Math.abs(v) > 0.05) X.sen = Math.sign(v);
    grupo.visible = true; const giro = X.sen > 0 ? 1 : -1; grupo.position.set(X.pos.x - giro * 1.1, 1.15, lado * 3.62); // arriba (+y) = avance; delante (+x) = hacia el casco
    a1.set(0, 0, -lado); a2.set(giro, 0, 0); a3.crossVectors(a1, a2); grupo.quaternion.setFromRotationMatrix(m4.makeBasis(a1, a2, a3)); cuerpo.position.set(-0.46, 0, 0); U.uBorde.value = 0.05; mezclar({ trepa: 1 }, dt, Math.abs(v) * dt, 6); X.yaw *= 0.9; X.pit *= 0.9; X.voz *= 0.9; petalos(Math.max(0, 0.7 * Math.sin(X.t * 0.4) - 0.3), 0.1, dt); pisadas(false); fijo.visible = false;
  }

  // pose exacta de un clip o de un estado, para el cine y las pruebas
  let tAntes = 0;
  function lucir(estado, t, o = {}) {
    const k = A[estado] ? estado : ALIAS[estado] || 'quieto', c = A[k]; grupo.visible = true; X.nuevo = true; cuerpo.position.set(0, 0, 0); cuerpo.rotation.set(0, 0, 0); const dt = lim(Math.abs(t - tAntes), 0.001, 0.05); tAntes = t; X.t = t; U.uTe.value = t; U.uAire.value = 0.5 + 0.5 * Math.sin(t * 1.5 + 0.8 * Math.sin(t * 0.6)); if (!c) return;
    for (const q in A) { A[q].w = q === k ? 1 : 0; A[q].a.setEffectiveWeight(A[q].w); } c.t = c.ciclo ? ((t % c.T) + c.T) % c.T : lim(t, 0, c.T); c.a.time = Math.min(c.t, c.T - 1e-4); mz.update(0);
    const f = c.t / c.T, ab = o.abierto ?? ({ escucha: 1, parar: sua(0.5, 1, f), agarra: sua(0.17, 0.36, f), aturdido: 0.5 + 0.3 * ruido(t * 7, 3), cupula: sua(0.57, 0.64, f) * (1 - sua(0.8, 0.93, f)), sale_pozo: sua(0.78, 0.88, f) * (1 - 0.7 * sua(0.9, 1, f)), golpea: 0.35 * sua(0.62, 0.7, f) * (1 - sua(0.86, 0.94, f)), nada: 0.12 }[k] ?? 0);
    if (o.mira) { mirarA(o.mira, o.peso ?? 1, o.ya ? 0.05 : dt, 90); if (o.ya) for (let i = 0; i < 60; i++) { X.vy *= 0.8; X.vp *= 0.8; mirarA(o.mira, o.peso ?? 1, 0.03, 90); } ponerMira(); } petalos(ab, o.voz ?? 0.12, o.ya ? 1 : dt); pisadas(!['cupula', 'trepa', 'nada', 'sale_pozo'].includes(k)); fijo.visible = false;
  }
  grupo.visible = false; return Object.assign(api, { pintar, lucir });
}
