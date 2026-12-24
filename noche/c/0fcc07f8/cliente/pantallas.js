// Inicio, sala, pausa y fin. Texto sobre negro, a un lado; detrás, el barco de verdad. Todo se maneja con ratón, teclado o mando.
import * as mando from './mando.js';
import { enModoDedos } from './tactil.js';
import { ajustes, ajustar } from './ajustes.js';
import { estadoMicro, pedirMicro, callar, vozAhora } from './micro.js';
import { limpiarCodigo, limpiarNombre } from './partida.js';
import { nodosPrevia, voces, TEXTO_VOZ } from './previa.js';
import { nodosTeclas } from './ayudas.js';
import { esNoche, resumen, nodosLista, cuenta, lista, OTRA_VERSION } from './noche.js';

// etiqueta con hijos, sin pasar nunca texto de fuera por HTML
export function h(tag, at = {}, ...hijos) { const [t, ...cl] = tag.split('.'), n = document.createElement(t || 'div'); if (cl.length) n.className = cl.join(' '); for (const [k, v] of Object.entries(at || {})) { if (v == null || v === false) continue; if (k.startsWith('al')) n.addEventListener(k.slice(2).toLowerCase(), v); else if (k === 'value') n.value = v; else n.setAttribute(k, v === true ? '' : v); } n.append(...hijos.flat().filter((x) => x != null && x !== false)); return n; }
export const TRAJES = ['Óxido', 'Latón', 'Verdín', 'Hueso', 'Añil', 'Berenjena'], TINTE = ['#9a3f25', '#b98a2f', '#4f9484', '#cfc6ac', '#46618f', '#74486c'], CABEN = 6;
const MEJORA = { foco: 'el foco', cerrojos: 'los cerrojos', arpon: 'el arpón', sordina: 'la sordina', radio: 'la radio', tanque: 'el tanque', botiquin: 'el botiquín', campana: 'la campana' };
import { nodosFin as finCarmela } from './carmela.js';
const FIN = { arriba: ['Arriba', 'Amanece. Nadie habla.'], cogidos: ['Os tiene', 'Abajo todavía se oyen vuestras voces.'], casco: ['Aplastados', 'El casco no ha aguantado.'], agua: ['Ahogados', 'El barco se ha llenado de agua.'] };

