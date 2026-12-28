// Dibuja un codigo QR (version 4, correccion M: hasta 62 letras). Alcanza para el link del celu y no hace falta ninguna libreria.
const N = 33, DATOS = 64, EC = 18, EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const por = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
function correccion(d) {
  let g = [1]; for (let i = 0; i < EC; i++) { const n = [...g, 0]; for (let j = 0; j < g.length; j++) n[j + 1] ^= por(g[j], EXP[i]); g = n; }
  const r = [...d, ...Array(EC).fill(0)]; for (let i = 0; i < d.length; i++) { const q = r[i]; if (q) for (let j = 0; j < g.length; j++) r[i + j] ^= por(g[j], q); } return r.slice(d.length);
}
export function matrizQR(texto) {
  const b = [...new TextEncoder().encode(texto)]; if (b.length > 62) throw new Error('El link es muy largo para el QR');
  let bits = '0100' + b.length.toString(2).padStart(8, '0') + b.map(v => v.toString(2).padStart(8, '0')).join('') + '0000'; bits = bits.slice(0, DATOS * 8); bits += '0'.repeat((8 - bits.length % 8) % 8);
  const d = bits.match(/.{8}/g).map(v => parseInt(v, 2)); for (let i = 0; d.length < DATOS; i++) d.push(i % 2 ? 17 : 236);
  const A = d.slice(0, 32), B = d.slice(32), ea = correccion(A), eb = correccion(B), todo = []; for (let i = 0; i < 32; i++) todo.push(A[i], B[i]); for (let i = 0; i < EC; i++) todo.push(ea[i], eb[i]);
  const m = Array.from({ length: N }, () => Array(N).fill(null)), pon = (f, c, v) => { if (f >= 0 && c >= 0 && f < N && c < N) m[f][c] = v; };
  for (const [f0, c0] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let f = -1; f < 8; f++) for (let c = -1; c < 8; c++) { const k = Math.max(Math.abs(f - 3), Math.abs(c - 3)); pon(f0 + f, c0 + c, k !== 2 && k < 4); }
  for (let i = 8; i < N - 8; i++) m[6][i] = m[i][6] = i % 2 === 0;
  for (let f = -2; f < 3; f++) for (let c = -2; c < 3; c++) m[26 + f][26 + c] = Math.max(Math.abs(f), Math.abs(c)) !== 1;
  const fmt = 0x5412, bit = (i) => !!(fmt >> i & 1); // correccion M, mascara 0
  for (let i = 0; i < 15; i++) { if (i < 6) m[i][8] = bit(i); else if (i < 8) m[i + 1][8] = bit(i); else m[N - 15 + i][8] = bit(i); if (i < 8) m[8][N - 1 - i] = bit(i); else if (i < 9) m[8][7] = bit(i); else m[8][14 - i] = bit(i); }
  m[N - 8][8] = true;
  const s = todo.map(v => v.toString(2).padStart(8, '0')).join(''); let k = 0, sube = true;
  for (let c = N - 1; c > 0; c -= 2) { if (c === 6) c--; for (let i = 0; i < N; i++) { const f = sube ? N - 1 - i : i; for (const q of [c, c - 1]) if (m[f][q] === null) m[f][q] = (s[k++] === '1') !== ((f + q) % 2 === 0); } sube = !sube; }
  return m;
}
export function dibujarQR(lienzo, texto) {
  const m = matrizQR(texto), e = 8, b = 4, x = lienzo.getContext('2d'); lienzo.width = lienzo.height = (N + b * 2) * e; x.fillStyle = '#fff'; x.fillRect(0, 0, lienzo.width, lienzo.height); x.fillStyle = '#1a0d10';
  m.forEach((f, i) => f.forEach((v, j) => { if (v) x.fillRect((j + b) * e, (i + b) * e, e, e); }));
}
