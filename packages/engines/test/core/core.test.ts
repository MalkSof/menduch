import { describe, expect, it } from 'vitest';
import { createDefaultRegistry } from '../../src/index.js';
import { EngineRegistry } from '../../src/core/registry.js';
import { createRng, nextInt, shuffle } from '../../src/core/rng.js';
import { trucoEngine } from '../../src/truco/engine.js';

describe('rng', () => {
  it('is deterministic per seed and serializable', () => {
    const a = createRng('menduch');
    const b = createRng('menduch');
    const seqA = Array.from({ length: 20 }, () => nextInt(a, 1000));
    const seqB = Array.from({ length: 20 }, () => nextInt(b, 1000));
    expect(seqA).toEqual(seqB);
    const restored = JSON.parse(JSON.stringify(a)) as typeof a;
    expect(nextInt(restored, 1000)).toBe(nextInt(a, 1000));
  });

  it('different seeds diverge', () => {
    const a = createRng('a');
    const b = createRng('b');
    expect(Array.from({ length: 5 }, () => nextInt(a, 1e6))).not.toEqual(
      Array.from({ length: 5 }, () => nextInt(b, 1e6)),
    );
  });

  it('is roughly uniform', () => {
    const rng = createRng('uniform');
    const counts = Array.from({ length: 10 }, () => 0);
    for (let i = 0; i < 100_000; i++) counts[nextInt(rng, 10)]!++;
    for (const c of counts) expect(Math.abs(c - 10_000)).toBeLessThan(500);
  });

  it('shuffle is a permutation and does not mutate input', () => {
    const input = Array.from({ length: 40 }, (_, i) => i);
    const out = shuffle(createRng('s'), input);
    expect(out).not.toEqual(input);
    expect(out.toSorted((x, y) => x - y)).toEqual(input);
  });

  it('rejects invalid ranges', () => {
    expect(() => nextInt(createRng('x'), 0)).toThrow(RangeError);
  });
});

describe('registry', () => {
  it('ships truco and chess', () => {
    const reg = createDefaultRegistry();
    expect(reg.ids()).toEqual(['truco', 'chess']);
    expect(reg.get('truco')).toBe(trucoEngine);
    expect(reg.has('poker')).toBe(false);
    expect(() => reg.get('poker')).toThrow(/Unknown game/);
  });

  it('refuses duplicate ids', () => {
    expect(() => new EngineRegistry().register(trucoEngine).register(trucoEngine)).toThrow(
      /already registered/,
    );
  });
});
