// «Aprender solo»: una mecánica por paso, con número y nombre fijos (los mismos de docs/informes/noche-mecanicas.md: se habla de «la 9»). En solitario y sin perder.
// Cada paso dice para qué sirve y qué hay que hacer, línea a línea. No se borra hasta cumplirlo. Se puede saltar, repetir o entrar directo: { t: 'leccion', k }.
// Cada línea: [teclas, botones del mando, qué]. mira() devuelve por cada línea si está hecha ya; se dan por hechas en orden y no se pierden.
import { sitioLibre } from './mapa.js';
import { red, dist, giro, suceso, cosaDe, cosaTipo, nuevoObjeto, ponerEn, lim, TIEMPO } from './comun.js';
import { entraEco, cambia } from './eco.js';
import { averia, empiezaTramo, empiezaSubida } from './barco.js';
import { atracar } from './paradas.js';
import { libera } from './acciones.js';

const E = ['E'], A = ['*abajo'], IR = 'Sigue la señal hasta', EN = (t) => (c) => c.u === t, EXT = 'extintor';
const cosa = (id, nombre) => (e, j, L, m) => { const c = m.sub.cosas.find((q) => q.id === id || q.tipo === id); return c && { lugar: 'sub', id: c.id, x: c.x, y: c.y, z: c.z, nombre }; };
const obj = (e, tipo) => e.objetos.find((o) => o.tipo === tipo && o.de == null && !o.puesto), lleva = (e, j, tipo) => !!j.lleva && e.objetos.find((o) => o.id === j.lleva)?.tipo === tipo;
const alObjeto = (o, nombre) => o && { lugar: o.lugar, id: o.id, x: o.x, y: 0.3, z: o.z, nombre }, enCarmela = (tipo, nombre) => (e, j, L, m) => { const c = cosaTipo(m, 'carmela', tipo); return c && { lugar: 'carmela', id: c.id, x: c.x, y: c.y ?? 1, z: c.z, nombre }; };
const laVia = (nombre) => (e, j, L) => { const a = e.averias.find((q) => q.id === L.av); return a && { lugar: 'sub', id: a.cosa, x: a.x, y: 1.2, z: a.z, nombre }; };
const tapada = (e, L) => !!L.av && !e.averias.some((a) => a.id === L.av), hubo = (e, L, f) => e.sucesos.some((s) => s.n > L.n && f(s));
const bateria = (e, j, m, lugar) => { let o = e.objetos.find((q) => q.id === j.lleva); if (o?.tipo === 'bateria') return; if (o) { o.de = null; o.x = j.x; o.z = j.z; o.lugar = j.lugar; j.lleva = null; } o = obj(e, 'bateria') || nuevoObjeto(e, { tipo: 'bateria', peso: 0.5, lugar }); delete o.fija; Object.assign(o, { de: 0, lugar, x: j.x, z: j.z }); j.lleva = o.id; };

