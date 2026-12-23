// Tu cuerpo en primera persona: andar con peso, correr con aliento, agacharse, inclinarse, choques y la cámara atada a los pasos.
// Sin pantalla (se prueba en Node). Deja en yo.camara la postura exacta de la cámara, que la vista usa tal cual:
//   yo.camara = { x, y, z, rot, mira, rol, fov }   (rot y mira como en el contrato; rol + = cabeza hacia la derecha)
// y en yo.pisada = { n, fuerza } cada paso que se da (n crece), para que suene justo cuando la cabeza baja.
export const ALTURA = { pie: 1.62, corre: 1.6, agachado: 1.02, gatas: 0.62 };
export const alturaDe = (p) => ALTURA[p] ?? ALTURA.pie;
export const VEL = { pie: 2.3, corre: 3.4, agachado: 1.2, gatas: 1 };
const ZANCADA = { pie: 0.74, corre: 1.12, agachado: 0.6, gatas: 0.5 }, VAIVEN = { pie: 0.018, corre: 0.042, agachado: 0.014, gatas: 0.026 };
// (las mismas cifras que reglas/comun.js)
export const CORRE_S = 5, RECUPERA_S = 8;   // lo que dura el aliento y lo que tarda en volver
const lim = (v, a, b) => (v < a ? a : v > b ? b : v), hacia = (v, m, tau, dt) => v + (m - v) * (1 - Math.exp(-dt / tau));
export const MIRA_MAX = 1.4;

export function crearCuerpo(o = {}) {
  return { i: 0, lugar: 'sub', x: 0, z: 0, rot: 0, mira: 0, postura: 'pie', vel: 0, andando: false, corriendo: false, linterna: false, escondido: null, usando: null, aliento: 1, jadea: false,
    vx: 0, vz: 0, ojo: ALTURA.pie, vojo: 0, ladeo: 0, fase: 0, vaiven: 0, golpe: 0, aire: 0, pisada: { n: 0, fuerza: 0 }, camara: { x: 0, y: ALTURA.pie, z: 0, rot: 0, mira: 0, rol: 0, fov: 74 }, ...o };
}
export function colocar(yo, { lugar, x, z, rot, mira }) { Object.assign(yo, { x, z, vx: 0, vz: 0 }); if (lugar) yo.lugar = lugar; if (rot != null) yo.rot = rot; if (mira != null) yo.mira = mira; }
const salaEn = (m, x, z) => m.salas.find((s) => x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1);
// ¿hay techo bajo aquí o justo a la entrada de un conducto hacia donde se va?
export function techoBajo(m, x, z, dx = 0, dz = 0) {
  const s = salaEn(m, x, z); if (s && s.alto < 1.2) return true;
  return m.puertas.some((p) => { if (p.tipo !== 'conducto') return false; const u = p.eje === 'x' ? x - p.x : z - p.z, v = p.eje === 'x' ? z - p.z : x - p.x, d = p.eje === 'x' ? dx : dz; return Math.abs(v) < p.ancho / 2 + 0.05 && (Math.abs(u) < 0.42 || (Math.abs(u) < 0.75 && d * u < -0.3)); });
}

