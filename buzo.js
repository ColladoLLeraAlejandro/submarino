// Submarino, tanda 4: salir y volver con escafandra. Reglas puras (sin pantalla ni red): las usan logica.js, los bots,
// la escena y el exterior.
//
// La ESCLUSA (abajo, popa) tiene una cámara al fondo (x 20,85 a 22) con dos puertas: la de dentro (mamparo en x 20,8)
// y la PUERTA AL MAR (pared de popa). Para salir: ponerse el TRAJE (3 s), entrar en la cámara, cerrar la de dentro,
// INUNDAR (8 s, ruido), abrir la de fuera y salir andando por ella. Para volver: entrar, cerrar la de fuera, que
// MÁQUINAS dé BOMBA (8 s vaciando) y abrir la de dentro.
//
// Fuera (mundo): x = metros hacia delante (como el submarino), y = profundidad (abajo +), z = de lado.
import { fondo, fondoNat, bombaVa, porQueNoBomba, msg, msgUna } from './logica.js';

export const BUZO = { aire: 150, cable: 30, vel: 1.5, linterna: 6, bengala: 25, embiste: 8, pierde: 40, recoge: 2, despierta: 10, perdido: 40, inunda: 8, vacia: 8, traje: 3 };
export const ESCLUSA = { traje: { x: 19.9, n: 1 }, carrete: { x: 18.2, n: 1 }, dentro: 20.8, valvula: { x: 21.45, n: 1 }, fuera: { x: 21.75, n: 1 }, camara: 20.85 };
// El pecio: el casco del carguero, tumbado a lo largo (x 290–350), de babor a estribor z −6 a 6. Su puerta, a estribor.
export const PECIO = { x0: 290, x1: 350,   // = CARGUERO de logica.js
  ancho: 6, puerta: { x: 298, z: 6.8 } };
export const POR_GOLPE = 0.25;   // los bots y el cliente mandan una acción de «mantener» cada 0,25 s

export const enCamara = (j) => !!j && !j.fuera && (j.n ?? 0) === 1 && j.x > ESCLUSA.camara && !j.sube;
const cerca = (j, l, r = 1.2) => !!j && !j.fuera && !j.sube && (j.n ?? 0) === l.n && Math.abs(j.x - l.x) < r;
// dónde sale el cable: la puerta al mar, en la popa del submarino (la proa mira a +x)
export const ancla = (e) => { const x = e.sub.x - 10.6; return { x, y: Math.min(e.sub.y + 1.2, fondo(x, e.sem) - 0.3), z: 0 }; };   // (si la popa toca un talud, la puerta queda a ras de fondo)
// el suelo que pisa el buzo: la cubierta del carguero encima del casco, el fondo de verdad alrededor
export function suelo(x, z, sem) { return x > PECIO.x0 && x < PECIO.x1 && Math.abs(z) < PECIO.ancho ? fondo(x, sem) : fondoNat(x, sem); }
export const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
export const buzoDe = (e, i) => (e.buzo && e.buzo.i === i ? e.buzo : null);
export const vista = (e) => (e.bengala ? BUZO.bengala : BUZO.linterna);   // hasta dónde ve el buzo

// lo que dice la puerta de dentro cerrada con agua en la cámara: lo que de verdad falta
export function faltaDentro(e) {
  const es = e.esclusa, pc = `${Math.round(es.agua * 100)} %`;
  if (es.fuera) return `PUERTA DE DENTRO: no abre, la cámara tiene agua (${pc}). Cierra antes la PUERTA AL MAR`;
  if (e.tutorial) return `PUERTA DE DENTRO: la cámara tiene agua (${pc}). ${es.volvio || es.vaciarTuto ? 'Se está vaciando sola: espera' : 'Clic o E: vaciarla (sola, 8 s)'}`;
  return `PUERTA DE DENTRO: cerrada, la cámara tiene agua (${pc}). BOMBA en MÁQUINAS para vaciarla`;
}
export function crearEsclusa() { return { dentro: true, fuera: false, agua: 0 }; }

