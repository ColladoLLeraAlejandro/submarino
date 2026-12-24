// La votación de la mejora, en el banco del pozo: tres piezas encima, se mira una y se elige. Las señales de voto son chapas al lado.
// Si la vista trae sus propias piezas (vista.oferta === true) aquí solo se decide cuál se mira.
import { segundaMejora } from './noche.js';
// lo que hace cada una, dicho en cuatro palabras al mirarla
export const LLAMA = { foco: 'Faro', cerrojos: 'Cerrojos', arpon: 'Arpón', sordina: 'Sordina', radio: 'Radio', tanque: 'Tanque', botiquin: 'Botiquín', campana: 'Campanas' };
export const EFECTO = { foco: 'veis la roca, los choques hacen la mitad', cerrojos: 'las puertas del barco aguantan el triple', arpon: 'un tiro que lo deja aturdido', sordina: 'el motor suena la mitad', radio: 'un pitido dice que la voz es vuestra', tanque: 'casi el doble de aire', botiquin: 'los capullos se abren el doble de rápido', campana: 'dos campanas para tirar de cebo' };
export function crearBanco(vista, mapas) {
  const c = mapas.sub.cosas.find((q) => q.tipo === 'banco'); let grupo = null, T = null, clave = '', piezas = [], mira = -1, t = 0; const lado = c ? { x: -Math.sin(c.rot), z: Math.cos(c.rot) } : null, SEP = 0.34;
  const sitio = (k) => ({ x: c.x + lado.x * (1 - k) * SEP, y: (c.y ?? 1) + 0.02, z: c.z + lado.z * (1 - k) * SEP });
  if (c && vista.escena && vista.oferta !== true) import('three').then((m) => { T = m; grupo = new T.Group(); grupo.name = 'cliente:banco';  vista.escena.add(grupo); return calienta(); }).catch((err) => console.warn('[cliente] banco', err));
  // El pozo está a oscuras: las piezas llevan su propia luz de flexo (desde arriba y un lado), sin añadir luces a la escena, que obligaría a recompilarlo todo.
  const flexo = (m) => { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    { vec3 nL = normalize( ( viewMatrix * vec4( 0.35, 0.85, -0.4, 0.0 ) ).xyz ), vL = normalize( vViewPosition ), hL = normalize( nL + vL ); float d = max( dot( normal, nL ), 0.0 ), b = pow( max( dot( normal, hL ), 0.0 ), 38.0 ), o = pow( 1.0 - max( dot( normal, vL ), 0.0 ), 3.0 );
      totalEmissiveRadiance += vec3( 1.0, 0.74, 0.46 ) * ( diffuseColor.rgb * ( 0.10 + 1.15 * d ) + b * 0.35 ) + vec3( 0.03, 0.05, 0.05 ) * o; }`); }; m.customProgramCacheKey = () => 'cliente-flexo'; return m; };
  // Los materiales se hacen una vez y no se sueltan: al soltarlos se perdía el programa y cada oferta lo volvía a compilar a mitad de partida.
  const hechos = {}, mat = (id, o) => () => (hechos[id] ||= flexo(new T.MeshStandardMaterial(o)));
  const hierro = mat('hierro', { color: 0x3d423d, roughness: 0.55, metalness: 0.75 }), laton = mat('laton', { color: 0x6b5a35, roughness: 0.5, metalness: 0.8 }), goma = mat('goma', { color: 0x17181a, roughness: 0.85 }), vidrio = mat('vidrio', { color: 0xffe2a8, emissive: 0xffb45a, emissiveIntensity: 0.5, roughness: 0.2 }), chapa = mat('chapa', { color: 0x8b8571, roughness: 0.6, metalness: 0.4 });
  const torno = (pts, mat, seg = 28) => new T.Mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg), mat), tubo = (pts, r, mat) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 24, r, 8), mat), en = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
  const HACER = {
    foco: () => [en(torno([[0, 0], [0.04, 0.01], [0.075, 0.05], [0.09, 0.11], [0.095, 0.115], [0.095, 0.125], [0.086, 0.125]], hierro()), 0, 0.09, 0, Math.PI / 2.3), en(new T.Mesh(new T.SphereGeometry(0.08, 24, 8, 0, Math.PI * 2, 0, 0.9), vidrio()), 0, 0.13, 0.055, Math.PI / 2.3), tubo([[0, 0.02, -0.05], [0.06, 0.01, -0.1], [0.12, 0.01, -0.04]], 0.009, goma())],
    cerrojos: () => [0, 1].flatMap((k) => [en(torno([[0, 0], [0.018, 0], [0.018, 0.17], [0.012, 0.18], [0, 0.18]], hierro()), -0.09, 0.03 + k * 0.045, -0.03 + k * 0.05, 0, 0.2 * k, -Math.PI / 2), en(torno([[0.02, 0], [0.032, 0.005], [0.032, 0.03], [0.02, 0.035]], laton()), 0.02, 0.03 + k * 0.045, -0.03 + k * 0.05, 0, 0.2 * k, -Math.PI / 2)]),
    arpon: () => [en(torno([[0, 0], [0.012, 0.004], [0.014, 0.2], [0.02, 0.21], [0.02, 0.23], [0.006, 0.24], [0.004, 0.33], [0, 0.35]], hierro()), -0.16, 0.05, 0, 0, 0, -Math.PI / 2 + 0.06), tubo([[-0.12, 0.045, 0], [-0.13, 0.0, 0.03], [-0.1, -0.01, 0.05]], 0.012, goma()), tubo([[0, 0.06, 0], [0.04, 0.02, 0.07], [-0.05, 0.01, 0.08], [-0.02, 0.012, 0.03]], 0.004, laton())],
    sordina: () => [0, 1, 2, 3].map((k) => en(torno([[0.035, 0], [0.066, 0.004], [0.07, 0.014], [0.066, 0.024], [0.035, 0.028]], goma()), 0.01 * (k % 2), 0.01 + k * 0.03, 0, 0.04 * k)),
    radio: () => [en(torno([[0, 0], [0.055, 0], [0.06, 0.01], [0.06, 0.05], [0.052, 0.06], [0, 0.062]], goma()), 0, 0.06, 0.02, Math.PI / 2.6), en(torno([[0, 0], [0.03, 0.002], [0.034, 0.01], [0, 0.012]], laton()), 0, 0.085, 0.055, Math.PI / 2.6), tubo([[0, 0.05, -0.02], [0.06, 0.02, -0.06], [0.12, 0.01, 0.01], [0.07, 0.01, 0.06]], 0.006, goma())],
    tanque: () => [en(torno([[0, 0], [0.05, 0.005], [0.062, 0.03], [0.062, 0.2], [0.045, 0.235], [0.016, 0.245], [0.016, 0.27], [0, 0.27]], hierro()), 0, 0, 0), en(torno([[0, 0], [0.03, 0], [0.03, 0.012], [0, 0.012]], laton()), 0, 0.27, 0)],
    botiquin: () => [en(torno([[0, 0], [0.07, 0], [0.075, 0.01], [0.075, 0.075], [0.07, 0.085], [0, 0.087]], chapa()), 0, 0, 0), tubo([[-0.05, 0.085, 0], [0, 0.115, 0], [0.05, 0.085, 0]], 0.005, laton())],
    campana: () => [en(torno([[0, 0.13], [0.025, 0.128], [0.036, 0.1], [0.042, 0.05], [0.066, 0.012], [0.07, 0], [0.062, 0.004], [0.036, 0.05]], laton()), 0, 0.02, 0), tubo([[-0.02, 0.15, 0], [0, 0.178, 0], [0.02, 0.15, 0]], 0.006, hierro())],
  };
  // Una pieza escondida de cada material y de cada forma, para que la primera oferta no se prepare al ir a dibujarla
  async function calienta() {
    if (!vista.calentar) return; await vista.resto; const g = new T.Group(); g.visible = false;
    for (const m of [hierro, laton, goma, vidrio, chapa]) g.add(torno([[0, 0], [0.01, 0], [0, 0.01]], m(), 6)); g.children.forEach((o) => { o.castShadow = o.receiveShadow = true; });
    grupo.add(g); try { await vista.calentar(g, null, { ritmo: 'menu' }); } finally { grupo.remove(g); g.traverse((o) => o.geometry?.dispose()); }
  }
  function montar(e) {
    const k = e.oferta ? e.oferta.join() : ''; if (k === clave) return; clave = k; for (const p of piezas) { p.traverse((o) => o.geometry?.dispose()); grupo.remove(p); } piezas = [];
    (e.oferta || []).forEach((id, n) => { const g = new T.Group(), s = sitio(n); g.position.set(s.x, s.y, s.z); g.rotation.y = -c.rot + Math.PI / 2; g.add(...(HACER[id] || HACER.tanque)()); g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); g.userData = { id, chapas: [0, 1, 2, 3, 4, 5].map((q) => { const f = en(torno([[0, 0], [0.0125, 0], [0.0125, 0.004], [0, 0.005]], laton(), 16), -0.07 + (q % 6) * 0.028, 0.002, 0.13); f.visible = false; g.add(f); return f; }) }; grupo.add(g); piezas.push(g); });
  }
  // Una mejora o dos: dos huecos en el banco. El primero ya lleva su chapa; la del segundo crece con la chatarra traída
  let topes = null, huecos = null; function marcas(e) {
    const s = segundaMejora(e, topes); if (!huecos) { if (!s) return; huecos = new T.Group(); huecos.rotation.y = -c.rot + Math.PI / 2; huecos.position.set(c.x, (c.y ?? 1) + 0.02, c.z); for (const k of [0, 1]) { const x = 0.52 + k * 0.095, a = en(torno([[0.03, 0], [0.038, 0.001], [0.038, 0.009], [0.03, 0.01]], goma()), x, 0, 0.08), d = en(torno([[0, 0], [0.029, 0], [0.029, 0.005], [0, 0.007]], laton()), x, 0.001, 0.08); huecos.add(a, d); if (k) huecos.userData.dos = d; } grupo.add(huecos); }
    huecos.visible = !!s; if (s) { const q = s.dos ? 1 : s.parte * 0.8; huecos.userData.dos.visible = q > 0.05; huecos.userData.dos.scale.set(q || 0.01, 1, q || 0.01); }
  }
  return {
    tope(l) { topes = l; },
    // la pieza más centrada en la mirada (por el lado y, si se mira lejos del banco, ninguna)
    elegir(e, yo, opciones) { if (!c) return null; const v = yo.camara; let mejor = -1, nota = 0.94; opciones.forEach((_, k) => { const s = sitio(k), d = [s.x - v.x, s.y + 0.06 - v.y, s.z - v.z], l = Math.hypot(...d), co = (d[0] * Math.cos(v.mira) * Math.cos(v.rot) + d[1] * Math.sin(v.mira) + d[2] * Math.cos(v.mira) * Math.sin(v.rot)) / l; if (co > nota) { nota = co; mejor = k; } }); mira = mejor; return opciones[mejor] || null; },
    pintar(e, yo, dt) { if (!grupo) return; grupo.visible = yo.lugar === 'sub' && (!!e.oferta || e.fase === 'parada'); if (grupo.visible) marcas(e); if (!e.oferta && !clave) return; montar(e); t += dt; if (yo.apunta?.id !== c.id) mira = -1; piezas.forEach((g, k) => { const s = sitio(k), sube = k === mira ? 0.05 : 0; g.position.y += (s.y + sube - g.position.y) * Math.min(1, dt * 9); const n = Object.values(e.votos || {}).filter((v) => v === g.userData.id).length; g.userData.chapas.forEach((f, q) => { f.visible = q < n; }); }); },
  };
}
