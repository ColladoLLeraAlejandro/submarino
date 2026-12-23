// El puesto de escucha: te pones los auriculares, el barco desaparece y giras un micrófono en el agua. Lo que hay delante del haz se oye; lo demás, no.
import { dado } from './barco.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), giro = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const haz = (rel) => .035 + .965 * Math.max(0, Math.cos(rel)) ** 7;   // a 45° queda en −20 dB
// En las paradas: por dónde anda el Eco dentro del pecio, visto desde la entrada. Aproximado a propósito (hasta 26° de error y tres distancias), y cambia cada 5 s. Igual para todos.
export function estima(e, mapa) {
  const c = e.eco || {}; if (e.fase !== 'parada' || !e.parada || c.lugar !== e.parada) return null; const q = mapa?.entradas?.find((a) => a.tipo !== 'grieta') || mapa?.salida || { x: 0, z: 0 }, k = Math.floor((e.t || 0) / 5), dx = c.x - q.x, dz = c.z - q.z;
  const m = Math.hypot(dx, dz) * (.75 + .5 * dado(e.sem, k, 82)); return { k, ang: giro(Math.atan2(dz, dx) + (dado(e.sem, k, 81) - .5) * .9), banda: m < 7 ? 0 : m < 14 ? 1 : 2 };
}
export function crearEscucha(X) {
  const canal = () => { const p = X.ctx.createStereoPanner(), l = X.F('lowpass', 6000, .5, p), g = X.G(0, l); p.connect(X.hidro); return { g, l, p, pon(n, rel, corte = 6000) { X.va(g.gain, n * haz(rel), .06); X.va(p.pan, Math.sin(rel) * .85, .06); X.va(l.frequency, corte * (.35 + .65 * Math.max(0, Math.cos(rel))), .06); } }; };
  const C = { baliza: canal(), eco: canal(), bicho: canal(), roca: canal(), pecio: canal() }, B = {}; let est = null, pasoE = null, andaE = 0, abiertoE = false, toque = -1, vuelve = null; let puesto = 0, slot = null, bichoAng = 0, ladoEco = 1, uA = null, velU = 0;
  const bucle = (k, c, g) => X.bucle(k, { g, tau: .3, sale: c ? c.g : X.hidro });
  B.fondo = bucle('hidrofono', null, .26); B.baliza = bucle('baliza', C.baliza, 1.3); B.eco = bucle('fuera_arrastra', C.eco, 1.1); B.roce = bucle('roce_casco', null, .5); B.roce.tau = .12;
  const suelta = (k, c, o) => X.golpe(k, { ...o, sale: c.g });
  function pintar(e, yo, dt, T) {
    const s = e.sub || {}, ocupa = yo.lugar === 'sub' && (yo.puesto?.tipo === 'escucha' || X.espacioMapas.sub?.cosas?.find((c) => c.id === yo.usando)?.tipo === 'escucha'); puesto += ((ocupa ? 1 : 0) - puesto) * (1 - Math.exp(-dt / .25)); if (puesto < .002) puesto = 0; T.cascos = puesto;
    const con = ocupa && s.energia?.escucha > 0, ang = yo.auriculares ?? yo.puesto?.giro ?? 0, rumbo = s.rumbo || 0, cerca = lim(s.avance || 0, 0, 1), rel = giro((s.baliza || 0) - rumbo - ang);
    B.fondo.nivel = ocupa ? (con ? 1 : .12) : 0; B.baliza.nivel = con && e.fase === 'bajada' ? 1 : 0; B.baliza.rate = 1 + .012 * (s.vel || 0); C.baliza.pon(.14 + .75 * cerca ** 1.5, rel, 1400 + 4500 * cerca);
    // el Eco por fuera: proa = 0, popa = π, por la banda en la que vaya
    const c = e.eco || {}, fuera = c.lugar === 'fuera', u = c.u ?? .5; if (uA != null) velU += (Math.min(1, Math.abs(u - uA) * 28 / Math.max(dt, .001)) - velU) * (1 - Math.exp(-dt / .8)); uA = u; if (u < .03 || u > .97) ladoEco = dado(e.sem, Math.floor((e.t || 0) / 20), 70) < .5 ? -1 : 1; const aE = giro(ladoEco * Math.PI * (1 - u) - ang); B.eco.nivel = con && fuera ? .30 + .7 * velU : 0; C.eco.pon(1.1, aE, 5000);
    B.roce.nivel = ocupa ? T.roce || 0 : 0;
    // en la parada, el Eco dentro del pecio: sus pasos a través del agua. Cerca, claros; lejos, un golpe sordo. Quieto no suena
    const q = con ? estima(e, X.espacioMapas[e.parada]) : null; if (q) {
      if (!est || q.k !== est.k) est = q; const b = est.banda; C.pecio.pon([1.5, .85, .45][b], giro(est.ang - ang), [4200, 1700, 750][b]);
      if (pasoE && pasoE.l === c.lugar) { const d = Math.hypot(c.x - pasoE.x, c.z - pasoE.z); if (d < 2) andaE += d; } pasoE = { x: c.x, z: c.z, l: c.lugar, n: pasoE?.n || 0 }; const corre = c.estado === 'caza' || c.estado === 'huye';
      if (andaE > (corre ? .75 : pasoE.n % 2 ? .62 : .92)) { andaE = 0; pasoE.n++; suelta('fuera_paso', C.pecio, { v: pasoE.n % 8, g: corre ? 1 : .8, rate: corre ? 1.25 : .95 }); if (!corre) suelta('eco_paso', C.pecio, { v: pasoE.n % 12, g: .4, en: .03 }); }
      if (!abiertoE && c.abierto > .1) { abiertoE = true; suelta('eco_abre', C.pecio, { g: .5 }); } else if (!(c.abierto > .1)) abiertoE = false;
    } else { est = pasoE = null; andaE = 0; }
    // tras un ping la baliza contesta cada 2 s durante 8, y la oyen todos los del barco: por los cascos o a través del casco, desde su lado
    const tp = (e.t || 0) - (s.ping ?? -99), n = yo.lugar === 'sub' && e.fase === 'bajada' && tp >= .9 && tp < 8 ? Math.floor((tp - .9) / 2) : -1, a = giro((s.baliza || 0) - rumbo); if (n >= 0 && n !== toque) { const g = [.9, .7, .5, .35][n] ?? .3; vuelve = puesto > .5 ? (suelta('baliza_eco', C.baliza, { g: g * 1.2, v: 0, fijo: true }), null) : X.golpe('baliza_eco', { x: X.L.x + Math.cos(a) * .3, z: X.L.z + Math.sin(a) * .3, y: X.L.y, lugar: 'sub', g: g * .8, ref: 1, v: 1, fijo: true, estructura: 0 }); } toque = n; if (vuelve?.f) vuelve.f.sitio(X.L.x + Math.cos(a) * .3, X.L.z + Math.sin(a) * .3);
    C.bicho.pon(.95, giro(bichoAng - rumbo - ang), 4200); C.roca.pon(.8, giro(bichoAng + 2.1 - rumbo - ang), 4500);
    const k = Math.floor((e.t || 0) / 6); if (slot !== null && k !== slot && con) { const r = dado(e.sem, k, 71); if (r < .22) { bichoAng = dado(e.sem, k, 72) * 6.283; suelta('ballena', C.bicho, { v: Math.floor(dado(e.sem, k, 73) * (s.prof > 250 ? 5 : 3)), g: .6, rate: .9 + .15 * dado(e.sem, k, 74) }); } else if (r < .36 && s.prof > 120) suelta('chasquido_fondo', fuera ? C.eco : C.roca, { v: k, g: .6 }); else if (r < .42 && !fuera && s.prof > 140 && e.fase !== 'parada') suelta('fuera_paso', C.roca, { g: .3, rate: .7 }); } slot = k;
    for (const q in B) B[q].pintar(dt); return con;
  }
  // un ping: aquí solo sale; la vuelta va en pintar
  function ping() { if (puesto > .5) { X.golpe('ping', { grupo: 'hidro', g: .45, fijo: true });  } }
  return { pintar, ping, get puesto() { return puesto; }, fuera(dt) { for (const k in B) { B[k].nivel = 0; B[k].pintar(dt); } puesto = 0; slot = null; toque = -1; } };
}
