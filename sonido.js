// Submarino: todo el sonido se sintetiza en el navegador (sin archivos ni licencias).
// El miedo va por el oído: zumbido del casco, motor, pulso de sonar, la criatura rascando, alarmas, agua y fuego.
let ctx = null, maestro = null, ruidoBuf = null;
const fijos = {};
let activo = true;
// «tensión» (sesión del 10-12): eco de chapa, goteras, crujidos del casco, pasos, latido, burbujas y el mar sordo desde fuera.
// Con ?tension=0 (o ?miedo=ahora) suena como antes.
const MAS = (() => { try { const q = new URLSearchParams(location.search); return q.get('tension') !== '0' && (q.get('miedo') || 'b').toLowerCase() !== 'ahora'; } catch { return false; } })();
let sordo = null, claro = null, eco = null;   // sordo: todo lo del barco pasa por aquí (se apaga bajo el agua); claro: lo que suena dentro de tu cabeza
try { activo = localStorage.getItem('submarino-sonido') !== 'no'; } catch {}

function iniciar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new AudioContext();
    maestro = ctx.createGain(); maestro.gain.value = activo ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    if (MAS) {
      sordo = filtro('lowpass', 20000, 0.5); maestro.connect(sordo); sordo.connect(comp);
      claro = gan(activo ? 0.9 : 0); claro.connect(comp);
      const cv = ctx.createConvolver(); cv.buffer = impulso(2.4); eco = gan(1); eco.connect(cv); const vuelve = gan(0.55); cv.connect(vuelve); vuelve.connect(maestro);
    } else maestro.connect(comp);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    montarFijos();
    return true;
  } catch { return false; }
}
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => iniciar(), { capture: true }));
export function alternarSonido() { activo = !activo; try { localStorage.setItem('submarino-sonido', activo ? 'si' : 'no'); } catch {} if (maestro) maestro.gain.value = activo ? 0.9 : 0; if (claro) claro.gain.value = activo ? 0.9 : 0; return activo; }
export const sonidoActivo = () => activo;

function ruido(bucle = true) { const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = bucle; return s; }
function filtro(tipo, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b; }
function gan(v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }
// el eco de un tubo de chapa: ruido que se apaga en un par de segundos, más oscuro al final
function impulso(seg) { const n = Math.floor(ctx.sampleRate * seg), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let v = 0; for (let i = 0; i < n; i++) { const k = i / n; v += (Math.random() * 2 - 1 - v) * (0.5 - 0.38 * k); d[i] = v * Math.pow(1 - k, 3) * Math.min(1, i / 300); } }
  return b; }
// salida de un sonido suelto: a un lado u otro, con más o menos eco; dentro = suena en tu cabeza (no se apaga bajo el agua)
function salida(pan = 0, cuantoEco = 0, dentro = false) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(dentro ? claro : maestro); if (cuantoEco && eco) { const g = gan(cuantoEco); p.connect(g); g.connect(eco); } return p; }

