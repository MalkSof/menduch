// The footballers: the ping pong's people in football shirts, who can dive and head the ball, and
// the gloves that whoever saves sees as their own.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { laMano, vestir } from '../comun/gente.js';
import { Persona } from '../ping-pong/persona.js';
import { malla, mate } from '../ping-pong/piezas.js';
import { CABEZA, GUANTES_Z } from './partido.js';

/** A shirt with a band across the chest and a number. */
const camiseta = (fondo, vivo, numero) => (x, w, h) => {
  x.fillStyle = fondo;
  x.fillRect(0, 0, w, h);
  x.fillStyle = vivo;
  x.fillRect(0, h * 0.62, w, h * 0.1);
  x.fillRect(w * 0.22, 0, 22, h * 0.62);
  x.fillRect(w * 0.78 - 22, 0, 22, h * 0.62);
  x.font = '170px "Alfa Slab One", Georgia, serif';
  x.fillText(numero, w / 2, h * 0.32);
};
const base = { ancho: 1, medias: '#ffffff', zapas: '#16202c', pantalon: '#16202c' };
/** In the order of the rivals; then a friend, and whoever plays here. */
export const FUTBOLISTAS = [
  {
    // El Tero
    ...base,
    modelo: 'tero',
    tinte: 'a',
    talla: 0.92,
    ancho: 0.86,
    piel: '#d9a17c',
    pelo: '#6b3d1c',
    peinado: 'jopo',
    manga: '#3aa35b',
    remera: camiseta('#3aa35b', '#fff6de', '4'),
  },
  {
    // La Rulo
    ...base,
    modelo: 'rulo',
    tinte: 'b',
    talla: 0.99,
    ancho: 0.96,
    piel: '#b97f58',
    pelo: '#23140c',
    peinado: 'rulos',
    aros: true,
    labios: '#a5364a',
    manga: '#7a3fa0',
    remera: camiseta('#7a3fa0', '#ffd23f', '9'),
  },
  {
    // El Muro
    ...base,
    modelo: 'muro',
    tinte: 'c',
    talla: 1.1,
    ancho: 1.24,
    panza: 1.15,
    piel: '#8d5a3b',
    pelo: '#17100c',
    peinado: 'pelado',
    bigote: true,
    vincha: '#fff6de',
    manga: '#e07a1f',
    remera: camiseta('#e07a1f', '#16202c', '1'),
  },
  {
    // Amarillo: a friend
    ...base,
    modelo: 'amarillo',
    tinte: 'd',
    talla: 1,
    piel: '#d8a27d',
    pelo: '#4a2a16',
    peinado: 'jopo',
    manga: '#f2b92f',
    remera: camiseta('#f2b92f', '#16202c', '8'),
  },
  {
    // Rojo: you
    ...base,
    modelo: 'rojo',
    tinte: 'e',
    talla: 1,
    piel: '#cf9770',
    pelo: '#1d1410',
    peinado: 'rulos',
    manga: '#d5362c',
    remera: camiseta('#d5362c', '#fff6de', '10'),
  },
];

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const CADERA = 0.86;

/** A goalkeeper's glove, palm towards +z and fingers up. About 0.3 wide. */
export function guante(color, lado) {
  const g = new T.Group();
  const tela = mate(color, { roughness: 0.6 });
  const palma = mate('#fff6de', { roughness: 0.9 });
  const mano = malla(new T.SphereGeometry(0.1, 24, 18), tela);
  mano.scale.set(1, 1.05, 0.5);
  const goma = malla(new T.SphereGeometry(0.082, 24, 18), palma, 0, 0, 0.022);
  goma.scale.set(1, 1.05, 0.45);
  g.add(mano, goma);
  for (let i = 0; i < 4; i++) {
    const u = i - 1.5;
    const d = malla(new T.CapsuleGeometry(0.026, 0.085, 6, 14), tela, u * 0.053, 0.135, 0);
    d.position.y -= Math.abs(u) * 0.012;
    d.rotation.z = -u * 0.1;
    g.add(d);
  }
  const pulgar = malla(new T.CapsuleGeometry(0.029, 0.06, 6, 14), tela, -lado * 0.115, 0.03, 0.01);
  pulgar.rotation.z = lado * 0.75;
  g.add(
    pulgar,
    malla(new T.CylinderGeometry(0.068, 0.076, 0.08, 24), mate('#16202c'), 0, -0.125, 0),
  );
  return g;
}

