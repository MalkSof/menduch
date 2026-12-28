// La calle como es: pozos con una rama o una silla para avisar, lomos de burro y obras que no terminan nunca.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { fusion, lienzo, textura } from './mundo.js';

const caja = (a, b, c, x, y, z, color, rz = 0, rx = 0) => ({ geo: new T.BoxGeometry(a, b, c).rotateZ(rz).rotateX(rx).translate(x, y, z), color });
const palo = (r, l, x, y, z, color, rz = 0, rx = 0) => ({ geo: new T.CylinderGeometry(r * .6, r, l, 6).rotateZ(rz).rotateX(rx).translate(x, y, z), color });
// lo que el vecino mete en el pozo para que nadie se caiga
const AVISOS = {
  silla: () => [caja(.5, .06, .5, 0, .55, 0, '#e9e4d6'), caja(.5, .62, .05, 0, .9, -.23, '#e9e4d6', 0, -.12), ...[[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([x, z]) => palo(.04, .75, x, .2, z, '#d8d2c0'))],
  rama: () => [palo(.08, 1.9, 0, .8, 0, '#6b4a2e', .18, .1), palo(.04, .9, .3, 1.2, .1, '#6b4a2e', -.7), palo(.04, .8, -.35, 1.25, 0, '#6b4a2e', .8), ...[[-.6, 1.6, 0], [.6, 1.55, .1], [-.15, 1.95, .1], [.2, 1.75, -.2], [-.4, 1.3, .2]].map(([x, y, z]) => ({ geo: new T.IcosahedronGeometry(.26, 0).translate(x, y, z), color: '#5f7d3a' }))],
  goma: () => [{ geo: new T.TorusGeometry(.36, .15, 8, 16).rotateX(.35).translate(0, .42, 0), color: '#1b1c1f' }, palo(.03, 1.3, 0, .9, 0, '#c9c4b5'), caja(.42, .3, .02, .2, 1.4, 0, '#c5262c')],
  changuito: () => [caja(.5, .04, .75, 0, .45, 0, '#aab0b6'), ...[-.25, .25].map(x => caja(.03, .45, .8, x, .7, 0, '#aab0b6')), ...[-.4, .4].map(z => caja(.5, .45, .03, 0, .7, z, '#aab0b6')), caja(.56, .06, .06, 0, 1.02, .46, '#c5262c')],
};
const OBRAS = [['OBRA EN CURSO', 'Plazo: 90 días', 'Empezó en 1998'], ['BACHEO EXPRESS', 'Vuelva mañana', 'Mañana también'], ['CALLE EN ARREGLO', 'Falta poco', '(desde 2011)'], ['HOMBRES TRABAJANDO', 'Están en el asado', 'Vuelven a las 4']];
export const DICHOS = {
  pozo: ['¡Pozo! Ahí entra un Fitito', '¡Pozo! Lo arreglan el lunes', '¡Pozo! Este ya tiene nombre', '¡Pozo! Chau tren delantero', '¡Pozo! Cumplió 18 años', '¡Pozo! Adentro hay pescado'],
  silla: ['¡Era la silla de la abuela!'], rama: ['¡La rama avisaba, che!'], goma: ['¡Te llevaste la goma!'], changuito: ['¡El changuito del súper!'],
  lomo: ['¡Lomo de burro!', '¡Despegó!', '¡Lomo a la vista!'],
};

const pozoTex = () => textura(lienzo(128, 128, (x) => {
  const f = (r, k, c) => { x.fillStyle = c; x.beginPath(); for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.2832, q = r * (1 + k * Math.sin(i * 2.7) * .5 + k * Math.sin(i * 5.1) * .5); x[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * q, 64 + Math.sin(a) * q); } x.fill(); };
  x.strokeStyle = '#17181acc'; x.lineWidth = 2; for (let i = 0; i < 9; i++) { const a = i * .7 + .2; x.beginPath(); x.moveTo(64 + Math.cos(a) * 40, 64 + Math.sin(a) * 40); x.lineTo(64 + Math.cos(a + .12) * 52, 64 + Math.sin(a + .12) * 52); x.lineTo(64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62); x.stroke(); }
  f(50, .12, '#8f8c86'); f(45, .14, '#4b4845'); f(38, .16, '#201d1c'); x.save(); x.translate(4, 7); f(27, .2, '#0d0c0c'); x.restore(); x.fillStyle = '#6d8494aa'; x.beginPath(); x.ellipse(70, 74, 17, 9, .3, 0, 7); x.fill(); // el charquito del fondo
}));