// sonidos continuos: su volumen se ajusta en cada fotograma
function montarFijos() {
  // zumbido del casco (siempre, bajito)
  const z = ctx.createOscillator(); z.type = 'sawtooth'; z.frequency.value = 42;
  const zf = filtro('lowpass', 120), zg = gan(0.06); z.connect(zf); zf.connect(zg); zg.connect(maestro); z.start();
  fijos.casco = zg;
  // motor: dos osciladores graves que suben con la potencia
  const m1 = ctx.createOscillator(), m2 = ctx.createOscillator(); m1.type = 'square'; m2.type = 'sawtooth';
  const mf = filtro('lowpass', 300), mg = gan(0); m1.connect(mf); m2.connect(mf); mf.connect(mg); mg.connect(maestro); m1.start(); m2.start();
  fijos.motor = { g: mg, m1, m2 };
  // bomba de achique: golpeteo
  const b = ctx.createOscillator(); b.type = 'square'; b.frequency.value = 55;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 3; const lg = gan(0.5); lfo.connect(lg);
  const bg = gan(0), bmod = gan(0.5); lg.connect(bmod.gain); b.connect(bmod); bmod.connect(filtro('lowpass', 400)).connect(bg); bg.connect(maestro); b.start(); lfo.start();
  fijos.bomba = bg;
  // agua entrando: siseo
  const a = ruido(); const af = filtro('bandpass', 2500, 0.7), ag = gan(0); a.connect(af); af.connect(ag); ag.connect(maestro); a.start();
  fijos.agua = ag;
  // fuego: chisporroteo
  const f = ruido(); const ff = filtro('lowpass', 900), fg = gan(0); f.connect(ff); ff.connect(fg); fg.connect(maestro); f.start();
  fijos.fuego = fg;
  // la criatura: rascado grave por fuera, con paneo
  const c = ruido(); const cf = filtro('bandpass', 300, 4), cg = gan(0), cp = ctx.createStereoPanner(); c.connect(cf); cf.connect(cg); cg.connect(cp); cp.connect(maestro); c.start();
  fijos.bicho = { g: cg, f: cf, p: cp };
  if (!MAS) return;
  // la presión: un fondo grave que crece con la profundidad
  const pr = ruido(), prf = filtro('lowpass', 110, 0.8), prg = gan(0); pr.connect(prf); prf.connect(prg); prg.connect(maestro); pr.start();
  const po = ctx.createOscillator(); po.type = 'sine'; po.frequency.value = 49; const pog = gan(0); po.connect(pog); pog.connect(maestro); po.start();
  fijos.presion = { r: prg, o: pog };
  // el cuerpo del agua que entra (por debajo del siseo) y el rugido del fuego (por debajo del chisporroteo)
  const ch = ruido(), chf = filtro('lowpass', 520, 0.6), chg = gan(0); ch.connect(chf); chf.connect(chg); chg.connect(maestro); ch.start(); fijos.chorro = chg;
  const ru = ruido(), ruf = filtro('lowpass', 230, 0.7), rug = gan(0); ru.connect(ruf); ruf.connect(rug); rug.connect(maestro); ru.start(); fijos.rugido = rug;
}

