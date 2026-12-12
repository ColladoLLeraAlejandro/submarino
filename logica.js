// Submarino: reglas puras (sin pantalla ni red). El anfitrión las ejecuta y reparte el estado.
// Mundo visto de lado: x = metros hacia delante desde el puerto, y = metros de profundidad (0 = superficie).
// Interior: un pasillo de 18 m con tres salas de 6 m (0 sonar, 1 timón, 2 máquinas). Andar 3 m/s: 6 s de punta a punta.

import { LARGO, AIRE, PASOS, RANGO, AJUSTES, bajoAgua, andarHacia, zonaDe, nombreZona, enSentina } from './barco.js';
import { crearEsclusa, pasoBuzo, aplicarBuzo, botBuzo, hayMision } from './buzo.js';
export { LARGO };
export const SALAS = ['SONAR', 'TIMÓN', 'MÁQUINAS'];   // los tres puestos (asientos 0, 1, 2)
export const VEL_ANDAR = 3;
export const BASE = [0, 6, 16];                       // dónde empieza la sala de cada puesto (x)
export const salaDe = (x, n = 0) => (n !== 0 ? -1 : x < 6 ? 0 : x < 12 ? 1 : x >= 16 ? 2 : -1);
export const CONSOLAS = [1.4, 9, 20.6];               // dónde está el puesto de cada sala (x, arriba)
export const ESTANTES = { parche: 7.0, extintor: 17.4 }; // parches en el timón, extintor en máquinas (arriba)
export const FICHAS = 3;                          // energía: no llega para todo
export const OBJETIVO = 3;                        // cajas para ganar
export const UMBRAL = 15;                         // ruido a partir del cual la criatura lo oye
export const AVISOS = { agua: [40, 70, 90], bateria: [30, 15, 5], casco: [80, 45, 15] };
export const CARGUERO = [290, 350];
// Tanda 2: cada cosa en su zona del plano («nada se guarda donde se rompe»). x interior y nivel (0 arriba, 1 abajo, 2 torreta).
// CAMAROTE: taquilla con fusibles y bengalas. BODEGA: caja de señuelos. SENTINA: cuadro de fusibles y anillas del lastre.
// TORRETA: lanzabengalas. TIMÓN: palanca de posar, parches. MÁQUINAS: manivela, tubo de señuelos, extintor.
export const ALMACEN = { fusibles: 12.75, bengalas: 13.45, senuelos: 2.6 };       // se coge de aquí (E o clic)
export const DA = { fusibles: 'fusible', bengalas: 'bengala', senuelos: 'senuelo' };
export const PUNTOS = { cuadro: 12.9, bengala: 10.3, anillas: 15.2, manivela: 19.05, tubo: 21.5 };
export const NIVEL = { fusibles: 0, bengalas: 0, senuelos: 1, cuadro: 1, bengala: 2, anillas: 1, manivela: 0, tubo: 0, parche: 0, extintor: 0 };
export const SIS5 = ['motor', 'sonar', 'luces', 'brazo', 'bomba'];
export const GRACIA = 60;            // segundos de apagón con la batería a cero antes de perder
export const LEVANTA = 10;           // % de batería que hay que dar a manivela para salir del apagón
export const SENUELO = { ruido: 35, dura: 30, atras: 45 };
export const BENGALA = 20;
export const PESA = 30;              // metros que sube cada pesa soltada
const RUIDO_MANIVELA = 16;
// Tanda 3: tres tuberías de color; cada una revienta en dos sitios y su válvula está en OTRA zona.
// Cerrada la válvula, la tubería no mete agua pero deja de funcionar lo suyo. Hay que soldarla y volver a abrirla.
export const TUBOS = {
  roja: { nombre: 'ROJA', uso: 'achique', valvula: { x: 7.7, n: 1 }, corta: 'la BOMBA no chupa', revienta: [{ x: 10.4, n: 1 }, { x: 19.6, n: 1 }] },
  azul: { nombre: 'AZUL', uso: 'lastre', valvula: { x: 12.5, n: 1 }, corta: 'no se puede subir ni bajar', revienta: [{ x: 3.4, n: 1 }, { x: 3.0, n: 0 }] },
  amarilla: { nombre: 'AMARILLA', uso: 'refrigeración', valvula: { x: 11.2, n: 2 }, corta: 'el motor va a media potencia', revienta: [{ x: 17.6, n: 0 }, { x: 13.3, n: 0 }] },
};
export const COLORES = Object.keys(TUBOS);
// además del color, cada válvula tiene su FORMA (para quien no distingue bien los colores, y a oscuras)
export const FORMA = { roja: { signo: '●', nombre: 'círculo' }, azul: { signo: '■', nombre: 'cuadrado' }, amarilla: { signo: '▲', nombre: 'triángulo' } };
// Las vías de agua del casco salen en sitios fijos: pared del casco libre, a media altura, nunca encima de un tablero o un mueble.
// sala 0 = SONAR, 2 = MÁQUINAS (los parches están en el TIMÓN). lado: −1 babor, 1 estribor.
export const SITIOS_AGUA = [   // (escogidos con fotos desde el pasillo: docs/buzo/fugas.mjs)
  { sala: 0, x: 2.2, lado: 1 }, { sala: 0, x: 3.6, lado: -1 }, { sala: 0, x: 4.8, lado: -1 },
  { sala: 2, x: 16.8, lado: -1 }, { sala: 2, x: 18.2, lado: -1 },
];
export const BANCO = { x: 1.0, n: 1 };   // el soldador vive en el banco de taller de la BODEGA
export const SOLDAR = { cargas: 3, tubo: 0.04, parche: 0.06, casco: 0.03, chorro: 0.6 };   // avance por golpe de E (≈6 s, 4 s y 8 s)
export const HONDO = 180;   // por debajo, un parche salta a los 90 s si no se suelda encima (ver ahora.md: el plan dice 300 m)
export const SALTA = 90;
// las doce chapuzas: sale una por inmersión y no se anuncia (las 3 primeras y 9 más)
export const CHAPUZAS = ['etiquetas', 'aguja', 'palanca', 'timon-tarde', 'bomba-golpe', 'escotilla', 'fantasma', 'descoloridas', 'periscopio', 'puerta', 'gotera', 'peldano'];
export const CHAPUZA_TXT = {
  etiquetas: 'las etiquetas de MOTOR y LUCES están cambiadas', aguja: 'la aguja de profundidad marca 25 m de más', palanca: 'la palanca del lastre se atasca 6 s',
  'timon-tarde': 'el timón responde un segundo tarde', 'bomba-golpe': 'la bomba solo arranca a la segunda (de un golpe)', escotilla: 'la escotilla de proa solo abre a la segunda',
  fantasma: 'un fusible fantasma salta el doble', descoloridas: 'las válvulas ROJA y AZUL han perdido el color', periscopio: 'el periscopio va al revés',
  puerta: 'la puerta del camarote (lado del timón) se cierra sola', gotera: 'una gotera cae sobre el cuadro de fusibles', peldano: 'a la escala de popa le falta un peldaño (3 s)',
};
export const PUERTA_X = 12;   // la puerta entre TIMÓN y CAMAROTE
const clave = (h) => (h === 'cuchara' ? 'fusibles' : ESTANTES[h] != null ? h : Object.keys(DA).find((k) => DA[k] === h));
// dónde se coge (y se devuelve) cada cosa: { x, n }
export const lugarDe = (h) => { if (h === 'soldador') return { ...BANCO }; const k = clave(h); return { x: ESTANTES[k] ?? ALMACEN[k], n: NIVEL[k] }; };
// qué hace falta en la mano para cada avería
export const herramientaDe = (a) => (a.tipo === 'agua' ? 'parche' : a.tipo === 'tubo' ? 'soldador' : 'extintor');
// ¿se ve el color de la válvula? (chapuza: dos han perdido el color)
export const sinColor = (e, c) => e.chapuza === 'descoloridas' && (c === 'roja' || c === 'azul');
export const dondeValvula = (e, c) => (sinColor(e, c) ? 'una de las dos válvulas sin color' : `su válvula (la del ${FORMA[c].nombre} ${FORMA[c].signo}), en la ${nombreZona(TUBOS[c].valvula.x, TUBOS[c].valvula.n)}`);
export const nombreValvula = (e, c) => (sinColor(e, c) ? 'VÁLVULA SIN COLOR (¿roja o azul?)' : `VÁLVULA ${TUBOS[c].nombre} ${FORMA[c].signo} (${TUBOS[c].uso})`);
export const sitio = (k) => ({ x: PUNTOS[k] ?? ALMACEN[k] ?? ESTANTES[k], n: NIVEL[k] ?? 0 });
// ¿está el jugador cerca de x en el nivel n (y no subiendo una escala)?
export const cercaDe = (j, x, n = 0, r = 1.6) => !!j && !j.sube && (j.n ?? 0) === n && Math.abs(j.x - x) < r;

