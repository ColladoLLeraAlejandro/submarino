// La red entre jugadores. Se encuentran por un repartidor MQTT público (mqtt.js) y luego hablan de navegador a navegador (WebRTC):
//   canal «rapido» (sin orden ni repetición: posiciones y estado, 20 por segundo) · canal «fiable» (acciones, sucesos y cambios) · la voz.
// Cada pareja se conecta entre sí; llama siempre el de id menor. Tres caminos, del mejor al peor:
//   directo · rodeo (un tercero que llega a los dos lo reenvía: el juego y, en una conexión aparte, la voz) · lento (el repartidor; lo decide partida.js).
import { crearBuzon } from './mqtt.js';
// Descubrimiento (STUN) público y sin cuenta: le dice a cada navegador su dirección vista desde fuera. Sin relevo (TURN).
// Se cambia con ?ice=<JSON> ([] = solo la red de casa) o localStorage 'submarino2-ice'.
export const SERVIDORES = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
const busca = () => new URLSearchParams(globalThis.location?.search || '');
function servidores() { const leer = (t) => { try { const v = JSON.parse(t); return Array.isArray(v) ? v : null; } catch { return null; } }; let g = null; try { g = localStorage.getItem('submarino2-ice'); } catch {} return leer(busca().get('ice')) || leer(g) || SERVIDORES; }
const SIN_DIRECTO = busca().get('directo') === '0';   // pruebas: obliga a ir por la reserva
// Un latido que no se duerme con la pestaña escondida (los temporizadores de un trabajador no se frenan)
export function latir(f, ms) { try { const u = URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })), w = new Worker(u); w.onmessage = f; return () => { w.terminate(); URL.revokeObjectURL(u); }; } catch { const k = setInterval(f, ms); return () => clearInterval(k); } }
// CALLADO: sin oír nada de alguien en este tiempo no se cuenta con ese canal · CORTA: se cierra y se vuelve a llamar · INTENTO: lo que se espera a que conecte
const A_LA_VEZ = 3, CALLADO = 3500,   // A_LA_VEZ: con seis son quince parejas; cada uno llama como mucho a tres a la vez, primero a quien manda
   CORTA = 12000, INTENTO = 14000, PULSO = 1000, COLA = 1.5e6;

