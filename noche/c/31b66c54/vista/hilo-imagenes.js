// Hilo aparte que lee cada imagen, la encoge a su tope y, si la tarjeta puede, la entrega ya comprimida (BC7, modo 6: un byte por píxel en vez de cuatro).
// En el hilo del juego, encoger una de 1024 lo para 10-20 ms. Se leen de una en una (sin comprimir ocupan 4 MB) y, mientras la tarjeta acaba con unas, se lee la siguiente.
const enMarcha = new Set(); let fila = Promise.resolve(); onmessage = ({ data }) => { fila = fila.then(() => una(data)); };
const O = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
async function una({ n, url, max, bc, srgb, prepara }) {
  if (prepara) { try { if (!monta()) sinTarjeta = true; } catch { sinTarjeta = true; } return; }   // antes de la primera imagen, que en frío tarda
  try {
    const r = await fetch(url, url.startsWith('blob:') ? {} : { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); let i = await createImageBitmap(await r.blob(), O);
    if (i.width > max) { const g = i; i = await createImageBitmap(g, { ...O, resizeWidth: max, resizeHeight: Math.max(1, Math.round(g.height * max / g.width)), resizeQuality: 'high' }); g.close(); }
    if (bc && i.width % 4 === 0 && i.height % 4 === 0 && i.width >= 64) { let c = null; try { c = comprime(i, srgb); } catch { gl = null; }
      if (c) { const p = recoge(c).then((q) => { i.close(); if (q) postMessage({ n, c: q }, [q.datos]); else postMessage({ n, mal: 'la tarjeta no la ha comprimido' }); }, (e) => postMessage({ n, mal: String(e.message || e) })).finally(() => enMarcha.delete(p)); enMarcha.add(p); while (enMarcha.size > 3) await Promise.race(enMarcha); return; } }
    postMessage({ n, i }, [i]);
  } catch (e) { postMessage({ n, mal: String(e.message || e) }); }
}

let gl = null, P1, P2, FB, sinTarjeta = false; const u = {};
const TRI = `#version 300 es
void main(){ gl_Position = vec4( gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0 ); }`;
// copia tal cual (o de sRGB a lineal, para que las reducciones se promedien bien)
const COPIA = `#version 300 es
precision highp float; uniform sampler2D t; uniform bool s; out vec4 o; void main(){ vec4 c = texelFetch( t, ivec2( gl_FragCoord.xy ), 0 ); if ( s ) c.rgb = mix( pow( c.rgb * 0.9478672986 + 0.0521327014, vec3( 2.4 ) ), c.rgb * 0.0773993808, vec3( lessThanEqual( c.rgb, vec3( 0.04045 ) ) ) ); o = c; }`;
// cada píxel que pinta es un bloque de 4x4: busca la recta que mejor pasa por los 16 colores, sus dos extremos y el sitio de cada uno (16 pasos)
const BC7 = `#version 300 es
precision highp float; precision highp int; uniform highp sampler2D t; uniform int nivel; uniform bool s; out uvec4 o;
vec4 p[16]; int k[16];
vec4 extremo( vec4 e, out uvec4 q, out uint b ) {
  e = clamp( e, 0.0, 255.0 ); vec4 q0 = clamp( floor( e * 0.5 + 0.5 ), 0.0, 127.0 ), q1 = clamp( floor( ( e - 1.0 ) * 0.5 + 0.5 ), 0.0, 127.0 ), v0 = q0 * 2.0, v1 = q1 * 2.0 + 1.0;
  bool uno = dot( v1 - e, v1 - e ) <= dot( v0 - e, v0 - e ); b = uno ? 1u : 0u; q = uvec4( uno ? q1 : q0 ); return uno ? v1 : v0;
}
void main() {
  ivec2 z = textureSize( t, nivel ) - 1, a = ivec2( gl_FragCoord.xy ) * 4; vec4 m = vec4( 0.0 ), lo = vec4( 255.0 ), hi = vec4( 0.0 );
  for ( int i = 0; i < 16; i ++ ) { vec4 c = texelFetch( t, min( a + ivec2( i & 3, i >> 2 ), z ), nivel ); if ( s ) c.rgb = mix( pow( c.rgb, vec3( 0.41666 ) ) * 1.055 - 0.055, c.rgb * 12.92, vec3( lessThanEqual( c.rgb, vec3( 0.0031308 ) ) ) ); c *= 255.0; p[i] = c; m += c; lo = min( lo, c ); hi = max( hi, c ); }
  m /= 16.0; vec4 v = hi - lo; mat4 C = mat4( 0.0 ); for ( int i = 0; i < 16; i ++ ) { vec4 d = p[i] - m; C += outerProduct( d, d ); }
  // el eje de partida es la fila de más variación: la diagonal de la caja puede salir perpendicular
  { int j = 0; for ( int i = 1; i < 4; i ++ ) if ( C[i][i] > C[j][j] ) j = i; v = C[j]; }
  for ( int i = 0; i < 6; i ++ ) { vec4 w = C * v; float g = max( max( abs( w.x ), abs( w.y ) ), max( abs( w.z ), abs( w.w ) ) ); if ( g < 1e-6 ) break; v = w / g; }
  float l2 = dot( v, v ), t0 = 0.0, t1 = 0.0; if ( l2 > 1e-9 ) { v /= sqrt( l2 ); t0 = 1e9; t1 = -1e9; for ( int i = 0; i < 16; i ++ ) { float q = dot( p[i] - m, v ); t0 = min( t0, q ); t1 = max( t1, q ); } }
  vec4 e0 = m + v * t0, e1 = m + v * t1, r0, r1; uvec4 q0, q1; uint b0, b1;
  uvec4 Q0, Q1; uint B0, B1; int K[16]; float mejor = 1e20;
  for ( int vez = 0; vez < 3; vez ++ ) {
    r0 = extremo( e0, q0, b0 ); r1 = extremo( e1, q1, b1 ); vec4 d = r1 - r0; float D = dot( d, d ), err = 0.0, aa = 0.0, ab = 0.0, bb = 0.0; vec4 pa = vec4( 0.0 ), pb = vec4( 0.0 );
    for ( int i = 0; i < 16; i ++ ) { float f = D > 0.0 ? clamp( dot( p[i] - r0, d ) / D, 0.0, 1.0 ) : 0.0; int n = int( f * 15.0 + 0.5 ); k[i] = n; float w = floor( float( n ) * 64.0 / 15.0 + 0.5 ) / 64.0, x = 1.0 - w; vec4 h = p[i] - ( r0 + d * w ); err += dot( h, h ); aa += x * x; ab += x * w; bb += w * w; pa += p[i] * x; pb += p[i] * w; }
    if ( err < mejor ) { mejor = err; Q0 = q0; Q1 = q1; B0 = b0; B1 = b1; K = k; }
    float det = aa * bb - ab * ab; if ( abs( det ) < 1e-4 || err < 0.5 ) break; e0 = ( pa * bb - pb * ab ) / det; e1 = ( pb * aa - pa * ab ) / det;
  }
  if ( K[0] > 7 ) { uvec4 x = Q0; Q0 = Q1; Q1 = x; uint y = B0; B0 = B1; B1 = y; for ( int i = 0; i < 16; i ++ ) K[i] = 15 - K[i]; }
  o.x = 64u | ( Q0.r << 7 ) | ( Q1.r << 14 ) | ( Q0.g << 21 ) | ( Q1.g << 28 );
  o.y = ( Q1.g >> 4 ) | ( Q0.b << 3 ) | ( Q1.b << 10 ) | ( Q0.a << 17 ) | ( Q1.a << 24 ) | ( B0 << 31 );
  o.z = B1 | ( uint( K[0] ) << 1 ); for ( int i = 1; i < 8; i ++ ) o.z |= uint( K[i] ) << ( 4 * i );
  o.w = 0u; for ( int i = 0; i < 8; i ++ ) o.w |= uint( K[i + 8] ) << ( 4 * i );
}`;
function monta() {
  gl = new OffscreenCanvas(1, 1).getContext('webgl2', { antialias: false, depth: false, stencil: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
  const pr = (f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, TRI], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn('[vista] sin comprimir imágenes', gl.getProgramInfoLog(p)); return null; } return p; };
  P1 = pr(COPIA); P2 = pr(BC7); if (!P1 || !P2) return false; u.s1 = gl.getUniformLocation(P1, 's'); u.s2 = gl.getUniformLocation(P2, 's'); u.nivel = gl.getUniformLocation(P2, 'nivel'); FB = gl.createFramebuffer(); gl.bindVertexArray(gl.createVertexArray()); gl.bindFramebuffer(gl.FRAMEBUFFER, FB);
  for (const [k, q] of [[gl.UNPACK_FLIP_Y_WEBGL, false], [gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false], [gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE]]) gl.pixelStorei(k, q); return true;
}
function comprime(img, srgb) {
  if (sinTarjeta) return null; if ((!gl || gl.isContextLost()) && !monta()) { sinTarjeta = true; return null; }
  const w = img.width, h = img.height, N = Math.floor(Math.log2(Math.max(w, h))) + 1, crea = (f, n, a, b, min) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, n, f, a, b); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); return x; }, destino = (x) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0);
  const x = crea(gl.RGBA8, 1, w, h, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, img);
  const y = crea(srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, N, w, h, gl.NEAREST_MIPMAP_NEAREST); destino(y); gl.viewport(0, 0, w, h); gl.useProgram(P1); gl.uniform1i(u.s1, srgb); gl.bindTexture(gl.TEXTURE_2D, x); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.deleteTexture(x);
  const z = crea(gl.RGBA32UI, 1, w / 4, h / 4, gl.NEAREST); destino(z); gl.bindTexture(gl.TEXTURE_2D, y); gl.generateMipmap(gl.TEXTURE_2D);
  const niveles = []; let total = 0, mini = -1; for (let i = 0; i < N; i++) { const a = Math.max(1, w >> i), b = Math.max(1, h >> i); niveles.push([a, b, total]); total += ((a + 3) >> 2) * ((b + 3) >> 2) * 16; if (mini < 0 && Math.max(a, b) <= 16) mini = i; }
  const pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, total + 1024, gl.STREAM_READ); gl.useProgram(P2); gl.uniform1i(u.s2, srgb);
  niveles.forEach(([a, b, en], i) => { const c = (a + 3) >> 2, d = (b + 3) >> 2; gl.viewport(0, 0, c, d); gl.uniform1i(u.nivel, i); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, c, d, gl.RGBA_INTEGER, gl.UNSIGNED_INT, en); });
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, y, mini); const [mw, mh] = niveles[mini]; gl.readPixels(0, 0, mw, mh, gl.RGBA, gl.UNSIGNED_BYTE, total);   // una muestra pequeña, para saber cuánta luz trae
  const v = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteTexture(y); gl.deleteTexture(z); return { w, h, niveles, total, mini: mw * mh * 4, v, pbo };
}
// se espera a la tarjeta sin pararla: el juego está pintando con ella
async function recoge({ w, h, niveles, total, mini, v, pbo }) {
  for (let q = 0; gl.getSyncParameter(v, gl.SYNC_STATUS) !== gl.SIGNALED; q++) { if (gl.isContextLost() || q > 4000) return null; await new Promise((r) => setTimeout(r, 2)); }
  const todo = new Uint8Array(total + mini); gl.deleteSync(v); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, todo); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.deleteBuffer(pbo); if (gl.getError()) return null;
  return { w, h, niveles, datos: todo.buffer, mini: todo.slice(total) };
}
