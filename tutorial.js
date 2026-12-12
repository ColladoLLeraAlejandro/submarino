// Submarino · tutorial para aprender a jugar en solitario (apunte 6 de Alejandro, 10-12).
// Se entra desde la pantalla de inicio («Aprender a jugar, solo»). Es una inmersión de un jugador sin red, con las mismas
// reglas (logica.js no cambia): el tutorial solo prepara cada situación (un fuego, una vía de agua, un fusible…) y quita
// lo que estorbaría aprender (averías al azar, la criatura, perder). Cada paso se completa haciendo la cosa, no leyendo.
// Nada de esto corre en la partida normal: juego.js solo llama aquí si se ha entrado por el botón del tutorial.
import { fondo, reventar, msg, posado, OBJETIVO, fichasUsadas, FICHAS } from './logica.js';

const nada = () => {};
// texto: corto y sin jerga. donde: a qué sala ir. hecho(e, c, m): c = { yo, j, apuntado }; m = memoria del paso.
export const PASOS = [
  { id: 'andar', titulo: 'Mirar y andar', donde: 'TIMÓN, la sala de en medio',
    texto: 'Haz clic en la vista y mueve el ratón para mirar. Anda con W A S D. Ve hacia atrás, a la sala del TIMÓN.',
    hecho: (e, c) => c.yo.n === 0 && c.yo.x > 6.5 && c.yo.x < 12 },
  { id: 'motor', titulo: 'El motor', donde: 'TIMÓN',
    texto: 'Acércate al puesto del TIMÓN. Apunta con el punto a una tecla del MOTOR y haz clic: el barco avanza.',
    hecho: (e) => e.mando.motor !== 0 },
  { id: 'bajar', titulo: 'Bajar al fondo', donde: 'TIMÓN',
    texto: 'Baja la palanca de PROFUNDIDAD para sumergiros.',
    hecho: (e) => e.mando.lastre === 1 },
  { id: 'ruido', titulo: 'El ruido', donde: 'TIMÓN',
    texto: 'Arriba tienes la barra de RUIDO. Fuera vive algo que viene al ruido, y el motor hace mucho. Pon el MOTOR a cero.',
    hecho: (e) => e.mando.motor === 0 },
  { id: 'sonar', titulo: 'El sonar', donde: 'SONAR, delante del todo',
    texto: 'Ve al SONAR. Pulsa el botón rojo para lanzar un PULSO: en la pantalla verás el fondo y lo que se mueve fuera. También hace ruido.',
    preparar: (e, m) => { m.t0 = e.pulso.t; }, hecho: (e, c, m) => e.pulso.t !== m.t0 },
  { id: 'energia', titulo: 'La energía', donde: 'MÁQUINAS, al fondo de arriba',
    texto: 'Ve a MÁQUINAS. Solo hay 3 luces de energía para todo. Quítale una al MOTOR (−) y dásela al BRAZO (+).',
    hecho: (e) => e.energia.brazo >= 1 },
  { id: 'apagar', titulo: 'Apagar todo', donde: 'MÁQUINAS',
    texto: 'El botón grande de MÁQUINAS APAGA TODO: a oscuras no hacéis ruido, pero nada funciona. Apágalo y vuelve a encenderlo.',
    hecho: (e, c, m) => { if (e.apagado) m.visto = true; return m.visto && !e.apagado; } },
  { id: 'fuego', titulo: 'Fuego', donde: 'TIMÓN (el extintor está en MÁQUINAS)',
    texto: '¡Fuego en el TIMÓN! Mientras arde, ese puesto no funciona. Coge el EXTINTOR de su estante en MÁQUINAS y mantén E junto al fuego.',
    preparar: (e) => { e.averias.push({ id: 'tuto-fuego', tipo: 'fuego', sala: 1, x: 10.6, n: 0, lado: 1, progreso: 0 }); msg(e, '¡Fuego en el TIMÓN! (extintor en MÁQUINAS)', 'alarma'); },
    hecho: (e) => !e.averias.some((a) => a.id === 'tuto-fuego') },
  { id: 'agua', titulo: 'Vía de agua', donde: 'SONAR (los parches están en el TIMÓN)',
    texto: 'Entra agua en el SONAR. Deja el extintor en su estante (las manos solo llevan una cosa). Coge un PARCHE en el estante del TIMÓN y mantén E junto a la grieta.',
    preparar: (e) => { e.averias.push({ id: 'tuto-agua', tipo: 'agua', sala: 0, x: 3.6, n: 0, lado: 1, progreso: 0 }); msg(e, '¡Vía de agua en el SONAR! (parches en TIMÓN)', 'alarma'); },
    hecho: (e) => !e.averias.some((a) => a.id === 'tuto-agua') },
  { id: 'bomba', titulo: 'Sacar el agua', donde: 'MÁQUINAS',
    texto: 'El agua se junta abajo, en la SENTINA. La saca la BOMBA: es el botón NARANJA redondo del tablero de MÁQUINAS, a la izquierda del rojo grande. Gasta una luz de energía, y ahora están las 3 en uso: primero quita una con − (la del BRAZO, por ejemplo) y luego pulsa el botón NARANJA.',
    lista: (e) => [['Una luz libre (quita una con −)', fichasUsadas(e) < FICHAS || e.bomba], ['Botón NARANJA pulsado: BOMBA en marcha', e.bomba]],
    hecho: (e) => e.bomba },
  { id: 'fusible', titulo: 'Fusibles', donde: 'TAQUILLA del CAMAROTE y CUADRO de la SENTINA',
    texto: 'Ha saltado el FUSIBLE de las LUCES. Coge uno en la TAQUILLA del CAMAROTE. El CUADRO está debajo, en la SENTINA: se baja por el hueco de la litera del CAMAROTE. Ponlo en el cuadro.',
    preparar: (e) => { e.fusibles.luces = 0; msg(e, '¡Ha saltado el fusible de LUCES! (cuadro en la SENTINA, repuestos en la taquilla del CAMAROTE)', 'alarma'); },
    hecho: (e) => e.fusibles.luces === 1 },
  { id: 'tubo', titulo: 'Tuberías y soldador', donde: 'mira el mensaje: dice dónde está la fuga y su válvula',
    texto: 'Ha reventado una TUBERÍA y mete agua a presión. 1) Cierra su VÁLVULA (del mismo color). 2) Coge el SOLDADOR en el banco de la BODEGA y mantén E en la fuga. 3) Vuelve a ABRIR la válvula.',
    preparar: (e) => { reventar(e, 'amarilla'); },
    lista: (e) => { const roto = e.averias.some((a) => a.tipo === 'tubo'); return [['Válvula cerrada', !e.valvulas.amarilla || !roto], ['Soldada', !roto], ['Válvula abierta otra vez', !roto && e.valvulas.amarilla]]; },
    hecho: (e) => !e.averias.some((a) => a.tipo === 'tubo') && e.valvulas.amarilla && e.valvulas.roja && e.valvulas.azul },
  { id: 'bengala', titulo: 'Bengalas', donde: 'TAQUILLA del CAMAROTE y la TORRETA',
    texto: 'Las BENGALAS espantan a la criatura 20 segundos. Coge una en la TAQUILLA del CAMAROTE, sube a la TORRETA (escala del TIMÓN) y lánzala con su tubo.',
    preparar: (e, m) => { m.n = e.cuenta.bengalas; }, hecho: (e, c, m) => e.cuenta.bengalas > m.n },
  { id: 'periscopio', titulo: 'El periscopio', donde: 'TORRETA',
    texto: 'En la TORRETA, mira por el PERISCOPIO (clic o E). Con W lo dejas.',
    hecho: (e, c) => !!c.yo.peri },
  { id: 'senuelo', titulo: 'Señuelos', donde: 'BODEGA (abajo, delante) y MÁQUINAS',
    texto: 'Un SEÑUELO hace ruido lejos del barco y la criatura va a él. Coge uno en la caja de la BODEGA (escala del SONAR) y dispáralo por el tubo de MÁQUINAS, al fondo.',
    preparar: (e, m) => { m.n = e.cuenta.senuelos; }, hecho: (e, c, m) => e.cuenta.senuelos > m.n },
  { id: 'posar', titulo: 'Posar el barco', donde: 'TIMÓN',
    texto: 'Ya estáis cerca del fondo. Para salir de buzo, el barco tiene que estar quieto en el fondo: en el TIMÓN, baja la palanca POSAR y espera a tocarlo.',
    // (el tutorial os lleva a un fondo llano: es más fácil de ver; en cuesta también se puede volver a entrar)
    preparar: (e) => { const s = e.sub; let x = s.x, mejor = 1e9;
      for (let q = 20; q < 280; q += 2) { const d = Math.abs(fondo(q, e.sem) - fondo(q - 10.6, e.sem)) + Math.abs(fondo(q, e.sem) - fondo(q - 5, e.sem)); if (d < mejor) { mejor = d; x = q; } }
      Object.assign(s, { x, y: fondo(x, e.sem) - 10, vx: 0, vy: 0 }); e.mando.motor = 0; },
    lista: (e) => [['Palanca POSAR abajo', !!e.mando.posar], ['En el fondo', posado(e)]],
    hecho: (e) => posado(e) },
  { id: 'buzo', titulo: 'Salir de buzo', donde: 'ESCLUSA (abajo, detrás: escala de MÁQUINAS)',
    texto: 'Baja a la ESCLUSA. Mantén E en el TRAJE para ponértelo. Entra en la cámara, cierra la puerta de dentro, mantén E en el volante de INUNDAR, abre la PUERTA AL MAR y sal andando.',
    lista: (e, c) => [['Traje puesto', c.j.lleva === 'traje' || !!c.j.fuera], ['Puerta de dentro cerrada', !e.esclusa.dentro || !!c.j.fuera], ['Cámara inundada', e.esclusa.agua >= 1 || !!c.j.fuera], ['Puerta al mar abierta', e.esclusa.fuera || !!c.j.fuera], ['Fuera', !!c.j.fuera]],
    hecho: (e, c) => !!c.j.fuera },
  { id: 'volver', titulo: 'Volver a entrar', donde: 'fuera, junto a la escotilla',
    texto: 'Fuera tienes aire para 150 s y 30 m de cable. Vuelve a la escotilla y pulsa E para entrar. Dentro, cierra la PUERTA AL MAR (detrás de ti): la cámara se vacía sola en 8 s. En la partida de verdad la vacía la BOMBA de MÁQUINAS, que la lleva otro.',
    lista: (e, c) => [['Dentro', !c.j.fuera], ['PUERTA AL MAR cerrada', !c.j.fuera && !e.esclusa.fuera], ['Cámara vacía', !c.j.fuera && e.esclusa.agua === 0]],
    // (la vacía la regla del tutorial en buzo.js: e.tutorial; antes se vaciaba de golpe solo en este paso, y quien volvía a salir más tarde se quedaba encerrado)
    hecho: (e, c) => !c.j.fuera && !e.esclusa.fuera && e.esclusa.agua === 0 },
  { id: 'carrete', titulo: 'El carrete', donde: 'ESCLUSA',
    texto: 'Abre la puerta de dentro. Busca el CARRETE del cable y míralo: si el buzo se queda sin aire fuera, otro lo trae de vuelta manteniendo E aquí.',
    hecho: (e, c, m) => { if (c.apuntado?.id === 'carrete') m.mirado = (m.mirado || 0) + 1; return (m.mirado || 0) > 8; } },
  { id: 'brazo', titulo: 'El brazo y las cajas', donde: 'SONAR',
    texto: 'Ya estáis encima de una caja. En el SONAR, mira la pantalla de la CÁMARA DEL BRAZO, baja la pinza con las flechas hasta la caja y pulsa PINZA. El brazo necesita una luz de energía.',
    preparar: (e, m) => { const k = e.cajas.find((q) => !q.cogida); m.caja = k; },
    fijar: (e, m) => { const k = m.caja; if (!k) return; Object.assign(e.sub, { x: k.x - 1, y: k.y - 2 - 2 - 1.5, vx: 0, vy: 0 }); e.mando.motor = 0; e.mando.lastre = 0; },
    hecho: (e) => e.cogidas >= 1 },
  { id: 'subir', titulo: 'El objetivo', donde: 'TIMÓN',
    texto: `En la partida de verdad, sois tres y hacen falta ${OBJETIVO} cajas. Con ellas, a la superficie. Sin energía en el MOTOR no se sube: dásela en MÁQUINAS. Luego, en el TIMÓN, sube la palanca POSAR y la de PROFUNDIDAD.`,
    lista: (e) => [['Energía en el MOTOR', e.energia.motor >= 1], ['POSAR arriba', !e.mando.posar], ['PROFUNDIDAD arriba', e.mando.lastre === -1]],
    hecho: (e) => e.energia.motor >= 1 && e.mando.lastre === -1 && !e.mando.posar },
];

