// Lo que se ve en pantalla en El Carmela: lo que lleváis, lo que se pierde a golpes, el plano en directo de a bordo y los finales.
import { h } from './pantallas.js';
const FIN = {
  encargo: ['Encargo cumplido', (e) => (e.valor > 300 ? `Pedían 300 y subís ${e.valor}.` : 'Justo lo que pedían.')],
  corto: ['Sin el encargo', (e) => `Pedían 300 y subís ${e.valor}. No hay paga.`],
  cogidos: ['Os tiene a todos', () => 'El barco sube solo. Abajo todavía se oyen vuestras voces.'],
};
const lista = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`);
export function nodosFin(p, e, op, ac) {
  const [t, s] = FIN[e.fin] || [e.fin, () => ''], ab = (e.carmela.abajo || []).map((i) => e.jugadores[i]?.nombre).filter(Boolean), min = Math.floor(e.t / 60), seg = String(Math.floor(e.t % 60)).padStart(2, '0');
  const datos = [['Lo sacado', `${e.valor} de 300`], ['Tiempo', `${min}:${seg}`], ['Veces que os ha cogido', e.cuenta.cogidas || 0], ['Rescates', e.cuenta.rescates || 0]];
  return h('section.lado.carm', {}, h('h1', { id: 'fin' }, t), h('p.suave', {}, s(e)), ab.length && e.fin !== 'cogidos' ? h('p.abajo', {}, `${lista(ab)} ${ab.length > 1 ? 'se han quedado' : 'se ha quedado'} abajo.`) : '', h('dl', {}, ...datos.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, String(v))])), h('nav', {}, p.anfitrion ? op('otra', 'Otra vez', ac.otra) : h('p.suave', {}, `Espera a ${p.nombreAnfitrion?.() || 'quien creó la sala'}.`), op('salir', 'Salir', ac.salir)));
}

const DICE = { ronda: 'ronda', acecha: 'va a un ruido', escucha: 'SE PREPARA', caza: 'EMBISTE', aturdido: 'sordo', coge: 'HA COGIDO A UNO', arrastra: 'se lo lleva', golpea: 'ronda' };
export function crearCarmela(raiz, mapas, reglas) {
  const n = (c, t = 'div') => { const q = document.createElement(t); q.className = c; raiz.append(q); return q; };
  const enc = n('encargo'), pierde = n('pierde', 'p'), caja = n('plano directo'), oyen = n('oyen', 'p'), carga = n('carga', 'p'), fuera = n('afuera'), lien = document.createElement('canvas'); caja.append(lien); enc.innerHTML = '<b></b><span></span><i><u></u></i>'; const [num, de, barra] = enc.children;
  let tP = -9, tV = -9, tDer = -9, ultCarga = '', ult = -1, fondo = null, tMapa = 0, llama = null, voz = null, salto = -9; const pon = (q, t) => { if (q.textContent !== t) q.textContent = t; };
  const W = 1400; let K, X, Z, H; const letra = (g, px) => { g.font = `400 ${px}px ${getComputedStyle(document.documentElement).getPropertyValue('--placa') || 'sans-serif'}`; };
  function base(m) {
    const xs = m.salas.flatMap((s) => [s.x0, s.x1]), zs = m.salas.flatMap((s) => [s.z0, s.z1]), x0 = Math.min(...xs), z0 = Math.min(...zs); K = (W - 120) / (Math.max(...xs) - x0); H = Math.round((Math.max(...zs) - z0) * K + 210); X = (x) => 60 + (x - x0) * K; Z = (z) => 130 + (z - z0) * K; lien.width = W; lien.height = H;
    fondo = document.createElement('canvas'); fondo.width = W; fondo.height = H; const g = fondo.getContext('2d'); g.fillStyle = '#0c1512'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'center';
    for (const s of m.salas) { g.fillStyle = '#15241e'; g.strokeStyle = '#6fa58a'; g.lineWidth = 4; g.fillRect(X(s.x0), Z(s.z0), (s.x1 - s.x0) * K, (s.z1 - s.z0) * K); g.strokeRect(X(s.x0), Z(s.z0), (s.x1 - s.x0) * K, (s.z1 - s.z0) * K); let q = 40; g.fillStyle = '#6fa58a'; letra(g, q); while (q > 20 && g.measureText(s.nombre).width > (s.x1 - s.x0) * K - 16) letra(g, --q); g.fillText(s.nombre, X((s.x0 + s.x1) / 2), Z(s.z0) + 28); }
    return fondo;
  }
  function plano(e, t) {
    const m = mapas.carmela; if (!fondo) base(m); const g = lien.getContext('2d'); g.drawImage(fondo, 0, 0); g.textBaseline = 'middle'; g.textAlign = 'center';
    for (const p of m.puertas) { const l = (p.ancho || 0.9) * K, q = e.puertas.carmela?.[p.id], cer = q && !q.abierta && !q.rota; g.strokeStyle = q?.rota ? '#c4583a' : cer ? '#cfe6d8' : '#0c1512'; g.lineWidth = 12; g.setLineDash(q?.rota ? [8, 8] : []); g.beginPath(); if (p.eje === 'x') { g.moveTo(X(p.x), Z(p.z) - l / 2); g.lineTo(X(p.x), Z(p.z) + l / 2); } else { g.moveTo(X(p.x) - l / 2, Z(p.z)); g.lineTo(X(p.x) + l / 2, Z(p.z)); } g.stroke(); g.setLineDash([]); }
    for (const o of e.objetos) if (o.lugar === 'carmela') { const r = o.gordo ? 13 : 7; g.fillStyle = '#d9a441'; g.fillRect(X(o.x) - r, Z(o.z) - r, 2 * r, 2 * r); }
    g.strokeStyle = '#8fd0ff'; g.lineWidth = 5; g.beginPath(); g.arc(X(m.salida.x), Z(m.salida.z), 20, 0, 7); g.stroke();
    e.jugadores.forEach((j) => { if (j.fuera || j.lugar !== 'carmela' || j.estado === 'perdido') return; const x = X(j.x), z = Z(j.z); if (j.estado === 'capullo') { const q = Math.max(0, j.hasta - e.t); g.strokeStyle = '#ffb45e'; g.lineWidth = 7; g.beginPath(); g.arc(x, z, 22, -1.57, -1.57 + 6.28 * q / 75); g.stroke(); g.fillStyle = '#ffb45e'; letra(g, 34); g.fillText(Math.ceil(q), x, z); return; }
      g.fillStyle = '#e9f5ee'; g.beginPath(); g.arc(x, z, 12, 0, 7); g.fill(); if (j.voz > 0.08) { g.strokeStyle = '#e9f5ee'; g.lineWidth = 3; g.beginPath(); g.arc(x, z, 18 + j.voz * 24, 0, 7); g.stroke(); } });
    if (voz && e.t - voz.t < 2.4) { g.strokeStyle = '#ffd98a'; g.lineWidth = 4; g.beginPath(); g.arc(X(voz.x), Z(voz.z), 12 + 40 * ((t * 1.2) % 1), 0, 7); g.stroke(); letra(g, 32); g.fillStyle = '#ffd98a'; g.fillText('una voz, y no hay nadie', X(voz.x), Z(voz.z) - 40); }
    const c = e.eco; if (c.lugar === 'carmela') { const x = X(c.x), z = Z(c.z), mal = ['escucha', 'caza', 'coge', 'arrastra'].includes(c.estado), pul = mal ? 6 * Math.abs(Math.sin(t * 9)) : 2 * Math.sin(t * 2);
      g.fillStyle = mal ? '#ff3b20' : c.estado === 'aturdido' ? '#8a6a62' : '#e0705a'; g.beginPath(); g.moveTo(x + Math.cos(c.rot) * (30 + pul), z + Math.sin(c.rot) * (30 + pul)); for (const a of [2.4, Math.PI, -2.4]) g.lineTo(x + Math.cos(c.rot + a) * (a === Math.PI ? 9 : 24 + pul), z + Math.sin(c.rot + a) * (a === Math.PI ? 9 : 24 + pul)); g.closePath(); g.fill();
      if (llama && e.t - llama.t < 2.2) { g.strokeStyle = '#ff3b20'; g.lineWidth = 4; for (const k of [0, 0.35, 0.7]) { const q = (t * 0.9 + k) % 1; g.globalAlpha = 1 - q; g.beginPath(); g.arc(x, z, 26 + 60 * q, 0, 7); g.stroke(); } g.globalAlpha = 1; }
      letra(g, 40); const d = llama && e.t - llama.t < 2.2 ? 'ESTÁ LLAMANDO' : DICE[c.estado] || '', w = g.measureText(d).width / 2 + 10; g.lineWidth = 8; g.strokeStyle = '#0c1512'; const tx = Math.max(w, Math.min(W - w, x)), tz = z > H - 130 ? z - 52 : z + 54; g.strokeText(d, tx, tz); g.fillText(d, tx, tz); }
    g.textAlign = 'left'; letra(g, 58); g.fillStyle = '#cfe6d8'; g.fillText('El Carmela', 60, 62); letra(g, 38); g.textAlign = 'right'; const dentro = e.jugadores.filter((j) => !j.fuera && j.lugar === 'carmela').length; g.fillStyle = c.lugar === 'carmela' ? '#ff8a70' : '#6fa58a'; g.fillText(c.lugar === 'carmela' ? 'Hay algo dentro. Avísales' : 'Sin movimiento', W - 60, 62); void dentro;
    g.textAlign = 'left'; letra(g, 32); let x = 60; for (const [col, txt] of [['#e9f5ee', 'uno de los vuestros'], ['#e0705a', 'el bicho'], ['#d9a441', 'algo de valor'], ['#8fd0ff', 'la salida']]) { g.fillStyle = col; g.beginPath(); g.arc(x + 10, H - 36, 10, 0, 7); g.fill(); g.fillStyle = '#9dbfae'; g.fillText(txt, x + 30, H - 34); x += g.measureText(txt).width + 80; }
  }
  // ----- fuera: a oscuras, con el plano, sus oídos y las voces que hay guardadas. El ratón mueve la mano por el plano
  fuera.innerHTML = '<div class="voces"><h2>Te has quedado abajo</h2><p>Solo te queda la voz de los demás. Elige una frase y dónde suena: puedes ayudarles, o no. Él también la oye.</p><ol></ol><p class="teclas"></p></div><canvas></canvas>'; const ol = fuera.querySelector('ol'), tec = fuera.querySelector('.teclas'), lf = fuera.querySelector('canvas');
  let mano = { x: 16, z: 0 }, eli = 0, frases = [], tFr = -9, antesQ = 0, ondas = [], tAf = 0, clave = '';
  const nom = (e, yo, i) => (i === yo.i ? 'Tú' : e.jugadores[i]?.nombre || '?'), hace = (s) => (s < 60 ? `hace ${Math.max(1, Math.round(s))} s` : `hace ${Math.round(s / 60)} min`);
  async function pideFrases(e, yo, voces) {
    let l = {}; try { l = (await voces?.lista?.()) || {}; } catch {} const r = []; for (const [k, q] of Object.entries(l)) { const de = k === 'yo' ? yo.i : Number(k); if (!e.jugadores[de]) continue; for (const f of q) r.push({ de, cuando: Math.round((e.t - f.hace) * 10) / 10, dur: f.dur }); }
    r.sort((a, b) => b.cuando - a.cuando); const el = frases[eli]; frases = r.slice(0, 9); if (!frases.length) frases = e.jugadores.map((j, i) => ({ de: i, muda: true })).filter((f) => f.de !== yo.i && !e.jugadores[f.de].fuera); const q = el ? frases.findIndex((f) => f.de === el.de && (f.cuando === el.cuando || Math.abs((f.cuando || 0) - (el.cuando || 0)) < 0.6)) : 0; eli = Math.max(0, q);
  }
  function afuera(e, yo, ent, t, P, sonido) {
    if (t - tFr > 2.5) { tFr = t; pideFrases(e, yo, sonido?.voces); } const m = mapas.carmela; if (!fondo) base(m);
    mano.x = Math.max(0.8, Math.min(23.2, mano.x + (ent.giro || 0) * 9 + (ent.ax || 0) * 0.12)); mano.z = Math.max(-3.8, Math.min(3.8, mano.z - (ent.alza || 0) * 9 - (ent.az || 0) * 0.12));
    const q = Math.sign(ent.ladear || 0) || Math.sign(ent.rueda || 0); if (q && q !== antesQ && frases.length) { eli = (eli + q + frases.length) % frases.length; const f = frases[eli]; if (!f.muda) sonido?.voces?.frase?.({ de: f.de, n: eli, tal: true, hace: e.t - f.cuando, grupo: 'propio', g: 0.6, sitio: {} }); } antesQ = q;
    const falta = Math.max(0, Math.ceil(reglas.FANTASMA - (e.t - (e.carmela.dijo?.[yo.i] ?? -99)))), f = frases[eli], dentro = m.salas.some((s) => mano.x > s.x0 && mano.x < s.x1 && mano.z > s.z0 && mano.z < s.z1);
    if (ent.usar.toque && f && !falta && dentro) P.hacer({ t: 'fantasma', de: f.de, ...(f.muda ? {} : { cuando: f.cuando }), x: Math.round(mano.x * 100) / 100, z: Math.round(mano.z * 100) / 100 });
    const k = `${eli}|${falta}|${dentro}|` + frases.map((x) => `${x.de}${x.muda ? '' : hace(e.t - x.cuando)}`).join(); if (k !== clave) { clave = k; ol.replaceChildren(...frases.map((x, i) => h(i === eli ? 'li.este' : 'li', {}, h('b', {}, nom(e, yo, x.de)), x.muda ? ' sin nada grabado: un silbido' : ` ${hace(e.t - x.cuando)}, ${x.dur.toFixed(1).replace('.', ',')} s`))); tec.textContent = falta ? `Otra vez en ${falta}` : ent.conMando ? 'Palancas: dónde · L y R: qué frase · Botón de abajo: que suene' : 'Ratón: dónde · Q y R: qué frase · E o clic: que suene'; }
    if (t - tAf < 0.04) return; tAf = t; if (lf.width !== W) { lf.width = W; lf.height = H; } const g = lf.getContext('2d'); g.globalAlpha = 0.75; g.drawImage(fondo, 0, 0); g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle';
    ondas = ondas.filter((o) => t - o.t < 1.6); for (const o of ondas) { g.globalAlpha = 1 - (t - o.t) / 1.6; g.strokeStyle = o.c; g.lineWidth = 5; g.beginPath(); g.arc(X(o.x), Z(o.z), 14 + (t - o.t) * 60 * o.f, 0, 7); g.stroke(); } g.globalAlpha = 1;
    const c = e.eco; if (c.lugar === 'carmela') { g.fillStyle = '#e0705a'; g.beginPath(); g.arc(X(c.x), Z(c.z), 13, 0, 7); g.fill(); letra(g, 34); g.fillText('él', X(c.x), Z(c.z) - 34); }
    const x = X(mano.x), z = Z(mano.z); g.strokeStyle = falta || !dentro ? '#6d6a5c' : '#ffd98a'; g.lineWidth = 5; g.beginPath(); g.arc(x, z, 24, 0, 7); g.moveTo(x - 40, z); g.lineTo(x - 12, z); g.moveTo(x + 12, z); g.lineTo(x + 40, z); g.moveTo(x, z - 40); g.lineTo(x, z - 12); g.moveTo(x, z + 12); g.lineTo(x, z + 40); g.stroke();
  }
  return {
    afuera, onda(x, z, f, t) { ondas.push({ x, z, f, t, c: '#e9f5ee' }); if (ondas.length > 14) ondas.shift(); },
    suceso(s, e, yo, t, ayudas) {
      if (s.tipo === 'golpecosa' && s.menos > 0 && s.lugar === yo.lugar && (s.i === yo.i || Math.hypot(s.x - yo.x, s.z - yo.z) < 9)) { pon(pierde, `−${s.menos}   quedan ${s.queda}`); pierde.classList.remove('ver'); void pierde.offsetWidth; pierde.classList.add('ver'); tP = t; }
      if (s.tipo === 'botin') { pon(pierde, `+${s.mas}`); pierde.classList.remove('ver'); void pierde.offsetWidth; pierde.classList.add('ver', 'bien'); setTimeout(() => pierde.classList.remove('bien'), 1900); salto = t; }
      if (s.tipo === 'llamada') { if (s.trampa) llama = { t: e.t }; else voz = { t: e.t, x: s.x, z: s.z }; if (e.jugadores[yo.i]?.estado === 'perdido') ondas.push({ x: s.x, z: s.z, f: 1.6, t, c: '#ffd98a' }); }
      if (s.tipo === 'derribo') tDer = e.t; if (s.tipo === 'derribo' && s.lugar === yo.lugar) ayudas.di(`derribo${s.ultimo ? 2 : 1}`, s.i !== yo.i ? `Ha derribado a ${e.jugadores[s.i].nombre}. Está sordo un momento` : s.ultimo ? 'Solo quedas tú. Otro golpe y no hay quien os saque: corre, está sordo' : 'Te ha derribado, y está sordo: corre. La próxima vez se te lleva', t, 6);
      if (s.tipo === 'golpecosa' && s.lugar === yo.lugar && yo.lugar === 'carmela') ayudas.di('golpes', 'Con prisa se golpea. Agachado (C) no', t); if (s.tipo === 'escapa') ayudas.di('juntos', 'Entre dos, sin separarse', t);
      if (s.tipo === 'cogido' && s.i !== yo.i && e.eco.lugar === yo.lugar) ayudas.di('tirale', 'Tírale algo mientras se lo lleva (mantén G) y lo suelta', t, 4);
      if (s.tipo === 'llamatapa' && yo.lugar === 'sub') ayudas.di('tapa', e.jugadores.some((j) => !j.fuera && j.lugar !== 'sub') ? 'Llaman a la tapa. Falta gente: puede ser uno de los vuestros, o él' : 'Llaman a la tapa, y estáis todos dentro', t, 5);
      if (s.tipo === 'aviso' && s.lugar === yo.lugar && Math.hypot(s.x - yo.x, s.z - yo.z) < 9) ayudas.di('aviso', 'Va a lanzarse al último ruido: callado y a un lado', t, 4);
      if (s.tipo === 'eco' && s.estado === 'aturdido' && e.t - tDer > 2 && e.eco.lugar === yo.lugar) ayudas.di('sordo', 'Se ha quedado sordo un momento: ahora', t, 3);
    },
    pintar(e, yo, t, { mapa = false, ver = true } = {}) {
      const si = !!e?.carmela && ver; enc.classList.toggle('ver', si); caja.classList.toggle('ver', si && mapa); const est = e?.jugadores?.[yo.i]?.estado; fuera.classList.toggle('ver', si && est === 'perdido' && !e.fin); { const v = yo.voz || 0, a = si && est === 'vivo' && yo.lugar === 'carmela' ? reglas.alcanceVoz(v) : 0; if (a) { tV = t; pon(oyen, a < 3 ? 'Susurras: te oye a 3 pasos' : `Se te oye a ${Math.round(a)} m`); oyen.classList.toggle('alto', a > 9); } oyen.classList.toggle('ver', !!si && t - tV < 0.7); } if (t - tP > 1.8) pierde.classList.remove('ver'); if (!si) return;
      { const j = e.jugadores[yo.i], o = j?.estado === 'vivo' && j.lleva != null && e.objetos.find((q) => q.id === j.lleva), otro = o && (o.de === yo.i ? o.de2 : o.de), txt = e.carmela.motor && yo.lugar === 'sub' && !e.fin ? `Arrancando: ${Math.max(0, Math.ceil(reglas.MOTOR - (e.t - e.carmela.motor)))}. No abráis la tapa` : !o ? '' : otro != null ? `Lo llevas con ${e.jugadores[otro].nombre}. No os separéis` : o.gordo ? 'A rastras: despacio, y se oye. Entre dos va en vilo' : ''; if (txt !== ultCarga) { ultCarga = txt; pon(carga, txt); } carga.classList.toggle('ver', !!txt); }
      if (ult !== e.valor) { ult = e.valor; pon(num, String(e.valor)); pon(de, e.valor >= 300 ? 'lo de más, doble' : 'de 300'); barra.firstChild.style.transform = `scaleX(${Math.min(1, e.valor / 300)})`; enc.classList.toggle('hecho', e.valor >= 300); } enc.classList.toggle('salta', t - salto < 0.6);
      if (mapa && t - tMapa > 0.05) { tMapa = t; plano(e, t); }
    },
  };
}
