// Antes de empezar: que todos tengan el juego preparado (sin tope) y, después, la cinemática de entrada (hasta 10 s; si no, no la ve nadie).
// listos: id → { resto, cine }; cine es true, false (no la va a tener) o nada (aún baja). desde: cuándo quedó todo lo demás listo.
export const ESPERA_CINE = 10;
export function mirarListos(jugadores, listos, desde, ahora) {
  const van = jugadores.filter((j) => !j.ausente), faltan = van.filter((j) => !listos.get(j.id)?.resto).map((j) => j.nombre), cines = van.map((j) => listos.get(j.id)?.cine), cine = cines.every((c) => c === true);
  if (faltan.length) return { ya: false, cine, faltan, desde: null }; desde ??= ahora;
  return { ya: cine || cines.includes(false) || ahora - desde >= ESPERA_CINE, cine, faltan, desde };
}
