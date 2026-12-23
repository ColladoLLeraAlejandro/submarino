// Lo poco que hay en pantalla: el punto, la acción de lo que miras, una línea de objetivo que se va sola, subtítulos si se piden,
// el aire cuando cuenta, y el velo de cuando no eres dueño de ti (cogido, capullo, perdido, golpe).
import { rombo, enModoMando } from './mando.js';
import { enModoDedos } from './tactil.js';
import { sabe } from './ayudas.js';
const NOMBRE_COSA = (e, i) => e.jugadores[i]?.nombre || 'alguien';
// lo que oye quien no oye. El Eco imitando se escribe igual que la voz de verdad: tampoco aquí se distingue.
export function subtitulo(s, e, yo) {
  const aqui = !s.lugar || s.lugar === yo.lugar, d = s.x != null ? Math.hypot(s.x - yo.x, s.z - yo.z) : 0; if (!aqui || d > 18) return '';
  switch (s.tipo) {
    case 'casco': return '[golpe en el casco]'; case 'rasca': return '[algo araña el casco]'; case 'roce': return '[algo roza el casco]'; case 'voznadie': return '[una voz lejana en la radio]'; case 'choque': return '[el casco cruje]'; case 'portazo': return '[portazo]'; case 'golpepuerta': return '[golpes en una puerta]'; case 'cede': return '[una puerta cede]';
    case 'puerta': return s.fuerte ? '[portazo]' : '[bisagras]'; case 'averia': return s.tipo2 === 'fuego' ? '[crepitar]' : s.tipo2 === 'chispa' ? '[chispazos]' : '[agua a presión]'; case 'apagon': return '[se va la luz]'; case 'imita': return s.de != null && s.de >= 0 ? `[voz de ${NOMBRE_COSA(e, s.de)}]` : '[un silbido]';
    case 'llamada': case 'pared': return s.de != null && s.de >= 0 ? `[voz de ${NOMBRE_COSA(e, s.de)}]` : '[una voz]'; case 'reclamo': return '[vuestras voces, en una cinta]'; case 'pista': return '[algo suelto tintinea, cerca]'; case 'llamatapa': return '[golpes en la tapa del pozo]'; case 'hilo': return '[algo vibra]'; case 'cristal': return '[cristales]'; case 'husmea': return '[abre una taquilla]'; case 'rozado': return '[escucha, a un palmo]';
    case 'toc': return '[golpes en una tubería]'; case 'ping': return '[ping]'; case 'aborda': return '[algo ha entrado]'; case 'suelta': return s.fuerte ? '[algo cae]' : ''; case 'corazon': return '[un latido enorme]'; case 'lastre': return '[cae el lastre]'; case 'atraca': return '[amarras]'; default: return '';
  }
}
export function crearHud(raiz) {
  raiz.innerHTML = `<div class="velo"></div><div class="ruidos"></div><div class="punto"><svg viewBox="-20 -20 40 40"><circle class="via" r="14"/><circle class="aro" r="14" pathLength="1"/><circle class="centro" r="1.3"/></svg></div><p class="accion"></p><p class="paso"></p><p class="objetivo"></p><p class="subtitulo"></p><p class="estado"></p><div class="aire"><span>Aire</span><i></i></div><p class="micro">micro cerrado</p><p class="gente-va"></p>`;
  const $ = (c) => raiz.querySelector('.' + c), el = Object.fromEntries(['velo', 'ruidos', 'punto', 'aro', 'accion', 'objetivo', 'subtitulo', 'estado', 'aire', 'micro', 'paso', 'gente-va'].map((k) => [k, $(k)])), colas = { paso: [], 'gente-va': [] }, puertas = new Set(); let ultObj = '', tObj = 0, tSub = 0, ultAcc = null, ultAro = -1, que = null; const conDedo = (h) => (h.accion?.t === 'puerta' ? 'Toca o mantén' : h.mantener > 0 ? 'Mantén' : 'Toca'), pon = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const clase = (n, c, si) => { if (n.classList.contains(c) !== si) n.classList.toggle(c, si); };
  let ensena = false; return { que: () => que, ensena: () => ensena,   // ¿hay ya una enseñanza junto al punto?
    // h: lo que dice queHace · k: 0..1 lo que llevas mantenido
    // corto: se ha soltado antes de tiempo algo que hay que mantener
    accion(h, k = 0, corto = false) {
      const mant = !!h && h.mantener > 0 && h.puede !== false && !!h.accion && sabe('mantener') < 3; clase(el.accion, 'pide', mant && corto);
      ensena = mant; if (h?.accion?.t === 'puerta' && h.puede !== false && (puertas.has(h.accion.id) || puertas.size < 3)) { puertas.add(h.accion.id); h = { ...h, texto: `${h.texto} · mantén: sin golpe` }; ensena = true; }   // solo en las tres primeras
      const clave = h ? `${h.texto}|${h.puede !== false}|${enModoMando()}|${enModoDedos() && conDedo(h)}|${mant}|${!!h.sinTecla}` : ''; que = h; if (clave !== ultAcc) { ultAcc = clave; el.accion.replaceChildren(); if (h) { const s = document.createElement('span'); s.className = 'tecla'; if (enModoMando()) s.innerHTML = rombo(h.tecla?.[1] || 'abajo'); else s.textContent = enModoDedos() ? conDedo(h) : h.tecla?.[0] || 'E'; if (mant && !enModoDedos()) el.accion.append('Mantén '); const q = document.createElement('span'); q.textContent = h.texto; el.accion.append(...(h.puede === false || h.sinTecla ? [q] : [s, q])); } clase(el.accion, 'ver', !!h); clase(el.accion, 'no', !!h && h.puede === false); clase(el.accion, 'aviso', !!h?.aviso); clase(el.punto, 'hay', !!h); }
      k = Math.round(k * 100) / 100; if (k !== ultAro) { ultAro = k; el.aro.style.strokeDashoffset = 1 - k; clase(el.punto, 'va', k > 0); }
    },
    objetivo(s, t, forzar) { if (s !== ultObj || forzar) { ultObj = s; pon(el.objetivo, s); tObj = t; } clase(el.objetivo, 'ver', !!s && t - tObj < 6); },
    subtitulo(s, t) { if (s) { pon(el.subtitulo, s); tSub = t; } clase(el.subtitulo, 'ver', t - tSub < 2.6 && !!el.subtitulo.textContent); },
    // líneas que salen una detrás de otra y se van solas: por qué paso vais (arriba) y quién va y viene (abajo)
    decir(k, lineas) { colas[k].push(...[].concat(lineas).filter(Boolean)); if (colas[k].length > 4) colas[k].splice(0, colas[k].length - 4); },
    olvida(k, re) { colas[k] = colas[k].filter((l) => !re.test(l)); if (re.test(el[k].textContent)) el[k]._hasta = Math.min(el[k]._hasta || 0, 0.001); },   // lo de un paso que ya pasó no se queda en la cola
    correr(t) { for (const k in colas) { const c = colas[k], n = el[k]; if (n._hasta > t) continue; clase(n, 'ver', false); if (c.length && !(n._hasta > t - 0.9)) { pon(n, c.shift()); clase(n, 'ver', true); n._hasta = t + 5.5; } } },
    estado(s) { pon(el.estado, s || ''); clase(el.estado, 'ver', !!s); },
    aire(v, nombre = true) { clase(el.aire, 'mudo', !nombre); clase(el.aire, 'ver', v != null); if (v != null) { el.aire.lastChild.style.transform = `scaleX(${Math.max(0, v / 100).toFixed(3)})`; clase(el.aire, 'poco', v < 35); } },
    micro(cerrado) { clase(el.micro, 'ver', cerrado); }, punto(si) { clase(el.punto, 'fuera', !si); },
    velo(f, tipo = '') { el.velo.style.opacity = f.toFixed(3); if (el.velo.dataset.tipo !== tipo) el.velo.dataset.tipo = tipo; },
    // el perdido: por dónde ha sonado algo (ángulo respecto a donde mira el Eco) y cuánto
    ruido(ang, f) { const n = document.createElement('i'); n.style.setProperty('--a', `${ang}rad`); n.style.setProperty('--f', f.toFixed(2)); n.onanimationend = () => n.remove(); el.ruidos.append(n); if (el.ruidos.children.length > 8) el.ruidos.firstChild.remove(); },
    mostrar(si) { raiz.style.display = si ? '' : 'none'; }, limpiar() { for (const k in colas) { colas[k].length = 0; el[k]._hasta = 0; clase(el[k], 'ver', false); } ultObj = ''; tSub = -9; ultAcc = null; this.accion(null); this.velo(0); this.estado(''); this.aire(null); el.ruidos.replaceChildren(); },
  };
}
