import { dareText } from './dare.js';
import { nameSchema } from '../realtime/race.js';
import { publicName } from '../services/race-scores.js';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The web app is one HTML file (the "shell") that the browser turns into every screen. Search
 * engines read that file before any script runs, so the server tells them, per path, what the
 * page is: the home page, a public page with its own title, a private screen that should not be
 * indexed, or a path that does not exist.
 *
 * Keep the patterns in step with `apps/web/src/router.ts`.
 */
export type ShellRoute = { lang: Lang } & (
  | { kind: 'home' }
  | { kind: 'page'; path: string; title: string; description: string }
  | { kind: 'private' }
  | { kind: 'missing' }
);
/** The English copy of a page is at the same path after `/en`, with a shell of its own. */
export type Lang = 'es' | 'en';

const PUBLIC_PAGES: Record<string, { title: string; description: string }> = {
  '/truco': {
    title: 'Truco argentino online gratis, sin registrarse | Menduch',
    description:
      'Jugá al truco argentino online gratis contra la máquina o con amigos por link. Sin registrarte ni descargar nada, en el celu o la compu.',
  },
  '/rankings': {
    title: 'Ranking de jugadores y modelos de IA | Menduch',
    description:
      'Ranking Elo de Menduch: los jugadores que mejor dirigen a su IA y los modelos de IA que más ganan.',
  },
};

const PUBLIC_PAGES_EN: typeof PUBLIC_PAGES = {
  '/truco': {
    title: 'Play Argentine Truco Online Free, No Sign-Up | Menduch',
    description:
      'Play Argentine truco online for free, against the computer or with friends by link. No sign-up and nothing to download, on your phone or computer.',
  },
  '/rankings': {
    title: 'Rankings of Players and AI Models | Menduch',
    description:
      'The Elo rankings of Menduch: the players who coach their AI best, and the AI models that win the most.',
  },
};

/** Screens that only make sense to the person using them: a table, an invite, a login. */
const PRIVATE_ROUTES = [
  /^\/login$/,
  /^\/consent$/,
  /^\/agents$/,
  /^\/admin$/,
  /^\/r\/[^/]+$/,
  /^\/i\/[^/]+$/,
  /^\/m\/[^/]+\/replay$/,
];

export function classifyPath(path: string): ShellRoute {
  const lang: Lang = /^\/en(?:\/|$)/.test(path) ? 'en' : 'es';
  const bare = lang === 'en' ? path.slice(3) : path;
  if (bare === '/') return { lang, kind: 'home' };
  const page = (lang === 'en' ? PUBLIC_PAGES_EN : PUBLIC_PAGES)[bare];
  if (page) return { lang, kind: 'page', path: bare, ...page };
  if (PRIVATE_ROUTES.some((re) => re.test(bare))) return { lang, kind: 'private' };
  return { lang, kind: 'missing' };
}

/** `/rankings/` and `/rankings` are the same screen: the form without the slash is the one kept. */
export function withoutTrailingSlash(path: string): string | null {
  if (path.length < 2 || !path.endsWith('/')) return null;
  const bare = path.replace(/\/+$/, '');
  return classifyPath(bare).kind === 'missing' ? null : bare;
}

