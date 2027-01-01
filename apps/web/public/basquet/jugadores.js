// The defenders: the ping pong's people, dressed for the playground and with other things to do with
// their hands.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { vestir } from '../comun/gente.js';
import { Persona } from '../ping-pong/persona.js';
import { MANOTAZO } from './partido.js';

/** A sleeveless shirt with a number on the chest. */
const camiseta = (fondo, vivo, numero) => (x, w, h) => {
  x.fillStyle = fondo;
  x.fillRect(0, 0, w, h);
  x.fillStyle = vivo;
  x.fillRect(w * 0.2, 0, 26, h);
  x.fillRect(w * 0.8 - 26, 0, 26, h);
  x.font = '190px "Alfa Slab One", Georgia, serif';
  x.fillText(numero, w / 2, h * 0.5);
};
/** Jugador 1 and Jugador 2: also in estilo.css. */
export const COLORES = ['#ff9a3d', '#62c6ff'];
export const JUGADORES = [
  {
    // El Flaco
    modelo: 'alto',
    talla: 1.04,
    ancho: 0.86,
    piel: '#d9a17c',
    pelo: '#3a2416',
    peinado: 'jopo',
    pantalon: '#f3efe2',
    medias: '#ffffff',
    zapas: '#1f7a6d',
    manga: '#1f7a6d',
    remera: camiseta('#1f7a6d', '#f3efe2', '7'),
  },
  {
    // La Colo
    modelo: 'colo',
    talla: 0.97,
    ancho: 0.96,
    piel: '#efc3a4',
    pelo: '#b5471f',
    peinado: 'rodete',
    aros: true,
    labios: '#b3344a',
    pantalon: '#2b2350',
    medias: '#f2b92f',
    zapas: '#f3efe2',
    manga: '#5b3fa3',
    remera: camiseta('#5b3fa3', '#f2b92f', '23'),
  },
  {
    // El Ropero
    modelo: 'ropero',
    talla: 1.1,
    ancho: 1.24,
    panza: 1.2,
    piel: '#8d5a3b',
    pelo: '#17100c',
    peinado: 'pelado',
    bigote: true,
    vincha: '#f3efe2',
    pantalon: '#1d1f2a',
    medias: '#1d1f2a',
    zapas: '#c8322b',
    manga: '#c8322b',
    remera: camiseta('#c8322b', '#f3efe2', '00'),
  },
  // Two friends on one screen: Jugador 1 and Jugador 2, with the colours of their boxes.
  {
    modelo: 'naranja',
    talla: 1,
    ancho: 1,
    piel: '#d9a17c',
    pelo: '#3a2416',
    peinado: 'rulos',
    pantalon: '#1d2233',
    medias: '#ffffff',
    zapas: '#f3efe2',
    manga: COLORES[0],
    remera: camiseta(COLORES[0], '#1d2233', '1'),
  },
  {
    modelo: 'celeste',
    talla: 1,
    ancho: 1,
    piel: '#d9a17c',
    pelo: '#17100c',
    peinado: 'jopo',
    pantalon: '#1d2233',
    medias: '#ffffff',
    zapas: '#f3efe2',
    manga: COLORES[1],
    remera: camiseta(COLORES[1], '#1d2233', '2'),
  },
];
/** The first of the two friends in JUGADORES. */
export const AMIGOS = 3;

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const CADERA = 0.86;

export class Jugador extends Persona {
  constructor(p) {
    super(p);
    this.suya.visible = false; // no paddle here
    this.salto = 0;
    this.lado = 0;
  }

  vestirse() {
    return vestir(this, this.p.modelo, ['abierta', 'abierta']);
  }
  /** What the face says while they mark, jump, fall behind or steal the ball. */
  gestos(dt, fase, salta) {
    let a = { boca: 0.15, enojo: 0.2, pena: 0, ojos: 0.9 };
    if (fase === 'aviso') a = { boca: 0.3, enojo: 0.65, pena: 0, ojos: 0.85 };
    else if (fase === 'manotazo' || salta) a = { boca: 0.6, enojo: 0.8, pena: 0, ojos: 1 };
    else if (fase === 'abierto') a = { boca: 0.5, enojo: 0, pena: 0.9, ojos: 1 };
    else if (fase === 'robada') a = { boca: 0.9, enojo: 0, pena: 0.1, ojos: 0.8 };
    else if (fase === 'menu') a = { boca: 0.2, enojo: 0, pena: 0, ojos: 0.9 };
    this.buena?.seguir(dt, a);
  }

