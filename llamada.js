// Submarino · la llamada: las voces de verdad, de navegador a navegador (WebRTC), sin llamada aparte.
// Para ponerse de acuerdo (quién llama a quién) se usa la red que el juego ya tiene (el repartidor MQTT, ver juego.js);
// el audio va directo entre los navegadores, cada uno con cada uno (somos tres como mucho). Cuánto se oye a cada uno
// lo decide oido.js según dónde estáis en el barco; aquí solo se pone en los altavoces.
//
// Misma wifi: no hace falta nada más. Desde casas distintas hace falta un servidor de descubrimiento (STUN) y, a veces,
// uno de relevo (TURN): ver SERVIDORES abajo. El relevo no está activado.
import { comoSeOye, agudos } from './oido.js';

// SERVIDORES: descubrimiento (STUN) público, gratis y sin cuenta, para jugar cada uno desde su casa: solo le dicen a
// cada navegador cuál es su dirección vista desde fuera; el audio no pasa por ellos. Sin relevo (TURN): a quien su
// router no deje conectar directo se le marca «sin voz» y juega igual. Para cambiarlos sin tocar el código: ?ice=<JSON>
// en la dirección, o localStorage 'submarino-ice' con el mismo JSON ([] = solo red de casa).
export const SERVIDORES = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
function servidores() {
  const leer = (t) => { try { const v = JSON.parse(t); return Array.isArray(v) ? v : null; } catch { return null; } };
  const q = new URLSearchParams(location.search).get('ice');
  let guardado = null; try { guardado = localStorage.getItem('submarino-ice'); } catch {}
  return (q && leer(q)) || (guardado && leer(guardado)) || SERVIDORES;
}

let ctx = null, maestro = null, mandar = () => {}, miId = '', flujo = null, volumen = 1;
const pares = new Map();
const sinVozDesde = new Map();   // id → desde cuándo no hay voz con él
export const PACIENCIA = 15000;   // tras esto sin conectar, se le marca «sin voz»
const diario = [];   // lo último que ha pasado, para ver por qué no conecta
const apunta = (que) => { diario.push(`${(performance.now() / 1000).toFixed(1)} ${que}`); if (diario.length > 40) diario.shift(); };   // id → { pc, cadena, audio, oferta: bool, desde }
try { volumen = Math.max(0, Math.min(2, Number(localStorage.getItem('submarino-volumen-voces') ?? 1))); } catch {}
if (!Number.isFinite(volumen)) volumen = 1;

export function iniciar({ id, mandarSenal }) {
  miId = id; mandar = mandarSenal;
  if (ctx || !window.AudioContext || !window.RTCPeerConnection) return;
  ctx = new AudioContext();
  maestro = ctx.createGain(); maestro.gain.value = volumen; maestro.connect(ctx.destination);
  const despertar = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
  despertar(); addEventListener('pointerdown', despertar); addEventListener('keydown', despertar);
}
export const disponible = () => !!ctx;

// Tu micro (o null si no hay): se pone en todas las llamadas abiertas, sin volver a negociar.
export function ponerMicro(f) {
  flujo = f || null;
  for (const par of pares.values()) colocarPista(par);
}
function colocarPista(par) {
  const t = flujo?.getAudioTracks()[0] || null, tr = par.pc.getTransceivers()[0];
  if (!tr) return;
  tr.sender.replaceTrack(t).catch(() => {});
  try { tr.direction = 'sendrecv'; } catch {}
}

export function ponerVolumen(v) {
  volumen = Math.max(0, Math.min(2, Number(v) || 0));
  if (maestro) maestro.gain.setTargetAtTime(volumen, ctx.currentTime, 0.05);
  try { localStorage.setItem('submarino-volumen-voces', String(volumen)); } catch {}
  return volumen;
}
export const volumenVoces = () => volumen;

