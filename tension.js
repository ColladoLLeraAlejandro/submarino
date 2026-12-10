// Submarino · tensión (10-12): lo que hace que una avería dé miedo con el aspecto nuevo, y el remate de la imagen.
//  · Fuego: humo negro que sube, se aplasta contra el techo y corre por él; ascuas que saltan; el aire de la sala se
//    cierra y se pone pardo cuanto más cerca estás.
//  · Inundación: el agua deja de ser azul de piscina; es negra y verdosa, con reflejos que se mueven por encima.
//  · Remate: los bordes de la pantalla se oscurecen (y se cierran un poco más con la criatura encima) y un grano fino.
// Solo dibujo: nada de aquí se pulsa ni choca. Con ?tension=0 (o ?miedo=ahora) no se monta nada.
import * as THREE from 'three';
import { V } from './miedo.js';
import { LARGO, SUELO_Y, ALTO_N } from './barco.js';

const q = globalThis.location ? new URLSearchParams(location.search) : null;
export const TENSION = !!V && q?.get('tension') !== '0';
const FOCOS = 3, HUMO = 80, ASCUAS = 26;

export function montarTension(escena, contenedor, { ancho = 3 } = {}) {
  const grupo = new THREE.Group(); grupo.userData.miedo = 'suave'; escena.add(grupo);
  const uni = { uT: { value: 0 }, uTam: { value: 9 }, uF: { value: Array.from({ length: FOCOS }, () => new THREE.Vector4()) }, uH: { value: new Float32Array(FOCOS) } };
  const cabeza = `attribute float aS; attribute float aE; uniform vec4 uF[${FOCOS}]; uniform float uH[${FOCOS}]; uniform float uT, uTam; varying float vA; varying float vC; varying float vL;`;
  const nube = (n, vertex, fragment, blending) => {
    const pos = new Float32Array(FOCOS * n * 3), sem = new Float32Array(FOCOS * n), em = new Float32Array(FOCOS * n);
    for (let f = 0; f < FOCOS; f++) for (let i = 0; i < n; i++) { sem[f * n + i] = (i + Math.random() * 0.7) / n; em[f * n + i] = f; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sem, 1)); g.setAttribute('aE', new THREE.BufferAttribute(em, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, blending, vertexShader: cabeza + vertex, fragmentShader: fragment }));
    m.frustumCulled = false; m.renderOrder = 5; m.visible = false; grupo.add(m); return m;
  };
  // humo: sube en columna el primer tercio de su vida, toca techo y se abre a lo largo de la sala, colgando un poco
  const humo = nube(HUMO, `
    void main() { int i = int(aE + 0.5); vec4 f = uF[i]; float h = uH[i];
      float v = fract(uT * 0.11 + aS), s = aS * 91.0, sube = min(1.0, v * 3.0), corre = max(0.0, v - 0.333) / 0.667;
      vec3 p = vec3(f.x, f.y + 0.3 + (h - 0.5) * sube, f.z * (1.0 - 0.75 * corre));
      p.x += sin(s) * 0.2 * sube + sin(s * 1.3) * corre * 4.2 + 0.08 * sin(uT * 0.7 + s);
      p.z += cos(s * 1.7) * 0.16 * sube + cos(s * 2.1) * corre * 1.0;
      p.y -= corre * corre * 0.3 + 0.05 * sin(uT * 0.5 + s * 3.0) * corre;
      vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uTam * (16.0 + 70.0 * v) / max(0.05, -mv.z), 2.0, 300.0);
      vA = f.w * smoothstep(0.0, 0.06, v) * (1.0 - smoothstep(0.65, 1.0, v)) * smoothstep(0.25, 1.1, -mv.z);
      vC = (1.0 - sube) * (1.0 - sube); vL = 1.0 - 0.65 * corre; }`,
    `varying float vA; varying float vC; varying float vL; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float k = 1.0 - d;
      gl_FragColor = vec4(mix(vec3(0.12, 0.105, 0.095) * vL, vec3(0.8, 0.32, 0.07), vC * 0.8), vA * 0.5 * k * sqrt(k)); }`, THREE.NormalBlending);
  // ascuas: chispas que saltan del fuego y se apagan subiendo
  const ascuas = nube(ASCUAS, `
    void main() { int i = int(aE + 0.5); vec4 f = uF[i]; float s = aS * 57.0, v = fract(uT * (0.45 + 0.4 * fract(s)) + aS);
      vec3 p = vec3(f.x + sin(s + uT * 2.3) * 0.28 * v + sin(s * 3.0) * 0.12, f.y + 0.25 + 1.6 * v * (0.6 + 0.4 * fract(s * 1.7)), f.z + cos(s * 1.7 + uT * 1.9) * 0.28 * v);
      vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
      gl_PointSize = clamp(uTam * 3.4 / max(0.05, -mv.z), 2.0, 7.0);
      vA = f.w * (1.0 - v) * (0.6 + 0.4 * sin(uT * 23.0 + s * 9.0)) * 1.6; vC = v; vL = 1.0; }`,
    `varying float vA; varying float vC; varying float vL; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.3), vec3(1.0, 0.25, 0.05), vC), vA * (1.0 - d)); }`, THREE.AdditiveBlending);

  // reflejos sobre el agua de la inundación: dos capas de vetas claras que se cruzan despacio
  const lz = document.createElement('canvas'); lz.width = 256; lz.height = 256;
  { const c = lz.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256); let sm = 5; const R = () => { sm = (sm * 1664525 + 1013904223) | 0; return ((sm >>> 0) % 100000) / 100000; };
    for (let n = 0; n < 70; n++) { const x = R() * 256, y = R() * 256, l = 20 + R() * 60, a = 0.06 + R() * 0.16; c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1 + R() * 2.5; c.lineCap = 'round';
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.quadraticCurveTo(x + dx + l / 2, y + dy + (R() - 0.5) * 16, x + dx + l, y + dy + (R() - 0.5) * 8); c.stroke(); } } }
  const capas = [0, 1].map((n) => { const t = new THREE.CanvasTexture(lz); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(LARGO / (n ? 2.3 : 3.4), ancho / (n ? 2.3 : 3.4));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(LARGO, ancho), new THREE.MeshBasicMaterial({ map: t, color: 0x9fd0c0, transparent: true, opacity: n ? 0.1 : 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.x = LARGO / 2; m.renderOrder = 6; m.visible = false; grupo.add(m); return m; });

  // remate: bordes oscuros y grano, por encima de la imagen y por debajo de los letreros de la pantalla
  const capa = (id, css) => { const d = document.createElement('div'); d.id = id; d.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:3;' + css; contenedor.appendChild(d); return d; };
  const vineta = capa('vineta', 'background:radial-gradient(ellipse at 50% 52%, transparent 48%, rgba(0,0,0,.34) 78%, rgba(0,0,0,.72) 100%);');
  const cierre = capa('cierre', 'background:radial-gradient(ellipse at 50% 50%, transparent 30%, rgba(0,0,0,.85) 95%);opacity:0;');
  const gr = document.createElement('canvas'); gr.width = gr.height = 160; { const c = gr.getContext('2d'), im = c.createImageData(160, 160); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255 * (0.045 + 0.05 * Math.abs(v / 255 - 0.5)); } c.putImageData(im, 0, 0); }
  const grano = capa('grano', `background-image:url(${gr.toDataURL()});background-size:160px 160px;`);
  let tGrano = 0, cierreK = 0;

  return {
    // la capa de encima: se llama siempre (dentro, fuera y por el periscopio). susto: 0..1
    capa(t, susto = 0) {
      if (t - tGrano > 0.07) { tGrano = t; grano.style.backgroundPosition = `${(Math.random() * 160) | 0}px ${(Math.random() * 160) | 0}px`; }
      const k = Math.round(Math.min(1, susto) * (0.75 + 0.25 * Math.sin(t * 5)) * 20) / 20; if (k !== cierreK) { cierreK = k; cierre.style.opacity = String(k * 0.75); }
    },
    // dentro: fuegos (hasta tres con humo), agua. sitio(a) → { x, y, z } de una avería. Devuelve cuánto humo respira la cámara (0..1)
    animar(e, t, { cam, alto = 800, ya = -99, sitio }) {
      uni.uT.value = t; uni.uTam.value = alto * 0.0115;
      let n = 0, respira = 0;
      for (const a of e.averias) { if (a.tipo !== 'fuego' || n >= FOCOS) continue; const p = sitio(a), nv = a.n ?? 0, f = 1 - (a.progreso || 0) * 0.75;
        uni.uF.value[n].set(p.x, p.y, p.z, f); uni.uH.value[n] = Math.min(2.45, ALTO_N[nv] ?? 2.4) - (p.sentina ? 0.2 : 0); n++;
        if (Math.abs(cam.position.y - (SUELO_Y[nv] + 1.2)) < 1.6) respira = Math.max(respira, f * Math.max(0, 1 - Math.abs(p.x - cam.position.x) / 8)); }
      for (let i = n; i < FOCOS; i++) uni.uF.value[i].w = 0;
      humo.visible = ascuas.visible = n > 0;
      const hay = e.agua > 0.5; capas.forEach((m, i) => { m.visible = hay; if (!hay) return; m.position.y = ya + 0.004 + i * 0.002; m.material.map.offset.set(t * (i ? -0.013 : 0.02), t * (i ? 0.017 : 0.008)); });
      return respira;
    },
    destruir() { for (const d of [vineta, cierre, grano]) d.remove(); },
  };
}