export function rng(s) { return () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = (t) => t * t * (3 - 2 * t);

// Profundidad del fondo en x. Baja en rampa hasta el carguero y sube en pared al final.
export function fondoNat(x, sem) {   // el fondo sin el carguero (lo que pisa el buzo a los lados del pecio)
  const k = (sem % 97) * 0.37;
  let y = 60 + 180 * suave(lim(x / 260, 0, 1)) + 7 * Math.sin(x * 0.045 + k) + 4 * Math.sin(x * 0.13 + k * 2);
  if (x > 400) y -= (x - 400) * 1.5;
  if (x < -10) y = 30;
  return y;
}
export function fondo(x, sem) {
  let y = fondoNat(x, sem);
  if (x > CARGUERO[0] && x < CARGUERO[1]) y = Math.min(y, 229 + 2 * Math.sin(x * 0.4));  // cubierta del carguero
  return y;
}

export function crearPartida(sem, nombres = ['Uno', 'Dos', 'Tres'], chapuza = null) {
  const r = rng(sem);
  const cajas = [];
  for (let i = 0; i < 5; i++) { const x = CARGUERO[0] + 6 + i * 11 + r() * 5; cajas.push({ x, y: fondo(x, sem) - 0.6, cogida: false }); }
  return {
    sem, t: 0, fin: null,
    sub: { x: 0, y: 4, vx: 0, vy: 0 },
    mando: { motor: 0, lastre: 0, palancaHasta: 0 },
    energia: { motor: 1, sonar: 1, luces: 1, brazo: 0 }, bomba: false, apagado: false,
    bateria: 100, agua: 0, casco: 100, ruido: 0, pico: 0,
    bicho: { x: 420, y: 300, interes: 0, ultimoGolpe: 0 },
    pulso: { t: -99, x: 0, y: 0, alcance: 0 },
    brazo: { x: 0, y: 2 },
    cajas, cogidas: 0,
    averias: [], proxAveria: 90 + r() * 20, nAveria: 0,
    jugadores: nombres.map((n, i) => ({ nombre: n, x: CONSOLAS[i], n: 0, rot: -Math.PI / 2, lleva: null, aire: AIRE, saca: 0 })),
    nSaca: 0,
    avisados: { agua: 0, bateria: 0, casco: 0 },
    mensajes: [], golpes: 0, clanks: 0,
    chapuza: CHAPUZAS.includes(chapuza) ? chapuza : CHAPUZAS[sem % CHAPUZAS.length], // una chapuza por inmersión (no se anuncia)
    // tanda 1
    fusibles: { motor: 1, sonar: 1, luces: 1, brazo: 1, bomba: 1 }, proxFusible: 100 + r() * 50, nFusible: 0,
    stock: { fusibles: 4, bengalas: 2, senuelos: 2 }, pesas: 4,
    apagon: null, senuelo: null, bengala: null, subida: 0, cuenta: { fusibles: 0, cuchara: 0, manivela: 0, senuelos: 0, llevado: 0, bengalas: 0, pesas: 0, apagones: 0, posado: 0,
      tubos: 0, soldados: 0, cerradas: 0, abiertas: 0, parchesHondos: 0, parchesSaltan: 0, parchesSoldados: 0, grietas: 0, sinValvula: 0,
      salidas: 0, pecio: 0, vueltas: 0, desmayos: 0, rescates: 0, perdidos: 0, embestidas: 0, arrastres: 0 },
    // tanda 3
    valvulas: { roja: true, azul: true, amarilla: true },   // true = abierta
    cerrada: {},                                             // desde cuándo está cerrada cada una
    soldador: { cargas: SOLDAR.cargas }, grieta: 0,
    parches: [], nParche: 0, proxTubo: 150 + r() * 60, nTubo: 0,
    cola: [],                                                // órdenes del timón con retraso (chapuza)
    puerta: { cerrada: false, prox: 40 + r() * 30 }, bombaTos: false,
    // tanda 4
    esclusa: crearEsclusa(), buzo: null, misionHecha: false,
  };
}

const fichasUsadas = (e) => e.energia.motor + e.energia.sonar + e.energia.luces + e.energia.brazo + (e.bomba ? 1 : 0);
export { fichasUsadas };
export const msg = (e, txt, tipo = 'info') => { e.mensajes.push({ t: e.t, txt, tipo }); if (e.mensajes.length > 6) e.mensajes.shift(); };
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const sistemas = (e) => {
  if (e.apagado) return { motor: 0, sonar: 0, luces: 0, brazo: 0 };
  const f = e.fusibles || {}, en = e.energia;
  return { motor: f.motor === 0 ? 0 : en.motor, sonar: f.sonar === 0 ? 0 : en.sonar, luces: f.luces === 0 ? 0 : en.luces, brazo: f.brazo === 0 ? 0 : en.brazo };
};
export const bombaVa = (e) => e.bomba && !e.apagado && (e.fusibles?.bomba ?? 1) === 1 && e.valvulas?.roja !== false;
// por qué una bomba encendida no saca agua (o null si va)
export const porQueNoBomba = (e) => (!e.bomba || bombaVa(e) ? null : e.apagado ? 'está todo APAGADO (botón grande de MÁQUINAS)'
  : (e.fusibles?.bomba ?? 1) !== 1 ? 'ha saltado el fusible de la BOMBA (cuadro en la SENTINA)' : cerradaQuien(e, 'roja'));
// lo que dice el botón de la BOMBA al mirarlo
export const rotuloBomba = (e) => {
  if (e.bomba) { const no = porQueNoBomba(e); return no ? `BOMBA encendida pero NO saca agua: ${no}. Clic o E para apagarla` : 'BOMBA DE ACHIQUE en marcha. Clic o E para apagarla'; }
  if (e.bombaTos) return 'BOMBA: ha tosido y no ha arrancado. Dale otra vez (clic o E)';
  if (fichasUsadas(e) >= FICHAS) return `BOMBA: no queda energía (${FICHAS} de ${FICHAS}). Quita una luz con − (arriba) y pulsa aquí`;
  return 'BOMBA DE ACHIQUE: clic o E para encenderla (saca agua, gasta 1 luz de energía, hace ruido)';
};
export const msgUna = (e, txt, tipo = 'info', cada = 6) => { const m = e.mensajes.findLast?.((v) => v.txt === txt) ?? [...e.mensajes].reverse().find((v) => v.txt === txt); if (m && e.t - m.t < cada) return; msg(e, txt, tipo); };
export const cerradaQuien = (e, c) => `¿Quién ha dejado cerrada la ${sinColor(e, c) ? 'válvula sin color' : TUBOS[c].nombre}?`;
export const posado = (e) => !!e.mando.posar && e.sub.y + 2.4 >= fondo(e.sub.x, e.sem);
export const girando = (e) => e.jugadores.some((j) => j.gira > e.t && cercaDe(j, PUNTOS.manivela, 0));
export const hayFuego = (e, sala) => e.averias.some((a) => a.tipo === 'fuego' && a.sala === sala);

// ---------------- paso de tiempo ----------------
export function paso(e, dt) {
  if (e.fin) return;
  e.t += dt;
  const s = e.sub, en = sistemas(e);
  AJUSTES.peldano = e.chapuza === 'peldano'; AJUSTES.escotilla = e.chapuza === 'escotilla'; AJUSTES.puerta = !!e.puerta?.cerrada; AJUSTES.esclusa = !!e.esclusa && !e.esclusa.dentro;

  if (e.cola?.length) for (const o of e.cola.filter((q) => q.t <= e.t)) { e.mando[o.k] = o.v; e.cola.splice(e.cola.indexOf(o), 1); }   // timón que responde tarde
  // movimiento: el motor limita la velocidad (media potencia sin refrigeración), la corriente empuja cerca del fondo
  const tope = e.valvulas?.amarilla === false ? Math.min(1, en.motor) : en.motor;
  const acel = e.mando.motor === 0 ? 0 : lim(e.mando.motor, -tope, tope);
  const corriente = s.y > 120 ? 0.35 * Math.sin(e.t * 0.05 + e.sem) + 0.15 : 0;
  s.vx += ((acel * 2.5 + corriente) - s.vx) * Math.min(1, dt * 0.6);
  const azul = e.valvulas?.azul !== false;
  const vyObj = e.mando.posar ? 0.7 : en.motor >= 1 && azul ? e.mando.lastre * 1.6 : 0;   // posar: baja despacio sin motor; sin la azul no hay lastre
  if (!azul && e.mando.lastre !== 0) { e.cuenta.sinValvula += dt; msgUna(e, `La palanca del lastre va en vacío. ${cerradaQuien(e, 'azul')}`, 'alarma', 20); }
  s.vy += (vyObj - s.vy) * Math.min(1, dt * 0.8);
  if (e.mando.posar) s.vx *= Math.exp(-dt * 0.8);
  if (e.subida > 0) { s.vy = -3; e.subida -= 3 * dt; }                                // lastre soltado: sube de golpe
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (s.y < 1) { s.y = 1; s.vy = 0; }
  if (s.x < -5) { s.x = -5; s.vx = 0; }
  const suelo = fondo(s.x, e.sem);
  if (e.mando.posar && s.y + 2 > suelo) { s.y = suelo - 2; s.vy = 0; s.vx = 0; }        // posado: sin golpe
  else if (s.y + 2 > suelo) {   // choque con el fondo
    s.y = suelo - 2.2; const fuerte = Math.abs(s.vy) + Math.abs(s.vx) > 0.8;
    s.vy = -0.3; s.vx *= -0.3;
    if (fuerte) { e.casco -= 4; e.pico += 45; e.golpes++; msg(e, '¡Golpe contra el fondo!', 'mal'); if (e.golpes % 2 === 1) nuevaAveria(e, 'agua'); }
  }
  // ruido
  e.pico *= Math.exp(-dt * 0.7);
  const fuegos = e.averias.filter((a) => a.tipo === 'fuego').length;
  const manivela = girando(e);
  e.ruido = lim(Math.abs(acel) * 11 + (en.motor >= 1 && e.mando.lastre ? 5 : 0) + (bombaVa(e) ? 22 : 0) + fuegos * 6 + (manivela ? RUIDO_MANIVELA : 0) + e.pico, 0, 100);
  if (e.senuelo && e.t > e.senuelo.hasta) { e.senuelo = null; e.bicho.interes = Math.min(e.bicho.interes, 0.2); msg(e, 'El señuelo se ha callado', 'info'); }
  if (e.bengala && e.t > e.bengala.hasta) { e.bengala = null; e.bicho.interes = Math.max(e.bicho.interes, 0.6); msg(e, 'La bengala se apaga… y algo vuelve', 'alarma'); }
  const quieto = posado(e) && e.apagado;
  if (quieto && !e.estabaPosado) e.cuenta.posado++;
  e.estabaPosado = quieto;
  // la criatura viene al ruido; si hay silencio pierde el interés y se va
  const b = e.bicho, d = dist(b, s);
  const lata = e.senuelo && SENUELO.ruido > e.ruido;   // el señuelo suena más que vosotros: va a él
  if (e.bengala) b.interes = 0;
  else if (lata) b.interes = Math.max(b.interes, 0.5);
  else if (e.ruido > UMBRAL) b.interes = lim(b.interes + (e.ruido - UMBRAL) * 0.0025 * dt, 0, 1);
  else b.interes = lim(b.interes - (e.ruido < 8 ? 0.05 : 0.012) * (quieto ? 3 : 1) * dt, 0, 1);  // posados y a oscuras se aburre el triple
  // con interés va hacia el submarino (o al señuelo); sin él vuelve a su guarida, lejos; con bengala huye
  const lejos = { x: s.x + (b.x >= s.x ? 160 : -160), y: 280 };
  const meta = e.bengala ? lejos : lata ? e.senuelo : b.interes > 0.25 ? s : lejos;
  const dm = dist(b, meta), vel = e.bengala ? 4 : b.interes > 0.25 ? 0.8 + 2.6 * b.interes : 1.4;
  if (lata && dist(b, e.senuelo) < 8 && !e.senuelo.llegó) { e.senuelo.llegó = true; e.cuenta.llevado++; }
  if (dm > 0.5) { b.x += ((meta.x - b.x) / dm) * vel * dt; b.y += ((meta.y - b.y) / dm) * vel * dt; }
  b.y = Math.min(b.y, fondo(b.x, e.sem) - 1); b.y = Math.max(b.y, 15);
  if (d < 40 && !b.rondando) { b.rondando = true; msg(e, 'Se oye algo fuera… (silencio)', 'alarma'); }
  if (d > 70) b.rondando = false;
  if (d < 9 && e.ruido > 12 && e.t - b.ultimoGolpe > 5) { b.ultimoGolpe = e.t; e.casco -= 2.5; e.pico += 10; msg(e, 'Algo golpea el casco', 'mal'); }
  // aguantar la respiración: la sentina inundada se cruza en 8 s como mucho; si no, te sacan tosiendo por una escala
  for (const j of e.jugadores) {
    if (bajoAgua(j, e.agua)) { j.aire = (j.aire ?? AIRE) - dt; if (j.aire <= 0) sacar(e, j); }
    else j.aire = Math.min(AIRE, (j.aire ?? AIRE) + dt * 2);
  }
  if (e.esclusa) pasoBuzo(e, dt);
  // averías
  if (e.t > e.proxAveria) { nuevaAveria(e); e.proxAveria = e.t + 60 + rng(e.sem + e.nAveria * 31)() * 40; }
  if (e.t > e.proxFusible) saltaFusible(e);
  for (const a of e.averias) if (a.tipo === 'fuego') e.casco -= 0.08 * dt;
  const vias = e.averias.filter((a) => a.tipo === 'agua').length;
  const chorros = e.averias.filter((a) => a.tipo === 'tubo' && e.valvulas[a.color]).length;   // tubería reventada y abierta: el triple
  e.agua = lim(e.agua + vias * 0.2 * dt + chorros * SOLDAR.chorro * dt + (e.chapuza === 'gotera' ? 0.01 * dt : 0) - (bombaVa(e) ? 0.55 * dt : 0), 0, 100);
  // tuberías: revientan (hasta dos por inmersión), más fácil en hondo
  if (e.t > e.proxTubo && e.nTubo < 2) reventar(e, e.tuboForzado);

  // parches puestos en hondo: saltan a los 90 s si no se sueldan encima
  for (const pa of [...e.parches]) if (e.t >= pa.salta) {
    e.parches.splice(e.parches.indexOf(pa), 1); e.cuenta.parchesSaltan++;
    e.averias.push({ id: 'v' + e.nAveria++, tipo: 'agua', sala: -1, x: pa.x, n: pa.n, lado: pa.lado, progreso: 0 });
    msg(e, `¡Ha saltado el parche de la ${nombreZona(pa.x, pa.n)}! En hondo hay que soldarlos encima`, 'alarma');
  }
  // válvulas cerradas: recordatorio de vez en cuando
  for (const c of COLORES) if (!e.valvulas[c] && !e.averias.some((a) => a.tipo === 'tubo' && a.color === c) && e.t - (e.cerrada[c] ?? e.t) > 25) msgUna(e, `${cerradaQuien(e, c)} (${TUBOS[c].corta})`, 'alarma', 30);
  // la puerta del camarote se cierra sola (chapuza)
  if (e.chapuza === 'puerta' && !e.puerta.cerrada && e.t > e.puerta.prox) { e.puerta.cerrada = true; e.pico += 6; msg(e, '¡PAM! Se ha cerrado sola la puerta del CAMAROTE', 'info'); }
  // batería: se gasta con lo encendido; la manivela da un 1 % cada 2 s
  e.bateria = lim(e.bateria - (e.apagon != null ? 0 : (0.03 + 0.03 * (e.apagado ? 0 : fichasUsadas(e))) * dt) + (manivela ? 0.5 * dt : 0), 0, 100);
  if (e.bateria <= 0 && e.apagon == null) { e.apagon = e.t; e.apagado = true; e.cuenta.apagones++; msg(e, `¡APAGÓN! ${GRACIA} s para darle a la MANIVELA (MÁQUINAS)`, 'alarma'); }
  if (e.apagon != null && e.bateria >= LEVANTA) { e.apagon = null; msg(e, 'Batería levantada a manivela: ya se puede ENCENDER', 'bien'); }
  // avisos largos antes de perder
  for (const k of ['agua', 'bateria', 'casco']) {
    const v = k === 'agua' ? e.agua : e[k];
    const nivel = AVISOS[k].filter((u) => (k === 'agua' ? v >= u : v <= u)).length;
    if (nivel > e.avisados[k]) { e.avisados[k] = nivel; msg(e, AVISO_TXT[k][nivel - 1], 'alarma'); }
  }
  if (e.agua >= 100) return acabar(e, 'agua');
  if (e.apagon != null && e.t - e.apagon >= GRACIA) return acabar(e, 'bateria');
  if (e.casco <= 0) return acabar(e, 'casco');
  if (e.cogidas >= OBJETIVO && s.y <= 1.5) return acabar(e, 'ganada');
}
const AVISO_TXT = {
  agua: ['¡La SENTINA se ha inundado! Se cruza aguantando la respiración', 'Agua por las rodillas, arriba', '¡El agua casi llega al techo!'],
  bateria: ['Batería al 30 %', 'Batería al 15 %: hay que subir', '¡Batería al 5 %!'],
  casco: ['El casco cruje', 'El casco está muy dañado', '¡El casco va a reventar!'],
};
export const FINALES = {
  ganada: '¡Arriba con la carga! Habéis vuelto a la superficie.',
  agua: 'El agua llegó al techo.',
  bateria: 'La batería se acabó en el fondo.',
  casco: 'La criatura rompió el casco.',
};
function acabar(e, como) { e.fin = como; msg(e, FINALES[como], como === 'ganada' ? 'bien' : 'mal'); }

function sacar(e, j) {
  j.aire = AIRE; j.sube = null; j.saca = (j.saca || 0) + 1;
  if ((j.n ?? 0) !== 1) return;
  const p = PASOS.filter((q) => !q.soloBajar && q.a === 1).sort((a, b) => Math.abs(a.x - j.x) - Math.abs(b.x - j.x))[0];
  j.n = 0; j.x = p.x;
  msg(e, `¡${j.nombre} se ahogaba en la ${nombreZona(p.x, 1)}! Sale tosiendo por la ${p.nombre}`, 'mal');
}
export const fantasma = (e) => SIS5[[2, 3, 1, 4, 0][e.sem % 5]];
function saltaFusible(e) {
  const r = rng(e.sem * 11 + e.nFusible++ * 17);
  const uso = { ...e.energia, bomba: e.bomba ? 1 : 0 };
  const fuerte = SIS5.some((k) => uso[k] >= 2);
  const chap = e.chapuza === 'gotera' ? 0.7 : e.chapuza === 'fantasma' ? 0.8 : 1;   // gotera sobre el cuadro; fusible fantasma
  e.proxFusible = e.t + (90 + r() * 60) * (fuerte ? 0.65 : 1) * chap;   // antes si un sistema va a 2
  const vivos = SIS5.filter((k) => e.fusibles[k]);
  if (!vivos.length) return;
  const peso = (v) => (1 + uso[v] * 2) * (e.chapuza === 'fantasma' && v === fantasma(e) ? 2 : 1);
  let tot = 0; for (const k of vivos) tot += peso(k);     // salta más el que más trabaja (y el fantasma, el doble)
  let x = r() * tot, k = vivos[0];
  for (const v of vivos) { x -= peso(v); if (x <= 0) { k = v; break; } }
  if (e.chapuza === 'fantasma' && vivos.includes(fantasma(e)) && r() < 0.4) k = fantasma(e);   // el fantasma salta el doble que los demás

  e.fusibles[k] = 0;
  msg(e, `¡Ha saltado el fusible de ${k.toUpperCase()}! (cuadro en la SENTINA, repuestos en la taquilla del CAMAROTE)`, 'alarma');
}

// revienta una tubería que no esté ya reventada
export function reventar(e, color) {
  const r = rng(e.sem * 19 + e.nTubo * 41 + 3);
  e.nTubo++; e.proxTubo = e.t + (200 + r() * 100) * (e.sub.y > HONDO ? 0.7 : 1);
  const libres = COLORES.filter((c) => !e.averias.some((a) => a.tipo === 'tubo' && a.color === c));
  const c = color && libres.includes(color) ? color : libres[Math.floor(r() * libres.length)];
  if (!c) return;
  const sitio = TUBOS[c].revienta[r() < 0.5 ? 0 : 1];
  e.averias.push({ id: 't' + e.nTubo, tipo: 'tubo', color: c, sala: -1, x: sitio.x, n: sitio.n, lado: 1, progreso: 0 });
  e.cuenta.tubos++; e.pico += 20;
  msg(e, `¡Revienta la tubería ${TUBOS[c].nombre} en la ${nombreZona(sitio.x, sitio.n)}! Cierra ${dondeValvula(e, c)} y suelda (soldador en la BODEGA)`, 'alarma');
}
function nuevaAveria(e, forzar, enSala) {
  if (e.averias.length >= 4) return;
  const r = rng(e.sem * 7 + e.nAveria++ * 13);
  const tipo = forzar || (r() < 0.6 ? 'agua' : 'fuego');
  if (tipo === 'fuego' && e.averias.some((a) => a.tipo === 'fuego')) return nuevaAveria(e, 'agua');
  // sale en una sala distinta de la de su herramienta: alguien tiene que levantarse
  const sala = enSala ?? (tipo === 'agua' ? (r() < 0.5 ? 0 : 2) : (r() < 0.5 ? 0 : 1));
  // sala 3 = la SENTINA, junto al cuadro (la chispa de la cuchara)
  const n = sala === 3 ? 1 : 0;
  let x = sala === 3 ? PUNTOS.cuadro + 0.6 : BASE[sala] + 1 + r() * 4, lado = sala === 3 ? 1 : r() < 0.5 ? -1 : 1;
  if (tipo === 'agua' && sala !== 3) {   // la vía de agua, en uno de sus sitios fijos de la pared libre (antes, al azar: salía encima de los tableros)
    const libres = SITIOS_AGUA.filter((s) => s.sala === sala && !e.averias.some((a) => a.tipo === 'agua' && Math.abs(a.x - s.x) < 0.8) && !e.parches.some((p) => (p.n ?? 0) === n && Math.abs(p.x - s.x) < 0.8));
    if (!libres.length) return;   // no encima de otra ni de un parche
    ({ x, lado } = libres[Math.floor(r() * libres.length)]);
  }
  e.averias.push({ id: e.nAveria, tipo, sala, x, n, lado, progreso: 0 });
  const donde = nombreZona(x, n);
  msg(e, tipo === 'agua' ? `¡Vía de agua en ${donde}! (parches en TIMÓN)` : `¡Fuego en ${donde}! (extintor en MÁQUINAS)`, 'alarma');
}

// ---------------- acciones de los jugadores ----------------
// Cada acción se valida: tienes que estar en la sala del puesto, cerca, y sin fuego en esa sala.
export const PUESTO = { pulso: 0, brazo: 0, pinza: 0, motor: 1, lastre: 1, posar: 1, energia: 2, bomba: 2, apagar: 2 };
export function enPuesto(e, i, sala) { return cercaDe(e.jugadores[i], CONSOLAS[sala], 0, 2.6); }

export function aplicar(e, i, a) {
  if (e.fin) return false;
  const j = e.jugadores[i]; if (!j) return false;
  if (j.perdido || j.desmayo > e.t) return false;
  if (j.fuera && !['bpos', 'luz', 'tocar', 'entrar'].includes(a.t)) return false;
  { const r = e.esclusa ? aplicarBuzo(e, i, a) : undefined; if (r !== undefined) return r; }
  if (a.t === 'pos') {
    if (a.saca != null && a.saca !== (j.saca || 0)) return false;   // te acaban de sacar del agua: vale la posición del anfitrión
    const n = [0, 1, 2].includes(a.n) ? a.n : (j.n ?? 0);
    j.n = n; j.x = lim(a.x, RANGO[n][0], RANGO[n][1]); j.rot = a.rot; j.sube = a.sube || null; return true;
  }
  if ((a.t === 'coger' || a.t === 'dejar') && (a.h === 'soldador' || (!a.h && j.lleva === 'soldador'))) {   // el soldador, en el banco de la BODEGA
    if (!cercaDe(j, BANCO.x, BANCO.n, 1.6)) return false;
    if (a.t === 'coger') {
      if (j.lleva || e.jugadores.some((o) => o.lleva === 'soldador')) return false;
      j.lleva = 'soldador'; if (!e.soldador.cargas) msg(e, 'El soldador no tiene cargas: no suelda', 'info'); return true;
    }
    if (j.lleva === 'soldador') j.lleva = null;
    return true;
  }
  if (a.t === 'valvula') {   // girar el volante de una válvula (abrir o cerrar)
    const c = a.c, tb = TUBOS[c];
    if (!tb || !cercaDe(j, tb.valvula.x, tb.valvula.n, 1.2)) return false;
    const v = a.v ?? !e.valvulas[c];
    if (v === e.valvulas[c]) return true;
    e.valvulas[c] = v; e.pico += 3;
    const rota = e.averias.some((q) => q.tipo === 'tubo' && q.color === c);
    if (!v) { e.cerrada[c] = e.t; e.cuenta.cerradas++; msg(e, `Válvula ${sinColor(e, c) ? 'sin color' : TUBOS[c].nombre} CERRADA: ${tb.corta}` + (rota ? '. Ya se puede soldar' : ''), rota ? 'bien' : 'info'); }
    else { delete e.cerrada[c]; e.cuenta.abiertas++; msg(e, `Válvula ${sinColor(e, c) ? 'sin color' : TUBOS[c].nombre} ABIERTA` + (rota ? `: ¡la tubería sigue reventada y mete agua!` : ': vuelve el ' + tb.uso), rota ? 'mal' : 'bien'); }
    return true;
  }
  if (a.t === 'soldar') {    // soldar con el soldador: una tubería (válvula cerrada), un parche puesto en hondo o una grieta del casco
    if (j.lleva !== 'soldador') return false;
    if (e.soldador.cargas <= 0) { msgUna(e, 'Al soldador no le quedan cargas', 'mal'); return false; }
    j.suelda = e.t;   // solo para el dibujo: los demás lo ven soldando (no cambia ninguna regla)
    if (a.id === 'casco') {
      if (e.casco >= 100) return false;
      e.grieta += SOLDAR.casco; e.pico += 1;
      if (e.grieta >= 1) { e.grieta = 0; e.casco = Math.min(100, e.casco + 10); e.soldador.cargas--; e.cuenta.grietas++; msg(e, `Grieta del casco soldada (+10). Quedan ${e.soldador.cargas} cargas`, 'bien'); }
      return true;
    }
    const pa = e.parches.find((q) => q.id === a.id);
    if (pa) {
      if (!cercaDe(j, pa.x, pa.n, 1.8)) return false;
      pa.progreso = (pa.progreso || 0) + SOLDAR.parche; e.pico += 1;
      if (pa.progreso >= 1) { e.parches.splice(e.parches.indexOf(pa), 1); e.soldador.cargas--; e.cuenta.parchesSoldados++; msg(e, `Parche soldado: ya no salta. Quedan ${e.soldador.cargas} cargas`, 'bien'); }
      return true;
    }
    const av = e.averias.find((v) => v.id === a.id && v.tipo === 'tubo');
    if (!av || !cercaDe(j, av.x, av.n ?? 0, 1.8)) return false;
    if (e.valvulas[av.color]) { msgUna(e, `¡Sale agua a presión! Cierra antes ${dondeValvula(e, av.color)}`, 'mal'); return false; }
    av.progreso += SOLDAR.tubo; e.pico += 1;
    if (av.progreso >= 1) {
      e.averias = e.averias.filter((v) => v !== av); e.soldador.cargas--; e.cuenta.soldados++;
      msg(e, `Tubería ${TUBOS[av.color].nombre} soldada. ¡Ahora hay que volver a ABRIR ${dondeValvula(e, av.color)}! (quedan ${e.soldador.cargas} cargas)`, 'bien');
    }
    return true;
  }
  if (a.t === 'puerta') {   // empujar la puerta del camarote que se ha cerrado sola
    if (!e.puerta?.cerrada || !cercaDe(j, PUERTA_X, 0, 1.4)) return false;
    e.puerta.cerrada = false; e.puerta.prox = e.t + 35 + rng(e.sem + e.t * 7)() * 30; return true;
  }
  if ((a.t === 'coger' || a.t === 'dejar') && (a.h ? ALMACEN[a.h] != null : !Object.values(ESTANTES).some((x) => cercaDe(j, x, 0)))) {
    // taquilla y caja de señuelos: se coge uno (con existencias); se devuelve donde se cogió
    const h = a.h || Object.keys(ALMACEN).filter((k) => NIVEL[k] === (j.n ?? 0)).sort((p, q) => Math.abs(j.x - ALMACEN[p]) - Math.abs(j.x - ALMACEN[q]))[0];
    if (!h || !cercaDe(j, ALMACEN[h], NIVEL[h])) return false;
    if (a.t === 'coger') {
      if (j.lleva) return false;
      if (e.stock[h] > 0) { e.stock[h]--; j.lleva = DA[h]; }
      else if (h === 'fusibles') { j.lleva = 'cuchara'; msg(e, 'No quedan fusibles: coges una CUCHARA para puentear (a veces prende fuego)', 'info'); }
      else { msg(e, `No quedan ${h === 'bengalas' ? 'bengalas' : 'señuelos'}`, 'info'); return false; }
      return true;
    }
    if (j.lleva === DA[h]) { e.stock[h]++; j.lleva = null; } else if (h === 'fusibles' && j.lleva === 'cuchara') j.lleva = null;
    return true;
  }
  if (a.t === 'coger' || a.t === 'dejar') { // coger o dejar la herramienta en su estante (repetirlo no cambia nada)
    for (const [h, x] of Object.entries(ESTANTES)) if (cercaDe(j, x, 0)) {
      if (a.t === 'coger' && !j.lleva && !(h === 'extintor' && e.jugadores.some((o) => o.lleva === 'extintor'))) j.lleva = h;
      if (a.t === 'dejar' && j.lleva === h) j.lleva = null;
      return true;
    }
    return false;
  }
  if (a.t === 'arreglar') {
    const av = e.averias.find((v) => v.id === a.id);
    if (!av || !cercaDe(j, av.x, av.n ?? 0, 1.8)) return false;
    if (j.lleva !== (av.tipo === 'agua' ? 'parche' : 'extintor')) return false;
    av.progreso += 0.09;
    if (av.progreso >= 1) {
      e.averias = e.averias.filter((v) => v !== av);
      if (av.tipo === 'agua' && e.sub.y > HONDO) {   // en hondo el parche no aguanta: salta a los 90 s si no se suelda encima
        e.parches.push({ id: 'p' + e.nParche++, x: av.x, n: av.n ?? 0, lado: av.lado, salta: e.t + SALTA, progreso: 0 }); e.cuenta.parchesHondos++;
        msg(e, `Vía tapada… pero a ${Math.round(e.sub.y)} m el parche aguanta ${SALTA} s. ¡Hay que soldarlo encima!`, 'alarma');
      } else msg(e, av.tipo === 'agua' ? 'Vía de agua tapada' : 'Fuego apagado', 'bien');
      if (j.lleva === 'parche') j.lleva = null;
    }
    return true;
  }
  const junto = (k) => cercaDe(j, PUNTOS[k], NIVEL[k]);
  if (a.t === 'fusible') {   // poner un fusible (o la cuchara) en el cuadro
    if (!junto('cuadro') || !['fusible', 'cuchara'].includes(j.lleva)) return false;
    const k = a.k && e.fusibles[a.k] === 0 ? a.k : SIS5.find((v) => e.fusibles[v] === 0);
    if (!k) return false;
    e.fusibles[k] = 1; e.pico += 4;
    if (j.lleva === 'cuchara') {
      e.cuenta.cuchara++;
      if (rng(e.sem * 5 + e.cuenta.cuchara * 29)() < 0.35) { msg(e, `Puenteado ${k.toUpperCase()} con la cuchara… ¡y salta una chispa!`, 'mal'); nuevaAveria(e, 'fuego', 3); }
      else msg(e, `Puenteado ${k.toUpperCase()} con la cuchara`, 'bien');
    } else { e.cuenta.fusibles++; msg(e, `Fusible de ${k.toUpperCase()} cambiado`, 'bien'); }
    j.lleva = null; return true;
  }
  if (a.t === 'manivela') {  // se manda mientras se gira; dur = cuánto vale el envío en segundos de juego
    if (!junto('manivela') || j.lleva) return false;
    if (!(j.gira > e.t)) e.cuenta.manivela++;
    j.gira = e.t + lim(a.dur ?? 0.6, 0.2, 4); return true;
  }
  if (a.t === 'senuelo') {   // disparar un señuelo por el tubo de popa: cae detrás y hace ruido 30 s
    if (!junto('tubo') || j.lleva !== 'senuelo') return false;
    const x = e.sub.x - SENUELO.atras, y = Math.min(fondo(x, e.sem) - 1, e.sub.y + 12);
    e.senuelo = { x, y, hasta: e.t + SENUELO.dura }; j.lleva = null; e.pico += 8; e.cuenta.senuelos++;
    msg(e, 'Señuelo fuera: suena detrás del barco 30 s', 'bien'); return true;
  }
  if (a.t === 'bengala') {   // disparar una bengala por el tubo del timón: la criatura huye 20 s
    if (!junto('bengala') || j.lleva !== 'bengala') return false;
    e.bengala = { hasta: e.t + BENGALA }; j.lleva = null; e.cuenta.bengalas++;
    msg(e, 'Bengala fuera: 20 s de luz, la criatura huye', 'bien'); return true;
  }
  if (a.t === 'soltar') {    // tirar de una anilla del lastre: sube 30 m de golpe, con estruendo
    if (!junto('anillas') || e.pesas <= 0) return false;
    e.pesas--; e.subida += PESA; e.mando.posar = false; e.pico += 60; e.cuenta.pesas++;
    msg(e, `¡Pesa de lastre soltada! Subís ${PESA} m de golpe (quedan ${e.pesas})`, 'alarma'); return true;
  }
  const sala = PUESTO[a.t];
  if (sala === undefined || !enPuesto(e, i, sala) || hayFuego(e, sala)) return false;
  const en = sistemas(e);
  switch (a.t) {
    case 'pulso':
      if (en.sonar < 1 || e.t - e.pulso.t < 2.5) return false;
      e.pulso = { t: e.t, x: e.sub.x, y: e.sub.y, alcance: en.sonar >= 2 ? 160 : 90, bx: e.bicho.x, by: e.bicho.y };
      e.pico += 38; return true;
    case 'brazo':
      if (en.brazo < 1) return false;
      if (a.hx != null) { e.brazo.x += lim(a.hx - e.brazo.x, -0.5, 0.5); e.brazo.y += lim(a.hy - e.brazo.y, -0.5, 0.5); } // hacia un punto (bots)
      else { e.brazo.x += (a.dx || 0) * 0.5; e.brazo.y += (a.dy || 0) * 0.5; }
      e.brazo.x = lim(e.brazo.x, -6, 6); e.brazo.y = lim(e.brazo.y, 0, 9); e.pico += 1.5; return true;
    case 'pinza': {
      if (en.brazo < 1) return false;
      const punta = { x: e.sub.x + e.brazo.x, y: e.sub.y + 2 + e.brazo.y };
      const c = e.cajas.find((k) => !k.cogida && dist(k, punta) < 1.6);
      if (c && Math.hypot(e.sub.vx, e.sub.vy) < 0.7) { c.cogida = true; e.cogidas++; e.pico += 14; e.brazo = { x: 0, y: 2 }; msg(e, `¡Caja cogida! (${e.cogidas}/${OBJETIVO})`, 'bien'); }
      else { e.pico += 12; e.clanks++; msg(e, c ? 'Se escurre: el submarino se mueve demasiado' : 'La pinza se cierra en el agua', 'info'); }
      return true;
    }
    case 'motor': { const v = lim(Math.round(a.v), -2, 2); if (e.chapuza === 'timon-tarde') { e.cola.push({ k: 'motor', v, t: e.t + 1 }); return true; } e.mando.motor = v; return true; }
    case 'posar': { const v = a.v ?? !e.mando.posar; if (v !== !!e.mando.posar) msg(e, v ? 'Palanca POSAR abajo: bajáis despacio hasta el fondo' : 'Palanca POSAR arriba: despegáis del fondo', 'info'); e.mando.posar = v; return true; }
    case 'lastre':
      if (e.chapuza === 'palanca' && e.t < e.mando.palancaHasta) return false; // la palanca se ha quedado en la mano
      if (e.valvulas.azul === false && a.v !== 0) msgUna(e, `La palanca del lastre va en vacío. ${cerradaQuien(e, 'azul')}`, 'alarma', 8);
      if (e.chapuza === 'timon-tarde') e.cola.push({ k: 'lastre', v: lim(Math.round(a.v), -1, 1), t: e.t + 1 });
      else e.mando.lastre = lim(Math.round(a.v), -1, 1);
      if (e.chapuza === 'palanca' && a.v !== 0) { e.mando.palancaHasta = e.t + 6; }
      return true;
    case 'energia': {
      const k = a.k; if (!['motor', 'sonar', 'luces', 'brazo'].includes(k)) return false;
      const tope = k === 'motor' || k === 'sonar' ? 2 : 1;
      const nuevo = lim(a.v != null ? Math.round(a.v) : e.energia[k] + (a.d > 0 ? 1 : -1), 0, tope);
      if (fichasUsadas(e) - e.energia[k] + nuevo > FICHAS) return false;
      e.energia[k] = nuevo; return true;
    }
    case 'bomba':
      { const v = a.v ?? !e.bomba;
        // sin una luz libre no arranca, pero lo dice y dice qué hacer (antes no pasaba nada y nadie sabía por qué)
        if (v && !e.bomba && fichasUsadas(e) >= FICHAS) { msgUna(e, `La BOMBA no arranca: no queda energía (${FICHAS} de ${FICHAS} luces en uso). Quita una luz con − a otra cosa y vuelve a pulsarla`, 'mal', 4); return false; }
        if (v && !e.bomba && e.chapuza === 'bomba-golpe' && !e.bombaTos) { e.bombaTos = true; e.pico += 5; msg(e, 'La bomba tose y no arranca… dale otro golpe', 'info'); return true; }
        if (v) e.bombaTos = false;
        if (v && !e.bomba && e.valvulas.roja === false) msgUna(e, `La bomba ruge pero no chupa. ${cerradaQuien(e, 'roja')}`, 'alarma', 8);
        e.bomba = v; return true; }

    case 'apagar': { const v = a.v ?? !e.apagado; if (v === e.apagado) return true; if (!v && e.apagon != null) { msg(e, `Sin batería no enciende: MANIVELA hasta el ${LEVANTA} %`, 'mal'); return false; } e.apagado = v; } msg(e, e.apagado ? 'TODO APAGADO' : 'Sistemas encendidos', 'info'); return true;
  }
  return false;
}

// ---------------- bots (para pruebas) ----------------
// modo: 'gana' juega bien; 'agua' no tapa vías; 'bateria' se queda en el fondo con todo encendido; 'casco' hace ruido sin parar.
// Devuelve { ir: x interior al que andar, acciones: [...] } para el jugador i.
export function bot(e, i, modo, mem = {}) {
  const s = e.sub, j = e.jugadores[i], C = (k) => ({ x: CONSOLAS[k], n: 0 }), out = { ir: C(i), acciones: [] };
  const cerca = (l) => cercaDe(j, l.x, l.n ?? 0, 0.5);
  const aqui = () => ({ x: j.x, n: j.n ?? 0 });
  const listos = modo === 'gana' || modo === 'manivela' || modo === 'senuelo' || modo === 'buzo' || modo === 'ahoga';   // los que usan los trucos
  if (j.fuera || j.perdido || j.desmayo > e.t) { const o = botBuzo(e, i, modo, mem, out); if (o) return o; out.ir = null; return out; }
  if (!(i === 2 && j.lleva && j.lleva !== 'traje')) { const o = botBuzo(e, i, modo, mem, { ir: C(i), acciones: [] }); if (o) return o; }
  const devolver = () => { out.ir = lugarDe(j.lleva); if (cerca(out.ir)) out.acciones.push(ALMACEN[Object.keys(DA).find((k) => DA[k] === j.lleva)] != null || j.lleva === 'cuchara' ? { t: 'dejar', h: j.lleva === 'cuchara' ? 'fusibles' : Object.keys(DA).find((k) => DA[k] === j.lleva) } : { t: 'dejar' }); return out; };
  const ir = (l, accion) => { out.ir = l; if (cerca(l)) out.acciones.push(accion); return out; };
  if (e.puerta?.cerrada && (j.n ?? 0) === 0 && Math.abs(j.x - PUERTA_X) < 1.0) out.acciones.push({ t: 'puerta' });   // la puerta que se cierra sola
  // máquinas: la batería, a manivela (en apagón o casi a cero, hasta el 20 %)
  if (i === 2 && listos) {
    if (e.apagon != null || (e.bateria < 4 && modo !== 'manivela')) mem.manivela = true;   // en «manivela» espera al apagón
    if (mem.manivela && e.bateria >= 20) mem.manivela = false;
    if (mem.manivela) { if (j.lleva) return devolver(); return ir(sitio('manivela'), { t: 'manivela', dur: 1.2 }); }
  }
  // timón: fusibles (antes, para el barco)
  const roto = modo !== 'agua' && i === 1 && SIS5.find((k) => !e.fusibles[k]);
  if (roto && !e.averias.some((a) => a.tipo === 'agua')) {
    if (e.mando.motor !== 0 || e.mando.lastre !== 0) { if (cerca(C(1))) { out.ir = aqui(); out.acciones.push({ t: 'motor', v: 0 }, { t: 'lastre', v: 0 }); return out; } }
    else if (['fusible', 'cuchara'].includes(j.lleva)) return ir(sitio('cuadro'), { t: 'fusible', k: roto });
    else if (j.lleva) return devolver();
    else return ir(sitio('fusibles'), { t: 'coger', h: 'fusibles' });
    if (!cerca(C(1))) { out.ir = C(1); return out; }
  }
  // sonar: tuberías (cerrar la válvula, coger el soldador, soldar, volver a abrir) y parches puestos en hondo
  if (i === 0 && modo !== 'agua') {
    const tubo = e.averias.find((a) => a.tipo === 'tubo');
    const abrir = modo !== 'olvida' && COLORES.find((c) => !e.valvulas[c] && !e.averias.some((a) => a.tipo === 'tubo' && a.color === c));
    const parche = e.soldador.cargas >= (e.nTubo < 2 ? 2 : 1) && e.parches.slice().sort((p, q) => p.salta - q.salta)[0];
    const valv = (c, v) => ir({ ...TUBOS[c].valvula }, { t: 'valvula', c, v });
    if (tubo && e.valvulas[tubo.color]) { if (j.lleva && j.lleva !== 'soldador') return devolver(); return valv(tubo.color, false); }
    if (tubo && e.soldador.cargas > 0) {
      if (j.lleva !== 'soldador') { if (j.lleva) return devolver(); return ir({ ...BANCO }, { t: 'coger', h: 'soldador' }); }
      out.ir = { x: tubo.x, n: tubo.n }; if (cercaDe(j, tubo.x, tubo.n, 1.2)) out.acciones.push({ t: 'soldar', id: tubo.id }); return out;
    }
    if (abrir) return valv(abrir, true);
    if (tubo && tubo.color === 'azul' && e.cogidas >= OBJETIVO) return valv('azul', true);   // sin cargas: abrir y achicar para poder subir
    if (parche) {
      if (j.lleva !== 'soldador') { if (j.lleva) return devolver(); return ir({ ...BANCO }, { t: 'coger', h: 'soldador' }); }
      out.ir = { x: parche.x, n: parche.n }; if (cercaDe(j, parche.x, parche.n, 1.2)) out.acciones.push({ t: 'soldar', id: parche.id }); return out;
    }
  }
  // sonar: si la criatura viene, señuelo por el tubo de popa
  if (i === 0 && listos) {
    const viene = e.bicho.interes > 0.3 && dist(e.bicho, s) < 90 && !e.senuelo && !e.bengala;
    if (j.lleva === 'senuelo') { if (viene || mem.tirar) { mem.tirar = true; return ir(sitio('tubo'), { t: 'senuelo' }); } return devolver(); }
    mem.tirar = false;
    if (viene && e.stock.senuelos > 0 && !j.lleva) return ir(sitio('senuelos'), { t: 'coger', h: 'senuelos' });
  }
  const bichoCerca = dist(e.bicho, s) < 35 && (modo === 'agua' || (e.bicho.interes > 0.2 && e.agua < 60)) && modo !== 'casco';
  // averías: el de timón tapa vías (lleva parches), el de máquinas apaga fuegos (lleva extintor)
  const mia = modo !== 'agua' && e.averias.find((a) => a.tipo !== 'tubo' && (a.tipo === 'agua' ? i === 1 : i === 2));
  if (mia) {
    const herr = herramientaDe(mia);

    if (i === 1 && (e.mando.motor !== 0 || e.mando.lastre !== 0) && cerca(C(1))) { out.ir = aqui(); out.acciones.push({ t: 'motor', v: 0 }, { t: 'lastre', v: 0 }); return out; }
    if (j.lleva && j.lleva !== herr) return devolver();
    if (j.lleva !== herr) { out.ir = lugarDe(herr); if (cerca(out.ir)) out.acciones.push({ t: 'coger' }); return out; }
    out.ir = { x: mia.x, n: mia.n ?? 0 }; if (cercaDe(j, mia.x, mia.n ?? 0, 1.2)) out.acciones.push({ t: 'arreglar', id: mia.id }); return out;
  }
  if (j.lleva) return devolver();
  if (!cerca(C(i))) return out;
  // a dónde vamos
  const caja = e.cajas.find((c) => !c.cogida);
  const quedarse = modo === 'bateria';
  const vuelta = e.cogidas >= OBJETIVO && !quedarse && !hayMision(e, modo);
  const obj = vuelta ? { x: s.x, y: 0 } : caja ? { x: caja.x, y: caja.y - 6.5 } : { x: s.x, y: 0 };
  const dx = obj.x - s.x, dy = obj.y - s.y;
  const llegando = !vuelta && Math.abs(dx) < 4.5 && Math.abs(dy) < 2.5;
  if (i === 1) { // timón: primero al través por arriba, luego baja; al volver, sube recto
    let motor = 0, lastre = 0;
    if (modo === 'casco') { motor = Math.sin(e.t / 6) > 0 ? 2 : -2; lastre = s.y < 25 ? 1 : 0; }
    else if (bichoCerca && !vuelta) { motor = 0; lastre = 0; }
    else {
      const alto = !vuelta && Math.abs(dx) > 15 && s.y > 40 ? -1 : 0;
      if (alto) lastre = -1;
      else if (vuelta || Math.abs(dx) < 15 || s.y < 40) {
        // anticipa (por la red las órdenes llegan tarde) y no toca la palanca por poco: si está atascada, oscila
        const dyP = dy - s.vy * 2.5, zona = e.chapuza === 'palanca' ? 2 : 1.2;
        lastre = dyP > zona ? 1 : dyP < -zona ? -1 : 0;
      }
      if (!vuelta) { const v = dx * 0.25 - s.vx * 0.9; motor = Math.abs(dx) > 12 ? Math.sign(dx) * (dist(e.bicho, s) > 120 ? 2 : 1) : Math.abs(v) > 0.25 ? Math.sign(v) : 0; }
      if (vuelta) motor = -Math.sign(s.vx) * (Math.abs(s.vx) > 0.3 ? 1 : 0);
    }
    if (motor !== e.mando.motor) out.acciones.push({ t: 'motor', v: motor });
    if (lastre !== e.mando.lastre) out.acciones.push({ t: 'lastre', v: lastre });
  }
  if (i === 2) { // máquinas
    if (modo === 'bateria') { out.acciones.push({ t: 'energia', k: 'sonar', v: 0 }, { t: 'energia', k: 'motor', v: 2 }, { t: 'bomba', v: true }); return out; }
    if (modo === 'casco') { if (!e.bomba && fichasUsadas(e) < FICHAS) out.acciones.push({ t: 'bomba', v: true }); return out; }
    if (bichoCerca && !vuelta) { if (!e.apagado) out.acciones.push({ t: 'apagar', v: true }); return out; }
    if (e.apagado && (dist(e.bicho, s) > 70 || (modo !== 'agua' && (e.bicho.interes < 0.2 || e.agua > 60)))) { out.acciones.push({ t: 'apagar', v: false }); return out; }
    if (e.apagado) return out;
    const quiero = llegando || (Math.abs(dx) < 8 && Math.abs(dy) < 6) ? { motor: 1, sonar: 0, luces: 1, brazo: 1 } : { motor: 2, sonar: 1, luces: 0, brazo: 0 };
    const achicar = e.agua > 20 || (e.bomba && e.agua > 4);
    if (achicar) { quiero.sonar = 0; if (quiero.motor + quiero.luces + quiero.brazo > 2) { quiero.luces = 0; quiero.brazo = 0; } }
    if (e.bomba && !achicar) out.acciones.push({ t: 'bomba', v: false });
    for (const k of ['motor', 'sonar', 'luces', 'brazo']) if (e.energia[k] > quiero[k]) out.acciones.push({ t: 'energia', k, v: quiero[k] });
    for (const k of ['motor', 'luces', 'brazo', 'sonar']) if (e.energia[k] < quiero[k]) out.acciones.push({ t: 'energia', k, v: quiero[k] });
    if (achicar && !e.bomba) out.acciones.push({ t: 'bomba', v: true });
  }
  if (i === 0) { // sonar y brazo
    if (modo === 'casco') { out.acciones.push({ t: 'pulso' }); return out; }
    if (!bichoCerca && e.t - e.pulso.t > 8 && !llegando) out.acciones.push({ t: 'pulso' });
    if (caja && llegando && e.energia.brazo >= 1 && !e.apagado) {
      const px = caja.x - s.x - e.brazo.x, py = caja.y - (s.y + 2) - e.brazo.y;
      if (Math.hypot(px, py) < 1.2) { if ((mem.ultPinza ?? -9) < e.t - 1) { mem.ultPinza = e.t; out.acciones.push({ t: 'pinza' }); } }
      else out.acciones.push({ t: 'brazo', hx: caja.x - s.x, hy: caja.y - (s.y + 2) });
    }
  }
  return out;
}
// andar hacia un destino {x, n} (o una x de arriba), con escalas y la sentina de uno; otros: los demás jugadores
export function andar(j, dest, dt, otros = []) { andarHacia(j, typeof dest === 'number' ? { x: dest, n: 0 } : dest, dt, otros); }
