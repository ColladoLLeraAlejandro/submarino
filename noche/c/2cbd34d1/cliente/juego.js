// El juego: une pantallas, partida (red y reglas), cuerpo, vista, sonido y cine en un solo bucle.
import { cargarMapas, cargarReglas, cargarVista, cargarSonido, cargarCine, quedaPor } from './modulos.js';
import { apuntarPorMapa } from './sustitutos.js';
import { crearCuerpo, andar, camara, colocar } from './cuerpo.js';
import { crearEntrada } from './entrada.js';
import { crearHud, subtitulo } from './hud.js';
import { crearPantallas, h } from './pantallas.js';
import { crearPartida, codigoNuevo, limpiarCodigo, limpiarNombre } from './partida.js';
import { crearAsiento, crearManejo, posturaPuesto, posturaEscondite, angulo, PUESTOS } from './puestos.js';
import { crearBanco, EFECTO, LLAMA } from './banco.js';
import { crearRegistro } from './registro.js';
import { crearCalidad, crearSocorro, nivelInicial, recordar } from './calidad.js';
import { ajustes, ajustar, alAjustar } from './ajustes.js';
import { oirme, pedirMicro, estadoMicro, flujoMicro, vozAhora, callar, fingirVoz } from './micro.js';
import * as mando from './mando.js';
import * as Par from './partida.js';
import * as N from './noche.js';
import { crearAyudas, aprende, sabe, donde } from './ayudas.js'; import { crearReparto } from './reparto.js'; import { crearGuia, nodosPasos, porDonde, vaPor } from './guia.js'; import { crearPlano } from './plano.js'; import { crearCarmela } from './carmela.js';
import { crearMedida, crearListos, crearMarcha, lineaResultado, SIN_GRAFICA } from './previa.js';
import { enModoDedos, vibrar as vibrarMovil, pantallaEntera } from './tactil.js';

