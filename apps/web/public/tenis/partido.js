// A tennis match against the machine or a friend: the score, whose serve it is, what a stroke does to
// the ball and how the machine answers. No DOM, camera or clock of its own, so it can be tested.
// 'yo' stands at +z and 'rival' at -z; `Vuelta` shows the same match from the other end.
import { CANCHA, FONDO, encuentro, posicion, tiro, tiroALaRed } from './fisica.js';

export const RIVALES = [
  // vuelo: seconds from their hit to the bounce. margen: how forgiving the timing is. alcance: how far
  // from the ball you can stand. abre: how far to the sides they aim. camara: how slow time goes
  // while the ball is next to you. sufre: how much a good shot bothers them.
  // limite: how early or late a stroke has to be to fly out.
  {
    id: 'pibe',
    nombre: 'El Pibe',
    vuelo: 1.75,
    margen: 1.3,
    alcance: 1.7,
    corre: 1.5,
    falla: 0.14,
    abre: 1.7,
    camara: 0.5,
    sufre: 1,
    limite: 2,
  },
  {
    id: 'norma',
    nombre: 'La Tía Norma',
    vuelo: 1.5,
    margen: 0.92,
    alcance: 1.4,
    corre: 2,
    falla: 0.06,
    abre: 2.4,
    camara: 0.65,
    sufre: 0.8,
    limite: 0.86,
  },
  {
    id: 'profe',
    nombre: 'El Profe',
    vuelo: 1.25,
    margen: 0.85,
    alcance: 1.2,
    corre: 2.3,
    falla: 0.02,
    abre: 3.1,
    camara: 0.8,
    sufre: 0.55,
    limite: 0.82,
  },
];
/** `lejos`: they are on another computer, so what they do takes a moment to be known here. */
export const AMIGO = {
  id: 'amigo',
  nombre: 'Tu amigo',
  margen: 1.3,
  alcance: 1.9,
  camara: 0.65,
  limite: 0.97,
  humano: true,
};
export const TEMPRANO = 0.36; // seconds before the ideal moment that still count
export const TARDE = 0.26;
export const META = 7; // points to win: counted one by one, so that everybody follows
const GRACIA = 0.35; // seconds a lost ball waits for the stroke of a friend far away

export const otro = (q) => (q === 'yo' ? 'rival' : 'yo');
const signo = (q) => (q === 'yo' ? 1 : -1);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

/** Two serves each. */
export const quienSaca = (primero, jugados) =>
  Math.floor(jugados / 2) % 2 ? otro(primero) : primero;
/** Where the ball is before a serve. `x`: where the server stands. */
export const enMano = (quien, x, t) => ({
  x: x - signo(quien) * 0.3,
  y: 1.15 + Math.abs(Math.sin(t * 3)) * 0.12,
  z: signo(quien) * (FONDO - 0.45),
});
/** Who has to hit a shot, when and where. Null when the shot is not good. */
export function espera(quien, tray) {
  const e = tray.eventos[0];
  if (e.tipo === 'red' || !e.dentro || e.lado === quien) return null;
  const t = encuentro(tray, signo(otro(quien)) * FONDO);
  return { quien: otro(quien), t, p: posicion(tray, t) };
}

export class Partido {
  /** @param {{ rival: any, avisar?: (que: string, datos?: any) => void, azar?: () => number, primero?: string, lejos?: boolean }} o */
  constructor({ rival, avisar = () => {}, azar = Math.random, primero = 'yo', lejos = false }) {
    this.r = rival;
    this.avisar = avisar;
    this.azar = azar;
    this.primero = primero;
    this.lejos = lejos;
    this.puntos = { yo: 0, rival: 0 };
    this.t = 0;
    this.x = { yo: 0, rival: 0 };
    this.z = { yo: FONDO, rival: -FONDO };
    this.mejorPeloteo = 0;
    this.tiros = 0;
    this.prepararSaque();
  }

