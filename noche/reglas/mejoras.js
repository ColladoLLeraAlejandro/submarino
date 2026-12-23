// Mejoras: tras cada parada, una de tres por votación en el banco del pozo. Con buen botín, dos.
import { suceso, elige, nuevoObjeto, enPie } from './comun.js';
export const MEJORAS = {
  foco: 'faro grande: se ven las paredes y los choques duelen la mitad', cerrojos: 'las puertas del barco aguantan el triple', arpon: 'un tiro que lo aturde 8 segundos', sordina: 'el motor suena la mitad',
  radio: 'pitido en la voz del buzo que el Eco no imita', tanque: 'casi el doble de aire', botiquin: 'se rescata en la mitad de tiempo', campana: 'dos boyas con campana que sirven de cebo',
};
export const BOTIN_DOBLE = [0, 110, 170, 230, 280, 290, 300];   // valor traído en una parada para elegir dos veces
export function ofrecer(e) {
  const l = Object.keys(MEJORAS).filter((m) => !e.mejoras.includes(m)); if (!l.length) return;
  const o = []; while (o.length < 3 && l.length) o.push(l.splice(l.indexOf(elige(e, l)), 1)[0]);
  e.oferta = o; e.votos = {}; e.r.tof = e.t; suceso(e, 'oferta');
}
// Una votación más: ahora mismo, o detrás de la que esté abierta
export function otraOferta(e) { if (e.oferta || e.r.otra > 0) e.r.otra = (e.r.otra || 0) + 1; else ofrecer(e); }
export function votar(e, i, id) { if (!e.oferta || !e.oferta.includes(id)) return false; e.votos[i] = id; return true; }
export function pasoMejoras(e) {
  if (!e.oferta) return; const v = Object.values(e.votos), vivos = e.jugadores.filter(enPie).length;
  if (v.length && (v.length >= vivos || e.t - e.r.tof > 60)) montar(e);
}
export function montar(e) {   // la más votada; en empate, la primera de la oferta
  const n = (m) => Object.values(e.votos).filter((x) => x === m).length, m = e.oferta.slice().sort((a, b) => n(b) - n(a))[0];
  e.oferta = null; e.votos = {}; e.mejoras.push(m); suceso(e, 'mejora', { id: m });
  if (m === 'arpon') nuevoObjeto(e, { tipo: 'arpon', peso: 0.3, ...e.r.est }); if (m === 'campana') { nuevoObjeto(e, { tipo: 'campana', peso: 0.2, ...e.r.est }); nuevoObjeto(e, { tipo: 'campana', peso: 0.2, ...e.r.est }); }
  e.r.tmo = e.t;   // si queda otra votación, sale un segundo después: así el banco ve que esta ha acabado
}
