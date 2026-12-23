// Si una cinemática tarda en verse (negro de más de medio segundo), queda apuntado en qué se fue el tiempo. No sale de este ordenador:
// los 20 últimos, en el navegador (submarino2-negros), y si el juego lo sirve servir.mjs en este mismo Mac, también en registro/negros.jsonl de su carpeta.
const CLAVE = 'submarino2-negros', TOPE = 500, copia = (v, n) => { try { return JSON.parse(JSON.stringify((v || []).slice(-n))); } catch { return []; } };
export function crearRegistro(cine, vista, { calidad = null, enviar = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) } = {}) {
  let id = null, desde = 0, hecho = false;
  function apunta(ms, acabo, e) {
    const x = { cuando: new Date().toISOString(), cine: id, negro_ms: Math.round(ms), se_vio: acabo, fase: e?.fase, parada: e?.parada, tramo: e?.tramo, t: Math.round(e?.t || 0), calidad: calidad?.nivel ?? null, oculta: document.hidden, vista: copia(vista.preparaciones, 8), cine_prep: copia(cine.preparaciones, 6) };
    console.warn('[cliente] negro largo', x.cine, x.negro_ms);
    try { localStorage.setItem(CLAVE, JSON.stringify([...JSON.parse(localStorage.getItem(CLAVE) || '[]'), x].slice(-20))); } catch { /* sin sitio: da igual */ }
    if (enviar) fetch('registro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x), keepalive: true }).catch(() => {});
  }
  // una vez por cuadro
  return { mirar(e) {
    const a = cine.activo || null, ya = performance.now(); if (a !== id) { if (id && !hecho && ya - desde > TOPE) apunta(ya - desde, false, e); id = a; desde = ya; hecho = false; }
    if (id && !hecho && cine.listo) { hecho = true; if (ya - desde > TOPE) apunta(ya - desde, true, e); }
  } };
}
