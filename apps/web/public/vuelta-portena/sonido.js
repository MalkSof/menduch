// Todo sintetizado: motor, gomas, golpes y un tango electronico de fondo.
export class Sonido {
  arrancar() {
    if (this.c) { this.c.resume(); this.silencio(false); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.c = new C(), m = this.m = c.createGain(); m.gain.value = .5; const k = c.createDynamicsCompressor(); m.connect(k).connect(c.destination); this.k = k;
    const f = this.f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; this.gm = c.createGain(); this.gm.gain.value = 0; f.connect(this.gm).connect(m);
    this.os = [[1, 'sawtooth', .34], [.5, 'square', .26], [1.505, 'sawtooth', .12]].map(([r, t, g]) => { const o = c.createOscillator(), a = c.createGain(); o.type = t; a.gain.value = g; o.connect(a).connect(f); o.start(); return [o, r]; });
    const n = c.createBuffer(1, c.sampleRate, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.ru = n;
    const lazo = (tipo, fr, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; b.type = tipo; b.frequency.value = fr; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(m); s.start(); return g; };
    this.go = lazo('bandpass', 1150, 5); this.ra = lazo('bandpass', 2100, 1.2); this.vi = lazo('lowpass', 700, .3); this.tu = lazo('highpass', 2600, .5);
    this.gt = c.createGain(); this.gt.gain.value = .3; this.gt.connect(m); this.suena = true; this.paso = 0; this.prox = c.currentTime + .1; this.reloj = setInterval(() => this.tango(), 60); if (this.moja) this.llover(true);
  }
  salida() { if (!this.c?.createMediaStreamDestination) return null; if (this.sal) this.k.disconnect(this.sal); const d = this.sal = this.c.createMediaStreamDestination(); this.k.connect(d); return d.stream; } // para grabar el video
  silencio(v) { if (this.c) v ? this.c.suspend() : this.c.resume(); }
  musica() { if (!this.c) return false; this.suena = !this.suena; this.gt.gain.setTargetAtTime(this.suena ? .3 : 0, this.c.currentTime, .1); return this.suena; }
  motor(v, gas, patina, turbo, off, roza) {
    if (!this.c) return; const t = this.c.currentTime, cam = [0, .16, .32, .52, .76, 1.4]; let i = 0; while (v > cam[i + 1] && i < 4) i++;
    const rpm = .32 + .68 * Math.min(1, (v - cam[i] * .55) / (cam[i + 1] - cam[i] * .55)), hz = 42 + rpm * 118;
    for (const [o, r] of this.os) o.frequency.setTargetAtTime(hz * r, t, .035);
    this.f.frequency.setTargetAtTime(260 + rpm * 900 + gas * 900, t, .05); this.gm.gain.setTargetAtTime(off ? 0 : .1 + gas * .11, t, .06);
    this.ra.gain.setTargetAtTime(roza && !off ? .2 : 0, t, .03); this.go.gain.setTargetAtTime(patina && !off ? .16 : 0, t, .05); this.vi.gain.setTargetAtTime(off ? 0 : v * v * .22, t, .1); this.tu.gain.setTargetAtTime(turbo && !off ? .07 : 0, t, .05);
  }
  nota(f, t, d, g, tipo = 'sawtooth', corte = 1800, dest = this.gt) { const c = this.c, o = c.createOscillator(), a = c.createGain(), b = c.createBiquadFilter(); o.type = tipo; o.frequency.value = f; b.type = 'lowpass'; b.frequency.value = corte; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .015); a.gain.setTargetAtTime(0, t + d * .6, d * .22); o.connect(b).connect(a).connect(dest); o.start(t); o.stop(t + d * 2); }
  soplo(t, d, g, fr, dest = this.gt) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.ru; b.type = 'bandpass'; b.frequency.value = fr; a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(a).connect(dest); s.start(t, Math.random() * .5, d); }
  golpe(f, contra) { // chapa, hormigon o cartón: cada cosa suena distinto y mas fuerte cuanto mas rapido
    if (!this.c || f < .4) return; const t = this.c.currentTime; if (t - (this.ug || 0) < .07 && f < (this.uf || 0)) return; this.ug = t; this.uf = f; const g = Math.min(.95, .07 + f * .045), m = this.m;
    if (contra === 'cosa') { this.soplo(t, .13, g * 1.4, 900, m); this.nota(150, t, .06, g * .7, 'triangle', 900, m); return; }
    this.soplo(t, .1 + f * .016, g, contra === 'pared' ? 330 : 620, m); this.nota(contra === 'pared' ? 52 : 68, t, .1 + f * .01, g, 'sine', 400, m);
    if (contra === 'auto' || f > 6) for (const h of [311, 487, 733, 1190]) this.nota(h * (.94 + Math.random() * .12), t + Math.random() * .02, .05 + f * .006, g * .13, 'square', 3200, m); // chapa
    if (f > 9) { this.soplo(t + .03, .5, g * .5, 5200, m); for (let i = 0; i < 7; i++) this.nota(2600 + Math.random() * 3800, t + .05 + Math.random() * .4, .03, .05, 'triangle', 9000, m); } // vidrios
  }
  alarma() { if (!this.c) return; const t = this.c.currentTime + .5; for (let i = 0; i < 10; i++) this.nota(i % 2 ? 690 : 980, t + i * .19, .15, .045, 'square', 2400, this.m); } // la alarma del auto chocado
  llover(v) { this.moja = v; if (!this.c) return; if (v && !this.lm) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = this.lm = c.createGain(); s.buffer = this.ru; s.loop = true; b.type = 'highpass'; b.frequency.value = 1400; g.gain.value = 0; s.connect(b).connect(g).connect(this.m); s.start(); } this.lm?.gain.setTargetAtTime(v ? .055 : 0, this.c.currentTime, .4); }
  // cada barrio suena distinto: pajaros en los bosques, bocinas en el centro, la tribuna en Nunez y la campana del tranvia en Caballito
  barrio(id, dt, hora) {
    if (!this.c || (this.eb = (this.eb ?? 3) - dt) > 0) return; this.eb = 3.5 + Math.random() * 5; const t = this.c.currentTime, m = this.m, r = Math.random;
    const pajaros = () => { const b = 2600 + r() * 1200; for (let i = 0; i < 4 + r() * 4; i++) this.nota(b * (1 + .16 * (i % 2)) + r() * 200, t + i * .11, .04, .028, 'sine', 9000, m); }, bocina = () => { const f = 330 + r() * 130, n = 1 + (r() * 2.4 | 0); for (let i = 0; i < n; i++) for (const k of [1, 1.26]) this.nota(f * k, t + i * .24, .15, .032, 'square', 1500, m); };
    const tribuna = () => { this.soplo(t, 2.6, .1, 720, m); for (const [i, d] of [0, .5, 1, 1.25, 1.5].entries()) this.nota(58, t + d, .12, .16 - i * .01, 'sine', 300, m); }, campana = () => { for (const d of [0, .34]) for (const [k, g] of [[1, .06], [2.4, .03], [4.1, .014]]) this.nota(820 * k, t + d, .5, g, 'sine', 9000, m); };
    ({ palermo: hora === 'noche' ? bocina : pajaros, recoleta: pajaros, nunez: tribuna, caballito: r() < .5 ? campana : bocina, belgrano: r() < .5 ? pajaros : bocina, devoto: pajaros, delparque: r() < .6 ? pajaros : bocina, paternal: tribuna, retiro: r() < .3 ? campana : bocina }[id] || bocina)();
  }
  bocinazo(grave) { if (!this.c) return; const t = this.c.currentTime; if (t - (this.ub || -9) < .5) return; this.ub = t; for (const f of grave ? [196, 247] : [392, 494]) this.nota(f, t, .34, .11, 'square', 1500, this.m); }
  pasada(lado, bocina) { // el viento del que pasa pegado, y a veces la puteada
    if (!this.c) return; const t = this.c.currentTime; this.soplo(t, .28, .3, 520, this.m); this.soplo(t + .05, .3, .16, 1500, this.m); if (bocina || Math.random() < .35) this.bocinazo(bocina);
  }
  aleteo() { if (this.c) for (let i = 0; i < 9; i++) this.soplo(this.c.currentTime + i * .055 + Math.random() * .03, .05, .1 - i * .008, 900 + Math.random() * 700, this.m); }
  envion(n) { if (!this.c) return; const t = this.c.currentTime; this.soplo(t, .35 + n * .12, .22 + n * .06, 1500 + n * 500, this.m); [0, 4, 7, 12].slice(0, n + 1).forEach((k, i) => this.nota(392 * 2 ** (k / 12), t + i * .045, .12, .13, 'triangle', 4000, this.m)); }
  estallido() { if (!this.c || this.c.state !== 'running') return; const t = this.c.currentTime + .25; this.soplo(t, .5, .1, 260, this.m); this.soplo(t + .15, .6, .035, 4200, this.m); }
  bip(v) { if (this.c) this.nota(v ? 880 : 440, this.c.currentTime, v ? .5 : .18, .25, 'square', 2500, this.m); }
  mate() { if (this.c) [660, 880, 1320].forEach((f, i) => this.nota(f, this.c.currentTime + i * .06, .14, .16, 'triangle', 4000, this.m)); }
  fanfarria(p) { if (this.c) (p <= 3 ? [440, 554, 659, 880] : [440, 415, 392, 330]).forEach((f, i) => this.nota(f, this.c.currentTime + i * .16, .4, .2, 'sawtooth', 2400, this.m)); }
  tango() { // marcato en cuatro, La menor, con sincopa y bandoneon
    const c = this.c; if (c.state !== 'running') return; const s = 60 / 124 / 2; if (this.prox < c.currentTime - .3) this.prox = c.currentTime + .05;
    const ac = [[57, 60, 64], [57, 60, 64], [50, 57, 65], [50, 57, 65], [52, 56, 62], [52, 56, 62], [57, 60, 64], [52, 56, 62]], hz = (n) => 440 * 2 ** ((n - 69) / 12);
    const mel = [76, 0, 75, 76, 0, 72, 69, 0, 0, 72, 71, 69, 68, 0, 69, 0, 77, 0, 76, 77, 0, 74, 69, 0, 0, 74, 72, 71, 69, 0, 74, 0, 76, 0, 74, 72, 71, 0, 68, 0, 0, 71, 72, 74, 76, 0, 68, 0, 69, 0, 72, 76, 81, 0, 80, 0, 76, 0, 74, 0, 71, 0, 68, 0];
    while (this.prox < c.currentTime + .25) {
      const p = this.paso % 64, a = ac[p >> 3], t = this.prox, q = p % 8, forma = (this.paso >> 6) % 3;
      if (q % 2 === 0) { this.nota(hz(a[q % 4 ? 2 : 0] - 24), t, s * 1.3, .5, 'triangle', 600); if (this.paso > 63) this.soplo(t, .05, .12, 90 + 60 * (q % 4)); }
      if (q === 0 || q === 3 || q === 6) for (const n of a) this.nota(hz(n), t, s * .8, .075, 'sawtooth', 1500);
      if (this.paso > 63) this.soplo(t, .03, q % 2 ? .09 : .04, 7000);
      if (forma !== 0 && mel[p]) { this.nota(hz(mel[p]), t, s * 1.5, .1, 'sawtooth', 2300); this.nota(hz(mel[p]) * 1.006, t, s * 1.5, .07, 'square', 1800); }
      this.paso++; this.prox += s;
    }
  }
}