// ---- sonidos sueltos de la tensión
const azar = (a, b) => a + Math.random() * (b - a);
function gota(vol, pan, cubo) {   // una gota: en el suelo, un «plic» agudo; en un cubo, un «ploc» más gordo
  const t = ctx.currentTime, o = ctx.createOscillator(), g = gan(0), f = cubo ? azar(620, 900) : azar(1500, 2500);
  o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * (cubo ? 1.5 : 0.6), t + 0.06);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + (cubo ? 0.16 : 0.09));
  o.connect(g); g.connect(salida(pan, 0.9)); o.start(t); o.stop(t + 0.25);
}
function crujido(vol, pan) {   // el casco se queja: un gemido de chapa que tiembla y baja
  const t = ctx.currentTime, dur = azar(1.3, 3.4), f0 = azar(52, 105), sube = Math.random() < 0.4;
  const bp = filtro('bandpass', azar(260, 620), 7), g = gan(0), tr = gan(0.55), lfo = ctx.createOscillator(), lg = gan(0.45);
  bp.frequency.exponentialRampToValueAtTime(bp.frequency.value * (sube ? 1.5 : 0.62), t + dur);
  for (const k of [1, 1.493, 2.02]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0 * k, t); o.frequency.exponentialRampToValueAtTime(f0 * k * (sube ? 1.22 : 0.8), t + dur); o.connect(bp); o.start(t); o.stop(t + dur + 0.1); }
  lfo.type = 'sawtooth'; lfo.frequency.setValueAtTime(azar(17, 30), t); lfo.frequency.exponentialRampToValueAtTime(azar(4, 8), t + dur); lfo.connect(lg); lg.connect(tr.gain); lfo.start(t); lfo.stop(t + dur + 0.1);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.linearRampToValueAtTime(vol * 0.7, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  bp.connect(tr); tr.connect(g); g.connect(salida(pan, 1.1));
}
function tonk(vol, pan) {   // un golpe seco en una tubería, lejos
  const t = ctx.currentTime, f = azar(170, 420), s = salida(pan, 1.3);
  [[1, 1], [2.76, 0.5], [5.4, 0.25]].forEach(([k, v]) => { const o = ctx.createOscillator(), g = gan(0); o.frequency.value = f * k; g.gain.setValueAtTime(vol * v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7 / k + 0.1); o.connect(g); g.connect(s); o.start(t); o.stop(t + 1); });
}
function gemido(vol, pan) {   // algo muy grande, muy lejos, en el agua
  const t = ctx.currentTime, dur = azar(3.5, 6), f = azar(95, 150), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = gan(0), vib = ctx.createOscillator(), vg = gan(3);
  o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 1.25, t + dur * 0.35); o.frequency.exponentialRampToValueAtTime(f * 0.62, t + dur);
  o2.frequency.setValueAtTime(f * 1.5, t); o2.frequency.exponentialRampToValueAtTime(f * 0.93, t + dur);
  vib.frequency.value = 4.5; vib.connect(vg); vg.connect(o.frequency); const g2 = gan(0.3); o2.connect(g2); g2.connect(g); o.connect(g);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(salida(pan, 1.6)); for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + 0.1); }
}
function pisada(tipo, vol) {   // chapa, agua (chapoteo) o arena (fuera)
  const t = ctx.currentTime, s = ruido(false), g = gan(0), agua = tipo === 'agua', arena = tipo === 'arena';
  const f = agua ? filtro('bandpass', azar(900, 1600), 0.8) : filtro('lowpass', arena ? 190 : azar(380, 560), 0.9), dur = agua ? 0.22 : arena ? 0.16 : 0.08;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (agua ? 0.03 : 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(salida(azar(-0.15, 0.15), arena ? 0 : 0.5, arena)); s.start(t, Math.random()); s.stop(t + dur + 0.02);
  if (!agua && !arena) { const o = ctx.createOscillator(), og = gan(0); o.frequency.value = azar(120, 170); og.gain.setValueAtTime(vol * 0.5, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(og); og.connect(salida(0, 0.6)); o.start(t); o.stop(t + 0.15); }
}
function latido(vol) {   // el tuyo: dos golpes sordos
  const t = ctx.currentTime;
  for (const [cu, v] of [[0, 1], [0.21, 0.7]]) { const o = ctx.createOscillator(), g = gan(0); o.frequency.setValueAtTime(62, t + cu); o.frequency.exponentialRampToValueAtTime(36, t + cu + 0.13); g.gain.setValueAtTime(0, t + cu); g.gain.linearRampToValueAtTime(vol * v, t + cu + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + cu + 0.2); o.connect(g); g.connect(claro); o.start(t + cu); o.stop(t + cu + 0.25); }
}
function burbujas(n, vol) {   // el aire que sueltas con la escafandra
  const t = ctx.currentTime;
  for (let i = 0; i < n; i++) { const cu = i * azar(0.05, 0.11), f = azar(380, 950), o = ctx.createOscillator(), g = gan(0); o.frequency.setValueAtTime(f, t + cu); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + cu + 0.07); g.gain.setValueAtTime(0, t + cu); g.gain.linearRampToValueAtTime(vol * azar(0.4, 1), t + cu + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + cu + 0.08); o.connect(g); g.connect(salida(azar(-0.5, 0.5), 0, true)); o.start(t + cu); o.stop(t + cu + 0.1); }
}
function chasquido(vol, pan) {   // la leña que no hay: el fuego revienta algo
  const t = ctx.currentTime, s = ruido(false), f = filtro('highpass', azar(1800, 4200)), g = gan(vol); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035); s.connect(f); f.connect(g); g.connect(salida(pan, 0.4)); s.start(t, Math.random()); s.stop(t + 0.05);
}
// a qué lado queda un punto del barco para quien escucha, y cuánto se oye (0..1) según lo lejos que esté
const oyente = { x: 0, z: 0, rot: 0, suelo: 0, fuera: true };
function desde(x, z, alcance) { const dx = x - oyente.x, dz = z - oyente.z, d = Math.hypot(dx, dz) || 0.001; return { k: Math.max(0, 1 - d / alcance) ** 2, pan: (dx * -Math.sin(oyente.rot) + dz * Math.cos(oyente.rot)) / Math.max(d, 1.2) }; }
// ambiente.js avisa de cada gota que llega abajo
if (MAS) globalThis.__gota = (x, y, z, cubo) => { if (!ctx || ctx.state !== 'running' || oyente.fuera) return; const { k, pan } = desde(x, z, 7.5), mismo = Math.abs(y - oyente.suelo) < 1.2 ? 1 : 0.3; if (k * mismo > 0.01) gota(0.3 * k * mismo, pan, cubo); };
const reloj = { crujido: 0, tonk: 0, gemido: 0, latido: 0, paso: 0, px: null, pz: 0, fase: 0 };

