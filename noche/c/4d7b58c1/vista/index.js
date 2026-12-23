// Vista: monta los lugares, decide qué se ve, reparte la luz y saca la imagen. API en docs/CONTRATO.md. Además, para el cine y las pruebas:
//   vista.camaraLibre(true)  pintar() deja de mover la cámara (la lleva otro)      vista.acabado.f.<uniforme>.value  ajustes de imagen (uFundido, uExpo…)
//   vista.extra(obj)         algo que siempre se ve (mar, bichos)                   vista.medidas()  cifras de rendimiento
//   vista.salpicar(x, z, f)  ondas y agua en el pozo                                vista.sinSalas(true)  esconde el barco (planos de fuera)
import * as THREE from 'three';
import { pausa, paso, olvidar, ponerTope, ponerCompresion, cargar, cargarLuz, alProgreso, ponerAnisotropia } from './cargar.js';
import { G, vivificar, salaNueva, Resaltador, nulo } from './superficies.js';
import { Luces, LUZ } from './luces.js';
import { crearCalentador } from './calentar.js';
import { Acabado } from './acabado.js';
import { Particulas, GOTA } from './particulas.js';
import { Espejo, Pozo, Inundacion, Chorros, alturaAgua } from './agua.js';
import { Fuegos } from './fuego.js';
import { visibles, rayo, salaEn, distancias, dentro } from './visibilidad.js';
import { levantar } from './sala-prueba.js';
import { Piezas } from './piezas.js';
import { Danos } from './danos.js';
import { Sucesos } from './sucesos.js';
import { crearApuntar } from './apuntar.js';
import { Noche, ponPiezas, esVuelta } from './noche.js';
import { Velo } from './velo.js';

const raiz = new URL('../', import.meta.url).href;
const ALTURA = { pie: 1.62, corre: 1.6, agachado: 1.02, gatas: 0.55 };
const esDirect3D = (r) => { try { const gl = r.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); return /direct3d|d3d\d/i.test(String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); } catch { return false; } };
export const NIVELES = [
  { nombre: 'baja', escala: 0.62, pixeles: 1.3e6, muestras: 0, medio: false, puntos: 2, otras: 1, sombra: 512, espejo: 0, pasos: 0, polvo: 250, luz: 512 },
  { nombre: 'media', escala: 0.80, pixeles: 2.1e6, muestras: 2, medio: true, divide: 3, puntos: 3, otras: 2, sombra: 1024, espejo: 0, pasos: 8, polvo: 500 },
  { nombre: 'alta', escala: 1, pixeles: 2.1e6, muestras: 4, medio: true, divide: 2, puntos: 4, otras: 3, sombra: 1536, espejo: 3, pasos: 12, polvo: 800 },
  { nombre: 'máxima', escala: 1, pixeles: 3.7e6, muestras: 4, medio: true, divide: 2, puntos: 4, otras: 3, sombra: 2048, espejo: 2, pasos: 16, polvo: 900 },
];

