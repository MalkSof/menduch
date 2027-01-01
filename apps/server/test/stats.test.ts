import { like } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectPglite } from '../src/db/client.js';
import { pageView } from '../src/db/schema/index.js';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { createMenduch, type Menduch } from '../src/server.js';
import {
  pagePath,
  referrerHost,
  statsDay,
  trafficSource,
  type StatsReport,
} from '../src/services/stats.js';
import { startMatch, TEST_ENV, TestUser } from './helpers.js';

const OWNER_EMAIL = 'owner@test.dev';
const BROWSER = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36';

let m: Menduch;
let owner: TestUser;
let player: TestUser;

/** A page view as a browser behind the CDN would send it. */
function hit(
  path: string,
  opts: { ip?: string; agent?: string; referrer?: string; source?: string } = {},
) {
  return m.app.request('/api/hit', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'user-agent': opts.agent ?? BROWSER,
      'x-forwarded-for': `10.9.9.9, ${opts.ip ?? '203.0.113.7'}`,
    },
    body: JSON.stringify({ path, referrer: opts.referrer, source: opts.source }),
  });
}

async function signUpAs(email: string, name: string): Promise<TestUser> {
  const res = await m.app.request('/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: 'correct-horse-battery', name }),
  });
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const { user } = (await res.json()) as { user: { id: string } };
  return new TestUser(m, user.id, name, cookie);
}

beforeAll(async () => {
  m = await createMenduch(
    { ...TEST_ENV, ADMIN_EMAILS: ` Owner@Test.dev , someone@else.dev ` },
    { database: await connectPglite('memory'), store: new MemoryLiveStore() },
  );
  owner = await signUpAs(OWNER_EMAIL, 'Owner');
  player = await TestUser.signUp(m, 'Player');
});
afterAll(async () => {
  await m.bots.stop();
  await m.database.close();
});

