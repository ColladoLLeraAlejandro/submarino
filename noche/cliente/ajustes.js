// Lo que cada uno se guarda en su navegador.
const CLAVE = 'submarino2-ajustes', DE_SERIE = { nombre: '', traje: null, volumen: 0.8, voces: 1, sensibilidad: 1, invertir: false, subtitulos: false, calma: false, callado: false, calidad: 'auto' };
let a = { ...DE_SERIE }; try { const g = JSON.parse(localStorage.getItem(CLAVE) || '{}'); for (const k in DE_SERIE) if (g && k in g && (DE_SERIE[k] === null || typeof g[k] === typeof DE_SERIE[k])) a[k] = g[k]; } catch {}
const oyen = new Set();
export const ajustes = a;
export function ajustar(k, v) { a[k] = v; try { localStorage.setItem(CLAVE, JSON.stringify(a)); } catch {} for (const f of oyen) f(k, v); }
export const alAjustar = (f) => { oyen.add(f); return () => oyen.delete(f); };