// Con quién hay que estar en llamada: los demás de la sala. Llama el de id menor (así nunca llaman los dos a la vez).
export function conectarCon(ids) {
  if (!ctx) return;
  for (const id of [...sinVozDesde.keys()]) if (!ids.includes(id)) sinVozDesde.delete(id);
  const quiero = new Set(ids.filter((i) => i && i !== miId));
  for (const id of [...pares.keys()]) if (!quiero.has(id)) cerrar(id);
  for (const id of quiero) {
    const par = pares.get(id);
    if (par?.pc.connectionState === 'connected') sinVozDesde.delete(id); else if (!sinVozDesde.has(id)) sinVozDesde.set(id, performance.now());
    const mal = par && (['failed', 'closed'].includes(par.pc.connectionState) || (par.oferta && par.pc.connectionState !== 'connected' && performance.now() - par.desde > 12000));
    if (mal) cerrar(id);
    if ((!par || mal) && miId < id) llamar(id);
    // el repartidor a veces pierde un mensaje: la oferta se repite cada 2 s hasta que llega la respuesta
    else if (par?.oferta && par.mensaje && par.pc.signalingState === 'have-local-offer' && performance.now() - par.enviado > 2000) { par.enviado = performance.now(); mandar(par.mensaje); apunta('repito oferta a ' + id); }
  }
}
function cerrar(id) {
  const par = pares.get(id); if (!par) return;
  apunta('cierro ' + id);
  try { par.pc.close(); } catch {}
  try { par.cadena.fuente.disconnect(); par.cadena.salida.disconnect(); } catch {}
  par.audio.srcObject = null; par.audio.remove();
  pares.delete(id);
}

function nuevoPar(id, oferta) {
  const pc = new RTCPeerConnection({ iceServers: servidores() });
  // Chrome no saca audio de una llamada a WebAudio si no está también en un <audio> (callado: suena por la cadena)
  const audio = document.createElement('audio'); audio.muted = true; audio.autoplay = true; audio.style.display = 'none'; document.body.appendChild(audio);
  const par = { pc, audio, cadena: null, oferta, desde: performance.now(), g: 0, pan: 0, radio: false };
  pc.ontrack = (ev) => {
    const s = ev.streams[0] || new MediaStream([ev.track]);
    audio.srcObject = s; audio.play?.().catch(() => {});
    if (par.cadena) try { par.cadena.fuente.disconnect(); } catch {}
    par.cadena = cadena(s, par.cadena);
  };
  pc.onconnectionstatechange = () => apunta(id + ' ' + pc.connectionState);
  pares.set(id, par);
  return par;
}
// La cadena de cada voz: fuente → (directa, con menos agudos tras un mamparo) o (radio: estrecha y rasposa) → volumen
// → lado → medidor → volumen general.
function cadena(s, vieja) {
  const fuente = ctx.createMediaStreamSource(s);
  if (vieja) { fuente.connect(vieja.entrada); fuente.connect(vieja.apagar); fuente.connect(vieja.radioEntrada); return { ...vieja, fuente }; }
  const apagar = ctx.createBiquadFilter(); apagar.type = 'lowpass'; apagar.frequency.value = 18000;
  const directa = ctx.createGain();
  const graves = ctx.createBiquadFilter(); graves.type = 'highpass'; graves.frequency.value = 500;
  const finos = ctx.createBiquadFilter(); finos.type = 'lowpass'; finos.frequency.value = 2600;
  const raspa = ctx.createWaveShaper(); raspa.curve = curvaRadio();
  const radio = ctx.createGain(); radio.gain.value = 0;
  const vol = ctx.createGain(); vol.gain.value = 0;
  const lado = ctx.createStereoPanner();
  const medidor = ctx.createAnalyser(); medidor.fftSize = 1024;
  const entrada = ctx.createAnalyser(); entrada.fftSize = 1024; fuente.connect(entrada);   // cuánto habla, esté donde esté (la boca)
  fuente.connect(apagar).connect(directa).connect(vol);
  fuente.connect(graves).connect(finos).connect(raspa).connect(radio).connect(vol);
  vol.connect(lado).connect(medidor).connect(maestro);
  return { fuente, entrada, apagar, directa, radioEntrada: graves, radio, vol, lado, medidor, salida: medidor, datos: new Float32Array(1024) };
}
function curvaRadio() {
  const c = new Float32Array(256);
  for (let k = 0; k < 256; k++) { const x = (k / 255) * 2 - 1; c[k] = Math.tanh(x * 3) * 0.8; }
  return c;
}

