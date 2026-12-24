// Qué salas se pueden ver desde donde estás, pasando de puerta en puerta (en planta), y rayos baratos contra el mapa.
const PI = Math.PI;
// cristales por los que se ve otra sala sin poder pasar (no están en el mapa: los puso el equipo de pecios en el modelo)
const VENTANAS = { cota400: [{ id: 'cristal-lab', x: 22.5, z: 1.2, eje: 'z', ancho: 3, tipo: 'cristal', salas: ['eje', 'laboratorio'] }] };
export const dentro = (s, x, z, m = 0) => x >= s.x0 - m && x <= s.x1 + m && z >= s.z0 - m && z <= s.z1 + m;
export function salaEn(mapa, x, z) {
  let mejor = null, dm = 1e9;
  for (const s of mapa.salas) { const dx = Math.max(s.x0 - x, 0, x - s.x1), dz = Math.max(s.z0 - z, 0, z - s.z1), d = dx * dx + dz * dz; if (d < dm) { dm = d; mejor = s; } }
  return mejor;
}
const vuelta = (a) => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };

// → Map(idSala → saltos). abertura(p) dice cuánto está abierta la puerta (0..1)
export function visibles(mapa, x, z, rot, medio, abertura) {
  const out = new Map(), porId = new Map(mapa.salas.map((s) => [s.id, s])), ini = salaEn(mapa, x, z); if (!ini) return out;
  const vent = mapa.ventanas || VENTANAS[mapa.id], pasos = vent ? mapa.puertas.concat(vent) : mapa.puertas, cola = [[ini.id, -medio, medio, 0, null]]; out.set(ini.id, 0); let vueltas = 0;
  while (cola.length && vueltas++ < 120) {
    const [id, a0, a1, salto, viene] = cola.shift();
    for (const p of pasos) {
      if (p === viene || !p.salas.includes(id)) continue;
      const otra = p.salas[0] === id ? p.salas[1] : p.salas[0]; if (!porId.has(otra)) continue;
      if (p.tipo === 'estanca' && abertura(p) < 0.015) continue;
      const w = p.ancho / 2 + 0.12, d = Math.hypot(p.x - x, p.z - z); let b0, b1;
      if (d < 0.75) { b0 = a0; b1 = a1; if (!out.has(otra)) out.set(otra, salto + 1); }
      else {
        const e = p.eje === 'x' ? [[-0.22, -w], [-0.22, w], [0.22, -w], [0.22, w]] : [[-w, -0.22], [w, -0.22], [-w, 0.22], [w, 0.22]];
        b0 = 9; b1 = -9; const c = vuelta(Math.atan2(p.z - z, p.x - x) - rot);
        for (const [ex, ez] of e) { const a = c + vuelta(Math.atan2(p.z + ez - z, p.x + ex - x) - rot - c); if (a < b0) b0 = a; if (a > b1) b1 = a; }
        b0 = Math.max(b0, a0); b1 = Math.min(b1, a1); if (b0 >= b1) continue;
      }
      if (!out.has(otra) || out.get(otra) > salto + 1) out.set(otra, salto + 1);
      if (salto < 6) cola.push([otra, b0, b1, salto + 1, p]);
    }
  }
  return out;
}

// distancia en planta hasta la primera pared o sólido más alto que y
export function rayo(mapa, x, z, dx, dz, abertura, y = 1.4, tope = 14) {
  let d = 0; const paso = 0.12;
  while (d < tope) {
    d += paso; const px = x + dx * d, pz = z + dz * d; let libre = false;
    for (const s of mapa.salas) if (dentro(s, px, pz)) { libre = true; break; }
    if (!libre) for (const p of mapa.puertas) { const a = p.eje === 'x' ? Math.abs(pz - p.z) < p.ancho / 2 && Math.abs(px - p.x) < 0.3 : Math.abs(px - p.x) < p.ancho / 2 && Math.abs(pz - p.z) < 0.3; if (a && (p.tipo !== 'estanca' || abertura(p) > 0.3)) { libre = true; break; } }
    if (!libre) return d;
    for (const s of mapa.solidos || []) if ((s.alto ?? 2) > y && dentro(s, px, pz)) return d;
  }
  return tope;
}

// textura de distancias a pared/sólido (para la espuma y la suciedad del agua). R = distancia/1.5 m, G = 1 dentro de sala
export function distancias(mapa, porMetro = 10) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const s of mapa.salas) { x0 = Math.min(x0, s.x0); x1 = Math.max(x1, s.x1); z0 = Math.min(z0, s.z0); z1 = Math.max(z1, s.z1); }
  x0 -= 0.5; z0 -= 0.5; x1 += 0.5; z1 += 0.5; const w = Math.ceil((x1 - x0) * porMetro), h = Math.ceil((z1 - z0) * porMetro), g = new Float32Array(w * h);
  for (let j = 0; j < h; j++) { const z = z0 + (j + 0.5) / porMetro, cerca = (s) => z >= s.z0 - 0.5 && z <= s.z1 + 0.5, salas = mapa.salas.filter(cerca), solidos = (mapa.solidos || []).filter((s) => (s.alto ?? 2) > 0.3 && !/agujero/.test(s.id) && cerca(s)), puertas = mapa.puertas.filter((p) => Math.abs(z - p.z) < Math.max(p.ancho / 2, 0.3)); for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) / porMetro; let ok = salas.some((s) => dentro(s, x, z)) || puertas.some((p) => (p.eje === 'x' ? Math.abs(z - p.z) < p.ancho / 2 && Math.abs(x - p.x) < 0.3 : Math.abs(x - p.x) < p.ancho / 2 && Math.abs(z - p.z) < 0.3));
    if (ok && solidos.some((s) => dentro(s, x, z))) ok = false; g[j * w + i] = ok ? 99 : 0;
  } }
  const R = 1.414; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; let m = g[k]; if (i > 0) m = Math.min(m, g[k - 1] + 1); if (j > 0) { m = Math.min(m, g[k - w] + 1); if (i > 0) m = Math.min(m, g[k - w - 1] + R); if (i < w - 1) m = Math.min(m, g[k - w + 1] + R); } g[k] = m; }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { const k = j * w + i; let m = g[k]; if (i < w - 1) m = Math.min(m, g[k + 1] + 1); if (j < h - 1) { m = Math.min(m, g[k + w] + 1); if (i < w - 1) m = Math.min(m, g[k + w + 1] + R); if (i > 0) m = Math.min(m, g[k + w - 1] + R); } g[k] = m; }
  const d = new Uint8Array(w * h * 4); for (let i = 0; i < w * h; i++) { d[i * 4] = Math.min(255, g[i] / porMetro / 1.5 * 255); d[i * 4 + 1] = g[i] > 0 ? 255 : 0; d[i * 4 + 3] = 255; }
  return { datos: d, w, h, x0, z0, ancho: w / porMetro, fondo: h / porMetro };
}
