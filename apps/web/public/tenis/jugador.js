// The people on the court: the rival is one of the ping pong club with a racket in the hand, and you
// are one whose arms do what yours do in front of the camera.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { vestir } from '../comun/gente.js';
import { Persona } from '../ping-pong/persona.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const EJE = V(0, 1, 0);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const HOMBRO = 0.31; // metres in one shoulder width
/** From the hand to the middle of the strings. */
const CABEZA = 0.44;

export function raqueta(color) {
  const g = new T.Group();
  const marco = mate(color, { roughness: 0.4 });
  const aro = malla(new T.TorusGeometry(0.135, 0.011, 10, 40), marco, 0, CABEZA, 0);
  aro.scale.y = 1.24;
  const cuerdas = lienzo(256, 256, (x, w, h) => {
    x.strokeStyle = '#fffbe8';
    x.lineWidth = 3;
    for (let i = 8; i < w; i += 16) {
      x.strokeRect(i, 0, 0.1, h);
      x.strokeRect(0, i, w, 0.1);
    }
  });
  const red = new T.Mesh(
    new T.CircleGeometry(0.133, 32),
    new T.MeshStandardMaterial({ map: cuerdas, transparent: true, side: T.DoubleSide }),
  );
  red.scale.y = 1.24;
  red.position.y = CABEZA;
  g.add(aro, red);
  for (const lado of [-1, 1]) {
    const brazo = malla(new T.CylinderGeometry(0.008, 0.009, 0.17), marco, lado * 0.035, 0.2, 0);
    brazo.rotation.z = -lado * 0.42;
    g.add(brazo);
  }
  g.add(malla(new T.CylinderGeometry(0.016, 0.018, 0.23), mate('#23201d'), 0, 0.03, 0));
  return g;
}

export class Tenista extends Persona {
  constructor(p, color) {
    super(p);
    this.suya.clear();
    this.suya.add(raqueta(color));
    this.punta = V(0, 1, 0);
  }

  vestirse() {
    return vestir(this, this.p.modelo, ['puno', 'abierta']);
  }
  /** What the face says. `v`: as in `jugar`. */
  gestos(dt, { golpe, falta }) {
    let a = { boca: 0.1, enojo: 0.25, pena: 0, ojos: 0.95 };
    if (falta < 0.4 || golpe < 0.3) a = { boca: 0.5, enojo: 0.35, pena: 0, ojos: 1 };
    this.buena?.seguir(dt, a);
  }

  /** Like in ping pong, but the racket is longer: the hand stays further from the ball. */
  jugar(dt, t, v) {
    const bola = v.bola && { ...v.bola };
    if (bola) {
      bola.x += 0.3;
      bola.y -= 0.14;
      bola.z -= 0.1;
    }
    this.mover(dt, t, { ...v, x: v.x + 0.3, bola });
    this.gestos(dt, v);
  }

  /**
   * `v.x`: where you stand. `v.manos`: your hands from the shoulders, in shoulder widths, x to your
   * right and y up. `v.mano`: the one with the racket; the figure is mirrored for the left one.
   */
  copiar(dt, t, v) {
    const e = this.p.talla;
    const k = (n) => Math.min(1, dt * n);
    const zurdo = v.mano === 'izq' ? -1 : 1;
    const antes = this.x;
    this.x = v.x / e;
    this.vx += ((dt > 0 ? (this.x - antes) / dt : 0) - this.vx) * k(8);
    const apuro = lim(this.vx * 0.5, -1.6, 1.6);
    const cadera = V(this.x, 0.78, 0);
    const suyas = { der: v.manos[v.mano], izq: v.manos[v.mano === 'der' ? 'izq' : 'der'] };
    // The chest follows the racket hand across.
    const cruza = suyas.der ? lim(-suyas.der.x * zurdo * 0.35 + 0.25, -0.6, 0.8) : 0;
    this.torsion += (cruza - this.torsion) * k(14);
    this.torso.position.copy(cadera);
    this.torso.rotation.set(0.14, this.torsion, -apuro * 0.07, 'YXZ');
    this.torso.updateMatrix();
    this.caminar(dt, cadera, apuro);
    this.mirar(dt, t, v, e);

    const [der, izq] = this.brazos;
    for (const [b, m, quieta] of [
      [der, suyas.der, V(this.x - 0.3, 0.95, 0.3)],
      [izq, suyas.izq, V(this.x + 0.3, 0.95, 0.25)],
    ]) {
      if (m) {
        const x = m.x * zurdo * HOMBRO;
        const y = m.y * HOMBRO;
        // What the camera cannot tell from the arm's length goes forwards.
        const z = Math.sqrt(Math.max(0.01, 0.23 - (Math.abs(x) - 0.17) ** 2 - y * y));
        quieta.set(this.x - x, 1.2 + y, z);
      }
      b.mano.lerp(quieta, k(m ? 30 : 6));
    }
    const pelota = v.bola && V(v.bola.x / e, v.bola.y / e, v.bola.z / e);
    // At the hit, the strings are where the ball is.
    const toca = pelota ? lim(1 - v.golpe / 0.13, 0, 1) : 0;
    if (toca > 0) der.mano.lerp(pelota.clone().addScaledVector(this.punta, -CABEZA / e), toca);
    this.estirar(der, V(-0.75, -0.75, -0.45));
    this.estirar(izq, V(0.75, -0.75, -0.45));

    const punta = EJE.clone().applyQuaternion(der.bajo.quaternion).multiplyScalar(0.8);
    punta.add(V(0, 0.45, 0.05)).normalize();
    this.punta.lerp(punta, k(22)).normalize();
    const frente = V(0.1, 0, 1).addScaledVector(this.punta, -this.punta.z);
    if (frente.lengthSq() < 0.02) frente.set(1, 0, 0);
    const cruz = this.punta.clone().cross(frente.normalize()).normalize();
    frente.crossVectors(cruz, this.punta);
    this.suya.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(cruz, this.punta, frente));
    this.suya.position.copy(der.mano);
    der.puno.quaternion.copy(this.suya.quaternion);
    this.gestos(dt, v);
  }
}
