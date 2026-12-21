// Submarino: red, sala y pantalla. Quien crea la sala (anfitrión) ejecuta las reglas y reparte el estado.
// La red: un repartidor MQTT público y gratuito (sin cuenta ni servidor propio).
import { crearEscena } from './escena.js';
import { efecto, actualizar as actualizarSonido, alternarSonido, sonidoActivo } from './sonido.js';
import { crearPartida, paso, aplicar, bot, andar, fondo, salaDe, SALAS, CONSOLAS, ESTANTES, ALMACEN, NIVEL, LARGO, VEL_ANDAR, FICHAS, OBJETIVO, UMBRAL, FINALES, fichasUsadas, hayFuego, sistemas, herramientaDe, TUBOS, dondeValvula, PUERTA_X } from './logica.js';
import { zonaDe, velEn, PASOS, RANGO, MAMPAROS, SUELO_Y, AIRE, AJUSTES, topeSentina, pieOcupado, bajoAgua, nivelAgua } from './barco.js';
import { PECIO, BUZO, ancla, suelo, buzoDe } from './buzo.js';
import { CATALOGO, IDS, tripulante, COLORES } from './tripulantes.js';
import { tripulanteValido, vozParaMandar, nivelVoz } from './gente.js';
import { pedirMicro, estadoMicro, vozAhora, fingirVoz, flujoMicro, silenciar, silenciado } from './voz.js';
import * as llamada from './llamada.js';
import * as THREE from 'three';
import * as mando from './mando.js';
import { crearTutorial, pintarPanel } from './tutorial.js';

const $app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const CHAPUZA = params.get('chapuza');   // pruebas: ?chapuza=puerta fuerza la chapuza de la inmersión (solo en el anfitrión)
const BOT = params.get('bot');                       // pruebas: ?bot=gana|agua|bateria|casco
const PRISA = Math.max(1, Number(params.get('prisa')) || 1); // pruebas: el tiempo corre N veces más rápido

let nombre = '';
try { nombre = localStorage.getItem('submarino-nombre') || ''; } catch {}
if (params.get('nombre')) nombre = params.get('nombre');
let miTripulante = '';   // el que eligió este jugador (se recuerda para la próxima vez)
try { miTripulante = localStorage.getItem('submarino-tripulante') || ''; } catch {}
if (params.get('tripulante')) miTripulante = params.get('tripulante');
if (params.get('voz') === 'falsa') fingirVoz();   // pruebas: finge que hablas
let miId = '';
try { miId = sessionStorage.getItem('submarino-id') || ''; } catch {}
if (!miId) { miId = Math.random().toString(36).slice(2, 10); try { sessionStorage.setItem('submarino-id', miId); } catch {} }

let p = null, miAsiento = -1, anfitrion = null, codigo = '', pantalla = 'inicio';
let tuto = null;   // el tutorial en solitario (solo si se entra por su botón; la partida normal no lo usa)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function aviso(texto, ms = 2500) {
  const a = document.getElementById('aviso'); a.innerHTML = mando.ayuda(texto, mando.enModoMando()); a.classList.remove('oculto');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.add('oculto'), ms);
}

// ================= RED =================
const REPARTIDORES = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081'];
const TEMA = (c) => `submarino-v1/${c}/`;
let cliente = null;
function conectarRed(alConectar) {
  let n = 0;
  const probar = () => {
    const c = mqtt.connect(REPARTIDORES[n % REPARTIDORES.length], { connectTimeout: 6000, reconnectPeriod: 2000, clean: true });
    let listo = false;
    const plazo = setTimeout(() => { if (!listo) { c.end(true); n++; probar(); } }, 7000);
    c.on('connect', () => {
      if (!listo) { listo = true; clearTimeout(plazo); cliente = c; alConectar(c); }
      else c.subscribe(TEMA(codigo) + (anfitrion ? 'a' : 'e'));
    });
    c.on('offline', () => listo && aviso('Sin conexión. Reintentando…', 3000));
  };
  probar();
}
function publicar(sub, obj, qos = 0) { if (cliente?.connected) cliente.publish(TEMA(codigo) + sub, JSON.stringify(obj), { qos }); }

// ================= ANFITRIÓN =================
function crearSala() {
  if (!guardarNombre()) return;
  const L = 'BCDFGHJKLMNPRSTVXZ';
  codigo = Array.from({ length: 4 }, () => L[Math.floor(Math.random() * L.length)]).join('');
  p = { codigo, jugadores: [{ id: miId, nombre, visto: Date.now(), tripulante: tripulanteValido(miTripulante, IDS, 0) }], fase: 'sala', e: null, inmersion: 0 };
  empezarLlamada();
  anfitrion = { cambiado: true, ultimaPub: 0 };
  miAsiento = 0;
  aviso('Creando sala…');
  conectarRed((c) => {
    c.subscribe(TEMA(codigo) + 'a');
    c.on('message', (_, datos) => { try { recibirEnAnfitrion(JSON.parse(datos)); } catch {} });
    history.replaceState(null, '', '?sala=' + codigo + (BOT ? '&bot=' + BOT : '') + (PRISA > 1 ? '&prisa=' + PRISA : ''));
    repartir();
  });
  bucleAnfitrion();
}
function bucleAnfitrion() {
  let antes = performance.now();
  setInterval(() => {
    const ahora = performance.now(), dt = Math.min(0.5, (ahora - antes) / 1000); antes = ahora;
    if (p.fase === 'jugando') {
      const sub = Math.ceil(PRISA);
      for (let k = 0; k < sub && !p.e.fin; k++) paso(p.e, (dt * PRISA) / sub);
      if (tuto && yo) tuto.tick(p.e, { yo, j: p.e.jugadores[0], apuntado });
      if (p.e.fin) p.fase = 'fin';
    }
    p.jugadores[0].visto = Date.now();
    if (Date.now() - anfitrion.ultimaPub > 180) repartir();
  }, 60);
}
// Tutorial en solitario: una inmersión de uno, sin red ni micro, con las reglas de siempre; tutorial.js prepara cada paso
function empezarTutorial() {
  const el = document.getElementById('nombre'); nombre = (el?.value.trim() || nombre || 'Marinero').slice(0, 14);
  codigo = 'SOLO';
  p = { codigo, jugadores: [{ id: miId, nombre, visto: Date.now(), tripulante: tripulanteValido(miTripulante, IDS, 0) }], fase: 'sala', e: null, inmersion: 0 };
  anfitrion = { cambiado: true, ultimaPub: 0 }; miAsiento = 0;
  tuto = crearTutorial();
  p.inmersion++; p.e = crearPartida((Math.random() * 2 ** 31) | 0, [nombre], null); tuto.empezar(p.e); p.fase = 'jugando';
  bucleAnfitrion(); repartir();
}
function recibirEnAnfitrion(m) {
  if (m.t === 'voz') return oirVoz(m);
  if (m.t === 'rtc') return llamada.recibirSenal(m);
  let i = p.jugadores.findIndex((j) => j.id === m.id);
  if (m.t === 'hola') {
    if (i < 0) {
      if (p.jugadores.length >= 3 || p.fase !== 'sala') { publicar('e', { t: 'lleno', para: m.id }); return; }
      p.jugadores.push({ id: m.id, nombre: String(m.nombre).slice(0, 14), visto: Date.now(), tripulante: tripulanteValido(m.tripulante, IDS, p.jugadores.length) });
    }
    repartir(); return;
  }
  if (i <= 0) return;
  p.jugadores[i].visto = Date.now();
  manejar(i, m);
}
function manejar(i, m) {
  if (m.t === 'empezar' && i === 0 && p.fase !== 'jugando') {
    p.inmersion++;
    p.e = crearPartida((Math.random() * 2 ** 31) | 0, p.jugadores.map((j) => j.nombre), CHAPUZA);
    p.fase = 'jugando'; repartir(); return;
  }
  if (m.t === 'sala' && i === 0) { p.fase = 'sala'; p.e = null; repartir(); return; }
  if (m.t === 'elegir') { p.jugadores[i].tripulante = tripulanteValido(m.tripulante, IDS, i); repartir(); return; }
  if (p.fase !== 'jugando' || !m.a) return;
  if (m.a.t === 'manivela') m.a.dur = Math.min(4, (m.a.dur || 0.5) * PRISA); // se manda en segundos reales
  aplicar(p.e, i, m.a);
  if (m.a.t !== 'pos' && m.a.t !== 'arreglar' && m.a.t !== 'manivela') repartir();
}
function repartir() {
  anfitrion.ultimaPub = Date.now();
  publicar('e', { t: 'estado', p });
  recibirEstado(JSON.parse(JSON.stringify(p)), 0);
}