export const LECCION = [
  { id: 'timon', nombre: 'Timón', sitio: 'nav', para: 'Con él se lleva el barco hasta el pecio. Siempre tiene que haber alguien.', donde: cosa('timon', 'timón'), bien: 'El volante pesa: gira poco a poco y suéltalo antes de llegar.',
    haz: [[['W', 'A', 'S', 'D'], ['Palanca izq.'], 'Anda hasta el timón. Con el ratón, miras'], [E, A, 'Mira el volante y siéntate'], [['A', 'D'], ['Palanca izq.'], 'Gira a los dos lados']],
    mira: (e, j, L, c) => { if (e.sub.timon < -0.35) L.a = 1; if (e.sub.timon > 0.35) L.b = 1; return [dist(j, cosaTipo(c.m, 'sub', 'timon')) < 1.7, c.u === 'timon', L.a && L.b]; } },
  { id: 'ping', nombre: 'Ping', sitio: 'nav', para: 'Fuera no se ve nada. El ping pregunta dónde está la baliza, y ella contesta desde su lado. Hace ruido: el Eco también lo oye.', donde: cosa('timon', 'timón'), bien: 'El círculo que late en el cristal es la baliza.',
    haz: [[E, A, 'Siéntate al timón'], [['Espacio'], ['*izquierda'], 'Lanza un ping y busca el círculo que late']], mira: (e, j, L, c) => [c.u === 'timon', e.sub.ping > L.t0] },
  { id: 'rumbo', nombre: 'Seguir la baliza', sitio: 'nav', para: 'Marca el camino por la fosa. Si os desviáis, chocáis con la roca y entra agua.', donde: cosa('timon', 'timón'), bien: 'De frente y recto. La fosa hace curvas: hay que ir corrigiendo.',
    empieza: (e) => { const s = e.sub; s.rumbo = giro(s.baliza - 0.7); s.ping = Math.min(s.ping, e.t - 6); },
    haz: [[['Espacio'], ['*izquierda'], 'Lanza un ping para ver la baliza'], [['A', 'D'], ['Palanca izq.'], 'Gira hasta tenerla de frente y mantenla ahí']],
    mira: (e, j, L, c) => { const s = e.sub, d = giro(s.baliza - s.rumbo); L.ok = Math.abs(d) < 0.17 && c.u === 'timon' ? (L.ok || 0) + c.dt : 0; L.aviso = c.u !== 'timon' ? '' : Math.abs(d) < 0.17 ? 'Ahí. Aguanta el rumbo' : d < 0 ? 'La tienes a la izquierda: A' : 'La tienes a la derecha: D'; return [s.ping > L.t0 || L.ok > 2, L.ok > 2]; } },
  { id: 'hundir', nombre: 'Hundir y subir', sitio: 'nav', para: 'El agua que entra pesa y tira del barco hacia el fondo. Si se va mucho, roza la roca.', donde: cosa('timon', 'timón'), bien: 'Nivelado. Con el barco lleno de agua, cuesta más.', empieza: (e) => { e.r.off = 13; e.sub.planos = 0; },
    haz: [[E, A, 'Siéntate al timón'], [['S'], ['Palanca izq. ↓'], 'Vais demasiado hondo: tira hacia arriba hasta nivelar']],
    mira: (e, j, L, c) => { const o = e.r.off; if (Math.abs(e.sub.planos) > 0.2) L.toca = 1; L.ok = Math.abs(o) < 4 ? (L.ok || 0) + c.dt : 0; L.aviso = c.u !== 'timon' ? '' : o > 4 ? `Sobran ${Math.round(o)} metros de fondo: S` : o < -4 ? `Demasiado arriba, ${Math.round(-o)} metros: W` : 'Nivelado. Aguanta'; return [c.u === 'timon', L.toca && L.ok > 1.2]; } },
  { id: 'motor', nombre: 'Motor', sitio: 'nav', para: 'Es lo que más se oye desde fuera. Si el Eco se agarra al casco, se para el motor y se espera en silencio a que se suelte.', donde: cosa('timon', 'timón'), bien: 'Parado no avanzáis, pero no os oye.',
    haz: [[E, A, 'Siéntate al timón'], [['Rueda abajo'], ['Cruceta ↓'], 'Para el motor'], [['Rueda arriba'], ['Cruceta ↑'], 'Vuelve a darle']], mira: (e, j, L, c) => [c.u === 'timon', e.sub.energia.motor === 0, e.sub.energia.motor > 0] },
  { id: 'linterna', nombre: 'Linterna', sitio: 'nav', para: 'Las luces fallan y en los pecios no hay. El Eco es ciego: por la luz no te encuentra.', bien: 'Déjala encendida sin miedo.', empieza: (e, j, L) => { e.sub.energia.luces = 0; L.pie = !j.linterna; suceso(e, 'luz'); }, acaba: (e) => { e.sub.energia.luces = 1; },
    haz: [[E, ['*derecha'], 'Levántate del timón'], [['F'], ['*izquierda'], 'Se ha ido la luz: enciende la linterna']], mira: (e, j, L, c) => { if (!j.linterna) L.pie = true; return [!c.u, L.pie && j.linterna]; } },
  { id: 'correr', nombre: 'Correr', sitio: 'nav', para: 'Para llegar a tiempo. Se te oye desde muy lejos, y a los cinco segundos te cansas.', donde: (e, j, L, m) => { const p = m.sub.puertas.find((q) => q.id === 'pasillo-puente'); return { lugar: 'sub', x: p.x, y: 1.2, z: p.z, nombre: 'puerta' }; }, bien: 'Con el Eco cerca, mejor andar.',
    haz: [[['Mayús', 'W'], ['Gatillo izq.'], 'Corre hacia la puerta del fondo']], mira: (e, j, L, c) => { if (j.anda && j.postura === 'corre') L.ok = (L.ok || 0) + c.dt; return [L.ok > 0.9]; } },
  { id: 'puerta', nombre: 'Puerta estanca', sitio: 'nav', para: 'Una puerta cerrada frena al Eco: tiene que echarla abajo. Pero un portazo lo llama.', donde: (e, j, L, m) => { const p = m.sub.puertas.find((q) => q.id === 'pasillo-puente'); return { lugar: 'sub', id: p.id, x: p.x, y: 1.2, z: p.z, nombre: 'puerta' }; }, bien: 'Un toque es un portazo. Mantener la tecla es cerrar sin que se oiga.',
    empieza: (e) => { const p = e.puertas.sub['pasillo-puente']; if (p) { p.abierta = true; p.golpe = 0; } },
    haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], 'Cierra la puerta sin golpe'], [['Mantén', 'E'], ['Mantén', '*abajo'], 'Ábrela otra vez']],
    mira: (e, j, L) => { const l = e.sucesos.filter((s) => s.n > L.n && s.tipo === 'puerta' && s.lugar === 'sub' && s.id === 'pasillo-puente'); for (const s of l) { L.n = s.n; L.aviso = s.fuerte ? 'Portazo: eso se oye. Mantén la tecla en vez de darle un toque' : ''; if (!s.fuerte && !s.abierta) L.a = 1; if (L.a && s.abierta) L.b = 1; } return [L.a, L.b]; } },
  { id: 'escuchar', nombre: 'Escuchar', sitio: 'nav', para: 'Con los cascos encuentras la baliza sin hacer ruido. Y cuando los demás están fuera, oyes por dónde anda el Eco: avísales.', donde: cosa('escucha', 'escucha'), bien: 'Cuanto más de frente la tienes, más fuerte suena.', empieza: (e, j, L) => { L.lado = 1.9; e.r.cascos = 0; e.sub.energia.escucha = 1; },
    haz: [[E, A, `${IR} la escucha y ponte los cascos`], [['Ratón'], ['Palanca der.'], 'Gira despacio, hacia la derecha, hasta que la señal suba'], [[], [], 'Quédate ahí un momento']],
    mira: (e, j, L, c) => { e.sub.baliza = red(giro(e.sub.rumbo + L.lado), 1000); const d = Math.abs(giro(L.lado - (e.r.cascos || 0))), si = c.u === 'escucha' && d < 0.32; L.aviso = c.u !== 'escucha' ? '' : si ? 'Ahí está la baliza' : d < 0.9 ? 'Ya se oye mejor. Un poco más' : 'Todavía no: sigue girando'; L.ok = si ? (L.ok || 0) + c.dt : 0; return [c.u === 'escucha', si || L.ok > 0, L.ok > 1.5]; } },
  { id: 'mapa', nombre: 'Mapa', sitio: 'nav', para: 'Enseña el pecio al que vais: por dónde se entra y dónde está lo que hay que traer. Quien se queda a bordo guía a los demás.', donde: cosa('mapa', 'mapa'), bien: 'En el Carmela hay dos baterías. Quédate con el camino.',
    haz: [[E, A, `${IR} la mesa del mapa y míralo`], [[], [], 'Busca las baterías en el plano']], mira: (e, j, L, c) => { if (c.u === 'mapa') L.ok = (L.ok || 0) + c.dt; return [c.u === 'mapa', L.ok > 4]; } },
  { id: 'interfono', nombre: 'Interfono', sitio: 'nav', para: 'Suena en la otra punta del barco a los tres segundos. Si el Eco está dentro, va hacia allí. Y por él se oye a los que han salido del barco.', donde: cosa('interfono-escucha', 'interfono'), bien: 'Ha sonado en el pozo, no donde estás tú.',
    haz: [[E, A, 'Llama por el interfono de la pared'], [[], [], 'Espera y oye dónde suena']], mira: (e, j, L) => { if (e.r.timb) L.a = 1; return [L.a, L.a && !e.r.timb]; } },
  { id: 'via', nombre: 'Tapar una vía', sitio: 'nav', para: 'El agua sube y hunde el barco. Con un parche en la mano, se tapa en menos de la mitad de tiempo.', donde: laVia('vía de agua'), bien: 'El agua que ha entrado se queda: hay que sacarla.', empieza: (e, j, L, m) => { L.av = averia(e, m, 'agua', 14)?.id; e.sub.agua = Math.max(e.sub.agua, 14); },
    haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], `${IR} el chorro y tápalo con las manos`]], mira: (e, j, L) => [tapada(e, L)] },
  { id: 'bomba', nombre: 'Bomba a mano', sitio: 'nav', para: 'Saca el agua sin gastar energía. Va despacio: es para cuando no queda corriente.', donde: cosa('bomba', 'bomba'), bien: 'Con energía, la bomba lo hace sola. Es lo siguiente.', empieza: (e) => { e.sub.agua = Math.max(e.sub.agua, 22); e.sub.energia.bomba = 0; },
    haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], `${IR} la bomba, en máquinas, y dale al volante`]], mira: (e, j, L, c) => { if (c.u === 'bomba') L.ok = (L.ok || 0) + c.dt; L.aviso = c.u === 'bomba' ? `Agua: ${e.sub.agua.toFixed(1)} %` : ''; return [L.ok > 5]; } },
  { id: 'energia', nombre: 'Repartir energía', sitio: 'nav', para: 'Solo hay para tres cosas a la vez. Hay que elegir: motor, luces, bomba o escucha.', donde: cosa('energia', 'cuadro'), bien: 'La bomba ya achica sola, y estáis a oscuras.', empieza: (e) => { e.sub.energia = { motor: 1, luces: 1, bomba: 0, escucha: 1 }; e.sub.agua = Math.max(e.sub.agua, 15); }, acaba: (e) => { e.sub.energia = { motor: 1, luces: 1, bomba: 0, escucha: 1 }; },
    haz: [[E, A, `${IR} el cuadro de las cuatro palancas`], [['A', 'D'], ['Palanca ← →'], 'Elige Luces y bájalas con la E'], [['A', 'D'], ['Palanca ← →'], 'Elige Bomba y súbela con la E']],
    mira: (e, j, L, c) => { const q = e.sub.energia, n = q.motor + q.luces + q.bomba + q.escucha; return [dist(j, cosaTipo(c.m, 'sub', 'energia')) < 1.35 || n < 3 || q.bomba, n < 3 || q.bomba, q.bomba]; } },
  { id: 'cuadro', nombre: 'Cuadro quemado', sitio: 'nav', para: 'Cuando salta un cuadro, algo se queda sin corriente hasta que lo arreglas.', donde: laVia('cuadro quemado'), bien: 'Ha vuelto la corriente.', empieza: (e, j, L, m) => { L.av = averia(e, m, 'chispa', 5)?.id; },
    haz: [[['Q'], ['*derecha'], 'Suelta las palancas'], [['Mantén', 'E'], ['Mantén', '*abajo'], `${IR} las chispas y suelda el cuadro`]], mira: (e, j, L, c) => { const a = e.averias.find((q) => q.id === L.av); return [dist(j, cosaTipo(c.m, 'sub', 'energia')) > 1.2 || c.u, !a]; } },
  { id: 'fuego', nombre: 'Fuego', sitio: 'nav', para: 'Se come el casco poco a poco. Con el extintor se apaga en dos segundos; con las manos, en cinco.', donde: (e, j, L) => (!lleva(e, j, EXT) && !L.ex && obj(e, EXT) ? alObjeto(obj(e, EXT), EXT) : laVia('fuego')(e, j, L)), bien: 'El extintor no se gasta: guárdalo a mano.',
    empieza: (e, j, L, m) => { L.av = averia(e, m, 'fuego', 18)?.id; if (!e.objetos.some((o) => o.tipo === EXT)) nuevoObjeto(e, { tipo: EXT, peso: 0.3, x: e.r.est.x, z: e.r.est.z }); },
    haz: [[E, A, `${IR} el extintor, junto al pozo, y cógelo`], [['Mantén', 'E'], ['Mantén', '*abajo'], 'Llévalo hasta el fuego y apágalo']], mira: (e, j, L) => { if (lleva(e, j, EXT) || tapada(e, L)) L.ex = 1; return [L.ex, tapada(e, L)]; } },
  { id: 'tirar', nombre: 'Tirar cosas', sitio: 'nav', para: 'Lo que cae lejos hace ruido allí, y el Eco va a mirar. Si se lleva a alguien a rastras y le das, lo suelta.', donde: (e, j) => (j.lleva ? null : alObjeto(obj(e, EXT) || obj(e, 'chatarra') || obj(e, 'parche'), 'algo que tirar')), bien: 'Un toque de la misma tecla lo deja en el suelo, sin ruido.',
    empieza: (e) => { if (!e.objetos.some((o) => o.lugar === 'sub' && !o.puesto)) nuevoObjeto(e, { x: e.r.est.x, z: e.r.est.z }); }, haz: [[E, A, 'Ten algo en la mano'], [['Mantén', 'G'], ['Mantén', '*arriba'], 'Mira lejos, mantén hasta que se llene el círculo y tíralo']],
    mira: (e, j, L) => { const s = e.sucesos.filter((q) => q.n > L.n && q.tipo === 'suelta' && q.i === 0).at(-1); if (s) { L.n = s.n; if (s.fuerte) L.a = 1; else L.aviso = 'Eso es soltar. Para tirar, mantén la tecla'; } return [j.lleva || L.a, L.a]; } },
  { id: 'tapa', nombre: 'Tapa del pozo', sitio: 'fuera', lugar: 'sub', para: 'Por el pozo se sale al pecio. Y por ahí entra el Eco: al volver, se cierra.', donde: cosa('tapa', 'palanca de la tapa'), bien: 'Habéis llegado a El Carmela.', empieza: (e) => { e.sub.tapa = true; },
    haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], `${IR} la palanca, en la pared del pozo, y ábrela`]], mira: (e) => [!e.sub.tapa] },
  { id: 'bajar', nombre: 'Bajar al pecio', sitio: 'fuera', lugar: 'sub', para: 'Fuera gastas tu aire. Dentro del barco se recupera solo.', donde: cosa('pozo', 'pozo'), bien: 'La barra de abajo es tu aire.', empieza: (e) => { e.sub.tapa = false; }, haz: [[E, A, 'Asómate al pozo y baja']], mira: (e, j) => [j.lugar === 'carmela'] },
  { id: 'agacharse', nombre: 'Agacharte', sitio: 'fuera', lugar: 'carmela', para: 'Agachado casi no se te oye. Con el Eco cerca, es la única forma de moverse.', bien: 'De pie se te oye a cinco metros; así, a uno.', haz: [[['C'], ['*derecha'], 'Agáchate'], [['W'], ['Palanca izq.'], 'Anda agachado unos pasos']], mira: (e, j, L, c) => { if (j.postura === 'agachado' && j.anda) L.ok = (L.ok || 0) + c.dt; return [j.postura === 'agachado', L.ok > 2]; } },
  { id: 'bateria', nombre: 'Sacar la batería', sitio: 'fuera', lugar: 'carmela', para: 'Es lo que habéis venido a buscar: sin baterías, el barco no sigue. Desatornillarla hace ruido.', donde: (e, j) => { const l = e.objetos.filter((o) => o.tipo === 'bateria' && o.lugar === 'carmela' && o.de == null).sort((a, b) => dist(a, j) - dist(b, j)); return j.lugar === 'carmela' ? alObjeto(l[0], 'batería') : null; }, bien: 'Si la sueltas a medias, lo que llevabas no se pierde.',
    haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], `${IR} la batería y desatorníllala`]], mira: (e, j) => [lleva(e, j, 'bateria')] },
  { id: 'esconder', nombre: 'Esconderte', sitio: 'fuera', lugar: 'carmela', para: 'El Eco es ciego y caza de oído. Escondido y sin moverte ni hablar, pasa de largo.', bien: 'Se ha ido. Si te encuentra, te arrastra hasta que alguien te saque.',
    donde: (e, j, L, m) => { if (j.lugar !== 'carmela') return null; const s = m.carmela.escondites.slice().sort((a, b) => dist(a, j) - dist(b, j))[0]; return { lugar: 'carmela', id: s.id, x: s.x, y: 0.9, z: s.z, nombre: 'escondite' }; },
    haz: [[E, A, 'Viene algo. Métete en un escondite'], [[], [], 'No te muevas ni hables hasta que se vaya']],
    mira: (e, j, L, c) => {   // escondido, entra por la más cercana de las que no caen encima; si no te escondes, a los 25 s, por la más lejana. En la lección ronda el escondite para que se note de qué te escondes, y ahí no te saca
      const es = j.estado === 'escondido', r = e.r; L.ok = es ? (L.ok || 0) + c.dt : L.ok || 0; L.va = (L.va || 0) + c.dt;
      if (!L.eco && j.lugar === 'carmela' && ((es && L.ok > 1.5) || L.va > 25)) { L.eco = 1; const l = c.m.carmela.entradas.map((q) => [dist(q, j), q]).sort((a, b) => a[0] - b[0]); entraEco(e, c.m, 'carmela', ((es && l.find((q) => q[0] > 3.6)) || l.at(-1))[1]); r.eco.calma = e.t + 8; }
      if (es && e.eco.lugar === j.lugar) { r.eco.calma = Math.max(r.eco.calma || 0, e.t + 6); const d = dist(e.eco, j); if (e.eco.estado === 'ronda' && d > 2) e.eco.meta = { x: j.x, z: j.z }; if (d < 1.9) L.cerca = (L.cerca || 0) + c.dt; }
      const ya = L.eco && L.ok > 5 && (L.cerca > 5 || L.ok > 30); if (ya && e.eco.lugar !== 'fuera') { e.eco.meta = null; cambia(e, 'huye'); } return [es || L.eco && L.ok > 0, ya]; } },
  { id: 'volver', nombre: 'Volver al barco', sitio: 'fuera', lugar: 'carmela', para: 'Lo que no llega a bordo no cuenta.', donde: (e, j, L, m) => (lleva(e, j, 'bateria') ? enCarmela('subida', 'cabo')(e, j, L, m) : alObjeto(obj(e, 'bateria'), 'batería')), bien: 'A bordo, el aire se recupera.', empieza: (e, j, L, m, salto) => { e.sub.tapa = false; if (salto) bateria(e, j, m, 'carmela'); },
    haz: [[[], [], 'Lleva la batería hasta el cabo por el que bajaste'], [E, A, 'Sube al barco']], mira: (e, j, L, c) => { const s = cosaTipo(c.m, 'carmela', 'subida'), con = lleva(e, j, 'bateria'); L.aviso = con ? '' : 'Te has dejado la batería'; return [con && (j.lugar === 'sub' || (s && dist(j, s) < 2.2)), con && j.lugar === 'sub']; } },
  { id: 'estante', nombre: 'Dejar en el estante', sitio: 'fuera', lugar: 'sub', para: 'Aquí se cuenta lo que habéis traído. La batería carga el barco, y la chatarra baja la deuda.', donde: (e, j, L, m) => (lleva(e, j, 'bateria') ? cosa('estante', 'estante')(e, j, L, m) : alObjeto(obj(e, 'bateria'), 'batería')), bien: 'Una entregada. En una noche de verdad harían falta las dos.', empieza: (e, j, L, m, salto) => { e.r.entr = 0; if (salto) bateria(e, j, m, 'sub'); }, acaba: (e) => { e.r.entr = 2; },
    haz: [[E, A, 'Deja la batería en el estante, junto al pozo']], mira: (e) => [e.r.entr >= 1] },
  { id: 'rescatar', nombre: 'Rescatar a otro', sitio: 'fuera', lugar: 'sub', para: 'A quien coge el Eco lo deja en un capullo. Hay un minuto para sacarlo, y desde dentro puede dar golpes para guiaros.', bien: 'Con dos abriendo, se tarda la mitad.', donde: (e, j, L) => { const o = e.jugadores[1]; return o && !o.fuera ? { lugar: 'sub', id: 1, x: o.x, y: 0.9, z: o.z, nombre: 'capullo' } : null; },
    empieza: (e, j, L, m) => { const p = sitioLibre(m.sub, null, 17, -2.1, 0.28, 1.5) || { x: 17, z: -2.1 }, o = { ...structuredClone(e.jugadores[0]), id: 'muneco', nombre: 'Muñeco', traje: 2, estado: 'capullo', lugar: 'sub', x: red(p.x), z: red(p.z), rot: Math.PI, lleva: null, usando: null, escondite: null, linterna: false, hasta: 0, fuera: false }; e.jugadores[1] = o; }, acaba: (e) => { if (e.jugadores[1]) Object.assign(e.jugadores[1], { fuera: true, estado: 'vivo' }); },
    haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], 'Hay un muñeco en el pasillo. Abre el capullo']], mira: (e) => [e.jugadores[1]?.estado === 'vivo'] },
  { id: 'zarpar', nombre: 'Zarpar', sitio: 'fuera', lugar: 'sub', para: 'Con todo a bordo y todos dentro, se sale desde el timón. Quien se quede fuera se pierde.', donde: cosa('timon', 'timón'), bien: 'Ahora, para arriba.', empieza: (e) => { e.r.entr = 2; }, haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], 'Vuelve al timón y zarpa']], mira: (e) => [e.fase === 'subida'] },
  { id: 'lastre', nombre: 'Soltar el lastre', sitio: 'subida', para: 'Es el peso que os tiene abajo. Sin soltarlo casi no se sube, y a veces se traba y hay que volver.', donde: cosa('lastre', 'lastre'), bien: 'Notas el tirón: subís.', empieza: (e) => { e.r.lastre = false; }, haz: [[['Mantén', 'E'], ['Mantén', '*abajo'], `${IR} la palanca del fondo de máquinas y bájala`]], mira: (e) => [e.r.lastre] },
  { id: 'espantar', nombre: 'Espantar al Eco', sitio: 'subida', para: 'En la subida se agarra a la cúpula y la golpea. Ahí callarse no sirve: un ping de cerca le hace soltarse.', donde: cosa('ping', 'ping'), bien: 'Se ha soltado. Volverá.', empieza: (e) => { e.r.lastre = true; e.r.tsub = e.t + 1; },
    haz: [[E, A, `${IR} el puente y dale al ping, junto al timón`]], mira: (e, j, L) => { if (e.eco.estado === 'golpea') L.a = 1; return [L.a && e.sub.ping > L.t0 && e.eco.estado !== 'golpea']; } },
];
export const pasoLeccion = (e) => LECCION[e.r.ap];

