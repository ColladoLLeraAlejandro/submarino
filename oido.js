// Submarino · el oído: cuánto se oye a otro jugador según dónde estáis en el barco. Sin pantalla ni audio, para poder
// probarlo con `node prueba.mjs`. El audio de verdad (WebRTC y altavoces) está en llamada.js.
//
// El sonido va por dentro del barco, no a través del acero: si estáis en alturas distintas, llega por la escala o el
// hueco más a mano, y desde ahí (por eso suena hacia ese lado). Cada mamparo que cruza le quita, y una puerta cerrada
// aún más. El buzo de fuera no se oye por el casco: va con un teléfono por el cable del carrete (ver INTERFONOS).
import { PASOS, MAMPAROS } from './barco.js';
import { ESCLUSA } from './buzo.js';

// Los números, para cambiarlos jugando. Volumen 1 = como si lo tuvieras al lado.
export const OIDO = {
  cerca: 1.5,          // hasta aquí (metros) se oye entero
  mitad: 6,            // a «cerca + mitad» metros se oye a la mitad (22 m de barco: de punta a punta, a un cuarto)
  mamparo: 0.6,        // cada mamparo cruzado por su puerta abierta multiplica por esto
  puertaCerrada: 0.3,  // y si esa puerta está cerrada (la del CAMAROTE, o la de la cámara de la ESCLUSA), además por esto
  altura: 0.5,         // pasar de una altura a otra por una escala o el hueco de la litera
  subir: 2,            // metros que suma subir o bajar una escala
  corte: 0.03,         // por debajo de esto, nada (no se oye)
  pan: 0.8,            // cuánto se nota el lado (0 = nada, 1 = todo a un oído)
  radio: 0.9,          // volumen del interfono del buzo
  apagado: 0.35,       // cada obstáculo (mamparo, altura, puerta) deja pasar menos agudos: suena «al otro lado»
};
// El teléfono del buzo: un altavoz con micro junto al CARRETE (ESCLUSA) y el auricular del periscopio (TORRETA).
// Quien está fuera oye lo que se dice cerca de ellos, y quien está cerca de ellos le oye a él, con voz de radio vieja.
export const INTERFONOS = [{ id: 'carrete', x: ESCLUSA.carrete.x, n: ESCLUSA.carrete.n }, { id: 'periscopio', x: 11.0, n: 2 }];

const PUERTA_CAMAROTE = 12;   // = logica.PUERTA_X (aquí sin importar logica.js)
export const atenuar = (d) => (d <= OIDO.cerca ? 1 : 1 / (1 + (d - OIDO.cerca) / OIDO.mitad));

// Un tramo dentro de una misma altura: metros, mamparos cruzados y puertas cerradas en medio.
function tramo(x1, x2, n, puertas) {
  const a = Math.min(x1, x2), b = Math.max(x1, x2);
  const mamparos = (MAMPAROS[n] || []).filter((m) => m > a && m < b).length;
  let cerradas = 0;
  if (n === 0 && puertas.camarote && PUERTA_CAMAROTE > a && PUERTA_CAMAROTE < b) cerradas++;
  if (n === 1 && puertas.camara && ESCLUSA.dentro > a && ESCLUSA.dentro < b) cerradas++;
  return { d: b - a, mamparos, cerradas };
}
const pasosEntre = (n1, n2) => PASOS.filter((p) => (p.de === n1 && p.a === n2) || (p.de === n2 && p.a === n1));

