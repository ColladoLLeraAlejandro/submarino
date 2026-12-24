// Trozos de voz: corta lo que dice cada uno en frases cortas, elige las que sirven y las devuelve «dichas por el Eco».
// Sin pantalla ni WebAudio: corre igual en Node (así se prueba con voces de verdad). Todo vive solo en memoria.
export const REGLAS_VOZ = { min: 0.6, max: 2.5, callado: 0.26, antes: 0.07, despues: 0.13, caben: 8, dura: 150, album: 12 };   // album: frases repartidas por toda la noche, para el reclamo y el final
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
export function eficaz(x, a = 0, b = x.length) { let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); }

// ¿Esto suena a palabra? Devuelve { vale, nota 0..1, motivo, … }
export function juzgar(x, sr, suelo = 0.002) {
  const dur = x.length / sr, F = Math.round(sr * 0.02), n = Math.floor(x.length / F), env = [], son = []; let pico = 0, rota = 0;
  for (const v of x) { const a = Math.abs(v); if (a > pico) pico = a; } for (const v of x) if (Math.abs(v) > Math.max(0.93, pico * 0.985) && pico > 0.9) rota++;
  const paso = Math.max(1, Math.round(sr / 12000)), sd = sr / paso, L0 = Math.floor(sd / 400), L1 = Math.floor(sd / 70), V = Math.round(sd * 0.03);
  for (let k = 0; k < n; k++) env.push(eficaz(x, k * F, (k + 1) * F)); const nivel = eficaz(x), alto = Math.max(...env), habla = env.filter((v) => v > alto * 0.12);
  for (let k = 0; k + 3 < n; k += 2) {   // ¿hay garganta? autocorrelación entre 70 y 400 Hz
    if (env[k] < alto * 0.18) continue; const a = k * F, y = []; for (let i = 0; i < V + L1 && a + i * paso < x.length; i++) y.push(x[a + i * paso]); if (y.length < V + L1) break;
    let mejor = 0, e0 = 0; for (let i = 0; i < V; i++) e0 += y[i] * y[i]; for (let l = L0; l < L1; l++) { let c = 0, e1 = 0; for (let i = 0; i < V; i += 2) { c += y[i] * y[i + l]; e1 += y[i + l] ** 2; } const q = c * 2 / Math.sqrt(e0 * e1 * 2 + 1e-12); if (q > mejor) mejor = q; } son.push(mejor);
  }
  const garganta = son.length ? son.filter((v) => v > 0.6).length / son.length : 0, snr = 20 * Math.log10((nivel + 1e-6) / (suelo + 1e-6)), media = env.reduce((a, b) => a + b, 0) / n, varia = Math.sqrt(env.reduce((a, b) => a + (b - media) ** 2, 0) / n) / (media + 1e-9), lleno = habla.length / n, roto = rota / x.length;
  let motivo = ''; if (dur < REGLAS_VOZ.min) motivo = 'corto'; else if (nivel < 0.012) motivo = 'inaudible'; else if (snr < 12) motivo = 'ruido de fondo'; else if (roto > 0.004) motivo = 'grito roto'; else if (garganta < 0.35) motivo = 'no es voz'; else if (varia < 0.28) motivo = 'zumbido'; else if (lleno < 0.4) motivo = 'hueco';
  const nota = lim(0.35 * garganta + 0.25 * lim((snr - 12) / 25, 0, 1) + 0.2 * lim(varia / 0.8, 0, 1) + 0.2 * (1 - Math.abs(dur - 1.3) / 1.5), 0, 1);
  return { vale: !motivo, motivo, nota, dur, nivel, garganta, snr, varia };
}

