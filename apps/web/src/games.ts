/**
 * The games of Menduch, in the order the home page shows them. This list is the only place to add
 * one: the home page, its plain-HTML copy for search engines (home-html.ts), its structured data
 * and the footer are all made from it. A new game also needs a line in public/sitemap.xml and
 * public/llms.txt; games.test.ts says so when one is missing.
 */
export type Locale = 'es' | 'en';
type Text = Record<Locale, string>;

export interface Game {
  id: string;
  name: Text;
  /** Where it is played. Ends in a slash when it is a page of its own under `public/`. */
  href: string;
  /** Where to play it with a friend, when that is a different address. */
  friendHref?: string;
  /** A picture of the game itself, 8:5, under `public/`. */
  image: string;
  /** Background of its card. White text goes on it. */
  color: string;
  /** What you do, in one short sentence. */
  text: Text;
  /** What people need at hand to play, in one short sentence. */
  needs: Text;
  /** For search engines. */
  genre: string;
  /** A muted video that plays over the picture. Only the first game has one. */
  clip?: string;
}

/** Most games run on whatever the visitor is using. */
export const ANY_DEVICE: Text = {
  es: 'En el celu o en la compu',
  en: 'On your phone or computer',
};
/** For games where the phone is what you hold: a paddle, a sword, a golf club. */
export const PHONE_AND_COMPUTER: Text = {
  es: 'Necesitás una compu y tu celu',
  en: 'You need a computer and your phone',
};
/** For games you play with your body in front of a camera. */
export const CAMERA: Text = {
  es: 'Necesitás una cámara: la de la compu o la del celu',
  en: "You need a camera: your computer's or your phone's",
};

export const GAMES: readonly Game[] = [
  {
    id: 'vuelta-portena',
    name: { es: 'Vuelta Porteña', en: 'Vuelta Porteña' },
    href: '/vuelta-portena/',
    friendHref: '/vuelta-portena/?amigo',
    image: '/assets/portada-2/inicio.webp',
    color: '#7a1420',
    text: {
      es: 'Carreras de autos por las calles de Buenos Aires.',
      en: 'Car races through the streets of Buenos Aires.',
    },
    needs: ANY_DEVICE,
    genre: 'Carreras',
    clip: '/assets/portada-2/carrera-chico.mp4',
  },
  {
    id: 'ping-pong',
    name: { es: 'Ping pong', en: 'Ping pong' },
    href: '/ping-pong/',
    friendHref: '/ping-pong/?amigo',
    image: '/assets/ping-pong/portada-1.webp',
    color: '#1f5a46',
    text: {
      es: 'Tu celu es la paleta: movelo y pegale a la pelota.',
      en: 'Your phone is the paddle: swing it and hit the ball.',
    },
    needs: PHONE_AND_COMPUTER,
    genre: 'Deportes',
  },
  {
    id: 'boxeo',
    name: { es: 'Boxeo', en: 'Boxing' },
    href: '/boxeo/',
    friendHref: '/boxeo/?amigo',
    image: '/assets/boxeo/portada-1.webp',
    color: '#1b4468',
    text: {
      es: 'Tirá golpes de verdad y cubrite: la cámara te ve.',
      en: 'Throw real punches and cover up: the camera sees you.',
    },
    needs: CAMERA,
    genre: 'Deportes',
  },
  {
    id: 'basquet',
    name: { es: 'Básquet', en: 'Basketball' },
    href: '/basquet/',
    friendHref: '/basquet/?amigo',
    image: '/assets/basquet/portada-1.webp',
    color: '#27406f',
    text: {
      es: 'Levantás los brazos y tirás al aro; la cámara te ve.',
      en: 'Raise your arms to shoot: the camera sees you.',
    },
    needs: CAMERA,
    genre: 'Deportes',
  },
  {
    id: 'golf',
    name: { es: 'Golf', en: 'Golf' },
    href: '/golf/',
    friendHref: '/golf/?amigo',
    image: '/assets/golf/portada-1.webp',
    color: '#1f5a2c',
    text: {
      es: 'Tu celu es el palo: llevalo atrás y pegale.',
      en: 'Your phone is the club: take it back and swing.',
    },
    needs: PHONE_AND_COMPUTER,
    genre: 'Deportes',
  },
  {
    id: 'tenis',
    name: { es: 'Tenis', en: 'Tennis' },
    href: '/tenis/',
    friendHref: '/tenis/?amigo',
    image: '/assets/tenis/portada-1.webp',
    color: '#a8481f',
    text: {
      es: 'La cámara te sigue y tu brazo es la raqueta.',
      en: 'The camera follows you and your arm is the racket.',
    },
    needs: CAMERA,
    genre: 'Deportes',
  },
  {
    id: 'esgrima',
    name: { es: 'Esgrima', en: 'Fencing' },
    href: '/esgrima/',
    friendHref: '/esgrima/?amigo',
    image: '/assets/esgrima/portada-1.webp',
    color: '#24365f',
    text: {
      es: 'Tu celu es la espada: atacá y tapate.',
      en: 'Your phone is the sword: attack and cover.',
    },
    needs: PHONE_AND_COMPUTER,
    genre: 'Deportes',
  },
  {
    id: 'truco',
    name: { es: 'Truco', en: 'Truco' },
    href: '/truco',
    friendHref: '/truco#amigos',
    image: '/assets/truco/portada-1.webp',
    color: '#0f4d2e',
    text: {
      es: 'Truco argentino contra la máquina o con amigos.',
      en: 'The Argentine card game, against the machine or with friends.',
    },
    needs: ANY_DEVICE,
    genre: 'Juego de cartas',
  },
];

/** Static pages in Spanish (apps/web/public), linked from the footer. */
export const GUIDES: readonly (readonly [href: string, label: string])[] = [
  ['/como-jugar-al-truco/', 'Cómo jugar al truco'],
  ['/valor-de-las-cartas-del-truco/', 'Valor de las cartas del truco'],
  ['/como-se-cuenta-el-envido/', 'Cómo se cuenta el envido'],
  ['/senas-del-truco/', 'Las señas del truco'],
  ['/truco-con-inteligencia-artificial/', 'Truco con inteligencia artificial'],
  ['/truco-con-chatgpt-y-claude/', 'Truco con ChatGPT o Claude'],
  ['/juegos-para-jugar-con-amigos/', 'Juegos para jugar con amigos'],
  ['/juegos-con-camara/', 'Juegos con la cámara'],
  ['/juegos-con-el-celular-como-control/', 'Juegos con el celular como control'],
  ['/ajedrez-online-con-un-amigo/', 'Ajedrez online con un amigo'],
  ['/ping-pong-con-el-celular/', 'Ping pong con el celular'],
  ['/juego-de-carreras-buenos-aires/', 'Juego de carreras por Buenos Aires'],
  ['/buenos-aires-en-3d/', 'Cómo hicimos Buenos Aires en 3D'],
];