const NORMAL = { motor: 1, luces: 1, bomba: 0, escucha: 1 };
// Pone en marcha un paso. salto: se entra directo o se repite, y hay que dejar el barco y al buzo como tocan
export function empiezaPaso(e, k, m, salto = false) {
  k = lim(Math.round(k) || 0, 0, LECCION.length - 1); const j = e.jugadores[0], r = e.r, s = e.sub, P = LECCION[k], antes = r.lec; if (antes && !antes.fin && LECCION[r.ap]?.acaba && salto) LECCION[r.ap].acaba(e);
  r.ap = k; e.averias = []; e.oferta = null; r.timb = null; const L = r.lec = { t0: e.t, n: r.n, hecho: 0, fin: 0 };
  if (salto) {
    if (e.jugadores[1]) e.jugadores[1].fuera = true; if (j.estado !== 'vivo') Object.assign(j, { estado: 'vivo', escondite: null, hasta: 0 }); Object.assign(j, { usando: null, aire: 100 }); if (r.esf) r.esf = null; s.timon = s.planos = 0;
    if (e.eco.lugar !== 'fuera') { Object.assign(e.eco, { lugar: 'fuera', presa: null, meta: null, u: 0.5 }); cambia(e, 'lejos'); } if (r.eco) r.eco.roce = r.eco.tras = null;
  }
  if (P.sitio === 'nav' && e.fase !== 'bajada') { r.energia = null; empiezaTramo(e, 0); s.tapa = true; r.off = 0; for (const l in e.puertas) if (l !== 'sub') delete e.puertas[l]; e.objetos = e.objetos.filter((o) => o.lugar === 'sub' && !o.puesto && o.tipo !== 'bateria'); if (!e.objetos.some((o) => o.id === j.lleva)) j.lleva = null; }
  if (P.sitio === 'fuera' && (e.fase !== 'parada' || e.parada !== 'carmela')) { s.tapa = true; atracar(e, m, 'carmela'); }
  if (P.sitio === 'subida' && e.fase !== 'subida') subir(e);
  const donde = P.lugar || 'sub'; if (salto && j.lugar !== donde) { ponerEn(e, m, j, donde, m[donde].salida); j.rot = red(m[donde].salida.rot || 0); const o = e.objetos.find((q) => q.id === j.lleva); if (o) o.lugar = donde; }
  if (salto && e.fase !== 'parada') s.energia = { ...NORMAL }; if (P.sitio === 'nav') { s.avance = 0.1; e.r.tav = 1e9; } if (salto && k !== 11 && k !== 12 && k !== 13) s.agua = 0;
  P.empieza?.(e, j, L, m, salto);
}
export function subir(e) { empiezaSubida(e, 180); Object.assign(e.r, { trabas: [], tav: 1e9, tsub: 1e9 }); e.sub.prof = 180; e.puertas = { sub: e.puertas.sub }; }

