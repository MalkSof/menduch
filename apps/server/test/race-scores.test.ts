import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectPglite } from '../src/db/client.js';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { createMenduch, type Menduch } from '../src/server.js';
import { renderRaceInvite, renderRaceRecords } from '../src/http/web-shell.js';
import { CIRCUITS } from '../src/realtime/race.js';
import {
  BARRIOS,
  type BarrioBoard,
  dailyRace,
  publicName,
  type DailyRace,
  type RaceBoard,
} from '../src/services/race-scores.js';
import { raceBarrio } from '../src/db/schema/index.js';
import { TEST_ENV } from './helpers.js';

let m: Menduch;
let ip = 0;
type Place = { kind: string; rank: number; score: number; total: number } | null;
type Placed = { lap: Place; short: Place; drift: Place; daily: Place };
const send = async (data: Record<string, unknown>) => {
  const res = await m.app.request('/api/race/scores', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${++ip}` },
    body: JSON.stringify({ car: 'taxi', circuit: 'palermo', ...data }),
  });
  return { status: res.status, body: (await res.json()) as Placed };
};
const get = async <T>(path: string) => (await (await m.app.request(path)).json()) as T;
const ana = 'ana-0000-1111-2222';
const beto = 'beto-0000-1111-2222';

beforeAll(async () => {
  m = await createMenduch(TEST_ENV, {
    database: await connectPglite('memory'),
    store: new MemoryLiveStore(),
  });
});
afterAll(async () => {
  await m.bots.stop();
  await m.database.close();
});

describe('race scores', () => {
  it('keeps each player’s best and ranks them, laps up and drifts down', async () => {
    await send({ player: ana, name: 'Ana', lap: 120_000, drift: 900 });
    const first = await send({ player: beto, name: 'Beto', lap: 110_000, drift: 400 });
    expect(first.body.lap).toEqual({ kind: 'vuelta', rank: 1, score: 110_000, total: 2 });
    expect(first.body.drift).toMatchObject({ rank: 2, total: 2 });
    // A worse race changes nothing.
    const worse = await send({ player: beto, name: 'Beto', lap: 130_000, drift: 100 });
    expect(worse.body.lap).toMatchObject({ rank: 1, score: 110_000 });

    const board = await get<{ lap: RaceBoard; drift: RaceBoard }>(
      `/api/race/scores?circuit=palermo&player=${ana}`,
    );
    expect(board.lap.top.map((r) => [r.name, r.you])).toEqual([
      ['Beto', false],
      ['Ana', true],
    ]);
    expect(board.lap.mine).toEqual({ rank: 2, score: 120_000 });
    // The browser's id would let anybody overwrite the row.
    expect(JSON.stringify(board)).not.toContain(beto);
  });

  it('ranks the short race on its own and tells the place before signing up', async () => {
    const ask = (q: string) =>
      get<{ rank: number; total: number; above: { name: string; score: number } | null }>(
        `/api/race/rank?circuit=once&${q}`,
      );
    expect(await ask('board=corta&score=50000')).toEqual({ rank: 1, total: 1, above: null });
    const { body } = await send({ player: ana, name: 'Ana', circuit: 'once', short: 48_000 });
    expect(body.short).toMatchObject({ rank: 1, total: 1 });
    expect(await ask('board=corta&score=50000')).toEqual({
      rank: 2,
      total: 2,
      above: { name: 'Ana', score: 48_000 },
    });
    // Asking saves nothing, and an impossible time never gets in.
    const cheat = await send({ player: beto, name: 'Beto', circuit: 'once', short: 9000 });
    expect(cheat.body.short).toBeNull();
    const board = await get<{ short: RaceBoard }>('/api/race/scores?circuit=once');
    expect(board.short.total).toBe(1);
    expect((await m.app.request('/api/race/rank?circuit=once&board=x&score=1')).status).toBe(400);
  });

  it('names the neighbourhood that won last week', async () => {
    const { since } = await m.services.raceScores.barrios();
    const day = (back: number) =>
      new Date(Date.parse(`${since}T00:00:00Z`) - back * 86_400_000).toISOString().slice(0, 10);
    await m.database.db.insert(raceBarrio).values([
      { day: day(1), player: 'semana-pasada-0001', barrio: 'boedo', points: 40 },
      { day: day(7), player: 'semana-pasada-0002', barrio: 'flores', points: 60 },
      { day: day(8), player: 'semana-pasada-0003', barrio: 'boedo', points: 90 },
    ]);
    const { champion } = await m.services.raceScores.barrios();
    expect(champion).toEqual({ barrio: 'flores', points: 60, players: 1 });
  });

  it('lists the best lap of each circuit for the page about the game', async () => {
    const records = await m.services.raceScores.records();
    expect(records).toContainEqual({ circuit: 'palermo', name: 'Beto', score: 110_000 });
    const html = renderRaceRecords([{ circuit: 'centro', name: '<b>Uri</b>', score: 120_941 }]);
    expect(html).toContain('>Centro</a></td><td>&lt;b&gt;Uri&lt;/b&gt;</td><td>2:00,94</td>');
    expect(renderRaceRecords([])).toBe('');
  });

  it('ignores impossible marks and rejects malformed ones', async () => {
    const { body } = await send({ player: ana, name: 'Ana', lap: 50_000 });
    expect(body.lap).toBeNull();
    expect((await send({ player: 'x', name: 'Ana' })).status).toBe(400);
    expect((await send({ player: ana, name: 'Ana', circuit: 'narnia' })).status).toBe(400);
  });

  it('has one race a day, and only takes marks for it', async () => {
    const today = await get<DailyRace & { board: RaceBoard }>('/api/race/daily');
    expect(today).toMatchObject({ ...dailyRace(today.day), board: { total: 0, mine: null } });
    const mark = { day: today.day, score: today.kind === 'derrape' ? 900 : 125_000 };
    const race = { player: ana, name: 'Ana', circuit: today.circuit, car: today.car };
    expect((await send({ ...race, daily: mark })).body.daily).toMatchObject({ rank: 1, total: 1 });
    expect((await send({ ...race, daily: { ...mark, day: '2020-01-01' } })).body.daily).toBeNull();
  });

  it('visits every circuit and every kind of race', () => {
    const month = Array.from({ length: 30 }, (_, i) =>
      dailyRace(`2027-01-${String(i + 1).padStart(2, '0')}`),
    );
    expect(new Set(month.map((r) => r.circuit)).size).toBe(CIRCUITS.length);
    expect(new Set(month.map((r) => r.car)).size).toBe(4);
    expect(new Set(month.map((r) => r.kind)).size).toBe(2);
  });

  it('hides rude names', () => {
    expect(publicName('P u t 0')).toBe('P u t 0');
    expect(publicName('la pu ta')).toBe('Piloto');
    expect(publicName('Uri')).toBe('Uri');
  });
});

const post = (path: string, data: unknown) =>
  m.app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.1.${++ip}` },
    body: JSON.stringify(data),
  });