// ent: { ax: lado −1..1, az: adelante −1..1, correr, agachar, ladear −1..1, giro, alza } · mundo: { mapas, reglas, puertas, peso 0..1, agua 0..1, vivo }
export function andar(yo, ent, dt, { mapas, reglas, puertas, peso = 0, agua = 0, calma = false }) {
  const m = mapas[yo.lugar], est = puertas?.[yo.lugar], c = Math.cos, s = Math.sin;
  yo.rot += ent.giro || 0; yo.mira = lim(yo.mira + (ent.alza || 0), -MIRA_MAX, MIRA_MAX);
  let ax = ent.ax || 0, az = ent.az || 0; const l = Math.hypot(ax, az); if (l > 1) { ax /= l; az /= l; } const fuerza = Math.min(1, l);
  // adelante = (cos, sin); a la derecha = (−sin, cos)
  const dx = c(yo.rot) * az - s(yo.rot) * ax, dz = s(yo.rot) * az + c(yo.rot) * ax;
  const bajo = m && techoBajo(m, yo.x, yo.z, dx, dz);
  const quiere = ent.correr && fuerza > 0.5 && az > 0.25 && !bajo && !ent.agachar && peso <= 0.6;
  if (yo.aliento <= 0) yo.jadea = true; if (yo.jadea && yo.aliento > 0.35) yo.jadea = false;
  yo.corriendo = quiere && !yo.jadea; yo.postura = bajo ? 'gatas' : ent.agachar ? 'agachado' : yo.corriendo ? 'corre' : 'pie';
  let v = VEL[yo.postura] * (1 - 0.4 * peso) * (1 - 0.2 * agua) * (yo.jadea ? 0.88 : 1); if (az < -0.1) v *= 0.75; else if (Math.abs(ax) > 0.7) v *= 0.88;
  // arranca y frena con peso: cuesta más ponerse a correr y con carga
  const tau = (fuerza > 0.05 ? (yo.corriendo ? 0.24 : 0.13) : 0.085) * (1 + peso * 0.9);
  yo.vx = hacia(yo.vx, dx * v, tau, dt); yo.vz = hacia(yo.vz, dz * v, tau, dt); if (fuerza < 0.05 && Math.hypot(yo.vx, yo.vz) < 0.04) yo.vx = yo.vz = 0;
  const x0 = yo.x, z0 = yo.z, p = m ? reglas.mover(mapas, yo.lugar, est, { x: x0, z: z0 }, { x: x0 + yo.vx * dt, z: z0 + yo.vz * dt }, 0.28) : { x: x0, z: z0 };
  yo.x = p.x; yo.z = p.z; const hecho = Math.hypot(p.x - x0, p.z - z0), pedido = Math.hypot(yo.vx, yo.vz) * dt;
  if (dt > 0 && pedido > 1e-5) { const rx = (p.x - x0) / dt, rz = (p.z - z0) / dt; const choca = pedido - hecho; if (choca / dt > 1.6 && yo.corriendo) yo.golpe = Math.min(1, yo.golpe + 0.6); yo.vx = rx; yo.vz = rz; }   // contra la pared no se guarda empuje
  yo.vel = dt > 0 ? hecho / dt : 0; yo.andando = yo.vel > 0.15;
  yo.aliento = lim(yo.aliento + (yo.corriendo && yo.vel > 2 ? -dt / CORRE_S : dt / RECUPERA_S), 0, 1);
  // inclinarse: la cabeza sale de lado sin mover los pies, y no atraviesa la pared
  let lado = lim(ent.ladear || 0, -1, 1) * (bajo || yo.corriendo ? 0 : 0.36); if (lado && m) { const q = reglas.mover(mapas, yo.lugar, est, yo, { x: yo.x - s(yo.rot) * lado, z: yo.z + c(yo.rot) * lado }, 0.16); lado = Math.sign(lado) * Math.min(Math.abs(lado), Math.hypot(q.x - yo.x, q.z - yo.z)); }
  yo.ladeo = hacia(yo.ladeo, lado, 0.11, dt);
  // los pasos: la fase avanza con lo andado de verdad
  const z = ZANCADA[yo.postura], antes = Math.floor(yo.fase); if (yo.andando) yo.fase += hecho / z; else if (yo.vaiven < 0.05) yo.fase = Math.round(yo.fase);
  if (Math.floor(yo.fase) !== antes) yo.pisada = { n: yo.pisada.n + 1, fuerza: { pie: 0.5, corre: 1, agachado: 0.15, gatas: 0.3 }[yo.postura] };
  yo.vaiven = hacia(yo.vaiven, yo.andando ? Math.min(1, yo.vel / VEL[yo.postura]) : 0, 0.16, dt);
  camara(yo, dt, { peso, calma });
}
// la cámara que sale de ese cuerpo (también quieto: respira)
export function camara(yo, dt, { peso = 0, calma = false } = {}) {
  const meta = ALTURA[yo.postura], k = 95, fr = 17; yo.vojo += ((meta - yo.ojo) * k - yo.vojo * fr) * dt; yo.ojo += yo.vojo * dt;
  yo.aire += dt * (0.24 + (1 - yo.aliento) * 0.5) * Math.PI * 2; yo.golpe *= Math.exp(-dt * 6); yo.fovr = hacia(yo.fovr ?? 0, yo.corriendo && yo.vel > 2 ? 4 : 0, 0.3, dt);
  const q = calma ? 0.25 : 1, a = VAIVEN[yo.postura] * (1 + peso * 0.5) * yo.vaiven * q, f = yo.fase * Math.PI, baja = a - (Math.abs(Math.cos(f)) ** 1.5) * a * 2, lado = Math.sin(f) * a * 0.55, resp = Math.sin(yo.aire) * (0.003 + (1 - yo.aliento) * 0.011) * q;
  const l = yo.ladeo + lado, c = yo.camara;
  c.x = yo.x - Math.sin(yo.rot) * l; c.z = yo.z + Math.cos(yo.rot) * l; c.y = yo.ojo + baja + resp - Math.abs(yo.ladeo) * 0.18 - yo.golpe * 0.05;
  c.rot = yo.rot; c.mira = yo.mira + resp * 0.35 - yo.golpe * 0.04; c.rol = yo.ladeo * 0.42 + Math.sin(f) * a * 0.12; c.fov = 74 + yo.fovr * q;
}
