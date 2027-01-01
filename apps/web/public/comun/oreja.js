// Hears what the game plays, for the video (cinta.js). Runs next to the sound, not on the page.
const LARGO = 2048;

class Oreja extends AudioWorkletProcessor {
  constructor() {
    super();
    this.nuevo();
  }
  nuevo() {
    this.d = new Float32Array(LARGO);
    this.n = 0;
  }
  process([entra]) {
    if (!this.n) this.t = currentTime;
    const izq = entra[0];
    // With nothing playing there is no channel at all: it is silence.
    if (izq) {
      const der = entra[1] ?? izq;
      for (let i = 0; i < izq.length; i++) this.d[this.n + i] = (izq[i] + der[i]) / 2;
    }
    this.n += izq?.length ?? 128;
    if (this.n >= LARGO) {
      this.port.postMessage({ t: this.t, d: this.d }, [this.d.buffer]);
      this.nuevo();
    }
    return true;
  }
}
registerProcessor('oreja', Oreja);
