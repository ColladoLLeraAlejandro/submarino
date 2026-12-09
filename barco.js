// Submarino, tanda 2: el barco en dos alturas (más la torreta). Geometría pura, sin pantalla: la usan las reglas,
// la escena y los bots.
// Ejes del interior: x a lo largo (0 proa, 22 popa); n = nivel (0 arriba, 1 abajo, 2 torreta); z de lado (− babor).

export const LARGO = 22;
export const SUELO_Y = [0, -2.1, 2.5];            // altura del suelo de cada nivel (para la escena)
export const ALTO_N = [2.4, 2.0, 2.1];            // altura libre de cada nivel
export const VEL = { pie: 3, agachado: 2.5, gatas: 1.5 };
export const OJO = { pie: 1.6, agachado: 1.05, gatas: 0.55 };
export const AIRE = 8;                             // segundos aguantando la respiración
export const INUNDA = 40;                          // % de agua con el que la sentina está inundada
// Tanda 3: chapuzas que tocan el barco. Las fija logica.paso (y el cliente) según la chapuza de la inmersión.
export const AJUSTES = { peldano: false, escotilla: false, puerta: false, esclusa: false };   // esclusa: puerta de dentro cerrada (tanda 4)

// Zonas: nivel, de x0 a x1, postura y cuánto se puede apartar uno de lado (z)
export const ZONAS = [
  { id: 'SONAR', n: 0, x0: 0, x1: 6, postura: 'pie', z: [-0.9, 1.1] },
  { id: 'TIMÓN', n: 0, x0: 6, x1: 12, postura: 'pie', z: [-0.9, 1.1] },
  { id: 'CAMAROTE', n: 0, x0: 12, x1: 16, postura: 'pie', z: [-0.9, 1.0] },
  { id: 'MÁQUINAS', n: 0, x0: 16, x1: 22, postura: 'pie', z: [-0.9, 1.1] },
  { id: 'BODEGA', n: 1, x0: 0, x1: 9, postura: 'agachado', z: [-1.0, 1.1] },
  { id: 'SENTINA', n: 1, x0: 9, x1: 16, postura: 'gatas', z: [-0.18, 0.18] },
  { id: 'ESCLUSA', n: 1, x0: 16, x1: 22, postura: 'pie', z: [-1.0, 1.1] },
  { id: 'TORRETA', n: 2, x0: 9.6, x1: 12, postura: 'pie', z: [-0.7, 0.75] },
];
export const RANGO = [[0.4, LARGO - 0.4], [0.4, LARGO - 0.4], [9.9, 11.75]];   // x por la que se anda en cada nivel
export const MAMPAROS = { 0: [6, 12, 16], 1: [9, 16] };                       // se pasan por la puerta (o el agujero de la sentina)

// Pasos entre alturas. de = nivel de arriba, a = nivel de abajo. soloBajar: el hueco de la litera.
export const PASOS = [
  { id: 'escala-proa', x: 5.2, z: 0.85, de: 0, a: 1, dur: 2, nombre: 'ESCALA DE PROA', arriba: 'SONAR', abajo: 'BODEGA' },
  { id: 'escala-popa', x: 17.0, z: -0.8, de: 0, a: 1, get dur() { return AJUSTES.peldano ? 3 : 2; }, nombre: 'ESCALA DE POPA', arriba: 'MÁQUINAS', abajo: 'ESCLUSA' },
  { id: 'escala-torreta', x: 11.3, z: 0.45, de: 2, a: 0, dur: 2, nombre: 'ESCALA DE LA TORRETA', arriba: 'TORRETA', abajo: 'TIMÓN' },
  { id: 'litera', x: 14.7, z: 0.3, de: 0, a: 1, dur: 1, soloBajar: true, nombre: 'HUECO DE LA LITERA', arriba: 'CAMAROTE', abajo: 'SENTINA' },
];
export const pasoPorId = (id) => PASOS.find((p) => p.id === id);

