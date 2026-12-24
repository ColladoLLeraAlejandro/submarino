// Los sitios donde el cuerpo se queda quieto y la cámara va con peso: puestos del barco, escondites, el agarre del Eco, el capullo y el perdido.
// Cada uno da una postura { x, y, z, rot, mira, rol, fov } y cuánto se puede girar la cabeza desde ella.
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), PI2 = Math.PI * 2;
export const angulo = (d) => { d %= PI2; return d > Math.PI ? d - PI2 : d < -Math.PI ? d + PI2 : d; };
export const suave = (k) => k * k * k * (k * (k * 6 - 15) + 10);
export const PUESTOS = { timon: { d: 0.78, y: 1.2, giro: 1.5, alza: 0.75 }, profundidad: { d: 0.8, y: 1.22, giro: 1.4, alza: 0.7 }, mapa: { d: 0.55, y: 1.52, giro: 0.6, alza: 0.4 }, escucha: { d: 0.62, y: 1.16, giro: 1.2, alza: 0.6 }, energia: { d: 1.02, y: 1.46, giro: 0.7, alza: 0.55 } };
export const PALANCAS = ['motor', 'luces', 'bomba', 'escucha'], TOPE = { motor: 2, luces: 1, bomba: 1, escucha: 1 };
const ESCONDITE = { taquilla: 1.5, trajes: 1.5, cama: 0.34, litera: 0.34, mesa: 0.55, manta: 0.5, hueco: 0.72, bajo: 0.3, arcon: 0.95 };
export function posturaPuesto(c) { const p = PUESTOS[c.tipo], y = p.y; const obj = Math.atan2((c.y ?? 1) - y + 0.12, p.d); return { x: c.x + Math.cos(c.rot) * p.d, z: c.z + Math.sin(c.rot) * p.d, y, rot: c.rot + Math.PI, mira: c.tipo === 'timon' || c.tipo === 'profundidad' ? 0.02 : c.tipo === 'mapa' ? -0.62 : obj * 0.6, rol: 0, fov: c.tipo === 'timon' ? 74 : 66, giro: p.giro, alza: p.alza }; }
export function posturaEscondite(c) { return { x: c.x, z: c.z, y: ESCONDITE[c.tipo] ?? 0.8, rot: c.rot, mira: 0, rol: c.tipo === 'cama' || c.tipo === 'litera' ? 0.1 : 0, fov: 66, giro: 1.15, alza: 0.6 }; }

// Lleva la cámara de donde esté a la postura pedida, y de vuelta al cuerpo.
export function crearAsiento() {
  let de = null, a = null, clave = null, k = 1, dur = 0.8, gx = 0, gy = 0;
  return {
    get clave() { return clave; }, get quieto() { return k >= 1; }, girado: () => gx,
    ir(nueva, postura, camara, segundos = 0.8) { if (clave === nueva) { a = postura || a; return; } clave = nueva; de = { ...camara }; a = postura; k = 0; dur = segundos; gx = gy = 0; },
    // ent.giro/alza mueven la cabeza dentro de lo que deja el sitio. cuerpo: la cámara de andar (para volver)
    pintar(cuerpo, ent, dt, t, muelle = 0) {
      if (!de) return null; k = Math.min(1, k + dt / dur); const s = suave(k), m = a || cuerpo;
      if (a) { gx = lim(gx + (ent.giro || 0), -(a.giro ?? 1), a.giro ?? 1); gy = lim(gy + (ent.alza || 0), -(a.alza ?? 0.6), a.alza ?? 0.6); if (muelle) { gx *= Math.exp(-dt * muelle); gy *= Math.exp(-dt * muelle); } }
      else if (k >= 1) { de = null; return null; }
      const rot = m.rot + (a ? gx : 0), mira = m.mira + (a ? gy : 0), arco = Math.sin(s * Math.PI), resp = Math.sin(t * 1.5) * 0.004;
      return { x: de.x + (m.x - de.x) * s, z: de.z + (m.z - de.z) * s, y: de.y + (m.y - de.y) * s - arco * 0.05 + (a ? resp : 0), rot: de.rot + angulo(rot - de.rot) * s, mira: de.mira + (mira - de.mira) * s - arco * 0.09, rol: (de.rol || 0) * (1 - s) + (m.rol || 0) * s + arco * 0.025, fov: de.fov + (m.fov - de.fov) * s };
    },
  };
}

