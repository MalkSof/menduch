// Playing from two computers. The one that invites runs the match; the other shows a copy of it.
// Shots are parabolas, so one short message per shot is enough to draw the whole flight here, and
// each person's timing is measured on their own screen: a slow connection does not spoil a stroke.
import { posicion, volar } from './fisica.js';
import { enMano, espera, manoDe, moverPaletas } from './partido.js';

const FASES = ['saque', 'vuelo', 'punto', 'fin'];
export const MOTIVOS = ['afuera', 'temprano', 'tarde', 'pasó'];
const TIRO = 1;
const MARCHA = 2;

/** The shot in the air, as nine numbers. */
export function contarTiro(p) {
  const { p: d, v } = p.tray.tramos[0];
  const quien = p.pego === 'yo' ? 0 : 1;
  const hace = Math.min(9999, Math.round((p.t - p.t0) * 1000));
  const efecto = Math.round((p.tray.efecto + 1) * 25);
  return [
    TIRO,
    p.tiros * 4 + quien + (p.esSaque ? 2 : 0),
    efecto * 10000 + hace,
    d.x,
    d.y,
    d.z,
    v.x,
    v.y,
    v.z,
  ];
}
/** How the match is going. `sin`: it is not being played, `pausado`: stopped. */
export function contarMarcha(p, pausado, ultimo) {
  if (!p) return [MARCHA, 0, 0, 0, 0, 0, 0, 0, 0];
  const fase = FASES.indexOf(p.fase) * 2 + (p.saca === 'yo' ? 0 : 1);
  const motivo = MOTIVOS.indexOf(ultimo?.motivo) + 1;
  return [
    MARCHA,
    p.partida,
    fase,
    p.puntos.yo,
    p.puntos.rival,
    p.tiros,
    pausado ? 1 : 0,
    motivo,
    p.mejorPeloteo,
  ];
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
    this.t = 0;
    this.tiro = 0;
    this.saca = 'yo';
    this.fase = 'saque';
    this.avisado = '';
    this.pausado = false;
    this.soltar();
  }
  soltar() {
    this.tray = null;
    this.olvidar();
  }
  olvidar() {
    this.ideal = this.xIdeal = this.lugar = this.toca = null;
  }
  get pelota() {
    return this.tray ? posicion(this.tray, this.t - this.t0) : enMano(manoDe(this.saca), this.t);
  }

  llega(d) {
    if (d[0] === TIRO) this.llegaTiro(d);
    else if (d[0] === MARCHA) this.llegaMarcha(d);
  }
  llegaTiro([, n, junto, px, py, pz, vx, vy, vz]) {
    if (!this.partida || n <= this.tiro) return;
    this.tiro = n;
    const quien = n % 2 ? 'rival' : 'yo';
    const esSaque = (n & 2) > 0;
    this.tray = volar(
      { x: px, y: py, z: pz },
      { x: vx, y: vy, z: vz },
      Math.floor(junto / 10000) / 25 - 1,
    );
    this.t0 = this.t - (junto % 10000) / 1000;
    this.i = 0;
    this.fase = 'vuelo';
    this.olvidar();
    const e = espera(quien, this.tray, esSaque);
    if (e) {
      this.toca = e.quien;
      this.ideal = this.t0 + e.t;
      this.xIdeal = e.p.x;
      this.lugar = e.p;
    }
    this.avisar('pega', { quien, fuerza: 0.5, efecto: this.tray.efecto, lado: 0 });
  }
  llegaMarcha([, partida, fase, yo, rival, tiros, pausado, motivo, mejor]) {
    if (partida !== this.partida) {
      this.nuevo(partida);
      // Coming back to a match half way: what was played while away is not news.
      this.puntos = { yo, rival };
      if (tiros && FASES[fase >> 1] !== 'vuelo') this.tiro = tiros * 4 + 3;
      this.avisar('partida', { partida });
    }
    if (!partida) return;
    this.pausado = pausado === 1;
    this.mejorPeloteo = mejor;
    const f = FASES[fase >> 1];
    // News of a shot that has not arrived yet: it will be along in a moment.
    if (f === 'vuelo' || tiros > this.tiro >> 2) return;
    const saca = fase & 1 ? 'rival' : 'yo';
    const clave = `${f} ${yo} ${rival}`;
    if (clave === this.avisado) return;
    this.avisado = clave;
    const gano = yo > this.puntos.yo ? 'yo' : rival > this.puntos.rival ? 'rival' : null;
    this.puntos = { yo, rival };
    this.saca = saca;
    this.fase = f;
    if (gano) this.avisar('punto', { quien: gano, motivo: MOTIVOS[motivo - 1] });
    if (f === 'saque') {
      this.soltar();
      this.avisar('saque', { quien: saca });
    } else this.olvidar();
    if (f === 'fin') this.avisar('fin', { gano: yo > rival });
  }

  avanzar(dt) {
    this.t += dt;
    moverPaletas(this, dt, ['yo', 'rival']);
    while (this.tray && this.tray.eventos[this.i]?.t <= this.t - this.t0) {
      this.avisar('pique', this.tray.eventos[this.i++]);
    }
  }
  /** How far from the ideal moment a stroke was, in seconds; 0 when serving. */
  medir(edad) {
    return this.toca === 'rival' ? this.t - edad - this.ideal : 0;
  }
}
