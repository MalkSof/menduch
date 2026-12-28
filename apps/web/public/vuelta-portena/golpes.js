// Todo lo que pasa en un choque: chapa abollada, pintura rayada, pedazos, conos por el aire y goma en el asfalto.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { fusion } from './mundo.js';

const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const az = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

// Masas en toneladas de fantasia: el bondi manda, la bolita vuela.
export const MASA = { sedan: 1.15, coupe: 1.25, bolita: .7, bondi: 3.4 };

// Hunde la carroceria alrededor de (x, z) en coordenadas del auto; (nx, nz) apunta hacia adentro.
export function abollar(m, x, z, nx, nz, f) {
  const u = m.userData, gr = u.alto > 2, prof = lim((f - 2) * .021, .03, .34) * (gr ? .8 : 1), R = lim(.5 + f * .035, .55, 1.25) * (gr ? 1.5 : 1), yc = gr ? 1 : .62, tope = gr ? .5 : .36;
  for (const o of u.cuerpo.children) {
    if (!o.isMesh) continue;
    if (o.position.lengthSq() > 1e-4) { // carteles y chapas patente: se tuercen enteros
      const d = Math.hypot(o.position.x - x, (o.position.y - yc) * .6, o.position.z - z); if (d > R) continue;
      const w = 1 - d / R; o.position.x += nx * prof * w; o.position.z += nz * prof * w; o.rotation.z += (az(x, z, o.id) - .5) * w * .7; continue;
    }
    const a = o.geometry.attributes.position, g = o.geometry.attributes.aG, p = a.array, b = (o.userData.orig ||= p.slice()); let toco = false;
    for (let i = 0; i < p.length; i += 3) {
      const dx = b[i] - x, dy = (b[i + 1] - yc) * .6, dz = b[i + 2] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > R) continue;
      const w = (1 - d / R) ** 1.3, arr = .55 + .9 * az(Math.round(b[i] * 5), Math.round(b[i + 1] * 6), Math.round(b[i + 2] * 5)), q = prof * w * arr;
      let ex = p[i] - b[i] + nx * q, ey = p[i + 1] - b[i + 1] + (arr - .95) * q * .7, ez = p[i + 2] - b[i + 2] + nz * q; const l = Math.hypot(ex, ey, ez); if (l > tope) { const k = tope / l; ex *= k; ey *= k; ez *= k; }
      p[i] = b[i] + ex; p[i + 1] = b[i + 1] + ey; p[i + 2] = b[i + 2] + ez; if (g) g.array[i / 3] = Math.min(1, g.array[i / 3] + w * lim(f * .06, .25, .9)); toco = true;
    }
    if (toco) { a.needsUpdate = true; if (g) { g.needsUpdate = true; o.geometry.computeVertexNormals(); } }
  }
}
// raspon largo contra la defensa: solo pintura
export function rayar(m, x, k) {
  for (const o of m.userData.cuerpo.children) { const g = o.geometry?.attributes.aG; if (!g) continue; const p = o.geometry.attributes.position.array; let t = false; for (let i = 0; i < g.count; i++) if (p[i * 3] * x > 0 && Math.abs(p[i * 3]) > Math.abs(x) * .86 && p[i * 3 + 1] < 1.05) { g.array[i] = Math.min(.62, g.array[i] + k * az(i, 1, 2)); t = true; } if (t) g.needsUpdate = true; }
}

// ---------------------------------------------------------------- autos por el aire
// Un golpe fuerte levanta el auto y lo hace girar medias vueltas (k) sobre su largo ('z') o su ancho ('x').
// Con k impar queda patas para arriba. Es solo la figura: por la calle sigue yendo como siempre.
const G = 14;
export function lanzar(o, vy, k, eje) {
  const r = o.vu ? o.vu.r : 0; if (o.vu && o.vu.eje !== eje) eje = o.vu.eje;
  o.vu = { t: 0, T: 2 * vy / G, vy, r, r0: r, fin: (Math.round(r / Math.PI) + k) * Math.PI, eje, y: 0, bote: 0, quieto: false };
}
export function pasoVuelo(o, dt) { // devuelve la fuerza de la caida en el instante en que toca el piso
  const u = o.vu; if (!u || u.quieto) return 0; u.t += dt;
  if (u.t < u.T) { u.y = Math.max(0, u.vy * u.t - G / 2 * u.t * u.t); u.r = u.r0 + (u.fin - u.r0) * u.t / u.T; return 0; }
  const v = u.vy; u.y = 0; u.r = u.r0 = u.fin; if (u.bote++ < 2 && v > 2) { u.t = 0; u.vy = v * .3; u.T = 2 * u.vy / G; return v; }
  if (Math.round(u.fin / Math.PI) % 2) u.quieto = true; else o.vu = null; return v;
}

