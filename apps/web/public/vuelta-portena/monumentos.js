// Monumentos modelados a mano.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { BARRIOS } from './barrios.js';
import { lienzo, textura, fusion, instancias, noche } from './mundo.js';

export const L = (color, o = {}) => new T.MeshLambertMaterial({ color, ...o });
const luz = []; // materiales iluminados de noche
export const piedra = (color, fuerza = .35, o = {}) => { const m = L(color, o); m.emissive = new T.Color(o.map ? '#ffffff' : color); if (o.map) m.emissiveMap = o.map; m.userData.f = fuerza; m.emissiveIntensity = 0; luz.push(m); return m; };
export const iluminar = (v) => { noche.value = v; for (const m of luz) m.emissiveIntensity = m.userData.f * v; };

export const caja = (g, w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
export const cil = (g, r0, r1, h, x, y, z, m, n = 20) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r0, h, n), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
export const torno = (g, pts, x, y, z, m, n = 28) => { const o = new T.Mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
const en = (padre, x, y, rot = 0) => { const g = new T.Group(); g.position.set(x, 0, -y); g.rotation.y = rot; padre.add(g); return g; };
export const fronton = (g, w, h, d, x, y, z, m) => { const s = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(w / 2, 0), new T.Vector2(0, h)]); const o = new T.Mesh(new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }), m); o.position.set(x, y, z); o.castShadow = true; g.add(o); };
export const cupula = (r, h, n = 9) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI / 2; return [Math.max(.01, r * Math.cos(a)), h * Math.sin(a)]; });

const banderas = [];
const telaBandera = textura(lienzo(96, 64, (x, w, h) => {
  x.fillStyle = '#74acdf'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.fillRect(0, h / 3, w, h / 3);
  x.fillStyle = '#f2b32e'; x.beginPath(); x.arc(w / 2, h / 2, 7, 0, 7); x.fill();
}));
export function bandera(g, x, y, z, alto, t = 2.4) {
  cil(g, .07, .05, alto, x, y, z, L('#d9d9d9'), 6);
  const geo = new T.PlaneGeometry(t * 1.6, t, 8, 1).translate(t * .8, 0, 0), m = new T.Mesh(geo, L('#fff', { map: telaBandera, side: T.DoubleSide }));
  m.position.set(x, y + alto - t / 2, z); m.userData.movil = 1; g.add(m); banderas.push(geo);
}
const salto = { value: 0 };
export const flamear = (t) => { salto.value = t % 1000; for (const g of banderas) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2 - t * 6) * x * .12); } p.needsUpdate = true; } };

// fachada de n vanos dibujada en canvas
export const fachada = (o) => textura(lienzo(1024, 512, (x, w, h) => {
  x.fillStyle = o.muro; x.fillRect(0, 0, w, h);
  const P = o.pisos, a = w / o.vanos, ph = h / P.length;
  P.forEach((tipo, r) => {
    const y = r * ph;
    x.fillStyle = o.claro; x.fillRect(0, y, w, ph * .07); x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, y + ph * .07, w, 4);
    for (let i = 0; i < o.vanos; i++) {
      const cx = a * (i + .5), vw = a * (tipo === 'arco' ? .56 : .4), vy = y + ph * .26, vh = ph * (tipo === 'arco' ? .74 : .6);
      x.fillStyle = o.claro; x.fillRect(cx - vw / 2 - 6, vy - 8, vw + 12, vh + (tipo === 'arco' ? 8 : 14));
      if (tipo !== 'recto') { x.beginPath(); x.arc(cx, vy, vw / 2 + 6, Math.PI, 0); x.fill(); }
      x.fillStyle = tipo === 'arco' ? '#2b2624' : '#3a4048'; x.fillRect(cx - vw / 2, vy, vw, vh); if (tipo !== 'recto') { x.beginPath(); x.arc(cx, vy + 1, vw / 2, Math.PI, 0); x.fill(); }
      if (tipo !== 'arco') { x.fillStyle = o.claro; x.fillRect(cx - 2, vy - (tipo === 'medio' ? vw / 2 : 0), 4, vh + (tipo === 'medio' ? vw / 2 : 0)); x.fillRect(cx - vw / 2, vy + vh * .3, vw, 3); }
      x.fillStyle = o.claro; x.fillRect(a * i - 5, y, 10, ph);
    }
  });
}));

