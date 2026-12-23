// Deja un grupo listo para verse sin tirones: compila sus programas, sube sus imágenes y sus mallas y lo dibuja una vez en un
// lienzo de 4x4 (la tarjeta no termina de preparar un material hasta que lo usa). Va a trocitos, para poder hacerlo jugando.
// Se espera a la tarjeta de verdad (con una valla): si no, la espera se la come entera el primer cuadro, en negro y con la barra al 100 %.
import * as THREE from 'three';
import { soltarCopia } from './cargar.js';
const CAPA = 31, IMAGENES = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'lightMap', 'alphaMap', 'bumpMap'];
const lista = (m) => [].concat(m);
// ritmo: jugando apenas se nota; en el menú, medio cuadro; cargando, a tope
const RITMO = { juego: { ms: 5, mallas: 6, puntos: 15000, junta: 1 }, menu: { ms: 9, mallas: 30, puntos: 80000, junta: 1 }, prisa: { ms: 50, mallas: 200, puntos: 600000, junta: 4 } };

export function crearCalentador({ renderer, escena, camara, luces, muestras }) {
  const cam = new THREE.PerspectiveCamera(74, 1, 0.045, 90), gl = renderer.getContext(); cam.layers.set(CAPA); const lonas = new Map(), hechas = new Set(), mirados = new WeakSet();
  // three pregunta los errores de cada programa al estrenarlo y espera la respuesta (hasta 130 ms); aquí se miran cuando ya están hechos
  renderer.debug.checkShaderErrors = /[?&]depura/.test(location.search);
  // un lienzo de 4x4 con el mismo formato que el de verdad: es parte de lo que la tarjeta prepara
  const formato = (rt) => (rt ? [rt.samples, rt.texture.type, rt.texture.format, rt.texture.colorSpace, rt.depthBuffer, rt.depthTexture?.type || 0] : [typeof muestras === 'function' ? muestras() : muestras, THREE.HalfFloatType, THREE.RGBAFormat, THREE.NoColorSpace, true, THREE.FloatType]);
  const lienzo = (rt) => { const f = formato(rt), k = f.join(); if (!lonas.has(k)) { const l = new THREE.WebGLRenderTarget(4, 4, { samples: f[0], type: f[1], format: f[2], colorSpace: f[3], depthBuffer: f[4], generateMipmaps: false }); if (f[5]) { l.depthTexture = new THREE.DepthTexture(4, 4); l.depthTexture.type = f[5]; } lonas.set(k, l); } return lonas.get(k); };
  // el ritmo puede ser una función: se le pregunta en cada trozo, por si la prisa cambia a mitad
  const vale = (prisa) => (typeof prisa === 'function' ? prisa() : prisa), ritmo = (prisa) => { const p = vale(prisa); return RITMO[p === true ? 'prisa' : p || 'juego']; };
  const respira = (prisa) => new Promise((r) => { if (vale(prisa) === true) return setTimeout(r, 0); let ya = false; const f = () => { if (!ya) { ya = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  // espera, sin parar la página, a que la tarjeta haya hecho todo lo pedido
  async function tarjeta(prisa = true) { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!s) return; gl.flush(); const fin = performance.now() + 60000; do await respira(prisa); while (performance.now() < fin && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED); gl.deleteSync(s); }
  async function porTrozos(cosas, prisa, avisa, haz) { let c = performance.now(), i = 0; const M = globalThis.__pasos, n = cosas.size ?? cosas.length; for (const x of cosas) { const a = performance.now(); haz(x); i++; if (M) M.push([haz.name || 'paso', +(performance.now() - a).toFixed(1), x.name || '']); if (performance.now() - c > ritmo(prisa).ms) { avisa(i / n); await respira(prisa); c = performance.now(); } } }

  // Las imágenes de color (sRGB) tardan 16 ms cada una en llegar a la tarjeta y las demás 2: se suben como las demás y es la tarjeta quien las pasa a sRGB
  let copia = null;
  function subeColor(t) {
    const img = t.source?.data; if (t.isCompressedTexture || t.colorSpace !== THREE.SRGBColorSpace || !img?.close || !img.width || !t.version || t.flipY || t.premultiplyAlpha || renderer.properties.get(t).__webglTexture) return false;
    if (!copia) { const sh = (tipo, s) => { const x = gl.createShader(tipo); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, `#version 300 es
void main(){ gl_Position = vec4( gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0 ); }`)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform sampler2D t; out vec4 o; void main(){ vec4 c = texelFetch( t, ivec2( gl_FragCoord.xy ), 0 ); o = vec4( mix( pow( c.rgb * 0.9478672986 + 0.0521327014, vec3( 2.4 ) ), c.rgb * 0.0773993808, vec3( lessThanEqual( c.rgb, vec3( 0.04045 ) ) ) ), c.a ); }`)); gl.linkProgram(p); copia = { p, u: gl.getUniformLocation(p, 't'), f: gl.createFramebuffer(), v: gl.createVertexArray() }; }
    t.source.dataReady = false; try { renderer.initTexture(t); } finally { t.source.dataReady = true; } const destino = renderer.properties.get(t).__webglTexture, antes = renderer.getRenderTarget(); if (!destino) return false;
    const w = img.width, h = img.height, x = gl.createTexture(); renderer.state.reset(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, q] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE], [gl.UNPACK_ALIGNMENT, 4]]) gl.pixelStorei(k, q);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, copia.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, destino, 0); gl.viewport(0, 0, w, h); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true); gl.useProgram(copia.p); gl.uniform1i(copia.u, 0); gl.bindVertexArray(copia.v); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (t.generateMipmaps && t.minFilter !== THREE.LinearFilter && t.minFilter !== THREE.NearestFilter) { gl.bindTexture(gl.TEXTURE_2D, destino); gl.generateMipmap(gl.TEXTURE_2D); } gl.deleteTexture(x); renderer.resetState(); renderer.setRenderTarget(antes); return true;
  }
  // con sombra: además, pinta esas mallas en el mapa de sombra de la linterna
  function dibujar(raiz, mallas, sombra, esc = escena, rt = null) {
    const vis = [], cap = [], l = luces.linterna, au = l.shadow.autoUpdate, antes = renderer.getRenderTarget(), mu = esc.matrixWorldAutoUpdate; let p = raiz; while (p && p !== esc) { vis.push([p, p.visible]); p.visible = true; p = p.parent; }
    raiz.traverse((o) => { if (o !== raiz) { vis.push([o, o.visible]); o.visible = true; } }); for (const m of mallas) { cap.push([m, m.layers.mask, m.frustumCulled]); m.layers.set(CAPA); m.frustumCulled = false; }
    if (esc !== escena) esc.traverse((o) => { if (o.isLight) { cap.push([o, o.layers.mask, o.frustumCulled]); o.layers.enable(CAPA); } });   // con otras luces saldría otro programa
    try { esc.matrixWorldAutoUpdate = false; l.shadow.autoUpdate = sombra; renderer.setRenderTarget(lienzo(rt)); renderer.render(esc, cam); }
    finally { esc.matrixWorldAutoUpdate = mu; l.shadow.autoUpdate = au; renderer.setRenderTarget(antes); for (const [m, k, f] of cap) { m.layers.mask = k; m.frustumCulled = f; } for (const [o, b] of vis) o.visible = b; }
  }
  // lo que obliga a la tarjeta a preparar un dibujado nuevo: el programa, la forma de los datos de la malla y la mezcla
  const forma = (o) => Object.entries(o.geometry.attributes).map(([n, a]) => `${n}${a.array?.constructor.name ?? ''}${a.itemSize}${a.normalized ? 'n' : ''}`).join() + (o.isSkinnedMesh ? 's' : '') + (o.isInstancedMesh ? 'i' : '');
  const clave = (o, rt) => formato(rt).join() + '|' + lista(o.material).map((m) => `${renderer.properties.get(m).currentProgram?.id}/${m.blending}/${m.transparent}`).join() + '|' + forma(o);
  const claveSombra = (o) => lista(o.material).map((m) => `${m.shadowSide ?? m.side}/${m.alphaTest > 0}/${m.map ? m.map.channel : ''}/${m.alphaMap ? 1 : ''}`).join() + '|' + forma(o);

  // prisa: true (cargando) · 'menu' · false (jugando).  solo(malla): cuáles.  mas: otras imágenes.  avisa(0..1)
  // otra: { escena, camara, rt } para algo que no está en mi escena (las cinemáticas); rt es el lienzo donde se pintará. Sus sombras las lleva quien la pinta
  const hechos = [];   // para saber, en una partida, en qué se fue el tiempo: ms desde que empezó cada preparación
  async function calentar(raiz, { prisa = false, solo = null, mas = [], avisa = () => {}, otra = null } = {}) {
    const esc = otra?.escena || escena, rt = otra?.rt || null, T0 = performance.now(), nota = { t: Math.round(T0), que: raiz.name || raiz.type }, hasta = (k) => { nota[k] = Math.round(performance.now() - T0); }; hechos.push(nota); if (hechos.length > 40) hechos.shift();
    const mallas = [], unicas = new Map(), tex = new Set(mas);
    raiz.traverse((o) => { if (!o.material || !o.geometry || (solo && !solo(o))) return; mallas.push(o); const g = Object.keys(o.geometry.attributes).join(); for (const m of lista(o.material)) { const k = `${m.uuid}|${g}|${o.isSkinnedMesh ? 1 : 0}${o.isInstancedMesh ? 1 : 0}`; if (!unicas.has(k)) unicas.set(k, o); for (const n of IMAGENES) if (m[n]?.image) tex.add(m[n]); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value?.isTexture && u.value.image && !u.value.isRenderTargetTexture && !u.value.isDepthTexture) tex.add(u.value); } });
    if (!mallas.length) return avisa(1); raiz.updateWorldMatrix(true, true);
    await porTrozos(new Set(unicas.values()), prisa, (f) => avisa(f * 0.05), function compila(o) { const antes = renderer.getRenderTarget(); renderer.setRenderTarget(lienzo(rt)); try { renderer.compile(o, otra?.camara || camara, esc); } finally { renderer.setRenderTarget(antes); } });
    const fin = performance.now() + 60000, faltan = renderer.info.programs.filter((p) => !p.isReady()), n0 = faltan.length || 1; let quedan = faltan;   // compila la tarjeta por su cuenta; aquí solo se espera
    while (performance.now() < fin && !gl.isContextLost() && (quedan = quedan.filter((p) => !p.isReady())).length) { avisa(0.05 + 0.45 * (1 - quedan.length / n0)); await respira(prisa); }
    if (vale(prisa)) for (const p of renderer.info.programs) if (!mirados.has(p)) { mirados.add(p); if (!gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error(`[vista] no compila ${p.name}: ${(gl.getProgramInfoLog(p.program) || '').slice(0, 600)}`); }
    hasta('programas'); await porTrozos(tex, prisa, (f) => avisa(0.5 + 0.1 * f), function sube(t) { if (!subeColor(t)) renderer.initTexture(t); soltarCopia(t); });
    // primero, una malla por cada dibujado nuevo (es lo que cuesta); luego las demás, a puñados, solo para subirlas
    const nuevas = [], sombras = [], resto = []; for (const o of mallas) { const k = clave(o, rt); if (hechas.has(k)) resto.push(o); else { hechas.add(k); nuevas.push(o); } if (o.castShadow && !otra) { const s = claveSombra(o); if (!hechas.has(s)) { hechas.add(s); sombras.push(o); } } }
    hasta('imagenes'); nota.mallas = mallas.length; const n = mallas.length + sombras.length; let hecho = 0; const pinta = async (g, sombra) => { dibujar(raiz, g, sombra, esc, rt); await tarjeta(prisa); hecho += g.length; avisa(0.6 + 0.4 * hecho / n); };   // los grupos se hacen sobre la marcha
    for (const [L, sombra] of [[nuevas, false], [sombras, true]]) for (let i = 0; i < L.length;) { const g = L.slice(i, i + ritmo(prisa).junta); i += g.length; await pinta(g, sombra); }
    for (let i = 0; i < resto.length;) { const R = ritmo(prisa), g = []; let p = 0; while (i < resto.length) { const q = resto[i].geometry.attributes.position?.count || 0; if (g.length && (g.length >= R.mallas || p + q > R.puntos)) break; g.push(resto[i++]); p += q; } await pinta(g, false); } hasta('fin');
  }
  return { calentar, tarjeta, hechos };
}
