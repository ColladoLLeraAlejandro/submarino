// Sustitutos grises: mapas de cajas, reglas mínimas (andar, puertas, coger), una vista de bloques y un sonido que solo pone las voces.
// Se usan únicamente cuando falta el módulo de verdad (ver modulos.js).

// ---------- mapas ----------
const sala = (id, nombre, x0, x1, z0, z1, alto = 2.3, extra = {}) => ({ id, nombre, x0, x1, z0, z1, alto, aire: true, ruido: 0, ...extra });
const puerta = (id, x, z, eje, a, b, tipo = 'estanca', ancho = 0.9) => ({ id, x, z, eje, ancho, salas: [a, b], tipo, abierta: true });
const cosa = (id, tipo, x, y, z, rot, s) => ({ id, tipo, x, y, z, rot, sala: s });
function barco() {
  return { id: 'sub', nombre: 'El barco',
    salas: [sala('maquinas', 'Máquinas', 0, 7, -3, 3, 2.3, { ruido: 1 }), sala('pozo', 'Pozo', 7.3, 13, -3, 3), sala('conducto', 'Conducto', 5.5, 15, 3.2, 4.1, 0.9), sala('pasillo', 'Pasillo', 13.3, 21, -3, -1.2), sala('escucha', 'Escucha', 13.3, 16.5, -0.9, 3), sala('camarote', 'Camarote', 16.8, 21, -0.9, 3), sala('puente', 'Puente', 21.3, 28, -3, 3)],
    solidos: [{ id: 'motor', x0: 1.8, x1: 5.2, z0: -1, z1: 1, alto: 1.7 }, { id: 'agujero', x0: 9, x1: 11.2, z0: -1.1, z1: 1.1, alto: 0.3 }, { id: 'mesa', x0: 18.2, x1: 19.4, z0: 1, z1: 2, alto: 0.8 }],
    puertas: [puerta('p1', 7.15, -2.1, 'x', 'maquinas', 'pozo'), puerta('p2', 13.15, -2.1, 'x', 'pozo', 'pasillo'), puerta('p3', 21.15, -2.1, 'x', 'pasillo', 'puente'), puerta('p4', 21.15, 1, 'x', 'camarote', 'puente'), puerta('h1', 14, -1.05, 'z', 'pasillo', 'escucha', 'hueco'), puerta('h2', 20, -1.05, 'z', 'pasillo', 'camarote', 'hueco'), puerta('c1', 6, 3.1, 'z', 'maquinas', 'conducto', 'conducto', 0.8), puerta('c2', 14.5, 3.1, 'z', 'escucha', 'conducto', 'conducto', 0.8), puerta('c3', 16.65, 2.2, 'x', 'escucha', 'camarote', 'conducto', 0.8)],
    cosas: [cosa('timon', 'timon', 26.4, 1, 0, 0, 'puente'), cosa('escucha', 'escucha', 14.2, 1.1, 1.4, Math.PI, 'escucha'), cosa('energia', 'energia', 2.6, 1.4, -2.8, -Math.PI / 2, 'maquinas'), cosa('tapa', 'tapa', 10.1, 0.5, 1.25, 0, 'pozo'), cosa('pozo', 'pozo', 10.1, 0.4, 0, 0, 'pozo'), cosa('banco', 'banco', 8.4, 0.9, 2.7, Math.PI / 2, 'pozo'), cosa('tocadiscos', 'tocadiscos', 17.2, 1, 0, Math.PI, 'camarote'), cosa('estante', 'estante', 12.6, 1, 2.5, 0, 'pozo'), cosa('lastre', 'lastre', 0.4, 1.2, 0, Math.PI, 'maquinas'), cosa('interfono', 'interfono', 22, 1.5, 2.8, Math.PI / 2, 'puente')],
    escondites: [{ id: 'e1', tipo: 'taquilla', x: 17, z: -2.7, rot: Math.PI / 2, sala: 'pasillo' }, { id: 'e2', tipo: 'litera', x: 20.4, z: 2.4, rot: -Math.PI / 2, sala: 'camarote' }, { id: 'e3', tipo: 'hueco', x: 0.6, z: 2.5, rot: 0, sala: 'maquinas' }],
    entradas: [{ id: 'pozo', tipo: 'pozo', x: 10.1, z: 0 }], salida: { x: 22.6, z: -1.2, rot: 0 }, nido: { x: 0.7, z: -2.4, rot: 0 }, botin: [] };
}
export function mapaSustituto(id, mapas = {}) {
  if (id === 'sub') return barco();
  if (id === 'gemelo') {
    const m = JSON.parse(JSON.stringify(mapas.sub || barco())); m.id = 'gemelo'; m.nombre = 'El gemelo';
    const g = (o) => { if (o.z != null) o.z = -o.z; if (o.z0 != null) [o.z0, o.z1] = [-o.z1, -o.z0]; if (o.rot != null) o.rot = -o.rot; };
    for (const l of [m.salas, m.solidos, m.puertas, m.cosas, m.escondites, m.entradas, m.botin]) l.forEach(g); g(m.salida); g(m.nido);
    m.cosas = [cosa('subida', 'subida', 8.2, 1, -2.4, 0, 'pozo'), cosa('corazon', 'corazon', 25, 1, 0, 0, 'puente')];
    m.botin = [{ x: 25, z: 0, y: 1, sala: 'puente', de: 'obligatorio' }]; m.salida = { x: 8.4, z: -1.9, rot: 0 };
    return m;
  }
  return { id, nombre: id === 'carmela' ? 'El Carmela' : 'Cota 400',
    salas: [sala('a', 'Cubierta', 0, 6, -3, 3), sala('b', 'Bodega', 6.3, 13, -3, 3), sala('c', 'Popa', 0, 13, 3.3, 5.3)],
    solidos: [{ id: 's1', x0: 8.6, x1: 10.8, z0: -0.8, z1: 0.8, alto: 1.4 }],
    puertas: [puerta('p1', 6.15, -1.5, 'x', 'a', 'b'), puerta('p2', 6.15, 1.5, 'x', 'a', 'b', 'hueco'), puerta('p3', 2, 3.15, 'z', 'a', 'c'), puerta('p4', 11, 3.15, 'z', 'b', 'c', 'hueco')],
    cosas: [cosa('subida', 'subida', 0.5, 1, 0, Math.PI, 'a')], escondites: [{ id: 'e1', tipo: 'taquilla', x: 12.5, z: -2.5, rot: Math.PI, sala: 'b' }],
    entradas: [{ id: 'g', tipo: 'grieta', x: 12, z: 4.8 }], salida: { x: 1.3, z: 0, rot: 0 }, nido: { x: 12, z: 2.4, rot: 0 },
    botin: [{ x: 12, z: 0, y: 0, sala: 'b', de: 'obligatorio' }, { x: 12, z: 4.4, y: 0, sala: 'c', de: 'obligatorio' }] };
}