describe('how a page view is filed', () => {
  it('groups tables, invites and replays, and anything unknown', () => {
    const guides = new Set(['como-jugar-al-truco']);
    expect(pagePath('/')).toBe('/');
    expect(pagePath('/vuelta-portena/carrera')).toBe('/vuelta-portena/carrera');
    expect(pagePath('/vuelta-portena/inventado')).toBe('(otra)');
    expect(pagePath('/como-jugar-al-truco/?utm_source=x#envido', guides)).toBe(
      '/como-jugar-al-truco/',
    );
    expect(pagePath('/como-jugar-al-truco', guides)).toBe('/como-jugar-al-truco/');
    expect(pagePath('/rankings')).toBe('/rankings');
    expect(pagePath('/rankings/')).toBe('/rankings');
    expect(pagePath('/aviso/youtube')).toBe('/aviso/youtube');
    expect(pagePath('/aviso/publicitar')).toBe('/aviso/publicitar');
    expect(pagePath('/aviso/result')).toBe('/aviso/result');
    expect(pagePath('/aviso/como-jugar-al-truco', guides)).toBe('/aviso/como-jugar-al-truco');
    expect(pagePath('/aviso/inventado', guides)).toBe('(otra)');
    const games = new Set(['boxeo']);
    expect(pagePath('/boxeo/con-amigo', games)).toBe('/boxeo/con-amigo');
    expect(pagePath('/boxeo/con-amigo/mas', games)).toBe('(otra)');
    expect(pagePath('/boxeo/inventado', games)).toBe('(otra)');
    expect(pagePath('/inventado/jugo', games)).toBe('(otra)');
    expect(pagePath('/boxeo/reto', games)).toBe('/boxeo/reto');
    expect(pagePath('/boxeo/online', games)).toBe('/boxeo/online');
    expect(pagePath('/boxeo/video-compartido', games)).toBe('/boxeo/video-compartido');
    expect(pagePath('/boxeo/opina-bien', games)).toBe('/boxeo/opina-bien');
    expect(pagePath('/boxeo/opina-cualquiera', games)).toBe('(otra)');
    expect(pagePath('/inventado/reto', games)).toBe('(otra)');
    // Truco has no folder: its dares are counted here, its matches at the tables.
    expect(pagePath('/truco/reto-abierto')).toBe('/truco/reto-abierto');
    expect(pagePath('/truco/jugo')).toBe('(otra)');
    expect(pagePath('/r/abc123')).toBe('/r/*');
    expect(pagePath('/i/CODE12')).toBe('/i/*');
    expect(pagePath('/m/xyz/replay')).toBe('/m/*/replay');
    expect(pagePath('/esto-no-existe', guides)).toBe('(otra)');
    expect(pagePath('/wp-admin/setup.php', guides)).toBe('(otra)');
  });

  it('knows the English pages, and that their games are the same ones', () => {
    const guides = new Set(['boxeo', 'ping-pong', 'en/boxing', 'en/ping-pong', 'en/about']);
    guides.add('en/vuelta-portena');
    const filed = (path: string) => pagePath(path, guides);
    expect(filed('/en/')).toBe('/en/');
    expect(filed('/en/truco')).toBe('/en/truco');
    expect(filed('/en/r/abc123')).toBe('/en/r/*');
    expect(filed('/en/about/?r=ig')).toBe('/en/about/');
    expect(filed('/en/boxing/')).toBe('/en/boxing/');
    expect(filed('/en/boxing/con-amigo')).toBe('/boxeo/con-amigo');
    expect(filed('/en/ping-pong/jugo')).toBe('/ping-pong/jugo');
    expect(filed('/en/boxing/reto-abierto')).toBe('/boxeo/reto-abierto');
    expect(filed('/en/truco/reto')).toBe('/truco/reto');
    expect(filed('/en/boxeo/reto')).toBe('(otra)');
    expect(filed('/en/vuelta-portena/')).toBe('/en/vuelta-portena/');
    expect(filed('/en/vuelta-portena/carrera')).toBe('/vuelta-portena/carrera');
    expect(filed('/aviso/en/boxing')).toBe('/aviso/en/boxing');
    for (const path of ['/en/boxeo', '/en/boxing/x', '/en/x/jugo', '/en/aviso/result', '/en/x']) {
      expect(filed(path), `address ${path}`).toBe('(otra)');
    }
  });

  it('keeps only the site a visitor came from', () => {
    expect(referrerHost('https://www.instagram.com/reel/abc/?x=1', 'menduch.com')).toBe(
      'instagram.com',
    );
    expect(referrerHost('https://menduch.com/rankings', 'menduch.com')).toBe('');
    expect(referrerHost('not a url', 'menduch.com')).toBe('');
    expect(referrerHost(undefined, 'menduch.com')).toBe('');
  });

  it('names the network from the link, the site or the app’s own browser', () => {
    const from = (referrer?: string, source?: string, userAgent = BROWSER) =>
      trafficSource({ referrer, source, userAgent }, 'menduch.com');
    expect(from(undefined, 'ig')).toBe('instagram');
    expect(from('https://menduch.com/', 'w')).toBe('whatsapp');
    expect(from('https://l.facebook.com/l.php?u=x')).toBe('facebook');
    expect(from('https://t.co/abc')).toBe('x');
    expect(from('https://www.google.com.ar/')).toBe('google');
    expect(from(undefined, undefined, `${BROWSER} Instagram 400.0`)).toBe('instagram');
    expect(from(undefined, undefined, `${BROWSER} musical_ly_2026`)).toBe('tiktok');
    expect(from('https://foro.example/hilo')).toBe('foro.example');
    // A made-up tag says nothing.
    expect(from(undefined, '<script>')).toBe('');
    expect(from()).toBe('');
  });
});

