// Los dedos. Pulgar izquierdo, palanca que nace donde se pone (a fondo, corre); pulgar derecho, arrastrar para mirar; y pocos botones, finos y apagados,
// que solo están cuando sirven. Los botones son «teclas»: entran por el mismo sitio que las del teclado (entrada.js). Un arrastre que empieza en un botón también mira:
// se puede girar mientras se aguanta. En cuanto se toca la pantalla manda esto; en cuanto se toca teclado, ratón o mando, se quita.
import * as mando from './mando.js';

const hayPagina = typeof document !== 'undefined', CLAVE = 'submarino2-dedos';
export const RADIO = 54, CORRE = 1.42, SIGUE = 1.75;   // px de la palanca; a partir de cuántos radios corre, y desde cuántos la base sigue al dedo
const MUERTA = 0.14, POR_PX = 0.0056, UMBRAL = 7;
// lo que dice la palanca con el dedo a (dx, dy) px de donde nació. ya: si ya iba corriendo (para que no parpadee en el borde)
export function palanca(dx, dy, ya = false) {
  const d = Math.hypot(dx, dy) / RADIO; if (d < MUERTA) return { x: 0, y: 0, corre: false }; const f = Math.min(1, (d - MUERTA) / (1 - MUERTA)), k = f / (d * RADIO);
  return { x: dx * k, y: -dy * k || 0, corre: d > (ya ? CORRE * 0.86 : CORRE) && -dy > Math.abs(dx) * 0.6 };
}
// deprisa gira algo más que despacio: apuntar es fino y darse la vuelta cabe en un pulgar
export const giroDedo = (px, ms) => px * POR_PX * (0.8 + Math.min(0.9, Math.abs(px) / Math.max(4, ms) * 0.45));

let modoDedos = false; export const enModoDedos = () => modoDedos;
export function modo(si) { if (si) mando.modo(false); if (modoDedos === si) return; modoDedos = si; document.body.classList.toggle('dedos', si); }
if (hayPagina) {
  if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) modo(true);   // un portátil con pantalla táctil empieza como siempre
  addEventListener('pointermove', (ev) => { if (modoDedos && ev.pointerType === 'mouse' && Math.abs(ev.movementX) + Math.abs(ev.movementY) > 3) modo(false); }, true);   // antes de que llegue el clic, que si no se lo queda la capa
  addEventListener('pointerdown', (ev) => modo(ev.pointerType === 'touch' || (ev.pointerType === 'pen' && modoDedos)), true);
  for (const k of ['gesturestart', 'dblclick']) document.addEventListener(k, (ev) => modoDedos && ev.preventDefault(), { passive: false });   // sin zoom (iPhone no hace caso a la etiqueta)
}
export function vibrar(fuerza = 0.5, ms = 120) { if (modoDedos) try { navigator.vibrate?.(Math.round(ms * Math.min(1, 0.3 + fuerza * 0.7))); } catch {} }
// pantalla entera y tumbada. Solo la concede el navegador al tocar algo; donde no se puede (iPhone), se juega igual
export async function pantallaEntera() {
  if (!modoDedos) return; try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); } catch {} try { await screen.orientation?.lock?.('landscape'); } catch {}
}
let despierta = null; async function noDormir(si) { try { if (!si) { despierta?.release?.(); despierta = null; } else if (!despierta || despierta.released) despierta = await navigator.wakeLock?.request?.('screen'); } catch {} }

const D = {
  usar: '<path d="M7.2 12V6.8M10.4 11V4.6M13.6 11V5.2M16.8 12V7.6M5.9 12.3c0 5 2.1 7.7 6 7.7s6.1-2.6 6.1-7.7M6.6 15.4 3.8 12.6"/>', salir: '<path d="M12 19V6M6.5 11.2 12 5.6l5.5 5.6"/>',
  agacharFijo: '<path d="m6 7 6 6 6-6M5 18h14"/>', linterna: '<path d="M3.5 9.4h7.2l4-2.8v10.8l-4-2.8H3.5zM18 8.6l2.8-1.4M18.6 12h3.2M18 15.4l2.8 1.4"/>', soltar: '<path d="M7.5 3.5h9v7h-9zM12 13.5v6.6M8.6 17l3.4 3.4 3.4-3.4"/>',
  golpear: '<circle cx="12" cy="12" r="1.6"/><path d="M8 16a5.7 5.7 0 0 1 0-8M16 8a5.7 5.7 0 0 1 0 8M5.2 18.8a9.6 9.6 0 0 1 0-13.6M18.8 5.2a9.6 9.6 0 0 1 0 13.6"/>', motorMas: '<path d="m6 14.5 6-6 6 6"/>', motorMenos: '<path d="m6 9.5 6 6 6-6"/>',
  q: '<circle cx="8.6" cy="5.6" r="2.2"/><path d="M10 9.4 13.6 20M4.2 10.6 2.2 13l2.4 2"/>', r: '<circle cx="15.4" cy="5.6" r="2.2"/><path d="M14 9.4 10.4 20M19.8 10.6 21.8 13l-2.4 2"/>',
  pausa: '<path d="M9 6v12M15 6v12"/>', silenciar: '<path d="M9.5 5.5a2.5 2.5 0 0 1 5 0v6a2.5 2.5 0 0 1-5 0zM6.5 11a5.5 5.5 0 0 0 11 0M12 16.5V20"/><path class="raya-micro" d="M4.5 4.5l15 15"/>',
};
const NOMBRE = { usar: 'Usar', agacharFijo: 'Agacharte', linterna: 'Linterna', soltar: 'Soltar', golpear: 'Ping', motorMas: 'Más motor', motorMenos: 'Menos motor', q: 'Asomarte', r: 'Asomarte', pausa: 'Pausa', silenciar: 'Micro' };

