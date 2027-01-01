// Turns an arm into a sword, with the bodies of the camera: the forearm is the blade, so an arm held
// up guards the sides and one held flat guards the head. Fast sweeps are cuts, from above or from a
// side. Either arm will do. No DOM and no clock of its own, so it can be tested.
//
// Everything is measured in arms (shoulder to elbow) from the middle of the shoulders, so how far or
// how tall the player is does not matter, and walking is not a cut. There are no thrusts here: an
// arm that comes straight at the camera hardly moves in the picture.
import { ARRIBA, COSTADO } from './espada.js';

const PERDIDO = 400; // ms without seeing anybody before starting over
const VENTANA = 320; // ms: a cut is made in less
const RAPIDO = 5.5; // arms per second, on average, to be a cut
const BAJA = 1; // how far a cut from above goes, at least
const CRUZA = 1.15; // and one from the side
const SESGADO = 1.6; // and one that is neither: shorter than this it may be the guard changing
const DESCANSO = 420; // ms between two cuts
const VUELTA = 850; // ms in which a sweep the other way is the arm coming back
const COLGADO = -1.2; // a hand this low is at rest
const CAMBIO = 350; // ms with the sword arm down before the other one takes over
const MANOS = ['D', 'I'];

const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const largo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const ABAJO = { x: 0.15, y: 0.5, z: -0.85 };

export class Brazo {
  /** @param {(g: { tipo: number, fuerza: number, t: number }) => void} golpe */
  constructor(golpe) {
    this.golpe = golpe;
    this.reiniciar();
  }
  reiniciar() {
    this.t = null;
    this.brazo = this.ante = 0;
    this.visible = false;
    this.mano = 'D';
    this.centro = null;
    this.alzada = -1e9; // when the sword arm was last off its rest
    this.hoja = ABAJO; // where the blade points, in the axes of espada.js
    this.pasos = { D: [], I: [] };
    this.ultimo = { t: -1e9, signo: 0, v: 0 };
    this.festeja = false;
  }

  ver({ t, p }) {
    if (this.t !== null && t <= this.t) return;
    const falta = !p || p.hombroI.v < 0.5 || p.hombroD.v < 0.5;
    if (this.t !== null && t - this.t > PERDIDO) this.reiniciar();
    if (falta) {
      this.visible = false;
      return;
    }
    const dt = this.t === null ? 0 : (t - this.t) / 1000;
    this.t = t;
    this.visible = true;
    const olvida = 0.9 ** dt;
    // The longest ones lately: an arm that points at the camera looks short.
    this.brazo = Math.max(
      this.brazo * olvida,
      largo(p.hombroI, p.hombroD) * 0.6,
      ...MANOS.map((k) => largo(p[`hombro${k}`], p[`codo${k}`])),
    );
    this.ante = Math.max(
      this.ante * olvida,
      this.brazo * 0.75,
      ...MANOS.map((k) => Math.min(this.brazo * 1.15, largo(p[`codo${k}`], p[`mano${k}`]))),
    );
    const c = (this.centro = {
      x: (p.hombroI.x + p.hombroD.x) / 2,
      y: (p.hombroI.y + p.hombroD.y) / 2,
    });
    for (const k of MANOS) {
      const m = p[`mano${k}`];
      const e = p[`codo${k}`];
      const pasos = this.pasos[k];
      if (m.v < 0.25) {
        pasos.length = 0;
        continue;
      }
      const de = (q) => [(q.x - c.x) / this.brazo, (c.y - q.y) / this.brazo];
      const [x, y] = de(m);
      pasos.push({ t, x, y, codo: de(e)[1], ve: this.apunta(e, m) });
      while (t - pasos[0].t > VENTANA) pasos.shift();
    }
    this.festeja = p.manoI.y < p.nariz.y && p.manoD.y < p.nariz.y;
    this.elegir(t);
    this.girar(dt);
    this.buscar(t);
  }

  /** Where a forearm points. What it is missing in length, it has towards the camera. */
  apunta(codo, mano) {
    const x = (mano.x - codo.x) / this.ante;
    const z = (codo.y - mano.y) / this.ante;
    // That depth is a guess, so it counts for half.
    const y = Math.sqrt(Math.max(0.01, 1 - x * x - z * z)) / 2;
    const n = Math.hypot(x, y, z);
    return { x: x / n, y: y / n, z: z / n };
  }

  /** The sword is in the arm that is up. It changes hands only when that one has been let down. */
  elegir(t) {
    const otra = this.mano === 'D' ? 'I' : 'D';
    const alta = (k) => (this.pasos[k].at(-1)?.y ?? -9) > COLGADO;
    if (alta(this.mano)) this.alzada = t;
    else if (alta(otra) && t - this.alzada > CAMBIO) {
      this.mano = otra;
      this.alzada = t;
    }
  }

  girar(dt) {
    const a = this.pasos[this.mano].at(-1);
    if (!a) return; // out of the picture for a moment: it stays where it was
    const h = a.y > COLGADO || a.ve.z > 0 ? a.ve : ABAJO;
    // Steady when still, quick when it moves.
    const lejos = Math.hypot(h.x - this.hoja.x, h.y - this.hoja.y, h.z - this.hoja.z);
    const k = dt ? 1 - Math.exp(-dt * (8 + 40 * lejos)) : 1;
    const v = {};
    for (const e of ['x', 'y', 'z']) v[e] = this.hoja[e] + (h[e] - this.hoja[e]) * k;
    const n = Math.hypot(v.x, v.y, v.z) || 1;
    this.hoja = { x: v.x / n, y: v.y / n, z: v.z / n };
  }

  buscar(t) {
    const pasos = this.pasos[this.mano];
    if (pasos.length < 2 || t - this.ultimo.t < DESCANSO) return;
    const b = pasos.at(-1);
    let mejor = null;
    for (const a of pasos) {
      if (a === b || a.y < COLGADO) continue;
      const g = this.corte(a, b);
      if (g && (!mejor || g.v > mejor.v)) mejor = g;
    }
    if (!mejor) return;
    const { tipo, signo, v } = mejor;
    const vuelve = signo && signo === -this.ultimo.signo && t - this.ultimo.t < VUELTA;
    if (vuelve && v < this.ultimo.v * 1.15) return;
    this.ultimo = { t, signo, v };
    pasos.splice(0, pasos.length - 1);
    this.golpe({ tipo, fuerza: lim((v - RAPIDO) / 9, 0.1, 1), t });
  }

  /** The cut that goes from one moment to another, if it is one. */
  corte(a, b) {
    const x = b.x - a.x;
    const baja = a.y - b.y;
    const va = Math.hypot(x, baja);
    const v = va / ((b.t - a.t) / 1000);
    if (v < RAPIDO || baja < -0.6 * Math.abs(x)) return null; // slow, or going up
    const codo = b.codo - a.codo;
    const arriba = { tipo: ARRIBA, signo: 0, v };
    const costado = { tipo: COSTADO, signo: Math.sign(x), v };
    if (baja > BAJA && Math.abs(x) < 0.7 * baja) return a.y > -0.3 ? arriba : null;
    if (Math.abs(x) < 0.6) return null;
    // Crossing the arm over the head, or standing it up again, also takes the hand to a side.
    if (codo > 0.35 || (codo < -0.35 && b.ve.z > 0.75)) return null;
    if (Math.abs(x) > CRUZA && baja < 0.6 * Math.abs(x)) return costado;
    if (va < SESGADO) return null;
    return baja > Math.abs(x) && a.y > -0.3 ? arriba : costado;
  }
}
