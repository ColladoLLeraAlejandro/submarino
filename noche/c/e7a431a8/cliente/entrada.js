// Teclado, ratón, mando y dedos en una sola lectura por cuadro. Los flancos (toques) valen un cuadro; «usar» dice además cuánto lleva pulsado.
import * as mando from './mando.js';
import { ajustes } from './ajustes.js';
import { crearTactil, enModoDedos, modo as modoDedos } from './tactil.js';

const TECLA = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'correr', ShiftRight: 'correr', ControlLeft: 'agachar', ControlRight: 'agachar', KeyC: 'agacharFijo', KeyQ: 'q', KeyR: 'r', KeyE: 'usar', KeyG: 'soltar', KeyF: 'linterna', KeyM: 'silenciar', KeyN: 'pasoSig', KeyB: 'pasoRep', Space: 'golpear' };
const TIRA = 0.5;   // lo que hay que mantener para tirar en vez de soltar
const cero = () => ({ ax: 0, az: 0, giro: 0, alza: 0, rueda: 0, correr: false, agachar: false, ladear: 0, usar: { abajo: false, toque: false, suelta: false, dur: 0 }, soltar: false, tirar: false, linterna: false, silenciar: false, salir: false, golpear: false, saltar: false, cruzV: 0, carga: 0, pasoSig: false, pasoRep: false, conDedos: false });
// curva del joystick: fino en el centro, rápido en el borde
export const curva = (v) => Math.sign(v) * (0.35 * Math.abs(v) + 0.65 * Math.abs(v) ** 2.6);

