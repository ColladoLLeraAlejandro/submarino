// Submarino, tanda 4: fuera, en gris. El fondo, el pecio (el casco del carguero, con su puerta a estribor), el submarino,
// el cable, el foco del barco, las bengalas y la nube de fango que deja la criatura al irse (a ella nunca se la ve).
// Se ve de dos maneras: con los ojos del buzo (linterna de 6 m, aire en la muñeca: hay que bajar la vista) y por el
// PERISCOPIO de la torreta. Mundo: x hacia delante, y = −profundidad, z de lado.
import * as THREE from 'three';
import { ancla, suelo, PECIO, BUZO, vista } from './buzo.js';
import { fondoNat, fondo, sistemas } from './logica.js';

const NEGRO = 0x02070a;
export function montarExterior() {
  const escena = new THREE.Scene();
  escena.background = new THREE.Color(NEGRO);
  const niebla = new THREE.Fog(NEGRO, 0.5, BUZO.linterna + 1);
  escena.fog = niebla;
  const cam = new THREE.PerspectiveCamera(70, 1, 0.05, 400);
  const ambiente = new THREE.AmbientLight(0x6a8a9a, 0.06); escena.add(ambiente);
  const gris = (v, extra = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(v, v, v), roughness: 0.95, metalness: 0.05, ...extra });
  const brillo = (color, tam) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(tam); return s; };

  let hecho = null;   // el fondo depende de la semilla de la inmersión: se monta la primera vez
  function montarFondo(sem) {
    hecho = sem;
    const X0 = -20, X1 = 420, Z0 = -60, Z1 = 60, P = 2;
    const g = new THREE.PlaneGeometry(X1 - X0, Z1 - Z0, (X1 - X0) / P, (Z1 - Z0) / P); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) { const x = pos.getX(k) + (X0 + X1) / 2, z = pos.getZ(k); pos.setX(k, x); pos.setY(k, -fondoNat(x, sem) + 0.25 * Math.sin(x * 1.7 + z * 0.9) * Math.cos(z * 1.3)); }
    g.computeVertexNormals();
    escena.add(new THREE.Mesh(g, gris(0.32, { flatShading: true })));
    // piedras sueltas para que se note que andas
    const piedra = new THREE.DodecahedronGeometry(0.35, 0), mp = gris(0.4, { flatShading: true });
    let r = sem * 9301 + 49297; const azar = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    for (let k = 0; k < 900; k++) { const x = PECIO.x0 - 60 + azar() * 140, z = (azar() - 0.5) * 80, m = new THREE.Mesh(piedra, mp); m.position.set(x, -fondoNat(x, sem) + 0.1, z); m.scale.setScalar(0.4 + azar() * 1.6); m.rotation.set(azar() * 3, azar() * 3, 0); escena.add(m); }
    // el pecio: casco tumbado del carguero, con cubierta, castillo y mástil roto
    const casco = gris(0.27, { flatShading: true }), alto = gris(0.36);
    for (let x = PECIO.x0; x < PECIO.x1; x += 5) {
      const cub = fondo(x + 2.5, sem), base = fondoNat(x + 2.5, sem) + 1, h = base - cub;
      const m = new THREE.Mesh(new THREE.BoxGeometry(5.05, h, PECIO.ancho * 2), casco); m.position.set(x + 2.5, -(cub + h / 2), 0); escena.add(m);
    }
    const cx = PECIO.x0 + 8, cub0 = fondo(cx, sem);
    const castillo = new THREE.Mesh(new THREE.BoxGeometry(9, 6, 9), alto); castillo.position.set(cx, -cub0 + 3, 0); escena.add(castillo);
    const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 14, 8), alto); mastil.position.set(PECIO.x0 + 34, -fondo(PECIO.x0 + 34, sem) + 5, 1); mastil.rotation.z = 0.7; escena.add(mastil);
    // la puerta del pecio, a estribor, a ras de fondo
    const pz = PECIO.ancho + 0.03, py = -fondoNat(PECIO.puerta.x, sem) + 1.1;
    const marco = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.3, 0.15), gris(0.5)); marco.position.set(PECIO.puerta.x, py, pz); escena.add(marco);
    const hoja = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.95, 0.18), gris(0.14)); hoja.position.set(PECIO.puerta.x, py - 0.05, pz + 0.03); escena.add(hoja);
    for (const dy of [-0.5, 0.4]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.25), gris(0.55)); b.position.set(PECIO.puerta.x, py + dy, pz + 0.1); escena.add(b); }
    const letrero = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshStandardMaterial({ map: texto('PUERTA DEL PECIO'), roughness: 1 })); letrero.position.set(PECIO.puerta.x, py + 1.45, pz + 0.02); escena.add(letrero);
  }
  function texto(t) { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#3a3a36'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#d8d2b8'; g.font = 'bold 58px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 64); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; }

  // el submarino: casco gris con torreta, escotilla de popa, foco de proa
  const sub = new THREE.Group(); escena.add(sub);
  { const c = new THREE.Mesh(new THREE.CapsuleGeometry(1.7, 19, 6, 16), gris(0.38, { metalness: 0.4 })); c.rotation.z = Math.PI / 2; sub.add(c);
    const t = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 1.8), gris(0.34)); t.position.set(0.5, 2.2, 0); sub.add(t);
    const peri = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.4, 8), gris(0.5)); peri.position.set(0.3, 4.2, 0); sub.add(peri); }
  const escotilla = new THREE.Mesh(new THREE.CircleGeometry(0.6, 20), new THREE.MeshBasicMaterial({ color: 0x0a1a24 })); escotilla.position.set(-11.4, -0.2, 0); escotilla.rotation.y = -Math.PI / 2; sub.add(escotilla);
  const luzEscotilla = brillo(0xffd890, 2.2); luzEscotilla.position.set(-11.6, -0.2, 0); sub.add(luzEscotilla);
  const foco = new THREE.SpotLight(0xfff0d0, 0, 45, 0.55, 0.5, 1.2); foco.position.set(11, -0.8, 0); sub.add(foco); sub.add(foco.target); foco.target.position.set(22, -8, 0);
  const faro = brillo(0xfff0c8, 5); faro.position.set(11.2, -0.8, 0); sub.add(faro);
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
  const linternaB = new THREE.SpotLight(0xfff4dc, 0, BUZO.linterna + 2, 0.5, 0.6, 1.4); linternaB.position.set(0, 1.6, 0); buzo.add(linternaB); buzo.add(linternaB.target); linternaB.target.position.set(4, 0.6, 0);
  const linternaBb = brillo(0xfff4dc, 0.9); linternaBb.position.set(0.3, 1.6, 0); buzo.add(linternaBb);
  // la linterna propia (la llevas en el casco) y la muñeca con el manómetro: solo se ve bajando la vista
  const linterna = new THREE.SpotLight(0xfff4dc, 0, BUZO.linterna + 1.5, 0.48, 0.55, 1.3); cam.add(linterna); cam.add(linterna.target); linterna.target.position.set(0, -0.3, -4); escena.add(cam);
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
      if (hecho !== e.sem) montarFondo(e.sem);
      const s = e.sub, en = sistemas(e);
      sub.position.set(s.x, -s.y, 0); sub.rotation.z = Math.max(-0.12, Math.min(0.12, -s.vy * 0.05));
      const luces = en.luces >= 1 && !e.apagado;
      foco.intensity = luces ? 60 : 0; faro.visible = luces;
      luzEscotilla.visible = !!e.esclusa?.fuera;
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
        linternaB.intensity = b.luz ? 30 : 0; linternaBb.visible = b.luz;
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
        linterna.intensity = b.luz ? 40 : 0; ambiente.intensity = 0.05;
        cuerpo.visible = true; cuerpo.position.copy(cam.position); cuerpo.rotation.set(0, cam.rotation.y, 0);
        pintarManometro(b.aire);
        niebla.near = 0.5; niebla.far = b.estado === 'desmayado' ? 2 : vista(e) + 1.5;
      } else {   // periscopio: desde lo alto de la torreta, mirando alrededor
        cam.fov = 42; cam.position.set(s.x + 0.3, -s.y + 5.5, 0);
        cam.rotation.order = 'YXZ'; cam.rotation.y = -(yo.prot ?? 0) - Math.PI / 2; cam.rotation.x = yo.pmira ?? -0.25; cam.rotation.z = 0;
        linterna.intensity = 0; cuerpo.visible = false; ambiente.intensity = 0.05;
        niebla.near = 1; niebla.far = e.bengala ? 70 : luces ? 30 : 14;
      }
      cam.updateProjectionMatrix();
      r.render(escena, cam);
    },
  };
}
const BUZO_BENGALA_CAE = 0.5;   // la bengala cae medio metro por segundo
export { suelo };
