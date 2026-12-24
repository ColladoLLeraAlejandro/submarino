// Los «Trastos»: chismes del barco con patas. Mismo esqueleto y mismos movimientos que el buzo (modelos/trasto.glb sale de arte/trastos/);
// aquí va lo que es suyo: la tapa de la boca bate con la voz, las agujas y las cejas delatan el miedo, las patas telescópicas, el bamboleo y la cacerola.
// claseTrasto(Buzo, util) → la clase; buzos.js la usa cuando el modelo trae userData.trasto.
import * as THREE from 'three';
import { prepararCapas } from '../arte/comun/capas.js';

const V3 = THREE.Vector3, A = new V3(), ABAJO = new V3(0, -1, 0), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), ARR = new V3(0, 1, 0), B_ = new V3();
const GRIS = [0.0681, 0.0701, 0.0757], TOPE = 7;   // la chapa viene en gris neutro (arte/comun/juntar.py): el color lo pone el jugador

// Mismo desgaste por capas que el barco (pintura que salta, óxido, mugre). Sin chorretones: van en coordenadas del mundo y el muñeco anda
const vestidos = new WeakMap();
function viste(m, propio) {
  if (!propio && vestidos.has(m)) return vestidos.get(m); const capas = m.userData.capas, pinta = m.userData.pinta, c = m.clone();
  if (capas) { c.onBeforeCompile = (s) => { capas(s); s.vertexShader = s.vertexShader.replace(/vParedC = [^;]+;/, 'vParedC = 0.0;'); }; c.customProgramCacheKey = () => 'trasto' + pinta; }
  if (!propio) vestidos.set(m, c); return c;
}
function prepara(g) { let hay = false; g.scene.traverse((o) => { if (o.isMesh && o.material.userData?.capas) hay = true; }); if (!hay) prepararCapas(g.scene); }

// La esfera del manómetro: crema vieja, rayas, zona roja a la derecha y un buje gordo que hace de pupila
let texEsfera = null; function esfera() {
  if (texEsfera) return texEsfera; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), R = N / 2, g = x.createRadialGradient(R, R, 0, R, R, R); g.addColorStop(0, '#e9dfbd'); g.addColorStop(0.7, '#d8c99a'); g.addColorStop(1, '#8f7d52'); x.fillStyle = g; x.fillRect(0, 0, N, N);
  const p = (a, r) => [R + Math.cos(a) * r * R, R - Math.sin(a) * r * R], gr = (d) => d * Math.PI / 180;
  x.lineCap = 'butt'; x.strokeStyle = '#a5281b'; x.lineWidth = R * 0.24; x.beginPath(); x.arc(R, R, R * 0.74, -gr(22), gr(45)); x.stroke();      // zona roja: de 22° a −45°
  x.strokeStyle = '#1b1712'; for (let i = 0; i <= 18; i++) { const a = gr(225 - i * 15), m = i % 3 === 0; x.lineWidth = m ? 7 : 3; x.beginPath(); x.moveTo(...p(a, m ? 0.60 : 0.72)); x.lineTo(...p(a, 0.90)); x.stroke(); }
  x.fillStyle = 'rgba(70,45,15,.16)'; for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.25 + (i * 0.37 % 0.7); x.beginPath(); x.arc(...p(a, r), 3 + (i * 7 % 13), 0, 7); x.fill(); }                    // manchas
  x.fillStyle = '#14110d'; x.beginPath(); x.arc(R, R, R * 0.2, 0, 7); x.fill();
  texEsfera = new THREE.CanvasTexture(c); texEsfera.colorSpace = THREE.SRGBColorSpace; texEsfera.flipY = false; texEsfera.anisotropy = 4; return texEsfera;
}

