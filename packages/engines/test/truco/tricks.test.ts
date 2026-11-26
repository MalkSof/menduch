import { describe, expect, it } from 'vitest';
import { handWinner, resolveTrick } from '../../src/truco/tricks.js';
import type { Team } from '../../src/truco/types.js';

describe('resolveTrick', () => {
  it('highest card wins', () => {
    expect(
      resolveTrick([
        { seat: 0, card: '3-oro' },
        { seat: 1, card: '1-espada' },
      ]),
    ).toEqual({ winner: 1, winningSeat: 1 });
  });

  it('equal top cards of different teams is parda; first top card leads next', () => {
    expect(
      resolveTrick([
        { seat: 1, card: '3-oro' },
        { seat: 0, card: '3-copa' },
      ]),
    ).toEqual({ winner: 'parda', winningSeat: 1 });
  });

  it('2v2: equal top cards of the same team are not parda', () => {
    expect(
      resolveTrick([
        { seat: 0, card: '3-oro' },
        { seat: 1, card: '4-copa' },
        { seat: 2, card: '3-copa' },
        { seat: 3, card: '5-copa' },
      ]),
    ).toEqual({ winner: 0, winningSeat: 0 });
  });

  it('2v2: tie between teams below a higher card is irrelevant', () => {
    expect(
      resolveTrick([
        { seat: 0, card: '3-oro' },
        { seat: 1, card: '3-copa' },
        { seat: 2, card: '7-oro' },
        { seat: 3, card: '5-copa' },
      ]),
    ).toEqual({ winner: 0, winningSeat: 2 });
  });
});

describe('handWinner', () => {
  const P = 'parda' as const;
  const cases: [string, (Team | 'parda')[], Team, Team | null][] = [
    ['one trick is not enough', [0], 0, null],
    ['one parda is not enough', [P], 0, null],
    ['two wins', [1, 1], 0, 1],
    ['1-1 continues', [0, 1], 0, null],
    ['parda then win', [P, 1], 0, 1],
    ['parda then win (mano irrelevant)', [P, 0], 1, 0],
    ['win then parda', [1, P], 0, 1],
    ['parda parda continues', [P, P], 0, null],
    ['parda parda win', [P, P, 1], 0, 1],
    ['three pardas: mano team 0', [P, P, P], 0, 0],
    ['three pardas: mano team 1', [P, P, P], 1, 1],
    ['1-1 then parda: first trick winner', [1, 0, P], 0, 1],
    ['1-1 then parda: first trick winner (other)', [0, 1, P], 1, 0],
    ['1-1 then win', [0, 1, 1], 0, 1],
  ];
  it.each(cases)('%s', (_name, results, manoTeam, expected) => {
    expect(handWinner(results, manoTeam)).toBe(expected);
  });
});