  prepararSaque() {
    this.saca = quienSaca(this.primero, this.puntos.yo + this.puntos.rival);
    this.fase = 'saque';
    this.peloteo = 0;
    this.tray = null;
    this.olvidar();
    this.sacaEn = this.t + 1.8;
    this.avisar('saque', { quien: this.saca });
  }
  olvidar() {
    this.toca = this.ideal = this.lugar = this.pega = this.plan = this.intento = null;
    this.cierre = null;
  }

  get pelota() {
    if (this.tray) return posicion(this.tray, this.t - this.t0);
    return enMano(this.saca, this.x[this.saca], this.t);
  }

  /** Whether the ball will come within reach of where whoever has to hit it is standing now. */
  get alAlcance() {
    return !!this.toca && Math.abs(this.lugar.x - this.x[this.toca]) <= this.r.alcance;
  }

  /**
   * `quien` swung. `lado`: -1 to their left, 1 to their right. `edad`: seconds ago, since cameras
   * see things late; a friend's computer sends `dif` instead, how far from the right moment it was
   * there. `mano`: 1 when the racket is in the right hand, -1 in the left.
   * @returns {boolean} whether it will touch the ball
   */
  golpear({ fuerza, efecto = 0, lado = 0, edad = 0, dif, mano = 1 }, quien = 'yo') {
    if (this.fase === 'saque') {
      if (this.saca !== quien || this.t < this.sacaEn - 0.8) return false;
      this.sacar(fuerza);
      return true;
    }
    if (this.fase !== 'vuelo' || this.toca !== quien) return false;
    dif ??= this.t - edad * this.ritmo - this.ideal;
    if (dif < -TEMPRANO * this.margen) {
      if (dif > -0.8) this.intento = 'temprano';
      return false;
    }
    if (dif > TARDE * this.margen) {
      if (this.intento !== 'lejos') this.intento = 'tarde';
      return false;
    }
    // Taking the racket back is also a movement, but a soft one and away from the body.
    const deDerecha = signo(quien) * (this.lugar.x - this.x[quien]) * mano > -0.2;
    const haciaAtras = lado * mano * (deDerecha ? 1 : -1) > 0.4;
    if (haciaAtras && fuerza < 0.45 && dif < -0.05) return false;
    if (!this.alAlcance) {
      this.intento = 'lejos';
      return false;
    }
    if (!this.pega || this.pega.fuerza < fuerza) this.pega = { fuerza, efecto, dif, lado };
    return true;
  }

  /** How forgiving the timing is. Between friends, less and less as a rally goes on. */
  get margen() {
    return this.r.margen * (this.r.humano ? Math.max(0.2, 1 - 0.025 * this.peloteo) : 1);
  }

  /** Time slows down while the ball is next to somebody who has not hit it yet. */
  get ritmo() {
    if (this.lejos) return 1; // two clocks have to agree
    const falta = this.toca && !this.pega ? this.ideal - this.t : Infinity;
    return falta < 0.16 && falta > -TARDE * this.margen ? this.r.camara : 1;
  }

  /** @param {number} dt seconds @param {{ yo?: number, rival?: number }} x where people stand */
  avanzar(dt, x = {}) {
    dt *= this.ritmo;
    this.t += dt;
    this.mover(dt, x);
    if (this.fase === 'fin') return;
    if (this.fase === 'punto') {
      if (this.t < this.sigue) return;
      if (Math.max(this.puntos.yo, this.puntos.rival) >= META) {
        this.fase = 'fin';
        this.avisar('fin', { gano: this.puntos.yo > this.puntos.rival ? 'yo' : 'rival' });
      } else this.prepararSaque();
      return;
    }
    if (this.fase === 'saque') {
      if (this.saca === 'rival' && !this.r.humano && this.t >= this.sacaEn) this.sacar(0.5);
      return;
    }
    if (this.pega && this.t >= this.ideal - 0.06) return this.devolver();
    if (this.plan && this.t >= this.plan.t) return this.contestar();
    if (this.cierre !== null && this.t >= this.cierre) return this.anotar(this.pego);
    while (this.fase === 'vuelo' && this.tray.eventos[this.i]?.t <= this.t - this.t0) this.tocar();
  }