export function claseTrasto(Buzo, { COLORES, trajeDe, lim, suave, brillo }) {
  return class Trasto extends Buzo {
    constructor(g, traje) {
      prepara(g); super(g, traje); const T = this.T = g.scene.userData.trasto, col = new THREE.Color(COLORES[trajeDe(traje)]), p = this.p = {}; this.sombreros = [];
      this.mod.traverse((o) => { if (/^(bidon|chisme|tapa|aguja[DI]|ceja[DI]|pata[DI]|vastago[DI])$/.test(o.name)) p[o.name] = o; if (/^sombrero\d+$/.test(o.name)) this.sombreros[+o.name.slice(8)] = o; });
      for (const o of this.mallas) { const n = o.material.name;
        if (o.parent === p.bidon) { o.material = viste(o.material, true); o.material.color.setRGB(TOPE * col.r / GRIS[0], TOPE * col.g / GRIS[1], TOPE * col.b / GRIS[2]); }
        else if (n === 'esfera-luz') { o.material = this.mOjo = new THREE.MeshStandardMaterial({ map: esfera(), emissiveMap: esfera(), emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.45, metalness: 0 }); o.castShadow = false; }
        else if (n === 'brillo-ascua') { o.material = this.mBoca = o.material.clone(); this.mBoca.emissive = new THREE.Color(1, 0.4, 0.1); this.mBoca.emissiveIntensity = 0; o.castShadow = false; }
        else if (n === 'cristal' || n === 'calco') { o.castShadow = false; o.renderOrder = 3; }
        else if (n !== 'brillo-calido') o.material = viste(o.material); }
      // brillo de la voz en la boca, del faro en la barriga y de cada ojo cuando se ponen al rojo
      this.mod.updateMatrixWorld(true); const iv = new THREE.Matrix4().copy(this.hu.pecho.matrixWorld).invert(), aqui = (q) => new V3(...q).applyMatrix4(p.chisme.matrixWorld).applyMatrix4(iv);
      this.lG = aqui([T.boca[0] + 0.03, T.boca[1], 0]); this.lF = aqui([T.faro[0] + 0.03, T.faro[1], 0]); this.sG.scale.setScalar(0.42);
      this.sO = [1, -1].map((s) => { const q = new THREE.Sprite(brillo(0xff2a12)); q.scale.setScalar(0.36); q.position.set(T.ojo[0] + 0.03, T.ojo[1], s * T.ojo[2]); p.chisme.add(q); return q; });
      this.bordes = T.bordes.map((q) => new V3(...q));
      for (const o of [p.bidon, p.chisme]) { o.userData.q0 = o.quaternion.clone(); o.userData.p0 = o.position.clone(); } this.giro = 0; this.sCh = [0.3, 0.16].map((k) => { const q = new THREE.Sprite(brillo(0xffc27a)); q.scale.setScalar(k); q.visible = false; this.raiz.add(q); return q; });
      this.cejaY = p.cejaD.position.y; this.vie0 = this.hu.vientre.position.clone(); this.pel0 = this.hu.pelvis.position.y; this.ancho = T.ancho || 1; this.pose = 'x'; this.man = 1e9; this.mi = 0; this.alto = 0; this.ab = 0; this.ag = 2.2; this.alza = 0; this.tt = Math.random() * 9; this.sem = Math.random() * 6.28; this.gorro = -1;
    }
    sombrero(k) { k = this.sombreros[k] ? k : 0; if (k === this.gorro) return; this.gorro = k; this.sombreros.forEach((o, i) => { if (o) o.visible = i === k; }); }
    // gira el hueso b (en el mundo) hasta que su hijo h quede en la dirección d
    apunta(b, h, d) { const pq = b.parent.getWorldQuaternion(Q1); b.getWorldPosition(A); h.getWorldPosition(B_).sub(A).normalize(); Q2.setFromUnitVectors(B_, d.normalize()); b.quaternion.premultiply(pq).premultiply(Q2).premultiply(pq.invert()); b.updateMatrixWorld(true); }
    // Sentado en un puesto (timón, planos, escucha) el buzo baja la cadera 40 cm y la chapa atravesaría el asiento: el cuerpo se queda arriba, a su altura,
    // con las patas estiradas hasta los pies; y los brazos bajan desde sus hombros de verdad hasta donde el movimiento deja las manos (el volante, la mesa)
    asienta() {
      const hu = this.hu, v = hu.vientre, sw = lim((this.w.sentado || 0) + (this.w.timon || 0), 0, 1); v.position.copy(this.vie0); if (!this.p.pataD || sw < 0.01) return;
      this.raiz.updateMatrixWorld(true); const M = ['D', 'I'].map((l) => ({ l, h: hu['mano' + l].getWorldPosition(new V3()), q: hu['mano' + l].getWorldQuaternion(new THREE.Quaternion()), s: hu['brazo' + l].getWorldPosition(new V3()), e: hu['antebrazo' + l].getWorldPosition(new V3()) }));
      let d = (this.pel0 - hu.pelvis.position.y) * sw; for (const m of M) { m.L1 = m.e.distanceTo(m.s); m.L2 = m.h.distanceTo(m.e); const R = m.L1 + m.L2 - 0.012, dh = Math.hypot(m.h.x - m.s.x, m.h.z - m.s.z); d = Math.min(d, Math.sqrt(Math.max(0, R * R - dh * dh)) - (m.s.y - m.h.y)); } if (!(d > 0.002)) return;
      v.getWorldPosition(A); A.y += d; v.parent.worldToLocal(A); v.position.copy(A); v.updateMatrixWorld(true);
      for (const m of M) { const b = hu['brazo' + m.l], a = hu['antebrazo' + m.l], mn = hu['mano' + m.l], S = b.getWorldPosition(new V3()), dir = m.h.clone().sub(S), D = Math.min(dir.length(), m.L1 + m.L2 - 1e-3); dir.normalize();
        const an = Math.acos(lim((m.L1 * m.L1 + D * D - m.L2 * m.L2) / (2 * m.L1 * D), -1, 1)), polo = m.e.clone().setY(m.e.y + d).sub(S); polo.addScaledVector(dir, -polo.dot(dir)); if (polo.lengthSq() < 1e-6) polo.set(0, -1, 0); polo.normalize();
        const E = S.clone().addScaledVector(dir, m.L1 * Math.cos(an)).addScaledVector(polo, m.L1 * Math.sin(an)); this.apunta(b, a, E.clone().sub(S)); this.apunta(a, mn, m.h.clone().sub(E)); mn.quaternion.copy(mn.parent.getWorldQuaternion(Q1).invert().multiply(m.q)); mn.updateMatrixWorld(true); }
    }
    balancea(n, ang, eje) { const b = this.hu[n], pq = b.parent.getWorldQuaternion(Q1); Q2.setFromAxisAngle(A.copy(eje).applyAxisAngle(ARR, -this.rotC), ang); b.quaternion.premultiply(pq).premultiply(Q2).premultiply(pq.invert()); }
    pintar(j, e, dt, ctx) {
      super.pintar(j, e, dt, ctx); this.asienta(); const T = this.T, p = this.p, t = (this.tt += dt), voz = this.vz || 0; this.sombrero(j.sombrero ?? 0);
      const m0 = lim(ctx.miedo || 0, 0, 1); this.mi += (m0 - this.mi) * suave(m0 > this.mi ? 7 : 1.1, dt); const mi = this.mi, tiem = mi * mi, tr = (f, s = 0) => Math.sin(t * f + this.sem + s) * 0.6 + Math.sin(t * f * 1.71 + s * 2.3) * 0.4;
      // anda torpe: se bambolea de pata a pata, y la barriga cabecea con la mirada
      const anda = lim((this.w.andar || 0) + (this.w.correr || 0) + (this.w.pesadoAndar || 0) + (this.w.agachadoAndar || 0), 0, 1), paso = Math.sin((this.fase || 0) * Math.PI * 2);
      this.balancea('vientre', paso * 0.085 * anda + tr(31) * 0.012 * tiem, V3X); this.balancea('vientre', -this.cab.p * 0.3, V3Z);
      // muerto de miedo y con las manos libres: brazos en alto, temblando
      const libre = j.estado === 'vivo' && !ctx.clip && !ctx.pesado && !ctx.sobre && j.postura !== 'gatas' && !(this.w.gatasAndar > 0.05) ? 1 : 0; this.alto += (libre * lim((mi - 0.55) * 4, 0, 1) - this.alto) * suave(libre ? 9 : 14, dt);
      if (this.alto > 0.01) { const a = this.alto * this.alto * (3 - 2 * this.alto); for (const [l, sg] of [['D', 1], ['I', -1]]) { this.balancea('brazo' + l, sg * a * (BRAZO + 0.10 * tr(27, sg)), V3X); this.balancea('antebrazo' + l, sg * a * (CODO + 0.12 * tr(31, sg + 2)), V3X); } }
      this.mod.position.set(tr(43, 1) * 0.009 * tiem, 0, tr(39, 2) * 0.009 * tiem);
      // a rastras el buzo va boca abajo: el bidón se da la vuelta dentro de sus brazos para que se le vea la cara de susto
      const gi = lim(this.w.arrastrado || 0, 0, 1), th = Math.PI * gi * gi * (3 - 2 * gi); if (th !== this.giro) { this.giro = th; Q2.setFromAxisAngle(ARR, th); for (const o of [p.bidon, p.chisme]) { o.quaternion.copy(Q2).multiply(o.userData.q0); o.position.copy(o.userData.p0).applyQuaternion(Q2); } }
      this.raiz.updateMatrixWorld(true);
      // tumbado (a rastras, caído), el bidón no se hunde en el suelo: se sube lo que haga falta
      let bajo = 1e3; for (const q of this.bordes) { A.copy(q).applyMatrix4(p.chisme.matrixWorld); if (A.y < bajo) { bajo = A.y; ROCE.copy(A); } } this.alza += (Math.max(0, 0.006 - bajo) - this.alza) * suave(14, dt); if (this.alza > 1e-4) { this.raiz.position.y += this.alza; this.raiz.updateMatrixWorld(true); }
      // boca: la tapa bate con la voz; muerto de miedo se queda abierta y tiembla
      const bate = voz > 0.03 ? lim(voz * 1.6, 0.25, 1) * (0.5 + 0.5 * Math.sin(t * 21 + this.sem)) * 1.25 : 0, grita = mi > 0.45 ? lim((mi - 0.45) * 3, 0, 1) * (1.45 + 0.12 * tr(47)) : 0, abre = Math.max(bate, grita);
      this.ab += (abre - this.ab) * suave(abre > this.ab ? 40 : 22, dt); p.tapa.rotation.z = -this.ab; this.mBoca.emissive.setRGB(1, 0.40 - 0.35 * mi, 0.10 - 0.08 * mi); this.mBoca.emissiveIntensity = this.ab > 0.04 ? 0.25 + voz * 2.0 + tiem * 0.9 * (0.8 + 0.2 * tr(29)) : 0;
      // ojos: las agujas duermen abajo a la izquierda; con el bicho cerca saltan al rojo y tiemblan, y la esfera se enciende
      const meta = 2.2 + 0.05 * Math.sin(t * 0.6) - (2.2 + 1.85) * lim(mi * 1.25, 0, 1) - voz * 0.25; this.ag += (meta - this.ag) * suave(9, dt);
      const biz = (1 - lim(mi * 2.5, 0, 1)) * (1 - lim(voz * 2, 0, 0.5)), vago = Math.sin(t * 0.23 + this.sem) * 0.10;   // pasmado: bizco, cada aguja caída hacia la nariz, y se le van
      p.agujaD.rotation.x = this.ag + biz * (0.95 + vago) + tr(33) * (0.02 + 0.34 * tiem); p.agujaI.rotation.x = this.ag - biz * (1.05 - vago) + tr(37, 2) * (0.02 + 0.34 * tiem);
      // cejas: en reposo, altas y planas, una más que la otra (cara de pasmo); con el miedo saltan arriba y se le caen las puntas
      const sus = lim(mi * 1.6, 0, 1), cj = 0.03 + 0.62 * sus + 0.05 * voz, sube = 0.020 + 0.036 * sus + 0.010 * voz + tr(27) * 0.006 * tiem; p.cejaD.rotation.x = cj + 0.10 * (1 - sus) + tr(23) * 0.07 * tiem; p.cejaI.rotation.x = -cj + tr(25, 1) * 0.07 * tiem; p.cejaD.position.y = this.cejaY + sube + 0.014 * (1 - sus); p.cejaI.position.y = this.cejaY + sube;
      const fl = 0.75 + 0.25 * tr(19); this.mOjo.color.setRGB(1 - 0.1 * mi, 1 - 0.9 * mi, 1 - 0.94 * mi); this.mOjo.emissive.setRGB(1, 1 - 0.95 * mi, 0.85 - 0.83 * mi); this.mOjo.emissiveIntensity = 0.3 + tiem * 1.5 * fl; for (const q of this.sO) q.material.opacity = tiem * 0.9 * fl;
      // cacerola: torcida, baila al andar, mira con la cabeza y castañetea con el miedo
      const s = this.sombreros[this.gorro]; if (s) { s.rotation.set(0.05 + this.cab.p * 0.25 + tr(41) * 0.06 * tiem, -this.cab.y * 0.5, 0.10 - paso * 0.06 * anda + tr(35, 1) * 0.06 * tiem); s.position.y = T.alto + Math.abs(tr(17)) * 0.075 * tiem + Math.abs(paso) * 0.008 * anda; }
      // patas: de la brida del culo al tobillo, lo que dé
      if (p.pataD) for (const l of 'DI') { const pa = p['pata' + l], va = p['vastago' + l], pie = this.giro > 1.57 ? (l === 'D' ? 'I' : 'D') : l; A.set(...T.tobillo[pie]).applyMatrix4(this.hu['pie' + pie].matrixWorld); pa.parent.worldToLocal(A).sub(pa.position); const L = Math.max(0.05, A.length()), k = Math.min(1, L / 0.31); pa.quaternion.setFromUnitVectors(ABAJO, A.multiplyScalar(1 / L)); pa.scale.y = k; va.scale.y = L / T.vastago / k; }
      this.raiz.updateMatrixWorld(true);
      // los brillos, en su sitio de verdad; y chispas donde la chapa roza el suelo cuando se lo llevan a rastras
      this.sG.position.set(T.boca[0] + 0.03, T.boca[1], 0).applyMatrix4(p.chisme.matrixWorld); this.raiz.worldToLocal(this.sG.position); this.sF.position.set(T.faro[0] + 0.03, T.faro[1], 0).applyMatrix4(p.chisme.matrixWorld); this.raiz.worldToLocal(this.sF.position);
      const roza = ctx.clip === 'arrastrado' && !ctx.ritmo && gi > 0.6; this.sCh.forEach((q, k) => { q.visible = roza; if (!roza) return; const c = Math.random(); q.material.opacity = c > 0.45 ? c : 0; q.material.rotation = c * 6; q.position.copy(ROCE); q.position.y += this.alza + 0.02; this.raiz.worldToLocal(q.position); q.position.x += (Math.random() - 0.5) * 0.25 * (k + 0.3); q.position.z += (Math.random() - 0.5) * 0.25 * (k + 0.3); });
    }
  };
}
const BRAZO = -2.35, CODO = -0.5, V3X = new V3(1, 0, 0), V3Z = new V3(0, 0, 1), ROCE = new V3();