// Caminos del sonido de (x1, n1) a (x2, n2): el mismo nivel, o por cada escala (y de la torreta abajo, por dos).
function caminos(x1, n1, x2, n2, puertas) {
  if (n1 === n2) { const t = tramo(x1, x2, n1, puertas); return [{ ...t, alturas: 0, desde: x2 }]; }
  const directos = pasosEntre(n1, n2);
  if (directos.length) return directos.map((p) => {
    const a = tramo(x1, p.x, n1, puertas), b = tramo(p.x, x2, n2, puertas);
    return { d: a.d + b.d + OIDO.subir, mamparos: a.mamparos + b.mamparos, cerradas: a.cerradas + b.cerradas, alturas: 1, desde: p.x };
  });
  // torreta (2) ↔ abajo (1): por la torreta al timón (0) y de ahí por la escala que toque
  const [p1] = pasosEntre(n1, 0);
  return caminos(p1.x, 0, x2, n2, puertas).map((c) => {
    const a = tramo(x1, p1.x, n1, puertas);
    return { d: c.d + a.d + OIDO.subir, mamparos: c.mamparos + a.mamparos, cerradas: c.cerradas + a.cerradas, alturas: c.alturas + 1, desde: p1.x };
  });
}
const volDe = (c) => atenuar(c.d) * OIDO.mamparo ** c.mamparos * OIDO.puertaCerrada ** c.cerradas * OIDO.altura ** c.alturas;

// Dentro del barco: { g (0..1), desde (x por donde te llega), tapado (obstáculos) }
export function porDentro(oye, habla, puertas = {}) {
  let mejor = null;
  for (const c of caminos(oye.x, oye.n ?? 0, habla.x, habla.n ?? 0, puertas)) { const g = volDe(c); if (!mejor || g > mejor.g) mejor = { g, desde: c.desde, tapado: c.mamparos + c.cerradas + c.alturas }; }
  if (mejor.g < OIDO.corte) mejor.g = 0;
  return mejor;
}
// Cuánto oye quien está dentro al interfono (el mejor de los dos), o null. Solo en la misma sala: sin mamparos en medio.
function alInterfono(dentro, puertas) {
  let mejor = null;
  for (const f of INTERFONOS) { const r = porDentro(dentro, f, puertas); if (r.g > 0 && r.tapado === 0 && (!mejor || r.g > mejor.g)) mejor = { ...r, desde: f.x, por: f.id }; }
  return mejor;
}

// Lo que oye «oye» de «habla». Cada uno: { x, n, rot, fuera }. puertas: { camarote, camara } (true = cerrada).
// Devuelve { g, pan (−1 izquierda … 1 derecha), radio (voz de interfono), tapado, por }.
export function comoSeOye(oye, habla, puertas = {}) {
  if (!oye || !habla) return { g: 1, pan: 0, radio: false, tapado: 0 };    // en la sala: todos a todo volumen
  if (oye.fuera && habla.fuera) return { g: 1, pan: 0, radio: false, tapado: 0 };
  if (habla.fuera) {   // el buzo habla: dentro solo se le oye por el interfono
    const r = alInterfono(oye, puertas);
    return r ? { g: r.g * OIDO.radio, pan: panDe(oye, r.desde), radio: true, tapado: r.tapado, por: r.por } : { g: 0, pan: 0, radio: true, tapado: 0 };
  }
  if (oye.fuera) {     // el buzo oye: por el auricular, lo que llega al micro del interfono
    const r = alInterfono(habla, puertas);
    return r ? { g: r.g * OIDO.radio, pan: 0, radio: true, tapado: r.tapado, por: r.por } : { g: 0, pan: 0, radio: true, tapado: 0 };
  }
  const r = porDentro(oye, habla, puertas);
  return { g: r.g, pan: panDe(oye, r.desde), radio: false, tapado: r.tapado };
}
// Hacia qué lado te llega, según hacia dónde miras: la derecha es (−sen rot, cos rot), como al andar de lado con D.
export function panDe(oye, desdeX) {
  const dx = desdeX - oye.x; if (Math.abs(dx) < 0.05) return 0;
  const lado = -Math.sin(oye.rot ?? 0) * Math.sign(dx) * Math.min(1, Math.abs(dx) / 2);
  return Math.max(-1, Math.min(1, lado * OIDO.pan));
}
// Cuántos agudos dejar pasar (Hz) con tantos obstáculos en medio.
export const agudos = (tapado) => Math.max(700, 18000 * OIDO.apagado ** tapado);