const VE = 3.4;   // lo que se queda en pantalla «Hecho», para que dé tiempo a leerlo
export function pasoAprender(e, dt, m) {
  const r = e.r, s = e.sub, j = e.jugadores[0]; if (e.fase === 'fin') { e.objetivo = { id: 'fin', hecho: 1, total: 1 }; return; } if (!r.lec) empiezaPaso(e, r.ap || 0, m);
  const P = LECCION[r.ap], L = r.lec, u = j.usando && cosaDe(m, j.lugar, j.usando)?.tipo, ultimo = r.ap === LECCION.length - 1;
  // aquí no se pierde, y el barco solo da la avería del paso
  j.aire = Math.max(j.aire, 35); s.desvio *= 0.96; s.bateria = Math.max(s.bateria, 60); s.casco = Math.max(s.casco, 80); e.averias = e.averias.filter((a) => a.id === L.av); if (P.id !== 'hundir') r.off *= 0.97;
  if (e.fase === 'bajada') s.avance = lim(s.avance, 0.05, 0.6); if (e.fase === 'subida' && !(ultimo && L.fin)) s.prof = Math.max(s.prof, 60);
  if (j.estado === 'capullo' && e.t > j.hasta - TIEMPO.capullo + 4) { libera(e, 0, 0, m); if (e.eco.lugar !== 'fuera') { e.eco.meta = null; cambia(e, 'huye'); } }
  if (!L.fin) {
    const l = P.mira(e, j, L, { u, dt, m }); while (L.hecho < l.length && l[L.hecho]) L.hecho++;
    if (L.hecho >= l.length) { L.fin = e.t; L.aviso = ''; P.acaba?.(e, j, L, m); suceso(e, 'leccion', { k: r.ap }); }
  } else if (e.t > L.fin + VE) { if (!ultimo) empiezaPaso(e, r.ap + 1, m); else { e.fase = 'fin'; e.fin = 'arriba'; e.objetivo = { id: 'fin', hecho: 1, total: 1 }; suceso(e, 'fin', { como: 'arriba' }); return; } }
  // si te has ido al otro lado del pozo, primero se vuelve
  const Q = LECCION[r.ap], q = r.lec, fuera = Q.lugar === 'carmela' && j.lugar === 'sub' && !q.fin, dentro = Q.lugar === 'sub' && j.lugar === 'carmela' && !q.fin; if (fuera) q.aviso = 'Baja otra vez por el pozo';
  const d = q.fin ? null : fuera ? cosa('pozo', 'pozo')(e, j, q, m) : dentro ? enCarmela('subida', 'cabo')(e, j, q, m) : Q.donde?.(e, j, q, m) || null; e.objetivo = { id: 'a-' + Q.id, hecho: q.hecho, total: Q.haz.length, k: r.ap, bien: !!q.fin, aviso: q.aviso || '', donde: d && { ...d, x: red(d.x), z: red(d.z) } };
}
