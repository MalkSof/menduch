// Construye la ciudad a partir de calle.bin y techos.bin (JSON con gzip) y los atlas de fachadas.
// Mapa: x = este, y = norte (metros, origen en el Obelisco). Three: X = x, Y = altura, Z = -y.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { fundir } from './liviano.js';

export const lienzo = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h; f(c.getContext('2d'), w, h);
  return c;
};
export const textura = (c, rx = 1, ry = 1) => {
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry); t.anisotropy = 8;
  return t;
};
// Granulado: se dibuja una sola vez y despues se estampa (punto por punto trababa la entrada en el celu).
let grano;
const ruido = (g, w, h, n, a) => {
  grano ||= lienzo(256, 256, (x) => { for (let i = 0; i < 2500; i++) { const v = Math.random() * 255 | 0; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2); } });
  g.save(); g.globalAlpha = a; g.beginPath(); g.rect(0, 0, w, h); g.clip();
  for (let q = Math.max(1, Math.round(n / (w * h) * 65536 / 2500)); q > 0; q--) { const ox = -Math.random() * 256, oy = -Math.random() * 256; for (let x = ox; x < w; x += 256) for (let y = oy; y < h; y += 256) g.drawImage(grano, x, y); }
  g.restore();
};

// ---------------------------------------------------------------- recorrido
export class Pista {
  constructor(ciudad) {
    const r = ciudad.route, n = r.length;
    this.n = n; this.L = ciudad.L; this.paso = ciudad.L / n;
    this.x = r.map(p => p[0]); this.y = r.map(p => p[1]); this.w = r.map(p => p[2]);
    this.tx = []; this.ty = []; this.k = [];
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, b = (i + 1) % n;
      const dx = this.x[b] - this.x[a], dy = this.y[b] - this.y[a], l = Math.hypot(dx, dy);
      this.tx.push(dx / l); this.ty.push(dy / l);
    }
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, b = (i + 1) % n;
      this.k.push((this.tx[a] * this.ty[b] - this.ty[a] * this.tx[b]) / (2 * this.paso));
    }
    for (let j = 0; j < 2; j++) this.k = this.k.map((v, i) => (this.k[(i + n - 1) % n] + 2 * v + this.k[(i + 1) % n]) / 4);
  }
  // posicion a distancia s con desvio lateral d (positivo = derecha)
  en(s, d = 0, o = {}) {
    s = ((s % this.L) + this.L) % this.L;
    const f = s / this.paso, i = Math.floor(f) % this.n, j = (i + 1) % this.n, t = f - Math.floor(f);
    const m = (a) => a[i] + (a[j] - a[i]) * t;
    let tx = m(this.tx), ty = m(this.ty); const l = Math.hypot(tx, ty); tx /= l; ty /= l;
    o.tx = tx; o.ty = ty; o.w = m(this.w); o.k = m(this.k);
    o.x = m(this.x) + ty * d; o.y = m(this.y) - tx * d;
    return o;
  }
  // proyecta un punto cerca del indice previo
  proyectar(x, y, cerca, r = 14) {
    let mejor = 1e9, bi = 0;
    const lim = cerca < 0 ? this.n : r * 2 + 1;
    for (let q = 0; q < lim; q++) {
      const i = cerca < 0 ? q : (cerca - r + q + this.n) % this.n;
      const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2;
      if (d < mejor) { mejor = d; bi = i; }
    }
    const dx = x - this.x[bi], dy = y - this.y[bi];
    const av = dx * this.tx[bi] + dy * this.ty[bi];
    const s = (bi * this.paso + av + this.L) % this.L;
    const c = this.en(s);
    return { i: bi, s, d: (x - c.x) * c.ty - (y - c.y) * c.tx, w: c.w, tx: c.tx, ty: c.ty, k: c.k };
  }
}

