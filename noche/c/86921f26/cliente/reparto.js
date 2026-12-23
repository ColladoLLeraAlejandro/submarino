// El cuadro de energía, en palabras: qué palanca tienes, qué está dado, cuánto queda y por qué no sube una. Solo mientras estás en él.
const NOMBRE = { motor: 'Motor', luces: 'Luces', bomba: 'Bomba', escucha: 'Escucha' }, TOPE = { motor: 2 };
const PORQUE = { llena: 'No da para más: baja otra', seca: 'Sin batería solo aguanta una', quemado: 'Quemada: arregla antes el cuadro', amarrado: 'Amarrados, el motor no da más' };
export function crearReparto(raiz) {
  const p = document.createElement('div'); p.className = 'reparto'; p.innerHTML = `<div class="queda"></div><ul>${Object.keys(NOMBRE).map((k) => `<li data-k="${k}"><span>${NOMBRE[k]}</span><b>${'<i></i>'.repeat(TOPE[k] || 1)}</b></li>`).join('')}</ul>`; raiz.append(p);
  const queda = p.firstChild, li = [...p.querySelectorAll('li')]; let antes = '';
  return { pintar(e, h, reglas) {
    const E = e?.sub.energia, max = e && reglas.energiaMax(e), dado = e ? Object.values(E).reduce((a, b) => a + b, 0) : 0, no = h?.niega, k = e ? [h.cual, ...Object.values(E), max, no?.k, no?.por].join() : ''; if (k === antes) return; antes = k; p.classList.toggle('ver', !!e); if (!e) return;
    queda.textContent = no ? PORQUE[no.por] || '' : dado < max ? (max - dado > 1 ? `Quedan ${max - dado} por dar` : 'Queda una por dar') : 'Todo repartido'; queda.classList.toggle('no', !!no);
    for (const x of li) { const q = x.dataset.k; x.classList.toggle('esta', q === h.cual); x.classList.toggle('no', q === no?.k); [...x.querySelectorAll('i')].forEach((b, n) => b.classList.toggle('si', n < E[q])); }
  } };
}
