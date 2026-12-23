// La mesa: grupos, oído (casco, agua, escondite), agachar lo demás cuando pasa algo, limitador. Y las fuentes: golpes y bucles con sitio.
import { SALAS, tipoSala, salaDe } from './espacio.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export const GRUPOS = { ambiente: 1, efectos: 1, voces: 1, musica: 1, propio: 1 };
export function crearMezcla(ctx, muestras, espacio) {
  const G = (v = 1, a) => { const g = ctx.createGain(); g.gain.value = v; if (a) g.connect(a); return g; }, F = (t, f, q = .7, a) => { const b = ctx.createBiquadFilter(); b.type = t; b.frequency.value = f; b.Q.value = q; if (a) b.connect(a); return b; };
  const va = (p, v, tau = .05) => { if (Math.abs((p._m ?? NaN) - v) < 1e-4 * Math.max(1, Math.abs(v))) return; p._m = v; p.setTargetAtTime(v, ctx.currentTime, tau); };
  // salida: general → compresor → curva blanda que nunca deja pasar de −0,5 dB
  const curva = ctx.createWaveShaper(), n = 4097, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x); c[i] = Math.sign(x) * (a < .6 ? a : .6 + .34 * Math.tanh((a - .6) / .34)); } curva.curve = c;
  const mitad = G(.5, curva); curva.connect(ctx.destination); const com = ctx.createDynamicsCompressor(); com.threshold.value = -12; com.knee.value = 9; com.ratio.value = 9; com.attack.value = .003; com.release.value = .18; com.connect(G(.62, mitad));
  const general = G(.9, com), callado = G(1, general);
  const oidoG = G(1, callado), agudo = F('lowpass', 20000, .5, oidoG), pecho = F('peaking', 420, .8, agudo), mundo = G(1, pecho);
  const vol = {}, agacha = {}, entra = {}; for (const k in GRUPOS) { vol[k] = G(1, k === 'propio' || k === 'musica' ? callado : mundo); agacha[k] = G(1, vol[k]); entra[k] = agacha[k]; }
  const radio = G(1, callado), hidro = G(1, callado);   // lo que suena dentro de los cascos: no pasa por el oído
  const rebote = G(1, mundo);
  // reverberación: una respuesta por tipo de sala, creada al usarse
  const salas = {}; function sala(t) { if (salas[t]) return salas[t]; const m = muestras.da('sala_' + t); if (!m) return null; const conv = ctx.createConvolver(); conv.buffer = m.b; const lp = F('lowpass', 18000, .5), g = G(0, rebote); conv.connect(lp); lp.connect(g); return (salas[t] = { conv, lp, g }); }
  const L = { x: 0, y: 1.6, z: 0, rot: 0, mira: 0, lugar: 'sub', arbol: null, tipo: 'puente' }, vivos = new Set(), bajadas = [];
  const hueca = (t) => (L.vacia && t && t !== 'agua' ? 'pozo' : t);   // la segunda Cota: sin nada que zumbe y con agua en el suelo, todo suena a aljibe
  function oyente(e, x, y, z, rot, mira, lugar) {
    Object.assign(L, { x, y, z, rot, mira, lugar }); L.arbol = espacio.preparar(e, lugar, x, z); L.tipo = hueca(tipoSala(lugar, L.arbol?.sala)); const l = ctx.listener, cm = Math.cos(mira), f = [Math.cos(rot) * cm, Math.sin(mira), Math.sin(rot) * cm], u = [-Math.cos(rot) * Math.sin(mira), cm, -Math.sin(rot) * Math.sin(mira)];
    if (l.positionX) { va(l.positionX, x, .02); va(l.positionY, y, .02); va(l.positionZ, z, .02); va(l.forwardX, f[0], .02); va(l.forwardY, f[1], .02); va(l.forwardZ, f[2], .02); va(l.upX, u[0], .02); va(l.upY, u[1], .02); va(l.upZ, u[2], .02); } else { l.setPosition(x, y, z); l.setOrientation(...f, ...u); }
    // la cola de cada tipo de sala llega por el mejor camino que haya desde una sala de ese tipo
    const mej = {}; if (L.arbol) for (const s of L.arbol.mapa.salas) { const q = L.arbol.N[s.id], t = hueca(tipoSala(lugar, s)), db = q ? q.db : 40; if (!(mej[t] <= db)) mej[t] = db; } mej[L.tipo] = 0;
    for (const t in salas) { const db = mej[t] ?? 60; va(salas[t].g.gain, 10 ** (-db / 20), .12); va(salas[t].lp.frequency, lim(18000 * 2 ** (-db / 5), 200, 18000), .12); }
    for (const q of vivos) q.pintar();
  }
  // Una fuente con sitio. o: { x, y, z, lugar, grupo, g, ref (m a los que suena entera), hrtf, seco, estructura (dB como mucho que le quitan las paredes: lo que va por el metal), suelta (sin sitio), oido }
  function fuente(o) {
    const s = { ...o, g: o.g ?? 1, y: o.y ?? 1.1, ref: o.ref ?? 1.2, lugar: o.lugar ?? L.lugar }, ent = G(1), lp = F('lowpass', 18000, .4), nivel = G(0); ent.connect(lp); lp.connect(nivel); const sale = o.sale ? o.sale : o.grupo === 'radio' ? radio : o.grupo === 'hidro' ? hidro : entra[o.grupo || 'efectos'];
    let pan = null, envio = null, tipo = null, primera = true; if (o.suelta) nivel.connect(sale); else { pan = ctx.createPanner(); pan.panningModel = o.hrtf === false ? 'equalpower' : 'HRTF'; pan.distanceModel = 'linear'; pan.rolloffFactor = 0; nivel.connect(pan); pan.connect(sale); envio = G(0); lp.connect(envio); }
    s.entrada = ent; s.sitio = (x, z, y) => { s.x = x; s.z = z; if (y != null) s.y = y; };
    s.pintar = () => {
      const pon = (p, v, t) => { if (primera) { p.value = v; p._m = v; p.setValueAtTime?.(v, ctx.currentTime); } else va(p, v, t); };
      if (o.suelta) { pon(nivel.gain, s.g, .08); primera = false; s.oye = s.g; return; }
      if (s.lugar !== L.lugar) { pon(nivel.gain, 0, .05); pon(envio.gain, 0, .05); s.oye = 0; primera = false; return; }
      const c = espacio.camino(L.arbol, L.lugar, s.x, s.z, L.x, L.z); let db = c.db; if (s.estructura != null && db > s.estructura) { db = s.estructura; c.corte = Math.max(c.corte, 900); c.m = Math.hypot(s.x - L.x, s.z - L.z); }
      const m = Math.hypot(c.m, (s.y - L.y) * .7), d = s.ref / Math.max(s.ref, m), g = s.g * d ** (s.cae ?? 1) * 10 ** (-db / 20); let px = c.x, pz = c.z; const q = Math.hypot(px - L.x, pz - L.z); if (q < .25) { px = L.x + (q > .01 ? (px - L.x) / q : Math.cos(L.rot)) * .25; pz = L.z + (q > .01 ? (pz - L.z) / q : Math.sin(L.rot)) * .25; }
      pon(nivel.gain, g, .06); pon(lp.frequency, Math.min(c.corte, s.corte ?? 18000, 20000 / (1 + m / 45)), .06); pon(pan.positionX, px, .05); pon(pan.positionY, c.misma ? s.y : 1.3, .05); pon(pan.positionZ, pz, .05); s.oye = g; s.db = db;
      const t = L.lugar === 'sub' || c.tipo ? hueca(c.tipo) : 'agua', R = sala(t); if (R && tipo !== t) { if (tipo && salas[tipo]) try { envio.disconnect(); } catch {} envio.connect(R.conv); tipo = t; }
      // lo mojado cae menos con la distancia que lo directo, dentro de su sala
      const lejos = Math.hypot(s.x - L.x, s.z - L.z); pon(envio.gain, R ? s.g * (SALAS[t]?.w ?? .3) * (s.moja ?? 1) * (s.ref / Math.max(s.ref, lejos)) ** .45 * .7 : 0, .08); primera = false;
    };
    s.quita = () => { vivos.delete(s); for (const q of [ent, lp, nivel, pan, envio]) try { q?.disconnect(); } catch {} }; vivos.add(s); s.pintar(); return s;
  }
  let suma = 0, activos = 0; const enciende = (b, cuando, o, d, fin) => { const s = ctx.createBufferSource(); s.buffer = b; activos++; s.onended = () => { activos--; fin?.(); }; if (d) s.start(cuando, o, d); else s.start(cuando, o); return s; };
  // Un golpe: nombre de muestra, y { g, rate, v (variante), en (s de espera), azar (0..1) , …fuente }. Con pan: sin sitio, a un lado.
  function golpe(k, o = {}) {
    const m = muestras.da(k); if (!m?.v || activos > 70) return null; const v = m.v[o.v != null ? o.v % m.v.length : Math.floor(Math.random() * m.v.length)], r = (o.rate ?? 1) * (o.fijo ? 1 : .96 + .08 * Math.random()), cu = ctx.currentTime + (o.en || 0), src = {};
    const suelta = o.x == null, f = fuente({ ...o, suelta }); src.f = f; src.n = enciende(m.b, cu, v[0], v[1], () => f.quita()); src.n.playbackRate.value = r; let a = f.entrada; if (suelta && o.pan) { const p = ctx.createStereoPanner(); p.pan.value = o.pan; p.connect(a); a = p; } if (o.pb) a = F('lowpass', o.pb, .6, a); if (o.pa) a = F('highpass', o.pa, .6, a);
    src.n.connect(a); src.dur = v[1] / r; src.fin = cu + src.dur; src.para = (t = .08) => { f.g = 0; f.pintar(); try { src.n.stop(ctx.currentTime + t * 5); } catch {} }; suma++; return src;
  }
  function trozo(x, sr, o = {}) { const b = ctx.createBuffer(1, x.length, sr); b.copyToChannel(x, 0); const f = fuente({ ...o, suelta: o.x == null }), n = enciende(b, ctx.currentTime + (o.en || 0), 0, 0, () => f.quita()); n.connect(o.por ? o.por(f.entrada) : f.entrada); return { f, n, dur: b.duration, fin: ctx.currentTime + b.duration, para() { f.g = 0; f.pintar(); try { n.stop(ctx.currentTime + .3); } catch {} } }; }
  // Un bucle que se enciende solo cuando su nivel pasa de cero y se apaga del todo al rato
  function bucle(k, o = {}) {
    const q = { nivel: 0, rate: o.rate ?? 1, tau: o.tau ?? .3, o }; let n = null, f = null, ahora = 0, calla = 0;
    q.pintar = (dt) => {
      ahora += (q.nivel - ahora) * (1 - Math.exp(-dt / q.tau)); if (ahora < .0004 && q.nivel === 0) ahora = 0; const m = !n && q.nivel > 0 ? muestras.da(k) : null; if (!m?.bucle && !n) return;
      if (!n && q.nivel > 0) { f = fuente({ ...o, g: 0, suelta: o.x == null }); q.f = f; n = ctx.createBufferSource(); n.buffer = m.b; n.loop = true; [n.loopStart, n.loopEnd] = m.bucle; let a = f.entrada; if (o.pb) q.lp = a = F('lowpass', o.pb, .6, a); if (o.pa) a = F('highpass', o.pa, .6, a); n.connect(a); n.playbackRate.value = q.rate; n.start(ctx.currentTime, m.bucle[0] + (o.desde ?? Math.random()) * (m.bucle[1] - m.bucle[0] - .01)); q.n = n; }
      if (n) { if (q.x != null) f.sitio(q.x, q.z, q.y); if (q.lugar) f.lugar = q.lugar; f.g = ahora * (o.g ?? 1); f.pintar(); va(n.playbackRate, q.rate, .1); calla = ahora === 0 ? calla + dt : 0; if (calla > 1) { try { n.stop(); } catch {} f.quita(); n = f = q.n = q.f = null; calla = 0; } }
    }; return q;
  }
  // agacha(k 0..1, seg, grupos): baja lo demás un rato. El más fuerte manda.
  function aparta(k, seg, grupos = ['ambiente', 'musica']) { bajadas.push({ k, fin: ctx.currentTime + seg, grupos }); }
  const O = { corte: 20000, pecho: 0, g: 1, amb: 1 };
  function pintar(dt) {
    const t = ctx.currentTime; for (let i = bajadas.length; i--;) if (bajadas[i].fin < t) bajadas.splice(i, 1);
    for (const k in GRUPOS) { let g = k === 'ambiente' ? O.amb : 1; for (const b of bajadas) if (b.grupos.includes(k)) g = Math.min(g, 1 - b.k); va(agacha[k].gain, g, g < (agacha[k].gain._m ?? 1) ? .06 : .7); }
    { let g = 1; for (const b of bajadas) if (b.grupos.includes('efectos')) g = Math.min(g, 1 - b.k); va(rebote.gain, g, g < (rebote.gain._m ?? 1) ? .06 : .7); }
    va(agudo.frequency, O.corte, .12); va(pecho.gain, O.pecho, .12); va(oidoG.gain, O.g, .12);
  }
  return { ctx, G, F, va, L, oido: O, fuente, golpe, trozo, bucle, aparta, oyente, pintar, sala, entra, radio, hidro, general, callado, final: curva, get activos() { return activos; }, get fuentes() { return vivos.size; }, get golpes() { return suma; },
    volumen(k, v) { v = lim(Number(v) || 0, 0, 2); if (k === 'todo' || k === 'general') va(general.gain, .9 * v * v, .03); else if (k === 'voces') { va(vol.voces.gain, v, .03); va(radio.gain, v, .03); } else if (vol[k]) va(vol[k].gain, v, .03); else if (k === 'música') va(vol.musica.gain, v, .03); } };
}
