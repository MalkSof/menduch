// Autos porteños, extruidos desde su perfil. Frente hacia +Z local; origen en el piso.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { lienzo, textura } from './mundo.js';
import { logo } from './avisos.js';

export const AUTOS = [
  { id: 'taxi', nombre: 'Tacho', detalle: 'Negro y amarillo, no para nunca', vel: 55, acel: 17, agarre: 25, pintura: '#17181b', techo: '#f7c415', forma: 'sedan' },
  { id: 'toro', nombre: 'Coupé del 70', detalle: 'La más rápida, hay que domarla', vel: 60, acel: 18.5, agarre: 21.5, pintura: '#c3202c', techo: '#c3202c', banda: '#f4f1e8', forma: 'coupe' },
  { id: 'fito', nombre: 'Bolita', detalle: 'Chiquito y pegado al piso', vel: 51, acel: 18, agarre: 30, pintura: '#8fc7e6', techo: '#8fc7e6', forma: 'bolita' },
  { id: 'bondi', nombre: 'Bondi', detalle: 'Pesado: el que choca, pierde', vel: 53, acel: 14.5, agarre: 23, pintura: '#1d4fa3', techo: '#f3efe2', banda: '#d22f2f', forma: 'bondi' },
];
const RIVALES = [['#f4f1e8', '#f4f1e8', 'sedan'], ['#17181b', '#f7c415', 'sedan'], ['#e8a21a', '#e8a21a', 'coupe'], ['#2f7d4b', '#2f7d4b', 'bolita'], ['#6b2fa0', '#6b2fa0', 'coupe'], ['#b8322a', '#f3efe2', 'bondi']];
export const rival = (i) => { const [pintura, techo, forma] = RIVALES[i % RIVALES.length]; return { pintura, techo, forma, banda: forma === 'coupe' ? '#1a1b1e' : forma === 'bondi' ? '#f2b32e' : null }; };