function entra(e, rescate) {
  const b = e.buzo, j = e.jugadores[b.i];
  j.fuera = false; j.n = 1; j.x = 21.35; j.sube = null; j.rot = Math.PI;
  e.buzo = null; e.esclusa.volvio = true;
  if (rescate) { e.esclusa.fuera = false; j.desmayo = e.t + BUZO.despierta; e.cuenta.rescates++; msg(e, `¡${j.nombre} está dentro! El carrete cierra la PUERTA AL MAR. Despierta en 10 s. Ahora BOMBA (MÁQUINAS) para vaciar la ESCLUSA`, 'bien'); }
  else { e.cuenta.vueltas++; msg(e, e.tutorial ? `Has vuelto a la ESCLUSA: cierra la PUERTA AL MAR (detrás de ti) y la cámara se vacía sola` : `${j.nombre} ha vuelto a la ESCLUSA: cerrar la PUERTA AL MAR y pedir BOMBA a MÁQUINAS`, 'info'); }
}

// Un paso de tiempo de la esclusa y del buzo (lo llama logica.paso)
export function pasoBuzo(e, dt) {
  const es = e.esclusa;
  // La BOMBA vacía la cámara, salvo mientras alguien la está llenando para salir: el que va con el TRAJE dentro, con la
  // puerta al mar cerrada y sin haber vuelto aún, o quien mantiene el volante de INUNDAR. (Antes vaciaba lo mismo que
  // entraba y la cámara no se llenaba nunca con la bomba encendida.)
  const saliendo = !es.volvio && !e.buzo && e.jugadores.some((j) => enCamara(j) && j.lleva === 'traje');
  // En el TUTORIAL (solo, sin nadie en MÁQUINAS) la cámara se vacía sola cuando hace falta: al volver de fuera, o en
  // cuanto alguien intenta abrir la puerta de dentro con agua. Así nadie se queda encerrado, haga lo que haga.
  const vaciaSola = e.tutorial && (es.volvio || es.vaciarTuto) && !e.buzo;
  if (es.agua > 0 && !es.fuera && es.vaciando !== false && (bombaVa(e) || vaciaSola) && (!saliendo || vaciaSola) && !(es.inundando > e.t)) {
    es.agua = Math.max(0, es.agua - dt / BUZO.vacia);
    if (es.agua === 0) { es.volvio = false; es.vaciarTuto = false; msg(e, 'ESCLUSA vacía: ya se abre la puerta de dentro', 'bien'); }
  }
  if (es.agua > 0 && es.fuera && es.volvio && !e.buzo && e.jugadores.some(enCamara)) msgUna(e, 'Cierra la PUERTA AL MAR (detrás de ti): con ella abierta la cámara no se vacía', 'alarma', 12);
  if (!e.tutorial && es.agua > 0 && !es.fuera && es.volvio && !bombaVa(e) && e.jugadores.some(enCamara)) {
    const no = porQueNoBomba(e);   // encendida pero sin sacar agua: se dice por qué, para que nadie espere a ciegas
    if (no) msgUna(e, `La ESCLUSA no se vacía: la BOMBA está encendida pero ${no}`, 'alarma', 15);
    else msgUna(e, 'Hay alguien en la ESCLUSA llena: ¡BOMBA en MÁQUINAS para vaciarla!', 'alarma', 25);
  }
  const b = e.buzo; if (!b) return;
  const j = e.jugadores[b.i], A = ancla(e);
  if (b.estado === 'fuera') {
    b.aire -= dt;
    if (b.aire <= 30 && !b.avisoAire) { b.avisoAire = true; msg(e, `${j.nombre} va justo de aire (30 s)`, 'alarma'); }
    if (b.aire <= 0) { b.aire = 0; b.estado = 'desmayado'; b.desde = e.t; b.luz = false; e.cuenta.desmayos++; msg(e, `¡${j.nombre} se ha quedado sin aire y se desmaya! Recoged el CABLE a manivela (CARRETE, ESCLUSA): 40 s`, 'alarma'); }
    // la criatura: va al ruido del barco, no al buzo; pero si pasa cerca de uno que anda o lleva la luz, lo embiste
    const bi = e.bicho, d = Math.hypot(bi.x - b.x, bi.y - b.y, b.z);
    if (d < BUZO.embiste && (b.anda > e.t || b.luz) && e.t - (b.ultEmb ?? -99) > 8 && !e.bengala) {
      b.ultEmb = e.t; b.aire = Math.max(0, b.aire - BUZO.pierde); e.cuenta.embestidas++;
      msg(e, `¡Algo ha embestido a ${j.nombre} fuera! Pierde 40 s de aire`, 'mal');
    }
  }
  // cae al fondo despacio (o se queda colgando del cable)
  const s = suelo(b.x, b.z, e.sem);
  if (!(b.recoge > e.t)) { if (b.y < s - 0.05) b.y = Math.min(s, b.y + 3 * dt); else b.y = s; }
  // recoger el cable a manivela: lo trae a 2 m/s, despierto o desmayado
  if (b.recoge > e.t && b.cable) {
    const d = Math.hypot(b.x - A.x, b.z - A.z), paso = Math.min(d, BUZO.recoge * dt);   // a lo largo del fondo, hacia la puerta
    if (d > 0.01) { b.x += ((A.x - b.x) / d) * paso; b.z += ((A.z - b.z) / d) * paso; b.y = suelo(b.x, b.z, e.sem); b.forzado++; }
    if (Math.hypot(b.x - A.x, b.z - A.z) < 1.5) return entra(e, b.estado === 'desmayado');   // (a cualquier hondura: en cuesta, el buzo queda por debajo de la escotilla)
  }
  // el cable no da más de 30 m: si el barco se va, arrastra al buzo
  const d = dist3(b, A);
  if (b.cable && d > BUZO.cable) {
    const f = BUZO.cable / d; b.x = A.x + (b.x - A.x) * f; b.y = A.y + (b.y - A.y) * f; b.z = A.z + (b.z - A.z) * f; b.forzado++;
    if (e.t - (b.ultArrastre ?? -99) > 6) { b.ultArrastre = e.t; msg(e, `¡El barco arrastra a ${j.nombre} por el cable! TIMÓN: quietos`, 'alarma'); e.cuenta.arrastres++; }
  }
  if (b.estado === 'desmayado' && e.t - b.desde > BUZO.perdido) {
    b.estado = 'perdido'; j.fuera = false; j.perdido = true; e.buzo = null; e.cuenta.perdidos++;
    msg(e, `${j.nombre} se ha perdido en el fondo. (En la tanda 6 pasará a llevar a la gallina)`, 'mal');
  }
}

