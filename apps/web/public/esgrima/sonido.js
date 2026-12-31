// Steel, air and cheers, all made on the spot. The phone uses it too.
import { Sonido as Base } from '../ping-pong/sonido.js';

export class Sonido extends Base {
  /** Filtered noise that sweeps from one pitch to another. */
  soplo(de, a, volumen, dura) {
    if (!this.c || this.mudo) return;
    const { c } = this;
    if (!this.ruido) {
      this.ruido = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
      const d = this.ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = c.currentTime;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.ruido;
    f.type = 'bandpass';
    f.Q.value = 1.6;
    f.frequency.setValueAtTime(de, t);
    f.frequency.exponentialRampToValueAtTime(a, t + dura);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(volumen, t + dura * 0.35);
    g.gain.exponentialRampToValueAtTime(0.001, t + dura);
    s.connect(f).connect(g).connect(c.destination);
    s.start(t);
    s.stop(t + dura);
  }
  aire(fuerza = 0.5) {
    this.soplo(500, 1500 + fuerza * 1500, 0.25 + fuerza * 0.3, 0.2);
  }
  /** Steel rings at pitches that do not agree with each other. */
  choque(volumen = 1) {
    for (const [hz, v, dura] of [
      [2130, 0.2, 0.5],
      [3170, 0.14, 0.42],
      [4620, 0.1, 0.3],
      [1240, 0.16, 0.16],
    ]) {
      this.toc(hz * (0.96 + Math.random() * 0.08), v * volumen, dura, 'triangle');
    }
    this.soplo(5000, 2500, 0.4 * volumen, 0.06);
  }
  toque() {
    this.toc(150, 0.6, 0.18, 'triangle');
    this.soplo(900, 300, 0.5, 0.12);
  }
  alerta() {
    this.toc(520, 0.12, 0.12, 'triangle');
  }
}
