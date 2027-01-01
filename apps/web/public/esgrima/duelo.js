// A duel, against the machine or a friend: who guards what, which attacks get through and who scores.
// One rule for everybody: crossed swords stop, parallel ones pass. An upright blade stops cuts from
// the side and thrusts; a flat one stops cuts from above. No DOM and no clock of its own.
import { ARRIBA, COSTADO, PUNTA } from './espada.js';

export const PARADA = 'parada';
export const ACOSTADA = 'acostada';
export const META = 5;

export const RIVALES = [
  // aviso: seconds from the moment they show an attack to its arrival. abierto: how long they stay
  // uncovered when you stop it. reacciona: chance of covering a cut that was going to get through.
  // ritmo: seconds between attacks, [least, most]. mira: chance of attacking what you leave
  // uncovered. finta: chance of changing the attack half way.
  {
    id: 'grumete',
    nombre: 'El Grumete',
    aviso: 1.3,
    abierto: 1.7,
    reacciona: 0.1,
    ritmo: [2.4, 3.8],
    mira: 0.5,
    finta: 0,
  },
  {
    id: 'mosquetera',
    nombre: 'La Mosquetera',
    aviso: 1,
    abierto: 1.3,
    reacciona: 0.4,
    ritmo: [1.6, 2.8],
    mira: 0.65,
    finta: 0,
  },
  {
    id: 'maestro',
    nombre: 'El Maestro',
    aviso: 0.85,
    abierto: 1,
    reacciona: 0.75,
    ritmo: [1.1, 2.2],
    mira: 0.8,
    finta: 0.3,
  },
];
export const AMIGO = { id: 'amigo', nombre: 'Tu amigo', humano: true };

export const otro = (q) => (q === 'yo' ? 'rival' : 'yo');
/** The guard that stops an attack. */
export const tapa = (tipo) => (tipo === ARRIBA ? ACOSTADA : PARADA);
export const VIAJE = 0.25; // seconds a person's attack takes to arrive
const GRACIA = 0.2; // seconds a guard still counts after leaving it, and an attack after the warning
const REBOTE = 0.45; // seconds the machine's victim cannot attack after hitting its sword
const REBOTE_AMIGO = 0.9;
const FINTA = 0.55; // seconds left when the attack changes

const luchador = () => ({
  guardia: PARADA,
  vistas: { [PARADA]: -9, [ACOSTADA]: -9 },
  golpe: null,
  abierto: 0,
});

export class Duelo {
  /** @param {{ rival: any, avisar?: (que: string, datos?: any) => void, azar?: () => number }} o */
  constructor({ rival, avisar = () => {}, azar = Math.random }) {
    this.r = rival;
    this.avisar = avisar;
    this.azar = azar;
    this.puntos = { yo: 0, rival: 0 };
    this.t = 0;
    this.tapadas = 0;
    this.enGuardia();
  }

  enGuardia() {
    this.fase = 'guardia';
    this.sigue = this.t + 1.6;
    this.yo = { ...luchador(), guardia: this.yo?.guardia ?? PARADA };
    this.rival = { ...luchador(), guardia: this.rival?.guardia ?? PARADA };
    this.repite = null;
    this.avisar('guardia');
  }

  /** Whether `quien` can be hit whatever their sword does. */
  descubierto(quien) {
    return this.fase === 'duelo' && this.t < this[quien].abierto;
  }

  /** How high the tip of a person's sword points: -1 down, 0 flat, 1 up. Let down, it covers nothing. */
  poner(quien, alto) {
    if (alto < -0.5) return;
    const f = this[quien];
    const a = Math.abs(alto);
    // Two thresholds, so the guard does not flicker around 45 degrees.
    if (a > 0.77) f.guardia = PARADA;
    else if (a < 0.64) f.guardia = ACOSTADA;
    f.vistas[f.guardia] = this.t;
  }

