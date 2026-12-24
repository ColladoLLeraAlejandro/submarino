// La noche: lo que se cuenta de ella en pantalla (por qué paso vais, qué debéis, quién va y viene), el despertar tras una caída y la cuenta del final.
// Lee e.noche y lo que den las reglas (resumenNoche, premios); si aún no lo dan, lo saca del estado. Lo usan juego.js, pantallas.js y hud.js.
const SITIO = { carmela: ['El Carmela', 180], cota400: ['Cota 400', 400], perla: ['La Perla', 560], grieta: ['La Grieta', 670], gemelo: ['El gemelo', 780], vuelta: ['Cota 400, otra vez', 400], subida: ['La subida', 0] };
export const esNoche = (e) => e?.modo === 'noche' && !!e.noche;
export const miles = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+$)/g, '.');
export const lista = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
const veces = (n) => (n === 1 ? 'una vez' : `${n} veces`);
const hondo = (p) => (p ? `−${p} m` : '');

// { paso, total, titulo, prof, deuda, vueltas, lista:[{ titulo, prof, hecho }] }
export function resumen(e, reglas) {
  if (!esNoche(e)) return null; let r = null; try { r = reglas?.resumenNoche?.(e) || null; } catch (err) { console.warn('[noche] resumen', err); }
  const n = e.noche, plan = [...(n.plan || []), 'subida'], total = n.total || plan.length, paso = Math.max(1, Math.min(total, n.n || 1)), s = SITIO[plan[paso - 1]] || SITIO.subida;
  const de = plan.map((id, k) => ({ titulo: SITIO[id]?.[0] || id, prof: SITIO[id]?.[1] ?? 0, hecho: k + 1 < paso || e.fin === 'arriba' }));
  return { paso, total, titulo: s[0], prof: s[1], deuda: n.deuda || 0, vueltas: n.vueltas || 0, lista: de, ...r };
}
export const OTRA_VERSION = 'Hay una versión nueva. Recargad todos la página, tú también.';
export const textoPaso = (r) => [`${r.paso} de ${r.total}`, [r.titulo, hondo(r.prof)].filter(Boolean).join(', ')].join(' · ');
// a qué pecio se va ahora (o en cuál se está); null si toca subir del todo
export function pecioQueViene(e) {
  if (e.fase === 'parada') return e.parada; if (!esNoche(e)) return e.fase === 'bajada' ? [null, 'carmela', 'cota400', 'gemelo'][e.tramo] || (e.modo === 'aprender' ? 'carmela' : null) : null;
  const id = e.noche.plan?.[(e.noche.n || 1) - 1]; return !id || id === 'subida' ? null : id === 'vuelta' ? 'cota400' : id;
}
export const finalUltimo = (e) => esNoche(e) && (e.noche.n || 1) >= (e.noche.total || 7);
// «3 de 7, con Marta y Luis»
export function textoGuardada(g, yo) { const { paso, total, nombres = [] } = g.resumen || {}, k = nombres.indexOf(yo), con = nombres.filter((n, i) => n && i !== k); return [paso && total ? `${paso} de ${total}` : '', con.length ? `con ${lista(con)}` : ''].filter(Boolean).join(', '); }
// Lo que se dice al empezar un paso: por cuál vais y lo que debéis. Con el corazón a bordo, que lo paga
export function lineasPaso(e, reglas) {
  const r = resumen(e, reglas); if (!r) return []; const g = e.noche.plan?.indexOf('gemelo') ?? -1, corazon = (g >= 0 && r.paso > g + 1) || e.objetos?.some((o) => o.tipo === 'corazon' && o.lugar === 'sub');
  let porque = false; try { porque = !localStorage.getItem('submarino2-deuda'); localStorage.setItem('submarino2-deuda', '1'); } catch {}   // la primera vez, a quién y por qué
  const deuda = r.deuda > 0 ? (porque && !corazon ? `Debéis ${miles(r.deuda)} al banco, por este barco. Se paga con lo que saquéis` : corazon && e.noche.final !== 'tirado' ? `Debéis ${miles(r.deuda)}. El corazón lo paga todo` : `Debéis ${miles(r.deuda)}`) : ''; return [textoPaso(r), deuda].filter(Boolean);
}
// ¿una mejora o dos? Lo traído en esta parada frente a lo que pide la segunda
export function segundaMejora(e, tope) {
  if (e.fase !== 'parada' || !tope || e.modo === 'aprender') return null; const pide = tope[Math.min(tope.length - 1, e.jugadores.filter((j) => !j.fuera).length)] || 0; if (!pide) return null;
  const falta = Math.max(0, Math.ceil(pide - (e.r?.traido || 0))); return { dos: !falta || e.r?.dob === e.parada, falta, parte: Math.min(1, (e.r?.traido || 0) / pide) };
}

