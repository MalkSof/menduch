/**
 * Where each page lives in English. Everything hangs from `/en/`; the Spanish addresses never
 * change. The app uses this in the browser, and pages.ts at build time.
 */

/** Folders of `public/` with an English copy, and the name of the copy. */
export const FOLDERS: Readonly<Record<string, string>> = {
  'vuelta-portena': 'vuelta-portena',
  'ping-pong': 'ping-pong',
  futbol: 'soccer',
  baile: 'dance',
  boxeo: 'boxing',
  basquet: 'basketball',
  golf: 'golf',
  tenis: 'tennis',
  esgrima: 'fencing',
  juntos: 'together',
  'como-jugar-al-truco': 'how-to-play-truco',
  'valor-de-las-cartas-del-truco': 'truco-card-rankings',
  'como-se-cuenta-el-envido': 'how-to-count-envido',
  'senas-del-truco': 'truco-signals',
  'truco-con-inteligencia-artificial': 'truco-with-ai',
  'truco-con-chatgpt-y-claude': 'truco-with-chatgpt-and-claude',
  'juegos-de-2-jugadores': '2-player-games',
  'juegos-para-chicos': 'games-for-kids',
  'juegos-como-la-wii': 'games-like-wii',
  'juegos-de-deportes': 'sports-games',
  'juegos-para-jugar-con-amigos': 'games-to-play-with-friends',
  'juegos-con-camara': 'webcam-games',
  'juegos-con-el-celular-como-control': 'phone-as-controller-games',
  'ajedrez-online-con-un-amigo': 'play-chess-with-a-friend',
  'ping-pong-con-el-celular': 'ping-pong-with-your-phone',
  'juego-de-carreras-buenos-aires': 'buenos-aires-racing-game',
  'buenos-aires-en-3d': 'buenos-aires-in-3d',
  'publicidad-en-los-juegos': 'advertise-in-games',
  acerca: 'about',
  privacidad: 'privacy',
  // Pieces that the games share. People do not see these addresses, but for the camera's.
  camara: 'camera',
  comun: 'comun',
  amigos: 'amigos',
};
/** Pictures with words on them, and the same picture with the words in English. */
export const PICTURES: Readonly<Record<string, string>> = {
  '/og-juegos.jpg': '/assets/en/og-games-2.jpg',
  '/og.jpg': '/assets/en/og-table-1.jpg',
  '/golf/og.jpg': '/assets/en/og-golf-2.jpg',
  '/vuelta-portena/og.jpg': '/assets/en/og-race-1.jpg',
  '/assets/truco/cartas-orden-1.webp': '/assets/en/truco-cards-1.webp',
  '/assets/ping-pong/portada-2.webp': '/assets/en/ping-pong-2.webp',
  '/assets/boxeo/portada-2.webp': '/assets/en/boxing-2.webp',
  '/assets/basquet/portada-2.webp': '/assets/en/basketball-2.webp',
  // What the walls of the games say.
  '/assets/ping-pong/modelos/club-1.webp': '/assets/en/ping-pong-club-1.webp',
  '/assets/basquet/modelos/barrio-1.webp': '/assets/en/basketball-court-1.webp',
  '/assets/golf/modelos/casa-1.webp': '/assets/en/golf-club-1.webp',
  '/assets/publicidad/vuelta-portena-1.webp': '/assets/en/sign-race-1.webp',
  '/assets/publicidad/ping-pong-2.webp': '/assets/en/sign-ping-pong-2.webp',
  '/assets/publicidad/futbol-2.webp': '/assets/en/sign-soccer-2.webp',
  '/assets/publicidad/boxeo-2.webp': '/assets/en/sign-boxing-2.webp',
  '/assets/publicidad/basquet-2.webp': '/assets/en/sign-basketball-2.webp',
  '/assets/publicidad/tenis-2.webp': '/assets/en/sign-tennis-2.webp',
  '/assets/publicidad/golf-2.webp': '/assets/en/sign-golf-2.webp',
  '/assets/publicidad/esgrima-2.webp': '/assets/en/sign-fencing-2.webp',
  '/assets/portada-2/cartel.webp': '/assets/en/sign-1.webp',
};
/** Files with an English copy that has another name, or that are not in a folder. */
const FILES: Readonly<Record<string, string>> = {
  ...PICTURES,
  '/camara/celu.html': '/en/camera/phone.html',
  '/malka.js': '/en/malka.js',
};
/** Paths that the app draws (router.ts): the same ones, after `/en`. */
const APP = /^\/(?:$|(?:truco|rankings|login|consent|agents|admin)$|(?:r|i|m)\/)/;

/** Splits `/boxeo/?amigo` into the path and what follows. */
function split(address: string): [path: string, rest: string] {
  const at = address.search(/[?#]/);
  return at < 0 ? [address, ''] : [address.slice(0, at), address.slice(at)];
}

/** The English address of a Spanish one, or null when it has no English copy. */
export function toEnglish(address: string): string | null {
  const [path, rest] = split(address);
  if (path.startsWith('/en/')) return null;
  const file = FILES[path];
  if (file) return file + rest;
  if (APP.test(path)) return `/en${path}${rest}`;
  const [, folder = '', inside] = /^\/([\w-]+)\/(.*)$/.exec(path) ?? [];
  const english = Object.hasOwn(FOLDERS, folder) ? FOLDERS[folder] : undefined;
  return english === undefined ? null : `/en/${english}/${inside}${rest}`;
}

const BACK: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(FOLDERS).map(([es, en]) => [en, es]),
);

/** The Spanish address of an English one, or null when it is not an English address. */
export function toSpanish(address: string): string | null {
  const [path, rest] = split(address);
  const file = Object.keys(FILES).find((es) => FILES[es] === path);
  if (file) return file + rest;
  if (!path.startsWith('/en/')) return null;
  const bare = path.slice(3);
  if (APP.test(bare)) return bare + rest;
  const [, folder = '', inside] = /^\/([\w-]+)\/(.*)$/.exec(bare) ?? [];
  const spanish = Object.hasOwn(BACK, folder) ? BACK[folder] : undefined;
  return spanish === undefined ? null : `/${spanish}/${inside}${rest}`;
}
