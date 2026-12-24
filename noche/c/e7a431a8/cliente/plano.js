// El mapa de la mesa: el plano del pecio al que vais (o en el que estáis), con la entrada, los escondites y lo que hay que traer. Lo que ya se ha cogido se borra.
// No enseña dónde está nadie: eso se pregunta por el interfono, y al Eco se le busca desde la escucha.
const TIPO = { bateria: 'Batería', cinta: 'Cinta', llave: 'Llave', cofre: 'Cofre', corazon: 'Corazón', botella: 'Botella', generador: 'Generador', palanca: 'Palanca', nervio: 'Nervio' };
export function crearPlano(raiz) {
  const caja = document.createElement('div'), c = document.createElement('canvas'); caja.className = 'plano'; caja.append(c); raiz.append(caja); let antes = '';
  function dibuja(m, marcas) {
    const xs = m.salas.flatMap((s) => [s.x0, s.x1]), zs = m.salas.flatMap((s) => [s.z0, s.z1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), W = 1500, M = 70, K = Math.min((W - 2 * M) / (x1 - x0), 700 / (z1 - z0)), H = Math.round((z1 - z0) * K + 2 * M + 150);
    c.width = W; c.height = H; const g = c.getContext('2d'), X = (x) => (W - (x1 - x0) * K) / 2 + (x - x0) * K, Z = (z) => M + 70 + (z - z0) * K, F = (n) => `400 ${n}px ${getComputedStyle(document.documentElement).getPropertyValue('--placa') || 'sans-serif'}`;
    g.fillStyle = '#cfc3a0'; g.fillRect(0, 0, W, H); g.fillStyle = '#2b2a24'; g.font = F(76); g.textBaseline = 'middle'; g.fillText(m.nombre, M, 56);
    g.lineWidth = 5; g.strokeStyle = '#2b2a24'; for (const s of m.salas) { g.fillStyle = '#ddd2b2'; g.fillRect(X(s.x0), Z(s.z0), (s.x1 - s.x0) * K, (s.z1 - s.z0) * K); g.strokeRect(X(s.x0), Z(s.z0), (s.x1 - s.x0) * K, (s.z1 - s.z0) * K); }
    for (const p of m.puertas) { const l = (p.ancho || 0.9) * K; g.strokeStyle = '#ddd2b2'; g.lineWidth = 12; g.beginPath(); if (p.eje === 'x') { g.moveTo(X(p.x), Z(p.z) - l / 2); g.lineTo(X(p.x), Z(p.z) + l / 2); } else { g.moveTo(X(p.x) - l / 2, Z(p.z)); g.lineTo(X(p.x) + l / 2, Z(p.z)); } g.stroke(); }
    g.textAlign = 'center'; for (const s of m.salas) { const w = (s.x1 - s.x0) * K, h = (s.z1 - s.z0) * K; if (!s.nombre) continue; g.save(); g.fillStyle = '#5a5340'; g.translate(X((s.x0 + s.x1) / 2), Z((s.z0 + s.z1) / 2)); let n = 46; g.font = F(n); const gira = g.measureText(s.nombre).width > w - 14 && h > w; if (gira) g.rotate(-Math.PI / 2); while (n > 26 && g.measureText(s.nombre).width > (gira ? h : w) - 14) g.font = F(--n); g.fillText(s.nombre, 0, 0); g.restore(); }
    g.fillStyle = '#5a5340'; for (const s of m.escondites || []) g.fillRect(X(s.x) - 8, Z(s.z) - 8, 16, 16);
    const punto = (x, z, color, texto) => { g.fillStyle = color; g.beginPath(); g.arc(X(x), Z(z), 15, 0, 7); g.fill(); g.font = F(50); const w = g.measureText(texto).width / 2 + 6, cx = Math.max(w, Math.min(W - w, X(x))); g.lineWidth = 8; g.strokeStyle = '#ddd2b2'; g.strokeText(texto, cx, Z(z) - 44); g.fillText(texto, cx, Z(z) - 44); };
    if (m.salida) punto(m.salida.x, m.salida.z, '#24506b', 'Entrada'); for (const q of marcas) punto(q.x, q.z, '#9c2f1c', TIPO[q.tipo] || q.tipo);
    g.textAlign = 'left'; g.font = F(44); g.fillStyle = '#5a5340'; g.fillRect(M, H - 48, 20, 20); g.fillText('escondite', M + 28, H - 37); g.fillStyle = '#9c2f1c'; g.beginPath(); g.arc(M + 260, H - 38, 11, 0, 7); g.fill(); g.fillText('lo que hay que traer', M + 286, H - 37);
  }
  return { pintar(e, id, mapas, botin) {
    const m = id && mapas[id]; caja.classList.toggle('ver', !!m); if (!m) return;
    const aqui = e.fase === 'parada' && e.parada === id, l = aqui ? e.objetos.filter((o) => o.lugar === id && o.de == null && TIPO[o.tipo]) : botin.filter((b) => b.de === 'obligatorio'), cosas = m.cosas.filter((q) => ['generador', 'palanca', 'corazon', 'nervio', 'cinta', 'cofre'].includes(q.tipo) && !(aqui && q.tipo === 'cinta' && e.r.sacado) && !(aqui && q.tipo === 'nervio' && e.puertas[id]?.[q.id]?.abierta));
    const marcas = [...l.filter((o) => !cosas.some((q) => Math.hypot(q.x - o.x, q.z - o.z) < 0.6)), ...cosas].map((q) => ({ x: q.x, z: q.z, tipo: q.tipo })), k = id + JSON.stringify(marcas); if (k !== antes) { antes = k; dibuja(m, marcas); }
  } };
}
