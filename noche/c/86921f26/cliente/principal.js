// Entrada: ?foto=… abre el juego parado en un estado (foto.js); si no, el juego.
const q = new URLSearchParams(location.search);
addEventListener('unhandledrejection', (ev) => { window.__fallo = String(ev.reason?.stack || ev.reason); });
addEventListener('error', (ev) => { window.__fallo ??= String(ev.error?.stack || ev.message); });
if (q.has('foto')) { document.body.classList.add('foto'); (await import('./foto.js')).modoFoto(q); }
else try { await (await import('./juego.js')).empezar(q); } catch (err) {   // ni siquiera ha arrancado lo del cliente: se dice sin depender de nada
  console.error('[cliente] NO CARGA', err); window.__fallo = String(err?.stack || err); const p = document.getElementById('pantalla'); p.innerHTML = '<section class="lado"><h2>No se puede jugar</h2><p class="suave">Falta una parte del juego: no ha cargado. Puede ser la conexión, o que esta copia esté incompleta.</p><nav><button class="op" id="reintentar">Reintentar</button></nav><p class="aviso" id="que-falta"></p></section>'; p.className = 'ver'; p.querySelector('#que-falta').textContent = String(err?.message || err).slice(0, 200); p.querySelector('button').onclick = () => location.reload();
}