// ---------------------------------------------------------------- pedazos sueltos
const M = new T.Matrix4(), Q = new T.Quaternion(), EU = new T.Euler(), V = new T.Vector3(), ESC = new T.Vector3();
export class Pedazos {
  constructor(E, n = 110) {
    this.n = n; this.i = 0; this.l = Array.from({ length: n }, () => ({ t: 0 }));
    this.o = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ roughness: .4, metalness: .25 }), n); this.o.frustumCulled = false; this.o.castShadow = false;
    this.go = Array.from({ length: 5 }, () => ({ t: 0 })); this.gi = 0; // ruedas que se van picando solas
    this.rg = new T.InstancedMesh(new T.CylinderGeometry(.33, .33, .22, 14).rotateZ(Math.PI / 2), [new T.MeshLambertMaterial({ color: '#17181a' }), new T.MeshLambertMaterial({ color: '#b9bdc2' }), new T.MeshLambertMaterial({ color: '#b9bdc2' })], 5); this.rg.frustumCulled = false; this.rg.visible = false; E.add(this.rg);
    M.makeScale(0, 0, 0); for (let i = 0; i < n; i++) { this.o.setMatrixAt(i, M); this.o.setColorAt(i, new T.Color('#fff')); } E.add(this.o);
  }
  tirar(x, y, vx, vy, f, color) {
    const n = Math.min(20, 2 + f * .9 | 0), c = new T.Color();
    for (let q = 0; q < n; q++) {
      this.i = (this.i + 1) % this.n; const v = q % 3 === 0, g = .5 + Math.random() * .8, r = f * .28;
      Object.assign(this.l[this.i], { t: 2.6 + Math.random() * 2, x, y: .4 + Math.random() * .6, z: -y, vx: vx * .6 + (Math.random() - .5) * r * 2.2, vy: 1.5 + Math.random() * (1.5 + r), vz: -vy * .6 + (Math.random() - .5) * r * 2.2, a: Math.random() * 6, b: Math.random() * 6, wa: (Math.random() - .5) * 22, wb: (Math.random() - .5) * 22, e: v ? [.06 * g, .02, .06 * g] : q % 5 === 1 ? [.5 * g, .03, .14 * g] : [.2 * g, .025, .13 * g] });
      this.o.setColorAt(this.i, c.set(v ? '#dff1f5' : q % 5 === 1 ? '#c9ccd0' : color));
    }
    this.o.instanceColor.needsUpdate = true;
  }
  rueda(x, y, vx, vy, f) {
    const g = this.go[this.gi = (this.gi + 1) % 5], v = Math.max(9, Math.hypot(vx, vy) * 1.1), a = Math.atan2(vy, vx) + (Math.random() - .5) * .9; Object.assign(g, { t: 4, x, y: .9, z: -y, vx: Math.cos(a) * v, vz: -Math.sin(a) * v, vy: 4 + Math.min(5, f * .15), a: 0 });
  }
  rodar(dt) {
    let hay = false;
    for (let i = 0; i < 5; i++) {
      const g = this.go[i]; if (g.t > 0) { hay = true; g.t -= dt; g.vy -= 14 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; if (g.y < .38) { g.y = .38; g.vy = g.vy < -1.5 ? -g.vy * .62 : 0; g.vx *= .94; g.vz *= .94; } g.a += Math.hypot(g.vx, g.vz) * dt / .33; }
      const k = g.t > 0 ? Math.min(1, g.t * 2) : 0; M.compose(V.set(g.x || 0, g.y || 0, g.z || 0), Q.setFromEuler(EU.set(g.a || 0, Math.atan2(g.vx || 0, g.vz || 1), 0, 'YXZ')), ESC.set(k, k, k)); this.rg.setMatrixAt(i, M);
    }
    EU.order = 'XYZ'; if (hay || this.rg.visible) this.rg.instanceMatrix.needsUpdate = true; this.rg.visible = hay;
  }
  paso(dt) {
    this.rodar(dt); let hay = false;
    for (let i = 0; i < this.n; i++) {
      const p = this.l[i]; if (p.t <= 0) continue; hay = true; p.t -= dt; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.wa * dt; p.b += p.wb * dt;
      if (p.y < .08) { p.y = .08; p.vy = Math.abs(p.vy) > 1 ? -p.vy * .38 : 0; p.vx *= .72; p.vz *= .72; p.wa *= .5; p.wb *= .5; if (!p.vy) { p.a = Math.round(p.a / Math.PI) * Math.PI; } }
      const k = p.t <= 0 ? 0 : Math.min(1, p.t * 2); M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(EU.set(p.a, p.b, 0)), ESC.set(p.e[0] * k, p.e[1] * k, p.e[2] * k)); this.o.setMatrixAt(i, M);
    }
    if (hay) this.o.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- conos y cajas para llevarse puestos
