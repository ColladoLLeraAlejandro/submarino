// Submarino · «que dé más miedo»: color, desgaste y luz por variantes, SIN tocar formas ni mandos.
// Una tabla por variante (VARIANTES). Se elige en la dirección: ?miedo=a | b | c  (sin nada, o ?miedo=ahora: como estaba).
// Cómo funciona:
//  · Pintura: a cada material con luz (MeshStandardMaterial) se le añade, al dibujarse por primera vez, un trozo de
//    sombreado que le quita color, lo tiñe, lo oscurece y le pone mugre, chorretones y óxido según dónde está la pieza.
//    No se cambia ningún color del código: si el juego cambia el color de una tecla, sigue valiendo.
//  · Lo que se pulsa y lo que tiene luz propia (teclas, pilotos, tubos de colores, tripulantes) va «suave»: conserva
//    casi todo su color y no lleva mugre, para que se siga leyendo. Pantallas, letreros y halos no se tocan.
//  · Luz: escena.js (dentro) y exterior.js (fuera) leen sus luces, niebla y fondo de aquí (luz('dentro'), luz('fuera')).
// Aplicar la elegida a todo es poner su letra en POR_DEFECTO.
import * as THREE from 'three';

const POR_DEFECTO = 'b';

// pintura: sat (cuánto color queda, 1 = todo), tinte, brillo, mugre y óxido (0..1), colorOxido, aspereza (se suma),
//          mojado (chorretones que brillan), metal (multiplica), propia (multiplica la luz propia del esmalte)
export const VARIANTES = {
  // A · HIERRO VIEJO: acero gris verdoso comido por el óxido, bombillas amarillas y flojas, mucha sombra entre ellas
  a: {
    nombre: 'Hierro viejo', carteles: { nota: 0.04, cartel: 0.3, placa: 0.3, laton: 0.4 },
    dentro: {
      pintura: { sat: 0.18, tinte: [0.80, 0.80, 0.70], brillo: 0.60, mugre: 0.85, oxido: 0.5, desconchado: 0.6, colorOxido: 0x6a3416, aspereza: 0.25, mojado: 0, metal: 0.6, propia: 0.2 },
      ambiente: { cielo: 0x2a3236, suelo: 0x0c0906, fuerza: 0.20, oscuro: 0.05 },
      charco: { color: 0xffb060, fuerza: 15, angulo: 0.62 }, tono: { fuerza: 0.35, sat: 0.35 },
      lampara: { color: 0xffb870, k: 0.55 }, bombilla: 0xffc890,
      niebla: { color: 0x050403, cerca: 2.5, lejos: 13 }, fondo: 0x050403, parpadeo: 0.5, ojo: 0x6f8590,
    },
    fuera: {
      pintura: { sat: 0.2, tinte: [0.80, 0.78, 0.68], brillo: 0.72, mugre: 0.8, oxido: 0.6, desconchado: 0.5, colorOxido: 0x5a2c14, aspereza: 0.3, mojado: 0, metal: 0.5, propia: 0.18 },
      mar: { niebla: 0x02090e, arriba: 0x082636, medio: 0x030d16, abajo: 0x000203 },
      ambiente: 0.7, cerca: 0.75, bajoBarco: 0.7, nieve: 0.6,
    },
  },
  // B · FRÍO Y MOJADO: todo verdoso y frío, chapa que suda y brilla, tubos de luz blanca, aire con bruma
  b: {
    nombre: 'Frío y mojado', carteles: { nota: 0.04, cartel: 0.3, placa: 0.3, laton: 0.4 },
    dentro: {
      pintura: { sat: 0.24, tinte: [0.62, 0.84, 0.84], brillo: 0.66, mugre: 0.6, oxido: 0.28, desconchado: 0.2, colorOxido: 0x1c2e22, aspereza: 0.0, mojado: 0.7, metal: 1.1, propia: 0.2 },
      ambiente: { cielo: 0x1c4048, suelo: 0x04090a, fuerza: 0.30, oscuro: 0.07 },
      charco: { color: 0xd4efe6, fuerza: 11, angulo: 0.7 }, tono: { fuerza: 0.5, sat: 0.3, color: 0x2a9aa0 },
      lampara: { color: 0xcfe8e0, k: 0.5 }, bombilla: 0xdff4ee,
      niebla: { color: 0x071417, cerca: 1.2, lejos: 9 }, fondo: 0x071417, parpadeo: 0.8, ojo: 0x86b0a8,
    },
    fuera: {
      pintura: { sat: 0.3, tinte: [0.60, 0.82, 0.78], brillo: 0.6, mugre: 0.6, oxido: 0.4, desconchado: 0.2, colorOxido: 0x1a3024, aspereza: 0.0, mojado: 0.5, metal: 0.9, propia: 0.18 },
      mar: { niebla: 0x03110f, arriba: 0x0c3a34, medio: 0x051a19, abajo: 0x000403 },
      ambiente: 0.85, cerca: 0.8, bajoBarco: 0.6, nieve: 0.9, colorBajo: 0xcfe8d8,
    },
  },
  // C · CASI A OSCURAS: sin color y sin luz de sala; solo un cono estrecho por puesto y lo que brilla en los aparatos
  c: {
    nombre: 'Casi a oscuras', carteles: { nota: 0.03, cartel: 0.22, placa: 0.22, laton: 0.3 },
    dentro: {
      pintura: { sat: 0.12, tinte: [0.86, 0.86, 0.90], brillo: 0.5, mugre: 0.65, oxido: 0.3, desconchado: 0.45, colorOxido: 0x3a2014, aspereza: 0.2, mojado: 0.2, metal: 0.7, propia: 0.1 },
      ambiente: { cielo: 0x1a2026, suelo: 0x040404, fuerza: 0.09, oscuro: 0.03 },
      charco: { color: 0xffd6a8, fuerza: 12, angulo: 0.42 }, tono: { fuerza: 0, sat: 0 },
      lampara: { color: 0xffd6a8, k: 0.28 }, bombilla: 0xffe2b0,
      niebla: { color: 0x010101, cerca: 1.5, lejos: 10 }, fondo: 0x010101, parpadeo: 0.25, ojo: 0x4a5a66,
    },
    fuera: {
      pintura: { sat: 0.12, tinte: [0.84, 0.86, 0.92], brillo: 0.5, mugre: 0.7, oxido: 0.35, desconchado: 0.4, colorOxido: 0x2e1a10, aspereza: 0.25, mojado: 0, metal: 0.5, propia: 0.08 },
      mar: { niebla: 0x010305, arriba: 0x04121c, medio: 0x01060b, abajo: 0x000000 },
      ambiente: 0.4, cerca: 0.6, bajoBarco: 0.5, nieve: 0.45,
    },
  },
};

