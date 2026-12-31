// The big screen's side of `/juntos/`: up to four phones, one code for all of them. The code and the
// seats are the same while the tab lives, so the screen can go to a game and back and the phones
// follow it: every page says all the time where the screen is (see silla.js).
import { insistir, llave, recordar } from '../comun/mesa.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { CARAS, COLORES, LUGARES, UBICA, VUELVE } from './juegos.js';

const GUARDADO = 'juntos-sala';
const CADA = 400; // ms between "the screen is here"

function leer() {
  try {
    return JSON.parse(recordar(GUARDADO)) ?? {};
  } catch {
    return {};
  }
}

/** The face for a seat that has none, or the next free one after its own. */
export function otraCara(caras, i) {
  const desde = caras[i] === null ? 0 : caras[i] + 1;
  for (let k = 0; k < CARAS.length; k++) {
    const c = (desde + k) % CARAS.length;
    if (!caras.includes(c)) return c;
  }
  return caras[i] ?? 0;
}

export class Sala {
  /**
   * `crear` makes what listens to the phone of a seat: something with `enlace`, `par` and
   * `abrir(code)`. `extra` is what else to tell that phone, up to six numbers.
   * @param {number} lugar
   * @param {{ crear: (i: number) => any, codigo?: (c: string) => void, error?: (t: string) => void, extra?: (i: number) => number[] }} a
   */
  constructor(lugar, { crear, codigo = () => {}, error = () => {}, extra = () => [] }) {
    this.a = { crear, codigo, error, extra };
    this.lugar = lugar;
    const { code, seats, caras, jugadores } = leer();
    this.code = code;
    this.seats = seats;
    this.caras = caras ?? [null, null, null, null];
    /** Who was in when the game was chosen: the ones to wait for. */
    this.jugadores = jugadores ?? [];
    this.mandos = [];
  }
  /** This page was opened by the screen of a party that is still on. */
  static sigue() {
    return new URLSearchParams(location.search).has('juntos') && !!leer().code;
  }
  guardar() {
    const { code, seats, caras, jugadores } = this;
    recordar(GUARDADO, JSON.stringify({ code, seats, caras, jugadores }));
  }

  abrir() {
    const puerta = new Enlace({ par: () => {}, llega: () => {} });
    insistir(puerta, {
      pedir: () =>
        puerta.pedir('party', {
          key: llave(),
          ...(this.code && { code: this.code, seats: this.seats }),
        }),
      bien: ({ code, seats }) => {
        this.a.error('');
        const antes = this.mandos.length > 0 && this.code !== code;
        Object.assign(this, { code, seats });
        this.guardar();
        // The server had to give other codes: start again with those.
        if (antes) return location.reload();
        this.a.codigo(code);
        if (this.mandos.length) return;
        this.mandos = seats.map((_, i) => this.a.crear(i));
        this.mandos.forEach((m, i) => {
          // Any game's controller can ask to go back, whatever else it says.
          const { a } = m.enlace;
          const suyo = a.llega;
          a.llega = (d) => (d[0] === VUELVE ? this.lugar && this.volver() : suyo(d));
          m.abrir(seats[i]);
        });
      },
      mal: this.a.error,
    });
    setInterval(() => this.ubicar(), CADA);
  }
  /** Something changed that the phones should know now. */
  ubicar() {
    this.mandos.forEach((m, i) => {
      if (m.par) m.enlace.mandar([UBICA, this.lugar, i, this.caras[i] ?? 0, ...this.a.extra(i)]);
    });
  }

  /** The seats with a phone in them. */
  get presentes() {
    return this.mandos.flatMap((m, i) => (m.par ? [i] : []));
  }
  /** A phone sat down: it has to have a face. */
  recibir(i) {
    if (this.caras[i] === null) this.cambiarCara(i);
  }
  cambiarCara(i) {
    this.caras[i] = otraCara(this.caras, i);
    this.guardar();
  }
  nombre(i) {
    return CARAS[this.caras[i] ?? 0].nombre;
  }
  cara(i) {
    return CARAS[this.caras[i] ?? 0].cara;
  }
  color(i) {
    return COLORES[i];
  }

  ir(lugar) {
    if (lugar) this.jugadores = this.presentes;
    this.guardar();
    location.assign(LUGARES[lugar].href + (lugar ? '?juntos' : ''));
  }
  /** Back to choosing a game. */
  volver() {
    this.ir(0);
  }
}
