// Lo justo de MQTT 3.1.1 por WebSocket (calidad 0): conectar, suscribirse a un tema, publicar y latir. Se conecta a VARIOS repartidores
// públicos a la vez y quita los repetidos: así quien crea y quien entra siempre coinciden en alguno, aunque otro esté caído.
export const REPARTIDORES = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081'];
const cod = new TextEncoder(), dec = new TextDecoder();
const texto = (s) => { const b = cod.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
export function paquete(tipo, cuerpo) { const l = []; let n = cuerpo.length; do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; l.push(b); } while (n); const r = new Uint8Array(1 + l.length + cuerpo.length); r[0] = tipo; r.set(l, 1); r.set(cuerpo, 1 + l.length); return r; }
// saca los paquetes enteros que haya en un trozo de bytes: { paquetes: [{ tipo, datos }], resto }
export function trocear(b) {
  const paquetes = []; let i = 0;
  while (i + 2 <= b.length) { let n = 0, m = 1, j = i + 1, x; do { if (j >= b.length || j > i + 4) { x = -1; break; } x = b[j++]; n += (x & 127) * m; m *= 128; } while (x & 128); if (x === -1 || j + n > b.length) break; paquetes.push({ tipo: b[i], datos: b.subarray(j, j + n) }); i = j + n; }
  return { paquetes, resto: b.slice(i) };
}
export function leerPublicado({ tipo, datos }) { const l = (datos[0] << 8) | datos[1], q = (tipo >> 1) & 3; return { tema: dec.decode(datos.subarray(2, 2 + l)), texto: dec.decode(datos.subarray(2 + l + (q ? 2 : 0))) }; }
// testamento: lo que el repartidor dice por mí si se me corta la conexión sin despedirme (se cierra el navegador, se va la luz). Solo es una pista.
const ESPERA_MAX = 20000, LATE = 10000, MUERTA = 25000;
export function crearBuzon({ tema, alMensaje, alCambio = () => {}, repartidores = REPARTIDORES, testamento = null }) {
  const vistos = new Set(), lineas = []; let cerrado = false, n = 0, oido = 0; const yo = Math.random().toString(36).slice(2, 9), ms = () => performance.now();
  const recibir = (t) => { let m; try { m = JSON.parse(t); } catch { return; } if (!m || typeof m !== 'object' || typeof m._ !== 'string' || m._.startsWith(yo + '.') || vistos.has(m._)) return; vistos.add(m._); if (vistos.size > 600) vistos.delete(vistos.values().next().value); alMensaje(m); };
  repartidores.forEach((url, k) => {
    const li = { ws: null, lista: false, espera: 1000, rx: 0, veces: 0, plazo: 0, luego: 0, sonda: 0 }; lineas.push(li);
    // se suelta sin esperar a que el navegador dé el cierre por bueno: con la red caída puede tardar mucho
    li.soltar = (ya) => {
      const { ws } = li; clearTimeout(li.plazo); clearTimeout(li.luego); li.ws = null; li.sonda = 0; if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch {} }
      const antes = li.lista; li.lista = false; if (antes) alCambio(abiertas()); if (cerrado) return;
      if (ya) li.espera = 1000; li.luego = setTimeout(li.abrir, ya ? 50 : li.espera * (0.8 + Math.random() * 0.4)); if (!ya) li.espera = Math.min(abiertas() ? ESPERA_MAX : 5000, li.espera * 1.7);   // sin ninguna abierta, más a menudo
    };
    li.abrir = () => {
      if (cerrado) return; let ws; try { ws = new WebSocket(url, 'mqtt'); } catch { return li.soltar(); } ws.binaryType = 'arraybuffer'; li.ws = ws; li.veces++; let resto = new Uint8Array(0); li.plazo = setTimeout(() => li.soltar(), 9000);
      ws.onopen = () => { const t = testamento && JSON.stringify({ ...testamento, _: `${yo}.t${k}.${li.veces}` }); ws.send(paquete(0x10, [...texto('MQTT'), 4, t ? 6 : 2, 0, 30, ...texto(`s2-${yo}-${k}`), ...(t ? [...texto(tema), ...texto(t)] : [])])); };
      ws.onmessage = (ev) => {
        li.rx = oido = ms(); li.sonda = 0; const b = new Uint8Array(ev.data); let t = b; if (resto.length) { t = new Uint8Array(resto.length + b.length); t.set(resto); t.set(b, resto.length); } const r = trocear(t); resto = r.resto; if (resto.length > 2e6) return li.soltar();
        for (const p of r.paquetes) { const q = p.tipo >> 4; if (q === 2) { if (p.datos[1]) return li.soltar(); ws.send(paquete(0x82, [0, 1, ...texto(tema), 0])); } else if (q === 9) { if (p.datos[2] === 0x80) return li.soltar(); clearTimeout(li.plazo); li.lista = true; li.espera = 1000; alCambio(abiertas()); } else if (q === 3) recibir(leerPublicado(p).texto); }
      };
      ws.onclose = () => li.soltar(); ws.onerror = () => {};
    }; li.abrir();
  });
  const abiertas = () => lineas.filter((l) => l.lista).length, ping = (l) => { try { l.ws.send(new Uint8Array([0xc0, 0])); } catch {} };
  let ultPing = ms(); const latido = setInterval(() => { const t = ms(), toca = t - ultPing >= LATE; if (toca) ultPing = t; for (const l of lineas) { if (!l.lista) continue; if (t - l.rx > MUERTA || (l.sonda && t - l.sonda > 4000)) l.soltar(true); else if (toca) ping(l); } }, 1000);
  return { abiertas, oido: () => oido,   // cuándo llegó algo por última vez: también vuelve lo que uno mismo publica, así que dice si hay internet
    // tras dormirse el ordenador o cambiar de red: las líneas parecen abiertas y no lo están. Se les pregunta, y la que no conteste en 4 s se rehace
    despertar() { const t = ms(); for (const l of lineas) if (l.lista) { l.sonda ||= t; ping(l); } else if (l.luego && !l.ws) l.soltar(true); },
    publicar(o) { if (cerrado) return 0; const p = paquete(0x30, new Uint8Array([...texto(tema), ...cod.encode(JSON.stringify({ ...o, _: `${yo}.${n++}` }))])); let k = 0; for (const l of lineas) if (l.lista && l.ws.readyState === 1 && l.ws.bufferedAmount < 200000) { l.ws.send(p); k++; } return k; },
    cerrar() { cerrado = true; clearInterval(latido); for (const l of lineas) { try { if (l.lista) l.ws.send(new Uint8Array([0xe0, 0])); } catch {} l.soltar(); } } };
}
