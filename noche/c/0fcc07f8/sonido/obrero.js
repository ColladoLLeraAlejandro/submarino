// Hilo aparte para las voces: aquí viven (solo en memoria) los trozos y aquí se deforman, para no parar la imagen.
import { crearTrozador, imitar } from './trozos.js';
const T = new Map(), de = (id, sr) => { if (!T.has(id)) T.set(id, crearTrozador(sr)); return T.get(id); };
export function atiende(m, contesta) {
  if (m.t === 'mete') de(m.id, m.sr).mete(m.b); else if (m.t === 'calla') { for (const q of T.values()) q.calla(m.seg); } else if (m.t === 'vacia') { for (const q of T.values()) q.vacia(); T.clear(); } else if (m.t === 'olvida') T.delete(m.id); else if (m.t === 'suelta') T.get(m.id)?.corta();
  else if (m.t === 'imita') { const t = T.get(m.id), q = m.hace != null ? t?.deHace(m.hace) : m.album ? t?.recuerda(m.k) : t?.elige(m.k); if (!q) return contesta({ n: m.n, x: null }); let s = (m.k * 2147483646 | 0) + 1; const az = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 4; i++) az(); const r = m.tal ? { x: q.x, modo: 'tal' } : imitar(q.x, q.sr, az, { modo: m.modo }); contesta({ n: m.n, x: r.x, sr: q.sr, modo: r.modo }, [r.x.buffer]); }
  else if (m.t === 'lista') contesta({ n: m.n, lista: Object.fromEntries([...T].map(([k, q]) => [k, q.lista()])) });
  else if (m.t === 'cuenta') contesta({ n: m.n, cuenta: Object.fromEntries([...T].map(([k, q]) => [k, { trozos: q.cuantos, album: q.album.length, bytes: q.bytes, dur: q.memoria.map((x) => +x.dur.toFixed(2)), ...q.cuenta }])) });
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) self.onmessage = (ev) => atiende(ev.data, (r, tr) => self.postMessage(r, tr || []));
