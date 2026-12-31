// The controllers on the computer's side. A `Mando` is one fighter's place: it shows a code and
// whoever joins with it fights there, be it a phone next to the screen or a friend's computer.
import { abrirMesa, irAMesa } from '../comun/mesa.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { hoja } from './espada.js';

/** First number of what a computer sends. A phone starts with a quaternion, never over 1. */
const COMPU = 9;
const VIEJO = 450; // ms: an attack reported later than this is no longer news

export class Mando {
  /**
   * `nombre`: whose place it is.
   * @param {string} nombre
   * @param {{ cambio: () => void, golpe: (g: any) => void, orden: () => void, codigo: (c: string) => void, error: (t: string) => void }} a
   */
  constructor(nombre, a) {
    this.nombre = nombre;
    this.a = a;
    this.par = this.remoto = false;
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
    this.golpe = this.orden = this.q = this.hoja = null;
    this.remoto = false;
  }

  abrir() {
    abrirMesa(this.enlace, this.nombre, {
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
      // [9, tip x, y, z, attack number, kind, strength, ms ago, order number]
      const [, x, y, z, n, tipo, fuerza, hace, orden] = d;
      if (x || y || z) this.hoja = { x, y, z };
      if (!this.remoto) {
        this.remoto = true;
        this.a.cambio();
      }
      this.anotar(n, orden, hace, { tipo, fuerza });
      return;
    }
    // [quaternion x, y, z, w, attack number, peak speed, kind, ms ago, order number]
    const [x, y, z, w, n, pico, tipo, hace, orden] = d;
    if (x || y || z || w) {
      this.q = { x, y, z, w };
      this.hoja = hoja(this.q);
    }
    const fuerza = Math.min(1, Math.max(0.1, (pico - 6) / 14));
    this.anotar(n, orden, hace, { tipo, fuerza });
  }
  /** Every message repeats the last attack and order, so losing one message loses nothing. */
  anotar(n, orden, hace, g) {
    if (this.golpe !== null && n !== this.golpe && hace < VIEJO) {
      this.a.golpe({ ...g, edad: hace / 1000 });
    }
    this.golpe = n;
    if (this.orden !== null && orden !== this.orden) this.a.orden();
    this.orden = orden;
  }

  /** `que`: 1 swords met, 2 their point, 3 the other's. The phone buzzes and rings. */
  avisar(que, ms) {
    this.nAviso++;
    this.que = que;
    this.ms = ms;
  }
  /** `lado`: which half of a shared screen is theirs, 1 left, 2 right, or 0. */
  contar(estado, mios, suyos, lado) {
    if (this.par) this.enlace.mandar([estado, mios, suyos, this.nAviso, this.que, this.ms, lado]);
  }
}

/** The friend's computer: joins somebody else's duel with the code of the invitation. */
export class Visita {
  constructor(codigo, a) {
    this.codigo = codigo;
    this.g = { n: 0, tipo: 0, fuerza: 0, t: 0 };
    this.hoja = { x: 0, y: 0, z: 1 };
    this.orden = 0;
    this.enlace = new Enlace({
      par: (hay) => {
        a.cambio(hay);
        if (!hay) this.mesa.probar(); // they may be back in a moment
      },
      llega: (d) => a.llega(d),
    });
    this.a = a;
    setInterval(() => this.mandar(), 40);
  }
  entrar() {
    this.mesa = irAMesa(this.enlace, this.codigo, { mal: this.a.error });
  }
  golpe({ tipo, fuerza, edad }) {
    this.g = { n: this.g.n + 1, tipo, fuerza, t: performance.now() - edad * 1000 };
    this.mandar();
  }
  ordenar() {
    this.orden++;
    this.mandar();
  }
  mandar() {
    if (!this.enlace.par) return;
    const { n, tipo, fuerza, t } = this.g;
    const { x, y, z } = this.hoja;
    const hace = Math.min(9999, Math.round(performance.now() - t));
    this.enlace.mandar([COMPU, x, y, z, n, tipo, fuerza, hace, this.orden]);
  }
}
