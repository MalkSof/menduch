// Turns the phone into a sword: where the blade points, and when it cuts or thrusts. No DOM here, so
// it can be tested with made-up movements.
//
// The phone is held by its bottom edge like a hilt, so the blade is its long side, tip at the top edge.
// Directions come out in the player's own axes: x to their right, y straight ahead, z up.
import { DetectorDeGolpes } from '../ping-pong/golpe.js';

const RAD = Math.PI / 180;
/** Kinds of attack. An upright blade stops sides and thrusts; a flat one stops what comes from above. */
export const ARRIBA = 1;
export const COSTADO = 2;
export const PUNTA = 3;

/** The attitude of a deviceorientation event (degrees, Z-X'-Y'') as a quaternion. */
export function cuaternion(alpha, beta, gamma) {
  const [a, b, c] = [alpha, beta, gamma].map((v) => (v * RAD) / 2);
  const [sz, sx, sy] = [a, b, c].map(Math.sin);
  const [cz, cx, cy] = [a, b, c].map(Math.cos);
  return {
    x: sx * cy * cz - cx * sy * sz,
    y: cx * sy * cz + sx * cy * sz,
    z: cx * cy * sz + sx * sy * cz,
    w: cx * cy * cz - sx * sy * sz,
  };
}
export function rotar(q, v) {
  const x = 2 * (q.y * v.z - q.z * v.y);
  const y = 2 * (q.z * v.x - q.x * v.z);
  const z = 2 * (q.x * v.y - q.y * v.x);
  return {
    x: v.x + q.w * x + q.y * z - q.z * y,
    y: v.y + q.w * y + q.z * x - q.x * z,
    z: v.z + q.w * z + q.x * y - q.y * x,
  };
}
/** Where the tip points. */
export const hoja = (q) => rotar(q, { x: 0, y: 1, z: 0 });
/** "Up" in the phone's own axes. */
export const cieloDe = (q) => rotar({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { x: 0, y: 0, z: 1 });

/** Turned about the vertical by `a` radians. */
function virar(q, a) {
  const s = Math.sin(a / 2);
  const c = Math.cos(a / 2);
  return {
    x: c * q.x - s * q.y,
    y: c * q.y + s * q.x,
    z: c * q.z + s * q.w,
    w: c * q.w - s * q.z,
  };
}

/** The phone knows up from down, but not where the screen is: the player shows it once. */
export class Rumbo {
  constructor() {
    this.a = null;
  }
  /** This is straight ahead. */
  centrar(q) {
    let d = hoja(q);
    // Upright, the tip says nothing: the back of the phone looks ahead then.
    if (Math.abs(d.z) > 0.94) d = rotar(q, { x: 0, y: 0, z: -1 });
    this.a = Math.atan2(d.x, d.y);
  }
  aplicar(q, dt = 0) {
    if (this.a === null) this.centrar(q);
    const r = virar(q, this.a);
    // Gyroscopes drift. A blade that rests nearly ahead is taken, little by little, as ahead.
    const d = hoja(r);
    const desvio = Math.atan2(d.x, d.y);
    if (Math.abs(d.z) < 0.8 && Math.abs(desvio) < 0.6) this.a += desvio * Math.min(1, dt / 6);
    return r;
  }
}

const CORTE = 7.5; // rad/s
const FLOJO = 11; // a side cut slower than this may be just the arm going back
const ESPERA = 170; // ms to find out
const EMPUJE = 0.7; // m/s gained along the blade to be a thrust

export class Espada {
  /** @param {(g: { t: number, pico: number, clase: number }) => void} alAtacar */
  constructor(alAtacar) {
    this.alAtacar = alAtacar;
    this.q = null;
    this.duda = null;
    this.dio = -1e4; // when the last attack was
    this.tiron = -1e4; // when it was last pulled back
    this.alta = -1e4; // when it last was upright
    this.v = 0;
    this.t = null;
    this.giros = new DetectorDeGolpes((g) => this.corte(g));
  }

  /** `giro` in rad/s and `acel` in m/s², without gravity (or null), both around the phone's axes. */
  muestra(t, giro, acel, q) {
    const dt = this.t === null ? 0 : Math.min(0.05, Math.max(0, (t - this.t) / 1000));
    this.t = t;
    this.q = q;
    if (q && hoja(q).z > 0.85) this.alta = t;
    this.giros.muestra(t, giro, q ? cieloDe(q) : { x: 0, y: 0, z: 0 });
    if (this.duda && t - this.duda.t > ESPERA) this.atacar(this.duda);
    if (acel) this.empujar(t, dt, acel.y, Math.hypot(giro.x, giro.z));
  }

  corte({ t, pico, efecto, lado }) {
    if (pico < CORTE || t - this.dio < 260) return;
    if (this.q && Math.abs(lado) > Math.abs(efecto)) {
      const g = { t, pico, clase: COSTADO, lado };
      // Laying an upright blade down to cover also turns, without the strength of a cut.
      if (pico < FLOJO && t - this.alta < 260) return;
      // Taking the arm back is a sideways movement too, a softer one right before the real one.
      if (pico < FLOJO && !(this.duda && this.duda.lado * lado < 0)) this.duda ??= g;
      else this.atacar(g);
      return;
    }
    if (efecto > 0.25) return; // raising the sword
    if (this.q) {
      // Laying the blade down to cover the head leaves the tip to a side; a cut leaves it ahead.
      const d = hoja(this.q);
      if (Math.abs(d.x) > 0.3 && Math.abs(d.x) > 1.2 * Math.abs(d.y)) return;
    }
    this.atacar({ t, pico, clase: ARRIBA });
  }

  empujar(t, dt, a, gira) {
    if (a < -5) this.tiron = t;
    if (a < 4 || gira > 4) {
      this.v = 0;
      return;
    }
    this.v += a * dt;
    if (this.v < EMPUJE || t - this.dio < 450 || t - this.tiron < 350) return;
    if (this.q && hoja(this.q).z > 0.8) return;
    this.v = 0;
    this.atacar({ t, pico: 14, clase: PUNTA });
  }

  atacar({ t, pico, clase }) {
    this.duda = null;
    this.dio = t;
    this.alAtacar({ t, pico, clase });
  }
}
