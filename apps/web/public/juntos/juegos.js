// The games that several people can play in front of one screen, each with their own phone, and who
// they are there. Both the big screen and the phones read this. The place of a game in the list is
// what travels between them, so new games go at the end.

/** Where the screen can be: choosing (0), or in a game. `celu` is the page of the phones there. */
export const LUGARES = [
  { id: 'elegir', href: '/juntos/', celu: '/juntos/celu.html' },
  {
    id: 'ping-pong',
    nombre: 'Ping pong',
    texto: 'Uno contra otro. El que gana se queda.',
    href: '/ping-pong/',
    celu: '/ping-pong/control.html',
    foto: '/assets/ping-pong/portada-2.webp',
    minimo: 2,
  },
  {
    id: 'golf',
    nombre: 'Golf',
    texto: 'Todos juegan. Un golpe cada uno.',
    href: '/golf/',
    celu: '/golf/control.html',
    foto: '/assets/golf/portada-2.webp',
    minimo: 1,
  },
];
export const lugarDe = (id) => LUGARES.findIndex((l) => l.id === id);

/** Nobody writes a name: each phone gets an animal, and can change it for another. */
export const CARAS = [
  { cara: '🦊', nombre: 'Zorro' },
  { cara: '🐼', nombre: 'Panda' },
  { cara: '🐸', nombre: 'Rana' },
  { cara: '🦁', nombre: 'León' },
  { cara: '🐧', nombre: 'Pingüino' },
  { cara: '🐙', nombre: 'Pulpo' },
  { cara: '🦉', nombre: 'Búho' },
  { cara: '🦈', nombre: 'Tiburón' },
];
/** One per seat. White text goes on them. */
export const COLORES = ['#c8322b', '#1c63bd', '#23803f', '#7a3fb0'];

/** First number of what tells a phone where the screen is; no game starts a message with it. */
export const UBICA = 99;
/** What a phone sends, alone, to go back to choosing. */
export const VUELVE = 77;
/** First number of what a phone sends while they are choosing. */
export const ELIGE = 88;
