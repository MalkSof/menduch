import { toEnglish } from './en/addresses.ts';

/**
 * The games of Menduch, in the order the home page shows them. This list is the only place to add
 * one: the home page, its plain-HTML copy for search engines (home-html.ts), its structured data
 * and the footer are all made from it. A new game also needs a line in public/sitemap.xml and
 * public/llms.txt; games.test.ts says so when one is missing.
 */
export type Locale = 'es' | 'en';
type Text = Record<Locale, string>;

/**
 * How it plays when all you have is a phone: with its camera (or by touch), by touch alone, or not
 * at all because it also takes a computer.
 *
 * When a game learns to use the camera, this is what moves it up to the camera games: set
 * `phone: 'camera'`, delete its `needs` and `phoneText`, and say in `text` what the body does. The
 * answer about phones in i18n (home.faq) and the guides name the games too.
 */
export type PhonePlay = 'camera' | 'touch' | 'computer';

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
  phone: PhonePlay;
  /** What it takes on a computer, over its picture. Camera games need not say it. */
  needs?: Needs;
  /** What you do on a phone, when it is not what `text` says. */
  phoneText?: Text;
  /** For search engines. */
  genre: Text;
}

const phoneIcon = '<rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" />';
/** Line drawings, 24×24. */
const cameraIcon =
  '<path d="M3 7.5h4.5L9.5 5h5l2 2.5H21V19H3z" /><circle cx="12" cy="13" r="3.4" />';
const computerIcon = '<path d="M3 4h18v12H3zM8 20h8" />';
const bothIcon =
  '<path d="M2 4h13v9H2zM6 17h5" /><rect x="17" y="8" width="5.5" height="12" rx="1.5" />';

/** What a game takes, with its drawing. */
export interface Needs {
  icon: string;
  label: Text;
}

const CAMERA: Needs = { icon: cameraIcon, label: { es: 'Cámara', en: 'Camera' } };
/** For games that run on whatever the visitor is using. */
const ANY_DEVICE: Needs = {
  icon: phoneIcon,
  label: { es: 'Con el celu o la compu', en: 'Phone or computer' },
};
/** For games where the phone is what you hold: a paddle, a sword, a golf club. */
const PHONE_AND_COMPUTER: Needs = {
  icon: bothIcon,
  label: { es: 'Con tu celu en la mano', en: 'Phone in your hand' },
};

/** The same, when all you have is a phone. */
const ON_PHONE: Record<PhonePlay, Needs> = {
  camera: CAMERA,
  touch: { icon: phoneIcon, label: { es: 'Tocando', en: 'By touch' } },
  computer: { icon: computerIcon, label: { es: 'En una compu', en: 'On a computer' } },
};

/** What goes over the picture of a game, on a computer and on a phone. */
export const needsOf = (g: Game) => ({ computer: g.needs ?? CAMERA, phone: ON_PHONE[g.phone] });

/** In the order of the home page, which groups them by `phone` (see SECTIONS). */
export const GAMES: readonly Game[] = [
  {
    id: 'futbol',
    name: { es: 'Fútbol', en: 'Soccer' },
    href: '/futbol/',
    friendHref: '/futbol/?amigo',
    image: '/assets/futbol/portada-2.webp',
    color: '#1f6b3a',
    text: {
      es: 'Cabeceá al arco y atajá con las manos.',
      en: 'Head the ball and save with your hands.',
    },
    phone: 'camera',
    genre: { es: 'Deportes', en: 'Sports' },
  },
  {
    id: 'boxeo',
    name: { es: 'Boxeo', en: 'Boxing' },
    href: '/boxeo/',
    friendHref: '/boxeo/?amigo',
    image: '/assets/boxeo/portada-2.webp',
    color: '#1b4468',
    text: {
      es: 'Tirá golpes de verdad y tapate.',
      en: 'Throw real punches and cover up.',
    },
    phone: 'camera',
    genre: { es: 'Deportes', en: 'Sports' },
  },
  {
    id: 'basquet',
    name: { es: 'Básquet', en: 'Basketball' },
    href: '/basquet/',
    friendHref: '/basquet/?amigo',
    image: '/assets/basquet/portada-2.webp',
    color: '#27406f',
    text: {
      es: 'Levantá los brazos y tirá al aro.',
      en: 'Raise your arms to shoot.',
    },
    phone: 'camera',
    genre: { es: 'Deportes', en: 'Sports' },
  },
  {
    id: 'tenis',
    name: { es: 'Tenis', en: 'Tennis' },
    href: '/tenis/',
    friendHref: '/tenis/?amigo',
    image: '/assets/tenis/portada-2.webp',
    color: '#a8481f',
    text: {
      es: 'Tu brazo es la raqueta: pegale.',
      en: 'Your arm is the racket: swing it.',
    },
    phone: 'camera',
    genre: { es: 'Deportes', en: 'Sports' },
  },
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
    phone: 'touch',
    genre: { es: 'Carreras', en: 'Racing' },
  },
  {
    id: 'ping-pong',
    name: { es: 'Ping pong', en: 'Ping pong' },
    href: '/ping-pong/',
    friendHref: '/ping-pong/?amigo',
    image: '/assets/ping-pong/portada-2.webp',
    color: '#1f5a46',
    text: {
      es: 'Tu celu es la paleta: movelo y pegale a la pelota.',
      en: 'Your phone is the paddle: swing it and hit the ball.',
    },
    phoneText: {
      es: 'Tocá la pantalla y pegale a la pelota.',
      en: 'Tap the screen and hit the ball.',
    },
    needs: PHONE_AND_COMPUTER,
    phone: 'touch',
    genre: { es: 'Deportes', en: 'Sports' },
  },
  {
    id: 'golf',
    name: { es: 'Golf', en: 'Golf' },
    href: '/golf/',
    friendHref: '/golf/?amigo',
    image: '/assets/golf/portada-2.webp',
    color: '#1f5a2c',
    text: {
      es: 'Tu celu es el palo: llevalo atrás y pegale.',
      en: 'Your phone is the club: take it back and swing.',
    },
    phoneText: {
      es: 'Apretá la pantalla y soltá para pegarle.',
      en: 'Press the screen and let go to swing.',
    },
    needs: PHONE_AND_COMPUTER,
    phone: 'touch',
    genre: { es: 'Deportes', en: 'Sports' },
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
      en: 'The Argentine card game, against the computer or with friends.',
    },
    needs: ANY_DEVICE,
    phone: 'touch',
    genre: { es: 'Juego de cartas', en: 'Card game' },
  },
  {
    id: 'esgrima',
    name: { es: 'Esgrima', en: 'Fencing' },
    href: '/esgrima/',
    friendHref: '/esgrima/?amigo',
    image: '/assets/esgrima/portada-2.webp',
    color: '#24365f',
    text: {
      es: 'Tu celu es la espada: atacá y tapate.',
      en: 'Your phone is the sword: attack and cover.',
    },
    needs: PHONE_AND_COMPUTER,
    phone: 'computer',
    genre: { es: 'Deportes', en: 'Sports' },
  },
];

