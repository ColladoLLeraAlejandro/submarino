// El micro: un permiso, una pista. Mide cuánto hablas (0..1): las reglas lo usan para lo que oye el Eco y los demás para tu boca.
// Tu voz va en la llamada directa entre navegadores (red.js). Nada se graba en ningún sitio.
import { ajustes, ajustar } from './ajustes.js';
let analiza = null, datos = null, estado = 'sin pedir', suave = 0, flujo = null, fingida = null;
export const estadoMicro = () => estado, flujoMicro = () => flujo;
export function fingirVoz() { fingida = performance.now(); estado = 'si'; }   // pruebas: ?voz=falsa
export async function pedirMicro(contexto) {
  if (estado === 'si' || estado === 'pidiendo') return estado; if (!navigator.mediaDevices?.getUserMedia) return (estado = 'no hay'); estado = 'pidiendo';
  try {
    flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const ctx = contexto || new AudioContext(); analiza = ctx.createAnalyser(); analiza.fftSize = 1024; ctx.createMediaStreamSource(flujo).connect(analiza); datos = new Float32Array(1024); ctx.resume?.().catch(() => {});
    for (const t of flujo.getAudioTracks()) { t.enabled = !ajustes.callado; t.onended = () => { estado = 'sin pedir'; analiza = null; oirme(false); }; } estado = 'si';
  } catch (err) { estado = err?.name === 'NotFoundError' ? 'no hay' : 'no'; }
  return estado;
}
// Oírte a ti mismo un segundo después, para saber si se te oye. Solo sale por tus altavoces; se para solo
let eco = null; export const oyendome = () => !!eco;
export function oirme(si, contexto, seg = 9) {
  if (eco) { clearTimeout(eco.reloj); try { eco.de.disconnect(); eco.tarda.disconnect(); eco.sale.disconnect(); } catch {} eco = null; } if (!si || !flujo || !contexto) return false;
  try { contexto.resume?.(); const de = contexto.createMediaStreamSource(flujo), tarda = contexto.createDelay(2), sale = contexto.createGain(); tarda.delayTime.value = 1; sale.gain.value = 1.4; de.connect(tarda).connect(sale).connect(contexto.destination); eco = { de, tarda, sale, reloj: setTimeout(() => oirme(false), seg * 1000) }; return true; } catch (err) { console.warn('[cliente] oírme', err); return false; }
}
export function callar(v = !ajustes.callado) { ajustar('callado', !!v); if (v) oirme(false); flujo?.getAudioTracks().forEach((t) => (t.enabled = !v)); return !!v; }
export const nivelDe = (rms) => Math.max(0, Math.min(1, (rms - 0.012) / 0.16));   // por debajo, ruido de fondo; hablar normal, 0.3–0.6; gritar, 1
export function vozAhora() {
  if (ajustes.callado) return (suave = 0);
  if (fingida != null) { const t = (performance.now() - fingida) / 1000; return (Math.sin(t * 0.7) > 0.3 ? 1 : 0) * Math.abs(Math.sin(t * 9.3)) * 0.5; }
  if (!analiza) return 0; analiza.getFloatTimeDomainData(datos); let s = 0; for (const v of datos) s += v * v; const n = nivelDe(Math.sqrt(s / datos.length)); suave = n > suave ? n : suave * 0.85 + n * 0.15; return suave < 0.01 ? 0 : suave;
}
