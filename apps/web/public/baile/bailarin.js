// Whoever dances on the floor: the body made with Blender, moved by a pose (pasos.js). It can be the
// pose of the song, or the one that somebody has in front of the camera (`imitar`).
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { vestir } from '../comun/gente.js';
import { PERSONAS, Persona } from '../ping-pong/persona.js';
import { CADERA, LARGO_BRAZO, parado } from './pasos.js';

/** Until the good body comes, and without it, the simple one is dressed like this. */
const lisa = (fondo, vivo) => (x, w, h) => {
  x.fillStyle = fondo;
  x.fillRect(0, 0, w, h);
  x.fillStyle = vivo;
  x.fillRect(0, h * 0.5, w, h * 0.08);
};
const deCancha = (n) => PERSONAS.find((p) => p.modelo === n);
export const BAILARINES = {
  luz: {
    modelo: 'luz',
    talla: 0.97,
    ancho: 0.93,
    piel: '#b97f58',
    pelo: '#2a150c',
    peinado: 'rulos',
    aros: true,
    labios: '#b3244f',
    largo: true,
    pantalon: '#fff3dc',
    zapas: '#ffd23f',
    manga: '#e23a86',
    remera: lisa('#e23a86', '#ffd23f'),
  },
  nico: {
    modelo: 'nico',
    talla: 0.98,
    ancho: 0.94,
    piel: '#dca07a',
    pelo: '#2f6bff',
    peinado: 'jopo',
    largo: true,
    pantalon: '#1b1d2e',
    zapas: '#ffffff',
    manga: '#ffd23f',
    mangaLarga: true,
    remera: lisa('#ffd23f', '#14202c'),
  },
  beto: {
    modelo: 'beto',
    talla: 1.02,
    ancho: 1.06,
    panza: 1.1,
    piel: '#c98f66',
    pelo: '#17100c',
    peinado: 'rulos',
    bigote: true,
    largo: true,
    pantalon: '#fff3dc',
    zapas: '#2a1a10',
    manga: '#17a3a8',
    mangaLarga: true,
    remera: lisa('#17a3a8', '#d9fff6'),
  },
  norma: deCancha('norma'),
  // Whoever plays, and a friend.
  yo: deCancha('vos'),
  rival: deCancha('vecino'),
};

const V = (a) => new T.Vector3(...a);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const largoDe = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const CAMPOS = Object.keys(parado());

export class Bailarin extends Persona {
  constructor(quien) {
    super(BAILARINES[quien]);
    this.quien = quien;
    this.suya.visible = false; // no paddle here
    this.pelvis = new T.Euler(0, 0, 0, 'YXZ');
    this.pose = parado();
  }
  vestirse() {
    return vestir(this, this.p.modelo, ['abierta', 'abierta']);
  }

  /**
   * `pose`: where the body goes. `firme`: how fast it gets there, per second. `t`: seconds, for the
   * eyes. `golpe`: 1 right on the beat, 0 far from it. `animo`: 0 to 1, how much fun they have.
   */
  bailar(dt, t, pose, { firme = 30, golpe = 0, animo = 0.6 } = {}) {
    const k = 1 - Math.exp(-dt * firme);
    for (const c of CAMPOS) this.pose[c] = this.pose[c].map((v, i) => v + (pose[c][i] - v) * k);
    const p = this.pose;
    const [lado, baja] = p.cadera;
    const [inclina, gira, adelante] = p.torso;
    this.torso.position.set(lado, CADERA - baja, 0);
    this.torso.rotation.set(adelante, gira, inclina, 'YXZ');
    this.torso.updateMatrix();
    // The hips go the other way from the chest.
    this.pelvis.set(adelante * 0.2, gira * 0.25 - lado * 0.6, -lado * 0.9 - inclina * 0.2);
    this.piernas.forEach((l, i) => {
      const [x, y, z] = p[i ? 'pieD' : 'pieI'];
      l.pie.set(x, y, z);
      // A foot in the air points down, and a far one rests on its tip.
      l.punta = lim(y * 1.5, 0, 0.7);
      this.pierna(l);
    });
    this.brazos.forEach((b, i) => {
      b.mano.set(...p[i ? 'manoD' : 'manoI']);
      this.estirar(b, V(p[i ? 'codoD' : 'codoI']));
    });
    // The head stays with whoever is in front, and nods with the music.
    this.cabeza.rotation.set(
      -0.08 - adelante * 0.7 + golpe * 0.07,
      -gira * 0.8 + lado * 0.5,
      -inclina * 0.55 - lado * 0.5,
      'YXZ',
    );
    const cierra = (t * 0.31 + this.p.talla * 3) % 1 > 0.965;
    for (const q of this.parpados) q.rotation.x = cierra ? 0.55 : -0.62;
    this.buena?.seguir(dt, { boca: 0.2 + animo * 0.55, enojo: 0, pena: 0.4, ojos: 0.95 });
  }
  /** Hip, knee and ankle of a leg whose foot is already in place. */
  pierna(l) {
    const { lado, pie, muslo, canilla, zapa } = l;
    const { x, y } = this.torso.position;
    const cadera = new T.Vector3(
      x + lado * 0.085,
      y - 0.02 + lado * Math.sin(this.pelvis.z) * 0.08,
      0,
    );
    const tobillo = new T.Vector3(pie.x, pie.y + 0.075, pie.z - 0.02);
    const d = tobillo.clone().sub(cadera);
    const largo = lim(d.length(), 0.02, 0.836);
    d.normalize();
    tobillo.copy(cadera).addScaledVector(d, largo);
    pie.set(tobillo.x, tobillo.y - 0.075, tobillo.z + 0.02); // as far as the leg gets
    const polo = new T.Vector3(lado * 0.3, 0, 1);
    polo.addScaledVector(d, -polo.dot(d)).normalize();
    const rodilla = cadera
      .clone()
      .addScaledVector(d, largo / 2)
      .addScaledVector(polo, Math.sqrt(Math.max(0, 0.42 ** 2 - (largo / 2) ** 2)));
    for (const [m, a, b] of [
      [muslo, cadera, rodilla],
      [canilla, rodilla, tobillo],
    ]) {
      m.position.copy(a);
      m.quaternion.setFromUnitVectors(ARRIBA, b.clone().sub(a).normalize());
    }
    zapa.position.set(tobillo.x, tobillo.y - 0.075, tobillo.z);
  }
}
const ARRIBA = new T.Vector3(0, 1, 0);