const played = (...how: PhonePlay[]) => how.flatMap((h) => GAMES.filter((g) => g.phone === h));
/** The two parts of the home page. The camera comes first: it is what other sites do not have. */
export const SECTIONS = { camera: played('camera'), more: played('touch', 'computer') };

/** Columns on a wide screen that leave no game alone in a row. */
export const columnsFor = (count: number) =>
  count === 5 ? 5 : count % 4 === 1 || count < 4 || count === 6 ? 3 : 4;

/** Static pages (apps/web/public), linked from the footer. */
export const GUIDES: readonly (readonly [href: string, label: Text])[] = [
  ['/como-jugar-al-truco/', { es: 'Cómo jugar al truco', en: 'How to play truco' }],
  [
    '/valor-de-las-cartas-del-truco/',
    { es: 'Valor de las cartas del truco', en: 'Truco card rankings' },
  ],
  ['/como-se-cuenta-el-envido/', { es: 'Cómo se cuenta el envido', en: 'How to count envido' }],
  ['/senas-del-truco/', { es: 'Las señas del truco', en: 'The truco signals' }],
  [
    '/truco-con-inteligencia-artificial/',
    { es: 'Truco con inteligencia artificial', en: 'Truco with AI' },
  ],
  [
    '/truco-con-chatgpt-y-claude/',
    { es: 'Truco con ChatGPT o Claude', en: 'Truco with ChatGPT or Claude' },
  ],
  [
    '/juegos-para-jugar-con-amigos/',
    { es: 'Juegos para jugar con amigos', en: 'Games to play with friends' },
  ],
  ['/juegos-de-2-jugadores/', { es: 'Juegos de 2 jugadores', en: '2 player games' }],
  ['/juegos-para-chicos/', { es: 'Juegos para chicos', en: 'Games for kids' }],
  ['/juegos-como-la-wii/', { es: 'Juegos como la Wii', en: 'Games like Wii' }],
  ['/juegos-de-deportes/', { es: 'Juegos de deportes', en: 'Sports games' }],
  ['/juegos-con-camara/', { es: 'Juegos con la cámara', en: 'Webcam games' }],
  [
    '/juegos-con-el-celular-como-control/',
    { es: 'Juegos con el celular como control', en: 'Games with your phone as the controller' },
  ],
  [
    '/ajedrez-online-con-un-amigo/',
    { es: 'Ajedrez online con un amigo', en: 'Play chess online with a friend' },
  ],
  [
    '/ping-pong-con-el-celular/',
    { es: 'Ping pong con el celular', en: 'Ping pong with your phone' },
  ],
  [
    '/juego-de-carreras-buenos-aires/',
    { es: 'Juego de carreras por Buenos Aires', en: 'Buenos Aires racing game' },
  ],
  [
    '/buenos-aires-en-3d/',
    { es: 'Cómo hicimos Buenos Aires en 3D', en: 'How we built Buenos Aires in 3D' },
  ],
];

/** An address of the site as the pages in `lang` link to it. This file has the Spanish ones. */
export const hrefIn = (lang: Locale, href: string) => (lang === 'en' && toEnglish(href)) || href;
