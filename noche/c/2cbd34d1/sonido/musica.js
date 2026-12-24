// Música: casi nunca. Tensión = el propio barco afinado en re. Subida = un corazón que se acelera (3/4, el vals del disco vuelto de espaldas).
// Amanecer = el mismo vals, en mayor. Todo original. El tiempo sale del reloj del audio.
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), ST = (n) => 2 ** (n / 12);
// notas disponibles por instrumento: [semitonos desde re2] → variante
const NOTAS = [0, 7, 12, 15, 19];   // re2 la2 re3 fa3 la3
const cual = (n) => { let m = 0; NOTAS.forEach((q, i) => { if (Math.abs(q - n) < Math.abs(NOTAS[m] - n)) m = i; }); return { v: m, rate: ST(n - NOTAS[m]) }; };
// 16 compases: bajo y tema del vals (semitonos desde re2), para la subida
const BAJO = [0, 0, 5, 5, 7, 7, 0, 7, 0, 0, 5, 1, 8, 7, 0, 0], TEMA = [[19, 24, 27], [26, null, 24], [24, 22, 20], [17, null, null], [17, 23, 26], [29, null, 27], [26, 24, 19], [15, null, 14], [19, 24, 27], [31, null, 28], [29, 27, 25], [24, null, null], [24, 22, 20], [19, null, 23], [24, null, null], [null, null, null]];
export function crearMusica(X) {
  const t = () => X.ctx.currentTime, nota = (k, n, o) => { const c = cual(n); return X.golpe(k, { grupo: 'musica', fijo: true, ...o, v: c.v, rate: c.rate * (o.rate || 1) }); };
  const metal = (n, o) => { const i = [0, 7, 13, 12].reduce((m, q, k, l) => (Math.abs(q - n) < Math.abs(l[m] - n) ? k : m), 0); return X.golpe('nota_metal', { grupo: 'musica', fijo: true, ...o, v: i, rate: ST(n - [0, 7, 13, 12][i]) }); };
  let sig = 0, pulso = 0, activa = null, tTension = 0, disco = null, final = null, bpm = 84;
  function subida(e, dt) {
    const p = lim(1 - (e.sub?.prof ?? 780) / 780, 0, 1), pide = 82 + 62 * p ** 1.2 + (e.eco?.lugar === 'fuera' && ['golpea', 'coge'].includes(e.eco.estado) ? 8 : 0); bpm += (pide - bpm) * (1 - Math.exp(-dt / 4)); if (sig < t() - .5) { sig = t() + .1; }
    while (sig < t() + .25) {
      const en = Math.max(0, sig - t()), b = 60 / bpm, c = Math.floor(pulso / 3), q = pulso % 3, i = c % 16, f = c < 2 ? .5 : 1, g = .30 + .30 * p;
      if (q === 0) { X.golpe('tambor', { grupo: 'musica', v: c % 2, g: .75 * f, en }); X.golpe('tambor', { grupo: 'musica', v: c % 2, g: .42 * f, en: en + b * .36 }); }   // el corazón: dos golpes
      if (p > .10 && q) nota('nota_golpe', BAJO[i] + 12, { g: g * .55, en, pan: q === 1 ? -.3 : .3 }); if (p > .10 && q === 0) nota('nota_golpe', BAJO[i], { g: g * .9, en });
      if (p > .30) for (let h = 0; h < 2; h++) X.golpe('remache', { grupo: 'musica', v: (pulso + h) % 5, g: .05 + .09 * p, en: en + b * h / 2, pan: h ? .5 : -.5 });
      if (p > .22 && q === 0 && c % 2 === 0) nota('nota_arco', BAJO[i] + (i % 4 === 2 ? 3 : 7), { g: .16 + .2 * p, en, rate: 1 });
      const n = TEMA[i][q]; if (p > .42 && n != null) { nota('nota_golpe', n, { g: .24 + .34 * p, en, pan: .1 }); nota('nota_arco', n - 12, { g: .08 + .14 * p, en }); if (p > .72) nota('nota_golpe', n + 12, { g: .16, en: en + .01, pan: -.35 }); }
      if (p > .6 && q === 2 && c % 4 === 3) X.golpe('tambor', { grupo: 'musica', v: 2, g: .6, en: en + b / 2 }); sig += b; pulso++;
    }
  }
  function para(t = .5) { final?.para?.(t); final = null; }
  async function amanecer(g = .95, en = 0) { await X.pideTanda('final'); para(.1); final = X.golpe('amanecer', { grupo: 'musica', fijo: true, g, en }); }
  function pintar(e, yo, dt, T) {
    T.subida = 0; if (e.fase === 'subida' && !e.fin && yo.lugar === 'sub') { if (e.r?.lastre || (e.sub?.prof ?? 780) < 770) { T.subida = .4 + .6 * (1 - e.sub.prof / 780); subida(e, dt); } return; } pulso = 0; bpm = 84;
    // tensión: una sola nota del barco, muy de vez en cuando, y solo si algo va mal de verdad
    const c = e.eco || {}, cerca = c.lugar === yo.lugar && c.lugar, caza = cerca && c.estado === 'caza'; if (T.silencio > .2 || T.cascos > .3 || e.fin) return;
    if (caza && t() > tTension) { tTension = t() + 3.4; metal(0, { g: .34, rate: 1 }); metal(1, { g: .20, en: .2, pan: .5 }); X.golpe('tambor', { grupo: 'musica', v: 0, g: .5 }); X.golpe('tambor', { grupo: 'musica', v: 1, g: .4, en: .55 }); }
    else if (!caza && T.tension > .62 && t() > tTension) { tTension = t() + 26 + 22 * Math.random(); metal([0, 7, 1][Math.floor(Math.random() * 3)], { g: .13 }); }
  }
  // finales
  async function fin(como) { if (activa === como) return; activa = como; if (como === 'arriba') { await amanecer(.95, .6); for (const [en, pan] of [[5, -.6], [11, .5], [19, -.2], [31, .7]]) X.golpe('gaviota', { grupo: 'ambiente', g: .10, en, pan }); } else { metal(0, { g: .27 }); metal(1, { g: .19, en: .3 }); metal(-5, { g: .27, en: .1 }); X.golpe('tambor', { grupo: 'musica', v: 0, g: .8 }); } }
  // en el menú: el disco, muy lejos, como desde dentro del barco
  const menu = X.bucle('vals', { g: .16, pb: 620, tau: 2.5, desde: 0, grupo: 'musica' }), mar = X.bucle('mar_casco', { g: .14, tau: 1.5, grupo: 'ambiente' }), arriba = X.bucle('mar_arriba', { g: .55, tau: 2.5, grupo: 'ambiente' });
  function fondo(dt, pant, como) { const m = pant === 'inicio' || pant === 'sala'; menu.nivel = m ? 1 : 0; menu.rate = .97; mar.nivel = m ? .8 : 0; arriba.nivel = como === 'arriba' ? 1 : 0; menu.pintar(dt); mar.pintar(dt); arriba.pintar(dt); }
  return { pintar, fin, para, amanecer, fondo, metal, reinicia() { activa = null; para(); pulso = 0; bpm = 84; }, get bpm() { return bpm; } };
}
