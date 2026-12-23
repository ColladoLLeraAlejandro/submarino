// Cuando falta el GLB de un lugar: lo levanta desde su mapa con chapa de verdad (cuadernas, tubos, marcos, bultos biselados), con los nombres del contrato.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chapa } from './texturas.js';

// uv en metros según la cara (2,4 m por repetición); así la franja verde/crema cae a la misma altura en toda la chapa
export function uvMundo(g, m = 2.4) {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > ax && ay > az) { uv[i * 2] = p.getX(i) / m; uv[i * 2 + 1] = p.getZ(i) / m; } else { uv[i * 2] = (ax > az ? p.getZ(i) : p.getX(i)) / m; uv[i * 2 + 1] = p.getY(i) / m; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g;
}
const caja = (x0, y0, z0, x1, y1, z1, r = 0.02) => { const a = x1 - x0, b = y1 - y0, c = z1 - z0; return uvMundo(new RoundedBoxGeometry(a, b, c, 2, Math.min(r, a / 2.1, b / 2.1, c / 2.1)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); };
const tubo = (pts, r) => uvMundo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.08), pts.length * 8, r, 10));
let mats = null;
function materiales() {
  if (mats) return mats; const m = (t, o = {}) => new THREE.MeshStandardMaterial({ ...chapa(t), metalness: 1, roughness: 1, ...o }); const pared = m('pared'), suelo = m('suelo'), techo = m('techo');
  mats = { pared, suelo, techo, hierro: new THREE.MeshStandardMaterial({ map: suelo.map, normalMap: pared.normalMap, roughness: 0.45, metalness: 0.75 }), bombilla: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffb46a, emissiveIntensity: 9 }) }; return mats;
}
function pared(largo, alto, huecos, grueso) { // plano xy con huecos redondeados
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(largo, 0); s.lineTo(largo, alto); s.lineTo(0, alto); s.closePath();
  for (const h of huecos) { const a = h.c - h.w / 2, b = h.c + h.w / 2, y0 = h.y0, y1 = Math.min(alto - 0.03, h.y1), r = Math.min(0.2, h.w / 3); const q = new THREE.Path(); q.moveTo(a + r, y0); q.lineTo(b - r, y0); q.absarc(b - r, y0 + r, r, -Math.PI / 2, 0); q.lineTo(b, y1 - r); q.absarc(b - r, y1 - r, r, 0, Math.PI / 2); q.lineTo(a + r, y1); q.absarc(a + r, y1 - r, r, Math.PI / 2, Math.PI); q.lineTo(a, y0 + r); q.absarc(a + r, y0 + r, r, Math.PI, Math.PI * 1.5); s.holes.push(q); }
  return new THREE.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false, curveSegments: 6 });
}
export function levantar(mapa) {
  const M = materiales(), raiz = new THREE.Group(); raiz.name = mapa.id;
  const malla = (nombre, gs, mat, padre = raiz) => { const q = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], mat); q.name = nombre; q.castShadow = q.receiveShadow = true; padre.add(q); return q; };
  const alHueco = (p, s) => (p.tipo === 'conducto' ? { y0: 0.02, y1: 0.86 } : { y0: 0.06, y1: Math.min(1.95, s.alto - 0.08) });
  for (const s of mapa.salas) {
    const lx = s.x1 - s.x0, lz = s.z1 - s.z0, P = [], S = [], C = [], H = [], g = 0.1; const agujero = mapa.solidos?.find((o) => /agujero/.test(o.id) && o.x0 > s.x0 && o.x1 < s.x1);
    const lado = (eje, fijo) => mapa.puertas.filter((p) => p.salas.includes(s.id) && p.eje === eje && Math.abs((eje === 'x' ? p.x : p.z) - fijo) < 0.45);
    const hz = (f) => lado('z', f).map((p) => ({ c: p.x - s.x0, w: p.ancho, ...alHueco(p, s) })), hx = (f) => lado('x', f).map((p) => ({ c: p.z - s.z0, w: p.ancho, ...alHueco(p, s) }));
    P.push(uvMundo(pared(lx, s.alto, hz(s.z0), g).translate(s.x0, 0, s.z0 - g)), uvMundo(pared(lx, s.alto, hz(s.z1), g).translate(s.x0, 0, s.z1)));
    P.push(uvMundo(pared(lz, s.alto, hx(s.x0), g).rotateY(-Math.PI / 2).translate(s.x0, 0, s.z0)), uvMundo(pared(lz, s.alto, hx(s.x1), g).rotateY(-Math.PI / 2).translate(s.x1 + g, 0, s.z0)));
    if (agujero) { const sh = new THREE.Shape(); sh.moveTo(s.x0, -s.z0); sh.lineTo(s.x1, -s.z0); sh.lineTo(s.x1, -s.z1); sh.lineTo(s.x0, -s.z1); sh.closePath(); const q = new THREE.Path(), cx = (agujero.x0 + agujero.x1) / 2, cz = (agujero.z0 + agujero.z1) / 2; q.absarc(cx, -cz, 0.95, 0, Math.PI * 2, true); sh.holes.push(q); S.push(uvMundo(new THREE.ShapeGeometry(sh, 40).rotateX(-Math.PI / 2)));
      H.push(uvMundo(new THREE.LatheGeometry([[0.93, -0.9], [0.93, 0.30], [0.95, 0.38], [1.0, 0.40], [1.07, 0.40], [1.11, 0.36], [1.12, 0.05], [1.2, 0.0]].map(([a, b]) => new THREE.Vector2(a, b)), 56).translate(cx, 0, cz))); }
    else S.push(uvMundo(new THREE.PlaneGeometry(lx, lz).rotateX(-Math.PI / 2).translate(s.x0 + lx / 2, 0, s.z0 + lz / 2)));
    C.push(uvMundo(new THREE.PlaneGeometry(lx, lz).rotateX(Math.PI / 2).translate(s.x0 + lx / 2, s.alto, s.z0 + lz / 2)));
    const largoX = lx >= lz, n = Math.max(1, Math.round((largoX ? lx : lz) / 1.3)); if (s.alto > 1.2) for (let i = 1; i < n; i++) { const c = (largoX ? s.x0 : s.z0) + (i * (largoX ? lx : lz)) / n; if (largoX) H.push(caja(c - 0.035, s.alto - 0.13, s.z0, c + 0.035, s.alto, s.z1, 0.012)); else H.push(caja(s.x0, s.alto - 0.13, c - 0.035, s.x1, s.alto, c + 0.035, 0.012)); }
    if (s.alto > 1.2) { const y = s.alto - 0.19; H.push(tubo([[s.x0, y, s.z0 + 0.12], [(s.x0 + s.x1) / 2, y - 0.015, s.z0 + 0.12], [s.x1, y, s.z0 + 0.12]], 0.045), tubo([[s.x0, y + 0.03, s.z0 + 0.24], [s.x1, y + 0.03, s.z0 + 0.24]], 0.026), tubo([[s.x0, y, s.z1 - 0.12], [s.x1, y, s.z1 - 0.12]], 0.038)); }
    for (const o of mapa.solidos || []) if (o !== agujero && o.x0 >= s.x0 - 0.2 && o.x1 <= s.x1 + 0.2 && o.z0 >= s.z0 - 0.2 && o.z1 <= s.z1 + 0.2) P.push(caja(o.x0, 0, o.z0, o.x1, Math.min(o.alto ?? 1, s.alto), o.z1, 0.05));
    malla(`sala:${s.id}:paredes`, P, M.pared); malla(`sala:${s.id}:suelo`, S, M.suelo); malla(`sala:${s.id}:techo`, C, M.techo); if (H.length) malla(`sala:${s.id}:hierros`, H, M.hierro);
  }
  for (const p of mapa.puertas) {
    const w = p.ancho, y1 = p.tipo === 'conducto' ? 0.86 : 1.95, marco = new THREE.Group(); marco.name = `sala:${p.salas[0]}:marco`; const g = [caja(-0.17, 0.0, -w / 2 - 0.06, 0.17, y1 + 0.06, -w / 2, 0.02), caja(-0.17, 0.0, w / 2, 0.17, y1 + 0.06, w / 2 + 0.06, 0.02), caja(-0.17, y1, -w / 2 - 0.06, 0.17, y1 + 0.07, w / 2 + 0.06, 0.02), caja(-0.17, -0.01, -w / 2, 0.17, 0.05, w / 2, 0.02)];
    const m = malla(`puertas:${p.id}`, g, M.hierro); m.position.set(p.x, 0, p.z); if (p.eje === 'z') m.rotation.y = -Math.PI / 2; m.userData.salas = p.salas;
    if (p.tipo !== 'estanca') continue; const h = new THREE.Group(); h.name = `puerta:${p.id}`; const cara = caja(-0.03, 0.05, 0.02, 0.03, y1 - 0.01, w - 0.02, 0.025); malla('hoja', [cara], M.pared, h);
    const v = new THREE.Group(); v.name = 'mueve:volante'; v.position.set(0, 1.0, w * 0.5); malla('aro', [uvMundo(new THREE.TorusGeometry(0.15, 0.014, 10, 32).rotateY(Math.PI / 2).translate(0.09, 0, 0)), uvMundo(new THREE.TorusGeometry(0.15, 0.014, 10, 32).rotateY(Math.PI / 2).translate(-0.09, 0, 0)), uvMundo(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10).rotateZ(Math.PI / 2)), uvMundo(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 8).translate(0.09, 0, 0)), uvMundo(new THREE.CylinderGeometry(0.009, 0.009, 0.3, 8).rotateX(Math.PI / 2).translate(0.09, 0, 0))], M.hierro, v); h.add(v);
    if (p.eje === 'x') h.position.set(p.x, 0, p.z - w / 2); else { h.position.set(p.x + w / 2, 0, p.z); h.rotation.y = -Math.PI / 2; } raiz.add(h);
  }
  for (const c of mapa.cosas) {
    const h = new THREE.Group(); h.name = `cosa:${c.id}`; h.position.set(c.x, c.y ?? 1, c.z); h.rotation.y = -(c.rot || 0); if (c.tipo === 'timon') { const v = new THREE.Group(); v.name = 'mueve:timon'; malla('aro', [uvMundo(new THREE.TorusGeometry(0.2, 0.018, 10, 36).rotateY(Math.PI / 2)), uvMundo(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 8)), uvMundo(new THREE.CylinderGeometry(0.01, 0.01, 0.4, 8).rotateX(Math.PI / 2))], M.hierro, v); h.add(v); }
    else if (c.tipo === 'grieta') malla('junta', [uvMundo(new THREE.TorusGeometry(0.09, 0.022, 10, 24).rotateY(Math.PI / 2))], M.hierro, h); else if (!['pozo', 'tapa', 'adorno'].includes(c.tipo)) malla('caja', [caja(-0.05, -0.1, -0.09, 0.05, 0.1, 0.09, 0.02)], M.hierro, h); raiz.add(h);
  }
  return raiz;
}