// Quién va y viene. Se mira el estado, no los sucesos: así vale también para quien se acaba de conectar
export function crearGente() {
  let antes = null, cap = null; return {
    olvidar() { antes = null; cap = null; },
    mirar(e, sala, yoI) {
      const s = sala?.jugadores || [], hay = e.jugadores.map((j, i) => ({ nombre: j.nombre, fuera: !!(j.fuera || s[i]?.ausente) })), dice = []; const jefe = sala?.anfitrion; if (e.jugadores.length < 2) { antes = hay; cap = jefe; return dice; }
      if (antes) hay.forEach((h, i) => { if (i === yoI) return; const a = antes[i]; if (!a) dice.push(`${h.nombre} sube a bordo`); else if (a.fuera && !h.fuera) dice.push(`${h.nombre} ha vuelto a bordo`); else if (!a.fuera && h.fuera && jefe === cap) dice.push(`A ${h.nombre} se le ha ido la conexión`); });
      if (antes && cap && jefe && jefe !== cap) { const v = this.jefe; if (v) dice.push(`A ${v} se le ha ido la conexión. Seguís sin perder nada`); }
      this.jefe = s.find((j) => j.id === jefe)?.nombre || this.jefe; antes = hay; cap = jefe; return dice;
    } };
}

// ---------- os ha devuelto ----------
const FRASES = { cogidos: ['Os ha devuelto.', 'Os quiere hablando.', 'Otra vez os ha soltado.', 'Ya conoce el camino.'], casco: ['Os ha sacado del agua. Os ha devuelto.', 'Alguien ha cerrado las grietas desde fuera.', 'El barco no debería flotar.', 'Os ha devuelto.'], agua: ['Os ha vaciado el barco. Os ha devuelto.', 'El agua se ha ido. Él, no.', 'Os quiere respirando.', 'Os ha devuelto.'] };
export const fraseCaida = (como, veces_ = 0) => { const l = FRASES[como] || FRASES.cogidos; return l[Math.max(0, veces_) % l.length]; };
const suelo = () => { let n = document.getElementById('negro'); if (!n) { n = document.createElement('div'); n.id = 'negro'; n.append(document.createElement('p')); document.body.append(n); } return n; };
export function crearNegro() {
  const n = suelo(), p = n.firstChild; let puesto = false; return { get puesto() { return puesto; },
    poner(t = '') { puesto = true; p.textContent = t; n.classList.remove('ver', 'dice'); void n.offsetWidth; n.classList.add('ver'); if (t) n.classList.add('dice'); },
    quitar() { if (!puesto) return; puesto = false; n.classList.remove('ver', 'dice'); } };
}

// ---------- cuánto lleva la noche ----------
// De reloj, contando cinemáticas y esperas; se guarda para que recargar no la ponga a cero. Nunca menos que lo que dicen las reglas
const CLAVE = 'submarino2-noche-reloj'; let rel = null;
export function relojNoche(e, id, dt) { const cual = `${id || 'solo'}:${e.sem}`; if (rel?.cual !== cual) { try { rel = JSON.parse(localStorage.getItem(CLAVE)); } catch {} if (rel?.cual !== cual) rel = { cual, s: 0 }; rel.g = rel.s; } rel.s = Math.max(rel.s + dt, e.t || 0); if (rel.s - (rel.g || 0) > 5) { rel.g = rel.s; try { localStorage.setItem(CLAVE, JSON.stringify(rel)); } catch {} } return rel.s; }
export const duracion = (e) => { const m = Math.max(1, Math.round(Math.max(rel?.s || 0, e.noche?.dura || 0, e.t || 0) / 60)), h = Math.floor(m / 60); return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`; };

// ---------- la cuenta ----------
const FINAL = {
  tirado: ['Arriba', 'Se lo disteis y os soltó. Amanece, y seguís debiendo.'], dentro: ['Arriba', 'El corazón late en la bodega. Alguien lo pagará bien.'],
  vacio: ['El barco llegó solo', 'Amanece. Dentro no hay nadie, y se os oye hablar.'], arriba: ['Arriba', 'Amanece. Nadie habla.'],
};
export function cuenta(e, reglas) {
  const r = resumen(e, reglas), f = e.fin === 'arriba' ? FINAL[e.noche.final] || FINAL.arriba : FINAL.vacio; let pr = []; try { pr = reglas?.premios?.(e) || []; } catch (err) { console.warn('[noche] premios', err); }
  const pagada = e.fin === 'arriba' && (e.noche.final === 'dentro' || !(r.deuda > 0));
  return { titulo: f[0], frase: f[1], vacio: e.fin !== 'arriba',
    datos: [['Deuda', pagada ? 'Pagada' : e.fin === 'arriba' ? `Debéis ${miles(r.deuda)}` : 'Ya no la reclama nadie'], ['Sacado del fondo', miles(e.valor)], ['Os devolvió', r.vueltas ? veces(r.vueltas).replace(/^u/, 'U') : 'Ninguna vez'], ['La noche duró', duracion(e)]],
    gente: e.jugadores.map((j, i) => { const p = pr.find((q) => q.i === i); return { nombre: j.nombre, traje: j.traje, apodo: p?.titulo || '', dato: p?.dato || '' }; }) };
}
// La lista de la noche, para la pausa
export function nodosLista(h, r) {
  return h('.noche', { id: 'noche' }, h('ol', {}, ...r.lista.map((p, k) => h('li', { class: k + 1 === r.paso ? 'ahora' : p.hecho ? 'hecho' : 'falta', 'aria-current': k + 1 === r.paso ? 'step' : null }, h('b', {}, p.titulo), h('span', {}, p.hecho && k + 1 !== r.paso ? 'hecho' : hondo(p.prof) || 'arriba')))),
    h('p.suave', {}, [r.deuda > 0 ? `Debéis ${miles(r.deuda)}` : 'No debéis nada', r.vueltas ? `Os ha devuelto ${veces(r.vueltas)}` : ''].filter(Boolean).join('. ') + '.'));
}
