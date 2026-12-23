// Carga las muestras (muestras/lista.json + .ogg) por tandas y arregla la costura de los bucles.
const RAIZ = new URL('../../../sonido/muestras/', import.meta.url).href;
// Lo que se carga cuando toca y se suelta cuando ya no (memoria). Quién quiere qué, en cada momento: hace() en este archivo
const TARDE = { disco: ['vals'], mar: ['mar_arriba', 'gaviota', 'superficie'], subida: ['nota_golpe', 'nota_arco', 'remache', 'lastre', 'campana'], final: ['amanecer'], escucha: ['ballena', 'baliza', 'hidrofono', 'chasquido_fondo'], sinmicro: ['silbido', 'tarareo', 'casi_voz'], gemelo: ['corazon', 'despierta'] };
const ESPERA = 25;   // segundos sin hacer falta antes de soltarla
// qué tandas hacen falta ahora. pant: la pantalla; e, yo: el estado
export function hace(pant, e, yo, sentado) {
  const q = new Set(['sinmicro']), menu = pant === 'inicio' || pant === 'sala'; if (menu) return q.add('disco').add('mar'); if (!e) return q; const s = e.sub || {}, sube = e.fase === 'subida';
  if (s.tocadiscos || yo?.lugar === 'gemelo' || e.parada === 'gemelo' || e.parada === 'perla' || e.fin === 'cogidos' || e.fin === 'vacio') q.add('disco'); if ((e.tramo ?? 1) <= 1 && (e.t || 0) < 45 || sube || e.fin === 'arriba' || e.fin === 'vacio') q.add('mar');
  if (sube || e.parada === 'gemelo' || e.fin) q.add('subida'); if (e.fin === 'arriba' || e.fin === 'vacio' || (sube && (s.prof ?? 780) < 450)) q.add('final'); if (sentado || e.fin === 'arriba') q.add('escucha'); if (e.parada === 'gemelo' || (e.fase === 'bajada' && (e.noche ? e.noche.plan?.[e.tramo - 1] === 'gemelo' : e.tramo >= 3) && s.avance > .6)) q.add('gemelo'); return q;
}
export function crearMuestras(ctx) {
  const M = new Map(), pedidas = new Map(); let lista = null; const base = null, chicos = {}, faltas = new Map(), quiso = new Map(), sueltas = new Map();
  async function una(k) {
    const i = lista[k]; if (!i) { console.warn('[sonido] no hay muestra', k); return; }
    try {
      const r = await fetch(RAIZ + k + '.ogg', { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); const a0 = await r.arrayBuffer(); let b = null; if (i.hz && i.hz < ctx.sampleRate) try { b = await (chicos[i.hz] ??= new OfflineAudioContext(1, 1, i.hz)).decodeAudioData(a0.slice(0)); } catch {} b ??= await ctx.decodeAudioData(a0);
      if (i.bucle) {   // el códec no es exacto en los bordes: los últimos 100 ms del bucle se funden con lo que hay justo antes de su principio
        const sr = b.sampleRate, a = Math.round(i.bucle[0] * sr), z = Math.min(b.length, Math.round(i.bucle[1] * sr)), n = Math.round(0.1 * sr); for (let c = 0; c < b.numberOfChannels; c++) { const x = b.getChannelData(c); for (let j = 0; j < n; j++) { const u = (j + 1) / n; x[z - n + j] = x[z - n + j] * (1 - u) + x[a - n + j] * u; } } M.set(k, { b, bucle: [a / sr, z / sr] });
      } else M.set(k, { b, v: i.v });
    } catch (err) { console.warn(`[sonido] no se puede cargar ${k}:`, err.message || err); }
  }
  async function varias(l) { const q = [...l]; await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await una(q.shift()); })); }
  async function tanda(g) { if (pedidas.has(g)) return pedidas.get(g); const p = (async () => { lista ??= await (await fetch(RAIZ + 'lista.json', { cache: 'no-cache' })).json(); const tarde = new Set(Object.values(TARDE).flat()); await varias(g === 'base' ? Object.keys(lista).filter((k) => !tarde.has(k)) : TARDE[g] || []); })().catch((err) => console.warn('[sonido] sin muestras', err)); pedidas.set(g, p); return p; }
  // cada segundo: pide lo que hace falta y suelta lo que lleva rato sin hacerla. Lo que esté sonando sigue: la fuente guarda su muestra
  function pone(q, t) { for (const g in TARDE) { if (q.has(g)) { quiso.set(g, t); tanda(g); } else if (pedidas.has(g) && t - (quiso.get(g) ?? (quiso.set(g, t), t)) > ESPERA) suelta(g); } for (const [k, u] of sueltas) if (t - u > ESPERA && !Object.keys(TARDE).some((g) => q.has(g) && TARDE[g].includes(k))) { sueltas.delete(k); M.delete(k); } }
  async function suelta(g) { const p = pedidas.get(g); await p; if (pedidas.get(g) !== p) return; pedidas.delete(g); quiso.delete(g); for (const k of TARDE[g]) M.delete(k); }
  // si alguien toca algo que no está, se apunta y se carga para la próxima
  let reloj = 0; const pidiendo = new Set(); function da(k) { const m = M.get(k); if (!m && lista?.[k] && !pidiendo.has(k)) { faltas.set(k, (faltas.get(k) || 0) + 1); pidiendo.add(k); una(k).finally(() => { pidiendo.delete(k); if (Object.values(TARDE).some((l) => l.includes(k))) sueltas.set(k, reloj); }); } return m; }
  return { M, tanda, faltas, pone(q, t) { reloj = t; pone(q, t); }, MB: () => { let s = 0; for (const { b } of M.values()) s += b.length * b.numberOfChannels * 4e-6; return s; }, existe: (k) => !!lista?.[k], da, todo: async () => { await tanda('base'); for (const g in TARDE) await tanda(g); }, get base() { return base; } };
}
