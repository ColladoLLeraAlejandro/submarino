// Las tres paradas: qué hay que traer, cuándo entra el Eco, atracar, zarpar y el objetivo en curso.
import { inundar, sitioLibre, ve, malla, CELDA } from './mapa.js';
import { siguiente, enCapullo } from './noche.js';
import { empiezaVuelta, BOTELLAS } from './vuelta.js';
import { empiezaPerla, abierta, comoGirar, puestas } from './perla.js';
import { empiezaGrieta } from './grieta.js';
import { obliga } from './cuidado.js';
import { gente, apunta, esNoche, destino, PROF, lim, red, dist, azar, entre, elige, suceso, aj, tiene, enPie, nuevoObjeto, dejar, ponerEn, cosaTipo, PARADAS } from './comun.js';
import { ruido, cambia, entraEco, nidoDe } from './eco.js';
import { empiezaTramo, empiezaSubida } from './barco.js';
import { ofrecer, otraOferta, montar, BOTIN_DOBLE } from './mejoras.js';
import { susto, puedeSusto } from './director.js';

const ENTREGA = { carmela: 2, cota400: 2, gemelo: 1, perla: 1, grieta: 0 };
export const DEF = { carmela: 'bateria', cota400: 'cinta', gemelo: 'corazon', perla: 'llave' };
export const pide = (e) => (e.noche ? e.r.pide ?? ENTREGA[e.parada] : ENTREGA[e.parada]);
export const muchos = (e) => !!e.noche && gente(e) > 4;
// Con cinco o seis hay más que traer. Lo que no está en el mapa
const DEMAS = { carmela: { x: 21.6, z: -0.9, y: 0, de: 'obligatorio', tipo: 'bateria', peso: 0.5 }, cota400: { x: 31, z: -0.8, y: 0, de: 'obligatorio', tipo: 'bateria', peso: 0.5 } };
export const botinDe = (e, mapas, id) => (e.r.mas && DEMAS[id] ? [...mapas[id].botin, DEMAS[id]] : mapas[id].botin).filter((b) => !b.solo || e.r.mas);
export const BURRO = [0, 14, 17, 21, 25, 30, 35];     // ruidos gordos que aguanta el Eco fuera del Carmela antes de entrar
export const puertasDe = (m) => Object.fromEntries(m.puertas.filter((p) => p.tipo === 'estanca').map((p) => [p.id, { abierta: p.abierta !== false, golpe: 0, rota: false }]));