export function crearEntrada(lienzo, { alPausar, alPerderRaton, alIrse }) {
  const abajo = new Set(), nuevas = new Set(); let dx = 0, dy = 0, rueda = 0, clic = false, clicNuevo = false, fijo = false, activa = false, ultimoSondeo = null, correMando = false;
  let usarAntes = false, usarDesde = 0, usarNace = null, solDesde = null, girado = 0;
  const capturado = () => document.pointerLockElement === lienzo;
  // Tras soltar el ratón con Escape, el navegador se niega a cogerlo otra vez durante algo más de un segundo: se insiste un rato. Si aun así no, basta un clic
  let insiste = 0; const capturar = (quedan = 8) => { clearTimeout(insiste); if (!activa || capturado() || enModoDedos()) return; const falla = () => { clearTimeout(insiste); if (quedan > 0) insiste = setTimeout(() => capturar(quedan - 1), 300); };
    try { const p = lienzo.requestPointerLock({ unadjustedMovement: true }); p?.catch?.(() => { try { lienzo.requestPointerLock()?.catch?.(falla); } catch { falla(); } }); } catch { falla(); } };
  const enCampo = (ev) => /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target?.tagName || '');
  // lo que se pulsa, venga de una tecla o de un botón de la pantalla
  const pulsa = (k) => { abajo.add(k); nuevas.add(k); if (k === 'agacharFijo') fijo = !fijo; else if (k === 'agachar') fijo = false; };
  const tactil = crearTactil({ pulsa, suelta: (k) => abajo.delete(k), alPausar, alIrse });
  addEventListener('keydown', (ev) => {
    if (enCampo(ev) || ev.metaKey) return; if (activa) mando.modo(false);
    if (!activa) return; const k = TECLA[ev.code];
    if (ev.code === 'Escape' || ev.code === 'KeyP') { if (!ev.repeat) { ev.preventDefault(); ev.stopImmediatePropagation(); alPausar(); } return; }
    if (!k) return; modoDedos(false); ev.preventDefault(); if (!ev.repeat) pulsa(k);
  });
  addEventListener('keyup', (ev) => { const k = TECLA[ev.code]; if (k) abajo.delete(k); });
  addEventListener('blur', () => { abajo.clear(); clic = false; });
  lienzo.addEventListener('mousedown', (ev) => { if (!activa) return; mando.modo(false); if (!capturado()) { capturar(); return; } if (ev.button === 0) { clic = true; clicNuevo = true; } });
  addEventListener('mouseup', (ev) => { if (ev.button === 0) clic = false; });
  addEventListener('mousemove', (ev) => { if (activa && capturado()) { const mx = ev.movementX, my = ev.movementY; if (Math.abs(mx) > 600 || Math.abs(my) > 600) return; dx += mx; dy += my; if (mando.enModoMando() && Math.abs(mx) + Math.abs(my) > 3) mando.modo(false); } });   // (algún navegador da saltos absurdos)
  addEventListener('wheel', (ev) => { if (activa) rueda += Math.sign(ev.deltaY); }, { passive: true });
  addEventListener('contextmenu', (ev) => { if (activa) ev.preventDefault(); });
  document.addEventListener('pointerlockchange', () => { if (!capturado() && activa) { clic = false; alPerderRaton(); } });

  function leer(t, dt, { roce = 1 } = {}) {
    const r = cero(), s = 0.0021 * ajustes.sensibilidad, inv = ajustes.invertir ? -1 : 1;
    const m = ultimoSondeo = mando.sondear(); if (m?.tocado && (m.nuevos.length || Math.hypot(m.l.lx, m.l.ly, m.l.rx, m.l.ry) > 0.35)) { modoDedos(false); mando.modo(true); } const d = tactil.recoge();
    r.mando = m;
    if (!activa) { dx = dy = rueda = 0; nuevas.clear(); clicNuevo = false; usarAntes = true; usarNace = null; return r; }
    let otra = false; const h = (k) => abajo.has(k), n = (k) => nuevas.has(k), l = m?.l, b = l?.b || {}, bn = (k) => !!m?.nuevos.includes(k);
    const hn = (k) => (h(k) || n(k) ? 1 : 0);   // un toque más corto que un cuadro también cuenta
    r.ax = hn('d') - hn('a'); r.az = hn('w') - hn('s'); r.giro = dx * s; r.alza = -dy * s * inv; r.rueda = rueda;
    r.correr = h('correr'); r.ladear = hn('r') - hn('q'); let usar = h('usar') || clic;
    if (d.x || d.y) { r.ax = d.x; r.az = d.y; } r.giro += d.giro * ajustes.sensibilidad * roce; r.alza += d.alza * ajustes.sensibilidad * roce * inv; r.correr ||= d.corre; r.cruzV = (n('motorMas') ? 1 : 0) - (n('motorMenos') ? 1 : 0);
    if (l) {
      if (!r.ax && !r.az) { r.ax = l.lx; r.az = -l.ly; }
      const fuerte = Math.hypot(l.rx, l.ry); girado = fuerte > 0.92 ? Math.min(1, girado + dt * 2.2) : 0;   // a tope un rato: gira más deprisa
      r.giro += curva(l.rx) * (2.5 + girado * 1.5) * ajustes.sensibilidad * roce * dt; r.alza -= curva(l.ry) * 1.75 * ajustes.sensibilidad * roce * inv * dt;
      if (bn('L3')) correMando = !correMando; if (Math.hypot(l.lx, l.ly) < 0.4) correMando = false;
      r.correr ||= b.L2 || correMando; if (!r.ladear) r.ladear = (b.R ? 1 : 0) - (b.L ? 1 : 0); usar ||= b.abajo || b.R2; otra = bn('abajo') || bn('R2');
      if (bn('derecha') || bn('cruzAbajo')) fijo = !fijo; r.salir = bn('derecha'); r.cruzV ||= (bn('cruzArriba') ? 1 : 0) - (bn('cruzAbajo') ? 1 : 0); if (bn('abajo')) r.salir = true; if (bn('cruzArriba')) fijo = false;
      r.linterna = bn('izquierda'); r.silenciar = bn('select'); if (bn('start')) alPausar();
    }
    if (r.correr && r.az > 0.3 && fijo) fijo = false;   // echar a correr levanta
    r.agachar = fijo || h('agachar'); r.linterna ||= n('linterna'); r.silenciar ||= n('silenciar'); r.golpear = n('golpear'); r.salir ||= n('usar'); r.clicMantenido = clic || d.agarra; r.conDedos = enModoDedos(); r.conMando = mando.enModoMando();
    if (clicNuevo || n('usar')) usar = otra = true;   // un clic más corto que un cuadro también cuenta, y soltar y volver a pulsar entre dos cuadros
    r.usar.toque = usar && (!usarAntes || otra); if (r.usar.toque) usarDesde = t; r.usar.abajo = usar; r.usar.suelta = !usar && usarAntes && usarNace !== null; r.usar.dur = usar || r.usar.suelta ? t - usarDesde : 0; if (r.usar.toque) usarNace = t; if (!usar && !r.usar.suelta) usarNace = null; usarAntes = usar;
    // soltar: toque, se deja; mantener, se tira
    const sol = h('soltar') || b.arriba; if ((n('soltar') || bn('arriba')) && solDesde === null) solDesde = t; if (solDesde !== null) { if (!sol) { r.soltar = solDesde !== Infinity; solDesde = null; } else if (t - solDesde > TIRA) { r.tirar = true; solDesde = Infinity; } else if (solDesde !== Infinity) r.carga = (t - solDesde) / TIRA; } r.pasoSig = n('pasoSig'); r.pasoRep = n('pasoRep');
    dx = dy = rueda = 0; nuevas.clear(); clicNuevo = false; return r;
  }
  return { leer, tactil, agachado: () => fijo, capturar, capturado, levantar() { fijo = false; }, sondeo: () => ultimoSondeo,
    activar(si) { if (activa === si) return; activa = si; tactil.mostrar(si); abajo.clear(); nuevas.clear(); clic = clicNuevo = false; usarAntes = true; usarNace = null; solDesde = null; if (!si && capturado()) document.exitPointerLock(); }, activa: () => activa };
}
