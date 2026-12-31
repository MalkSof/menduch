// A tennis match against the machine: the score, whose serve it is, what a stroke does to the ball
// and how the machine answers. No DOM, camera or clock of its own, so it can be tested.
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
export const TEMPRANO = 0.36; // seconds before the ideal moment that still count
export const TARDE = 0.26;
export const GAMES = 3; // games to win the match
const NOMBRES = ['0', '15', '30', '40'];

export const otro = (q) => (q === 'yo' ? 'rival' : 'yo');
const signo = (q) => (q === 'yo' ? 1 : -1);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

export class Partido {
  /** @param {{ rival: any, avisar?: (que: string, datos?: any) => void, azar?: () => number, primero?: string }} o */
  constructor({ rival, avisar = () => {}, azar = Math.random, primero = 'yo' }) {
    this.r = rival;
    this.avisar = avisar;
    this.azar = azar;
    this.saca = primero;
    this.puntos = { yo: 0, rival: 0 };
    this.games = { yo: 0, rival: 0 };
    this.t = 0;
    this.x = { yo: 0, rival: 0 };
    this.z = { yo: FONDO, rival: -FONDO };
    this.mejorPeloteo = 0;
    this.prepararSaque();
  }

  /** What the board says: 0, 15, 30, 40. At 40 all, the next point decides the game. */
  tanto(quien) {
    return NOMBRES[this.puntos[quien]];
  }
  get puntoDeOro() {
    return this.puntos.yo === 3 && this.puntos.rival === 3;
  }

  prepararSaque() {
    this.fase = 'saque';
    this.peloteo = 0;
    this.tray = null;
    this.olvidar();
    this.sacaEn = this.t + 1.8;
    this.avisar('saque', { quien: this.saca });
  }
  olvidar() {
    this.toca = this.ideal = this.lugar = this.pega = this.plan = this.intento = null;
  }

  get pelota() {
    if (this.tray) return posicion(this.tray, this.t - this.t0);
    const s = signo(this.saca);
    return {
      x: this.x[this.saca] - s * 0.3,
      y: 1.15 + Math.abs(Math.sin(this.t * 3)) * 0.12,
      z: s * (FONDO - 0.45),
    };
  }

  /** Whether the ball will come within reach of where you are standing now. */
  get alAlcance() {
    return this.toca === 'yo' && Math.abs(this.lugar.x - this.x.yo) <= this.r.alcance;
  }

  /**
   * You swung. `lado`: -1 to your left, 1 to your right. `edad`: seconds ago, since cameras see
   * things late. `mano`: 1 when the racket is in the right hand, -1 in the left.
   * @returns {boolean} whether it will touch the ball
   */
  golpear({ fuerza, efecto = 0, lado = 0, edad = 0, mano = 1 }) {
    if (this.fase === 'saque') {
      if (this.saca !== 'yo' || this.t < this.sacaEn - 0.8) return false;
      this.sacar(fuerza);
      return true;
    }
    if (this.fase !== 'vuelo' || this.toca !== 'yo') return false;
    const dif = this.t - edad * this.ritmo - this.ideal;
    if (dif < -TEMPRANO * this.r.margen) {
      if (dif > -0.8) this.intento = 'temprano';
      return false;
    }
    if (dif > TARDE * this.r.margen) {
      if (this.intento !== 'lejos') this.intento = 'tarde';
      return false;
    }
    // Taking the racket back is also a movement, but a soft one and away from the body.
    const deDerecha = (this.lugar.x - this.x.yo) * mano > -0.2;
    const haciaAtras = lado * mano * (deDerecha ? 1 : -1) > 0.4;
    if (haciaAtras && fuerza < 0.45 && dif < -0.05) return false;
    if (!this.alAlcance) {
      this.intento = 'lejos';
      return false;
    }
    if (!this.pega || this.pega.fuerza < fuerza) this.pega = { fuerza, efecto, dif, lado };
    return true;
  }

  /** Time slows down while the ball is next to you and you have not hit it yet. */
  get ritmo() {
    const falta = this.toca === 'yo' && !this.pega ? this.ideal - this.t : Infinity;
    return falta < 0.16 && falta > -TARDE * this.r.margen ? this.r.camara : 1;
  }

  /** @param {number} dt seconds @param {number} x where you stand across the court */
  avanzar(dt, x) {
    dt *= this.ritmo;
    this.t += dt;
    this.mover(dt, x);
    if (this.fase === 'fin') return;
    if (this.fase === 'punto') {
      if (this.t < this.sigue) return;
      if (Math.max(this.games.yo, this.games.rival) >= GAMES) {
        this.fase = 'fin';
        this.avisar('fin', { gano: this.games.yo > this.games.rival });
      } else this.prepararSaque();
      return;
    }
    if (this.fase === 'saque') {
      if (this.saca === 'rival' && this.t >= this.sacaEn) this.sacar(0.5);
      return;
    }
    if (this.pega && this.t >= this.ideal - 0.06) return this.devolver();
    if (this.plan && this.t >= this.plan.t) return this.contestar();
    while (this.fase === 'vuelo' && this.tray.eventos[this.i]?.t <= this.t - this.t0) this.tocar();
  }