// Guardadas ocupan la mitad (16 bits); las del álbum, la cuarta parte (y a media frecuencia: van por un altavoz pequeño o de lejos)
const aprieta = (x) => { const y = new Int16Array(x.length); for (let i = 0; i < x.length; i++) y[i] = Math.round(lim(x[i], -1, 1) * 32767); return y; }, suelta = (m) => { const y = new Float32Array(m.x.length); for (let i = 0; i < y.length; i++) y[i] = m.x[i] / 32767; return { ...m, x: y }; };
const MEDIA = (() => { const h = []; let s = 0; for (let i = -15; i <= 15; i++) { const v = (i ? Math.sin(Math.PI * i * 0.46) / (Math.PI * i) : 0.46) * (0.54 + 0.46 * Math.cos(Math.PI * i / 16)); h.push(v); s += v; } return h.map((v) => v / s); })();
function mitad(x) { const y = new Float32Array(x.length >> 1); for (let i = 0; i < y.length; i++) { let s = 0; for (let k = 0; k < 31; k++) s += (x[i * 2 + k - 15] || 0) * MEDIA[k]; y[i] = s; } return y; }

// Va recibiendo audio a trocitos y guarda lo que vale. Una por persona.
export function crearTrozador(sr) {
  const F = Math.round(sr * 0.02), R = REGLAS_VOZ, tam = Math.round(sr * 4), anillo = new Float32Array(tam); let w = 0, resto = new Float32Array(F), q = 0, suelo = 0.004, dentro = false, ini = 0, mudo = 0, arriba = 0, memoria = [], album = [], reloj = 0, callaHasta = -1; const cuenta = { oidos: 0, guardados: 0, motivos: {} };
  const saca = (a, b) => { const y = new Float32Array(b - a); for (let i = 0; i < y.length; i++) y[i] = anillo[(((a + i) % tam) + tam) % tam]; return y; };
  function guarda(a, b) {
    const x = saca(Math.max(0, a, w - tam + 1), Math.min(w, b)); cuenta.oidos++; const j = juzgar(x, sr, suelo); if (!j.vale) { cuenta.motivos[j.motivo] = (cuenta.motivos[j.motivo] || 0) + 1; return; }
    const na = Math.round(sr * 0.012), nb = Math.round(sr * 0.03); for (let i = 0; i < na; i++) x[i] *= i / na; for (let i = 0; i < nb; i++) x[x.length - 1 - i] *= i / nb;
    memoria.push({ x: aprieta(x), sr, t: reloj, nota: j.nota, usos: 0, dur: x.length / sr }); cuenta.guardados++;
    // el álbum: cuando no cabe, sobra la que tiene otras más cerca en el tiempo y suena peor. Así quedan del principio, de en medio y del final
    const alto = sr > 32000; album.push({ x: aprieta(alto ? mitad(x) : x), sr: alto ? sr / 2 : sr, t: reloj, nota: j.nota, usos: 0, dur: x.length / sr });
    if (album.length > R.album) { let peor = 1, pv = 1e9; for (let i = 1; i < album.length - 1; i++) { const v = (album[i + 1].t - album[i - 1].t) * (0.4 + album[i].nota); if (v < pv) { pv = v; peor = i; } } album.splice(peor, 1); }
    if (memoria.length > R.caben) { let peor = 0, pv = 9; memoria.forEach((m, k) => { const v = m.nota - m.usos * 0.25 - (reloj - m.t) / 120; if (v < pv) { pv = v; peor = k; } }); memoria.splice(peor, 1); }
  }
  function cuadro() {
    const v = eficaz(resto); reloj += 0.02; suelo = v < suelo ? suelo * 0.8 + v * 0.2 : Math.min(0.05, suelo * (dentro ? 1.0008 : 1.004)); suelo = Math.max(0.0004, suelo);
    const habla = v > Math.max(suelo * 3.2, 0.007); if (reloj < callaHasta) { dentro = false; arriba = 0; return; }
    if (!dentro) { arriba = habla ? arriba + 1 : 0; if (arriba >= 2) { dentro = true; ini = w - F * 2 - Math.round(sr * R.antes); mudo = 0; } return; }
    mudo = habla ? 0 : mudo + 1; const largo = (w - ini) / sr;
    if (mudo * 0.02 >= R.callado) { guarda(ini, w - mudo * F + Math.round(sr * R.despues)); dentro = false; arriba = 0; }
    else if (largo > R.max) {   // habla sin parar: se corta por el valle más hondo entre 1 s y 2,4 s
      let mejor = 0, mv = 9; for (let t = 1; t < 2.4; t += 0.02) { const a = ini + Math.round(t * sr), y = saca(a, a + F), e = eficaz(y); if (e < mv) { mv = e; mejor = a + (F >> 1); } } guarda(ini, mejor); ini = mejor;
    }
  }
  return {
    cuenta, get cuantos() { return memoria.length; }, get memoria() { return memoria; },
    mete(b) { for (let i = 0; i < b.length; i++) { const v = b[i]; anillo[w % tam] = v; w++; resto[q++] = v; if (q === F) { q = 0; cuadro(); } } },
    calla(seg) { callaHasta = Math.max(callaHasta, reloj + seg); }, get album() { return album; }, get bytes() { return [...memoria, ...album].reduce((a, m) => a + m.x.byteLength, anillo.byteLength); }, vacia() { memoria = []; album = []; dentro = false; arriba = 0; anillo.fill(0); },
    // k 0..1: el azar viene de fuera (el mismo suceso, el mismo trozo mientras la memoria sea la misma)
    elige(k) { memoria = memoria.filter((m, i) => reloj - m.t < R.dura || i >= memoria.length - 3); if (!memoria.length) return null; const l = memoria.map((m) => ({ m, v: m.nota * 0.5 + (reloj - m.t > 6 ? 0.4 : 0) - m.usos * 0.5 })).sort((a, b) => b.v - a.v).slice(0, 3); const m = l[Math.min(l.length - 1, Math.floor(k * l.length))].m; m.usos++; return suelta(m); },
    // una de toda la noche: la menos usada; entre iguales, la que diga k
    recuerda(k) { if (!album.length) return null; const u = Math.min(...album.map((m) => m.usos)), l = album.filter((m) => m.usos === u), m = l[Math.min(l.length - 1, Math.floor(k * l.length))]; m.usos++; return suelta(m); },
    // El Carmela: lo que hay guardado, por lo que hace que se dijo (cada navegador graba lo suyo; la hora es lo que tienen en común), y la más cercana a una hora
    lista() { const v = new Map(); for (const m of [...album, ...memoria]) v.set(m.t, { hace: reloj - m.t, dur: m.dur }); return [...v.values()]; },
    deHace(h) { const l = [...memoria, ...album]; if (!l.length) return null; const m = l.reduce((a, b) => (Math.abs(reloj - b.t - h) < Math.abs(reloj - a.t - h) ? b : a)); return suelta(m); },
    corta() { dentro = false; arriba = 0; },
  };
}

