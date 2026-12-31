// Turns the phone's gyroscope into golf swings. No DOM here, so it can be tested with made-up swings.
//
// The phone is held by its bottom edge like a grip, so its top edge is the head of the club. The
// player points it at the floor and holds still: that is the address. From there the turns are added
// up, which is exact enough for the two seconds a swing takes. Three things come out:
//   atras   how far back the head has been taken, in radians: that alone decides the power, so it
//           can be seen while it happens and works the same for a child and for a strong adult
//   golpe   the moment the head comes back through the address
//   giro    how much the face has turned by then: + sends the ball right, whichever hand you use

/** How far back is a full swing, for the putter and for everything else. */
export const TOPE = { corto: 1.2, largo: 2.1 };
const MINIMO = {
  corto: { atras: 0.13, rapidez: 0.35 },
  largo: { atras: 0.35, rapidez: 1.6 },
};
const QUIETO = 0.5; // rad/s
const CALMA = 320; // ms still before the club is ready
const APUNTA = -0.2; // "up" along the phone: below this the top edge looks at the floor
const OLVIDO = 2500; // ms stopped half way: they are not going to hit it

export const BUSCA = 0;
export const LISTO = 1;
export const ATRAS = 2;
export const SIGUE = 3;

export class DetectorDeSwing {
  /** @param {(g: { t: number, atras: number, rapidez: number, giro: number }) => void} alPegar */
  constructor(alPegar) {
    this.alPegar = alPegar;
    this.corto = false;
    this.t = null;
    this.soltar();
  }
  /** Back to looking for the address. */
  soltar() {
    this.fase = BUSCA;
    this.calma = 0;
    this.atras = 0;
    this.maximo = 0;
  }
  empezar() {
    this.fase = LISTO;
    this.q = [0, 0, 0, 1];
    this.atras = this.maximo = this.calma = 0;
    this.hacia = null;
    this.antes = null;
  }

  /**
   * One sample. `giro` in rad/s around the phone's axes; `arriba` is the "up" direction in those same
   * axes, or null when the phone cannot tell.
   */
  muestra(t, giro, arriba) {
    const dt = this.t === null ? 0 : Math.min(60, Math.max(0, t - this.t)) / 1000;
    this.t = t;
    const quieto = Math.hypot(giro.x, giro.y, giro.z) < QUIETO;
    this.calma = quieto ? this.calma + dt * 1000 : 0;
    const alPiso = !arriba || arriba.y < APUNTA;

    if (this.fase === BUSCA || this.fase === SIGUE) {
      if (this.calma > CALMA) {
        if (alPiso) this.empezar();
        else this.fase = BUSCA;
      }
      return;
    }

    this.q = girar(this.q, giro, dt);
    const [x, y, z, w] = this.q;
    // Where the head (0, 1, 0) points now, seen from the address.
    const hx = 2 * (x * y - w * z);
    const hy = 1 - 2 * (x * x + z * z);
    const hz = 2 * (y * z + w * x);
    const angulo = Math.acos(limitar(hy, 1));
    this.atras = angulo;

    if (angulo < 0.12 && this.maximo < 0.2) {
      // Still at the address: small corrections of the stance start it over.
      if (this.calma > CALMA) {
        if (alPiso) this.empezar();
        else this.soltar();
      }
    } else if (this.calma > OLVIDO) {
      this.soltar();
      return;
    }
    if (angulo > this.maximo || !this.hacia) {
      this.maximo = angulo;
      const l = Math.hypot(hx, hz) || 1;
      // Past the top the direction flips over, so the plane is the one it had on the way up.
      if (angulo < 2.6 || !this.hacia) this.hacia = { x: hx / l, z: hz / l };
    }
    const minimo = this.corto ? MINIMO.corto : MINIMO.largo;
    if (this.maximo > minimo.atras) this.fase = ATRAS;

    const lado = hx * this.hacia.x + hz * this.hacia.z;
    const torcido = 2 * Math.atan2(y, w);
    const rapidez = Math.hypot(giro.x, giro.z);
    const previo = this.antes;
    this.antes = { t, lado, torcido, rapidez };
    if (this.fase !== ATRAS || lado > 0 || hy < 0 || !previo) return;

    if (Math.max(rapidez, previo.rapidez) < minimo.rapidez) {
      this.soltar(); // brought back slowly: they thought better of it
      return;
    }
    // Between two samples the club can travel a good stretch: the hit was somewhere in the middle.
    const k = previo.lado > 0 ? previo.lado / (previo.lado - lado) : 1;
    this.fase = SIGUE;
    this.calma = 0;
    const g = {
      t: previo.t + (t - previo.t) * k,
      atras: this.maximo,
      rapidez: Math.max(rapidez, previo.rapidez),
      giro: vuelta(previo.torcido + vuelta(torcido - previo.torcido) * k),
    };
    this.atras = 0;
    this.alPegar(g);
  }
}

const limitar = (v, m) => Math.min(m, Math.max(-m, v));
const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** `q` turned at `w` rad/s, around its own axes, for `dt` seconds. */
function girar([x, y, z, w], g, dt) {
  const r = Math.hypot(g.x, g.y, g.z);
  if (r * dt < 1e-9) return [x, y, z, w];
  const s = Math.sin((r * dt) / 2) / r;
  const c = Math.cos((r * dt) / 2);
  const [a, b, d] = [g.x * s, g.y * s, g.z * s];
  const n = [
    w * a + x * c + y * d - z * b,
    w * b - x * d + y * c + z * a,
    w * d + x * b - y * a + z * c,
    w * c - x * a - y * b - z * d,
  ];
  const l = Math.hypot(...n);
  return n.map((v) => v / l);
}

/** From how far back to a share of the full swing, 0 to 1. */
export const fuerzaDe = (atras, corto) => Math.min(1, atras / (corto ? TOPE.corto : TOPE.largo));

/**
 * From the turn of the face to how far off line the ball goes, -1 to 1. Everybody's wrists turn a
 * bit, so there is a generous part in the middle that goes straight.
 */
export function desvioDe(giro) {
  const pasa = Math.max(0, Math.abs(giro) - 0.3);
  return Math.sign(giro) * Math.min(1, pasa / 0.9);
}
