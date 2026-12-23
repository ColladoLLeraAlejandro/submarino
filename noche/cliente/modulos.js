// Los módulos de los otros equipos. Sin mapas, reglas o vista no se juega: se dice en pantalla (antes entraba con cubos y nadie se enteraba). Sin sonido o cine se puede, pero el inicio lo avisa.
// La vista de cubos solo sale si se pide: ?vista=sencilla (pruebas).
import * as S from './sustitutos.js';
export const LUGARES = ['sub', 'carmela', 'cota400', 'gemelo'], DE_NOCHE = ['perla', 'grieta'];   // los de la noche pueden faltar: ese sitio se cae del plan
const faltan = [];
export const quedaPor = () => [...faltan];
const avisa = (que, err) => { faltan.push(que); console.warn(`[cliente] sin ${que}: va un sustituto. ${err?.message || err || ''}`); };
// lo que no puede faltar
export class Falta extends Error { constructor(que, err) { super(`${que}: ${err?.message || err || 'no ha cargado'}`); this.name = 'Falta'; this.que = que; } }
const raiz = new URL('../', import.meta.url).href;

async function traer(ruta, nombres) {
  const m = await import(raiz + ruta);
  for (const n of nombres) if (typeof m[n] !== 'function') throw new Error(`${ruta} no exporta ${n}()`);
  return m;
}
export async function cargarMapas(leer = async (id) => { const r = await fetch(`${raiz}datos/mapas/${id}.json`, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${r.status}`); return r.json(); }) {
  const mapas = {};
  await Promise.all(LUGARES.map(async (id) => { try { mapas[id] = await leer(id); } catch (err) { throw new Falta(`datos/mapas/${id}.json`, err); } }).concat(DE_NOCHE.map(async (id) => { try { mapas[id] = await leer(id); } catch (err) { console.warn(`[cliente] sin ${id}: la noche se lo salta. ${err?.message || err}`); } })));
  return mapas;
}
export async function cargarReglas() {
  try { return await traer('reglas/index.js', ['crear', 'paso', 'aplicar', 'queHace', 'mover']); } catch (err) { throw new Falta('reglas/index.js', err); }
}
export async function cargarVista(contenedor, opciones, mapas) {
  if (/[?&]vista=sencilla/.test(globalThis.location?.search || '')) { faltan.push('vista/index.js'); return S.crearVista(contenedor, { ...opciones, mapas }); }   // pruebas: dos páginas con el modelo entero no caben en memoria
  try { const m = await traer('vista/index.js', ['crearVista']); return await m.crearVista(contenedor, { ...opciones, mapas }); } catch (err) { contenedor.replaceChildren(); throw new Falta('vista/index.js', err); }
}
export async function cargarSonido() {
  try { return (await traer('sonido/index.js', ['crearSonido'])).crearSonido(); } catch (err) { avisa('sonido/index.js', err); return S.crearSonido(); }
}
export async function cargarCine(vista, sonido) {
  try { return (await traer('cine/index.js', ['crearCine'])).crearCine(vista, sonido); } catch (err) { avisa('cine/index.js', err); return S.crearCine(); }
}