  tocar() {
    const e = this.tray.eventos[this.i++];
    this.avisar('pique', e);
    if (e.tipo === 'red' || this.pique) {
      if (e.tipo === 'red') this.enRed = true;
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
    this.peloteo++;
    this.pique = this.enRed = false;
    this.olvidar();
    const e = tray.eventos[0];
    if (e.tipo === 'red' || !e.dentro || e.lado === quien) return;
    const recibe = otro(quien);
    const t = encuentro(tray, signo(recibe) * FONDO);
    const p = posicion(tray, t);
    if (recibe === 'yo') {
      this.toca = 'yo';
      this.ideal = this.t0 + t;
      this.lugar = p;
    } else {
      const distancia = Math.abs(p.x - this.x.rival) - 0.7;
      this.plan = { t: this.t0 + t, p, llega: distancia <= this.r.corre * t };
    }
  }

  /** Serves go to one side and then to the other. */
  get cruza() {
    return (this.puntos.yo + this.puntos.rival) % 2 ? 1 : -1;
  }

  /** A serve never fails: it goes to the box across, the harder the deeper. */
  sacar(fuerza) {
    const quien = this.saca;
    const s = signo(quien);
    const ancho = quien === 'yo' ? 2.4 : Math.min(2.8, this.r.abre);
    const destino = {
      x: s * this.cruza * (0.5 + this.azar() * (ancho - 0.5)),
      z: -s * (CANCHA.saque - 1.6 + 1.2 * fuerza),
    };
    const p = { x: this.x[quien] + s * 0.25, y: 2.5, z: s * (FONDO - 0.6) };
    const T = quien === 'yo' ? 1.25 - 0.45 * fuerza : this.r.vuelo * 0.8;
    this.lanzar(quien, tiro(p, destino, T));
    this.avisar('pega', { quien, fuerza, efecto: 0, lado: -1, calidad: 1, saque: true });
  }

  /** Your stroke: when it came decides where the ball goes; how hard and how, the rest. */
  devolver() {
    const { fuerza, efecto, dif, lado } = this.pega;
    const p = posicion(this.tray, Math.min(this.t, this.ideal + 0.1) - this.t0);
    // -1 as early as possible, 1 as late as possible.
    const tiempo = dif / (this.r.margen * (dif < 0 ? TEMPRANO : TARDE));
    const calidad = 1 - Math.abs(tiempo);
    // The ball goes where the arm was going; late, it has not got there yet and goes the other way.
    const giro = Math.abs(lado) > 0.25 ? Math.sign(lado) : p.x > this.x.yo ? -1 : 1;
    let x = lim(-giro * tiempo * 3.2 + (this.azar() - 0.5) * 1.2, -3.4, 3.4);
    if (Math.abs(tiempo) > this.r.limite) x = -giro * Math.sign(tiempo) * (CANCHA.ancho / 2 + 0.6);
    let z = 7.2 + 2.4 * fuerza + 0.8 * this.azar();
    // All your strength with no timing goes long, unless topspin brings it down.
    if (this.r.limite < 1 && fuerza > 0.85 && calidad < 0.4 && efecto < 0.3) z = 12.8;
    const T = 1.6 - 0.6 * fuerza;
    const dificil = 0.16 * fuerza * calidad + (0.12 * Math.abs(x)) / 3.4;
    this.lanzar('yo', tiro(p, { x, z: -z }, T, efecto));
    this.avisar('pega', { quien: 'yo', fuerza, efecto, lado: giro, calidad, dif });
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
    const game = this.puntos[quien] > 3;
    if (game) {
      this.games[quien]++;
      this.puntos = { yo: 0, rival: 0 };
      this.saca = otro(this.saca);
    }
    this.fase = 'punto';
    this.sigue = this.t + (game ? 2.4 : 1.8);
    this.olvidar();
    this.avisar('punto', { quien, motivo, game });
  }

  mover(dt, x) {
    if (x !== undefined) this.x.yo = lim(x, -4.6, 4.6);
    // Forwards and back is automatic: a camera sees you go sideways much better.
    const k = Math.min(1, dt * 5);
    this.z.yo += ((this.lugar?.z ?? FONDO) - this.z.yo) * k;
    this.z.rival += ((this.plan?.p.z ?? -FONDO) - this.z.rival) * k;
    let suyo = this.plan ? this.plan.p.x : 0;
    // To receive, they wait on the side where the serve will go.
    if (this.fase === 'saque') suyo = this.saca === 'yo' ? this.cruza * 1.6 : -0.6;
    const paso = this.r.corre * 1.25 * dt;
    this.x.rival += lim(suyo - this.x.rival, -paso, paso);
  }
}