/**
 * The pose of somebody in front of a camera. It sees them flat, so how far to the front the hands
 * are is worked out from how short the arm looks.
 */
export class Imitador {
  constructor() {
    this.pose = parado();
    this.brazo = this.tronco = 0;
    this.centro = this.alto = null;
  }
  ver({ p, t }) {
    if (!p || p.hombroI.v < 0.5 || p.hombroD.v < 0.5) return;
    const dt = this.t === undefined ? 0 : lim((t - this.t) / 1000, 0, 0.5);
    this.t = t;
    const medio = { x: (p.hombroI.x + p.hombroD.x) / 2, y: (p.hombroI.y + p.hombroD.y) / 2 };
    const hombros = largoDe(p.hombroI, p.hombroD);
    const brazo = (k) =>
      largoDe(p[`hombro${k}`], p[`codo${k}`]) + largoDe(p[`codo${k}`], p[`mano${k}`]);
    this.brazo = Math.max(brazo('I'), brazo('D'), this.brazo * 0.985 ** dt, hombros * 1.15);
    const e = LARGO_BRAZO / this.brazo; // metres in a unit of the picture
    this.centro ??= medio.x;
    this.alto ??= medio.y;
    this.centro += (medio.x - this.centro) * Math.min(1, dt * 0.35);
    // Standing straight is as high as the shoulders go.
    this.alto += (medio.y - this.alto) * Math.min(1, dt * (medio.y < this.alto ? 3 : 0.15));
    const r = this.pose;
    const corre = lim((medio.x - this.centro) * e, -0.35, 0.35);
    const inclina = lim(
      Math.atan2(p.hombroI.y - p.hombroD.y, Math.abs(p.hombroD.x - p.hombroI.x)),
      -0.5,
      0.5,
    );
    r.cadera = [corre, lim((medio.y - this.alto) * e, 0, 0.3) + 0.04];
    r.torso = [inclina * 0.8, 0, 0.03];
    for (const [k, s] of [
      ['I', -1],
      ['D', 1],
    ]) {
      const [h, c, m] = ['hombro', 'codo', 'mano'].map((n) => p[n + k]);
      if (m.v < 0.2) continue; // out of the picture: where it was
      const dx = (m.x - h.x) * e;
      const dy = (h.y - m.y) * e;
      const falta = Math.sqrt(Math.max(0, (LARGO_BRAZO * 0.96) ** 2 - dx * dx - dy * dy));
      r[`mano${k}`] = [
        corre + s * 0.175 + dx,
        CADERA - r.cadera[1] + 0.44 + dy,
        0.05 + falta * 0.45,
      ];
      // The elbow on the side where it is seen.
      r[`codo${k}`] = [(c.x - (h.x + m.x) / 2) * e + s * 0.03, ((h.y + m.y) / 2 - c.y) * e, -0.05];
    }
    this.pies(p, e, corre);
  }
  pies(p, e, corre) {
    const r = this.pose;
    const [a, b] = [p.tobilloI, p.tobilloD];
    const ve = a.v > 0.5 && b.v > 0.5;
    const piso = Math.max(a.y, b.y);
    for (const [k, s, o] of [
      ['I', -1, a],
      ['D', 1, b],
    ]) {
      const alto = ve ? Math.max(0, (piso - o.y) * e - 0.05) : 0;
      const x = ve ? lim((o.x - this.centro) * e, -0.6, 0.6) : s * 0.16 + corre * 0.6;
      r[`pie${k}`] = [x, Math.min(0.8, alto), alto > 0.1 ? 0.15 : 0];
    }
  }
}