// ---------------------------------------------------------------- mallas en trozos
export const ajuste = { bloque: 1, grupo: 1 }; // en el celu, bloques mas grandes: menos ordenes de dibujo
class Trozos {
  constructor(lado = 230) { this.l = lado * ajuste.bloque; this.m = new Map(); }
  de(x, y) {
    const k = Math.floor(x / this.l) + ',' + Math.floor(y / this.l);
    let t = this.m.get(k);
    if (!t) this.m.set(k, t = { p: [], n: [], u: [], c: [], i: [] });
    return t;
  }
  mallas(mat, sombra = true) {
    const g = new T.Group();
    for (const t of this.m.values()) {
      const b = new T.BufferGeometry();
      b.setAttribute('position', new T.Float32BufferAttribute(t.p, 3));
      b.setAttribute('normal', new T.Float32BufferAttribute(t.n, 3));
      if (t.u.length) b.setAttribute('uv', new T.Float32BufferAttribute(t.u, 2));
      if (t.c.length) b.setAttribute('color', new T.Float32BufferAttribute(t.c, 3));
      b.setIndex(t.i);
      const m = new T.Mesh(b, mat); m.castShadow = sombra; m.receiveShadow = true; m.matrixAutoUpdate = false;
      g.add(m);
    }
    return g;
  }
}
const lin = (v) => Math.pow(v / 255, 2.2);

