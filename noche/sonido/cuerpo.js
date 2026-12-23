// Los cuerpos: tus pasos, tu aire, tu corazón y tu ropa; y los pasos de los demás, en su sitio.
import { salaDe, tipoSala } from './espacio.js'; import { sueloEn } from '../reglas/suelos.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), ZANCADA = { pie: .74, corre: 1.12, agachado: .62, gatas: .55 };
export function suelo(e, lugar, mapa, x, z, postura) {
  const s = salaDe(mapa, x, z), t = tipoSala(lugar, s), pisa = postura !== 'gatas' && mapa?.suelos ? sueloEn(mapa, x, z) : null; if (pisa) return 'paso_' + pisa; if (s?.aire === false) return postura === 'gatas' ? 'paso_gatas' : 'paso_fondo'; if (postura === 'gatas' || t === 'conducto') return 'paso_gatas'; if (lugar === 'cota400' && e.noche?.vuelta) return 'paso_charco';
  if (lugar === 'sub' && e.sub?.agua > 9) return 'paso_charco'; if (lugar === 'sub' && (e.averias || []).some((a) => a.tipo === 'agua' && Math.hypot(a.x - x, a.z - z) < 1.8)) return 'paso_charco'; return t === 'escucha' || t === 'camarote' || t === 'madera' ? 'paso_goma' : 'paso_chapa';
}
export function crearCuerpo(X) {
  const pies = new Map(); let aire = 0, dentro = true, tLat = 0, tRopa = 0, aguanto = false, antesEsc = null, susto = 0, giro = 0, rotA = null, conta = 0;
  const PISA = { paso_moqueta: .62, paso_madera: 1.35, paso_cristal: 1.7 };   // lo que suena manda sobre lo que él oye (reglas/suelos.js)
  const F = { pie: .34, corre: .62, agachado: .11, gatas: .2 };
  function anda(i, e, lugar, x, z, postura, mio) {
    const p = pies.get(i) || { x, z, lugar, d: 0, n: 0 }; pies.set(i, p); const d = p.lugar === lugar ? Math.hypot(x - p.x, z - p.z) : 0; p.x = x; p.z = z; p.lugar = lugar; if (d > 1.5) return; p.d += d; const paso = ZANCADA[postura] || .74; if (d < 1e-4) { p.d = Math.min(p.d, paso * .55); return; }
    if (p.d < paso) return; p.d %= paso; p.n++; const k = suelo(e, lugar, X.espacioMapas[lugar], x, z, postura), rot = mio?.rot || 0, lado = (p.n % 2 ? 1 : -1) * .12, o = { x: x - Math.sin(rot) * lado, z: z + Math.cos(rot) * lado, y: .05, lugar, g: (F[postura] || .34) * (mio ? .72 : 1.15) * (PISA[k] || 1), rate: postura === 'corre' ? 1.05 : postura === 'agachado' ? .93 : 1, ref: mio ? 1.7 : 1.3, moja: 1.3, pb: postura === 'agachado' ? 1500 : 0, hrtf: !mio };
    X.golpe(k, o); conta++; if (mio && (postura === 'corre' || p.n % 3 === 0)) X.golpe('ropa', { g: postura === 'corre' ? .1 : .045, grupo: 'propio', pan: lado * 2 });
  }
  function pintar(e, yo, dt, T) {
    const t = X.ctx.currentTime, j = e.jugadores?.[yo.i] || {}, est = yo.estado || j.estado || 'vivo', buzo = yo.lugar !== 'sub';
    e.jugadores?.forEach((o, i) => { if (i === yo.i) { if (est === 'vivo') anda(i, e, yo.lugar, yo.x, yo.z, yo.corriendo ? 'corre' : yo.postura, yo); } else if (o.lugar === yo.lugar && o.estado === 'vivo') anda(i, e, o.lugar, o.x, o.z, o.postura); });
    if (est === 'perdido') { antesEsc = est; return; }   // ya no hay cuerpo: eres los oídos del Eco
    const eco = e.eco || {}, d = eco.lugar === yo.lugar ? Math.hypot(eco.x - yo.x, eco.z - yo.z) : 99, cansa = 1 - lim(yo.aliento ?? j.aliento ?? 1, 0, 1), pocoAire = buzo ? lim((25 - (j.aire ?? 100)) / 25, 0, 1) : 0;
    const miedo = Math.max(lim((9 - d) / 9, 0, 1) * (eco.estado === 'caza' ? 1 : .75), est === 'cogido' ? 1 : 0, est === 'capullo' ? .6 : 0, T.tension * .35, pocoAire * .8); susto += (miedo - susto) * (1 - Math.exp(-dt / (miedo > susto ? .6 : 5)));
    // con él a un paso y tú quieto, se aguanta el aire solo; se suelta temblando cuando se aleja
    const quieto = (yo.vel || 0) < .15, cercaya = d < 2.8 && quieto && cansa < .6 && est !== 'cogido';
    if (cercaya && !aguanto) { aguanto = true; X.golpe(buzo ? 'regulador' : 'aguanta', { v: 0, g: .22, grupo: 'propio' }); } else if (aguanto && (d > 4.2 || !quieto)) { aguanto = false; X.golpe('aguanta', { v: 1, g: .3, grupo: 'propio' }); aire = t + 1.9; dentro = true; }
    if (!aguanto && t >= aire) {
      const f = Math.max(cansa, pocoAire), k = buzo ? 'regulador' : f > .45 ? 'respira_cansado' : susto > .4 ? 'respira_miedo' : 'respira_calma', g = (buzo ? .15 : .05) + .24 * f + .13 * susto + (est === 'escondido' ? .08 : 0) + (est === 'capullo' ? .12 : 0), r = buzo ? 1 + .35 * f + .15 * susto : 1 + .12 * (f - .5) * (f > .45 ? 1 : 0), q = X.golpe(k, { v: 2 * Math.floor(Math.random() * 3) + (dentro ? 0 : 1), g, rate: r, grupo: 'propio' });
      aire = t + (q?.dur || 1.3) * (dentro ? .92 : 1) + (dentro ? .05 : lim(1.1 - 1.3 * f - .8 * susto, .04, 1.1)); dentro = !dentro;
    }
    const late = Math.max(susto - .18, (cansa - .55) * .8, aguanto ? .75 : 0, T.subida * .5, 0); if (late > .03 && t >= tLat) { X.golpe('latido', { v: late > .6 ? 1 : 0, g: .12 + .55 * lim(late, 0, 1), rate: .95 + .2 * late, grupo: 'propio' }); tLat = t + 60 / (68 + 74 * lim(late, 0, 1)); }
    if (rotA != null) { giro += Math.abs(Math.atan2(Math.sin(yo.rot - rotA), Math.cos(yo.rot - rotA))); giro *= Math.exp(-dt * 1.5); } rotA = yo.rot; if (giro > 1.4 && t > tRopa) { tRopa = t + .9; giro = 0; X.golpe('ropa', { g: .05, grupo: 'propio' }); }
    if (est !== antesEsc) { if (est === 'escondido' || antesEsc === 'escondido') { X.golpe('ropa', { g: .16, grupo: 'propio' }); X.golpe('soltar', { x: yo.x, z: yo.z, lugar: yo.lugar, g: .12, pb: 1200 }); } antesEsc = est; }
  }
  return { pintar, anda, get susto() { return susto; }, get aguanta() { return aguanto; }, get pasos() { return conta; }, reinicia() { pies.clear(); aire = 0; susto = 0; aguanto = false; } };
}
