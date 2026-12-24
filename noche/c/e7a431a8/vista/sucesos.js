// El pegamento con las reglas: cada suceso, una vez. Y las averías que duran: vías de agua, fuego, cuadros que saltan, goteras.
import * as THREE from 'three';
import { azar } from './texturas.js';
import { pintarTapones } from './cede.js';
import { pintarNervios } from './nervio.js';
import { GOTA, ANILLO, VAPOR, BURBUJA, EXTINTOR } from './particulas.js';

const cerca = (yo, s, r = 10) => (s.x == null ? 1 : Math.max(0, 1 - Math.hypot(yo.x - s.x, yo.z - s.z) / r));
export class Sucesos {
  constructor(o) { Object.assign(this, o); this.o = o; this.n = -1; this.golpe = 0; this.sombra = 0; this.vias = new Map(); this.focos = new Map(); this.goteras = []; this.dest = { pos: new THREE.Vector3(), color: new THREE.Color(0.75, 0.86, 1), cd: 0, vivo: true, bruma: 0.003 }; this.vapor = 0; }
  uno(s, e, yo, L) {
    const { piezas, temblar, pozo, part, inund } = this; const aqui = !s.lugar || s.lugar === L.id, sub = L.id === 'sub';
    switch (s.tipo) {
      case 'puerta': if (aqui) piezas.impulso(L, s.id, s.fuerte); break;
      case 'portazo': if (aqui) { piezas.impulso(L, s.id, true); temblar(0.25 * cerca(yo, s)); } break;
      case 'golpepuerta': if (aqui) { piezas.sacude(L, s.id, 1); const p = L.mapa.puertas.find((q) => q.id === s.id); if (p) { const f = cerca(yo, p, 7); temblar(0.4 * f); this.polvoDe(p.x, 1.9, p.z, 10); } } break;
      case 'cede': if (aqui) { piezas.impulso(L, s.id, true); temblar(0.7); } break;
      case 'casco': if (sub) { const f = s.fuerza ?? 0.6; temblar(0.35 + 0.6 * f); this.golpe = 0.25 + 0.5 * f; const x = (s.u ?? 0.5) * 28; for (let i = 0; i < 3; i++) this.polvoDe(x + (Math.random() - 0.5) * 3, 2.2, (Math.random() - 0.5) * 4, 10); pozo.toca(pozo.u.uC.value.x + 0.3, pozo.u.uC.value.z, 1.2 * f, 0.5); } break;
      case 'choque': if (sub) { temblar(0.7 + 0.7 * (s.fuerza ?? 0.5)); this.golpe = 1; pozo.toca(pozo.u.uC.value.x, pozo.u.uC.value.z, 2.2, 0.6); } break;
      case 'rasca': if (sub) { temblar(0.16); this.sombra = Math.max(this.sombra, 0.001); } break;
      case 'averia': { this.golpe = Math.max(this.golpe, 0.5); break; }
      case 'apagon': if (sub) this.golpe = 1; break;
      case 'luz': this.golpe = Math.max(this.golpe, 0.35); break;
      case 'eco': if (sub && s.estado === 'ronda' && e.eco?.lugar === 'fuera' && Math.random() < 0.5) this.sombra = 1; break;
      case 've': if (sub && e.eco?.lugar === 'fuera') this.sombra = 1; break;
      case 'aborda': if (sub) { temblar(1); this.golpe = 1; this.chapuzon(1.6, L); } break;
      case 'echado': if (sub) this.chapuzon(1.8, L); break;
      case 'sale': case 'entra': if (sub) this.chapuzon(s.tipo === 'entra' ? 1.1 : 0.9, L); break;
      case 'atraca': temblar(0.9); this.golpe = 0.6; if (sub) pozo.toca(pozo.u.uC.value.x, pozo.u.uC.value.z, 1.8, 0.6); break;
      case 'zarpa': temblar(0.4); break;
      case 'corazon': temblar(1.2); this.golpe = 1; break;
      case 'lastre': temblar(1); break;
      case 'cogido': if (s.i === yo.i) temblar(1.4); break;
      case 'suelta': { const q = e.objetos?.find((o) => o.id === s.obj); if (q && q.lugar === L.id) { temblar(0.12 * cerca(yo, q, 5) * (s.fuerte ? 2 : 1)); if (this.agua > 0) inund.onda(q.x, q.z, this.t, 1.2); } break; }
      default:
    }
  }
  chapuzon(f, L) { const P = L.pozo; if (!P) return; this.pozo.toca(P.x, P.z, 2.2 * f, 0.4); for (let i = 0; i < 4; i++) { const a = i * 1.7; this.pozo.toca(P.x + Math.cos(a) * 0.35, P.z + Math.sin(a) * 0.35, -1.4 * f, 0.22); } this.part.salpica(P.x, P.y, P.z, (90 * f) | 0, f); }
  polvoDe(x, y, z, n) { for (let i = 0; i < n; i++) this.part.suelta(GOTA, x + (Math.random() - 0.5) * 0.8, y, z + (Math.random() - 0.5) * 0.8, 0, -0.1, 0, 1, 0.0018, 7); }
  // el polvo del extintor: de la boca al fuego, mientras alguien lo aprieta
  rocia(e, yo, c, dx, dz, dt) {
    (e.jugadores || []).forEach((j, i) => { const yoSoy = i === yo.i; if (((yoSoy && yo.usando) || j.usando) !== c.id || e.objetos?.find((o) => o.id === j.lleva)?.tipo !== 'extintor') return;
      const k = yoSoy && yo.camara ? yo.camara : { x: j.x, y: 1.35, z: j.z, rot: j.rot || 0 }, cx = Math.cos(k.rot), cz = Math.sin(k.rot), x = k.x + cx * 0.42 - cz * 0.04, y = k.y - 0.2, z = k.z + cz * 0.42 + cx * 0.04, vx = c.x + dx * 0.2 - x, vy = 0.55 - y, vz = c.z + dz * 0.2 - z;
      this.polvo = (this.polvo || 0) + dt * 70; for (; this.polvo > 1; this.polvo--) { const a = () => (Math.random() - 0.5) * 0.9, f = 1.7 + Math.random() * 0.8; this.part.suelta(EXTINTOR, x, y, z, vx * f + a(), vy * f + a(), vz * f + a(), 0.5 + Math.random() * 0.7, 0.07 + Math.random() * 0.08); } });
  }
  pintar(e, yo, dt, t, { L, vis, chorros, fuegos, suelo, nivelAgua }) {
    this.t = t % 3600; this.agua = nivelAgua; const S = e.sucesos || []; if (this.n < 0) this.n = S.length ? S[S.length - 1].n : 0; if (S.length && S[S.length - 1].n < this.n - 45) this.n = 0; for (const s of S) if (s.n > this.n) { this.n = s.n; this.uno(s, e, yo, L); }
    const h = { polvo: (...a) => this.polvoDe(...a), tiembla: this.temblar }; pintarTapones(L, e, yo, dt, t, vis, h); pintarNervios(L, e, yo, dt, t, vis, h);
    const sueltas = []; this.dest.cd = Math.max(0, this.dest.cd - dt * 260);
    // averías
    const vias = [], focos = []; for (const a of e.averias || []) { if ((a.lugar || 'sub') !== L.id) continue; const c = L.mapa.cosas.find((k) => k.id === a.cosa) || a, sala = L.mapa.salas.find((s) => s.id === c.sala), dentroV = !sala || vis.has(sala.id), rot = c.rot || 0, dx = Math.cos(rot), dz = Math.sin(rot), queda = 1 - Math.min(1, a.prog || 0); let q = this.vias.get(a.id); if (!q) this.vias.set(a.id, (q = { f: 0 })); q.t = t; q.f += (0.25 + 0.75 * queda - q.f) * Math.min(1, dt * 1.6); if (!dentroV) continue;
      if (a.tipo === 'agua') vias.push({ x: c.x + dx * 0.03, y: c.y ?? 1.1, z: c.z + dz * 0.03, dx, dz, f: q.f });
      else if (a.tipo === 'fuego') { this.rocia(e, yo, c, dx, dz, dt); focos.push({ id: a.id, x: c.x + dx * 0.22, y: Math.max(suelo, (c.y ?? 0.2) > 0.8 ? 0.02 : c.y ?? 0.02), z: c.z + dz * 0.22, f: q.f }); }
      else { q.prox ??= t + 0.1; if (t > q.prox) { const f = 0.4 + Math.random() * 0.8 * q.f; q.prox = t + (Math.random() < 0.55 ? 0.05 + Math.random() * 0.16 : 0.6 + Math.random() * 1.9); this.part.chispas(c.x + dx * 0.06, c.y ?? 1.3, c.z + dz * 0.06, dx, dz, (16 + 34 * f) | 0, f); this.dest.pos.set(c.x + dx * 0.25, c.y ?? 1.3, c.z + dz * 0.25); this.dest.cd = 30 * f; } } }
    for (const [id, q] of this.vias) if (q.t !== t) { this.vias.delete(id); }
    chorros.pintar(vias, this.t, suelo); chorros.rocia(vias, this.part, dt, suelo, this.t, nivelAgua > 0 ? this.inund : null); fuegos.pintar(focos, t, dt, this.part, 2.3); for (const l of fuegos.luces.values()) sueltas.push(l); if (this.dest.cd > 0.05) sueltas.push(this.dest);
    // goteras: más cuanto peor está el casco
    if (this.deL !== L) { this.deL = L; const r = azar(L.id.length * 97 + 5); this.goteras = []; for (const s of L.mapa.salas) { if (s.aire === false || s.alto < 1.2) continue; const n = Math.max(2, Math.round((s.x1 - s.x0) * (s.z1 - s.z0) / 7)); for (let i = 0; i < n; i++) this.goteras.push({ s, x: s.x0 + 0.2 + r() * (s.x1 - s.x0 - 0.4), z: s.z0 + 0.2 + r() * (s.z1 - s.z0 - 0.4), cada: 0.7 + r() * 5, prox: t + r() * 5, peor: r(), caen: [] }); } }
    const mal = L.id === 'sub' ? 0.35 + 0.65 * (1 - (e.sub?.casco ?? 100) / 100) : 0.7; for (const g of this.goteras) { if (!vis.has(g.s.id)) continue; const alto = g.s.alto - 0.06, P = L.pozo, enPozo = P && Math.hypot(g.x - P.x, g.z - P.z) < P.r; const abajo = enPozo ? Math.min(P.y, suelo || P.y) : suelo; if (g.peor < mal && t > g.prox) { g.prox = t + g.cada * (0.5 + Math.random()); this.part.suelta(GOTA, g.x, alto, g.z, 0, 0, 0, 1.2, 0.0032, 9.8); g.caen.push(t + Math.sqrt((2 * (alto - abajo)) / 9.8)); } while (g.caen.length && t >= g.caen[0]) { g.caen.shift(); if (t - dt * 3 > g.prox) continue; if (enPozo) this.pozo.toca(g.x, g.z, 0.7, 0.05); else { this.part.suelta(ANILLO, g.x, suelo, g.z, 0, 0, 0, 0.45, 0.05); if (nivelAgua > 0) this.inund.onda(g.x, g.z, this.t, 0.4); for (let i = 0; i < 5; i++) this.part.suelta(GOTA, g.x, abajo + 0.02, g.z, (Math.random() - 0.5) * 0.9, 0.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.9, 0.35, 0.0018, 9.8); } } }
    // vapor de máquinas y burbujas en salas inundadas
    const maq = L.mapa.salas.find((s) => s.id === 'maquinas'); if (maq && vis.has('maquinas') && L.id === 'sub' && Math.random() < dt * 5 * (0.3 + (e.sub?.energia?.motor || 0) * 0.6)) this.part.suelta(VAPOR, maq.x0 + 2.2 + Math.random() * 2.6, 1.7, maq.z0 + 2 + Math.random() * 2, (Math.random() - 0.5) * 0.3, 0.32, (Math.random() - 0.5) * 0.3, 2.6, 0.18);
    const mio = L.miSala; if (mio && mio.aire === false) { this.resp = (this.resp ?? 0) - dt; if (this.resp < 0) { this.resp = 3.2 + Math.random(); this.soplo = 14; } if (this.soplo > 0 && Math.random() < dt * 22) { this.soplo--; this.part.suelta(BURBUJA, yo.x + Math.cos(yo.rot) * 0.35 + (Math.random() - 0.5) * 0.2, 1.42, yo.z + Math.sin(yo.rot) * 0.35 + (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, 0.75, (Math.random() - 0.5) * 0.2, 1.4, 0.006 + Math.random() * 0.016, -0.6); } }
    return sueltas;
  }
}