export function atracar(e, mapas, id) {
  const vuelta = id === 'vuelta'; if (vuelta) id = 'cota400'; const m = mapas[id], r = e.r; e.fase = 'parada'; e.parada = id; r.energia = { ...e.sub.energia }; e.sub.vel = 0; e.sub.timon = 0; e.sub.energia.motor = 0; e.sub.avance = 1; r.off = 0; e.sub.prof = e.noche ? PROF[id] : e.sub.meta;
  e.puertas = { sub: e.puertas.sub, [id]: (vuelta && r.puertasC) || puertasDe(m) };
  // La caja fuerte, si el mapa la trae: «golpe» es lo que lleva forzado (0..1)
  if (!vuelta && cosaTipo(mapas, id, 'caja')) e.puertas[id].caja = { abierta: false, golpe: 0, rota: false };
  r.gen = false; r.pal = false; r.sacado = false; r.despierto = false; r.tpar = e.t; r.traido = 0; r.entr = 0; r.visto = false; r.tav = e.t + 70; r.diobateria = r.diocinta = r.diocorazon = 0; r.tprog = e.t; r.tpar0 = e.t; r.cog0 = e.cuenta.cogidas || 0;
  e.objetos = e.objetos.filter((o) => o.lugar === 'sub' && !(o.puesto && o.tipo === 'chatarra'));
  if (e.noche) { r.mas = muchos(e); r.pide = vuelta ? (r.mas ? 5 : BOTELLAS) : ENTREGA[id] + (r.mas && ['carmela', 'cota400', 'perla'].includes(id) ? 1 : 0); r.corte = null; r.nerv = 0; if (id === 'perla') empiezaPerla(e, mapas); if (id === 'grieta') empiezaGrieta(e, mapas); }
  if (!vuelta) for (const b of botinDe(e, mapas, id)) {
    const ob = b.de === 'obligatorio'; if (ob && id === 'gemelo') continue; const tipo = ob ? b.tipo || DEF[id] : 'chatarra';
    if (tipo === 'cinta' && cosaTipo(mapas, id, 'cinta')) continue;       // sale de la máquina
    nuevoObjeto(e, { tipo, valor: b.valor ?? (ob ? 0 : 40), peso: b.peso ?? 0.4, lugar: id, x: b.x, z: b.z, y: b.y || 0, ...(tipo === 'bateria' ? { fija: true } : {}) });   // las baterías van atornilladas: hay que soltarlas
  }
  suceso(e, 'atraca', { parada: id });
  const c = e.eco; r.eco = { t0: e.t, burro: 0, n: 0 }; Object.assign(c, { lugar: 'fuera', estado: 'lejos', presa: null, meta: null });
  if (id === 'gemelo' || id === 'grieta') { const n = nidoDe(mapas, id); entraEco(e, mapas, id, n); r.eco.calma = e.t + 25; }
  if (vuelta) empiezaVuelta(e, mapas);
  if (e.noche) { e.jugadores.forEach((j, i) => { if (!j.fuera && j.estado === 'perdido') enCapullo(e, mapas, i, id); }); return; }
  // Los perdidos aparecen en un capullo, a medio camino
  const D = inundar(m, [m.salida]); const sitios = m.escondites.concat(m.botin).map((o) => sitioLibre(m, null, o.x, o.z, 0.35, 1.2)).filter((p) => p && D.en(p.x, p.z) > 7 && D.en(p.x, p.z) < 17);
  e.jugadores.forEach((j, i) => { if (j.estado !== 'perdido') return; const p = sitios.length ? sitios.splice(Math.floor(azar(e) * sitios.length), 1)[0] : m.salida; ponerEn(e, mapas, j, id, p); j.estado = 'capullo'; j.hasta = 0; j.aire = 100; suceso(e, 'vuelve', { i }); });
}
export const entregado = (e) => (e.parada === 'grieta' ? e.r.nerv >= 3 : e.r.entr >= pide(e));
export function puedeZarpar(e) { return e.fase === 'parada' && entregado(e) && e.jugadores.every((j) => !enPie(j) || j.lugar === 'sub') && e.jugadores.some(enPie); }
export function zarpar(e, mapas) {
  if (!puedeZarpar(e)) return false; const era = e.parada; if (e.r.ofr) { e.r.ofr = false; otraOferta(e); } while (e.oferta || e.r.otra > 0) { if (e.oferta) montar(e); else { e.r.otra--; ofrecer(e); } }   // lo ganado no se pierde por no votar
  e.jugadores.forEach((j, i) => { if (!enPie(j) && j.estado !== 'perdido' && j.lugar !== 'sub') { j.estado = 'perdido'; suceso(e, 'perdido', { i }); } });
  if (e.noche && era === 'cota400') { e.r.puertasC = e.puertas[era]; delete e.r.puertasC.caja; }
  e.objetos = e.objetos.filter((o) => o.lugar === 'sub'); delete e.puertas[era]; e.r.despierto = false; e.r.gen = false; suceso(e, 'zarpa');
  (e.cuenta.paradas ||= []).push(Math.round(e.t - e.r.tpar));
  const k = PARADAS.indexOf(era); if (e.modo === 'aprender') { e.fase = 'fin'; e.fin = 'arriba'; suceso(e, 'fin', { como: 'arriba' }); } else if (e.noche) siguiente(e, era, mapas); else if (k === 3) empiezaSubida(e); else empiezaTramo(e, k + 1);
  return true;
}
export function entregar(e, i) {
  const o = dejar(e, i, e.r.est.x, e.r.est.z, 1); if (!o) return false;
  if (['parche', 'extintor', 'campana', 'arpon', 'reclamo'].includes(o.tipo) || (o.tipo === 'chatarra' && !o.valor)) { suceso(e, 'suelta', { i, obj: o.id, fuerte: false }); return true; }
  o.puesto = true; const pu = e.objetos.filter((q) => q.puesto && q.tipo === 'chatarra'); if (pu.length > 4) e.objetos.splice(e.objetos.indexOf(pu[0]), 1);   // en el estante, los últimos
  suceso(e, 'entrega', { obj: o.id }); apunta(e, i, o.tipo === 'chatarra' ? 'valor' : 'entregas', o.tipo === 'chatarra' ? o.valor : 1);
  if (o.tipo === 'chatarra') { e.valor += o.valor; if (o.caja) { delete o.caja; e.cuenta.caja = 1; otraOferta(e); } else e.r.traido += o.valor; } else if (o.tipo === 'corazon' && e.fase !== 'parada') return true; else { e.r.entr++; if (o.valor) { e.valor += o.valor; e.r.traido += o.valor; } e.r['dio' + o.tipo] = (e.r['dio' + o.tipo] || 0) + 1; if (o.tipo === 'corazon') e.r.hubo = 1; if (o.tipo === 'botella') e.noche.aire = red((e.r.entr === 1 ? 0 : e.noche.aire) + o.aire / 100 / pide(e)); if (o.tipo === 'bateria') e.sub.bateria = Math.min(100, e.sub.bateria + 40); if (entregado(e) && !e.oferta && e.parada !== 'gemelo' && !e.noche?.vuelta && e.modo !== 'aprender') { e.r.ofr = true; } }
  return true;
}
export function pasoParada(e, dt, mapas) {
  if (e.fase !== 'parada') return; const c = e.eco, r = e.r, t = e.t - r.tpar, id = e.parada, n = gente(e), dentro = e.jugadores.filter((j) => enPie(j) && j.lugar === id);
  if (r.ofr) { r.ofr = false; if (e.oferta) r.otra = (r.otra || 0) + 1; else ofrecer(e); }
  if (r.otra > 0 && !e.oferta && e.t > (r.tmo ?? 0) + 1) { r.otra--; ofrecer(e); }
  if (!r.dob && e.oferta && r.traido >= BOTIN_DOBLE[n]) { r.dob = id; otraOferta(e); } if (r.dob && r.dob !== id) r.dob = null;
  if (entregado(e)) r.tfin ??= red(e.t, 10); else r.tfin = null;
  if (id === 'carmela') {
    // Se deja ver una vez, de refilón, sin entrar
    if (!r.visto && dentro.length && (r.entr || e.objetos.some((o) => o.tipo === 'bateria' && o.de != null) || t > 110) && puedeSusto(e)) { const j = elige(e, dentro), p = refilon(e, mapas, j); if (p) { r.visto = true; suceso(e, 've', { lugar: id, x: p.x, z: p.z }); susto(e); } }
    if (c.lugar === 'fuera' && e.modo !== 'aprender' && dentro.length && (r.eco.burro >= BURRO[n] || (t > 330 && !e.noche))) entrar(e, mapas, dentro);
    else if (c.lugar === id && c.estado === 'ronda' && e.t - Math.max(r.eco.tEntra || 0, r.eco.tOye || 0) > 25) { c.meta = null; cambia(e, 'huye'); r.eco.burro = 0; }
  } else if (id === 'perla' && c.lugar === 'fuera' && dentro.length && t > 55) entrar(e, mapas, dentro);
  else if (id === 'cota400' && c.lugar === 'fuera' && dentro.length && (e.noche ? t > 140 || (r.gen && e.t > r.tgen + 25) : t > 95 || (r.gen && t > r.tgen + 8))) entrar(e, mapas, dentro);
  // La fosa aprieta a quien se entretiene
  const lim_ = e.noche ? 780 : id === 'carmela' ? 300 : 420; if (t > lim_ && e.modo !== 'aprender') { e.sub.casco = Math.max(e.noche ? Math.min(45, e.sub.casco) : 1, e.sub.casco - dt * 0.05); if (e.t > (r.tcr || 0)) { r.tcr = e.t + entre(e, 14, 24); suceso(e, 'casco', { u: red(azar(e)), fuerza: 0.5 }); } }
  // El corazón late mientras se lleva encima: se oye a 4 m. En el suelo, calla; y en pleno roce, de quien sea, también: si no, quedarse quieto no salvaría
  if (r.despierto && e.t > (r.tlat || 0)) { r.tlat = e.t + 2.6; const o = e.objetos.find((q) => q.tipo === 'corazon'); if (o && o.de != null && !r.eco.roce) { const p = e.jugadores[o.de]; ruido(e, mapas, p.lugar, p.x, p.z, 4, 'corazon', { calla: true }); } }
}
function entrar(e, mapas, dentro) {   // por la entrada más apartada de la gente
  const l = mapas[e.parada].entradas.slice().sort((a, b) => Math.min(...dentro.map((j) => dist(j, b))) - Math.min(...dentro.map((j) => dist(j, a))));
  entraEco(e, mapas, e.parada, l[0]); e.r.eco.calma = e.t + 6; suceso(e, 'ruido', { lugar: e.parada, x: l[0].x, z: l[0].z, m: 14, de: 'eco' });
}
function refilon(e, mapas, j) {
  const m = mapas[j.lugar], g = malla(m), l = []; for (let k = 0; k < g.g.length; k += 3) if (g.g[k] === 1) { const p = { x: g.x0 + (k % g.w) * CELDA, z: g.z0 + ((k / g.w) | 0) * CELDA }, d = dist(p, j); if (d > 4.5 && d < 10 && ve(m, e.puertas[j.lugar], j, p)) l.push(p); }
  return l.length ? elige(e, l) : null;
}

