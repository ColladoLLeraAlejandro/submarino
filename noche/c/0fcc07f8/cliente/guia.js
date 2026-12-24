// «Aprender solo» en pantalla: qué paso es, para qué sirve, qué hay que hacer y cuántos quedan. No se apaga hasta cumplirlo.
import { enModoMando } from './mando.js';
import { cap } from './ayudas.js';
const CLAVE = 'submarino2-leccion'; let g = { k: 0, hechos: [] }; try { const x = JSON.parse(localStorage.getItem(CLAVE)); if (Number.isInteger(x?.k) && Array.isArray(x.hechos)) g = x; } catch {}
const guarda = () => { try { localStorage.setItem(CLAVE, JSON.stringify(g)); } catch {} };
export const porDonde = () => g.k, hechos = () => new Set(g.hechos);
export function vaPor(k, hecho = null) { g.k = k; if (hecho && !g.hechos.includes(hecho)) g.hechos.push(hecho); guarda(); }

const n = (tag, clase, ...h) => { const o = document.createElement(tag); if (clase) o.className = clase; o.append(...h.filter((x) => x != null)); return o; };
// la lista de pasos, para entrar directo a uno: en la pausa y antes de empezar
export function nodosPasos(LECCION, actual, alElegir) {
  const ya = hechos(); return n('ol', 'pasos', ...LECCION.map((P, k) => { const b = n('button', `op menor${k === actual ? ' este' : ''}${ya.has(P.id) ? ' ya' : ''}`, n('b', '', `${k + 1}`), P.nombre); b.type = 'button'; b.dataset.paso = k + 1; b.addEventListener('click', () => alElegir(k)); return n('li', '', b); }));
}

export function crearGuia(raiz) {
  const p = n('section', 'guia-paso'); raiz.append(p); let antes = '';
  return {
    pintar(o, LECCION, callada = false) {
      const P = o && LECCION[o.k], m = enModoMando(), clave = P ? [o.k, o.hecho, o.bien, o.aviso, m].join('|') : ''; p.classList.toggle('ver', !!P && !callada); if (clave === antes) return; antes = clave; if (!P) return;
      const teclas = (l) => l.map(cap), pie = m ? [n('span', '', ...teclas(['Start']), 'saltar, repetir o elegir paso')] : [n('span', '', ...teclas(['N']), 'saltar'), n('span', '', ...teclas(['B']), 'repetir'), n('span', '', ...teclas(['Esc']), 'todos los pasos')];
      p.classList.toggle('bien', !!o.bien);
      p.replaceChildren(n('small', 'cuenta', `Paso ${o.k + 1} de ${LECCION.length}`), n('div', 'barra', ...LECCION.map((_, i) => n('i', i < o.k || (i === o.k && o.bien) ? 'ya' : i === o.k ? 'este' : ''))), n('h3', '', `${o.k + 1}. ${P.nombre}`),
        ...(o.bien ? [n('div', 'hecho', 'Hecho'), n('div', 'para', P.bien || '')] : [n('div', 'para', P.para), n('ol', '', ...P.haz.map((h, i) => n('li', i < o.hecho ? 'ya' : i === o.hecho ? 'ahora' : '', n('span', 'teclas', ...teclas(h[m ? 1 : 0])), h[2]))), o.aviso ? n('div', 'aviso-paso', o.aviso) : '']), n('div', 'pie-paso', ...pie));
    },
  };
}
