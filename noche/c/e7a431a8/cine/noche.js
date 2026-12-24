// Las cinemáticas de la noche larga: una sola llegada y una sola salida para los sitios sin decorado propio (La Perla, La Grieta y la segunda
// Cota 400), y el tercer final: el barco llega arriba sin nadie, y dentro siguen vuestras voces.
import * as THREE from 'three';
import { foco } from './luz.js';
import { DURA } from './momentos.js';

const { sin, cos, max, min, pow, PI } = Math, lim = (x, a = 0, b = 1) => max(a, min(b, x)), mez = (a, b, k) => a + (b - a) * k, sua = (a, b, x) => { x = lim((x - a) / (b - a)); return x * x * (3 - 2 * x); }, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), frena = (k) => 1 - pow(1 - lim(k), 2.4), arranca = (k) => pow(lim(k), 2.1);
const PROPIO = new Set(['carmela', 'cota400', 'gemelo']), HONDO = { carmela: 180, cota400: 400, perla: 560, grieta: 670, gemelo: 780 };
/** El decorado de la llegada o la salida: el del sitio si lo tiene; si no, 'nada' (fondo, barro y rocas de ningún sitio). */
export function decorado(id, e) {
  if (id !== 'atraca' && id !== 'zarpa') return null; const N = e?.noche, s = N ? e.parada || N.plan?.[(e.tramo || 1) - (id === 'zarpa' ? 2 : 1)] : e?.parada || (id === 'atraca' ? 'carmela' : ['', 'carmela', 'carmela', 'cota400'][e?.tramo | 0]) || 'carmela';
  return PROPIO.has(s) && !(N?.vuelta && s === 'cota400') ? s : 'nada';
}
/** La última subida sale de la segunda Cota: ni pesos que soltar ni gemelo debajo. */
export const ultimaSubida = (e) => !!e?.noche?.vuelta;
// Oscuridad, el barco y un trozo de fondo. Lo encuentra el foco; no se ve adónde se ha llegado
export function abismo(c, sale) {
  const { fon } = c, S = fon.sub.grupo, prof = c.e.sub?.prof > 60 ? Math.round(c.e.sub.prof) : HONDO[c.e.parada] || 560, q = fon.mar.sitio('nada'), D = sale ? DURA.zarpa.nada : DURA.atraca.nada;
  const pon = () => { fon.agua(prof, 0); fon.mar.fijar({ fin: 13, sem: 5, hueco: null }); fon.mar.viaje(1, prof - 0.0001, 0, 0, 0, 0, 0.016); fon.mar.viaje(1, prof, 0, 0, 0, 0, 0.016); for (const k in fon.mar.sitios) fon.mar.sitios[k].grupo.visible = k === 'nada'; q.grupo.position.set(1, -prof, 0); fon.que = 0; }, quita = () => { for (const s of fon.nube) s.visible = false; };
  const barro = (t, x, k = 1) => fon.nube.forEach((s, i) => { s.visible = t > 0; s.u.uSube.value = 1; s.u.uE.value = max(0, t) * 0.5; s.u.uO.value.set(x, -7.9, 0); s.u.uCaja.value.set(10, 0.4, 4); s.u.uVel.value = 16; s.u.uTam.value = i ? 3.2 : 2.0; s.u.uOp.value = 0.07 * k; s.u.uBrillo.value = 0.08; });
  const llega = { a: D, mm: 25, en: 'fondo', mano: 0.4, abre: 0, expo: 1.55, pon, quita, mueve(u, t) {
    const x = mez(-20, 4.5, frena(t / 5.0)), y = mez(1.6, -3.5, sua(0.6, 4.7, t)); S.position.set(x - 28, y, 0.4); S.rotation.set(0.012 * sin(t * 0.8), 0, -0.05 * (1 - sua(2.5, 4.7, t))); fon.sub.helice.rotation.x = -t * 2; fon.faros(sua(0.2, 0.9, t), 1.15); fon.contra([x - 4, y + 21, -24], [x - 10, y - 1, 0], 1.25);
    foco(fon.clima, 4, V(x - 3, y + 1, 15), V(-7, -1.5, -15), [0.5, 0.85, 1], 1500, 0.7, 0); barro(t - 4.5, 0.5); }, cam(u, t) { return [15.5 - 0.7 * u, -6.1 + 0.25 * u, 5.6, mez(2, -5, sua(0.1, 0.8, u)), mez(-5.4, -3.4, sua(0.1, 0.75, u)), 0, 0.012 * sin(t * 0.7), mez(9, 15, sua(0.2, 0.8, u))]; }, tapa: (u, t) => max(1 - sua(0, 0.9, t), sua(D - 0.7, D - 0.1, t)) };
  const marcha = { a: D, mm: 24, en: 'fondo', mano: 0.45, abre: 0, expo: 1.55, pon, quita, mueve(u, t) {
    const k = arranca((t - 0.5) / 5.6), x = -3 + 30 * k, y = -3.5 + 12 * pow(k, 0.9); S.position.set(x, y, 0.4); S.rotation.set(0, -0.10 * k, 0.17 * sua(0.8, 3.2, t)); fon.sub.helice.rotation.x = -(t < 0.4 ? 0 : pow(t - 0.4, 1.7) * 3); fon.faros(1, 1.1); fon.contra([x + 24, y + 20, -24], [x + 14, y - 1, 0], 1.6);
    foco(fon.clima, 4, V(x - 13, y + 5, 11), V(13, -5, -11), [0.5, 0.85, 1], 2200, 0.65, 0); barro(t - 0.6, 5, 1.2); }, cam(u, t) { return [-15.5, -5.7 + 0.5 * u, 6.0, mez(1, 11, sua(0.15, 1, u)), mez(-3.2, 2.6, sua(0.2, 1, u)), 0, -0.02 * u, mez(13, 24, u)]; }, tapa: (u, t) => max(1 - sua(0, 0.5, t), sua(D - 0.8, D - 0.1, t)) };
  return { dura: D, planos: [sale ? marcha : llega] };
}
// El barco amanece solo. Los cascos están en cubierta, cada uno en su sitio; dentro, el disco y vuestras voces
export function vacio(c, { aMundo, ola, vaiven }) {
  const { sup } = c, S = sup.sub.grupo, T0 = 12, js = c.e.jugadores || [], G = c.gente(js, js.map(() => false)), DY = 5.95, B = (p) => aMundo(S, p), D = DURA.vacio, flota = (u, t, T) => { sup.reloj(T0 + T); sup.flotar(T0 + T, 0, 0, 0, 0.0); G.colocar(S, t); const L = V(5.5, 10.5, 6.5).applyMatrix4(S.matrixWorld), H = V(10.8, 6.8, 0).applyMatrix4(S.matrixWorld); foco(sup.clima, 1, L, H.sub(L), [1, 0.80, 0.62], 130, 0.8, 0); sup.clima.uTurbio.value = 0; G.lampara(0); };
  const pon = () => { sup.alba(1); G.grupo.visible = true; }, quita = () => { G.grupo.visible = false; }, dentro = () => { c.eDe({ prof: 0, nadie: true, tocadiscos: true, eco: null }); c.enSub(); };
  return { dura: D, planos: [
    { a: 5.4, mm: 42, en: 'sup', mano: 0.4, abre: 0, expo: 0.92, pon, quita, mueve: flota, cam(u, t) { const y = ola(-46, 32, T0 + t, 0.42).y; return [-46 + 1.6 * u, y + 1.5, 32, 4, 3.6, 0, 0.010 * sin(t * 0.8), 54]; }, tapa: (u, t) => 1 - sua(0, 1.4, t) },
    { a: 9.8, mm: 34, en: 'sup', mano: 0.4, abre: 0.4, expo: 0.88, pon, quita, mueve: flota, cam(u, t) { return [...B([6.4 + 0.9 * vaiven(u), DY + 1.05, 3.4 - 0.5 * u]), ...B([11.2, DY + 0.28, 0]), 0.012 * sin(t * 0.9), 5.4]; } },
    { a: 13.4, en: 'dentro', sinManos: true, expo: 1.7, mano: 0.12, pon: dentro, cam(u) { return { x: 17.35, y: 1.12, z: 1.75, rot: -0.30 + 0.03 * vaiven(u), mira: -0.12, rol: 0, fov: 42 }; } },
    { a: 16.4, en: 'dentro', sinManos: true, expo: 1.8, mano: 0.12, pon: dentro, cam(u) { return { x: 20.6 - 0.35 * vaiven(u), y: 1.45, z: -2.1, rot: PI, mira: -0.03, rol: 0, fov: 42 }; } },
    { a: D, mm: 60, en: 'sup', mano: 0.35, abre: 0, expo: 0.9, pon, quita, mueve: flota, cam(u, t) { const y = ola(-70, -44, T0 + 16 + t, 0.42).y; return [-70, y + 1.6 + 0.6 * u, -44, 6, 4.2, 0, 0.010 * sin(t * 0.7), 84]; }, tapa: (u, t) => sua(D - 16.4 - 1.6, D - 16.4 - 0.2, t) }] };
}