const pedida = (globalThis.location ? new URLSearchParams(location.search).get('miedo') : null) || POR_DEFECTO;
export const VARIANTE = VARIANTES[pedida.toLowerCase()] ? pedida.toLowerCase() : 'ahora';
export const V = VARIANTES[VARIANTE] || null;
// las luces de una zona ('dentro' | 'fuera'); null si es «ahora» (cada archivo guarda entonces sus valores de siempre)
export const luz = (zona) => V?.[zona] || null;
// un color con menos color (para la luz de sala)
export function apagar(hex, sat) { const c = new THREE.Color(hex), h = {}; c.getHSL(h); return c.setHSL(h.h, h.s * sat, h.l); }
// parpadeo de bombilla vieja: casi siempre 1; de vez en cuando, un par de tirones. n distingue una lámpara de otra
export function parpadeo(t, n, cuanto) {
  if (!cuanto) return 1;
  const fase = Math.sin(t * 0.37 + n * 2.1) * Math.sin(t * 0.23 + n * 5.3);   // lento: abre una ventana de vez en cuando
  if (fase < 1 - cuanto * 0.35) return 1;
  return Math.sin(t * 43 + n) * Math.sin(t * 17.3) > 0.1 ? 0.25 : 1;
}

// ---------------------------------------------------------------- la pintura
const GLSL_COMUN = /* glsl */`
uniform vec3 uMTinte; uniform vec4 uMA; uniform vec3 uMOxido; uniform vec4 uMB; uniform float uMDes; uniform float uMT;
varying vec3 vMW;
float mH(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float mN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(mH(i), mH(i + vec3(1, 0, 0)), f.x), mix(mH(i + vec3(0, 1, 0)), mH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(mH(i + vec3(0, 0, 1)), mH(i + vec3(1, 0, 1)), f.x), mix(mH(i + vec3(0, 1, 1)), mH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
// uMA = (sat, brillo, mugre, oxido) · uMB = (aspereza, mojado, metal, escala del ruido)
const GLSL_COLOR = /* glsl */`
float mGris = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
#ifdef MIEDO_SUAVE
  diffuseColor.rgb = mix(vec3(mGris), diffuseColor.rgb, mix(uMA.x, 1.0, 0.7)) * mix(uMTinte, vec3(1.0), 0.6) * mix(uMA.y, 1.0, 0.55);
  float mOx = 0.0, mCh = 0.0;
