// Bandadas de palomas en la calle: picotean, y cuando te acercas levantan vuelo.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { fusion } from './mundo.js';
const N = 22, GR = 2.1,  M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), U = new T.Euler(), E1 = new T.Vector3(), OCULTA = new T.Matrix4().makeScale(0, 0, 0);
export class Palomas {
  constructor(E, P, largada, avisar) {
    this.P = P; this.avisar = avisar; this.sitios = []; for (let s = largada + 330, i = 0; s < largada + P.L - 200; s += 610, i++) { const k = P.en(s, 0); if (Math.abs(k.k) < .01) this.sitios.push([s % P.L, (i % 2 ? 1 : -1) * (k.w * .45)]); }
    const cuerpo = fusion([{ geo: new T.SphereGeometry(.13, 8, 6).scale(.8, .85, 1.55), color: '#79828f' }, { geo: new T.SphereGeometry(.075, 7, 5).translate(0, .15, .19), color: '#4d5a66' }, { geo: new T.ConeGeometry(.02, .07, 5).rotateX(Math.PI / 2).translate(0, .15, .28), color: '#e0a24a' }, { geo: new T.BoxGeometry(.13, .015, .17).translate(0, .02, -.25), color: '#3e4752' }]);
    const ala = new T.BufferGeometry(); ala.setAttribute('position', new T.Float32BufferAttribute([0, 0, .12, .46, 1, 0, 0, 0, -.13, 0, 0, .12, 0, 0, -.13, -.46, 1, 0], 3)); ala.computeVertexNormals();
    const m = (g, mat) => { const o = new T.InstancedMesh(g, mat, N); o.frustumCulled = false; o.visible = false; E.add(o); return o; };
    this.c = m(cuerpo, new T.MeshLambertMaterial({ vertexColors: true })); this.a = m(ala, new T.MeshLambertMaterial({ color: '#9aa4b0', side: T.DoubleSide })); this.l = []; this.act = -1; this.t = 0;
  }
  posar(q) {
    this.act = q; const [s, d] = this.sitios[q]; this.l = Array.from({ length: N }, (_, i) => { const o = this.P.en(s + (Math.random() - .5) * 9, d + (Math.random() - .5) * 4.4); return { x: o.x, y: .24, z: -o.y, h: Math.random() * 6.28, f: i * 1.7, v: null, ta: 0 }; }); this.vuelan = false;
  }
  paso(dt, yo) {
    const { P } = this; if (!this.sitios.length) return; this.t += dt; let mejor = -1, dist = 170; this.sitios.forEach(([s], i) => { let g = s - yo.s; if (g < -P.L / 2) g += P.L; if (g > P.L / 2) g -= P.L; if (g > -8 && g < dist) { dist = g; mejor = i; } });
    if (mejor !== this.act && mejor >= 0 && (!this.vuelan || this.l[0].ta > 3)) this.posar(mejor); const hay = this.l.length && (mejor === this.act || this.vuelan && this.l[0].ta < 4.5); this.c.visible = this.a.visible = !!hay; if (!hay) return;
    let salen = 0;
    for (let i = 0; i < N; i++) {
      const p = this.l[i], dx = p.x - yo.x, dz = p.z + yo.y, l2 = dx * dx + dz * dz;
      if (!p.v && l2 < (7 + (yo.f || 0) * .27 + i % 6) ** 2) { const l = Math.sqrt(l2) || 1, r = 5 + Math.random() * 4; p.v = [dx / l * r + (yo.vx || 0) * .32, 4.4 + Math.random() * 3, dz / l * r - (yo.vy || 0) * .32]; p.h = Math.atan2(p.v[0], p.v[2]); if (!this.vuelan) salen = 1; this.vuelan = true; }
      let alto = .04, abre = .3, cab = 0; if (p.v) { p.ta += dt; p.x += p.v[0] * dt; p.y += p.v[1] * dt; p.z += p.v[2] * dt; p.v[1] = Math.max(2.4, p.v[1] - dt * .8); alto = Math.sin(this.t * 34 + p.f) * .3; abre = 1; cab = -.25; } else cab = Math.max(0, Math.sin(this.t * 3 + p.f * 2.3)) ** 6 * .7;
      M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(U.set(cab, p.h, 0, 'YXZ')), E1.set(GR, GR, GR)); this.c.setMatrixAt(i, p.y > 40 ? OCULTA : M); M.compose(V.set(p.x, p.y + .1, p.z), Q, E1.set(abre * GR, alto * GR * 1.6, GR)); this.a.setMatrixAt(i, p.y > 40 ? OCULTA : M);
    }
    this.c.instanceMatrix.needsUpdate = this.a.instanceMatrix.needsUpdate = true; if (salen) this.avisar();
  }
}