function tono({ f = 440, f2 = null, tipo = 'sine', dur = 0.2, vol = 0.3, cuando = 0, pan = 0 }) {
  if (!iniciar()) return;
  const t = ctx.currentTime + cuando, o = ctx.createOscillator(), g = gan(0), p = ctx.createStereoPanner();
  o.type = tipo; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  p.pan.value = pan; o.connect(g); g.connect(p); p.connect(maestro); o.start(t); o.stop(t + dur + 0.05);
}
function golpeRuido(dur, f, vol) {
  if (!iniciar()) return;
  const t = ctx.currentTime, s = ruido(false), fl = filtro('lowpass', f), g = gan(vol);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(fl); fl.connect(g); g.connect(maestro); s.start(t); s.stop(t + dur);
}

export const efecto = {
  pulso() { tono({ f: 1250, dur: 1.4, vol: 0.35 }); tono({ f: 1250, dur: 1.2, vol: 0.1, cuando: 0.45 }); tono({ f: 1250, dur: 1, vol: 0.04, cuando: 0.9 }); },
  golpe() { golpeRuido(1.2, 200, 1); tono({ f: 70, f2: 30, tipo: 'sine', dur: 0.8, vol: 0.8 }); },
  garrazo() { golpeRuido(0.6, 600, 0.7); tono({ f: 140, f2: 60, tipo: 'sawtooth', dur: 0.6, vol: 0.4 }); },
  clank() { tono({ f: 520, tipo: 'square', dur: 0.15, vol: 0.15 }); tono({ f: 780, tipo: 'square', dur: 0.12, vol: 0.1, cuando: 0.06 }); },
  bien() { [523, 659, 784].forEach((f, i) => tono({ f, tipo: 'triangle', dur: 0.25, vol: 0.2, cuando: i * 0.1 })); },
  alarma() { for (let i = 0; i < 3; i++) tono({ f: 880, f2: 600, tipo: 'square', dur: 0.35, vol: 0.12, cuando: i * 0.45 }); },
  boton() { tono({ f: 300, tipo: 'square', dur: 0.05, vol: 0.08 }); },
  apagar() { tono({ f: 400, f2: 40, tipo: 'sawtooth', dur: 1.2, vol: 0.25 }); },
  ganar() { [392, 523, 659, 784, 1046].forEach((f, i) => tono({ f, tipo: 'triangle', dur: 0.4, vol: 0.25, cuando: i * 0.15 })); },
  // tanda 1
  chispa() { golpeRuido(0.25, 4000, 0.5); tono({ f: 1800, f2: 300, tipo: 'square', dur: 0.2, vol: 0.12 }); },
  disparo() { golpeRuido(0.5, 300, 0.9); tono({ f: 90, f2: 40, tipo: 'sine', dur: 0.5, vol: 0.6 }); },
  bengala() { golpeRuido(1.6, 2500, 0.4); tono({ f: 300, f2: 1200, tipo: 'sawtooth', dur: 0.8, vol: 0.12 }); },
  estruendo() { golpeRuido(2.5, 250, 1); tono({ f: 55, f2: 25, tipo: 'sawtooth', dur: 2, vol: 0.8 }); for (let i = 0; i < 4; i++) tono({ f: 400 + i * 90, tipo: 'square', dur: 0.12, vol: 0.12, cuando: 0.2 + i * 0.15 }); },
  carraca() { tono({ f: 260, tipo: 'square', dur: 0.04, vol: 0.12 }); tono({ f: 180, tipo: 'square', dur: 0.04, vol: 0.1, cuando: 0.12 }); },
  perder() { tono({ f: 200, f2: 40, tipo: 'sawtooth', dur: 3, vol: 0.5 }); golpeRuido(3, 400, 0.8); },
};