/** Parts of `apps/web/index.html` and `en.html` that belong to one path only: its text and its structured data. */
const ONLY_BLOCK = /<!--only:(\S+?)-->([\s\S]*?)<!--\/only-->/g;
const CANONICAL = /<link\s+rel="canonical"\s+href="([^"]*)"\s*\/?>/;
/** Where each language has the page. In a shell, the home page. */
const ALTERNATE = /(<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href=")([^"]*)("\s*\/?>)\s*/g;
const NOINDEX = '<meta name="robots" content="noindex" />';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function setMeta(html: string, attr: 'name' | 'property', key: string, content: string): string {
  const tag = new RegExp(`(<meta\\s+${attr}="${key}"\\s+content=")[^"]*(")`);
  return html.replace(tag, (_m, before: string, after: string) => {
    return `${before}${escapeHtml(content)}${after}`;
  });
}

/** The shell as it should be served for one kind of path. */
export function renderShell(indexHtml: string, route: ShellRoute): string {
  const own = route.kind === 'home' ? '/' : route.kind === 'page' ? route.path : null;
  let html = indexHtml.replace(ONLY_BLOCK, (_block, path: string, content: string) =>
    path === own ? content : '',
  );
  if (route.kind === 'home') return html;

  if (route.kind === 'page') {
    const home = CANONICAL.exec(html)?.[1];
    if (home) {
      // The home page ends in a slash, `/` or `/en/`, and the paths start with one.
      const at = (base: string) => new URL(route.path.slice(1), base).href;
      const url = at(home);
      html = html.replace(ALTERNATE, (_m, before: string, to: string, after: string) => {
        return `${before}${at(to)}${after}\n    `;
      });
      html = html.replace(CANONICAL, `<link rel="canonical" href="${url}" />`);
      html = setMeta(html, 'property', 'og:url', url);
    }
    html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(route.title)}</title>`);
    html = setMeta(html, 'name', 'description', route.description);
    html = setMeta(html, 'property', 'og:title', route.title);
    html = setMeta(html, 'property', 'og:description', route.description);
    html = setMeta(html, 'name', 'twitter:title', route.title);
    html = setMeta(html, 'name', 'twitter:description', route.description);
    return html;
  }

  // Private screens and unknown paths: no canonical pointing at the home page, and not indexed.
  html = html.replace(CANONICAL, NOINDEX).replace(ALTERNATE, '');
  if (!html.includes(NOINDEX)) html = html.replace('</head>', `${NOINDEX}</head>`);
  if (route.kind === 'missing') {
    html = html.replace(
      /<title>[\s\S]*?<\/title>/,
      `<title>${route.lang === 'en' ? 'Page not found' : 'Página no encontrada'} | Menduch</title>`,
    );
  }
  return html;
}

/**
 * Static pages built as `<name>/index.html` (the guides). Their address ends in a slash, and the
 * form without it redirects there so each page has a single URL. English ones are `en/<name>`.
 */
export function staticPageDirs(webDist: string): Set<string> {
  const dirs = new Set<string>();
  if (!existsSync(webDist)) return dirs;
  for (const parent of ['', 'en/']) {
    if (!existsSync(join(webDist, parent))) continue;
    for (const entry of readdirSync(join(webDist, parent), { withFileTypes: true })) {
      const dir = parent + entry.name;
      if (entry.isDirectory() && existsSync(join(webDist, dir, 'index.html'))) dirs.add(dir);
    }
  }
  return dirs;
}

/** The page of a game for a dare link, so that WhatsApp shows the dare. Null if it carries none. */
export function renderDare(
  html: string,
  game: string,
  query: (key: string) => string | undefined,
  lang: Lang = 'es',
): string | null {
  const dare = dareText(game, query, lang);
  if (!html || !dare) return null;
  const titled = setMeta(html, 'property', 'og:title', dare.title);
  return setMeta(titled, 'property', 'og:description', dare.text);
}

/**
 * The racing game's page for a challenge or a neighbourhood link, so the preview WhatsApp shows
 * is the dare itself. Null when the address carries neither.
 */
export function renderRaceInvite(
  html: string,
  query: (key: string) => string | undefined,
  lang: Lang = 'es',
): string | null {
  const score = Number(query('reto'));
  const circuit = CIRCUIT_NAMES[query('barrio') ?? ''];
  if (!circuit || !Number.isInteger(score) || score <= 0 || score > 1_800_000) return null;
  const en = lang === 'en';
  const who = publicName(
    nameSchema
      .catch(en ? 'Driver' : 'Piloto')
      .parse(query('de')?.trim() || (en ? 'Your friend' : 'Tu amigo')),
  );
  const seconds = score / 1000;
  const time = lapTime(seconds, lang);
  if (en) {
    const place = circuit.replace(/^el /, '');
    const points = score.toLocaleString('en-US');
    const done = {
      derrape: `scored ${points} drift points in ${place}`,
      picada: `raced through traffic in ${place} and got ${time}`,
    }[query('modo') ?? ''];
    const dare = `${who} ${done ?? `got ${time} in ${place}`}. Can you beat that?`;
    const how = query('modo') === 'picada' ? 'Dodge the traffic' : 'Race against their car';
    const about = `${how} in the streets of Buenos Aires. Free, on your phone or computer.`;
    return setMeta(
      setMeta(html, 'property', 'og:title', dare),
      'property',
      'og:description',
      about,
    );
  }
  const mark =
    query('modo') === 'derrape'
      ? `sumó ${score.toLocaleString('es-AR')} puntos derrapando en ${circuit}`
      : query('modo') === 'picada'
        ? `corrió una picada en ${circuit} y clavó ${time}`
        : `hizo ${time} en ${circuit}`;
  const title = `${who} ${mark}. ¿Le ganás?`;
  const text = `${
    query('modo') === 'picada' ? 'Esquivá el tránsito' : 'Corré contra su auto'
  } por las calles de Buenos Aires. Gratis, en el celu o la compu.`;
  return setMeta(setMeta(html, 'property', 'og:title', title), 'property', 'og:description', text);
}

/** `1:02,35`, or `1:02.35` in English. */
function lapTime(seconds: number, lang: Lang): string {
  const rest = (seconds % 60).toFixed(2).padStart(5, '0');
  return `${Math.floor(seconds / 60)}:${lang === 'en' ? rest : rest.replace('.', ',')}`;
}

/** The best lap of each circuit as a table for the page about the game. Empty without any lap. */
export function renderRaceRecords(
  rows: { circuit: string; name: string; score: number }[],
  lang: Lang = 'es',
) {
  if (!rows.length) return '';
  const cells = rows.map(({ circuit, name, score }) => {
    const time = lapTime(score / 1000, lang);
    const place = CIRCUIT_NAMES[circuit]?.replace(/^el /, '') ?? circuit;
    const link = `<a href="${lang === 'en' ? '/en' : ''}/vuelta-portena/?barrio=${circuit}">${place}</a>`;
    return `<tr><td>${link}</td><td>${escapeHtml(name)}</td><td>${time}</td></tr>`;
  });
  if (lang === 'en') {
    return `<h2>The record of each neighborhood</h2>
<p>The fastest lap anyone has done on each circuit, as of today.</p>
<table><thead><tr><th>Neighborhood</th><th>Record by</th><th>Time</th></tr></thead>
<tbody>${cells.join('')}</tbody></table>`;
  }
  return `<h2>Los récords de cada barrio</h2>
<p>La vuelta más rápida que marcó alguien en cada circuito, al día de hoy.</p>
<table><thead><tr><th>Barrio</th><th>Récord de</th><th>Tiempo</th></tr></thead>
<tbody>${cells.join('')}</tbody></table>`;
}
const CIRCUIT_NAMES: Partial<Record<string, string>> = {
  centro: 'el Centro',
  palermo: 'Palermo',
  recoleta: 'Recoleta',
  once: 'Once',
  santelmo: 'San Telmo',
  belgrano: 'Belgrano',
  nunez: 'Núñez',
  caballito: 'Caballito',
  flores: 'Flores',
  devoto: 'Villa Devoto',
  delparque: 'Villa del Parque',
  paternal: 'La Paternal',
  retiro: 'Retiro',
  barracas: 'Barracas',
  villacrespo: 'Villa Crespo',
};
