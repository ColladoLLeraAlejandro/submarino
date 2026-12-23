// Ajuste solo: si el Mac (u otro ordenador peor) no llega, baja un punto la calidad; si va sobrado un buen rato, lo sube una vez.
// Niveles 0 a 3 de vista.calidad(n). ?calidad=n la fija.
// ---------- con cuánta se empieza ----------
// Por lo que dice el navegador del equipo. Se tira por lo bajo: bajar en marcha se nota más que empezar justo. 0 baja, 1 media, 2 alta (la máxima solo con ?calidad=3).
export function nivelParaEquipo({ tarjeta = '', nucleos = 0, memoria = 0, tactil = false } = {}) {
  const g = tarjeta.toLowerCase(); let n = 1;
  if (/swiftshader|llvmpipe|softpipe|software|basic render/.test(g)) n = 0;
  else if (/adreno|mali|powervr|videocore|tegra/.test(g)) n = 0;
  else if (/apple/.test(g)) n = tactil ? 1 : 2;
  else if (/rtx|gtx 1[0-9]|gtx 9[78]|radeon rx|radeon pro|arc\W+a\d|quadro/.test(g)) n = 2;
  else if (/intel.*\bu?hd graphics/.test(g)) n = 0;   // integradas flojas: empiezan abajo y suben solas si van sobradas
  else if (/iris|geforce|radeon|nvidia|amd/.test(g)) n = 1;
  else if (/intel/.test(g)) n = 1;
  if (memoria && memoria <= 2) n = 0; else if (memoria && memoria <= 4) n = Math.min(n, 1); if (nucleos && nucleos <= 2) n = 0; else if (nucleos && nucleos <= 4) n = Math.min(n, 1);
  return n;
}
export function leerEquipo() {
  let tarjeta = ''; try { const gl = document.createElement('canvas').getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info'); tarjeta = String(gl?.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
  return { tarjeta, nucleos: navigator.hardwareConcurrency || 0, memoria: navigator.deviceMemory || 0, tactil: (navigator.maxTouchPoints || 0) > 1 };
}
// Lo que este equipo aguantó la última vez manda durante tres días; luego se vuelve a probar por si aquel día iba cargado.
const CLAVE = 'submarino2-calidad', DIAS = 3 * 864e5;
export function recordar(n) { try { localStorage.setItem(CLAVE, JSON.stringify({ n, t: Date.now() })); } catch {} }
export function nivelInicial(fija) {
  if (fija != null && fija !== '' && +fija >= 0 && +fija <= 3) return +fija; const n = nivelParaEquipo(leerEquipo());
  try { const g = JSON.parse(localStorage.getItem(CLAVE)); if (g && Number.isInteger(g.n) && g.n >= 0 && Date.now() - g.t < DIAS) return Math.min(n, g.n); } catch {} return n;
}
// Empieza abajo solo por el nombre de la gráfica, sin haberlo visto ir mal: a ese se le deja subir un punto
function porProbar() { try { const g = JSON.parse(localStorage.getItem(CLAVE)); return !(g && Date.now() - g.t < DIAS); } catch { return true; } }
const NOMBRES = ['baja', 'media', 'alta', 'máxima'];

export function crearCalidad(vista, fija, inicial = 2) {
  const f = fija != null && fija !== '' && +fija >= 0 && +fija <= 3 ? +fija : null; let n = f ?? inicial, apuntado = n, t = 0, k = 0, malos = 0, bien = 0, mal = 0, techo = Math.max(2, inicial), espera = 4, sube = f == null && inicial === 0 && porProbar(); const pon = (v) => { n = v; try { vista.calidad?.(v); } catch (err) { console.warn('[cliente] calidad', err); } }; if (vista.automatico) vista.automatico(f == null); if (f != null || !vista.automatico) pon(n); else espera = Infinity;   // la vista de verdad ya se ajusta sola
  return { get nivel() { const v = espera === Infinity ? NOMBRES.indexOf(vista.medidas?.().nivel) : -1; return v >= 0 ? v : n; }, fps: 60,
    medir(dt, cuenta) {
      if (!cuenta || dt >= 0.099) return; if (espera > 0 && espera !== Infinity) { espera -= dt; return; } t += dt; k++; if (dt > 0.024) malos++; if (t < 1.5) return;
      this.fps = k / t; const flojo = this.fps < 50 || malos / k > 0.25, sobra = this.fps > 57 && malos / k < 0.03; t = k = malos = 0; mal = flojo ? mal + 1 : 0; bien = sobra ? bien + 1 : 0;
      if (f == null && this.nivel < apuntado) recordar(apuntado = this.nivel); if (f != null) return;
      // la vista baja sola, pero de nivel no sube: con 15 segundos sobrados se prueba uno más, una vez. Si no aguanta, la vista lo baja y queda apuntado
      if (espera === Infinity) { if (sube && bien >= 10 && this.nivel === 0 && !(vista.medidas?.().escala < 1)) { sube = false; apuntado = 1; pon(1); } return; }
      if (mal >= 2 && n > 0) { techo = n - 1; pon(n - 1); mal = 0; espera = 2; } else if (bien >= 10 && n < techo) { pon(n + 1); bien = 0; espera = 2; }
    } };
}