// ---------- reglas mínimas ----------
const dentro = (r, x, z, m = 0) => x >= r.x0 + m && x <= r.x1 - m && z >= r.z0 + m && z <= r.z1 - m;
function libre(mapa, estadoPuertas, x, z, r) {
  for (const s of mapa.solidos) if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) return false;
  if (mapa.salas.some((s) => dentro(s, x, z, r))) return true;
  return mapa.puertas.some((p) => {
    if (p.tipo === 'estanca' && estadoPuertas?.[p.id] && !estadoPuertas[p.id].abierta) return false;
    const l = Math.max(0.02, p.ancho / 2 - Math.min(r, p.ancho / 2 - 0.05)), f = 0.15 + r + 0.02;
    return p.eje === 'x' ? Math.abs(x - p.x) <= f && Math.abs(z - p.z) <= l : Math.abs(z - p.z) <= f && Math.abs(x - p.x) <= l;
  });
}
function mover(mapas, lugar, estadoPuertas, desde, hasta, radio = 0.28) {
  const m = mapas[lugar]; if (!m) return { ...desde };
  let { x, z } = desde; const n = Math.max(1, Math.ceil(Math.hypot(hasta.x - x, hasta.z - z) / 0.05)), dx = (hasta.x - x) / n, dz = (hasta.z - z) / n;
  for (let k = 0; k < n; k++) { if (libre(m, estadoPuertas, x + dx, z, radio)) x += dx; if (libre(m, estadoPuertas, x, z + dz, radio)) z += dz; }
  return { x, z };
}
let n = 0;
const suceso = (e, tipo, o = {}) => { n = (e.sucesos.at(-1)?.n || 0) + 1; e.sucesos.push({ n, t: e.t, tipo, ...o }); if (e.sucesos.length > 40) e.sucesos.shift(); };
function crear({ sem = 1, nombres, trajes = [], modo = 'partida', mapas }) {
  const puertas = {}, objetos = [];
  for (const [l, m] of Object.entries(mapas)) { puertas[l] = Object.fromEntries(m.puertas.filter((p) => p.tipo === 'estanca').map((p) => [p.id, { abierta: p.abierta !== false, golpe: 0, rota: false }])); m.botin.forEach((b, i) => objetos.push({ id: `${l}-${i}`, tipo: l === 'gemelo' ? 'corazon' : 'bateria', valor: 100, peso: 0.6, lugar: l, x: b.x, z: b.z, y: b.y, de: null, puesto: false })); }
  const s = mapas.sub.salida;
  return { v: 2, sem, t: 0, modo, fase: 'bajada', tramo: 0, parada: null, fin: null,
    jugadores: nombres.map((nombre, i) => ({ id: i, nombre, traje: trajes[i] ?? i, lugar: 'sub', x: s.x, z: s.z + i * 0.6, rot: s.rot, mira: 0, postura: 'pie', anda: false, lleva: null, linterna: false, aire: 100, aliento: 1, voz: 0, estado: 'vivo', escondite: null, hasta: 0, usando: null })),
    eco: { lugar: 'fuera', x: 0, z: 0, rot: 0, estado: 'lejos', abierto: 0, presa: null, meta: null, u: 0.5 },
    sub: { prof: 0, meta: 180, avance: 0, rumbo: 0, desvio: 0, vel: 0, casco: 100, agua: 0, bateria: 100, energia: { motor: 1, luces: 1, bomba: 0, escucha: 1 }, timon: 0, planos: 0, tapa: false, tocadiscos: false, ping: 0, baliza: 0.4 },
    puertas, luces: Object.fromEntries(Object.keys(mapas).map((l) => [l, 1])), objetos, averias: [], valor: 0, mejoras: [], oferta: null, votos: {}, objetivo: { id: 'bajar', hecho: 0, total: 1 }, director: { tension: 0 }, sucesos: [], cuenta: {} };
}
function paso(e, dt) { if (e.fin) return; e.t += dt; const s = e.sub; s.rumbo += s.timon * dt * 0.2; s.prof = Math.min(180, s.prof + dt * 1.5); s.avance = s.prof / 180; }
function aplicar(e, i, a, mapas) {
  const j = e.jugadores[i]; if (!j) return false;
  if (a.t === 'pos') { if (a.lugar && a.lugar !== j.lugar) return false; for (const k of ['x', 'z', 'rot', 'mira', 'postura', 'anda', 'linterna', 'voz']) if (a[k] != null) j[k] = a[k]; return true; }
  if (a.t === 'puerta') { const p = e.puertas[j.lugar]?.[a.id]; if (!p) return false; p.abierta = !p.abierta; suceso(e, 'puerta', { lugar: j.lugar, id: a.id, abierta: p.abierta, fuerte: !!a.fuerte }); return true; }
  if (a.t === 'coger') { const o = e.objetos.find((q) => q.id === a.id && q.de == null); if (!o || j.lleva) return false; o.de = i; j.lleva = o.id; suceso(e, 'coge', { i, obj: o.id }); return true; }
  if (a.t === 'soltar') { const o = e.objetos.find((q) => q.id === j.lleva); if (!o) return false; Object.assign(o, { de: null, lugar: j.lugar, x: j.x + Math.cos(j.rot) * 0.4, z: j.z + Math.sin(j.rot) * 0.4, y: 0 }); j.lleva = null; suceso(e, 'suelta', { i, obj: o.id, fuerte: !!a.tirar }); return true; }
  if (a.t === 'esconder') { const s = mapas[j.lugar].escondites.find((q) => q.id === a.id); if (!s) return false; Object.assign(j, { estado: 'escondido', escondite: s.id, x: s.x, z: s.z, rot: s.rot }); return true; }
  if (a.t === 'salir') { j.usando = null; if (j.estado === 'escondido') { const s = mapas[j.lugar].escondites.find((q) => q.id === j.escondite); j.estado = 'vivo'; j.escondite = null; if (s) { j.x = s.x + Math.cos(s.rot) * 0.6; j.z = s.z + Math.sin(s.rot) * 0.6; } } return true; }
  if (a.t === 'mando') { if (a.k === 'timon' || a.k === 'planos') e.sub[a.k] = a.v; else e.sub.energia[a.k] = a.v; return true; }
  if (a.t === 'votar') { e.votos[i] = a.id; return true; }
  if (a.t === 'usar') { const c = mapas[j.lugar].cosas.find((q) => q.id === a.id); if (!c) return false; if (['timon', 'escucha', 'energia'].includes(c.tipo)) j.usando = c.id; else if (c.tipo === 'tapa') e.sub.tapa = !e.sub.tapa; else if (c.tipo === 'tocadiscos') e.sub.tocadiscos = !e.sub.tocadiscos; return true; }
  return false;
}
function queHace(e, i, c, mapas) {
  const j = e.jugadores[i], h = (texto, accion, mantener = 0, puede = true) => ({ texto, mantener, accion, puede }); if (!c) return null;
  if (c.tipo === 'puerta') { const p = e.puertas[j.lugar]?.[c.id]; return p ? h(p.abierta ? 'Cerrar' : 'Abrir', { t: 'puerta', id: c.id }) : null; }
  if (c.tipo === 'objeto') return j.lleva ? null : h('Coger', { t: 'coger', id: c.id });
  if (c.tipo === 'escondite') return h('Esconderse', { t: 'esconder', id: c.id });
  const o = mapas[j.lugar].cosas.find((q) => q.id === c.id); if (!o) return null;
  const T = { timon: 'Llevar el timón', escucha: 'Escuchar', energia: 'Repartir energía', tapa: 'Mover la tapa', tocadiscos: 'Tocadiscos' }[o.tipo]; return T ? h(T, { t: 'usar', id: c.id }) : null;
}
export const reglas = { crear, paso, aplicar, queHace, mover, bot: () => ({ mov: { x: 0, z: 0 }, corre: false, agacha: false, acciones: [], voz: 0 }), sustituto: true };

