// The tape of a video: takes pictures and sound while somebody plays, keeps only the best moments
// and puts them together in an MP4. Everything happens in this browser and stays in its memory:
// nothing is uploaded. What is on each picture, and the buttons, are in video.js.

const PREVIA = 3; // seconds before a good moment: the move that led to it
const SIGUE = 1.7; // and after it
const MOMENTOS = 12; // how many are kept while playing
const COLA = 10; // the last seconds are always kept, in case nothing good happened
const TOPE = 22; // seconds of play in the video
const POCO = 8; // with less than this, the last seconds go in too
const JUNTA = 1.5; // moments closer than this are one; it has to be longer than a group
const GRUPO = 1; // seconds between whole pictures, where a cut can begin
const MUXER = '/assets/video/1/mp4-muxer.js'; // loaded only when there is a video to make
const CODECS = ['avc1.42001f', 'avc1.4d001f', 'avc1.64001f'];

const ventana = ({ t }) => [Math.max(0, t - PREVIA), t + SIGUE];
const mejores = (marcas) => marcas.toSorted((a, b) => b.vale - a.vale || b.t - a.t);

function juntar(trozos) {
  const r = [];
  for (const [a, b] of trozos.toSorted((x, y) => x[0] - y[0])) {
    const u = r.at(-1);
    if (u && a - u[1] < JUNTA) u[1] = Math.max(u[1], b);
    else r.push([a, b]);
  }
  return r;
}
const dura = (trozos) => trozos.reduce((s, [a, b]) => s + b - a, 0);

/**
 * The pieces of a match that go in its video, in order.
 * @param {{ t: number, vale: number }[]} marcas the good moments
 * @param {number} fin seconds the match took
 * @returns {[number, number][]}
 */
export function elegir(marcas, fin) {
  let va = [];
  for (const m of mejores(marcas)) {
    const [a, b] = ventana(m);
    const con = juntar([...va, [a, Math.min(b, fin)]]);
    // One that does not fit leaves its place to a shorter one.
    if (!va.length || dura(con) <= TOPE) va = con;
  }
  if (dura(va) < POCO) va = juntar([...va, [Math.max(0, fin - POCO), fin]]);
  return va;
}

const config = (codec, { ancho, alto, cps, bits }) => ({
  codec,
  width: ancho,
  height: alto,
  bitrate: bits,
  framerate: cps,
  latencyMode: 'realtime',
  avc: { format: 'avc' },
});
/** What this browser can make a video with that every network takes, or null. */
export async function comoGrabar(tamano) {
  if (!window.VideoEncoder || !window.VideoFrame) return null;
  for (const codec of CODECS) {
    try {
      const c = config(codec, tamano);
      if ((await VideoEncoder.isConfigSupported(c)).supported) return c;
    } catch {
      // This browser does not know that one.
    }
  }
  return null;
}

export class Cinta {
  /** @param {VideoEncoderConfig} como from `comoGrabar` */
  constructor(como) {
    this.como = como;
    this.grupos = []; // [{ t, cuadros: [{ t, d, clave }] }], each one begins with a whole picture
    this.sonido = []; // [{ t, d }]
    this.marcas = [];
    this.fallo = false;
    this.clave = -Infinity;
    this.e = new VideoEncoder({
      output: (c, meta) => this.guardar(c, meta),
      error: () => (this.fallo = true),
    });
    this.e.configure(como);
  }
  guardar(c, meta) {
    if (meta?.decoderConfig) this.meta = meta;
    const d = new Uint8Array(c.byteLength);
    c.copyTo(d);
    const t = c.timestamp / 1e6;
    const clave = c.type === 'key';
    if (clave) this.grupos.push({ t, cuadros: [] });
    this.grupos.at(-1)?.cuadros.push({ t, d, clave });
  }
  /** Room for one more picture: a slow device skips some instead of falling behind. */
  get lista() {
    return !this.fallo && this.e.encodeQueueSize < 3;
  }
  /** `t`: seconds of play. */
  cuadro(lienzo, t) {
    if (this.fallo) return;
    const f = new VideoFrame(lienzo, { timestamp: Math.round(t * 1e6) });
    const keyFrame = t - this.clave >= GRUPO;
    if (keyFrame) {
      this.clave = t;
      this.olvidar(t);
    }
    try {
      this.e.encode(f, { keyFrame });
    } catch {
      this.fallo = true;
    }
    f.close();
  }
  oir(d, t) {
    this.sonido.push({ d, t });
  }
  marcar(t, vale) {
    this.marcas.push({ t, vale });
    if (this.marcas.length > MOMENTOS) this.marcas = mejores(this.marcas).slice(0, MOMENTOS);
  }
  /** Lets go of everything that will not be in the video. */
  olvidar(t) {
    const quedan = [...this.marcas.map(ventana), [t - COLA, Infinity]];
    const sirve = (a, b) => quedan.some(([x, y]) => b > x && a < y);
    this.grupos = this.grupos.filter((g) => sirve(g.t, g.t + GRUPO * 1.5));
    this.sonido = this.sonido.filter((s) => sirve(s.t - GRUPO, s.t + GRUPO));
  }
  tirar() {
    if (this.e.state !== 'closed') this.e.close();
    this.grupos = [];
    this.sonido = [];
  }