// ================= INVITADO =================
function entrar(cod) {
  if (!guardarNombre()) return;
  codigo = cod.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(codigo)) return aviso('El código son 4 letras');
  aviso('Entrando en la sala ' + codigo + '…', 8000);
  empezarLlamada();
  const desde = Date.now();
  conectarRed((c) => {
    c.subscribe(TEMA(codigo) + 'e', () => publicar('a', { t: 'hola', id: miId, nombre, tripulante: miTripulante }, 1));
    c.on('message', (_, datos) => {
      let m; try { m = JSON.parse(datos); } catch { return; }
      if (m.t === 'voz') return oirVoz(m);
      if (m.t === 'rtc') return llamada.recibirSenal(m);
      if (m.t === 'estado') { const i = m.p.jugadores.findIndex((j) => j.id === miId); if (i >= 0) recibirEstado(m.p, i); }
      if (m.t === 'lleno' && m.para === miId) aviso('La sala está llena o ya han empezado', 6000);
    });
    setInterval(() => {
      if (miAsiento < 0) {
        publicar('a', { t: 'hola', id: miId, nombre, tripulante: miTripulante }, 1);
        if (Date.now() - desde > 12000) aviso('No encuentro la sala ' + codigo + '. ¿Está bien el código?', 4000);
      } else publicar('a', { t: 'latido', id: miId });
    }, 2500);
  });
}
function enviar(a) {
  if (a.t !== 'pos' && a.t !== 'arreglar') efecto.boton();
  if (anfitrion) manejar(0, { a, id: miId });
  else publicar('a', { t: 'accion', a, id: miId }, a.t === 'pos' || a.t === 'arreglar' ? 0 : 1);
}

// ================= VOZ =================
// La boca: con la llamada en marcha, cada uno mide la voz que le llega de los demás (llamada.nivelDe). Solo si no hay
// llamada con alguien (navegador sin WebRTC, red que no conecta) se manda el volumen por el repartidor, una cifra de 0 a 1
// cinco veces por segundo: el repartidor público deja pasar pocos mensajes por jugador y lo primero es el estado.
const voces = new Map();   // id → { v, en }
function oirVoz(m) { if (m.id !== miId) voces.set(m.id, { v: vozParaMandar(m.v), en: performance.now() }); }
let vozMandada = 0, miVoz = 0, vozTic = 0;
const bocas = new Map();   // id → { v, en }: la boca según la voz que llega por la llamada
setInterval(() => {
  if (!codigo || miAsiento < 0) return;
  miVoz = vozAhora();
  if (++vozTic % 2 || (p && llamada.conTodos(p.jugadores.map((j) => j.id)))) return;   // con llamada, la boca va sola
  const v = vozParaMandar(miVoz);
  if (v === 0 && vozMandada === 0) return;   // callado: no se manda nada
  vozMandada = v;
  publicar('e', { t: 'voz', id: miId, v });
  if (!anfitrion) publicar('a', { t: 'voz', id: miId, v });
}, 100);
// ================= LLAMADA =================
// Las voces de verdad (llamada.js): se ponen de acuerdo por esta misma red y el audio va directo entre navegadores.
// El mismo permiso de micro sirve para la boca y para la voz. Volumen según dónde está cada uno: oido.js.
function empezarLlamada() {
  // a quien creó la sala se le escribe en su tema («a»); a los invitados, en el suyo («e»)
  llamada.iniciar({ id: miId, mandarSenal: (m) => publicar(!anfitrion && m.para === p?.jugadores[0]?.id ? 'a' : 'e', m, 1) });
  pedirMicro().then(() => { llamada.ponerMicro(flujoMicro()); if (pantalla === 'sala') pintar(); });
}
setInterval(() => {
  if (!codigo || miAsiento < 0 || !p) return;
  llamada.conectarCon(p.jugadores.map((j) => j.id));
  if (pantalla !== 'juego' || !yo || !p.e) return llamada.colocar(null);
  const otros = new Map(p.jugadores.map((j, i) => { const q = p.e.jugadores[i]; return [j.id, q ? { x: q.x, n: q.n ?? 0, fuera: !!q.fuera } : undefined]; }));
  llamada.colocar({ x: yo.x, n: yo.n ?? 0, rot: yo.rot, fuera: !!yo.fuera }, otros, { camarote: !!p.e.puerta?.cerrada, camara: !!p.e.esclusa && !p.e.esclusa.dentro });
}, 100);
function alternarMicro() {
  const c = silenciado() ? silenciar(false) : silenciar(true);
  aviso(c ? 'Micro silenciado (M para volver a hablar)' : 'Micro abierto: te oyen', 1800);
  pintarControlesVoz();
}
// Botón de micro y volumen de las voces: en la sala y arriba en el juego (M silencia, también de buzo)
function controlesVoz() {
  const mic = estadoMicro(), tengo = mic === 'si' || mic === 'falsa';
  return `<span class="controles-voz"><button id="boton-micro" class="${silenciado() ? 'callado' : ''}" ${tengo ? '' : 'disabled'} title="Tecla M">${!tengo ? 'Sin micro' : silenciado() ? 'Micro: silenciado' : 'Micro: abierto'}</button>
    <label title="Volumen de las voces de los demás">Voces <input id="volumen-voces" type="range" min="0" max="2" step="0.1" value="${llamada.volumenVoces()}"></label></span>`;
}
function pintarControlesVoz() {
  for (const hueco of document.querySelectorAll('.hueco-voz')) hueco.innerHTML = controlesVoz();
  const b = document.getElementById('boton-micro'); if (b) b.onclick = (ev) => { alternarMicro(); ev.currentTarget?.blur?.(); };
  const v = document.getElementById('volumen-voces'); if (v) { v.oninput = () => llamada.ponerVolumen(v.value); v.onchange = () => v.blur(); }
}
window.__llamada = llamada;   // para las pruebas
const vozDe = (id) => {
  if (id === miId) return miVoz;
  const rms = llamada.nivelDe(id);
  if (rms != null) {   // abre de golpe y cierra en unas décimas, como la tuya (voz.js)
    const v = nivelVoz(rms), b = bocas.get(id) || { v: 0 }, ahora = performance.now();
    b.v = v > b.v ? v : v + (b.v - v) * 0.8 ** Math.min(50, (ahora - (b.en || 0)) / 15); b.en = ahora; bocas.set(id, b);
    return b.v;
  }
  const q = voces.get(id); return q && performance.now() - q.en < 600 ? q.v : 0; };
// lo que la escena necesita de cada uno: su tripulante y su voz
const gente = () => p.jugadores.map((j, i) => ({ tripulante: tripulanteValido(j.tripulante, IDS, i), voz: vozDe(j.id), sinVoz: llamada.vozCon(j.id) === 'no' }));
function elegir(id) {
  miTripulante = id; try { localStorage.setItem('submarino-tripulante', id); } catch {}
  if (anfitrion) manejar(0, { t: 'elegir', id: miId, tripulante: id });
  else { p.jugadores[miAsiento].tripulante = id; publicar('a', { t: 'elegir', id: miId, tripulante: id }, 1); pintar(); }
}
window.__voz = { voces, vozDe, gente: () => gente() };   // para las pruebas

// ================= ESTADO RECIBIDO =================
let anterior = null;
function recibirEstado(nuevo, asiento) {
  if (miAsiento < 0) document.getElementById('aviso').classList.add('oculto');
  const viejo = p; p = nuevo; miAsiento = asiento;
  const antesFase = pantalla;
  pantalla = p.fase === 'sala' ? 'sala' : 'juego';
  if (pantalla === 'juego') {
    if (!yo || (viejo?.inmersion !== p.inmersion)) { const j = p.e.jugadores[miAsiento]; yo = { x: j.x, z: 0, n: j.n ?? 0, rot: j.rot, mira: 0, saca: j.saca || 0 }; anterior = null; }
    { const j = p.e.jugadores[miAsiento]; if (j && (j.saca || 0) !== yo.saca) { yo.saca = j.saca || 0; yo.x = j.x; yo.n = j.n ?? 0; yo.sube = null; yo.dy = 0; yo.z = 0; aviso('¡Sin aire! Te han sacado por la escala', 3000); } }
    AJUSTES.peldano = p.e.chapuza === 'peldano'; AJUSTES.escotilla = p.e.chapuza === 'escotilla'; AJUSTES.puerta = !!p.e.puerta?.cerrada; AJUSTES.esclusa = !!p.e.esclusa && !p.e.esclusa.dentro;
    sincronizarBuzo();
    sonidosDeCambios(anterior, p.e); anterior = p.e;
  }
  if (pantalla !== antesFase || pantalla === 'sala' || pantalla === 'inicio') pintar();
}
function sonidosDeCambios(a, e) {
  if (!a) return;
  if (e.pulso.t !== a.pulso.t) efecto.pulso();
  if (e.golpes > a.golpes) { efecto.golpe(); escena?.temblar(0.25); }
  if (e.bicho.ultimoGolpe !== a.bicho.ultimoGolpe) { efecto.garrazo(); escena?.temblar(0.18); }
  if (e.clanks > a.clanks) efecto.clank();
  if (e.cogidas > a.cogidas) efecto.bien();
  if (e.apagado && !a.apagado) efecto.apagar();
  const nuevas = e.mensajes.filter((m) => !a.mensajes.some((v) => v.t === m.t && v.txt === m.txt));
  if (nuevas.some((m) => m.tipo === 'alarma')) efecto.alarma();
  if (e.averias.length < a.averias.length) efecto.bien();
  if (e.fin && !a.fin) (e.fin === 'ganada' ? efecto.ganar : efecto.perder)();
  // tanda 1
  const c = e.cuenta, ca = a.cuenta;
  if (c && ca) {
    if (Object.values(e.fusibles).filter((v) => !v).length > Object.values(a.fusibles).filter((v) => !v).length) { efecto.chispa(); escena?.temblar(0.05); aviso('Ha saltado un fusible. El CUADRO está abajo, en la SENTINA: se baja por el hueco de la litera del CAMAROTE', 7000); }
    if (c.senuelos > ca.senuelos) efecto.disparo();
    if (c.bengalas > ca.bengalas) efecto.bengala();
    if (c.pesas > ca.pesas) { efecto.estruendo(); escena?.temblar(0.4); }
    if (e.jugadores.some((v) => v.gira > e.t) && performance.now() - (sonidosDeCambios.carraca || 0) > 300) { sonidosDeCambios.carraca = performance.now(); efecto.carraca(); }
  }
}

