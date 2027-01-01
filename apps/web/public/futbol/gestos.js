// Reads a footballer in the bodies of the camera: when they head the ball and towards where, and
// where their hands are to save. No DOM and no clock of its own, so it can be tested.
//
// A header looks different in everybody: a nod, a jump, or a swing to a side. What they share is
// that the head moves fast, and where it moves is where the ball has to go. Heads are measured in
// shoulder widths and hands in arms, so it does not matter how far or how tall the player is.
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const largo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const MUEVE = 0.27; // shoulder widths the head has to move...
const VENTANA = 240; // ...in this many ms
const RAPIDO = 1.5; // and this fast, in shoulder widths per second
const DESCANSO = 260; // ms between two headers
const PERDIDO = 500; // ms without seeing anybody before starting over
const MUNECA = 0.25; // from the wrist to the palm, in arms
// A stretched arm stays inside the goal: nobody misses for reaching too far.
const LEJOS = 2.35;
const ARRIBA = 1.95;
const MANOS = ['I', 'D'];

export class Gestos {
  /** @param {(g: { dir: number, alto: number, t: number }) => void} cabezazo */
  constructor(cabezazo) {
    this.cabezazo = cabezazo;
    this.reiniciar();
  }
  reiniciar() {
    this.t = null;
    this.visible = false;
    this.ancho = this.brazo = 0;
    this.centro = null;
    this.ladea = 0;
    this.pasos = [];
    this.ultimo = -1e9;
    // On the goal as the keeper sees it: metres from its middle, +x at their right.
    this.manos = [
      { x: -0.4, y: 1.1 },
      { x: 0.4, y: 1.1 },
    ];
    this.arriba = false;
  }

  ver({ t, p }) {
    if (this.t !== null && t <= this.t) return;
    if (!p || p.hombroI.v < 0.5 || p.hombroD.v < 0.5) {
      this.visible = this.arriba = false;
      if (this.t !== null && t - this.t > PERDIDO) this.reiniciar();
      return;
    }
    if (this.t !== null && t - this.t > PERDIDO) this.reiniciar();
    const dt = this.t === null ? 0 : (t - this.t) / 1000;
    this.t = t;
    this.visible = true;
    const medio = { x: (p.hombroI.x + p.hombroD.x) / 2, y: (p.hombroI.y + p.hombroD.y) / 2 };
    // Turning to a side makes the shoulders look narrow: the widest lately is the good one.
    this.ancho = Math.max(largo(p.hombroI, p.hombroD), this.ancho * 0.9 ** dt);
    const mide = Math.max(...MANOS.map((k) => largo(p[`hombro${k}`], p[`codo${k}`])));
    this.brazo = Math.max(mide, this.brazo * 0.9 ** dt, this.ancho * 0.6);
    this.centro ??= medio.x;
    this.centro += (medio.x - this.centro) * Math.min(1, dt * 0.4);
    this.ladea = lim((p.nariz.x - this.centro) / this.ancho, -1, 1);
    this.medirManos(p, medio);
    this.buscar(p.nariz, t);
  }

  medirManos(p, medio) {
    const corrido = ((medio.x - this.centro) / this.brazo) * 0.8;
    MANOS.forEach((k, i) => {
      const [codo, mano] = [p[`codo${k}`], p[`mano${k}`]];
      if (mano.v < 0.2) return; // out of the picture: where it was
      const l = largo(codo, mano) || 1;
      const palma = (q) => mano[q] + ((mano[q] - codo[q]) / l) * MUNECA * this.brazo;
      this.manos[i] = {
        x: lim(corrido + ((palma('x') - medio.x) / this.brazo) * 1.1, -LEJOS, LEJOS),
        y: lim(1.3 - ((palma('y') - medio.y) / this.brazo) * 0.62, 0.1, ARRIBA),
      };
    });
    this.arriba = MANOS.every((k) => p[`mano${k}`].v > 0.2 && p[`mano${k}`].y < p.nariz.y);
  }

  buscar({ x, y }, t) {
    const { pasos } = this;
    pasos.push({ t, x, y });
    while (t - pasos[0].t > VENTANA) pasos.shift();
    if (t - this.ultimo < DESCANSO) return;
    // The biggest move that ends now.
    let mejor = null;
    for (const q of pasos) {
      const dx = (x - q.x) / this.ancho;
      const dy = (y - q.y) / this.ancho;
      const d = Math.hypot(dx, dy);
      const v = d / ((t - q.t) / 1000 || 1);
      if (d > MUEVE && v > RAPIDO && d > (mejor?.d ?? 0)) mejor = { d, dx, dy };
    }
    if (!mejor) return;
    this.ultimo = t;
    this.pasos = [{ t, x, y }];
    // Nodding drifts a little to a side: that still goes to the middle.
    const lado = Math.abs(mejor.dx) - 0.06;
    this.cabezazo({
      dir: lado > 0 ? lim((Math.sign(mejor.dx) * lado) / 0.22, -1, 1) : 0,
      alto: lim(0.45 - mejor.dy / 0.6, 0, 1),
      t,
    });
  }
}
