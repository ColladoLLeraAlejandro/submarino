// Submarino, tanda 4: la ESCLUSA de verdad, en gris. Cámara al fondo con la puerta de dentro (corredera), el volante de
// INUNDAR, la PUERTA AL MAR, el agua que sube y baja, el TRAJE colgado y el CARRETE del cable. Todo se pulsa en la escena.
import * as THREE from 'three';
import { placa, nota } from './arte.js';
import { ESCLUSA } from './buzo.js';
import { SUELO_Y, LARGO } from './barco.js';
import { tapar, trajeBuzo, vestirCarrete } from './objetos.js';
import { TENSION } from './tension.js';
const YB = SUELO_Y[1], ALTO = 2.0, Z = 1.5, XC = ESCLUSA.dentro;
const gris = (v, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(v, v, v), roughness: 0.75, metalness: 0.4, ...extra });
const invisible = new THREE.MeshBasicMaterial({ visible: false });

export function montarEsclusa(escena, inter, { miAsiento = () => 0 } = {}) {
  const registra = (m, ud) => { m.userData = { ...m.userData, zona: 'ESCLUSA', ...ud }; inter.push(m); return m; };
  const pon = (m, x, y, z, padre = escena) => { m.position.set(x, y, z); padre.add(m); return m; };
  const caja = (w, h, d, mat, x, y, z, padre) => pon(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y, z, padre);
  const acero = gris(0.42), oscuro = gris(0.22), claro = gris(0.6);

  // mamparo de la cámara con su hueco (0,8 m de ancho, 1,75 de alto, centrado en z 0,1)
  const zh0 = -0.3, zh1 = 0.5, hh = 1.75;
  caja(0.1, ALTO, zh0 + Z, acero, XC, YB + ALTO / 2, (-Z + zh0) / 2);
  caja(0.1, ALTO, Z - zh1, acero, XC, YB + ALTO / 2, (zh1 + Z) / 2);
  caja(0.1, ALTO - hh, zh1 - zh0, acero, XC, YB + hh + (ALTO - hh) / 2, (zh0 + zh1) / 2);
  for (const s of [-1, 1]) caja(0.14, hh, 0.05, claro, XC, YB + hh / 2, s < 0 ? zh0 : zh1);   // marco
  // la hoja corredera: cerrada tapa el hueco; abierta se mete detrás del mamparo hacia babor
  const hoja = new THREE.Group(); pon(hoja, XC - 0.08, YB, 0.1);
  caja(0.05, hh - 0.04, 0.82, gris(0.5, { color: 0x6f7a80 }), 0, hh / 2, 0, hoja);
  const ojo = pon(new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), gris(0.15, { color: 0x203040, metalness: 0.9 })), -0.03, 1.35, 0, hoja); ojo.rotation.y = -Math.PI / 2;
  for (const lado of [-1, 1]) registra(pon(new THREE.Mesh(new THREE.BoxGeometry(0.12, hh, 0.86), invisible), lado * 0.12, hh / 2, 0, hoja), {
    id: 'esclusa-dentro' + (lado < 0 ? '' : '-camara'), cerca: XC + lado * 0.3, accion: (e) => ({ t: 'puertaDentro', v: !e.esclusa.dentro }),
    rotulo: (e) => (e.esclusa.dentro ? 'PUERTA DE DENTRO: abierta. Clic o E para CERRAR' : e.esclusa.agua > 0 ? `PUERTA DE DENTRO: cerrada, la cámara tiene agua (${Math.round(e.esclusa.agua * 100)} %). BOMBA en MÁQUINAS para vaciarla` : 'PUERTA DE DENTRO: cerrada. Clic o E para ABRIR'),
  });
  pon(placa('CÁMARA DE LA ESCLUSA', 0.8, 0.12), XC - 0.06, YB + 1.88, -0.85).rotation.y = -Math.PI / 2;
  { const n = nota(['Para salir: TRAJE, entrar,', 'cerrar esta puerta, INUNDAR (8 s),', 'abrir la PUERTA AL MAR y salir.', 'Para volver: cerrar la de fuera', 'y BOMBA en MÁQUINAS (8 s).'], 0.62, 0.36, { giro: -0.02 }); pon(n, XC - 0.06, YB + 1.25, -0.85).rotation.y = -Math.PI / 2; }

  // volante de INUNDAR (pared de babor de la cámara): se mantiene
  const vol = new THREE.Group(); pon(vol, ESCLUSA.valvula.x, YB + 1.1, -Z + 0.22);
  pon(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 24), gris(1, { color: 0x3a7ab0 })), 0, 0, 0, vol);
  for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3]) pon(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.025, 0.025), gris(1, { color: 0x3a7ab0 })), 0, 0, 0, vol).rotation.z = a;
  registra(pon(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.1, 16), invisible), 0, 0, 0, vol), {
    id: 'inundar', cerca: ESCLUSA.valvula.x, mantener: true, accion: { t: 'inundar' },
    rotulo: (e) => (e.esclusa.dentro ? 'INUNDAR: primero cierra la puerta de dentro' : e.esclusa.agua >= 1 ? 'Cámara INUNDADA: abre la PUERTA AL MAR' : `INUNDAR: mantén clic o E (${Math.round(e.esclusa.agua * 100)} %, hace ruido)`),
  }).rotation.x = Math.PI / 2;
  pon(placa('INUNDAR', 0.4, 0.09), ESCLUSA.valvula.x, YB + 1.42, -Z + 0.16);

  // PUERTA AL MAR (pared de popa): escotilla redonda con volante; abierta se ve el negro de fuera
  const pm = new THREE.Group(); pon(pm, LARGO - 0.03, YB + 0.95, 0); pm.rotation.y = -Math.PI / 2;
  const tapa = pon(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 28), gris(0.32, { metalness: 0.7 })), 0, 0, 0, pm); tapa.rotation.x = Math.PI / 2;
  const negro = pon(new THREE.Mesh(new THREE.CircleGeometry(0.5, 28), new THREE.MeshBasicMaterial({ color: 0x02060a })), 0, 0, -0.02, pm); negro.rotation.y = Math.PI;
  pon(new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 28), oscuro), 0, 0, 0.02, pm);
  registra(pon(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.3), invisible), 0, 0, 0, pm), {
    id: 'puerta-mar', cerca: ESCLUSA.fuera.x, accion: (e) => ({ t: 'puertaFuera', v: !e.esclusa.fuera }),
    rotulo: (e) => (e.esclusa.fuera ? 'PUERTA AL MAR abierta: con el TRAJE, anda hacia ella para SALIR. Clic o E para cerrarla' : e.esclusa.agua < 1 ? 'PUERTA AL MAR: no abre sin INUNDAR la cámara' : 'PUERTA AL MAR: clic o E para ABRIR'),
  });
  pon(placa('PUERTA AL MAR', 0.8, 0.13), LARGO - 0.04, YB + 1.72, 0).rotation.y = -Math.PI / 2;

  // agua de la cámara
  const agua = pon(new THREE.Mesh(new THREE.BoxGeometry(LARGO - XC - 0.06, 1, 2 * Z - 0.1), new THREE.MeshStandardMaterial({ color: 0x1d5a7a, transparent: true, opacity: 0.55, roughness: 0.2 })), (XC + LARGO) / 2, YB, 0);

  // TRAJE colgado: se mantiene 3 s para ponérselo
  const traje = new THREE.Group(); pon(traje, ESCLUSA.traje.x, YB, Z - 0.32);
  const tela = gris(1, { color: 0x8a7a5a, metalness: 0.1 });
  caja(0.42, 0.7, 0.3, tela, 0, 1.05, 0, traje); caja(0.16, 0.6, 0.18, tela, -0.11, 0.42, 0, traje); caja(0.16, 0.6, 0.18, tela, 0.11, 0.42, 0, traje);
  const casco = pon(new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), gris(0.6, { color: 0xa08a4a, metalness: 0.8 })), 0, 1.6, 0, traje);
  pon(new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), gris(0.1, { color: 0x203040, metalness: 0.9 })), 0, 1.6, -0.21, traje).rotation.y = Math.PI;
  if (TENSION) { tapar(...traje.children); traje.add(trajeBuzo()); }
  caja(0.5, 0.05, 0.05, claro, ESCLUSA.traje.x, YB + 1.85, Z - 0.32);
  registra(pon(new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.9, 0.5), invisible), ESCLUSA.traje.x, YB + 0.95, Z - 0.32), {
    id: 'traje', cerca: ESCLUSA.traje.x, mantener: true, accion: { t: 'traje' },
    rotulo: (e) => { const j = e.jugadores[miAsiento()]; if (j?.lleva === 'traje') return 'Llevas el TRAJE: clic o E aquí para quitártelo'; const otro = e.jugadores.find((o) => o.lleva === 'traje'); if (otro) return `El TRAJE lo lleva ${otro.nombre}`; return j?.lleva ? 'TRAJE: deja antes lo que llevas' : `TRAJE: mantén clic o E 3 s para ponértelo (${Math.round((j?.vistiendo || 0) * 100)} %)`; },
  });
  pon(placa('TRAJE', 0.4, 0.1), ESCLUSA.traje.x, YB + 1.98, Z - 0.03).rotation.y = Math.PI;

  // CARRETE del cable: se mantiene para recoger
  const car = new THREE.Group(); pon(car, ESCLUSA.carrete.x, YB + 0.55, Z - 0.38);
  const tambor = pon(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.4, 18), gris(0.3)), 0, 0, 0, car); tambor.rotation.x = Math.PI / 2;
  const vuelta = pon(new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 6, 18), gris(1, { color: 0xb89a50 })), 0, 0, 0, car);
  const mani = pon(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), claro), 0, 0.15, -0.24, car);
  vestirCarrete(car, tambor, vuelta, mani);
  caja(0.5, 0.55, 0.06, oscuro, ESCLUSA.carrete.x, YB + 0.28, Z - 0.12);
  registra(pon(new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.6), invisible), ESCLUSA.carrete.x, YB + 0.55, Z - 0.38), {
    id: 'carrete', cerca: ESCLUSA.carrete.x, mantener: true, accion: (e) => (e.buzo ? { t: 'recoger' } : { t: 'nada' }),
    rotulo: (e) => (!e.buzo ? 'CARRETE DEL CABLE (30 m). Nadie fuera' : e.buzo.estado === 'desmayado' ? `¡${e.jugadores[e.buzo.i].nombre} DESMAYADO! Mantén clic o E: recoges el cable a 2 m/s` : `CARRETE: ${e.jugadores[e.buzo.i].nombre} está fuera. Mantén clic o E para recogerle el cable`),
  });
  pon(placa('CARRETE DEL CABLE', 0.7, 0.1), ESCLUSA.carrete.x, YB + 1.05, Z - 0.03).rotation.y = Math.PI;
  // el cable corre del carrete a la puerta por el techo
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, LARGO - ESCLUSA.carrete.x, 6), gris(1, { color: 0xb89a50 }));
  cable.rotation.z = Math.PI / 2; pon(cable, (ESCLUSA.carrete.x + LARGO) / 2, YB + 1.85, Z - 0.4);

  let antes = 0;
  return {
    animar(e, t) {
      const dt = Math.min(0.1, t - antes || 0); antes = t;
      const es = e.esclusa; if (!es) return;
      hoja.position.z += ((es.dentro ? -0.85 : 0.1) - hoja.position.z) * Math.min(1, dt * 6);
      tapa.rotation.z += ((es.fuera ? -1.6 : 0) - tapa.rotation.z) * Math.min(1, dt * 4);
      tapa.position.x = es.fuera ? -0.45 : 0; negro.visible = es.fuera;
      const h = Math.max(0.001, es.agua * (ALTO - 0.1)); agua.scale.y = h; agua.position.y = YB + h / 2; agua.visible = es.agua > 0.01;
      traje.visible = !e.jugadores.some((j) => j.lleva === 'traje');
      if (e.buzo?.recoge > e.t) { tambor.rotation.y += dt * 4; vuelta.rotation.z += dt * 4; mani.rotation.x += dt * 4; }
      vol.rotation.z = es.agua * Math.PI * 4;
    },
  };
}