// Acciones de la esclusa y de fuera. Devuelve true/false si es suya, undefined si no.
export function aplicarBuzo(e, i, a) {
  const j = e.jugadores[i], es = e.esclusa, b = buzoDe(e, i);
  switch (a.t) {
    case 'traje': {   // mantener sobre el traje: 3 s para ponérselo; quitárselo, de un golpe
      if (!cerca(j, ESCLUSA.traje, 1.0)) return false;
      if (j.lleva === 'traje') { if (enCamara(j) || e.t - (j.puesto ?? -9) < 1.5) return false;   // mantener el botón no te lo quita al momento
        j.lleva = null; msg(e, `${j.nombre} se quita el TRAJE`, 'info'); return true; }
      if (j.lleva || e.jugadores.some((o) => o.lleva === 'traje')) return false;
      j.vistiendo = (j.vistiendo || 0) + POR_GOLPE / BUZO.traje + 0.001;
      if (j.vistiendo >= 1) { j.vistiendo = 0; j.lleva = 'traje'; j.puesto = e.t; msg(e, `${j.nombre} se ha puesto el TRAJE. A la cámara de la ESCLUSA`, 'info'); }
      return true;
    }
    case 'puertaDentro': {
      if (!cerca(j, { x: ESCLUSA.dentro, n: 1 }, 1.3)) return false;
      const v = a.v ?? !es.dentro; if (v === es.dentro) return true;
      if (v && es.agua > 0) {
        if (es.fuera) { msgUna(e, 'La cámara tiene agua y la PUERTA AL MAR está abierta: ciérrala primero (detrás de ti) y luego se vacía', 'mal', 4); return false; }
        if (e.tutorial) { if (!e.buzo) es.vaciarTuto = true; msgUna(e, e.buzo ? 'La cámara tiene agua y hay un buzo fuera: no abre' : 'Vaciando la cámara: espera 8 s y vuelve a abrir (en la partida la vacía la BOMBA de MÁQUINAS)', 'mal', 4); return false; }
        msgUna(e, 'La cámara está llena de agua: no abre. BOMBA en MÁQUINAS para vaciarla', 'mal', 4); return false;
      }
      es.dentro = v; e.pico += 2; msg(e, v ? 'Puerta de dentro de la ESCLUSA abierta' : 'Puerta de dentro de la ESCLUSA cerrada', 'info'); return true;
    }
    case 'inundar': {   // mantener el volante: 8 s inundando, con ruido
      if (!enCamara(j)) return false;
      if (es.dentro) { msgUna(e, 'Primero cierra la puerta de dentro', 'mal', 4); return false; }
      if (es.fuera || es.agua >= 1) return true;
      es.agua = Math.min(1, es.agua + POR_GOLPE / BUZO.inunda + 0.001); e.pico += 1.2; es.inundando = e.t + 2 * POR_GOLPE;
      if (es.agua >= 1) msg(e, 'ESCLUSA inundada: ya se abre la PUERTA AL MAR', 'info');
      return true;
    }
    case 'puertaFuera': {
      if (!enCamara(j)) return false;
      const v = a.v ?? !es.fuera; if (v === es.fuera) return true;
      if (v && es.agua < 1) { msgUna(e, 'Sin inundar la cámara, la PUERTA AL MAR no abre (volante de INUNDAR)', 'mal', 4); return false; }
      if (v && es.dentro) return false;
      es.fuera = v; e.pico += 3; msg(e, v ? 'PUERTA AL MAR abierta' : 'PUERTA AL MAR cerrada', 'info'); return true;
    }
    case 'salir': {
      if (!enCamara(j) || !es.fuera || j.lleva !== 'traje' || e.buzo) return false;
      const A = ancla(e);
      j.fuera = true; j.sube = null;
      e.buzo = { i, x: A.x - 0.8, y: A.y, z: 0, aire: BUZO.aire, luz: true, cable: true, estado: 'fuera', forzado: 0, tocado: false, anda: 0, recoge: 0, sale: e.t };
      e.cuenta.salidas++; msg(e, `${j.nombre} sale al mar. Aire: 150 s. CABLE: 30 m`, 'info'); return true;
    }
    case 'bpos': {   // el buzo anda (lo manda su pantalla): el anfitrión manda si el cable tira o lo están recogiendo
      if (!b || b.estado !== 'fuera' || (a.f != null && a.f !== b.forzado)) return false;
      const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), max = BUZO.vel * 1.5;
      const k = d > max ? max / d : 1;
      b.x += dx * k; b.z += dz * k; if (d > 0.05) b.anda = e.t + 0.6;
      if (a.rot != null) b.rot = a.rot;
      return true;
    }
    case 'luz': { if (!b || b.estado !== 'fuera') return false; b.luz = a.v ?? !b.luz; return true; }
    case 'tocar': {
      if (!b || b.estado !== 'fuera') return false;
      if (Math.hypot(b.x - PECIO.puerta.x, b.z - PECIO.puerta.z) > 2.4) return false;
      if (!b.tocado) { b.tocado = true; e.cuenta.pecio++; msg(e, `${j.nombre} ha llegado a la puerta del pecio: cerrada a cal y canto (la palanqueta, en la tanda 5)`, 'bien'); }
      return true;
    }
    case 'entrar': {
      const A = ancla(e);
      // basta con estar junto a la escotilla, a cualquier hondura: con el barco posado en una cuesta, el buzo cae más hondo
      // que ella y antes ya no podía volver (la pantalla del buzo ya decía «E: entrar» solo por la distancia en planta)
      if (!b || b.estado !== 'fuera' || Math.hypot(b.x - A.x, b.z - A.z) > 2.6 || !es.fuera) return false;
      entra(e, false); return true;
    }
    case 'recoger': {   // mantener el carrete: recoge el cable a 2 m/s con el buzo en la punta
      if (!cerca(j, ESCLUSA.carrete, 1.2) || !e.buzo) return false;
      e.buzo.recoge = e.t + 0.45; e.pico += 0.6; return true;
    }
  }
  return undefined;
}

