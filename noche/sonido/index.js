// Sonido de Submarino 2. export crearSonido() → { arrancar(ctx?), pintar(e, yo, dt), voces, volumen(k, v), callar(b), pantalla(k) }
// Además: suena(nombre, { x, z, lugar, g, … }) para el cine, listo() (todo cargado) y medidas() para las pruebas.
// volumen: 'todo' 'voces' 'ambiente' 'efectos' 'musica' 'propio'. pantalla: 'inicio' 'sala' 'juego' 'pausa' 'fin' 'cine'. Todo el tiempo sale del reloj del audio (sirve sin tiempo real).
import { crearMuestras, hace } from './muestras.js'; import { crearEspacio } from './espacio.js'; import { crearMezcla } from './mezcla.js'; import { crearVoces } from './voces.js'; import { crearCuerpo } from './cuerpo.js'; import { crearEco } from './eco.js'; import { crearBarco } from './barco.js'; import { crearEscucha } from './escucha.js'; import { crearMusica } from './musica.js'; import { crearSucesos } from './sucesos.js'; import { crearCineSonido } from './cine.js';
const LUGARES = ['sub', 'carmela', 'cota400', 'gemelo'], NUEVOS = ['perla', 'grieta'], lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export function crearSonido() {
  const voces = crearVoces(), vol = {}, T = { silencio: 0, tension: 0, cascos: 0, subida: 0 }; let X = null, C, E, B, H, M, S, K, pant = 'inicio', mudo = false, marcha = null, sem = null, reloj = null, tick = null, ultimo = 0, fallo = 0, eU = null, yoU = null, guarda = null;
  async function mapasDe() { const m = {}; await Promise.all([...LUGARES, ...NUEVOS].map(async (l) => { try { const r = await fetch(new URL(`../datos/mapas/${l}.json`, import.meta.url)); if (r.ok) m[l] = await r.json(); } catch {} if (!m[l] && !NUEVOS.includes(l)) console.warn('[sonido] sin mapa de', l); })); return m; }
  function arrancar(ctx, op = {}) {
    if (marcha) { X?.ctx.resume?.()?.catch?.(() => {}); return marcha; }
    return (marcha = (async () => {
      const cx = ctx || new AudioContext({ latencyHint: 0.016 }); if (cx.state === 'suspended' && cx.resume && !op.fijo) { cx.resume().catch(() => {}); const d = () => cx.state !== 'running' && cx.resume().catch(() => {}); addEventListener('pointerdown', d); addEventListener('keydown', d); }
      const mapas = op.mapas || await mapasDe(), muestras = crearMuestras(cx), x = crearMezcla(cx, muestras, crearEspacio(mapas)); Object.assign(x, { espacioMapas: mapas, muestras, pideTanda: (g) => muestras.tanda(g) });
      C = crearCuerpo(x); E = crearEco(x); B = crearBarco(x); H = crearEscucha(x); M = crearMusica(x); S = crearSucesos(x, { voces, barco: B, musica: M, escucha: H, T }); K = crearCineSonido(x, { voces, musica: M, noche: S.noche }); X = x; for (const k in vol) X.volumen(k, vol[k]); callar(mudo); const v = voces.montar(X, op); await muestras.tanda('base'); await v; if (!op.fijo) { muestras.pone(hace(pant), performance.now() / 1000); guarda = setInterval(() => { try { muestras.pone(hace(pant, eU, yoU, yoU?.puesto?.tipo === 'escucha'), performance.now() / 1000); } catch (err) { console.warn('[sonido]', err); } }, 1000); }
      if (!op.fijo) reloj = setInterval(() => { if (pant !== 'juego' || performance.now() - ultimo > 400) quieto(.05); }, 50);   // en el menú nadie llama a pintar
    })().catch((err) => { console.warn('[sonido] no arranca', err); marcha = null; }));
  }
  function quieto(dt) { if (!X) return; S.noche.late(); M.fondo(dt, pant, finDe); if (pant !== 'juego' && pant !== 'pausa') { B.fuera(dt); H.fuera(dt); E.reinicia(); } K.pintar(dt); X.pintar(dt); }
  let finDe = null, tFin = 0; const menu = () => pant === 'inicio' || pant === 'sala' || pant === 'fin';
  function pintar(e, yo, dt) {
    if (!X || !e || !yo) return; ultimo = performance.now(); if (!menu()) { eU = e; yoU = yo; } try { dt = lim(dt || .016, .001, .1);
      if (menu()) {   // el fondo de los menús: el puente a oscuras (un estado de mentira). Al acabar arriba, solo mar y música
        const c = yo.camara || yo; X.oyente(e, c.x, c.y ?? 1.5, c.z, c.rot ?? 0, c.mira ?? 0, yo.lugar); Object.assign(T, { silencio: 0, tension: 0, cascos: 0, subida: 0 }); if (finDe) B.fuera(dt); else B.pintar(e, yo, dt, T); H.fuera(dt); E.reinicia(); M.fondo(dt, pant, finDe); S.noche.late(); K.pintar(dt); Object.assign(X.oido, { corte: 20000, pecho: 0, g: .7, amb: 1 }); X.pintar(dt); return;
      } if (sem !== e.sem || (e.t || 0) < (tick || 0) - 5) { sem = e.sem; finDe = null; S.empezar(e); C.reinicia(); E.reinicia(); M.reinicia(); } tick = e.t || 0;
      const j = e.jugadores?.[yo.i] || {}, est = yo.estado || j.estado || 'vivo', c = yo.camara || {}, sala = X.L.arbol?.sala; T.tension += ((e.director?.tension > 1 ? e.director.tension / 100 : e.director?.tension || 0) - T.tension) * (1 - Math.exp(-dt / 2));
      const px = c.x ?? yo.x, pz = c.z ?? yo.z; X.oyente(e, px, c.y ?? ({ agachado: 1, gatas: .55 }[yo.postura] || 1.62), pz, c.rot ?? yo.rot ?? 0, c.mira ?? yo.mira ?? 0, yo.lugar);
      E.pintar(e, yo, dt, T); H.pintar(e, yo, dt, T); B.pintar(e, yo, dt, T); if (pant !== 'cine') C.pintar(e, yo, dt, T); voces.pintar(e, yo, dt); S.pintar(e, yo, pant); if (pant !== 'cine') M.pintar(e, yo, dt, T); M.fondo(dt, pant, finDe);
      // el oído: casco, agua, escondite, capullo, cascos de escucha; y, perdido, el oído del Eco (todo cerca, nada de ambiente)
      const buzo = yo.lugar !== 'sub', agua = buzo && sala?.aire === false, O = X.oido; O.corte = est === 'capullo' ? 520 : est === 'cogido' ? 950 : est === 'escondido' ? 2800 : agua ? 2100 : buzo ? 7200 : 20000; O.pecho = est === 'capullo' ? 7 : agua ? 4 : buzo ? 2.5 : est === 'escondido' ? 3 : 0; O.g = est === 'perdido' ? 1.5 : est === 'capullo' ? .8 : 1; O.amb = (est === 'perdido' ? .25 : X.L.tipo === 'escucha' ? .3 : 1) * (1 - .9 * T.silencio);
      if (T.cascos > 0) { O.corte = 20000 * (700 / 20000) ** T.cascos; O.g *= 1 - .86 * T.cascos; } if (pant === 'pausa') O.g *= .5; if (pant === 'cine') X.aparta(1, .12, ['ambiente', 'efectos', 'propio']); K.pintar(dt); X.pintar(dt);
      if (e.fin && finDe !== e.fin) { finDe = e.fin; tFin = X.ctx.currentTime; } if (finDe && pant === 'juego' && X.ctx.currentTime > tFin + 2.5) M.fin(finDe); fallo = 0;
    } catch (err) { if (!fallo++) console.warn('[sonido]', err); }
  }
  function volumen(k, v) { vol[k] = v; X?.volumen(k, v); } function callar(b = true) { mudo = !!b; X?.va(X.callado.gain, mudo ? 0 : 1, .03); }
  function pantalla(k) { const antes = pant; pant = k; if (k === 'inicio' || k === 'sala') { finDe = null; M?.reinicia(); if (S) S.noche.olvida(); else voces.vaciar(); } if (antes === 'cine' && k !== 'cine') K?.acaba(); if (k === 'fin') { if (S) S.noche.fin(); else voces.vaciar(); if (finDe) M?.fin(finDe); } if (k === 'juego' && menuAntes(antes)) { finDe = null; M?.reinicia(); if (S) S.noche.olvida(); } }
  const menuAntes = (k) => k === 'inicio' || k === 'sala' || k === 'fin';
  return { arrancar, pintar, voces, volumen, callar, pantalla, suena: (k, o) => (k.startsWith('cine_') ? K?.momento(k.slice(5), o) : X?.golpe(k, o)), listo: async () => { await marcha; await X?.muestras.todo(); }, medidas: () => X && { MB: X.muestras.MB(), faltas: Object.fromEntries(X.muestras.faltas), activos: X.activos, fuentes: X.fuentes, golpes: X.golpes, sala: X.L.tipo, lugar: X.L.lugar, ...T, susto: C.susto, aguanta: C.aguanta, bpm: M.bpm, oido: { ...X.oido }, sucesos: S.vistos }, get mesa() { return X; }, destruir() { clearInterval(reloj); clearInterval(guarda); } };
}