const CINE_FIN = new Set(['arriba', 'cogidos', 'casco', 'agua', 'vacio']), CALMA = 0.22, SEG_PUERTA = 0.5;
export async function empezar(q) {
  const $m = document.getElementById('mundo'), hud = crearHud(document.getElementById('hud')), ayudas = crearAyudas(document.getElementById('hud')), reparto = crearReparto(document.getElementById('hud')), guia = crearGuia(document.getElementById('hud')), plano = crearPlano(document.getElementById('hud')), raiz = document.getElementById('pantalla'); hud.mostrar(false);
  if (q.get('nombre')) ajustar('nombre', limpiarNombre(q.get('nombre'))); if (q.get('voz') === 'falsa') fingirVoz();
  let miId = ''; try { miId = sessionStorage.getItem('submarino2-id') || ''; } catch {} if (!/^[a-z0-9]{8,}$/.test(miId)) { miId = Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(36).padStart(2, '0')).join(''); try { sessionStorage.setItem('submarino2-id', miId); } catch {} }
  const BOT = q.get('bot'), SOLO = q.get('solo');   // pruebas: ?solo=partida entra directo en una partida sin sala (con ?gente, ?bot y ?prisa)
  let P = null, pantalla = 'cargando', pausa = false, vista = null, sonido = null, cine = null, contexto = null, enCine = false, finVisto = false;
  let primerPaso = Math.max(0, (Number(q.get('paso')) || 1) - 1), tCascos = 0;
  const yo = crearCuerpo(), asiento = crearAsiento(), manejo = crearManejo(), flujos = new Map();
  const ac = {
    crear() { P = nueva(); P.crear(codigoNuevo()); history.replaceState(null, '', cambiaURL({ sala: P.sala.codigo })); arrancaSonido(); }, entrar(c) { P = nueva(); P.entrar(c); history.replaceState(null, '', cambiaURL({ sala: c })); arrancaSonido(); },
    // la noche: seguir la guardada, volver a intentar la última subida, y lo que necesita la comprobación previa
    guardada() { try { const g = Par.nocheGuardada?.(); return g ? { dice: N.textoGuardada(g, ajustes.nombre) } : null; } catch (err) { console.warn('[noche] guardada', err); return null; } },
    seguirNoche() { P = nueva(); listosSala.vaciar(); if (!P.seguirNoche?.()) { const P_ = P; P = null; return pant.inicio({ aviso: P_?.porque || 'No se ha podido recuperar esa noche.' }); } if (P.sala?.codigo || P.codigo) history.replaceState(null, '', cambiaURL({ sala: P.codigo || P.sala.codigo })); arrancaSonido(); },
    reintentar() { if (P?.anfitrion && P.sala && P.e) { const f = P.sala.fase; P.sala.fase = 'jugando'; if (!P.hacer({ t: 'reintentar' })) P.sala.fase = f; } },
    resultado: () => lineaResultado({ P, medida, marcha: P?.e ? marcha : null, nivel: calidad.nivel, micro: estadoMicro(), callado: ajustes.callado }), sinGrafica: SIN_GRAFICA,
    get reglas() { return reglas; }, get medida() { return medida; }, get listos() { return listosSala; },
    // la primera vez, del tirón; después, por dónde ibas o el paso que se elija
    aprender(k = null) { if (k == null && porDonde() > 0) return pant.pasos(nodosPasos(reglas.LECCION, porDonde(), (n) => ac.aprender(n)), porDonde(), reglas.LECCION); primerPaso = k || 0; P = nueva(); P.empezar('aprender', true); arrancaSonido(); },
    alPaso(k) { ac.seguir(); P?.hacer({ t: 'leccion', k }); }, empezar(modo = 'noche') { P?.empezar(modo); }, otra() { P?.solo ? P.empezar(P.sala.modo, true) : P?.aSala(); },
    salir() { salir(); }, traje(t) { P?.elegirTraje(t); }, alMicro() { P?.ponerMicro(flujoMicro()); if (flujoMicro()) sonido?.voces?.micro?.(flujoMicro()); }, contexto: () => contexto, red: () => P?.red?.repartidores() ?? 1,
    enlace: (id) => { const e = P?.red?.estado().pares[id]; return P?.anfitrion || e ? (e?.fiable === 'open' ? 'a bordo' : 'llegando…') : ''; },
    verDedos() { entrada.tactil.guiar(); ac.seguir(); },
    seguir() { pausa = false; parar(); pant.fuera(); entrada.activar(true); if (!mando.enModoMando()) entrada.capturar(); sonido?.pantalla?.('juego'); },
  };
  const negro = N.crearNegro(), gente = N.crearGente(), listosSala = crearListos(), marcha = crearMarcha(); let medida = null;
  const pant = crearPantallas(raiz, ac); pant.cargando(0);
  const cambiaURL = (o) => { const u = new URL(location.href); for (const [k, v] of Object.entries(o)) v ? u.searchParams.set(k, v) : u.searchParams.delete(k); return u; };
  function arrancaSonido() { try { contexto ??= new AudioContext({ latencyHint: 0.016 });   /* con el margen mínimo (5,8 ms), si el aparato se atasca 8 ms el sonido petardea; con este no, a cambio de unos 24 ms más de retraso */ contexto.resume?.(); Promise.resolve(sonido?.arrancar?.(contexto)).then(volumenes).catch((err) => console.warn('[cliente] sonido', err)); } catch (err) { console.warn('[cliente] sin sonido', err); } }
  const volumenes = () => { sonido?.volumen?.('todo', ajustes.volumen); sonido?.volumen?.('voces', ajustes.voces); };
  alAjustar((k) => { if (k === 'volumen' || k === 'voces') volumenes(); });

  let mapas, reglas; try { [mapas, reglas] = await Promise.all([cargarMapas(), cargarReglas()]); } catch (err) { return pant.noCarga(err); }
  // Si la gráfica se queda sin sitio, el navegador le quita la imagen al juego. Se guarda la partida, se baja un punto y se vuelve a entrar en ella; a la cuarta seguida, se pregunta.
  const nivel0 = nivelInicial(q.get('calidad')), GUARDA = 'submarino2-perdidas'; let perdida = false;
  function sinImagen() {
    if (perdida) return; perdida = true; let g = {}; try { g = JSON.parse(sessionStorage.getItem(GUARDA)) || {}; } catch {} const veces = Date.now() - (g.t || 0) < 180000 ? g.n + 1 : 1; let n = nivel0; try { n = calidad.nivel; } catch {}
    recordar(Math.max(0, n - 1)); try { sessionStorage.setItem(GUARDA, JSON.stringify({ n: veces, t: Date.now() })); P?.guardar(); if (P?.e) sessionStorage.setItem('submarino2-vuelve', '1'); } catch {}
    try { entrada.activar(false); hud.mostrar(false); } catch {} const vuelve = () => { P?.guardar(); location.reload(); };
    if (veces <= 3) { pant.cargando('La gráfica se ha quedado sin sitio. Volviendo…'); setTimeout(vuelve, 900); } else pant.sinImagen(vuelve);
  }
  $m.addEventListener('webglcontextlost', (ev) => { if (!vista || ev.target === vista.renderer?.domElement) { ev.preventDefault(); sinImagen(); } }, true);
  try { vista = await cargarVista($m, { calidad: nivel0, porDetras: true, alCargar: (f, que) => pant.cual === 'cargando' && pant.cargando(Number(f) || 0, que) }, mapas); } catch (err) { return pant.noCarga(err); }
  sonido = await cargarSonido(); cine = await cargarCine(vista, sonido);
  const carmela = crearCarmela(document.getElementById('hud'), mapas, reglas);
  const lienzo = vista.renderer?.domElement || $m, calidad = crearCalidad(vista, q.get('calidad'), nivel0), banco = crearBanco(vista, mapas), registro = crearRegistro(cine, vista, { calidad, ...(q.get('bot') ? { enviar: false } : {}) });
  medida = crearMedida(vista, { fija: calidad.fija });
  const socorro = crearSocorro(() => { if (calidad.nivel === 0 && !vista.medidas?.().muestras) return; console.warn('[cliente] va a tirones: calidad baja de golpe'); recordar(0); medida.deGolpe?.(); vista.socorro ? vista.socorro() : vista.calidad?.(0); }, { cargando: () => !(listo.resto && listo.cine !== undefined) });
  const entrada = crearEntrada(lienzo, { alPausar: () => { if (enCine) return P?.solo ? cine.saltar?.(true) : cine.saltar?.(); pausar(); }, alIrse: () => { if (!enCine) pausar(); }, alPerderRaton: () => { if (pantalla === 'juego' && !pausa && !enCine && !mando.enModoMando()) pausar(); } });
  if (quedaPor().length) console.warn('[cliente] van con sustituto: ' + quedaPor().join(', '));

  // Lo que se sigue preparando con el menú ya puesto: primero todo lo de jugar (vista.resto), y después las cinemáticas. Si falta algo de jugar, no se juega.
  const listo = { resto: !vista.resto, cine: undefined }; let roto = false; const ponListo = (l) => { Object.assign(listo, l); P?.ponerListo(l); };
  const prepCine = (otra = false) => { if (cine.sustituto || q.get('cine') === '0' || !cine.precargar) return ponListo({ cine: false }); Promise.resolve(cine.precargar('intro')).then(() => ponListo({ cine: true }), (err) => { if (!otra) { setTimeout(() => prepCine(true), 3000); return; } console.warn('[cliente] sin cinemáticas', err); ponListo({ cine: false }); }); };
  const resto = Promise.resolve(vista.resto).then(() => { ponListo({ resto: true }); prepCine(); }, (err) => { roto = true; try { entrada.activar(false); } catch {} hud.mostrar(false); pant.noCarga(err); });
  function nueva() { P?.irse(); flujos.clear(); const n = crearPartida({ reglas, mapas, miId, nombre: () => ajustes.nombre || 'Marinero', traje: () => ajustes.traje ?? 0, prisa: Math.max(1, Number(q.get('prisa')) || 1), alCambio: (que) => { if (n === P) cambio(que); }, alAviso: (i, o) => { if (n === P && o?.t === 'previa') listosSala.recibir(n.sala?.jugadores[i]?.id, o); if (n === P && o?.t === 'despertar') despiertan.add(i); if (n === P && o?.t === 'saltar' && o.id === cine.activo) { quieren.add(i); cine.quieren?.(quieren.size, n.sala.jugadores.filter((j) => !j.ausente).length); } }, alEchar: (t) => { if (n === P) salir(/versión/.test(t) ? N.OTRA_VERSION : t); }, alFlujo: (id, s) => { if (s) flujos.set(id, s); else flujos.delete(id); ponerVoz(id, s); } }); n.ponerListo(listo); n.ponerMicro(flujoMicro());
    // pruebas: ?gente=4 llena el barco con máquinas (en solitario) · ?bot=sabe|nuevo también me lleva a mí
    const g = Math.min(6, Number(q.get('gente')) || 0); if (g > 1) n.relleno = ['Beto', 'Cris', 'Dani', 'Eva', 'Fede'].slice(0, g - 1); if (BOT) { n.nivelBot = BOT; n.bots = new Set([0]); } return n; }
  const indice = (id) => P?.sala?.jugadores.findIndex((j) => j.id === id) ?? -1;
  // al sonido se le da el número de jugador (el mismo de e.jugadores), no el id de la red
  const puestas = new Map(); function ponerVoz(id, s) { if (!s) { const i = puestas.get(id); puestas.delete(id); if (i != null) sonido?.voces?.entraFlujo?.(i, null); return; } const i = indice(id); if (i < 0) return; puestas.set(id, i); try { sonido?.voces?.entraFlujo?.(i, s); } catch (err) { console.warn('[cliente] voz', err); } }
  function cambio(que) {
    if (roto) return;
    if (que === 'entrando' || que === 'nadie') { pantalla = 'sala'; pausa = false; hud.mostrar(false); entrada.activar(false); if (!P.sala) pant.entrando(P.codigo, que === 'nadie'); return; }
    if (que === 'partida') return entrarEnJuego();
    if (que === 'mando') { parar(); if (P.e) vistoN = Math.min(vistoN, P.e.sucesos.at(-1)?.n ?? vistoN); if (pantalla === 'fin' && P.e) pant.fin(P, P.e); return; }   // ahora manda otro (o yo): lo mío sigue igual
    if (!P.sala) return; try { sessionStorage.setItem('submarino2-dentro', P.sala.codigo); } catch {} for (const [id, s] of flujos) if (puestas.get(id) !== indice(id)) ponerVoz(id, s);
    if (P.sala.fase === 'sala' && P.sala.espera) { pantalla = 'espera'; pausa = false; hud.mostrar(false); entrada.activar(false); const { faltan } = P.sala.espera, otros = faltan.filter((n) => n !== P.sala.jugadores[P.yoI]?.nombre); return pant.cargando(!listo.resto ? 'Preparando la imagen' : otros.length ? `Esperando a ${otros.join(' y ')}` : 'Preparando la entrada'); }
    if (P.sala.fase === 'fin' && pant.cual === 'fin' && finDe !== P.anfitrion) { finDe = P.anfitrion; pant.fin(P, P.e); }   // quien mandaba se ha ido: ahora decide otro
    if (P.sala.fase === 'sala') { if (pantalla !== 'sala') { pantalla = 'sala'; pausa = false; hud.mostrar(false); entrada.activar(false); sonido?.pantalla?.('sala'); } if (pant.cual !== 'ajustes') pant.sala(P); } else if (que === 'version' && P.avisoVersion && pantalla === 'juego') hud.decir('gente-va', N.OTRA_VERSION);
  }
  function salir(aviso = '') { nRoce = 0; marcha.vaciar(); negro.quitar(); oirme(false); listosSala.vaciar(); gente.olvidar(); caida = null; pasoVisto = ''; if (enCine) { enCine = false; cine.saltar?.(true); } P?.irse(); try { sessionStorage.removeItem('submarino2-dentro'); } catch {} P = null; pantalla = 'inicio'; pausa = enCine = false; hud.mostrar(false); entrada.activar(false); history.replaceState(null, '', cambiaURL({ sala: '' })); pant.inicio({ aviso }); sonido?.pantalla?.('inicio'); }
  function pausar() { if (pantalla !== 'juego' || pausa) return; pausa = true; parar(); entrada.activar(false); pant.pausa({ solo: P.solo, anfitrion: P.anfitrion, noche: N.resumen(P.e, reglas), pasos: P.e?.modo === 'aprender' ? () => nodosPasos(reglas.LECCION, P.e.objetivo?.k ?? 0, ac.alPaso) : null, otros: !P.solo && P.sala.jugadores.some((j, i) => i !== P.yoI && !j.ausente) }); sonido?.pantalla?.('pausa'); }

  // ================= dentro =================
  let vistoN = 0, tPos = 0, lejos = 0, apunta = null, tApunta = 0, mant = null, empuje = null, tMant = 0, dtMant = 0, puestoLocal = null, estadoAntes = 'vivo', corte = 0, golpe = 0, moverSalir = 0, rapto = 0, tEco = 0, negado = 0, tCorto = -9, gastado = false, llevaba = null;
  let bajado = false, caida = null, pasoVisto = '', valorAntes = 0, finDe = null; const despiertan = new Set();
  function entrarEnJuego() {
    oirme(false); negro.quitar(); caida = null; bajado = false; gente.olvidar(); pasoVisto = '';
    if (!listo.resto) { pantalla = 'espera'; pant.cargando('Preparando la imagen'); const n = P; resto.then(() => { if (n === P && P.e && !roto) entrarEnJuego(); }); return; }   // vuelve a una partida empezada y aún no lo tiene todo
    const j = P.e.jugadores[P.yoI]; pantalla = 'juego'; pausa = finVisto = false; Object.assign(yo, crearCuerpo({ i: P.yoI, linterna: j.linterna })); colocar(yo, j); vistoN = P.e.sucesos.at(-1)?.n || 0; if (P.e.t < 2) vistoN = 0; puestoLocal = null; mant = null; estadoAntes = j.estado; asiento.ir(null, null, yo.camara, 0.01); manejo.dejar(); hud.limpiar(); ayudas.limpiar(); hud.mostrar(true); pant.fuera(); corte = 1; ultObj = '';
    vista.lugar?.(j.lugar); entrada.activar(true); if (!mando.enModoMando()) entrada.capturar(); pedido = ''; sonido?.pantalla?.('juego'); for (const [id, s] of flujos) ponerVoz(id, s);
    if (P.e.modo === 'aprender' && primerPaso) { P.hacer({ t: 'leccion', k: primerPaso }); primerPaso = 0; } else if (P.e.t < 2 && !P.e.carmela && q.get('cine') !== '0') ponCine('intro');
  }
  // Mientras todos miran un cine del barco, las reglas esperan. Saltarlo: solo, con cualquier tecla; en grupo, cuando quieren todos (o manteniendo).
  let dePie = false; const vibra = (f, ms) => { mando.vibrar?.(entrada.sondeo()?.gp, f, ms); vibrarMovil(f, ms); };   // dePie: el móvil sin tumbar tapa el juego
  const quieren = new Set(), DE_TODOS = new Set(['intro', 'atraca', 'zarpa', 'aborda', 'subida']); cine.alQuerer?.(() => { if (P?.solo || !P) cine.saltar(true); else P.avisar({ t: 'saltar', id: cine.activo }); });
  const parar = () => { if (P?.anfitrion) P.pausada = ((pausa || dePie) && P.solo) || (enCine && DE_TODOS.has(enCine) && !document.hidden); }; document.addEventListener('visibilitychange', () => parar());   // con la pestaña escondida el cine no avanza: que no pare el barco a los demás
  async function ponCine(id) {
    if (id === 'vacio' && cine.dura?.('vacio') == null) id = 'cogidos';   // mientras no tenga el suyo
    if (cine.dura && !cine.sustituto && cine.dura(id, P?.e?.parada) == null) { console.warn('[cliente] no hay cine', id, P?.e?.parada); corte = 1; return; }   // sin cine para este sitio: un fundido, y a seguir
    if (q.get('cine') === '0' || cine.sustituto || !(DE_TODOS.has(id) || CINE_FIN.has(id) ? P?.sala?.cine : listo.cine)) return; quieren.clear();   // los de todos, o los ven todos o ninguno
    enCine = id; parar(); hud.mostrar(false); let reloj; const dura = Number(cine.dura?.(id, P?.e?.parada)) || 40;
    try { await Promise.race([cine.poner(id, P?.ver(), yo), new Promise((r) => { reloj = setTimeout(r, (dura + 12) * 1000); })]); } catch (err) { console.warn('[cliente] cine', id, err); } clearTimeout(reloj); if (enCine !== id) return; if (cine.activo === id) cine.saltar(true);
    enCine = false; corte = 1; parar(); if (pantalla === 'juego') hud.mostrar(true);
  }
  // pruebas: el invitado también puede ir a máquina. Piensa sobre una copia del estado y manda posiciones y acciones por la red, como si jugara alguien
  let tMaq = 0, maq = null; const memMaq = {}, PRISA = Math.max(1, Number(q.get('prisa')) || 1);
  function maquina(t) {
    if (t - tMaq < 0.05 || !P.e || P.e.fin || !reglas.llevarBot) return; const pasos = Math.min(10, Math.max(1, Math.round((t - tMaq) * PRISA / 0.05))); tMaq = t; const e = structuredClone(P.e), i = P.yoI, j = e.jugadores[i]; if (!j) return;
    if (maq && j.estado === 'vivo' && maq.lugar === j.lugar && !j.usando && Math.hypot(maq.x - j.x, maq.z - j.z) < 2) { j.x = maq.x; j.z = maq.z; }
    const hace = []; for (let k = 0; k < pasos; k++) { const o = reglas.llevarBot(e, i, mapas, memMaq, BOT, 0.05); hace.push(...o.acciones); e.t += 0.05; }
    for (const a of hace) if (a.t === 'salir') P.hacer(a); P.posicion({ t: 'pos', lugar: j.lugar, x: j.x, z: j.z, rot: j.rot, mira: 0, postura: j.postura, anda: j.anda, linterna: j.linterna, voz: j.voz }); for (const a of hace) if (a.t !== 'salir') P.hacer(a);
    maq = { lugar: j.lugar, x: j.x, z: j.z };
  }
  const cosa = (id) => mapas[yo.lugar]?.cosas.find((c) => c.id === id);

  // Las dos primeras veces que te roza en la partida, se dice qué hacer: quieto lo que dura (r.eco.roce) y agachado mientras te da para apartarte (r.eco.tras). Lo mandan las reglas, no un reloj
  let nRoce = 0; const enRoce = (e) => { const r = e.r?.eco, i = P.yoI; return !!r && (r.roce?.i === i || (r.tras?.i === i && e.t < r.tras.fin)); }; const roceAhora = (e, j) => { const r = e.r?.eco, i = P.yoI; if (!r || nRoce > 2 || j.estado !== 'vivo' || e.eco.estado === 'caza') return ''; return r.roce?.i === i ? 'quieto' : nRoce && r.tras?.i === i && e.t < r.tras.fin ? 'aparta' : ''; };
  function alSuceso(s, e, t) {
    if (s.tipo === 'hilo' && s.lugar === yo.lugar && Math.hypot(s.x - yo.x, s.z - yo.z) < 1.2) ayudas.di('hilo', 'Los hilos lo llaman: písalos agachado', t);
    if (s.tipo === 'leccion') { vaPor((s.k + 1) % reglas.LECCION.length, reglas.LECCION[s.k].id); vibra(0.2, 80); }
    if (s.tipo === 'rozado' && s.i === yo.i) nRoce++; if (e.carmela) carmela.suceso(s, e, yo, t, ayudas);
    if (s.tipo === 'entrega' && e.noche) { const o = e.objetos.find((q) => q.id === s.obj), d = Math.max(0, e.noche.debe - e.valor); if (s.obj === llevaba) aprende('estante'); if (o?.valor > 0) ayudas.di('deuda', d ? `La deuda baja ${N.miles(o.valor)}. Quedan ${N.miles(d)}` : 'Deuda pagada', t, 4); }
    if (e.fase === 'caida' && s.tipo === 'cogido' && s.i === yo.i) return;   // si caéis todos, manda el cine de la caída
    if (s.tipo === 'atraca' || s.tipo === 'aborda' || (s.tipo === 'zarpa' && e.fase !== 'subida')) { if (['atraca', 'zarpa'].includes(s.tipo) || yo.lugar === 'sub') ponCine(s.tipo); } else if (s.tipo === 'zarpa') ponCine(cine.dura?.('subida') != null ? 'subida' : 'zarpa'); else if (s.tipo === 'cogido' && s.i === yo.i) { rapto = t; ponCine('cogido'); }
    if (s.tipo === 'derribo' && s.lugar === yo.lugar) { const mio = s.i === yo.i; vista.temblar?.(mio ? 1.1 : 0.4); if (mio) { yo.x = s.x; yo.z = s.z; golpe = 1.4; corte = 0.75; vibra(1, 500); } }
    if (s.tipo === 'casco' || s.tipo === 'choque') { if (yo.lugar === 'sub') { vista.temblar?.(s.fuerza ?? 0.5); golpe = Math.max(golpe, (s.fuerza ?? 0.5) * 0.6); vibra(s.fuerza ?? 0.5); } } else if (s.tipo === 'corazon') vista.temblar?.(0.8); else if (s.tipo === 'cogido' && s.i === yo.i) vibra(1, 700); else if (s.tipo === 'portazo' || s.tipo === 'golpepuerta') { if (s.lugar === yo.lugar) vista.temblar?.(0.15); }
    if (e.jugadores[yo.i]?.estado === 'perdido' && s.x != null && s.lugar === e.eco.lugar) oido(e, s.x, s.z, Math.min(1, (s.m || 9) / 14));
    if (s.tipo === 'mejora') hud.decir('paso', `Ya lleváis: ${LLAMA[s.id] || s.id}. ${EFECTO[s.id] || ''}`);   // si no, la pieza desaparecía del banco sin más
    if (ajustes.subtitulos) { const x = subtitulo(s, e, yo); if (x) hud.subtitulo(x, t); }
  }
  let ultObj = ''; const oido = (e, x, z, f) => { const d = Math.hypot(x - e.eco.x, z - e.eco.z); if (d > 16) return; if (e.carmela) return carmela.onda(x, z, f, performance.now() / 1000); hud.ruido(angulo(Math.atan2(z - e.eco.z, x - e.eco.x) - yo.camara.rot), f * (1 - d / 20)); eco_ = Math.min(1, eco_ + f * (1 - d / 18)); }; let eco_ = 0;

  const cuantas = (e) => { const s = N.segundaMejora(e, tope); return !s ? 'Elegid una' : s.dos ? (e.r?.dob === e.parada && !(e.r?.otra > 0) ? 'Elegid la segunda' : 'Elegid una, y luego otra') : `Elegid una. Con ${s.falta} más de chatarra, otra`; };
  // ---------- usar lo que se mira ----------
  const pulsa = () => { yo.pulsa = (yo.pulsa || 0) + 1; };   // un toque con el dedo: la mano lo hace una vez
  function usos(e, j, ent, t, dt) {
    const quieto = ['perdido', 'capullo', 'cogido'].includes(j.estado), sentado = !!(j.usando && PUESTOS[cosa(j.usando)?.tipo] && !mant) || !!puestoLocal;
    if (!quieto && !sentado && j.estado === 'vivo') { if (t - tApunta > 0.06) { tApunta = t; let a; try { a = vista.apuntar?.(e, yo); } catch (err) { console.warn('[cliente] apuntar', err); } apunta = a === undefined ? apuntarPorMapa(e, yo, mapas) : a; if (mant?.obj && t - tMant < 0.35 && !igual(apunta, mant.obj)) apunta = mant.obj; } } else if (sentado && asiento.quieto && manejo.h.tipo === 'timon' && ent.conDedos) { apunta = null; const p = mapas.sub.cosas.find((c) => c.tipo === 'ping'); if (p && ent.golpear) { pulsa(); P.hacer({ t: 'usar', id: p.id }); } }   // con los dedos, el ping es su botón
    else if (sentado && asiento.quieto && manejo.h.tipo === 'timon') {   // al timón, el ping queda a mano: mirándolo, o con espacio
      let a; try { a = vista.apuntar?.(e, yo); } catch {} const p = mapas.sub.cosas.find((c) => c.tipo === 'ping'); apunta = p && a?.id === p.id ? a : null; if (p && ent.golpear) { pulsa(); P.hacer({ t: 'usar', id: p.id }); }
    } else apunta = null;
    yo.apunta = apunta; let q_ = null; try { q_ = (sentado && !apunta) || j.estado === 'cogido' ? null : reglas.queHace(P.e, yo.i, apunta, mapas); } catch (err) { console.warn('[cliente] queHace', err); }
    if (q_ && P.e.fase === 'parada' && pecio !== P.e.parada && cosa(apunta?.id)?.tipo === 'pozo') q_ = { ...q_, texto: 'Preparando la salida', puede: false };
    if (q_ && P.e.sub.tapa && ['pozo', 'subida'].includes(cosa(apunta?.id)?.tipo) && q_.accion?.t === 'usar' && q_.puede === false) q_ = { ...q_, texto: yo.lugar === 'sub' ? 'Tapa cerrada: tira de la palanca, en la pared' : 'Tapa cerrada: que abran dentro' };
    if (!q_ && P.e.fase === 'parada' && cosa(apunta?.id)?.tipo === 'banco') { const s = N.segundaMejora(P.e, tope); if (s) q_ = { texto: s.dos ? 'Aquí elegiréis dos mejoras' : `Una mejora. Con ${s.falta} más de chatarra, dos`, puede: false }; }
    if (q_?.accion?.t === 'disparar' && P.e.objetos.find((o) => o.id === j.lleva)?.tipo === 'reclamo') q_ = { ...q_, texto: 'Dejarlo hablando' };
    const roce = roceAhora(P.e, j); if (roce === 'quieto') q_ = { texto: 'Quieto. Ni una palabra', puede: false, aviso: true };
    if (!apunta && q_?.accion?.t === 'soltar') q_ = null;   // soltar es con su tecla, no hace falta decirlo
    if (j.estado === 'escondido' && ent.usar.toque) { P.hacer({ t: 'salir' }); q_ = null; }
    let k = 0; if (!ent.usar.abajo) gastado = false;   // gastado: esta pulsación ya ha hecho algo; para lo siguiente hay que soltar
    if (q_?.opciones) { const o = banco.elegir(e, yo, q_.opciones); hud.accion(o ? { texto: `${o.texto}: ${EFECTO[o.id] || ''}`, puede: true } : { texto: cuantas(P.e), puede: true, sinTecla: true }); if (o && ent.usar.toque) { P.hacer({ t: 'votar', id: o.id }); vibra(0.2, 60); } mant = null; return; }
    const puede = q_ && q_.puede !== false && q_.accion;
    if (puede && q_.accion.t === 'puerta') {
      // deprisa, de golpe (y se oye); aguantando el botón, con cuidado
      if (ent.usar.toque) { if (yo.corriendo) { P.hacer({ ...q_.accion, fuerte: true }); mant = null; empuje = { id: q_.accion.id, k: 0, t }; } else mant = { obj: apunta, puerta: q_.accion, t }; }
      if (mant?.puerta && mant.puerta.id === q_.accion.id) { if (ent.usar.abajo) { const d = t - mant.t; k = Math.max(0, (d - CALMA) / (SEG_PUERTA - CALMA + 0.35)); if (k >= 1) { P.hacer({ ...mant.puerta }); mant = null; k = 0; } } else { P.hacer(t - mant.t <= CALMA + 0.06 ? { ...mant.puerta, fuerte: true } : { ...mant.puerta }); mant = null; } }   // soltar a medias también la mueve, sin golpe
    } else if (puede && q_.mantener > 0) {
      if (ent.usar.toque || (ent.usar.abajo && !mant && !gastado)) { mant = { obj: apunta, clave: clave(q_.accion), hecho: 0, base: q_.hecho || 0, dura: q_.mantener, texto: q_.texto }; dtMant = 0.05; tMant = 0; }
      if (mant && q_.accion.id === 'tapa' && mant.texto !== q_.texto) { mant = null; gastado = true; }   // la acaba de mover otro: hay que soltar y volver a dar
      if (mant && mant.clave === clave(q_.accion) && ent.usar.abajo) { mant.hecho += dt; dtMant += dt; if (t - tMant > (P.anfitrion || P.red?.directo(P.sala.anfitrion) ? 0.1 : 0.3)) { tMant = t; P.hacer({ ...q_.accion, dt: Math.min(0.25, dtMant) }); dtMant = 0; } k = Math.min(1, Math.max(q_.hecho || 0, mant.base + (1 - mant.base) * mant.hecho / mant.dura)); yo.esfuerzo = k; if (k > 0.97 && !mant.sabido) { mant.sabido = true; aprende('mantener'); } k = Math.max(k, 0.07); } else { if (!ent.usar.abajo) { if (mant?.clave && mant.hecho < mant.dura * 0.7) tCorto = t; mant = null; } k = Math.max(q_.hecho || 0, t - tCorto < 2 ? 0.07 : 0); }   // lo que ya está hecho se ve al mirarlo, y sube si empuja otro
    } else {
      if (mant?.puerta || (mant && mant.hecho >= mant.dura * 0.9)) gastado = true; mant = null; if (ent.usar.toque && q_) gastado = true;
      if (puede && ent.usar.toque) {
        const c = apunta?.tipo === 'cosa' ? cosa(apunta.id) : null;
        if (['ping', 'interfono', 'tocadiscos', 'escucha', 'gramola'].includes(c?.tipo)) pulsa();
        if (q_.accion.t === 'usar' && c?.tipo === 'energia') puestoLocal = c.id; else P.hacer(q_.accion.t === 'toc' ? { ...q_.accion, rot: yo.camara.rot } : { ...q_.accion });
      } else if (q_ && ent.usar.toque) negado = t;
    }
    if (mant?.puerta) empuje = { id: mant.puerta.id, k, t }; else if (empuje && t - empuje.t > 0.55) empuje = null; yo.empuja = empuje;   // la mano sigue en la puerta mientras se mueve
    if (!mant) yo.esfuerzo = 0;
    const tira_ = j.lleva && j.estado === 'vivo' ? ent.carga : 0; yo.carga = tira_;   // cuánto falta para tirarlo: el círculo y el brazo
    if (j.lleva && j.estado === 'vivo') { if (ent.soltar) P.hacer({ t: 'soltar' }); if (ent.tirar) P.hacer({ t: 'soltar', tirar: true }); }
    hud.accion(roce === 'aparta' ? { texto: 'Agachado, despacio', aviso: true, tecla: ['C', 'derecha'], sinTecla: ent.conDedos || yo.postura === 'agachado' || yo.postura === 'gatas' } : tira_ ? { texto: 'Tirar', puede: true, sinTecla: true } : q_, tira_ || k, t - tCorto < 2);
  }
  // por qué no sube una palanca del cuadro
  function porQueNo(k, v) { const e = P.e, E = e.sub.energia; if (reglas.quemado(e, k)) return 'quemado'; if (k === 'motor' && e.fase === 'parada' && (e.parada !== 'grieta' || v > 1)) return 'amarrado'; let q = v; for (const o in E) if (o !== k) q += E[o]; return q > reglas.energiaMax(e) ? (e.sub.bateria > 0 ? 'llena' : 'seca') : ''; }
  const clave = (a) => `${a.t}:${a.id ?? a.i}`, igual = (a, b) => a && b && a.tipo === b.tipo && a.id === b.id;

  function jugar(e, ent, t, dt) {
    const j = P.e.jugadores[P.yoI]; if (!j) return; yo.i = P.yoI; const est = j.estado, m = mapas[yo.lugar];
    if (j.lugar !== yo.lugar) { if (e.carmela) { yo.linterna = true; if (j.lugar !== 'sub') bajado = true; } colocar(yo, j); vista.lugar?.(j.lugar); corte = 1; lejos = 0; puestoLocal = null; asiento.ir(null, null, yo.camara, 0.01); }
    if (est !== estadoAntes) { if (est === 'vivo') { const r = yo.rot; colocar(yo, { ...j, rot: estadoAntes === 'escondido' ? r : j.rot });
      if (estadoAntes === 'cogido') { const s = P.e.sucesos.findLast((q) => q.tipo === 'suelta' && q.fuerte && P.e.t - q.t < 2), de = s && s.i !== P.yoI && P.e.jugadores[s.i]; yo.mira = 0; if (de && de.lugar === j.lugar) yo.rot = Math.atan2(de.z - j.z, de.x - j.x); }   // recién soltado: la cabeza baja del techo y mira a quien se lo ha tirado
      entrada.levantar(); } if (est !== 'vivo') { puestoLocal = null; mant = null; } estadoAntes = est; }
    yo.escondido = est === 'escondido' ? j.escondite : null; yo.usando = est === 'vivo' ? puestoLocal || j.usando : null; yo.lleva = j.lleva; yo.estado = est; const llevo = j.lleva && P.e.objetos.find((o) => o.id === j.lleva), peso = llevo?.peso || 0;
    if (ent.conMando && ent.linterna && manejo.h.tipo === 'timon') { ent.linterna = false; ent.golpear = true; }
    const c = yo.usando && cosa(yo.usando), tipo = c && !mant && (PUESTOS[c.tipo] && (c.tipo !== 'timon' || e.fase !== 'parada')) && !e.averias?.some((a) => a.cosa === c.id) ? c.tipo : null;
    if (ent.linterna && est !== 'perdido') yo.linterna = !yo.linterna; if (ent.silenciar) { callar(); hud.micro(ajustes.callado); }
    if (BOT && !P.anfitrion) maquina(t);
    if (BOT && !['cogido', 'capullo', 'perdido', 'escondido'].includes(est)) { const v = e.jugadores[yo.i]; yo.vel = Math.hypot(v.x - yo.x, v.z - yo.z) / dt; yo.andando = v.anda; yo.corriendo = v.postura === 'corre'; yo.x = v.x; yo.z = v.z; yo.rot = v.rot; yo.linterna = v.linterna; yo.postura = v.postura; if (yo.andando) yo.fase += yo.vel * dt / 0.74; yo.vaiven = yo.andando ? 1 : 0; camara(yo, dt); yo.camara.fov = 74; yo.ojo = yo.camara.y; yo.puesto = null; hud.accion(null); return; }
    const ent0 = { ...ent }; usos(e, j, ent, t, dt);
    if (tipo) {   // en un puesto
      if (manejo.h.tipo !== tipo) manejo.empezar(tipo, P.e.sub); asiento.ir(c.id, posturaPuesto(c), yo.camara, 0.8);
      if (asiento.quieto) for (const [k, v] of manejo.mover(ent, P.e.sub, dt, t, porQueNo)) P.hacer({ t: 'mando', k, v });
      if (tipo === 'energia' && !ent.conDedos) ent.salir = !!ent.ladear || (ent.salir && !ent.usar.toque);   // en el cuadro, la E mueve la palanca: se sale con la Q
      const andaFuera = tipo !== 'timon' && tipo !== 'profundidad' && ent.az < -0.6 && (tipo !== 'energia' || ent.correr); moverSalir = andaFuera ? moverSalir + dt : 0;
      if (asiento.quieto && ((ent.salir && !yo.apunta) || moverSalir > 0.25)) { moverSalir = 0; if (puestoLocal) puestoLocal = null; else P.hacer({ t: 'salir' }); manejo.dejar(); }
      yo.vel = 0; yo.andando = yo.corriendo = false; yo.vx = yo.vz = 0; yo.aliento = Math.min(1, yo.aliento + dt / 8);
      if (tipo === 'timon') { e.sub.timon = manejo.h.timon; e.sub.planos = manejo.h.planos; }
      // los pies se quedan junto al puesto y mirándolo: al levantarse se sigue desde ahí
      yo.rot += angulo(c.rot + Math.PI - yo.rot) * Math.min(1, dt * 5); yo.mira *= Math.exp(-dt * 5);
    } else if (est === 'escondido') { const s = m.escondites.find((x) => x.id === j.escondite); if (s) { asiento.ir('e' + s.id, posturaEscondite(s), yo.camara, 0.9); yo.rot = s.rot; yo.mira = 0; } yo.postura = 'agachado'; yo.vel = 0; yo.andando = yo.corriendo = false; moverSalir = Math.hypot(ent.ax, ent.az) > 0.6 ? moverSalir + dt : 0; if (asiento.quieto && (moverSalir > 0.4 || ent.salir && !ent.usar.toque)) { moverSalir = 0; P.hacer({ t: 'salir' }); } }
    else if (est === 'cogido' || est === 'capullo') {
      const v = e.jugadores[P.yoI], cog = est === 'cogido', ang = cog && e.eco.lugar === v.lugar ? Math.atan2(e.eco.z - v.z, e.eco.x - v.x) : yo.rot, r = Number.isFinite(ang) ? ang : yo.rot; yo.x = v.x; yo.z = v.z; yo.rot = r;
      asiento.ir(est, { x: v.x, z: v.z, y: cog ? 0.42 + Math.sin(t * 5.2) * 0.03 : 0.78, rot: r, mira: cog ? 0.5 : 0.08, rol: cog ? 0.5 + Math.sin(t * 2.3) * 0.08 : 0.22 + Math.sin(t * 0.8) * 0.02, fov: cog ? 82 : 70, giro: cog ? 0.35 : 0.7, alza: 0.35 }, yo.camara, cog ? 0.35 : 1.2); yo.vel = 0; yo.andando = false;
    } else if (est === 'perdido') {
      const c_ = e.eco, dentro = c_.lugar && c_.lugar !== 'fuera'; if (dentro && c_.lugar !== yo.lugar) { yo.lugar = c_.lugar; vista.lugar?.(c_.lugar); } const boca = P.e.fase !== 'parada' && mapas.sub.cosas.find((q) => q.tipo === 'pozo');   // navegando está fuera: pegado a la tapa, mirando hacia arriba
      if (boca && yo.lugar !== 'sub') { yo.lugar = 'sub'; vista.lugar?.('sub'); } yo.x = boca ? boca.x : c_.x; yo.z = boca ? boca.z : c_.z; if (!boca) yo.rot += angulo(c_.rot - yo.rot) * Math.min(1, dt * 3); if (boca) asiento.ir('fuera', { x: boca.x, z: boca.z, y: 0.3 + Math.sin(t * 0.7) * 0.04, rot: yo.rot, mira: 0.75, rol: Math.sin(t * 0.4) * 0.08, fov: 92, giro: 3.1, alza: 0.7 }, yo.camara, 1.5); else asiento.ir('perdido', { x: c_.x + Math.cos(yo.rot) * 0.3, z: c_.z + Math.sin(yo.rot) * 0.3, y: 1.55, rot: yo.rot, mira: 0, rol: Math.sin(t * 0.5) * 0.04, fov: 96, giro: 1.6, alza: 0.7 }, yo.camara, 1.5); yo.vel = 0; yo.andando = false;
      if (t - tEco > 0.45) { tEco = t; e.jugadores.forEach((o, i) => { if (i !== yo.i && o.lugar === c_.lugar && o.anda && o.postura !== 'agachado' && o.postura !== 'gatas') oido(e, o.x, o.z, o.postura === 'corre' ? 0.9 : 0.45); if (i !== yo.i && o.lugar === c_.lugar && o.voz > 0.08) oido(e, o.x, o.z, 0.3 + o.voz * 0.7); }); }
      if (e.carmela) carmela.afuera(e, yo, ent0, t, P, sonido); else if (ent.golpear) P.hacer({ t: 'toc', rot: yo.camara.rot });
    } else {
      asiento.ir(null, null, yo.camara, 0.6); if (manejo.h.tipo) manejo.dejar(); if (!asiento.quieto || mant?.clave) { ent.ax = ent.az = 0; }
      const agua = yo.lugar === 'sub' && P.e.sub.agua > 40 ? 1 : 0; andar(yo, ent, dt, { mapas, reglas, puertas: P.e.puertas, peso, agua, calma: ajustes.calma }); if (P.e.carmela && est === 'vivo') { const q = reglas.aparta(e, mapas, yo.lugar, yo.i, yo); yo.x = q.x; yo.z = q.z; }
      const d = Math.hypot(j.x - yo.x, j.z - yo.z), tope = P.anfitrion || P.red?.directo(P.sala.anfitrion) ? 1.5 : 3.2; lejos = d > tope ? lejos + dt : 0; if (lejos > 0.5) { lejos = 0; colocar(yo, { x: j.x, z: j.z }); }
    }
    if (enRoce(P.e) || hud.ensena() || t - Math.max(...tAire) < 5) ayudas.callar(yo, t); else if (tipo) ayudas.puesto(tipo, ent0, e.modo === 'aprender'); else if (e.modo === 'aprender' && (entrada.capturado() || ent.conMando || ent.conDedos)) ayudas.callar(yo, t); else ayudas.sueltas({ e, j, yo, ent: ent0, mapa: m, t, dt, raton: entrada.capturado() || ent.conMando || ent.conDedos || !!BOT || enCine });
    const lec = e.modo === 'aprender' ? P.e.objetivo : null; ayudas.margen(lec?.k != null); guia.pintar(lec?.k != null ? lec : null, reglas.LECCION || [], !!enCine);
    if (lec?.k != null) { if (ent0.pasoSig) P.hacer({ t: 'leccion', k: Math.min(lec.k + 1, reglas.LECCION.length - 1) }); else if (ent0.pasoRep) P.hacer({ t: 'leccion', k: lec.k }); if (tipo === 'escucha' && t - tCascos > 0.1) { tCascos = t; P.hacer({ t: 'mando', k: 'cascos', v: manejo.h.giro || 0 }); } }
    { const id = tipo === 'mapa' && asiento.quieto && !e.carmela ? N.pecioQueViene(e) : null; carmela.pintar(e, yo, t, { mapa: tipo === 'mapa' && asiento.quieto, ver: !enCine }); plano.pintar(e, id, mapas, id ? botinDe(e, mapas, id) : []); }
    reparto.pintar(asiento.quieto && (tipo === 'energia' || (tipo === 'timon' && t - (manejo.h.marcha ?? -9) < 2.5)) ? P.e : null, manejo.h, reglas);
    if (est !== 'vivo' || tipo) camara(yo, dt, { calma: true });
    const cam = asiento.pintar(yo.camara, ent, dt, t, 0); if (cam) yo.camara = { ...yo.camara, ...cam };
    if (!ayudas.marca(yo, !tipo && est === 'vivo' && !enRoce(P.e) ? meta(e, j, t) : null, t)) ayudas.baliza(e, yo, !enRoce(P.e) && yo.lugar === 'sub' && est === 'vivo' && (tipo === 'timon' || tipo === 'profundidad' || (!tipo && yo.x > pte.x0)), t);
    yo.ojo = yo.camara.y; yo.puesto = tipo ? { ...manejo.h, energia: manejo.h.energia && { ...manejo.h.energia } } : null; yo.auriculares = manejo.h.giro; yo.voz = est === 'perdido' ? 0 : vozAhora(); if (est !== 'perdido' && !BOT && t - tPos >= 0.045) { tPos = t; const v = yo.camara; P.posicion({ t: 'pos', lugar: yo.lugar, x: yo.x, z: yo.z, rot: tipo || est === 'escondido' ? v.rot : yo.rot, mira: v.mira, postura: yo.postura, anda: yo.andando, linterna: yo.linterna, voz: yo.voz }); }
  }

  // El objetivo, con lo que falta por saber: quién lleva el barco, y en qué sala está lo que queda si se lleva 75 s sin avanzar (y se repite cada 30)
  let botinDe = () => []; let antesAire = 'sub', tAire = [0, 0], claveObj = '', solo_ = 0, vezObj = 0, lleva_ = {}, tLleva = 0, sitioObj = ''; const ATASCO = 75, BUSCA = 20;
  // Lo que se tarda en cada cosa que pide el objetivo. Se guarda por cosa: coger otra, o volver a cerrar la tapa, no pone la cuenta a cero
  function tardanza(e) { const s = `${e.parada}${e.noche?.n}${e.noche?.vueltas}`; if (s !== sitioObj || e.t < tLleva) { sitioObj = s; lleva_ = {}; tLleva = e.t; } const k = `${e.objetivo?.id}${e.objetivo?.hecho}`; if (e.fase === 'parada') lleva_[k] = (lleva_[k] || 0) + e.t - tLleva; tLleva = e.t; return lleva_[k] || 0; }
  // Dentro del barco, dónde está lo que pide el objetivo si en 20 s no se ha dado con ello; y el estante, nada más entrar cargado, hasta que ya se sabe
  const META = { abretapa: ['tapa', 'palanca'], estante: ['estante', 'estante'], mejora: ['banco', 'banco'], zarpar: ['timon', 'timón'] };
  // Si está en otra sala, la señal lleva de puerta en puerta: la siguiente que hay que cruzar, y no la cosa a través de la pared
  let camino = { t: -9, c: '' }; function porDondeSeVa(d, t) {
    const c = `${d.id}${yo.lugar}`; if (camino.c !== c || t - camino.t > 0.35) { const m = mapas[yo.lugar], pu = P.e.puertas[yo.lugar]; let q = null; try { const f = reglas.sitioLibre(m, pu, d.x, d.z, 0.28, 2), r = f && reglas.ruta(mapas, yo.lugar, pu, yo, f, { cerradas: 1 }); let antes = yo; for (const p of r?.puntos || []) { q = m.puertas.find((o) => { const X = o.eje === 'x', u = X ? 'x' : 'z', v = X ? 'z' : 'x', a = antes[u] - o[u], b = p[u] - o[u]; if (a * b > 0 || a === b) return false; const w = antes[v] + (p[v] - antes[v]) * (a / (a - b)); return Math.abs(w - o[v]) < 0.8; }); if (q) break; antes = p; } } catch (err) { console.warn('[cliente] camino', err); }
      camino = { t, c, q: q && { x: q.x, y: 1.3, z: q.z, id: q.id, nombre: `${d.nombre}: por esta puerta` } }; }
    return camino.q ? (camino.q.id === apunta?.id && P.e.puertas[yo.lugar]?.[camino.q.id]?.abierta === false ? null : camino.q) : { ...d, lejos: true };
  }
  function meta(e, j, t) {
    if (e.modo === 'aprender') { const d = P.e.objetivo?.donde; return d && d.lugar === yo.lugar && d.id !== apunta?.id ? porDondeSeVa(d, t) : null; }
    if (e.carmela) { if (yo.lugar !== 'sub' || e.valor < 300 || e.carmela.motor || e.jugadores.some((q) => !q.fuera && q.lugar !== 'sub' && q.estado !== 'perdido')) return null; const c = mapas.sub.cosas.find((q) => q.tipo === (e.sub.tapa ? 'timon' : 'tapa')); return c.id === apunta?.id ? null : porDondeSeVa({ id: c.id, x: c.x, y: c.y, z: c.z, nombre: e.sub.tapa ? 'timón' : 'cierra la tapa' }, t); }
    if (j.lleva) llevaba = j.lleva; if (yo.lugar !== 'sub' || e.fase !== 'parada') return null; const o = j.lleva && e.objetos.find((q) => q.id === j.lleva), va = o && (o.valor > 0 || ['bateria', 'cinta', 'botella', 'cofre'].includes(o.tipo));
    if (o?.valor > 0 && e.noche) ayudas.di('valor', 'Déjalo en el estante: baja la deuda', t); const m = va ? (sabe('estante') < 3 ? META.estante : null) : (lleva_[`${e.objetivo?.id}${e.objetivo?.hecho}`] || 0) > BUSCA ? META[e.objetivo?.id] : null;
    const c = m && m[0] !== apunta?.id && cosaSub(m[0]) && mapas.sub.cosas.find((q) => q.id === m[0]); return c ? { x: c.x, y: c.y, z: c.z, nombre: m[1] } : null;
  }
  function textoAhora(e, dt) {
    const s = reglas.textoObjetivo ? reglas.textoObjetivo(e) : '', o = e.objetivo || {}, tarda = tardanza(e);
    if (e.carmela) return [!bajado && e.valor < 300 ? reglas.textoObjetivo({ ...e, objetivo: { id: 'baja' } }) : s, false];
    if (o.id === 'baliza' && e.modo !== 'aprender') { solo_ = e.jugadores.some((x) => !x.fuera && cosaSub(x.usando) === 'timon') ? 0 : solo_ + dt; return [solo_ > 4 ? 'Seguid la baliza: alguien al timón' : s, false]; }
    solo_ = 0; const k = `${e.fase}${e.parada}${o.id}${o.hecho}`; if (k !== claveObj) { claveObj = k; vezObj = 0; } const lleva = e.fase === 'parada' ? tarda - ATASCO : -1; if (lleva < 0) return [s, false];
    const vez = 1 + Math.floor(lleva / 30), otra = vez !== vezObj; vezObj = vez; const d = donde(e, mapas); return [d.startsWith('Está') ? `${s.replace(/ \(.*/, '')}: e${d.slice(1)}` : d || s, otra && !!d];
  }
  const cosaSub = (id) => id && mapas.sub.cosas.find((c) => c.id === id)?.tipo;
  function ambiente(e, j, t, dt) {
    corte = Math.max(0, corte - dt * 1.6); golpe *= Math.exp(-dt * 3); eco_ *= Math.exp(-dt * 1.7); const est = j.estado; lienzo.style.filter = est === 'perdido' ? `grayscale(1) brightness(${(1.1 + eco_ * 6).toFixed(2)}) contrast(1.08)` : '';
    hud.velo(est === 'cogido' ? 0.45 : est === 'capullo' ? 0.6 : est === 'perdido' && e.fase !== 'parada' ? 0.8 : Math.max(corte, yo.jadea ? 0.35 : 0, j.aire < 20 ? 0.5 * (1 - j.aire / 20) : 0), est === 'cogido' || est === 'capullo' || (est === 'perdido' && e.fase !== 'parada') ? 'capullo' : corte > 0.02 ? 'corte' : 'jadeo');
    const queda = Math.max(0, Math.ceil(j.hasta - e.t)); hud.estado(est === 'capullo' ? (e.jugadores.length > 1 ? (e.carmela ? `Te ha envuelto. Si no vienen en ${queda}, te quedas aquí` : j.hasta ? `Aguanta. ${queda}` : 'Aguanta') : '') : est === 'perdido' ? (e.fase !== 'parada' ? e.t - (e.r?.perd?.[P.yoI] ?? e.t) < 30 ? 'Estás fuera, en el agua. Nadas hacia el barco' : 'Estás fuera, en el agua. Llama a la tapa' : e.carmela ? '' : 'Oyes lo que él oye') : P.sinAnf ? `A ${P.sala?.jugadores.find((x) => x.id === P.sala.anfitrion)?.nombre || 'quien lleva la partida'} se le ha ido la conexión. Un momento…` : tAire[1] && t - tAire[1] < 5 ? 'Te ahogas. Al barco, ya' : tAire[0] && t - tAire[0] < 5 && !tAire[1] ? 'Poco aire. Vuelve al barco' : '');
    const s = mapas[yo.lugar]?.salas.find((r) => yo.x >= r.x0 && yo.x <= r.x1 && yo.z >= r.z0 && yo.z <= r.z1); hud.aire(yo.lugar !== 'sub' && ['vivo', 'escondido'].includes(est) && ((s && !s.aire) || j.aire < 99) ? j.aire : null, sabe('aire') < 4 || j.aire < 35);
    if (j.lugar !== 'sub' && antesAire === 'sub') aprende('aire'); antesAire = j.lugar; if (est !== 'vivo' || j.aire > 45 || yo.lugar === 'sub') tAire = [0, 0]; else for (const [k, v] of [[0, 35], [1, 15]]) if (j.aire <= v && !tAire[k]) { tAire[k] = t; vibra(0.3, 120); }
    const [o, otra] = est === 'perdido' || e.fase === 'caida' ? ['', false] : textoAhora(e, dt); hud.objetivo(o, t, o !== ultObj || otra); ultObj = o; hud.subtitulo('', t); hud.micro(ajustes.callado && estadoMicro() === 'si'); hud.punto(!yo.puesto && !['perdido', 'cogido'].includes(est));
  }
  // el pecio que viene se va cargando durante la bajada, para que al salir del pozo no haya tirón
  // si no baja, se dice y se reintenta; y mientras no esté, el pozo no deja salir (se entraría en un sitio a medio poner)
  let pedido = '', pecio = '', sinPecio = 0; function precargar(e) {
    const que = e.fase === 'parada' || (['bajada', 'subida'].includes(e.fase) && e.sub.avance > 0.35) ? N.pecioQueViene(e) : null; if (!que || que === pedido || performance.now() < sinPecio) return; pedido = que; pecio = '';
    Promise.resolve(vista.precargar?.(que)).then(() => { if (pedido === que) pecio = que; }, (err) => { console.warn('[cliente] pecio', que, err); if (pedido === que) { pedido = ''; sinPecio = performance.now() + 3000; if (P?.e?.fase === 'parada') hud.subtitulo('El exterior no carga. Reintentando…', performance.now() / 1000); } });
  }
  // cine suelta lo suyo al acabar cada cinemática: las de zarpar, subir y llegar arriba se le vuelven a pedir con tiempo (las llegadas a los pecios las pide él)
  // la salida, desde que está entregado lo obligatorio: si se espera a que estén todos a bordo no da tiempo y se zarpa en negro
  let pedidoCine = '', entregado = null; let tope = null; import('../reglas/paradas.js').then((m) => { entregado = m.entregado; botinDe = m.botinDe; }).catch(() => {}); import('../reglas/mejoras.js').then((m) => { tope = m.BOTIN_DOBLE; banco.tope?.(tope); }).catch(() => {}); function precargarCine(e, j) {
    let id = e.fase === 'subida' && (!N.esNoche(e) || N.finalUltimo(e)) ? (e.sub.avance > 0.8 ? 'arriba' : '') : e.fase === 'parada' && (e.carmela ? e.sub.tapa || e.valor >= 300 : entregado?.(e) || reglas.puedeZarpar?.(e)) ? (e.parada === 'gemelo' ? 'subida' : 'zarpa') : '', apuro = !id && N.esNoche(e) ? (e.sub.casco < 35 && e.fase !== 'parada' ? 'casco' : e.jugadores.length > 1 && e.jugadores.filter((x) => !x.fuera && x.estado !== 'capullo' && x.estado !== 'perdido').length < 2 ? 'cogidos' : '') : ''; if (apuro) id = N.finalUltimo(e) ? 'vacio' : apuro;   // a punto de caer: que su cine no llegue tarde
    const clave = id && id + (e.parada || '');
    if (clave === pedidoCine) return; pedidoCine = clave; if (id && listo.cine) Promise.resolve(cine.precargar?.(id, e.parada)).catch((err) => console.warn('[cliente] cine', id, err));
  }
  // Os ha devuelto: el cine de cómo habéis caído, una frase sobre negro, y a despertar. Quien lleva la partida despierta a todos cuando todos quieren o a los pocos segundos
  async function caer(e) {
    const c = caida = { como: e.caida?.como || 'cogidos', lista: false, t: 0 }; valorAntes = e.valor || 0; despiertan.clear(); hud.accion(null); if (enCine) { cine.saltar?.(true); enCine = false; }
    entrada.levantar(); await ponCine(c.como); if (caida !== c) return; hud.mostrar(false); negro.poner(N.fraseCaida(c.como, (P?.e?.noche?.vueltas || 1) - 1)); c.t = performance.now(); c.lista = true;
  }
  function despertar(e, ent) {
    if (!caida) { if (e.fase === 'caida') caer(e); return; }
    if (e.fase !== 'caida') { if (!caida.lista) { cine.saltar?.(true); enCine = false; } const j = e.jugadores[P.yoI], perdido = Math.round(valorAntes - (e.valor || 0)); caida = null; despiertan.clear(); if (j) { yo.lugar = ''; } corte = 1.6; negro.quitar(); if (!pausa) hud.mostrar(true); pasoVisto = ''; if (perdido > 0) hud.decir('paso', `Os ha costado ${N.miles(perdido)} de lo sacado`); return; }
    if (!caida.lista) return; const lleva = (performance.now() - caida.t) / 1000; if (!caida.dicho && lleva > 1.2 && !pausa && (ent.usar.toque || ent.golpear || ent.salir)) { caida.dicho = true; P.avisar({ t: 'despertar' }); }
    if (P.anfitrion && lleva > 2.4 && !caida.pedido) { const hay = P.sala.jugadores.map((j, i) => (j.ausente ? -1 : i)).filter((i) => i >= 0); if (lleva > 5.5 || hay.every((i) => despiertan.has(i))) { caida.pedido = true; setTimeout(() => { if (caida) caida.pedido = false; }, 1500); P.hacer({ t: 'seguir' }); } }
  }
  // la línea de cada paso, y quién va y viene
  function contar(e, t, dt) {
    marcha.cuadro(dt, P, !enCine && !pausa);
    if (N.esNoche(e)) { N.relojNoche(e, P.sala?.codigo, dt); const k = `${e.noche.n}`; if (!enCine && !negro.puesto && !e.fin && k !== pasoVisto) { pasoVisto = k; hud.olvida('paso', /^(\d+ de \d|Debéis)/); hud.decir('paso', N.lineasPaso(e, reglas)); } }
    if (!P.solo) hud.decir('gente-va', gente.mirar(e, P.sala, P.yoI)); if (!enCine) hud.correr(t);
  }
  async function fin(e) { finVisto = true; finDe = P?.anfitrion; entrada.activar(false); hud.mostrar(false); if (CINE_FIN.has(e.fin)) await ponCine(e.fin); hud.mostrar(false); if (P?.e === e || P?.e?.fin) { pantalla = 'fin'; pant.fin(P, P.e); sonido?.pantalla?.('fin'); } }

  // ================= fondo de los menús: el puente, a oscuras =================
  const fondoE = reglas.crear({ sem: 5, nombres: ['—'], trajes: [0], modo: 'partida', mapas }), pte = mapas.sub.salas.find((s) => s.id === 'puente') || mapas.sub.salas[0], fondoYo = crearCuerpo({ i: 0, x: pte.x0 + 1.4, z: (pte.z0 + pte.z1) / 2 + 0.9 }); fondoE.sub.prof = 120; fondoE.eco.lugar = null;
  function fondo(t, dt) { fondoE.t = t; fondoYo.camara = { x: fondoYo.x + Math.sin(t * 0.07) * 0.25, y: 1.42 + Math.sin(t * 0.31) * 0.012, z: fondoYo.z + Math.sin(t * 0.05) * 0.2, rot: -0.16 + Math.sin(t * 0.06) * 0.05, mira: -0.02, rol: Math.sin(t * 0.23) * 0.008, fov: 62 }; fondoYo.rot = fondoYo.camara.rot; vista.pintar(fondoE, fondoYo, dt); sonido?.pintar?.(fondoE, fondoYo, dt); }

  // ================= el bucle =================
  let antes = performance.now(), tFondo = 0, fallos = 0, ultLugar = '';
  function cuadro(ahora) {
    if (perdida) return; requestAnimationFrame(cuadro); if (enModoDedos() && ahora - antes < 10.5) return;   /* en un móvil de 120 o 144 imágenes por segundo se pinta la mitad: gasta y calienta menos */ const real = (ahora - antes) / 1000, dt = Math.min(0.1, Math.max(0.001, real)), t = ahora / 1000; antes = ahora; if (!calidad.fija) socorro.cuadro(real, !document.hidden && pantalla !== 'cargando');
    try {
      const cual = pant.cual, ent = entrada.leer(t, dt, { roce: apunta ? 0.7 : 1 }), panel = mando.panelAbierto(), idM = ent.mando ? `${ent.mando.gp.index}|${ent.mando.gp.id}` : ''; if (idM !== menuPanel.de) { menuPanel.de = idM; menuPanel.listo = false; } if (panel) { mando.manejarPanel(ent.mando, navigator.getGamepads ? [...navigator.getGamepads()] : [], ahora) && menuPanel(ent.mando, t); } else { menuPanel.listo = !!idM; if (cual && pant.cual) pant.mando(ent.mando, t); } pant.pintar();
      if ((pantalla === 'juego' || pantalla === 'fin') && P?.e) {
        const e = P.ver(), j = e.jugadores[P.yoI]; e.sub = { ...e.sub };
        for (const s of P.e.sucesos) if (s.n > vistoN) { vistoN = s.n; alSuceso(s, e, t); }
        if (dePie !== entrada.tactil.dePie) { dePie = entrada.tactil.dePie; parar(); }
        if (enCine) { if (ent.golpear || ent.usar.toque || ent.salir) if (P.solo) cine.saltar?.(true); else cine.saltar?.(); ent.ax = ent.az = ent.giro = ent.alza = 0; ent.usar = { abajo: false, toque: false }; ent.salir = false; }
        if (pausa || pantalla === 'fin' || panel) { ent.ax = ent.az = ent.giro = ent.alza = 0; }
        if (pantalla === 'fin' && !P.e.fin) { entrarEnJuego(); return; }   // se vuelve a intentar la última subida
        if (pantalla === 'juego') despertar(P.e, ent); if (pantalla === 'juego' && !P.e.fin && P.e.fase !== 'caida') jugar(e, ent, t, dt);
        e.jugadores = e.jugadores.slice(); if (j && j.estado !== 'perdido') e.jugadores[P.yoI] = { ...j, x: yo.x, z: yo.z, rot: yo.rot, mira: yo.mira, postura: yo.postura, anda: yo.andando, linterna: yo.linterna, voz: yo.voz ?? j.voz };
        if (j) { ambiente(e, j, t, dt); entrada.tactil.pintar({ cine: enCine || negro.puesto, est: j.estado, puesto: yo.puesto?.tipo || null, q: hud.que(), lleva: j.lleva, linterna: yo.linterna, agachado: entrada.agachado(), micro: estadoMicro() === 'si', callado: ajustes.callado }); if (pantalla === 'juego') contar(P.e, t, dt); } precargar(P.e); precargarCine(P.e, P.e.jugadores[P.yoI]); banco.pintar(e, yo, dt); cine.pintar?.(dt); registro.mirar(e); vista.pintar(e, yo, dt); sonido?.pintar?.(e, yo, dt); if (P.e.fin && !finVisto) fin(P.e); calidad.medir(dt, !enCine && document.hasFocus());
        window.__juego = estado; estado.e = e;
      } else if (vista) { if (pantalla === 'sala' && P?.sala) { medida.pedir(listo.resto && listo.cine !== undefined, real); medida.cuadro(real); listosSala.latir(P, t); } tFondo += dt; if (tFondo > 0.03 || medida.midiendo()) { fondo(t, tFondo); tFondo = 0; } }
      fallos = 0;
    } catch (err) { if (fallos++ < 3) console.error('[cliente] cuadro', err); }
  }
  const menuPanel = (m, t) => { if (!menuPanel.listo) { menuPanel.listo = !m.gp.buttons.some((b) => b.pressed); return; }   // el toque que enciende un mando no cuenta; el que abre el panel no llega aquí, porque los toques valen un solo cuadro
    const l = mando.enfocables(document.getElementById('panel-mando')), el = l.includes(document.activeElement) ? document.activeElement : l[0]; const x = m.l.b.cruzDerecha ? 1 : m.l.b.cruzIzquierda ? -1 : 0, y = m.l.b.cruzAbajo ? 1 : m.l.b.cruzArriba ? -1 : 0, c = `${x},${y}`; if ((x || y) && (menuPanel.c !== c || m.nuevos.some((k) => k.startsWith('cruz')) || t - menuPanel.t > 0.35)) { menuPanel.c = c; menuPanel.t = t; mando.modo(true); mando.enfocar(mando.vecino(el, l, x, y) || el); } else if (!x && !y) menuPanel.c = ''; if (m.nuevos.includes('abajo') || m.nuevos.includes('R2')) el?.click(); else if (m.nuevos.includes('start') || m.nuevos.includes('derecha')) mando.cerrarPanel(); };
  const estado = { yo, get P() { return P; }, vista, sonido, cine, mapas, reglas, entrada, asiento, manejo, calidad, mando, pant, get pantalla() { return pantalla; }, get enCine() { return !!enCine; }, get apunta() { return apunta; }, quedaPor, ajustes, hud, ac, noche: N, previa: { get medida() { return medida; }, listos: listosSala } }; window.__juego = estado; window.__mando = mando;
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !mando.panelAbierto() && pant.cual) { ev.preventDefault(); pant.atras(); } });
  addEventListener('beforeunload', (ev) => { if (pantalla === 'juego' && !perdida && !navigator.webdriver) ev.preventDefault(); });
  raiz.addEventListener('click', (ev) => { if (['crear', 'entrar', 'aprender', 'empezar', 'carmela', 'seguir', 'otra', 'ver-dedos', 'seguir-noche', 'reintentar-noche', 'corta', 'listo'].includes(ev.target.closest?.('button')?.id)) pantallaEntera(); }, true);
  addEventListener('pointerdown', () => contexto?.state === 'suspended' && contexto.resume());
  requestAnimationFrame(cuadro);
  // recargar a mitad: quien creó la sala la retoma; quien entró, vuelve a su sitio
  let vuelve = false; try { vuelve = sessionStorage.getItem('submarino2-vuelve') === '1'; sessionStorage.removeItem('submarino2-vuelve'); } catch {} if (vuelve) { P = nueva(); if (P.retomarSolo()) return; P = null; }
  if (SOLO) { P = nueva(); P.empezar(['aprender', 'noche', 'carmela'].includes(SOLO) ? SOLO : 'partida', true); for (const k of ['keydown', 'pointerdown']) addEventListener(k, () => { if (!contexto) arrancaSonido(); }, { once: true, capture: true }); return; }   // sin sala no hay clic que encienda el sonido: lo enciende la primera tecla
  const cod = limpiarCodigo(q.get('sala')); pantalla = 'inicio'; sonido?.pantalla?.('inicio');
  if (cod.length === 4) { P = nueva(); if (P.retomar(cod)) { arrancaSonido(); return; } P = null; let dentro = false; try { dentro = sessionStorage.getItem('submarino2-dentro') === cod; } catch {} if (dentro) { ac.entrar(cod); return; } }
  const sin = quedaPor().map((f) => ({ 'sonido/index.js': 'sin sonido', 'cine/index.js': 'sin cinemáticas' })[f]).filter(Boolean).join(' y '); pant.inicio({ codigo: cod.length === 4 ? cod : '', aviso: sin && `Algo no ha cargado: vas ${sin}. Recarga la página para reintentarlo.` });
}