export function crearRed({ codigo, miId, alMensaje, alFlujo = () => {}, alCambio = () => {}, alCanal = () => {} }) {
  const pares = new Map(), diario = [], ms = () => performance.now(), apunta = (t) => { diario.push(`${(ms() / 1000).toFixed(1)} ${t}`); if (diario.length > 60) diario.shift(); };
  const vidas = new Map(), fallos = new Map(), prohibidos = new Set(), vida = Math.random().toString(36).slice(2, 8); let flujo = null, quiero = [], cerrada = false, llega = new Set();
  const buzon = crearBuzon({ tema: `submarino2-v1/${codigo}`, testamento: { t: 'caido', de: miId, v: vida }, alCambio: (n) => { apunta(`repartidores: ${n}`); alCambio(); }, alMensaje: (m) => {
    if (m.de === miId && !cerrada && m.t === 'hola' && m.v !== vida) return alMensaje(miId, m, 'gemelo');   // otra pestaña con mi mismo id (duplicada)
    if (cerrada || m.de === miId || typeof m.de !== 'string' || (m.para && m.para !== miId)) return;
    if (m.t === 'caido') { if (vidas.has(m.de) && vidas.get(m.de) !== m.v) return; } else if (m.v) conoce(m.de, m.v);
    if (m.t === 'rtc') return senal(m); alMensaje(m.de, m, 'buzon');
  } });
  const senalar = (o) => buzon.publicar({ ...o, t: 'rtc', de: miId, v: vida });
  // cada página abierta tiene su «vida»: si cambia, es que ha recargado, y lo que hubiera con la de antes ya no vale
  function conoce(id, v) { const antes = vidas.get(id); if (antes === v) return; vidas.set(id, v); if (vidas.size > 60) vidas.delete(vidas.keys().next().value); fallos.delete(id); if (antes && pares.has(id) && pares.get(id).vida !== v) { cerrarPar(id, 'ha recargado'); cuidar(); } }

  function cerrarPar(id, porque = '', falla = false) {
    const p = pares.get(id); if (!p) return; pares.delete(id); apunta(`cierro ${id} ${porque}`); if (falla) { const f = fallos.get(id) || { n: 0 }; f.n++; f.hasta = ms() + Math.min(60000, 1500 * 2 ** f.n); fallos.set(id, f); }
    const { pc } = p; pc.ontrack = pc.onconnectionstatechange = null; for (const c of [p.rapido, p.fiable]) c.onmessage = c.onopen = c.onclose = null; try { pc.close(); } catch {} alFlujo(id, rodeos.get(id)?.flujo || null); for (const [k, x] of prestados) if (x.de === id || x.a === id) quitarPrestado(k); for (const [k, x] of rodeos) if (x.por === id) quitarRodeo(k); mirar(); alCambio();
  }
  function nuevoPar(id, llamo) {
    const pc = new RTCPeerConnection({ iceServers: servidores(), bundlePolicy: 'max-bundle' }), p = { pc, llamo, desde: ms(), enviado: 0, mensaje: null, caido: 0, llega: 0, n: '', tiene: new Set(), vida: vidas.get(id) }; pares.set(id, p);
    p.rapido = pc.createDataChannel('rapido', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 }); p.fiable = pc.createDataChannel('fiable', { negotiated: true, id: 2 });
    for (const [n, c] of [['rapido', p.rapido], ['fiable', p.fiable]]) c.onmessage = (ev) => {
      const antes = ms() - p.llega; p.llega = ms(); let m; try { m = JSON.parse(ev.data); } catch { return; } if (!m || typeof m !== 'object' || pares.get(id) !== p) return; if (antes > CALLADO) mirar();
      if (m.t === 'pulso') { if (Array.isArray(m.d)) { p.tiene = new Set(m.d); mirar(); } return; }
      if (m.t === 'voz') return vozDeOtro(id, m);
      if (m.t === 'via') { if (typeof m.de !== 'string' || !m.m) return; if (m.a === miId) return alMensaje(m.de, m.m, m.c); if (m.de === id && abierto(m.a, m.c)) enviar(m.a, ev.data, m.c); return; }   // un solo salto: solo se reenvía lo de quien lo escribió
      alMensaje(id, m, n);
    };
    p.fiable.onopen = () => { p.llega = ms(); fallos.delete(id); apunta(`directo con ${id}`); mirar(); pulsar(); alCambio(); cuidar(); }; p.fiable.onclose = () => { if (pares.get(id) === p) cerrarPar(id, 'canal cerrado'); };
    pc.ontrack = (ev) => { p.flujo = ev.streams[0] || new MediaStream([ev.track]); if (!rodeos.has(id)) alFlujo(id, p.flujo); };
    pc.onconnectionstatechange = () => { apunta(`${id} ${pc.connectionState}`); p.caido = pc.connectionState === 'disconnected' ? ms() : 0; if (pc.connectionState === 'connected' && rodeos.has(id)) quitarRodeo(id); alCambio(); };
    return p;
  }
  function ponerPista(p) { const tr = p.pc.getTransceivers()[0]; if (!tr) return; tr.sender.replaceTrack(flujo?.getAudioTracks()[0] || null).catch(() => {}); try { tr.direction = 'sendrecv'; } catch {} }
  // No se espera a tener todas las direcciones: con las de los primeros 400 ms se llama ya, y las que falten van detrás
  const listas = (pc, tope) => new Promise((ok) => { if (pc.iceGatheringState === 'complete') return ok(); const k = setTimeout(ok, tope); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(k); ok(); } }); });
  const direcciones = (sdp) => sdp.split(/\r?\n/).filter((l) => l.startsWith('a=candidate:'));
  async function decir(id, p, tipo) {
    await listas(p.pc, 400); if (pares.get(id) !== p) return; const pone = () => { p.mensaje = { para: id, tipo, n: p.n, sdp: p.pc.localDescription.sdp }; }; pone(); p.enviado = ms(); senalar(p.mensaje); apunta(`${tipo} a ${id}`); const ya = new Set(direcciones(p.mensaje.sdp));
    await listas(p.pc, 4000); if (pares.get(id) !== p) return; pone(); const mas = direcciones(p.mensaje.sdp).filter((l) => !ya.has(l)); if (mas.length) senalar({ para: id, tipo: 'mas', n: p.n, c: mas.map((l) => l.slice(2)) });
  }
  async function llamar(id) {
    const p = nuevoPar(id, true); p.n = Math.random().toString(36).slice(2, 8); p.pc.addTransceiver('audio', { direction: 'sendrecv' }); ponerPista(p);
    try { await p.pc.setLocalDescription(await p.pc.createOffer()); await decir(id, p, 'oferta'); } catch (err) { if (pares.get(id) === p) cerrarPar(id, err.message, true); }
  }
  async function senal(m) {
    if (cerrada || SIN_DIRECTO || m.para !== miId || prohibidos.has(m.de)) return; const id = m.de; let p = pares.get(id);
    try {
      if (m.tipo === 'oferta' && typeof m.sdp === 'string') {
        if (miId < id) return; if (p && p.n === m.n) { if (p.mensaje) senalar(p.mensaje); return; }   // repetida: la misma respuesta
        cerrarPar(id, 'nueva oferta'); p = nuevoPar(id, false); p.n = m.n; p.vida = m.v; p.mas = [];
        await p.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); ponerPista(p); await sumar(p); await p.pc.setLocalDescription(await p.pc.createAnswer()); await decir(id, p, 'respuesta');
      } else if (!p || p.n !== m.n) return;
      else if (m.tipo === 'respuesta' && typeof m.sdp === 'string') { if (p.llamo && p.pc.signalingState === 'have-local-offer' && !p.contestado) { p.contestado = true; p.vida = m.v; await p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); await sumar(p); } }
      else if (m.tipo === 'mas' && Array.isArray(m.c)) { (p.mas ||= []).push(...m.c.slice(0, 40)); await sumar(p); }
    } catch (err) { if (p && pares.get(id) === p) cerrarPar(id, err.message, true); }
  }
  async function sumar(p) { if (!p.pc.remoteDescription || !p.mas) return; for (const c of p.mas.splice(0)) try { await p.pc.addIceCandidate({ candidate: String(c), sdpMid: '0', sdpMLineIndex: 0 }); } catch {} }
  // ---------- la voz por un tercero ----------
  // B no conecta con A, pero C llega a los dos: B se la pide a C, y C le abre una conexión aparte con lo que oye de A. Si falla, el juego ni se entera.
  const rodeos = new Map(), prestados = new Map(), pedidas = new Map(), nuevo = () => new RTCPeerConnection({ iceServers: servidores(), bundlePolicy: 'max-bundle' }), suelta = (x) => { x.pc.ontrack = null; if (x.oye) x.oye.srcObject = null; try { x.pc.close(); } catch {} };
  function quitarRodeo(de) { const x = rodeos.get(de); if (!x) return; rodeos.delete(de); suelta(x); enviar(x.por, JSON.stringify({ t: 'voz', q: 'deja', de }), 'fiable'); const p = pares.get(de); alFlujo(de, p?.flujo || null); alCambio(); }
  function quitarPrestado(k) { const x = prestados.get(k); if (x) { prestados.delete(k); suelta(x); } }
  async function vozDeOtro(id, m) {
    if (typeof m.de !== 'string') return; const k = `${m.de}>${id}`, manda = (o) => enviar(id, JSON.stringify({ t: 'voz', de: m.de, ...o }), 'fiable');
    try {
      if (m.q === 'pide') { const p = pares.get(m.de); if (!p?.flujo || p.pc.connectionState !== 'connected') return; quitarPrestado(k); const x = { pc: nuevo(), de: m.de, a: id }; prestados.set(k, x); if (globalThis.Audio) { x.oye = new Audio(); x.oye.muted = true; x.oye.srcObject = p.flujo; x.oye.play().catch(() => {}); }   // Chrome no saca el sonido de una voz ajena si nadie la escucha
        for (const t of p.flujo.getTracks()) x.pc.addTrack(t, p.flujo); await x.pc.setLocalDescription(await x.pc.createOffer()); await listas(x.pc, 1500); if (prestados.get(k) === x) manda({ q: 'oferta', sdp: x.pc.localDescription.sdp }); }
      else if (m.q === 'deja') quitarPrestado(k);
      else if (m.q === 'oferta') {
        if (pares.get(m.de)?.pc.connectionState === 'connected' || !quiero.includes(m.de)) return manda({ q: 'deja' }); if (rodeos.has(m.de)) quitarRodeo(m.de); const x = { pc: nuevo(), por: id, desde: ms(), flujo: null }; rodeos.set(m.de, x);
        x.pc.ontrack = (ev) => { if (rodeos.get(m.de) !== x) return; x.flujo = ev.streams[0] || new MediaStream([ev.track]); alFlujo(m.de, x.flujo); }; await x.pc.setRemoteDescription({ type: 'offer', sdp: m.sdp }); await x.pc.setLocalDescription(await x.pc.createAnswer()); await listas(x.pc, 1500); if (rodeos.get(m.de) === x) manda({ q: 'respuesta', sdp: x.pc.localDescription.sdp }); apunta(`voz de ${m.de} por ${id}`);
      } else if (m.q === 'respuesta') await prestados.get(k)?.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
    } catch (err) { apunta(`voz por otro: ${err.message}`); quitarPrestado(k); quitarRodeo(m.de); }
  }
  function cuidarVoz(t) {
    for (const [de, x] of rodeos) { const s = x.pc.connectionState; if (!quiero.includes(de) || s === 'failed' || s === 'closed' || (s !== 'connected' && t - x.desde > 10000)) quitarRodeo(de); }
    for (const [k, x] of prestados) if (['failed', 'closed'].includes(x.pc.connectionState)) quitarPrestado(k);
    for (const id of quiero) { if (rodeos.has(id) || abierto(id) || !(fallos.get(id)?.n || prohibidos.has(id)) || t - (pedidas.get(id) ?? -1e9) < 8000) continue; const k = tercero(id); if (k) { pedidas.set(id, t); enviar(k, JSON.stringify({ t: 'voz', q: 'pide', de: id }), 'fiable'); } }
  }
  // cada medio segundo: llamar a quien falte, repetir lo que se pierda y cortar lo que esté muerto
  let ultPulso = 0;
  function pulsar() { ultPulso = ms(); const d = [...pares.keys()].filter((id) => abierto(id)), m = JSON.stringify({ t: 'pulso', d }); for (const [id, p] of pares) if (p.fiable.readyState === 'open' && p.fiable.bufferedAmount < COLA) enviar(id, m, 'fiable'); }
  function cuidar() {
    if (cerrada || SIN_DIRECTO || !globalThis.RTCPeerConnection) return; const t = ms();
    for (const id of [...pares.keys()]) if (!quiero.includes(id)) cerrarPar(id, 'ya no está');
    let llamando = [...pares.values()].filter((p) => p.llamo && p.fiable.readyState !== 'open').length;
    for (const id of quiero) {
      const p = pares.get(id), s = p?.pc.connectionState, open = p?.fiable.readyState === 'open';
      if (p && (s === 'failed' || s === 'closed' || (p.caido && t - p.caido > 5000) || (open && t - p.llega > CORTA) || p.fiable.bufferedAmount > COLA)) cerrarPar(id, `muerto (${s})`, !open);
      else if (p && !open && t - p.desde > INTENTO) cerrarPar(id, `no conecta (${s})`, true);
      if (!pares.has(id)) { if (miId < id && !prohibidos.has(id) && buzon.abiertas() && !(fallos.get(id)?.hasta > t) && llamando < A_LA_VEZ) { llamando++; llamar(id); } } else if (p.llamo && p.mensaje && !p.contestado && t - p.enviado > 1500) { p.enviado = t; senalar(p.mensaje); }
    }
    if (t - ultPulso >= PULSO) pulsar(); mirar(); cuidarVoz(t);
  }
  const parar = latir(cuidar, 500);
  const abierto = (id, c = 'fiable') => { const p = pares.get(id); return !!p && p[c]?.readyState === 'open' && ms() - p.llega < CALLADO; };
  const tercero = (id) => { for (const [k, p] of pares) if (k !== id && p.tiene.has(id) && abierto(k)) return k; return null; };
  // a quién se llega sin el repartidor, y avisar cuando cambia
  function mirar() { if (cerrada) return; const a = new Set(quiero.filter((id) => abierto(id) || tercero(id))), antes = llega; llega = a; for (const id of antes) if (!a.has(id)) alCanal(id, false); for (const id of a) if (!antes.has(id)) alCanal(id, true); }
  function enviar(id, s, canal) { const c = pares.get(id)?.[canal]; if (!c || c.readyState !== 'open') return false; if (canal === 'rapido' && c.bufferedAmount > 60000) return true; if (c.bufferedAmount > COLA) return false; try { c.send(s); return true; } catch { return false; } }
  return {
    conectarCon(ids) { quiero = [...new Set(ids)].filter((i) => i && i !== miId); cuidar(); },
    ponerMicro(f) { flujo = f || null; for (const p of pares.values()) ponerPista(p); },
    directo: (id) => abierto(id) || !!tercero(id), camino: (id) => (abierto(id) ? 'directo' : tercero(id) ? 'rodeo' : 'lento'),
    voz(id) { const p = pares.get(id); return (p && p.pc.connectionState === 'connected') || rodeos.get(id)?.pc.connectionState === 'connected' ? 'si' : (fallos.get(id)?.n || 0) >= 2 || SIN_DIRECTO ? 'no' : 'conectando'; },
    alcance: () => [...llega],
    // manda sin pasar por el repartidor (derecho o por un tercero); false si no se puede
    mandar(id, m, canal = 'fiable') { const s = typeof m === 'string' ? m : JSON.stringify(m); if (abierto(id, canal)) return enviar(id, s, canal); const k = tercero(id); return k ? enviar(k, `{"t":"via","a":${JSON.stringify(id)},"de":${JSON.stringify(miId)},"c":"${canal}","m":${s}}`, canal) : false; },
    porBuzon(m, para) { return buzon.publicar({ ...m, de: miId, v: vida, ...(para && { para }) }); },
    eco: () => buzon.oido() / 1000, despertar() { buzon.despertar(); fallos.clear(); },
    prohibir(id, si = true) { if (si) { prohibidos.add(id); cerrarPar(id, 'prueba'); } else prohibidos.delete(id); },   // pruebas: dos que no pueden conectar derecho
    repartidores: () => buzon.abiertas(), estado: () => ({ repartidores: buzon.abiertas(), pares: Object.fromEntries([...pares].map(([id, p]) => [id, { red: p.pc.connectionState, fiable: p.fiable.readyState, voz: !!p.pc.getReceivers()[0]?.track }])), diario: [...diario] }),
    cerrar() { for (const k of [...rodeos.keys()]) quitarRodeo(k); for (const id of [...pares.keys()]) cerrarPar(id, 'fin'); cerrada = true; parar(); buzon.cerrar(); },
  };
}
