// Reads a boxer in the bodies of the camera: which hand punches, whether they are covered and
// whether they lean out of the way. No DOM and no clock of its own, so it can be tested.
//
// Seen from the front, a punch towards the camera hardly moves in the picture and its depth is a
// guess. What does show is the elbow: it hangs under the shoulder while the hands are up, and rises
// to its height with every straight punch or hook. With the camera close and high, as on a laptop,
// it stays low, but the forearm that points at the camera suddenly looks short. And uppercuts keep
// the elbow low, but the hand flies up.
// Measured in arms (shoulder to elbow), so it does not matter how far or how tall the player is.
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const largo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const SUBE = 0.5; // elbow this little under the shoulder, in arms: it is punching
const SALTA = 0.18; // and it has to have come up this much just now
const BAJA = 0.15; // this much back down from its highest: ready for the next one
const CORTO = 0.55; // a forearm that points at the camera, in arms
const ACORTA = 0.28; // and how much it has to have shrunk just now
const RAPIDO = 3; // arms per second the hand must have reached
const GANCHO = 8; // upwards, for an uppercut
const MEMORIA = 200; // ms that a speed still counts
const DESCANSO = 340; // ms between two punches of the same hand
const PERDIDO = 400; // ms without seeing anybody before starting over
const MANOS = ['I', 'D'];

export class Gestos {
  /** @param {(g: { mano: 'I' | 'D', fuerza: number, t: number }) => void} golpe */
  constructor(golpe) {
    this.golpe = golpe;
    this.reiniciar();
  }
  reiniciar() {
    this.t = this.antes = null;
    this.brazo = 0;
    this.centro = null;
    this.tapado = this.visible = false;
    this.ladea = this.agacha = 0;
    this.m = { I: this.mano(), D: this.mano() };
  }
  mano() {
    return { listo: false, alto: 1, codo: 1, ante: 1, pasos: [], ultimo: -1e9 };
  }

  ver({ t, p }) {
    if (this.t !== null && t <= this.t) return;
    if (!p || p.hombroI.v < 0.5 || p.hombroD.v < 0.5) {
      this.visible = this.tapado = false;
      if (this.t !== null && t - this.t > PERDIDO) this.reiniciar();
      return;
    }
    if (this.t !== null && t - this.t > PERDIDO) this.reiniciar();
    const dt = this.t === null ? 0 : (t - this.t) / 1000;
    this.t = t;
    this.visible = true;
    const mide = Math.max(...MANOS.map((k) => largo(p[`hombro${k}`], p[`codo${k}`])));
    // The longest one lately: an arm pointing at the camera looks short.
    this.brazo = Math.max(mide, this.brazo * 0.9 ** dt, largo(p.hombroI, p.hombroD) * 0.5);
    this.cabeza(p, dt);
    for (const k of MANOS) this.medir(k, p, t, dt);
    this.tapado = MANOS.every((k) => this.cubre(p[`mano${k}`], p.nariz));
    for (const k of MANOS) this.buscar(k, p, t);
    this.antes = p;
  }

  /** A hand in front of the face or beside it. */
  cubre(mano, nariz) {
    const x = Math.abs(mano.x - nariz.x) / this.brazo;
    const y = (mano.y - nariz.y) / this.brazo;
    return x < 0.95 && y < 0.95 && y > -0.8;
  }

  /** How far the head is from where it usually is, in arms. */
  cabeza({ nariz }, dt) {
    const c = (this.centro ??= { x: nariz.x, y: nariz.y });
    this.ladea = (nariz.x - c.x) / this.brazo;
    this.agacha = (nariz.y - c.y) / this.brazo;
    const k = Math.min(1, dt * 0.5);
    c.x += (nariz.x - c.x) * k;
    c.y += (nariz.y - c.y) * k;
  }
  get esquiva() {
    return this.visible && (Math.abs(this.ladea) > 0.6 || this.agacha > 0.6);
  }

  medir(k, p, t, dt) {
    const m = this.m[k];
    m.codo = (p[`codo${k}`].y - p[`hombro${k}`].y) / this.brazo;
    m.ante = largo(p[`codo${k}`], p[`mano${k}`]) / this.brazo;
    if (!dt) return;
    // Against the head, so that walking or leaning is not a punch.
    const de = (q) => ({ x: q[`mano${k}`].x - q.nariz.x, y: q[`mano${k}`].y - q.nariz.y });
    const a = de(this.antes);
    const b = de(p);
    m.pasos.push({
      t,
      v: largo(a, b) / this.brazo / dt,
      sube: (a.y - b.y) / this.brazo / dt,
      codo: m.codo,
      ante: m.ante,
    });
    while (t - m.pasos[0].t > MEMORIA) m.pasos.shift();
  }

  /** How much lower `que` is than at its highest of the last moments. */
  cambio(m, que) {
    return Math.max(...m.pasos.map((q) => q[que])) - m[que];
  }

  buscar(k, p, t) {
    const m = this.m[k];
    const otra = this.m[k === 'I' ? 'D' : 'I'];
    m.alto = Math.min(m.alto, m.codo);
    if (!m.listo) {
      if (m.codo < m.alto + BAJA && m.codo < 0.8) return;
      if (t - m.ultimo < DESCANSO) return;
      m.listo = true;
      m.alto = m.codo;
    }
    if (m.pasos.length < 2) return;
    const v = Math.max(...m.pasos.map((q) => q.v));
    const sube = Math.max(...m.pasos.map((q) => q.sube));
    const mano = p[`mano${k}`];
    const y = (mano.y - p.nariz.y) / this.brazo;
    const salto = this.cambio(m, 'codo');
    const recto = m.codo < SUBE && salto > SALTA && v > RAPIDO;
    const punta = m.ante < CORTO && this.cambio(m, 'ante') > ACORTA && v > RAPIDO;
    const gancho = sube > GANCHO && m.codo < 0.75;
    // Reaching over the head or down to the waist is something else.
    if (!(recto || punta || gancho) || y < -1.1 || y > 1.7) return;
    m.listo = false;
    m.alto = m.codo;
    // Both arms doing the same is somebody covering up or lowering their hands, not two punches.
    const juntas = this.cambio(otra, 'codo') > 0.2 || this.cambio(otra, 'ante') > 0.25;
    if (juntas && t - otra.ultimo > MEMORIA * 2) return;
    m.ultimo = t;
    this.golpe({ mano: k, fuerza: lim((v - RAPIDO) / 11, 0, 1), t });
  }
}
