// A match against the machine or a friend: whose serve it is, what a stroke does to the ball, how the
// machine answers, and who wins the point. No DOM and no clock of its own, so it can be tested.
import { FONDO, MESA, encuentro, posicion, saque, tiro, tiroALaRed } from './fisica.js';

export const RIVALES = [
  // vuelo: seconds from the machine's hit to the bounce. margen: how forgiving the timing is.
  { id: 'pibe', nombre: 'El Pibe', vuelo: 0.84, margen: 1.3, corre: 1.1, falla: 0.15, abre: 0.3 },
  {
    id: 'norma',
    nombre: 'La Tía Norma',
    vuelo: 0.7,
    margen: 1,
    corre: 1.7,
    falla: 0.08,
    abre: 0.45,
  },
  {
    id: 'profe',
    nombre: 'El Profe',
    vuelo: 0.57,
    margen: 0.8,
    corre: 2.5,
    falla: 0.04,
    abre: 0.58,
  },
];
export const AMIGO = { id: 'amigo', nombre: 'Tu amigo', margen: 1.15, humano: true };
export const TEMPRANO = 0.25; // seconds before the ideal moment that still count
export const TARDE = 0.2;
const GRACIA = 0.2; // seconds a lost ball waits for a stroke whose news is on the way
const META = 11;

export const otro = (q) => (q === 'yo' ? 'rival' : 'yo');
export const termino = (a, b, meta = META, ventaja = 2) =>
  Math.max(a, b) >= meta && Math.abs(a - b) >= ventaja;
/** Two serves each; one each when both are a point away. */
export function quienSaca(primero, a, b, meta = META) {
  const jugados = a + b;
  const turno = a >= meta - 1 && b >= meta - 1 ? jugados : Math.floor(jugados / 2);
  return turno % 2 === 0 ? primero : otro(primero);
}

/** Each player sees the table from their own end: what is right for one is left for the other. */
const signo = (quien) => (quien === 'yo' ? 1 : -1);
export const manoDe = (quien) => ({ x: 0.2 * signo(quien), y: 1.02, z: FONDO * signo(quien) });
export const enMano = ({ x, y, z }, t) => ({ x, y: y + Math.abs(Math.sin(t * 3.2)) * 0.07, z });

/** Who has to hit a good shot, when and where. Null when the shot is not good. */
export function espera(quien, tray, esSaque) {
  const lados = esSaque ? [quien, otro(quien)] : [otro(quien)];
  const buena = lados.every(
    (l, k) => tray.eventos[k].tipo === 'mesa' && tray.eventos[k].lado === l,
  );
  if (!buena) return null;
  const t = encuentro(tray, lados.length - 1, signo(otro(quien)) * FONDO);
  return { quien: otro(quien), t, p: posicion(tray, t) };
}

/** People's feet are automatic: the phone knows how it is swung, not where it is. */
export function moverPaletas(p, dt, quienes) {
  for (const quien of quienes) {
    const x = p.toca === quien ? p.xIdeal : p.fase === 'saque' ? 0.2 * signo(quien) : 0;
    p.x[quien] += (x - p.x[quien]) * Math.min(1, dt * 7);
  }
}

export class Partido {
  /** @param {{ rival: any, avisar?: (que: string, datos?: any) => void, azar?: () => number, primero?: string, meta?: number, ventaja?: number }} o */
  constructor({
    rival,
    avisar = () => {},
    azar = Math.random,
    primero = 'yo',
    meta = META,
    ventaja = 2,
  }) {
    this.ventaja = ventaja; // how many points ahead to win
    this.meta = meta;
    this.r = rival;
    this.avisar = avisar;
    this.azar = azar;
    this.primero = primero;
    this.puntos = { yo: 0, rival: 0 };
    this.t = 0;
    this.x = { yo: 0, rival: 0 }; // where each paddle is
    this.mejorPeloteo = 0;
    this.tiros = 0;
    this.prepararSaque();
  }

  prepararSaque() {
    this.saca = quienSaca(this.primero, this.puntos.yo, this.puntos.rival, this.meta);
    this.fase = 'saque';
    this.peloteo = 0;
    this.tray = this.pega = this.plan = this.intento = this.cierre = null;
    this.olvidar();
    this.mano = manoDe(this.saca);
    this.sacaEn = this.t + 1.5;
    this.avisar('saque', { quien: this.saca });
  }
  olvidar() {
    this.ideal = this.xIdeal = this.lugar = this.toca = null;
  }

