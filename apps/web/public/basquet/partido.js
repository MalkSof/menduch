// One minute of basketball against a defender: when they go for the ball, when they can block, and
// where a shot ends. No DOM and no clock of its own, so it can be tested.
// Metres, seen by the player: they stand at x 0, z 0, the hoop is `lugar.d` metres ahead (-z), and
// x grows to their right.

export const RIVALES = [
  // espera: seconds guarding before going for the ball. aviso: how long they show it.
  // abierto: how long they are beaten after missing. tapa: chance of blocking a shot in their face.
  { id: 'flaco', nombre: 'El Flaco', espera: [1.1, 2], aviso: 1.3, abierto: 2.4, tapa: 0.3 },
  { id: 'colo', nombre: 'La Colo', espera: [0.8, 1.6], aviso: 0.95, abierto: 1.9, tapa: 0.5 },
  { id: 'ropero', nombre: 'El Ropero', espera: [0.5, 1.3], aviso: 0.72, abierto: 1.45, tapa: 0.75 },
];
/** Where the player shoots from. `giro`: degrees around the hoop. */
export const LUGARES = [
  { d: 4.6, giro: 0, vale: 2 },
  { d: 4.9, giro: 38, vale: 2 },
  { d: 4.9, giro: -38, vale: 2 },
  { d: 6.8, giro: 0, vale: 3 },
  { d: 6.8, giro: 48, vale: 3 },
  { d: 6.8, giro: -48, vale: 3 },
];
export const ARO = { y: 3.05, r: 0.225 };
export const BOLA = 0.12;
export const DURA = 60;
/** Taking turns, the other one is waiting. */
export const DURA_TURNO = 40;
export const MANOTAZO = 0.25;
/** Shoulder widths away from the middle that keep the ball safe. */
export const A_SALVO = 0.4;
const G = 9.8;
const DISTANCIA_RIVAL = 1.5;
const ADENTRO = 0.2; // metres off the centre that still drop
const LIMPIA = 0.1;

/** The ball in the player's hands. `m`: where they are, in shoulder widths from the shoulders. */
export const enMano = (m) => ({
  x: Math.min(0.62, Math.max(-0.62, m.x * 0.42)),
  y: Math.min(2, Math.max(1.27, 1.42 + m.y * 0.25)),
  z: -0.85,
});

/** Ball after `t` seconds of a throw that is at `b` when `T` seconds have gone by. */
export function parabola(a, b, T, t) {
  const vy = (b.y - a.y) / T + (G * T) / 2;
  return {
    x: a.x + ((b.x - a.x) * t) / T,
    y: a.y + vy * t - (G * t * t) / 2,
    z: a.z + ((b.z - a.z) * t) / T,
  };
}

export class Partido {
  /** @param {{ rival: any, avisar?: (que: string, datos?: any) => void, azar?: () => number, dura?: number }} o */
  constructor({ rival, avisar = () => {}, azar = Math.random, dura = DURA }) {
    this.r = rival;
    this.avisar = avisar;
    this.azar = azar;
    this.t = 0;
    this.dura = dura;
    this.puntos = 0;
    this.racha = 0;
    this.mejorRacha = 0;
    this.tiros = this.metidos = this.tapadas = this.robos = 0;
    this.mano = { x: 0, y: 0 };
    this.lugar = null;
    this.posesion();
  }

  get queda() {
    return Math.max(0, this.dura - this.t);
  }
  /** 0 to 1 through the current phase. */
  get avance() {
    return Math.min(1, (this.t - this.desde) / Math.max(0.001, this.hasta - this.desde));
  }
  get pelota() {
    if (this.fase === 'vuelo' || this.fase === 'cae') return this.volando();
    if (this.fase === 'robada') {
      const k = Math.min(1, (this.t - this.desde) / 0.5);
      const a = this.perdida;
      return { x: a.x - this.lado * k * 1.6, y: a.y - k * k * 1.1, z: a.z - k * 0.5 };
    }
    return enMano(this.mano);
  }

  pasar(fase, dura) {
    this.fase = fase;
    this.desde = this.t;
    this.hasta = this.t + dura;
  }
  posesion() {
    if (this.t >= this.dura) {
      this.pasar('fin', 0);
      this.avisar('fin');
      return;
    }
    const otros = LUGARES.filter((l) => l !== this.lugar);
    // The first one is always the easy one, right in front.
    this.lugar = this.lugar
      ? otros[Math.floor(this.azar() * otros.length) % otros.length]
      : LUGARES[0];
    this.tiro = null;
    this.marcar(0.4);
    this.avisar('posesion', { lugar: this.lugar });
  }
  marcar(extra = 0) {
    const [a, b] = this.r.espera;
    this.pasar('marca', a + (b - a) * this.azar() + extra);
  }

