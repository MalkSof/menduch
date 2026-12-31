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
export type ShellRoute =
  | { kind: 'home' }
  | { kind: 'page'; path: string; title: string; description: string }
  | { kind: 'private' }
  | { kind: 'missing' };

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
  if (path === '/') return { kind: 'home' };
  const page = PUBLIC_PAGES[path];
  if (page) return { kind: 'page', path, ...page };
  if (PRIVATE_ROUTES.some((re) => re.test(path))) return { kind: 'private' };
  return { kind: 'missing' };
}

/** `/rankings/` and `/rankings` are the same screen: the form without the slash is the one kept. */
export function withoutTrailingSlash(path: string): string | null {
  if (path.length < 2 || !path.endsWith('/')) return null;
  const bare = path.replace(/\/+$/, '');
  return classifyPath(bare).kind === 'missing' ? null : bare;
}

/** Parts of `apps/web/index.html` that belong to one path only: its text and its structured data. */
const ONLY_BLOCK = /<!--only:(\S+?)-->([\s\S]*?)<!--\/only-->/g;
const CANONICAL = /<link\s+rel="canonical"\s+href="([^"]*)"\s*\/?>/;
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
      const url = new URL(route.path, home).href;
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
  html = html.replace(CANONICAL, NOINDEX);
  if (!html.includes(NOINDEX)) html = html.replace('</head>', `${NOINDEX}</head>`);
  if (route.kind === 'missing') {
    html = html.replace(
      /<title>[\s\S]*?<\/title>/,
      '<title>Página no encontrada | Menduch</title>',
    );
  }
  return html;
}

/**
 * Static pages built as `<name>/index.html` (the guides). Their address ends in a slash, and the
 * form without it redirects there so each page has a single URL.
 */
export function staticPageDirs(webDist: string): Set<string> {
  const dirs = new Set<string>();
  if (!existsSync(webDist)) return dirs;
  for (const entry of readdirSync(webDist, { withFileTypes: true })) {
    if (entry.isDirectory() && existsSync(join(webDist, entry.name, 'index.html'))) {
      dirs.add(entry.name);
    }
  }
  return dirs;
}

/**
 * The racing game's page for a challenge or a neighbourhood link, so the preview WhatsApp shows
 * is the dare itself. Null when the address carries neither.
 */
export function renderRaceInvite(
  html: string,
  query: (key: string) => string | undefined,
): string | null {
  const score = Number(query('reto'));
  const circuit = CIRCUIT_NAMES[query('barrio') ?? ''];
  if (!circuit || !Number.isInteger(score) || score <= 0 || score > 1_800_000) return null;
  const who = publicName(nameSchema.catch('Piloto').parse(query('de')?.trim() || 'Tu amigo'));
  const seconds = score / 1000;
  const rest = (seconds % 60).toFixed(2).padStart(5, '0').replace('.', ',');
  const time = `${Math.floor(seconds / 60)}:${rest}`;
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

/** The best lap of each circuit as a table for the page about the game. Empty without any lap. */
export function renderRaceRecords(rows: { circuit: string; name: string; score: number }[]) {
  if (!rows.length) return '';
  const cells = rows.map(({ circuit, name, score }) => {
    const rest = ((score / 1000) % 60).toFixed(2).padStart(5, '0').replace('.', ',');
    const time = `${Math.floor(score / 60_000)}:${rest}`;
    const place = CIRCUIT_NAMES[circuit]?.replace(/^el /, '') ?? circuit;
    const link = `<a href="/vuelta-portena/?barrio=${circuit}">${place}</a>`;
    return `<tr><td>${link}</td><td>${escapeHtml(name)}</td><td>${time}</td></tr>`;
  });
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
