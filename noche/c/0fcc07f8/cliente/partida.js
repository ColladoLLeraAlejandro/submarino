// Una sala y su partida. Manda uno (lleva las reglas, 20 pasos por segundo, y reparte); los demás dicen lo que hacen y reciben.
//   Sin repartidor (derecho o por un tercero, red.js): canal rápido, foto { t:'r' } de jugadores, eco y barco 20 veces por segundo (solo lo que
//   cambia respecto a la foto entera de cada segundo, que va por el fiable); canal fiable,
//   { t:'d' } numerados con lo demás que haya cambiado (delta.js) y los sucesos. Camino lento (repartidor MQTT): lo mismo junto, { t:'rd' }, 6 veces
//   por segundo, y acciones con acuse. A quien le falte un número pide el estado entero ({ t:'pido' } → { t:'todo' }).
// QUIÉN MANDA. Cada mando lleva un número (sala.mandato) que solo sube. Si el que manda se calla o se va, el siguiente de la lista pregunta a los
//   demás ({ t:'quien' } → { t:'soy' }) y, si nadie lo oye, sigue él con el estado que ya tiene, que es completo (e.r incluido). Si aparecen dos a la
//   vez, gana el que tiene más gente; a igualdad, el mandato mayor (mejor()); el otro pasa a invitado. Quien despierta de un parón largo pregunta antes de mandar.
import { crearRed, latir } from './red.js';
import { dif, poner, copia, corto, ponCorto } from './delta.js';
import { crearSuavizado } from './suavizar.js';
import { mirarListos } from './listos.js';
export { latir };

const reloj = () => performance.now() / 1000, VIVAS = ['jugadores', 'eco', 'sub', 't', 'director', 'sucesos'];
export const LETRAS = 'BCDFGHJKLMNPRSTVXZ', MAX = 6, AUSENTE_S = 6, TRAJES = 6;
// Segundos: SOSPECHA sin oír al que manda, se pregunta · MUDO, se le releva · PARON, el propio ordenador se ha dormido · FRESCO, hace nada que se le oyó
export const SOSPECHA = 3, MUDO = 4.5, PARON = 4, FRESCO = 5, LENTO_S = 0.16;
export const codigoNuevo = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => LETRAS[n % LETRAS.length]).join('');
export const limpiarCodigo = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
export const limpiarNombre = (s) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 14) || 'Marinero';
const llano = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export function trajeLibre(jugadores, quiero, menos) { const usados = new Set(jugadores.filter((j) => j !== menos).map((j) => j.traje)); const q = Number.isInteger(quiero) ? ((quiero % TRAJES) + TRAJES) % TRAJES : 0; for (let k = 0; k < TRAJES; k++) if (!usados.has((q + k) % TRAJES)) return (q + k) % TRAJES; return q; }
const POS = ['x', 'z', 'rot', 'mira', 'voz'], ACCION = /^[a-z]{2,16}$/;   // qué acciones hay lo saben las reglas (aplicar rechaza las que no conoce); aquí solo la forma
// Lo que llega de fuera se mira antes de dárselo a las reglas
export function accionValida(a) { if (!a || typeof a !== 'object' || typeof a.t !== 'string' || !ACCION.test(a.t)) return false; for (const k in a) if (typeof a[k] === 'number' && !Number.isFinite(a[k])) return false; if (a.t === 'pos' && !POS.every((k) => a[k] == null || Number.isFinite(a[k]))) return false; if (a.v != null && !Number.isFinite(a.v)) return false; if (a.dt != null) a.dt = Math.max(0, Math.min(0.5, Number(a.dt) || 0)); return true; }
// Entre dos que creen mandar, ¿gana a? Los dos hacen la misma cuenta
export function mejor(a, b) {
  if (!a.aislado !== !b.aislado) return !a.aislado; if (a.mandato === b.mandato) return a.anfitrion < b.anfitrion;   // lo han cogido a la vez
  const ga = a.gente || 1, gb = b.gente || 1; return ga !== gb ? ga > gb : a.mandato > b.mandato;
}

// ================= la versión =================
// La de version.json (commit y fecha), leída una sola vez al cargar: si se publica otra a mitad, quien está jugando ni se entera. Solo juegan juntas las iguales.
let version = null; const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export async function leerVersion(traer = (u) => fetch(u, { cache: 'no-store' })) {
  for (let k = 0; k < 3; k++) { try { const r = await traer(new URL('../version.json', import.meta.url).href); if (r.status === 404) return { v: 'desarrollo', f: 0 }; if (r.ok) { const x = await r.json(); return { v: String(x.commit || x.version || 'desarrollo').slice(0, 40), f: Date.parse(x.fecha) || 0 }; } } catch {} await espera(700); } return { v: 'desarrollo', f: 0 };
}
const DE_VERSION = globalThis.document ? leerVersion().then((x) => (version = x)) : (version = { v: 'desarrollo', f: 0 });
export const versionDelJuego = () => DE_VERSION;
export const OTRA_VERSION = 'Tienes otra versión del juego. Recarga la página (Ctrl+Mayús+R).';

// ================= la noche guardada =================
// Todos la guardan en su navegador (unos 20 KB cada 10 s). Vale 14 días. Con ?noche=0 en las pruebas no se guarda.
const NOCHE = 'submarino2-noche', VUELTA = 'submarino2-partida', DIAS = 14 * 864e5;
const salaBuena = (s) => !!s && typeof s === 'object' && Array.isArray(s.jugadores) && s.jugadores.length > 0 && s.jugadores.length <= MAX && s.jugadores.every((j) => j && typeof j === 'object' && typeof j.nombre === 'string' && typeof j.id === 'string') && typeof s.codigo === 'string';
const num = Number.isFinite, estadoBueno = (e) => !!e && typeof e === 'object' && e.v === 2 && num(e.t) && typeof e.fase === 'string' && !e.fin && Array.isArray(e.jugadores) && e.jugadores.length > 0 && e.jugadores.every((j) => j && num(j.x) && num(j.z) && typeof j.lugar === 'string') && !!e.eco && !!e.sub && !!e.r && !!e.puertas && Array.isArray(e.objetos) && Array.isArray(e.averias) && Array.isArray(e.sucesos);
function leerNoche() { try { const g = JSON.parse(localStorage.getItem(NOCHE)); if (!g || g.v !== 1 || !num(g.cuando) || Date.now() - g.cuando > DIAS || !salaBuena(g.sala) || !estadoBueno(g.e) || g.e.jugadores.length > g.sala.jugadores.length || !num(g.yo) || !g.sala.jugadores[g.yo] || (g.mala && g.mala === version?.v)) return null; return g; } catch { return null; } }
export function nocheGuardada() { const g = leerNoche(); if (!g) return null; const r = g.resumen || {}; return { codigo: g.sala.codigo, cuando: g.cuando, solo: !!g.solo, otraVersion: !!version && g.ver !== version.v, resumen: { paso: num(r.paso) ? r.paso : 1, total: num(r.total) ? r.total : 1, lugar: String(r.lugar || ''), nombres: g.sala.jugadores.map((j) => j.nombre) } }; }
export function borrarNoche() { try { localStorage.removeItem(NOCHE); } catch {} }

