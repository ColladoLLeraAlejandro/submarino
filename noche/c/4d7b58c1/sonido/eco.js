// El Eco: solo cuerpo. Pasos mojados y cojos, dedos en la chapa, un aire que se para cuando se para, y el ruido de abrirse.
export function crearEco(X) {
  const pos = { x: 0, z: 0, lugar: null, d: 0, n: 0, u: null }; let abre = 0, tAire = 0, mete = true, tDedos = 0, tQuieto = 0, vel = 0, abierto = false, estado = 'lejos', velU = 0, dU = 0, ladoU = 1; const mir = { id: null, t: 0, n: 0, cierra: {} };
  const B = { tiembla: X.bucle('eco_tiembla', { x: 0, z: 0, y: 1.9, ref: 1.1, g: .5, tau: .25 }), roce: X.bucle('eco_roce', { x: 0, z: 0, y: .2, ref: 1.6, g: .7, tau: .2 }), fuera: X.bucle('fuera_arrastra', { x: 0, z: 0, y: 2.7, ref: 3.2, g: 1, tau: .5, lugar: 'sub', estructura: 9, corte: 1500 }) };
  // la oreja pegada a la mirilla: misma condición y mismo reloj que mira() en vista/eco.js. Solo la oye quien está al otro lado
  const CRISTAL = [[.8, 1, .30], [1.4, 0, .16], [1.9, 2, .34]];
  function mirilla(e, yo, dt, c) {
    const m = X.espacioMapas[c.lugar], cerr = (q) => { const s = e.puertas?.[c.lugar]?.[q.id]; return !(s?.abierta || s?.rota); }; let p = null;
    for (const q of m?.puertas || []) if (q.tipo === 'estanca') { const k = c.lugar + q.id; mir.cierra[k] = cerr(q) ? (mir.cierra[k] ?? 0) + dt : 0; if (['sub', 'gemelo'].includes(c.lugar) && (c.estado === 'escucha' || c.estado === 'golpea') && mir.cierra[k] > 1.2 && Math.abs(q.eje === 'x' ? c.z - q.z : c.x - q.x) < .6 && Math.abs(q.eje === 'x' ? c.x - q.x : c.z - q.z) < 1.5) p = q; }
    if (!p) { mir.id = null; mir.q?.para(.06); mir.q = null; return; }   // se aparta a medias: el roce se corta con la imagen (0,3 s)
    if (mir.id !== p.id) Object.assign(mir, { id: p.id, t: 0, n: 0 }); mir.t += dt; const ex = p.eje === 'x', sY = Math.sign(ex ? yo.x - p.x : yo.z - p.z), otro = c.lugar === yo.lugar && sY === -(Math.sign(ex ? c.x - p.x : c.z - p.z) || 1);
    while (mir.n < 3 && mir.t >= CRISTAL[mir.n][0]) { const [, v, g] = CRISTAL[mir.n++]; if (otro && c.estado === 'escucha') mir.q = X.golpe('eco_cristal', { x: p.x + (ex ? sY * .3 : 0), z: p.z + (ex ? 0 : sY * .3), y: 1.56, lugar: c.lugar, v, g, ref: 1, fijo: true }); }
  }
  function pintar(e, yo, dt, T) {
    const c = e.eco || {}, t = X.ctx.currentTime, dentro = c.lugar && c.lugar !== 'fuera', aqui = dentro && c.lugar === yo.lugar, soyEl = (yo.estado || e.jugadores?.[yo.i]?.estado) === 'perdido'; let mov = 0;
    if (dentro) { if (pos.lugar === c.lugar) { mov = Math.hypot(c.x - pos.x, c.z - pos.z); if (mov > 2) mov = 0; } pos.lugar = c.lugar; pos.x = c.x; pos.z = c.z; } else pos.lugar = c.lugar;
    vel += (mov / Math.max(dt, .001) - vel) * (1 - Math.exp(-dt / .18)); const d = aqui ? Math.hypot(c.x - yo.x, c.z - yo.z) : 99, sitio = { x: c.x, z: c.z, lugar: c.lugar }, caza = c.estado === 'caza', g0 = soyEl ? .35 : 1;
    if (aqui) {
      // pasos: cojea (largo, corto). Corre a cuatro.
      pos.d += mov; const z = caza || c.estado === 'huye' ? (pos.n % 4 === 1 ? .95 : .55) : pos.n % 2 ? .62 : .92; if (pos.d > z && vel > .15) { pos.d = 0; pos.n++; const sp = c.estado === 'acecha' ? .55 : 1; X.golpe(caza || c.estado === 'huye' ? 'eco_carrera' : 'eco_paso', { ...sitio, y: .1, v: caza ? undefined : 2 * Math.floor(Math.random() * 6) + pos.n % 2, g: (caza ? 1.3 : 1.0 * sp) * g0, ref: caza ? 2.4 : 1.7 }); }
      // anda cuando andas: al pararse asienta el pie que llevaba en el aire. Es el paso de más, el que se oye cuando tú ya te has parado
      else if (vel < .3 && mov < .002 && pos.d > .2 && !caza) { pos.d = 0; pos.n++; X.golpe('eco_paso', { ...sitio, y: .1, v: 2 * Math.floor(Math.random() * 6) + 1, g: (yo.vel || 0) < .15 ? 1.05 * g0 : .7 * g0, ref: 2.1, rate: .94 }); }
      // aire: solo mientras anda. Se para él, se para el aire (a media bocanada).
      if (vel > .12 && c.estado !== 'aturdido') { tQuieto = 0; if (t > tAire) { const q = X.golpe('eco_respira', { ...sitio, y: 1.7, v: 2 * Math.floor(Math.random() * 4) + (mete ? 0 : 1), g: (caza ? .6 : .42) * g0, rate: caza ? 1.35 : .95, ref: 1.3 }); pos.aire = q; tAire = t + (q ? q.dur * .95 : 1.5) + (mete ? .1 : caza ? 0 : .5); mete = !mete; } }
      else { tQuieto += dt; if (pos.aire && t < pos.aire.fin && tQuieto > .12) { pos.aire.para(.03); pos.aire = null; tAire = t + .3; mete = true; } }
      if (pos.aire?.f) pos.aire.f.sitio(c.x, c.z);
      // dedos: tantea paredes y marcos cuando ronda
      if (['ronda', 'acecha', 'escucha'].includes(c.estado) && t > tDedos && (c.abierto || 0) < .2) { tDedos = t + 4 + Math.random() * 9; X.golpe('eco_dedos', { ...sitio, x: c.x + Math.cos(c.rot + 1.2) * .6, z: c.z + Math.sin(c.rot + 1.2) * .6, y: 1.3, g: .30 * g0, ref: 1.5, moja: 1.5 }); }
    } else if (dentro) { pos.d = 0; pos.aire = null; }
    // abrirse: la oreja se despliega hacia su derecha; suena de ese lado
    const oreja = { ...sitio, x: c.x - Math.sin(c.rot || 0) * .35, z: c.z + Math.cos(c.rot || 0) * .35, y: 1.9 };
    const a = dentro ? c.abierto || 0 : 0; if (!abierto && a > .02 && a > abre) { abierto = true; if (aqui) X.golpe('eco_abre', { ...oreja, g: .85 * g0, ref: 1.5, moja: .6 }); } else if (abierto && a < .92 && a < abre) { abierto = false; if (aqui) X.golpe('eco_cierra', { ...oreja, g: .5 * g0, ref: 1.5 }); } abre = a;
    let voz = 0; if (aqui && a > .8) for (const j of e.jugadores || []) if (j.lugar === c.lugar && Math.hypot(j.x - c.x, j.z - c.z) < 9) voz = Math.max(voz, j.voz || 0, j === e.jugadores[yo.i] ? yo.voz || 0 : 0);   // tiembla con las voces
    B.tiembla.nivel = aqui && a > .8 ? (soyEl ? .15 : .45 + 1.1 * Math.min(1, voz)) : 0; Object.assign(B.tiembla, oreja); B.roce.nivel = aqui && c.estado === 'arrastra' ? 1 : 0; Object.assign(B.roce, sitio);
    mirilla(e, yo, dt, c);
    // todo se calla cuando él escucha cerca de ti: así se oye tu corazón
    T.silencio = aqui && a > .3 && !soyEl ? Math.max(0, 1 - Math.max(0, d - 4) / 7) * Math.min(1, a) : 0;
    // por fuera: a lo largo del casco (u 0 popa, 1 proa), arrastrándose por el techo; se sigue con el oído
    const u = c.lugar === 'fuera' ? c.u ?? .5 : null; if (u != null && yo.lugar === 'sub') { const m = pos.u != null ? Math.abs(u - pos.u) * 28 : 0; velU += (Math.min(3, m / Math.max(dt, .001)) - velU) * (1 - Math.exp(-dt / .5)); dU += m; const x = u * 28, z = Math.sin(u * 9 + 1) * 2.2; if (dU > 1.3) { dU = 0; ladoU = -ladoU; X.golpe('fuera_paso', { x, z: z + ladoU * .7, y: 2.7, lugar: 'sub', g: .55, ref: 3.4, estructura: 9, corte: 1600 }); } Object.assign(B.fuera, { x, z, nivel: velU > .06 ? Math.min(1, .25 + velU * .7) : 0 }); } else { B.fuera.nivel = 0; velU = 0; } pos.u = u;
    for (const k in B) B[k].pintar(dt); estado = c.estado;
  }
  return { pintar, get vel() { return vel; }, reinicia() { mir.id = null; mir.cierra = {}; pos.lugar = null; pos.u = null; abierto = false; abre = 0; for (const k in B) B[k].nivel = 0; } };
}
