import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { toEnglish } from './en/addresses';
import { GAMES, GUIDES, SECTIONS } from './games';
import { fillShell } from './home-html';

const root = join(import.meta.dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const page = (href: string) => join(root, 'public', href, 'index.html');

describe('the list of games', () => {
  const shell = fillShell(read('index.html'));

  it.each(GAMES.map((g) => [g.id, g] as const))('%s can be opened, seen and found', (_id, g) => {
    // Truco is a screen of the app; the others are pages of their own.
    expect(!g.href.endsWith('/') || existsSync(page(g.href)), `page ${g.href}`).toBe(true);
    expect(existsSync(join(root, 'public', g.image)), `picture ${g.image}`).toBe(true);
    expect(read('public/sitemap.xml')).toContain(`<loc>https://menduch.com${g.href}</loc>`);
    expect(read('public/llms.txt')).toContain(`(https://menduch.com${g.href})`);
    expect(shell).toContain(`<a class="go" href="${g.href}"`);
  });

  it.each(GAMES.filter((g) => g.href.endsWith('/')).map((g) => [g.id, g] as const))(
    '%s counts its matches for /admin',
    (id, g) => {
      // The report files matches under the folder, and names them by the id of this list.
      expect(g.href).toBe(`/${id}/`);
      const code = read(`public/${id}/juego.js`);
      // The races have steps of their own.
      const race = id === 'vuelta-portena';
      expect(code).toMatch(race ? /contar\(!red \? 'carrera'/ : /\bempiezaPartida\([^)]/);
      expect(code).toContain(race ? "contar('llegada')" : 'terminaPartida();');
    },
  );

  it.each(GAMES.filter((g) => g.href.endsWith('/') && g.id !== 'vuelta-portena').map((g) => g.id))(
    '%s ends with a dare for a friend, and takes one',
    (id) => {
      const code = read(`public/${id}/juego.js`);
      expect(code).toContain(`new Reto('${id}')`);
      expect(code).toContain('reto.fin(');
      expect(code).toContain('reto.recibir(');
    },
  );

  it.each(['boxeo', 'futbol', 'tenis', 'basquet', 'golf', 'baile'])(
    '%s can make a video to share',
    (id) => {
      const code = read(`public/${id}/juego.js`);
      expect(code).toContain(`new Video('${id}'`);
      for (const call of ['empieza(', 'cuadro(', 'jugada(', 'fin(reto)', 'tirar()']) {
        expect(code).toContain(`video.${call}`);
      }
    },
  );

  it('shows every game once, the camera ones first', () => {
    const shown = [...shell.matchAll(/<article class="game game-(\w+)"/g)].map(([, how]) => how);
    expect(shown).toEqual([...SECTIONS.camera, ...SECTIONS.more].map((g) => g.phone));
    expect(shown).toHaveLength(GAMES.length);
    // A camera game says "Cámara" everywhere: no leftovers from when it was played another way.
    for (const g of SECTIONS.camera) expect([g.needs, g.phoneText]).toEqual([undefined, undefined]);
  });

  it.each(GUIDES)('the guide %s exists and is in the sitemap', (href) => {
    expect(existsSync(page(href))).toBe(true);
    expect(read('public/sitemap.xml')).toContain(`<loc>https://menduch.com${href}</loc>`);
  });

  it('can prove to indexnow.org that the site is ours', () => {
    const key = /key = '(\w+)'/.exec(read('../../scripts/indexnow.mjs'))?.[1] ?? '';
    expect(read(`public/${key}.txt`)).toBe(key);
  });

  it('fills every mark of index.html, with valid structured data', () => {
    expect(shell).not.toContain('<!--part:');
    const data = [...shell.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(data).toHaveLength(2);
    for (const [, json] of data) expect(() => JSON.parse(json ?? '') as unknown).not.toThrow();
    expect(() => fillShell('<!--part:nope-->')).toThrow('nope');
  });

  const english = fillShell(read('en.html'));

  it.each([...GAMES.map((g) => g.href), ...GUIDES.map(([href]) => href), '/', '/truco'])(
    '%s can be found in English too',
    (href) => {
      const url = `https://menduch.com${toEnglish(href)}`;
      expect(read('public/sitemap.xml')).toContain(`<loc>${url}</loc>`);
      expect(read('public/llms.txt')).toContain(`(${url})`);
    },
  );

  it.each(GAMES)('$id is on the English home page', (g) => {
    expect(english).toContain(`<a class="go" href="${toEnglish(g.href)}"`);
  });

  it('fills the English shell with the same marks', () => {
    const marks = (html: string) => [...html.matchAll(/<!--part:[\w-]+-->/g)].map(([m]) => m);
    expect(marks(read('en.html'))).toEqual(marks(read('index.html')));
    expect(english).toMatch(/<html lang="en"/);
    expect(english).not.toContain('<!--part:');
    const data = [
      ...english.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
    ];
    expect(data).toHaveLength(2);
    for (const [, json] of data) expect(() => JSON.parse(json ?? '') as unknown).not.toThrow();
  });
});
