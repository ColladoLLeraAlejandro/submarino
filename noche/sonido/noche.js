// La noche larga, en sonido: lo que buscáis suena a lo lejos, el reclamo que habla con vuestras voces, la segunda Cota vacía, él pegando la
// oreja a tu taquilla, los tres golpes en la tapa, despertar a bordo, lo que crece en las juntas y las voces del final.
import { dado } from './barco.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export function crearNoche(X, { voces, T, puerta }) {
  const tics = new Map(); let e = null, yo = null, roz = null, antes = 0, cinta = null, tGota = 0, tCrece = 0, recuerdos = [], abre = 0, borra = 0, acabo = false; const pistas = [], luego = [];
  const en = (s, f) => luego.push({ t: X.ctx.currentTime + s, f }), pozo = () => { const c = X.espacioMapas.sub?.cosas.find((q) => q.tipo === 'pozo' || q.tipo === 'tapa'); return { x: c?.x ?? 10.1, z: c?.z ?? 0, lugar: 'sub' }; }, vuelta = () => yo?.lugar === 'cota400' && !!e?.noche?.vuelta;
  const zumba = X.bucle('cuadro', { x: 0, z: 0, y: .3, lugar: '', ref: 2.2, cae: .75, tau: .12, moja: 1.4, hrtf: true });
  // ---- el reclamo: chasquido, cinta corriendo y frases de verdad por un altavoz del tamaño de una mano. También la tuya: es una grabación, no él
  const rueda = X.bucle('bobinas', { x: 0, z: 0, y: .12, lugar: '', ref: 1.1, cae: 1, tau: .15 }), soplo = X.bucle('fluorescente', { x: 0, z: 0, y: .12, lugar: '', ref: 1, cae: 1, tau: .1, pa: 2600 });
  function reclamo(s) {
    const o = { x: s.x, z: s.z, y: .14, lugar: s.lugar }, fin = X.ctx.currentTime + (s.seg ?? 10); cinta?.para(); const c = (cinta = { o, fin, n: s.n, k: 0, vivo: true, para() { this.vivo = false; rueda.nivel = soplo.nivel = 0; } });
    for (const b of [rueda, soplo]) { b.x = o.x; b.z = o.z; b.y = o.y; b.lugar = o.lugar; } rueda.nivel = .34; rueda.rate = 1.25; soplo.nivel = .10; X.golpe('interruptor', { ...o, g: .55, v: 1, rate: 1.5, ref: 1.4 }); en(.5, () => frase(c));
  }
  async function frase(c) {
    if (!c.vivo || X.ctx.currentTime > c.fin - .7) return; const J = e?.jugadores || [], hay = J.map((_, i) => i).filter((i) => !J[i].fuera), l = hay.length ? hay : [0], k = c.k++, de = l[(Math.floor(dado(e?.sem ?? 1, c.n, 3) * l.length) + k) % l.length];   // por turnos: que hablen todos
    const q = await voces.frase({ de, n: c.n * 31 + k, album: true, tal: true, sitio: { ...c.o, ref: 2.4, cae: .85, estructura: 16, moja: 1.2 }, grupo: 'efectos', g: 1.15, altavoz: true, falta: ['casi_voz', 'tarareo', 'silbido', 'casi_voz'][Math.floor(dado(e?.sem ?? 1, c.n, k + 9) * 4)] }); if (!c.vivo) { q?.para?.(); return; }
    en((q?.dur ?? 1.2) + .22 + .5 * dado(c.n, k, 4), () => frase(c));
  }
  // ---- lo que buscáis: algo suelto que zumba y tintinea. Va por el camino, con sus puertas; con más ayuda, además, por el hierro
  function pista(s) {
    const m = lim(s.m ?? 1, 1, 3), o = { x: s.x, z: s.z, y: .4, lugar: s.lugar }; if (yo?.lugar !== s.lugar) { if (yo?.puesto?.tipo === 'escucha' || e?.jugadores?.[yo?.i]?.usando === 'escucha') for (let i = 0; i < 3; i++) X.golpe('nota_metal', { grupo: 'hidro', g: .10 + .05 * m, v: s.n % 3, rate: 1.5, en: .4 + i * .62 + (i === 2 ? .2 : 0), pb: 1900, fijo: true }); return; }
    pistas.push({ ...o, m, fin: X.ctx.currentTime + 5.6 }); const n = 3 + m, metal = { ...o, ref: 2.2 + .9 * m, cae: .8, estructura: 30 - 5 * m, moja: 1.6 }; let t = .25; for (let i = 0; i < n; i++) { X.golpe('gota', { ...metal, g: .32 + .24 * m, v: s.n + i, rate: 1.45 + .3 * dado(s.n, i), en: t }); if (i % 2 === 0) X.golpe('tictac_casco', { ...metal, g: .14 + .14 * m, v: s.n, rate: 1.7, en: t + .06 }); t += .45 + .75 * dado(s.n, i, 7); }
  }
  // ---- le has oído parar delante. Abre la oreja contra la chapa; desde dentro, la tienes en la cara
  function husmea(s) {
    const j = e?.jugadores?.[yo?.i] || {}, mia = j.estado === 'escondido' && j.lugar === s.lugar && (j.escondite === s.escondite || Math.hypot(j.x - s.x, j.z - s.z) < .5), o = { x: s.x, z: s.z, y: 1.5, lugar: s.lugar };
    if (mia) { X.aparta(.88, 4.2, ['ambiente', 'efectos', 'musica']); const p = { grupo: 'propio', fijo: true }; X.golpe('eco_dedos', { ...p, g: .42, v: 3, rate: .8, pan: -.35, pb: 3400 }); X.golpe('eco_abre', { ...p, g: .95, v: 1, rate: .82, en: .55, pan: -.2, pb: 4200 }); X.golpe('eco_respira', { ...p, g: .80, v: 0, rate: .72, en: 1.35, pan: -.15, pb: 2600 }); X.golpe('eco_cristal', { ...p, g: .5, v: 1, rate: .8, en: 2.25, pan: .1, pb: 3000 }); }
    else { X.golpe('eco_dedos', { ...o, g: .5, v: 2, ref: 1.8, rate: .85 }); X.golpe('eco_abre', { ...o, g: .6, v: 1, ref: 2, en: .55, rate: .85 }); X.golpe('eco_respira', { ...o, g: .4, v: 0, en: 1.4, rate: .75, ref: 1.6 }); }
  }
  const R = {
    pista, reclamo, husmea,
    // él, quieto, a oscuras, llama con la voz de alguien. Que se entienda y que venga de algún sitio
    llamada: (s, e_, y) => voces.imita({ ...s }, e_, y, { album: true, modo: 'entera' }),
    // la pared de la Grieta: no es él; no hay boca, solo la frase saliendo de la carne
    pared: (s) => voces.frase({ de: s.de, n: s.n, album: true, sitio: { x: s.x, z: s.z, y: 1.5, lugar: s.lugar, ref: 1.6, cae: 1, moja: 2 }, grupo: 'efectos', g: .8, pb: 1150, falta: 'casi_voz' }),
    // tres golpes humanos: con el puño, iguales, con prisa. Él no llama así
    llamatapa: (s, e_, y) => { const p = pozo(); X.aparta(.7, 3.2, ['ambiente', 'musica']); if (y.lugar !== 'sub') return; for (let i = 0; i < 3; i++) { X.golpe('golpe_puerta', { ...p, y: -.2, g: .62, v: 0, ref: 3, estructura: 6, rate: 1.42, en: i * .40, pb: 1500 }); X.golpe('tuberia', { ...p, y: 0, g: .32, v: 1, ref: 3, estructura: 6, rate: .8, en: i * .40 + .005 }); } },
    // se acaba: un golpe sordo, el agua, y el corazón que se queda solo
    caida: () => { const p = { grupo: 'propio', fijo: true }; cinta?.para(); X.aparta(1, 5.5, ['ambiente', 'efectos', 'musica']); X.golpe('choque', { ...p, g: .55, v: 1, rate: .6, pb: 500 }); X.golpe('chapuzon', { ...p, g: .35, v: 1, rate: .55, en: .35, pb: 700 }); for (let i = 0; i < 5; i++) X.golpe('latido', { ...p, g: .62 - .10 * i, en: .9 + i * (.95 + .10 * i), rate: .82 - .03 * i }); },
    // os ha devuelto él: se le oye irse. La tapa que cae, y luego lo de siempre, muy de cerca: gotas, aire, tu respiración
    devueltos: (s, e_, y) => { X.aparta(.8, 6, ['ambiente', 'musica']); const p = pozo(), P = { grupo: 'propio', fijo: true }; X.golpe('eco_paso', { ...p, x: p.x + 1.4, y: .1, g: .7, v: 1, ref: 2.2, en: .3 }); X.golpe('eco_paso', { ...p, x: p.x + .5, y: .1, g: .6, v: 3, ref: 2.2, en: 1.15 }); X.golpe('chapuzon', { ...p, y: 0, g: .55, v: 2, ref: 2.2, rate: .75, en: 1.9 }); X.golpe('portazo', { ...p, y: .2, g: .6, ref: 2.4, rate: .82, en: 2.7 });
      if (y.lugar === 'sub') { X.golpe('respira_miedo', { ...P, g: .40, v: 1, en: 3.6 }); X.golpe('respira_cansado', { ...P, g: .42, v: 1, en: 4.9, rate: .8 }); for (let i = 0; i < 4; i++) X.golpe('gota', { x: y.x + 1.2 * Math.cos(i * 2.1), z: y.z + 1.2 * Math.sin(i * 2.1), y: .1, lugar: 'sub', g: .4, v: i, moja: 1.6, en: 3.1 + i * .83 }); } tCrece = X.ctx.currentTime + 9; },
    // choca contigo. Un golpe seco en el pecho, se te corta el aire y todo lo demás desaparece; luego, su cara abriéndose a un palmo. Si te estás quieto, se va, y sueltas el aire
    rozado: (s, e_, y) => {
      const j = e_.jugadores?.[s.i] || {}, c = e_.eco || {}; if (s.i !== y.i) { if (j.lugar !== y.lugar) return; const o = { x: c.x, z: c.z, y: 1.4, lugar: c.lugar, ref: 2.8, cae: .85 }; X.aparta(.7, 2.2, ['ambiente', 'musica']); X.golpe('eco_coge', { ...o, g: .9, rate: .92 }); X.golpe('golpe_puerta', { ...o, g: .7, v: 1, rate: .8, pb: 900 }); X.golpe('respira_miedo', { x: j.x, z: j.z, y: 1.5, lugar: j.lugar, ref: 2, g: .7, v: 0, en: .12, rate: 1.15 }); X.golpe('eco_abre', { ...o, g: .7, v: 1, rate: .8, en: .7 }); return; }
      const p = { grupo: 'propio', fijo: true }; X.aparta(.97, 3.3, ['ambiente', 'efectos', 'musica']); X.golpe('choque', { ...p, g: .95, v: 0, rate: 1.15, pb: 900 }); X.golpe('eco_coge', { ...p, g: .85, rate: .95 }); X.golpe('respira_miedo', { ...p, g: .7, v: 0, rate: 1.25, en: .05 }); X.golpe('eco_abre', { ...p, g: .95, v: 1, rate: .78, en: .75, pb: 5200 }); X.golpe('eco_respira', { ...p, g: .85, v: 0, rate: .7, en: 1.45, pan: -.12, pb: 3000 }); X.golpe('eco_cristal', { ...p, g: .4, v: 1, rate: .75, en: 2.5, pan: .15, pb: 3000 });
      for (let i = 0; i < 5; i++) X.golpe('latido', { ...p, g: .8, en: .5 + i * .56, rate: 1.08 }); roz = { t: X.ctx.currentTime };
    },
    // le habéis dado con algo mientras se llevaba a alguien: el golpe en carne mojada, un quejido corto, silencio… y se abre hacia quien ha sido
    pedrada: (s, e_, y) => { const c = e_.eco, o = { x: c.x, z: c.z, y: 1.5, lugar: c.lugar, ref: 2.6 }; X.aparta(.6, 2.2, ['ambiente', 'musica']); X.golpe('golpe_puerta', { ...o, g: .8, v: 2, rate: 1.25 }); X.golpe('soltar', { ...o, g: .7, rate: .8, en: .03 }); X.golpe('eco_aturdido', { ...o, g: .8, rate: 1.22, en: .08 }); X.golpe('eco_abre', { ...o, g: .8, v: 2, rate: .85, en: 1.2 }); X.golpe('eco_respira', { ...o, g: .6, v: 0, rate: 1.2, en: 1.65 }); },
    // La Perla: girar la llave (y el tictac hasta que salta), la cámara que se abre, la gramola y las esquirlas
    gira: (s) => { const o = { x: s.x, z: s.z, y: 1.25, lugar: s.lugar, ref: 1.8 }; X.golpe('palanca', { ...o, g: .55, rate: 1.35 }); X.golpe('interruptor', { ...o, g: .6, v: 1, rate: .7, en: .16 }); tics.set(s.id, { o, fin: s.t + s.seg, seg: s.seg, sig: s.t + .45, n: 0 }); },
    camara: (s, e_, y) => { tics.clear(); const q = X.espacioMapas[s.lugar]?.puertas.find((p) => p.id === 'camara'); if (!q) return; const o = { x: q.x, z: q.z, y: 1.1, lugar: s.lugar, ref: 3, estructura: 12 }; X.aparta(.5, 2.5, ['ambiente', 'musica']); for (let i = 0; i < 4; i++) X.golpe('portazo', { ...o, g: .34 + .07 * i, rate: 1.5 - .08 * i, en: .05 + i * .13, pb: 1800 }); X.golpe('golpe_casco', { ...o, g: .8, v: 1, rate: .85, en: .62 }); X.golpe('quejido', { ...o, g: .6, rate: .75, en: .8 }); X.golpe('puerta_abre', { ...o, g: .8, rate: .5, en: .9 }); X.golpe('golpe_puerta', { ...o, g: .7, v: 0, rate: .6, en: 3.3 }); },
    gramola: (s) => { const o = { x: s.x, z: s.z, y: 1, lugar: 'perla', ref: 1.8 }; X.golpe('interruptor', { ...o, g: .5, rate: .8 }); if (s.suena) X.golpe('ropa', { ...o, g: .25, rate: .8, en: .15 }); else X.golpe('soltar', { ...o, g: .35, rate: 1.3, en: .1 }); },
    cristal: (s, e_, y) => { const mio = s.lugar === y.lugar && Math.hypot(s.x - y.x, s.z - y.z) < .8; X.golpe('paso_cristal', { x: s.x, z: s.z, y: .05, lugar: s.lugar, g: mio ? 1.3 : 2, ref: 3.4, cae: .8 }); if (mio) X.aparta(.4, .8, ['ambiente', 'musica']); },
    hilo: (s, e_, y) => { const mio = s.lugar === y.lugar && Math.hypot(s.x - y.x, s.z - y.z) < .8; X.golpe('hilo', { x: s.x, z: s.z, y: .1, lugar: s.lugar, g: mio ? 1.7 : 1.8, rate: 1.5, ref: 3, cae: .7 }); if (mio) X.aparta(s.primero ? .8 : .45, s.primero ? 2.6 : 1.2, ['ambiente', 'musica']); },
    // la botella: válvula, un trago largo de aire y a seguir
    respira: (s, e_, y) => { const j = e_.jugadores?.[s.i]; if (!j) return; const mio = s.i === y.i, o = mio ? { grupo: 'propio', fijo: true } : { x: j.x, z: j.z, y: 1.4, lugar: j.lugar, ref: 1.3 }; X.golpe('interruptor', { ...o, g: .35, v: 1, rate: .8 }); X.golpe('regulador', { ...o, g: .5, v: 0, en: .15 }); X.golpe('regulador', { ...o, g: .4, v: 1, en: 1.5 }); },
    // el corazón al agua: cae, late dos veces más, cada vez más hondo, y el casco se queja
    tira: () => { const p = pozo(); X.aparta(.7, 6, ['ambiente', 'musica']); X.golpe('chapuzon', { ...p, y: 0, g: 1, v: 1, ref: 3, rate: .7, estructura: 8, en: .52 }); for (let i = 0; i < 4; i++) X.golpe('latido', { ...p, y: -1, g: .9 - .2 * i, ref: 3, estructura: 8, en: 1.55 + i * 1.15, rate: .7 - .05 * i, pb: 420 - 70 * i }); X.golpe('quejido', { grupo: 'propio', fijo: true, g: .4, v: 6, rate: .5, en: 5.1, pb: 800 }); },
    // pasa por encima, enorme, a un palmo del casco
    encima: (s, e_, y) => { if (y.lugar !== 'sub') return; const n = Math.max(3, Math.min(8, s.seg || 6)); X.aparta(.75, n, ['ambiente', 'musica']); for (let i = 0; i < 4; i++) X.golpe('quejido', { x: 2 + i * 7, z: (i % 2 ? .6 : -.6), y: 2.6, lugar: 'sub', g: .6, v: 4 + i, rate: .42 + .04 * i, ref: 4, estructura: 6, en: i * n / 4.5 }); },
    recuerdo: (s) => { recuerdos.push({ de: s.de, n: s.n }); acabo = true; },
  };
  // ---- las voces del final: una de cada uno, dicha por él, sobre el mar. En el cine, desde que se ve la cubierta; si no hay cine, en la pantalla del final
  const dice = (r, i, g) => voces.dice({ de: r.de, n: 700 + r.n * 7 + i, album: true, modo: 'entera', sale: lejano(), g, falta: 'casi_voz' }); let filtro = null; const lejano = () => { if (!filtro) { const a = X.F('highpass', 220, .5), b = X.F('lowpass', 3000, .5, X.callado); a.connect(b); filtro = a; const m = X.muestras.da('sala_nave'); if (m) { const c = X.ctx.createConvolver(); c.buffer = m.b; const w = X.G(.55, X.callado); a.connect(c); c.connect(w); } } return filtro; };
  function cine(nombre) { if (nombre === 'cubierta' && recuerdos.length) { const n = Math.min(recuerdos.length, 6), cada = Math.min(2.7, 8.4 / n); for (let i = 0; i < n; i++) { const r = recuerdos.shift(); en(.8 + i * cada, () => dice(r, 0, .5)); recuerdos.push(r); } abre = 1; } }
  // en la pantalla del final siguen un rato, cada vez más lejos, y se borran
  function fin() { const t = X.ctx.currentTime; borra = t + (acabo ? 80 : 1); if (acabo) recuerdos.forEach((r, i) => { for (let v = 0; v < 2; v++) en(3.5 + (v * recuerdos.length + i) * 5.2, () => borra && dice(r, 1 + v, abre ? .34 - .08 * v : .44 - .1 * v)); }); }
  function olvida() { borra = 0; recuerdos = []; abre = 0; acabo = false; cinta?.para(); cinta = null; luego.length = 0; pistas.length = 0; voces.vaciar(); }
  // el reloj propio: corre también en los menús, donde nadie llama a pintar
  function late() {
    const t = X.ctx.currentTime, dt = lim(t - antes, 0, .1); antes = t; for (const q of luego.filter((q) => q.t <= t)) { luego.splice(luego.indexOf(q), 1); try { q.f(); } catch (err) { console.warn('[sonido] noche', err); } }
    if (cinta?.vivo && t > cinta.fin) { X.golpe('interruptor', { ...cinta.o, g: .5, v: 2, rate: 1.4, ref: 1.4 }); cinta.para(); } rueda.pintar(dt); soplo.pintar(dt);
    for (let i = pistas.length; i--;) if (pistas[i].fin < t) pistas.splice(i, 1); const p = pistas.at(-1); if (p) { zumba.x = p.x; zumba.z = p.z; zumba.lugar = p.lugar; zumba.rate = 1.35; zumba.nivel = (.10 + .15 * p.m) * (dado(Math.floor(t * 9), 5) < .28 ? .1 : 1); } else zumba.nivel = 0; zumba.pintar(dt);
    if (borra && t > borra) olvida(); return dt;
  }
  function pintar(e_, y, pant) {
    e = e_; yo = y; const t = X.ctx.currentTime, v = vuelta(); X.L.vacia = v; if (pant === 'cine') return;
    for (const [id, q] of tics) { const T = e.t || 0; if (T >= q.fin) { if (T < q.fin + 1 && !e.puertas?.perla?.camara?.abierta) { X.golpe('palanca', { ...q.o, g: .7, rate: 1.7 }); X.golpe('golpe_puerta', { ...q.o, g: .3, v: 1, rate: 1.6 }); } tics.delete(id); } else if (T >= q.sig) { X.golpe('tictac', { ...q.o, g: .5 + .25 * (1 - (q.fin - T) / q.seg), v: q.n++ % 4, ref: 2.2 }); q.sig = T + (q.fin - T < 2 ? .22 : .5); } }
    if (roz && t > roz.t + .4) { const q = e.eco?.estado; if (q !== 'escucha') { if (q !== 'coge' && q !== 'arrastra' && e.jugadores?.[y.i]?.estado === 'vivo') { X.golpe('aguanta', { grupo: 'propio', g: .4, v: 1, en: .5 }); X.golpe('respira_miedo', { grupo: 'propio', g: .5, v: 1, en: 1.5 }); } roz = null; } else if (t > roz.t + 5) roz = null; }
    if (v) { T.silencio = Math.max(T.silencio || 0, .8); if (t > tGota) { tGota = t + .5 + 2.6 * Math.random() ** 2; const a = Math.random() * 6.28, d = 1.5 + 8 * Math.random(); X.golpe('gota', { x: y.x + Math.cos(a) * d, z: y.z + Math.sin(a) * d, y: .1, lugar: y.lugar, g: .5, moja: 1.8, ref: 1.6, rate: .75 + .3 * Math.random() }); if (Math.random() < .09) X.golpe('quejido', { x: y.x + Math.cos(a) * 9, z: y.z + Math.sin(a) * 9, y: 2, lugar: y.lugar, g: .4, v: 6, rate: .6, estructura: 12, moja: 1.8 }); } }
    // lo que crece en las juntas se acomoda: un crujido húmedo de vez en cuando, más a menudo cuantas más vueltas
    const n = Math.min(3, e.noche?.vueltas || 0); if (n && y.lugar === 'sub' && e.fase !== 'caida' && t > tCrece) { if (tCrece) { const m = X.espacioMapas.sub.salas, s = m[Math.floor(Math.random() * m.length)], o = { x: s.x0 + (s.x1 - s.x0) * Math.random(), z: Math.random() < .5 ? s.z0 + .1 : s.z1 - .1, y: s.alto - .1, lugar: 'sub', ref: 1.6, estructura: 14, moja: 1.3 }; X.golpe('capullo', { ...o, g: .20 + .07 * n, rate: 1.35 + .3 * Math.random(), pb: 3200 }); if (n > 1) X.golpe('gota', { ...o, g: .3, en: .5, rate: .6 }); } tCrece = t + (30 / n) * (.6 + .9 * Math.random()); }
  }
  return { sabe: R, pintar, late, cine, fin, olvida, get acabo() { return acabo; }, get queda() { return { pistas: pistas.length, cinta: !!cinta?.vivo, recuerdos: recuerdos.length, borra }; } };
}
