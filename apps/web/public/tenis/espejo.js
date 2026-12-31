// Playing from two places. The one who invites runs the match; the other keeps a copy of it. A shot
// is worked out the moment it is hit, so one short message is enough to draw the whole flight, and
// each person's timing is measured on their own screen: a slow connection does not spoil a stroke.
//
// Every message has up to 8 numbers and is repeated until something newer comes, so losing one loses
// nothing. Nine numbers are a body: see ../camara/cuerpo.js.
import { posicion, volar } from './fisica.js';
import { acercar, enMano, espera } from './partido.js';

const FASES = ['saque', 'vuelo', 'punto', 'fin'];
export const MOTIVOS = ['afuera', 'red', 'temprano', 'tarde', 'lejos', 'pasó'];
const TIRO = 1;
const MARCHA = 2;
const LUGAR = 3;
const GOLPE = 4;

/** Three numbers between -32 and 32 in one, to a thousandth. */
const juntar = (...v) =>
  v.reduce((s, n) => s * 65536 + Math.min(65535, Math.max(0, Math.round((n + 32) * 1000))), 0);
const separar = (n) =>
  [Math.floor(n / 65536 ** 2), Math.floor(n / 65536) % 65536, n % 65536].map((v) => v / 1000 - 32);

/** The last shot. Keep sending it until the next serve is ready. */
export function contarTiro(p) {
  const { p: d, v } = p.tray.tramos[0];
  return [
    TIRO,
    p.partida,
    p.tiros * 2 + (p.pego === 'yo' ? 0 : 1),
    Math.round((p.t - p.t0) * 1000),
    p.tray.efecto,
    juntar(d.x, d.y, d.z),
    juntar(v.x, v.y, v.z),
  ];
}
/** How the match is going; a match number of 0 means that there is none. */
export function contarMarcha(p, pausado) {
  if (!p) return [MARCHA, 0, 0, 0, 0, 0, 0];
  return [
    MARCHA,
    p.partida,
    FASES.indexOf(p.fase) * 4 + (p.saca === 'yo' ? 0 : 1) + (pausado ? 2 : 0),
    p.puntos.yo * 100 + p.puntos.rival,
    p.tiros,
    MOTIVOS.indexOf(p.ultimo?.motivo) + 1,
    p.mejorPeloteo,
  ];
}
/** Where somebody is. `mano`: 1 or -1 with a camera, 0 without. `listo`: they want to begin. */
export const contarLugar = ({ x, mano, listo }) => [LUGAR, x, mano, listo ? 1 : 0];
/** What the visitor can ask for, since the other one runs the match. */
export const ORDEN = { pausa: 1, seguir: 2, otra: 3 };
/** The visitor's last stroke and last order: four times how many there were, plus which one. */
export const contarGolpe = (g, orden) => [
  GOLPE,
  g.n,
  g.fuerza,
  g.efecto,
  g.lado,
  g.dif,
  g.x,
  orden,
];

/** Reads what the other one says about themselves; `golpe` and `orden` are told once. */
export class Oido {
  constructor({ golpe = () => {}, orden = () => {} } = {}) {
    this.a = { golpe, orden };
    this.borrar();
  }
  borrar() {
    this.lugar = { x: 0, mano: 0, listo: false };
    this.n = this.orden = null;
  }
  llega(d) {
    if (d[0] === LUGAR) this.lugar = { x: d[1], mano: d[2], listo: d[3] === 1 };
    if (d[0] !== GOLPE) return;
    const [, n, fuerza, efecto, lado, dif, x, orden] = d;
    if (this.n !== null && n !== this.n) this.a.golpe({ fuerza, efecto, lado, dif, x });
    if (this.orden !== null && orden !== this.orden) this.a.orden(orden % 4);
    this.n = n;
    this.orden = orden;
  }
}

