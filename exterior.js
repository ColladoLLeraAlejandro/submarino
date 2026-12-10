// Submarino, tanda 4: fuera, en gris. El fondo, el pecio (el casco del carguero, con su puerta a estribor), el submarino,
// el cable, el foco del barco, las bengalas y la nube de fango que deja la criatura al irse (a ella nunca se la ve).
// Se ve de dos maneras: con los ojos del buzo (linterna de 6 m, aire en la muñeca: hay que bajar la vista) y por el
// PERISCOPIO de la torreta. Mundo: x hacia delante, y = −profundidad, z de lado.
import * as THREE from 'three';
import { ancla, suelo, PECIO, BUZO, vista } from './buzo.js';
import { fondoNat, fondo, sistemas } from './logica.js';
import { MAR, BARCO, barcoFuera, ojosFuera, OJOS_SIEMPRE, montarAgua, montarCielo, montarNieve, montarGigante, haz } from './mar.js';
import { montarPecio, montarCajas } from './pecio.js';

// Arte de la sesión «mar» (dirección D): el agua azul y enorme, el fondo con relieve y el barco de hojalata, en mar.js.
import { luz, conMiedo } from './miedo.js';
import { TENSION } from './tension.js';
import { montarAbismo } from './abismo.js';
const NEGRO = MAR.niebla, LF = luz('fuera'), K_AMB = 0.35 * (LF?.ambiente ?? 1), K_CERCA = 7 * (LF?.cerca ?? 1);
export function montarExterior() {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(MAR.abajo); conMiedo(escena, 'fuera');
  const cielo = montarCielo(escena), nieve = montarNieve(escena), gigante = montarGigante(escena);
  const niebla = new THREE.Fog(NEGRO, 0.5, BUZO.linterna + 1);
  escena.fog = niebla;
  const cam = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
  const ambiente = new THREE.HemisphereLight(0x2a5578, 0x020406, 0.35); escena.add(ambiente);
  // que el fondo se lea cerca (arreglo de la sesión del pecio): un resplandor azul suave alrededor de quien mira, que se
  // acaba a los 14 m (lo lejano sigue negro), y la luz ámbar de los ojos de buey cayendo al fondo bajo el submarino
  const cerca = new THREE.PointLight(0x7fb0d8, 7, 14, 1.1); escena.add(cerca);
  const gris = (v, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(v, v, v), roughness: 0.95, metalness: 0.05, ...extra });
  const brillo = (color, tam) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(tam); return s; };

  let hecho = null, pintaCajas = null, abismo = null;   // el fondo depende de la semilla de la inmersión: se monta la primera vez
  function montarFondo(e) {
    hecho = e.sem;
    montarAgua(escena, e.sem);    // el fondo sale de fondoNat() (las reglas): mar.js
    montarPecio(escena, e.sem);   // el carguero hundido, partido en dos (pecio.js)
    pintaCajas = montarCajas(escena, e.cajas);   // las cajas del juego, donde las tiene logica.js
    if (TENSION) { abismo?.quitar(); abismo = montarAbismo(escena, e.sem); }   // sitios reconocibles camino del pecio y luz viva (abismo.js)
  }
  function texto(t) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#3a3a36'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#d8d2b8'; g.font = 'bold 58px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 64); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }

  // el submarino: el juguete de hojalata por fuera (mar.js), con las medidas del de dentro
  const sub = new THREE.Group(); escena.add(sub);
  const barco = barcoFuera(); sub.add(barco); const B = barco.userData; let ojosPuestos = false;   // los ojos de buey: donde los puso casco.js por dentro
  const luzEscotilla = brillo(0xffd890, 2.4); luzEscotilla.position.set(BARCO.puerta.x - 0.15, BARCO.puerta.y + 1.15, 0.75); sub.add(luzEscotilla);
  const bajoBarco = new THREE.PointLight(LF?.colorBajo ?? 0xffb060, 10 * (LF?.bajoBarco ?? 1), 13, 1.2); bajoBarco.position.set(0, -2.2, 0); sub.add(bajoBarco);
  const farol = new THREE.PointLight(0xffc070, 0, 9, 1.3); farol.position.set(BARCO.puerta.x - 0.6, BARCO.puerta.y + 1.0, 0.7); sub.add(farol);
  const foco = new THREE.SpotLight(0xfff0d0, 0, 45, 0.55, 0.5, 1.2); foco.position.set(10.7, -0.95, 0); sub.add(foco); sub.add(foco.target); foco.target.position.set(22, -8, 0);
  const faro = brillo(0xfff0c8, 5); faro.position.set(10.75, -0.95, 0); sub.add(faro);
  const hazFoco = haz(26, 6.5, 0.05, 0xfff0d0); hazFoco.position.copy(foco.position); hazFoco.lookAt(foco.position.clone().multiplyScalar(2).sub(foco.target.position)); sub.add(hazFoco);
  // la bengala, encima del barco
  const bengala = new THREE.PointLight(0xff5040, 0, 90, 1.1); escena.add(bengala);
  const bengalaB = brillo(0xff6040, 6); escena.add(bengalaB);
  // el buzo visto desde fuera (por el periscopio): traje, casco y su linterna
  const buzo = new THREE.Group(); escena.add(buzo);
  // (tripulantes: el muñeco es el que eligió ese jugador, de buzo; si no llega, el de gris de la tanda 4)
  const buzoGris = new THREE.Group(); buzo.add(buzoGris);
  { const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.0, 4, 10), gris(0.5, { color: 0x8a7a5a })); t.position.y = 0.8; buzoGris.add(t);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), gris(0.6, { color: 0xa08a4a, metalness: 0.7 })); h.position.y = 1.65; buzoGris.add(h); }
  let figuraPuesta = null;
  // el reflejo de su propia linterna en el muñeco, para que se le vea por el periscopio
  const reflejo = new THREE.PointLight(0xfff4dc, 0, 4, 1.2); reflejo.position.set(0.4, 2.4, 0); buzo.add(reflejo);
  const linternaB = new THREE.SpotLight(0xfff4dc, 0, BUZO.linterna + 2, 0.5, 0.6, 1.4); linternaB.position.set(0, 1.6, 0); buzo.add(linternaB);
  const hazB = haz(7, 2.2, 0.07, 0xfff4dc); hazB.position.set(0.3, 1.6, 0); hazB.lookAt(-3.7, 2.6, 0); buzo.add(hazB); buzo.add(linternaB.target); linternaB.target.position.set(4, 0.6, 0);
  const linternaBb = brillo(0xfff4dc, 0.9); linternaBb.position.set(0.3, 1.6, 0); buzo.add(linternaBb);
  // la linterna propia (la llevas en el casco) y la muñeca con el manómetro: solo se ve bajando la vista
  const linterna = new THREE.SpotLight(0xfff4dc, 0, BUZO.linterna + 1.5, 0.48, 0.55, 1.3); cam.add(linterna); cam.add(linterna.target); linterna.target.position.set(0, -0.3, -4); escena.add(cam);
  // el haz de la propia linterna (va en el casco, un poco por encima y a la derecha de los ojos)
  const hazYo = haz(8, 2.6, 0.022, 0xfff4dc); hazYo.position.set(0.04, 0.06, 0.5); hazYo.rotation.x = -0.04; cam.add(hazYo); hazYo.visible = false; const HAZ_PROPIO = !!globalThis.__hazPropio;   // (con los ojos del buzo no se pinta: dejaba un círculo oscuro; la luz ya se ve en la nieve y el suelo)
  const cuerpo = new THREE.Group(); escena.add(cuerpo);
  const lienzoM = document.createElement('canvas'); lienzoM.width = lienzoM.height = 256; const texM = new THREE.CanvasTexture(lienzoM); texM.colorSpace = THREE.SRGBColorSpace;
  const munyeca = new THREE.Group(); munyeca.position.set(0.12, -0.62, -0.42); cuerpo.add(munyeca);
  { const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.5, 10), gris(0.5, { color: 0x8a7a5a, fog: false })); brazo.rotation.x = Math.PI / 2; brazo.position.z = 0.18; munyeca.add(brazo);
    const esfera = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 24), [gris(0.4, { fog: false }), new THREE.MeshBasicMaterial({ map: texM, fog: false }), gris(0.4, { fog: false })]); esfera.position.y = 0.08; esfera.rotation.y = Math.PI; munyeca.add(esfera); }
  const luzMunyeca = new THREE.PointLight(0xffe8c0, 0.25, 1.2); luzMunyeca.position.set(0.1, -0.35, -0.3); cuerpo.add(luzMunyeca);
  let aireVisto = -1;
  function pintarManometro(aire) {
    const v = Math.ceil(aire); if (v === aireVisto) return; aireVisto = v;
    const g = lienzoM.getContext('2d'); g.fillStyle = '#e8e2cc'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#b8382c'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 110, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * (30 / BUZO.aire)); g.fill();
    for (let k = 0; k <= 5; k++) { const a = Math.PI * 0.75 + Math.PI * 1.5 * (k / 5); g.strokeStyle = '#222'; g.lineWidth = 5; g.beginPath(); g.moveTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); g.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116); g.stroke(); }
    const a = Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, aire / BUZO.aire));
    g.strokeStyle = '#111'; g.lineWidth = 8; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.stroke();
    g.fillStyle = '#111'; g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(`${v} s`, 128, 200); g.font = 'bold 26px system-ui, sans-serif'; g.fillText('AIRE', 128, 92);
    texM.needsUpdate = true;
  }
  // el cable, del submarino al buzo, colgando un poco
  const N = 24, cableG = new THREE.BufferGeometry(); cableG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const cable = new THREE.Line(cableG, new THREE.LineBasicMaterial({ color: 0xc8a860 })); cable.frustumCulled = false; escena.add(cable);
  // la nube de fango que deja la criatura al huir de la bengala (a ella no se la ve nunca)
  const fango = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ color: 0x5a4a34, transparent: true, opacity: 0, depthWrite: false, roughness: 1 })); escena.add(fango);
  let bengalaVista = null, nube = null;

  return {
    // modo: 'buzo' (con sus ojos: yo.fx, yo.fz, yo.rot, yo.mira) o 'peri' (por el periscopio: yo.prot, yo.pmira)
    // gente: { figura(i) → el tripulante del jugador i, voz(i) → 0..1 }
    pintar(r, e, yo, modo, t, aspecto, gente = null) {
      if (hecho !== e.sem) montarFondo(e);
      pintaCajas(e.cajas);
      if (!ojosPuestos) { ojosPuestos = true; sub.add(ojosFuera(globalThis.__casco?.ojos?.length ? globalThis.__casco.ojos : OJOS_SIEMPRE)); }
      const s = e.sub, en = sistemas(e);
      sub.position.set(s.x, -s.y, 0); sub.rotation.z = Math.max(-0.12, Math.min(0.12, -s.vy * 0.05));
      const luces = en.luces >= 1 && !e.apagado;
      foco.intensity = luces ? 60 : 0; faro.visible = luces;
      const abierta = !!e.esclusa?.fuera; luzEscotilla.visible = abierta; farol.intensity = abierta ? 14 : 3; B.farol.material.color.setHex(abierta ? 0xffd890 : 0x8a6a40);
      B.tapa.rotation.y = abierta ? -1.9 : 0; B.hueco.material.color.setHex(abierta ? 0x0a1218 : 0xefe3bf); B.hueco.visible = abierta;
      for (const h of B.helices) h.rotation.x += Math.min(0.2, Math.abs(s.vx) * 0.15 + 0.004); B.llave.rotation.y = t * 0.4;
      hazFoco.visible = luces; B.foco.material.color.setHex(luces ? 0xfff0d0 : 0x22282a);
      // bengala: 20 s de luz roja; la criatura huye y deja una nube de fango
      if (e.bengala) {
        if (bengalaVista !== e.bengala.hasta) { bengalaVista = e.bengala.hasta; const d = Math.hypot(e.bicho.x - s.x, e.bicho.y - s.y); if (d < 90) nube = { x: e.bicho.x, y: e.bicho.y, z: (e.sem % 2 ? 1 : -1) * 6, t }; }
        const resta = e.bengala.hasta - e.t, f = Math.min(1, resta / 3) * (0.85 + Math.random() * 0.3);
        bengala.intensity = 900 * f; bengala.position.set(s.x + 6, -s.y + 14 - (BUZO_BENGALA_CAE * (20 - resta)), 0); bengalaB.position.copy(bengala.position); bengalaB.visible = true;
      } else { bengala.intensity = 0; bengalaB.visible = false; }
      if (nube) { const k = (t - nube.t) / 7; if (k > 1) nube = null; else { fango.position.set(nube.x, -nube.y, nube.z); fango.scale.setScalar(2 + k * 9); fango.material.opacity = 0.55 * (1 - k); } }
      fango.visible = !!nube;
      // el buzo: con sus ojos, o visto desde fuera
      const b = e.buzo, yoBuzo = modo === 'buzo';
      buzo.visible = !!b && !yoBuzo;
      if (b) {
        const bx = yoBuzo ? yo.fx : b.x, bz = yoBuzo ? yo.fz : b.z, by = yoBuzo ? -(yo.fy ?? b.y) : -b.y;
        buzo.position.set(bx, by, bz); buzo.rotation.y = -(b.rot ?? 0); buzo.rotation.z = b.estado === 'desmayado' ? 1.4 : 0;
        linternaB.intensity = b.luz ? 30 : 0; linternaBb.visible = b.luz; hazB.visible = b.luz && !yoBuzo;
        const f = !yoBuzo && gente ? gente.figura(b.i) : null;
        if (f !== figuraPuesta) { if (figuraPuesta) buzo.remove(figuraPuesta); if (f) buzo.add(f); figuraPuesta = f; }
        buzoGris.visible = !f; reflejo.intensity = f && b.luz ? 5 : 0;
        if (f) f.userData.animar(t, b.estado === 'desmayado' ? 'tosiendo' : 'buzo', b.estado === 'desmayado' ? 0 : gente.voz(b.i), { fuera: true });
        const A = ancla(e), pa = cableG.attributes.position, d = Math.hypot(bx - A.x, by + A.y, bz - A.z);
        const comba = Math.max(0, BUZO.cable - d) * 0.25;
        for (let k = 0; k < N; k++) { const f = k / (N - 1); pa.setXYZ(k, A.x + (bx - A.x) * f, -A.y + (by + 1.2 + A.y) * f - Math.sin(f * Math.PI) * comba, A.z + (bz - A.z) * f); }
        pa.needsUpdate = true; cable.visible = b.cable;
      } else cable.visible = false;
      // la cámara
      cam.aspect = aspecto;
      if (yoBuzo && b) {
        cam.fov = 70; cam.position.set(yo.fx, -(yo.fy ?? b.y) + (b.estado === 'desmayado' ? 0.3 : 1.65), yo.fz);
        cam.rotation.order = 'YXZ'; cam.rotation.y = -yo.rot - Math.PI / 2; cam.rotation.x = b.estado === 'desmayado' ? 0.6 : (yo.mira || 0); cam.rotation.z = Math.sin(t * 0.9) * 0.015;
        linterna.intensity = b.luz ? 40 : 0; ambiente.intensity = K_AMB; hazYo.visible = HAZ_PROPIO && b.luz && b.estado !== 'desmayado';
        cuerpo.visible = true; cuerpo.position.copy(cam.position); cuerpo.rotation.set(0, cam.rotation.y, 0);
        pintarManometro(b.aire);
        // la linterna alumbra 6 m; más allá el agua azul se come las formas poco a poco (lo que tiene luz propia se ve de lejos)
        niebla.near = b.estado === 'desmayado' ? 0.5 : 2; niebla.far = b.estado === 'desmayado' ? 2 : vista(e) + 22;
      } else {   // periscopio: desde lo alto de la torreta, mirando alrededor
        cam.fov = 42; cam.position.set(s.x + BARCO.torreta + 0.6, -s.y + BARCO.eje + BARCO.R + 4.9, 0.1);   // en la cabeza del periscopio, por encima de la barandilla
        cam.rotation.order = 'YXZ'; cam.rotation.y = -(yo.prot ?? 0) - Math.PI / 2; cam.rotation.x = yo.pmira ?? -0.25; cam.rotation.z = 0;
        linterna.intensity = 0; cuerpo.visible = false; ambiente.intensity = K_AMB * (TENSION ? 2.2 : 1); hazYo.visible = false;
        niebla.near = 1; niebla.far = e.bengala ? 80 : luces ? 40 : 22;
      }
      cam.updateProjectionMatrix();
      cerca.position.set(cam.position.x, cam.position.y + 2.5, cam.position.z); cerca.intensity = yoBuzo ? K_CERCA : 0;
      cielo.position.copy(cam.position); nieve(cam.position, t); gigante(sub.position, t);
      abismo?.animar(cam, t, r.domElement.height, yoBuzo && !!b && b.estado === 'fuera');
      r.render(escena, cam);
    },
  };
}
const BUZO_BENGALA_CAE = 0.5;   // la bengala cae medio metro por segundo
export { suelo };
