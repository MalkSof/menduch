import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';
import { FOLDERS, PICTURES, toEnglish, toSpanish } from './addresses';
import { englishCopy, joinPages, pageOf, sources } from './pages';
import { TEXTS } from './texts';
import { translateHtml, translateScript, type Dictionary } from './translate';

const root = join(import.meta.dirname, '../../public');
const files = sources(root);
const from = (words: Dictionary) => ({ get: (p: string) => words[p], missing: () => undefined });
const same = (href: string) => href;

describe('the English copy of every page and game', () => {
  it.each(files)('%s has no phrase left in Spanish', (file) => {
    const missing = new Set<string>();
    const { path } = englishCopy(root, file, (phrase) => missing.add(phrase));
    expect([...missing], `add them in src/en/texts`).toEqual([]);
    expect(path).toMatch(/^\/en\//);
  });

  it.each(files.filter((f) => f.endsWith('.js')))('%s is still valid code', (file) => {
    expect(parseSync('copy.js', englishCopy(root, file).text).errors).toEqual([]);
  });

  it.each(files.filter((f) => pageOf(f)))(
    '%s tells search engines about both languages',
    (file) => {
      const { path, text } = englishCopy(root, file);
      expect(text).toMatch(/<html lang="en"/);
      expect(text).toContain(
        `<link rel="canonical" href="https://menduch.com${path.slice(0, -10)}"`,
      );
      expect(text).toMatch(/<a class="[\w-]+" href="[^"]+" hreflang="es" lang="es">Español<\/a>/);
      for (const [, json] of text.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
      )) {
        expect(() => JSON.parse(json ?? '') as unknown).not.toThrow();
      }
    },
  );

  it.each(files.filter((f) => /\.(?:html|js)$/.test(f)))('%s links to files that exist', (file) => {
    const { text } = englishCopy(root, file);
    const links = text.matchAll(
      /(?:href|src)="(\/[^"$?#]*)["?#]|from '(\/[^']*)'|import\('(\/[^']*)'\)/g,
    );
    for (const [, a, b, c] of links) {
      const address = a ?? b ?? c ?? '';
      if (/^\/(?:en\/)?(?:truco|rankings|agents)?$/.test(address)) continue;
      const spanish = toSpanish(address) ?? address;
      expect(existsSync(join(root, spanish)), `${address} in ${file}`).toBe(true);
    }
  });

  it('finds every page of public/', () => {
    const shared = new Set(['camara', 'comun', 'amigos']);
    const pages = files.flatMap((f) => pageOf(f) ?? []);
    const folders = Object.keys(FOLDERS).filter((f) => !shared.has(f));
    expect(pages.toSorted()).toEqual(folders.map((f) => `/${f}/`).toSorted());
    for (const folder of Object.keys(TEXTS)) expect(FOLDERS).toHaveProperty(folder);
  });

  it('opens WhatsApp with a message in English', () => {
    for (const file of files) expect(englishCopy(root, file).text).not.toContain('text=Hola');
  });

  it('joins a Spanish page with its copy', () => {
    const page = readFileSync(join(root, 'boxeo/index.html'), 'utf8');
    const html = joinPages(page, '/boxeo/', 'es');
    expect(html).toContain('hreflang="en" href="https://menduch.com/en/boxing/"');
    expect(html).toContain('hreflang="es" href="https://menduch.com/boxeo/"');
    expect(html).toContain('href="/en/boxing/" hreflang="en" lang="en">English</a>');
  });
});

describe('addresses', () => {
  it('go to English and back', () => {
    const all = ['/', '/truco#amigos', '/r/abc?code=1', '/boxeo/?amigo', '/camara/celu.html#A'];
    for (const es of [...all, ...Object.keys(PICTURES), ...files]) {
      const en = toEnglish(es);
      expect(en, `address ${es}`).toMatch(/^\/en\/|^\/assets\/en\//);
      expect(toSpanish(en ?? '')).toBe(es);
    }
    expect(toEnglish('/ping-pong-con-el-celular/')).toBe('/en/ping-pong-with-your-phone/');
    expect(toEnglish('/api/hit')).toBeNull();
    expect(toEnglish('/en/truco')).toBeNull();
    expect(toSpanish('/truco')).toBeNull();
  });
  it('have a picture for every name', () => {
    for (const english of Object.values(PICTURES)) {
      expect(existsSync(join(root, english)), `picture ${english}`).toBe(true);
    }
  });
});

describe('translating', () => {
  it('keeps the tags of a phrase, with their attributes, in the order of the translation', () => {
    const words = {
      'Tocá <b>Jugar</b> en la <a>portada</a>': 'On the <a>home page</a>, tap <b>Play</b>',
    };
    expect(
      translateHtml(
        '<p>Tocá <b class="x">Jugar</b> en la <a href="/">portada</a></p>',
        from(words),
        {
          link: () => '/en/',
        },
      ),
    ).toBe('<p>On the <a href="/en/">home page</a>, tap <b class="x">Play</b></p>');
  });
  it('puts the values of a template where the translation wants them', async () => {
    const words = { 'Saliste {0}.º de {1}': 'Out of {1}, you came {0:nth}' };
    const code = translateScript(
      'export default (a, b) => `Saliste ${a}.º de ${b}`',
      from(words),
      same,
    );
    const say = (await import(`data:text/javascript,${encodeURIComponent(code)}`)) as {
      default: (a: number, b: number) => string;
    };
    expect(say.default(2, 8)).toBe('Out of 8, you came 2nd');
    expect(say.default(12, 20)).toBe('Out of 20, you came 12th');
  });
  it('leaves the names that the code uses', () => {
    const words = { puntos: 'points', punto: 'point' };
    const out = (code: string) => translateScript(code, from(words), same);
    expect(out("if (como === 'puntos') ver('puntos')")).toBe(
      "if (como === 'puntos') ver('puntos')",
    );
    expect(out("n === 1 ? 'punto' : 'puntos'")).toBe("n === 1 ? 'point' : 'points'");
    expect(out("POSES[n ? 'punto' : 'puntos']")).toBe("POSES[n ? 'punto' : 'puntos']");
  });
  it('writes numbers the English way', () => {
    expect(translateHtml('<td>4.745</td>', from({}), { link: same })).toBe('<td>4,745</td>');
    expect(translateScript("n.replace('.', ',')", from({}), same)).toBe("n.replace('.', '.')");
  });
});
