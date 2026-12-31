// The bounce, the ring, the net and the whistle, made on the spot from the ping pong's little synth.
import { Sonido as Base } from '../ping-pong/sonido.js';

export class Sonido extends Base {
  /** Air: the net, or a hand passing by. */
  soplo(hz, volumen, dura) {
    if (!this.c || this.mudo) return;
    const n = Math.floor(this.c.sampleRate * dura);
    const b = this.c.createBuffer(1, n, this.c.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = this.c.createBufferSource();
    const f = this.c.createBiquadFilter();
    const g = this.c.createGain();
    f.type = 'bandpass';
    f.frequency.value = hz;
    g.gain.value = volumen;
    s.buffer = b;
    s.connect(f).connect(g).connect(this.c.destination);
    s.start();
  }
  pique() {
    this.toc(120, 0.5, 0.11);
  }
  aviso() {
    this.toc(440, 0.25, 0.09, 'triangle');
    this.toc(440, 0.25, 0.09, 'triangle', 0.14);
  }
  esquiva() {
    this.soplo(900, 0.6, 0.22);
    this.toc(700, 0.2, 0.12, 'triangle', 0.08);
  }
  robo() {
    this.toc(170, 0.5, 0.16, 'triangle');
    this.toc(120, 0.4, 0.25, 'triangle', 0.12);
  }
  aro() {
    this.toc(310, 0.35, 0.22, 'triangle');
    this.toc(523, 0.15, 0.3);
  }
  adentro(limpia) {
    this.soplo(3200, limpia ? 0.9 : 0.5, 0.35);
    if (!limpia) this.toc(310, 0.2, 0.15, 'triangle');
    this.punto(true);
  }
  chicharra() {
    this.toc(233, 0.3, 0.8, 'sawtooth');
  }
}