// El estado del tutorial en este navegador. Se crea con empezar() y lo mueve el bucle del anfitrión (tick).
export function crearTutorial() {
  const t = { paso: 0, m: {}, listo: null, fin: false, saltados: 0 };
  const P = () => PASOS[t.paso];
  t.empezar = (e) => { e.tutorial = true; quitarAzar(e); t.paso = 0; t.m = {}; (P().preparar || nada)(e, t.m); };
  t.siguiente = (e) => {
    if (t.paso >= PASOS.length - 1) { t.fin = true; return; }
    t.paso++; t.m = {}; t.listo = null; (P().preparar || nada)(e, t.m);
  };
  t.saltar = (e) => { t.saltados++; (P().alAcabar || nada)(e); limpiar(e); t.siguiente(e); };
  // cada vuelta del bucle del anfitrión: quita lo que estorba y mira si el paso está hecho
  t.tick = (e, c) => {
    if (t.fin) return;
    quitarAzar(e); (P().fijar || nada)(e, t.m);
    if (t.listo == null && P().hecho(e, c, t.m)) { t.listo = performance.now(); (P().alAcabar || nada)(e); }
    if (t.listo != null && performance.now() - t.listo > 1400) t.siguiente(e);
  };
  t.actual = () => ({ n: t.paso + 1, de: PASOS.length, ...P() });
  return t;
}
// Al saltar un paso se quita lo que ese paso había preparado (antes, saltar el del fuego dejaba el TIMÓN ardiendo para
// siempre: sin TIMÓN no se puede posar y no se llega a salir de buzo).
function limpiar(e) {
  e.averias = e.averias.filter((a) => !String(a.id).startsWith('tuto-') && a.tipo !== 'tubo');
  for (const k of Object.keys(e.fusibles)) e.fusibles[k] = 1;
  for (const c of Object.keys(e.valvulas)) e.valvulas[c] = true;
}
// Sin sorpresas mientras se aprende: ni averías al azar, ni chapuza, ni criatura, ni perder. (Solo en el tutorial.)
function quitarAzar(e) {
  e.proxAveria = e.proxFusible = e.proxTubo = 1e9; e.chapuza = null; if (e.puerta) { e.puerta.prox = 1e9; e.puerta.cerrada = false; }
  e.bicho.interes = 0; e.bicho.x = e.sub.x + 400; e.bicho.y = 280;
  e.bateria = Math.max(e.bateria, 60); e.casco = Math.max(e.casco, 60); e.agua = Math.min(e.agua, 30); e.apagon = null;
  e.soldador.cargas = Math.max(e.soldador.cargas, 2);
  if (e.buzo) e.buzo.aire = Math.max(e.buzo.aire, 40);   // solo, nadie te recogería desmayado: el aire no se acaba
  for (const k of ['fusibles', 'bengalas', 'senuelos']) e.stock[k] = Math.max(e.stock[k], 1);
  const s = e.sub, suelo = fondo(s.x, e.sem);
  if (!e.mando.posar && s.y + 2 > suelo - 6) { s.y = suelo - 8; s.vy = Math.min(0, s.vy); }   // no llega a chocar con el fondo (posando, baja sin golpe)
}