const esperarCandidatos = (pc) => new Promise((ok) => {
  if (pc.iceGatheringState === 'complete') return ok();
  const listo = () => { if (pc.iceGatheringState === 'complete') { pc.removeEventListener('icegatheringstatechange', listo); ok(); } };
  pc.addEventListener('icegatheringstatechange', listo); setTimeout(ok, 2500);   // con servidores de fuera, sin esperar de más
});
async function llamar(id) {
  const par = nuevoPar(id, true);
  par.pc.addTransceiver('audio', { direction: 'sendrecv' });
  colocarPista(par);
  try {
    await par.pc.setLocalDescription(await par.pc.createOffer());
    await esperarCandidatos(par.pc);
    apunta('oferta a ' + id);
    par.mensaje = { t: 'rtc', de: miId, para: id, tipo: 'oferta', sdp: par.pc.localDescription.sdp }; par.enviado = performance.now();
    if (pares.get(id) === par) mandar(par.mensaje);
  } catch { cerrar(id); }
}
// Lo que llega por la red del juego: ofertas y respuestas (con todos los caminos ya dentro: sin ir goteando).
export async function recibirSenal(m) {
  if (!ctx || m.para !== miId || m.de === miId) return;
  apunta(m.tipo + ' de ' + m.de);
  try {
    if (m.tipo === 'oferta') {
      const ya = pares.get(m.de);
      if (ya && ya.ofertaRecibida === m.sdp) { if (ya.mensaje) mandar(ya.mensaje); return; }   // repetida: la misma respuesta
      cerrar(m.de);
      const par = nuevoPar(m.de, false); par.ofertaRecibida = m.sdp;
      await par.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
      colocarPista(par);
      await par.pc.setLocalDescription(await par.pc.createAnswer());
      await esperarCandidatos(par.pc);
      par.mensaje = { t: 'rtc', de: miId, para: m.de, tipo: 'respuesta', sdp: par.pc.localDescription.sdp };
      if (pares.get(m.de) === par) mandar(par.mensaje);
    } else if (m.tipo === 'respuesta') {
      const par = pares.get(m.de);
      if (par?.oferta && par.pc.signalingState === 'have-local-offer') await par.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    }
  } catch { cerrar(m.de); }
}

// Cada poco: dónde estoy yo y dónde los demás → volumen, lado y voz de radio de cada uno. yo = null en la sala.
//   yo: { x, n, rot, fuera } · otros: Map id → { x, n, fuera } · puertas: { camarote, camara }
export function colocar(yo, otros, puertas) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const [id, par] of pares) {
    const o = otros?.get(id);
    const r = yo && o ? comoSeOye(yo, o, puertas) : { g: o === null ? 0 : 1, pan: 0, radio: false, tapado: 0 };
    Object.assign(par, { g: r.g, pan: r.pan, radio: r.radio, por: r.por });
    const c = par.cadena; if (!c) continue;
    c.vol.gain.setTargetAtTime(r.g, t, 0.12);
    c.lado.pan.setTargetAtTime(r.pan, t, 0.12);
    c.directa.gain.setTargetAtTime(r.radio ? 0 : 1, t, 0.05);
    c.radio.gain.setTargetAtTime(r.radio ? 1.4 : 0, t, 0.05);
    c.apagar.frequency.setTargetAtTime(agudos(r.tapado), t, 0.12);
  }
}

// Cuánto habla ahora «id» (raíz cuadrática media de lo que llega, antes de bajarlo por la distancia), o null si no hay
// llamada con él. Con esto se le mueve la boca: no hace falta mandar su volumen aparte.
export function nivelDe(id) {
  const par = pares.get(id);
  if (!par?.cadena || par.pc.connectionState !== 'connected') return null;
  const d = par.cadena.datos; par.cadena.entrada.getFloatTimeDomainData(d);
  let s = 0; for (let k = 0; k < d.length; k++) s += d[k] * d[k];
  return Math.sqrt(s / d.length);
}
// ¿Hay voz con «id»? 'si', 'probando' (los primeros segundos) o 'no' (hay que llamarse por otro lado).
export function vozCon(id) {
  if (id === miId) return 'si';
  if (!ctx) return 'no';
  if (nivelDe(id) != null) return 'si';
  const desde = sinVozDesde.get(id);
  return desde != null && performance.now() - desde > PACIENCIA ? 'no' : 'probando';
}
// ¿Estoy en llamada con todos estos?
export const conTodos = (ids) => !!ctx && ids.every((i) => i === miId || nivelDe(i) != null);

// Para ver cómo va (y para las pruebas): por cada uno, si está conectado, el volumen que le toca y lo que suena ahora.
export function estado() {
  const r = {};
  for (const [id, par] of pares) {
    let nivel = 0;
    if (par.cadena) { par.cadena.medidor.getFloatTimeDomainData(par.cadena.datos); let s = 0; for (const v of par.cadena.datos) s += v * v; nivel = Math.sqrt(s / par.cadena.datos.length); }
    r[id] = { red: par.pc.connectionState, g: par.g, pan: par.pan, radio: par.radio, por: par.por, nivel, suena: !!par.cadena };
  }
  return { audio: ctx?.state, volumen, pares: r, diario: [...diario] };
}
