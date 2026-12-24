// Lo que miras y tienes a menos de 1,9 m. Se prueba la caja de cada pieza contra la mirada; gana la más centrada y tiene que verse.
import * as THREE from 'three';
import { rayo, dentro } from './visibilidad.js';

const ALCANCE = 1.9;
export function crearApuntar({ camara, resaltador, lugar, piezas, otros, apertura }) {
  const caja = new THREE.Box3(), rayoV = new THREE.Ray(), p = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), plano = new THREE.Vector3();
  const mide = (nodo, medio, y) => { if (nodo) { caja.setFromObject(nodo, false); if (!caja.isEmpty()) return true; } caja.min.set(medio.x - 0.16, y - 0.2, medio.z - 0.16); caja.max.set(medio.x + 0.16, y + 0.2, medio.z + 0.16); return false; };
  // el rayo se para a menos de 0,75 m de lo que miras: vale si es que está metido en la pared o en un mueble de la sala adonde has llegado; si está en otra sala, lo tapa la pared.
  // Lo que cae fuera de toda sala (dentro del mamparo) se deja, y las puertas no pasan por aquí: están entre dos
  const tapado = (m, e, o, dx, dz, r, x, z) => {
    const suyas = m.salas.filter((s) => dentro(s, x, z)); if (!suyas.length) return false; const lx = o.x + dx * Math.max(0, r - 0.13), lz = o.z + dz * Math.max(0, r - 0.13); if (suyas.some((s) => dentro(s, lx, lz, 0.02))) return false;
    if (m.salas.some((s) => dentro(s, lx, lz))) return true; const p = m.puertas.find((q) => (q.eje === 'x' ? Math.abs(lz - q.z) < q.ancho / 2 && Math.abs(lx - q.x) < 0.45 : Math.abs(lx - q.x) < q.ancho / 2 && Math.abs(lz - q.z) < 0.45)); return !(p && suyas.some((s) => p.salas.includes(s.id)));
  };
  let suj = null;      // lo señalado en el cuadro anterior: el cabo de salida, una vez señalado, aguanta con más margen (al respirar, el borde iba y venía). Sigue ganando lo que esté más centrado
  return function apuntar(e, yo) {
    const L = lugar(), j = e.jugadores?.[yo.i]; if (!L || L.id !== yo.lugar || !j || (j.estado !== 'vivo' && j.estado !== 'escondido')) { suj = null; resaltador.poner(null); return null; }
    camara.getWorldDirection(d); const o = camara.position; rayoV.set(o, d); let mejor = null, nota = 1e9, nodoM = null;
    const prueba = (tipo, id, nodo, x, y, z, extra = 0, fina = false) => {
      if (Math.abs(x - o.x) > 4 || Math.abs(z - o.z) > 4) return; mide(nodo, { x, z }, y);
      // piezas en cuya caja se cabe (las raíces de un nervio, el cabo por la brecha): desde dentro, el rayo daba en la cara de salida, fuera de alcance. Vale una columna estrecha en su sitio
      if (fina || (tipo !== 'puerta' && caja.containsPoint(o))) { const a = 0.24; caja.min.x = x - a; caja.max.x = x + a; caja.min.z = z - a; caja.max.z = z + a; caja.min.y = Math.min(caja.min.y, y - 0.2); caja.max.y = Math.max(caja.max.y, y + 0.2); }
      caja.clampPoint(o, plano); const dist = plano.distanceTo(o), cabo = tipo === 'cosa' && id === 'subida', tiene = cabo && suj === id; if (dist > ALCANCE + (tiene ? 0.1 : 0)) return;
      caja.expandByScalar(id === 'pozo' || tiene ? 0.16 : cabo ? 0.08 : 0.05);   /* el del pozo, con margen: al respirar, el borde se perdía y volvía */ const da = rayoV.intersectBox(caja, p); if (da && caja.containsPoint(o)) p.copy(o); caja.getCenter(c); const tam = Math.min(1.2, caja.min.distanceTo(caja.max)); let n; const lej = c.distanceTo(o); const ang = d.angleTo(c.clone().sub(o));
      if (da) { if (p.distanceTo(o) > ALCANCE + (tiene ? 0.2 : 0.1)) return; n = 0.25 * ang + p.distanceTo(o) * 0.05 + tam * 0.10; } else { if (ang > Math.min(0.30, 0.17 / Math.max(0.6, lej) + 0.05) + (tiene ? 0.08 : 0)) return; n = 0.35 + ang; }
      if (Math.hypot(c.x - x, c.z - z) > 1) { c.x = x; c.z = z; }   // el cabo del Carmela sale 4 m por la brecha: se ve si se ve su sitio, no el medio de la caja
      const dx = c.x - o.x, dz = c.z - o.z, h = Math.hypot(dx, dz); if (h > (tipo === 'objeto' ? 0.2 : 0.5)) { const r = rayo(L.mapa, o.x, o.z, dx / h, dz / h, (q) => apertura(q, e), Math.max(o.y, c.y) + 0.05, h); if (r < h - 0.75 || (r < h && tipo !== 'puerta' && tapado(L.mapa, e, o, dx / h, dz / h, r, x, z))) return; }
      n += extra - (tiene ? 0.05 : 0); if (n < nota) { nota = n; mejor = { tipo, id }; nodoM = nodo; }
    };
    if (j.estado === 'vivo') {
      for (const k of L.mapa.cosas) if (k.tipo !== 'adorno') prueba('cosa', k.id, L.piezas.get('cosa:' + k.id), k.x, k.y ?? 1, k.z, k.tipo === 'grieta' ? (e.averias?.some((a) => a.cosa === k.id) ? -0.2 : 0.35) : k.tipo === 'cuadro' ? (e.averias?.some((a) => a.cosa === k.id) ? -0.2 : 0.3) : 0, k.tipo === 'nervio');
      // con mejoras que elegir, cada una de las tres piezas del banco cuenta como el banco (la caja del mueble no llegaba a la tercera). Mismos sitios que cliente/banco.js
      if (e.oferta && L.id === 'sub') for (const k of L.mapa.cosas) if (k.tipo === 'banco') e.oferta.forEach((_, q) => prueba('cosa', k.id, null, k.x - Math.sin(k.rot) * (1 - q) * 0.34, (k.y ?? 1) + 0.1, k.z + Math.cos(k.rot) * (1 - q) * 0.34, -0.2));
      for (const k of L.mapa.puertas) if (k.tipo === 'estanca') { prueba('puerta', k.id, L.piezas.get('puerta:' + k.id), k.x, 1.1, k.z, 0.06); if (apertura(k, e) > 0.5) prueba('puerta', k.id, null, k.x, 1.2, k.z, 0.22); }
      for (const k of L.mapa.escondites || []) { prueba('escondite', k.id, L.piezas.get('escondite:' + k.id), k.x, 0.8, k.z, 0.10); prueba('escondite', k.id, null, k.x, 0.7, k.z, 0.14); }   // y su sitio: la caja de alguna litera no se dejaba señalar
      for (const k of e.objetos || []) if (k.lugar === L.id && !k.puesto && (k.de == null || (k.gordo && k.de2 == null && k.de !== yo.i))) prueba('objeto', k.id, otros.buzos?.grupo?.getObjectByName?.('objeto:' + k.id) || null, k.x, (k.y || 0) + 0.12, k.z, -0.12);
      (e.jugadores || []).forEach((q, i) => { if (i !== yo.i && q.lugar === L.id && q.estado !== 'perdido') prueba('jugador', i, null, q.x, q.estado === 'capullo' ? 0.9 : 1.2, q.z, q.estado === 'capullo' ? -0.15 : 0.15); });
    }
    suj = mejor?.tipo === 'cosa' ? mejor.id : null; resaltador.poner(mejor && mejor.tipo !== 'jugador' ? nodoM : null); return mejor;
  };
}