export class Bultos {
  constructor(E, P) {
    const cono = fusion([{ geo: new T.BoxGeometry(.42, .05, .42).translate(0, .025, 0), color: '#d9480f' }, { geo: new T.CylinderGeometry(.03, .17, .7, 12).translate(0, .4, 0), color: '#f4651a' }, { geo: new T.CylinderGeometry(.085, .118, .14, 12).translate(0, .47, 0), color: '#fbf7ec' }, { geo: new T.CylinderGeometry(.128, .15, .09, 12).translate(0, .24, 0), color: '#fbf7ec' }]);
    const caja = fusion([{ geo: new T.BoxGeometry(.78, .6, .62).translate(0, .3, 0), color: '#b98a55' }, { geo: new T.BoxGeometry(.79, .02, .12).translate(0, .6, 0), color: '#e2cfa4' }, { geo: new T.BoxGeometry(.12, .2, .63).translate(0, .5, 0), color: '#e2cfa4' }]);
    const tacho = fusion([{ geo: new T.CylinderGeometry(.33, .3, .95, 14).translate(0, .475, 0), color: '#2d6e4e' }, { geo: new T.CylinderGeometry(.36, .36, .07, 14).translate(0, .97, 0), color: '#1f4e37' }, { geo: new T.CylinderGeometry(.341, .334, .16, 14).translate(0, .62, 0), color: '#e9e5da' }]);
    this.g = new T.Group(); E.add(this.g); this.l = [];
    const pon = (tipo, s, d, y = 0, rot = 0) => { const o = P.en(s, d); this.l.push({ tipo, x0: o.x, y0: o.y, z0: y, r0: rot + Math.atan2(o.ty, o.tx) }); };
    for (let s = 260, i = 0; s < P.L - 120; s += 235 + (i * 53 % 90), i++) {
      const o = P.en(s, 0), l = i % 2 ? 1 : -1, b = l * (o.w - 1.1); if (Math.abs(o.k) > .02) continue;
      if (i % 3 === 0) for (let j = 0; j < 5; j++) pon(0, s + j * 3.2, b - l * j * .32);
      else if (i % 3 === 1) { for (const [a, c, y] of [[0, 0, 0], [.85, .05, 0], [.4, 0, .6], [1.72, .2, 0], [.1, .7, 0]]) pon(1, s + a, b - l * c, y, c); } else { pon(2, s, b); pon(2, s + 1, b); pon(0, s - 3, b); }
    }
    const mat = new T.MeshLambertMaterial({ vertexColors: true }); this.m = [cono, caja, tacho].map((geo, t) => { const n = this.l.filter(b => b.tipo === t).length, im = new T.InstancedMesh(geo, mat, Math.max(1, n)); im.castShadow = true; im.frustumCulled = false; this.g.add(im); return im; });
    const c = [0, 0, 0]; for (const b of this.l) b.i = c[b.tipo]++; this.reponer();
  }
  reponer() { for (const b of this.l) { Object.assign(b, { x: b.x0, y: b.y0, z: b.z0, r: b.r0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, wa: 0, wb: 0, vivo: false }); this.poner(b); } }
  poner(b) { const h = b.tipo === 2 ? .48 : .3; M.compose(V.set(b.x, b.z + h * (1 - Math.cos(b.a) * Math.cos(b.b)) * .6, -b.y), Q.setFromEuler(EU.set(b.a, b.r, b.b, 'YXZ')), ESC.set(1, 1, 1)); this.m[b.tipo].setMatrixAt(b.i, M); this.m[b.tipo].instanceMatrix.needsUpdate = true; }
  paso(dt, autos, alTocar) {
    for (const b of this.l) {
      for (const a of autos) {
        const dx = b.x - a.x, dy = b.y - a.y; if (dx * dx + dy * dy > 22 || b.z > 1.4) continue;
        const c = Math.cos(a.h), s = Math.sin(a.h), f = dx * c + dy * s, r = dx * s - dy * c, u = a.m.userData, v = Math.abs(a.f ?? a.v ?? 0);
        if (Math.abs(f) > u.largo / 2 + .3 || Math.abs(r) > u.W / 2 + .28 || v < .6 || b.t > performance.now()) continue;
        b.t = performance.now() + 140; b.vivo = true; const k = [1.12, .95, .85][b.tipo], sr = Math.sign(r) || 1; b.vx = c * v * k + s * sr * v * .22 + (Math.random() - .5) * 3; b.vy = s * v * k - c * sr * v * .22 + (Math.random() - .5) * 3; b.vz = 1.5 + Math.random() * v * .16; b.wa = (Math.random() - .3) * v * .7; b.wb = (Math.random() - .5) * v * .6; alTocar?.(a, b, v);
        // los de arriba y al lado se desarman
        for (const o of this.l) if (o !== b && !o.vivo && (o.x - b.x0) ** 2 + (o.y - b.y0) ** 2 < 1.4) { o.vivo = true; o.vx = b.vx * .5 + (Math.random() - .5) * 4; o.vy = b.vy * .5 + (Math.random() - .5) * 4; o.vz = 1 + Math.random() * 2.5; o.wa = (Math.random() - .5) * 9; o.wb = (Math.random() - .5) * 9; }
      }
      if (!b.vivo) continue; b.vz -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.a += b.wa * dt; b.b += b.wb * dt;
      if (b.z < .06) { b.z = .06; b.vz = b.vz < -1.4 ? -b.vz * .4 : 0; const k = b.vz ? .75 : Math.exp(-dt * 3.4); b.vx *= k; b.vy *= k; b.wa *= b.vz ? .7 : Math.exp(-dt * 5); b.wb *= b.vz ? .7 : Math.exp(-dt * 5); if (!b.vz && Math.hypot(b.vx, b.vy) < .2) { b.vivo = false; const cr = (v) => Math.round(v / (Math.PI / 2)) * Math.PI / 2; b.a = cr(b.a); b.b = cr(b.b); } }
      this.poner(b);
    }
  }
}