/** The glove made with Blender, as big as the simple one. `lado`: 1 if the thumb goes to +x. */
export async function guanteBueno(tinte, lado) {
  const g = await laMano('arquero', lado, null, tinte);
  g.children[0].scale.multiplyScalar(1.36);
  return g;
}

export class Futbolista extends Persona {
  constructor(p) {
    super(p);
    this.suya.visible = false; // no paddle here
    this.guantes = [-1, 1].map((l) => {
      const g = guante(p.manga, l);
      g.scale.setScalar(0.85);
      this.g.add(g);
      return g;
    });
    this.inclina = 0;
  }
  /** Puts on what was made with Blender: body, hands to play and gloves to save. */
  async vestirse() {
    const { modelo, tinte } = this.p;
    const buenos = Promise.all([1, -1].map((l) => guanteBueno(tinte, l)));
    await Promise.all([vestir(this, modelo, ['abierta', 'abierta']), buenos]);
    for (const g of this.guantes) this.g.remove(g);
    this.guantes = await buenos;
    for (const g of this.guantes) {
      g.scale.setScalar(0.85);
      this.g.add(g);
    }
  }
  /** What the face says. `animo`: 1 happy, -1 sad. `fuerza`: in the middle of an effort. */
  gestos(dt, animo, fuerza) {
    let a = { boca: 0.12, enojo: 0.3, pena: 0, ojos: 0.9 };
    if (fuerza) a = { boca: 0.45, enojo: 0.8, pena: 0, ojos: 0.9 };
    if (animo > 0) a = { boca: 0.9, enojo: 0, pena: 0.1, ojos: 0.8 };
    if (animo < 0) a = { boca: 0.4, enojo: 0, pena: 1, ojos: 0.55 };
    this.buena?.seguir(dt, a);
  }
  /** A point of the pitch, in the space of this body. */
  aca(x, y, z) {
    return this.g.worldToLocal(V(x, y, z));
  }
  pararse(dt, { baja, adelante, lado = 0, gira = 0 }, k) {
    this.torsion += (gira - this.torsion) * k(12);
    this.adelante = (this.adelante ?? 0.1) + (adelante - (this.adelante ?? 0.1)) * k(18);
    this.ladeo = (this.ladeo ?? 0) + (lado - (this.ladeo ?? 0)) * k(14);
    const cadera = V(0, CADERA - baja, 0);
    this.torso.position.copy(cadera);
    this.torso.rotation.set(this.adelante, this.torsion, this.ladeo, 'YXZ');
    this.torso.updateMatrix();
    this.caminar(dt, cadera, 0);
  }
  ver(dt, t, bola) {
    const e = this.p.talla;
    const b = bola && this.aca(bola.x, bola.y, bola.z).multiplyScalar(e);
    this.mirar(dt, t, { bola: b }, e);
  }
  brazosA(manos, k) {
    this.brazos.forEach((b, i) => {
      b.mano.lerp(manos[i], k(20));
      this.estirar(b, V(i ? 0.8 : -0.8, -0.6, -0.5));
      const g = this.guantes[i];
      g.position.copy(b.mano);
      g.quaternion.copy(b.bajo.quaternion);
    });
  }

