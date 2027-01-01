import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, posix } from 'node:path';
import { FOLDERS, PICTURES, toEnglish, toSpanish } from './addresses.ts';
import { TEXTS, common } from './texts/index.ts';
import { translateHtml, translateScript, type Lookup } from './translate.ts';

/**
 * Writes the English copy of the pages and games of `public/` at build time (vite.config.ts).
 * Style sheets, pictures and libraries are not copied: the English pages use the Spanish ones.
 */
const SITE = 'https://menduch.com';

/** Files that get an English copy, as paths from the root of the site. */
export function sources(root: string): string[] {
  const found = ['/malka.js'];
  for (const folder of Object.keys(FOLDERS)) {
    if (!existsSync(join(root, folder))) continue;
    for (const name of readdirSync(join(root, folder))) {
      if (/\.(?:html|js|webmanifest)$/.test(name)) found.push(`/${folder}/${name}`);
    }
  }
  return found;
}

/** What an address written in the file `from` is called from its English copy. */
function relink(root: string, from: string) {
  const known = new Set(sources(root));
  const linked = (full: string): string => {
    // The link to the other language points back.
    const back = toSpanish(full);
    if (back) return back;
    const path = full.replace(/[?#].*$/, '');
    const isPage = path.endsWith('/') || !posix.basename(path).includes('.');
    const copied = isPage || known.has(path) || Object.hasOwn(PICTURES, path);
    return (copied && toEnglish(full)) || full;
  };
  return (address: string): string => {
    if (address.startsWith(SITE)) return SITE + linked(address.slice(SITE.length) || '/');
    // The message that WhatsApp opens with, written for whoever sends it.
    const [chat, message] = address.split('?text=');
    if (chat?.startsWith('https://wa.me/') && message) {
      const spanish = decodeURIComponent(message);
      return `${chat}?text=${encodeURIComponent(common[spanish] ?? spanish)}`;
    }
    if (/^(?:[a-z][\w+.-]*:|#|\/\/|\{|$)/i.test(address)) return address;
    if (address.startsWith('/')) return linked(address);
    const slash = address.endsWith('/') ? '/' : '';
    return linked(posix.resolve(posix.dirname(from), address) + slash);
  };
}

/** The dictionary for a file: its folder's words first, then the ones every page shares. */
export function lookup(from: string, missing: (phrase: string) => void): Lookup {
  const own = TEXTS[from.split('/')[1] ?? ''] ?? {};
  return {
    get: (phrase) =>
      Object.hasOwn(own, phrase)
        ? own[phrase]
        : Object.hasOwn(common, phrase)
          ? common[phrase]
          : undefined,
    missing,
  };
}

/** The games whose menu has one link per row: there the two links share one, on this side. */
const ROWS: Readonly<Record<string, string>> = {
  '/golf/': 'center',
  '/esgrima/': 'center',
  '/futbol/': 'start',
  '/baile/': 'start',
  '/boxeo/': 'start',
  '/basquet/': 'start',
  '/tenis/': 'start',
};

/**
 * Joins a page with its copy in the other language: `<link rel="alternate">` for search engines,
 * and a link that people can see, in the header of a guide or next to a game's "Volver a Menduch".
 */
export function joinPages(html: string, spanish: string, locale: 'es' | 'en'): string {
  const english = toEnglish(spanish);
  if (!english) return html;
  const links = [
    ['es', spanish],
    ['en', english],
    ['x-default', english],
  ].map(([lang, path]) => `<link rel="alternate" hreflang="${lang}" href="${SITE}${path}" />`);
  const [other, to, name] =
    locale === 'es' ? ['en', english, 'English'] : ['es', spanish, 'Español'];
  const link = (css: string) =>
    `<a class="${css}" href="${to}" hreflang="${other}" lang="${other}">${name}</a>`;
  return html
    .replace(/<link\s+rel="canonical"[^>]*>/, (tag) => [tag, ...links].join('\n    '))
    .replace(/<a class="cta"/, (cta) => (html.includes('/guia.css') ? link('idioma') + cta : cta))
    .replace(
      /<a class="([\w-]+)" href="\/(?:en\/)?">(?:Volver a|Back to) Menduch<\/a>/,
      (back, css: string) => {
        const side = ROWS[spanish];
        const both = `${back} ${link(css)}`;
        return side
          ? `<div style="display: flex; flex-wrap: wrap; gap: 0 28px; justify-content: ${side}">${both}</div>`
          : both;
      },
    );
}

/** The address of the page a file is, if it is one that search engines should know. */
export const pageOf = (file: string) =>
  file.endsWith('/index.html') ? file.slice(0, -'index.html'.length) : null;

/** The English copy of one file. `missing` gets the phrases that the dictionary lacks. */
export function englishCopy(
  root: string,
  from: string,
  missing: (phrase: string) => void = () => undefined,
): { path: string; text: string } {
  const code = readFileSync(join(root, from), 'utf8');
  const look = lookup(from, missing);
  const link = relink(root, from);
  const path = toEnglish(from) ?? from;
  if (from.endsWith('.js')) return { path, text: translateScript(code, look, link) };
  if (from.endsWith('.webmanifest')) {
    const app = JSON.parse(code) as Record<string, unknown>;
    const { description, id, start_url: start, icons } = app as Record<string, string>;
    const say = (phrase: string) => {
      const english = look.get(phrase);
      if (english === undefined) missing(phrase);
      return english ?? phrase;
    };
    return {
      path,
      text: JSON.stringify({
        ...app,
        description: say(description ?? ''),
        id: link(id ?? ''),
        start_url: link(start ?? ''),
        lang: 'en',
        icons: (icons as unknown as { src: string }[]).map((i) => ({ ...i, src: link(i.src) })),
      }),
    };
  }
  const html = translateHtml(code, look, { link });
  const page = pageOf(from);
  return { path, text: page ? joinPages(html, page, 'en') : html };
}