// ---------------------------------------------------------------- marcas de goma
export class Huellas {
  constructor(E, n = 900) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 12); const ix = []; for (let i = 0; i < n; i++) { const k = i * 4; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setIndex(ix); this.o = new T.Mesh(g, new T.MeshBasicMaterial({ color: '#0b0b0d', transparent: true, opacity: .42, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); this.o.frustumCulled = false; this.o.renderOrder = 1; E.add(this.o); this.u = new Map();
  }
  marcar(k, x, z, si) {
    const a = this.u.get(k); if (!si) { if (a) this.u.delete(k); return; }
    if (!a) { this.u.set(k, { x, z }); return; } const dx = x - a.x, dz = z - a.z, l = Math.hypot(dx, dz); if (l < .28) return; if (l > 4) { this.u.set(k, { x, z }); return; }
    const nx = -dz / l * .1, nz = dx / l * .1, q = a.q || [a.x + nx, a.z + nz, a.x - nx, a.z - nz], r = [x + nx, z + nz, x - nx, z - nz], i = (this.i = (this.i + 1) % this.n) * 12;
    this.p.set([q[0], .078, q[1], q[2], .078, q[3], r[0], .078, r[1], r[2], .078, r[3]], i); this.o.geometry.attributes.position.needsUpdate = true; this.u.set(k, { x, z, q: r });
  }
  limpiar() { this.p.fill(0); this.u.clear(); this.o.geometry.attributes.position.needsUpdate = true; }
}