describe('counting visits', () => {
  it('counts views and tells visitors apart without storing who they are', async () => {
    expect((await hit('/', { referrer: 'https://www.youtube.com/watch?v=1' })).status).toBe(204);
    await hit('/');
    await hit('/rankings');
    await hit('/', { ip: '198.51.100.20', referrer: 'https://l.instagram.com/?u=x' });

    const rows = await m.ctx.db.select().from(pageView);
    expect(rows).toHaveLength(3);
    expect(rows.every((r) => r.day === statsDay(Date.now()))).toBe(true);
    // Neither address appears anywhere in what is stored.
    expect(JSON.stringify(rows)).not.toMatch(/203\.0\.113\.7|198\.51\.100\.20|10\.9\.9\.9/);
    const home = rows.filter((r) => r.path === '/');
    expect(home.map((r) => r.views).toSorted((a, b) => a - b)).toEqual([1, 2]);
    expect(home.map((r) => r.referrer).toSorted()).toEqual(['instagram', 'youtube']);
  });

  it('keeps the steps of the racing game apart from the pages', async () => {
    const before = (await owner.get<StatsReport>('/api/admin/stats?days=7')).body;
    await hit('/vuelta-portena/listo');
    await hit('/vuelta-portena/carrera');
    await hit('/vuelta-portena/carrera');
    const { body } = await owner.get<StatsReport>('/api/admin/stats?days=7');
    expect(body.pages).toEqual(before.pages);
    expect(body.race.slice(0, 3)).toEqual([
      { path: '/vuelta-portena/', times: 0, visitors: 0 },
      { path: '/vuelta-portena/listo', times: 1, visitors: 1 },
      { path: '/vuelta-portena/carrera', times: 2, visitors: 1 },
    ]);
  });

  it('tells how each game does, counting a match between two screens once', async () => {
    const day = statsDay(Date.now());
    const row = (visitor: string, path: string, views = 1) => ({ day, visitor, path, views });
    await m.ctx.db
      .insert(pageView)
      .values([
        row('ana', '/boxeo/'),
        row('ana', '/boxeo/jugo', 3),
        row('ana', '/boxeo/con-amigo'),
        row('ana', '/boxeo/termino', 2),
        row('beto', '/boxeo/'),
        row('beto', '/boxeo/invitado'),
        row('caro', '/boxeo/'),
        row('ana', '/boxeo/reto', 2),
        row('caro', '/boxeo/reto-abierto'),
        row('ana', '/boxeo/video', 2),
        row('ana', '/boxeo/video-compartido'),
        row('ana', '/boxeo/opina-bien'),
        row('beto', '/boxeo/opina-bien'),
        row('ana', '/boxeo/pide-facil'),
      ]);
    const { body } = await owner.get<StatsReport>('/api/admin/stats?days=7');
    expect(body.games.find((g) => g.id === 'boxeo')).toEqual({
      id: 'boxeo',
      opened: 3,
      players: 2,
      finished: 1,
      matches: 4,
      withFriends: 1,
      daresSent: 2,
      daresOpened: 1,
      videos: 2,
      videosShared: 1,
      opinions: {
        'opina-bien': 2,
        'opina-maso': 0,
        'opina-mal': 0,
        'pide-facil': 1,
        'pide-dificil': 0,
        'pide-explicar': 0,
        'pide-andar': 0,
        'pide-mas': 0,
        'pide-nada': 0,
      },
    });
    expect(body.playsSince).toBe(day);
    // Two races from the test above.
    expect(body.days.at(-1)).toMatchObject({ players: 3, matches: 6 });
    expect(body.pages.some((p) => p.path.startsWith('/boxeo/') && p.path !== '/boxeo/')).toBe(
      false,
    );
    await m.ctx.db.delete(pageView).where(like(pageView.path, '/boxeo/%'));
  });

  it('adds what is played in English to the same game', async () => {
    const day = statsDay(Date.now());
    const row = (visitor: string, path: string) => ({ day, visitor, path, views: 1 });
    await m.ctx.db
      .insert(pageView)
      .values([
        row('ana', '/boxeo/'),
        row('ana', '/en/boxing/'),
        row('beto', '/en/boxing/'),
        row('beto', '/boxeo/jugo'),
      ]);
    const { body } = await owner.get<StatsReport>('/api/admin/stats?days=7');
    expect(body.games.find((g) => g.id === 'boxeo')).toMatchObject({ opened: 2, players: 1 });
    expect(body.pages.find((p) => p.path === '/en/boxing/')).toMatchObject({ visitors: 2 });
    await m.ctx.db.delete(pageView).where(like(pageView.path, '%/box%'));
  });

  it('counts clicks on the ads by place, apart from the pages', async () => {
    const report = async () => (await owner.get<StatsReport>('/api/admin/stats?days=7')).body;
    const before = (await report()).pages;
    await hit('/aviso/result');
    await hit('/aviso/result');
    await hit('/aviso/footer', { ip: '198.51.100.20' });
    const r = await report();
    expect(r.ads).toEqual([
      { place: 'result', clicks: 2, visitors: 1 },
      { place: 'footer', clicks: 1, visitors: 1 },
    ]);
    expect(r.pages).toEqual(before);
  });

  it('ignores crawlers, scripts and the owner', async () => {
    const before = await m.ctx.db.select().from(pageView);
    await hit('/agents', { agent: 'Mozilla/5.0 (compatible; Googlebot/2.1)' });
    await hit('/agents', { agent: 'curl/8.9.1' });
    await hit('/agents', { agent: '' });
    expect((await owner.post('/api/hit', { path: '/agents' })).status).toBe(204);
    expect(await m.ctx.db.select().from(pageView)).toEqual(before);
  });

  it('rejects a malformed hit', async () => {
    const res = await m.app.request('/api/hit', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': BROWSER },
      body: JSON.stringify({ path: 'x'.repeat(400) }),
    });
    expect(res.status).toBe(400);
  });
});

