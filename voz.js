// Submarino · el micro: un solo permiso para todo. Mide cuánto hablas (0..1) para moverle la boca a tu tripulante en las
// pantallas de los demás (esa cifra va por la red del juego, ver juego.js), y el mismo flujo es tu voz en la llamada
// (llamada.js, directa entre navegadores). Sin permiso o sin micro, todo sigue igual: oyes a los demás y vas mudo.
import { nivelVoz } from './gente.js';

let analizador = null, datos = null, estado = 'sin pedir', suave = 0, falsa = null, flujo = null, callado = false;
// Pruebas: ?voz=falsa finge que hablas a ratos (frases con sílabas), sin pedir el micro.
export function fingirVoz() { falsa = performance.now(); estado = 'falsa'; }

export async function pedirMicro() {
  if (estado !== 'sin pedir') return estado;
  if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) return (estado = 'no hay');
  estado = 'pidiendo';
  try {
    flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const ctx = new AudioContext(), fuente = ctx.createMediaStreamSource(flujo);
    analizador = ctx.createAnalyser(); analizador.fftSize = 1024; fuente.connect(analizador);   // no va a los altavoces: no te oyes
    datos = new Float32Array(analizador.fftSize);
    if (ctx.state !== 'running') { const despertar = () => ctx.resume().catch(() => {}); despertar(); addEventListener('pointerdown', despertar, { once: true }); addEventListener('keydown', despertar, { once: true }); }
    flujo.getAudioTracks().forEach((t) => (t.enabled = !callado));
    estado = 'si';
  } catch { estado = 'no'; }
  return estado;
}
export const estadoMicro = () => estado;
export const flujoMicro = () => flujo;   // el mismo micro, para la llamada
// Silenciar tu micro: no se manda tu voz (la pista va en silencio) y tu tripulante deja de mover la boca.
try { callado = localStorage.getItem('submarino-callado') === 'si'; } catch {}
export function silenciar(v = !callado) {
  callado = !!v; flujo?.getAudioTracks().forEach((t) => (t.enabled = !callado));
  try { localStorage.setItem('submarino-callado', callado ? 'si' : 'no'); } catch {}
  return callado;
}
export const silenciado = () => callado;

// Cuánto hablas ahora mismo, 0..1: abre de golpe y cierra en unas décimas.
export function vozAhora() {
  if (window.__callar || callado) return 0;   // pruebas: callar a todos para una foto
  if (falsa != null) { const t = (performance.now() - falsa) / 1000, s = Math.sin; return (s(t * 0.9) > -0.4 ? 1 : 0) * Math.abs(s(t * 9.3)) * (0.55 + 0.45 * s(t * 2.7)); }
  if (!analizador) return 0;
  analizador.getFloatTimeDomainData(datos);
  let suma = 0; for (let k = 0; k < datos.length; k++) suma += datos[k] * datos[k];
  const v = nivelVoz(Math.sqrt(suma / datos.length));
  suave = v > suave ? v : suave * 0.8 + v * 0.2;
  return suave;
}
