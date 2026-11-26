import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/env.js';
import { KeyedLock } from '../src/live/lock.js';
import { RateLimiter } from '../src/mcp/rate-limit.js';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { computeEloUpdates } from '../src/services/elo.js';

describe('elo', () => {
  it('equal ratings: winner +16, loser -16', () => {
    const updates = computeEloUpdates(
      [
        { userId: 'a', side: 0, result: 'win' },
        { userId: 'b', side: 1, result: 'loss' },
      ],
      new Map(),
    );
    expect(updates).toEqual([
      { userId: 'a', result: 'win', rating: 1216 },
      { userId: 'b', result: 'loss', rating: 1184 },
    ]);
  });

  it('upsets move more points; draws move toward each other', () => {
    const ratings = new Map([
      ['strong', 1600],
      ['weak', 1200],
    ]);
    const [, weak] = computeEloUpdates(
      [
        { userId: 'strong', side: 0, result: 'loss' },
        { userId: 'weak', side: 1, result: 'win' },
      ],
      ratings,
    );
    expect(weak!.rating - 1200).toBeGreaterThan(28);
    const draw = computeEloUpdates(
      [
        { userId: 'strong', side: 0, result: 'draw' },
        { userId: 'weak', side: 1, result: 'draw' },
      ],
      ratings,
    );
    expect(draw[0]!.rating).toBeLessThan(1600);
    expect(draw[1]!.rating).toBeGreaterThan(1200);
  });

  it('teams use the side average', () => {
    const updates = computeEloUpdates(
      [
        { userId: 'a', side: 0, result: 'win' },
        { userId: 'b', side: 1, result: 'loss' },
        { userId: 'c', side: 0, result: 'win' },
        { userId: 'd', side: 1, result: 'loss' },
      ],
      new Map(),
    );
    expect(updates.map((u) => u.rating)).toEqual([1216, 1184, 1216, 1184]);
  });
});

describe('KeyedLock', () => {
  it('serializes work per key and keeps going after errors', async () => {
    const lock = new KeyedLock();
    const order: string[] = [];
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    await Promise.allSettled([
      lock.run('m', async () => {
        await sleep(30);
        order.push('a');
      }),
      lock.run('m', async () => {
        order.push('b');
        throw new Error('boom');
      }),
      lock.run('m', async () => {
        await sleep(1);
        order.push('c');
      }),
      lock.run('other', async () => {
        order.push('x');
      }),
    ]);
    expect(order).toEqual(['x', 'a', 'b', 'c']);
  });
});

describe('MemoryLiveStore', () => {
  it('compare-and-set honours versions', async () => {
    const store = new MemoryLiveStore();
    const base = {
      matchId: 'm',
      gameId: 'truco',
      seatCount: 2,
      state: { n: 1 },
      seq: 0,
      version: 1,
    };
    expect(await store.compareAndSet(base, 0)).toBe(true);
    expect(await store.compareAndSet(base, 0)).toBe(false);
    expect(await store.compareAndSet({ ...base, version: 2, seq: 1 }, 1)).toBe(true);
    expect(await store.compareAndSet({ ...base, version: 3 }, 1)).toBe(false);
    expect((await store.get('m'))?.version).toBe(2);
  });

  it('delivers published messages to subscribers', async () => {
    const store = new MemoryLiveStore();
    const got: unknown[] = [];
    const off = await store.subscribe('ch', (m) => got.push(m));
    await store.publish('ch', { a: 1 });
    await new Promise((r) => setTimeout(r, 0));
    await off();
    await store.publish('ch', { a: 2 });
    await new Promise((r) => setTimeout(r, 0));
    expect(got).toEqual([{ a: 1 }]);
  });
});

describe('env', () => {
  it('requires a strong auth secret and a database in production', () => {
    expect(() => loadEnv({ BETTER_AUTH_SECRET: 'short' })).toThrow(/at least 32/);
    expect(() => loadEnv({ NODE_ENV: 'production', BETTER_AUTH_SECRET: 'x'.repeat(40) })).toThrow(
      /DATABASE_URL/,
    );
    expect(loadEnv({ BETTER_AUTH_SECRET: 'x'.repeat(40) }).PORT).toBe(3000);
  });
});

describe('RateLimiter', () => {
  it('allows a burst, then refills over time', () => {
    let now = 0;
    const limiter = new RateLimiter(60, () => now);
    for (let i = 0; i < 60; i++) expect(limiter.take('a')).toBe(true);
    expect(limiter.take('a')).toBe(false);
    expect(limiter.take('b')).toBe(true); // per agent
    now += 1000; // one token per second at 60/min
    expect(limiter.take('a')).toBe(true);
    expect(limiter.take('a')).toBe(false);
  });
});