describe('challenge laps', () => {
  const lap = {
    id: 'abcdef0123456789',
    player: ana,
    name: 'Ana',
    car: 'fito',
    circuit: 'once',
    kind: 'corta',
    score: 44_120,
    track: Array.from({ length: 80 }, (_, i) => i - 40),
  };

  it('gives the lap back by its id, without saying whose browser sent it', async () => {
    expect((await post('/api/race/ghosts', lap)).status).toBe(204);
    // Nobody can replace a lap that was already sent.
    await post('/api/race/ghosts', { ...lap, player: beto, score: 1 });
    const { id: _id, player: _player, ...shown } = lap;
    expect(await get(`/api/race/ghosts/${lap.id}`)).toEqual(shown);
    expect((await m.app.request('/api/race/ghosts/0000000000000000')).status).toBe(404);
  });

  it('links a record to the lap behind it, so anyone can race that car', async () => {
    const mark = { player: 'dora-0000-1111-2222', name: 'Dora', car: 'fito' };
    await send({ ...mark, circuit: 'nunez', short: 41_000 });
    const top = async () =>
      (await get<{ short: RaceBoard }>('/api/race/scores?circuit=nunez')).short.top[0];
    expect(await top()).toMatchObject({ name: 'Dora', ghost: null });
    const id = 'dora567890abcdef';
    await post('/api/race/ghosts', { ...lap, ...mark, id, circuit: 'nunez', score: 41_000 });
    expect(await top()).toMatchObject({ name: 'Dora', ghost: id });
  });

  it('rejects laps that are not laps', async () => {
    expect((await post('/api/race/ghosts', { ...lap, track: [1, 2, 3] })).status).toBe(400);
    expect((await post('/api/race/ghosts', { ...lap, track: ['x'] })).status).toBe(400);
    expect((await post('/api/race/ghosts', { ...lap, id: '../etc' })).status).toBe(400);
  });

  it('keeps the latest thirty of each player', async () => {
    const id = (i: number) => `carla${String(i).padStart(11, '0')}`;
    for (let i = 0; i < 32; i++) {
      await post('/api/race/ghosts', { ...lap, id: id(i), player: 'carla-000-1111-2222' });
    }
    expect((await m.app.request(`/api/race/ghosts/${id(0)}`)).status).toBe(404);
    expect((await m.app.request(`/api/race/ghosts/${id(31)}`)).status).toBe(200);
    expect((await m.app.request(`/api/race/ghosts/${lap.id}`)).status).toBe(200);
  });

  it('writes the dare in the preview of the link', () => {
    const page =
      '<meta property="og:title" content="x"><meta property="og:description" content="y">';
    const preview = (q: Record<string, string>) => renderRaceInvite(page, (k) => q[k]);
    expect(preview({ barrio: 'palermo', reto: '125340', de: 'Uri"><b>' })).toContain(
      'content="Uri&quot;b hizo 2:05,34 en Palermo. ¿Le ganás?"',
    );
    expect(preview({ barrio: 'narnia', reto: '125340' })).toBeNull();
    expect(preview({ barrio: 'palermo' })).toBeNull();
    const dare: Record<string, string> = { barrio: 'centro', reto: '125340', de: 'Uri' };
    expect(renderRaceInvite(page, (k) => dare[k], 'en')).toContain(
      'content="Uri got 2:05.34 in Centro. Can you beat that?"',
    );
    const row = { circuit: 'centro', name: 'Uri', score: 125_340 };
    expect(renderRaceRecords([row], 'en')).toContain('<td>Uri</td><td>2:05.34</td>');
  });
});

