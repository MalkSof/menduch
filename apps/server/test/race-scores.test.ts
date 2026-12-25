import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectPglite } from '../src/db/client.js';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { createMenduch, type Menduch } from '../src/server.js';
import {
  dailyRace,
  publicName,
  type DailyRace,
  type RaceBoard,
} from '../src/services/race-scores.js';
import { TEST_ENV } from './helpers.js';

let m: Menduch;
let ip = 0;
type Place = { kind: string; rank: number; score: number; total: number } | null;
type Placed = { lap: Place; drift: Place; daily: Place };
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
    expect(new Set(month.map((r) => r.circuit)).size).toBe(8);
    expect(new Set(month.map((r) => r.car)).size).toBe(4);
    expect(new Set(month.map((r) => r.kind)).size).toBe(2);
  });

  it('hides rude names', () => {
    expect(publicName('P u t 0')).toBe('P u t 0');
    expect(publicName('la pu ta')).toBe('Piloto');
    expect(publicName('Uri')).toBe('Uri');
  });
});
