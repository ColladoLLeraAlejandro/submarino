// Que todos los imports entre carpetas existan de verdad: el archivo está, y exporta los nombres que se le piden. Sin pantalla ni navegador; lo llama comprobar.mjs, y también:
//   node --experimental-vm-modules --no-warnings herramientas/imports.mjs [raíz]
// Enlaza los módulos como lo haría el navegador, sin ejecutarlos. «three» no está aquí (viene de fuera): de él se dan por buenos los nombres.
import fs from 'fs'; import path from 'path'; import vm from 'vm'; import { builtinModules } from 'module'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const raiz = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..')), malos = new Set(), hechos = new Map(), pide = new Map(), externos = new Map(), vistos = new Set();
const rel = (f) => path.relative(raiz, f), texto = (f) => fs.readFileSync(f, 'utf8'), fuera = (s) => s === 'three' || s.startsWith('three/') || s.startsWith('node:') || builtinModules.includes(s);

const entradas = [];
function anda(p) {
  if (!fs.existsSync(p)) { malos.add(`falta la carpeta ${rel(p)}/`); return; }
  for (const x of fs.readdirSync(p, { withFileTypes: true })) { const f = path.join(p, x.name); if (x.isDirectory()) anda(f); else if (/\.m?js$/.test(x.name)) entradas.push(f); }
}
for (const d of ['cliente', 'reglas', 'vista', 'sonido', 'cine']) anda(path.join(raiz, d));

// los nombres que se piden a lo de fuera
function anota(src) {
  for (const m of src.matchAll(/(?:import|export)\s+(?:([\w$]+)\s*,?\s*)?(?:\{([^}]*)\})?\s*(?:\*\s*as\s+[\w$]+\s*)?from\s*['"]([^'"]+)['"]/g)) {
    if (!fuera(m[3])) continue; const s = pide.get(m[3]) || new Set(); if (m[1]) s.add('default');
    for (const n of (m[2] || '').split(',')) { const k = n.trim().split(/\s+as\s+/)[0]; if (k) s.add(k); } pide.set(m[3], s);
  }
}
function sigue(l) {
  for (const f of l) {
    if (vistos.has(f) || !fs.existsSync(f)) continue; vistos.add(f); const src = texto(f); anota(src);
    sigue([...src.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => path.resolve(path.dirname(f), m[1])));
  }
}
sigue(entradas);

function modulo(f) { if (!hechos.has(f)) hechos.set(f, new vm.SourceTextModule(texto(f), { identifier: f })); return hechos.get(f); }
function externo(s) { if (!externos.has(s)) externos.set(s, new vm.SyntheticModule([...(pide.get(s) || [])], () => {}, { identifier: s })); return externos.get(s); }
function enlaza(s, de) {
  if (fuera(s)) return externo(s); if (!/^\.{1,2}\//.test(s)) throw new Error(`${rel(de.identifier)} pide «${s}», que no está en el importmap`);
  const f = path.resolve(path.dirname(de.identifier), s); if (!fs.existsSync(f)) throw new Error(`${rel(de.identifier)} importa ${rel(f)}, que no existe`);
  if (!fs.readdirSync(path.dirname(f)).includes(path.basename(f))) throw new Error(`${rel(de.identifier)} importa ${rel(f)}: no coinciden mayúsculas y minúsculas`);
  return modulo(f);
}
async function entero(f) {
  try { const m = modulo(f); if (m.status === 'unlinked') await m.link(enlaza); return m; } catch (err) { malos.add(`${rel(f)}: ${String(err.message).split('\n')[0].replaceAll(raiz + '/', '')}`); return null; }
}
for (const f of entradas) await entero(f);

// los que se cargan en marcha: import('./x.js'), y los de cliente/modulos.js, traer('carpeta/x.js', ['nombres'])
for (const f of [...vistos]) for (const m of texto(f).matchAll(/import\(\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
  const g = path.resolve(path.dirname(f), m[1]); if (!fs.existsSync(g)) malos.add(`${rel(f)} importa en marcha ${rel(g)}, que no existe`); else await entero(g);
}
for (const m of texto(path.join(raiz, 'cliente/modulos.js')).matchAll(/traer\('([^']+)', \[([^\]]*)\]/g)) {
  const g = path.join(raiz, m[1]); if (!fs.existsSync(g)) { malos.add(`el cliente pide ${m[1]}, que no existe`); continue; }
  const mod = await entero(g); if (!mod) continue; let hay = []; try { hay = Reflect.ownKeys(mod.namespace); } catch { continue; }   // si no se deja leer es que ya ha fallado al enlazar
  for (const n of m[2].split(',').map((x) => x.trim().replace(/['"]/g, ''))) if (!hay.includes(n)) malos.add(`${m[1]} no exporta ${n}()`);
}

// lo que existe aquí pero no está en git faltaría en cualquier copia: se avisa, no es fallo (alguien puede estar a medias)
try {
  const git = new Set(execFileSync('git', ['ls-files'], { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n'));
  if (git.size > 1) for (const f of vistos) if (!git.has(rel(f))) console.log(`  aviso: ${rel(f)} se usa y no está en git`);
} catch { /* una copia sin git */ }
for (const m of malos) console.error(m);
console.log(`  imports: ${vistos.size} archivos, ${malos.size} mal`); process.exit(malos.size ? 1 : 0);