function centro(G) {
  const blanco = piedra('#f3efe4', .55), crema = piedra('#e4dac3', .4), cobre = piedra('#6fa892', .45), teja = L('#a4553a'), oscuro = L('#33383d');

  { // Obelisco: 67,5 m, base 6,8 m
    const g = en(G, -3.5, 1.2, -.07), p = [];
    const s = new T.CylinderGeometry(3.5 / Math.SQRT2, 6.8 / Math.SQRT2, 63, 4).rotateY(Math.PI / 4).translate(0, 31.5, 0).toNonIndexed();
    const q = new T.ConeGeometry(3.5 / Math.SQRT2, 4.5, 4).rotateY(Math.PI / 4).translate(0, 65.2, 0).toNonIndexed();
    for (const x of [s, q]) { x.computeVertexNormals(); p.push({ geo: x, color: '#fff' }); }
    const m = new T.Mesh(fusion(p), piedra('#f6f3ea', .85)); m.castShadow = true; g.add(m);
    caja(g, 9, .8, 9, 0, 0, 0, crema); caja(g, 1.3, 2.4, .2, 0, .8, 3.32, oscuro);
    for (const [y, r] of [[56, 2.05]]) for (let i = 0; i < 4; i++) { const v = caja(g, .5, 1.3, .1, 0, y, 0, oscuro); v.position.set(Math.sin(i * Math.PI / 2) * r, y, Math.cos(i * Math.PI / 2) * r); v.rotation.y = i * Math.PI / 2; }
    for (const x of [-15, 15]) bandera(g, x, 0, 0, 12);
    // las letras verdes de la plaza
    const ba = new T.Mesh(new T.PlaneGeometry(15, 7), new T.MeshLambertMaterial({ transparent: true, alphaTest: .4, side: T.DoubleSide, map: textura(lienzo(512, 240, (x) => { x.font = '900 290px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillStyle = '#4d8a35'; x.fillText('BA', 256, 222); for (let i = 0; i < 2600; i++) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `hsl(${90 + Math.random() * 25},50%,${22 + Math.random() * 30}%)`; x.fillRect(Math.random() * 512, Math.random() * 240, 7, 7); } })) }));
    ba.position.set(0, 3.7, 24); g.add(ba);
  }
  { // Casa Rosada, mira al oeste (Plaza de Mayo)
    const g = en(G, 1039, -497, .06), ros = { muro: '#dd9a8c', claro: '#f3cfc4' };
    const fr = piedra('#fff', .5, { map: fachada({ ...ros, vanos: 13, pisos: ['medio', 'recto', 'arco'] }) }), la = piedra('#fff', .4, { map: fachada({ ...ros, vanos: 11, pisos: ['recto', 'medio', 'recto'] }) }), te = L('#9c8f8a'), r = piedra('#e2a496', .4);
    const b = new T.Mesh(new T.BoxGeometry(78, 18, 102), [la, fr, te, te, la, la]); b.position.y = 9; b.castShadow = b.receiveShadow = true; g.add(b);
    caja(g, 80, 1, 104, 0, 18, 0, r);
    const tq = piedra('#fff', .5, { map: fachada({ ...ros, vanos: 4, pisos: ['medio', 'recto', 'arco'] }) }); for (const z of [-42, 42]) { const t = new T.Mesh(new T.BoxGeometry(12, 23, 18.6), tq); t.position.set(-36, 11.5, z); t.castShadow = true; g.add(t); caja(g, 13, 1.2, 19, -36, 23, z, r); caja(g, 9, 3, 13, -36, 24, z, L('#7d8387')); }
    caja(g, 7, 22, 16, -38, 0, 0, r); // arco central
    const arco = new T.Mesh(new T.PlaneGeometry(9, 15), new T.MeshLambertMaterial({ map: textura(lienzo(180, 300, (x, w, h) => { x.fillStyle = '#f0c6ba'; x.fillRect(0, 0, w, h); x.fillStyle = '#4a2f2c'; x.beginPath(); x.arc(90, 95, 62, Math.PI, 0); x.fill(); x.fillRect(28, 94, 124, 206); x.fillStyle = '#f0c6ba'; x.fillRect(28, 176, 124, 14); })) }));
    arco.rotation.y = -Math.PI / 2; arco.position.set(-41.6, 7.5, 0); g.add(arco);
    fronton(g, 16, 4, .1, 0, 0, 0, r); const f = g.children.at(-1); f.rotation.y = -Math.PI / 2; f.position.set(-41.5, 22, 0);
    bandera(g, -38, 24, 0, 13, 3.4);
  }
  { // Cabildo, mira al este
    const g = en(G, 725, -563, .06);
    const f = piedra('#fff', .6, { map: fachada({ muro: '#f7f4ea', claro: '#fffef8', vanos: 5, pisos: ['arco', 'arco'] }) }), b = piedra('#f7f4ea', .5);
    const c = new T.Mesh(new T.BoxGeometry(17, 11, 34), [f, b, teja, b, b, b]); c.position.y = 5.5; c.castShadow = true; g.add(c);
    caja(g, 18, .7, 35, 0, 11, 0, teja); caja(g, 7.5, 9, 8, 4.4, 11.5, 0, b);
    const reloj = new T.Mesh(new T.CircleGeometry(1.5, 24), new T.MeshBasicMaterial({ map: textura(lienzo(128, 128, (x) => { x.fillStyle = '#fffbe8'; x.fillRect(0, 0, 128, 128); x.lineWidth = 7; x.strokeStyle = '#222'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.moveTo(64, 64); x.lineTo(64, 22); x.moveTo(64, 64); x.lineTo(92, 78); x.stroke(); })) }));
    reloj.rotation.y = Math.PI / 2; reloj.position.set(8.2, 17, 0); g.add(reloj);
    caja(g, 5.5, 6, 5.5, 4.4, 20.5, 0, b); torno(g, cupula(2.7, 3.2), 4.4, 26.5, 0, teja, 8); cil(g, .15, .05, 3.5, 4.4, 29.6, 0, oscuro, 6);
    for (const z of [-11, 11]) bandera(g, 11, 0, z, 9);
  }
  { // Catedral: portico de doce columnas, mira al sur
    const g = en(G, 765, -459, .06);
    caja(g, 46, 1.1, 9, 0, 0, 1, crema);
    for (let i = 0; i < 12; i++) { const x = -20.4 + i * 3.71; cil(g, 1, .85, 12, x, 1.1, 3, crema, 14); caja(g, 2.4, 1, 2.4, x, 13.1, 3, crema); }
    caja(g, 46, 2.6, 8, 0, 14.1, 1, crema); fronton(g, 46, 6.5, 8, 0, 16.7, -3, crema);
    caja(g, 44, 14, .5, 0, 0, -2.4, piedra('#d5c9b0', .4));
    for (let i = -2; i <= 2; i++) caja(g, 2.8, 7, .3, i * 7.42, 1.1, -2, oscuro);
  }
  { // Piramide de Mayo
    const g = en(G, 857, -520); cil(g, 9, 9, .3, 0, .12, 0, L('#d9d3c5'), 40); caja(g, 5, 2.2, 5, 0, .4, 0, blanco); caja(g, 3.4, 2, 3.4, 0, 2.6, 0, blanco);
    const o = cil(g, 1.7, .9, 10, 0, 4.6, 0, blanco, 4); o.rotation.y = Math.PI / 4; cil(g, .5, .25, 3.4, 0, 14.6, 0, blanco, 10); torno(g, cupula(.42, .5), 0, 18, 0, L('#c23b2e'), 10);
    for (const x of [-34, 34]) { cil(g, 7, 7, .7, x, .1, 0, crema, 32); cil(g, 6.4, 6.4, .1, x, .72, 0, L('#6fb3c9'), 32); cil(g, .6, .4, 3, x, .7, 0, crema, 10); cil(g, .8, 2.2, .5, x, 3.5, 0, crema, 20); }
    bandera(g, 58, 0, 0, 28, 5);
  }
  { // Congreso: portico al este y la cupula verde
    const g = en(G, -1013, -677, .06);
    caja(g, 24, 16, 24, 0, 30, 0, crema);
    cil(g, 11, 11, 3, 0, 44, 0, crema, 32); cil(g, 8.4, 8.4, 11, 0, 47, 0, crema, 32);
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; cil(g, .55, .5, 9.5, Math.cos(a) * 9.9, 47, Math.sin(a) * 9.9, crema, 8); }
    cil(g, 11, 10.6, 1.8, 0, 56.5, 0, crema, 32); torno(g, cupula(9.6, 14), 0, 58, 0, cobre, 32);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const c = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(cupula(9.75, 14.1, 6).map(([r, y]) => new T.Vector3(Math.cos(a) * r, 58 + y, Math.sin(a) * r))), 10, .22, 5), crema); g.add(c); }
    cil(g, 2.2, 2, 4.5, 0, 71.5, 0, crema, 12); torno(g, cupula(2.1, 2.4), 0, 76, 0, cobre, 12); cil(g, .3, .05, 5, 0, 78, 0, cobre, 6);
    // portico
    for (let i = 0; i < 5; i++) caja(g, 3 + i * 1.6, 1, 30 + i * 2, 44 - i * .8, 4 - i, 0, crema);
    for (let i = 0; i < 6; i++) cil(g, 1.15, .95, 14, 43, 5, -11 + i * 4.4, crema, 14);
    caja(g, 8, 3, 28, 41, 19, 0, crema); fronton(g, 28, 6, 7, 0, 0, 0, crema); const f = g.children.at(-1); f.rotation.y = Math.PI / 2; f.position.set(37.5, 22, 0);
    caja(g, .5, 9, 3, 38.5, 5, 0, oscuro); caja(g, 5, 2.5, 7, 40, 27, 0, crema); // cuadriga
    for (let i = 0; i < 4; i++) { caja(g, 2.4, 1.3, .7, 41.5, 30.6, -2.4 + i * 1.6, cobre); caja(g, .6, 1.6, .6, 42.6, 31.4, -2.4 + i * 1.6, cobre); for (const x of [40.6, 42.3]) caja(g, .3, 1.3, .3, x, 29.4, -2.4 + i * 1.6, cobre); }
    cil(g, .5, .3, 3.6, 39.4, 29.5, 0, cobre, 8);
    bandera(g, 30, 30, 0, 12, 3);
  }
  { // Monumento a los Dos Congresos
    const g = en(G, -868, -664, .06); for (let i = 0; i < 4; i++) caja(g, 34 - i * 6, 1, 24 - i * 4, 0, i, 0, crema);
    caja(g, 6, 9, 6, 0, 4, 0, crema); cil(g, 1, .4, 6, 0, 13, 0, cobre, 8); for (const [x, z] of [[-7, 0], [7, 0], [0, 6]]) cil(g, .8, .4, 3.6, x, 4, z, cobre, 7);
    cil(g, 13, 13, .7, 34, .1, 0, crema, 36); cil(g, 12.2, 12.2, .1, 34, .72, 0, L('#6fb3c9'), 36);
  }
  { // Confiteria del Molino: la aguja de la esquina
    const g = en(G, -973, -586); cil(g, 5, 5, 6, 0, 24, 0, crema, 12);
    for (let i = 0; i < 8; i++) cil(g, .4, .4, 7, Math.cos(i * .785) * 4, 30, Math.sin(i * .785) * 4, crema, 7);
    torno(g, [[5.2, 0], [4.9, 1.5], [3.4, 5], [1.9, 9], [1.1, 14], [.7, 20], [.01, 27]], 0, 37, 0, cobre, 12);
    for (let i = 0; i < 4; i++) caja(g, 6.5, 1, .15, 0, 32, 0, L('#c44d35')).rotation.z = i * Math.PI / 4;
  }
  { // Palacio Barolo: torre y faro
    const g = en(G, -388, -650, .06), p = piedra('#c9bda6', .5);
    caja(g, 13, 12, 13, 0, 56, 0, p); cil(g, 6, 5.4, 10, 0, 68, 0, p, 8); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cil(g, 1, .3, 11, Math.cos(a) * 6, 66, Math.sin(a) * 6, p, 6); }
    torno(g, [[5.6, 0], [5, 3.5], [3.4, 6.5], [1.7, 8], [1.6, 10]], 0, 78, 0, p, 12);
    const faro = new T.Mesh(new T.SphereGeometry(1.9, 14, 10), piedra('#fff2c4', 2.2)); faro.position.y = 89; g.add(faro); cil(g, .3, .05, 6, 0, 90.5, 0, oscuro, 6);
  }
}

// Cada circuito trae donde va cada monumento: [x, y, rotacion]; el frente (+z) mira a la pista.
export function monumentos(circ) {
  luz.length = 0; banderas.length = 0; const G = new T.Group(); if (circ.id === 'centro') centro(G);
  for (const [k, [x, y, rot]] of Object.entries(circ.mon || {})) BARRIOS[k](en(G, x, y, rot));
  return G;
}

// ---------------------------------------------------------------- mobiliario
export function mobiliario(c, pista, guirnaldas = []) {
  const g = new T.Group(), far = [], sem = [], o = {};
  for (let s = 0; s < pista.L; s += 34) for (const l of [-1, 1]) {
    pista.en(s + (l > 0 ? 17 : 0), 0, o); if (Math.abs(o.k) > .02) continue;
    pista.en(s + (l > 0 ? 17 : 0), l * (o.w + 2), o); far.push({ x: o.x, y: o.y, rot: Math.atan2(o.ty, o.tx) + (l > 0 ? Math.PI / 2 : -Math.PI / 2) });
  }
  const geo = fusion([{ geo: new T.CylinderGeometry(.06, .11, 8, 6).translate(0, 4, 0), color: '#4a544d' }, { geo: new T.CylinderGeometry(.045, .045, 2.6, 5).rotateZ(Math.PI / 2).translate(1.3, 7.9, 0), color: '#4a544d' }, { geo: new T.BoxGeometry(.9, .16, .34).translate(2.4, 7.86, 0), color: '#cfd2cc' }]);
  g.add(instancias(geo, L('#fff', { vertexColors: true }), far));
  // charcos de luz y halos, solo de noche
  const halo = textura(lienzo(128, 128, (x) => { const r = x.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,150,1)'); r.addColorStop(.3, 'rgba(255,190,110,.42)'); r.addColorStop(1, 'rgba(255,170,90,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); }));
  const mCh = new T.MeshBasicMaterial({ map: halo, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: .3, fog: false });
  const nocturno = new T.Group(); nocturno.add(instancias(new T.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(4.5, .09, 0), mCh, far, 220, false));
  const pos = []; for (const f of far) pos.push(f.x + Math.cos(f.rot) * 2.4, 7.7, -f.y - Math.sin(f.rot) * 2.4);
  const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  nocturno.add(new T.Points(pg, new T.PointsMaterial({ map: halo, size: 3.4, transparent: true, blending: T.AdditiveBlending, depthWrite: false })));
  g.add(nocturno); g.userData.nocturno = nocturno;

  // guirnaldas de banderines
  const col = ['#74acdf', '#ffffff', '#74acdf', '#f2b32e'], ban = [];
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-.32, 0, 0, .32, 0, 0, 0, -.8, 0], 3)); tri.computeVertexNormals();
  const tramo = (a, b, d) => { for (let s = a; s < b; s += d) { const A = {}, B = {}; pista.en(s, 0, o); const w = o.w + 5; pista.en(s, -w, A); pista.en(s, w, B); const n = 30; for (let i = 1; i < n; i++) { const t = i / n; ban.push({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, z: 9 - 2 * (1 - (2 * t - 1) ** 2), rot: Math.atan2(B.y - A.y, B.x - A.x), color: new T.Color(col[i % 4]) }); } } };
  for (const [a, b, d] of guirnaldas) tramo(a, b, d);
  g.add(instancias(tri, L('#fff', { side: T.DoubleSide }), ban, 200, false));

  // flechas en las curvas
  const fl = (izq) => new T.MeshLambertMaterial({ side: T.DoubleSide, map: textura(lienzo(256, 128, (x) => { x.fillStyle = '#f6c51f'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#17181a'; for (let i = 0; i < 3; i++) { const p = 20 + i * 78, q = izq ? -1 : 1, m = izq ? 256 - p : p; x.beginPath(); x.moveTo(m, 14); x.lineTo(m + q * 26, 14); x.lineTo(m + q * 62, 64); x.lineTo(m + q * 26, 114); x.lineTo(m, 114); x.lineTo(m + q * 36, 64); x.fill(); } })) });
  const izq = [], der = []; let ult = -99;
  for (let i = 0; i < pista.n; i++) if (Math.abs(pista.k[i]) > .022 && i * pista.paso - ult > 7) {
    ult = i * pista.paso; const v = pista.k[i] > 0; pista.en(ult + 3, (v ? 1 : -1) * (pista.w[i] + 1.6), o); // curva a la izquierda (k>0): cartel del lado derecho
    (v ? izq : der).push({ x: o.x, y: o.y, z: 1.9, rot: Math.atan2(o.ty, o.tx) - (v ? Math.PI / 2 + .25 : Math.PI / 2 - .25) });
  }
  g.add(instancias(new T.PlaneGeometry(3.4, 1.7), fl(true), izq, 300, false), instancias(new T.PlaneGeometry(3.4, 1.7), fl(false), der, 300, false));
  return g;
}

// gente mirando detras de las defensas
export function publico(pista, ocupado = []) {
  const g = new T.Group(), rem = ['#74acdf', '#ffffff', '#f2b32e', '#c93636', '#2b4d86', '#3a3d44', '#e58fa5', '#4f8a57', '#d9d2c2'].map(c => new T.Color(c)), o = {}, l = [];
  let q = 7; const az = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let s = 0; s < pista.L; s += 1.15) for (const d of [-1, 1]) {
    const grupo = Math.sin(s * .047 + d) + Math.sin(s * .013 + d * 2); if (grupo < .25 || az() > .5) continue;
    pista.en(s, 0, o); if (Math.abs(o.k) > .02) continue; pista.en(s, d * (o.w + 1.95 + az() * 1.1), o); if (ocupado.some(([x, y, r]) => (x - o.x) ** 2 + (y - o.y) ** 2 < r * r)) continue;
    l.push({ x: o.x, y: o.y, z: .15, rot: Math.atan2(o.ty, o.tx) + (d > 0 ? Math.PI : 0) + (az() - .5) * .9, e: .93 + az() * .14, color: rem[az() * rem.length | 0] });
  }
  const cuerpo = fusion([
    { geo: new T.CylinderGeometry(.2, .16, .66, 6).scale(1, 1, .7).translate(0, 1.14, 0), color: '#fff' },
    ...[-1, 1].map(s => ({ geo: new T.CylinderGeometry(.05, .045, .5, 4, 1, true).rotateZ(s * .2).translate(s * .27, 1.16, .02), color: '#fff' })),
    ...[-1, 1].map(s => ({ geo: new T.CylinderGeometry(.075, .06, .82, 4, 1, true).translate(s * .095, .41, 0), color: '#30384a' })),
    { geo: new T.SphereGeometry(.125, 6, 5).scale(.9, 1.1, 1).translate(0, 1.63, 0), color: '#c99a78' }, { geo: new T.SphereGeometry(.14, 6, 2, 0, 7, 0, 1.5).translate(0, 1.66, -.015), color: '#2b1d16' },
  ]);
  const mat = L('#fff', { vertexColors: true }); mat.onBeforeCompile = (s) => { s.uniforms.uT = salto; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_INSTANCING_COLOR\nif (min(color.r, min(color.g, color.b)) < .9) vColor.rgb = color.rgb;\n#endif').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { float f = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3, an = step(.45, fract(f * .37)); transformed.y += an * abs(sin(uT * (5. + fract(f) * 3.) + f)) * .2; if (position.y > .85 && position.y < 1.5 && abs(position.x) > .16) transformed.y += an * .22 * (position.x > 0. ? 1. : .4); }
      #endif`); };
  g.add(instancias(cuerpo, mat, l, 120, false)); return g;
}

export function largada(pista, s, cartel = 'Vuelta Porteña') {
  const g = new T.Group(), o = pista.en(s, 0, {}); g.position.set(o.x, 0, -o.y); g.rotation.y = Math.atan2(o.ty, o.tx) - Math.PI / 2;
  const w = o.w + 1.8, neg = L('#1d2733');
  for (const l of [-1, 1]) { caja(g, .8, 8.6, .8, l * w, 0, 0, neg); }
  const t = textura(lienzo(1024, 128, (x) => {
    x.fillStyle = '#7a1420'; x.fillRect(0, 0, 1024, 128); x.strokeStyle = '#f2c14b'; x.lineWidth = 6; x.strokeRect(9, 9, 1006, 110);
    x.font = '700 82px "Grenze Gotisch", Georgia, serif'; x.textAlign = 'center'; x.fillStyle = '#2a0509'; x.fillText(cartel, 516, 84); x.fillStyle = '#fff3cf'; x.fillText(cartel, 512, 80); x.fillStyle = '#ffe39a'; x.font = '700 21px Archivo, Arial, sans-serif'; x.fillText('Desarrollado por MalkaDigital', 512, 108);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 7; j++) for (const b of [22, 834]) { if (i > 23) continue; x.fillStyle = (i + j) % 2 ? '#fff' : '#111'; x.fillRect(b + i * 7, 22 + j * 12, 7, 12); }
  }));
  const c = new T.Mesh(new T.BoxGeometry(w * 2 + .8, 2.5, .6), [neg, neg, neg, neg, new T.MeshBasicMaterial({ map: t }), new T.MeshBasicMaterial({ map: t })]); c.position.y = 7.4; c.castShadow = true; g.add(c);
  const dam = textura(lienzo(256, 64, (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#f4f4f0' : '#15161a'; x.fillRect(i * 16, j * 16, 16, 16); } }));
  const l = new T.Mesh(new T.PlaneGeometry(o.w * 2 + 1.2, 3.6).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: dam })); l.position.y = .08; l.receiveShadow = true; g.add(l);
  return g;
}