// ================= PANTALLAS =================
function pintar() {
  if (pantalla !== 'juego' && escena) { escena.destruir(); escena = null; document.body.classList.remove('en-juego'); }
  if (pantalla === 'inicio') return pintarInicio();
  if (pantalla === 'sala') return pintarSala();
  return montarJuego();
}
const EXPLICA = `
  <p>Tres en un submarino de chatarra. <b>Bajad al carguero hundido, coged ${OBJETIVO} cajas con el brazo y volved a la superficie.</b></p>
  <p>Fuera hay algo que <b>viene al ruido</b>. No lo veréis nunca: solo lo oiréis, y sale como una mancha en el sonar. Si está cerca: apagad todo y esperad a oscuras.</p>
  <p><b>SONAR</b> (proa): el único que ve fuera, y solo al lanzar un pulso. Maneja el brazo y su cámara.<br>
  <b>TIMÓN</b> (centro): conduce a ciegas, con profundidad y rumbo.<br>
  <b>MÁQUINAS</b> (popa): reparte una energía que no llega para todo, achica agua y puede apagarlo todo.</p>
  <p class="suave">Se pierde si el agua llega al techo, si la batería se acaba o si la criatura rompe el casco. Os oís dentro del juego: más bajo cuanto más lejos.</p>`;
function pintarInicio() {
  const sala = params.get('sala') || '';
  $app.innerHTML = `
    <h1>SUBMARINO</h1>
    <div class="tarjeta">${EXPLICA}</div>
    <div class="tarjeta">
      <div class="fila"><label>Tu nombre <input id="nombre" maxlength="14" value="${esc(nombre)}"></label></div>
      <div class="fila" style="margin-top:14px">
        ${sala ? '' : '<button class="grande" id="crear">Crear sala</button><span class="suave">o</span>'}
        <input id="codigo" placeholder="CÓDIGO" maxlength="4" size="7" value="${esc(sala)}" style="text-transform:uppercase;letter-spacing:4px">
        <button class="${sala ? 'grande' : ''}" id="entrar">Entrar en la sala</button>
      </div>
      ${sala ? '' : '<div class="fila" style="margin-top:14px"><button id="tutorial-solo">Aprender a jugar (solo)</button><span class="suave">Un tutorial paso a paso por todo el barco. No hace falta nadie más.</span></div>'}
      <div class="fila" style="margin-top:14px"><button id="abrir-mando" title="Tecla G">Mando: ver y asignar los botones</button><span class="suave">Si juegas con mando: comprueba que cada botón y cada joystick va a su sitio. También con la tecla G o Start.</span></div>
      ${mando.tecladoHTML()}
    </div>`;
  mando.enganchaTeclado($app);
  document.getElementById('abrir-mando').onclick = () => mando.abrirPanel();
  document.getElementById('crear')?.addEventListener('click', () => crearSala());
  document.getElementById('tutorial-solo')?.addEventListener('click', () => empezarTutorial());
  document.getElementById('entrar').addEventListener('click', () => entrar(document.getElementById('codigo').value));
}
function guardarNombre() {
  const el = document.getElementById('nombre'); if (el) nombre = el.value.trim();
  if (!nombre && mando.enModoMando()) nombre = 'Marinero';   // con el mando se puede saltar el nombre
  if (!nombre) { aviso('Pon tu nombre'); return false; }
  try { localStorage.setItem('submarino-nombre', nombre); } catch {}
  return true;
}
let salaPintada = '';
function pintarSala() {
  const enlace = location.origin + location.pathname + '?sala=' + p.codigo;
  const mio = tripulanteValido(p.jugadores[miAsiento]?.tripulante, IDS, miAsiento), mic = estadoMicro();
  // se rehace solo si cambia algo: así no se pierden los clics ni se reinicia la muestra
  const clave = JSON.stringify([p.codigo, miAsiento, p.jugadores.map((j) => [j.nombre, j.tripulante, llamada.vozCon(j.id)]), mic, silenciado()]);
  if (clave === salaPintada && document.getElementById('muestra')) return; salaPintada = clave;
  const MIC = { si: 'Micro: sí. Te oyen y tu tripulante mueve la boca cuando hablas.', falsa: 'Micro: de prueba (voz fingida).', pidiendo: 'Pidiendo el micro…', no: 'Micro: no. Juegas igual: oyes a los demás y vas mudo.', 'no hay': 'Este navegador no tiene micro: juegas igual, oyes a los demás y vas mudo.', 'sin pedir': '' }[mic] || '';
  $app.innerHTML = `
    <h1>SUBMARINO</h1>
    <div class="tarjeta">
      <div class="suave">Código de la sala</div><div class="codigo">${p.codigo}</div>
      <div class="fila"><input readonly value="${esc(enlace)}" style="flex:1;min-width:240px"><button id="copiar">Copiar enlace</button></div>
    </div>
    <div class="tarjeta">
      <h2>Tripulación (${p.jugadores.length}/3)</h2>
      <ol class="asientos">${[0, 1, 2].map((i) => { const j = p.jugadores[i]; return `<li>${j ? `<i class="color" style="background:${COLORES[i]}"></i>` + esc(j.nombre) + (i === miAsiento ? ' (tú)' : '') + (llamada.vozCon(j.id) === 'no' ? ' <span class="sin-voz" title="La voz con este jugador no conecta: llamaos por otro lado">sin voz</span>' : '') + ` — <b>${tripulante(tripulanteValido(j.tripulante, IDS, i)).nombre}</b>, empieza en <b>${SALAS[i]}</b>` : '<span class="suave">esperando…</span>'}</li>`; }).join('')}</ol>
      ${miAsiento === 0 ? `<button class="grande" id="empezar">Empezar inmersión</button> <span class="suave">Se puede empezar con menos de 3 para probar.</span>` : '<p class="suave">Empieza quien ha creado la sala.</p>'}
    </div>
    <div class="tarjeta elegir">
      <h2>Tu tripulante</h2>
      <div class="fila"><div id="hueco-muestra"></div>
        <div class="opciones">${CATALOGO.map((c) => `<button class="tripulante${c.id === mio ? ' elegido' : ''}" data-id="${c.id}"><b>${esc(c.nombre)}</b><span class="suave">${esc(c.frase)}</span></button>`).join('')}</div></div>
      <p class="suave" id="micro">${MIC}</p>
      <p class="hueco-voz"></p><p class="suave">Os oís dentro del juego: en la sala, todos a todo volumen; en el barco, más bajo cuanto más lejos, y al buzo solo por el teléfono del cable. Mejor con cascos.</p>
    </div>
    <div class="tarjeta">${EXPLICA}<p class="suave">Controles: haz clic en la vista y mira moviendo el ratón (Esc lo suelta). W A S D para andar y desplazarte de lado. Clic para pulsar aquello a lo que apunta el punto del centro: los botones y teclas de tu puesto; las notas pegadas te dicen qué hace cada cosa. E para coger herramientas y (mantenida) para arreglar. M silencia tu micro.</p><p class="solo-mando">Con mando: joystick izquierdo para andar, derecho para mirar, ${mando.rombo('abajo')} (o el gatillo derecho) para usar y, mantenido, arreglar. ${mando.rombo('derecha')} deja el periscopio, ${mando.rombo('izquierda')} la linterna del buzo, Select silencia el micro y Start enseña los botones y deja asignarlos (también la tecla G).</p><div class="fila"><button id="abrir-mando" title="Tecla G">Mando: ver y asignar los botones</button></div></div>`;
  document.getElementById('abrir-mando').onclick = () => mando.abrirPanel();
  document.getElementById('copiar').onclick = () => { navigator.clipboard?.writeText(enlace); aviso('Enlace copiado'); };
  document.getElementById('empezar') && (document.getElementById('empezar').onclick = () => manejar(0, { t: 'empezar', id: miId }));
  for (const b of document.querySelectorAll('button.tripulante')) b.onclick = () => elegir(b.dataset.id);
  document.getElementById('hueco-muestra').appendChild(muestra(mio, COLORES[miAsiento]));
  pintarControlesVoz();
}
// La muestra de la sala: tu tripulante con tu color, girando despacio; habla si le hablas al micro.
let muestraV = null;
function muestra(id, color) {
  if (!muestraV) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, devicePixelRatio)); r.setSize(150, 190); r.outputColorSpace = THREE.SRGBColorSpace; r.domElement.id = 'muestra';
    const esc3 = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 150 / 190, 0.1, 20); cam.position.set(4.2, 1.5, 0); cam.lookAt(0, 0.8, 0);
    esc3.add(new THREE.HemisphereLight(0xfff2dc, 0x1a2a22, 1.6)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(3, 4, 2); esc3.add(d);
    muestraV = { r, esc3, cam, g: null, clave: '' };
    const girar = () => {
      if (pantalla !== 'sala') { muestraV.r.dispose(); muestraV.r.domElement.remove(); muestraV = null; return; }
      const t = performance.now() / 1000, v = miVoz;
      if (muestraV.g) { muestraV.g.rotation.y = Math.sin(t * 0.6) * 0.6; muestraV.g.userData.animar(t, v > 0.12 ? 'hablar' : 'reposo', v); }
      muestraV.r.render(muestraV.esc3, muestraV.cam); requestAnimationFrame(girar);
    };
    requestAnimationFrame(girar);
  }
  if (muestraV.clave !== id + color) { if (muestraV.g) muestraV.esc3.remove(muestraV.g); muestraV.g = tripulante(id).hacer({ color }); muestraV.esc3.add(muestraV.g); muestraV.clave = id + color; }
  return muestraV.r.domElement;
}

