// Submarino · la gente: qué gesto pone cada tripulante según lo que el juego ya sabe, y la voz del micro.
// Sin three.js ni pantalla, para poder probarlo con `node prueba.mjs`. El dibujo está en tripulantes.js.

// Un color vivo por jugador (paleta del juego): se sabe quién es quién de un vistazo
export const COLORES = ['#e0483c', '#e6a23c', '#3fcf73', '#5aa9e6'];
export const ESTADOS = ['reposo', 'andar', 'hablar', 'susto', 'soldar', 'inundado', 'oscuras', 'buzo', 'tosiendo'];
export const TIEMPOS = { susto: 1.6, tos: 4, suelda: 0.6, anda: 0.25, habla: 0.12 };

// El gesto de un tripulante en este momento. Manda lo más gordo: que te saquen tosiendo, ir de buzo, ahogarte, el
// susto, soldar, el apagón, andar y, si no pasa nada, hablar o estarse quieto.
//   s: { t, tosHasta, buzo, ahogado, sustoHasta, suelda, oscuro, anda, voz }
export function gestoDe(s) {
  const t = s.t ?? 0;
  if ((s.tosHasta ?? -1) > t) return 'tosiendo';
  if (s.buzo) return 'buzo';
  if (s.ahogado) return 'inundado';
  if ((s.sustoHasta ?? -1) > t) return 'susto';
  if (s.suelda != null && t - s.suelda < TIEMPOS.suelda) return 'soldar';
  if (s.oscuro) return 'oscuras';
  if (s.anda) return 'andar';
  if ((s.voz ?? 0) > TIEMPOS.habla) return 'hablar';
  return 'reposo';
}

// Volumen del micro (raíz cuadrática media de la onda, 0..1) a «cuánto abre la boca» (0..1). Por debajo de un susurro (−46 dB)
// es ruido de fondo y no mueve nada; una voz normal abre media boca; gritar, entera.
export function nivelVoz(rms) {
  if (!(rms > 0)) return 0;
  const db = 20 * Math.log10(rms);
  return Math.max(0, Math.min(1, (db + 46) / 30));
}
// Lo que se manda por la red: una cifra, de 0 a 1 en décimas (nada de audio).
export const vozParaMandar = (v) => Math.round(Math.max(0, Math.min(1, Number(v) || 0)) * 10) / 10;
// Suavizado al recibir: abre rápido y cierra algo más despacio, para que no tiemble con los saltos de la red.
export function suavizar(antes, quiero, dt) {
  const k = quiero > antes ? 18 : 9;
  return antes + (quiero - antes) * Math.min(1, dt * k);
}
// Elegir tripulante: si el que piden no existe, el que toque por asiento.
export function tripulanteValido(pedido, ids, asiento = 0) { return ids.includes(pedido) ? pedido : ids[asiento % ids.length]; }
