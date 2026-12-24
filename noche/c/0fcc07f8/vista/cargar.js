// Carga de GLB con caché, progreso y reintento. cargar('sub') → gltf de modelos/sub.glb. Si falta, rechaza y avisa una sola vez.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { prepararCapas } from '../arte/comun/capas.js';

const raiz = new URL('../', import.meta.url).href;
const gltfs = new Map(), texturas = new Map(), pesos = new Map(), oyentes = new Set();
const lector = new GLTFLoader();
let anisotropia = 4;
export const ponerAnisotropia = (n) => { anisotropia = n; };

// Tope de tamaño de las imágenes, según la calidad con la que se arranca: { color, resto }. Las de los cuerpos (se miran de cerca) van con el de color.
// El muñeco de los jugadores, en un solo sitio: para cambiarlo, otro .glb con los mismos huesos y los mismos nombres de animación que buzo.glb
// 'trasto' (los chismes con patas) o 'buzo'. Para comparar sin tocar nada: ?personaje=buzo
export const PERSONAJE = new URLSearchParams(globalThis.location?.search || '').get('personaje') || 'trasto';
// Los Trastos son tres cuerpos (bidón, botella de aire y caldera zancuda) y llevan sus propias manos; a cada jugador le toca el cuerpo de su puesto: CUERPOS[i % 3]
export const CUERPOS = PERSONAJE === 'trasto' ? ['trasto', 'trasto-botella', 'trasto-caldera'] : [PERSONAJE], MANOS = PERSONAJE === 'trasto' ? 'manos-trasto' : 'manos';
const MAPAS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'], DE_CERCA = new Set(['eco', ...CUERPOS, MANOS]);
let tope = { color: 4096, resto: 4096, luz: 4096, fuera: 4096 }; export const ponerTope = (t) => { tope = t; };
// Las imágenes se leen, se encogen y se comprimen en un hilo aparte (hilo-imagenes.js). La comprimida ocupa la cuarta parte en la tarjeta.
// Lo que ya no se va a leer se vacía a mano: el navegador tarda en recogerlo y, precargando un pecio, llegaban a juntarse más de 100 MB
export const vacia = (b) => { try { if (b?.byteLength) b.transfer?.(0); } catch { /* ya se recogerá */ } };
// Dos interruptores: todas, o solo las de las cinemáticas (así se guardan y no se releen) y las de las salas, menos las láminas con texto.
// En alta quedan sin comprimir lo que se mira de cerca (manos, Eco, buzos, objetos, textos) y los mapas de luz
const DE_CINE = new Set(['mar', 'fuera']), DE_SALAS = { has: (n) => !DE_CINE.has(n) && !DE_CERCA.has(n) && n !== 'objetos' }, CON_TEXTO = /(^|\/)(papel|cosas)_\w+\.\w+$/;
let comprime = false, comprimeSalas = false; export const ponerCompresion = (todas, salas = todas) => { comprime = todas; comprimeSalas = salas; if (todas || salas) for (const h of abre()) h.postMessage({ prepara: true }); };
// convierte la textura en una comprimida: sus niveles ya vienen hechos. close() suelta la copia, como en un ImageBitmap
function viste(t) {
  const c = t.source.data; if (!c?.niveles || t.isCompressedTexture) return t;
  Object.setPrototypeOf(t, THREE.CompressedTexture.prototype); t.isCompressedTexture = true; t.format = THREE.RGBA_BPTC_Format; t.generateMipmaps = false; t.mipmaps = c.niveles; return t;
}
const deHilo = ({ w, h, niveles, datos, mini }) => { const N = niveles.map(([width, height, en]) => ({ width, height, data: new Uint8Array(datos, en, ((width + 3) >> 2) * ((height + 3) >> 2) * 16) })); return { width: w, height: h, mini, niveles: N, close() { for (const x of N) x.data = null; if (!this.guarda) vacia(datos); } }; };
let hilos = null, turnoHilo = 0; const vistas = { pedidas: 0, hechas: 0 }; const esperan = new Map();
const abre = () => (hilos ||= Array.from({ length: 2 }, () => { const w = new Worker(new URL('./hilo-imagenes.js', import.meta.url)); w.dentro = 0; w.onmessage = ({ data: { n, i, c, mal } }) => { const e = esperan.get(n); esperan.delete(n); w.dentro--; reparte(); if (mal) e.mal(new Error(mal)); else e.bien(i || deHilo(c)); vistas.hechas++; progreso(); recoge(); }; return w; }));
// sin nada que leer durante un rato, los hilos se cierran: cada uno guarda memoria suya en la tarjeta. Se vuelven a abrir solos
let cierre = 0; function recoge() { clearTimeout(cierre); if (!esperan.size && !cola.length) cierre = setTimeout(() => { if (esperan.size || cola.length || !hilos) return; for (const w of hilos) w.terminate(); hilos = null; }, 8000); }
// cada hilo tiene como mucho cuatro a la vez; el resto espera aquí, donde lo urgente (una cinemática que ya está en negro) puede pasar delante
const cola = []; function reparte() { if (!cola.length) return; const [h] = abre().slice().sort((a, b) => a.dentro - b.dentro); if (h.dentro > 3) return; const { p, ...e } = cola.shift(); esperan.set(p.n, e); h.dentro++; h.postMessage(p); reparte(); }
function imagen(url, max, srgb, bc = comprime, urge = false) {
  return new Promise((bien, mal) => { const q = { p: { n: ++turnoHilo, url, max, srgb: !!srgb, bc }, bien, mal, urge }; vistas.pedidas++; const i = urge ? cola.findIndex((x) => !x.urge) : -1; if (i < 0) cola.push(q); else cola.splice(i, 0, q); reparte(); });
}
// se cuela delante de las extensiones de GLTFLoader para pedir cada imagen con su tope
let leyendo = '';
lector.pluginCallbacks.unshift((parser) => {
  const nombre = leyendo, J = parser.json, color = new Set((J.materials || []).map((m) => m.pbrMetallicRoughness?.baseColorTexture?.index)), fuente = (i) => J.textures[i].extensions?.EXT_texture_webp?.source ?? J.textures[i].source, deColor = new Set([...color].filter((i) => i != null).map(fuente)), brillan = new Set((J.materials || []).map((m) => m.emissiveTexture?.index).filter((i) => i != null).map(fuente));
  return { name: 'imagenes_a_su_tamano', loadTexture(i) {
    const f = fuente(i), max = DE_CERCA.has(nombre) ? tope.color : DE_CINE.has(nombre) ? tope.fuera : deColor.has(f) ? tope.color : tope.resto;
    return parser.loadTextureImage(i, f, { isImageBitmapLoader: true, load(url, bien, _, mal) { imagen(new URL(url, location.href).href, max, deColor.has(f) || brillan.has(f), comprime || (comprimeSalas && (DE_CINE.has(nombre) || (DE_SALAS.has(nombre) && !CON_TEXTO.test(J.images[f].uri || ''))))).then(bien, mal); } }).then((t) => { if (!t) return t; const d = t.source.data; if (d?.niveles && DE_CINE.has(nombre) && !guardadas.has(t.source)) { d.guarda = true; guardadas.set(t.source, d.niveles.map((x) => ({ ...x }))); } return viste(t); });
  } };
});
// ya está en la tarjeta: la copia de la memoria sobra (se guarda solo el tamaño). Sin dataReady, three no intenta subirla vacía si alguien la dibuja antes de releer()
export function soltarCopia(t) { const i = t.source?.data; if (i?.close && i.width) { t.source.data = { width: i.width, height: i.height }; t.source.dataReady = false; i.close(); } }