// ================= JUEGO =================
let escena = null, yo = null, teclas = new Set(), ultimoPos = 0, bucle = null;
function montarJuego() {
  if (escena) return;
  document.body.classList.add('en-juego');
  $app.innerHTML = `
    <div id="vista"></div>
    <div id="hud">
      <div class="medidor"><span>RUIDO</span><div class="barra-ruido"><div id="ruido"></div><i style="left:${UMBRAL}%"></i></div><b id="ruido-txt"></b></div>
      <div id="cajas"></div><div id="dondeestoy"></div>
      <span class="hueco-voz"></span>
      <button id="abrir-mando-juego" title="Ver y asignar los botones del mando (tecla G)">Mando</button><button id="sonido" title="Sonido">${sonidoActivo() ? 'Sonido: sí' : 'Sonido: no'}</button>
    </div>
    <div id="mensajes"></div>
    <div id="pista"></div>
    <div id="mira" class="oculto"></div><div id="ayuda"></div>
    <div id="fin" class="oculto"></div><div id="tutorial" class="oculto"></div>`;
  escena = crearEscena(document.getElementById('vista'));
  if (tuto) {
    const $t = document.getElementById('tutorial'); $t.classList.remove('oculto');
    $t.addEventListener('click', (ev) => {
      if (ev.target.id === 'tuto-saltar') { tuto.saltar(p.e); repartir(); ev.target.blur(); }
      if (ev.target.id === 'tuto-salir') { location.href = location.pathname; }
    });
  }
  pintarControlesVoz();
  document.getElementById('abrir-mando-juego').onclick = (ev) => { ev.target.blur(); mando.abrirPanel(); };
  document.getElementById('sonido').onclick = (ev) => { ev.target.textContent = alternarSonido() ? 'Sonido: sí' : 'Sonido: no'; ev.target.blur(); };
  // mirar arrastrando con el ratón
  // y pulsar: un clic sin arrastrar sobre una pieza del puesto la acciona
  let arrastre = null;
  // Cámara libre: un clic en la vista captura el ratón (Esc lo suelta); con el ratón capturado, moverlo es mirar y se pulsa
  // lo que queda en el centro de la pantalla. Sin capturar sigue valiendo arrastrar para mirar y pulsar con el puntero.
  const lienzo = escena.canvas;
  const capturar = () => { if (!MIRA_CENTRO && !BOT && document.pointerLockElement !== lienzo) { try { const r = lienzo.requestPointerLock(); r?.catch?.(() => {}); } catch { /* sin captura: se juega arrastrando */ } } };
  document.addEventListener('pointerlockchange', () => { capturado = document.pointerLockElement === lienzo; teclas.clear(); });
  lienzo.addEventListener('pointerdown', (ev) => { arrastre = { x: ev.clientX, y: ev.clientY, movido: 0 }; botonAbajo = true; });
  addEventListener('pointerup', (ev) => { botonAbajo = false; if (arrastre && arrastre.movido < 6 && ev.target === lienzo) { accionar(); capturar(); } arrastre = null; });
  addEventListener('pointermove', (ev) => {
    if (Math.abs(ev.movementX) + Math.abs(ev.movementY) > 2) mando.modo(false);
    if (capturado && yo?.peri) { yo.prot += ev.movementX * 0.0016; yo.pmira = Math.max(-0.9, Math.min(0.4, (yo.pmira ?? 0) - ev.movementY * 0.0016)); return; }
    if (capturado && yo) { yo.destino = null; yo.rot += ev.movementX * 0.0024; yo.mira = Math.max(-1.25, Math.min(1.25, (yo.mira || 0) - ev.movementY * 0.0024)); return; }
    raton = { x: ev.clientX, y: ev.clientY, dentro: ev.target === lienzo };
    if (!arrastre || !yo) return;
    arrastre.movido += Math.abs(ev.clientX - arrastre.x) + Math.abs(ev.clientY - arrastre.y);
    if (arrastre.movido >= 6 && yo.peri) { yo.prot += (ev.clientX - arrastre.x) * 0.003; yo.pmira = Math.max(-0.9, Math.min(0.4, (yo.pmira ?? 0) - (ev.clientY - arrastre.y) * 0.003)); }
    else if (arrastre.movido >= 6) { yo.destino = null; yo.rot += (ev.clientX - arrastre.x) * 0.005; yo.mira = Math.max(-1, Math.min(1, (yo.mira || 0) - (ev.clientY - arrastre.y) * 0.004)); }
    arrastre.x = ev.clientX; arrastre.y = ev.clientY;
  });
  let antes = performance.now();
  const fotograma = () => {
    if (!escena) return;
    const ahora = performance.now(), dt = Math.min(0.1, (ahora - antes) / 1000); antes = ahora;
    moverme(dt);
    const e = p.e;
    // lo que apunta el ratón, y las pantallas del sonar (solo se pintan si estás en esa sala)
    const sala = salaDe(yo.x, yo.n), zona = yo.sube || yo.fuera || yo.peri ? null : zonaDe(yo.x, yo.n).id;
    const centro = capturado || MIRA_CENTRO || mando.enModoMando(), caja = lienzo.getBoundingClientRect();
    if (e.fin && capturado) document.exitPointerLock();
    apuntado = e.fin || !zona ? escena.apuntar(-9, -9, null) : centro ? escena.apuntar(caja.left + caja.width / 2, caja.top + caja.height / 2, zona) : raton.dentro ? escena.apuntar(raton.x, raton.y, zona) : escena.apuntar(-9, -9, null);
    if (centro && apuntado?.puesto) apuntado = null; // con cámara libre no hace falta «ponerse al puesto»
    document.getElementById('mira').classList.toggle('oculto', !centro); document.getElementById('mira').classList.toggle('sobre', !!apuntado);
    document.getElementById('ayuda').textContent = mando.enModoMando() ? 'Start: los botones del mando' : capturado ? 'Esc: soltar el ratón' : MIRA_CENTRO ? '' : 'Clic en la vista: mirar con el ratón';
    if (apuntado?.puesto) { const a = escena.asiento(apuntado.sala); if (a && Math.abs(yo.x - a.x) < 0.5 && Math.abs(yo.z - a.z) < 0.5) apuntado = null; } // ya estás al puesto
    escena.canvas.style.cursor = apuntado ? 'pointer' : 'grab';
    if (sala === 0) { pintarSonar(e, escena.lienzos.sonar); pintarCamara(e, escena.lienzos.camara); escena.refrescar(); }
    escena.pintar(e, yo, miAsiento, p.jugadores.map((j) => j.nombre), ahora / 1000, gente());
    // mantener pulsado (clic o E) sobre la manivela: se gira mientras dure
    if (apuntado?.mantener && (botonAbajo || teclas.has('e') || usaMando) && ahora - ultimoGiro > 250 && Math.abs(yo.x - apuntado.cerca) < 1.5) {
      ultimoGiro = ahora; const a = typeof apuntado.accion === 'function' ? apuntado.accion(e) : apuntado.accion; if (a.t !== 'nada') enviar(a);
    }
    pintarHud(e);
    if (tuto) pintarPanel(document.getElementById('tutorial'), tuto, e, { yo, j: e.jugadores[miAsiento], apuntado }, (t) => mando.ayuda(t, mando.enModoMando()));
    actualizarSonido(e, yo, { suelo: SUELO_Y[yo.n ?? 0], mojado: e.agua > 0.5 && nivelAgua(e.agua) > SUELO_Y[yo.n ?? 0] + 0.03, sumergido: !yo.fuera && bajoAgua({ x: yo.x, n: yo.n, sube: yo.sube }, e.agua) });
    requestAnimationFrame(fotograma);
  };
  requestAnimationFrame(fotograma);
}
addEventListener('keydown', (ev) => {
  if (ev.target.tagName === 'INPUT') return;
  const k = ev.key.toLowerCase(); teclas.add(k); mando.modo(false);
  if (k === 'g' && !ev.repeat && !ev.metaKey && !ev.ctrlKey) { teclas.clear(); mando.modo(false); return mando.abrirPanel(); }
  if (k === 'e' && !ev.repeat) usarE(true);
  if (k === 'm' && !ev.repeat && codigo && !/input/i.test(ev.target?.tagName || '') && estadoMicro() !== 'no' && estadoMicro() !== 'no hay') alternarMicro();
  if (k === 'f' && !ev.repeat && yo?.fuera && pantalla === 'juego') enviar({ t: 'luz' });
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && pantalla === 'juego') ev.preventDefault();
});
addEventListener('keyup', (ev) => teclas.delete(ev.key.toLowerCase()));
addEventListener('blur', () => teclas.clear());