// Cada carroceria es una superficie continua: secciones redondeadas a lo largo de z.
// Estacion: [z, medio ancho, y inferior, y superior]. n = cuan cuadrada es la seccion, t = cuanto se cierra arriba.
const F = {
  sedan: {
    r: .335, ejes: [-1.33, 1.38], trocha: .74,
    c: { n: 4.2, t: .1, e: [[-2.24, .66, .46, .8], [-2.2, .78, .36, .94], [-2.02, .855, .29, 1], [-1.3, .885, .26, 1.03], [0, .895, .25, 1.02], [.95, .885, .26, 1.01], [1.7, .865, .27, .95], [2.08, .82, .31, .88], [2.21, .74, .37, .8], [2.25, .62, .46, .72]] },
    k: { n: 4.6, t: .24, base: .9, e: [[-1.72, .74, .98], [-1.5, .78, 1.13], [-1.08, .8, 1.4], [-.6, .81, 1.465], [0, .81, 1.47], [.28, .81, 1.43], [.72, .8, 1.22], [1.12, .76, .98]] },
    vid: [-1.12, .2, 1.03], par: [-1.02, -.28, .74], pue: [-1.12, -.24, .86], optica: [.6, .71, .125], 
  },
  coupe: {
    r: .35, ejes: [-1.36, 1.46], trocha: .76,
    c: { n: 3.8, t: .13, e: [[-2.34, .66, .5, .86], [-2.3, .8, .38, .98], [-2.05, .88, .29, 1.02], [-1.36, .92, .25, 1.05], [-.4, .885, .23, .98], [.6, .885, .23, .98], [1.46, .905, .24, .98], [2.05, .86, .28, .9], [2.33, .8, .36, .84], [2.38, .7, .44, .76]] },
    k: { n: 4, t: .28, base: .86, e: [[-2.05, .7, 1], [-1.6, .75, 1.13], [-1, .78, 1.29], [-.5, .79, 1.345], [-.1, .79, 1.34], [.12, .79, 1.3], [.5, .78, 1.13], [.86, .74, .95]] },
    vid: [-.98, .06, 1], par: [-.82, .6, .6], pue: [-.62, .62, .62], optica: [.63, .67, .1], doble: 1,
  },
  bolita: {
    r: .29, ejes: [-.98, 1.02], trocha: .61,
    c: { n: 2.9, t: .14, e: [[-1.64, .4, .44, .7], [-1.58, .56, .34, .86], [-1.36, .67, .26, .98], [-.9, .715, .23, 1.02], [0, .725, .22, .99], [.8, .71, .23, .96], [1.24, .66, .26, .87], [1.5, .56, .33, .77], [1.6, .4, .43, .66]] },
    k: { n: 3.1, t: .2, base: .84, e: [[-1.4, .56, .95], [-1.18, .61, 1.14], [-.78, .645, 1.36], [-.3, .655, 1.43], [.1, .655, 1.42], [.32, .65, 1.36], [.62, .63, 1.17], [.9, .58, .94]] },
    vid: [-.86, .24, 1], par: [-.62, .1, .56], pue: [-.18, .72, .72], optica: [.5, .69, .12],
  },
  bondi: {
    r: .47, ejes: [-1.85, 2.42], trocha: 1.0,
    c: { n: 7, t: .02, e: [[-3.82, 1.02, .6, 1.5], [-3.76, 1.14, .48, 1.6], [-3.4, 1.19, .42, 1.62], [1.9, 1.19, .42, 1.62], [2.3, 1.13, .44, 1.62], [2.7, 1, .46, 1.56], [3.35, .93, .5, 1.47], [3.66, .86, .56, 1.38], [3.74, .74, .66, 1.24]] },
    k: { n: 5.5, t: .07, base: 1.45, e: [[-3.8, 1.04, 1.7], [-3.72, 1.13, 2.45], [-3.5, 1.165, 2.76], [-2.8, 1.17, 2.86], [1.5, 1.17, 2.86], [2.05, 1.16, 2.8], [2.28, 1.13, 2.62], [2.5, 1.1, 2.1], [2.62, 1.06, 1.6]] },
    vid: [-3.62, 2.12, 1.66], par: [-3.3, -2.35, -1.4, -.45, .5, 1.45], pue: [1.4, 2.04, 2.04], optica: [.66, .98, .16],
  },
  // ---- los del transito: autos de hoy
  hatch: {
    r: .32, ejes: [-1.22, 1.28], trocha: .74,
    c: { n: 3.6, t: .12, e: [[-1.98, .6, .46, .84], [-1.93, .76, .34, .98], [-1.7, .85, .27, 1.02], [-1.2, .875, .23, 1.02], [0, .88, .22, .99], [1, .87, .23, .95], [1.5, .84, .26, .88], [1.82, .76, .3, .8], [1.96, .58, .4, .68]] },
    k: { n: 4, t: .2, base: .88, e: [[-1.86, .7, .99], [-1.72, .75, 1.26], [-1.3, .775, 1.44], [-.5, .785, 1.49], [0, .785, 1.47], [.35, .775, 1.36], [.8, .75, 1.13], [1.16, .7, .93]] },
    vid: [-1.3, .1, 1.02], par: [-1.02, -.22, .8], pue: [-1.08, -.2, .84], optica: [.6, .72, .1],
  },
  moderno: {
    r: .33, ejes: [-1.3, 1.36], trocha: .76,
    c: { n: 3.8, t: .12, e: [[-2.24, .64, .48, .88], [-2.18, .8, .36, 1.02], [-1.95, .87, .28, 1.05], [-1.3, .895, .24, 1.03], [0, .9, .23, .99], [1.1, .885, .24, .95], [1.7, .85, .27, .87], [2.08, .76, .32, .78], [2.22, .58, .42, .67]] },
    k: { n: 4.2, t: .22, base: .88, e: [[-1.86, .72, .99], [-1.5, .76, 1.18], [-1, .79, 1.4], [-.4, .8, 1.46], [.1, .795, 1.43], [.5, .78, 1.28], [.95, .75, 1.06], [1.24, .71, .93]] },
    vid: [-1.05, .2, 1.03], par: [-1, -.22, .84], pue: [-1.1, -.2, .9], optica: [.62, .72, .1],
  },
  suv: {
    r: .37, ejes: [-1.3, 1.36], trocha: .8,
    c: { n: 4.4, t: .1, e: [[-2.16, .7, .52, 1], [-2.1, .84, .42, 1.12], [-1.85, .91, .34, 1.15], [-1.3, .93, .3, 1.15], [0, .935, .29, 1.12], [1.1, .925, .3, 1.09], [1.7, .89, .33, 1.02], [2.06, .82, .38, .93], [2.18, .68, .48, .82]] },
    k: { n: 4.6, t: .17, base: 1, e: [[-2.04, .76, 1.12], [-1.9, .8, 1.42], [-1.5, .825, 1.62], [-.6, .835, 1.68], [.1, .83, 1.66], [.45, .82, 1.52], [.85, .79, 1.28], [1.16, .75, 1.06]] },
    vid: [-1.5, .22, 1.15], par: [-1.08, -.24, .84], pue: [-1.12, -.22, .88], optica: [.66, .88, .1],
  },
  pickup: {
    r: .39, ejes: [-1.52, 1.6], trocha: .8,
    c: { n: 4.6, t: .08, e: [[-2.62, .76, .56, 1.02], [-2.57, .88, .46, 1.1], [-2.3, .925, .38, 1.12], [-1.5, .935, .34, 1.12], [0, .935, .33, 1.12], [1.3, .925, .34, 1.1], [2, .89, .37, 1.04], [2.44, .83, .42, .97], [2.58, .7, .52, .86]] },
    k: { n: 4.8, t: .17, base: 1, e: [[-.98, .8, 1.1], [-.9, .81, 1.5], [-.7, .815, 1.7], [-.2, .82, 1.74], [.4, .815, 1.72], [.75, .805, 1.55], [1.15, .78, 1.28], [1.46, .75, 1.08]] },
    vid: [-.72, .5, 1.16], par: [-.62, .16, 1.1], pue: [-.74, .14, 1.12], optica: [.68, .9, .11],
  },
  furgon: {
    r: .33, ejes: [-1.34, 1.36], trocha: .76,
    c: { n: 5, t: .06, e: [[-2.12, .78, .46, 1.05], [-2.08, .88, .36, 1.1], [-1.8, .905, .28, 1.12], [0, .905, .25, 1.1], [1.1, .9, .26, 1.06], [1.7, .865, .28, .98], [2, .78, .33, .88], [2.14, .62, .43, .74]] },
    k: { n: 6, t: .09, base: 1, e: [[-2.1, .8, 1.1], [-2.04, .84, 1.7], [-1.8, .85, 1.82], [-.6, .85, 1.85], [.3, .845, 1.83], [.62, .835, 1.7], [1.05, .81, 1.38], [1.42, .77, 1.04]] },
    vid: [-1.98, .5, 1.14], par: [-1.9, -1.4, -.9, -.4, .12, 1], pue: [-1.1, .04, 1.02], optica: [.64, .8, .11], ciego: -.3,
  },
  colectivo: {
    r: .47, ejes: [-2.5, 2.6], trocha: 1.04,
    c: { n: 8, t: .01, e: [[-4.7, 1.12, .5, 1.5], [-4.64, 1.2, .4, 1.62], [-4.4, 1.225, .34, 1.64], [0, 1.225, .33, 1.64], [4.3, 1.225, .34, 1.64], [4.58, 1.19, .4, 1.6], [4.68, 1.08, .52, 1.48]] },
    k: { n: 8, t: .04, base: 1.45, e: [[-4.68, 1.1, 1.7], [-4.62, 1.17, 2.7], [-4.35, 1.19, 2.96], [0, 1.195, 2.98], [4.1, 1.19, 2.96], [4.45, 1.16, 2.72], [4.62, 1.1, 1.7]] },
    vid: [-4.3, 4.2, 1.6], par: [-3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.5], pue: [.2, 1.3, 3.8], optica: [.84, .8, .14],
  },
};
// Lo que hace falta para dibujar muchos iguales de una sola vez: carroceria, cabina y todo lo demas en una pieza.
export function piezas(forma) {
  const f = F[forma], cfg = { forma, pintura: '#fff', techo: '#fff' }, e = f.c.e, zf = e.at(-1)[0], zt = e[0][0], W = 2 * Math.max(...e.map(p => p[1])), alto = Math.max(...f.k.e.map(p => p[2])), gr = forma === 'colectivo', lotes = [], poner = (m, geo, x = 0, y = 0, z = 0) => lotes.push([m, [geo.translate(x, y, z)]]), a = gr ? .15 : .11, r = f.r;
  const zEn = (x, l) => { let z = l > 0 ? zf : zt; for (let i = 0; i < 90 && interp(e, z, 1) * .95 < Math.abs(x); i++) z -= l * .01; return z; };
  poner(negro, new T.BoxGeometry((f.trocha - .2) * 2, .36, zf - zt - .5), 0, r + .16, (zf + zt) / 2);
  const [ox, oy, or] = f.optica, rojo = new T.MeshBasicMaterial({ color: '#c01a1c' });
  for (const s of [-1, 1]) {
    poner(faroM, new T.BoxGeometry(or * 2.6, or * 1.15, .1).rotateY(s * .3), s * ox, oy, zEn(ox + or, 1) - .045); poner(rojo, new T.BoxGeometry(gr ? .16 : .24, gr ? .5 : .17, .08).rotateY(s * -.25), s * (W / 2 - (gr ? .2 : .25)), gr ? 1.1 : oy + .16, zEn(W / 2 - .2, -1) + .045);
    poner(negro, new T.BoxGeometry(.13, gr ? .34 : .11, .09), s * (W / 2 + (gr ? .1 : -.015)), gr ? 2.3 : f.k.base + .07, f.k.e.at(-1)[0] - (gr ? 0 : .36));
  }
  poner(negro, new T.BoxGeometry(W * .52, gr ? .2 : .13, .06), 0, gr ? .62 : oy - .2, zf - .01); poner(negro, new T.BoxGeometry(W * .7, .12, .1), 0, e[1][2] + .06, zt + .02); poner(cromo, new T.BoxGeometry(.13, .06, .04), 0, oy, zf + .01);
  for (const [z, q] of [[zf + .035, 0], [zt - .02, Math.PI]]) poner(new T.MeshLambertMaterial({ color: '#eceef0' }), new T.BoxGeometry(.42, .13, .02).rotateY(q), 0, e[1][2] + (q ? .3 : .05), z);
  if (forma === 'pickup') poner(negro, new T.BoxGeometry(1.5, .04, 1.42), 0, 1.115, -1.78);
  for (const z of f.ejes) for (const s of [-1, 1]) {
    poner(goma, new T.CylinderGeometry(r, r, a * 2, 18).rotateZ(Math.PI / 2), s * f.trocha, r, z); poner(cromo, new T.CylinderGeometry(r * .66, r * .66, .02, 14).rotateZ(Math.PI / 2), s * (f.trocha + a), r, z);
    for (let i = 0; i < 5; i++) { const q = i * Math.PI * .4 + .3; poner(negro, new T.BoxGeometry(.012, r * .3, r * .24).rotateX(q), s * (f.trocha + a + .012), r + Math.cos(q) * r * .4, z + Math.sin(q) * r * .4); }
  }
  return { f, W, largo: zf - zt + .1, alto, lote: [[superficie(e, f.c.n, f.c.t, undefined, 20, 20), pintura(cfg, f, false)], [superficie(f.k.e, f.k.n, f.k.t, f.k.base, 16, 20), pintura(cfg, f, true)], [mezclar(lotes), adorno]] };
}
const interp = (e, z, c) => { // Catmull-Rom sobre las estaciones
  let i = 0; while (i < e.length - 2 && z > e[i + 1][0]) i++;
  const a = e[i], b = e[i + 1], p = e[i - 1] || a, q = e[i + 2] || b, h = b[0] - a[0], t = Math.min(1, Math.max(0, (z - a[0]) / h));
  const m = (u, v) => (v[0] === u[0] ? 0 : (v[c] - u[c]) / (v[0] - u[0])), s = (b[c] - a[c]) / h;
  const lim = (d) => (s === 0 || d * s <= 0 ? 0 : Math.sign(s) * Math.min(Math.abs(d), 3 * Math.abs(s)));
  const ma = i ? lim(m(p, b)) : s, mb = e[i + 2] ? lim(m(a, q)) : s, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * ma + (3 * t2 - 2 * t3) * b[c] + (t3 - t2) * h * mb;
};
function superficie(e, n, tum, base, anillos = 38, gajos = 36) {
  const p = [], ix = [], z0 = e[0][0], z1 = e.at(-1)[0];
  for (let i = 0; i <= anillos; i++) {
    const u = i / anillos, z = z0 + (z1 - z0) * (u - Math.sin(u * 2 * Math.PI) / (2 * Math.PI) * .75); // mas anillos en las puntas
    const w = interp(e, z, 1), yb = base ?? interp(e, z, 2), yt = interp(e, z, base === undefined ? 3 : 2), my = (yb + yt) / 2, h = Math.max(.01, (yt - yb) / 2);
    for (let j = 0; j < gajos; j++) {
      const a = j / gajos * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), y = my + h * Math.sign(s) * Math.abs(s) ** (2 / n);
      p.push(w * Math.sign(c) * Math.abs(c) ** (2 / n) * (1 - tum * Math.max(0, (y - yb) / (2 * h)) ** 1.5), y, z);
    }
  }
  for (let i = 0; i < anillos; i++) for (let j = 0; j < gajos; j++) { const a = i * gajos + j, b = i * gajos + (j + 1) % gajos, c = a + gajos, d = b + gajos; ix.push(a, b, c, b, d, c); }
  for (const [fila, inv] of [[0, 1], [anillos, 0]]) { const o = fila * gajos, c = p.length / 3; let y = 0; for (let j = 0; j < gajos; j++) y += p[(o + j) * 3 + 1]; p.push(0, y / gajos, p[o * 3 + 2]); for (let j = 0; j < gajos; j++) { const a = o + j, b = o + (j + 1) % gajos; if (inv) ix.push(c, b, a); else ix.push(c, a, b); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.setAttribute('aG', new T.Float32BufferAttribute(new Float32Array(p.length / 3), 1)); g.computeVertexNormals(); return g;
}
const goma = new T.MeshLambertMaterial({ color: '#202024' }), cromo = new T.MeshStandardMaterial({ color: '#e4e6e8', roughness: .16, metalness: 1 }), negro = new T.MeshLambertMaterial({ color: '#0c0d0f' });
// cromo, goma, plasticos y opticas en un solo material: el brillo viaja en cada vertice (metal, aspereza, luz)
const adorno = new T.MeshStandardMaterial({ vertexColors: true }); adorno.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aM; varying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = aM;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vM.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vM.x;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vM.z; diffuseColor.rgb *= 1. - vM.z;');
};
const mezclar = (lotes) => { // [[material, geometrias]] -> una geometria con color y brillo por vertice
  const p = [], n = [], c = [], q = [];
  for (const [m, l] of lotes) {
    const v = m.isMeshBasicMaterial ? [0, 1, 1] : m.isMeshLambertMaterial ? [0, .95, 0] : [m.metalness, m.roughness, 0];
    for (let o of l) { if (o.index) o = o.toNonIndexed(); const a = o.attributes; for (const x of a.position.array) p.push(x); for (const x of a.normal.array) n.push(x); for (let i = 0; i < a.position.count; i++) { c.push(m.color.r, m.color.g, m.color.b); q.push(...v); } }
  }
  const b = new T.BufferGeometry(); for (const [k, x] of [['position', p], ['normal', n], ['color', c], ['aM', q]]) b.setAttribute(k, new T.Float32BufferAttribute(x, 3)); return b;
};
const faroM = new T.MeshBasicMaterial({ color: '#fff8e2' }), ambar = new T.MeshBasicMaterial({ color: '#ff9a1f' });
const f1 = (v) => Number(v).toFixed(4);
// pintura: el shader recorta los pasarruedas y dibuja juntas de puertas, molduras y franjas
function pintura(cfg, f, cabina) {
  const m = new T.MeshPhysicalMaterial({ color: cabina ? cfg.techo : cfg.pintura, roughness: .34, metalness: .1, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.1 });
  const bondi = cfg.forma === 'bondi' || cfg.forma === 'colectivo', R = f.r * 1.2, [v0, v1, vy] = f.vid, franja = cfg.banda && cfg.forma === 'coupe';
  const c = new T.Color(cfg.banda || '#fff'), rgb = `vec3(${f1(c.r)}, ${f1(c.g)}, ${f1(c.b)})`;
  const junta = (z, g) => `smoothstep(${g}, ${g} * .4, abs(vL.z - (${f1(z)})))`;
  const cod = cabina ? `
      float lado = smoothstep(.5, .62, abs(vN.x)), alto = step(${f1(vy)}, vL.y);
      float ty = ${bondi ? 'step(vL.y, 2.42)' : `step(vL.y, ${f1(Math.max(...f.k.e.map(q => q[2])) - .075)})`};
      float v = lado * alto * ty * step(${f1(f.k.e[0][0] + (bondi ? .3 : .42))}, vL.z) * step(vL.z, ${f1(f.k.e.at(-1)[0] - (bondi ? .5 : .24))});
      ${f.par.slice(0, -1).concat(bondi ? [f.par.at(-1)] : []).map(z => `v *= 1. - ${junta(z, bondi ? '.07' : '.05')};`).join(' ')}
      ${f.ciego !== undefined ? `v *= step(${f1(f.ciego)}, vL.z);` : ''}
      float pt = (1. - smoothstep(.3, .42, abs(vN.x))) * step(${f1(vy + (bondi ? .06 : .015))}, vL.y) * step(vN.y, ${bondi ? '.45' : '.985'});
      pt *= max(step(${f1(v1 + .06)}, vL.z), step(vL.z, ${f1(v0 - .06)})); ${bondi ? 'pt *= step(vL.y, 2.5);' : ''}
      vidrio = max(v, pt); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .018, .026), vidrio);`
    : `
      for (int i = 0; i < 2; i++) { float ez = i == 0 ? ${f1(f.ejes[0])} : ${f1(f.ejes[1])}; float d = length(vec2(vL.z - ez, vL.y - ${f1(f.r)})); if (d < ${f1(R)} && abs(vL.x) > ${f1(f.trocha - .26)}) discard; if (abs(vN.x) > .4) diffuseColor.rgb *= mix(.45, 1., smoothstep(${f1(R)}, ${f1(R + .035)}, d)); }
      float lat = smoothstep(.55, .7, abs(vN.x)), pu = max(${junta(f.pue[0], '.011')}, max(${junta(f.pue[1], '.011')}, ${junta(f.pue[2], '.011')}));
      diffuseColor.rgb *= 1. - .8 * lat * pu * step(${f1(f.r + .02)}, vL.y);
      diffuseColor.rgb *= 1. - .75 * step(.8, vN.y) * smoothstep(.012, .004, abs(abs(vL.x) - ${f1(f.c.e[3][1] * .74)})) * step(.6, abs(vL.z));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), step(vL.y, ${f1(f.c.e[4][2] + (bondi ? .16 : .1))}));`;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aG; varying float vG; varying vec3 vL; varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vN = normal; vG = aG;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vG; varying vec3 vL; varying vec3 vN; float vidrio;\nfloat hz(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }')
      .replace('#include <color_fragment>', `#include <color_fragment>\nvidrio = 0.;\n${franja ? `diffuseColor.rgb = mix(diffuseColor.rgb, ${rgb}, step(.35, vN.y) * smoothstep(.09, .1, abs(vL.x)) * smoothstep(.31, .3, abs(vL.x)));` : ''}${cod}
      if (vG > .02) { float ra = hz(floor(vL * vec3(6., 42., 3.))) * .55 + hz(floor(vL * vec3(17., 90., 7.))) * .45, dg = smoothstep(ra * .95, ra * .95 + .18, vG * 1.15);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.2, .19, .185), vec3(.5, .5, .5), hz(floor(vL * vec3(23., 120., 9.)))), dg * mix(.85, .5, vidrio)); vidrio *= 1. - dg; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, vidrio);');
  };
  m.customProgramCacheKey = () => `${cfg.forma}${cabina}${franja ? cfg.banda : ''}`;
  return m;
}
const aro = (r, g) => new T.TorusGeometry(r, g, 8, 24);
const sombraTex = textura(lienzo(64, 128, (x) => { x.filter = 'blur(9px)'; x.fillStyle = '#000'; x.fillRect(13, 16, 38, 96); }));

export function auto(cfg) {
  const f = F[cfg.forma], g = new T.Group(), cuerpo = new T.Group(), lotes = new Map(), bondi = cfg.forma === 'bondi'; g.add(cuerpo);
  const pin = pintura(cfg, f, false), tec = pintura(cfg, f, true), liso = new T.MeshPhysicalMaterial({ color: cfg.pintura, roughness: .34, clearcoat: 1 });
  const poner = (geo, m, x = 0, y = 0, z = 0) => { geo = (geo.index ? geo.toNonIndexed() : geo).translate(x, y, z); (lotes.get(m) || lotes.set(m, []).get(m)).push(geo); };
  const suelto = (geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); cuerpo.add(o); return o; };
  const e = f.c.e, W = 2 * Math.max(...e.map(p => p[1])), zf = e.at(-1)[0], zt = e[0][0], alto = Math.max(...f.k.e.map(p => p[2]));
  const ancho = (z) => interp(e, z, 1);
  suelto(superficie(e, f.c.n, f.c.t), pin).castShadow = true; suelto(superficie(f.k.e, f.k.n, f.k.t, f.k.base), tec).castShadow = true;
  poner(new T.BoxGeometry((f.trocha - .2) * 2, .36, zf - zt - .5), negro, 0, f.r + .16, (zf + zt) / 2); // interior de los pasarruedas
  // opticas
  const [ox, oy, or] = f.optica, frenos = new T.MeshBasicMaterial({ color: '#7a0d10' }); g.userData.freno = [frenos];
  const zEn = (x, lado) => { let z = lado > 0 ? zf : zt; for (let i = 0; i < 60 && ancho(z) * .93 < Math.abs(x); i++) z -= lado * .01; return z; };
  for (const s of [-1, 1]) {
    for (let q = 0; q < (f.doble ? 2 : 1); q++) { const x = s * (ox - q * .23), z = zEn(x + s * or * .5, 1) + .03; poner(new T.CylinderGeometry(or * .9, or * .9, .09, 20).rotateX(Math.PI / 2), faroM, x, oy, z); poner(aro(or, .022), cromo, x, oy, z + .045); }
    poner(new T.BoxGeometry(.16, .06, .06), ambar, s * ox, oy - or - .08, zEn(ox, 1) + .03);
    const lx = s * (W / 2 - (bondi ? .24 : .27)), lz = zEn(lx, -1) - .01;
    if (cfg.forma === 'bolita') { poner(new T.CylinderGeometry(.075, .075, .07, 16).rotateX(Math.PI / 2), frenos, s * .47, .72, zEn(.52, -1) - .02); poner(aro(.08, .014), cromo, s * .47, .72, zEn(.52, -1) - .055); }
    else if (cfg.forma === 'coupe') for (let i = 0; i < 3; i++) poner(new T.BoxGeometry(.13, .11, .08), frenos, s * (.66 - i * .17), .78, zEn(.7, -1) - .01);
    else { poner(new T.BoxGeometry(bondi ? .2 : .32, bondi ? .4 : .15, .08), frenos, lx, bondi ? 1 : .78, lz); poner(new T.BoxGeometry(bondi ? .24 : .35, bondi ? .44 : .18, .05), cromo, lx, bondi ? 1 : .78, lz + .01); }
    // espejos y manijas
    const ze = f.k.e.at(-1)[0] - (bondi ? .02 : .3), ye = bondi ? 2.15 : f.k.base + .17;
    poner(new T.SphereGeometry(1, 12, 8).scale(bondi ? .05 : .1, bondi ? .2 : .065, bondi ? .11 : .05), bondi ? negro : liso, s * (W / 2 + (bondi ? .24 : .06)), ye, ze); if (bondi) poner(new T.BoxGeometry(.3, .025, .025), negro, s * (W / 2 + .08), 2.28, ze);
    if (!bondi) for (const z of f.pue.slice(0, cfg.forma === 'sedan' ? 2 : 1)) poner(new T.BoxGeometry(.03, .025, .15), cromo, s * (ancho(z) * .975), f.k.base - .06, z + .13);
    if (cfg.forma !== 'coupe') poner(new T.BoxGeometry(.018, .028, (zf - zt) * (bondi ? .66 : .5)), cromo, s * (ancho(0) + .001), bondi ? .82 : .6, bondi ? -.9 : -.05);
    poner(new T.CylinderGeometry(.035, .035, .16, 10).rotateX(Math.PI / 2), cromo, s * (cfg.forma === 'coupe' ? .45 : bondi ? .7 : .4), e[1][2] - .02, zt + .02);
  }
  // paragolpes curvos siguiendo la trompa y la cola
  for (const l of [1, -1]) {
    const y = bondi ? .56 : e[l > 0 ? e.length - 2 : 1][2] + .06, z = l > 0 ? zf : zt, a = W / 2 - .03, cv = new T.CatmullRomCurve3([[-a, -.34], [-a * .86, -.02], [-a * .4, .09], [a * .4, .09], [a * .86, -.02], [a, -.34]].map(([x, d]) => new T.Vector3(x, y, z + l * d)));
    poner(new T.TubeGeometry(cv, 24, bondi ? .085 : .055, 8).scale(1, 1, 1), cromo);
    if (cfg.forma === 'coupe' || cfg.forma === 'sedan') for (const s of [-1, 1]) poner(new T.CapsuleGeometry(.04, .12, 4, 8), negro, s * .36, y + .02, z + l * .13);
    const p = suelto(new T.PlaneGeometry(.46, .15), patente, 0, l > 0 ? y - .01 : y + .19, z + l * (l > 0 ? .155 : .025)); if (l < 0) p.rotation.y = Math.PI;
  }
  // parrilla
  if (cfg.forma !== 'bolita') { const gw = bondi ? .9 : f.doble ? .62 : .84, gh = bondi ? .44 : .17, z = zf + .005; poner(new T.BoxGeometry(gw, gh, .05), negro, 0, oy, z); const nb = bondi ? 7 : 4; for (let i = 0; i < nb; i++) poner(new T.BoxGeometry(gw, .014, .03), cromo, 0, oy - gh / 2 + (i + .5) * gh / nb, z + .025); }
  else { poner(new T.CapsuleGeometry(.022, .5, 4, 8).rotateZ(Math.PI / 2), cromo, 0, .6, zf + .02); poner(new T.SphereGeometry(.055, 12, 8).scale(1, 1, .5), cromo, 0, .6, zf + .04); for (let i = 0; i < 5; i++) poner(new T.BoxGeometry(.5, .012, .03), negro, 0, .74 + i * .035, zt + .045 + i * .012); }
  // detalles propios
  if (cfg.techo === '#f7c415') {
    suelto(new T.BoxGeometry(.6, .17, .2), new T.MeshBasicMaterial({ map: letrero('TAXI', '#fff', '#b3151c') }), 0, alto + .09, -.2); poner(new T.BoxGeometry(.66, .03, .26), negro, 0, alto + .005, -.2);
    for (const s of [-1, 1]) { const p = suelto(new T.PlaneGeometry(.62, .2), new T.MeshLambertMaterial({ map: letrero('TAXI', '#17181b', '#f7c415') }), s * (ancho(.3) + .004), .76, .3); p.rotation.y = s * Math.PI / 2; }
  }
  if (cfg.forma === 'coupe') { poner(new T.BoxGeometry(1.44, .035, .24), liso, 0, 1.17, zt + .2); for (const s of [-1, 1]) poner(new T.BoxGeometry(.04, .16, .16), liso, s * .55, 1.08, zt + .22); poner(new T.BoxGeometry(.44, .06, .5).rotateX(.04), negro, 0, .985, 1.35); }
  if (bondi) {
    const fil = textura(lienzo(1024, 128, (x) => { // banda fileteada
      x.fillStyle = cfg.banda; x.fillRect(0, 0, 1024, 128); x.strokeStyle = '#f7d774'; x.lineWidth = 5; x.strokeRect(6, 6, 1012, 116);
      for (let i = 0; i < 8; i++) { const c = 64 + i * 128, q = i % 2 ? 1 : -1; if (i === 3 || i === 4) continue; x.beginPath(); x.moveTo(c - 56, 64); x.bezierCurveTo(c - 20, 64 - q * 70, c + 20, 64 + q * 70, c + 52, 64); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(c, 64, 13, 0, 7); x.fill(); x.fillStyle = '#74acdf'; x.beginPath(); x.arc(c, 64, 7, 0, 7); x.fill(); }
      x.font = '700 88px "Grenze Gotisch", Georgia, serif'; x.textAlign = 'center'; x.fillStyle = '#fff3cf'; x.fillText('Obelisco', 512, 92);
    }));
    for (const s of [-1, 1]) { const p = suelto(new T.PlaneGeometry(5, .46), new T.MeshLambertMaterial({ map: fil }), s * 1.196, 1.24, -.75); p.rotation.y = s * Math.PI / 2; }
    const at = suelto(new T.PlaneGeometry(1.5, .3), new T.MeshBasicMaterial({ map: textura(lienzo(512, 102, (x) => { x.fillStyle = '#0e2f63'; x.fillRect(0, 0, 512, 102); logo(x, 54, 51, 38); x.fillStyle = '#fff'; x.font = '900 58px Archivo, Arial, sans-serif'; x.textBaseline = 'middle'; x.fillText('MalkaDigital', 106, 54, 392); })) }), 0, 1.38, zt - .012); at.rotation.y = Math.PI;
    suelto(new T.BoxGeometry(1.5, .27, .1), new T.MeshBasicMaterial({ map: letrero('CENTRO', '#101216', '#ffb52e') }), 0, 2.66, 2.22);
  }
  const juntos = [...lotes].filter(([m]) => m !== frenos); suelto(mezclar(juntos), adorno); for (const [m] of juntos) lotes.delete(m);
  for (const [m, l] of lotes) { // las luces de freno cambian de color: van aparte
    const p = [], n = []; for (const o of l) { for (const v of o.attributes.position.array) p.push(v); for (const v of o.attributes.normal.array) n.push(v); }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); suelto(b, m);
  }
  // ruedas: cubierta torneada, llanta y rayos
  const r = f.r, a = bondi ? .15 : .105, hondo = bondi ? .5 : .62;
  const cub = new T.LatheGeometry([[r * hondo, -a], [r * .9, -a], [r, -a * .72], [r, a * .72], [r * .9, a], [r * hondo, a]].map(q => new T.Vector2(...q)), 28).rotateZ(Math.PI / 2);
  const partes = [aro(r * hondo, .018).rotateY(Math.PI / 2), new T.SphereGeometry(r * .17, 12, 8).scale(.6, 1, 1).translate(a * .72, 0, 0), new T.CylinderGeometry(r * hondo, r * hondo, .02, 24).rotateZ(Math.PI / 2)].map((q, i) => i ? q : q.translate(a, 0, 0));
  const rayos = cfg.forma === 'coupe' ? 5 : bondi ? 8 : 10; for (let i = 0; i < rayos; i++) partes.push(new T.BoxGeometry(.035, r * (hondo - .08), cfg.forma === 'coupe' ? .075 : .03).translate(a * .5, r * hondo * .52, 0).rotateX(i / rayos * Math.PI * 2));
  const rueda = mezclar([[goma, [cub]], [cromo, partes]]);
  g.userData.ruedas = [];
  for (const z of f.ejes) for (const s of [-1, 1]) {
    const p = new T.Group(), v = new T.Group(), giro = new T.Group(), c = new T.Mesh(rueda, adorno); c.castShadow = true; giro.add(c); v.rotation.y = s < 0 ? Math.PI : 0; v.add(giro); p.add(v); p.position.set(s * f.trocha, r, z); g.add(p);
    g.userData.ruedas.push({ giro, dir: p, del: z > 0, r: r * s });
  }
  // de lejos, las cuatro ruedas son una sola pieza
  const lejos = g.userData.lejos = new T.Mesh(mezclar([[goma, f.ejes.flatMap(z => [-1, 1].map(s => cub.clone().translate(s * f.trocha, r, z)))], [cromo, f.ejes.flatMap(z => [-1, 1].map(s => new T.CylinderGeometry(r * hondo, r * hondo, .02, 10).rotateZ(Math.PI / 2).translate(s * (f.trocha + a), r, z)))]]), adorno); lejos.visible = false; g.add(lejos);
  const so = new T.Mesh(new T.PlaneGeometry(W * 1.62, (zf - zt) * 1.3).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: sombraTex, transparent: true, opacity: .74, depthWrite: false })); so.position.set(0, .045, (zf + zt) / 2); g.add(so);
  g.userData.finos = []; g.traverse(o => { if (o.isMesh && o.parent === cuerpo && cuerpo.children.indexOf(o) > 1 && o.material !== frenos) g.userData.finos.push(o); }); // lo que no se nota de lejos
  Object.assign(g.userData, { forma: cfg.forma, color: cfg.pintura, cuerpo, W, largo: zf - zt + .25, alto });
  return g;
}
function letrero(t, fondo, tinta) { return textura(lienzo(256, 72, (x) => { x.fillStyle = fondo; x.fillRect(0, 0, 256, 72); x.fillStyle = tinta; x.font = '900 58px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(t, 128, 57); })); }
const patente = new T.MeshLambertMaterial({ map: textura(lienzo(128, 42, (x) => { x.fillStyle = '#101114'; x.fillRect(0, 0, 128, 42); x.strokeStyle = '#eee'; x.strokeRect(2, 2, 124, 38); x.fillStyle = '#fff'; x.font = '700 29px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('BUE 067', 64, 31); })) });