  /** A person attacks. `edad`: seconds ago. @returns {boolean} whether it counts */
  golpear(quien, { tipo, edad = 0 }) {
    const f = this[quien];
    const d = this[otro(quien)];
    if (this.fase !== 'duelo' || f.golpe || this.t < f.abierto) return false;
    if (!this.r.humano && d.golpe) {
      // Too late to attack: it is time to cover. Unless it was made before anybody could see it.
      if (this.t - edad > d.golpe.desde + GRACIA) return false;
      d.golpe = null;
      this.proximo();
    }
    f.golpe = { tipo, desde: this.t, llega: Math.max(this.t + 0.05, this.t - edad + VIAJE) };
    this.avisar('golpe', { quien, tipo });
    if (!this.r.humano && this.t >= d.abierto) {
      // The same cut over and over stops working.
      const p = this.r.reacciona + (this.repite === tipo ? 0.25 : 0);
      if (this.azar() < p) d.guardia = tapa(tipo);
      this.repite = tipo;
    }
    return true;
  }

  avanzar(dt) {
    this.t += dt;
    if (this.fase === 'fin') return;
    if (this.fase === 'duelo') {
      if (!this.r.humano) this.pensar();
      for (const q of ['yo', 'rival']) {
        if (this.fase === 'duelo' && this.t >= this[q].golpe?.llega + this.margen(q))
          this.llegar(q);
      }
    } else if (this.t >= this.sigue) {
      if (this.fase === 'guardia') {
        this.fase = 'duelo';
        this.proximo(0.4);
        this.cambia = this.t + 2;
        this.avisar('dale');
      } else if (Math.max(this.puntos.yo, this.puntos.rival) >= META) {
        this.fase = 'fin';
        this.avisar('fin', { quien: this.puntos.yo > this.puntos.rival ? 'yo' : 'rival' });
      } else this.enGuardia();
    }
  }

  /** The news of a person's guard comes a little late: the machine's attacks wait for it. */
  margen(quien) {
    return quien === 'rival' && !this.r.humano ? 0.07 : 0;
  }

  /** An attack arrives. */
  llegar(quien) {
    const f = this[quien];
    const q2 = otro(quien);
    const d = this[q2];
    const { tipo } = f.golpe;
    f.golpe = null;
    if (this.r.humano && d.golpe && d.golpe.llega - this.t < 0.12) {
      // Both at once: the swords meet half way.
      d.golpe = null;
      f.abierto = d.abierto = this.t + 0.3;
      this.avisar('choque', { quien: null, tipo });
      return;
    }
    const maquina = q2 === 'rival' && !this.r.humano;
    const cubre = maquina ? d.guardia === tapa(tipo) : this.t - d.vistas[tapa(tipo)] <= GRACIA;
    if (cubre && this.t >= d.abierto) {
      if (this.r.humano) f.abierto = this.t + REBOTE_AMIGO;
      else if (maquina) {
        f.abierto = this.t + REBOTE;
        this.ataca = Math.min(this.ataca, this.t + 0.35);
      } else {
        f.abierto = this.t + this.r.abierto;
        this.tapadas++;
        this.proximo(this.r.abierto);
      }
      this.avisar('choque', { quien, tipo });
      return;
    }
    this.puntos[quien]++;
    this.fase = 'toque';
    this.sigue = this.t + 1.7;
    this.yo.golpe = this.rival.golpe = null;
    this.avisar('toque', { quien, tipo });
  }

  // ---- the machine
  proximo(demora = 0) {
    const [a, b] = this.r.ritmo ?? [0, 0];
    this.ataca = this.t + demora + a + (b - a) * this.azar();
  }
  pensar() {
    const m = this.rival;
    if (m.golpe) {
      if (m.golpe.finta && m.golpe.llega - this.t <= FINTA) {
        m.golpe.finta = false;
        m.golpe.tipo = m.golpe.tipo === ARRIBA ? COSTADO : ARRIBA;
        this.avisar('prepara', { tipo: m.golpe.tipo });
      }
      return;
    }
    if (this.yo.golpe || this.t < m.abierto) return;
    if (this.t >= this.ataca) {
      // The good ones go where you are not covering.
      const alta = this.yo.guardia === PARADA ? this.r.mira : 1 - this.r.mira;
      const u = this.azar();
      const tipo = u < alta ? ARRIBA : this.azar() < 0.65 ? COSTADO : PUNTA;
      const llega = this.t + this.r.aviso * (0.92 + 0.16 * this.azar());
      m.golpe = { tipo, desde: this.t, llega, finta: this.azar() < this.r.finta };
      this.avisar('prepara', { tipo });
    } else if (this.t >= this.cambia) {
      m.guardia = m.guardia === PARADA ? ACOSTADA : PARADA;
      this.cambia = this.t + 1.6 + 1.6 * this.azar();
    }
  }
}