describe('neighbourhoods', () => {
  const race = async (player: string, barrio: string, place?: number) =>
    (await (await post('/api/race/barrios', { player, barrio, place })).json()) as BarrioBoard & {
      points: number;
    };

  it('adds up this week’s races and says who is right above', async () => {
    expect(await race(ana, 'palermo', 1)).toMatchObject({ points: 20, mine: { rank: 1 } });
    await race(ana, 'palermo');
    const once = await race(beto, 'once', 3);
    expect(once.mine).toEqual({
      barrio: 'once',
      points: 15,
      players: 1,
      rank: 2,
      above: { barrio: 'palermo', points: 30, players: 1 },
    });
    expect((await get<BarrioBoard>('/api/race/barrios')).top.map((r) => r.barrio)).toEqual([
      'palermo',
      'once',
    ]);
    expect((await post('/api/race/barrios', { player: ana, barrio: 'narnia' })).status).toBe(400);
  });

  it('has a daily limit per player, who can only race for one at a time', async () => {
    for (let i = 0; i < 12; i++) await race(beto, 'once', 1);
    expect((await race(beto, 'boedo')).mine).toMatchObject({ rank: 1, points: 200 });
    expect((await get<BarrioBoard>('/api/race/barrios?barrio=once')).mine).toBeNull();
  });

  it('is the same list the game shows', () => {
    const js = readFileSync(
      new URL('../../web/public/vuelta-portena/equipos.js', import.meta.url),
      'utf8',
    );
    const shown = [...js.matchAll(/'([^']+)'\.split/g)].flatMap((g) => (g[1] ?? '').split(','));
    const ids = shown.map((n) =>
      n.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll(' ', '-'),
    );
    expect(ids.toSorted()).toEqual([...BARRIOS].toSorted());
  });
});
