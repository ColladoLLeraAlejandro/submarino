// Lo que pesan las cinemáticas en la tarjeta solo está mientras se ven. suelta() tira imágenes, mallas y lienzos; traer() los vuelve a poner.
// Los materiales (y sus programas) se quedan: así volver no recompila nada. Las imágenes se releen de mar.glb y fuera.glb por su nombre.
import { soltarCopia, releer, reponer, vacia } from '../vista/cargar.js';
const URLS = ['mar', 'fuera'].map((q) => new URL(`../../../modelos/${q}.glb`, import.meta.url).href), MAPAS = ['tMap', 'tNor', 'tOrm', 'tEmi', 'tRoca', 'tRocaN', 'tFan', 'tFanN'], fuera = new Map(), propias = new Set(), propiasG = new Set(); let leyendo = null;
// solo se suelta lo que vino en mar.glb y fuera.glb, que es lo único que traer() sabe volver a poner. El Eco y los buzos comparten sus imágenes con el juego: no se tocan
export const sonMias = (gltf) => gltf.scene.traverse((o) => { if (o.geometry) propiasG.add(o.geometry); for (const m of [].concat(o.material || [])) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k]) propias.add(m[k]); });
const texDe = (raices) => { const s = new Set(); for (const r of raices) r?.traverse?.((o) => { for (const m of [].concat(o.material || [])) for (const k of MAPAS) { const t = m.uniforms?.[k]?.value; if (t?.isTexture) s.add(t); } }); return s; };
const geoDe = (raices) => { const s = new Set(); for (const r of raices) r?.traverse?.((o) => { if (o.geometry) s.add(o.geometry); }); return s; };
const suyas = (t) => t.name?.includes('#') && t.source?.data?.width > 1;
export const megas = (raices) => { let b = 0; for (const t of texDe(raices)) if (!fuera.has(t)) b += (t.source?.data?.width || 0) * (t.source?.data?.height || 0) * (t.isCompressedTexture ? 1 : 4) * 1.33; for (const g of geoDe(raices)) for (const a of [...Object.values(g.attributes), g.index]) b += a?.array?.byteLength || 0; return Math.round(b / 1e6); };

export function suelta(raices, guarda = []) {
  const no = texDe(guarda), noG = geoDe(guarda); let n = 0;
  for (const t of texDe(raices)) { if (no.has(t) || fuera.has(t) || !propias.has(t) || !suyas(t)) continue; const w = t.source.data.width; soltarCopia(t); t.dispose(); fuera.set(t, w); n++; }
  for (const g of geoDe(raices)) if (!noG.has(g) && propiasG.has(g)) g.dispose(); return n;
}
async function leer() { const por = new Map(); for (const u of URLS) await saca(u, por); return por; }
async function saca(u, por) { const d = await (await fetch(u, { cache: 'no-cache' })).arrayBuffer(), v = new DataView(d), n = v.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(d, 20, n))); for (const im of J.images || []) { const b = J.bufferViews[im.bufferView]; por.set(`${im.name || ''}#${b.byteLength}`, new Blob([new Uint8Array(d, 28 + n + (b.byteOffset || 0), b.byteLength)], { type: im.mimeType })); } vacia(d); }
export async function traer(raices) {
  // las comprimidas se guardan en memoria y vuelven al momento; las demás hay que leerlas otra vez del archivo
  const todas = [...texDe(raices)].filter((t) => fuera.has(t)), faltan = todas.filter((t) => !reponer(t) || !fuera.delete(t)); if (!faltan.length) return todas.length;
  const por = await (leyendo ||= leer().finally(() => setTimeout(() => { leyendo = null; }, 4000)));
  await Promise.all(faltan.map(async (t) => { const b = por.get(t.name), w = fuera.get(t); if (!b || w === undefined) return; if (await releer(t, b, w, () => fuera.has(t))) fuera.delete(t); }));
  return todas.length;
}
