// The Blender body over a `Persona`: their maths say where each joint goes, and this moves the skin,
// the eyes, the brows and the mouth after them.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { malla, mate } from '../ping-pong/piezas.js';
import { modelo, telas } from './modelo.js';

const V = (a) => new T.Vector3(...a);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const [D, X, Y, Z] = [0, 1, 2, 3].map(() => new T.Vector3());
const M = new T.Matrix4();
const UNO = new T.Vector3(1, 1, 1);

/** A joint at `de` looking at `a`, its side square to the plane where the limb bends. */
function hueso(m, de, a, lado) {
  Y.copy(a).sub(de).normalize();
  X.copy(lado).addScaledVector(Y, -lado.dot(Y)).normalize();
  Z.crossVectors(X, Y);
  return m.makeBasis(X, Y, Z).setPosition(de);
}

/** Rings of colour from the middle of the eye outwards. */
function ojo(color) {
  const n = 128;
  const datos = new Uint8Array(n * 4);
  const iris = new T.Color(color);
  const c = new T.Color();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 180; // degrees from the front
    if (a < 13) c.set('#0a0706');
    else if (a < 29) c.copy(iris).multiplyScalar(0.55 + ((a - 13) / 16) * 1.1);
    else if (a < 32) c.copy(iris).multiplyScalar(0.25);
    else c.set('#f4efe8').multiplyScalar(1 - lim((a - 40) / 90, 0, 0.5));
    c.convertLinearToSRGB();
    datos.set(
      [c.r * 255, c.g * 255, c.b * 255, 255].map((v) => Math.min(255, v)),
      (n - 1 - i) * 4,
    );
  }
  const t = new T.DataTexture(datos, 1, n);
  t.colorSpace = T.SRGBColorSpace;
  t.minFilter = t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const guardados = new Map();
/** Loads a model once, however many times it is asked for. */
export function traer(ruta) {
  if (!guardados.has(ruta)) {
    const p = Promise.all([modelo(ruta), telas(ruta)]);
    p.catch(() => guardados.delete(ruta)); // so that it can be tried again
    guardados.set(ruta, p);
  }
  return guardados.get(ruta);
}

export class Piel {
  /** `d`, `tela`: what `traer` gives. `persona`: whose joints to follow. */
  constructor([d, tela], persona) {
    this.de = persona;
    this.g = new T.Group();
    this.huesos = d.huesos.map(() => {
      const b = new T.Bone();
      b.matrixAutoUpdate = false;
      return b;
    });
    this.g.add(...this.huesos);
    this.lado = new T.Vector3();
    this.cab = V(d.cab);
    this.quijada = 0.085 * d.grande;

    // The same bones, in the pose the body was made in.
    const H = Object.fromEntries(Object.entries(d.H).map(([k, v]) => [k, V(v)]));
    const quieto = d.huesos.map(() => new T.Matrix4());
    quieto[0].makeTranslation(0, 0.86, 0);
    quieto[1].copy(quieto[0]);
    quieto[2].setPosition(this.cab);
    quieto[3].setPosition(this.cab.x, this.cab.y + this.quijada, this.cab.z);
    for (const i of [0, 1]) {
      this.miembro(quieto, 4 + i, H[`hombro${i}`], H[`codo${i}`], H[`mano${i}`]);
      this.miembro(quieto, 8 + i, H[`cadera${i}`], H[`rodilla${i}`], H[`tobillo${i}`]);
      quieto[12 + i].setPosition(H[`tobillo${i}`]);
    }
    const piel = (this.cuerpo = new T.SkinnedMesh(d.mallas.cuerpo, tela));
    piel.castShadow = piel.receiveShadow = true;
    piel.frustumCulled = false; // its box does not follow the bones
    this.g.add(piel);
    piel.bind(
      new T.Skeleton(
        this.huesos,
        quieto.map((m) => m.clone().invert()),
      ),
      new T.Matrix4(),
    );

    const cara = (this.cara = new T.Group());
    cara.matrixAutoUpdate = false;
    this.g.add(cara);
    const [x, y, z, r] = d.ojo;
    const globo = new T.SphereGeometry(r, 28, 24).rotateX(Math.PI / 2);
    const brillo = new T.MeshBasicMaterial({ color: '#fff', toneMapped: false });
    const mirada = new T.MeshStandardMaterial({ map: ojo('#7a4522'), roughness: 0.12 });
    const pelo = mate(d.pelo, { roughness: 0.6 });
    const lid = mate(d.piel, { roughness: 0.5 });
    lid.color.multiplyScalar(0.86); // the lids are never as lit as the forehead
    this.ojos = [];
    this.parpados = [];
    this.cejas = [];
    for (const l of [-1, 1]) {
      const o = malla(globo, mirada, l * x, y, z);
      const luz = new T.Mesh(new T.SphereGeometry(0.0021, 8, 6), brillo);
      luz.position.set(l * x + 0.006, y + 0.0075, z + r * 0.93);
      const parpado = new T.Group();
      parpado.position.set(l * x, y, z);
      const p = malla(d.mallas.parpado, lid, -x, -y, -z);
      const espejo = new T.Group(); // the right one is the left one seen in a mirror
      espejo.scale.x = l;
      espejo.add(p);
      parpado.add(espejo);
      const ceja = new T.Group();
      ceja.scale.x = l;
      ceja.add(malla(d.mallas.ceja, pelo));
      for (const m of [o, p]) m.castShadow = false;
      cara.add(o, luz, parpado, ceja);
      this.ojos.push(o);
      this.parpados.push(parpado);
      this.cejas.push(ceja);
    }
    this.grande = d.grande;
    this.animo = { boca: 0.1, enojo: 0, pena: 0, ojos: 1 };
  }

