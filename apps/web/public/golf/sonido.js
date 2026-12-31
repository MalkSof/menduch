// The sounds of the course, made on the spot like the ones of the ping pong club.
import { Sonido as Base } from '../ping-pong/sonido.js';

export class Sonido extends Base {
  /** Air or water: noise through a filter that slides from one pitch to another. */
  soplo(desde, hasta, volumen, dura, demora = 0) {
    if (!this.c || this.mudo) return;
    const { c } = this;
    if (!this.ruido) {
      this.ruido = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime + demora;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.ruido;
    f.type = 'bandpass';
    f.frequency.setValueAtTime(desde, t);
    f.frequency.exponentialRampToValueAtTime(hasta, t + dura);
    g.gain.setValueAtTime(volumen, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dura);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t, Math.random() * 0.3);
    s.stop(t + dura);
  }
  golpe(fuerza, corto) {
    if (corto) {
      this.toc(1500, 0.3, 0.04, 'triangle');
      return;
    }
    this.soplo(700, 2600, 0.25 + fuerza * 0.4, 0.22);
    this.toc(1900, 0.5, 0.05, 'triangle');
    this.toc(420, 0.4, 0.07);
  }
  /** Ready, and at the mark. */
  listo() {
    this.toc(660, 0.18, 0.09, 'triangle');
  }
  marca() {
    this.toc(1180, 0.3, 0.1, 'triangle');
  }
  pique(suelo) {
    if (suelo === 'arena') this.soplo(1800, 500, 0.5, 0.25);
    else this.toc(210, 0.3, 0.08);
  }
  hojas() {
    this.soplo(3200, 1500, 0.4, 0.35);
  }
  agua() {
    this.soplo(900, 260, 0.8, 0.6);
    this.toc(300, 0.3, 0.25);
  }
  afuera() {
    this.toc(260, 0.25, 0.3, 'triangle');
  }
  hoyo() {
    [0, 0.07, 0.13].forEach((d, i) => this.toc(900 - i * 160, 0.35, 0.07, 'triangle', d));
    [523, 659, 784].forEach((f, i) => this.toc(f, 0.16, 0.22, 'triangle', 0.3 + i * 0.1));
  }
}
