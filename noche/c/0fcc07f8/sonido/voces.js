// Las voces de los demás: en su sitio, por radio en los pecios, su nivel para bocas y lamparitas, y lo que el Eco aprende de ellas.
// Nada se guarda en disco ni sale de este navegador: los trozos viven en el hilo de voces y se borran al acabar.
import { atiende } from './obrero.js';
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), GRABA = `registerProcessor('sub2-graba',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}process(e){const x=e[0][0];if(x){for(let i=0;i<x.length;i++){this.b[this.n++]=x[i];if(this.n===2048){this.port.postMessage(this.b);this.b=new Float32Array(2048);this.n=0}}}return true}})`;
export function crearVoces() {
  const P = new Map(), espera = new Map(), pend = new Set(), diario = []; let X = null, ctx = null, obrero = null, worklet = null, nn = 0, juntas = 0, mio = null, E = null, yo = null; const guardados = new Map();
  const manda = (m, tr) => { if (obrero) obrero.postMessage(m, tr || []); else atiende(m, llega); }, llega = (r) => { const f = espera.get(r.n); espera.delete(r.n); f?.(r); };
  const pide = (m) => { const p = new Promise((si) => { m.n = ++nn; espera.set(m.n, si); manda(m); setTimeout(() => { if (espera.delete(m.n)) si({ x: null }); }, 4000); }); pend.add(p); p.finally(() => pend.delete(p)); return p; };
  async function montar(mesa, { hilo = true } = {}) {
    X = mesa; ctx = X.ctx; if (hilo && typeof Worker !== 'undefined') try { obrero = new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' }); obrero.onmessage = (ev) => llega(ev.data); obrero.onerror = (err) => { console.warn('[sonido] sin hilo de voces, va en el principal', err.message || ''); obrero = null; }; } catch { obrero = null; }
    try { const u = URL.createObjectURL(new Blob([GRABA], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(u); URL.revokeObjectURL(u); worklet = true; } catch (err) { console.warn('[sonido] el Eco no podrá aprender voces (sin AudioWorklet)', err?.message || err); }
    for (const [id, s] of guardados) id === 'yo' ? micro(s) : entraFlujo(id, s); guardados.clear();
  }
  function graba(nodo, id) { if (!worklet) return null; const w = new AudioWorkletNode(ctx, 'sub2-graba', { numberOfOutputs: 0 }); w.port.onmessage = (ev) => { if (P.get(id)?.muda) return; manda({ t: 'mete', id, sr: ctx.sampleRate, b: ev.data }, [ev.data.buffer]); }; nodo.connect(w); return w; }
  const saturada = () => { const w = ctx.createWaveShaper(), c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * 5) * .5; } w.curve = c; return w; };
  // la radio del casco: estrecha, saturada y con un pelo de soplido
  function radio(sale) { const a = X.F('highpass', 420, .8), b = X.F('peaking', 1500, 1), s = saturada(), c = X.F('lowpass', 2700, .9, sale); b.gain.value = 7; a.connect(b); b.connect(s); s.connect(c); return a; }
  // el mismo compresor para la voz de verdad y para la imitada: si no, el nivel delata al Eco
  function aprieta(sale) { const q = ctx.createDynamicsCompressor(); q.threshold.value = -26; q.ratio.value = 3.5; q.attack.value = .005; q.release.value = .15; if (sale) q.connect(sale); return q; }
  function entraNodo(id, nodo, extra = {}) {   // el flujo ya convertido en nodo (también para las pruebas)
    sale(id); const p = { id, ...extra, nodo, nivel: 0, v: 0, habla: 0, calla: 9, muda: false, lejos: 0 }; p.an = ctx.createAnalyser(); p.an.fftSize = 1024; p.dat = new Float32Array(1024); nodo.connect(p.an); p.graba = graba(nodo, id);
    p.limpia = X.G(1); p.porRadio = X.G(0); const comp = aprieta(); nodo.connect(comp); comp.connect(p.limpia);
    p.f = X.fuente({ x: 0, z: 0, y: 1.6, lugar: '', grupo: 'voces', g: 1, ref: 1.8, cae: .9 }); p.fr = X.fuente({ x: 0, z: 0, y: 1.6, lugar: '', grupo: 'radio', g: 1, ref: 2.5, cae: .7, estructura: 14, moja: 0 }); p.limpia.connect(p.f.entrada); comp.connect(p.porRadio); p.porRadio.connect(radio(p.fr.entrada)); p.inter = X.G(0); const q = radio(p.inter); comp.connect(q); P.set(id, p); return p;
  }
  function entraFlujo(id, stream) {
    if (!stream) return sale(id); if (!ctx) { guardados.set(id, stream); return; } if (!stream.getAudioTracks?.().length) return;
    const a = document.createElement('audio'); a.muted = true; a.autoplay = true; a.srcObject = stream; a.play?.().catch(() => {});   // Chrome no da audio de WebRTC a WebAudio sin esto
    entraNodo(id, ctx.createMediaStreamSource(stream), { audio: a });
  }
  function sale(id) { guardados.delete(id); const p = P.get(id); if (!p) return; P.delete(id); try { p.nodo.disconnect(); p.graba?.disconnect(); p.f.quita(); p.fr.quita(); p.inter.disconnect(); p.fi?.quita(); } catch {} if (p.audio) p.audio.srcObject = null; manda({ t: E?.noche && E.jugadores?.[id] ? 'suelta' : 'olvida', id }); }   // en la noche se entra y se sale: su sitio, y sus frases, le esperan
  // Tu micro: no suena; sirve para la boca y para que el Eco tenga algo tuyo que decirte cuando te coge
  function micro(stream) { if (!stream) return; if (!ctx) { guardados.set('yo', stream); return; } try { mio?.nodo.disconnect(); } catch {} const nodo = ctx.createMediaStreamSource(stream); microNodo(nodo); }
  function microNodo(nodo) { mio = { nodo }; mio.g = graba(nodo, 'yo'); }
  const casco = (lugar) => lugar && lugar !== 'sub';
  function pitido(p, sube) { const o = ctx.createOscillator(), g = X.G(0), t = ctx.currentTime; o.frequency.value = sube ? 1480 : 1110; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(sube ? .11 : .06, t + .008); g.gain.setValueAtTime(sube ? .11 : .06, t + .075); g.gain.linearRampToValueAtTime(0, t + .1); o.connect(g); g.connect(p.f.entrada); g.connect(p.fr.entrada); if (p.fi) g.connect(p.fi.entrada); o.onended = () => g.disconnect(); o.start(t); o.stop(t + .12); p.pitos = (p.pitos || 0) + 1; }
  function pintar(e, y, dt) {
    if (!ctx) return; E = e; yo = y; const t = ctx.currentTime, mejor = e.mejoras?.includes('radio');
    // cinco hablando a la vez suman 7 dB: a partir de dos bajan todas un poco, y al que tienes más cerca se le baja menos
    { let n = 0; for (const p of P.values()) n += p.nivel > .07 ? 1 : 0; juntas += (n - juntas) * (1 - Math.exp(-dt / (n > juntas ? .08 : .6))); } const baja = juntas > 2 ? Math.sqrt(2 / juntas) : 1;
    for (const [id, p] of P) {
      p.an.getFloatTimeDomainData(p.dat); let s = 0; for (const v of p.dat) s += v * v; const n = lim((Math.sqrt(s / p.dat.length) - .012) / .16, 0, 1); p.nivel = n > p.nivel ? n : p.nivel + (n - p.nivel) * (1 - Math.exp(-dt / .11));
      const j = e.jugadores?.[id]; if (!j) { p.f.lugar = p.fr.lugar = ''; p.f.pintar(); p.fr.pintar(); X.va(p.inter.gain, 0); continue; }
      const mudo = j.estado === 'perdido', tapado = j.estado === 'capullo', yoC = casco(y.lugar), elC = casco(j.lugar), mismo = j.lugar === y.lugar; p.muda = mudo;
      // perdido: a los vivos no les llega su voz (para eso tiene las tuberías). Entre perdidos sí se oyen.
      const oye = !mudo || y.estado === 'perdido'; for (const f of [p.f, p.fr]) { f.sitio(j.x, j.z, j.estado === 'capullo' ? 1 : j.postura === 'agachado' || j.postura === 'gatas' ? .9 : 1.6); f.lugar = oye && mismo ? j.lugar : ''; f.corte = tapado ? 750 : 18000; }
      const dm = mismo ? Math.hypot(j.x - y.x, j.z - y.z) : 99, k = baja + (1 - baja) * lim(1.6 - dm * .5, 0, .7); X.va(p.limpia.gain, (elC ? .18 : 1) * k, .05); X.va(p.porRadio.gain, elC && mismo && !tapado ? .85 * k : 0, .05); p.f.pintar(); p.fr.pintar();
      // de un lugar a otro: por el interfono del barco más cercano, o dentro de tu casco
      const cruza = oye && !mismo && !mudo && (yoC || elC); if (cruza && !yoC) { const c = cerca(y); if (c) { p.fi ??= X.fuente({ x: c.x, z: c.z, y: c.y, lugar: 'sub', grupo: 'voces', ref: 1, hrtf: false }); p.fi.sitio(c.x, c.z, c.y); p.fi.lugar = 'sub'; if (p.va !== 'i') { try { p.inter.disconnect(); } catch {} p.inter.connect(p.fi.entrada); p.va = 'i'; } p.fi.pintar(); } } else if (cruza && p.va !== 'c') { try { p.inter.disconnect(); } catch {} p.inter.connect(X.radio); p.va = 'c'; }
      X.va(p.inter.gain, cruza ? (yoC ? .22 : .7) * baja : 0, .1);
      // con la mejora «radio», cada frase de verdad empieza con un pitido (y acaba con otro más bajo). La imitación, no.
      if (p.nivel > .07) { if (p.calla > .55 && mejor && oye) pitido(p, true); p.calla = 0; p.dice = true; } else { p.calla += dt; if (p.dice && p.calla > .5) { p.dice = false; if (mejor && oye) pitido(p, false); } }
    }
  }
  function cerca(y) { const l = X.espacioMapas?.sub?.cosas?.filter((c) => c.tipo === 'interfono') || []; let m = null, d = 1e9; for (const c of l) { const q = Math.hypot(c.x - y.x, c.z - y.z); if (q < d) { d = q; m = c; } } return m && { x: m.x, z: m.z, y: m.y ?? 1.5 }; }
  const guardadas = new Map();   // la frase que se repite idéntica en el cine
  function vaciar() { manda({ t: 'vacia' }); guardadas.clear(); }
  // El Eco habla. s: el suceso «imita»; op: { cerca: true } = pegado a tu oído (cuando te coge)
  async function imita(s, e, y, op = {}) {
    const de = s.de, propia = de === y.i, k = ((Math.imul((s.n | 0) + 1, 2654435761) ^ (e.sem | 0)) >>> 0) / 4294967296; manda({ t: 'calla', seg: 4 }); X.aparta(.55, 2.6, ['ambiente']);
    const sitio = op.cerca ? { x: y.x + Math.cos(y.rot + 1.9) * .3, z: y.z + Math.sin(y.rot + 1.9) * .3, y: 1.5, ref: 1 } : { x: s.x, z: s.z, y: 1.75, ref: 1.8, cae: .9 }, por = casco(s.lugar) && !op.cerca, lugar = op.cerca ? y.lugar : s.lugar;
    const base = { ...sitio, lugar, grupo: por ? 'radio' : 'voces', ...(por ? { ref: 2.5, cae: .7, estructura: 14, moja: 0 } : {}) };
    if (propia && !op.cerca) { X.golpe('boca', { ...sitio, lugar, g: .35 }); X.golpe('eco_respira', { ...sitio, lugar, g: .25, v: 1, pb: 500 }); diario.push({ n: s.n, de, que: 'boca' }); return 'boca'; }   // a ti, tu propia voz no te engaña: solo oyes tensarse la membrana
    const r = await pide({ t: 'imita', id: propia ? 'yo' : de, k, modo: op.modo, tal: op.tal, album: op.album, hace: s.cuando != null ? Math.max(0, e.t - s.cuando) : undefined });
    if (r.x) { X.golpe('boca', { ...sitio, lugar, g: .10, en: 0 }); const q = X.trozo(r.x, r.sr, { ...base, en: .09, g: op.cerca ? .45 : 1, por: (d) => { if (!por) return aprieta(d); const g = X.G(.85, radio(d)); return aprieta(g); } }); if (op.cerca) q.f.moja = .2; X.golpe('boca', { ...sitio, lugar, g: .16, en: .05 + r.x.length / r.sr }); diario.push({ n: s.n, de, que: r.modo, dur: q.dur }); return r.modo; }
    // sin trozos (sin micro): silbido, tarareo del vals, golpes, el timbre o una voz que casi dice algo
    const o = { ...base, g: .7 }, l = ['casi_voz', 'silbido', 'golpes', 'tarareo', 'timbre'].filter((q) => q !== 'timbre' || s.lugar === 'sub'), q = op.cerca ? 'casi_voz' : l[Math.floor(k * 977) % l.length], v = Math.floor(k * 7919);
    if (q === 'golpes') for (let i = 0; i < 3; i++) X.golpe('tuberia', { ...base, estructura: 9, g: .5, v, en: .42 * i + (i === 2 ? .16 : 0), rate: .97 }); else X.golpe(q, { ...o, v, g: { timbre: .4, silbido: .38, tarareo: .5 }[q] || .95, rate: q === 'timbre' ? .965 : .98 }); X.golpe('boca', { ...sitio, lugar, g: .14, en: .05 }); diario.push({ n: s.n, de, que: q }); return q;
  }
  // Una frase guardada, en un sitio y sin él delante: el reclamo, las paredes. o: { de, n, album, tal, modo, sitio, grupo, g, altavoz, pb, falta }
  async function frase(o) {
    if (!ctx) return null; const k = ((Math.imul((o.n | 0) + 1, 2654435761) ^ (E?.sem | 0)) >>> 0) / 4294967296, r = await pide({ t: 'imita', id: o.de === yo?.i ? 'yo' : o.de, k, modo: o.modo, tal: o.tal, album: o.album, hace: o.hace }), base = { ...o.sitio, grupo: o.grupo, g: o.g };
    diario.push({ n: o.n, de: o.de, que: r.x ? 'frase' : o.falta }); if (r.x) return X.trozo(r.x, r.sr, { ...base, por: (d) => { let q = o.pb ? X.F('lowpass', o.pb, .7, d) : d; if (o.altavoz) q = radio(q); return aprieta(q); } }); return o.falta ? X.golpe(o.falta, { ...base, g: o.g * .75, v: Math.floor(k * 7919), pb: o.altavoz ? 2900 : o.pb, pa: o.altavoz ? 420 : 0 }) : null;
  }
  // Una frase suelta para el cine. o: { de: número o 'yo', n, tal (sin deformar), radio, sale (nodo), g, en, falta (muestra si no hay trozos) }
  const dichas = new Set();
  async function dice(o) {
    if (!ctx) return; const id = o.de === yo?.i ? 'yo' : o.de, k = ((Math.imul(o.n + 1, 2654435761) ^ (E?.sem | 0)) >>> 0) / 4294967296, clave = `${id}/${o.n}`; const t0 = ctx.currentTime, r = o.tal && guardadas.has(clave) ? guardadas.get(clave) : await pide({ t: 'imita', id, k, modo: o.modo, tal: o.tal, album: o.album }); if (r.x) { guardadas.set(clave, r); if (guardadas.size > 6) guardadas.delete(guardadas.keys().next().value); }
    const en = Math.max(0, (o.en || 0) - (ctx.currentTime - t0)); const q = r.x ? X.trozo(r.x, r.sr, { sale: o.sale, g: o.g * (o.tal ? 1.3 : 1), en, por: o.radio ? (d) => radio(d) : null }) : o.falta ? X.golpe(o.falta, { sale: o.sale, g: o.g * .8, en, v: o.n, fijo: true, pb: o.radio ? 2600 : 0 }) : null; if (q) { dichas.add(q); if (dichas.size > 12) dichas.delete(dichas.values().next().value); } return q;
  }
  function calla() { for (const q of dichas) q.para(.01); dichas.clear(); }
  return { dice, frase, calla, gente: () => (E?.jugadores || []).map((_, i) => i), montar, entraFlujo, entraNodo, sale, micro, microNodo, pintar, imita, vaciar, diario, listo: () => Promise.all([...pend]),
    nivel: (id) => P.get(id)?.nivel || 0, posicion: (id) => { const j = E?.jugadores?.[id]; return j ? { lugar: j.lugar, x: j.x, z: j.z } : null; }, seOye: (id) => { const p = P.get(id); return p ? Math.max(p.f.oye || 0, p.fr.oye || 0) : 0; }, hay: (id) => P.has(id), pitos: (id) => P.get(id)?.pitos || 0, lista: async () => (await pide({ t: 'lista' })).lista || {}, memoria: async () => (await pide({ t: 'cuenta' })).cuenta };
}
