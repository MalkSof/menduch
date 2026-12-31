// Two friends, same minute: who has how much and who won. Side by side they take turns in front of
// the same screen; far away each one plays at home and only these numbers travel. No DOM.

export function ganador(a, b) {
  if (a === b) return 'empate';
  return a > b ? 'yo' : 'otro';
}

/** Taking turns on one screen. */
export class Turnos {
  constructor() {
    this.puntos = [];
  }
  /** Whose turn it is: 0 or 1. */
  get toca() {
    return this.puntos.length;
  }
  /** Points the second one has to pass, or null during the first turn. */
  get meta() {
    return this.puntos[0] ?? null;
  }
  anotar(puntos) {
    this.puntos.push(puntos);
  }
  get termino() {
    return this.puntos.length === 2;
  }
}

/**
 * A friend far away. Both sides say the same things all the time: [round I am ready for, round I
 * have finished, my points, seconds left, how hard the host wants it]. A lost message changes
 * nothing, the next one says it all again.
 */
export class Distancia {
  /** @param {{ empieza: () => void, cambia?: () => void }} a */
  constructor(a) {
    this.a = a;
    this.reiniciar();
  }
  reiniciar() {
    this.ronda = 0; // the last one that started here
    this.lista = 0;
    this.hecha = 0;
    this.puntos = 0;
    this.queda = 0;
    this.suyo = { lista: 0, hecha: 0, puntos: 0, queda: 0, rival: 0 };
  }
  /** I am in front of the camera, waiting for the start. */
  preparado() {
    // Somebody who came back after leaving joins the round the other one is in, or the next one.
    const { lista, hecha } = this.suyo;
    this.lista = Math.max(this.ronda + 1, hecha >= lista ? lista + 1 : lista);
    this.ver();
  }
  /** I went back to the menu: what I had is what I made. */
  dejar() {
    this.lista = this.hecha = this.ronda;
  }
  termine(puntos) {
    this.puntos = puntos;
    this.queda = 0;
    this.hecha = this.ronda;
    this.a.cambia?.();
  }
  mensaje(rival) {
    return [this.lista, this.hecha, this.puntos, this.queda, rival];
  }
  llega([lista, hecha, puntos, queda, rival]) {
    this.suyo = { lista, hecha, puntos, queda, rival };
    this.ver();
    this.a.cambia?.();
  }
  ver() {
    if (this.lista <= this.ronda || this.suyo.lista < this.lista) return;
    this.ronda = this.lista;
    this.puntos = this.suyo.puntos = 0;
    this.a.empieza();
  }
  /** Both are done with this round. */
  get termino() {
    return this.ronda > 0 && this.hecha === this.ronda && this.suyo.hecha >= this.ronda;
  }
  /** Their points belong to the round being played here. */
  get juntos() {
    return this.ronda > 0 && this.suyo.lista >= this.ronda;
  }
}
