import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GAMES, GUIDES } from './games';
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

  it.each(GUIDES)('the guide %s exists and is in the sitemap', (href) => {
    expect(existsSync(page(href))).toBe(true);
    expect(read('public/sitemap.xml')).toContain(`<loc>https://menduch.com${href}</loc>`);
  });

  it('fills every mark of index.html, with valid structured data', () => {
    expect(shell).not.toContain('<!--part:');
    const data = [...shell.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    expect(data).toHaveLength(2);
    for (const [, json] of data) expect(() => JSON.parse(json ?? '') as unknown).not.toThrow();
    expect(() => fillShell('<!--part:nope-->')).toThrow('nope');
  });
});