  get pelota() {
    if (this.tray) return posicion(this.tray, this.t - this.t0);
    return enMano(this.mano, this.t);
  }

  /**
   * `quien` swung. `edad`: seconds ago, because the phone's news arrives late. A friend's computer
   * sends `dif` instead: how far from the ideal moment it was, measured there.
   * @returns {boolean} whether it will touch the ball
   */
  golpear({ fuerza, efecto = 0, lado = 0, edad = 0, dif }, quien = 'yo') {
    const cuando = this.t - edad;
    const s = signo(quien);
    if (this.fase === 'saque') {
      if (this.saca !== quien || cuando < this.sacaEn - 1) return false;
      const destino = {
        x: s * (-lado * 0.3 + (this.azar() - 0.5) * 0.3),
        z: -s * (0.75 + 0.3 * fuerza),
      };
      this.lanzar(quien, saque({ ...this.mano }, destino, 0.62 - 0.2 * fuerza), true);
      this.avisar('pega', { quien, fuerza, efecto: 0, lado, calidad: 1 });
      return true;
    }
    if (this.fase !== 'vuelo' || this.toca !== quien) return false;
    dif ??= cuando - this.ideal;
    if (dif < -TEMPRANO * this.r.margen) {
      if (dif > -0.7) this.intento = 'temprano';
      return false;
    }
    if (dif > TARDE * this.r.margen) {
      this.intento = 'tarde';
      return false;
    }
    // Taking the paddle back is also a movement, but a soft one and the wrong way round.
    const x = s * this.xIdeal;
    const pide = Math.sign(x);
    const alReves = Math.abs(x) > 0.2 && Math.abs(lado) > 0.3 && Math.sign(lado) !== pide;
    if (alReves && fuerza < 0.4) return false;
    if (this.pega && this.pega.fuerza >= fuerza) return true;
    const giro = Math.abs(lado) > 0.25 ? Math.sign(lado) : pide || 1;
    this.pega = { quien, fuerza, efecto, dif, giro, lado };
    return true;
  }

  avanzar(dt) {
    this.t += dt;
    this.mover(dt);
    if (this.fase === 'fin') return;
    if (this.fase === 'punto') {
      if (this.t < this.sigue) return;
      if (termino(this.puntos.yo, this.puntos.rival, this.meta, this.ventaja)) {
        this.fase = 'fin';
        this.avisar('fin', { gano: this.puntos.yo > this.puntos.rival });
      } else this.prepararSaque();
      return;
    }
    if (this.fase === 'saque') {
      if (this.saca === 'rival' && !this.r.humano && this.t >= this.sacaEn) this.sacaRival();
      return;
    }
    // An early stroke meets the ball a moment later: nobody reaches half way over the table.
    if (this.pega && this.t >= this.ideal - 0.12) return this.devolver();
    if (this.plan && this.t >= this.plan.t) return this.contestar();
    if (this.cierre !== null && this.t >= this.cierre) return this.anotar(this.pego);
    while (this.fase === 'vuelo' && this.tray.eventos[this.i]?.t <= this.t - this.t0) this.tocar();
  }

  /** The next thing the ball touches, and what it means for the point. */
  tocar() {
    const e = this.tray.eventos[this.i++];
    this.avisar('pique', e);
    if (e.tipo === 'red' || this.cierre !== null) return;
    if (this.faltan.length === 0) this.cierre = this.t + (this.toca ? GRACIA : 0);
    else if (e.tipo === 'mesa' && e.lado === this.faltan[0]) this.faltan.shift();
    else this.anotar(otro(this.pego));
  }

  /** The ball leaves `quien`'s paddle. */
  lanzar(quien, tray, esSaque = false) {
    this.fase = 'vuelo';
    this.pego = quien;
    this.tray = tray;
    this.esSaque = esSaque;
    this.t0 = this.t;
    this.i = 0;
    this.tiros++;
    this.peloteo++;
    this.faltan = esSaque ? [quien, otro(quien)] : [otro(quien)];
    this.pega = this.plan = this.intento = this.cierre = null;
    this.olvidar();
    const e = espera(quien, tray, esSaque);
    if (!e) return;
    if (e.quien === 'yo' || this.r.humano) {
      this.toca = e.quien;
      this.ideal = this.t0 + e.t;
      this.xIdeal = e.p.x;
      this.lugar = e.p;
      return;
    }
    const distancia = Math.abs(e.p.x - this.x.rival) - 0.22;
    this.plan = { t: this.t0 + e.t, x: e.p.x, llega: distancia <= this.r.corre * e.t };
  }