  tocar() {
    const e = this.tray.eventos[this.i++];
    this.avisar('pique', e);
    if (this.cierre !== null) return;
    if (e.tipo === 'red') this.enRed = true;
    else if (this.pique) {
      if (this.lejos && this.toca === 'rival') this.cierre = this.t + GRACIA;
      else this.anotar(this.pego);
    } else if (this.enRed || !e.dentro || e.lado === this.pego) this.anotar(otro(this.pego));
    else this.pique = true;
  }

  lanzar(quien, tray) {
    this.fase = 'vuelo';
    this.pego = quien;
    this.tray = tray;
    this.t0 = this.t;
    this.i = 0;
    this.tiros++;
    this.peloteo++;
    this.pique = this.enRed = false;
    this.cierre = null;
    this.olvidar();
    const e = espera(quien, tray);
    if (!e) return;
    if (e.quien === 'yo' || this.r.humano) {
      this.toca = e.quien;
      this.ideal = this.t0 + e.t;
      this.lugar = e.p;
      return;
    }
    const distancia = Math.abs(e.p.x - this.x.rival) - 0.7;
    this.plan = { t: this.t0 + e.t, p: e.p, llega: distancia <= this.r.corre * e.t };
  }

  /** Serves go to one side and then to the other. */
  get cruza() {
    return (this.puntos.yo + this.puntos.rival) % 2 ? 1 : -1;
  }

  /** A serve never fails: it goes to the box across, the harder the deeper. */
  sacar(fuerza) {
    const quien = this.saca;
    const s = signo(quien);
    const persona = quien === 'yo' || this.r.humano;
    const ancho = persona ? 2.4 : Math.min(2.8, this.r.abre);
    const destino = {
      x: s * this.cruza * (0.5 + this.azar() * (ancho - 0.5)),
      z: -s * (CANCHA.saque - 1.6 + 1.2 * fuerza),
    };
    const p = { x: this.x[quien] + s * 0.25, y: 2.5, z: s * (FONDO - 0.6) };
    const T = persona ? (this.r.humano ? 1.45 : 1.25) - 0.45 * fuerza : this.r.vuelo * 0.8;
    this.lanzar(quien, tiro(p, destino, T));
    this.avisar('pega', { quien, fuerza, efecto: 0, lado: -1, calidad: 1, saque: true });
  }

  /** A person's stroke: when it came decides where the ball goes; how hard and how, the rest. */
  devolver() {
    const quien = this.toca;
    const s = signo(quien);
    const { fuerza, efecto, dif, lado } = this.pega;
    const p = posicion(this.tray, Math.min(this.t, this.ideal + 0.1) - this.t0);
    // -1 as early as possible, 1 as late as possible.
    const tiempo = dif / (this.margen * (dif < 0 ? TEMPRANO : TARDE));
    const calidad = 1 - Math.abs(tiempo);
    // The ball goes where the arm was going; late, it has not got there yet and goes the other way.
    const natural = s * (p.x - this.x[quien]) > 0 ? -1 : 1;
    const giro = Math.abs(lado) > 0.25 ? Math.sign(lado) : natural;
    let x = lim(-giro * tiempo * 3.2 + (this.azar() - 0.5) * 1.2, -3.4, 3.4);
    if (Math.abs(tiempo) > this.r.limite) x = -giro * Math.sign(tiempo) * (CANCHA.ancho / 2 + 0.6);
    let z = 7.2 + 2.4 * fuerza + 0.8 * this.azar();
    // All your strength with no timing goes long, unless topspin brings it down.
    if (!this.r.humano && this.r.limite < 1 && fuerza > 0.85 && calidad < 0.4 && efecto < 0.3) {
      z = 12.8;
    }
    // Somebody has to be able to answer it; but long rallies speed up, so they end.
    const T = this.r.humano
      ? (1.85 - 0.5 * fuerza) * Math.max(0.72, 0.985 ** this.peloteo)
      : 1.6 - 0.6 * fuerza;
    const dificil = 0.16 * fuerza * calidad + (0.12 * Math.abs(x)) / 3.4;
    this.lanzar(quien, tiro(p, { x: s * x, z: -s * z }, T, efecto));
    this.avisar('pega', { quien, fuerza, efecto, lado: giro, calidad, dif });
    // Long rallies tire them out, so points end.
    if (this.plan) {
      this.plan.falla = this.azar() < this.r.falla + (dificil + this.peloteo * 0.01) * this.r.sufre;
    }
  }

