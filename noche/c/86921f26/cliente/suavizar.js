// Los demás, el Eco y el barco llegan a 20 por segundo y con baches: se pintan con un pelo de retraso (RETRASO), entre dos fotos conocidas.
export const RETRASO = 0.12;
const PI2 = Math.PI * 2, giro = (a, b, k) => { let d = (b - a) % PI2; if (d > Math.PI) d -= PI2; if (d < -Math.PI) d += PI2; return a + d * k; };
const ANGULOS = new Set(['rot', 'rumbo', 'baliza']), SUAVES = new Set(['x', 'z', 'y', 'rot', 'mira', 'voz', 'aire', 'aliento', 'abierto', 'u', 'prof', 'avance', 'rumbo', 'desvio', 'vel', 'casco', 'agua', 'bateria', 'timon', 'planos', 'baliza']);
export function mezcla(a, b, k) {
  if (!a || a === b) return b; const r = { ...b };
  if (a.lugar !== b.lugar || (a.x != null && Math.hypot(a.x - b.x, a.z - b.z) > 2.5)) return r;   // salto de sitio: sin deslizar
  for (const c in b) if (SUAVES.has(c) && typeof a[c] === 'number' && typeof b[c] === 'number') r[c] = ANGULOS.has(c) ? giro(a[c], b[c], k) : a[c] + (b[c] - a[c]) * k;
  return r;
}
export function crearSuavizado(retraso = RETRASO) {
  let fotos = [], desfase = null, ultima = 0;
  return {
    // h: reloj de quien manda la foto (s) · ahora: el de aquí (s)
    meter(h, { jugadores, eco, sub }, ahora) {
      const d = ahora - h; if (desfase == null || Math.abs(d - desfase) > 2) { desfase = d; fotos = []; } else desfase = d < desfase ? d : desfase + Math.min(0.002, (d - desfase) * 0.02);
      if (fotos.length && h <= fotos.at(-1).h) return false;   // vieja o repetida
      fotos.push({ h, jugadores, eco, sub }); if (fotos.length > 30) fotos.shift(); ultima = ahora; return true;
    },
    sacar(e, ahora) {
      if (!fotos.length) return e; const t = ahora - desfase - retraso; let n = fotos.length - 1; while (n > 0 && fotos[n].h > t) n--;
      const a = fotos[n], b = fotos[n + 1] || a, k = b === a ? 0 : Math.max(0, Math.min(1, (t - a.h) / (b.h - a.h)));
      return { ...e, jugadores: b.jugadores.map((j, i) => mezcla(a.jugadores[i], j, k)), eco: mezcla(a.eco, b.eco, k), sub: mezcla(a.sub, b.sub, k) };
    },
    vaciar() { fotos = []; desfase = null; }, edad: (ahora) => ahora - ultima,
  };
}