export class Baches {
  constructor(E, P, largada, id) {
    this.g = new T.Group(); E.add(this.g); this.l = []; let a = [...id].reduce((n, c) => n * 31 + c.charCodeAt(0) >>> 0, 7) % 2147483647 || 1; const az = () => (a = a * 48271 % 2147483647) / 2147483647, clases = Object.keys(AVISOS);
    const pos = [], uv = [], ix = [], lomos = [], q = {}; let n = 0;
    for (let p = 210, i = 0; p < P.L - 110; p += 95 + az() * 95, i++) {
      const s = largada + p, o = P.en(s, 0, {}), recta = [0, 12, 24].every(k => Math.abs(P.en(s - k, 0, q).k) < .006), h = Math.atan2(o.ty, o.tx);
      if (i % 5 === 3 && recta) { lomos.push({ o, w: o.w, h }); this.l.push({ clase: 'lomo', x: o.x, y: o.y, h, w: o.w }); continue; }
      const d = (az() * 2 - 1) * (o.w - 2.2), c = P.en(s, d, {}), r = 1 + az() * .45, b = { clase: 'pozo', x: c.x, y: c.y, r, h }; this.l.push(b); const g = h + az() * 6, C = Math.cos(g) * r * 1.35, S = Math.sin(g) * r * 1.35;
      for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(c.x + u * C - v * S, .075, -(c.y + u * S + v * C)); uv.push(u / 2 + .5, v / 2 + .5); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
      if (i % 5 === 1 || i % 5 === 4) { b.cosa = clases[Math.floor(az() * clases.length)]; const m = b.m = this.cosa(b.cosa); m.position.set(c.x, 0, -c.y); m.rotation.y = h + az() * 2; this.g.add(m); }
      if (i % 5 === 0) { const t = OBRAS[Math.floor(az() * OBRAS.length)], e = P.en(s + 6, (d > 0 ? 1 : -1) * (o.w + .5), {}), m = this.cartel(t); m.position.set(e.x, 0, -e.y); m.rotation.y = Math.atan2(e.ty, e.tx) - Math.PI / 2; m.scale.setScalar(1.35); this.g.add(m); }
    }
    if (n) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: pozoTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); m.renderOrder = 1; m.frustumCulled = false; this.pozos = m.material; this.g.add(m); }
    if (lomos.length) { const partes = lomos.flatMap(({ o, w, h }) => Array.from({ length: 10 }, (_, i) => { const l = w * 2 / 10, d = -w + l * (i + .5); return { geo: new T.CylinderGeometry(.75, .75, l, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0).scale(1, .2, 1).rotateY(h + Math.PI / 2).translate(o.x + o.ty * d, .04, -(o.y - o.tx * d)), color: i % 2 ? '#1d1d20' : '#f2b91d' }; })); this.g.add(new T.Mesh(fusion(partes), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))); }
  }
  cosa(c) { this.mat ||= new T.MeshLambertMaterial({ vertexColors: true }); this.geos ||= {}; const m = new T.Mesh(this.geos[c] ||= fusion(AVISOS[c]()), this.mat); m.castShadow = true; return m; }
  cartel(t) {
    const g = new T.Group(), k = this.carteles ||= new Map(); let mat = k.get(t); if (!mat) { mat = new T.MeshLambertMaterial({ map: textura(lienzo(512, 300, (x) => { x.fillStyle = '#f4a51c'; x.fillRect(0, 0, 512, 300); x.strokeStyle = '#17181a'; x.lineWidth = 12; x.strokeRect(14, 14, 484, 272); x.fillStyle = '#17181a'; x.textAlign = 'center'; x.font = '900 52px Archivo, Arial, sans-serif'; x.fillText(t[0], 256, 98, 450); x.font = '700 44px Archivo, Arial, sans-serif'; x.fillText(t[1], 256, 170, 450); x.font = '800 48px Archivo, Arial, sans-serif'; x.fillText(t[2], 256, 238, 450); })), side: T.DoubleSide }); k.set(t, mat); }
    const c = new T.Mesh(new T.PlaneGeometry(2.7, 1.58), mat); c.position.y = 1.75; this.mat ||= new T.MeshLambertMaterial({ vertexColors: true }); g.add(c, new T.Mesh(this.pata ||= fusion([caja(.09, 1.1, .09, -1, .5, -.05, '#5a5d61'), caja(.09, 1.1, .09, 1, .5, -.05, '#5a5d61')]), this.mat)); return g;
  }
  reponer(si) { this.activo = this.g.visible = si; for (const b of this.l) { b.t = 0; b.dentro = false; if (b.m) b.m.visible = true; } }
  // avisa una sola vez por pasada: (auto, bache, de que lado agarro la rueda)
  paso(autos, alPisar) {
    if (!this.activo) return;
    for (const a of autos) {
      const v = Math.abs(a.f ?? a.v ?? 0); if (v < 5 || a.vu?.y > .2) continue; const c = Math.cos(a.h), s = Math.sin(a.h), u = a.m.userData;
      for (const b of this.l) {
        const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy; if (l2 > 400) continue;
        if (b.clase === 'lomo') { const q = dx * Math.cos(b.h) + dy * Math.sin(b.h); if (Math.abs(q) > 1.6 || Math.abs(dx * Math.sin(b.h) - dy * Math.cos(b.h)) > b.w) continue; } else { const q = dx * c + dy * s, r = dx * s - dy * c; if (Math.abs(q) > u.largo / 2 || Math.abs(r) > u.W / 2 + b.r * .45) continue; }
        const ya = a.bache === b && performance.now() - a.tBache < 1500; a.bache = b; a.tBache = performance.now(); if (!ya) alPisar(a, b, Math.sign(dx * s - dy * c) || 1, v); if (b.m && b.m.visible) b.m.visible = false;
      }
    }
  }
}