  /** Two bones that bend: shoulder, elbow and hand, or hip, knee and ankle. */
  miembro(m, i, a, b, c) {
    D.copy(c).sub(a);
    this.lado.copy(b).sub(a).cross(D).negate().normalize();
    hueso(m[i], a, b, this.lado);
    hueso(m[i + 2], b, c, this.lado);
  }

  /** `animo`: mouth open, anger, sorrow and eyes open, from 0 to 1. */
  seguir(dt, { boca = 0.1, enojo = 0, pena = 0, ojos = 1 }) {
    const { de, animo } = this;
    const k = Math.min(1, dt * 14);
    for (const [q, v] of Object.entries({ boca, enojo, pena, ojos }))
      animo[q] += (v - animo[q]) * k;
    const m = this.huesos.map((b) => b.matrix);
    m[1].copy(de.torso.matrix);
    // The hips follow the chest only half way.
    const { x, y, z } = de.torso.rotation;
    // `pelvis`, if they have one, turns on its own: that is what dancing is.
    m[0].makeRotationFromEuler(de.pelvis ?? new T.Euler(x * 0.3, y * 0.45, z * 0.5, 'YXZ'));
    m[0].setPosition(de.torso.position);
    de.cabeza.updateMatrix();
    M.compose(de.cabeza.position, de.cabeza.quaternion, UNO);
    m[2].multiplyMatrices(de.torso.matrix, M);
    m[3].makeRotationX(animo.boca * 0.34).setPosition(0, this.quijada - animo.boca * 0.004, 0);
    m[3].premultiply(m[2]);
    de.brazos.forEach((b, i) => this.miembro(m, 4 + i, b.alto.position, b.bajo.position, b.mano));
    de.piernas.forEach((l, i) => {
      const tobillo = D.set(l.pie.x, l.pie.y + 0.075, l.pie.z - 0.02).clone();
      this.miembro(m, 8 + i, l.muslo.position, l.canilla.position, tobillo);
      // `punta`: how much the toes point down.
      m[12 + i].makeRotationX(l.punta ?? 0).setPosition(tobillo);
    });
    for (const b of this.huesos) b.matrixWorldNeedsUpdate = true;

    this.cara.matrix.copy(m[2]).scale(Y.setScalar(this.grande));
    this.cara.matrixWorldNeedsUpdate = true;
    const cierra = de.parpados[0].rotation.x > 0;
    const abre = lim(0.1 - animo.ojos * 0.72 + animo.enojo * 0.2, -0.7, 0.6);
    this.parpados.forEach((p, i) => {
      const l = i ? 1 : -1;
      p.rotation.set(cierra ? 0.72 : abre, 0, l * (animo.pena * 0.16 - animo.enojo * 0.2));
    });
    this.cejas.forEach((c, i) => {
      const l = i ? 1 : -1;
      const giro = animo.pena * 0.26 - animo.enojo * 0.3;
      c.rotation.z = -l * giro;
      // It turns round its own middle, not round the chin.
      c.position.set(
        l * 0.038 * (1 - Math.cos(giro)) - Math.sin(l * giro) * 0.16,
        Math.sin(giro) * 0.038 + animo.pena * 0.005 - animo.enojo * 0.006,
        0,
      );
    });
  }
}