  /**
   * The end: the best moments and then the closing pictures.
   * @param {number} fin when the match ended
   * @param {{ pintar: (k: number) => HTMLCanvasElement, dura: number, cps: number }} cierre
   * @param {number} hz of the sound
   * @returns {Promise<Blob | null>}
   */
  async armar(fin, cierre, hz) {
    const desde = fin + 1;
    this.clave = -Infinity; // the closing begins with a whole picture
    const n = Math.round(cierre.dura * cierre.cps);
    for (let i = 0; i < n && !this.fallo; i++) {
      this.cuadro(cierre.pintar(i / n), desde + i / cierre.cps);
      while (this.e.encodeQueueSize > 1 && !this.fallo) await new Promise((r) => setTimeout(r, 4));
    }
    if (this.fallo) return null;
    await this.e.flush();
    this.e.close();
    if (!this.meta) return null;

    const cuadros = [];
    const cortes = []; // where each piece goes: [from, to, place in the video]
    let t = 0;
    for (const [a, b] of [...elegir(this.marcas, fin), [desde, Infinity]]) {
      const suyos = this.grupos
        .filter((g, i) => g.t < b && (this.grupos[i + 1]?.t ?? Infinity) > a)
        .filter((g) => b === Infinity || g.t < desde)
        .flatMap((g) => g.cuadros)
        .filter((c) => c.t < b);
      if (!suyos.length) continue;
      const empieza = t;
      suyos.forEach((c, i) => {
        const falta = (suyos[i + 1]?.t ?? c.t + 1 / cierre.cps) - c.t;
        const largo = Math.min(1, falta);
        cuadros.push({ ...c, t, largo });
        t += largo;
      });
      if (b !== Infinity) cortes.push([suyos[0].t, suyos.at(-1).t, empieza]);
    }
    if (!cuadros.length) return null;
    const audio = hz ? await codificar(mezclar(this.sonido, cortes, t, hz), hz) : null;

    const { Muxer, ArrayBufferTarget } = await import(/* @vite-ignore */ MUXER);
    const target = new ArrayBufferTarget();
    const m = new Muxer({
      target,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
      video: { codec: 'avc', width: this.como.width, height: this.como.height },
      ...(audio && { audio: { codec: 'aac', numberOfChannels: 1, sampleRate: hz } }),
    });
    cuadros.forEach((c, i) => {
      const tipo = c.clave ? 'key' : 'delta';
      m.addVideoChunkRaw(c.d, tipo, c.t * 1e6, c.largo * 1e6, i ? undefined : this.meta);
    });
    for (const [c, meta] of audio ?? []) m.addAudioChunk(c, meta);
    m.finalize();
    return new Blob([target.buffer], { type: 'video/mp4' });
  }
}

/** The sound of the chosen pieces, each one in its place. */
export function mezclar(sonido, cortes, total, hz) {
  const todo = new Float32Array(Math.ceil(total * hz));
  const suave = Math.round(hz * 0.02); // the ends of a piece fade, or they would click
  for (const [a, b, en] of cortes) {
    const desde = Math.round(en * hz);
    const hasta = Math.min(todo.length, desde + Math.round((b - a) * hz));
    let sigue = null;
    for (const { t, d } of sonido) {
      let i = desde + Math.round((t - a) * hz);
      // Blocks come one after the other: how late each message got here does not count.
      if (sigue !== null && Math.abs(i - sigue) < hz * 0.08) i = sigue;
      sigue = i + d.length;
      for (let k = Math.max(0, desde - i); k < d.length && i + k < hasta; k++) {
        const borde = Math.min(1, (i + k - desde) / suave, (hasta - i - k) / suave);
        todo[i + k] = d[k] * borde;
      }
    }
  }
  return todo;
}

/** AAC, the sound every phone plays. Without it the video is silent. */
async function codificar(datos, hz) {
  const como = { codec: 'mp4a.40.2', sampleRate: hz, numberOfChannels: 1, bitrate: 128_000 };
  try {
    if (!(await AudioEncoder.isConfigSupported(como)).supported) return null;
    const sale = [];
    const e = new AudioEncoder({ output: (c, meta) => sale.push([c, meta]), error: () => {} });
    e.configure(como);
    for (let i = 0; i < datos.length; i += hz) {
      const data = datos.slice(i, i + hz);
      const a = new AudioData({
        format: 'f32-planar',
        sampleRate: hz,
        numberOfFrames: data.length,
        numberOfChannels: 1,
        timestamp: Math.round((i / hz) * 1e6),
        data,
      });
      e.encode(a);
      a.close();
    }
    await e.flush();
    e.close();
    return sale.length ? sale : null;
  } catch {
    return null;
  }
}