// Las de las cinemáticas se sueltan de la tarjeta y vuelven varias veces. Comprimidas ocupan poco: se guardan aquí, y volver es inmediato, sin leer el archivo ni esperar a los hilos.
// reponer(t): true si la ha vuelto a llenar; false si no se guardó (sin comprimir) y hay que usar releer()
const guardadas = new WeakMap();
export function reponer(t) {
  const g = t.isCompressedTexture && guardadas.get(t.source); if (!g || t.mipmaps.length !== g.length) return false;
  const M = t.mipmaps; g.forEach((x, i) => Object.assign(M[i], x)); t.source.data = { width: g[0].width, height: g[0].height, niveles: M, close() { for (const x of M) x.data = null; } }; t.source.dataReady = true; t.needsUpdate = true; return true;
}
export const megasGuardadas = (ts) => { let b = 0; const v = new Set(); for (const t of ts) { const g = guardadas.get(t.source); if (g && !v.has(g)) { v.add(g); for (const x of g) b += x.data.byteLength; } } return b / 1048576; };
// vuelve a llenar una textura que se soltó con soltarCopia + dispose, comprimida si lo era: blob es su archivo y ancho su tope. sigue(): si dice que no, ya no hace falta
export async function releer(t, blob, ancho, sigue = () => true) {
  const url = URL.createObjectURL(blob); let d; try { d = await imagen(url, ancho, t.colorSpace === THREE.SRGBColorSpace, !!t.isCompressedTexture, true); } finally { URL.revokeObjectURL(url); }
  if (!sigue()) { d.close(); return false; }
  t.source.data = d; if (d.niveles && t.mipmaps.length === d.niveles.length) { d.niveles.forEach((x, i) => Object.assign(t.mipmaps[i], x)); const c = d.close; d.close = () => { for (const x of t.mipmaps) x.data = null; c(); }; d.niveles = t.mipmaps; }   // en el sitio: las copias de esta textura comparten los niveles
  else if (d.niveles) t.mipmaps = d.niveles; else if (t.isCompressedTexture) { Object.setPrototypeOf(t, THREE.Texture.prototype); t.isCompressedTexture = false; t.format = THREE.RGBAFormat; t.generateMipmaps = true; t.mipmaps = []; }
  t.source.dataReady = true; t.needsUpdate = true; return true;
}

