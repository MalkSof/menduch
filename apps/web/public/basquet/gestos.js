// From the points of a body to a ball: where the hands hold it and when they throw it. Everything is
// measured in shoulder widths from the shoulders, so it does not matter how far the camera is.
const HOMBROS = ['hombroI', 'hombroD'];
const MANOS = ['manoI', 'manoD'];
const SE_VE = 0.4;

const ARRIBA = 1; // hands over the eyes: the ball is gone
const ABAJO = 0.35; // hands at the chest: there is a ball to throw
const SUBIDA = 1.3; // seconds from one to the other; slower than this is not a throw
const RAPIDO = 0.3;

export class Gestos {
  /** @param {(tiro: { fuerza: number, x: number }) => void} tirar */
  constructor(tirar) {
    this.tirar = tirar;
    this.olvidar();
  }
  olvidar() {
    this.mano = { x: 0, y: 0 };
    this.brazos = [null, null]; // each hand from the middle of the shoulders, left of the screen first
    this.hay = false; // shoulders and at least one hand in the picture
    this.visto = -Infinity;
    this.ancho = 0;
    this.centro = null;
    this.t = null;
    this.abajo = null; // last moment the hands were at the chest
    this.sube = 0;
  }

  /**
   * A body from ../camara/: `t` in milliseconds, `p` its named points, or null with nobody there.
   * Already mirrored: the player's right hand is on the right.
   */
  muestra({ t: ms, p }) {
    const t = ms / 1000;
    const dt = this.t === null ? 0 : Math.max(0.001, t - this.t);
    this.t = t;
    const ve = (i) => (p?.[i]?.v ?? 0) >= SE_VE;
    if (!ve(HOMBROS[0]) || !ve(HOMBROS[1])) {
      this.hay = false;
      return;
    }
    const [a, b] = HOMBROS.map((i) => p[i]);
    const medio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const ancho = Math.max(0.02, Math.hypot(a.x - b.x, a.y - b.y));
    // Turning sideways narrows the shoulders on the picture, but nobody shrinks: it falls slowly.
    this.ancho += (ancho - this.ancho) * (this.ancho === 0 ? 1 : ancho > this.ancho ? 0.35 : 0.03);
    // Leaning or stepping aside with the ball protects it too, so the middle follows with delay.
    this.centro ??= medio.x;
    this.centro += (medio.x - this.centro) * Math.min(1, dt / 1.2);

    this.brazos = MANOS.map((i, n) =>
      ve(i)
        ? { x: (p[i].x - medio.x) / this.ancho, y: (medio.y - p[i].y) / this.ancho }
        : this.brazos[n],
    );
    const manos = MANOS.filter(ve)
      .map((i) => p[i])
      .map((m) => ({
        x: (m.x - this.centro) / this.ancho,
        y: (medio.y - m.y) / this.ancho,
        recto: (m.x - medio.x) / this.ancho,
      }));
    if (manos.length === 0) {
      this.hay = ve('nariz') && t - this.visto < 0.6;
      // Raised hands often leave through the top of the picture: that was the throw.
      if (this.mano.y > 0.55 && this.sube > 1 && t - this.visto < 0.3) this.soltar(t, 0);
      return;
    }
    this.hay = true;
    this.visto = t;
    const m = this.juntar(manos);
    const k = 1 - Math.exp(-dt / 0.045);
    const y = this.mano.y + (m.y - this.mano.y) * k;
    this.sube = dt ? (y - this.mano.y) / dt : 0;
    this.mano = { x: this.mano.x + (m.x - this.mano.x) * k, y };
    if (m.y < ABAJO) this.abajo = t;
    else if (m.y > ARRIBA) this.soltar(t, m.recto);
  }

  /** The arms stayed up: they have to come down before they can go up again. */
  get colgado() {
    return this.hay && this.abajo === null && this.mano.y > 0.7;
  }
  /** Two hands hold a ball between them; when they are far apart, the higher one has it. */
  juntar(manos) {
    if (manos.length === 1) return manos[0];
    const [a, b] = manos;
    const medio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, recto: (a.recto + b.recto) / 2 };
    if (Math.hypot(a.x - b.x, a.y - b.y) < 1.5) return medio;
    // Arms hanging: nobody is holding anything to a side.
    if (Math.max(a.y, b.y) < -1.1) return medio;
    return a.y > b.y ? a : b;
  }

  soltar(t, x) {
    if (this.abajo === null) return;
    const tardo = t - this.abajo;
    this.abajo = null;
    if (tardo > SUBIDA) return;
    this.tirar({ fuerza: Math.min(1, RAPIDO / Math.max(0.01, tardo)), x });
  }
}
