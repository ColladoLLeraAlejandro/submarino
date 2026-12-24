// El juego parado en un estado cualquiera, para hacerle fotos (herramientas/foto.mjs) o mirarlo a mano:
//   ?foto=<lugar>,<x>,<z>,<rot>,<mira>   dónde está la cámara (rot 0 mira a proa, +x; mira + arriba; en radianes)
//   &fase=bajada|parada|subida  &parada=carmela  &tramo=0..3  &prof=180  &luz=0..1  &agua=0..100  &casco=0..100
//   &eco=x,z[,rot[,estado[,abierto]]]  (en el mismo lugar; &eco=fuera,0.7 lo pone por el casco)
//   &gente=x,z,rot[,postura];x,z,rot…  otros jugadores  &traje=0..3  &lleva=bateria  &linterna=1  &postura=pie|agachado|gatas
//   &estado=escondido|cogido|capullo|perdido  &usando=<id cosa>  &puertas=p1:0,p2:1  &averias=<id cosa>:agua,…  &mejoras=foco,arpon
//   &t=2 segundos que se dejan pasar (animaciones)  &vivo=1 sigue moviéndose  &hud=1  &cine=<id>  &calidad=0..3  &fov=74
import { cargarMapas, cargarReglas, cargarVista, cargarSonido, cargarCine } from './modulos.js';
import { alturaDe } from './cuerpo.js';

export async function modoFoto(q) {
  const num = (s, d = 0) => (s != null && s !== '' && Number.isFinite(+s) ? +s : d), mapas = await cargarMapas(), reglas = await cargarReglas();
  const [lugar = 'sub', x, z, rot, mira] = q.get('foto').split(','), m = mapas[lugar] || mapas.sub, otros = (q.get('gente') || '').split(';').filter(Boolean).map((s) => s.split(','));
  const e = reglas.crear({ sem: num(q.get('sem'), 7), nombres: ['Yo', ...otros.map((_, i) => ['Beto', 'Cris', 'Dani', 'Eva', 'Fede'][i])].slice(0, 6), trajes: [num(q.get('traje')), 1, 2, 3, 4, 5], modo: 'partida', mapas });
  const yo = { i: 0, lugar, x: num(x, m.salida.x), z: num(z, m.salida.z), rot: num(rot, m.salida.rot), mira: num(mira), postura: q.get('postura') || 'pie', vel: 0, andando: false, corriendo: false, linterna: q.get('linterna') === '1', escondido: null, usando: q.get('usando'), paso: 0 };
  const estado = q.get('estado') || 'vivo'; if (estado === 'escondido') yo.escondido = m.escondites?.[0]?.id;
  yo.camara = { x: yo.x, y: alturaDe(yo.postura), z: yo.z, rot: yo.rot, mira: yo.mira, rol: 0, fov: num(q.get('fov'), 74) }; yo.ojo = yo.camara.y;
  Object.assign(e.jugadores[0], { lugar, x: yo.x, z: yo.z, rot: yo.rot, mira: yo.mira, postura: yo.postura, linterna: yo.linterna, estado, usando: yo.usando, escondite: yo.escondido });
  otros.slice(0, 5).forEach((o, i) => Object.assign(e.jugadores[i + 1], { lugar, x: num(o[0]), z: num(o[1]), rot: num(o[2]), postura: o[3] || 'pie', estado: o[4] || 'vivo' }));
  e.parada = q.get('parada') || (lugar !== 'sub' ? lugar : null); e.fase = q.get('fase') || (e.parada ? 'parada' : 'bajada'); e.tramo = num(q.get('tramo'), e.parada ? { carmela: 1, cota400: 2, gemelo: 3 }[e.parada] : 0);
  e.sub.prof = num(q.get('prof'), { carmela: 180, cota400: 400, gemelo: 780 }[e.parada] ?? 60); e.sub.agua = num(q.get('agua')); e.sub.casco = num(q.get('casco'), 100);
  if (q.get('luz')) { for (const l of Object.keys(e.luces)) e.luces[l] = num(q.get('luz'), 1); if (lugar === 'sub') e.sub.energia.luces = num(q.get('luz'), 1); }
  if (q.get('mejoras')) e.mejoras = q.get('mejoras').split(',');
  for (const p of (q.get('puertas') || '').split(',').filter(Boolean)) { const [id, a] = p.split(':'), d = e.puertas[lugar]?.[id]; if (d) d.abierta = a === '1'; }
  for (const a of (q.get('averias') || '').split(',').filter(Boolean)) { const [id, tipo = 'agua'] = a.split(':'), c = m.cosas.find((k) => k.id === id); if (c) e.averias.push({ id: 'f' + id, tipo, lugar: 'sub', cosa: id, x: c.x, z: c.z, prog: 0 }); }
  if (q.get('lleva')) { const o = e.objetos.find((k) => k.tipo === q.get('lleva')) || { id: 'foto', tipo: q.get('lleva'), valor: 1, peso: 0.5, puesto: false }; if (!e.objetos.includes(o)) e.objetos.push(o); Object.assign(o, { de: 0, lugar, x: yo.x, z: yo.z, y: 1 }); e.jugadores[0].lleva = o.id; }
  const c = (q.get('eco') || '').split(','); if (c[0] === 'fuera') Object.assign(e.eco, { lugar: 'fuera', u: num(c[1], 0.8), estado: 'acecha' }); else if (c[0]) Object.assign(e.eco, { lugar, x: num(c[0]), z: num(c[1]), rot: num(c[2]), estado: c[3] || 'escucha', abierto: num(c[4], c[3] && c[3] !== 'escucha' ? 0 : 1) }); else e.eco.lugar = null;
  const vista = await cargarVista(document.getElementById('mundo'), { calidad: num(q.get('calidad'), 3), alCargar: () => {} }, mapas); await vista.lugar?.(lugar);
  const cine = q.get('cine') ? await cargarCine(vista, await cargarSonido()) : null; if (cine) { window.__cine = cine.poner(q.get('cine'), e, yo); }
  // unos cuantos cuadros con el tiempo corriendo, y quieto
  const t = num(q.get('t'), 1.5), dt = 1 / 30, cuadro = () => { e.t += dt; vista.pintar(e, yo, dt); cine?.pintar(dt); };
  for (let k = 0; k < Math.max(3, t / dt); k++) { cuadro(); if (k % 4 === 3) await new Promise(requestAnimationFrame); }
  window.__juego = { e, yo, vista, mapas, reglas, cine }; if (q.get('vivo') === '1') { const f = () => { cuadro(); requestAnimationFrame(f); }; f(); }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  if (vista.renderer) window.__info = { ...vista.renderer.info.render, geometrias: vista.renderer.info.memory.geometries, texturas: vista.renderer.info.memory.textures };
  window.__listo = true;
}
