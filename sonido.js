// Submarino: todo el sonido se sintetiza en el navegador (sin archivos ni licencias).
// El miedo va por el oído: zumbido del casco, motor, pulso de sonar, la criatura rascando, alarmas, agua y fuego.
let ctx = null, maestro = null, ruidoBuf = null;
const fijos = {};
let activo = true;
try { activo = localStorage.getItem('submarino-sonido') !== 'no'; } catch {}

function iniciar() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  try {
    ctx = new AudioContext();
    maestro = ctx.createGain(); maestro.gain.value = activo ? 0.9 : 0;
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination); maestro.connect(comp);
    ruidoBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = ruidoBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    montarFijos();
    return true;
  } catch { return false; }
}
['pointerdown', 'keydown'].forEach((ev) => addEventListener(ev, () => iniciar(), { capture: true }));
export function alternarSonido() { activo = !activo; try { localStorage.setItem('submarino-sonido', activo ? 'si' : 'no'); } catch {} if (maestro) maestro.gain.value = activo ? 0.9 : 0; return activo; }
export const sonidoActivo = () => activo;

function ruido(bucle = true) { const s = ctx.createBufferSource(); s.buffer = ruidoBuf; s.loop = bucle; return s; }
function filtro(tipo, f, q = 1) { const b = ctx.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; return b; }
function gan(v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }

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
}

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
export function actualizar(e, yo) {
  if (!ctx || e == null) return;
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
  if (!fijos.resp) { const src = ctx.createBufferSource(); src.buffer = ruidoBuf; src.loop = true; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 1.3; const g = ctx.createGain(); g.gain.value = 0; src.connect(f); f.connect(g); g.connect(maestro); src.start(); fijos.resp = { g, f }; }
  const b = e.buzo && yo.fuera ? e.buzo : null, ritmo = b && b.aire < 30 ? 1.7 : 3.6;
  const fase = (t % ritmo) / ritmo, soplo = fase < 0.4 ? Math.sin((fase / 0.4) * Math.PI) : fase < 0.55 ? 0 : Math.sin(((fase - 0.55) / 0.45) * Math.PI) * 0.7;
  fijos.resp.g.gain.setTargetAtTime(b && b.estado === 'fuera' ? 0.22 * soplo : 0, t, 0.05);
  fijos.resp.f.frequency.setTargetAtTime(fase < 0.4 ? 750 : 480, t, 0.1);
  if (yo.fuera) { fijos.motor.g.gain.setTargetAtTime(pot ? 0.02 : 0, t, 0.3); fijos.agua.gain.setTargetAtTime(0, t, k); fijos.fuego.gain.setTargetAtTime(0, t, k); fijos.casco.gain.setTargetAtTime(0.01, t, 0.5); }
}
