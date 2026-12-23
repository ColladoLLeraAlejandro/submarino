// La comprobación previa, en la propia sala: que te oigan, que el ordenador vaya bien y con quién llega la voz. Sin tecnicismos y sin obligar a nada.
import { ajustes } from './ajustes.js';
import { estadoMicro, pedirMicro, callar, vozAhora, oirme, oyendome } from './micro.js';
import { recordar, leerEquipo } from './calidad.js';

const AYUDA = { no: 'El navegador no deja usar el micro. Toca el candado junto a la dirección, permítelo y recarga. Sin micro también se juega.', 'no hay': 'No se encuentra ningún micro. Enchufa uno y prueba otra vez, o juega sin él.' };
const MIDE = 2.5, ESPERA = 12;   // segundos de medida · tope esperando a que acabe de cargar todo

// ---------- qué equipo es ----------
let eq = null; const equipo = () => (eq ||= leerEquipo()), SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i, UA = navigator.userAgent;
export function navegador(ua = UA) {
  const v = {}; for (const [, k, n] of ua.matchAll(/(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/g)) v[k] = n; const [k, n] = v.Edg ? ['Edge', v.Edg] : v.OPR ? ['Opera', v.OPR] : v.Firefox ? ['Firefox', v.Firefox] : v.Chrome ? ['Chrome', v.Chrome] : v.Version ? ['Safari', v.Version] : ['otro navegador', ''];
  return { nombre: k, version: n, sistema: /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'ChromeOS' : 'Linux' };
}
export const SIN_GRAFICA = `Tu navegador va sin la gráfica. En su Configuración, apartado «${navegador().nombre === 'Edge' ? 'Sistema y rendimiento' : 'Sistema'}», activa la aceleración de gráficos y reinícialo.`;
export const tarjetaCorta = (t) => { const a = /^ANGLE \([^,]*, *(.*)\)$/.exec(t || '')?.[1] || t || ''; return a.replace(/^ANGLE Metal Renderer: */, '').replace(/\((R|TM)\)/gi, '').replace(/ *(Direct3D|OpenGL|D3D|\(0x|, *Unspecified|, *Version|\/PCIe|vs_\d).*$/i, '').replace(/\s+/g, ' ').trim().slice(0, 48) || 'desconocida'; };
let version = ''; fetch(new URL('../version.json', import.meta.url), { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((v) => { version = String(v?.commit || v?.version || '').slice(0, 8); }).catch(() => {});

// Cómo va jugando: imágenes por segundo de los últimos minutos (de diez en diez segundos) y cuántas veces se ha cortado algo
export function crearMarcha() {
  let t = 0, k = 0, l = [], cortes = 0, tC = 0, solo = false; const antes = new Map(); return {
    vaciar() { t = k = cortes = 0; l = []; antes.clear(); solo = false; },
    cuadro(dt, P, cuenta) {
      if (cuenta) { t += dt; k++; if (t >= 10) { l.push(k / t); if (l.length > 18) l.shift(); t = k = 0; } } if ((tC += dt) < 1 || P.solo) return; tC = 0; let c = []; try { c = P.conexiones?.() || []; } catch {}
      for (const x of c) if (!x.yo) { const m = x.ausente ? 0 : x.camino === 'lento' ? 1 : 2, a = antes.get(x.id); if (a > m) cortes++; antes.set(x.id, m); } if (P.sinAnf && !solo) cortes++; solo = !!P.sinAnf;
    },
    datos() { const v = l.length ? l : t > 1 ? [k / t] : []; return v.length ? { media: Math.round(v.reduce((a, b) => a + b, 0) / v.length), peor: Math.round(Math.min(...v)), min: Math.max(1, Math.round((v.length * 10) / 60)), cortes } : { cortes }; },
  };
}
// La línea de «Copiar resultado»: ni direcciones, ni código de sala, ni nada que no se vea en pantalla
export function lineaResultado({ P, medida, marcha, nivel, micro, callado }) {
  const n = navegador(), s = P?.sala?.jugadores || [], m = marcha?.datos(), q = ['baja', 'media', 'alta', 'máxima'][nivel] || nivel; let c = []; try { c = P?.conexiones?.() || []; } catch {}
  const van = c.filter((x) => !x.yo).map((x) => `${x.nombre} ${x.ausente ? 'fuera' : `${x.camino}${x.voz === 'si' ? ' y voz' : x.voz === 'no' ? ' sin voz' : ', voz conectando'}`}`).join(', ');
  return [`Submarino ${version || 'de pruebas'}`, `${n.nombre} ${n.version}`.trim() + `, ${n.sistema}`, `gráfica ${tarjetaCorta(equipo().tarjeta)}${medida.software ? ' (sin aceleración)' : ''}`, `calidad ${q}${medida.fps ? `, ${Math.round(medida.fps)} f/s` : ''}${medida.bajado ? `, bajada ${medida.bajado}` : ''}`,
    m?.media && `jugando ${m.media} f/s (peor ${m.peor}) en ${m.min} min`, m && `${m.cortes} ${m.cortes === 1 ? 'corte' : 'cortes'}`, `micro ${micro === 'si' ? (callado ? 'cerrado' : 'sí') : micro === 'sin pedir' ? 'sin probar' : 'no'}`, van, s.length > 1 ? `${s.length} en la sala` : 'solo'].filter(Boolean).join(' · ');
}

// ---------- el ordenador ----------
// Mide cuadros de verdad con el fondo del menú (juego.js lo pinta a todo ritmo mientras tanto). Si no llega, baja un punto y vuelve a mirar, dos veces como mucho.
export function crearMedida(vista, { fija = false } = {}) {
  const M = { software: SOFTWARE.test(equipo().tarjeta), estado: 'espera', bajado: 0, fps: 0 }; let t = 0, l = [], calma = 0.8, esperado = 0, de = -1; const NIV = ['baja', 'media', 'alta', 'máxima'], cual = () => NIV.indexOf(vista.medidas?.().nivel);
  M.midiendo = () => M.estado === 'mide';
  M.pedir = (cargado, dt) => { if (M.estado !== 'espera') return; esperado += dt; if (cargado || esperado > ESPERA) { M.estado = 'mide'; de = cual(); l = []; t = 0; calma = 0.8; } };
  // dt, el de verdad, sin recortar. Manda el cuadro de en medio: un tirón suelto no cuenta, ir lento siempre sí, y acaba siempre
  M.cuadro = (dt) => {
    if (M.estado !== 'mide') return; if (calma > 0) { calma -= dt; return; } l.push(dt); t += dt; if (t < MIDE || l.length < 4) return;
    const o = [...l].sort((a, b) => a - b), medio = o[o.length >> 1], sin = l.length > 8 ? t - o.at(-1) : t, n = l.length > 8 ? l.length - 1 : l.length; M.fps = n / sin;
    const flojo = M.fps < 46 || l.filter((x) => x > 0.026).length / l.length > 0.35, nivel = cual(); if (nivel >= 0 && nivel < de) M.bajado = Math.max(M.bajado, 1);   // la vista también se baja sola
    if (flojo && !fija && nivel > 0 && M.bajado < 2) { const golpe = medio > 0.05, a = golpe ? 0 : nivel - 1; M.bajado++; recordar(a); try { golpe && vista.socorro ? vista.socorro() : vista.calidad?.(a); } catch (err) { console.warn('[previa] calidad', err); } l = []; t = 0; calma = 0.8; return; }
    M.flojo = flojo; M.estado = 'hecho';
  };
  M.deGolpe = () => { M.bajado = Math.max(1, M.bajado); if (M.estado === 'mide') { l = []; t = 0; calma = 0.8; } };   // la ha bajado el socorro: se vuelve a mirar
  M.texto = () => (M.software ? SIN_GRAFICA : M.estado !== 'hecho' ? 'Mirando cómo va…' : M.flojo ? 'Va justo. Cierra otras pestañas y programas' : M.bajado ? 'Irá justo: lo he puesto más ligero' : 'Va bien');
  return M;
}

// ---------- con quién llega la voz ----------
// Lo que diga partida.js (P.conexiones()); si no, por el canal directo. → 'si' | 'espera' | 'no'
const desde = new Map();
export function voces(P, ahora = performance.now()) {
  const r = new Map(), s = P?.sala; if (!s) return r; let c = null; try { c = P.conexiones?.(); } catch {} const de = (id) => (Array.isArray(c) ? c.find((x) => x.id === id) : c?.[id]), pares = P.red?.estado?.().pares || {};
  s.jugadores.forEach((j, i) => {
    if (i === P.yoI || j.ausente) { desde.delete(j.id); return; } const x = de(j.id), v = typeof x === 'string' ? x : x?.voz ?? x?.estado; let q;
    if (v === 'si') q = 'si'; else if (v === 'no') q = 'no'; else q = pares[j.id]?.fiable === 'open' ? 'si' : 'espera';
    if (q === 'espera') { if (!desde.has(j.id)) desde.set(j.id, ahora); if (ahora - desde.get(j.id) > 20000) q = 'no'; } else desde.delete(j.id); r.set(j.id, q);
  }); return r;
}
export const TEXTO_VOZ = { si: 'Os oís', espera: 'Conectando', no: 'No os oís' };

// ---------- quién está listo ----------
// Cada uno lo cuenta a los demás por los avisos de la sala; se repite cada pocos segundos para quien acaba de entrar
export function crearListos() {
  const otros = new Map(); let mio = false, t = -99, antes = null; return {
    get mio() { return mio; }, poner(v) { mio = !!v; t = -99; }, vaciar() { otros.clear(); mio = false; antes = null; },
    recibir(id, o) { if (id) otros.set(id, !!o.listo); }, de: (id) => otros.get(id) === true,
    latir(P, ahora) { if (!P?.sala || P.solo || P.sala.jugadores.length < 2) return; if (antes === mio && ahora - t < 4) return; antes = mio; t = ahora; P.avisar({ t: 'previa', listo: mio }); },
  };
}

// ---------- lo que se ve ----------
export function nodosPrevia(h, op, { contexto, alMicro, medida }) {
  const b = op('micro', '', async () => { if (estadoMicro() === 'si') { callar(); if (ajustes.callado) oirme(false); } else { const p = pedirMicro(contexto()); pinta(); if (await p === 'si') { alMicro(); if (!ajustes.callado) oirme(true, contexto()); } } pinta(); }, { class: 'op menor' });
  const eco = op('oirme', '', () => { oirme(!oyendome(), contexto()); pinta(); }, { class: 'op menor' }), nivel = h('i.nivel'), dice = h('p.suave', { id: 'dice-micro', role: 'status' }), pc = h('span', { id: 'dice-equipo' });
  const pon = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  function pinta() {
    const e = estadoMicro(), si = e === 'si' && !ajustes.callado; pon(b, e === 'si' ? (ajustes.callado ? 'Micro cerrado' : 'Micro abierto') : e === 'pidiendo' ? 'Dale permiso al navegador' : 'Probar el micro'); eco.hidden = !si; pon(eco, oyendome() ? 'Parar' : 'Oírme');
    pon(dice, AYUDA[e] || (si && oyendome() ? 'Habla: te oyes un segundo después.' : e === 'si' ? 'Mejor con auriculares, para no colar el juego por el micro.' : 'Mejor con auriculares. Sin micro también se juega.')); dice.classList.toggle('mal', !!AYUDA[e]);
    const v = si ? vozAhora() : 0; nivel.style.transform = `scaleX(${v.toFixed(2)})`; pon(pc, medida.texto()); pc.classList.toggle('mal', !!medida.software || !!medida.flojo);
  }
  pinta(); return { nodo: h('section.previa', { id: 'previa', 'aria-label': 'Antes de bajar' }, h('dl', {}, h('dt', {}, 'Tu voz'), h('dd', {}, h('.fila', {}, b, eco, nivel), dice), h('dt', {}, 'Tu ordenador'), h('dd', {}, pc))), pinta };
}