  /** A person's stroke: when it came decides where the ball goes; how hard and how, the rest. */
  devolver() {
    const { quien, fuerza, efecto, dif, giro, lado } = this.pega;
    const s = signo(quien);
    const p = posicion(this.tray, Math.min(this.t, this.ideal + 0.1) - this.t0);
    // -1 as early as possible, 1 as late as possible.
    const tiempo = dif / (this.r.margen * (dif < 0 ? TEMPRANO : TARDE));
    const calidad = 1 - Math.abs(tiempo);
    // Early pulls the ball across the body, late leaves it on the side it came from.
    let x = giro * tiempo * 0.72 + (this.azar() - 0.5) * 0.16;
    if (Math.abs(tiempo) > 0.88) x = giro * Math.sign(tiempo) * (MESA.ancho / 2 + 0.14);
    let z = 0.7 + 0.38 * fuerza + 0.08 * this.azar();
    // All your strength with no timing goes long, unless topspin brings it down.
    if (fuerza > 0.8 && calidad < 0.45 && efecto < 0.35) z = MESA.largo / 2 + 0.2;
    // Chopping down hard finds the net.
    const red = efecto < -0.6 && fuerza > 0.75 && calidad < 0.6;
    // Against a friend it flies slower: somebody has to be able to answer it.
    const base = this.r.humano ? 0.92 - 0.28 * fuerza : 0.8 - 0.36 * fuerza;
    const T = base + 0.1 * Math.max(0, -efecto);
    const destino = { x: s * x, z: -s * z };
    this.lanzar(quien, red ? tiroALaRed(p, s * x) : tiro(p, destino, T, efecto));
    this.avisar('pega', { quien, fuerza, efecto, lado, calidad, dif });
    if (this.plan) {
      const dificil = 0.16 * fuerza * calidad + 0.1 * Math.abs(efecto);
      this.plan.falla = this.azar() < this.r.falla + dificil;
    }
  }

  contestar() {
    const { llega, falla, x: dondeX } = this.plan;
    this.plan = null;
    if (!llega) return;
    const p = posicion(this.tray, this.t - this.t0);
    this.x.rival = dondeX;
    const x = (this.azar() * 2 - 1) * this.r.abre;
    // Long rallies speed up a little, so they end.
    const T = this.r.vuelo * Math.max(0.82, 0.988 ** this.peloteo);
    const z = 0.72 + this.azar() * 0.35;
    let tray = tiro(p, { x, z }, T, (this.azar() - 0.3) * 0.5);
    if (falla) tray = this.azar() < 0.5 ? tiroALaRed(p, x) : tiro(p, { x, z: 1.65 }, T);
    this.lanzar('rival', tray);
    this.avisar('pega', { quien: 'rival', fuerza: 0.5, efecto: tray.efecto, lado: 0, calidad: 1 });
  }

  sacaRival() {
    const destino = { x: (this.azar() * 2 - 1) * this.r.abre, z: 0.75 + this.azar() * 0.25 };
    this.lanzar('rival', saque({ ...this.mano }, destino, this.r.vuelo * 0.78), true);
    this.avisar('pega', { quien: 'rival', fuerza: 0.3, efecto: 0, lado: 0, calidad: 1 });
  }

  anotar(quien) {
    this.puntos[quien]++;
    this.mejorPeloteo = Math.max(this.mejorPeloteo, this.peloteo);
    // What the one who lost it did wrong.
    const motivo = this.pego === quien ? (this.intento ?? 'pasó') : 'afuera';
    this.fase = 'punto';
    this.sigue = this.t + 1.6;
    this.plan = this.pega = this.cierre = null;
    this.olvidar();
    this.ultimo = { quien, motivo };
    this.avisar('punto', this.ultimo);
  }

  mover(dt) {
    moverPaletas(this, dt, this.r.humano ? ['yo', 'rival'] : ['yo']);
    if (this.r.humano) return;
    const suyo = this.plan ? this.plan.x : this.fase === 'saque' ? -0.2 : 0;
    const paso = this.r.corre * dt;
    this.x.rival += Math.min(paso, Math.max(-paso, suyo - this.x.rival));
  }
}
