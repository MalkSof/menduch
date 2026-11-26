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

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'menduch-web-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(
    join(dir, 'index.html'),
    '<!doctype html><title>Menduch</title><div id="app"></div>',
  );
  writeFileSync(join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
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
    for (const path of ['/', '/r/abc123', '/agents', '/consent?client_id=x']) {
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

  it('never shadows API routes', async () => {
    expect((await m.app.request('/api/health')).status).toBe(200);
    const missing = await m.app.request('/api/nope');
    expect(missing.status).toBe(404);
    expect(await missing.text()).not.toContain('<div id="app">');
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