const POR_NIVEL = [0, 1, 2].map((n) => ZONAS.filter((z) => z.n === n));
export function zonaDe(x, n = 0) { const zs = POR_NIVEL[n] || POR_NIVEL[0]; for (const z of zs) if (x < z.x1) return z; return zs[zs.length - 1]; }
export const nombreZona = (x, n) => zonaDe(x, n).id;
export const velEn = (x, n) => VEL[zonaDe(x, n).postura];
export const posturaEn = (x, n) => zonaDe(x, n).postura;

// Nivel del agua (y de la escena) según el % de agua: llena primero la sentina (al 40 % está inundada) y luego sube.
export function nivelAgua(agua) {
  return agua <= INUNDA ? SUELO_Y[1] + (agua / INUNDA) * 0.6 : SUELO_Y[1] + 0.6 + ((agua - INUNDA) / (100 - INUNDA)) * (ALTO_N[0] - SUELO_Y[1] - 0.6);
}
// ¿Tiene la cabeza debajo del agua? En la sentina basta con el 40 %; en el resto, según la altura de los ojos.
export function bajoAgua(j, agua) {
  if (j.sube) return false;
  const n = j.n ?? 0, z = zonaDe(j.x, n);
  if (z.id === 'SENTINA') return agua >= INUNDA;
  return SUELO_Y[n] + OJO[z.postura] < nivelAgua(agua);
}

// En la sentina no se adelanta a nadie: no puedes acercarte a menos de 0,8 m de otro que también esté dentro.
export const enSentina = (j) => (j.n ?? 0) === 1 && j.x > 9 - 0.3 && j.x < 16 + 0.3 && !j.sube;
export function topeSentina(j, xNueva, otros) {
  if ((j.n ?? 0) !== 1) return xNueva;
  const dentro = (x) => x > 9 - 0.3 && x < 16 + 0.3;
  if (!dentro(xNueva) && !dentro(j.x)) return xNueva;
  for (const o of otros) {
    if (o === j || !enSentina(o)) continue;
    const d0 = o.x - j.x, d1 = o.x - xNueva;
    if (Math.abs(d1) < 0.8 && Math.abs(d1) < Math.abs(d0)) return j.x;   // te acercas: no pasas (alejarte siempre se puede)
  }
  return xNueva;
}
// ¿Hay alguien justo debajo del hueco de la litera (o al pie de una escala)?
export function pieOcupado(paso, otros, yo) { return otros.some((o) => o !== yo && (o.n ?? 0) === paso.a && !o.sube && Math.abs(o.x - paso.x) < 0.7 && enSentina(o)); }

// Camino de (x, n) a (x2, n2): lista de tramos { x, n } y pasos { paso, sube }. Elige el paso más rápido.
function tiempoNivel(x, x2, n) { // a lo largo de un nivel, con la velocidad de cada zona
  const a = Math.min(x, x2), b = Math.max(x, x2); let t = 0;
  for (const z of ZONAS) if (z.n === n) { const l = Math.max(0, Math.min(b, z.x1) - Math.max(a, z.x0)); t += l / VEL[z.postura]; }
  return t;
}
export function camino(x, n, x2, n2) {
  if (n === n2) return { t: tiempoNivel(x, x2, n), tramos: [{ ir: x2, n }] };
  // de la torreta o hacia ella siempre por el timón
  if (n === 2 || n2 === 2) {
    const p = pasoPorId('escala-torreta');
    if (n === 2) { const r = camino(p.x, 0, x2, n2); return { t: tiempoNivel(x, p.x, 2) + p.dur + r.t, tramos: [{ ir: p.x, n: 2 }, { paso: p, baja: true }, ...r.tramos] }; }
    const r = camino(x, n, p.x, 0); return { t: r.t + p.dur + tiempoNivel(p.x, x2, 2), tramos: [...r.tramos, { paso: p, baja: false }, { ir: x2, n: 2 }] };
  }
  let mejor = null;
  for (const p of PASOS) {
    if (p.a === 2 || p.de === 2) continue;
    const baja = n === p.de && n2 === p.a;
    if (!baja && !(n === p.a && n2 === p.de)) continue;
    if (!baja && p.soloBajar) continue;
    const t = tiempoNivel(x, p.x, n) + p.dur + tiempoNivel(p.x, x2, n2);
    if (!mejor || t < mejor.t) mejor = { t, tramos: [{ ir: p.x, n }, { paso: p, baja }, { ir: x2, n: n2 }] };
  }
  return mejor;
}