// para las pruebas: con globalThis.__pasos = [] se apunta lo que tarda cada paso
export function paso(n, f) { const M = globalThis.__pasos, a = performance.now(), r = f(); if (M) M.push([n, +(performance.now() - a).toFixed(1), '']); return r; }

// deja pasar un cuadro: lo encadenado con await corre todo seguido y para el juego
export const pausa = () => new Promise((r) => setTimeout(r, 0));

function progreso() {
  let c = 0, t = 0; for (const p of pesos.values()) { c += p.c; t += p.t; }
  const f = (t ? Math.min(1, c / t) : 1) * 0.7 + (vistas.pedidas ? 0.3 * vistas.hechas / vistas.pedidas : 0); for (const o of oyentes) o(f);
}
export const alProgreso = (f) => { oyentes.add(f); return () => oyentes.delete(f); };

// Una sola copia en la tarjeta de cada imagen, aunque venga en varios GLB. Se reconoce por su archivo o, si va dentro, por nombre y peso:
// así «madera_n» del barco y «madera_n» de los pecios no se confunden.
const unicas = new Map();   // clave → { t, de: Set de GLB que la usan }
function repetidas({ scene, parser }, nombre) {
  const J = parser.json, marca = new Map(), sobran = new Set(), quedan = new Set(); for (const [o, a] of parser.associations) if (o?.isTexture && a?.textures != null) { const d = J.textures[a.textures], i = d.extensions?.EXT_texture_webp?.source ?? d.source, im = J.images[i]; marca.set(o, im.uri || `${im.name || ''}#${J.bufferViews[im.bufferView]?.byteLength}`); }
  scene.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) for (const k of MAPAS) { const t = m[k]; if (!t) continue; const n = marca.get(t); if (!n) continue; t.name = n; const c = `${n}|${t.channel}|${t.repeat.x},${t.repeat.y}|${t.offset.x},${t.offset.y}|${t.wrapS}|${t.colorSpace}`; let u = unicas.get(c); if (!u) unicas.set(c, (u = { t, de: new Set() })); u.de.add(nombre); quedan.add(u.t.source); if (u.t !== t) { m[k] = u.t; sobran.add(t.source); } } });
  for (const f of sobran) if (!quedan.has(f)) f.data?.close?.();
}
// Los vértices de los GLB apretados vienen entrelazados y con tipos distintos: three subiría el bloque entero una vez por cada atributo (cuatro copias).
// Se separan, cada uno con su sitio justo; los de tres números llevan un cuarto de relleno porque la tarjeta los quiere de cuatro en cuatro bytes.
function separa(escena) {
  const hechos = new Map(), v = new Set(), viejos = new Set(), siguen = new Set(); escena.traverse((o) => {
    const g = o.geometry; if (!g || v.has(g)) return; v.add(g);
    for (const [k, a] of Object.entries(g.attributes)) { if (!a.isInterleavedBufferAttribute || a.data.isInstancedInterleavedBuffer) continue; let q = hechos.get(a);
      if (!q) { const { array, stride } = a.data, n = a.itemSize, corto = array.BYTES_PER_ELEMENT < 4, m = corto && n === 3 ? 4 : n, x = new array.constructor(a.count * m); for (let i = 0, j = a.offset, r = 0; i < a.count; i++, j += stride, r += m) for (let c = 0; c < n; c++) x[r + c] = array[j + c]; q = new THREE.BufferAttribute(x, m, a.normalized); q.name = a.name; hechos.set(a, q); viejos.add(array.buffer); }
      g.setAttribute(k, q); }
    for (const a of [...Object.values(g.attributes), g.index, ...Object.values(g.morphAttributes).flat()]) if (a) siguen.add((a.data || a).array.buffer);
  }); for (const b of viejos) if (!siguen.has(b)) vacia(b);
}
// capas.js guarda por su cuenta las imágenes con nombre, y así no se soltarían nunca las de un pecio: se le pasan sin él (aquí ya van sin repetir)
function capas(escena) { const n = new Map(); escena.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k of MAPAS) if (m[k]?.name) { n.set(m[k], m[k].name); m[k].name = ''; } }); prepararCapas(escena, anisotropia); for (const [t, x] of n) t.name = x; }

