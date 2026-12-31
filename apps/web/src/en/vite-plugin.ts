import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Plugin } from 'vite';
import { toSpanish } from './addresses.ts';
import { englishCopy, joinPages, pageOf, sources } from './pages.ts';

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  webmanifest: 'application/manifest+json',
};

/** Adds the English site: the copies of the pages of `public/`, and the links between the two. */
export function englishSite(root: string): Plugin {
  const pages = join(root, 'public');
  let out = join(root, 'dist');
  /** One file as the site serves it, in either language. Null for the ones left as they are. */
  function render(address: string): string | null {
    const spanish = toSpanish(address) ?? address;
    const file = spanish.endsWith('/') ? `${spanish}index.html` : spanish;
    if (!sources(pages).includes(file)) return null;
    if (spanish !== address) return englishCopy(pages, file).text;
    const page = pageOf(file);
    return page && joinPages(readFileSync(join(pages, file), 'utf8'), page, 'es');
  }
  return {
    name: 'menduch-english',
    configResolved(config) {
      out = join(config.root, config.build.outDir);
    },
    closeBundle() {
      // Vite has copied public/ by now.
      if (!existsSync(join(out, 'index.html'))) return;
      const write = (path: string, text: string) => {
        mkdirSync(dirname(join(out, path)), { recursive: true });
        writeFileSync(join(out, path), text);
      };
      for (const file of sources(pages)) {
        const copy = englishCopy(pages, file, (phrase) => {
          throw new Error(`No English for "${phrase}" (${file}). Add it in src/en/texts.`);
        });
        write(copy.path, copy.text);
        const page = pageOf(file);
        if (page) write(file, render(page) ?? '');
      }
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '/').replace(/[?#].*$/, '');
        const text = /^\/(?:@|src\/|node_modules\/)/.test(path) ? null : render(path);
        if (text !== null) {
          const type = /\.(\w+)$/.exec(path)?.[1] ?? 'html';
          res.setHeader('Content-Type', TYPES[type] ?? 'text/plain');
          res.end(text);
          return;
        }
        if (path.startsWith('/en/') && !/\.\w+$/.test(path)) req.url = '/en.html';
        next();
      });
    },
  };
}