// Qué se mira, sin geometría: lo más centrado al alcance. Lo usa el cliente si la vista no sabe decirlo.
export function apuntarPorMapa(e, yo, mapas, alcance = 1.9) {
  const m = mapas[yo.lugar]; if (!m) return null;
  const ojo = yo.ojo ?? 1.62, d = [Math.cos(yo.mira) * Math.cos(yo.rot), Math.sin(yo.mira), Math.cos(yo.mira) * Math.sin(yo.rot)]; let mejor = null, nota = 0.9;
  const mira = (tipo, id, x, y, z, radio = 0.25) => { const v = [x - yo.x, y - ojo, z - yo.z], l = Math.hypot(...v), plano = Math.hypot(v[0], v[2]); if (plano > alcance || l < 0.01) return; const c = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l + Math.min(0.12, radio / Math.max(l, 0.5) * 0.12); if (c > nota) { nota = c; mejor = { tipo, id }; } };
  for (const c of m.cosas) mira('cosa', c.id, c.x, c.y ?? 1, c.z);
  for (const p of m.puertas) if (p.tipo === 'estanca') mira('puerta', p.id, p.x, 1.2, p.z, 0.5);
  for (const s of m.escondites || []) mira('escondite', s.id, s.x, 1.1, s.z, 0.4);
  for (const o of e.objetos) if (o.lugar === yo.lugar && o.de == null && !o.puesto) mira('objeto', o.id, o.x, (o.y || 0) + 0.15, o.z);
  e.jugadores.forEach((j, i) => { if (i !== yo.i && j.lugar === yo.lugar && j.estado === 'capullo') mira('jugador', i, j.x, 0.8, j.z, 0.5); });
  return mejor;
}

