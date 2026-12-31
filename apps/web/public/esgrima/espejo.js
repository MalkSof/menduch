// Duels from two computers. The one that invites keeps the score; the other shows a copy of it. Every
// message carries the whole state in nine numbers, so losing one loses nothing.
import { ACOSTADA, PARADA } from './duelo.js';

const FASES = ['guardia', 'duelo', 'toque', 'fin'];
const SUCESOS = ['', 'golpe', 'choque', 'toque', 'fin'];
const QUIEN = ['yo', 'rival'];

/** Something that happened, as a number under 1000. */
export const anotar = (que, { quien, tipo = 0 } = {}) =>
  SUCESOS.indexOf(que) * 100 + (QUIEN.indexOf(quien) + 1) * 10 + tipo;
const leer = (n) => [
  SUCESOS[Math.floor(n / 100)],
  { quien: QUIEN[(Math.floor(n / 10) % 10) - 1] ?? null, tipo: n % 10 },
];

/** `sucesos`: { n, ultimo, previo }, the last two things that happened and how many there were. */
export function contarDuelo(d, pausado, partida, sucesos, hoja) {
  if (!d) return [0, 0, 0, 0, 0, 0, 0, 0, 0];
  return [
    partida,
    FASES.indexOf(d.fase) * 2 + (pausado ? 1 : 0),
    d.puntos.yo * 10 + d.puntos.rival,
    sucesos.n,
    sucesos.ultimo * 1000 + sucesos.previo,
    (d.descubierto('yo') ? 1 : 0) + (d.descubierto('rival') ? 2 : 0),
    hoja?.x ?? 0,
    hoja?.y ?? 0,
    hoja?.z ?? 1,
  ];
}

/** The copy. Whoever draws it sees a duel; `avisar` gets the same notices. */
export class Espejo {
  constructor(avisar) {
    this.avisar = avisar;
    this.r = { humano: true };
    this.nuevo(0);
  }
  nuevo(partida) {
    this.partida = partida;
    this.puntos = { yo: 0, rival: 0 };
    this.fase = null; // so that the first news counts as news
    this.n = null;
    this.t = 0;
    this.abiertos = 0;
    this.pausado = false;
    this.hoja = null;
    this.yo = { guardia: PARADA, golpe: null };
    this.rival = { guardia: PARADA, golpe: null };
  }
  descubierto(quien) {
    return (this.abiertos & (quien === 'yo' ? 1 : 2)) > 0;
  }
  poner(quien, alto) {
    this[quien].guardia = Math.abs(alto) > 0.7 ? PARADA : ACOSTADA;
  }

  llega([partida, fase, puntos, n, sucesos, abiertos, x, y, z]) {
    if (partida !== this.partida) {
      this.nuevo(partida);
      this.avisar('partida', { partida });
    }
    if (!partida) return;
    this.pausado = fase % 2 === 1;
    this.puntos = { yo: Math.floor(puntos / 10), rival: puntos % 10 };
    this.abiertos = abiertos;
    this.hoja = { x, y, z };
    const nuevos = this.n === null ? 0 : Math.min(2, n - this.n);
    this.n = n;
    if (nuevos > 1) this.avisar(...leer(sucesos % 1000));
    if (nuevos > 0) this.avisar(...leer(Math.floor(sucesos / 1000)));
    const f = FASES[fase >> 1];
    if (f === this.fase) return;
    this.fase = f;
    if (f === 'guardia') this.avisar('guardia');
    else if (f === 'duelo') this.avisar('dale');
  }
  avanzar(dt) {
    this.t += dt;
  }
}