// ---------- los puestos se manejan en el propio escenario ----------
let raton = { x: -9, y: -9, dentro: false }, apuntado = null, capturado = false, botonAbajo = false, ultimoGiro = 0;
const MIRA_CENTRO = params.get('mira') === 'centro'; // pruebas: apuntar con el centro de la pantalla sin capturar el ratón
const cercaDelPuesto = (sala) => Math.abs(yo.x - CONSOLAS[sala]) < 2.6;
// tanda 4: salir, andar fuera y volver. El anfitrión manda si el cable tira, si te recogen o si te desmayas.
function sincronizarBuzo() {
  const j = p.e.jugadores[miAsiento], b = buzoDe(p.e, miAsiento);
  if (j?.fuera && b && !yo.fuera) { Object.assign(yo, { fuera: true, peri: false, fx: b.x, fz: b.z, fy: b.y, forzado: b.forzado, rot: Math.PI, mira: -0.15 }); document.body.classList.add('fuera'); }
  if (!j?.fuera && yo.fuera) {
    Object.assign(yo, { fuera: false, x: j.x, n: j.n ?? 1, z: 0, sube: null, dy: 0, rot: Math.PI, mira: 0 }); document.body.classList.remove('fuera');
    aviso(j.perdido ? 'Te has perdido en el fondo' : j.desmayo > p.e.t ? 'Te han recogido con el cable: despiertas en la ESCLUSA' : 'De vuelta en la ESCLUSA: cierra la PUERTA AL MAR', 3500);
  }
  if (b && yo.fuera && (BOT || b.forzado !== yo.forzado || b.estado !== 'fuera')) { yo.fx = b.x; yo.fz = b.z; yo.fy = b.y; yo.forzado = b.forzado; }
  document.body.classList.toggle('peri', !!yo.peri);
}
let ultimoBpos = 0;
function moverFuera(dt) {
  const b = buzoDe(p.e, miAsiento); if (!b || b.estado !== 'fuera') return;
  const giro = (teclas.has('arrowleft') ? -1 : 0) + (teclas.has('arrowright') ? 1 : 0); yo.rot += giro * 1.8 * dt;
  const { lado, avance } = ejesAndar();
  if (avance || lado) {
    const n = 1, dx = (Math.cos(yo.rot) * avance - Math.sin(yo.rot) * lado) * n, dz = (Math.sin(yo.rot) * avance + Math.cos(yo.rot) * lado) * n;
    let x = yo.fx + dx * BUZO.vel * dt, z = yo.fz + dz * BUZO.vel * dt;
    const A = ancla(p.e), d = Math.hypot(x - A.x, z - A.z);
    if (d > BUZO.cable - 0.5) { x = A.x + (x - A.x) * ((BUZO.cable - 0.5) / d); z = A.z + (z - A.z) * ((BUZO.cable - 0.5) / d); }   // el cable no da más
    if (suelo(x, z, p.e.sem) < suelo(yo.fx, yo.fz, p.e.sem) - 1.2) { x = yo.fx; z = yo.fz; }   // contra el casco del pecio: no se trepa
    yo.fx = x; yo.fz = z;
  }
  const s = suelo(yo.fx, yo.fz, p.e.sem); yo.fy = yo.fy == null ? s : yo.fy + (s - yo.fy) * Math.min(1, dt * 4);
  if (performance.now() - ultimoBpos > 120) { ultimoBpos = performance.now(); enviar({ t: 'bpos', x: yo.fx, z: yo.fz, rot: yo.rot, f: yo.forzado }); }
}
function usarFuera() {
  const b = buzoDe(p.e, miAsiento); if (!b || b.estado !== 'fuera') return;
  const A = ancla(p.e);
  if (Math.hypot(yo.fx - PECIO.puerta.x, yo.fz - PECIO.puerta.z) < 2.4) return enviar({ t: 'tocar' });
  if (Math.hypot(yo.fx - A.x, yo.fz - A.z) < 2.6) return p.e.esclusa.fuera ? enviar({ t: 'entrar' }) : aviso('La PUERTA AL MAR está cerrada');
}
function accionar() {
  if (yo?.fuera) return usarFuera();
  if (!apuntado || !yo || p.e.fin) return;
  const u = apuntado;
  if (u.id === 'periscopio') { if (Math.abs(yo.x - u.cerca) > 1.5) return aviso('Acércate más'); Object.assign(yo, { peri: true, prot: 0, pmira: -0.2 }); return; }
  if (u.puesto) { const a = escena.asiento(u.sala); if (a) yo.destino = { x: a.x, z: a.z, rot: -Math.PI / 2, mira: -0.14 }; return; }
  if (u.paso) return tomarPaso(PASOS.find((q) => q.id === u.paso), u.baja);
  if (u.cerca != null) { if (Math.abs(yo.x - u.cerca) > 1.5) return aviso('Acércate más'); } // objetos sueltos del escenario (tanda 1)
  else {
    if (!cercaDelPuesto(u.sala)) return aviso('Acércate más al puesto');
    if (hayFuego(p.e, u.sala)) return aviso('¡Fuego en este puesto! No funciona hasta apagarlo');
  }
  const a = typeof u.accion === 'function' ? u.accion(p.e) : u.accion;
  if (a.t === 'nada') return;
  escena.pulsar(u.id);
  enviar(a);
}
// subir o bajar por una escala (o dejarse caer por el hueco de la litera): tarda lo que dura el paso, sin manos
function tomarPaso(pp, baja) {
  if (!pp || yo.sube) return;
  if (Math.abs(yo.x - pp.x) > 1.3) return aviso('Acércate más a la escala');
  if (!baja && pp.soloBajar) return aviso('Por el hueco de la litera no se sube: gatea a la BODEGA o a la ESCLUSA');
  if (AJUSTES.escotilla && pp.id === 'escala-proa') { yo.escotilla = !yo.escotilla; if (yo.escotilla) { efecto.clank?.(); return aviso('La escotilla se atasca… ¡otra vez! (E)', 1500); } }
  const otros = p.e.jugadores.filter((_, i) => i !== miAsiento);
  if (baja && pieOcupado(pp, otros, null)) return aviso('Hay alguien justo debajo');
  yo.destino = null;
  yo.sube = { id: pp.id, t: 0, de: baja ? pp.de : pp.a, a: baja ? pp.a : pp.de, x0: yo.x, z0: yo.z };
  efecto.boton();
}
const A_ZONA = { SONAR: 'al SONAR', 'TIMÓN': 'al TIMÓN', CAMAROTE: 'al CAMAROTE', 'MÁQUINAS': 'a MÁQUINAS', TORRETA: 'a la TORRETA', BODEGA: 'a la BODEGA', SENTINA: 'a la SENTINA', ESCLUSA: 'a la ESCLUSA' };
function pasoCercano() {   // la escala o el hueco que tienes al lado, y si desde aquí se baja o se sube
  for (const pp of PASOS) {
    if (Math.abs(yo.x - pp.x) > 0.9 || Math.abs(yo.z - pp.z) > 0.9) continue;
    if (yo.n === pp.de) return { pp, baja: true };
    if (yo.n === pp.a && !pp.soloBajar) return { pp, baja: false };
    if (yo.n === pp.a && pp.soloBajar) return { pp, baja: false, no: true };
  }
  return null;
}
function moverme(dt) {
  if (!yo || p.e.fin) return;
  if (BOT) return moverBot(dt);
  { const j = p.e.jugadores[miAsiento]; if (j.perdido || j.desmayo > p.e.t) return; }
  if (yo.fuera) return moverFuera(dt);
  if (yo.peri) { const g = (teclas.has('arrowleft') ? -1 : 0) + (teclas.has('arrowright') ? 1 : 0); yo.prot += g * 1.2 * dt; if ([...teclas].some((k) => 'wasd'.includes(k) || k === 'arrowup' || k === 'arrowdown') || Math.hypot(ejesMando.lx, ejesMando.ly) > 0.6) yo.peri = false; return; }
  if (yo.sube) { // en la escala: te lleva sola, sin marear (la vista sigue libre)
    const pp = PASOS.find((q) => q.id === yo.sube.id), s = yo.sube;
    s.t += dt; const f = Math.min(1, s.t / pp.dur), suave = f * f * (3 - 2 * f);
    yo.x = s.x0 + (pp.x - s.x0) * Math.min(1, f * 4); yo.z = s.z0 + (pp.z - s.z0) * Math.min(1, f * 4);
    yo.n = s.de; yo.dy = (SUELO_Y[s.a] - SUELO_Y[s.de]) * suave;
    if (f >= 1) { yo.n = s.a; yo.dy = 0; yo.sube = null; yo.x = pp.x + (s.a === 1 && pp.soloBajar ? 0 : 0); }
    return mandarPos();
  }
  if (yo.destino) { // te colocas delante del puesto con suavidad; cualquier tecla lo corta
    const d = yo.destino, f = Math.min(1, dt * 7);
    let dr = d.rot - yo.rot; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    yo.x += (d.x - yo.x) * f; yo.z += (d.z - yo.z) * f; yo.rot += dr * f; yo.mira = (yo.mira || 0) + (d.mira - (yo.mira || 0)) * f;
    if (Math.abs(d.x - yo.x) < 0.01 && Math.abs(dr) < 0.01) yo.destino = null;
    if ([...teclas].some((k) => 'wasd'.includes(k) || k.startsWith('arrow')) || Math.hypot(ejesMando.lx, ejesMando.ly, ejesMando.rx, ejesMando.ry) > 0.05) yo.destino = null;
  }
  // W/S andan, A/D desplazan de lado (como en cualquier juego de PC); las flechas ← → giran, por si no hay ratón
  const giro = (teclas.has('arrowleft') ? -1 : 0) + (teclas.has('arrowright') ? 1 : 0);
  yo.rot += giro * 2.2 * dt;
  const { lado, avance } = ejesAndar();
  if (avance || lado) {
    const n = 1, dx = (Math.cos(yo.rot) * avance - Math.sin(yo.rot) * lado) * n, dz = (Math.sin(yo.rot) * avance + Math.cos(yo.rot) * lado) * n;
    const v = velEn(yo.x, yo.n), [x0, x1] = RANGO[yo.n];
    let x = Math.max(x0, Math.min(x1, yo.x + dx * v * dt));
    // en la sentina no se adelanta a nadie (alejarse siempre se puede, así que nunca te quedas encajado)
    x = topeSentina({ x: yo.x, n: yo.n }, x, p.e.jugadores.filter((_, i) => i !== miAsiento));
    yo.x = x;
    const zr = zonaDe(yo.x, yo.n).z;
    yo.z = Math.max(zr[0], Math.min(zr[1], yo.z + dz * v * dt));
    // los mamparos: solo se pasa por la puerta (o por el agujero de la sentina)
    for (const m of MAMPAROS[yo.n] || []) if (Math.abs(yo.x - m) < 0.35) { const a = yo.n === 1 ? 0.18 : 0.45; yo.z = Math.max(-a, Math.min(a, yo.z)); }
    if (AJUSTES.esclusa && yo.n === 1) { if (dx > 0 && yo.x > 20.55 && yo.x < 20.9) yo.x = Math.min(yo.x, 20.55); if (dx < 0 && yo.x < 21.05 && yo.x > 20.7) yo.x = Math.max(yo.x, 21.05); }   // puerta de dentro de la esclusa cerrada
    { const j = p.e.jugadores[miAsiento]; if (yo.n === 1 && yo.x > 21.4 && p.e.esclusa?.fuera && j.lleva === 'traje' && performance.now() - (yo.sale || 0) > 1000) { yo.sale = performance.now(); enviar({ t: 'salir' }); } }
    if (AJUSTES.puerta && yo.n === 0) { if (dx > 0 && yo.x > PUERTA_X - 0.25 && yo.x < PUERTA_X + 0.1) yo.x = Math.min(yo.x, PUERTA_X - 0.25); if (dx < 0 && yo.x < PUERTA_X + 0.25 && yo.x > PUERTA_X - 0.1) yo.x = Math.max(yo.x, PUERTA_X + 0.25); }   // puerta cerrada (chapuza)
  }
  if (teclas.has('e') || usaMando) usarE(false);
  mandarPos();
}
function mandarPos() {
  const j = p.e.jugadores[miAsiento];
  // te acaban de sacar del agua: manda la posición del anfitrión (en el anfitrión, j es el estado de verdad: no pisarlo)
  if ((j.saca || 0) !== yo.saca) { yo.saca = j.saca || 0; yo.x = j.x; yo.n = j.n ?? 0; yo.sube = null; yo.dy = 0; yo.z = 0; aviso('¡Sin aire! Te han sacado por la escala', 3000); return; }
  const subeId = yo.sube ? yo.sube.id + yo.sube.a : '';
  if (performance.now() - ultimoPos > 120 && (Math.abs(j.x - yo.x) > 0.03 || Math.abs((j.rot ?? 0) - yo.rot) > 0.05 || (j.n ?? 0) !== yo.n || (j.subeId || '') !== subeId)) {
    ultimoPos = performance.now(); j.x = yo.x; j.rot = yo.rot; j.n = yo.n; j.subeId = subeId;
    enviar({ t: 'pos', x: yo.x, n: yo.n, rot: yo.rot, sube: yo.sube ? { id: yo.sube.id, de: yo.sube.de, a: yo.sube.a } : null, saca: yo.saca });
  }
}
let ultimoArreglo = 0;
function usarE(pulsada) {
  if (pantalla !== 'juego' || !p.e || p.e.fin) return;
  if (yo.fuera) { if (pulsada) usarFuera(); return; }
  if (yo.peri && pulsada) { yo.peri = false; return; }
  const j = p.e.jugadores[miAsiento];
  if (yo.sube) return;
  const av = p.e.averias.find((a) => (a.n ?? 0) === yo.n && Math.abs(a.x - yo.x) < 1.8);
  if (apuntado?.mantener && !pulsada) return;   // la manivela, los reventones y los parches se mantienen en el bucle
  if (av && j.lleva === herramientaDe(av)) {
    if (performance.now() - ultimoArreglo > 240) { ultimoArreglo = performance.now(); enviar(av.tipo === 'tubo' ? { t: 'soldar', id: av.id } : { t: 'arreglar', id: av.id }); }
    return;
  }
  if (j.lleva === 'soldador' && !apuntado?.cerca) {   // con el soldador: un parche puesto en hondo, o si no, una grieta del casco
    const pa = p.e.parches.find((q) => (q.n ?? 0) === yo.n && Math.abs(q.x - yo.x) < 1.8);
    if (pa || p.e.casco < 100) { if (performance.now() - ultimoArreglo > 240) { ultimoArreglo = performance.now(); enviar({ t: 'soldar', id: pa ? pa.id : 'casco' }); } return; }
  }
  if (apuntado?.mantener) return;                                                   // la manivela se gira manteniendo E (en el bucle)
  if (pulsada && apuntado?.cerca != null && Math.abs(yo.x - apuntado.cerca) < 1.5) return accionar(); // E sobre un objeto nuevo = clic
  if (pulsada && apuntado?.paso) return accionar();
  { const pc = pulsada && pasoCercano(); if (pc) return pc.no ? aviso('Por el hueco de la litera no se sube') : tomarPaso(pc.pp, pc.baja); }
  // (12-12) estantes, taquilla y caja de señuelos ya no se cogen por estar cerca: hay que mirarlos (son piezas que se apuntan)
  const pc = pulsada && pasoCercano(); if (pc) return pc.no ? aviso('Por el hueco de la litera no se sube') : tomarPaso(pc.pp, pc.baja);
}