  /** `p`: the match, or null in the menu. `bola`: the ball in their space, or null. */
  defender(dt, t, p, bola) {
    const e = this.p.talla;
    const k = (n) => Math.min(1, dt * n);
    const fase = p?.fase ?? 'menu';
    const lado = p?.lado ?? 1;
    const respira = Math.sin(t * 3.1);
    const salta = p?.dos
      ? p.saltando
      : p?.tiro && !p.tiro.libre && fase === 'vuelo' && p.t - p.desde < 0.55;

    let x = Math.sin(t * 1.7) * 0.13;
    let baja = 0.13 + respira * 0.008;
    let inclina = 0;
    let adelante = 0.24;
    let gira = 0;
    // One hand for each side: [-1, 1].
    let manos = [V(-0.46, 1.12, 0.24), V(0.46, 1.12, 0.24)];
    const suya = lado < 0 ? 0 : 1;
    if (p?.dos) {
      // A friend: the arms do what theirs do.
      x = 0;
      baja = 0.04;
      adelante = 0.06;
      if (salta) {
        baja = adelante = 0.02;
        manos = [V(-0.14, 2.06, 0.2), V(0.14, 2.06, 0.2)];
      } else if (p.cuerpo) {
        manos = p.cuerpo.map((b, i) => (b ? V(b.x * 0.42, 1.42 + b.y * 0.42, 0.26) : manos[i]));
      }
    } else if (fase === 'aviso') {
      // The hand that is coming goes up and out: this is what the player has to read.
      x = lado * 0.16;
      inclina = -lado * 0.12;
      gira = lado * 0.35;
      manos[suya] = V(lado * 0.62, 1.42 + Math.sin(t * 22) * 0.02, 0.1);
      manos[1 - suya] = V(-lado * 0.3, 0.98, 0.3);
    } else if (fase === 'manotazo') {
      const u = Math.min(1, (p.t - p.desde) / MANOTAZO);
      x = lado * 0.12;
      gira = -lado * 0.7 * u;
      adelante = 0.42;
      manos[suya] = V(
        lado * (0.6 - 0.75 * u),
        1.35 - 0.12 * u,
        0.2 + 0.45 * Math.sin(u * Math.PI * 0.6),
      );
    } else if (fase === 'abierto') {
      // Beaten: they went past and stand aside, leaving the hoop in sight.
      x = -lado * 0.85;
      inclina = lado * 0.3;
      gira = -lado * 0.6;
      baja = 0.24;
      manos = [V(-0.4, 0.75, 0.3), V(0.4, 0.75, 0.3)];
    } else if (fase === 'robada') {
      manos = [V(-0.16, 1.02, 0.34), V(0.16, 1.02, 0.34)];
      x = -lado * 0.45;
    } else if (salta) {
      x = 0;
      baja = 0.02;
      adelante = 0.02;
      manos = [V(-0.17, 2.3, 0.2), V(0.17, 2.3, 0.2)];
    } else if (fase === 'menu') {
      manos = [V(-0.34, 0.86, 0.12), V(0.34, 0.86, 0.12)];
      baja = 0.05;
      adelante = 0.05;
    } else if (p?.tiro) {
      // Watching where it goes.
      manos = [V(-0.36, 0.9, 0.15), V(0.36, 0.9, 0.15)];
      x = p.tiro.libre ? -lado * 0.85 : 0;
      baja = 0.06;
    }

    const antes = this.x;
    this.x += (x / e - this.x) * k(fase === 'abierto' ? 7 : 9);
    this.vx += ((dt > 0 ? (this.x - antes) / dt : 0) - this.vx) * k(8);
    this.torsion += (gira - this.torsion) * k(16);
    this.lado += (inclina - this.lado) * k(12);
    this.salto += ((salta ? 0.3 : 0) - this.salto) * k(salta ? 13 : 7);
    this.g.position.y = this.salto;

    const cadera = V(this.x, CADERA - baja, 0);
    this.torso.position.copy(cadera);
    this.torso.rotation.set(adelante, this.torsion, this.lado, 'YXZ');
    this.torso.updateMatrix();
    this.caminar(dt, cadera, Math.min(1.6, Math.max(-1.6, this.vx)));
    this.mirar(dt, t, { bola }, e);
    this.brazos.forEach((b, i) => {
      const m = manos[i];
      b.mano.lerp(V(this.x + m.x, m.y, m.z), k(fase === 'manotazo' ? 34 : 16));
      this.estirar(b, V(i ? 0.8 : -0.8, -0.7, -0.4));
    });
    this.gestos(dt, fase, salta);
  }
}