// se llama en cada fotograma con el estado
export function actualizar(e, yo, extra = {}) {
  if (!ctx || e == null) return;
  if (MAS) tension(e, yo, extra);
  const t = ctx.currentTime, k = 0.15;
  const apagado = e.apagado;
  const pot = apagado || e.fusibles?.motor === 0 ? 0 : Math.min(Math.abs(e.mando.motor), e.energia.motor);
  fijos.motor.g.gain.setTargetAtTime(pot ? 0.05 + pot * 0.05 : 0, t, 0.3);
  fijos.motor.m1.frequency.setTargetAtTime(38 + pot * 14, t, 0.4); fijos.motor.m2.frequency.setTargetAtTime(57 + pot * 21, t, 0.4);
  fijos.bomba.gain.setTargetAtTime(e.bomba && !apagado && (e.fusibles?.bomba ?? 1) ? 0.12 : 0, t, k);
  const enMiSala = (a) => Math.max(0, 1 - Math.abs(a.x - yo.x) / 9);
  fijos.agua.gain.setTargetAtTime(e.averias.filter((a) => a.tipo === 'agua').reduce((s, a) => s + enMiSala(a) * 0.12, 0), t, k);
  fijos.fuego.gain.setTargetAtTime(e.averias.filter((a) => a.tipo === 'fuego').reduce((s, a) => s + enMiSala(a) * 0.25 * (0.6 + Math.random() * 0.8), 0), t, 0.05);
  // la criatura: cuanto más cerca, más fuerte y más grave; se oye por el lado en que está
  const d = Math.hypot(e.bicho.x - e.sub.x, e.bicho.y - e.sub.y);
  const v = d > 60 ? 0 : (1 - d / 60) ** 2 * 0.9 * (0.5 + 0.5 * Math.abs(Math.sin(t * 2.3) * Math.sin(t * 0.9)));
  fijos.bicho.g.gain.setTargetAtTime(v, t, 0.1);
  fijos.bicho.f.frequency.setTargetAtTime(180 + d * 6, t, 0.3);
  fijos.bicho.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, (e.bicho.x - e.sub.x) / 20)), t, 0.3);
  fijos.casco.gain.setTargetAtTime(apagado ? 0.02 : 0.06, t, 0.5);
  // fuera, con la escafandra: se oye la respiración (más rápida con poco aire) y el barco apagado, lejos
  if (!fijos.resp) { const src = ctx.createBufferSource(); src.buffer = ruidoBuf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 1.3; const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(claro || maestro); src.start(); fijos.resp = { g, f }; }
  const b = e.buzo && yo.fuera ? e.buzo : null, ritmo = b && b.aire < 30 ? 1.7 : 3.6;
  const fase = (t % ritmo) / ritmo, soplo = fase < 0.4 ? Math.sin((fase / 0.4) * Math.PI) : fase < 0.55 ? 0 : Math.sin(((fase - 0.55) / 0.45) * Math.PI) * 0.7;
  fijos.resp.g.gain.setTargetAtTime(b && b.estado === 'fuera' ? 0.22 * soplo : 0, t, 0.05);
  fijos.resp.f.frequency.setTargetAtTime(fase < 0.4 ? 750 : 480, t, 0.1);
  if (yo.fuera) { fijos.motor.g.gain.setTargetAtTime(pot ? 0.02 : 0, t, 0.3); fijos.agua.gain.setTargetAtTime(0, t, k); fijos.fuego.gain.setTargetAtTime(0, t, k); fijos.casco.gain.setTargetAtTime(0.01, t, 0.5); }
}

