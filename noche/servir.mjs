// Servidor mínimo para probar: node servir.mjs → http://127.0.0.1:6500/ (el primer puerto libre de 6500 a 6509, solo este Mac).
// PUERTO=6503 fija uno. Para jugar en la misma wifi: WIFI=1 node servir.mjs → https://<ip-de-este-Mac>:6500/ (el navegador
// avisa la primera vez, porque el certificado lo hace este Mac: Configuración avanzada → Continuar; sin https no hay micro).
import http from 'http'; import https from 'https'; import fs from 'fs'; import path from 'path'; import os from 'os'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const dir = process.env.RAIZ ? path.resolve(process.env.RAIZ) : path.dirname(fileURLToPath(import.meta.url));   // RAIZ=<carpeta>: sirve otra copia, por ejemplo la de empaquetar
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.ktx2': 'image/ktx2', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2' };
// Lo que apunta cliente/registro.js, solo desde este mismo Mac: una línea por negro largo en registro/negros.jsonl (tope, 1 MB)
function apuntar(req, res) {
  const fin = (n) => { res.writeHead(n); res.end(); }, d = path.join(dir, 'registro'), f = path.join(d, 'negros.jsonl'); if (!/^(::1|127\.|::ffff:127\.)/.test(req.socket.remoteAddress || '') || !/^application\/json/.test(req.headers['content-type'] || '')) return fin(403);
  let t = ''; req.setEncoding('utf8'); req.on('data', (c) => { t += c; if (t.length > 65536) req.destroy(); }); req.on('end', () => { try { const x = JSON.stringify(JSON.parse(t)); fs.mkdirSync(d, { recursive: true }); if ((fs.statSync(f, { throwIfNoEntry: false })?.size || 0) > 1048576) return fin(413); fs.appendFileSync(f, x + '\n'); fin(204); } catch { fin(400); } });
}
function servir(req, res) {
  if (req.method === 'POST' && req.url === '/registro') return apuntar(req, res);
  let f; try { f = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
  if (f.endsWith('/')) f += 'index.html';
  const ruta = path.join(dir, path.normalize(f)); let st = null;
  try { st = fs.statSync(ruta); } catch {}
  if (!ruta.startsWith(dir + path.sep) || /[\\/]\./.test(ruta.slice(dir.length)) || !st?.isFile()) { res.writeHead(404); return res.end('no'); }
  const marca = `"${st.size}-${Math.round(st.mtimeMs)}"`, cab = { 'Content-Type': TIPOS[path.extname(ruta).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: marca, 'Accept-Ranges': 'bytes' };
  if (req.headers['if-none-match'] === marca) { res.writeHead(304, cab); return res.end(); }
  const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
  if (r && +r[1] < st.size) {
    const a = +r[1], b = r[2] ? Math.min(+r[2], st.size - 1) : st.size - 1;
    res.writeHead(206, { ...cab, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1 }); return fs.createReadStream(ruta, { start: a, end: b }).pipe(res);
  }
  res.writeHead(200, { ...cab, 'Content-Length': st.size }); req.method === 'HEAD' ? res.end() : fs.createReadStream(ruta).pipe(res);
}
// arranca en el primer puerto libre y devuelve { url, puerto, cerrar }
export async function arrancar({ puerto = Number(process.env.PUERTO) || 0, wifi = !!process.env.WIFI } = {}) {
  let credenciales = null;
  if (wifi) {
    const c = path.join(dir, '.certificado'), clave = path.join(c, 'clave.pem'), cer = path.join(c, 'cert.pem'); fs.mkdirSync(c, { recursive: true });
    if (!fs.existsSync(clave)) execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '825', '-subj', '/CN=submarino-casa', '-keyout', clave, '-out', cer], { stdio: 'ignore' });
    credenciales = { key: fs.readFileSync(clave), cert: fs.readFileSync(cer) };
  }
  const lista = puerto ? [puerto] : Array.from({ length: 10 }, (_, i) => 6500 + i);
  for (const p of lista) {
    const s = wifi ? https.createServer(credenciales, servir) : http.createServer(servir);
    const ok = await new Promise((si) => { s.once('error', () => si(false)); s.listen(p, wifi ? '0.0.0.0' : '127.0.0.1', () => si(true)); });
    if (ok) return { puerto: p, url: `${wifi ? 'https' : 'http'}://127.0.0.1:${p}/`, cerrar: () => new Promise((si) => { s.close(si); s.closeAllConnections?.(); }) };
  }
  throw new Error(`Sin puerto libre (${lista[0]}–${lista.at(-1)})`);
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const s = await arrancar(); console.log(`Submarino 2 en ${s.url}`);
  if (process.env.WIFI) for (const i of Object.values(os.networkInterfaces()).flat()) if (i?.family === 'IPv4' && !i.internal) console.log(`  en la wifi: https://${i.address}:${s.puerto}/`);
}