export const noche = { value: 0 };
// De noche: las partes oscuras de la foto (vidrios) se encienden y los carteles brillan.
export const conNoche = (mat, carteles, piso = .75) => {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uNoche = noche;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMundo; uniform float uNoche;
      float az(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }`)
      .replace('#include <emissivemap_fragment>', `
      if (uNoche > 0.0) { float plena = smoothstep(.5, 1.0, uNoche);
        vec3 c = diffuseColor.rgb; float l = dot(c, vec3(.3, .6, .1)); float mx = max(c.r, max(c.g, c.b)); float sat = (mx - min(c.r, min(c.g, c.b))) / (mx + .02);
        float bajo = exp(-vMundo.y / 8.0);
        totalEmissiveRadiance += c * vec3(1.0, .72, .42) * (bajo * ${piso.toFixed(2)} + .035) * uNoche;
        ${carteles ? `float cel = az(floor(vec3((vMundo.x + vMundo.z) / 2.3, vMundo.y / 3.3, (vMundo.x - vMundo.z) / 2.3)));
        float vid = smoothstep(.075, .015, l) * step(.66, cel) * step(5.5, vMundo.y);
        totalEmissiveRadiance += vid * mix(vec3(1.0, .62, .25), vec3(.8, .9, 1.0), step(.92, cel)) * (.16 + l * 5.0) * plena;
        float cart = smoothstep(.45, .8, sat) * smoothstep(.12, .4, mx) * smoothstep(15.0, 7.0, vMundo.y);
        totalEmissiveRadiance += c * cart * 2.6 * plena;` : ''}
      }`);
  };
  return mat;
};

// ---------------------------------------------------------------- edificios
export function edificios(c, atlas) {
  const g = new T.Group(), A = c.atlas;
  const tr = atlas.map(() => new Trozos());
  for (const q of c.photo) {
    const [x0, y0, x1, y1, z0, z1] = q.slice(0, 6).map(v => v / 20), [p, u0, v0, u1, v1, r, gg, b] = q.slice(6);
    const t = tr[p].de(x0, y0), n = t.p.length / 3, l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const nx = (y1 - y0) / l, ny = -(x1 - x0) / l;
    t.p.push(x0, z0, -y0, x1, z0, -y1, x1, z1, -y1, x0, z1, -y0);
    const e = .6;
    t.u.push((u0 + e) / A, 1 - (v0 - e) / A, (u1 - e) / A, 1 - (v0 - e) / A, (u1 - e) / A, 1 - (v1 + e) / A, (u0 + e) / A, 1 - (v1 + e) / A);
    for (let i = 0; i < 4; i++) { t.n.push(nx, 0, -ny); t.c.push(r / 191, gg / 191, b / 191); }
    t.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  tr.forEach((t, i) => g.add(t.mallas(conNoche(new T.MeshLambertMaterial({ map: atlas[i], vertexColors: true }), true))));

  // medianeras: revoque con manchas y alguna ventanita suelta, como corresponde
  const med = textura(lienzo(1024, 1024, (x, w, h) => { // contrafrentes: cuatro pisos por cuatro ventanas, con persianas, aires y caños
    x.fillStyle = '#f1efea'; x.fillRect(0, 0, w, h); ruido(x, w, h, 14000, .05);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(60,50,40,.16)'; x.fillRect(0, i * 256 + 250, w, 5); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, i * 256 + 255, w, 2); }
    for (let i = 0; i < 16; i++) {
      const a = i % 4 * 256 + 74, b = (i >> 2) * 256 + 66, an = i % 4 === 2 ? 70 : 108, al = i % 4 === 2 ? 84 : 128, baja = [0, .35, .7, .2, 1, .5, 0, .15][(i * 5 + (i >> 2)) % 8];
      const gr = x.createLinearGradient(0, b + al, 0, b + al + 110); gr.addColorStop(0, 'rgba(70,55,40,.2)'); gr.addColorStop(1, 'rgba(70,55,40,0)'); x.fillStyle = gr; x.fillRect(a, b + al, an, 110);
      x.fillStyle = '#fbfaf5'; x.fillRect(a - 8, b - 8, an + 16, al + 16); x.fillStyle = '#26303a'; x.fillRect(a, b, an, al); x.fillStyle = 'rgba(150,185,205,.28)'; x.beginPath(); x.moveTo(a, b); x.lineTo(a + an * .6, b); x.lineTo(a, b + al * .8); x.fill();
      x.fillStyle = '#e9e5da'; x.fillRect(a + an / 2 - 3, b, 6, al); if (baja) { x.fillStyle = ['#d8cfbd', '#b9b2a4', '#e6e0d2', '#9aa79b'][i % 4]; x.fillRect(a, b, an, al * baja); x.fillStyle = 'rgba(0,0,0,.14)'; for (let j = 0; j < al * baja; j += 7) x.fillRect(a, b + j, an, 2); }
      x.fillStyle = '#c9c2b4'; x.fillRect(a - 13, b + al + 6, an + 26, 9); if (i * 7 % 5 < 2) { x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(a + 14, b + al + 26, 72, 48); x.fillStyle = '#e4e1d8'; x.fillRect(a + 10, b + al + 20, 72, 46); x.fillStyle = '#7d8183'; x.beginPath(); x.arc(a + 34, b + al + 43, 17, 0, 7); x.fill(); }
    }
    for (const px of [30, 542]) { x.fillStyle = 'rgba(0,0,0,.16)'; x.fillRect(px + 9, 0, 5, h); x.fillStyle = '#d5d0c4'; x.fillRect(px, 0, 9, h); }
  }));
  const lisa = textura(lienzo(512, 512, (x, w, h) => { // paredon: revoque con manchas y grietas
    x.fillStyle = '#f1efea'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const px = Math.random() * w, py = Math.random() * h, gr = x.createLinearGradient(0, py, 0, py + 160);
      gr.addColorStop(0, 'rgba(70,60,50,.07)'); gr.addColorStop(1, 'rgba(70,60,50,0)');
      x.fillStyle = gr; x.fillRect(px, py, 6 + Math.random() * 40, 160);
    }
    ruido(x, w, h, 5000, .05);
    x.strokeStyle = 'rgba(70,60,50,.22)'; for (let i = 0; i < 5; i++) { let a = Math.random() * w, b = Math.random() * h; x.beginPath(); x.moveTo(a, b); for (let j = 0; j < 9; j++) x.lineTo(a += (Math.random() - .5) * 26, b += 8 + Math.random() * 12); x.stroke(); }
    for (let i = 0; i < 6; i++) { x.fillStyle = `rgba(${i % 2 ? '255,252,244' : '150,132,112'},.13)`; x.fillRect(Math.random() * w, Math.random() * h, 60 + Math.random() * 90, 40 + Math.random() * 70); }
  }));
  const clasica = textura(lienzo(256, 256, (x, w, h) => {
    x.fillStyle = '#f5f2ec'; x.fillRect(0, 0, w, h); ruido(x, w, h, 2500, .05);
    x.fillStyle = 'rgba(60,45,30,.35)'; x.fillRect(0, 0, w, 7); x.fillStyle = '#fffdf6'; x.fillRect(0, 7, w, 12);
    for (const px of [38, 166]) {
      x.fillStyle = '#d9d2c4'; x.fillRect(px - 9, 56, 70, 158); x.fillStyle = '#39424c'; x.fillRect(px, 74, 52, 132);
      x.fillStyle = '#39424c'; x.beginPath(); x.arc(px + 26, 76, 26, Math.PI, 0); x.fill();
      x.fillStyle = '#efe9dc'; x.fillRect(px + 24, 50, 4, 156); x.fillRect(px, 120, 52, 4); x.fillRect(px - 12, 206, 76, 10);
    }
  }));
  const pl = [lisa, med, clasica].map(() => new Trozos()), esc = [11, 13, 7];
  for (let [a0, b0, a1, b1, h0, h1, r, gg, b, tipo] of c.plain) {
    const x0 = a0 / 20, y0 = b0 / 20, x1 = a1 / 20, y1 = b1 / 20, z0 = h0 / 20, z1 = h1 / 20;
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, suerte = Math.abs(Math.sin(a0 * .37 + b0 * .91) * 43.7) % 1; if (tipo < 2) tipo = l > 5 && z1 - z0 > 5 && suerte < .9 ? 1 : 0; // con ventanas o paredon
    const t = pl[tipo].de(x0, y0), n = t.p.length / 3;
    const nx = (y1 - y0) / l, ny = -(x1 - x0) / l, e = esc[tipo], o = tipo === 2 ? 0 : tipo ? Math.floor(suerte * 40) % 4 / 4 : (x0 * .37 + y0 * .71) % 1;
    const lu = tipo === 2 ? Math.max(1, Math.round(l / e)) : tipo ? Math.max(1, Math.round(l / 3.25)) / 4 : l / e;
    t.p.push(x0, z0, -y0, x1, z0, -y1, x1, z1, -y1, x0, z1, -y0);
    t.u.push(o, z0 / e, o + lu, z0 / e, o + lu, z1 / e, o, z1 / e);
    for (let i = 0; i < 4; i++) { t.n.push(nx, 0, -ny); t.c.push(lin(r), lin(gg), lin(b)); }
    t.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  [lisa, med, clasica].forEach((m, i) => g.add(pl[i].mallas(conNoche(new T.MeshLambertMaterial({ map: m, vertexColors: true }), i > 0))));

  g.userData.fotos = g.children.slice(0, atlas.length).map(q => q.children[0]?.material);
  return g;
}
// Los techos llegan despues: manejando no se ven.
export function techos(filas) {
  const te = new Trozos(320);
  for (const q of filas) {
    const t = te.de(q[0] / 20, q[1] / 20), n = t.p.length / 3, z = q[6] / 20;
    let p = [q[0], q[1], q[2], q[3], q[4], q[5]];
    if ((p[2] - p[0]) * (p[5] - p[1]) - (p[3] - p[1]) * (p[4] - p[0]) < 0) p = [p[0], p[1], p[4], p[5], p[2], p[3]];
    for (let i = 0; i < 3; i++) { t.p.push(p[i * 2] / 20, z, -p[i * 2 + 1] / 20); t.n.push(0, 1, 0); t.c.push(lin(q[7]), lin(q[8]), lin(q[9])); }
    t.i.push(n, n + 1, n + 2);
  }
  return te.mallas(new T.MeshLambertMaterial({ vertexColors: true }), false);
}
// Los archivos guardan columnas con diferencias; aca vuelven a ser filas.
export const filas = (cols) => { const n = cols[0]?.length || 0, r = Array.from({ length: n }, () => new Array(cols.length)); cols.forEach((c, j) => { let v = 0; for (let i = 0; i < n; i++) r[i][j] = v += c[i]; }); return r; };

// ---------------------------------------------------------------- piso
function planos(lista, y, mat, escala) {
  const t = new Trozos(400);
  for (const q of lista) {
    const k = t.de(q[0] / 20, q[1] / 20), n = k.p.length / 3;
    let p = q;
    if ((p[2] - p[0]) * (p[5] - p[1]) - (p[3] - p[1]) * (p[4] - p[0]) < 0) p = [p[0], p[1], p[4], p[5], p[2], p[3]];
    for (let i = 0; i < 3; i++) { const a = p[i * 2] / 20, b = p[i * 2 + 1] / 20; k.p.push(a, y, -b); k.n.push(0, 1, 0); k.u.push(a / escala, b / escala); }
    k.i.push(n, n + 1, n + 2);
  }
  return t.mallas(mat, false);
}
const baldosa = (base, junta) => textura(lienzo(256, 256, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 64; i++) { x.fillStyle = `rgba(0,0,0,${Math.random() * .08})`; x.fillRect((i % 8) * 32, (i >> 3) * 32, 32, 32); }
  x.strokeStyle = junta; x.lineWidth = 2;
  for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, h); x.moveTo(0, i * 32); x.lineTo(w, i * 32); x.stroke(); }
  ruido(x, w, h, 2500, .05);
}));

export function piso(c, pista, carteles) {
  const g = new T.Group();
  const asf = textura(lienzo(512, 512, (x, w, h) => { x.fillStyle = '#4e5054'; x.fillRect(0, 0, w, h); ruido(x, w, h, 22000, .09); }), 260, 260);
  const base = new T.Mesh(new T.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: asf }));
  base.receiveShadow = true; g.add(base);
  g.add(planos(c.sidewalk, .16, conNoche(new T.MeshLambertMaterial({ map: baldosa('#b9b4a9', 'rgba(70,65,55,.35)') }), false, .4), 3.2));
  g.add(planos(c.paved, .15, new T.MeshLambertMaterial({ map: baldosa('#c9b9a0', 'rgba(90,70,45,.3)') }), 4));
  const pasto = textura(lienzo(256, 256, (x, w, h) => {
    x.fillStyle = '#8aa36a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { x.fillStyle = `hsla(${78 + Math.random() * 30},34%,${36 + Math.random() * 26}%,.35)`; x.fillRect(Math.random() * w, Math.random() * h, 1.5, 4); }
  }));
  g.add(planos(c.green, .2, new T.MeshLambertMaterial({ map: pasto }), 7));
  // cordones
  const co = new Trozos(400);
  for (const e of c.edges) for (let i = 0; i + 3 < e.length; i += 2) {
    const x0 = e[i] / 20, y0 = e[i + 1] / 20, x1 = e[i + 2] / 20, y1 = e[i + 3] / 20, l = Math.hypot(x1 - x0, y1 - y0) || 1;
    const t = co.de(x0, y0), n = t.p.length / 3;
    t.p.push(x0, 0, -y0, x1, 0, -y1, x1, .17, -y1, x0, .17, -y0);
    for (let j = 0; j < 4; j++) t.n.push((y1 - y0) / l, 0, (x1 - x0) / l);
    t.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  g.add(co.mallas(new T.MeshLambertMaterial({ color: '#d8d4ca', side: T.DoubleSide }), false));

  // cinta de la pista
  const cinta = (dA, dB, y0, y1, mat, largoTex, filtro, sombra, inv) => {
    const p = [], u = [], ix = [], a = {}, b = {}; let n = 0;
    for (let i = 0; i <= pista.n; i++) {
      const s = i * pista.paso, w = pista.w[i % pista.n];
      if (filtro && !filtro(i % pista.n)) { n = 0; continue; }
      pista.en(s, dA(w), a); pista.en(s, dB(w), b);
      const k = p.length / 3; p.push(a.x, y0, -a.y, b.x, y1, -b.y);
      const U = Math.round(pista.L / largoTex) * i / pista.n * (inv ? -1 : 1); u.push(U, 0, U, 1);
      if (n) ix.push(k - 2, k - 1, k, k - 1, k + 1, k);
      n = 1;
    }
    const b3 = new T.BufferGeometry(); b3.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b3.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); b3.setIndex(ix); b3.computeVertexNormals();
    const m = new T.Mesh(b3, mat); m.receiveShadow = true; m.castShadow = !!sombra; g.add(m); return m;
  };
  const calle = textura(lienzo(512, 1024, (x, w, h) => {
    x.fillStyle = '#55575c'; x.fillRect(0, 0, w, h); ruido(x, w, h, 40000, .085);
    for (let i = 0; i < 4; i++) { const gr = x.createLinearGradient(0, h * (i + .5) / 4 - 60, 0, h * (i + .5) / 4 + 60); gr.addColorStop(0, 'rgba(15,15,18,0)'); gr.addColorStop(.5, 'rgba(15,15,18,.28)'); gr.addColorStop(1, 'rgba(15,15,18,0)'); x.fillStyle = gr; x.fillRect(0, h * (i + .5) / 4 - 60, w, 120); }
    x.fillStyle = '#e9e6dc'; for (const f of [.25, .5, .75]) x.fillRect(0, h * f - 4, w * .42, 8);
    x.fillStyle = '#f0c433'; x.fillRect(0, h * .028, w, 9); x.fillRect(0, h * .966, w, 9);
  }));
  const mc = conNoche(new T.MeshLambertMaterial({ map: calle, side: T.DoubleSide }), false, .5);
  g.userData.calle = cinta(w => -w - .7, w => w + .7, .05, .05, mc, 12);
  // defensas New Jersey pintadas
  const AV = { MALKADIGITAL: ['#0e2f63', '#ffffff'], 'IA A TU MEDIDA': ['#0e2f63', '#4fd4ff'], 'TU MARCA ACÁ': ['#f2b32e', '#4d0a12'] }; // paños de publicidad
  const def = (c1, c2, txt) => textura(lienzo(txt ? 2048 : 1024, 64, (x, w, h) => {
    const n = w / 256; x.fillStyle = '#eeeae0'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { x.fillStyle = AV[txt?.[i]]?.[0] || (i % 2 ? c1 : c2); x.fillRect(i * 256, 0, 250, h); }
    if (txt) { x.font = '800 38px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < n; i++) { x.fillStyle = AV[txt[i]]?.[1] || (i % 2 ? '#fff' : '#1d3f73'); x.fillText(txt[i], i * 256 + 126, 36, 236); } }
    x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, h - 9, w, 9); for (let i = 1; i <= n; i++) x.fillRect(i * 256 - 6, 0, 6, h);
    ruido(x, w, h, 1500, .1);
  }));
  const curva = pista.k.map((_, i) => { let m = 0; for (let j = -6; j <= 6; j++) m = Math.max(m, Math.abs(pista.k[(i + j + pista.n) % pista.n])); return m > .012; });
  const mats = [def('#4d9bd6', '#f7f5ee', [carteles[0], 'MALKADIGITAL', carteles[2 % carteles.length], carteles[1], 'IA A TU MEDIDA', carteles[3 % carteles.length], 'TU MARCA ACÁ', carteles[1]]), def('#d6322b', '#f7f5ee')].map(t => conNoche(new T.MeshLambertMaterial({ map: t, side: T.DoubleSide }), false, .5));
  const gris = new T.MeshLambertMaterial({ color: '#dcd8cd', side: T.DoubleSide });
  const lomo = new T.Group(); for (const l of [-1, 1]) {
    mats.forEach((m, q) => {
      // los paños se tocan: cada material dibuja sus tramos y uno mas
      const f = i => curva[i] === !!q || curva[(i + pista.n - 1) % pista.n] === !!q && curva[i] !== !!q;
      if (l < 0) cinta(w => -w - .62, w => -w - .85, .04, .95, m, q ? 16 : 32, f, true); else cinta(w => w + .62, w => w + .85, .04, .95, m, q ? 16 : 32, f, true, true);
    });
    lomo.add(cinta(w => l * (w + .85), w => l * (w + 1.1), .95, .95, gris, 16), cinta(w => l * (w + 1.1), w => l * (w + 1.35), .95, .04, gris, 16));
  }
  fundir(lomo); g.add(lomo); return g;
}

// ---------------------------------------------------------------- cosas repetidas
const fusion = (partes) => { // [{geo, color}] -> una geometria con color por vertice
  const p = [], n = [], c = [];
  for (const { geo, color } of partes) {
    const g = geo.index ? geo.toNonIndexed() : geo, k = new T.Color(color), a = g.attributes.position;
    p.push(...a.array); n.push(...g.attributes.normal.array);
    for (let i = 0; i < a.count; i++) c.push(k.r, k.g, k.b);
  }
  const b = new T.BufferGeometry();
  b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); b.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  return b;
};
export { fusion };

export function instancias(geo, mat, lista, lado = 220, sombra = true) { // lista [{x,y,rot,e,ey,color}]
  lado *= ajuste.grupo; const g = new T.Group(), m = new Map(), M = new T.Matrix4(), q = new T.Quaternion(), Y = new T.Vector3(0, 1, 0);
  for (const o of lista) { const k = Math.floor(o.x / lado) + ',' + Math.floor(o.y / lado); (m.get(k) || m.set(k, []).get(k)).push(o); }
  for (const l of m.values()) {
    const im = new T.InstancedMesh(geo, mat, l.length);
    l.forEach((o, i) => {
      M.compose(new T.Vector3(o.x, o.z || 0, -o.y), q.setFromAxisAngle(Y, o.rot || 0), new T.Vector3(o.e || 1, o.ey || o.e || 1, o.e || 1)); im.setMatrixAt(i, M);
      if (o.color) im.setColorAt(i, o.color);
    });
    im.castShadow = sombra; im.receiveShadow = sombra; im.computeBoundingSphere(); g.add(im);
  }
  return g;
}

export function arboles(c, tactil) { // de cerca, copas redondas; de lejos (y en el celu) copas simples
  const g = new T.Group();
  const copa = (cols, det) => {
    const ps = [{ geo: new T.CylinderGeometry(.018, .032, .5, 5).translate(0, .25, 0), color: '#6b5a48' }];
    const bs = [[0, .7, 0, .25], [.16, .58, .08, .19], [-.15, .6, -.06, .2], [.02, .6, -.17, .18], [-.04, .56, .17, .18]];
    bs.forEach(([x, y, z, r], i) => {
      const s = new T.IcosahedronGeometry(r, det), a = s.attributes.position;
      for (let j = 0; j < a.count; j++) { const f = 1 + .16 * Math.sin(a.getX(j) * 57 + a.getY(j) * 91 + a.getZ(j) * 73 + i); a.setXYZ(j, a.getX(j) * f, a.getY(j) * f * .85, a.getZ(j) * f); }
      s.computeVertexNormals(); ps.push({ geo: s.translate(x, y, z), color: cols[i % cols.length] });
    });
    return fusion(ps);
  };
  const palma = () => {
    const ps = [{ geo: new T.CylinderGeometry(.02, .03, .8, 6).translate(0, .4, 0), color: '#8a7759' }];
    for (let i = 0; i < 9; i++) for (const [l, inc, y] of [[.3, .25, .82], [.2, -.55, .79]]) ps.push({ geo: new T.ConeGeometry(.035, l, 3).scale(1, 1, .25).rotateZ(-Math.PI / 2 - (inc - .5)).translate(l * .45, inc * -.1, 0).rotateY(i * .7 + y).translate(0, y, 0), color: i % 2 ? '#5d8038' : '#4b7030' });
    return fusion(ps);
  };
  const cols = [['#a28fce', '#b8a6dd', '#9480c0'], ['#6f8f54', '#829f62', '#60804c'], ['#94a45c', '#c3b765', '#83985a'], ['#67875a', '#7a9966', '#5a784f']], pal = palma(), finos = [...cols.map(q => copa(q, 1)), pal], simples = [...cols.map(q => copa(q, 0)), pal];
  const mat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  finos.forEach((t, k) => {
    const l = c.trees.filter(a => a[3] === k).map(([x, y, h], i) => ({ x: x / 10, y: y / 10, z: .1, rot: i * 2.4, e: h / 10 * 1.05 })), corte = 90;
    if (tactil) { const u = instancias(simples[k], mat, l, 150, false); for (const o of u.children) o.userData.max = 310; g.add(u); return; }
    const cerca = instancias(t, mat, l, 130), fondo = instancias(simples[k], mat, l, 130); for (const o of cerca.children) o.userData.max = corte;
    for (const o of fondo.children) { o.castShadow = o.receiveShadow = false; o.userData.min = corte; o.userData.max = 800; } g.add(cerca, fondo);
  });
  return g;
}

export function cielo() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: { alto: { value: new T.Color() }, bajo: { value: new T.Color() }, sol: { value: new T.Vector3() }, csol: { value: new T.Color() }, est: { value: 0 }, nub: { value: new T.Color() } },
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 v; uniform vec3 alto, bajo, sol, csol, nub; uniform float est;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ return n(p)*.5 + n(p*2.1)*.25 + n(p*4.3)*.13 + n(p*8.7)*.07; }
      void main(){ vec3 d = normalize(v); float y = max(d.y, 0.);
        vec3 c = mix(bajo, alto, pow(y, .55)); float s = max(dot(d, sol), 0.);
        c += csol * (pow(s, 900.) * 6. + pow(s, 24.) * .35 + pow(s, 4.) * .16);
        vec2 q = d.xz / (y + .16) * 1.5; float f = smoothstep(.46, .78, fb(q)) * smoothstep(.02, .22, y);
        c = mix(c, nub + csol * pow(s, 5.) * .6, f * .62);
        if (est > 0.) { vec2 g = floor(d.xz / (y + .3) * 160.); c += est * step(.9965, h(g)) * h(g + 3.) * smoothstep(.1, .4, y) * (1. - f); }
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  });
  const o = new T.Mesh(new T.SphereGeometry(10, 32, 20), m); o.frustumCulled = false; o.renderOrder = -1;
  return o;
}