/** The copy. Looks like a match to whoever draws it; `avisar` gets the same notices. */
export class Espejo {
  constructor(avisar) {
    this.avisar = avisar;
    this.nuevo(0);
  }
  nuevo(partida) {
    this.partida = partida;
    this.puntos = { yo: 0, rival: 0 };
    this.x = { yo: 0, rival: 0 };
    this.z = { yo: 0, rival: 0 };
    this.t = 0;
    this.tiros = 0;
    this.mejorPeloteo = 0;
    this.saca = 'yo';
    this.fase = 'saque';
    this.avisado = '';
    this.pausado = false;
    this.tray = null;
    this.olvidar();
    acercar(this, 1);
  }
  olvidar() {
    this.ideal = this.lugar = this.toca = this.pega = null;
  }
  get pelota() {
    if (this.tray) return posicion(this.tray, this.t - this.t0);
    return enMano(this.saca, this.x[this.saca], this.t);
  }

  llega(d) {
    if (d[0] === TIRO) this.llegaTiro(d);
    else if (d[0] === MARCHA) this.llegaMarcha(d);
  }
  llegaTiro([, partida, n, hace, efecto, p, v]) {
    if (partida !== this.partida || !partida || n >> 1 <= this.tiros) return;
    this.tiros = n >> 1;
    const quien = n % 2 ? 'rival' : 'yo';
    const [px, py, pz] = separar(p);
    const [vx, vy, vz] = separar(v);
    this.tray = volar({ x: px, y: py, z: pz }, { x: vx, y: vy, z: vz }, efecto);
    this.t0 = this.t - hace / 1000;
    this.i = 0;
    this.fase = 'vuelo';
    this.olvidar();
    const e = espera(quien, this.tray);
    if (e) {
      this.toca = e.quien;
      this.ideal = this.t0 + e.t;
      this.lugar = e.p;
    }
    this.avisar('pega', { quien, fuerza: 0.5, efecto, lado: 0 });
  }
  llegaMarcha([, partida, junto, puntos, tiros, motivo, mejor]) {
    const fase = FASES[junto >> 2];
    const van = { yo: Math.floor(puntos / 100), rival: puntos % 100 };
    if (partida !== this.partida) {
      this.nuevo(partida);
      // Perhaps it was already going: whoever comes back takes it up where it is.
      this.puntos = van;
      this.tiros = fase === 'vuelo' ? tiros - 1 : tiros;
      this.avisar('partida', { partida });
    }
    if (!partida) return;
    this.pausado = (junto & 2) > 0;
    this.mejorPeloteo = mejor;
    // Older than the last shot, or news of one that has not arrived yet and will in a moment.
    if (fase === 'vuelo' || tiros !== this.tiros) return;
    const clave = `${fase} ${puntos}`;
    if (clave === this.avisado) return;
    this.avisado = clave;
    const antes = this.puntos;
    this.puntos = van;
    this.saca = junto & 1 ? 'rival' : 'yo';
    this.fase = fase;
    this.olvidar();
    // The point may have been lost on the way: then it is told now.
    if (this.puntos.yo > antes.yo)
      this.avisar('punto', { quien: 'yo', motivo: MOTIVOS[motivo - 1] });
    if (this.puntos.rival > antes.rival) {
      this.avisar('punto', { quien: 'rival', motivo: MOTIVOS[motivo - 1] });
    }
    if (fase === 'saque') {
      this.tray = null;
      this.avisar('saque', { quien: this.saca });
    }
    if (fase === 'fin') {
      this.avisar('fin', { gano: this.puntos.yo > this.puntos.rival ? 'yo' : 'rival' });
    }
  }

  /** @param {number} dt seconds @param {{ yo?: number, rival?: number }} x where people stand */
  avanzar(dt, x = {}) {
    this.t += dt;
    Object.assign(this.x, x);
    acercar(this, dt);
    while (this.tray && this.tray.eventos[this.i]?.t <= this.t - this.t0) {
      this.avisar('pique', this.tray.eventos[this.i++]);
    }
  }
  /** How far from the right moment a stroke was, in seconds; 0 when serving. */
  medir(edad) {
    return this.toca === 'rival' ? this.t - edad - this.ideal : 0;
  }
}
