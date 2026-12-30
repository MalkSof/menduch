// The controllers on the computer's side. A `Mando` is one player's place: it shows a code and
// whoever joins with it plays there, be it a phone next to the screen or a friend's computer.
import { Enlace } from '../vuelta-portena/enlace.js';
import { fuerzaDe } from './golpe.js';

/** First number of what a computer sends. A phone starts with a direction, never over 1. */
const COMPU = 9;
const VIEJO = 450; // ms: a stroke reported later than this is no longer news

export class Mando {
  /** @param {{ cambio: () => void, golpe: (g: any) => void, orden: () => void, codigo: (c: string) => void, error: (t: string) => void }} a */
  constructor(a) {
    this.a = a;
    this.par = this.remoto = false;
    this.arriba = null;
    this.visto = 0;
    this.nAviso = this.que = this.ms = 0;
    this.reiniciar();
    this.enlace = new Enlace({
      par: (hay) => {
        this.par = hay;
        this.visto = performance.now();
        this.reiniciar();
        a.cambio();
      },
      llega: (d) => this.llega(d),
    });
    this.enlace.llama = true;
  }
  reiniciar() {
    this.golpe = this.orden = this.arriba = null;
    this.remoto = false;
  }

  async abrir() {
    try {
      await this.enlace.conectar(async () => {
        try {
          this.a.codigo((await this.enlace.pedir('open')).code);
          this.a.error('');
        } catch (e) {
          this.a.error(e.message);
        }
      });
    } catch {
      this.a.error('No hay conexión con el servidor. Recargá la página.');
    }
  }

  llega(d) {
    this.visto = performance.now();
    if (d[0] === COMPU) {
      const [, n, fuerza, efecto, lado, dif, orden] = d;
      if (!this.remoto) {
        this.remoto = true;
        this.a.cambio();
      }
      this.anotar(n, orden, () => ({ fuerza, efecto, lado, dif: dif / 1000 }));
      return;
    }
    // [up x, y, z, stroke number, peak speed, spin, side, ms ago, order number]
    const [x, y, z, n, pico, efecto, lado, hace, orden] = d;
    if (x || y || z) this.arriba = { x, y, z };
    this.anotar(n, orden, () =>
      hace < VIEJO ? { fuerza: fuerzaDe(pico), efecto, lado, edad: hace / 1000 } : null,
    );
  }
  /** Every message repeats the last stroke and order, so losing one message loses nothing. */
  anotar(n, orden, leer) {
    if (this.golpe !== null && n !== this.golpe) {
      const g = leer();
      if (g) this.a.golpe(g);
    }
    this.golpe = n;
    if (this.orden !== null && orden !== this.orden) this.a.orden();
    this.orden = orden;
  }

  /** `que`: 1 they hit it, 2 their point, 3 the other's. The phone buzzes and knocks. */
  avisar(que, ms) {
    this.nAviso++;
    this.que = que;
    this.ms = ms;
  }
  contar(estado, mios, suyos) {
    if (this.par) this.enlace.mandar([estado, mios, suyos, this.nAviso, this.que, this.ms]);
  }
}

/** The friend's computer: joins somebody else's table with the code of the invitation. */
export class Visita {
  constructor(codigo, a) {
    this.codigo = codigo;
    this.g = { n: 0, fuerza: 0, efecto: 0, lado: 0, dif: 0 };
    this.orden = 0;
    this.enlace = new Enlace({ par: (hay) => a.cambio(hay), llega: (d) => a.llega(d) });
    this.a = a;
    setInterval(() => this.mandar(), 60);
  }
  async entrar() {
    try {
      await this.enlace.conectar(async () => {
        try {
          await this.enlace.pedir('join', { code: this.codigo });
          this.enlace.avisar(true);
        } catch (e) {
          if (!this.enlace.directo) this.a.error(e.message);
        }
      });
    } catch {
      this.a.error('No hay conexión con el servidor. Recargá la página.');
    }
  }
  golpe(g) {
    this.g = { ...g, n: this.g.n + 1 };
    this.mandar();
  }
  ordenar() {
    this.orden++;
    this.mandar();
  }
  mandar() {
    const { n, fuerza, efecto, lado, dif } = this.g;
    if (this.enlace.par) {
      this.enlace.mandar([COMPU, n, fuerza, efecto, lado, Math.round(dif * 1000), this.orden]);
    }
  }
}