describe('the owner dashboard', () => {
  it('is only for the accounts listed in ADMIN_EMAILS', async () => {
    expect((await m.app.request('/api/admin/stats')).status).toBe(401);
    expect((await player.get('/api/admin/stats')).status).toBe(403);
    expect((await owner.get('/api/admin/stats')).status).toBe(200);
  });

  it('reports visits, sign-ups and matches per day', async () => {
    const rival = await TestUser.signUp(m, 'Rival');
    await startMatch(player, [player, rival], { gameId: 'truco', seats: 2 });

    const { body } = await owner.get<StatsReport>('/api/admin/stats?days=7');
    expect(body.days).toHaveLength(7);
    expect(body.days.map((d) => d.day)).toEqual(body.days.map((d) => d.day).toSorted());
    const today = body.days.at(-1);
    expect(today).toMatchObject({
      day: statsDay(Date.now()),
      visitors: 2,
      signups: 3,
      // One of truco between two people, and two races of one person.
      matches: 3,
      players: 3,
    });
    expect(body.days.slice(0, -1).every((d) => d.visitors === 0 && d.matches === 0)).toBe(true);
    expect(body.previous).toEqual({ visitors: 0, players: 0, matches: 0, signups: 0 });
    expect(body.games.find((g) => g.id === 'truco')).toEqual({
      id: 'truco',
      opened: null,
      players: 2,
      finished: 0,
      matches: 1,
      withFriends: 1,
      daresSent: 0,
      daresOpened: 0,
      videos: 0,
      videosShared: 0,
      opinions: {},
    });
    expect(body.pages[0]).toEqual({ path: '/', views: 3, visitors: 2 });
    expect(body.sources.map((r) => r.source).toSorted()).toEqual(['instagram', 'youtube']);
    expect(body.totals).toEqual({ accounts: 3, guests: 0, matches: 1 });
  });

  it('says how far the people from each network get', async () => {
    const reel = { ip: '198.51.100.77', source: 'tiktok' };
    await hit('/vuelta-portena/', reel);
    await hit('/vuelta-portena/carrera', { ip: reel.ip });
    await hit('/vuelta-portena/mitad', { ip: reel.ip });
    await hit('/vuelta-portena/', { ip: '198.51.100.78', source: 'tt' });
    const { body } = await owner.get<StatsReport>('/api/admin/stats?days=7');
    expect(body.sources).toContainEqual({ source: 'tiktok', visitors: 2, players: 1 });
    expect(body.race.find((r) => r.path === '/vuelta-portena/mitad')?.visitors).toBe(1);
  });
});