  /** In the goal, facing the pitch. `gs`: where the two gloves are, in metres. */
  atajar(dt, t, gs, bola, animo) {
    const k = (n) => Math.min(1, dt * n);
    const [a, b] = gs.toSorted((p, q) => p.x - q.x);
    for (const g of this.guantes) g.visible = true;
    if (this.buena) for (const z of this.brazos) z.puno.visible = false;
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const hacia = Math.sign(cx);
    // Far to a side they dive: the body leans over its feet until the hands get there.
    const cae = lim((Math.abs(cx) - 0.75) * 0.85, 0, 1.2);
    this.inclina += (-hacia * cae - this.inclina) * k(13);
    const x = cx - hacia * Math.sin(cae) * 1.35;
    const { position, rotation } = this.g;
    position.x += (x - position.x) * k(13);
    const salta = animo > 0 ? Math.abs(Math.sin(t * 7)) * 0.2 : lim(cy - 1.75, 0, 0.5) * 0.8;
    position.y += (salta + cae * 0.16 - position.y) * k(13);
    position.z = GUANTES_Z - 0.3;
    rotation.set(0, 0, this.inclina);
    this.g.updateMatrixWorld();
    this.pararse(dt, { baja: animo < 0 ? 0.1 : 0.16, adelante: animo < 0 ? 0.45 : 0.2 }, k);
    this.ver(dt, t, animo < 0 ? { x: 0, y: 0, z: 2 } : bola);
    let manos = [this.aca(a.x, a.y, GUANTES_Z + 0.08), this.aca(b.x, b.y, GUANTES_Z + 0.08)];
    if (animo > 0) manos = [V(-0.3, 1.95, 0.1), V(0.3, 1.95, 0.1)];
    if (animo < 0) manos = [V(-0.24, 0.75, 0.2), V(0.24, 0.75, 0.2)];
    this.brazosA(manos, k);
    this.gestos(dt, animo, cae > 0.1);
  }

  /**
   * In front of the goal, looking at it. `ladea`: their head, -1 to 1 to their right. `falta`:
   * seconds until the ball gets to their head, negative once it did, or null.
   */
  cabecear(dt, t, { ladea, falta, bola, animo }) {
    const k = (n) => Math.min(1, dt * n);
    for (const g of this.guantes) g.visible = false;
    for (const b of this.brazos) b.puno.visible = true;
    this.inclina = 0;
    let adelante = 0.12;
    let baja = 0.09 + Math.sin(t * 3) * 0.008;
    let sube = 0;
    let manos = [V(-0.34, 0.95, 0.2), V(0.34, 0.95, 0.2)];
    if (falta !== null && falta < 0.5 && falta > 0) {
      adelante = -0.28;
      baja = falta > 0.22 ? 0.2 : 0.02;
      sube = falta < 0.22 ? 0.16 : 0;
      manos = [V(-0.5, 1.25, 0.05), V(0.5, 1.25, 0.05)];
    } else if (falta !== null && falta <= 0 && falta > -0.35) {
      adelante = 0.62;
      baja = 0.03;
      sube = 0.12;
      manos = [V(-0.48, 1.0, -0.25), V(0.48, 1.0, -0.25)];
    } else if (animo > 0) {
      sube = Math.abs(Math.sin(t * 7)) * 0.24;
      manos = [V(-0.34, 1.95, 0.05), V(0.34, 1.95, 0.05)];
    } else if (animo < 0) {
      adelante = 0.4;
      manos = [V(-0.1, 1.62, 0.12), V(0.1, 1.62, 0.12)]; // hands on the head
    }
    const { position, rotation } = this.g;
    position.x += (0 - position.x) * k(10);
    position.y += (sube - position.y) * k(16);
    position.z = CABEZA.z + 0.3;
    rotation.set(0, Math.PI, 0);
    this.g.updateMatrixWorld();
    this.pararse(dt, { baja, adelante, lado: ladea * 0.35, gira: -ladea * 0.2 }, k);
    this.ver(dt, t, bola);
    this.brazosA(manos, k);
    this.gestos(dt, animo, falta !== null && Math.abs(falta) < 0.4);
  }
}
