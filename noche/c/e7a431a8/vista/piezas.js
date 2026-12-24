// Lo que se mueve: puertas con peso y rebote, tapa del pozo, y las partes mueve:<qué> de cada cosa según el estado. Todo arranca y frena.
import * as THREE from 'three';
import { montarTapones, tapado } from './cede.js';
import { montarNervios } from './nervio.js';

const lim = (x, a, b) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2;
// muelle con masa: x hacia meta
const muelle = (s, meta, k, c, dt) => { const n = Math.max(1, Math.ceil(dt / 0.016)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((meta - s.x) * k - s.v * c) * h; s.x += s.v * h; } return s.x; };

export class Piezas {
  montar(L) {
    L.puertas = new Map(); L.moviles = []; L.armarios = []; llaves(L); montarTapones(L); montarNervios(L);
    for (const [n, o] of L.piezas) {
      const [tipo, id] = n.split(':'), cosa = L.mapa.cosas.find((c) => c.id === id);
      if (tipo === 'escondite') { const x = o.userData || {}, z = x.abre_z != null; if (z || x.abre != null) L.armarios.push({ o, id, max: +(z ? x.abre_z : x.abre), eje: EJES[z ? 'z' : 'y'], q0: o.quaternion.clone(), s: { x: 0, v: 0 }, t: 0, quien: null }); }
      if (tipo === 'puerta') { const p = L.mapa.puertas.find((q) => q.id === id), x = o.userData || {}; const ab = +(x.abre ?? haciaDonde(L.mapa, p, x.bisagra) * 1.72); L.puertas.set(id, { o, p, q0: o.quaternion.clone(), max: Math.abs(ab) || 1.72, sg: Math.sign(ab) || 1, eje: ejeDe(x.eje, 'y'), a: null, v: 0, vol: 0, volv: 0, tiembla: 0, volantes: [], cierres: [] }); }
      o.traverse((h) => { const q = (h.userData?.name || h.name || '').split(':'); if (q[0] !== 'mueve') return; h.name = q.join(':'); const que = q.slice(1).join(':'), m = { o: h, que, cosa, id, tipo: cosa?.tipo || tipo, q0: h.quaternion.clone(), p0: h.position.clone(), x: h.userData || {}, s: { x: 0, v: 0 }, g: 0, w: 0 }; if (tipo === 'puerta') { const P = L.puertas.get(id); (/volante|rueda/.test(que) ? P.volantes : P.cierres).push(m); } else L.moviles.push(m); });
    }
    // partes móviles sueltas, sin cosa encima (motor, ventiladores, péndulos)
    L.grupo.traverse((h) => { const q = (h.userData?.name || h.name || '').split(':'); if (q[0] === 'mueve' && !L.moviles.some((m) => m.o === h) && ![...L.puertas.values()].some((P) => P.volantes.concat(P.cierres).some((m) => m.o === h))) L.moviles.push({ o: h, que: q.slice(1).join(':'), cosa: null, id: null, tipo: '', q0: h.quaternion.clone(), p0: h.position.clone(), x: h.userData || {}, s: { x: 0, v: 0 }, g: 0, w: 0 }); });
  }
  apertura(L, p, estado) { if (tapado(L, p.id)) return 0; const P = L?.puertas.get(p.id); if (!P || P.a === null) return p.tipo === 'estanca' ? (estado?.[p.id]?.abierta ?? p.abierta ? 1 : 0) : 1; return Math.max(0, P.a) / P.max; }
  tapa(L) { return L?.tapa ? 1 - L.tapa.x * 0.985 : 1; }
  sacude(L, id, f = 1) { const P = L?.puertas.get(id); if (P) { P.tiembla = Math.max(P.tiembla, f); if (P.a < 0.05) P.v += 0.5 * f; } }
  impulso(L, id, fuerte) { const P = L?.puertas.get(id); if (P) P.fuerte = fuerte ? 1 : 0; }
  pintar(L, e, yo, dt, t) {
    const pt = e.puertas?.[L.id] || {}, s = e.sub || {}, en = s.energia || {}, corriente = (e.luces?.sub ?? 1) > 0.02 ? 1 : 0;
    if (yo && L.id === yo.lugar) yo.mango = null;
    for (const [id, P] of L.puertas) {
      const mia = yo?.lugar === L.id && yo.empuja?.id === id ? yo.empuja : null, E = pt[id] || {}, ab = E.abierta ?? P.p?.abierta ?? true, rota = !!E.rota, meta = rota ? P.max * 0.62 : ab ? P.max : 0; if (P.a === null) P.a = meta; const f = P.fuerte;
      const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { const d = meta - P.a, falta = Math.abs(d) > 0.02, em = lim(d * 9, -1, 1) * (f ? 26 : 6.2), roce = f ? 1.6 : 2.9; if (falta || Math.abs(P.v) > 0.02) { P.v += (em - P.v * roce) * h; P.a += P.v * h; } else { P.v = 0; P.a = meta; }
        if (P.a < 0) { P.a = 0; P.v = Math.abs(P.v) > 0.5 ? -P.v * 0.16 : 0; } if (P.a > P.max) { P.a = P.max; P.v = Math.abs(P.v) > 0.4 ? -P.v * 0.28 : 0; } }
      if (Math.abs(P.a - meta) < 0.01) P.fuerte = 0; P.tiembla = Math.max(0, P.tiembla - dt * 2.6); const g = Math.max(E.golpe || 0, 0) * 0.012, tb = P.tiembla * 0.035 * Math.sin(t * 70) + g * Math.sin(t * 43);
      P.o.quaternion.copy(P.q0).multiply(Q.setFromAxisAngle(P.eje, (P.a + Math.abs(tb)) * P.sg)); if (rota) P.o.quaternion.multiply(Q.setFromAxisAngle(EX, 0.05));
      P.vol += ((ab ? 5.2 : mia ? 2.4 * mia.k : 0) - P.vol) * Math.min(1, dt * 4.5); for (const m of P.volantes) gira(m, 'x', P.vol + tb * 3); for (const m of P.cierres) gira(m, 'x', (ab ? 0.9 : 0) * Math.min(1, P.vol / 5));
      if (mia) yo.mango = llanta(P, yo);
    }
    L.tapa ||= { x: s.tapa ? 1 : 0, v: 0 }; if (L.id === 'sub') { const T = L.tapa, meta = s.tapa ? 1 : 0, n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { T.v += ((meta ? 2.4 * (0.35 + T.x) : -1.5) - T.v * 0.9) * h; T.x += T.v * h; if (T.x > 1) { T.x = 1; T.v = T.v > 0.25 ? -T.v * 0.18 : 0; } if (T.x < 0) { T.x = 0; T.v = 0; } } }
    // escondites: la hoja se abre y se cierra sola cuando alguien entra o sale
    for (const E of L.armarios) { E.arca ??= L.mapa.escondites?.find((q) => q.id === E.id)?.tipo === 'arcon';   // el arcón se queda con una rendija mientras hay alguien dentro
      const quien = (e.jugadores || []).filter((j) => j.lugar === L.id && j.estado === 'escondido' && j.escondite === E.id).map((j) => j.id ?? j.nombre).join(); if (quien !== E.quien) { if (E.quien !== null) E.t = 0.55; E.quien = quien; }
      E.t = Math.max(0, E.t - dt); E.o.quaternion.copy(E.q0).multiply(Q.setFromAxisAngle(E.eje, E.max * lim(muelle(E.s, E.t > 0 ? 0.6 : E.arca && quien ? 0.2 : 0, 70, 13, dt), 0, 1)));
    }
    for (const m of L.moviles) {
      const q = m.que, mi = m.tipo; let k;
      if (q === 'sombra') { // algo grande cruza por la cubierta y tapa las rendijas: solo mientras el Eco anda fuera
        const fuera = e.eco && (e.eco.lugar === 'fuera' || !e.eco.lugar), c = (t % 19) / 7; m.o.visible = !!fuera && c < 1; m.o.position.copy(m.p0); m.o.position.x += -9 + 18 * c + 0.25 * Math.sin(t * 2.1); m.o.position.z += 1.6 * Math.sin(Math.floor(t / 19) * 2.4) + 0.2 * Math.sin(t * 1.3); continue; }
      if (mi === 'caja' || m.id === 'caja') { const E = pt[m.id] || {}, g = E.abierta ? 0 : (E.golpe || 0); if (q === 'hoja') gira(m, 'y', +(m.x.abre ?? 1.9) * lim(muelle(m.s, E.abierta ? 1 : 0, 9, 4.2, dt), 0, 1.02) + 0.02 * g * Math.max(0, Math.sin(t * 21)) * ((e.jugadores || []).some((j) => j.usando === m.id) ? 1 : 0)); continue; }   // la caja fuerte: pesa, y cede un pelo mientras la fuerzan
      if (mi === 'camara') { if (q === 'hoja') { const E = pt[m.id] || {}, ab = E.abierta ? 1 : 0; m.at ??= ab ? 9 : 0; if (m.s.x === 0 && m.s.v === 0 && m.at > 5) m.s.x = ab; m.at = ab ? m.at + dt : 0; gira(m, 'y', +(m.x.abre ?? -1.75) * lim(muelle(m.s, m.at > 0.7 ? 1 : 0, 1.5, 2.1, dt), 0, 1.02)); } else if (/volante|rueda/.test(q)) gira(m, 'x', 5 * muelle(m.s, pt[m.id]?.abierta ? 1 : 0, 9, 5, dt)); continue; }   // la cámara: primero ceden los cerrojos, luego una tonelada que gira despacio
      if (mi === 'cerradura') { if (q === 'llave') { const E = pt[m.id] || {}, girada = pt.camara?.abierta ? 1 : lim(((E.hasta || 0) - (e.t || 0)) / 0.12, 0, 1); m.ll ??= metida(m.o); m.ll.visible = !!E.puesta; gira(m, 'x', +(m.x.abre ?? 1.57) * lim(muelle(m.s, girada, girada > 0 ? 130 : 420, 17, dt), -0.05, 1.08)); } continue; }   // la llave se queda puesta; girada aguanta un rato y vuelve de un salto
      if (/membrana/.test(q)) { const r = Math.pow(0.5 + 0.5 * Math.sin(t * 1.15), 1.6) + 0.12 * Math.sin(t * 7.3) * Math.sin(t * 0.9); m.o.scale.set(1 + 0.10 * r, 1 + 0.018 * r, 1 + 0.018 * r); continue; }   // respira
      if (mi === 'energia' && /^palanca-/.test(q)) { cuchilla(m, q.slice(8), en, yo, dt); continue; }   // antes que nada: «palanca-motor» también lleva «motor» en el nombre, y giraba como el cigüeñal
      if (/^palanca/.test(q) && PULSO[mi]) { palanca(m, PULSO[mi](e, s) ? 1 : 0, mi === 'tapa', e, yo, dt); continue; }
      if (/tapa|hoja/.test(q)) { const max = +(m.x.abre ?? 1.75), abierta = 1 - L.tapa.x; gira(m, 'z', max * abierta); continue; }
      if (mi === 'timon' || /^timon|rueda-timon/.test(q)) { gira(m, 'x', muelle(m.s, (s.timon || 0) * 2.4, 60, 9, dt)); continue; }
      if (mi === 'profundidad' && /palanca|volante|planos|rueda/.test(q)) { gira(m, /palanca/.test(q) ? 'z' : 'x', muelle(m.s, (s.planos || 0) * (/palanca/.test(q) ? 0.5 : 2), 60, 9, dt)); continue; }
      if (/aguja/.test(q)) { k = aguja(q, m, e, s, t, corriente); gira(m, 'x', -2.2 + 4.4 * muelle(m.s, lim(k, 0, 1.05), 90, 7, dt)); continue; }
      if (q === 'volante-escucha') { gira(m, 'x', muelle(m.s, yo?.puesto?.tipo === 'escucha' ? (yo.auriculares || 0) * 2 : m.s.x, 60, 12, dt)); continue; }   // el dial va con los cascos: quieto si no se giran
      if (/bobina|carrete/.test(q)) { m.w += (((en.escucha ?? 1) > 0.05 && corriente ? 1.7 : 0) - m.w) * Math.min(1, dt * 1.4); m.g += m.w * dt * (/2|b$|der/.test(q) ? 1.13 : 1); gira(m, 'y', m.g % TAU); continue; }
      if (/plato|disco/.test(q)) { m.w += ((suena(m, pt, s) ? 3.49 : 0) - m.w) * Math.min(1, dt * 1.2); m.g += m.w * dt; gira(m, 'y', -m.g % TAU); continue; }
      if (/brazo/.test(q)) { gira(m, 'y', muelle(m.s, suena(m, pt, s) ? +(m.x.abre ?? 0.42) + 0.004 * Math.sin(t * 3.5) : 0, 30, 9, dt)); continue; }
      if (/piston|biela|valvula/.test(q)) { m.g += dt * (1.2 + 7 * (en.motor || 0)) * ((en.motor || 0) > 0 ? 1 : 0); m.o.position.copy(m.p0); m.o.position.y += +(m.x.carrera ?? 0.05) * Math.sin(m.g + m.p0.x * 5); continue; }
      if (/^(eje|volante-motor|helice|ciguenal|polea-motor|motor)/.test(q)) { m.w += ((en.motor || 0) * 6 - m.w) * Math.min(1, dt * 0.7); m.g += m.w * dt; gira(m, 'x', m.g % TAU); continue; }
      if (/ventilador|aspas/.test(q)) { m.w += (corriente * 9 - m.w) * Math.min(1, dt * 0.6); m.g += m.w * dt; gira(m, 'x', m.g % TAU); continue; }
      if (mi === 'bomba' && q === 'volante-bomba') { aMano(m, en, e, yo, dt); continue; }
      if (mi === 'bomba') { m.w += (((en.bomba || 0) > 0.05 ? 7 : 0) - m.w) * Math.min(1, dt); m.g += m.w * dt; gira(m, 'x', m.g % TAU); continue; }
      if (/cadena|colgante|pendulo|lampara|cuelga/.test(q)) { gira(m, 'z', 0.03 * Math.sin(t * 1.3 + m.p0.x) + (s.desvio || 0) * 0.08); gira2(m, 'x', 0.02 * Math.sin(t * 1.1 + m.p0.z)); continue; }
      if (/palanca|interruptor|volante|boton|manivela/.test(q)) { const usa = m.id && (e.jugadores || []).some((j) => j.usando === m.id), hecho = mi === 'lastre' ? (e.sucesos || []).some((x) => x.tipo === 'lastre') : mi === 'tocadiscos' ? s.tocadiscos : mi === 'tapa' ? s.tapa : false; if (/volante|manivela/.test(q)) { m.w += ((usa ? 3.2 : 0) - m.w) * Math.min(1, dt * 5); m.g += m.w * dt; gira(m, 'x', m.g); } else gira(m, 'z', muelle(m.s, usa || hecho ? -(+(m.x.abre ?? 0.8)) : 0, 120, 12, dt)); }
    }
  }
}
const c0 = (B, k) => (B.min[k] + B.max[k]) / 2;
// Las palancas que se mantienen (tapa, lastre, la del gemelo): van con tu pulso, de donde están a donde quedan, y la mano en el puño. Si tira otro, se le ve forcejear con ella
const PULSO = { tapa: (e, s) => !s.tapa, lastre: (e) => e.r?.lastre, palanca: (e) => e.r?.pal };
function palanca(m, hecha, vuelve, e, yo, dt) {
  const mia = yo && yo.esfuerzo > 0 && yo.apunta?.id === m.id, otro = !mia && (e.jugadores || []).some((j) => j.usando === m.id), h = mia ? yo.esfuerzo : otro ? 0.4 + 0.25 * Math.sin((e.t || 0) * 5) : 0, x = hecha ? (vuelve ? 1 - h : 1) : h;
  if (!m.ya) { m.ya = true; m.s.x = x; } gira(m, 'z', (vuelve ? 1 : -1) * +(m.x.abre ?? 0.8) * muelle(m.s, x, 220, 24, dt)); if (!mia) return;
  m.o.updateWorldMatrix(true, true); if (!m.puno) { const B = new THREE.Box3(), I = m.o.matrixWorld.clone().invert(); m.o.traverse((o) => { if (!o.isMesh) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); B.union(o.geometry.boundingBox.clone().applyMatrix4(o === m.o ? new THREE.Matrix4() : I.clone().multiply(o.matrixWorld))); });
    const t = B.getSize(new THREE.Vector3()), c = B.getCenter(new THREE.Vector3()), k = t.x > t.y && t.x > t.z ? 'x' : t.y > t.z ? 'y' : 'z'; m.puno = c; m.puno[k] += (Math.abs(B.max[k]) > Math.abs(B.min[k]) ? 0.42 : -0.42) * t[k];
    if (k === m.x.eje) { const l = ['x', 'y', 'z'].filter((q) => q !== k).sort((p, q) => Math.max(B.max[q], -B.min[q]) - Math.max(B.max[p], -B.min[p]))[0]; m.puno[l] = (B.max[l] > -B.min[l] ? B.max[l] : B.min[l]) * 0.94; m.puno[k] = c0(B, k) - 0.24 * t[k]; } }   // la barra del lastre: se agarra por la barra, no por la bisagra
  const p = m.o.localToWorld(V.copy(m.puno)); yo.mango = { x: p.x, y: p.y, z: p.z };
}
// por dónde se agarra el volante de la puerta que se está moviendo: el de este lado, y la mano lo acompaña un cuarto de vuelta
const C = new THREE.Vector3(); function llanta(P, yo) {
  let m = null, d = 9; for (const o of P.volantes) { o.o.getWorldPosition(C); const l = Math.hypot(C.x - yo.x, C.z - yo.z); if (l < d) { d = l; m = o; } } if (!m) return null;
  if (!m.r) { m.o.traverse((h) => { if (h.isMesh) { h.geometry.boundingBox || h.geometry.computeBoundingBox(); const b = h.geometry.boundingBox; m.r = Math.max(m.r || 0, b.max.y); } }); m.r = lim((m.r || 0.15) * 0.92, 0.08, 0.24); }
  const a = 2.5 + 1.3 * lim(P.vol / 2.4, 0, 1); C.set(0, Math.cos(a) * m.r, Math.sin(a) * m.r).applyQuaternion(m.q0).add(m.o.position); m.o.parent.updateWorldMatrix(true, false); m.o.parent.localToWorld(C); return { x: C.x, y: C.y, z: C.z, puerta: true };
}
// Las palancas del cuadro de energía: caídas hacia ti, sin dar; subidas y metidas entre sus contactos, dadas (la del motor, con una muesca en medio). La que tienes en la mano va con tu pulso,
// y deja en yo.mango dónde está su puño para que la mano vaya con ella. Encima, un piloto que se enciende al dar
const PASO = { motor: 2 }, DADO = { motor: 0xff5a2a }, V = new THREE.Vector3(); let bola = null;
function cuchilla(m, k, en, yo, dt) {
  const pu = yo?.puesto?.tipo === 'energia' ? yo.puesto : null, v = pu?.energia?.[k] ?? en[k] ?? 0, u = lim(v / (PASO[k] || 1), 0, 1);
  if (!m.pil) { bola ||= new THREE.CapsuleGeometry(0.0165, 0.045, 6, 14); m.pil = new THREE.Mesh(bola, new THREE.MeshBasicMaterial({ color: 0x120c08 })); m.o.quaternion.copy(m.q0); m.o.updateMatrix(); m.pil.position.set(0.028, 0.366, 0).applyMatrix4(m.o.matrix); m.pil.quaternion.copy(m.q0); m.pil.scale.set(0.7, 1, 1); m.o.parent.add(m.pil); m.s.x = u; }
  gira(m, 'z', 0.35 - 1.85 * muelle(m.s, u, 420, 34, dt));
  const da = lim((en[k] || 0) / (PASO[k] || 1), 0, 1); m.luz = (m.luz ?? da) + (da - (m.luz ?? da)) * Math.min(1, dt * 14); m.pil.material.color.setHex(DADO[k] || 0xffc766).multiplyScalar(0.05 + 1.5 * m.luz);
  if (pu?.cual === k) { m.o.updateWorldMatrix(true, false); const p = m.o.localToWorld(V.set(-0.325, 0, 0)); yo.mango = { x: p.x, y: p.y, z: p.z }; }
}
// La bomba: sola, si tiene corriente; a mano, girando su volante, y la mano va en el aro
function aMano(m, en, e, yo, dt) {
  const mia = yo && (yo.usando ?? e.jugadores?.[yo.i]?.usando) === m.id, gente = mia || (e.jugadores || []).some((j) => j.usando === m.id), w = gente ? 3.4 : (en.bomba || 0) > 0.05 ? 7 : 0;
  m.w += (w - m.w) * Math.min(1, dt * (gente ? 5 : 1)); m.g += m.w * dt; gira(m, 'z', m.g % (Math.PI * 2)); if (!mia) return;
  if (!m.r) m.o.traverse((h) => { if (h.isMesh) { h.geometry.boundingBox || h.geometry.computeBoundingBox(); m.r = Math.max(m.r || 0, h.geometry.boundingBox.max.y * h.scale.y * 0.94); } }); m.o.updateWorldMatrix(true, false);
  const p = m.o.localToWorld(V.set(-0.74 * m.r, 0.67 * m.r, 0)); yo.mango = { x: p.x, y: p.y, z: p.z };
}
// la llave metida en su bombín: latón, con el ojo hacia quien la gira
function metida(o) {
  let de = null; o.traverse((h) => { if (h.isMesh) de ||= h; }); const mat = new THREE.MeshStandardMaterial({ color: 0xb98a3c, metalness: 1, roughness: 0.34, envMap: de?.material.envMap || null }), g = new THREE.Group(), caña = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.05, 10), mat), ojo = new THREE.Mesh(new THREE.TorusGeometry(0.021, 0.0055, 8, 20), mat);
  caña.rotation.z = Math.PI / 2; caña.position.x = -0.045; ojo.position.x = -0.088; g.add(caña, ojo); g.traverse((h) => { h.castShadow = !!h.isMesh; }); o.add(g); return g;
}
// las dos llaves de La Perla vienen en una sola malla, colgada de la primera cerradura: se parte, y cada una gira en la suya
function llaves(L) {
  const [a, b] = (L.mapa.cosas || []).filter((c) => c.tipo === 'cerradura').map((c) => L.piezas.get('cosa:' + c.id)), es = (o) => /^mueve:?llave/.test(o.userData?.name || o.name || ''), ka = a?.children.find(es); if (!b || !ka || b.children.some(es)) return;
  const dz = b.position.z - a.position.z, kb = ka.clone(true), A = [], B = []; ka.traverse((o) => { if (o.isMesh) A.push(o); }); kb.traverse((o) => { if (o.isMesh) B.push(o); });
  A.forEach((o, i) => { const g = o.geometry, p = g.attributes.position, n = g.index ? g.index.count : p.count, l = [[], []]; for (let k = 0; k < n; k += 3) { const v = [0, 1, 2].map((q) => (g.index ? g.index.getX(k + q) : k + q)); l[Math.abs(p.getZ(v[0])) > Math.abs(dz) / 2 ? 1 : 0].push(...v); } const gb = g.clone(); g.setIndex(l[0]); gb.setIndex(l[1]); gb.translate(0, 0, -dz); g.computeBoundingSphere(); g.computeBoundingBox(); gb.computeBoundingSphere(); gb.computeBoundingBox(); B[i].geometry = gb; });
  b.add(kb);
}
// el tocadiscos del barco o la gramola del salón
const suena = (m, pt, s) => (m.tipo === 'gramola' ? !!pt[m.id]?.abierta : s.tocadiscos);
const Q = new THREE.Quaternion(), EX = new THREE.Vector3(1, 0, 0), EJES = { x: EX, y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1), '-x': new THREE.Vector3(-1, 0, 0), '-y': new THREE.Vector3(0, -1, 0), '-z': new THREE.Vector3(0, 0, -1) };
// las puertas de los pecios solo dicen de qué lado va la bisagra: se abren hacia la sala más ancha, para no cortar el pasillo
function haciaDonde(mapa, p, b) {
  if (!b || !p) return 1; const x = p.eje === 'x', an = p.salas.map((id) => mapa.salas.find((s) => s.id === id)).filter(Boolean).sort((a, c) => Math.min(c.x1 - c.x0, c.z1 - c.z0) - Math.min(a.x1 - a.x0, a.z1 - a.z0))[0]; if (!an) return 1;
  const s = Math.sign(x ? (an.x0 + an.x1) / 2 - p.x : (an.z0 + an.z1) / 2 - p.z) || 1; return (x ? -1 : 1) * Math.sign(b) * s;
}
const ejeDe = (x, d) => (Array.isArray(x) ? new THREE.Vector3(...x).normalize() : EJES[x] || EJES[d]);
const gira = (m, eje, a) => { m.o.quaternion.copy(m.q0).multiply(Q.setFromAxisAngle(ejeDe(m.x.eje, eje), a)); };
const gira2 = (m, eje, a) => { m.o.quaternion.multiply(Q.setFromAxisAngle(EJES[eje], a)); };
function aguja(q, m, e, s, t, corriente) {
  const vibra = 0.006 * Math.sin(t * 23 + m.p0.x * 9);
  if (/prof/.test(q) || m.tipo === 'profundidad') return (s.prof || 0) / 900 + vibra; if (/casco|presion/.test(q)) return (s.casco ?? 100) / 100 + vibra; if (/bat|volt|amper|energia/.test(q) || m.tipo === 'energia') return ((s.bateria ?? 100) / 100) * corriente + vibra; if (/agua|nivel/.test(q)) return (s.agua || 0) / 100; if (/rumbo|brujula/.test(q)) return ((((s.rumbo || 0) / TAU) % 1) + 1) % 1; if (/vel/.test(q)) return (s.vel || 0) / 6 + vibra;
  return 0.35 + 0.25 * ((s.energia?.motor || 0) / 2) + vibra * 2 + 0.02 * Math.sin(t * 0.7 + m.p0.y * 7);
}
