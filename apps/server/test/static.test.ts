import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectPglite } from '../src/db/client.js';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { createMenduch, type Menduch } from '../src/server.js';
import { TEST_ENV } from './helpers.js';

let m: Menduch;
let dir: string;

const INDEX_HTML = `<!doctype html>
<html lang="es">
  <head>
    <title>Menduch: truco online con IA</title>
    <meta
      name="description"
      content="Home description"
    />
    <link rel="canonical" href="https://menduch.test/" />
    <meta property="og:url" content="https://menduch.test/" />
    <meta property="og:title" content="Home title" />
  </head>
  <body>
    <div id="app"><!--only:/--><h1>Truco online con IA</h1><!--/only--><!--only:/truco--><h2>Mesas</h2><!--/only--></div>
  </body>
</html>`;

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'menduch-web-'));
  mkdirSync(join(dir, 'assets'));
  mkdirSync(join(dir, 'como-jugar-al-truco'));
  writeFileSync(join(dir, 'index.html'), INDEX_HTML);
  writeFileSync(join(dir, 'como-jugar-al-truco', 'index.html'), '<h1>Cómo jugar al truco</h1>');
  writeFileSync(join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
  mkdirSync(join(dir, 'vuelta-portena'));
  writeFileSync(join(dir, 'vuelta-portena', 'juego.js'), 'export {}');
  mkdirSync(join(dir, 'ping-pong'));
  writeFileSync(join(dir, 'ping-pong', 'juego.js'), 'export {}');
  for (const game of ['camara', 'boxeo', 'basquet', 'tenis', 'esgrima', 'golf']) {
    mkdirSync(join(dir, game));
    writeFileSync(join(dir, game, 'juego.js'), 'export {}');
  }
  const env = { ...TEST_ENV, WEB_DIST: dir };
  m = await createMenduch(env, {
    database: await connectPglite('memory'),
    store: new MemoryLiveStore(),
  });
});
afterAll(async () => {
  await m.bots.stop();
  await m.database.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('single-origin production mode', () => {
  it('serves the SPA for client routes', async () => {
    for (const path of ['/', '/r/abc123', '/agents', '/consent?client_id=x', '/rankings']) {
      const res = await m.app.request(path);
      expect(res.status).toBe(200);
      expect(await res.text()).toContain('<div id="app">');
    }
  });

  it('serves hashed assets with long cache headers', async () => {
    const res = await m.app.request('/assets/app-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('immutable');
  });

  it.each([
    'vuelta-portena',
    'ping-pong',
    'camara',
    'boxeo',
    'basquet',
    'tenis',
    'esgrima',
    'golf',
  ])(
    'revalidates the files of %s, so a deploy never mixes old and new modules',
    async (game) => {
      const first = await m.app.request(`/${game}/juego.js`);
      expect(first.status).toBe(200);
      expect(first.headers.get('cache-control')).toBe('no-cache');
      const tag = first.headers.get('etag');
      expect(tag).toBeTruthy();
      const again = await m.app.request(`/${game}/juego.js`, {
        headers: { 'If-None-Match': tag! },
      });
      expect(again.status).toBe(304);
      expect(await again.text()).toBe('');
    },
  );

  it('never shadows API routes', async () => {
    expect((await m.app.request('/api/health')).status).toBe(200);
    const missing = await m.app.request('/api/nope');
    expect(missing.status).toBe(404);
    expect(await missing.text()).not.toContain('<div id="app">');
  });
});

describe('what search engines are told', () => {
  it('serves the home page as written, text included', async () => {
    const res = await m.app.request('/');
    const html = await res.text();
    expect(html).toContain('<h1>Truco online con IA</h1>');
    expect(html).toContain('<link rel="canonical" href="https://menduch.test/" />');
    expect(html).not.toContain('<h2>Mesas</h2>');
    expect(html).not.toContain('noindex');
    expect(res.headers.get('cache-control')).toBe('no-cache');
  });

  it('answers 404 for paths that are not pages', async () => {
    for (const path of ['/zzz-not-found', '/wp-sitemap.xml', '/llms.txt', '/r/abc/extra']) {
      const res = await m.app.request(path);
      expect(res.status).toBe(404);
      const html = await res.text();
      expect(html).toContain('<div id="app">');
      expect(html).toContain('<meta name="robots" content="noindex" />');
      expect(html).toContain('<title>Página no encontrada | Menduch</title>');
      expect(html).not.toContain('rel="canonical"');
      expect(html).not.toContain('Truco online con IA</h1>');
    }
  });

  it('keeps private screens out of the index', async () => {
    for (const path of ['/login', '/agents', '/r/abc123', '/i/CODE12', '/m/abc/replay']) {
      const html = await (await m.app.request(path)).text();
      expect(html).toContain('<meta name="robots" content="noindex" />');
      expect(html).not.toContain('rel="canonical"');
      expect(html).not.toContain('<h1>');
    }
  });

  it('gives the rankings page its own title and address', async () => {
    const html = await (await m.app.request('/rankings')).text();
    expect(html).toContain('<title>Ranking de jugadores y modelos de IA | Menduch</title>');
    expect(html).toContain('<link rel="canonical" href="https://menduch.test/rankings" />');
    expect(html).toContain('<meta property="og:url" content="https://menduch.test/rankings" />');
    expect(html).toContain('content="Ranking Elo de Menduch');
    expect(html).not.toContain('Home description');
    expect(html).not.toContain('noindex');
    expect(html).not.toContain('<h1>');
  });

  it('gives the truco page its own title, address and text', async () => {
    const html = await (await m.app.request('/truco')).text();
    expect(html).toContain(
      '<title>Truco argentino online gratis, sin registrarse | Menduch</title>',
    );
    expect(html).toContain('<link rel="canonical" href="https://menduch.test/truco" />');
    expect(html).toContain('<h2>Mesas</h2>');
    expect(html).not.toContain('<h1>');
    expect(html).not.toContain('noindex');
  });

  it('keeps one address per page', async () => {
    const guide = await m.app.request('/como-jugar-al-truco?ref=x');
    expect(guide.status).toBe(301);
    expect(guide.headers.get('location')).toBe('/como-jugar-al-truco/?ref=x');
    const served = await m.app.request('/como-jugar-al-truco/');
    expect(served.status).toBe(200);
    expect(await served.text()).toContain('Cómo jugar al truco');

    const rankings = await m.app.request('/rankings/');
    expect(rankings.status).toBe(301);
    expect(rankings.headers.get('location')).toBe('/rankings');

    const index = await m.app.request('/index.html');
    expect(index.status).toBe(301);
    expect(index.headers.get('location')).toBe('/');
  });

  it('sends the baseline security headers on pages and API alike', async () => {
    for (const path of ['/', '/api/health', '/zzz-not-found']) {
      const res = await m.app.request(path);
      expect(res.headers.get('strict-transport-security')).toBe('max-age=31536000');
      expect(res.headers.get('x-content-type-options')).toBe('nosniff');
      expect(res.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
      expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    }
  });
});

describe('origin secret (only through the CDN)', () => {
  it('rejects direct requests and lets CDN traffic and health checks through', async () => {
    const env = { ...TEST_ENV, ORIGIN_SECRET: 'cdn-secret-0123456789' };
    const locked = await createMenduch(env, {
      database: await connectPglite('memory'),
      store: new MemoryLiveStore(),
    });
    try {
      expect((await locked.app.request('/api/games')).status).toBe(403);
      expect((await locked.app.request('/mcp', { method: 'POST' })).status).toBe(403);
      expect((await locked.app.request('/api/health')).status).toBe(200);
      const viaCdn = await locked.app.request('/api/games', {
        headers: { 'x-origin-secret': 'cdn-secret-0123456789' },
      });
      expect(viaCdn.status).toBe(200);
    } finally {
      await locked.bots.stop();
      await locked.database.close();
    }
  });
});
