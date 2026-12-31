// The round: whose turn it is, where the ball lies and how many strokes they have had. No DOM here.
import { ayudar, blanco, elegirPalo, fuerzaIdeal, simular, PASO } from './fisica.js';
import { CANCHA, suelo } from './hoyos.js';

export const DE_MAS = 5; // strokes over par: then the ball is picked up and the game moves on
const DURA = { vista: 3.4, queda: 1.5, hoyado: 3 };

export const nombrePuntaje = (golpes, par) => {
  if (golpes === 1) return '¡Hoyo en uno!';
  const n = golpes - par;
  if (n <= -3) return '¡Albatros!';
  return (
    { '-2': '¡Águila!', '-1': '¡Birdie!', 0: 'Par', 1: 'Bogey', 2: 'Doble bogey' }[n] ??
    `${n} sobre el par`
  );
};
export const contra = (n) => (n === 0 ? 'par' : `${n > 0 ? '+' : ''}${n}`);

/**
 * `fase`: 'pase' waits for whoever plays next to say they have the phone, 'vista' shows the hole,
 * 'pega' waits for the swing, 'vuela' the ball moves, 'queda' and 'hoyado' let it sink in, 'fin'.
 */
export class Partido {
  /** @param {{ jugadores?: number, avisar?: (que: string, d?: any) => void, azar?: () => number, cancha?: any[] }} o */
  constructor({ jugadores = 1, avisar = () => {}, azar = Math.random, cancha = CANCHA } = {}) {
    this.avisar = avisar;
    this.azar = azar;
    this.cancha = cancha;
    this.tarjeta = Array.from({ length: jugadores }, () => []);
    this.n = 0;
    this.turno = 0;
    this.preparar();
  }
  get hoyo() {
    return this.cancha[this.n];
  }
  get varios() {
    return this.tarjeta.length > 1;
  }
  /** Strokes over or under par, counting only the holes already played. */
  va(j) {
    return this.tarjeta[j].reduce((s, g, i) => s + g - this.cancha[i].par, 0);
  }
  total(j) {
    return this.tarjeta[j].reduce((s, g) => s + g, 0);
  }
  ganadores() {
    const mejor = Math.min(...this.tarjeta.map((_, j) => this.total(j)));
    return this.tarjeta.flatMap((_, j) => (this.total(j) === mejor ? [j] : []));
  }

  preparar() {
    this.pelota = { x: 0, y: 0, z: 0 };
    this.golpes = 0;
    this.tiro = null;
    this.acomodar();
    this.pasar(this.varios ? 'pase' : 'vista');
  }
  pasar(fase) {
    this.fase = fase;
    this.t = 0;
    this.avisar(fase);
  }
  acomodar() {
    const b = blanco(this.hoyo, this.pelota);
    this.lejos = Math.hypot(b.x - this.pelota.x, b.z - this.pelota.z);
    this.derecho = Math.atan2(b.x - this.pelota.x, this.pelota.z - b.z);
    this.palo = elegirPalo(this.hoyo, this.pelota, this.lejos);
    this.mira = 0;
    this.apuntar(0);
  }
  /** Turns the aim that many steps to the right. */
  apuntar(pasos) {
    const paso = this.palo.corto ? 0.012 : 0.03;
    this.mira = Math.min(20, Math.max(-20, this.mira + pasos));
    this.rumbo = this.derecho + this.mira * paso;
    this.ideal = fuerzaIdeal(this.hoyo, {
      desde: this.pelota,
      rumbo: this.rumbo,
      palo: this.palo,
      lejos: this.lejos,
    });
  }
  get alHoyo() {
    const [x, z] = this.hoyo.hoyo;
    return Math.hypot(x - this.pelota.x, z - this.pelota.z);
  }
  get apoyo() {
    return suelo(this.hoyo, this.pelota.x, this.pelota.z);
  }

  /** They have the phone, or do not want to watch the whole hole. */
  seguir() {
    if (this.fase === 'pase') this.pasar('vista');
    else if (this.fase === 'vista') this.pasar('pega');
    else if (this.fase === 'hoyado') this.siguiente();
  }

  /** `fuerza` 0 to 1, `desvio` -1 to 1. */
  golpear({ fuerza, desvio }) {
    if (this.fase !== 'pega') return false;
    const ruido = () => (this.palo.corto ? 0 : this.azar() * 2 - 1);
    this.desde = { ...this.pelota };
    this.golpes++;
    this.tiro = simular(this.hoyo, {
      desde: this.pelota,
      rumbo: this.rumbo + ruido() * 0.03, // no two shots are the same
      palo: this.palo,
      fuerza: Math.min(1.04, ayudar(fuerza, this.ideal) * (1 + ruido() * 0.02)),
      desvio,
    });
    this.i = 0;
    this.ev = 0;
    this.ultimo = { fuerza, ideal: this.ideal, desvio };
    this.pasar('vuela');
    return true;
  }

  avanzar(dt) {
    this.t += dt;
    if (this.fase === 'vuela') this.volar();
    else if (this.t < DURA[this.fase]) return;
    else if (this.fase === 'vista') this.pasar('pega');
    else if (this.fase === 'hoyado') this.siguiente();
    else if (this.fase === 'queda') this.pasar('pega');
  }
  volar() {
    const { puntos, eventos, fin } = this.tiro;
    const i = Math.min(puntos.length - 1, this.t / PASO);
    const a = puntos[Math.floor(i)];
    const b = puntos[Math.ceil(i)];
    const k = i % 1;
    this.pelota = {
      x: a[0] + (b[0] - a[0]) * k,
      y: a[1] + (b[1] - a[1]) * k,
      z: a[2] + (b[2] - a[2]) * k,
    };
    while (eventos[this.ev]?.i <= i) this.avisar('toca', eventos[this.ev++]);
    if (i < puntos.length - 1) return;
    if (fin === 'hoyo') {
      this.anotar();
      return;
    }
    const multa = fin === 'agua' || fin === 'afuera';
    if (multa) {
      this.golpes++;
      this.pelota = { ...this.desde };
    }
    if (this.golpes >= this.hoyo.par + DE_MAS) {
      this.anotar(true);
      return;
    }
    this.acomodar();
    this.pasar('queda');
  }
  anotar(levanta = false) {
    if (levanta) this.golpes = this.hoyo.par + DE_MAS;
    this.levanta = levanta;
    this.tarjeta[this.turno].push(this.golpes);
    this.pasar('hoyado');
  }
  siguiente() {
    if (this.turno < this.tarjeta.length - 1) this.turno++;
    else {
      if (this.n === this.cancha.length - 1) {
        this.pasar('fin');
        return;
      }
      this.turno = 0;
      this.n++;
    }
    this.preparar();
  }
}
