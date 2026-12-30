// The knock of the ball, the net and the cheers, all made on the spot. The phone uses it too.
export class Sonido {
  arrancar() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.c ||= new C();
    this.c.resume();
  }
  toc(hz, volumen, dura = 0.05, tipo = 'sine', demora = 0) {
    if (!this.c || this.mudo) return;
    const t = this.c.currentTime + demora;
    const o = this.c.createOscillator();
    const g = this.c.createGain();
    o.type = tipo;
    o.frequency.setValueAtTime(hz, t);
    o.frequency.exponentialRampToValueAtTime(hz * 0.72, t + dura);
    g.gain.setValueAtTime(volumen, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dura);
    o.connect(g).connect(this.c.destination);
    o.start(t);
    o.stop(t + dura);
  }
  paleta(fuerza = 0.5) {
    this.toc(820 + fuerza * 260, 0.35 + fuerza * 0.4, 0.07, 'triangle');
    this.toc(330, 0.3, 0.05);
  }
  mesa() {
    this.toc(1250, 0.35, 0.045);
  }
  red() {
    this.toc(190, 0.4, 0.14, 'triangle');
  }
  piso() {
    this.toc(620, 0.14, 0.05);
  }
  punto(mio) {
    (mio ? [660, 880] : [330, 262]).forEach((f, i) =>
      this.toc(f, 0.16, 0.2, 'triangle', 0.1 + i * 0.11),
    );
  }
  final(gano) {
    (gano ? [523, 659, 784, 1047] : [392, 349, 330, 262]).forEach((f, i) =>
      this.toc(f, 0.2, 0.34, 'triangle', i * 0.16),
    );
  }
}
