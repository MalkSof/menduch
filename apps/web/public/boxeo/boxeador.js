// The rival: one of the club's people with gloves on. Same body as in the ping pong, told where to
// put its fists. Built facing +z, towards the player.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { Persona } from '../ping-pong/persona.js';
import { malla, mate } from '../ping-pong/piezas.js';
import { telas, modelo } from '../comun/modelo.js';
import { Piel, traer } from '../comun/piel.js';

const CARPETA = '/assets/boxeo/modelos';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ALERTA = new T.Color('#ff3020');
const BASE = new T.Matrix4();
const suave = (k) => k * k * (3 - 2 * k);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

/** A tank top: skin at the sides of the straps. */
const musculosa = (fondo, vivo, piel, letra) => (x, w, h) => {
  x.fillStyle = fondo;
  x.fillRect(0, 0, w, h);
  x.fillStyle = piel;
  for (const l of [-1, 1]) {
    x.beginPath();
    x.ellipse(w / 2 + l * w * 0.31, 0, w * 0.1, h * 0.46, 0, 0, Math.PI * 2);
    x.fill();
  }
  x.beginPath();
  x.ellipse(w / 2, 0, w * 0.1, h * 0.2, 0, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = vivo;
  x.lineWidth = 12;
  x.stroke();
  x.fillStyle = vivo;
  x.fillRect(0, h * 0.84, w, 22);
  x.font = '120px "Alfa Slab One", Georgia, serif';
  x.fillText(letra, w / 2, h * 0.52);
};
export const BOXEADORES = [
  {
    // El Flaco
    modelo: 'flaco',
    tinte: 'b',
    talla: 1.02,
    ancho: 0.88,
    piel: '#d8a27d',
    pelo: '#5a2f17',
    peinado: 'rulos',
    pantalon: '#1f7a5c',
    medias: '#ffffff',
    zapas: '#f4f1e6',
    manga: '#d8a27d',
    guantes: '#2a6fb0',
    remera: musculosa('#f6ecd2', '#1f7a5c', '#d8a27d', 'F'),
  },
  {
    // La Tana
    modelo: 'tana',
    tinte: 'c',
    talla: 0.98,
    ancho: 1,
    cadera: 1.08,
    piel: '#e0ad88',
    pelo: '#1d1210',
    peinado: 'rodete',
    aros: true,
    labios: '#a83244',
    vincha: '#f2b92f',
    pantalon: '#2b2350',
    medias: '#f2b92f',
    zapas: '#f2b92f',
    manga: '#e0ad88',
    guantes: '#e08a1e',
    remera: musculosa('#5b2c83', '#f2b92f', '#e0ad88', 'T'),
  },
  {
    // El Toro
    modelo: 'toro',
    tinte: 'd',
    talla: 1.1,
    ancho: 1.28,
    panza: 1.14,
    piel: '#b97f58',
    pelo: '#191412',
    peinado: 'pelado',
    bigote: true,
    pantalon: '#17191f',
    medias: '#17191f',
    zapas: '#c8322b',
    manga: '#b97f58',
    guantes: '#23262e',
    remera: musculosa('#17191f', '#c8322b', '#b97f58', '10'),
  },
  {
    // A friend, on another device
    modelo: 'amigo',
    tinte: 'b',
    talla: 1,
    ancho: 1,
    piel: '#d8a27d',
    pelo: '#3a2415',
    peinado: 'rulos',
    vincha: '#2a6fb0',
    pantalon: '#2a6fb0',
    medias: '#ffffff',
    zapas: '#2a6fb0',
    manga: '#d8a27d',
    guantes: '#2a6fb0',
    remera: musculosa('#ffffff', '#2a6fb0', '#d8a27d', 'M'),
  },
];

/** A glove whose knuckles look to +z. `lado`: 1 if the thumb goes to +x. */
export function guante(color, lado) {
  const g = new T.Group();
  const cuero = mate(color, { roughness: 0.38, emissive: color, emissiveIntensity: 0.12 });
  const puno = malla(new T.SphereGeometry(0.082, 28, 20), cuero, 0, 0.004, 0.035);
  puno.scale.set(1, 0.95, 1.12);
  const dedos = malla(new T.SphereGeometry(0.06, 22, 16), cuero, 0, -0.03, 0.055);
  dedos.scale.set(1.12, 0.75, 1.05);
  const pulgar = malla(new T.CapsuleGeometry(0.026, 0.05, 8, 14), cuero, lado * 0.072, 0.008, 0.03);
  pulgar.rotation.set(Math.PI / 2 - 0.2, 0, lado * 0.3);
  const puno2 = malla(new T.CylinderGeometry(0.056, 0.05, 0.085, 24), cuero, 0, 0, -0.07);
  puno2.rotation.x = Math.PI / 2;
  const cinta = malla(
    new T.CylinderGeometry(0.0575, 0.0555, 0.026, 24),
    mate('#f6ecd2'),
    0,
    0,
    -0.09,
  );
  cinta.rotation.x = Math.PI / 2;
  g.add(puno, dedos, pulgar, puno2, cinta);
  g.cuero = cuero;
  return g;
}

const formas = {};
const cueros = {};
let reflejo = null;
const puestos = [];
/** What the leather reflects, for the gloves there are and those to come. */
export function espejar(envMap, envMapIntensity) {
  reflejo = { envMap, envMapIntensity };
  for (const m of puestos) Object.assign(m, reflejo).needsUpdate = true;
}
/** The glove made with Blender. `tinte`: 'a' red, 'b' blue, 'c' orange, 'd' black. */
export async function guanteBueno(tinte, lado) {
  formas.guante ??= modelo(`${CARPETA}/guante`);
  cueros[tinte] ??= telas(`${CARPETA}/guante`, `-${tinte}`);
  const [forma, tela] = await Promise.all([formas.guante, cueros[tinte]]);
  const g = new T.Group();
  const cuero = tela.clone(); // each one lights up on its own
  cuero.emissiveIntensity = 0;
  cuero.emissive.set('#ff2a1a');
  puestos.push(cuero);
  if (reflejo) Object.assign(cuero, reflejo);
  const m = malla(forma.mallas.guante, cuero);
  m.scale.x = lado;
  g.add(m);
  g.cuero = cuero;
  return g;
}
/** The player's own forearm, bandaged. */
export async function brazoBueno() {
  const [forma, tela] = await Promise.all([modelo(`${CARPETA}/brazo`), telas(`${CARPETA}/brazo`)]);
  return malla(forma.mallas.brazo, tela);
}

export class Boxeador extends Persona {
  constructor(p) {
    super(p);
    this.g.remove(this.suya);
    this.cara = this.piel;
    this.brazos.forEach((b, i) => {
      // The person's right arm is the first one, at -x.
      const lado = i ? 1 : -1;
      this.g.remove(b.puno);
      b.puno = guante(p.guantes, -lado);
      b.puno.scale.setScalar(1.08);
      b.lado = lado;
      this.g.add(b.puno);
    });
    const c = (p.cadera ?? 1) * p.ancho;
    const elastico = malla(
      new T.CylinderGeometry(0.172 * c, 0.176 * c, 0.055, 40),
      mate(p.guantes, { roughness: 0.5 }),
      0,
      0.05,
      0,
    );
    elastico.scale.z = 0.76;
    this.torso.add(elastico);
    this.cae = 0;
    this.golpe = { t: -9, lado: 1, fuerza: 0 };
    this.adelante = 0;
  }
  /** Puts on the body made with Blender. Without it, the simple one stays. */
  async vestir() {
    const { modelo: nombre, tinte } = this.p;
    const [partes, ...punos] = await Promise.all([
      traer(`${CARPETA}/${nombre}`),
      ...this.brazos.map((b) => guanteBueno(tinte, -b.lado)),
    ]);
    this.buena = new Piel(partes, this);
    this.g.clear();
    this.brazos.forEach((b, i) => {
      b.puno = punos[i];
      b.puno.scale.setScalar(1.06);
      this.g.add(b.puno);
    });
    this.g.add(this.buena.g);
  }
  /** Took one: `lado` is where it came from, seen from the player. */
  recibir(t, lado, fuerza) {
    this.golpe = { t, lado, fuerza };
  }

  /** `real`: the hands of a friend, from the nose, in arms, as they see themselves in a mirror.
   * `r`: what the match says they are doing. `k`: how far into it, 0 to 1. `caido`: knocked out. */
  mover(dt, t, { estado, k, mano, caido, festeja, real, ladea = 0 }) {
    const { talla } = this.p;
    const c = (n) => Math.min(1, dt * n);
    const salto = Math.sin(t * 5.2);
    const cansado = estado === 'cansado';
    const duele = Math.max(0, 1 - (t - this.golpe.t) / 0.42);
    const sacude = Math.sin(Math.min(1, (1 - duele) * 1.6) * Math.PI) * (0.5 + this.golpe.fuerza);

    // Weight from one foot to the other.
    this.x = Math.sin(t * 1.3) * 0.055 - this.golpe.lado * sacude * 0.05 - ladea * 0.3;
    const tira = estado === 'pega' ? suave(lim(k * 2.2, 0, 1)) : 0;
    const carga = estado === 'prepara' ? suave(Math.min(1, k * 2)) : 0;
    this.adelante += (tira * 0.42 - carga * 0.08 - sacude * 0.14 - this.adelante) * c(24);
    const ladoGolpe = mano === 'I' ? 1 : -1;
    const giro = (carga * 0.55 - tira * 0.7) * ladoGolpe - this.golpe.lado * sacude * 0.35;
    this.torsion += (giro - this.torsion) * c(22);
    const baja = 0.07 + (cansado ? 0.03 : 0) + Math.abs(salto) * 0.012 + carga * 0.03;
    const cadera = V(this.x, 0.86 - baja, 0);
    this.torso.position.copy(cadera);
    this.torso.rotation.set(
      0.12 + (cansado ? 0.12 + Math.sin(t * 7) * 0.02 : 0) + tira * 0.14 - sacude * 0.17,
      this.torsion,
      this.golpe.lado * sacude * 0.12,
      'YXZ',
    );
    this.torso.updateMatrix();
    this.caminar(dt, cadera, 0);
    this.mirar(dt, t, { bola: { x: 0, y: 1.55 * talla, z: 2 } }, talla);
    this.cabeza.rotation.x -= sacude * 0.22;
    this.cabeza.rotation.y -= this.golpe.lado * sacude * 0.6;
    if (duele > 0.3 || caido) for (const q of this.parpados) q.rotation.x = 0.55;

    for (const b of this.brazos) {
      const { lado } = b;
      const suya = mano && (mano === 'I' ? 1 : -1) === lado;
      const m = V(this.x + lado * 0.1, 1.36 + salto * 0.012, 0.3); // covered
      if (estado === 'abierto' || estado === 'dolido') m.set(this.x + lado * 0.27, 1.12, 0.22);
      if (real) {
        const { x, y } = lado > 0 ? real.I : real.D;
        m.set(
          this.x + lado * lim(-lado * x * 0.3, 0.05, 0.62),
          lim(1.47 - y * 0.3, 0.75, 1.95),
          0.3,
        );
      }
      if (cansado) m.set(this.x + lado * 0.25, 1.0 + Math.sin(t * 7) * 0.02, 0.24);
      if (estado === 'prepara' || estado === 'pega') {
        if (suya) {
          m.lerp(V(this.x + lado * 0.36, 1.3, -0.08), carga || 1);
          m.lerp(V(-this.x * 0.5, 1.4, 0.62), tira);
        } else if (!real) m.set(this.x + lado * 0.15, 1.27, 0.27);
      }
      if (festeja) m.set(this.x + lado * 0.3, 1.78 + salto * 0.05, 0.05);
      if (caido) m.set(this.x + lado * 0.5, 1.2, 0.05);
      b.mano.lerp(m, c(suya && tira ? 34 : 15));
      this.estirar(b, V(lado * 0.7, -0.9, -0.3));
      // Knuckles up when covering, forwards when hitting.
      const frente = b.mano.clone().sub(b.bajo.position).normalize();
      // The back of the hand, to the front when the fist is up and upwards when it goes out.
      const dorso = V(0, 0.25 + frente.z, 0.9 - frente.z * 0.6);
      const canto = dorso.cross(frente).normalize();
      b.puno.quaternion.setFromRotationMatrix(
        BASE.makeBasis(canto, frente.clone().cross(canto), frente),
      );
      const avisa = suya && carga ? carga : 0;
      const { cuero } = b.puno;
      if (this.buena) {
        // Red, whatever the colour of the leather.
        cuero.emissiveIntensity += (avisa * 0.6 - cuero.emissiveIntensity) * c(14);
        cuero.color.setRGB(1, 1, 1).lerp(ALERTA, Math.min(1, cuero.emissiveIntensity / 0.6));
      } else {
        cuero.emissiveIntensity += (0.12 + 0.78 * avisa - cuero.emissiveIntensity) * c(14);
        cuero.emissive.set(avisa ? '#ff2a1a' : this.p.guantes);
      }
    }
    this.gestos(dt, t, { estado, duele, cansado, caido, festeja });

    this.cae += ((caido ? 1 : 0) - this.cae) * c(caido ? 3.4 : 8);
    this.g.rotation.x = -this.cae * 1.45;
    this.g.position.set(0, this.cae * 0.13, this.adelante - this.cae * 0.35);
  }

  /** What the face says. */
  gestos(dt, t, { estado, duele, cansado, caido, festeja }) {
    if (!this.buena) return;
    let a = { boca: 0.05, enojo: 0.35, pena: 0, ojos: 0.85 };
    if (estado === 'prepara') a = { boca: 0.35, enojo: 1, pena: 0, ojos: 0.8 };
    else if (estado === 'pega') a = { boca: 0.6, enojo: 1, pena: 0, ojos: 0.9 };
    else if (cansado) a = { boca: 0.6 + Math.sin(t * 7) * 0.3, enojo: 0, pena: 0.8, ojos: 0.45 };
    else if (estado === 'abierto') a = { boca: 0.15, enojo: 0, pena: 0.15, ojos: 1 };
    if (duele > 0.1) a = { boca: 0.75, enojo: 0, pena: 1, ojos: 0 };
    if (festeja) a = { boca: 0.6, enojo: 0, pena: 0.1, ojos: 0.9 };
    if (caido) a = { boca: 0.7, enojo: 0, pena: 1, ojos: 0 };
    this.buena.seguir(dt, a);
  }
}