// ---------- bot de pruebas: anda y actúa solo con las reglas de logica.js ----------
const memBot = {}; let botAcciones = 0;
function moverBot(dt) {
  const j = { ...p.e.jugadores[miAsiento], x: yo.x, n: yo.n, sube: yo.sube };
  const o = bot({ ...p.e, jugadores: p.e.jugadores.map((v, i) => (i === miAsiento ? j : v)) }, miAsiento, BOT, memBot);
  if (yo.fuera || !o.ir) { if (performance.now() - botAcciones > 250) { botAcciones = performance.now(); for (const a of o.acciones) enviar(a); } return; }
  const antes = yo.x;
  andar(yo, o.ir, dt * PRISA, p.e.jugadores.filter((_, i) => i !== miAsiento));
  if (yo.sube) { const pp = PASOS.find((q) => q.id === yo.sube.id), f = Math.min(1, yo.sube.t / pp.dur); yo.dy = (SUELO_Y[yo.sube.a] - SUELO_Y[yo.sube.de]) * f; } else yo.dy = 0;
  if (Math.abs(yo.x - antes) < 1e-4 && !yo.sube) yo.rot = -Math.PI / 2;
  mandarPos();
  if (performance.now() - botAcciones > 250) { botAcciones = performance.now(); for (const a of o.acciones) enviar(a); }
}

