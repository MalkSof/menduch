// The ball, the net, the whistle and the stands, all made on the spot.
import { Sonido as Base } from '../boxeo/sonido.js';

export class Sonido extends Base {
  cabezazo(calidad = 0.5) {
    this.toc(210 + calidad * 60, 0.7, 0.09, 'triangle');
    this.soplo(1500, 0.3 + calidad * 0.3, 0.07);
  }
  atajada() {
    this.soplo(620, 0.8, 0.12);
    this.toc(110, 0.6, 0.12);
  }
  palo() {
    this.toc(520, 0.5, 0.5);
    this.toc(1290, 0.2, 0.4);
  }
  gol(mio) {
    this.soplo(2600, 0.3, 0.3, { tipo: 'bandpass' });
    this.publico(mio ? 0.5 : 0.25, mio ? 3 : 1.6);
    this.punto(mio);
  }
  silbato() {
    for (const d of [0, 0.17]) {
      this.toc(2350, 0.12, d ? 0.35 : 0.13, 'square', d);
      this.toc(2480, 0.1, d ? 0.35 : 0.13, 'sine', d);
    }
  }
}
