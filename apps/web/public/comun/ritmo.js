// A phone that cannot keep up draws fewer dots, and gets them back if it can.
import { Regulador } from '../vuelta-portena/fluidez.js';

export class Ritmo {
  /** `medir`: what the scene does when its size changes; it reads `px` from here. */
  constructor(medir) {
    const px = Math.min(devicePixelRatio, 2);
    this.regulador = new Regulador({
      px,
      alivio: 3, // dots are all there is to give up
      minimo: Math.min(px, 1),
      maximo: px,
      aplicar: medir,
    });
  }
  get px() {
    return this.regulador.px;
  }
  /** Draws, and keeps the time. */
  cuadro(dibujar) {
    const antes = performance.now();
    dibujar();
    const ahora = performance.now();
    this.regulador.cuadro(antes - (this.previo ?? antes), ahora - antes, true);
    this.previo = antes;
  }
}