// ---------- HUD y puestos ----------
const pct = (v) => Math.round(v) + ' %';
const LLEVAS = { traje: 'el TRAJE (a la cámara de la ESCLUSA: cierra dentro, INUNDA, abre la PUERTA AL MAR y sal andando)', soldador: 'el SOLDADOR (tuberías con la válvula cerrada, parches en hondo, grietas: mantén E)', parche: 'un PARCHE', extintor: 'el EXTINTOR', fusible: 'un FUSIBLE (al cuadro de la SENTINA)', cuchara: 'una CUCHARA (puentea un fusible en la SENTINA)', bengala: 'una BENGALA (al lanzabengalas de la TORRETA)', senuelo: 'un SEÑUELO (al tubo de MÁQUINAS)' };
function pintarHud(e) {
  document.getElementById('ruido').style.width = e.ruido + '%';
  document.getElementById('ruido').className = e.ruido > UMBRAL ? 'alto' : '';
  document.getElementById('ruido-txt').textContent = e.ruido > UMBRAL ? 'SE OYE FUERA' : 'silencio';
  document.getElementById('cajas').textContent = e.cogidas >= OBJETIVO ? '¡Cajas 3/3! Subid a la superficie' : `Cajas ${e.cogidas}/${OBJETIVO}, luego a la superficie`;
  const j = e.jugadores[miAsiento];
  document.getElementById('dondeestoy').textContent = j.lleva ? `Llevas ${LLEVAS[j.lleva] || j.lleva}` : '';
  const msgs = e.mensajes.slice(-4).filter((m) => e.t - m.t < 25);
  const clave = msgs.map((m) => m.t).join();
  const $m = document.getElementById('mensajes');
  if ($m.dataset.clave !== clave) { $m.dataset.clave = clave; $m.innerHTML = msgs.map((m) => `<div class="msg ${m.tipo}">${esc(m.txt)}</div>`).join(''); }
  // pista de qué hacer aquí
  const av = e.averias.find((a) => (a.n ?? 0) === yo.n && Math.abs(a.x - yo.x) < 1.8);
  let pista = '';
  const ahogo = bajoAgua({ x: yo.x, n: yo.n, sube: yo.sube }, e.agua);
  const pc = !yo.sube && pasoCercano();
  if (yo.fuera) {
    const b = buzoDe(e, miAsiento), A = ancla(e);
    if (!b) pista = '';
    else if (b.estado === 'desmayado') pista = 'Sin aire… Que te recojan con el CARRETE';
    else if (Math.hypot(yo.fx - PECIO.puerta.x, yo.fz - PECIO.puerta.z) < 2.4) pista = b.tocado ? 'PUERTA DEL PECIO: cerrada a cal y canto (la palanqueta, en la tanda 5)' : 'E: tocar la PUERTA DEL PECIO';
    else if (Math.hypot(yo.fx - A.x, yo.fz - A.z) < 2.6) pista = e.esclusa.fuera ? 'E: entrar en la ESCLUSA' : 'La PUERTA AL MAR está cerrada';
    const $p = document.getElementById('pista'); ponerAyuda($p, pista); $p.classList.toggle('oculto', !pista); $p.classList.remove('abajo');
    const msgs2 = e.mensajes.slice(-3).filter((m) => e.t - m.t < 25), $m2 = document.getElementById('mensajes'), c2 = msgs2.map((m) => m.t).join();
    if ($m2.dataset.clave !== c2) { $m2.dataset.clave = c2; $m2.innerHTML = msgs2.map((m) => `<div class="msg ${m.tipo}">${esc(m.txt)}</div>`).join(''); }
    return;
  }
  if (ahogo) pista = `¡BAJO EL AGUA! Aire: ${Math.max(0, j.aire ?? AIRE).toFixed(0)} s — sal de aquí`;
  else if (pc && !apuntado) pista = pc.no ? 'Por el hueco de la litera no se sube: gatea a una punta' : `E: ${pc.baja ? 'bajar' : 'subir'} ${A_ZONA[pc.baja ? pc.pp.abajo : pc.pp.arriba]} (${pc.pp.soloBajar ? 'por el hueco de la litera' : pc.pp.nombre.toLowerCase()})`;
  if (pista) {} else if (av?.tipo === 'tubo' && !apuntado) pista = e.valvulas[av.color] ? `¡Agua a presión! Cierra antes ${dondeValvula(e, av.color)}` : j.lleva === 'soldador' ? 'Mantén E para soldar' : 'Trae el SOLDADOR (banco de la BODEGA)';
  else if (av?.tipo === 'tubo') {}
  else if (!av && !apuntado && j.lleva === 'soldador' && e.casco < 100) pista = `Mantén E: soldar una grieta del casco (+10 en 8 s, gasta 1 de ${e.soldador.cargas} cargas)`;
  else if (av) pista = j.lleva === herramientaDe(av)
 ? 'Mantén E para arreglarlo' : (av.tipo === 'agua' ? 'Necesitas un PARCHE (están en TIMÓN)' : 'Necesitas el EXTINTOR (está en MÁQUINAS)');

  const sobre = !pista && apuntado ? (typeof apuntado.rotulo === 'function' ? apuntado.rotulo(e) : apuntado.rotulo) : '';
  const $p = document.getElementById('pista'); ponerAyuda($p, pista || sobre); $p.classList.toggle('oculto', !(pista || sobre)); $p.classList.toggle('abajo', !!sobre);
  // fin
  const $fin = document.getElementById('fin');
  if (e.fin && $fin.classList.contains('oculto')) {
    $fin.classList.remove('oculto');
    const min = Math.floor(e.t / 60), s = Math.floor(e.t % 60);
    $fin.innerHTML = `<div class="tarjeta"><h2 class="${e.fin === 'ganada' ? 'bien' : 'mal'}">${e.fin === 'ganada' ? 'VICTORIA' : 'HUNDIDOS'}</h2><p id="fin-txt">${FINALES[e.fin]}</p>
      <p>Inmersión de ${min} min ${s} s · cajas ${e.cogidas}/${OBJETIVO}</p>
      ${miAsiento === 0 ? '<button class="grande" id="otra">Otra inmersión</button> <button id="volver">A la sala</button>' : '<p class="suave">Esperando a quien creó la sala…</p>'}</div>`;
    document.getElementById('otra')?.addEventListener('click', () => manejar(0, { t: 'empezar', id: miId }));
    document.getElementById('volver')?.addEventListener('click', () => manejar(0, { t: 'sala', id: miId }));
  }
  if (!e.fin && !$fin.classList.contains('oculto')) $fin.classList.add('oculto');
}

function pintarSonar(e, c) {
  if (!c) return;
  const g = c.getContext('2d'), W = c.width, R = W / 2 - 4;
  g.fillStyle = '#031208'; g.fillRect(0, 0, W, W);
  g.save(); g.beginPath(); g.arc(W / 2, W / 2, R, 0, 7); g.clip();
  const pu = e.pulso, edad = e.t - pu.t, esc = R / 100; // 100 m al borde
  g.strokeStyle = '#0a3a18'; g.lineWidth = 1;
  for (const r of [25, 50, 75, 100]) { g.beginPath(); g.arc(W / 2, W / 2, r * esc, 0, 7); g.stroke(); }
  g.fillStyle = '#1b5a2a'; g.font = '11px monospace'; g.fillText('25 m', W / 2 + 3, W / 2 - 25 * esc - 2); g.fillText('50 m', W / 2 + 3, W / 2 - 50 * esc - 2);
  const aPant = (x, y) => [W / 2 + (x - e.sub.x) * esc, W / 2 + (y - e.sub.y) * esc];
  if (edad < 5) {
    const radio = edad * 70, alfa = Math.max(0, 1 - edad / 5);
    // fondo: puntos donde ya ha llegado el eco
    g.fillStyle = `rgba(120,255,120,${alfa})`;
    for (let x = pu.x - pu.alcance; x < pu.x + pu.alcance; x += 1.5) {
      const y = fondo(x, e.sem), d = Math.hypot(x - pu.x, y - pu.y);
      if (d < radio && d < pu.alcance) { const [sx, sy] = aPant(x, y); g.fillRect(sx - 1.5, sy - 1.5, 3, 3); for (let k = 3; k < 15; k += 4) g.fillRect(sx - 1, sy + k * esc * 0.8, 2, 2); }
    }
    // superficie
    if (pu.y < radio) { const [, sy] = aPant(0, 0); g.fillStyle = `rgba(120,255,120,${alfa * 0.6})`; g.fillRect(0, sy, W, 2); }
    g.fillStyle = `rgba(255,220,60,${alfa})`;
    for (const k of e.cajas) if (!k.cogida && Math.hypot(k.x - pu.x, k.y - pu.y) < Math.min(radio, pu.alcance)) { const [sx, sy] = aPant(k.x, k.y); g.fillRect(sx - 4, sy - 4, 8, 8); }
    const bx = pu.bx ?? e.bicho.x, by = pu.by ?? e.bicho.y;
    if (Math.hypot(bx - pu.x, by - pu.y) < Math.min(radio, pu.alcance)) {
      const [sx, sy] = aPant(bx, by); const gr = g.createRadialGradient(sx, sy, 0, sx, sy, 22);
      gr.addColorStop(0, `rgba(255,70,70,${alfa})`); gr.addColorStop(1, 'rgba(255,70,70,0)'); g.fillStyle = gr; g.beginPath(); g.arc(sx, sy, 22, 0, 7); g.fill();
    }
    g.strokeStyle = `rgba(120,255,120,${alfa * 0.5})`; g.beginPath(); g.arc(...aPant(pu.x, pu.y), radio * esc, 0, 7); g.stroke();
  }
  // el submarino en el centro, y la punta del brazo
  g.fillStyle = '#cfc'; g.beginPath(); g.moveTo(W / 2 + 8, W / 2); g.lineTo(W / 2 - 7, W / 2 - 5); g.lineTo(W / 2 - 7, W / 2 + 5); g.fill();
  g.restore();
  g.strokeStyle = '#2a6'; g.lineWidth = 3; g.beginPath(); g.arc(W / 2, W / 2, R, 0, 7); g.stroke();
}
function pintarCamara(e, c) {
  if (!c) return;
  const g = c.getContext('2d'), W = c.width, H = c.height, en = sistemas(e);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  if (en.brazo < 1 && en.luces < 1) { g.fillStyle = '#444'; g.font = '14px monospace'; g.fillText('SIN SEÑAL', W / 2 - 40, H / 2); return; }
  const punta = { x: e.sub.x + e.brazo.x, y: e.sub.y + 2 + e.brazo.y }, esc = 18;
  if (en.luces >= 1) {
    // fondo y cajas cercanas, vistos desde la punta del brazo, con imagen sucia
    g.fillStyle = '#2b2a22';
    for (let sx = 0; sx < W; sx += 4) { const x = punta.x + (sx - W / 2) / esc, y = fondo(x, e.sem); const sy = H / 2 + (y - punta.y) * esc; if (sy < H) g.fillRect(sx, sy, 4, H - sy); }
    for (const k of e.cajas) if (!k.cogida) {
      const sx = W / 2 + (k.x - punta.x) * esc, sy = H / 2 + (k.y - punta.y) * esc;
      if (sx > -30 && sx < W + 30 && sy > -30 && sy < H + 30) { g.fillStyle = '#b8a26a'; g.fillRect(sx - 14, sy - 12, 28, 24); g.strokeStyle = '#000'; g.strokeRect(sx - 14, sy - 12, 28, 24); }
    }
  }
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 70; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  // la pinza
  g.strokeStyle = en.brazo >= 1 ? '#ddd' : '#555'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(W / 2, 0); g.lineTo(W / 2, H / 2 - 10); g.moveTo(W / 2 - 10, H / 2 - 10); g.lineTo(W / 2 - 8, H / 2 + 6); g.moveTo(W / 2 + 10, H / 2 - 10); g.lineTo(W / 2 + 8, H / 2 + 6); g.moveTo(W / 2 - 10, H / 2 - 10); g.lineTo(W / 2 + 10, H / 2 - 10); g.stroke();
  g.fillStyle = '#ccc'; g.font = '11px monospace'; g.fillText(`REC ${Math.round(e.sub.y)}m`, 6, 14);
}