#else
  float mOx = 0.0;
  vec3 mC = mix(vec3(mGris), diffuseColor.rgb, uMA.x) * uMTinte * uMA.y;
  vec3 mP = vMW * uMB.w * 4.3;   // el moteado fino sale de dos ondas cruzadas (barato); las manchas grandes y los chorretones, de ruido
  float mN1 = mN(vMW * uMB.w);
  float mCh = mN(vec3(vMW.x * 7.0, vMW.y * 0.8, vMW.z * 7.0));               // chorretones: ruido estirado hacia abajo
  float mN2 = 0.5 + 0.5 * sin(dot(mP, vec3(1.7, 0.9, 1.3)) + 9.0 * mN1) * sin(dot(mP, vec3(-0.8, 1.6, 1.1)) + 9.0 * mCh);
  float mSucio = smoothstep(0.3, 0.85, mN1 * 0.55 + mN2 * 0.2 + mCh * 0.45);
  mC *= 1.0 - uMA.z * mSucio * 0.8;
  float mUmbral = 1.0 - uMA.w * 0.6;
  mOx = uMA.w > 0.0 ? smoothstep(mUmbral, mUmbral + 0.1, mN1 * 0.6 + mN2 * 0.22 + mCh * 0.3) : 0.0;
  mOx *= 1.0 - 0.8 * smoothstep(0.3, 0.7, mGris);   // en lo claro (las caras de los aparatos) casi no hay óxido: que se lean
  mC = mix(mC, uMOxido * uMA.y * (0.5 + 0.8 * mN2), mOx * 0.85);
  // desconchones: trozos donde la pintura ha saltado y asoma la chapa oscura, de borde duro (en lo claro, la mitad)
  float mUD = 1.0 - uMDes * 0.5 * (1.0 - 0.5 * smoothstep(0.3, 0.7, mGris));
  float mDes = uMDes > 0.0 ? smoothstep(mUD, mUD + 0.015, mN2 * 0.45 + mCh * 0.35 + mN1 * 0.3) * (1.0 - mOx) : 0.0;
  mC = mix(mC, vec3(0.05, 0.045, 0.04) + uMOxido * 0.12 * mN1, mDes);
  mOx = max(mOx, mDes * 0.6);
  diffuseColor.rgb = mC;
#endif
`;
const GLSL_ASPEREZA = /* glsl */`
#ifndef MIEDO_SUAVE
  roughnessFactor = clamp(roughnessFactor + uMB.x + mOx * 0.45 - uMB.y * smoothstep(0.45, 0.75, mCh + 0.07 * sin(vMW.y * 11.0 + uMT * 1.6 + mN1 * 14.0)) * 0.6, 0.06, 1.0);
#endif
`;
const GLSL_METAL = /* glsl */`
#ifndef MIEDO_SUAVE
  metalnessFactor = clamp(metalnessFactor * uMB.z * (1.0 - mOx), 0.0, 1.0);
#endif
`;
const unis = {}, reloj = { value: 0 };
// la chapa mojada reluce: el brillo de los chorretones se mueve despacio con el reloj (lo adelanta ambiente.js)
export const relojMiedo = (t) => { reloj.value = t % 1000; };
function uniformes(zona) {
  if (unis[zona]) return unis[zona];
  const p = V[zona].pintura;
  return (unis[zona] = {
    uMTinte: { value: new THREE.Color(...p.tinte) }, uMA: { value: new THREE.Vector4(p.sat, p.brillo, p.mugre, p.oxido) },
    uMOxido: { value: new THREE.Color(p.colorOxido) }, uMDes: { value: p.desconchado ?? 0 }, uMT: reloj, uMB: { value: new THREE.Vector4(p.aspereza, p.mojado, p.metal, zona === 'fuera' ? 1.3 : 2.6) },
  });
}
// ¿va suave? lo que se pulsa, lo que lleva alguien (o la cámara), lo marcado, y lo que brilla de verdad
function esSuave(malla, mat) {
  if (mat.userData.miedo === 'suave') return true;
  const em = mat.emissive; if (!mat.emissiveMap && (0.3 * em.r + 0.59 * em.g + 0.11 * em.b) * mat.emissiveIntensity >= 0.03) return true;   // (en lineal: el latón, que apenas brilla, no entra)
  for (let q = malla; q; q = q.parent) { if (q.userData.id != null || q.userData.miedo === 'suave' || q.isCamera) return true; if (q.userData.miedo === 'todo') return false; }
  return false;
}
function tratar(malla, mat, zona) {
  mat.userData.miedoVisto = true;
  if (!mat.isMeshStandardMaterial || mat.userData.miedo === 'no') return;
  const suave = esSuave(malla, mat), p = V[zona].pintura, u = uniformes(zona), local = zona === 'fuera';
  // la luz propia del esmalte de juguete (del mismo color que la pieza, floja) se apaga casi del todo
  if (!suave && (mat.emissiveMap || mat.emissive.getHex() !== 0)) mat.emissiveIntensity *= p.propia;
  const antes = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    antes?.call(mat, sh, r);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMW;')
      .replace('#include <project_vertex>', `#include <project_vertex>\n${local ? 'vMW = transformed;' : 'vec4 mW = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\n mW = instanceMatrix * mW;\n#endif\n vMW = (modelMatrix * mW).xyz;'}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + (suave ? '#define MIEDO_SUAVE\n' : '') + GLSL_COMUN)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + GLSL_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + GLSL_ASPEREZA)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + GLSL_METAL);
  };
  const clave = mat.customProgramCacheKey?.() ?? '';
  mat.customProgramCacheKey = () => `${clave}|miedo-${zona}-${suave ? 's' : 'p'}`;
  mat.needsUpdate = true;
}
// Se llama una vez por escena. Cada pieza se trata la primera vez que se dibuja: vale también para lo que se monta más
// tarde (averías, el fondo del mar, los tripulantes). La escena de elegir tripulante no se marca y queda como estaba.
let enganchado = false;
export function conMiedo(escena, zona) {
  if (!V) return;
  escena.userData.miedoZona = zona;
  if (enganchado) return; enganchado = true;
  const vieja = THREE.Mesh.prototype.onBeforeRender;
  THREE.Mesh.prototype.onBeforeRender = function (r, esc, cam, geo, mat, grupo) {
    if (mat && !mat.userData.miedoVisto && esc.userData?.miedoZona) tratar(this, mat, esc.userData.miedoZona);
    vieja.call(this, r, esc, cam, geo, mat, grupo);
  };
}

