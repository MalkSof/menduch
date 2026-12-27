// Lluvia: gotas que mueve la placa de video y asfalto mojado que refleja el cielo.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
export class Lluvia {
  constructor(E, tactil) {
    const n = tactil ? 420 : 1100, p = new Float32Array(n * 6), f = new Float32Array(n * 2), g = new T.BufferGeometry();
    for (let i = 0; i < n; i++) { const x = Math.random() * 44, y = Math.random() * 22, z = Math.random() * 44; p.set([x, y, z, x, y, z], i * 6); f.set([0, 1], i * 2); }
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('cola', new T.BufferAttribute(f, 1));
    this.m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, ojo: { value: new T.Vector3() }, corre: { value: new T.Vector3() } },
      vertexShader: 'attribute float cola; uniform float t; uniform vec3 ojo, corre; varying float a; void main(){ vec3 caja = vec3(44., 22., 44.), v = vec3(1.6, -21., .8); vec3 q = mod(position + v * t - ojo, caja) - caja * .5; a = (1. - cola * .85) * smoothstep(22., 9., length(q.xz)); q -= (v - corre * .55) * .034 * cola; gl_Position = projectionMatrix * viewMatrix * vec4(q + ojo, 1.); }',
      fragmentShader: 'varying float a; void main(){ gl_FragColor = vec4(.82, .88, .96, a * .5); }' });
    this.o = new T.LineSegments(g, this.m); this.o.frustumCulled = false; this.o.visible = false; this.o.userData.listo = true; E.add(this.o); this.t = 0;
  }
  paso(dt, C, vx, vz) { if (!this.o.visible) return; this.t = (this.t + dt) % 440; const u = this.m.uniforms; u.t.value = this.t; u.ojo.value.copy(C.position); u.corre.value.set(vx, 0, vz); }
}