export async function crearVista(contenedor, { calidad = 2, alCargar, mapas = {}, automatica = true, modulos = true, porDetras = false } = {}) {
  const t0 = performance.now(), fases = [], marca = (n) => fases.push([n, Math.round(performance.now() - t0)]);
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false; renderer.setClearColor(0x000000, 1);
  Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' }); contenedor.appendChild(renderer.domElement); ponerAnisotropia(Math.min(calidad < 1 ? 2 : 8, renderer.capabilities.getMaxAnisotropy())); { const bc = renderer.extensions.has('EXT_texture_compression_bptc'); ponerCompresion(bc && calidad < 2, bc); } ponerTope([{ color: 512, resto: 256, luz: 512, fuera: 256 }, { color: 1024, resto: 512, luz: 512, fuera: 512 }, { color: 1024, resto: 1024, luz: 1024, fuera: 1024 }, { color: 2048, resto: 1024, luz: 1024, fuera: 1024 }][Math.max(0, Math.min(3, calidad | 0))]);
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(74, 1, 0.045, 90); camara.rotation.order = 'YXZ'; escena.add(camara); escena.background = new THREE.Color(0, 0, 0);
  const luces = new Luces(escena), acabado = new Acabado(renderer), espejo = new Espejo(), pozo = new Pozo(espejo), inund = new Inundacion(espejo), part = new Particulas(1800, 900), chorros = new Chorros(), fuegos = new Fuegos(), piezas = new Piezas(), resaltador = new Resaltador();
  for (const k of ['uPunto', 'uPuntoC', 'uFoco', 'uFocoD', 'uFocoC']) acabado.mMedio.uniforms[k] = LUZ[k];
  escena.add(pozo.malla, inund.malla, chorros.malla, fuegos.malla, part.grupo); pozo.malla.visible = false;
  const pmrem = new THREE.PMREMGenerator(renderer), cuboRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: false }), cubo = new THREE.CubeCamera(0.05, 30, cuboRT);
  const vacia = new THREE.Scene(); vacia.background = new THREE.Color(0.012, 0.014, 0.013); cubo.update(renderer, vacia); const envNeutro = pmrem.fromCubemap(cuboRT.texture).texture;
  escena.environment = envNeutro;   // del mismo tamaño que las fotos de las salas: si no, al cambiar de una a otra se recompila

  let nivel = Math.max(0, Math.min(3, calidad | 0));
  // El suavizado no cambia en toda la partida (cambiarlo obliga a la tarjeta a prepararlo todo otra vez), salvo en socorro(). En Windows (Direct3D) va sin él: cada cuadro habría que
  // resolver también la profundidad, y con una Intel integrada «media» iba a 2 imágenes por segundo. Para medirlo allí: ?muestras=0|2|4 y ?medio=0|1 (el pase de oclusión y aire)
  const P_ = new URLSearchParams(globalThis.location?.search || ''), d3d = esDirect3D(renderer), pideM = P_.get('muestras'), pideMedio = P_.get('medio'); let MUESTRAS = pideM != null && pideM !== '' ? Math.max(0, Math.min(4, +pideM | 0)) : d3d ? 0 : NIVELES[nivel].muestras;
  let escala = 1, libre = false, sinSalas = false, temblor = 0, t = 0, actual = null, expo = 1, ultimo = null, cuadro = 0, mojadoDe = 0, cubierto = false;
  const lugares = new Map(), extras = new Set(), v = new THREE.Vector3(), tronco = new THREE.Frustum(), mTronco = new THREE.Matrix4(), esfera = new THREE.Sphere();
  const { calentar, hechos, tarjeta } = crearCalentador({ renderer, escena, camara, luces, muestras: () => MUESTRAS });
  const mapaDe = async (id) => { if (!mapas[id]) { const r = await fetch(`${raiz}datos/mapas/${id}.json`); if (!r.ok) throw new Error(`sin mapa ${id}`); mapas[id] = await r.json(); } return mapas[id]; };
  const nombreDe = (o) => o.userData?.name || o.name || '';

  // ---- un lugar: del GLB (o de la sala de prueba) a salas con su material, piezas, lámparas
  // si al GLB le faltan salas, se ponen las de prueba en su sitio: el barco se puede recorrer entero mientras llega
  function completar(modelo, mapa) {
    const hay = new Set(); modelo.traverse((o) => { const p = nombreDe(o).split(':'); if (p[0] === 'sala' || p[0] === 'puerta' || p[0] === 'cosa') hay.add(p[0] + ':' + p[1]); if (p[0] === 'agua') o.visible = false; });
    const faltan = mapa.salas.filter((s) => !hay.has('sala:' + s.id)); if (!faltan.length) return; if (porDetras) throw new Error(`${mapa.id}.glb no trae ${faltan.map((s) => s.id).join(', ')}`); console.warn(`[vista] ${mapa.id}: salas de prueba en ${faltan.map((s) => s.id).join(', ')}`);
    const no = new Set(faltan.map((s) => s.id)), otro = levantar({ ...mapa, salas: faltan, cosas: mapa.cosas.filter((c) => no.has(c.sala)) });
    for (const o of [...otro.children]) { const p = o.name.split(':'); if ((p[0] === 'puerta' || p[0] === 'cosa') && hay.has(p[0] + ':' + p[1])) continue; if (p[0] === 'puertas' && hay.has('puerta:' + p[1])) continue; modelo.add(o); }
  }
  async function montar(id) {
    if (lugares.has(id)) return lugares.get(id);
    const prom = (async () => {
      const mapa = await mapaDe(id); let modelo, propio = false; try { const g = await cargar(id); modelo = g.scene; completar(modelo, mapa); } catch (err) { if (porDetras) throw err; modelo = levantar(mapa); propio = true; }
      await pausa();
      const L = { id, mapa, propio, grupo: new THREE.Group(), salas: new Map(), trozos: [], piezas: new Map(), lamparas: [], dist: paso('distancias', () => distancias(mapa)), porCapturar: [] }; L.grupo.name = 'lugar:' + id; L.grupo.add(modelo); modelo.updateMatrixWorld(true);
      for (const s of mapa.salas) { const S = salaNueva(s.id, s); S.env = envNeutro; S.nivel = 1; L.salas.set(s.id, S); buscarCentro(L, S); }
      await pausa();
      await Promise.all(mapa.salas.map(async (s) => { const S = L.salas.get(s.id); const l = propio ? null : await cargarLuz(id, s.id); if (l) { S.mapaLuz = l; await pausa(); S.uMedia.value = paso('media', () => mediaDe(l)) * S.horno; } else { S.uMedia.value = 0.35; S.uDifusa.value = 1; } }));
      const salaDe = new Map(); for (const c of [...mapa.cosas, ...(mapa.escondites || [])]) salaDe.set(c.id, c.sala); const puertaDe = new Map(mapa.puertas.map((p) => [p.id, p]));
      const visita = (o, hereda) => {
        const n = nombreDe(o), p = n.split(':'); let de = hereda; if (n.includes(':')) o.name = n;
        if (p[0] === 'sala') de = { salas: [p[1]], fija: true }; else if (p[0] === 'cosa' || p[0] === 'escondite') { de = { salas: [salaDe.get(p[1])].filter(Boolean), pieza: o }; L.piezas.set(n, o); } else if (p[0] === 'puerta') { de = { salas: puertaDe.get(p[1])?.salas || [], pieza: o }; L.piezas.set(n, o); } else if (p[0] === 'mejora' || p[0] === 'dano') de = { salas: de?.salas, fija: true, si: n }; else if (p[0] === 'menudo') de = { ...de, menudo: true }; else if (p[0] === 'estado') de = { ...de, si: `${n}|${de?.pieza?.name.split(':')[1] || ''}` }; else if (o.userData?.salas) de = { salas: o.userData.salas, fija: true };
        if (p[0] === 'agua') return;   // el agua la pinta agua.js
        if (p[0] === 'luz') { const x = o.userData || {}; o.getWorldPosition(v); L.lamparas.push({ pos: v.clone(), color: Array.isArray(x.color) ? new THREE.Color(...x.color) : new THREE.Color(x.color || '#ffc073'), cd: +(x.fuerza ?? 4) * (id === 'sub' ? 1.5 : 1), sala: p[1], tipo: x.tipo || 'punto', gen: !!x.gen, extras: x }); }
        if (o.isLight) o.visible = false;
        if (o.isMesh) {
          let ss = de?.salas; if (!ss?.length) { o.geometry.computeBoundingBox(); o.geometry.boundingBox.getCenter(v).applyMatrix4(o.matrixWorld); ss = [salaEn(mapa, v.x, v.z)?.id]; }
          const S = L.salas.get(ss[0]) || L.salas.values().next().value, uno = (m) => { const k = `${m.uuid}|${S.id}|${de?.fija ? 1 : 0}`; return (L.mats ||= new Map()).get(k) || (L.mats.set(k, vivificar(m, S, { luz: !!de?.fija && !!o.geometry.attributes.uv1, viva: !!de?.fija })), L.mats.get(k)); };
          o.material = Array.isArray(o.material) ? o.material.map(uno) : uno(o.material); const tr = [].concat(o.material).some((m) => m.transparent); o.castShadow = !tr && !de?.menudo; o.receiveShadow = true; L.trozos.push({ o, salas: ss, si: de?.si, menudo: !!de?.menudo, sombra: o.castShadow }); if (de?.si) (L.condicion ||= new Set()).add(de.si);
        }
        for (const h of [...o.children]) visita(h, de);
      };
      await pausa(); paso('visita ' + id, () => visita(modelo, null)); L.porCapturar = mapa.salas.map((s) => s.id); L.grupo.visible = false; escena.add(L.grupo); paso('piezas', () => piezas.montar(L)); return L;
    })();
    lugares.set(id, prom); prom.then((L) => { prom.L = L; }, () => lugares.delete(id)); return prom;
  }
  function buscarCentro(L, S) { const { r } = S, d = L.dist; let mejor = -1, bx = 0, bz = 0; const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; for (let x = r.x0 + 0.2; x < r.x1; x += 0.2) for (let z = r.z0 + 0.2; z < r.z1; z += 0.2) { const i = Math.floor((x - d.x0) * 10), j = Math.floor((z - d.z0) * 10), q = d.datos[(j * d.w + i) * 4] - 9 * Math.hypot(x - cx, z - cz); if (d.datos[(j * d.w + i) * 4] > 30 && q > mejor) { mejor = q; bx = x; bz = z; } } S.uCajaPos.value.set(mejor < 0 ? cx : bx, r.alto * 0.6, mejor < 0 ? cz : bz); }
  function mediaDe(tex) { try { let d = tex.image.mini; if (!d) { const c = new OffscreenCanvas(16, 16), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(tex.image, 0, 0, 16, 16); d = x.getImageData(0, 0, 16, 16).data; } let s = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const l = -Math.log(1 - Math.min(0.99, Math.pow((d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1) / 255, 2.2))) / 1.15; if (l > 0.0005) { s += l; n++; } } return n ? s / n : 0.05; } catch { return 0.1; } }

  // Las seis caras se pintan en un lienzo como el de la escena y se copian al cubo: así no hay que preparar cada material también para el cubo
  let cara = null; function foto() {
    if (!cara) { cara = new THREE.WebGLRenderTarget(128, 128, { type: THREE.HalfFloatType, generateMipmaps: false, samples: MUESTRAS }); cara.depthTexture = new THREE.DepthTexture(128, 128); cara.depthTexture.type = THREE.FloatType; }
    const gl = renderer.getContext(), P = renderer.properties, antes = renderer.getRenderTarget(); cubo.children.forEach((c, i) => { renderer.setRenderTarget(cara); renderer.render(escena, c); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, P.get(cara).__webglFramebuffer); renderer.state.bindTexture(gl.TEXTURE_CUBE_MAP, P.get(cuboRT.texture).__webglTexture); gl.copyTexSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, 0, 0, 0, 0, 0, 128, 128); });
    renderer.state.unbindTexture(); renderer.setRenderTarget(antes);
  }
  // reflejos de cada sala: una foto en redondo con sus propias lámparas, de una en una
  function capturar(L, id) {
    const S = L.salas.get(id), ocul = [part.grupo, pozo.malla, ...(actual && actual !== L ? [actual.grupo] : []), inund.malla, chorros.malla, fuegos.malla, ...extras].map((o) => [o, o.visible]); ocul.forEach(([o]) => { o.visible = false; }); const vis = L.trozos.map((q) => q.o.visible); L.trozos.forEach((q) => { q.o.visible = q.salas.includes(id) && (!q.si || !!L.puesto?.has(q.si)); });
    const gu = S.uBrillo.value.clone(); S.uBrillo.value.setRGB(1, 1, 1); const lu = [luces.linterna, luces.sirena, ...luces.otras].map((l) => [l, l.intensity]); lu.forEach(([l]) => { l.intensity = 0; }); const pt = luces.puntos.map((p) => [p.intensity, p.position.clone(), p.color.clone()]), fi = luces.fichasDe(L).filter((f) => f.sala === id);
    luces.puntos.forEach((p, i) => { const f = fi[i]; p.intensity = f ? f.cd : 0; if (f) { p.position.copy(f.pos); p.color.copy(f.color); } }); for (const m of S.brillan) m.emissiveIntensity = m.userData.brilla; const sa = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; const g = L.grupo.visible; L.grupo.visible = true;
    cubo.position.copy(S.uCajaPos.value); cubo.updateMatrixWorld(); foto(); const rt = pmrem.fromCubemap(cuboRT.texture); S.envRT?.dispose(); S.envRT = rt; S.env = rt.texture; const rebote = S.mapaLuz ? 1 : L.id === 'sub' ? 2.2 : 1.3; for (const m of S.materiales) { m.envMap = rt.texture; m.envMapIntensity = rebote; }   // sin mapa horneado, una sola foto se queda corta de rebotes
    L.grupo.visible = g; renderer.shadowMap.autoUpdate = sa; S.uBrillo.value.copy(gu); lu.forEach(([l, i]) => { l.intensity = i; }); luces.puntos.forEach((p, i) => { p.intensity = pt[i][0]; p.position.copy(pt[i][1]); p.color.copy(pt[i][2]); }); L.trozos.forEach((q, i) => { q.o.visible = vis[i]; }); ocul.forEach(([o, x]) => { o.visible = x; });
  }
  // las mallas del lugar ya están en la tarjeta y nadie vuelve a leerlas: fuera su copia de la memoria
  function soltarMallas(L) { if (L.id === 'sub' && ![...(L.condicion || [])].some((x) => x.startsWith('dano:'))) return;   // mis garras de reserva sí las leen
    for (const { o } of L.trozos) { const g = o.geometry; if (o.isSkinnedMesh || g.userData.suelta) continue; g.userData.suelta = true; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingBox) g.computeBoundingBox(); for (const a of [...Object.values(g.attributes), g.index]) { const d = a?.isInterleavedBufferAttribute ? a.data : a; if (d?.array?.length) d.array = new d.array.constructor(0); } } }
  // montado, compilado, subido y con las fotos de sus salas hechas: se puede entrar sin tirones. Jugando va a trocitos
  function preparar(id, prisa = false) {
    { const v = lugares.get(id)?.L; if (id === 'cota400' && v?.listo && v !== actual && !!v.vuelta !== esVuelta(ultimo)) soltar(v); }   // la Cota de otra visita: vestida no sirve para la primera, ni al revés
    return montar(id).then((L) => (L.listo ||= (async () => {
      paso('noche', () => noche.vestir(L, ultimo));
      await calentar(L.grupo, { prisa, mas: [...L.salas.values()].map((S) => S.mapaLuz).filter((x) => x?.source.data?.close) }); L.tibias = null; paso('soltarMallas', () => soltarMallas(L)); while (L.porCapturar.length && lugares.has(id)) { const s = L.porCapturar.shift(); paso('captura ' + s, () => capturar(L, s)); await new Promise((r) => setTimeout(r, prisa === true ? 0 : 30)); }
      return L; })()));
  }
  // el pecio ya visitado se suelta al zarpar, antes de precargar el siguiente
  const MAPAS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap'];
  function soltar(L) {
    escena.remove(L.grupo); lugares.delete(L.id);
    L.grupo.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const m of [].concat(o.material)) m.dispose(); } }); for (const s of L.salas.values()) s.envRT?.dispose(); olvidar(L.id);
  }
  function activar(L) {
    if (L.id !== 'sub') L.visto = true;
    if (actual === L) return; if (actual) actual.grupo.visible = false; actual = L; luces.delLugar(L); inund.lugar(L.mapa, L.dist); G.uMarca.value = -9; const h = L.mapa.solidos?.find((s) => /agujero/.test(s.id)) || null, ent = (L.mapa.entradas || []).find((x) => x.tipo === 'pozo');
    L.pozo = null; if (ent) { const nodo = L.piezas.get('cosa:pozo'), x = nodo?.userData || {}; L.pozo = { x: h ? (h.x0 + h.x1) / 2 : ent.x, z: h ? (h.z0 + h.z1) / 2 : ent.z, y: +(x.agua ?? 0.10), r: +(x.radio ?? 0.925), sala: salaEn(L.mapa, ent.x, ent.z)?.id }; pozo.u.uC.value.set(L.pozo.x, L.pozo.y, L.pozo.z, L.pozo.r); pozo.malla.position.set(L.pozo.x, L.pozo.y, L.pozo.z); pozo.malla.scale.setScalar(L.pozo.r); }
    danos.montar(L); medir(true);
  }
  const velo = new Velo(escena, luces), danos = new Danos(), sucesos = new Sucesos({ luces, part, pozo, inund, piezas, temblar: (f) => { temblor = Math.max(temblor, f); }, acabado, get L() { return actual; } }), noche = new Noche({ luces, part, temblar: (f) => { temblor = Math.max(temblor, f); }, salpica: (f) => sucesos.chapuzon(f, actual) });

  // ---- otros equipos: si faltan, se sigue
  const otros = {};
  async function crear(nombre, fabrica, ...args) { const m = await import(`${raiz}vista/${nombre}.js`), o = await m[fabrica](...args); if (nombre === 'mar') o.grupo?.traverse((h) => { h.castShadow = false; }); if (o.grupo) { o.seVe = o.grupo.visible; o.grupo.visible = false; escena.add(o.grupo); extras.add(o.grupo); } return o; }
  // ya preparado: a partir de aquí se pinta
  // el mar crea escondida la silueta del siguiente pecio al cambiar de tramo (y su Eco puede llegar tarde): se prepara ya, y no cuando asoma por la cúpula
  const tibiosMar = new Set(); let colaMar = Promise.resolve(); function novedadesMar(o) { const una = (g) => { if (!g || tibiosMar.has(g)) return; tibiosMar.add(g); colaMar = colaMar.then(() => calentar(g)).catch((err) => console.warn('[vista] sin calentar el mar: ' + err.message)); }; for (const k in o.sitios) una(o.sitios[k].grupo); if (o.eco) una(o.ecoC); }
  function poner(nombre, o) { if (o.grupo) o.grupo.visible = o.seVe; otros[nombre] = o; o.calidad?.(nivel); }

  // ---- tamaño y calidad
  let ancho = 0, alto = 0;
  function medir(fuerza) { const w = contenedor.clientWidth || 1280, h = contenedor.clientHeight || 720, N = NIVELES[nivel]; let dpr = Math.min(window.devicePixelRatio || 1, 2); dpr = Math.min(dpr, Math.sqrt(N.pixeles / (w * h))); const pw = Math.round(w * dpr), ph = Math.round(h * dpr); if (!fuerza && pw === ancho && ph === alto) return; ancho = pw; alto = ph; renderer.setPixelRatio(1); renderer.setSize(pw, ph, false); camara.aspect = w / h; camara.updateProjectionMatrix();
    const s = N.escala * escala, a = Math.max(2, Math.round(pw * s)), b = Math.max(2, Math.round(ph * s)); acabado.medir(a, b, pw, ph, { ...N, ...(pideMedio != null && pideMedio !== '' ? { medio: pideMedio !== '0', divide: N.divide || 3 } : {}), muestras: MUESTRAS }); acabado.f.uAfila.value = s < 0.95 ? 0.34 : 0.14; acabado.m.uPasos.value = N.pasos; espejo.medir(N.espejo ? Math.round(a / N.espejo) : 0, N.espejo ? Math.round(b / N.espejo) : 0, MUESTRAS); }
  function ponCalidad(n) { nivel = Math.max(0, Math.min(3, n | 0)); const N = NIVELES[nivel]; luces.cuantas(N.puntos); luces.tope = N.otras; const l = luces.linterna; if (l.shadow.mapSize.x !== N.sombra) { l.shadow.mapSize.set(N.sombra, N.sombra); l.shadow.map?.dispose(); l.shadow.map = null; } part.polvo.geometry.instanceCount = Math.min(part.maxPolvo, N.polvo); otros.buzos?.calidad?.(nivel); medir(true); }

  // medida de tiempo: la tarjeta si se deja, y si no los cuadros
  const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), colas = [], med = { gpu: 0, cpu: 0, cuadro: 16.7, n: 0 }; let hist = [], calma = 0, abierta = false;
  function mide0() { if (!ext || colas.length > 5) return; const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); colas.push(q); abierta = true; }
  function mide1() { if (!ext) return; if (abierta) { gl.endQuery(ext.TIME_ELAPSED_EXT); abierta = false; } while (colas.length > 1 && gl.getQueryParameter(colas[0], gl.QUERY_RESULT_AVAILABLE)) { const q = colas.shift(), ns = gl.getQueryParameter(q, gl.QUERY_RESULT); if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) med.gpu += (ns / 1e6 - med.gpu) * 0.12; gl.deleteQuery(q); } }
  // Ajuste solo. No cuenta en las cinemáticas ni mientras se prepara algo: un tirón de carga no dice cómo va el juego, y antes la intro dejaba la partida entera a menos resolución.
  // Baja con dos tandas flojas seguidas; vuelve a subir tras un rato bueno y, si al subir no aguanta, espera el doble para volver a probar.
  let flojas = 0, espera = 6, subio = 0, enCine = false, trasCine = 0;
  function ajusta(dt) {
    if (!automatica || dt > 0.2) return; if (enCine || trasCine > 0) { trasCine -= dt; hist = []; return; } hist.push(dt * 1000); const suma = hist.reduce((a, b) => a + b, 0); if (hist.length < 90 && suma < 2500) return; const lentos = hist.filter((x) => x > 24).length / hist.length, malo = suma / hist.length > 45; hist = [];   // a pocas imágenes por segundo, 90 cuadros eran medio minuto
    if (lentos > 0.15) { calma = 0; if (++flojas < 2) return; flojas = 0; if (subio > 0) espera = Math.min(96, espera * 2); subio = 0; if (malo && nivel > 0) { escala = 1; ponCalidad(nivel - 1); return; } if (escala > 0.72) escala = Math.max(0.7, escala - 0.1); else if (nivel > 0) { escala = 0.9; ponCalidad(nivel - 1); return; } else return; medir(true); }
    else { flojas = 0; if (subio > 0) subio--; if (lentos > 0.02) calma = 0; else if (escala < 1 && ++calma > espera) { calma = 0; subio = 8; escala = Math.min(1, escala + 0.1); medir(true); } }
  }

  function colocarCamara(yo, dt) {
    const c = yo.camara || { x: yo.x, y: ALTURA[yo.postura] || 1.62, z: yo.z, rot: yo.rot, mira: yo.mira, rol: 0, fov: 74 }; temblor *= Math.exp(-dt * 3.4); const q = temblor * temblor * 0.5 + temblor * 0.12, r = (f, k) => Math.sin(t * f + k) * 0.6 + Math.sin(t * f * 1.73 + k * 2) * 0.4;
    camara.position.set(c.x + r(31, 1) * q * 0.035, c.y + r(37, 2) * q * 0.05, c.z + r(29, 3) * q * 0.035); camara.rotation.set((c.mira || 0) + r(23, 4) * q * 0.03, -(c.rot || 0) - Math.PI / 2 + r(19, 5) * q * 0.02, -(c.rol || 0) + r(17, 6) * q * 0.05); const n = enCine ? null : noche.camara(ultimo, yo, dt, t, c), fov = (c.fov || 74) + (n?.fov || 0); if (n) { camara.position.x += n.x; camara.position.y += n.y; camara.position.z += n.z; camara.rotation.x += n.mira; camara.rotation.y -= n.rot; camara.rotation.z -= n.rol; } if (Math.abs(camara.fov - fov) > 0.01) { camara.fov = fov; camara.updateProjectionMatrix(); }
  }

  // la luz sale de la lente de la linterna que se lleva en la mano, salvo que la lente quede metida en la pared
  function bocaDe(lejos) { const m = otros.manos; if (libre || !m?.ponBoca) return null; try { return m.ponBoca() && m.boca.distanceTo(camara.position) + 0.15 < lejos ? m.boca : null; } catch { return null; } }
  // memoria de las imágenes de los materiales en la tarjeta, sin comprimir y con sus reducciones (estimada)
  function megas() { const v = new Set(); escena.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) for (const k of [...MAPAS, 'lightMap']) if (m[k]?.image) v.add(m[k].source); }); let n = 0; for (const f of v) n += (f.data.width || 0) * (f.data.height || 0) * 4 * 1.33; return Math.round(n / 1048576); }
  const noAntes = {};   // si un lugar no baja, se vuelve a intentar cada 3 s
  function pintar(e, yo, dt = 1 / 60) {
    dt = Math.min(0.25, Math.max(0, dt)); t += dt; cuadro++; const c0 = performance.now(); if (cuadro % 20 === 0) medir(); ultimo = e;
    const pend = lugares.get(yo.lugar); if (!pend) { if (t > (noAntes[yo.lugar] || 0)) { noAntes[yo.lugar] = t + 3; montar(yo.lugar).catch((err) => console.warn('[vista]', err.message)); } } else if (pend.L) activar(pend.L); const L = actual; if (!L) { renderer.setRenderTarget(null); renderer.clear(); return; }
    if (L.id === 'sub' && !e.parada && cuadro % 120 === 0) for (const p of [...lugares.values()]) if (p.L?.visto && p.L !== L) soltar(p.L);
    if (!libre) colocarCamara(yo, dt); camara.updateMatrixWorld(); const enSub = L.id === 'sub', pt = e.puertas?.[L.id] || {}, cam = camara.position, dir = camara.getWorldDirection(new THREE.Vector3()), rot = Math.atan2(dir.z, dir.x);
    piezas.pintar(L, e, yo, dt, t); const abre = (p) => piezas.apertura(L, p, pt), hMedio = Math.min(Math.PI, Math.atan(Math.tan(camara.fov * Math.PI / 360) * camara.aspect) + 0.12 + Math.min(1.8, Math.max(0, Math.abs(dir.y) - 0.35) * 3.2));
    const vis = sinSalas ? new Map() : visibles(L.mapa, cam.x, cam.z, rot, hMedio, abre), miSala = salaEn(L.mapa, cam.x, cam.z); L.vis = vis; L.miSala = miSala; if (miSala && L.id !== 'carmela' && miSala.alto < 1.2) for (const p of L.mapa.puertas) if (p.salas.includes(miSala.id)) p.salas.forEach((s) => vis.has(s) || vis.set(s, 2));
    L.grupo.visible = !sinSalas; // sombra de la linterna: solo lo que está en mi sala o en la de al lado y a menos de 9 m; más allá no se nota y cuesta tanto como la imagen
    const lejosDe = (id) => { const r = L.salas.get(id)?.r; return r ? Math.hypot(Math.max(r.x0 - cam.x, 0, cam.x - r.x1), Math.max(r.z0 - cam.z, 0, cam.z - r.z1)) : 99; }, conSombra = new Set([...vis].filter(([id, n]) => n <= 1 && lejosDe(id) < 9).map(([id]) => id)), conMenudo = new Set([...vis.keys()].filter((id) => lejosDe(id) < 5));
    for (const q of L.trozos) { const o = q.o; o.visible = (q.menudo ? q.salas.some((s) => conMenudo.has(s)) : q.salas.some((s) => vis.has(s))) && (!q.si || danos.puesto(L, q.si, e)); if (o.visible) o.castShadow = q.sombra && q.salas.some((s) => conSombra.has(s)); }

    // brillo de las salas, y la sirena cuando se va la luz
    const base = L.vuelta ? 0 : Math.max(0, Math.min(1, (e.luces?.[L.id] ?? 1) * (L.id === 'carmela' ? 2.86 : 1))); L.base = base;   // las reglas dan 0,35 fijo al Carmela: es su luz normal
    luces.golpe = Math.max(luces.golpe, sucesos.golpe); sucesos.golpe = 0; const em = enSub || L.id === 'gemelo' ? Math.max(0, Math.min(1, (0.30 - base) / 0.10)) * (e.fase === 'fin' ? 0 : 1) * (enSub ? 1 : 0) : 0; luces.emergencia += (em - luces.emergencia) * Math.min(1, dt * 2.5); const pulso = 0.5 + 0.5 * Math.sin(t * 3.3);
    for (const [id, S] of L.salas) { const n = (S.nivel = luces.brillo(L.id === 'sub' || L.id === 'gemelo' ? id : L.id + id, base, t, dt)), k = Math.pow(n, 1.35), r = luces.emergencia * (0.05 + 0.05 * pulso); S.uBrillo.value.setRGB(k + r, k * (0.80 + 0.20 * n) + r * 0.10, k * (0.62 + 0.38 * n) + r * 0.06); for (const m of S.brillan) m.emissiveIntensity = m.userData.brilla * (L.vuelta ? 0 : Math.max(0.004, k)); }
    if (L.porCapturar.length && !L.tibias && cuadro % 3 === 0) { const i = Math.max(0, L.porCapturar.findIndex((id) => id === miSala?.id)), id = L.porCapturar.splice(L.porCapturar.some((x) => vis.has(x)) && !vis.has(L.porCapturar[i]) ? L.porCapturar.findIndex((x) => vis.has(x)) : i, 1)[0]; capturar(L, id); }
    const S = L.salas.get(miSala?.id); if (S) { escena.environment = S.env; const b = S.uBrillo.value; escena.environmentIntensity = (b.r + b.g + b.b) / 3; LUZ.uAmb.value.set(b.r, b.g, b.b * 0.9).multiplyScalar(Math.min(1.2, S.uMedia.value) * 0.8); }

    // agua
    const nivelAgua = enSub ? alturaAgua(e.sub?.agua || 0) : noche.agua(L); G.uT.value = t % 3600; G.uAgua.value = nivelAgua; if (nivelAgua > G.uMarca.value) G.uMarca.value = nivelAgua; mojadoDe = nivelAgua; const bajoAgua = (miSala && miSala.aire === false) || cam.y < nivelAgua, suelo = Math.max(0, nivelAgua);
    inund.malla.visible = nivelAgua > -1 && !sinSalas && (enSub || miSala?.aire !== false); inund.u.uTinte.value.setRGB(0.075, 0.085, 0.048).multiplyScalar(L.vuelta ? 0.2 : 1); inund.u.uT.value = t % 3600; inund.u.uSube.value += ((nivelAgua > (L.antes ?? -9) + 1e-5 ? 1 : 0) - inund.u.uSube.value) * Math.min(1, dt); L.antes = nivelAgua; inund.u.uY.value += (nivelAgua - inund.u.uY.value) * (inund.u.uY.value < -1 ? 1 : Math.min(1, dt * 3));
    if (yo.andando && nivelAgua > 0 && cuadro % 14 === 0) inund.onda(cam.x, cam.z, t % 3600, 0.8);
    const tapa = piezas.tapa(L), P = L.pozo; pozo.malla.visible = !!P && vis.has(P.sala) && nivelAgua < P.y + 0.02 && !sinSalas; G.uPozo.value.w = 0; if (P) { const fuera = e.eco?.lugar === 'fuera'; const u = pozo.u.uBicho.value; sucesos.sombra = Math.max(0, sucesos.sombra - dt * 0.2); const s = sucesos.sombra; u.set(Math.sin((1 - s) * 6 - 3) * 1.6, (1 - s) * 2.4 - 1.2, s > 0 ? Math.min(1, s * 6) * (fuera ? 1 : 0.8) : 0); const luz = 0.86 + 0.14 * Math.sin(t * 0.7) * Math.sin(t * 0.31); pozo.u.uLuz.value = luz; G.uPozo.value.set(P.x, P.y, P.z, 2.1 * luz * tapa * (1 - 0.5 * u.z)); if (pozo.malla.visible) { if (Math.random() < dt * 0.5) pozo.toca(P.x + (Math.random() - 0.5) * P.r, P.z + (Math.random() - 0.5) * P.r, 0.25, 0.05); pozo.pintar(t % 3600, dt); } }
    const sueltas = sucesos.pintar(e, yo, dt, t, { L, vis, chorros, fuegos, suelo, nivelAgua }).concat(noche.pintar(e, yo, dt, t, L, otros)); if (noche.sigue) { noche.sigue = false; sucesos.sombra = 1; } otros.buzos?.retroDe?.((i) => noche.retro(i, t), (i) => noche.caido(i, t));
    const lejos = rayo(L.mapa, cam.x, cam.z, Math.cos(rot), Math.sin(rot), abre, cam.y - 0.2, 8) / Math.max(0.35, Math.cos(Math.asin(dir.y))); const techo = dir.y > 0.05 ? ((miSala?.alto || 2.3) - cam.y) / dir.y : dir.y < -0.05 ? cam.y / -dir.y : 20;
    // si el haz da en un cuerpo cercano (pálido), la vista se acostumbra a él y no se quema
    let cuerpo = 1; const mira = (o) => { if (!o || o.lugar !== yo.lugar) return; const dx = o.x - cam.x, dz = o.z - cam.z, d = Math.hypot(dx, dz); if (d < 7 && (dx * Math.cos(rot) + dz * Math.sin(rot)) / (d + 1e-3) > 0.9) cuerpo = Math.min(cuerpo, (d * d + 0.9) * 5 / (bajoAgua ? 300 : 105)); };
    mira(e.eco); (e.jugadores || []).forEach((o, i) => { if (i !== yo.i) mira(o); });
    const traje = !enSub && e.jugadores?.[yo.i]?.estado !== undefined; luces.pintar({ base: L.base, e, yo, dt, t, camara, salas: L.salas, lugar: miSala?.id, visibles: vis, sueltas, lejosPared: Math.min(lejos, techo), cuerpo, trajeEnPecio: bajoAgua, roce: !!noche.roz?.mio && !noche.roz.fin, boca: bocaDe(Math.min(lejos, techo)) });
    if (P && vis.has(P.sala) && tapa > 0.05) { const p = LUZ.uPunto.value[3]; if (p.w === 0) { p.set(P.x, P.y - 0.05, P.z, 0.0045 * tapa); LUZ.uPuntoC.value[3].set(0.10, 0.62, 0.55).multiplyScalar(1.3); } }
    danos.pintar(e, dt, t, vis); part.pintar(t, camara, acabado.h, bajoAgua, suelo); G.uHumedad.value = Math.min(1, 0.36 + Math.min(2, Math.max(0, (e.tramo || 1) - 1)) * 0.10 + (e.fase === 'subida' ? 0.1 : 0) + (enSub ? (1 - (e.sub?.casco ?? 100) / 100) * 0.3 : 0.12));
    for (const k of ['eco', 'buzos', 'manos', 'mar']) if (otros[k] && !cubierto) try { k === 'mar' && !enSub && !sinSalas ? (otros.mar.grupo.visible = false) : (k === 'mar' && !libre && (otros.mar.grupo.visible = vis.has('puente')), otros[k].pintar(e, yo, dt)); if (k === 'mar') novedadesMar(otros.mar); } catch (err) { if (!otros[k].fallo) { otros[k].fallo = true; console.error(`[vista] ${k}: ${err.stack}`); } }
    // los compañeros pesan 50.000 triángulos cada uno y no se recortan solos: fuera los que no se pueden ver (sala tapada o a la espalda)
    if (otros.buzos && !libre) { camara.updateMatrixWorld(); tronco.setFromProjectionMatrix(mTronco.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse)); for (const g of otros.buzos.grupo.children) if (g.visible && g.name.startsWith('buzo:')) { const s = salaEn(L.mapa, g.position.x, g.position.z); esfera.center.copy(g.position); esfera.center.y += 0.95; esfera.radius = 1.5; if ((s && !vis.has(s.id)) || !tronco.intersectsSphere(esfera)) g.visible = false; } }
    velo.pintar(L, e, yo, dt, t, camara); resaltador.pintar(dt);

    // imagen
    const f = acabado.f, j = e.jugadores?.[yo.i] || {}, aliento = yo.aliento ?? j.aliento ?? 1, ap = (x, m, r) => { x.value += (m - x.value) * Math.min(1, dt * r); };
    ap(f.uAhogo, Math.max(0, 1 - aliento / 0.55) * (0.62 + 0.38 * Math.sin(t * 7.2)), 5); f.uLatido.value = Math.pow(0.5 + 0.5 * Math.sin(t * (aliento < 0.4 ? 9 : 6.5)), 4); ap(f.uCasco, traje && !libre ? 1 : 0, 4); ap(f.uVaho, (0.10 + 0.34 * (1 - aliento)) * (0.72 + 0.28 * Math.sin(t * (1.5 + 3 * (1 - aliento)))) + ((j.aire ?? 100) < 20 ? 0.25 : 0), 2.2); f.uSumergido.value = bajoAgua ? 1 : 0;
    let cierra = 0; if (e.eco?.lugar === yo.lugar && !libre) { const d = Math.hypot(e.eco.x - cam.x, e.eco.z - cam.z); cierra = Math.pow(Math.max(0, 1 - d / 6.5), 1.6) * ({ caza: 1, golpea: 0.9, coge: 1.15, acecha: 0.8, escucha: 0.75, aturdido: 0.3, huye: 0.3 }[e.eco.estado] ?? 0.6) * 0.62; } if (j.estado === 'cogido') cierra = 0.92; else if (noche.roz?.mio && !noche.roz.fin) cierra = 0.52 + 0.14 * Math.sin((t - noche.roz.t0) * 8.6) ** 8; ap(f.uEco, cierra, 2.6);
    f.uGolpe.value = temblor > 0.25 ? temblor * 0.35 : 0; f.uRojo.value = 0; const brilla = S ? (S.uBrillo.value.r + S.uBrillo.value.g) * 0.5 : 1, meta = 1.0 + 0.75 * Math.pow(1 - Math.min(1, brilla), 2) * (luces.encendida < 0.5 ? 1 : 0.25); expo += (meta - expo) * Math.min(1, dt * (meta > expo ? 0.35 : 2.5)); f.uExpo.value = expo * 1.12; acabado.m.uAire.value = 1; acabado.m.uTurbio.value = bajoAgua ? 0.16 : 0;
    renderer.info.reset(); mide0(); const oc = [pozo.malla, inund.malla, part.grupo, chorros.malla, fuegos.malla].filter((o) => o.visible); for (const k of ['manos', 'mar']) if (otros[k]?.grupo?.visible) oc.push(otros[k].grupo); const yEsp = inund.malla.visible ? inund.u.uY.value : pozo.malla.visible && tapa > 0.1 ? P.y : null; let conEspejo = false;
    renderer.setRenderTarget(acabado.rt); if (yEsp !== null && espejo.rt && !bajoAgua) { conEspejo = true; const lc = luces.linterna.shadow.map; espejo.pintar(renderer, escena, camara, yEsp, oc); if (!lc) renderer.shadowMap.needsUpdate = true; } if (!conEspejo) espejo.con.value = 0;
    renderer.setRenderTarget(acabado.rt); renderer.clear(); renderer.render(escena, camara); med.llamadas = renderer.info.render.calls; med.triangulos = renderer.info.render.triangles; acabado.acabar(camara, t, luces.linterna); mide1(); med.cpu += (performance.now() - c0 - med.cpu) * 0.1; med.n++; med.cuadro += (dt * 1000 - med.cuadro) * 0.05; ajusta(dt);
  }

  const vista = {
    pintar, camara, escena, renderer, acabado, luces, otros, mapas,
    apuntar: crearApuntar({ camara, resaltador, lugar: () => actual, piezas, otros, apertura: (p, e) => piezas.apertura(actual, p, e.puertas?.[actual.id] || {}) }),
    preparaciones: hechos,   // las últimas, con lo que tardó cada paso
    // deja otra escena (las cinemáticas) lista para pintarse en `rt` sin parones, a trocitos. ritmo: 'juego' · 'menu' · 'prisa'
    calentar: (raiz, cam, { rt = acabado.rt, ritmo = 'juego', solo = null } = {}) => { let e = raiz; while (e.parent) e = e.parent; const pr = (r) => r === 'prisa' || (r === 'menu' && 'menu'); return calentar(raiz, { prisa: typeof ritmo === 'function' ? () => pr(ritmo()) : pr(ritmo), solo, otra: e === escena ? null : { escena: e, camara: cam, rt } }); },
    async lugar(id, e) { if (e) ultimo = e; const L = await preparar(id, true); activar(L); return L; }, preparar, precargar: (id) => preparar(id), actual: () => actual,
    calidad(n) { escala = 1; ponCalidad(n); },
    // va a tirones de verdad: abajo del todo y sin suavizado, de golpe
    socorro() { MUESTRAS = 0; if (cara) { cara.depthTexture?.dispose(); cara.dispose(); cara = null; } escala = 1; hist = []; flojas = 0; ponCalidad(0); }, automatico(b) { automatica = b; }, enCine(b) { enCine = !!b; trasCine = b ? 0 : 1.5; }, temblar(f = 0.5) { temblor = Math.min(1.6, Math.max(temblor, f)); }, camaraLibre(b) { libre = !!b; }, sinSalas(b) { sinSalas = !!b; }, extra(o) { escena.add(o); extras.add(o); return () => { escena.remove(o); extras.delete(o); }; },
    salpicar(x, z, f = 1) { pozo.toca(x, z, 1.6 * f, 0.35); part.salpica(x, actual?.pozo?.y ?? 0.1, z, 60 * f | 0, f); }, resaltar: (n) => resaltador.poner(n),
    medidas: () => ({ gpu: +med.gpu.toFixed(2), cpu: +med.cpu.toFixed(2), llamadas: med.llamadas, triangulos: med.triangulos, nivel: NIVELES[nivel].nombre, escala, muestras: MUESTRAS, d3d, ancho: acabado.w, alto: acabado.h, texturas: renderer.info.memory.textures, megas: megas(), geometrias: renderer.info.memory.geometries }),
    destruir() { for (const p of lugares.values()) p.L?.grupo.traverse((o) => { o.geometry?.dispose(); [].concat(o.material || []).forEach((m) => m.dispose()); }); acabado.soltar(); espejo.rt?.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
  ponCalidad(nivel);
  // La barra: bajar, montar, compilar, subir y dibujar. Nunca retrocede ni llega al final antes de estar listo
  let va = 0, trozo = [0, 1]; const avisa = (f) => { const x = Math.min(0.99, trozo[0] + (trozo[1] - trozo[0]) * Math.max(0, Math.min(1, f))); if (x > va) { va = x; alCargar?.(va, trozo[1] <= (porDetras ? 0.5 : 0.25) ? 'baja' : 'prepara'); } }, tramo = (a, b) => { trozo = porDetras ? [a, b] : [a * 0.5, b * 0.5]; };
  const listos = {}, avisar = (n) => (err) => { console.warn(`[vista] sin ${n}: ${err.message}`); };
  if (modulos) {
    // 1. lo que hace falta para el menú: el barco bajado, el puente preparado y la imagen final. Nada más
    tramo(0, 0.5); const quita = alProgreso(avisa); let L = null; marca('empieza'); try { L = await montar('sub'); } catch (err) { quita(); if (porDetras) { vista.destruir(); throw err; } console.warn('[vista]', err.message); } quita(); marca('barco bajado y montado');
    if (L) {
      const sala = L.salas.has('puente') ? 'puente' : L.mapa.salas[0].id, suyas = new Set(L.trozos.filter((q) => q.salas.includes(sala)).map((q) => q.o)); L.tibias = new Set([sala]);
      tramo(0.5, 0.88); avisa(0.01); await pausa(); await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 120); }); await calentar(L.grupo, { prisa: true, solo: (o) => suyas.has(o), mas: [L.salas.get(sala).mapaLuz].filter(Boolean), avisa }); marca(sala + ' preparado');
      tramo(0.88, 0.92); await calentar(part.grupo, { prisa: true, avisa }); marca('polvo'); activar(L); capturar(L, sala); L.porCapturar = L.porCapturar.filter((x) => x !== sala); await tarjeta(); marca('reflejo de ' + sala);
      tramo(0.92, 1); acabado.probar(camara, luces.linterna); await tarjeta(); avisa(0.9); marca('imagen final');
    }
    // 2. el resto, por detrás y en este orden: cada cosa se baja mientras se prepara la anterior (y no antes). En el menú va despacio, para que no se note
    const prisa = porDetras ? 'menu' : true, menores = [pozo.malla, inund.malla, chorros.malla, fuegos.malla]; let ultima = Promise.resolve(), turno = Promise.resolve(), previo = turno, hechas = 0;
    const partes = [
      ['sub', () => L, async () => { for (const o of menores) await calentar(o, { prisa }); if (L) await preparar('sub', prisa); }],
      ['manos', () => crear('manos', 'crearManos', cargar, camara), async (o) => { await calentar(o.grupo, { prisa }); poner('manos', o); }],
      ['buzos', () => crear('buzos', 'crearBuzos', cargar), async (o) => {
        // los compañeros se crean la primera vez que se ven: se ensayan aquí para que ese momento no pare el juego
        try { const quien = (i, estado) => ({ id: 'ensayo' + i, nombre: '', traje: i, lugar: 'sub', x: 12, z: 0, rot: 0, mira: 0, postura: 'pie', linterna: true, aire: 100, aliento: 1, voz: 0, lleva: null, usando: null, estado }); o.pintar({ t: 0, fase: 'bajada', tramo: 1, sub: {}, averias: [], sucesos: [], objetos: [], eco: {}, jugadores: [0, 1, 2, 3, 4, 5].map((i) => quien(i, i === 3 ? 'capullo' : 'vivo')) }, { i: -1, lugar: 'sub', x: 13, z: 0, rot: 0, mira: 0 }, 1 / 60); } catch (err) { console.warn('[vista] sin ensayo de buzos: ' + err.message); }
        o.grupo.visible = false; const sin = []; o.grupo.traverse((q) => { if (q.isMesh && !q.castShadow) { sin.push(q); q.castShadow = true; } }); await calentar(o.grupo, { prisa }); for (const q of sin) q.castShadow = false; poner('buzos', o); }],   // con sombra todo: al acercarse alguien se le enciende
      ['objetos', () => cargar('objetos').then((g) => g.scene), async (ob) => { ponPiezas(ob); if (ob.parent) return; ob.visible = false; escena.add(ob); extras.add(ob); await calentar(ob, { prisa }); escena.remove(ob); extras.delete(ob); ob.visible = true; }],
      ['eco', () => crear('eco', 'crearEco', cargar), async (o) => { o.alGotear = (x, y, z) => part.suelta(GOTA, x, y, z, 0, 0, 0, Math.sqrt(Math.max(0.02, 2 * y / 9.8)), 0.0032, 9.8); await calentar(o.grupo, { prisa }); poner('eco', o); }],
      ['mar', () => crear('mar', 'crearMar', cargar), async (o) => { for (let i = 0; i < 100 && !o.eco; i++) await new Promise((r) => setTimeout(r, 50)); if (o.eco) tibiosMar.add(o.ecoC); await calentar(o.grupo, { prisa }); poner('mar', o); }],   // su Eco llega un poco después que el mar
    ];
    for (const [n, trae, prepara] of partes) { const c = Promise.all([ultima, previo]).then(trae); ultima = c.catch(() => {}); previo = turno;   // solo uno esperando: descargados y sin subir, ocupan mucho
      const w = turno.then(() => c).then(prepara).then(() => { marca('por detrás: ' + n); trozo = [0.5, 1]; if (!porDetras) avisa(++hechas / partes.length); return vista; }); turno = w.catch(avisar(n + '.js')); listos[n] = w; }
    listos.buzo = listos.buzos;
  }
  // vista.listo('buzos') y vista.resto: se cumplen cuando esa parte (o todas) se puede usar sin tirones; si algo no baja, se rechazan
  vista.listo = (n) => listos[n] || Promise.reject(new Error('no hay ' + n)); vista.resto = Promise.all(Object.values(listos)).then(() => vista); vista.resto.then(() => porDetras && preparar('carmela')).catch(() => {});   // siempre es el primer pecio: preparado ya en el menú, lo que la tarjeta compila en frío no cae jugando
  vista.fases = fases;
  if (!porDetras) await Promise.allSettled(Object.values(listos)); marca('listo'); alCargar?.(1, 'listo'); return vista;
}
export { dentro, nulo };
