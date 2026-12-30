// Turns the phone's gyroscope into strokes. No DOM here, so it can be tested with recorded swings.
//
// The phone is held by its bottom edge, like a paddle by the handle, so the "head" is its top edge.
// The speed of that edge is ω × y: it needs no integration, does not drift, and does not care which
// way the screen faces. Gravity then tells apart the two things that matter to the shot:
//   efecto  how much the head moves up (+1, topspin) or down (-1, backspin)
//   lado    which way it sweeps seen from above: +1 right to left, -1 left to right

export const UMBRAL = 6.5; // rad/s: walking or getting ready stays below, a gentle stroke goes over
const CAIDA = 0.82; // the peak is behind us once the speed falls to this share of it
const DURACION_MAX = 140; // ms: a long stroke is reported before it ends, the ball cannot wait
const RECORRIDO_MIN = 0.3; // rad: a knock on the phone is fast but goes nowhere
const DESCANSO = 120; // ms between a stroke and the next one

export class DetectorDeGolpes {
  /** @param {(g: { t: number, pico: number, efecto: number, lado: number }) => void} alGolpe */
  constructor(alGolpe) {
    this.alGolpe = alGolpe;
    this.actual = null; // the stroke under way
    this.ultimo = null; // the last one reported, until the phone slows down or turns back
    this.t = null;
  }

  /**
   * One sample. `giro` in rad/s around the phone's axes; `arriba` is the "up" direction in those
   * same axes (all zeros when the phone cannot tell).
   */
  muestra(t, giro, arriba) {
    const dt = this.t === null ? 0 : Math.min(50, Math.max(0, t - this.t)) / 1000;
    this.t = t;
    const vx = -giro.z;
    const vz = giro.x;
    const rapidez = Math.hypot(vx, vz);

    if (this.ultimo) {
      const vuelve = vx * this.ultimo.vx + vz * this.ultimo.vz < 0;
      if (t - this.ultimo.t < DESCANSO || !(rapidez < UMBRAL * 0.6 || vuelve)) return;
      this.ultimo = null;
    }
    if (!this.actual) {
      if (rapidez < UMBRAL) return;
      this.actual = { inicio: t, recorrido: 0, sube: 0, barre: 0, pico: 0, t, vx, vz };
    }
    const g = this.actual;
    g.recorrido += rapidez * dt;
    if (rapidez > g.pico) Object.assign(g, { pico: rapidez, t, vx, vz });
    // Weighted by speed, so the fast part of the stroke decides.
    g.sube += (vx * arriba.x + vz * arriba.z) * rapidez;
    g.barre += (giro.x * arriba.x + giro.y * arriba.y + giro.z * arriba.z) * rapidez;
    g.peso = (g.peso ?? 0) + rapidez * rapidez;

    if (rapidez < UMBRAL * 0.5 && g.recorrido < RECORRIDO_MIN) {
      this.actual = null; // a knock
      return;
    }
    if (g.recorrido < RECORRIDO_MIN) return;
    if (rapidez > g.pico * CAIDA && t - g.inicio < DURACION_MAX) return;
    this.actual = null;
    this.ultimo = { t, vx: g.vx, vz: g.vz };
    this.alGolpe({
      t: g.t,
      pico: g.pico,
      efecto: limitar(g.sube / g.peso),
      lado: limitar(g.barre / g.peso),
    });
  }
}

const limitar = (v) => Math.min(1, Math.max(-1, v));

/** "Up" in the phone's axes, from the angles of a deviceorientation event (degrees, Z-X'-Y''). */
export function arribaDesdeAngulos(beta, gamma) {
  const b = (beta * Math.PI) / 180;
  const c = (gamma * Math.PI) / 180;
  return { x: -Math.cos(b) * Math.sin(c), y: Math.sin(b), z: Math.cos(b) * Math.cos(c) };
}

/** From the peak speed to a strength between 0 and 1. */
export const fuerzaDe = (pico) => Math.min(1, Math.max(0, (pico - UMBRAL) / (20 - UMBRAL)));
