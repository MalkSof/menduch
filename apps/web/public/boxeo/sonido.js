// Gloves, bell and crowd, all made on the spot.
import { Sonido as Base } from '../ping-pong/sonido.js';

export class Sonido extends Base {
  /** A burst of noise through a filter: air, leather or people. */
  soplo(hz, volumen, dura, { tipo = 'lowpass', sube = 0.005, q = 0.7 } = {}) {
    if (!this.c || this.mudo) return;
    const { c } = this;
    if (!this.ruido) {
      this.ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.ruido;
    f.type = tipo;
    f.frequency.value = hz;
    f.Q.value = q;
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(volumen, t + sube);
    g.gain.exponentialRampToValueAtTime(0.001, t + dura);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t, Math.random());
    s.stop(t + dura);
  }
  metido(fuerza) {
    this.toc(130 + fuerza * 40, 0.8, 0.16);
    this.soplo(1400 + fuerza * 900, 0.5 + fuerza * 0.4, 0.12);
    if (fuerza > 0.6) this.publico(0.12, 0.9);
  }
  bloqueado() {
    this.soplo(520, 0.55, 0.1);
    this.toc(95, 0.4, 0.09);
  }
  recibido() {
    this.toc(75, 0.9, 0.28);
    this.soplo(700, 0.8, 0.2);
  }
  aire() {
    this.soplo(900, 0.22, 0.2, { tipo: 'bandpass', sube: 0.06, q: 1.2 });
  }
  prepara() {
    this.toc(330, 0.16, 0.12, 'triangle');
  }
  campana(veces = 1) {
    for (let i = 0; i < veces; i++) {
      for (const [hz, v] of [
        [830, 0.3],
        [1245, 0.16],
        [2210, 0.1],
      ])
        this.toc(hz, v, 1.1, 'sine', i * 0.32);
    }
  }
  publico(volumen = 0.2, dura = 2.2) {
    this.soplo(1000, volumen, dura, { tipo: 'bandpass', sube: dura * 0.25, q: 0.5 });
  }
}