export function crearPartida({ reglas, mapas, miId, nombre, traje, alCambio = () => {}, alFlujo = () => {}, alEchar = () => {}, alAviso = () => {}, prisa = 1, ver = null }) {
  const mia = () => ver || version, P = { avisoVersion: '', porque: '', sala: null, e: null, yoI: -1, anfitrion: false, solo: false, red: null, vuelta: 0, suave: crearSuavizado(), conectado: false, listo: { resto: true, cine: false } };
  const listos = new Map(), visto = new Map(), oido = new Map(), sigue = new Map(), k0 = new Map(), memoria = new Map(), directos = new Set(), dudas = new Map(), fuera = new Map(), sordos = new Map();   // sordos: el camino parece abierto y no les llega nada
  let pide = null, parar = null, micro = null, reserva = null, tic0 = 0, maxMandato = 0, dentroDesde = 0;
  // del que manda: la última foto repartida, el número del último cambio, y los cambios que esperan a salir por el camino lento
  let base = null, viva = null, nViva = 0, tViva = 0, nSuceso = 0, nd = 0, lentos = [], ultRapido = 0, ultFiable = 0, ultSala = 0, ultLento = 0, ultGuarda = 0, ultNoche = 0, ultRespuesta = 0, antes = 0, resto = 0, duda = null, apagon = null, contesto = new Map();
  // del que no: cuándo se oyó al que manda, si se ha despedido, qué cambio toca y cuáles han llegado antes de tiempo
  let llego = 0, ido = false, pista = -99, sos = null, kd = 0, falta = false, hueco = 0, adelantados = new Map(), fotos = new Map(), pidio = 0, acuses = {}, pendientes = [], kAcc = Date.now(), holaT = 0, desdeEntrar = 0, desdeRed = 0, ultCuida = 0;
  const cambia = (que) => alCambio(que), otros = () => P.sala.jugadores.filter((j) => j.id !== miId);
  const poneYo = () => { P.yoI = P.sala.jugadores.findIndex((j) => j.id === miId); };
  const conectar = () => P.red?.conectarCon([P.sala.anfitrion, ...P.sala.jugadores.filter((j) => !j.ausente).map((j) => j.id)]);
  const aTodos = (m) => { for (const id of P.red?.alcance() || []) P.red.mandar(id, m); };

  // ================= quien manda =================
  const gente = () => { const t = reloj(); return 1 + otros().filter((j) => sigue.get(j.id) === miId && t - (oido.get(j.id) ?? -99) < FRESCO).length; };
  const salaPublica = () => { P.sala.gente = gente(); return { ...P.sala, jugadores: P.sala.jugadores.map((j) => ({ ...j })) }; };
  function difundirSala() { if (mia()) P.sala.ver = mia().v; if (duda) return cambia('sala'); ultSala = reloj(); P.sala.n = (P.sala.n || 0) + 1; const m = { t: 'sala', sala: salaPublica() }, s = JSON.stringify(m); for (const j of otros()) P.red?.mandar(j.id, s); P.red?.porBuzon(m); conectar(); cambia('sala'); }
  const vivas = () => ({ director: copia(P.e.director), jugadores: copia(P.e.jugadores), eco: copia(P.e.eco), sub: copia(P.e.sub) }), rapida = (h) => ({ h, te: P.e.t, vuelta: P.vuelta, k: nd, b: nViva, p: corto(viva, vivas()) });
  const quieto = () => { const r = {}; for (const k of Object.keys(P.e)) if (!VIVAS.includes(k) && k[0] !== '_') r[k] = P.e[k]; return copia(r); };
  const entero = () => ({ t: 'todo', h: reloj(), vuelta: P.vuelta, k: nd, sala: salaPublica(), e: { ...structuredClone(base), ...viva, t: P.e.t, sucesos: copia(P.e.sucesos) }, ac: Object.fromEntries(k0) });
  const ponBase = () => { base = quieto(); viva = vivas(); nViva = nd; tViva = reloj(); nSuceso = P.e.sucesos.at(-1)?.n || 0; };
  function repartirFiable(foto = false) {
    if (!P.e || !P.red) return; ultFiable = reloj(); const q = quieto(), d = dif(base, q), s = P.e.sucesos.filter((x) => x.n > nSuceso); foto ||= ultFiable - tViva > 1; if (!d && !s.length && !foto) return;
    base = q; if (s.length) nSuceso = s.at(-1).n; const x = { k: ++nd, d, s: s.length ? copia(s) : undefined }; if (foto) { const v = vivas(); x.b = corto(viva, v) || {}; viva = v; nViva = nd; tViva = ultFiable; } const m = JSON.stringify({ t: 'd', vuelta: P.vuelta, ...x }); for (const id of directos) P.red.mandar(id, m); if (hayLentos()) { lentos.push(x); if (lentos.length > 60) lentos.shift(); } else lentos = [];
  }
  const sordo = (id) => reloj() - (sordos.get(id) ?? -99) < 3, hayLentos = () => otros().some((j) => !j.ausente && (!directos.has(j.id) || sordo(j.id)));
  function repartir(ahora) {
    if (!P.red) return;
    if (P.e) {
      if (ahora - ultRapido >= 0.045) { ultRapido = ahora; if (directos.size) { const m = JSON.stringify({ t: 'r', ...rapida(ahora) }); for (const id of directos) P.red.mandar(id, m, 'rapido'); } }
      if (ahora - ultFiable >= 0.1) repartirFiable();
      if (ahora - ultLento >= LENTO_S && hayLentos()) { ultLento = ahora; P.red.porBuzon({ t: 'rd', ...rapida(ahora), ds: lentos, ac: Object.fromEntries(k0) }); lentos = []; }
    }
    if (ahora - ultSala > 2) difundirSala();
  }
  const avisaSala = () => (P.red ? difundirSala() : cambia('sala'));
  function esperar(ahora) {
    const r = mirarListos(P.sala.jugadores, listos, pide.desde, ahora); pide.desde = r.desde; if (r.ya) { const { modo } = pide; pide = null; P.sala.espera = null; P.sala.cine = r.cine; return arrancar(modo); }
    const x = r.faltan.join('|'); if (!P.sala.espera || P.sala.espera.faltan.join('|') !== x) { P.sala.espera = { faltan: r.faltan, modo: pide.modo }; avisaSala(); }
  }
  function paso(ahora) {
    const dt = Math.min(0.5, ahora - antes); antes = ahora; if (duda) return dudar(ahora);
    if (P.red && sinRed(ahora)) return;
    if (pide) esperar(ahora); else if (P.sala.fase === 'jugando') { const { cine } = mirarListos(P.sala.jugadores, listos, null, ahora); if (cine !== P.sala.cine) { P.sala.cine = cine; if (P.red) difundirSala(); } }
    if (P.sala.fase === 'jugando' && P.e && !P.pausada) {
      resto = Math.min(resto + dt * prisa, 0.5 * prisa); let n = 0;
      while (resto >= 0.05) { resto -= 0.05; n++; llevarAusentes(); reglas.paso(P.e, 0.05, mapas); if (P.e.fin) { P.sala.fase = 'fin'; resto = 0; borrarSuNoche(); repartirFiable(); if (P.red) difundirSala(); else cambia('sala'); break; } }
      if (n) P.suave.meter(ahora, { jugadores: copia(P.e.jugadores), eco: copia(P.e.eco), sub: copia(P.e.sub) }, ahora);
    }
    if (P.red) {
      for (const j of otros()) { const a = ahora - (visto.get(j.id) ?? -99) > AUSENTE_S; if (a !== !!j.ausente) { j.ausente = a; if (a) fuera.set(j.id, ahora); difundirSala(); } }
      if (P.sala.fase === 'sala') { const n = P.sala.jugadores.length; P.sala.jugadores = P.sala.jugadores.filter((j) => j.id === miId || ahora - (visto.get(j.id) ?? -99) < 25 || (j.ausente && ahora - (fuera.get(j.id) ?? 0) < 19)); if (n !== P.sala.jugadores.length) { poneYo(); difundirSala(); } }
    }
    repartir(ahora);
  }
  // Todos callados a la vez y ni siquiera vuelve lo que uno publica: el que se ha quedado sin internet soy yo. Se espera un poco sin avanzar (los demás siguen por su cuenta) y al volver se pregunta quién manda.
  function sinRed(ahora) {
    const eco = Math.max(P.red.eco(), ...[...oido.values()]);
    if (!apagon) { if (ahora - eco > SOSPECHA && otros().some((j) => !j.ausente)) { apagon = { t: ahora }; P.sinAnf = true; P.red.despertar(); cambia('sala'); } return !!apagon; }
    if (apagon.paso) { if (ahora - eco < 2) { apagon = null; preguntar(ahora); } return false; }
    if (ahora - eco < 2) { apagon = null; P.sinAnf = false; preguntar(ahora); cambia('sala'); return true; }
    if (ahora - apagon.t > 20) { apagon.paso = true; P.sinAnf = false; P.sala.aislado = true; cambia('sala'); return false; }   // sigue solo; cuando vuelva la red, cede ante quien haya seguido con ella
    if (ahora - ultSala > 2) { ultSala = ahora; P.red.porBuzon({ t: 'quien', k: 'x' }); } return true;
  }
  // ¿sigo mandando yo? Hasta saberlo no se avanza ni se reparte
  function preguntar(ahora) { duda = { hasta: ahora + 2.5, t: 0, k: Math.random().toString(36).slice(2, 8), otro: false }; dudar(ahora); }
  function dudar(ahora) {
    if (ahora - duda.t > 0.8) { duda.t = ahora; const m = { t: 'quien', k: duda.k, mandato: P.sala.mandato }; aTodos(m); P.red.porBuzon(m); }
    if (ahora < duda.hasta || !P.red.repartidores() && ahora < duda.hasta + 6 && otros().some((j) => !j.ausente)) return; acabarDuda(ahora);
  }
  function acabarDuda(ahora) { duda = null; resto = 0; if (ahora - P.red.eco() < 3) delete P.sala.aislado; for (const j of otros()) if (!j.ausente) visto.set(j.id, Math.max(visto.get(j.id) ?? -99, ahora - 2)); difundirSala(); if (P.e) repartirFiable(true); for (const id of [...directos]) if (P.e) P.red.mandar(id, entero()); }
  // A quien no está: si las reglas saben (ausenta), a su litera y sin contar; si no, lo lleva la máquina hasta que vuelva
  function llevarAusentes() {
    P.sala.jugadores.forEach((s, i) => {
      const j = P.e.jugadores[i]; if (!j) return;
      if (reglas.ausenta && !P.solo) { if (!!s.ausente !== !!j.fuera) try { reglas.ausenta(P.e, i, !!s.ausente, mapas); if (!!s.ausente !== !!j.fuera) j.fuera = !!s.ausente; } catch (err) { avisaUna('ausenta', err); } if (s.ausente) return; }
      if (!reglas.llevarBot || (!s.ausente && !(P.bots && i === P.yoI))) return; let m = memoria.get(i); if (!m) memoria.set(i, m = {});
      try { reglas.llevarBot(P.e, i, mapas, m, P.nivelBot || 'sabe', 0.05); } catch (err) { avisaUna('el bot', err); }
    });
  }
  const dichos = new Set(); function avisaUna(que, err) { if (!dichos.has(que)) { dichos.add(que); console.warn(`[cliente] falla ${que} de las reglas`, err); } }

  // Alguien llama a la puerta. ¿Es de aquí (mismo id, o mismo nombre con el sitio vacío)? Si no, sitio nuevo; con la partida empezada, si las reglas saben
  function sitio(de, m, ahora) {
    const J = P.sala.jugadores, n = limpiarNombre(m.nombre), igual = (j) => llano(j.nombre) === llano(n) || (!!m.sitio && j.nombre === m.sitio && llano(j.nombre).startsWith(llano(n)));
    const ocupa = (v) => { const viejo = J[v].id; directos.delete(viejo); for (const q of [visto, oido, sigue, fuera, listos, k0, dudas]) if (q !== listos || viejo !== de) q.delete(viejo); J[v].id = de; J[v].ausente = false; memoria.delete(v); dudas.delete(de); return v; };
    const vacio = J.findIndex((j) => j.id !== miId && j.ausente && igual(j)); if (vacio >= 0) return ocupa(vacio);
    const lleno = J.findIndex(igual);
    if (lleno >= 0) {   // ese nombre está. Puede ser él, que ha vuelto tan deprisa que aún no se nota, u otra persona: se mira si el de dentro sigue dando señales
      const d = dudas.get(de) || { t: ahora }; dudas.set(de, d); if (J[lleno].id !== miId && ahora - (oido.get(J[lleno].id) ?? -99) > 3) return ocupa(lleno); if (J[lleno].id !== miId && ahora - d.t < 3.5) return -2;
    }
    let libre = n; for (let k = 2; J.some((j) => llano(j.nombre) === llano(libre)); k++) libre = `${n.slice(0, 12)} ${k}`;
    if (J.length >= MAX) {   // llena, pero alguien se fue hace rato: se queda con su sitio
      const v = J.findIndex((j) => j.id !== miId && j.ausente && ahora - (fuera.get(j.id) ?? ahora) > 60); if (v < 0) return 'La sala está llena.'; ocupa(v); J[v].nombre = libre; const j = P.e?.jugadores[v]; if (j) j.nombre = libre; return v;
    }
    const t = trajeLibre(J, m.traje);
    if (P.e && P.sala.fase === 'jugando') {
      if (!reglas.entra) return 'Ya se han sumergido. Espera a que suban.'; let i = -1; const k = P.e.jugadores.length; if (k !== J.length) return 'Ya se han sumergido. Espera a que suban.';
      try { i = reglas.entra(P.e, { id: k, nombre: libre, traje: t }, mapas); } catch (err) { avisaUna('entra', err); } if (i !== k) { if (P.e.jugadores.length > k) P.e.jugadores.length = k; return 'Ahora no se puede entrar. Prueba en un momento.'; }
    } else if (P.e) return 'La partida acaba de terminar. Espera a que vuelvan a la sala.';
    J.push({ id: de, nombre: libre, traje: t }); return J.length - 1;
  }
  function recibirAnf(de, m) {
    let i = P.sala.jugadores.findIndex((j) => j.id === de); const ahora = reloj();
    if (m.t === 'hola') {
      if (m.ver !== mia().v) return otraVersion(de, m); if (duda) return;
      if (m.rt > (P.e?.t ?? Infinity) + 3 && m.rv === P.vuelta && gente() === 1) return P.red.porBuzon({ t: 'abre', mandato: P.sala.mandato }, de);   // los dos la teníamos guardada, y él va más adelante: que la abra él
      if (i < 0) { const s = sitio(de, m, ahora); if (s === -2) return; if (typeof s === 'string') return P.red.porBuzon({ t: 'no', porque: s }, de); i = s; }
      visto.set(de, ahora); P.sala.jugadores[i].ausente = false; difundirSala(); if (P.e && !directos.has(de)) mandarEntero(de); return;
    }
    if (i < 0) { if (m.t === 'aqui' && m.anf === miId && !duda) P.red.porBuzon({ t: 'sala', sala: salaPublica() }, de); return; }
    if (m.t === 'soy') { if (duda && m.k === duda.k) { if (m.mandato > P.sala.mandato) duda.hasta = Math.max(duda.hasta, ahora + 3); else if (m.anf === miId) { visto.set(de, ahora); acabarDuda(ahora); } } return; }
    if (m.t !== 'aqui' || m.anf === miId || !m.anf) visto.set(de, ahora); if (P.sala.jugadores[i].ausente && visto.get(de) === ahora) { P.sala.jugadores[i].ausente = false; difundirSala(); }
    if (m.t === 'traje') { P.sala.jugadores[i].traje = trajeLibre(P.sala.jugadores, m.traje, P.sala.jugadores[i]); return difundirSala(); }
    if (m.t === 'aviso') { P.avisar(m.o, i); return; }
    if (m.t === 'pido') { if (m.sordo) sordos.set(de, ahora); return mandarEntero(de); }
    if (m.t === 'a') {
      if (m.k != null) { if (m.k <= (k0.get(de) || 0)) return; k0.set(de, m.k); }   // repetida
      if (duda || P.sala.fase !== 'jugando' || !P.e || m.vuelta !== P.vuelta || !accionValida(m.a)) return;
      hacerDe(i, m.a);
    }
  }
  // Nunca se mezclan versiones. Se le dice a quien llama y, si el atrasado soy yo, también aquí
  const avisados = new Map(); function otraVersion(de, m) {
    const t = reloj(); if (t - (avisados.get(de) ?? -9) < 2) return; avisados.set(de, t); const yo = mia(), viejo = m.vf && yo.f && m.vf > yo.f, el = limpiarNombre(m.nombre), quien = P.sala.jugadores[P.yoI].nombre;
    P.red.porBuzon({ t: 'no', ver: yo.v, porque: viejo ? `${quien} tiene una versión anterior del juego: que recargue la página (Ctrl+Mayús+R). Después, vuelve a entrar.` : OTRA_VERSION }, de);
    P.avisoVersion = viejo ? `${el} no puede entrar: tienes una versión anterior del juego. Recarga la página (Ctrl+Mayús+R); la sala y la noche se guardan.` : `${el} no puede entrar: tiene otra versión del juego. Que recargue la página (Ctrl+Mayús+R).`; cambia('version'); setTimeout(() => { if (reloj() - avisados.get(de) > 11) { P.avisoVersion = ''; cambia('version'); } }, 12000);
  }
  function mandarEntero(de) { if (!P.e || duda) return; const t = reloj(); if (t - (contesto.get(de) ?? -9) < 0.5) return; contesto.set(de, t); repartirFiable(true); const m = entero(); if (!P.red.mandar(de, m) || sordo(de)) P.red.porBuzon(m, de); }
  function hacerDe(i, a) { let ok = false; try { ok = reglas.aplicar(P.e, i, a, mapas); } catch (err) { console.error('[cliente] acción', a, err); } if (ok && a.t !== 'pos' && a.t !== 'mando' && !a.dt) repartirFiable(); return ok; }
  function alCanal(id, si) {
    if (!P.sala) return; if (!P.anfitrion) { if (si && id === P.sala.anfitrion) { const p = pendientes; pendientes = []; for (const x of p) if (reloj() - x.t0 < 4) P.red.mandar(id, x.m); if (falta || !P.e) pidio = -9; } return; }
    if (!si) return directos.delete(id); if (duda || !P.sala.jugadores.some((j) => j.id === id)) return; P.red.mandar(id, { t: 'sala', sala: salaPublica() }); if (P.e) { repartirFiable(true); P.red.mandar(id, entero()); } directos.add(id);
  }
  // Pongo la partida que tengo como la buena y sigo yo
  function mandarYo(ahora, { aislado = false, presentes = true, no = null, abre = false } = {}) {
    const s = P.sala, relevo = s.anfitrion !== miId; s.ver = mia().v; maxMandato = Math.max(maxMandato, s.mandato || 0) + 1; s.mandato = maxMandato; s.anfitrion = miId; s.n = (s.n || 0) + 1; if (aislado) s.aislado = true; else delete s.aislado;
    for (const j of s.jugadores) { if (j.id === miId) { j.ausente = false; continue; } if (!presentes || j.id === no) j.ausente = true; visto.set(j.id, j.ausente ? -99 : ahora); if (j.ausente) fuera.set(j.id, fuera.get(j.id) ?? ahora); else if (relevo && !abre) sigue.set(j.id, miId); }
    if (s.fase === 'sala') { s.jugadores = [...s.jugadores.filter((j) => j.id === miId), ...s.jugadores.filter((j) => j.id !== miId)]; P.e = null; pide = s.espera ? { modo: s.espera.modo, desde: null } : null; } else { s.espera = null; pide = null; }
    poneYo(); P.anfitrion = true; P.sinAnf = false; P.pausada = false; duda = apagon = sos = null; ido = falta = false; pista = -99; memoria.clear(); directos.clear(); lentos = []; antes = ahora; resto = 0; ultGuarda = 0; listos.set(miId, P.listo); k0.clear(); for (const [id, k] of Object.entries(acuses || {})) k0.set(id, k);
    if (P.e) { if (num(P.e.r?.n)) P.e.r.n += 20; nd = Math.max(nd, kd) + 1; ponBase(); if (relevo) P.suave.vaciar(); P.suave.meter(ahora, copia({ jugadores: P.e.jugadores, eco: P.e.eco, sub: P.e.sub }), ahora); }   // +20: para que nadie confunda un suceso nuevo con uno que ya vio
    if (aislado) apagon = { t: ahora, paso: true };   // en cuanto vuelva la red, se pregunta
    const p = pendientes; pendientes = []; for (const x of p) if (P.e && s.fase === 'jugando') hacerDe(P.yoI, x.m.a);
    if (P.red) { difundirSala(); const m = P.e && JSON.stringify(entero()); for (const id of P.red.alcance()) if (s.jugadores.some((j) => j.id === id)) { if (m) P.red.mandar(id, m); directos.add(id); } if (m && hayLentos()) P.red.porBuzon(entero()); }
  }
  function ceder() { kd = Math.max(nd, kd); P.anfitrion = false; P.pausada = false; pide = duda = apagon = null; P.sinAnf = false; directos.clear(); lentos = []; pendientes = []; memoria.clear(); }

  // ================= lo que llega =================
  function recibir(de, m, canal) {
    const ahora = reloj(); if (canal === 'gemelo') { if (P.sala && dentroDesde && ahora - dentroDesde > 3) alEchar('Has abierto esta partida en otra pestaña.'); return; }
    if (m.t === 'caido' || m.t === 'adios') {   // «caido» lo dice el repartidor y puede ser solo una línea: es una pista. «adios» lo dice él
      const adios = m.t === 'adios'; if (adios) oido.delete(de); if (!P.sala) return;
      if (P.anfitrion) { if (adios) { if (visto.has(de)) visto.set(de, -99); } else if (visto.has(de)) visto.set(de, Math.min(visto.get(de), ahora - AUSENTE_S + 2.5)); return; }
      if (de === P.sala.anfitrion) { if (adios) ido = true; else pista = ahora; } return;
    }
    oido.set(de, ahora); if (oido.size > 40) oido.delete(oido.keys().next().value);
    if (m.l && typeof m.l === 'object') { listos.set(de, { resto: m.l.resto === true, cine: typeof m.l.cine === 'boolean' ? m.l.cine : undefined }); if (listos.size > 40) listos.delete(listos.keys().next().value); }
    if (typeof m.anf === 'string') sigue.set(de, m.anf); else if (m.t === 'a' || m.t === 'pido') sigue.set(de, miId);
    if (m.t === 'sala' || m.t === 'todo') return recibirSala(de, m, canal, ahora);
    if (m.t === 'quien') { if (!P.sala || P.anfitrion && duda) return; const r = { t: 'soy', k: m.k, anf: P.sala.anfitrion, mandato: P.sala.mandato, vivo: P.anfitrion || (!ido && ahora - llego < (P.sala.fase === 'jugando' ? 0.8 : 2.5)), puede: P.sala.fase === 'sala' || !!P.e?.jugadores[P.yoI] }; P.red.mandar(de, r); P.red.porBuzon(r, de); if (P.anfitrion) P.red.porBuzon({ t: 'sala', sala: salaPublica() }, de); return; }
    if (P.anfitrion) return recibirAnf(de, m); recibirInv(de, m, canal, ahora);
  }
  function recibirSala(de, m, canal, ahora) {
    const s = m.sala; if (!salaBuena(s) || s.anfitrion !== de || !num(s.mandato) || (P.codigo && s.codigo !== P.codigo)) return; if (s.ver !== mia()?.v) return; maxMandato = Math.max(maxMandato, s.mandato); sigue.set(de, de); let cambiaAnf = false;
    if (P.anfitrion) {
      const mia = { ...P.sala, gente: gente() }; if (duda ? s.mandato > mia.mandato || mejor(s, mia) : mejor(s, mia)) { ceder(); cambiaAnf = true; }
      else { if (ahora - ultRespuesta > 0.8) { ultRespuesta = ahora; if (s.mandato >= P.sala.mandato) P.sala.mandato = ++maxMandato; if (!duda) difundirSala(); } return; }
    } else if (P.sala && de !== P.sala.anfitrion) {
      const callado = ahora - llego; if (!(s.mandato > P.sala.mandato && (ido || callado > 2)) && callado < MUDO + 2 && !mejor(s, P.sala)) return; cambiaAnf = true;
    } else if (P.sala && (s.mandato < P.sala.mandato || (s.mandato === P.sala.mandato && (s.n || 0) < (P.sala.n || 0)))) return;   // más vieja que la que tengo
    llego = ahora; ido = false; if (cambiaAnf) pista = -99; sos = null; reserva = null; holaT = cambiaAnf ? 0 : holaT; if (P.sinAnf) { P.sinAnf = false; cambia('sala'); }
    if (!s.jugadores.some((j) => j.id === miId)) { P.sala = P.e = null; P.yoI = -1; holaT = -9; P.avisado = false; desdeEntrar = ahora; if (cambiaAnf || P.dentro) { P.dentro = false; cambia('entrando'); } return; }   // no me tiene: se vuelve a llamar a la puerta
    const fase = P.sala?.fase, nueva = !P.sala; if (P.sala && !cambiaAnf && s.mandato !== P.sala.mandato && P.e && m.t !== 'todo') { falta = true; pidio = -9; adelantados.clear(); }   // el mismo, pero ha vuelto a coger el mando: se empieza de su foto entera
    P.sala = s; P.dentro = true; poneYo(); conectar(); if (cambiaAnf) { falta = !!P.e; P.suave.vaciar(); adelantados.clear(); hueco = 0; pidio = m.t === 'todo' ? ahora : -9; } if (s.fase === 'sala') P.e = null;
    if (nueva || cambiaAnf) recordarSitio(); if (cambiaAnf) cambia('mando'); if (nueva || cambiaAnf || fase !== s.fase || m.t === 'sala') cambia('sala');
    if (m.t !== 'todo' || s.fase === 'sala') return; const otra = P.vuelta !== m.vuelta || !P.e; if (!otra && !falta && m.k <= kd) return; if (!m.e?.jugadores?.[P.yoI]) return;
    P.vuelta = m.vuelta; if (otra) P.suave.vaciar(); P.e = m.e; kd = m.k; fotos.clear(); fotos.set(kd, { director: m.e.director, jugadores: m.e.jugadores, eco: m.e.eco, sub: m.e.sub }); falta = false; hueco = 0; for (const k of adelantados.keys()) if (k <= kd) adelantados.delete(k); P.suave.meter(m.h, m.e, ahora); acusar(m.ac); seguidos(); if (otra) cambia('partida'); if (P.e.fin) cambia('fin');
  }
  const acusar = (ac) => { if (!ac) return; acuses = ac; const k = ac[miId] || 0; pendientes = pendientes.filter((p) => p.k > k); };

  // ================= quien no manda =================
  function recibirInv(de, m, canal, ahora) {
    if (!P.sala) {
      if (m.t === 'hola' && reserva?.g.e && m.ver === mia()?.v && m.rv === reserva.g.vuelta && (m.rt > reserva.g.e.t || (m.rt === reserva.g.e.t && de < miId))) reserva.cede = ahora;   // otro la tiene guardada más adelante: que la abra él
      if (m.t === 'abre' && reserva) { maxMandato = Math.max(maxMandato, m.mandato || 0); return abrirCon(reserva.g, ahora); } if (m.t === 'no') { reserva = null; alEchar(m.porque); } return; }
    if (m.t === 'soy') { if (sos && m.k === sos.k) { sos.resp.set(de, { ...m, t: ahora }); if ((m.vivo && m.anf === P.sala.anfitrion) || m.mandato > P.sala.mandato) sos.vive = ahora; } if (de === P.sala.anfitrion) { if (m.anf === de) { llego = ahora; ido = false; } else ido = true; } return; }
    if (de !== P.sala.anfitrion) return;
    if (m.t === 'hola') { ido = true; return; }   // el que mandaba ha recargado: está llamando a la puerta
    if (typeof m.anf === 'string' && m.anf !== de) { ido = true; return; }   // yo le sigo y él sigue a otro: aquí no manda nadie
    if (!['r', 'rd', 'd', 'aviso'].includes(m.t)) return; llego = ahora; ido = false;
    if (m.t === 'aviso') return alAviso(m.i, m.o);
    if (!P.e || m.vuelta !== P.vuelta) return;
    if (m.t === 'r' || m.t === 'rd') {
      if (m.ds) { for (const d of m.ds) unCambio(d); acusar(m.ac); }
      const f = fotos.get(m.b); if (f) { const v = ponCorto(f, m.p); if (P.suave.meter(m.h, v, ahora)) { P.e.t = m.te ?? P.e.t; for (const k of ['jugadores', 'eco', 'sub', 'director']) P.e[k] = v[k]; } }
      if (m.k > kd) hueco ||= ahora; else if (!adelantados.size) hueco = 0;
    } else if (m.t === 'd') unCambio(m);
  }
  function unCambio(m) { if (!num(m.k) || m.k <= kd) return; if (m.k !== kd + 1 || falta) { adelantados.set(m.k, m); hueco ||= reloj(); if (adelantados.size > 80) { adelantados.clear(); falta = true; } return; } aplicarCambio(m); seguidos(); }
  function seguidos() { while (adelantados.has(kd + 1)) { const m = adelantados.get(kd + 1); adelantados.delete(kd + 1); aplicarCambio(m); } if (!adelantados.size) hueco = 0; }
  function aplicarCambio(m) {
    const ant = [...fotos.values()].at(-1); if (m.b && ant) { fotos.set(m.k, ponCorto(ant, m.b)); while (fotos.size > 3) fotos.delete(fotos.keys().next().value); } kd = m.k; if (m.d) { const v = {}; for (const k of VIVAS) v[k] = P.e[k]; poner(P.e, m.d); for (const k of VIVAS) if (P.e[k] === undefined) P.e[k] = v[k]; }
    for (const s of m.s || []) if (!(s.n <= (P.e.sucesos.at(-1)?.n ?? -1))) { const l = P.e.sucesos; l.push(s); while (l.length > 40 || (l.length > 6 && l[0].t < s.t - 5)) l.shift(); } if (P.e.fin) { borrarSuNoche(); cambia('fin'); }
  }
  function cuidarInv(ahora) {
    if (!P.red) return; if (!desdeRed && P.red.repartidores()) desdeRed = ahora;
    if (!P.sala) {
      if (ahora - holaT > (desdeRed && ahora - desdeRed > 6 ? 1.5 : 0.8) && P.red.repartidores() && mia()) { holaT = ahora; P.red.porBuzon({ t: 'hola', ver: mia().v, vf: mia().f, nombre: nombre(), traje: traje(), l: P.listo, sitio: miSitio(), ...(reserva?.g.e && { rt: reserva.g.e.t, rv: reserva.g.vuelta }) }); }
      // con una partida guardada: si nadie contesta, se abre la sala con ella
      if (reserva && mia() && ((desdeRed && ahora - desdeRed > reserva.espera && !(ahora - reserva.cede < 3)) || ahora - desdeEntrar > 15)) return abrirCon(reserva.g, ahora, !desdeRed);
      if (ahora - desdeEntrar > 25 && !P.avisado) { P.avisado = true; cambia('nadie'); } return;
    }
    const a = P.sala.anfitrion, directo = P.red.directo(a);
    if (ahora - holaT > 1.5) { holaT = ahora; const m = { t: 'aqui', l: P.listo, anf: a }; aTodos(m); if (!directo) P.red.porBuzon(m, a); }
    if (hueco && ahora - hueco > 0.8) falta = true; if ((falta || (!P.e && P.sala.fase === 'jugando')) && ahora - pidio > 0.8) { pidio = ahora; const m = { t: 'pido' }; P.red.mandar(a, m) || P.red.porBuzon(m, a); }
    if (!directo) { pendientes = pendientes.filter((p) => ahora - p.t0 < 6); for (const p of pendientes) if (ahora - p.t > 0.7) { p.t = ahora; P.red.porBuzon(p.m, a); } }
    if (P.sala.fase === 'jugando' && P.e && directo && ahora - llego > 1 && ahora - pidio > 1) { pidio = ahora; P.red.porBuzon({ t: 'pido', sordo: true }, a); }   // parece que hay camino, pero no llega nada: por el lento mientras tanto
    sospechar(ahora);
  }
  // El que manda no da señales. Se pregunta a todos; si nadie lo oye, le toca al primero de la lista que pueda seguir
  function sospechar(ahora) {
    const s = P.sala, callado = ahora - llego, mudo = callado > SOSPECHA + 1 || ido; if (mudo !== !!P.sinAnf) { P.sinAnf = mudo; cambia('sala'); }
    if (callado <= SOSPECHA && !ido && !(ahora - pista < 6 && callado > 0.7)) { sos = null; return; }
    if (!sos) { sos = { desde: ahora, t: -9, k: Math.random().toString(36).slice(2, 8), resp: new Map(), vive: -99 }; if (callado > SOSPECHA) P.red.despertar(); }
    if (ahora - sos.t > 0.8) { sos.t = ahora; const m = { t: 'quien', k: sos.k, mandato: s.mandato }; aTodos(m); P.red.porBuzon(m); }
    if (ahora - sos.vive < 1.5) return; if (s.fase !== 'sala' && !P.e?.jugadores[P.yoI]) { if (ahora - sos.desde < 12 || [...sos.resp.values()].some((r) => r.puede)) return; s.fase = 'sala'; }   // nadie tiene la partida: al menos, la sala
    const demas = otros().filter((j) => j.id !== s.anfitrion && !j.ausente), hablan = sos.resp.size > 0, eco = P.red.eco() > sos.desde && ahora - P.red.eco() < 2.5; if (!eco) sos.vuelve = 0; else sos.vuelve ||= ahora;   // recién recuperada la red, se da tiempo a que contesten
    let toca = ido ? sos.desde + 0.6 : ahora - pista < 6 ? sos.desde + 1.3 : Math.max(sos.desde + 1, llego + MUDO); if (demas.length && !hablan) toca = Math.max(toca, ido ? sos.desde + 2.5 : llego + MUDO + 4); if (!eco && !hablan) toca = Math.max(toca, llego + 20);
    if (!hablan && eco && callado > MUDO) toca = Math.max(toca, sos.vuelve + (ido ? 0.6 : 1.6));
    for (const j of s.jugadores) { if (j.id === miId) break; const r = sos.resp.get(j.id); if (j.id !== s.anfitrion && !j.ausente && r && r.puede) toca += 1.5; }
    if (ahora >= toca) { mandarYo(ahora, { aislado: !eco && !hablan, no: s.anfitrion }); recordarSitio(); cambia('mando'); cambia('sala'); }
  }
  // el nombre con el que estoy en esta sala («Ana 2»), para recuperar ese sitio y no otro
  const miSitio = () => { try { const g = JSON.parse(localStorage.getItem('submarino2-sitio')); return g?.codigo === P.codigo ? g.nombre : undefined; } catch { return undefined; } };
  function recordarSitio() { try { localStorage.setItem('submarino2-sitio', JSON.stringify({ codigo: P.sala.codigo, nombre: P.sala.jugadores[P.yoI].nombre })); } catch {} }

  // ================= un solo latido para los dos papeles =================
  function tic() {
    const ahora = reloj(), paron = tic0 && ahora - tic0 > PARON; tic0 = ahora;
    if (paron && P.red) { P.red.despertar(); if (P.anfitrion) { if (otros().length) { antes = ahora; resto = 0; preguntar(ahora); } } else { llego = Math.max(llego, ahora - 1); sos = null; pista = -99; } }
    if (!P.sala) dentroDesde = 0; else dentroDesde ||= ahora;
    if (P.anfitrion) paso(ahora); else if (ahora - ultCuida > 0.2) { ultCuida = ahora; cuidarInv(ahora); }
    if (P.sala && !duda && ahora - ultGuarda > 3) { ultGuarda = ahora; P.guardar(); if (ahora - ultNoche > 10) { ultNoche = ahora; P.guardarNoche(); } }
  }
  const alIrse = () => { P.guardar(); P.guardarNoche(); despedirse(); };
  function despedirse() { if (P.red && P.sala) { const m = { t: 'adios' }; aTodos(m); P.red.porBuzon(m); } }
  function enlazar(cod) {
    P.codigo = cod; tic0 = 0; const mio = (f) => (...a) => { if (P.red === red) f(...a); };   // tras irse, lo que aún llegue no cuenta
    const red = crearRed({ codigo: cod, miId, alMensaje: mio(recibir), alFlujo, alCambio: mio(() => cambia('red')), alCanal: mio(alCanal) }); P.red = red; P.red.ponerMicro(micro);
    parar?.(); const p = latir(tic, 25); globalThis.addEventListener?.('pagehide', alIrse); const linea = () => P.red?.despertar(); globalThis.addEventListener?.('online', linea); parar = () => { p(); globalThis.removeEventListener?.('pagehide', alIrse); globalThis.removeEventListener?.('online', linea); };
  }
  // abre la sala con lo guardado: los demás, presentes si se guardó hace nada (una recarga), o ausentes hasta que lleguen
  function abrirCon(g, ahora, aislado = false) {
    reserva = null; const s = structuredClone(g.sala), i = s.jugadores.findIndex((j) => j.id === miId), k = i >= 0 ? i : g.yo; for (const j of s.jugadores) if (j.id === miId) j.id = 'antes-' + Math.random().toString(36).slice(2, 8); s.jugadores[k].id = miId;
    P.sala = s; P.e = g.e ? structuredClone(g.e) : null; P.vuelta = g.vuelta || Date.now() % 1e9; kd = g.k || 0; acuses = {}; if (s.fase !== 'sala' && !P.e) s.fase = 'sala'; P.dentro = true; mandarYo(ahora, { aislado, abre: true, presentes: Date.now() - g.cuando < 60000 }); recordarSitio(); cambia('sala'); if (P.e) cambia('partida');
  }
  // ¿vale lo guardado con las reglas de hoy? Se prueba en una copia
  function sirve(e) {
    try { const nuevo = reglas.crear({ sem: 1, nombres: e.jugadores.map((j) => j.nombre), trajes: e.jugadores.map((j) => j.traje), modo: e.modo, mapas }); for (const k of Object.keys(nuevo)) if (e[k] === undefined) e[k] = nuevo[k]; if (e.jugadores.some((j) => !mapas[j.lugar])) return false; const c = structuredClone(e); for (let k = 0; k < 40; k++) reglas.paso(c, 0.05, mapas); JSON.stringify(c); return num(c.t) && c.t > e.t; } catch (err) { console.warn('[cliente] la noche guardada no vale', err); return false; }
  }
  // no vale para esta versión, pero puede valer para la suya: se marca en vez de borrarla
  function descartar(g) { try { localStorage.setItem(NOCHE, JSON.stringify({ ...g, mala: mia()?.v })); } catch {} }
  const borrarSuNoche = () => { try { const g = JSON.parse(localStorage.getItem(NOCHE)); if (g && g.vuelta === P.vuelta) borrarNoche(); } catch {} };

  function arrancar(modo) {
    const s = P.sala; if (P.red) { s.jugadores = s.jugadores.filter((j) => !j.ausente); poneYo(); } memoria.clear();
      const semilla = Number(busca().get('sem')) || crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
      P.e = reglas.crear({ sem: semilla, nombres: s.jugadores.map((j) => j.nombre), trajes: s.jugadores.map((j) => j.traje), modo, mapas }); P.vuelta = (P.vuelta + 1) % 1e9 || 1; if (P.vuelta === 1) P.vuelta = Date.now() % 1e9; s.modo = modo;
      nd = kd = 0; ponBase(); lentos = []; antes = reloj(); resto = 0; s.fase = 'jugando'; P.suave.vaciar(); P.suave.meter(antes, copia({ jugadores: P.e.jugadores, eco: P.e.eco, sub: P.e.sub }), antes);
      if (P.red) { difundirSala(); const m = JSON.stringify(entero()); for (const id of directos) P.red.mandar(id, m); if (hayLentos()) P.red.porBuzon(entero()); } cambia('partida');
  }
  const busca = () => new URLSearchParams(globalThis.location?.search || '');

  // ================= para el juego =================
  let ultPos = 0;
  Object.assign(P, {
    crear(cod = codigoNuevo()) {
      P.anfitrion = P.dentro = true; maxMandato = 1; P.sala = { codigo: cod, ver: mia()?.v, anfitrion: miId, mandato: 1, n: 0, fase: 'sala', jugadores: [{ id: miId, nombre: nombre(), traje: trajeLibre([], traje()) }] }; P.yoI = 0; antes = reloj(); enlazar(cod); cambia('sala');
    },
    // al recargar: lo de esta pestaña. La noche, para otro día, aparte
    guardar() { if (P.sala && P.yoI >= 0) try { sessionStorage.setItem(VUELTA, JSON.stringify({ sala: P.sala, e: P.e?.fin ? null : P.e, yo: P.yoI, k: P.anfitrion ? nd : kd, vuelta: P.vuelta, solo: !!P.solo, cuando: Date.now() })); } catch {} },
    guardarNoche() {
      if (!P.e || P.e.fin || P.sala?.fase !== 'jugando' || P.e.modo === 'aprender' || P.e.modo === 'carmela' || P.yoI < 0 || (P.bots ? busca().get('noche') !== '1' : busca().get('noche') === '0')) return; let r = null; try { r = reglas.resumenNoche?.(P.e); } catch {}
      const resumen = r ? { paso: r.paso, total: r.total, lugar: r.lugar, titulo: r.titulo } : { paso: P.e.tramo || 1, total: 4, lugar: P.e.parada || 'sub' };
      try { localStorage.setItem(NOCHE, JSON.stringify({ v: 1, ver: mia()?.v, cuando: Date.now(), sala: P.sala, e: copia(P.e), yo: P.yoI, k: P.anfitrion ? nd : kd, vuelta: P.vuelta, solo: !!P.solo, resumen })); } catch {}
    },
    // en solitario solo se vuelve a la partida si se fue la imagen (recargar a mano es empezar)
    retomarSolo() { let g; try { g = JSON.parse(sessionStorage.getItem(VUELTA)); } catch {} if (!g?.solo || !g.e || !salaBuena(g.sala) || !(Date.now() - g.cuando < 120000)) return false; return solitario(g); },
    // Al recargar (mande o no): se llama a la puerta con el mismo id. Si en unos segundos nadie contesta, se abre con lo que tenía esta pestaña
    retomar(cod) {
      let g; try { g = JSON.parse(sessionStorage.getItem(VUELTA)); } catch {} if (!salaBuena(g?.sala) || g.sala.codigo !== cod || g.solo || !(Date.now() - g.cuando < 1800000) || (g.e && !estadoBueno(g.e)) || (g.sala.fase === 'jugando' && !g.e)) return false;
      const acompanado = g.sala.jugadores.some((j) => j.id !== miId && !j.ausente); P.entrar(cod); reserva = { g, espera: acompanado ? 5 : 1.5 }; return true;
    },
    // la noche de otro día: misma sala, mismo código. Si alguien la ha abierto ya, se entra en la suya
    seguirNoche() { const g = leerNoche(); if (!g) { P.porque = 'No hay ninguna noche guardada que sirva.'; return false; } P.porque = ''; if (!sirve(g.e)) { P.porque = g.ver === mia()?.v ? 'La noche guardada está dañada y no se puede seguir.' : 'La noche guardada es de otra versión del juego y no se puede seguir.'; descartar(g); return false; } if (g.solo || !g.sala.codigo) return solitario(g); g.sala.fase = 'jugando'; P.entrar(g.sala.codigo); reserva = { g, espera: 3.5 + Math.random() * 1.5 }; return true; },
    entrar(cod) { P.anfitrion = P.dentro = false; desdeEntrar = reloj(); desdeRed = 0; holaT = -9; reserva = null; P.avisado = false; enlazar(cod);
      // si nadie contesta y la última noche era de esta sala, se abre desde ella: vale también con otra pestaña, sin nada en sessionStorage
      const g = leerNoche(); if (g && g.sala.codigo === cod && !g.solo && sirve(g.e)) { g.sala.fase = 'jugando'; reserva = { g, espera: 6 }; } cambia('entrando'); },
    empezar(modo = 'partida', solo = false) {
      if (solo) { P.solo = P.anfitrion = true; P.sala = { codigo: '', anfitrion: miId, mandato: 1, fase: 'sala', jugadores: [{ id: miId, nombre: nombre(), traje: trajeLibre([], traje()) }, ...(P.relleno || []).map((n, i) => ({ id: 'bot' + i, nombre: n, traje: 0, ausente: true }))] }; P.sala.jugadores.forEach((j, i) => { if (i) j.traje = trajeLibre(P.sala.jugadores.slice(0, i), i); }); P.yoI = 0; if (!parar) { tic0 = 0; parar = latir(tic, 25); } }
      if (!P.anfitrion) return; pide = { modo, desde: null }; P.sala.fase = 'sala'; P.e = null; antes = reloj(); listos.set(miId, P.listo); esperar(reloj());
    },
    // lo que ya tengo preparado; el invitado lo cuenta en su próximo mensaje, que sale en el acto
    ponerListo(l) { P.listo = { ...P.listo, ...l }; listos.set(miId, P.listo); holaT = -99; },
    aSala() { if (!P.anfitrion) return; pide = null; P.sala.espera = null; P.sala.fase = 'sala'; P.e = null; if (P.red) difundirSala(); else cambia('sala'); },
    elegirTraje(t) { if (P.anfitrion) { const j = P.sala.jugadores[P.yoI]; j.traje = trajeLibre(P.sala.jugadores, t, j); if (P.red) difundirSala(); else cambia('sala'); } else if (P.sala) { const m = { t: 'traje', traje: t }; P.red.mandar(P.sala.anfitrion, m) || P.red.porBuzon(m, P.sala.anfitrion); } },
    // lo que hago: a las reglas (si las llevo yo) o a quien las lleva
    hacer(a) {
      if (!P.e || P.sala?.fase !== 'jugando') return false; if (P.anfitrion) return duda || apagon && !apagon.paso ? false : hacerDe(P.yoI, a);
      const anf = P.sala.anfitrion, m = { t: 'a', vuelta: P.vuelta, a, k: ++kAcc }; if (!P.sinAnf && P.red.mandar(anf, m)) return true;
      if (a.t === 'mando') pendientes = pendientes.filter((p) => !(p.m.a.t === 'mando' && p.m.a.k === a.k)); const t = reloj(); pendientes.push({ k: m.k, m, t, t0: t }); if (pendientes.length > 30) pendientes.shift(); P.red.porBuzon(m, anf); return true;
    },
    posicion(a) {
      const t = reloj(); if (P.anfitrion) return duda ? false : hacerDe(P.yoI, a); if (!P.e || P.sala?.fase !== 'jugando') return; const d = P.red.directo(P.sala.anfitrion);
      if (t - ultPos < (d ? 0.045 : LENTO_S)) return; ultPos = t; const m = { t: 'a', vuelta: P.vuelta, a: copia(a) }; d ? P.red.mandar(P.sala.anfitrion, m, 'rapido') : P.red.porBuzon(m, P.sala.anfitrion);
    },
    // cosas de la gente que no son de las reglas (querer saltarse un cine): pasan por quien manda y llegan a todos
    avisar(o, i = P.yoI) { if (!P.sala) return; if (!P.anfitrion) { const m = { t: 'aviso', o }; P.red.mandar(P.sala.anfitrion, m) || P.red.porBuzon(m, P.sala.anfitrion); return; } const m = { t: 'aviso', o, i }; for (const j of P.sala.jugadores) if (j.id !== miId && !j.ausente && P.red) P.red.mandar(j.id, m) || P.red.porBuzon(m, j.id); alAviso(i, o); },
    // el estado para pintar: los demás suavizados
    ver() { return P.e ? P.suave.sacar(P.e, reloj()) : null; },
    // cómo llega cada uno: [{ id, i, nombre, yo, ausente, voz:'si'|'no'|'conectando', camino:'directo'|'rodeo'|'lento' }]
    conexiones() { return (P.sala?.jugadores || []).map((j, i) => { const yo = j.id === miId, r = P.red; return { id: j.id, i, nombre: j.nombre, yo, ausente: !!j.ausente, voz: yo ? 'si' : !r || j.ausente ? 'no' : r.voz(j.id), camino: yo ? 'directo' : r ? r.camino(j.id) : 'lento' }; }); },
    nombreAnfitrion() { return P.sala?.jugadores.find((j) => j.id === P.sala.anfitrion)?.nombre || ''; },
    ponerMicro(f) { micro = f; P.red?.ponerMicro(f); },
    irse() { P.guardarNoche(); despedirse(); parar?.(); parar = null; const r = P.red; P.red = null; setTimeout(() => r?.cerrar(), 60); try { sessionStorage.removeItem(VUELTA); } catch {} P.sala = P.e = null; },
  });
  function solitario(g) { P.solo = P.anfitrion = true; P.sala = g.sala; P.sala.fase = 'jugando'; P.sala.jugadores[g.yo || 0].id = miId; P.sala.anfitrion = miId; P.yoI = g.yo || 0; P.e = g.e; P.vuelta = g.vuelta || Date.now() % 1e9; ponBase(); antes = reloj(); resto = 0; P.suave.vaciar(); if (!parar) { tic0 = 0; parar = latir(tic, 25); } cambia('partida'); return true; }
  return P;
}
