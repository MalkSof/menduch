import { describe, expect, it } from 'vitest';
import {
  envidoNoQueridoPoints,
  envidoQueridoPoints,
  faltaValue,
  nextEnvidoCalls,
} from '../../src/truco/scoring.js';
import { DEFAULT_TRUCO_CONFIG } from '../../src/truco/logic.js';
import type { EnvidoCall } from '../../src/truco/types.js';

const E = 'envido' as const;
const R = 'real_envido' as const;
const F = 'falta_envido' as const;

// [chain, points if accepted (falta = 99), points if rejected]
const CHAINS: [EnvidoCall[], number, number][] = [
  [[E], 2, 1],
  [[E, E], 4, 2],
  [[E, R], 5, 2],
  [[E, E, R], 7, 4],
  [[R], 3, 1],
  [[F], 99, 1],
  [[E, F], 99, 2],
  [[E, E, F], 99, 4],
  [[E, R, F], 99, 5],
  [[E, E, R, F], 99, 7],
  [[R, F], 99, 3],
];

describe('envido chains', () => {
  it.each(CHAINS)('%j quiero=%i no_quiero=%i', (chain, quiero, noQuiero) => {
    expect(envidoQueridoPoints(chain, 99)).toBe(quiero);
    expect(envidoNoQueridoPoints(chain)).toBe(noQuiero);
  });

  it('only valid raises are offered', () => {
    expect(nextEnvidoCalls([])).toEqual([E, R, F]);
    expect(nextEnvidoCalls([E])).toEqual([E, R, F]);
    expect(nextEnvidoCalls([E, E])).toEqual([R, F]);
    expect(nextEnvidoCalls([E, R])).toEqual([F]);
    expect(nextEnvidoCalls([E, E, R])).toEqual([F]);
    expect(nextEnvidoCalls([R])).toEqual([F]);
    expect(nextEnvidoCalls([F])).toEqual([]);
    expect(nextEnvidoCalls([E, E, R, F])).toEqual([]);
  });
});

describe('falta envido value', () => {
  const cfg = DEFAULT_TRUCO_CONFIG;

  it('leader_remaining: what the leader lacks to win', () => {
    expect(faltaValue(cfg, [10, 20], 0)).toBe(10);
    expect(faltaValue(cfg, [10, 20], 1)).toBe(10);
    expect(faltaValue(cfg, [0, 0], 0)).toBe(30);
    expect(faltaValue({ ...cfg, targetScore: 15 }, [3, 9], 0)).toBe(6);
  });

  it('malas_wins_game: both in malas -> winner takes the match', () => {
    const c = { ...cfg, faltaEnvido: 'malas_wins_game' as const };
    expect(faltaValue(c, [5, 12], 0)).toBe(25);
    expect(faltaValue(c, [5, 12], 1)).toBe(18);
    // Someone in buenas: back to leader remaining.
    expect(faltaValue(c, [5, 20], 0)).toBe(10);
  });
});