// Alargar sin cambiar el tono (WSOLA): ventanas que se buscan la mejor costura
export function estira(x, sr, f) {
  const V = Math.round(sr * 0.032) & ~1, H = V >> 1, B = Math.round(sr * 0.009), n = Math.round(x.length * f), y = new Float32Array(n + V); let ant = 0; const w = new Float32Array(V); for (let i = 0; i < V; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / V);
  for (let o = 0; o < n; o += H) {
    const ideal = Math.round(o / f); let a = ideal; if (o) { let m = -1e9; const c = ant + H; for (let d = -B; d <= B; d += 2) { const p = ideal + d; if (p < 0) continue; let s = 0, e = 1e-9; for (let i = 0; i < H; i += 4) { const u = x[c + i] || 0, v = x[p + i] || 0; s += u * v; e += v * v; } s /= Math.sqrt(e); if (s > m) { m = s; a = p; } } }
    for (let i = 0; i < V; i++) y[o + i] += (x[a + i] || 0) * (o === 0 && i < H ? 1 : w[i]); ant = a;
  }
  return y.subarray(0, n);
}
// Lo que hace el Eco con tu voz: casi perfecta. Señas para quien presta atención: va un pelo más lenta y más grave, no lleva aire entre
// palabras, la garganta tiembla deprisa, acaba en una cola mojada y a veces se corta o repite el final una vez de más.
export function imitar(x0, sr, azar = Math.random, { modo } = {}) {
  modo ??= ((k) => (k < 0.5 ? 'entera' : k < 0.75 ? 'cortada' : 'repite'))(azar());
  const E = Math.round(sr * 0.01), valle = (x, a, b) => { let m = 9, r = a; for (let i = Math.floor(a); i < b - E; i += E >> 1) { const e = eficaz(x, i, i + E); if (e < m) { m = e; r = i + (E >> 1); } } return r; };
  let x = Float32Array.from(x0); const alto = eficaz(x);
  // sin aire: lo que está por debajo de la voz se apaga
  let g = 0; for (let i = 0; i < x.length; i += E) { const e = eficaz(x, i, Math.min(x.length, i + E)), q = lim((e / alto - 0.05) / 0.12, 0.12, 1), p = g || q; for (let j = 0; j < E && i + j < x.length; j++) x[i + j] *= p + (q - p) * j / E; g = q; }
  if (modo === 'cortada' && x.length > sr * 0.7) { const c = valle(x, x.length * 0.52, x.length * 0.74); x = x.slice(0, c); const k = Math.round(sr * 0.008); for (let i = 0; i < k; i++) x[x.length - 1 - i] *= i / k; }
  else if (modo === 'repite' && x.length > sr * 0.7) { const c = valle(x, x.length * 0.45, x.length * 0.68), z = x.slice(c), h = Math.round(sr * (0.10 + 0.12 * azar())), k = Math.round(sr * 0.008), y = new Float32Array(x.length + h + z.length); y.set(x); for (let i = 0; i < z.length; i++) y[x.length + h + i] = z[i] * 0.86 * Math.min(1, i / k); x = y; }
  const tono = 0.962 + 0.014 * azar(), lenta = 1.05 + 0.035 * azar(); x = estira(x, sr, lenta * tono);   // de tono baja medio semitono; de tiempo, 5 a 9 % más lenta
  const n = Math.floor(x.length / tono) - 2, y = new Float32Array(n), f1 = 2 * Math.PI * (23 + 5 * azar()) / sr, f2 = 2 * Math.PI * 3.1 / sr; for (let i = 0; i < n; i++) { const p = i * tono, a = Math.floor(p), u = p - a; y[i] = (x[a] * (1 - u) + (x[a + 1] || 0) * u) * (1 - 0.13 * Math.max(0, Math.sin(f1 * i)) * (0.5 + 0.5 * Math.sin(f2 * i))); }
  // cola mojada: el último sonido con voz se queda vibrando en una garganta grande, al revés y cayendo
  let fin = n - 1; const u0 = eficaz(y) * 0.6; while (fin > E && eficaz(y, fin - E, fin) < u0) fin -= E >> 1; const T = Math.min(fin, Math.round(sr * 0.16)), C = Math.round(sr * 0.42), z = new Float32Array(Math.max(n, fin + C)); z.set(y); const cola = new Float32Array(C); let a = 0, b = 0, d = 0, e = 0; const w = 2 * Math.PI * 310 / sr, R = Math.exp(-Math.PI * 120 / sr);
  for (let i = 0; i < C; i++) { const k = i % T, v = y[fin - 1 - (Math.floor(i / T) % 2 ? T - 1 - k : k)] || 0; a = 0.13 * v + 2 * R * Math.cos(w) * d - R * R * e; e = d; d = a; b += 0.12 * (v - b); const q = i / C; cola[i] = (a * 0.22 + b * 0.38) * Math.min(1, i / (sr * 0.02)) * (1 - q) ** 2 * (0.6 + 0.4 * Math.sin(2 * Math.PI * (17 + 14 * q) * i / sr)); }
  const gc = 0.30 * eficaz(y, 0, fin) / (eficaz(cola, 0, C >> 1) + 1e-9), o = Math.max(0, fin - Math.round(sr * 0.02)); for (let i = 0; i < C && o + i < z.length; i++) z[o + i] += cola[i] * gc;
  let p = 0; for (const v of z) p = Math.max(p, Math.abs(v)); const s = eficaz(z, 0, fin), k = Math.min(0.11 / (s + 1e-6), 0.92 / (p + 1e-6)); for (let i = 0; i < z.length; i++) z[i] *= k * Math.min(1, (z.length - 1 - i) / (sr * 0.02));
  return { x: z, modo, fin: fin / sr, tono, lenta };
}
