// Submarino, tanda 1: los objetos nuevos del escenario, en gris (sin arte todavía).
// Taquilla de repuestos y caja de señuelos (SONAR), cuadro de fusibles, palanca de posar y tubo de bengalas (TIMÓN),
// anillas del lastre, manivela de la batería y tubo de señuelos (MÁQUINAS). Cada uno lleva su placa y su nota pegada.
// Cada pieza pulsable lleva en userData: id, accion (o función del estado), rotulo, sala y cerca (x a la que hay que estar).
import * as THREE from 'three';
import { placa, nota } from './arte.js';
import { ALMACEN, DA, PUNTOS, SIS5, GRACIA, LEVANTA, girando } from './logica.js';
import { SUELO_Y, LARGO } from './barco.js';
import { vestir } from './objetos.js';
const YB = SUELO_Y[1], YT = SUELO_Y[2], ZS = 0.45; // suelo de abajo, suelo de la torreta, pared de la sentina

const gris = (v, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(v, v, v), roughness: 0.75, metalness: 0.25, ...extra });
const NOMBRE = { motor: 'MOTOR', sonar: 'SONAR', luces: 'LUCES', brazo: 'BRAZO', bomba: 'BOMBA' };

export function montarTrucos(escena, inter, { ANCHO = 3, miAsiento = () => 0 } = {}) {
  const Z = ANCHO / 2;
  const pon = (m, x, y, z, padre = escena) => { m.position.set(x, y, z); padre.add(m); return m; };
  const caja = (w, h, d, mat, x, y, z, padre) => pon(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z, padre);
  const cil = (r, h, mat, x, y, z, padre, seg = 16) => pon(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat), x, y, z, padre);
  const registra = (m, ud) => { m.userData = { ...m.userData, ...ud }; inter.push(m); return m; };
  const pegar = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; escena.add(m); return m; };
  const BABOR = 0, ESTRIBOR = Math.PI;
  // grupo pegado a una pared: z local 0 en la pared y + hacia dentro de la sala; x local + hacia popa en babor
  const pared = (x, lado, y = 0, z = Z) => { const g = new THREE.Group(); g.position.set(x, y, lado * z); g.rotation.y = lado < 0 ? 0 : Math.PI; escena.add(g); return g; };
  const enG = (g, m, x, y, z) => { m.position.set(x, y, z); g.add(m); return m; }; // hacia dónde miran las caras: babor (z −) mira a +z; estribor mira a −z
  const yoLlevo = (e) => e.jugadores[miAsiento()]?.lleva;
  const M = { cuerpo: gris(0.42), oscuro: gris(0.2), claro: gris(0.62), rojo: gris(1, { color: 0xc0463a }), ambar: gris(1, { color: 0xd89a3a }) };
  const anim = [];

  // ---------- CAMAROTE: taquilla con fusibles y bengalas, contra estribor ----------
  {
    const x0 = (ALMACEN.fusibles + ALMACEN.bengalas) / 2, g = pared(x0, 1, 0, Z - 0.02), lx = (x) => -(x - x0); // en estribor, x local al revés
    // armario abierto por delante: fondo, costados, techo, tabique y baldas; se ven las existencias
    caja(1.6, 1.7, 0.03, M.cuerpo, 0, 0.85, 0.015, g);
    for (const dx of [-0.8, 0, 0.8]) caja(0.04, 1.7, 0.42, M.cuerpo, dx, 0.85, 0.21, g);
    for (const y of [0.02, 0.55, 1.15, 1.7]) caja(1.6, 0.04, 0.42, M.oscuro, 0, y, 0.21, g);
    enG(g, placa('TAQUILLA DE REPUESTOS', 1.5, 0.22), 0, 1.84, 0.43);
    const comp = (h, x, item, texto) => {
      const [el, un] = h === 'bengalas' ? ['la', 'una'] : ['el', 'un'];
      // el hueco entero se puede apuntar (invisible); dentro se ven las existencias
      registra(caja(0.74, 0.56, 0.06, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), lx(x), 0.86, 0.38, g), {
        id: 'almacen-' + h, sala: 0, cerca: ALMACEN[h],
        accion: (e) => (yoLlevo(e) === DA[h] || (h === 'fusibles' && yoLlevo(e) === 'cuchara') ? { t: 'dejar', h } : { t: 'coger', h }),
        rotulo: (e) => {
          const ll = yoLlevo(e);
          if (ll === DA[h] || (h === 'fusibles' && ll === 'cuchara')) return `Devolver ${ll === 'cuchara' ? 'la cuchara' : el + ' ' + item} aquí`;
          if (ll) return 'Llevas las manos ocupadas: deja antes lo que llevas';
          if (e.stock[h] > 0) return `Coger ${un} ${item.toUpperCase()} (quedan ${e.stock[h]})`;
          return h === 'fusibles' ? 'No quedan fusibles: coger la CUCHARA para puentear (a veces prende fuego)' : `No quedan ${h}`;
        },
      });
      const piezas = [];
      for (let n = 0; n < (h === 'fusibles' ? 4 : 2); n++) piezas.push(h === 'fusibles' ? vestir(cil(0.035, 0.16, M.ambar, lx(x) - 0.24 + n * 0.16, 0.65, 0.22, g), 'fusible') : vestir(cil(0.03, 0.42, M.rojo, lx(x) - 0.12 + n * 0.24, 0.78, 0.22, g), 'bengala'));
      const cuchara = h === 'fusibles' ? caja(0.28, 0.012, 0.05, M.claro, lx(x), 0.58, 0.3, g) : null;
      enG(g, nota(texto, 0.62, 0.3), lx(x), 1.4, 0.43);
      anim.push((e) => { piezas.forEach((p, n) => { p.visible = n < e.stock[h]; }); if (cuchara) cuchara.visible = e.stock.fusibles === 0 && !e.jugadores.some((j) => j.lleva === 'cuchara'); });
    };
    comp('fusibles', ALMACEN.fusibles, 'fusible', ['FUSIBLES de repuesto', '→ cuadro de la SENTINA']);
    comp('bengalas', ALMACEN.bengalas, 'bengala', ['BENGALAS', '→ TORRETA (escala)']);
  }
  // ---------- BODEGA: caja de señuelos en el suelo, contra estribor ----------
  {
    const x = ALMACEN.senuelos, g = pared(x, 1, YB);
    const c = registra(caja(0.6, 0.42, 0.5, gris(0.5, { color: 0x6b5a45 }), 0, 0.21, 0.4, g), {
      id: 'almacen-senuelos', sala: 0, cerca: x,
      accion: (e) => (yoLlevo(e) === 'senuelo' ? { t: 'dejar', h: 'senuelos' } : { t: 'coger', h: 'senuelos' }),
      rotulo: (e) => (yoLlevo(e) === 'senuelo' ? 'Devolver el señuelo a la caja' : yoLlevo(e) ? 'Llevas las manos ocupadas' : e.stock.senuelos > 0 ? `Coger un SEÑUELO (quedan ${e.stock.senuelos}): se dispara por el tubo de MÁQUINAS (popa, arriba)` : 'No quedan señuelos'),
    });
    vestir(c, 'cajaSenuelos');
    const latas = [0, 1].map((n) => vestir(cil(0.08, 0.22, M.claro, -0.12 + n * 0.24, 0.53, 0.3, g), 'senuelo'));
    const n = nota(['SEÑUELOS', 'llévalo a popa:', 'tubo de MÁQUINAS'], 0.5, 0.3); n.rotation.x = -Math.PI / 2; n.position.set(0, 0.215, 0.16); c.add(n);
    enG(g, placa('SEÑUELOS  (E)', 0.9, 0.18), 0, 0.95, 0.02);
    anim.push((e) => latas.forEach((l, k) => { l.visible = k < e.stock.senuelos; }));
  }

  // ---------- SENTINA: cuadro de fusibles en la pared de estribor del tubo, a la altura de quien va a gatas ----------
  {
    const g = pared(PUNTOS.cuadro, 1, YB, ZS), y0 = 0.42;
    vestir(caja(1.05, 0.5, 0.06, M.cuerpo, 0, y0, 0.03, g), 'cuadro');
    enG(g, placa('CUADRO DE FUSIBLES', 0.9, 0.12), 0, y0 + 0.33, 0.07);
    enG(g, nota(['Si se apaga un piloto:', 'repuesto en la taquilla', 'del CAMAROTE'], 0.42, 0.24, { giro: -0.03 }), 0.78, y0 + 0.05, 0.01);
    SIS5.forEach((k, i) => {
      const zocalo = registra(caja(0.15, 0.3, 0.05, M.oscuro, -0.4 + i * 0.2, y0, 0.08, g), {
        id: 'fus-' + k, sala: 3, cerca: PUNTOS.cuadro, accion: { t: 'fusible', k },
        rotulo: (e) => {
          if (e.fusibles[k]) return `Fusible de ${NOMBRE[k]}: bien`;
          const ll = yoLlevo(e);
          if (ll === 'fusible') return `Poner el fusible de ${NOMBRE[k]}`;
          if (ll === 'cuchara') return `Puentear ${NOMBRE[k]} con la cuchara (puede prender fuego)`;
          return `¡FUSIBLE DE ${NOMBRE[k]} FUNDIDO! Trae un repuesto de la taquilla del CAMAROTE`;
        },
      });
      vestir(zocalo, 'zocalo');
      const fus = vestir(cil(0.03, 0.16, M.ambar, 0, 0.02, 0.05, zocalo), 'fusible');
      const piloto = pon(new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3fcf73 })), 0, 0.11, 0.04, zocalo);
      const et = placa(NOMBRE[k], 0.17, 0.06, { letra: 0.7 }); et.position.set(0, -0.11, 0.03); zocalo.add(et);
      anim.push((e, t) => {
        const ok = !!e.fusibles[k];
        fus.visible = ok; piloto.material.color.set(ok ? 0x3fcf73 : Math.sin(t * 8) > 0 ? 0xff3020 : 0x401008);
      });
    });
  }
  // ---------- TIMÓN: palanca de POSAR, de pie junto al puesto ----------
  {
    const x = 10.55;
    vestir(caja(0.16, 0.9, 0.16, M.oscuro, x, 0.45, -Z + 0.55), 'poste');
    const eje = new THREE.Group(); eje.position.set(x, 0.92, -Z + 0.55); escena.add(eje);
    const brazo = cil(0.025, 0.5, M.claro, 0, 0.25, 0, eje);
    const pomo = registra(pon(new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), M.ambar), 0, 0.52, 0, eje), {
      id: 'posar', sala: 1, accion: { t: 'posar' },
      rotulo: (e) => (e.mando.posar ? 'Palanca POSAR: despegar del fondo' : 'Palanca POSAR: bajar despacio y quedarse en el fondo (con todo apagado, la criatura se aburre antes)'),
    });
    pegar(nota(['POSAR: abajo =', 'quietos en el fondo.', 'Con todo apagado', 'la criatura se', 'aburre antes'], 0.4, 0.44), x, 0.52, -Z + 0.64, BABOR);
    anim.push((e) => { eje.rotation.x = e.mando.posar ? 0.9 : -0.35; });
  }
  // ---------- TORRETA: lanzabengalas, en estribor; el tubo sale por el techo ----------
  {
    const x = PUNTOS.bengala, ZT = 1.0;
    vestir(cil(0.09, 0.9, M.cuerpo, x, YT + 1.35 + 0.45, ZT - 0.35), 'tuboLanza');
    const recamara = registra(caja(0.3, 0.3, 0.3, M.oscuro, x, YT + 1.2, ZT - 0.35), {
      id: 'bengala', sala: 4, cerca: PUNTOS.bengala, accion: { t: 'bengala' },
      rotulo: (e) => (e.bengala ? `Bengala ardiendo fuera (${Math.max(0, e.bengala.hasta - e.t).toFixed(0)} s)` : yoLlevo(e) === 'bengala' ? 'DISPARAR LA BENGALA: 20 s de luz, la criatura huye (luego vuelve)' : 'LANZABENGALAS: trae una bengala de la taquilla del CAMAROTE'),
    });
    vestir(recamara, 'recamara');
    const tapa = caja(0.26, 0.04, 0.26, gris(1, { color: 0xc0463a }), 0, 0.17, 0, recamara);
    const brillo = new THREE.PointLight(0xff5030, 0, 3, 1.5); brillo.position.set(x, YT + 1.6, ZT - 0.6); escena.add(brillo);
    pegar(placa('TORRETA: LANZABENGALAS', 0.9, 0.13), x, YT + 1.5, ZT - 0.52, ESTRIBOR);
    pegar(nota(['Mete aquí la bengala', '(de la taquilla del', 'CAMAROTE). La criatura', 'huye 20 s'], 0.5, 0.3, { giro: 0.03 }), x, YT + 0.8, ZT - 0.52, ESTRIBOR);
    anim.push((e, t) => { brillo.intensity = e.bengala ? 2 + Math.sin(t * 20) * 0.8 : 0; tapa.material.emissive.set(e.bengala ? 0x802010 : 0); });
  }

  // ---------- SENTINA: trampilla del lastre con sus anillas, en el suelo del tubo ----------
  {
    const x = PUNTOS.anillas;
    const tr = registra(caja(0.9, 0.03, 0.7, M.oscuro, x, YB + 0.015, 0), {
      id: 'soltar', sala: 3, cerca: x, accion: { t: 'soltar' },
      rotulo: (e) => (e.pesas > 0 ? `SOLTAR UNA PESA DE LASTRE: subís 30 m de golpe, con estruendo (quedan ${e.pesas})` : 'Ya no quedan pesas de lastre'),
    });
    vestir(tr, 'trampilla');
    const anillas = [0, 1, 2, 3].map((n) => { const a = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 8, 18), M.claro); a.rotation.x = Math.PI / 2; a.position.set(0.12 + (n % 2) * 0.2, 0.03, -0.12 + Math.floor(n / 2) * 0.24); tr.add(a); return a; });
    const n = nota(['LASTRE: tira de una anilla:', 'SUBÍS 30 m DE GOLPE', 'para huir. ¡Mucho ruido!'], 0.8, 0.32); n.rotation.x = -Math.PI / 2; n.rotation.z = Math.PI / 2; n.position.set(-0.3, 0.02, 0); tr.add(n);
    pegar(placa('PESAS DE LASTRE ↓', 0.6, 0.12), x, YB + 0.62, -ZS + 0.01, BABOR);
    anim.push((e) => anillas.forEach((a, k) => { a.visible = k < e.pesas; }));
  }
  // ---------- MÁQUINAS: manivela de la batería, en babor antes del puesto ----------
  {
    const x = PUNTOS.manivela;
    caja(0.4, 0.5, 0.2, M.cuerpo, x, 1.0, -Z + 0.1);
    const rueda = new THREE.Group(); rueda.position.set(x, 1.0, -Z + 0.26); escena.add(rueda);
    const aro = pon(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 24), gris(0.62, { emissive: 0x000000 })), 0, 0, 0, rueda);
    const disco = registra(pon(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), gris(0.3)), 0, 0, -0.02, rueda), {
      id: 'manivela', sala: 2, cerca: x, accion: { t: 'manivela', dur: 0.5 }, mantener: true,
      rotulo: (e) => (e.apagon != null ? `¡APAGÓN! Mantén el clic (o E) y gira: ${Math.max(0, GRACIA - (e.t - e.apagon)).toFixed(0)} s, hasta el ${LEVANTA} %` : `MANIVELA DE LA BATERÍA (${Math.round(e.bateria)} %): mantén el clic o E para cargar. Hace ruido`),
    });
    disco.rotation.x = Math.PI / 2;
    for (const a of [0, Math.PI / 2]) { const r = caja(0.4, 0.03, 0.03, M.claro, 0, 0, 0, rueda); r.rotation.z = a; }
    const mango = cil(0.03, 0.18, gris(1, { color: 0xc0463a }), 0.18, 0, 0.1, rueda); mango.rotation.x = Math.PI / 2;
    pegar(placa('MANIVELA', 0.5, 0.13), x, 1.42, -Z + 0.02, BABOR);
    pegar(nota(['Batería a cero:', `${GRACIA} s para girar`, 'Mantén clic o E'], 0.42, 0.28), x, 0.55, -Z + 0.02, BABOR);
    anim.push((e, t, dt) => { if (girando(e)) rueda.rotation.z -= dt * 6; const luce = e.apagon != null && Math.sin(t * 6) > 0; aro.material.emissive.set(luce ? 0xffa020 : 0x000000); mango.material.emissive?.set(luce ? 0x802010 : 0x000000); });
  }
  // ---------- MÁQUINAS: tubo de señuelos, en el mamparo de popa ----------
  {
    const x = LARGO - 0.3;
    const tubo = vestir(cil(0.13, 0.6, M.cuerpo, x, 0.6, 0.6), 'tuboSenuelos'); tubo.rotation.z = Math.PI / 2;
    const tapa = registra(cil(0.15, 0.06, M.rojo, x - 0.32, 0.6, 0.6), {
      id: 'senuelo', sala: 2, cerca: PUNTOS.tubo, accion: { t: 'senuelo' },
      rotulo: (e) => (e.senuelo ? `Señuelo sonando fuera (${Math.max(0, e.senuelo.hasta - e.t).toFixed(0)} s)` : yoLlevo(e) === 'senuelo' ? 'DISPARAR EL SEÑUELO: suena 30 s detrás del barco y se lleva a la criatura' : 'Tubo de SEÑUELOS: trae uno de la caja de la BODEGA (proa, abajo)'),
    });
    tapa.rotation.z = Math.PI / 2;
    const p = placa('TUBO DE SEÑUELOS', 0.62, 0.12); p.position.set(LARGO - 0.02, 0.92, 0.62); p.rotation.y = -Math.PI / 2; escena.add(p);
    const n = nota(['Con un señuelo en la mano:', 'clic en la tapa roja.', 'Suena 30 s lejos y', 'se lleva a la criatura'], 0.46, 0.34); n.position.set(LARGO - 0.02, 0.5, 0.0); n.rotation.y = -Math.PI / 2; escena.add(n);
  }

  // lo que llevas en la mano (las herramientas nuevas), abajo a la derecha de la vista
  const mano = {
    fusible: (() => { const m = vestir(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 12), M.ambar), 'fusible'); m.rotation.z = 1.2; return m; })(),
    cuchara: (() => { const g = new THREE.Group(); caja(0.3, 0.015, 0.04, M.claro, 0, 0, 0, g); const c = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6), M.claro); c.scale.y = 0.3; c.position.x = 0.17; g.add(c); g.rotation.y = 0.6; return g; })(),
    bengala: (() => { const m = vestir(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 12), M.rojo), 'bengala'); m.rotation.z = 0.5; return m; })(),
    senuelo: vestir(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 14), M.claro), 'senuelo'),
  };
  let antes = 0;
  return {
    mano,
    animar(e, t) { const dt = Math.min(0.1, t - antes || 0); antes = t; for (const f of anim) f(e, t, dt); },
  };
}