// ================= MANDO =================
// mando.js lo lee; aquí se convierte en lo mismo que hacen teclado y ratón (W A S D, mirar, E, F, M).
let ejesMando = { lx: 0, ly: 0, rx: 0, ry: 0 }, usaMando = false, navDir = '', navT = 0, tickAntes = performance.now(), ultimoFoco = null;
const QUIETO = { lx: 0, ly: 0, rx: 0, ry: 0 };
function ejesAndar() {   // teclado y joystick izquierdo juntos, sin pasar de 1
  let lado = (teclas.has('d') ? 1 : 0) - (teclas.has('a') ? 1 : 0) + ejesMando.lx;
  let avance = (teclas.has('w') || teclas.has('arrowup') ? 1 : 0) - (teclas.has('s') || teclas.has('arrowdown') ? 1 : 0) - ejesMando.ly;
  const m = Math.hypot(lado, avance); if (m > 1) { lado /= m; avance /= m; }
  return { lado, avance };
}
function ponerAyuda(el, txt) { const html = mando.ayuda(txt, mando.enModoMando()); if (el.dataset.html !== html) { el.dataset.html = html; el.innerHTML = html; } }
function usarMando() {   // el botón de abajo: como E, y sobre las teclas de un puesto, como el clic
  if (pantalla !== 'juego' || !p?.e || p.e.fin || !yo) return;
  if (!yo.fuera && !yo.peri && !yo.sube && apuntado && !apuntado.mantener && apuntado.cerca == null && !apuntado.paso) return accionar();
  usarE(true);
}
const selectorDe = (el) => el?.id ? '#' + el.id : el?.dataset?.id ? `[data-id="${el.dataset.id}"]` : el?.dataset?.tecla ? `[data-tecla="${el.dataset.tecla}"]` : null;
function navegar(raiz, dir, elegir) {
  const lista = mando.enfocables(raiz); if (!lista.length) return;
  let act = document.activeElement;
  if (!lista.includes(act)) {   // nada elegido (pantalla nueva o repintada): el de antes si sigue, o el principal
    const antes = ultimoFoco && raiz.querySelector(ultimoFoco);
    act = (antes && lista.includes(antes) && antes) || lista.find((el) => el.matches('#otra, #empezar, #crear, #entrar.grande, #mando-vivo')) || lista[0];
    mando.enfocar(act); return;
  }
  ultimoFoco = selectorDe(act);
  if (dir) {
    if (act.type === 'range' && dir[0]) { act.value = Number(act.value) + dir[0] * Number(act.step || 1); act.dispatchEvent(new Event('input')); return; }
    // desde el dibujo del mando, cualquier dirección lleva a los botones de al lado
    const v = act.id === 'mando-vivo' ? raiz.querySelector('#mando-asignar') : mando.vecino(act, lista, dir[0], dir[1]); if (v) { mando.enfocar(v); ultimoFoco = selectorDe(v); }
    return;
  }
  if (elegir) {
    if (act.tagName === 'INPUT') { const t = raiz.querySelector('[data-tecla]'); if (t && mando.enModoMando()) mando.enfocar(t); return; }
    if (act.id !== 'mando-vivo') act.click();
  }
}
function tickMando() {
  requestAnimationFrame(tickMando);
  const ahora = performance.now(), dt = Math.min(0.1, (ahora - tickAntes) / 1000); tickAntes = ahora;
  const m = mando.sondear();   // el último mando que se ha tocado, ya leído con su mapa
  if (m?.tocado) mando.modo(true);
  // el panel «Mando» va antes que nada: se maneja también con ratón y teclado, y sin mando
  if (mando.panelAbierto()) {
    ejesMando = QUIETO; usaMando = false;
    if (!mando.manejarPanel(m, [...(navigator.getGamepads?.() || [])], ahora) || !mando.enModoMando()) return;
    if (m.nuevos.includes('start')) return mando.cerrarPanel();
    return navegarCon(document.getElementById('panel-mando'), m.l, (k) => m.nuevos.includes(k), ahora);
  }
  if (!m || !mando.enModoMando()) { ejesMando = QUIETO; usaMando = false; return; }
  const { l } = m, n = (k) => m.nuevos.includes(k);
  if (n('start')) return mando.abrirPanel();
  if (n('select') && codigo && estadoMicro() !== 'no' && estadoMicro() !== 'no hay') alternarMicro();
  const jugando = pantalla === 'juego' && p?.e && !p.e.fin && yo;
  if (!jugando) { ejesMando = QUIETO; usaMando = false; const raiz = pantalla === 'juego' ? document.querySelector('#fin:not(.oculto)') : $app; return raiz && navegarCon(raiz, l, n, ahora); }
  // jugando
  ejesMando = { lx: l.lx, ly: l.ly, rx: l.rx, ry: l.ry };
  usaMando = l.b.abajo || l.b.R2;
  const curva = (v) => v * Math.abs(v) * 0.6 + v * 0.4;   // fino cerca del centro, rápido al fondo
  if (l.rx || l.ry) {
    if (yo.peri) { yo.prot += curva(l.rx) * 1.3 * dt; yo.pmira = Math.max(-0.9, Math.min(0.4, (yo.pmira ?? 0) - curva(l.ry) * 0.9 * dt)); }
    else { yo.destino = null; yo.rot += curva(l.rx) * 2.8 * dt; yo.mira = Math.max(-1.25, Math.min(1.25, (yo.mira || 0) - curva(l.ry) * 2.0 * dt)); }
  }
  if (n('abajo') || n('R2')) usarMando();
  if (n('derecha') && yo.peri) yo.peri = false;
  if (n('izquierda') && yo.fuera) enviar({ t: 'luz' });
}
function navegarCon(raiz, l, n, ahora) {
  const b = l.b, dir = b.cruzArriba || l.ly < -0.5 ? [0, -1] : b.cruzAbajo || l.ly > 0.5 ? [0, 1] : b.cruzIzquierda || l.lx < -0.5 ? [-1, 0] : b.cruzDerecha || l.lx > 0.5 ? [1, 0] : null;
  const clave = dir ? dir.join() : '';
  let mover = null;
  if (clave && clave !== navDir) { mover = dir; navT = ahora + 380; } else if (clave && ahora > navT) { mover = dir; navT = ahora + 140; }
  navDir = clave;
  navegar(raiz, mover, n('abajo') || n('derecha') || n('R2'));
}
window.__mando = mando;   // para las pruebas

// ---------- arranque ----------
pintar();
requestAnimationFrame(tickMando);
window.__sub = () => ({ p, yo, miAsiento, escena, apuntado, tuto });