// lo que añade la tensión, en cada fotograma. extra: { suelo: altura del suelo que pisas, mojado: andas por agua, sumergido: la cabeza bajo el agua }
function tension(e, yo, extra) {
  const t = ctx.currentTime, fuera = !!yo.fuera, peri = !!yo.peri, apagado = !!e.apagado;
  Object.assign(oyente, { x: yo.x, z: yo.z || 0, rot: yo.rot || 0, suelo: extra.suelo ?? 0, fuera });
  // bajo el agua (de buzo, o con la cabeza dentro de la inundación) todo lo del barco suena sordo
  sordo.frequency.setTargetAtTime(fuera ? 650 : extra.sumergido ? 420 : 20000, t, 0.25);
  // la presión crece con la profundidad
  const hondo = Math.max(0, Math.min(1, (e.sub?.y ?? 0) / 320));
  const calla = apagado ? 0.5 : 1; fijos.presion.r.gain.setTargetAtTime((0.02 + hondo * 0.1) * calla, t, 1); fijos.presion.o.gain.setTargetAtTime((0.006 + hondo * 0.03) * calla, t, 1);
  // agua y fuego con cuerpo
  const cerca = (a) => Math.max(0, 1 - Math.abs(a.x - yo.x) / 9);
  let ag = 0, fu = 0, fuX = 0; for (const a of e.averias) { if (a.tipo === 'agua') ag += cerca(a); if (a.tipo === 'fuego') { fu += cerca(a); fuX = a.x; } }
  fijos.chorro.gain.setTargetAtTime(fuera ? 0 : Math.min(1.5, ag) * 0.16, t, 0.2); fijos.rugido.gain.setTargetAtTime(fuera ? 0 : Math.min(1.5, fu) * 0.3, t, 0.2);
  if (fu > 0.05 && !fuera && Math.random() < 0.1 * Math.min(1.5, fu)) chasquido(azar(0.05, 0.22) * Math.min(1, fu), desde(fuX, 0, 12).pan);
  // el casco: cruje más cuanto más hondo y con la luz cortada (sin el zumbido, se oye todo)
  if (!reloj.crujido) { reloj.crujido = t + azar(6, 14); reloj.tonk = t + azar(10, 25); reloj.gemido = t + azar(15, 40); }
  if (t > reloj.crujido) { reloj.crujido = t + azar(14, 34) * (apagado ? 0.45 : 1) * (1 - 0.45 * hondo); crujido(azar(0.1, 0.22) * (0.6 + 0.6 * hondo) * (apagado ? 1.3 : 1), azar(-0.9, 0.9)); }
  if (t > reloj.tonk) { reloj.tonk = t + azar(18, 50) * (apagado ? 0.5 : 1); tonk(azar(0.03, 0.09), azar(-1, 1)); if (Math.random() < 0.35) setTimeout(() => ctx && tonk(azar(0.02, 0.05), azar(-1, 1)), azar(180, 420)); }
  // fuera o por el periscopio: de vez en cuando, algo enorme y lejano
  if (t > reloj.gemido) { reloj.gemido = t + azar(35, 80); if (fuera || peri) gemido(azar(0.1, 0.2), azar(-0.8, 0.8)); }
  // pasos: uno cada 0,62 m andados
  const px = fuera ? yo.fx : yo.x, pz = fuera ? yo.fz : (yo.z || 0);
  if (yo.sube && !fuera) { const pel = Math.floor((yo.sube.t || 0) / 0.5); if (pel !== reloj.pel) { reloj.pel = pel; pisada('chapa', 0.13); } } else reloj.pel = -1;   // un golpe de bota por peldaño
  if (reloj.px != null && reloj.fuera === fuera && !yo.sube && !peri) { const d = Math.hypot(px - reloj.px, pz - reloj.pz); if (d < 1.5) { reloj.paso += d; if (reloj.paso > 0.62) { reloj.paso = 0; pisada(fuera ? 'arena' : extra.mojado ? 'agua' : 'chapa', fuera ? 0.16 : extra.mojado ? 0.13 : 0.11); } } }
  reloj.px = px; reloj.pz = pz; reloj.fuera = fuera;
  // el corazón: con la criatura encima, o fuera con poco aire
  const d = Math.hypot(e.bicho.x - e.sub.x, e.bicho.y - e.sub.y), b = fuera && e.buzo ? e.buzo : null;
  const susto = Math.max(d < 38 ? 1 - d / 38 : 0, b && b.aire < 35 ? (1 - b.aire / 35) * 0.9 : 0);
  if (susto > 0.08 && t > reloj.latido) { reloj.latido = t + 1.15 - 0.6 * susto; latido(0.16 + 0.4 * susto); }
  // las burbujas, cada vez que sueltas el aire
  if (b && b.estado === 'fuera') { const ritmo = b.aire < 30 ? 1.7 : 3.6, fase = (t % ritmo) / ritmo; if (fase >= 0.55 && reloj.fase < 0.55) { burbujas(5 + Math.floor(Math.random() * 4), 0.07); globalThis.__burbujas?.(); } reloj.fase = fase; }
}