// ---------- vista de bloques ----------
export async function crearVista(contenedor, { mapas }) {
  const T = await import('three'), renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]foto=/.test(location.search) });
  renderer.shadowMap.enabled = true; renderer.toneMapping = T.ACESFilmicToneMapping; contenedor.appendChild(renderer.domElement);
  const escena = new T.Scene(), camara = new T.PerspectiveCamera(74, 1, 0.04, 80); escena.background = new T.Color(0x020405); camara.rotation.order = 'YXZ';
  const mat = (c, r = 0.75) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: 0.15 }), M = { suelo: mat(0x2a2d2b), pared: mat(0x55584a), bulto: mat(0x3a4038), cosa: mat(0x7d6a44), puerta: mat(0x44524c), obj: mat(0x98a24b), gente: mat(0xc7b48a), eco: mat(0xd8d4cc, 0.35) };
  const caja = (g, m, x0, x1, y0, y1, z0, z1) => { const b = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  const lugares = {}, hojas = {};
  for (const [id, m] of Object.entries(mapas)) {
    const g = lugares[id] = new T.Group(); escena.add(g); hojas[id] = {};
    for (const s of m.salas) {
      caja(g, M.suelo, s.x0, s.x1, -0.1, 0, s.z0, s.z1); caja(g, M.pared, s.x0, s.x1, s.alto, s.alto + 0.1, s.z0, s.z1);
      const muro = (eje, fijo, a0, a1) => { let a = a0; const hs = m.puertas.filter((p) => p.salas.includes(s.id) && p.eje === eje && Math.abs((eje === 'x' ? p.x : p.z) - fijo) < 0.3).map((p) => { const c = eje === 'x' ? p.z : p.x; return [c - p.ancho / 2, c + p.ancho / 2, p.tipo === 'conducto' ? 0.85 : 1.95]; }).sort((p, q) => p[0] - q[0]);
        const tramo = (u, v, y0 = 0) => { if (v - u > 0.01 && s.alto > y0) eje === 'x' ? caja(g, M.pared, fijo - 0.05, fijo + 0.05, y0, s.alto, u, v) : caja(g, M.pared, u, v, y0, s.alto, fijo - 0.05, fijo + 0.05); };
        for (const [u, v, h] of hs) { tramo(a, u); tramo(u, v, h); a = v; } tramo(a, a1); };
      muro('x', s.x0, s.z0, s.z1); muro('x', s.x1, s.z0, s.z1); muro('z', s.z0, s.x0, s.x1); muro('z', s.z1, s.x0, s.x1);
      if (s.alto > 1.2) { const l = new T.PointLight({ maquinas: 0xff8a3c, pozo: 0x6fc4c0, puente: 0xffb060, escucha: 0x7ad08a }[s.id] || 0xffc890, 5, 8, 1.8); l.position.set((s.x0 + s.x1) / 2, s.alto - 0.3, (s.z0 + s.z1) / 2); g.add(l); }
    }
    for (const s of m.solidos) caja(g, M.bulto, s.x0, s.x1, 0, s.alto ?? 1, s.z0, s.z1);
    for (const c of m.cosas) { const b = caja(g, M.cosa, c.x - 0.15, c.x + 0.15, (c.y ?? 1) - 0.15, (c.y ?? 1) + 0.15, c.z - 0.15, c.z + 0.15); b.name = `cosa:${c.id}`; }
    for (const c of m.escondites || []) caja(g, M.bulto, c.x - 0.3, c.x + 0.3, 0, 1.9, c.z - 0.06, c.z + 0.06);
    for (const p of m.puertas) if (p.tipo === 'estanca') { const h = p.ancho / 2; hojas[id][p.id] = p.eje === 'x' ? caja(g, M.puerta, p.x - 0.04, p.x + 0.04, 0, 1.95, p.z - h, p.z + h) : caja(g, M.puerta, p.x - h, p.x + h, 0, 1.95, p.z - 0.04, p.z + 0.04); }
  }
  const hemis = new T.HemisphereLight(0x8899aa, 0x221a12, 0.25), foco = new T.SpotLight(0xffeecc, 30, 14, 0.42, 0.6, 1.6); foco.castShadow = true; foco.shadow.mapSize.set(1024, 1024); escena.add(hemis, foco, foco.target);
  const capsula = (m, r, h) => { const c = new T.Mesh(new T.CapsuleGeometry(r, h, 6, 14), m); c.castShadow = true; escena.add(c); return c; };
  const gente = [0, 1, 2, 3].map(() => capsula(M.gente, 0.24, 1.15)), eco = capsula(M.eco, 0.2, 1.8), objs = new Map();
  const tam = () => { const w = contenedor.clientWidth || innerWidth, h = contenedor.clientHeight || innerHeight; renderer.setSize(w, h); camara.aspect = w / h; camara.updateProjectionMatrix(); }; tam(); addEventListener('resize', tam);
  let temblor = 0; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  return { camara, escena, renderer, sustituta: true, lugar: () => {}, temblar: (f) => { temblor = Math.max(temblor, f); }, calidad: (q) => renderer.setPixelRatio(Math.min(devicePixelRatio, [0.6, 0.8, 1, 1.5][q] ?? 1)), apuntar: (e, yo) => apuntarPorMapa(e, yo, mapas),
    pintar(e, yo, dt) {
      const c = yo.camara || { x: yo.x, y: 1.62, z: yo.z, rot: yo.rot, mira: yo.mira, rol: 0, fov: 74 }; temblor *= Math.exp(-dt * 4);
      camara.position.set(c.x, c.y + (Math.random() - 0.5) * temblor * 0.05, c.z); camara.rotation.set(c.mira, -c.rot - Math.PI / 2, -c.rol); if (camara.fov !== c.fov) { camara.fov = c.fov; camara.updateProjectionMatrix(); }
      for (const [id, g] of Object.entries(lugares)) g.visible = id === yo.lugar;
      for (const [id, p] of Object.entries(e.puertas[yo.lugar] || {})) { const h = hojas[yo.lugar][id]; if (h) h.visible = !p.abierta && !p.rota; }
      gente.forEach((g, i) => { const j = e.jugadores[i]; g.visible = !!j && i !== yo.i && j.lugar === yo.lugar && j.estado !== 'escondido'; if (g.visible) { const k = j.postura === 'agachado' || j.postura === 'gatas' ? 0.6 : 1; g.scale.y = k; g.position.set(j.x, 0.82 * k, j.z); } });
      eco.visible = e.eco.lugar === yo.lugar; eco.position.set(e.eco.x, 1.1, e.eco.z);
      for (const o of e.objetos) { let b = objs.get(o.id); if (!b) { b = caja(escena, M.obj, -0.14, 0.14, 0, 0.2, -0.1, 0.1); objs.set(o.id, b); } b.visible = o.lugar === yo.lugar && !o.puesto && (o.de == null || o.de === yo.i); if (o.de === yo.i) b.position.set(c.x + Math.cos(c.rot) * 0.5, c.y - 0.4, c.z + Math.sin(c.rot) * 0.5); else b.position.set(o.x, (o.y || 0) + 0.1, o.z); }
      foco.visible = !!e.jugadores[yo.i]?.linterna; foco.position.copy(camara.position); camara.getWorldDirection(foco.target.position).add(camara.position);
      renderer.render(escena, camara);
    }, destruir() { removeEventListener('resize', tam); renderer.dispose(); contenedor.replaceChildren(); } };
}

// ---------- sonido y cine ----------
export function crearSonido() {
  const audios = new Map(); let ctx = null, vol = 1;
  const voces = { entraFlujo(id, s) { voces.sale(id); if (!s) return; const a = document.createElement('audio'); a.srcObject = s; a.autoplay = true; a.volume = Math.min(1, vol); a.play?.().catch(() => {}); let an = null; if (ctx) { an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(s).connect(an); } audios.set(id, { a, an, d: new Float32Array(512) }); }, sale(id) { const v = audios.get(id); if (v) { v.a.srcObject = null; audios.delete(id); } }, nivel(id) { const v = audios.get(id); if (!v?.an) return 0; v.an.getFloatTimeDomainData(v.d); return Math.min(1, Math.sqrt(v.d.reduce((s, q) => s + q * q, 0) / 512) * 6); } };
  return { sustituto: true, voces, arrancar: async (c) => { ctx ??= c || new AudioContext(); }, pintar() {}, volumen(k, v) { if (k === 'voces' || k === 'todo') { vol = v; for (const q of audios.values()) q.a.volume = Math.min(1, v); } }, callar() {}, pantalla() {} };
}
export const crearCine = () => ({ sustituto: true, activo: null, poner: async () => {}, saltar() {}, pintar() {} });