// Andar un paso de tiempo hacia un destino {x, n} (bots y pruebas). Sube y baja escalas solo. otros: los demás jugadores.
export function andarHacia(j, dest, dt, otros = []) {
  if (j.n == null) j.n = 0;
  if (j.sube) {                         // subiendo o bajando: tarda lo que dura el paso
    j.sube.t += dt;
    const p = pasoPorId(j.sube.id);
    if (j.sube.t >= p.dur) { j.n = j.sube.a; j.x = p.x; j.sube = null; }
    return;
  }
  if (j.recula) {                       // en la sentina, de cara con otro: uno recula hasta fuera y espera
    const d = j.recula.x - j.x;
    if (Math.abs(d) > 1e-3) { j.x += Math.sign(d) * Math.min(Math.abs(d), velEn(j.x, j.n) * dt); return; }
    if ((j.recula.t -= dt) > 0) return;
    j.recula = null;
  }
  const c = camino(j.x, j.n, dest.x, dest.n ?? 0);
  if (!c) return;
  const tr = c.tramos[0];
  if (tr.paso) return empezarPaso(j, tr.paso, tr.baja, otros);
  const d = tr.ir - j.x;
  if (Math.abs(d) < 1e-3) { if (c.tramos[1]?.paso) return empezarPaso(j, c.tramos[1].paso, c.tramos[1].baja, otros); return; }
  const v = velEn(j.x + Math.sign(d) * 0.01, j.n);
  let nueva = j.x + Math.sign(d) * Math.min(Math.abs(d), v * dt);
  if (AJUSTES.puerta && j.n === 0) { if (d > 0 && j.x <= 12 && nueva > 11.75) nueva = 11.75; else if (d < 0 && j.x >= 12 && nueva < 12.25) nueva = 12.25; }   // puerta del camarote cerrada
  if (AJUSTES.esclusa && j.n === 1) { if (d > 0 && j.x <= 20.8 && nueva > 20.55) nueva = 20.55; else if (d < 0 && j.x >= 20.8 && nueva < 21.05) nueva = 21.05; }   // cámara de la esclusa cerrada

  const x = topeSentina(j, nueva, otros);
  if (x === j.x && nueva !== j.x) {
    j.atasco = (j.atasco || 0) + dt;
    const o = otros.find((q) => q !== j && enSentina(q) && Math.abs(q.x - j.x) < 0.85);
    if (o && j.atasco > 0.5) {
      // recula quien lleva menos camino dentro (si empatan, el que va hacia popa)
      const mio = d > 0 ? j.x - 9 : 16 - j.x, suyo = d > 0 ? 16 - o.x : o.x - 9;
      if (mio < suyo || (mio === suyo && d > 0)) { j.recula = { x: d > 0 ? 8.4 : 16.6, t: 1.5 }; j.atasco = 0; }
    }
  } else j.atasco = 0;
  j.x = x; j.rot = d < 0 ? Math.PI : 0;
}
export function empezarPaso(j, p, baja, otros = []) {
  if (Math.abs(j.x - p.x) > 0.8) return false;
  if (!baja && p.soloBajar) return false;
  if (baja && pieOcupado(p, otros, j)) return false;
  if (AJUSTES.escotilla && p.id === 'escala-proa') { j.escotilla = !j.escotilla; if (j.escotilla) return false; }   // solo abre a la segunda

  j.x = p.x; j.sube = { id: p.id, t: 0, de: baja ? p.de : p.a, a: baja ? p.a : p.de };
  return true;
}