// pulsa(k) y suelta(k): como una tecla. alPausar: el botón de pausa. alIrse: el móvil ha salido de la pantalla entera o se ha tapado
export function crearTactil({ pulsa, suelta, alPausar, alIrse }) {
  const capa = document.createElement('div'); capa.id = 'dedos'; capa.innerHTML = `<div class="palo"><i></i></div><p class="guia andar">Andar<br><small>a fondo, correr</small></p><p class="guia mirar">Arrastra para mirar</p>${Object.keys(D).filter((k) => k !== 'salir').map((k) => `<button type="button" tabindex="-1" data-k="${k}" aria-label="${NOMBRE[k]}"><svg viewBox="0 0 24 24">${D[k]}</svg><small>${NOMBRE[k]}</small></button>`).join('')}<button type="button" tabindex="-1" data-k="saltar">Saltar</button><div class="gira"><svg viewBox="0 0 48 48"><rect x="16" y="6" width="16" height="30" rx="2.5"/><path d="M38 22c4 9-3 18-14 19M27 37l-4 4 4 4"/></svg><p>Gira el móvil</p></div>`;
  document.body.append(capa); const palo = capa.querySelector('.palo'), bola = palo.firstChild, bot = Object.fromEntries([...capa.querySelectorAll('[data-k]')].map((b) => [b.dataset.k, b])), dedos = new Map(), S = { x: 0, y: 0, corre: false, giro: 0, alza: 0, agarra: false };
  let visible = false, puesto = null, puestas = '', claveUsar = '', guias = false, tSaltar = 0, sabe = {}; try { sabe = JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch {}
  const aprende = (k, n = 1) => { if (sabe[k] >= 1) return; sabe[k] = (sabe[k] || 0) + n; if (sabe[k] >= 1) { try { localStorage.setItem(CLAVE, JSON.stringify(sabe)); } catch {} pintaGuia(); } };
  const pintaGuia = () => { capa.querySelector('.andar').classList.toggle('ver', !(sabe.andar >= 1)); capa.querySelector('.mirar').classList.toggle('ver', !(sabe.mirar >= 1)); for (const k in bot) bot[k].classList.toggle('dice', !(sabe[k] >= 1)); }; pintaGuia();
  const ponPalo = (d) => { palo.classList.toggle('va', !!d); palo.classList.toggle('corre', S.corre); if (!d) { palo.style.transform = bola.style.transform = ''; return; } const l = Math.hypot(d.x - d.x0, d.y - d.y0), k = Math.min(1, RADIO * 1.15 / (l || 1)); palo.style.transform = `translate(${d.x0}px,${d.y0}px)`; bola.style.transform = `translate(${(d.x - d.x0) * k}px,${(d.y - d.y0) * k}px)`; };
  const anda = (d) => { const p = palanca(d.x - d.x0, d.y - d.y0, S.corre), l = Math.hypot(d.x - d.x0, d.y - d.y0); if (l > RADIO * SIGUE) { const k = 1 - RADIO * SIGUE / l; d.x0 += (d.x - d.x0) * k; d.y0 += (d.y - d.y0) * k; } S.x = p.x; S.y = p.y; if (p.corre && !S.corre) { vibrar(0.1, 30); aprende('andar'); } S.corre = p.corre; ponPalo(d); };
  function mira(d, dx, dy, ms) {
    // en el cuadro de energía, el arrastre elige palanca (de lado) o la sube y la baja (de arriba abajo)
    if (puesto === 'energia') { d.eje ||= Math.abs(d.x - d.x0) > Math.abs(d.y - d.y0) ? 'x' : 'y'; S.agarra = d.eje === 'y'; if (d.eje === 'y') dx = 0; else dy = 0; }
    S.giro += giroDedo(dx, ms); S.alza -= giroDedo(dy, ms) * 0.85; aprende('mirar', (Math.abs(dx) + Math.abs(dy)) / 900);
  }
  function quita(id) { const d = dedos.get(id); if (!d) return; dedos.delete(id); if (d.que === 'palo') { S.x = S.y = 0; S.corre = false; ponPalo(null); } else if (d.que === 'mira') S.agarra = false; else if (d.que) { d.b.classList.remove('va'); suelta(d.que); } }
  const soltarTodo = () => { for (const id of [...dedos.keys()]) quita(id); S.giro = S.alza = 0; };
  capa.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse') return; ev.preventDefault(); if (dedos.has(ev.pointerId)) quita(ev.pointerId); try { capa.setPointerCapture(ev.pointerId); } catch {}
    const b = ev.target.closest('[data-k]'), k = b?.dataset.k, d = { x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY, t: ev.timeStamp, que: k, b };
    if (capa.classList.contains('cine')) { if (k === 'saltar') { bot.saltar.classList.remove('ver'); pulsa('golpear'); suelta('golpear'); } else { tSaltar = performance.now(); bot.saltar.classList.add('ver'); } return; }
    if (k === 'pausa') return alPausar();
    if (k) { b.classList.add('va'); aprende(k); vibrar(0, 25); pulsa(k); } else if (ev.clientX < innerWidth * 0.44 && ![...dedos.values()].some((o) => o.que === 'palo')) { d.que = 'palo'; d.desde = ev.timeStamp; ponPalo(d); } else { d.que = 'mira'; d.libre = true; }
    dedos.set(ev.pointerId, d);
  });
  capa.addEventListener('pointermove', (ev) => {
    const d = dedos.get(ev.pointerId); if (!d) return; const dx = ev.clientX - d.x, dy = ev.clientY - d.y, ms = ev.timeStamp - d.t;
    if (d.que === 'palo') { d.x = ev.clientX; d.y = ev.clientY; return anda(d); }
    if (!d.libre) { if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < UMBRAL * (d.que === 'usar' ? 2 : 1)) return; d.libre = true; d.x = ev.clientX; d.y = ev.clientY; d.t = ev.timeStamp; return; }   // el dedo que aguanta un botón tiembla: no se cuenta hasta que arrastra de verdad
    if (puesto === 'energia' && !d.eje && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < UMBRAL) return;
    d.x = ev.clientX; d.y = ev.clientY; d.t = ev.timeStamp; mira(d, dx, dy, ms);
  });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) capa.addEventListener(k, (ev) => quita(ev.pointerId));
  for (const k of ['touchstart', 'touchmove', 'contextmenu']) capa.addEventListener(k, (ev) => ev.cancelable && ev.preventDefault(), { passive: false });
  addEventListener('blur', soltarTodo); document.addEventListener('visibilitychange', () => { if (document.hidden) { soltarTodo(); if (visible && modoDedos) alIrse(); } else if (visible) noDormir(true); });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && visible && modoDedos) alIrse(); });
  // el gesto de «atrás» del móvil es la pausa, no irse del juego
  addEventListener('popstate', () => { if (visible && modoDedos) { history.pushState({ dentro: 1 }, ''); alIrse(); } });
  const tumbada = matchMedia('(orientation: portrait)');
  const ver = (k, si) => bot[k].classList.toggle('ver', !!si);
  return {
    soltarTodo, get dePie() { return visible && modoDedos && tumbada.matches; }, guiar() { sabe = {}; pintaGuia(); },
    recoge() { const r = { ...S }; S.giro = S.alza = 0; return r; },
    mostrar(si) { if (visible === si) return; visible = si; soltarTodo(); capa.classList.toggle('ver', si); if (modoDedos) noDormir(si); if (si && modoDedos && !history.state?.dentro) history.pushState({ dentro: 1 }, ''); },
    // qué botones hay: o = { cine, est, puesto, q (queHace), lleva, linterna, agachado, micro, callado }
    pintar(o) {
      puesto = o.puesto; if (!visible) return; const libre = o.est === 'vivo' && !o.puesto, k = [!!o.cine, o.est, o.puesto, !!o.q, o.q?.puede !== false, !!o.lleva, o.linterna, o.agachado, o.micro, o.callado].join();
      if (o.cine && bot.saltar.classList.contains('ver') && performance.now() - tSaltar > 3500) bot.saltar.classList.remove('ver'); if (k === puestas) return; puestas = k;
      if (capa.classList.contains('cine') !== !!o.cine) { capa.classList.toggle('cine', !!o.cine); bot.saltar.classList.remove('ver'); soltarTodo(); }
      const sale = !!o.puesto || o.est === 'escondido', c = sale ? 'salir' : 'usar'; if (c !== claveUsar) { claveUsar = c; bot.usar.querySelector('svg').innerHTML = D[c]; bot.usar.querySelector('small').textContent = sale ? (o.puesto ? 'Levantarte' : 'Salir') : 'Usar'; }
      ver('usar', true); bot.usar.classList.toggle('hay', sale || (!!o.q && o.q.puede !== false)); ver('agacharFijo', libre); ver('linterna', o.est === 'vivo' || o.est === 'escondido'); ver('soltar', libre && o.lleva); ver('q', libre); ver('r', libre); ver('golpear', o.puesto === 'timon'); ver('motorMas', o.puesto === 'timon'); ver('motorMenos', o.puesto === 'timon'); ver('pausa', true); ver('silenciar', o.micro);
      bot.agacharFijo.classList.toggle('dado', !!o.agachado); bot.linterna.classList.toggle('dado', !!o.linterna); bot.silenciar.classList.toggle('dado', !!o.callado);
      palo.classList.toggle('no', !(libre || o.puesto)); capa.classList.toggle('quieto', !libre);
    },
  };
}