export function crearPantallas(raiz, ac) {
  let bajado = 0, cual = '', vuelve = null, vivo = null; const pon = (nombre, ...n) => { cual = nombre; raiz.dataset.p = nombre; raiz.replaceChildren(...n); vivo = null; if (mando.enModoMando()) mando.enfocar(mando.enfocables(raiz)[0]); };
  const op = (id, texto, f, at = {}) => h('button.op', { id, type: 'button', alClick: f, ...at }, texto);
  const desliza = (texto, k, max = 1, alCambiar) => { const i = h('input', { type: 'range', min: 0, max, step: 0.05, value: ajustes[k], 'aria-label': texto, alInput: () => { ajustar(k, Number(i.value)); alCambiar?.(); } }); return h('label.raya', {}, h('span', {}, texto), i); };
  const marca = (texto, k) => { const b = h('button.op.menor', { type: 'button', alClick: () => { ajustar(k, !ajustes[k]); pinta(); } }), pinta = () => { b.textContent = `${texto}: ${ajustes[k] ? 'sí' : 'no'}`; }; pinta(); return b; };
  const estadoMic = () => ({ 'sin pedir': 'Abrir el micro', pidiendo: 'Esperando permiso…', si: ajustes.callado ? 'Micro cerrado' : 'Micro abierto', no: 'Micro sin permiso', 'no hay': 'No hay micro' }[estadoMicro()] || 'Micro');
  function micro() { const b = h('button.op.menor', { id: 'micro', type: 'button', alClick: async () => { if (estadoMicro() === 'si') callar(); else { const p = pedirMicro(ac.contexto?.()); b.textContent = estadoMic(); await p; ac.alMicro(); } b.textContent = estadoMic(); } }, estadoMic()), n = h('i.nivel'); return { nodo: h('.fila', {}, b, n), pinta() { n.style.transform = `scaleX(${vozAhora().toFixed(2)})`; const t = estadoMic(); if (b.textContent !== t) b.textContent = t; } }; }
  const teclado = (destino) => { const d = h('.letras'); d.innerHTML = mando.tecladoHTML(); mando.enganchaTeclado(raiz); setTimeout(() => mando.enganchaTeclado(raiz)); destino.append(d); };

  // una línea con cómo va este equipo, para mandársela a quien ha hecho el juego. Si no deja copiar, se enseña ya seleccionada
  function resultado() {
    const b = op('copiar-resultado', 'Copiar resultado', async () => { const t = ac.resultado(); raiz.querySelector('#resultado')?.remove(); try { await navigator.clipboard.writeText(t); b.textContent = 'Copiado'; } catch { const n = h('p', { id: 'resultado', tabindex: '-1' }, t); b.parentNode.after(n); const r = document.createRange(); r.selectNodeContents(n); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = 'Cópialo de aquí'; n.scrollIntoView({ block: 'nearest' }); } setTimeout(() => { b.textContent = 'Copiar resultado'; }, 3000); }, { class: 'op menor' }); return b;
  }

  const P = {
    get cual() { return cual; },
    inicio({ codigo = '', aviso = '' } = {}) {
      const nombre = h('input', { id: 'nombre', maxlength: 14, placeholder: 'tu nombre', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Tu nombre', value: ajustes.nombre }), cod = h('input', { id: 'codigo', maxlength: 4, placeholder: 'código', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Código de la sala', value: codigo });
      const guarda = () => ajustar('nombre', limpiarNombre(nombre.value)), entra = () => { const c = limpiarCodigo(cod.value); if (c.length !== 4) { cod.focus(); aviso_.textContent = 'El código son cuatro letras.'; return; } guarda(); ac.entrar(c); };
      cod.addEventListener('input', () => { cod.value = limpiarCodigo(cod.value); }); cod.addEventListener('keydown', (ev) => ev.key === 'Enter' && entra()); nombre.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') codigo ? entra() : (guarda(), ac.crear()); }); const aviso_ = h('p.aviso', { role: 'status' }, aviso);
      const crear = op('crear', 'Crear sala', () => { guarda(); ac.crear(); }), entrar = codigo ? null : h('.fila', {}, op('entrar', 'Entrar', entra), cod), g = !codigo && ac.guardada?.(), seguir = g && op('seguir-noche', `Seguir la noche${g?.dice ? ` (${g.dice})` : ''}`, () => { guarda(); ac.seguirNoche(); }), caja = h('section.lado', {}, h('h1', {}, 'Submarino'), h('.campo', {}, nombre), h('nav', {}, ...(codigo ? [op('entrar', 'Entrar', entra), op('otra-sala', 'Ir a otra sala', () => { guarda(); P.inicio(); }, { class: 'op menor' })] : [seguir, crear, entrar].filter(Boolean)), !codigo && op('aprender', 'Aprender solo', () => { guarda(); ac.aprender(); }) || ''), aviso_, h('.pie', {}, op('ajustes', 'Ajustes', () => P.ajustes(() => P.inicio({ codigo: cod.value })), { class: 'op menor' }), op('abrir-mando', 'Mando', () => mando.abrirPanel(), { class: 'op menor' })));
      pon('inicio', caja); teclado(caja); if (!mando.enModoMando() && !enModoDedos() && !ajustes.nombre) nombre.focus();
    },
    entrando(codigo, nadie) { pon('entrando', h('section.lado', {}, h('p.codigo', {}, codigo), h('p.suave', { id: 'buscando' }, nadie ? 'Nadie contesta con ese código.' : 'Buscando la sala…'), h('nav', {}, op('volver', 'Volver', ac.salir)))); },
    sala(p) {
      const s = p.sala, fija = new URLSearchParams(location.search).get('calidad'), enlace = `${location.origin}${location.pathname}?sala=${s.codigo}${/^[0-3]$/.test(fija || '') ? `&calidad=${fija}` : ''}`; if (cual !== 'sala') { const m = nodosPrevia(h, op, { contexto: () => ac.contexto(), alMicro: ac.alMicro, medida: ac.medida });
        const copia = op('enlace', 'Copiar el enlace', async () => { try { await navigator.clipboard.writeText(enlace); copia.textContent = 'Enlace copiado'; } catch { copia.textContent = enlace; } setTimeout(() => { copia.textContent = 'Copiar el enlace'; }, 2500); }, { class: 'op menor' });
        const g = { micro: m, sala: p }; pon('sala', h('section.lado.sala', {}, h('.quien', {}, h('p.codigo', { id: 'codigo-sala' }, s.codigo), copia, h('ol.gente', { id: 'gente' }), h('p.suave', { id: 'no-oye', role: 'status' }), h('.fila', { id: 'traje' })), m.nodo, h('p.suave.voz', {}, 'Las voces van de navegador a navegador y no se guardan. Se usan dentro de la partida: el Eco las aprende y las repite. Al cerrar, se borran.'), h('p.aviso', { id: 'aviso-sala', role: 'status' }), h('nav', { id: 'manda' }), h('.pie', {}, op('ajustes', 'Ajustes', () => P.ajustes(() => { cual = ''; P.sala(p); }), { class: 'op menor' }), op('abrir-mando', 'Mando', () => mando.abrirPanel(), { class: 'op menor' }), resultado(), op('salir', 'Salir', ac.salir, { class: 'op menor' })))); vivo = g; }
      const oye = voces(p), mudos = s.jugadores.filter((j) => oye.get(j.id) === 'no').map((j) => j.nombre), noOye = raiz.querySelector('#no-oye'); noOye.textContent = mudos.length && s.jugadores.filter((j) => !j.ausente).length === 2 ? `${mudos[0]} y tú no os vais a oír por el juego. Antes de bajar, llamaos por teléfono o por otro sitio.` : mudos.length ? `Con ${lista(mudos)} no os oís: la voz no llega entre vosotros, el juego sí.` : ''; noOye.hidden = !mudos.length;
      const li = s.jugadores.map((j, i) => h('li', { class: j.ausente ? 'ausente' : '', style: `--c:${TINTE[j.traje]}` }, h('b', {}, j.nombre), h('span', {}, j.ausente ? 'se ha ido' : i === p.yoI ? (p.anfitrion || !ac.listos.mio ? 'tú' : 'tú, listo') : [TEXTO_VOZ[oye.get(j.id)] || '', ac.listos.de(j.id) ? 'listo' : ''].filter(Boolean).join(' · '), !j.ausente && i !== p.yoI && !ac.listos.de(j.id) && j.id !== s.anfitrion ? h('i.falta', {}, ' · aún no está listo') : ''))), libres = CABEN - s.jugadores.length; if (libres > 0) li.push(h('li.vacio', {}, h('span', {}, libres === 1 ? 'cabe uno más' : `caben ${libres} más`))); raiz.querySelector('#gente').replaceChildren(...li);
      const yo = s.jugadores[p.yoI], tr = raiz.querySelector('#traje'); if (yo && tr.dataset.t !== String(yo.traje)) { tr.dataset.t = yo.traje; const foco = document.activeElement?.dataset?.d, paso = (d) => { let t = yo.traje; const uso = s.jugadores.filter((j) => j !== yo).map((j) => j.traje); do t = (t + d + TRAJES.length) % TRAJES.length; while (uso.includes(t)); ajustar('traje', t); ac.traje(t); }; const b = (d, t, n) => h('button.op.menor', { type: 'button', 'data-d': d, 'aria-label': n, alClick: () => paso(d) }, t); tr.replaceChildren(b(-1, '‹', 'Traje anterior'), h('span.traje', { style: `--c:${TINTE[yo.traje]}` }, `Traje ${TRAJES[yo.traje]}`), b(1, '›', 'Traje siguiente')); if (foco) tr.querySelector(`[data-d="${foco}"]`)?.focus(); }
      const jefe = p.nombreAnfitrion?.() || 'quien creó la sala', mandaN = raiz.querySelector('#manda'), k = `${p.anfitrion}${s.fase}${ac.listos.mio}${jefe}`; if (mandaN.dataset.k !== k) { mandaN.dataset.k = k; mandaN.replaceChildren(...(p.anfitrion ? [op('carmela', 'El Carmela', () => ac.empezar('carmela')), op('empezar', 'La noche entera', () => ac.empezar(), { class: 'op menor' }), op('corta', 'Partida corta', () => ac.empezar('partida'), { class: 'op menor' })] : [op('listo', ac.listos.mio ? 'Espera, aún no' : 'Estoy listo', () => { ac.listos.poner(!ac.listos.mio); P.sala(p); }), h('p.suave', {}, `Baja cuando quiera ${jefe}.`)])); if (mando.enModoMando()) mando.enfocar(mandaN.firstChild); }
      raiz.querySelector('#aviso-sala').textContent = p.avisoVersion ? OTRA_VERSION : p.sinAnf ? `Sin noticias de ${jefe}…` : ac.red() === 0 ? 'Conectando…' : '';
    },
    ajustes(atras) { const vuelve_ = () => atras(); pon('ajustes', h('section.lado', {}, h('h2', {}, 'Ajustes'), h('.lista', {}, desliza('Volumen', 'volumen'), desliza('Voces', 'voces', 1.5), desliza('Sensibilidad', 'sensibilidad', 2.5)), h('.lista', {}, marca('Mirar invertido', 'invertir'), marca('Subtítulos de sonidos', 'subtitulos'), marca('Cámara tranquila', 'calma')), h('nav', {}, op('volver', 'Volver', vuelve_)))); vuelve = vuelve_; },
    // los pasos de la lección: seguir, empezar de cero o entrar a uno
    pasos(lista_, k, L) { vuelve = () => P.inicio(); pon('pasos', h('section.lado', {}, h('h2', {}, 'Aprender solo'), h('nav', {}, op('seguir-leccion', `Seguir por la ${k + 1}. ${L[k].nombre}`, () => ac.aprender(k)), op('leccion-cero', 'Desde el principio', () => ac.aprender(0)), op('volver', 'Volver', () => P.inicio(), { class: 'op menor' }))), h('section.hoja', {}, lista_)); },
    pausa({ solo, anfitrion, noche = null, otros = !solo, pasos = null }) { const m = micro(); vuelve = ac.seguir; pon('pausa', h('section.lado', {}, h('h2', {}, solo ? 'Pausa' : 'El barco no espera'), noche && nodosLista(h, noche), h('nav', {}, op('seguir', 'Seguir', ac.seguir), op('ajustes', 'Ajustes', () => P.ajustes(() => P.pausa({ solo, anfitrion, noche, otros, pasos }))), enModoDedos() ? op('ver-dedos', 'Ver los controles', ac.verDedos) : op('abrir-mando', 'Mando', () => mando.abrirPanel())), m.nodo, h('.pie', {}, op('salir', otros ? 'Salir (los demás siguen)' : 'Salir', ac.salir, { class: 'op menor' }), resultado())), pasos ? h('section.hoja', {}, h('p.suave', {}, 'Elige un paso para ir directo'), pasos()) : enModoDedos() ? '' : nodosTeclas(h)); vivo = { micro: m }; },
    fin(p, e) {
      if (esNoche(e)) {
        const c = cuenta(e, ac.reglas), solo = p.solo || p.sala?.jugadores.length < 2, espera = `Espera a ${p.nombreAnfitrion?.() || 'quien creó la sala'}.`;
        pon('fin', h('section.lado.cuenta', {}, h('.arriba', {}, h('h1', { id: 'fin' }, c.titulo), h('p.suave', {}, c.frase)), h('ol.apodos', {}, ...c.gente.map((g) => h('li', { style: `--c:${TINTE[g.traje] || TINTE[0]}` }, h('b', {}, g.nombre), g.apodo && h('span', {}, g.apodo), g.dato && h('small', {}, g.dato)))), h('dl', {}, ...c.datos.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])),
          h('nav', {}, ...(p.anfitrion || solo ? [c.vacio && op('reintentar-noche', 'Intentarlo desde −400', ac.reintentar), op('otra', 'Otra noche', ac.otra)].filter(Boolean) : [h('p.suave', {}, espera)]), op('salir', 'Salir', ac.salir, { class: 'op menor' })))); return;
      }
      if (e.carmela) return pon('fin', finCarmela(p, e, op, ac));
      const [t, s] = FIN[e.fin] || [e.fin, ''], min = Math.floor(e.t / 60), seg = String(Math.floor(e.t % 60)).padStart(2, '0'), aprender = p.sala?.modo === 'aprender';
      const datos = [['Valor sacado', Math.round(e.valor || 0)], ['Tiempo abajo', `${min}:${seg}`], ['Lo más hondo', `${Math.round(Math.max(e.cuenta?.prof || 0, e.sub.prof, { 1: 180, 2: 400, 3: 780 }[e.tramo] || 0))} m`], ...(e.mejoras?.length ? [['En el barco', e.mejoras.map((m) => MEJORA[m] || m).join(', ')]] : [])];
      pon('fin', h('section.lado', {}, h('h1', { id: 'fin' }, aprender && e.fin === 'arriba' ? 'Ya sabes' : t), h('p.suave', {}, s), h('dl', {}, ...datos.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])), h('nav', {}, p.anfitrion ? op('otra', 'Otra vez', ac.otra) : h('p.suave', {}, `Espera a ${p.nombreAnfitrion?.() || 'quien creó la sala'}.`), op('salir', 'Salir', ac.salir))));
    },
    // falta una parte sin la que no se juega. «NO CARGA» lo buscan las pruebas para darse por falladas
    noCarga(err) {
      console.error('[cliente] NO CARGA', err); const grafica = /webgl|context/i.test(err?.message || '');
      pon('nocarga', h('section.lado', {}, h('h2', {}, 'No se puede jugar'), h('p.suave', {}, grafica ? 'El navegador no deja usar la gráfica. ' + ac.sinGrafica + ' Si ya lo está, cierra otras pestañas.' : 'Falta una parte del juego: no ha cargado. Puede ser la conexión, o que esta copia esté incompleta.'), h('nav', {}, op('reintentar', 'Reintentar', () => location.reload())), h('p.aviso', { id: 'que-falta' }, String(err?.message || err).slice(0, 200))));
    },
    sinImagen(otra) { pon('sinimagen', h('section.lado', {}, h('h2', {}, 'Sin imagen'), h('p.suave', {}, 'La gráfica no responde. Cierra otras pestañas o programas y vuelve a entrar: tu sitio se guarda dos minutos.'), h('nav', {}, op('otra-imagen', 'Volver a entrar', otra)))); },
    // t: un texto, o lo bajado de 0 a 1. Nunca dice 100 %: al acabar de bajar queda preparar la imagen, que es lo que más tarda y ocupa el hilo entero.
    // Por eso lo que se mueve y el aviso de «tarda demasiado» son animaciones de CSS (transform y opacity), que siguen con el hilo ocupado.
    // que: 'baja' | 'prepara' | 'listo', si la vista lo dice; entonces la cifra vale también al preparar
    cargando(t, que) {
      if (cual !== 'cargando') {
        const tope = Number(new URLSearchParams(location.search).get('tope')) || 90, boton = op('reintentar', 'Reintentar', () => location.reload()), tarda = h('.tarda', {}, h('p.aviso', {}, 'Está tardando demasiado. Puedes esperar un poco más o reintentarlo.'), boton); boton.disabled = true; tarda.style.animationDelay = `${tope}s`; bajado = 0;
        pon('cargando', h('section.lado', {}, h('p', { id: 'cargando' }), h('.sonda', { 'aria-hidden': 'true' }, h('i')), h('p.suave', {}, 'La primera vez tarda más.'), tarda)); setTimeout(() => { if (!boton.isConnected) return; boton.disabled = false; if (mando.enModoMando()) mando.enfocar(boton); }, tope * 1000);
      }
      if (typeof t === 'number') { bajado = Math.max(bajado, t || 0); const n = `, ${Math.min(99, Math.floor(bajado * 100))} %`, prepara = que ? que !== 'baja' : bajado >= 0.995; t = prepara ? 'Preparando la imagen' + (que ? n : '') : 'Descargando el barco' + n; }
      raiz.querySelector('#cargando').textContent = t;
    },
    fuera() { cual = ''; vivo = null; raiz.dataset.p = ''; raiz.replaceChildren(); },
    pintar() { if (!vivo) return; vivo.micro.pinta(); const t = performance.now(); if (vivo.sala && cual === 'sala' && vivo.sala.sala?.fase === 'sala' && t - (vivo.t || 0) > 700) { vivo.t = t; P.sala(vivo.sala); } },
    atras() { if (cual === 'ajustes' || cual === 'pausa' || cual === 'pasos') { vuelve?.(); return true; } return false; },
    // moverse con el mando: cruceta o joystick izquierdo; abajo (o R2) elige; derecha, atrás
    mando(m, t) {
      if (!m || !cual) return; const l = m.l, s = P; if (m.tocado && m.nuevos.length) mando.modo(true); const lista = mando.enfocables(raiz), el = lista.includes(document.activeElement) ? document.activeElement : null;
      let x = l.b.cruzDerecha ? 1 : l.b.cruzIzquierda ? -1 : 0, y = l.b.cruzAbajo ? 1 : l.b.cruzArriba ? -1 : 0; if (!x && !y) { if (Math.abs(l.lx) > 0.6) x = Math.sign(l.lx); else if (Math.abs(l.ly) > 0.6) y = Math.sign(l.ly); }
      if (x || y) { mando.modo(true); const c = `${x},${y}`; if (s.dir !== c || m.nuevos.some((k) => k.startsWith('cruz')) || t - s.dirT > (s.rep ? 0.13 : 0.4)) { s.rep = s.dir === c; s.dir = c; s.dirT = t; if (!el) mando.enfocar(lista[0]); else if (x && el.type === 'range') { x > 0 ? el.stepUp(2) : el.stepDown(2); el.dispatchEvent(new Event('input')); } else mando.enfocar(mando.vecino(el, lista, x, y) || el); } } else { s.dir = ''; s.rep = false; }
      if (m.nuevos.some((k) => k === 'abajo' || k === 'R2')) { if (el) el.click(); else mando.enfocar(lista[0]); } else if (m.nuevos.includes('derecha')) P.atras(); else if (m.nuevos.includes('start') && cual === 'pausa') ac.seguir();
    },
  };
  return P;
}
