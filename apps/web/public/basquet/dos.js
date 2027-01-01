// Two friends in front of the same camera: one shoots and the other one, by raising the arms in
// time, stops the ball. Five shots each. No DOM and no clock of its own, so it can be tested.
//
// Stopping it is all about the moment. The ball leaves the hands in slow motion, and until it gets
// over the defender there is time to jump. Arms that were already up do not count: whoever jumps
// too soon, or falls for a fake, leaves the hoop open.
import { BOLA, LUGARES, Partido, parabola } from './partido.js';

export const TIROS = 5;
/** Seconds from the throw until the ball is over the defender. Raising the arms takes longer. */
export const VENTANA = { camara: 0.65, manual: 0.42 };
/** How long a jump made before the throw still helps, and how soon there can be another one. */
export const DURA_SALTO = 0.5;
export const DESCANSO = 1;
export const PARA_TIRAR = 8;
export const DURA_CAMBIO = 4;
/** Over the defender's hands, and still inside the picture. */
const PASO = { y: 2.34, z: -1.35 };
const ADELANTO = 0.15; // what the slow part would last at full speed
/** The same places for both, so that nobody gets the hard ones. */
const ORDEN = [0, 1, 3, 2, 4].map((i) => LUGARES[i]);

export class Dos extends Partido {
  /** @param {{ ventana?: number, empieza?: 0 | 1, avisar?: (que: string, datos?: any) => void, azar?: () => number }} o */
  constructor({ ventana = VENTANA.camara, empieza = 0, avisar, azar } = {}) {
    super({ rival: { tapa: 0 }, avisar, azar, dura: Infinity });
    this.dos = true;
    this.ventana = ventana;
    this.tira = empieza; // who shoots: 0 or 1
    this.van = 0; // shots already taken by them
    this.tandas = [0, 0];
    this.cambios = 0;
    this.salto = -Infinity; // when the defender last jumped
    this.cuerpo = null; // the arms of the defender, as gestos.js sees them
    this.posesion();
  }
  get defiende() {
    return 1 - this.tira;
  }
  get quedan() {
    return TIROS - this.van;
  }
  total(i) {
    return i === this.tira ? this.puntos : this.tandas[i];
  }
  /** The ball is out and can still be stopped. */
  get frenable() {
    return this.fase === 'vuelo' && this.t < this.pasa;
  }
  get saltando() {
    return this.t - this.salto < DURA_SALTO || (this.frenable && this.llega);
  }
  /** Whether the last jump is good for this ball. */
  get llega() {
    return this.salto >= this.desde - DURA_SALTO;
  }

  posesion() {
    if (!this.tandas) return; // the parent's constructor: too early
    if (this.van === TIROS) {
      if (this.cambios === 1) {
        this.pasar('fin', 0);
        this.avisar('fin');
        return;
      }
      this.cambios = 1;
      this.tandas[this.tira] = this.puntos;
      this.tira = 1 - this.tira;
      this.puntos = this.tandas[this.tira];
      this.van = this.racha = 0;
      this.tiro = null;
      this.lugar = ORDEN[0];
      this.salto = -Infinity;
      this.pasar('cambio', DURA_CAMBIO);
      this.avisar('cambio', { tira: this.tira });
      return;
    }
    this.lugar = ORDEN[this.van];
    this.tiro = null;
    this.pasar('marca', 1.2);
    this.avisar('posesion', { lugar: this.lugar });
  }

  avanzar(dt) {
    this.t += dt;
    if (this.fase === 'fin') return;
    if (this.fase === 'vuelo' && !this.paso && this.t >= this.pasa) {
      this.paso = true;
      if (this.llega) return this.frenar();
    }
    if (this.t < this.hasta) return;
    if (this.fase === 'marca') {
      this.pasar('abierto', PARA_TIRAR);
      this.avisar('abierto');
    } else if (this.fase === 'abierto') {
      this.van++;
      this.racha = 0;
      this.avisar('tarde');
      this.posesion();
    } else if (this.fase === 'vuelo') this.llegar();
    else this.posesion();
  }

  tirar({ fuerza = 1, x = 0 } = {}) {
    // Sideways counts for little here: the duel is about the moment.
    if (this.fase !== 'abierto' || !super.tirar({ fuerza, x: x * 0.3 })) return false;
    this.van++;
    this.paso = false;
    this.sobre = { ...PASO, x: this.tiro.de.x * 0.7 };
    this.pasa = this.t + this.ventana;
    this.hasta = this.pasa + this.tiro.T - ADELANTO;
    return true;
  }
  /** The defender raised the arms. */
  saltar() {
    if (this.fase === 'fin' || this.t - this.salto < DESCANSO) return false;
    this.salto = this.t;
    return true;
  }
  frenar() {
    this.racha = 0;
    this.tiro.a = this.volando();
    this.tiro.tapado = true;
    this.pasar('cae', 1.3);
    this.avisar('tapa');
  }

  volando() {
    const { de, a, T, tapado } = this.tiro;
    const t = this.t - this.desde;
    if (this.fase === 'cae' && tapado) {
      // Slapped down between both, where everybody sees it.
      return { x: a.x + 0.9 * t, y: Math.max(BOLA, a.y + 0.5 * t - 4.9 * t * t), z: a.z + 0.3 * t };
    }
    if (this.fase !== 'vuelo') return super.volando();
    const c = this.sobre;
    if (t >= this.ventana) {
      const baja = T - ADELANTO;
      return parabola(c, a, baja, Math.min(baja, t - this.ventana));
    }
    const k = t / this.ventana;
    const va = (n) => de[n] + (c[n] - de[n]) * k;
    return { x: va('x'), y: va('y'), z: va('z') };
  }
}
