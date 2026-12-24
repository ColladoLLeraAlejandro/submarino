// Diferencias entre dos estados (JSON puro) para mandar solo lo que cambia. dif(a, b) → parche o undefined si son iguales;
// poner(a, parche) → a cambiado (en su sitio si se puede). Parche: { v } valor entero · { o: { clave: parche }, q: [claves quitadas] }.
const esObj = (x) => x !== null && typeof x === 'object';
export function dif(a, b) {
  if (a === b) return undefined;
  if (!esObj(a) || !esObj(b) || Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) return { v: b === undefined ? null : b };
  let o, q;
  for (const k of Object.keys(b)) { if (b[k] === undefined) continue; if (!(k in a)) (o ??= {})[k] = { v: b[k] }; else { const d = dif(a[k], b[k]); if (d) (o ??= {})[k] = d; } }
  for (const k of Object.keys(a)) if (!(k in b) || (b[k] === undefined && a[k] !== undefined)) (q ??= []).push(k);
  return o || q ? { ...(o && { o }), ...(q && { q }) } : undefined;
}
export function poner(a, p) {
  if (!p) return a;
  if ('v' in p) return p.v;
  for (const k of Object.keys(p.o || {})) { if (k === '__proto__') continue; a[k] = poner(a[k], p.o[k]); }
  for (const k of p.q || []) delete a[k];
  return a;
}
// Copia limpia con los números a tres decimales y sin lo privado de las reglas (claves que empiezan por «_»).
export function copia(x) {
  if (typeof x === 'number') return Number.isFinite(x) ? Math.round(x * 1000) / 1000 : 0;
  if (!esObj(x)) return x;
  if (Array.isArray(x)) return x.map(copia);
  const r = {}; for (const k of Object.keys(x)) if (k[0] !== '_' && x[k] !== undefined && typeof x[k] !== 'function') r[k] = copia(x[k]); return r;
}
// Lo mismo, apretado y sin tocar el original, para la foto que sale 20 veces por segundo: un valor suelto va tal cual; un objeto, solo con lo que
// cambia; lo que cambia de forma, entero en { $: valor }; lo que se quita, en { '!': [claves] }. corto(a, b) → parche o undefined; ponCorto(a, parche) → b.
export function corto(a, b) {
  if (a === b) return undefined; if (!esObj(b)) return b === undefined ? undefined : b;
  if (!esObj(a) || Array.isArray(a) !== Array.isArray(b) || (Array.isArray(a) && a.length !== b.length)) return { $: b };
  let r; for (const k of Object.keys(b)) { if (b[k] === undefined) continue; const d = k in a ? corto(a[k], b[k]) : esObj(b[k]) ? { $: b[k] } : b[k]; if (d !== undefined) (r ??= {})[k] = d; }
  for (const k of Object.keys(a)) if (b[k] === undefined && a[k] !== undefined) { r ??= {}; (r['!'] ??= []).push(k); } return r;
}
export function ponCorto(a, p) {
  if (p === undefined) return a; if (!esObj(p)) return p; if ('$' in p) return p.$; const r = Array.isArray(a) ? a.slice() : { ...a };
  for (const k of Object.keys(p)) if (k === '!') for (const q of p[k]) delete r[q]; else if (k !== '__proto__') r[k] = ponCorto(r[k], p[k]); return r;
}
