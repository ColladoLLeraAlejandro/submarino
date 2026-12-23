// Mandos fingidos para las pruebas, con lo que manda cada uno DE VERDAD por cada pieza física. La prueba habla de piezas
// físicas («el botón de abajo del rombo», «joystick derecho a la derecha»); aquí se dice qué botón o eje llega.
// - liteD: 8BitDo Lite 2 en modo D, Chrome de Mac. Botones y cruceta, de lo que asignó Alejandro el 15-12 con el suyo
//   (~/juegos/mesa-gerencia/prueba-mandos/resultado-primera-prueba.json: A 0, B 1, X 3, Y 4…). Lleva las letras de Nintendo:
//   A está a la derecha, B abajo, X arriba, Y a la izquierda. L3 y R3 (13 y 14) son lo que toca por orden: el 14 no se
//   llegó a ver pulsado. Los gatillos mandan el botón y, a la vez, su eje (3 o 4) de −1 a 1.
// - liteS: el mismo en modo S. Llega como «Pro Controller», estándar.
// - raro: inventado, con todo desordenado y sin L3; un gatillo descansa a −1 donde iría el joystick izquierdo.
export const MANDOS = {
  liteD: { id: '8BitDo Lite 2 (Vendor: 2dc8 Product: 5112)', mapping: '', botones: 20, reposo: [0, 0, 0, -1, -1, 0, 0, 0, 0, 1.286],
    abajo: { b: 1 }, derecha: { b: 0 }, izquierda: { b: 4 }, arriba: { b: 3 }, L: { b: 6 }, R: { b: 7 }, L2: { b: 8, e: 3, v: 1 }, R2: { b: 9, e: 4, v: 1 },
    select: { b: 10 }, start: { b: 11 }, L3: { b: 13 }, R3: { b: 14 },
    cruzArriba: { e: 9, v: -1 }, cruzAbajo: { e: 9, v: 0.143 }, cruzIzquierda: { e: 9, v: 0.714 }, cruzDerecha: { e: 9, v: -0.429 }, izq: [0, 1, 1, 1], der: [2, 5, 1, 1] },
  liteS: { id: 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', mapping: 'standard', botones: 18, reposo: [0, 0, 0, 0],
    abajo: { b: 0 }, derecha: { b: 1 }, izquierda: { b: 2 }, arriba: { b: 3 }, L: { b: 4 }, R: { b: 5 }, L2: { b: 6 }, R2: { b: 7 },
    select: { b: 8 }, start: { b: 9 }, L3: { b: 10 }, R3: { b: 11 }, cruzArriba: { b: 12 }, cruzAbajo: { b: 13 }, cruzIzquierda: { b: 14 }, cruzDerecha: { b: 15 }, izq: [0, 1, 1, 1], der: [2, 3, 1, 1] },
  raro: { id: 'Mando raro (Vendor: 1234 Product: 5678)', mapping: '', botones: 16, reposo: [-1, 0, 0, 0, 0, 0, 0, 0],
    abajo: { b: 9 }, derecha: { b: 12 }, izquierda: { b: 0 }, arriba: { b: 7 }, L: { b: 2 }, R: { b: 15 }, L2: { e: 0, v: 1 }, R2: { b: 4, e: 2, v: 1 },
    select: { b: 1 }, start: { b: 3 }, R3: { b: 5 },   // sin L3
    cruzArriba: { e: 7, v: 1 }, cruzAbajo: { e: 7, v: -1 }, cruzIzquierda: { e: 6, v: -1 }, cruzDerecha: { e: 6, v: 1 }, izq: [4, 3, 1, -1], der: [5, 1, -1, 1] },
};
// se mete en la página antes de cargar: window.__pads y navigator.getGamepads
export function fingir(nombres) {
  window.__pads = nombres.map(({ m, index }) => ({ id: m.id, index, connected: true, mapping: m.mapping, timestamp: 0, axes: m.reposo.slice(), buttons: Array.from({ length: m.botones }, () => ({ pressed: false, touched: false, value: 0 })) }));
  window.__pad = window.__pads[0];
  navigator.getGamepads = () => { const l = [null, null, null, null]; for (const q of window.__pads) if (q.connected) l[q.index] = q; return l; };
}
// los dedos: pulsar piezas y mover joysticks del mando número n
export function dedos(pg, m, n = 0) {
  const espera = (ms) => pg.waitForTimeout(ms);
  const pieza = (k, si) => { const x = m[k]; if (!x) throw new Error(`este mando no tiene ${k}`); return pg.evaluate(([n, x, si, reposo]) => {
    const g = window.__pads[n]; if (x.b != null) g.buttons[x.b] = { pressed: si, touched: si, value: si ? 1 : 0 };
    if (x.e != null) g.axes[x.e] = si ? x.v : reposo[x.e]; g.timestamp++;
  }, [n, x, si, m.reposo]); };
  const joy = (cual, x, y) => pg.evaluate(([n, q, x, y]) => { const g = window.__pads[n]; g.axes[q[0]] = x * q[2]; g.axes[q[1]] = y * q[3]; g.timestamp++; }, [n, m[cual], x, y]);
  return { pieza, joy, espera, pulsar: async (k, ms = 90) => { await pieza(k, true); await espera(ms); await pieza(k, false); await espera(130); } };
}