// El manejo, siempre analógico. Devuelve los mandos que han cambiado ([k, valor]) y deja en h lo que la vista y el sonido pintan.
export function crearManejo() {
  const h = { tipo: null, timon: 0, planos: 0, palanca: 0, cual: null, niega: null, giro: 0, energia: null, mano: 0 }, mandado = {}, t0 = {};
  return { h,
    empezar(tipo, sub) { Object.assign(h, { tipo, timon: sub.timon || 0, planos: sub.planos || 0, giro: h.giro || 0, energia: { ...sub.energia }, mano: 0, cual: null, niega: null }); this.tiron = 0; },
    dejar() { h.tipo = null; h.mano = 0; h.cual = null; h.niega = null; },
    // ent: la entrada; devuelve true en ent.comido si el ratón se ha gastado en el mando
    // porque(k, v): por qué no se puede poner la palanca k en v, o nada si se puede
    mover(ent, sub, dt, t, porque = () => '') {
      const manda = [], pon = (k, v, cada = 0.05) => { v = Math.round(v * 1000) / 1000; if (mandado[k] === v || t - (t0[k] ?? -9) < cada) return; mandado[k] = v; t0[k] = t; manda.push([k, v]); }, agarra = ent.clicMantenido;
      if (h.tipo === 'timon' || h.tipo === 'profundidad') {
        // el volante pesa: se empuja, y al soltarlo vuelve solo muy despacio. Agarrado con el ratón, se gira arrastrando.
        if (agarra) { h.timon = lim(h.timon + ent.giro * 0.9, -1, 1); h.planos = lim(h.planos - ent.alza * 0.9, -1, 1); ent.giro = ent.alza = 0; }
        if (h.tipo === 'timon') { h.timon = lim(h.timon + ent.ax * dt * 1.15, -1, 1); if (Math.abs(ent.ax) < 0.05 && !agarra) h.timon *= Math.exp(-dt * 0.35); if (Math.abs(h.timon) < 0.004) h.timon = 0; pon('timon', h.timon); }
        // empujar la palanca (adelante) hunde la proa
        h.planos = lim(h.planos + ent.az * dt * 0.9, -1, 1); if (Math.abs(ent.az) < 0.05 && !agarra) h.planos *= Math.exp(-dt * 0.6); if (Math.abs(h.planos) < 0.004) h.planos = 0; if (h.planos || mandado.planos) pon('planos', h.planos);
        const m = ent.cruzV || -Math.sign(ent.rueda || 0); if (h.tipo === 'timon' && m) { const v = lim((sub.energia?.motor || 0) + m, 0, 2), por = m > 0 ? porque('motor', v) : ''; delete mandado.motor; h.cual = 'motor'; h.marcha = t; h.niega = por ? { k: 'motor', por } : null; if (!por) pon('motor', v); }   // y se enseña el reparto un momento: qué marcha llevas, o por qué no da más
        h.mano = Math.min(1, h.mano + dt * 2);
      } else if (h.tipo === 'escucha') {
        // girar los auriculares: el ratón o cualquiera de los dos joysticks
        h.giro = angulo(h.giro + ent.giro * 0.8 + ent.ax * dt * 1.3); ent.giro *= 0.12; h.mano = Math.min(1, h.mano + dt * 2);
      } else if (h.tipo === 'energia') {
        // cuatro palancas con muescas: se mueven a pulso y, al soltarlas, caen en la suya (o vuelven si no hay energía para tanto)
        const e = sub.energia || {}, act = PALANCAS[h.palanca]; h.energia ??= { ...e };
        for (const k of PALANCAS) if (k !== act || t - (t0['m' + k] ?? -9) > 0.22) h.energia[k] += ((e[k] ?? 0) - h.energia[k]) * Math.min(1, dt * 14);
        if (Math.abs(ent.ax) > 0.6) { if (t - (t0.salto ?? -9) > 0.28) { h.palanca = lim(h.palanca + Math.sign(ent.ax), 0, 3); t0.salto = t; } } else t0.salto = -9;
        if (agarra) h.barra = h.palanca; else if (ent.giro && !ent.conMando) { h.barra = lim((h.barra ?? h.palanca) + ent.giro * 2.6, -0.4, 3.4); h.palanca = lim(Math.round(h.barra), 0, 3); }
        const k = PALANCAS[h.palanca], va = e[k] ?? 0; h.cual = k;
        if (agarra) this.tiron = (this.tiron || 0) + Math.abs(ent.alza); const clic = !agarra && this.antes && this.tiron < 0.03; if (!agarra) this.tiron = 0; this.antes = agarra;
        // la E, el botón o un clic: una muesca más; si ya está a tope o no hay para más, abajo
        if (((ent.usar?.toque && !ent.clicMantenido && !clic) || clic) && !ent.conDedos) { const no = va < TOPE[k] ? porque(k, va + 1) : 'tope'; if (no && !va) { h.niega = { k, por: no, t }; h.energia[k] = 0.4; t0['m' + k] = t; } else { delete mandado[k]; pon(k, no ? 0 : va + 1, 0); h.energia[k] = no ? 0 : va + 1; t0['m' + k] = t + 0.25; } }
        const sube = (agarra ? ent.alza * 1.6 : 0) + (Math.abs(ent.az) > 0.15 ? ent.az * dt * 2.6 : 0) - ent.rueda * 0.6;
        if (agarra) ent.giro = ent.alza = 0; else ent.giro *= 0.35; h.mano = Math.min(1, h.mano + dt * 2);
        if (sube) {   // a pulso. Si no hay para tanto, sube un poco, hace tope y al soltarla cae
          const no = sube > 0 && va < TOPE[k] ? porque(k, va + 1) : ''; h.energia[k] = lim(h.energia[k] + sube * (TOPE[k] === 2 ? 1.3 : 1), 0, no ? va + 0.4 : TOPE[k]); t0['m' + k] = t; if (no && h.energia[k] > va + 0.3) h.niega = { k, por: no, t };
          const v = Math.round(h.energia[k]); if (v !== va) { delete mandado[k]; pon(k, v, 0.2); }
        }
        if (h.niega && (t - h.niega.t > 2.6 || (!sube && !porque(h.niega.k, (e[h.niega.k] ?? 0) + 1)))) h.niega = null;   // se calla en cuanto ya hay sitio
      }
      return manda;
    } };
}