// Bots (para pruebas). Máquinas (2) es el buzo: sale, toca la puerta del pecio y vuelve.
// modo 'ahoga': se queda quieto fuera hasta desmayarse; el timón (1) lo recoge con el carrete.
// Devuelve un out como bot() o null si no le toca.
export function hayMision(e, modo) { return (modo === 'buzo' || modo === 'ahoga') && e.cogidas >= 3 && !e.misionHecha && !e.jugadores.some((j) => j.perdido); }
export function botBuzo(e, i, modo, mem, out) {
  if (modo !== 'buzo' && modo !== 'ahoga') return null;
  const j = e.jugadores[i], es = e.esclusa, b = buzoDe(e, i);
  if (j.perdido || j.desmayo > e.t) { out.ir = null; return out; }
  const ir = (l, accion) => { out.ir = l; if (cerca(j, l, 0.5)) out.acciones.push(accion); return out; };
  if (i === 2) {
    if (b) {   // fuera
      out.ir = null;
      if (b.estado !== 'fuera') return out;
      if (modo === 'ahoga') { if (b.luz) out.acciones.push({ t: 'luz', v: false }); return out; }
      const dt = Math.min(0.5, e.t - (mem.tb ?? e.t)); mem.tb = e.t;
      const meta = b.tocado ? ancla(e) : { x: PECIO.puerta.x, z: PECIO.puerta.z + 0.6 };
      const dx = meta.x - b.x, dz = meta.z - b.z, d = Math.hypot(dx, dz), p = Math.min(d, BUZO.vel * dt);
      if (d > 0.05) out.acciones.push({ t: 'bpos', x: b.x + (dx / d) * p, z: b.z + (dz / d) * p, f: b.forzado });
      if (!b.tocado) out.acciones.push({ t: 'tocar' }); else out.acciones.push({ t: 'entrar' });
      return out;
    }
    if (!hayMision(e, modo) && !mem.vuelto) return null;
    const viene = e.bicho.interes > 0.15 && Math.hypot(e.bicho.x - e.sub.x, e.bicho.y - e.sub.y) < 90;
    if (!mem.vuelto && !enCamara(j) && (viene || e.apagado)) return null;   // con la criatura rondando, no se sale: máquinas a lo suyo
    if (mem.vuelto) {   // de vuelta: cerrar fuera, esperar la bomba, abrir dentro, quitarse el traje
      if (enCamara(j) && es.fuera) { out.ir = { x: j.x, n: 1 }; out.acciones.push({ t: 'puertaFuera', v: false }); return out; }
      if (enCamara(j) && es.agua > 0) { out.ir = { x: j.x, n: 1 }; return out; }
      if (enCamara(j) && !es.dentro) { out.ir = { x: j.x, n: 1 }; out.acciones.push({ t: 'puertaDentro', v: true }); return out; }
      if (j.lleva === 'traje') return ir(ESCLUSA.traje, { t: 'traje' });
      mem.vuelto = false; e.misionHecha = true; return null;
    }
    if (j.lleva && j.lleva !== 'traje') return null;   // primero que devuelva lo que lleva (lo hace bot())
    if (j.lleva !== 'traje') return ir(ESCLUSA.traje, { t: 'traje' });
    if (!enCamara(j)) { if (!es.dentro && es.agua === 0) return ir({ x: 20.4, n: 1 }, { t: 'puertaDentro', v: true }); out.ir = { x: 21.35, n: 1 }; return out; }
    out.ir = { x: j.x, n: 1 };
    if (es.dentro) out.acciones.push({ t: 'puertaDentro', v: false });
    else if (es.agua < 1) out.acciones.push({ t: 'inundar' });
    else if (!es.fuera) out.acciones.push({ t: 'puertaFuera', v: true });
    else { out.acciones.push({ t: 'salir' }); mem.vuelto = true; }
    return out;
  }
  if (i === 1) {   // timón: aguanta el barco posado mientras haya alguien fuera o en la esclusa; recoge al desmayado; da BOMBA
    const enMision = e.buzo || es.agua > 0 || e.jugadores.some((q) => q.lleva === 'traje') || hayMision(e, modo);
    if (!enMision) { if (e.mando.posar && e.misionHecha && !j.lleva) { out.ir = { x: 9, n: 0 }; if (cerca(j, out.ir, 2.6)) out.acciones.push({ t: 'posar', v: false }); return out; } return null; }
    const desmayado = e.buzo && e.buzo.estado === 'desmayado';
    if (!desmayado && (e.averias.some((q) => q.tipo === 'agua') || Object.values(e.fusibles).includes(0))) return null;   // vías y fusibles, como siempre
    if (!e.mando.posar && cerca(j, { x: 9, n: 0 }, 2.6)) out.acciones.push({ t: 'posar', v: true }, { t: 'motor', v: 0 }, { t: 'lastre', v: 0 });
    if (e.buzo && e.buzo.estado === 'desmayado') return ir(ESCLUSA.carrete, { t: 'recoger' });
    const bd = Math.hypot(e.bicho.x - e.sub.x, e.bicho.y - e.sub.y);
    if (!desmayado && bd < 45 && e.bicho.interes > 0.2 && !e.apagado) { out.ir = { x: 20.6, n: 0 }; if (cerca(j, out.ir, 0.5)) out.acciones.push({ t: 'apagar', v: true }); return out; }
    if (e.apagado && (bd > 70 || e.bicho.interes < 0.15) && cerca(j, { x: 20.6, n: 0 }, 2.6)) out.acciones.push({ t: 'apagar', v: false });
    if (es.agua > 0 && !es.fuera && !e.buzo && !bombaVa(e)) { out.ir = { x: 20.6, n: 0 }; if (cerca(j, out.ir, 0.5)) out.acciones.push({ t: 'energia', k: 'motor', v: 0 }, { t: 'energia', k: 'brazo', v: 0 }, { t: 'apagar', v: false }, { t: 'bomba', v: true }); return out; }
    if (!e.mando.posar) { out.ir = { x: 9, n: 0 }; return out; }
    if (e.bomba && es.agua === 0 && e.agua < 4 && cerca(j, { x: 20.6, n: 0 }, 2.6)) out.acciones.push({ t: 'bomba', v: false });
    out.ir = e.buzo && modo === 'ahoga' ? ESCLUSA.carrete : { x: 9, n: 0 }; return out;
  }
  return null;
}
