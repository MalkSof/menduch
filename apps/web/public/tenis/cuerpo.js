// From the points of a body seen by the camera to the game: where you stand, where your hands are,
// when you swing and when you raise a hand. Knows nothing about cameras, so it can be tested.
//
// Bodies come from ../camara/camara.js: { t, p, ancho }, already mirrored (x grows towards the
// player's right), in image heights. Everything here is measured in shoulder widths, so it does not matter how far you are.

const MANOS = { izq: 'manoI', der: 'manoD' };
const UMBRAL = 6; // shoulder widths per second that make a swing
const TOPE = 21;
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const se = (p) => !!p && p.v > 0.4;

export class Cuerpo {
  /**
   * @param {(g: { t: number, fuerza: number, efecto: number, lado: number }) => void} golpe
   * @param {{ umbral?: number, tope?: number }} [o] the speeds of the softest and the hardest swing
   */
  constructor(golpe = () => {}, { umbral = UMBRAL, tope = TOPE } = {}) {
    this.golpe = golpe;
    this.umbral = umbral;
    this.tope = tope;
    this.mano = 'der';
    this.borrar();
  }
  borrar() {
    this.escala = 0;
    this.centro = null;
    this.lateral = 0;
    this.manos = { izq: null, der: null };
    this.levantada = null; // which hand is up
    this.desde = 0; // since when
    this.visto = -Infinity;
    this.pasos = [];
    this.swing = null;
  }

  /** Here is the middle of the court. */
  centrar() {
    this.centro = this.medio;
    this.lateral = 0;
  }

  /** @param {{ t: number, p: any }} c @returns {boolean} whether the player is in sight */
  muestra({ t, p: puntos }) {
    const a = puntos?.hombroI;
    const b = puntos?.hombroD;
    if (!se(a) || !se(b)) {
      if (t - this.visto > 400) this.pasos.length = 0;
      return false;
    }
    this.visto = t;
    const ancho = Math.hypot(a.x - b.x, a.y - b.y);
    // Turning sideways to swing narrows the shoulders: grow quickly, shrink slowly.
    if (!this.escala) this.escala = ancho;
    else this.escala += (ancho - this.escala) * (ancho > this.escala ? 0.15 : 0.012);
    this.escala = Math.max(0.03, this.escala);
    this.medio = (a.x + b.x) / 2;
    const alto = (a.y + b.y) / 2;
    this.centro ??= this.medio;
    this.lateral += ((this.medio - this.centro) / this.escala - this.lateral) * 0.55;

    for (const [cual, n] of Object.entries(MANOS)) {
      const p = puntos[n];
      this.manos[cual] = se(p)
        ? { x: (p.x - this.medio) / this.escala, y: (alto - p.y) / this.escala }
        : null;
    }
    const arriba = Object.keys(MANOS).filter((c) => this.manos[c]?.y > 0.75);
    const una = arriba.length === 1 ? arriba[0] : null;
    if (una !== this.levantada) {
      this.levantada = una;
      this.desde = t;
    }
    this.buscarGolpe(t);
    return true;
  }

  /** ms that one hand, and only one, has been up. */
  arribaHace(t) {
    return this.levantada ? t - this.desde : 0;
  }

  buscarGolpe(t) {
    const m = this.manos[this.mano];
    if (!m) return;
    const { pasos } = this;
    const antes = pasos.at(-1);
    if (antes && t <= antes.t) return;
    pasos.push({ t, ...m });
    while (pasos.length > 2 && t - pasos[0].t > 260) pasos.shift();
    // Against the sample some 60 ms ago: one frame alone is mostly noise.
    const ref = pasos.findLast((p) => t - p.t >= 45) ?? pasos[0];
    const s = (t - ref.t) / 1000;
    if (s <= 0 || s > 0.25) return;
    const vx = (m.x - ref.x) / s;
    const vy = (m.y - ref.y) / s;
    const v = Math.hypot(vx, vy);
    let g = this.swing;
    // A new swing: also right after another one that went the other way (back, and then through).
    if (g?.dado && (v < this.umbral * 0.6 || g.vx * vx + g.vy * vy < 0)) g = this.swing = null;
    if (!g) {
      if (v < this.umbral) return;
      g = this.swing = { empezo: t, v: 0, dado: false };
    }
    if (g.dado) return;
    if (v > g.v) Object.assign(g, { v, vx, vy, t: (t + ref.t) / 2 });
    // Tell it at the peak, without waiting for the arm to stop.
    if (v > g.v * 0.85 && t - g.empezo < 70) return;
    g.dado = true;
    this.golpe({
      t: g.t,
      fuerza: lim((g.v - this.umbral) / (this.tope - this.umbral), 0, 1) * 0.9 + 0.1,
      efecto: lim((g.vy / g.v) * 1.1, -1, 1),
      lado: lim((g.vx / g.v) * 1.2, -1, 1),
    });
  }
}
