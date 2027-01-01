// The player on the screen: does with the club what you do with the phone. It is one of the people of
// the ping pong club, with both hands on a club and their feet still.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { entrar, vestir } from '../comun/gente.js';
import { PERSONAS, Persona } from '../ping-pong/persona.js';
import { malla, mate } from '../ping-pong/piezas.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const CENTRO = V(0, 1.18, 0.1); // what the hands go round, between the shoulders
const BOLA = V(0, 0.03, 0.78); // where the ball is from their feet
const MANOS = 0.47;
const ARRIBA = V(0, 1, 0);
const ABAJO = BOLA.clone().sub(CENTRO);
const PALO = ABAJO.length() - MANOS;
ABAJO.normalize();
export const SEPARA = BOLA.z;
/** In the order people join. */
const QUIENES = [4, 2, 1, 0];

function palo() {
  const g = new T.Group();
  const cano = malla(new T.CylinderGeometry(0.008, 0.006, PALO, 10), mate('#c9ced2'), 0, PALO / 2);
  const grip = malla(new T.CylinderGeometry(0.016, 0.012, 0.26, 12), mate('#22252a'), 0, 0.02);
  const cabeza = malla(
    new T.BoxGeometry(0.035, 0.05, 0.11),
    new T.MeshStandardMaterial({ color: '#dfe4e8', roughness: 0.25, metalness: 0.7 }),
    0,
    PALO,
    0.035,
  );
  g.add(cano, grip, cabeza);
  return g;
}

export class Golfista extends Persona {
  constructor(i) {
    super(PERSONAS[QUIENES[i % QUIENES.length]]);
    this.suya.visible = false;
    this.palo = palo();
    this.g.add(this.palo);
    // People are built facing +z. This one has the target on their left: -z in the hole.
    this.lugar = new T.Group();
    this.g.rotation.y = Math.PI / 2;
    this.g.position.x = -SEPARA * this.p.talla;
    void entrar(vestir(this, this.p.modelo, ['puno', 'puno']), () => this.lugar.add(this.g));
    this.a = 0;
    this.pego = Infinity;
    this.mover(1, 0, { atras: 0, mira: null });
  }
  golpear() {
    this.pego = 0;
    this.desde = Math.max(0, this.a);
  }

  /** `atras`: how far back the club is, in radians. `mira`: where to look, in the hole's space. */
  mover(dt, t, { atras, mira }) {
    this.pego += dt;
    let a = Math.min(2.5, atras);
    if (this.pego < 2.2) {
      // Through the ball, up on the other side, hold it to admire the shot, and down again.
      const sube = Math.min(1, this.pego / 0.32);
      const baja = Math.max(0, (this.pego - 1.5) / 0.7);
      const lejos = 0.5 + this.desde * 0.8;
      a = -lejos * (1 - (1 - sube) ** 3) * (1 - baja * baja * (3 - 2 * baja));
      this.a = a;
    } else this.a += (a - this.a) * Math.min(1, dt * 22);
    a = this.a;
    const respira = Math.sin(t * 2.2) * 0.004;
    this.torsion = -a * 0.42;
    const cadera = V(a < 0 ? -a * 0.03 : 0, 0.79 + respira, -0.07);
    this.torso.position.copy(cadera);
    this.torso.rotation.set(0.42, this.torsion, 0, 'XYZ');
    this.torso.updateMatrix();
    this.x = 0;
    this.caminar(dt, cadera, 0);

    // The swing goes round in a tilted plane; the wrists fold on the way up.
    const enPlano = (ang) =>
      ABAJO.clone()
        .multiplyScalar(Math.cos(ang))
        .add(V(-Math.sin(ang), 0, 0));
    const brazo = a * 0.86;
    const muneca = Math.sign(a) * Math.max(0, Math.abs(a) - 0.35) * 0.6;
    const manos = CENTRO.clone().addScaledVector(enPlano(brazo), MANOS);
    const dir = enPlano(brazo + muneca).normalize();
    const [der, izq] = this.brazos;
    izq.mano.copy(manos).addScaledVector(dir, -0.035);
    der.mano.copy(manos).addScaledVector(dir, 0.045);
    this.estirar(izq, V(0.5, -0.8, -0.1));
    this.estirar(der, V(-0.5, -0.8, -0.1));
    // The club goes where the hands really got to.
    const agarre = izq.mano.clone().add(der.mano).multiplyScalar(0.5);
    this.palo.position.copy(agarre);
    this.palo.quaternion.setFromUnitVectors(ARRIBA, dir);
    if (this.buena) {
      // Fists round the grip, one palm towards the other.
      for (const [b, l] of [
        [der, 1],
        [izq, -1],
      ]) {
        const palma = V(l, 0, 0.25).addScaledVector(dir, -dir.x * l - dir.z * 0.25);
        palma.normalize();
        b.puno.quaternion.setFromRotationMatrix(
          new T.Matrix4().makeBasis(dir.clone().cross(palma), dir, palma),
        );
      }
      let cara = { boca: 0.1, enojo: 0.35, pena: 0, ojos: 0.85 };
      if (this.pego < 0.4) cara = { boca: 0.6, enojo: 0.8, pena: 0, ojos: 0.9 };
      else if (mira) cara = { boca: 0.35, enojo: 0, pena: 0, ojos: 1 };
      this.buena.seguir(dt, cara);
    }

    let bola = { x: BOLA.x, y: BOLA.y, z: BOLA.z };
    if (mira) {
      const p = this.g.worldToLocal(V(mira.x, mira.y, mira.z));
      bola = { x: p.x, y: p.y, z: Math.max(0.2, p.z) };
    }
    this.mirar(dt, t, { bola }, 1);
    // The head hangs from a body that leans forward: raise it back to follow the ball.
    this.cabeza.rotation.y = Math.min(1.3, Math.max(-1.1, this.cabeza.rotation.y));
    if (mira) this.cabeza.rotation.x -= 0.35;
  }
}