// El panel: arriba a la derecha, oscuro como el resto. Botones para saltar el paso o salir.
export function pintarPanel(el, t, e, c, ayuda) {
  if (t.fin) {
    const html = `<div class="tuto-paso">Tutorial terminado</div><h3>Ya sabes jugar</h3><p>Ahora, con dos amigos: «Crear sala» y pasadles el código. Cada uno en un puesto, y hablad mucho.</p><div class="fila"><button class="grande" id="tuto-salir">Volver al inicio</button></div>`;
    if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
    return;
  }
  const a = t.actual(), lista = a.lista ? a.lista(e, c) : null;
  const html = `<div class="tuto-paso">Paso ${a.n} de ${a.de}${t.listo != null ? ' · <b class="bien">¡Hecho!</b>' : ''}</div>
    <h3>${a.titulo}</h3><p>${ayuda(a.texto)}</p>
    ${lista ? `<ul class="tuto-lista">${lista.map(([txt, ok]) => `<li class="${ok ? 'bien' : ''}">${ok ? '✓' : '·'} ${txt}</li>`).join('')}</ul>` : ''}
    <p class="suave">Dónde: ${a.donde}</p>
    <div class="fila"><button id="tuto-saltar">Saltar este paso</button><button id="tuto-salir">Salir del tutorial</button></div>
    <p class="suave tuto-esc">Esc suelta el ratón para pulsar estos botones.</p>`;
  if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; }
}