// ---------------------------------------------------------------- menos carteles a la vista
// Las notas de papel, placas y letreros tienen luz propia y de lejos llenan la sala. Con miedo, cada uno se apaga con la
// distancia: a menos de 1,5 m se lee entero; a más de 2,7 m queda en su mínimo (las notas, casi negras; los letreros
// de sala y de dirección y las placas, en penumbra). No se esconde ni se mueve nada: lo que se pulsa se sigue pulsando.
// Carteles replanteados (Alejandro: «me saca del juego tanto papel así de cartel»). ?carteles=antes los deja como estaban.
//  · Las notas de papel dejan de estar en la pared: en su sitio queda una chapita de latón pequeña, y lo que decían
//    sale escrito en pantalla cuando estás cerca y la miras (arte.js: nota).
//  · Las placas pierden el marco dorado y el amarillo: chapa oscura con letra gastada (arte.js: placa).
//  · Los rótulos de lo que no sirve para jugar y los repetidos se quitan (escena.js).
export const CARTELES_NUEVOS = !!V && (globalThis.location ? new URLSearchParams(location.search).get('carteles') : null) !== 'antes';
const carteles = [];
export function esCartel(malla, tipo, texto = null) { if (V?.carteles) carteles.push({ malla, tipo, texto, base: malla.material.color.clone(), pos: null }); return malla; }
const seVe = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
let letrero = null, leido = null; const mira = new THREE.Vector3(), hacia = new THREE.Vector3();
function leer(texto) {
  if (texto === leido || !globalThis.document) return; leido = texto;
  if (letrero) letrero.style.bottom = innerHeight < 520 ? '6px' : '17%';   // en un móvil apaisado, abajo del todo: en medio tapaba los mandos
  if (!letrero) { letrero = document.createElement('div'); letrero.id = 'chapita';
    letrero.style.cssText = 'position:fixed;left:50%;bottom:17%;transform:translateX(-50%);max-width:min(560px,86vw);padding:9px 16px;background:#0b1110d9;border:1px solid #3a4a44;border-radius:4px;color:#d8d2ba;font:600 16px/1.35 system-ui,sans-serif;text-align:center;pointer-events:none;z-index:4;transition:opacity .25s;opacity:0';
    document.body.appendChild(letrero); }
  if (texto) letrero.textContent = texto; letrero.style.opacity = texto ? '1' : '0';
}
export function pintarCarteles(cam) {
  if (!V?.carteles) return;
  const ojo = cam.position; let mejor = null, cuanto = 0.9;
  if (CARTELES_NUEVOS) cam.getWorldDirection(mira);
  for (const c of carteles) {
    if (!c.pos) { if (!c.malla.parent) continue; c.pos = c.malla.getWorldPosition(new THREE.Vector3()); }
    const d = c.pos.distanceTo(ojo), k = Math.min(1, Math.max(0, (2.7 - d) / 1.2)), m = V.carteles[c.tipo] ?? 0.4;
    c.malla.material.color.copy(c.base).multiplyScalar(m + (1 - m) * k);
    if (c.texto && d < 2.3 && d > 0.05 && seVe(c.malla)) { const p = hacia.copy(c.pos).sub(ojo).divideScalar(d).dot(mira); if (p > cuanto) { cuanto = p; mejor = c; } }
  }
  if (CARTELES_NUEVOS) leer(mejor ? mejor.texto : null);
}
// fuera del interior (por el periscopio, de buzo) no hay nada que leer
export const callarCarteles = () => leer(null);
