// From the points of a body seen by the camera to golf swings. Knows nothing about cameras, so it
// can be tested. Bodies come from ../camara/camara.js: { t, p }, mirrored, in picture heights.
//
// The player faces the camera with both hands together and hanging: that is the address. What counts
// is the angle of the hands round the middle of the shoulders, 0 hanging and half a turn over the
// head. They go up on either side, and the swing is the moment they come back down through the
// address. As with the phone, how far back they went is the power, never the speed.
import { ATRAS, BUSCA, LISTO, SIGUE } from './swing.js';

/** How far back is a full swing with the body, in radians. */
const LLENO = { corto: 1.5, largo: 2.1 };
const MINIMO = {
  corto: { atras: 0.15, rapidez: 0.35 },
  largo: { atras: 0.35, rapidez: 1.5 },
};
const SUAVE = 35; // ms: smooths the trembling of the points, hardly the swing
const CALMA = 300; // ms still before the club is ready
const QUIETO = 0.16; // rad the hands may tremble meanwhile
const ABAJO = 0.3; // rad away from hanging straight that is still an address
const MEMORIA = 900; // ms: the top of the swing is the highest point of this last while
const OLVIDO = 700; // ms without a body before starting over
const se = (p) => !!p && p.v > 0.3;
const medio = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const entre = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Cuerpo {
  /** @param {(g: { t: number, fuerza: number }) => void} alPegar */
  constructor(alPegar = () => {}) {
    this.alPegar = alPegar;
    this.corto = false;
    this.borrar();
  }
  borrar() {
    this.visto = -Infinity;
    this.escala = 0;
    this.t = null;
    this.desde = 0; // since when a hand is up
    /** What to fix before playing: null, 'nadie' or 'cerca'. */
    this.falta = 'nadie';
    this.soltar();
  }
  /** Back to looking for the address. */
  soltar() {
    this.fase = BUSCA;
    this.atras = 0;
    this.base = 0;
    this.rastro = [];
  }
  /** How full the swing is now, 0 to 1. */
  get fuerza() {
    return Math.min(1, this.atras / this.lleno);
  }
  get lleno() {
    return this.corto ? LLENO.corto : LLENO.largo;
  }
  /** For how long one hand, and only one, has been over the head. */
  arribaHace(t) {
    return this.desde ? t - this.desde : 0;
  }

  /** @param {{ t: number, p: any }} c */
  muestra({ t, p }) {
    if (!se(p?.hombroI) || !se(p?.hombroD)) {
      this.desde = 0;
      if (t - this.visto > OLVIDO) {
        this.falta = 'nadie';
        this.soltar();
      }
      return;
    }
    if (t - this.visto > OLVIDO) this.soltar();
    const dt = this.t === null ? 0 : Math.max(0, t - this.t);
    this.visto = this.t = t;
    // Turning the body makes the shoulders look narrow, so the measure shrinks slowly.
    const ancho = entre(p.hombroI, p.hombroD);
    this.escala = Math.max(ancho, this.escala * Math.exp(-dt / 4000));
    const manos = [p.manoI, p.manoD].filter(se);
    const caderas = medio(p.caderaI, p.caderaD);
    this.falta = caderas.y > 0.97 || this.escala > 0.4 ? 'cerca' : null;
    this.mirarManoArriba(t, p);
    if (!manos.length) return;
    const m = manos.length === 2 ? medio(manos[0], manos[1]) : manos[0];
    const juntas = manos.length < 2 || entre(manos[0], manos[1]) < this.escala * 1.1;
    const o = medio(p.hombroI, p.hombroD);
    this.girar(t, dt, Math.atan2(m.x - o.x, m.y - o.y), juntas);
  }
  mirarManoArriba(t, { manoI, manoD, nariz, hombroI, hombroD }) {
    const hombros = (hombroI.y + hombroD.y) / 2;
    const alta = (m) => se(m) && m.y < nariz.y;
    const baja = (m) => !se(m) || m.y > hombros;
    const una = (alta(manoI) && baja(manoD)) || (alta(manoD) && baja(manoI));
    if (!una) this.desde = 0;
    else this.desde ||= t;
  }

  girar(t, dt, crudo, juntas) {
    const r = this.rastro;
    const u = r.at(-1);
    let a = crudo;
    if (u) {
      // Going over the head is not coming back from the other side: the turn goes on from where
      // it was heading, also when a fast swing leaves few pictures.
      const v = r.at(-2);
      const va = v ? ((u.a - v.a) / Math.max(1, u.t - v.t)) * Math.min(dt, 120) : 0;
      const espera = u.a + va;
      a = espera + Math.atan2(Math.sin(crudo - espera), Math.cos(crudo - espera));
      a = u.a + (a - u.a) * (1 - Math.exp(-dt / SUAVE));
    }
    r.push({ t, a });
    while (t - r[0].t > MEMORIA) r.shift();

    if (this.fase === BUSCA || this.fase === SIGUE || this.fase === LISTO) {
      const calma = this.enCalma(t);
      const abajo = calma !== null && Math.abs(Math.sin(calma / 2)) < Math.sin(ABAJO / 2);
      if (abajo && juntas) {
        // Whole turns add up if somebody windmills their arms: start counting again.
        const vueltas = Math.round(calma / (2 * Math.PI)) * 2 * Math.PI;
        for (const x of r) x.a -= vueltas;
        // Once ready it follows a change of stance slowly, or a gentle putt would drag it along.
        const sigue = this.fase === LISTO ? 1 - Math.exp(-dt / 2500) : 1;
        this.base += (calma - vueltas - this.base) * sigue;
        this.fase = LISTO;
      }
      this.atras = 0;
      if (this.fase !== LISTO) return;
    }
    const minimo = this.corto ? MINIMO.corto : MINIMO.largo;
    const va = r.at(-1).a - this.base;
    if (this.fase === LISTO) {
      this.atras = Math.abs(va);
      if (this.atras < minimo.atras) return;
      this.lado = Math.sign(va);
      this.fase = ATRAS;
    }
    this.atras = Math.max(0, va * this.lado);
    // The top: the highest of the last while, so they can come down a bit and think again.
    const alto = Math.max(...r.map((x) => (x.a - this.base) * this.lado));
    if (this.atras > Math.min(0.2, alto * 0.4)) return;
    // How fast they came down, from the last moment near the top: they may have waited up there.
    const sale = r.findLast((x) => (x.a - this.base) * this.lado > alto * 0.75);
    const rapidez = ((alto * 0.75 - this.atras) / Math.max(1, t - sale.t)) * 1000;
    const vale = alto > minimo.atras && rapidez > minimo.rapidez;
    this.atras = 0;
    this.fase = vale ? SIGUE : BUSCA;
    if (vale) this.alPegar({ t, fuerza: Math.min(1, alto / this.lleno) });
  }
  /** Where the hands have been still for a while, or null. */
  enCalma(t) {
    const r = this.rastro;
    let menor = Infinity;
    let mayor = -Infinity;
    let suma = 0;
    let n = 0;
    for (let i = r.length - 1; i >= 0; i--) {
      const { t: cuando, a } = r[i];
      menor = Math.min(menor, a);
      mayor = Math.max(mayor, a);
      if (mayor - menor > QUIETO) return null;
      suma += a;
      n++;
      if (t - cuando >= CALMA) return n > 2 ? suma / n : null;
    }
    return null;
  }
}
