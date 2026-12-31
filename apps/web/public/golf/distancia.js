// Playing with a friend who is somewhere else. Both computers keep the same round and the same list
// of shots; each one shows every shot by itself. Only what cannot be worked out travels: who swung,
// how, and where the ball ended up. Messages can get lost, so each side keeps saying how many shots
// it has and the other keeps sending the next one: that also brings a page that was reloaded up to date.
import { Enlace } from '../vuelta-portena/enlace.js';

const TIRO = 1;
const MARCHA = 2;
const CADA = 100; // ms
const FINES = ['quieta', 'hoyo', 'agua', 'afuera'];
const entre = (v, m) => Math.min(m, Math.max(-m, v));

export const contarTiro = (partida, n, t) => [
  TIRO,
  partida,
  n,
  t.fuerza,
  t.desvio,
  t.rumbo,
  t.x,
  t.z,
  FINES.indexOf(t.fin),
];
export const leerTiro = ([, , , fuerza, desvio, rumbo, x, z, fin]) => ({
  fuerza: Math.max(0, entre(fuerza, 1.1)),
  desvio: entre(desvio, 1),
  rumbo: entre(rumbo, 7),
  x: entre(x, 1000),
  z: entre(z, 1000),
  fin: FINES[fin] ?? 'quieta',
});

/** `partida` counts the rounds; 0 is nobody playing. Whoever invited decides when one starts. */
export class Cuaderno {
  constructor() {
    this.partida = 0;
    this.empezar(0);
    this.mira = this.atras = 0;
    this.suyo = null;
  }
  empezar(partida) {
    this.partida = partida;
    this.tiros = [];
    this.mira = this.atras = 0;
    this.listo = false;
  }
  /** What to say now: how things are here and, if they are missing a shot, that one. */
  mensajes() {
    const { partida, tiros, suyo } = this;
    const out = [[MARCHA, partida, tiros.length, this.mira, this.atras, this.listo ? 1 : 0]];
    if (partida && suyo?.partida === partida && suyo.tiros < tiros.length) {
      out.push(contarTiro(partida, suyo.tiros, tiros[suyo.tiros]));
    }
    return out;
  }
  llega(d) {
    if (d[0] === MARCHA) {
      const [, partida, tiros, mira, atras, listo] = d;
      this.suyo = { partida, tiros, mira, atras, listo: listo === 1 };
    } else if (d[0] === TIRO && d[1] === this.partida && d[2] === this.tiros.length) {
      this.tiros.push(leerTiro(d));
    }
  }
  /** They have shots that have not got here yet. */
  get falta() {
    return this.suyo?.partida === this.partida && this.suyo.tiros > this.tiros.length;
  }
}

export class Distancia {
  /**
   * `codigo`: the one of the invitation, or null to invite.
   * @param {{ cambio: () => void, llega: () => void, codigo?: (c: string) => void, error: (t: string) => void }} a
   */
  constructor(codigo, a) {
    this.a = a;
    this.codigo = codigo;
    this.par = false;
    this.c = new Cuaderno();
    this.enlace = new Enlace({
      par: (hay) => {
        this.par = hay;
        if (!hay) this.c.suyo = null;
        a.cambio();
      },
      llega: (d) => {
        this.c.llega(d);
        a.llega();
      },
    });
    this.enlace.llama = !codigo;
    setInterval(() => this.mandar(), CADA);
  }
  async abrir() {
    try {
      await this.enlace.conectar(async () => {
        try {
          if (this.codigo) {
            await this.enlace.pedir('join', { code: this.codigo });
            this.enlace.avisar(true);
          } else this.a.codigo((await this.enlace.pedir('open')).code);
          this.a.error('');
        } catch (e) {
          if (!this.enlace.directo) this.a.error(e.message);
        }
      });
    } catch {
      this.a.error('No hay conexión. Recargá la página.');
    }
  }
  mandar() {
    if (this.par) for (const m of this.c.mensajes()) this.enlace.mandar(m);
  }
  anotar(tiro) {
    this.c.tiros.push(tiro);
    this.mandar();
  }
}