  avanzar(dt) {
    this.t += dt;
    if (this.fase === 'fin') return;
    const enJuego = ['marca', 'aviso', 'manotazo', 'abierto'].includes(this.fase);
    // A ball already in the air when time runs out still counts.
    if (enJuego && this.t >= this.dura) return this.posesion();
    if (this.t < this.hasta) return;
    if (this.fase === 'marca') {
      this.lado = this.azar() < 0.5 ? -1 : 1;
      this.pasar('aviso', this.r.aviso);
      this.avisar('aviso', { lado: this.lado });
    } else if (this.fase === 'aviso') this.pasar('manotazo', MANOTAZO);
    else if (this.fase === 'manotazo') this.manotear();
    else if (this.fase === 'abierto') this.marcar();
    else if (this.fase === 'vuelo') this.llegar();
    else this.posesion();
  }

  /** Whether the ball is out of reach of a hand coming from `lado`. */
  aSalvo(lado = this.lado) {
    return this.mano.x * lado <= -A_SALVO;
  }
  manotear() {
    if (this.aSalvo()) {
      this.tapadas++;
      this.pasar('abierto', this.r.abierto);
      this.avisar('esquiva', { lado: this.lado });
      return;
    }
    this.robos++;
    this.racha = 0;
    this.perdida = enMano(this.mano);
    this.pasar('robada', 1.5);
    this.avisar('robo', { lado: this.lado });
  }

  /**
   * `fuerza`: 0 to 1, how decided the arms went up. `x`: how far to a side of the shoulders the
   * hands were when they let go, in shoulder widths.
   * @returns {boolean} whether there was a ball to throw
   */
  tirar({ fuerza = 1, x = 0 } = {}) {
    if (!['marca', 'aviso', 'manotazo', 'abierto'].includes(this.fase)) return false;
    const libre = this.fase === 'abierto';
    const { d, vale } = this.lugar;
    const de = { ...enMano({ x, y: 1.6 }), y: 2.1 };
    this.tiros++;
    if (!libre && this.azar() < this.r.tapa) {
      this.racha = 0;
      this.tiro = {
        libre,
        tapado: true,
        de,
        a: { x: 0, y: 2.35, z: -DISTANCIA_RIVAL + 0.25 },
        T: 0.2,
      };
      this.pasar('vuelo', this.tiro.T);
      this.avisar('tiro', this.tiro);
      return true;
    }
    const ruido = () => (this.azar() + this.azar() + this.azar() - 1.5) * 2; // about -3 to 3, sd 1
    const s = (0.045 + 0.011 * d) * (libre ? 1 : 1.9);
    const costado = Math.sign(x) * Math.max(0, Math.abs(x) - 0.5) * 0.7;
    const largo = -Math.max(0, 0.55 - fuerza) * 1.3;
    const dx = costado + ruido() * s;
    const dz = largo + ruido() * s;
    const lejos = Math.hypot(dx, dz);
    let falla = null;
    if (lejos >= ADENTRO) {
      falla = 'aro';
      if (largo < -0.12) falla = 'corto';
      else if (Math.abs(costado) > 0.12) falla = costado > 0 ? 'derecha' : 'izquierda';
    }
    this.tiro = {
      libre,
      vale,
      de,
      dx,
      dz,
      falla,
      limpia: lejos < LIMPIA,
      // Balls that drop are drawn dropping: the ring is only as wide as it is.
      a: {
        x: falla ? dx : dx * 0.5,
        y: ARO.y + (falla && lejos < 0.45 ? BOLA : 0),
        z: -d - (falla ? dz : dz * 0.5),
      },
      T: 0.85 + d * 0.05,
    };
    this.pasar('vuelo', this.tiro.T);
    this.avisar('tiro', this.tiro);
    return true;
  }

  llegar() {
    const { tapado, falla, vale, limpia } = this.tiro;
    if (tapado) this.avisar('tapa');
    else if (falla) {
      this.racha = 0;
      this.avisar('afuera', { falla });
    } else {
      this.metidos++;
      this.racha++;
      this.mejorRacha = Math.max(this.mejorRacha, this.racha);
      this.puntos += vale;
      this.avisar('adentro', { vale, limpia, racha: this.racha });
    }
    this.pasar('cae', tapado ? 1.1 : 0.95);
  }

  volando() {
    const { de, a, T, tapado, falla, dx, dz } = this.tiro;
    const t = this.t - this.desde;
    if (this.fase === 'vuelo') return parabola(de, a, T, Math.min(t, T));
    let v = { x: 0, y: -2.2, z: 0 };
    if (tapado) v = { x: 1.6, y: 1, z: 3 };
    else if (falla) {
      const l = Math.hypot(dx, dz) || 1;
      // Off the ring it jumps away from the middle; with nothing to hit it just keeps going down.
      if (l < 0.45) v = { x: (dx / l) * 1.5, y: 2.4, z: (-dz / l) * 1.5 };
      else v = { x: 0, y: -4.5, z: -1.5 };
    }
    return {
      x: a.x + v.x * t,
      y: Math.max(BOLA, a.y + v.y * t - (G * t * t) / 2),
      z: a.z + v.z * t,
    };
  }
}