  contestar() {
    const { llega, falla, p } = this.plan;
    this.plan = null;
    if (!llega) return;
    const x = (this.azar() * 2 - 1) * this.r.abre;
    const z = 7.5 + this.azar() * 2.6;
    const T = this.r.vuelo * Math.max(0.85, 0.99 ** this.peloteo);
    let tray = tiro(p, { x, z }, T, this.azar() * 0.4);
    if (falla) tray = this.azar() < 0.5 ? tiroALaRed(p, x) : tiro(p, { x, z: 13 }, T);
    this.lanzar('rival', tray);
    const lado = p.x < this.x.rival ? 1 : -1;
    this.avisar('pega', { quien: 'rival', fuerza: 0.5, efecto: tray.efecto, lado, calidad: 1 });
  }

  anotar(quien) {
    this.mejorPeloteo = Math.max(this.mejorPeloteo, this.peloteo);
    let motivo = this.enRed ? 'red' : 'afuera';
    if (this.pego === quien) motivo = this.intento ?? (this.alAlcance ? 'pasó' : 'lejos');
    this.puntos[quien]++;
    this.fase = 'punto';
    this.sigue = this.t + 2;
    this.cierre = null;
    this.olvidar();
    this.ultimo = { quien, motivo };
    this.avisar('punto', this.ultimo);
  }

  mover(dt, x) {
    for (const q of ['yo', 'rival']) if (x[q] !== undefined) this.x[q] = lim(x[q], -4.6, 4.6);
    // Forwards and back is automatic: a camera sees you go sideways much better.
    acercar(this, dt, this.plan?.p.z);
    if (this.r.humano) return;
    let suyo = this.plan ? this.plan.p.x : 0;
    // To receive, they wait on the side where the serve will go.
    if (this.fase === 'saque') suyo = this.saca === 'yo' ? this.cruza * 1.6 : -0.6;
    const paso = this.r.corre * 1.25 * dt;
    this.x.rival += lim(suyo - this.x.rival, -paso, paso);
  }
}

/** Walks both players up to a short ball and back to their line. */
export function acercar(p, dt, zRival) {
  const k = Math.min(1, dt * 5);
  const va = (q) => (p.toca === q ? p.lugar.z : signo(q) * FONDO);
  p.z.yo += (va('yo') - p.z.yo) * k;
  p.z.rival += ((zRival ?? va('rival')) - p.z.rival) * k;
}

const girar = (v) => v && { x: -v.x, y: v.y, z: -v.z };
const cambiar = ({ yo, rival }, f = (v) => v) => ({ yo: f(rival), rival: f(yo) });

/** The same match seen by whoever stands at the other end: for them, they are 'yo'. */
export class Vuelta {
  constructor(p) {
    this.p = p;
  }
  get t() {
    return this.p.t;
  }
  get fase() {
    return this.p.fase;
  }
  get tray() {
    return this.p.tray;
  }
  get ideal() {
    return this.p.ideal;
  }
  get pega() {
    return this.p.pega;
  }
  get alAlcance() {
    return this.p.alAlcance;
  }
  get toca() {
    return this.p.toca && otro(this.p.toca);
  }
  get saca() {
    return otro(this.p.saca);
  }
  get lugar() {
    return girar(this.p.lugar);
  }
  get pelota() {
    return girar(this.p.pelota);
  }
  get x() {
    return cambiar(this.p.x, (v) => -v);
  }
  get z() {
    return cambiar(this.p.z, (v) => -v);
  }
  get puntos() {
    return cambiar(this.p.puntos);
  }
}