// Objetivo en curso: una línea
// Lo obligatorio que ya está a bordo pero por el suelo (la llave no: se gasta abajo)
export const aBordo = (e) => e.objetos.find((o) => o.lugar === 'sub' && o.de == null && !o.puesto && o.tipo !== 'llave' && obliga(o));
export function objetivo(e) {
  const O = (id, hecho = 0, total = 1) => ({ id, hecho, total }), r = e.r, c = e.eco;
  if (e.fase === 'fin') return O('fin', 1);
  if (e.fase === 'caida') return O('caida');
  if (e.noche && e.fase === 'subida' && r.ff && r.ff < 4) return r.ff === 3 ? O('tapa') : r.ff === 2 ? O('echar') : O('decidir');
  if (e.fase === 'subida') return e.r.lastre ? (c.estado === 'golpea' ? O('espantar') : O('subir', Math.round(e.sub.avance * 100), 100)) : O('lastre');
  if (e.fase === 'bajada') {
    if (r.abordaje === 'dentro') return O('echar'); if (r.abordaje === 'agua') return O('tapa');
    if (c.estado === 'golpea' && c.lugar === 'fuera') return O('silencio');
    return O('baliza', Math.round(e.sub.avance * 100), 100);
  }
  const cap = e.jugadores.filter((j) => !j.fuera && j.estado === 'capullo'); if (cap.length && gente(e) > 1) return O('rescatar', 0, cap.length);
  const cj = e.puertas[e.parada]?.caja; if (entregado(e) && !puedeZarpar(e) && cj && !cj.abierta) return O('caja');
  if (entregado(e)) return puedeZarpar(e) ? (e.oferta && !Object.keys(e.votos).length ? O('mejora') : O('zarpar')) : O('volver', e.jugadores.filter((j) => enPie(j) && j.lugar === 'sub').length, e.jugadores.filter(enPie).length);
  if (e.noche && aBordo(e)) return O('estante'); if (e.noche && e.sub.tapa) return O('abretapa'); if (e.noche?.vuelta) return O('botellas', r.entr, pide(e));
  if (e.parada === 'perla') { const P = e.puertas.perla; return abierta(e) ? O('cofre', r.entr, pide(e)) : O(P['cerradura-a']?.puesta && P['cerradura-b']?.puesta ? comoGirar(e) : 'llaves', +!!P['cerradura-a']?.puesta + +!!P['cerradura-b']?.puesta, 2); }
  if (e.parada === 'grieta') return O('nervios', r.nerv, 3);
  if (e.parada === 'carmela') return O('baterias', r.entr, pide(e));
  if (e.parada === 'cota400') return r.gen ? O('cintas', r.entr, pide(e)) : O('generador');
  return r.pal ? (r.despierto ? O('huir') : O('corazon')) : O('palanca');
}
export const TEXTO = {
  llaves: 'Dos llaves para la cámara', girar: 'Girad una cada uno, casi a la vez', girarsolo: 'Gira las dos: aguantan 40 segundos', girarotro: 'Hace falta otro: que baje a girar la segunda', cofre: 'Sacad el cofre', nervios: 'Cortad los nervios del barco',
  estante: 'Está a bordo: dejadlo en el estante', abretapa: 'Abrid la tapa: palanca del pozo', botellas: 'Traed las botellas de aire', decidir: 'Tirad el corazón, o aguantad', caida: '',
  baliza: 'Seguid la baliza', silencio: 'Silencio: que se suelte', echar: 'Llevadlo al pozo con ruido', tapa: '¡Cerrad la tapa!', baterias: 'Traed las baterías', generador: 'Arrancad el generador', cintas: 'Traed la cinta y la batería',
  palanca: 'Soltad la palanca', corazon: 'Arrancad el corazón', huir: 'Al barco con el corazón', rescatar: 'Abrid el capullo', volver: 'Volved al barco', caja: 'Volved, o forzad la caja', mejora: 'Elegid una mejora', zarpar: 'Zarpad desde el timón', lastre: 'Soltad el lastre', espantar: 'Un ping: que se suelte', subir: 'Arriba', fin: '',
  'a-timon': 'Siéntate al timón', 'a-ping': 'Lanza un ping', 'a-rumbo': 'Pon rumbo a la baliza', 'a-averia': 'Tapa la vía de agua', 'a-energia': 'Enciende la bomba', 'a-agacha': 'Agáchate y anda sin ruido', 'a-esconder': 'Viene algo. Escóndete y no te muevas', 'a-tapa': 'Abre la tapa del pozo', 'a-bajar': 'Baja por el pozo',
};
export function textoObjetivo(e) { const o = e.objetivo, t = TEXTO[o.id] ?? ''; return o.total > 1 && o.total < 10 ? `${t} (${o.hecho}/${o.total})` : t; }
