import { describe, expect, it } from 'vitest';
import { trucoEngine } from '../../src/truco/engine.js';
import type { EnvidoCall } from '../../src/truco/types.js';
import { legal, newGame, play, rig, type Step } from '../helpers/truco.js';

// Seat 0: 33 of envido. Seat 1: 25.
const game = (score?: [number, number]) =>
  newGame({
    hands: [
      ['7-oro', '6-oro', '4-copa'],
      ['1-espada', '2-basto', '3-basto'],
    ],
    ...(score ? { score } : {}),
  });

const ENVIDO_CALLS = ['call:envido', 'call:real_envido', 'call:falta_envido'];

describe('envido basics', () => {
  it('quiero: best envido wins 2, declarations from the mano', () => {
    const s = play(game(), [0, 'call:envido'], [1, 'answer:quiero']);
    expect(s.score).toEqual([2, 0]);
    expect(s.hand.envido.status).toBe('accepted');
    expect(s.hand.envido.resolution).toEqual({
      winnerTeam: 0,
      winnerSeat: 0,
      points: 2,
      declared: [
        { seat: 0, points: 33 },
        { seat: 1, points: null },
      ],
    });
    // Turn goes back to the caller.
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
  });

  it('no quiero: caller gets 1', () => {
    const s = play(game(), [0, 'call:envido'], [1, 'answer:no_quiero']);
    expect(s.score).toEqual([1, 0]);
    expect(s.hand.envido.status).toBe('rejected');
  });

  it('respondent sees answers and valid raises', () => {
    const s = play(game(), [0, 'call:envido']);
    expect(trucoEngine.currentSeats(s)).toEqual([1]);
    expect(legal(s, 1)).toEqual([
      'answer:quiero',
      'answer:no_quiero',
      'call:envido',
      'call:real_envido',
      'call:falta_envido',
    ]);
    expect(legal(s, 0)).toEqual([]);
  });

  it('envido can be sung only once per hand', () => {
    const s = play(game(), [0, 'call:envido'], [1, 'answer:quiero']);
    expect(legal(s, 0).filter((m) => ENVIDO_CALLS.includes(m))).toEqual([]);
  });

  it('a tie goes to the seat closer to the mano', () => {
    const tie = newGame({
      hands: [
        ['7-oro', '6-oro', '4-copa'],
        ['7-copa', '6-copa', '4-oro'],
      ],
    });
    const s = play(tie, [0, 'call:envido'], [1, 'answer:quiero']);
    expect(s.score).toEqual([2, 0]);

    // Second hand: seat 1 is mano and wins the same tie.
    let s2 = play(tie, [0, 'fold']);
    expect(s2.hand.mano).toBe(1);
    s2 = rig(s2, [
      ['7-oro', '6-oro', '4-copa'],
      ['7-copa', '6-copa', '4-oro'],
    ]);
    const before = s2.score[1];
    s2 = play(s2, [1, 'call:envido'], [0, 'answer:quiero']);
    expect(s2.score[1]).toBe(before + 2);
    expect(s2.hand.envido.resolution?.declared).toEqual([
      { seat: 1, points: 33 },
      { seat: 0, points: null },
    ]);
  });
});

describe('envido timing', () => {
  it('the pie can still call envido after the mano played', () => {
    const s = play(game(), [0, 'play_card:4-copa']);
    expect(legal(s, 1)).toEqual(expect.arrayContaining(ENVIDO_CALLS));
    const s2 = play(s, [1, 'call:envido'], [0, 'answer:quiero']);
    expect(s2.score).toEqual([2, 0]);
  });

  it('closes after the first trick', () => {
    const s = play(game(), [0, 'play_card:4-copa'], [1, 'play_card:1-espada']);
    expect(legal(s, 1).filter((m) => ENVIDO_CALLS.includes(m))).toEqual([]);
    expect(s.hand.envido.status).toBe('closed');
  });

  it('a seat that already played cannot call envido, not even against truco', () => {
    const s = play(game(), [0, 'play_card:4-copa'], [1, 'call:truco']);
    expect(legal(s, 0)).not.toContain('call:envido');
  });

  it('is not available once truco has been accepted', () => {
    const s = play(game(), [0, 'call:truco'], [1, 'answer:quiero']);
    expect(legal(s, 0).filter((m) => ENVIDO_CALLS.includes(m))).toEqual([]);
  });

  it('"el envido está primero": answering truco with envido', () => {
    let s = play(game(), [0, 'call:truco']);
    expect(legal(s, 1)).toEqual(expect.arrayContaining(ENVIDO_CALLS));
    s = play(s, [1, 'call:envido']);
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
    expect(s.hand.pending.map((p) => p.kind)).toEqual(['truco', 'envido']);
    s = play(s, [0, 'answer:quiero']);
    expect(s.score).toEqual([2, 0]);
    // Back to the truco answer.
    expect(trucoEngine.currentSeats(s)).toEqual([1]);
    expect(legal(s, 1)).not.toContain('call:envido');
    s = play(s, [1, 'answer:quiero']);
    expect(s.hand.truco).toEqual({ level: 1, quieroHolder: 1 });
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
  });
});

describe('every envido chain', () => {
  const E = 'envido' as const;
  const R = 'real_envido' as const;
  const F = 'falta_envido' as const;
  // Score 10-20 to 30: falta envido is worth 10.
  const chains: [EnvidoCall[], number, number][] = [
    [[E], 2, 1],
    [[E, E], 4, 2],
    [[E, R], 5, 2],
    [[E, E, R], 7, 4],
    [[R], 3, 1],
    [[F], 10, 1],
    [[E, F], 10, 2],
    [[E, E, F], 10, 4],
    [[E, R, F], 10, 5],
    [[E, E, R, F], 10, 7],
    [[R, F], 10, 3],
  ];

  const sing = (chain: EnvidoCall[]): Step[] =>
    chain.map((call, i): Step => [i % 2, `call:${call}`]);

  it.each(chains)('%j quiero -> best envido (seat 0) gets %i', (chain, quiero) => {
    const respondent = chain.length % 2;
    const s = play(game([10, 20]), ...sing(chain), [respondent, 'answer:quiero']);
    expect(s.score).toEqual([10 + quiero, 20]);
    expect(s.hand.envido.chain).toEqual(chain);
  });

  it.each(chains)('%j no quiero -> last caller gets the rejected value', (chain, _q, noQuiero) => {
    const respondent = chain.length % 2;
    const lastCaller = (chain.length - 1) % 2;
    const s = play(game([10, 20]), ...sing(chain), [respondent, 'answer:no_quiero']);
    const expected: [number, number] = lastCaller === 0 ? [10 + noQuiero, 20] : [10, 20 + noQuiero];
    expect(s.score).toEqual(expected);
  });

  it('falta envido after falta cannot be raised', () => {
    const s = play(game(), [0, 'call:falta_envido']);
    expect(legal(s, 1)).toEqual(['answer:quiero', 'answer:no_quiero']);
  });
});
