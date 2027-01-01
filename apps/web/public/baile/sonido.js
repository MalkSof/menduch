// The music and the clock of the dance: everything on the screen asks here what second of the song it
// is. Also the cheers and the bells of a good step, made on the spot.
import { Sonido as Base } from '../boxeo/sonido.js';

export class Sonido extends Base {
  piezas = new Map();
  suena = null; // { fuente, desde, tema }
  /** Brings a song. Without network or without sound, the dance goes on with the clock alone. */
  cargar(tema) {
    if (!this.piezas.has(tema.id)) {
      const p = (async () => {
        const r = await fetch(tema.musica);
        if (!r.ok) throw new Error(`${r.status}`);
        return this.c.decodeAudioData(await r.arrayBuffer());
      })();
      this.piezas.set(tema.id, p);
      p.catch(() => this.piezas.delete(tema.id)); // so that it can be tried again
    }
    return this.piezas.get(tema.id);
  }
  /** From the second `t` of the song, that can be before it begins. */
  async poner(tema, t) {
    this.cortar();
    const turno = (this.turno = {});
    const pieza = await this.cargar(tema).catch(() => null);
    if (turno !== this.turno) return false;
    const { c } = this;
    if (c && c.state !== 'running') {
      await Promise.race([c.resume(), new Promise((r) => setTimeout(r, 400))]).catch(() => null);
      if (turno !== this.turno) return false;
    }
    // A context that the browser keeps asleep has a clock that does not move.
    const ahora = c?.state === 'running' ? () => c.currentTime : () => performance.now() / 1000;
    const desde = ahora() - t + 0.05;
    this.suena = { ahora, desde, fuente: null, atraso: c?.outputLatency || c?.baseLatency || 0 };
    if (c?.state !== 'running') {
      this.suena.atraso = 0;
      return true;
    }
    if (pieza) {
      const f = (this.suena.fuente = c.createBufferSource());
      const g = (this.musica = c.createGain());
      g.gain.value = this.mudo ? 0 : 1;
      f.buffer = pieza;
      f.connect(g).connect(this.salida);
      f.start(Math.max(0, desde), Math.max(0, t));
    }
    return true;
  }
  cortar() {
    this.turno = null;
    try {
      this.suena?.fuente?.stop();
    } catch {
      // It had not begun.
    }
    this.suena = null;
  }
  /** The second of the song that is being heard, or null. */
  get tiempo() {
    const s = this.suena;
    return s && s.ahora() - s.desde - s.atraso;
  }
  callar(si) {
    this.mudo = si;
    if (this.musica) this.musica.gain.value = si ? 0 : 1;
  }
  /** `vale`: 1 to 3. */
  bien(vale) {
    const notas = [[880], [880, 1175], [1047, 1319, 1568]][vale - 1];
    notas.forEach((hz, i) => this.toc(hz, 0.1, 0.22, 'triangle', i * 0.06));
    if (vale > 2) this.publico(0.12, 1);
  }
}