// Al publicar, los modelos van también comprimidos: modelos/gz.json dice cuáles y cuánto pesan. En la carpeta de desarrollo no está, y se bajan los normales.
let comprimidos = null; const deGz = () => (comprimidos ||= fetch(`${raiz}../../modelos/gz.json`, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})));

export function cargar(nombre) {
  if (gltfs.has(nombre)) return gltfs.get(nombre);
  const url = `${raiz}../../modelos/${nombre}.glb`, p = { c: 0, t: 1 }; pesos.set(nombre, p);
  const promesa = (async () => {
    const gz = (await deGz())[`${nombre}.glb`], r = await fetch(gz ? url + '.gz' : url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`falta modelos/${nombre}.glb (${r.status})`);
    p.t = gz || Number(r.headers.get('content-length')) || 8e6;
    const lee = r.body.getReader(), trozos = []; let n = 0;
    for (;;) { const { done, value } = await lee.read(); if (done) break; trozos.push(value); n += value.length; p.c = Math.min(n, p.t); progreso(); }
    p.c = p.t; progreso();
    let b = new Blob(trozos); for (const x of trozos) vacia(x.buffer); const c = new Uint8Array(await b.slice(0, 2).arrayBuffer()); if (c[0] === 0x1f && c[1] === 0x8b) b = new Response(b.stream().pipeThrough(new DecompressionStream('gzip')));   // si el servidor ya lo ha abierto, llega normal
    const datos = await b.arrayBuffer(); leyendo = nombre; const gltf = await lector.parseAsync(datos, `${raiz}../../modelos/`); vacia(datos); vacia(gltf.parser.extensions.KHR_binary_glTF?.body);
    gltf.scene.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = anisotropia; });
    await pausa(); paso('repetidas', () => repetidas(gltf, nombre)); await pausa(); paso('separa', () => separa(gltf.scene)); await pausa(); paso('capas', () => capas(gltf.scene)); return { scene: gltf.scene, animations: gltf.animations, userData: gltf.userData };   // sin el lector, que retiene el archivo entero
  })();
  promesa.catch((err) => { gltfs.delete(nombre); p.c = p.t; progreso(); console.warn(`[vista] ${err.message}: sigo sin él`); });
  gltfs.set(nombre, promesa); return promesa;
}
// suelta un lugar que ya no se va a pisar: su GLB, sus mapas de luz y las texturas que no use nadie más
export function olvidar(nombre) {
  gltfs.delete(nombre); pesos.delete(nombre);
  for (const [k, p] of texturas) if (k.startsWith(nombre + '-')) { texturas.delete(k); p.then((x) => { if (x) { x.dispose(); x.source.data?.close?.(); } }); }
  for (const [k, u] of unicas) if (u.de.delete(nombre) && !u.de.size) { u.t.dispose(); u.t.source.data?.close?.(); unicas.delete(k); }
}

// Mapa de luz de una sala: .webp y, si no, .jpg/.png. Devuelve null si no hay.
export function cargarLuz(lugar, sala) {
  const clave = `${lugar}-${sala}`; if (texturas.has(clave)) return texturas.get(clave);
  const promesa = (async () => {
    for (const ext of ['webp', 'jpg']) {
      try {
        const img = await imagen(`${raiz}../../modelos/luz/${clave}.${ext}`, tope.luz, true);
        const t = new THREE.Texture(img); t.flipY = false; t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; viste(t); t.needsUpdate = true;
        return t;
      } catch { /* siguiente formato */ }
    }
    return null;
  })();
  texturas.set(clave, promesa); return promesa;
}
