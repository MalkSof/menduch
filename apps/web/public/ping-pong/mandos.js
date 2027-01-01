// The controllers on the computer's side. A `Mando` is one player's place: it shows a code and
// whoever joins with it plays there, be it a phone next to the screen or a friend's computer.
import { abrirMesa, irAMesa } from '../comun/mesa.js';
import { porElServidor } from '../comun/online.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { fuerzaDe } from './golpe.js';

/** First number of what a computer sends. A phone starts with a direction, never over 1. */
const COMPU = 9;
const VIEJO = 450; // ms: a stroke reported later than this is no longer news

export class Mando {
  /**
   * `nombre`: whose place it is. `desconocido`: whoever comes is not a friend.
   * @param {string} nombre
   * @param {{ cambio: () => void, golpe: (g: any) => void, orden: () => void, codigo: (c: string) => void, error: (t: string) => void }} a
   * @param {boolean} [desconocido]
   */
  constructor(nombre, a, desconocido = false) {
    this.nombre = nombre;
    this.a = a;
    this.par = this.remoto = this.pronto = false;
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
    if (desconocido) porElServidor(this.enlace);
  }
  reiniciar() {
    this.golpe = this.orden = this.arriba = null;
    this.remoto = this.pronto = false; // `pronto`: the friend at the other screen can start
  }

  /** `fijo`: the code it has to have, in `/juntos/`. */
  abrir(fijo) {
    abrirMesa(this.enlace, this.nombre, {
      fijo,
      codigo: (c) => {
        this.a.codigo(c);
        this.a.error('');
      },
      mal: this.a.error,
    });
  }

  llega(d) {
    this.visto = performance.now();
    if (d[0] === COMPU) {
      const [, n, fuerza, efecto, lado, dif, orden, pronto = 1] = d;
      if (!this.remoto || this.pronto !== (pronto === 1)) {
        this.remoto = true;
        this.pronto = pronto === 1;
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
  constructor(codigo, a, desconocido = false) {
    this.codigo = codigo;
    this.g = { n: 0, fuerza: 0, efecto: 0, lado: 0, dif: 0 };
    this.orden = 0;
    this.pronto = () => true;
    this.enlace = new Enlace({
      par: (hay) => {
        a.cambio(hay);
        if (!hay) this.mesa.probar(); // they may be back in a moment
      },
      llega: (d) => a.llega(d),
    });
    if (desconocido) porElServidor(this.enlace);
    this.a = a;
    setInterval(() => this.mandar(), 60);
  }
  entrar() {
    this.mesa = irAMesa(this.enlace, this.codigo, { mal: this.a.error });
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
      const pronto = this.pronto() ? 1 : 0;
      this.enlace.mandar([
        COMPU,
        n,
        fuerza,
        efecto,
        lado,
        Math.round(dif * 1000),
        this.orden,
        pronto,
      ]);
    }
  }
}
