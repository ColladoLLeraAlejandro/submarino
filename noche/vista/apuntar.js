// Lo que miras y tienes a menos de 1,9 m. Se prueba la caja de cada pieza contra la mirada; gana la más centrada y tiene que verse.
import * as THREE from 'three';
import { rayo } from './visibilidad.js';

const ALCANCE = 1.9;
export function crearApuntar({ camara, resaltador, lugar, piezas, otros, apertura }) {
  const caja = new THREE.Box3(), rayoV = new THREE.Ray(), p = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), plano = new THREE.Vector3();
  const mide = (nodo, medio, y) => { if (nodo) { caja.setFromObject(nodo, false); if (!caja.isEmpty()) return true; } caja.min.set(medio.x - 0.16, y - 0.2, medio.z - 0.16); caja.max.set(medio.x + 0.16, y + 0.2, medio.z + 0.16); return false; };
  return function apuntar(e, yo) {
    const L = lugar(), j = e.jugadores?.[yo.i]; if (!L || L.id !== yo.lugar || !j || (j.estado !== 'vivo' && j.estado !== 'escondido')) { resaltador.poner(null); return null; }
    camara.getWorldDirection(d); const o = camara.position; rayoV.set(o, d); let mejor = null, nota = 1e9, nodoM = null;
    const prueba = (tipo, id, nodo, x, y, z, extra = 0, solido = null) => {
      if (Math.abs(x - o.x) > 4 || Math.abs(z - o.z) > 4) return; mide(nodo, { x, z }, y); caja.clampPoint(o, plano); const dist = plano.distanceTo(o); if (dist > ALCANCE) return;
      caja.expandByScalar(0.05); const da = rayoV.intersectBox(caja, p); caja.getCenter(c); const tam = Math.min(1.2, caja.min.distanceTo(caja.max)); let n; const lej = c.distanceTo(o); const ang = d.angleTo(c.clone().sub(o));
      if (da) { if (p.distanceTo(o) > ALCANCE + 0.1) return; n = 0.25 * ang + p.distanceTo(o) * 0.05 + tam * 0.10; } else { if (ang > Math.min(0.30, 0.17 / Math.max(0.6, lej) + 0.05)) return; n = 0.35 + ang; }
      if (Math.hypot(c.x - x, c.z - z) > 1) { c.x = x; c.z = z; }   // el cabo del Carmela sale 4 m por la brecha: se ve si se ve su sitio, no el medio de la caja
      const dx = c.x - o.x, dz = c.z - o.z, h = Math.hypot(dx, dz); if (h > 0.5) { const r = rayo(L.mapa, o.x, o.z, dx / h, dz / h, (q) => apertura(q, e), Math.max(o.y, c.y) + 0.05, h); if (r < h - 0.75) return; }
      n += extra; if (n < nota) { nota = n; mejor = { tipo, id }; nodoM = nodo; }
    };
    if (j.estado === 'vivo') {
      for (const k of L.mapa.cosas) if (k.tipo !== 'adorno') prueba('cosa', k.id, L.piezas.get('cosa:' + k.id), k.x, k.y ?? 1, k.z, k.tipo === 'grieta' ? (e.averias?.some((a) => a.cosa === k.id) ? -0.2 : 0.35) : k.tipo === 'cuadro' ? (e.averias?.some((a) => a.cosa === k.id) ? -0.2 : 0.3) : 0);
      // con mejoras que elegir, cada una de las tres piezas del banco cuenta como el banco (la caja del mueble no llegaba a la tercera). Mismos sitios que cliente/banco.js
      if (e.oferta && L.id === 'sub') for (const k of L.mapa.cosas) if (k.tipo === 'banco') e.oferta.forEach((_, q) => prueba('cosa', k.id, null, k.x - Math.sin(k.rot) * (1 - q) * 0.34, (k.y ?? 1) + 0.1, k.z + Math.cos(k.rot) * (1 - q) * 0.34, -0.2));
      for (const k of L.mapa.puertas) if (k.tipo === 'estanca') { prueba('puerta', k.id, L.piezas.get('puerta:' + k.id), k.x, 1.1, k.z, 0.06); if (apertura(k, e) > 0.5) prueba('puerta', k.id, null, k.x, 1.2, k.z, 0.22); }
      for (const k of L.mapa.escondites || []) prueba('escondite', k.id, L.piezas.get('escondite:' + k.id), k.x, 0.8, k.z, 0.10);
      for (const k of e.objetos || []) if (k.lugar === L.id && k.de == null && !k.puesto) prueba('objeto', k.id, otros.buzos?.grupo?.getObjectByName?.('objeto:' + k.id) || null, k.x, (k.y || 0) + 0.12, k.z, -0.12);
      (e.jugadores || []).forEach((q, i) => { if (i !== yo.i && q.lugar === L.id && q.estado !== 'perdido') prueba('jugador', i, null, q.x, q.estado === 'capullo' ? 0.9 : 1.2, q.z, q.estado === 'capullo' ? -0.15 : 0.15); });
    }
    resaltador.poner(mejor && mejor.tipo !== 'jugador' ? nodoM : null); return mejor;
  };
}
