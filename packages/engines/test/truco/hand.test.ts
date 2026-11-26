import { describe, expect, it } from 'vitest';
import { IllegalMoveError } from '../../src/core/engine.js';
import { trucoEngine } from '../../src/truco/engine.js';
import { CTX, legal, newGame, play, rig } from '../helpers/truco.js';

describe('tricks through the engine (1v1)', () => {
  const hands = () =>
    newGame({
      hands: [
        ['1-espada', '7-oro', '4-copa'],
        ['3-basto', '2-copa', '5-oro'],
      ],
    });

  it('seat 0 is mano in the first hand and acts first', () => {
    const s = hands();
    expect(s.hand.mano).toBe(0);
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
    expect(legal(s, 1)).toEqual([]);
    expect(() => play(s, [1, 'play_card:3-basto'])).toThrow(IllegalMoveError);
  });

  it('winning two tricks wins the hand (worth 1 without truco) and rotates mano', () => {
    const s = play(
      hands(),
      [0, 'play_card:1-espada'],
      [1, 'play_card:3-basto'],
      [0, 'play_card:7-oro'],
      [1, 'play_card:2-copa'],
    );
    expect(s.score).toEqual([1, 0]);
    expect(s.history[0]?.trickWinners).toEqual([0, 0]);
    expect(s.hand.number).toBe(2);
    expect(s.hand.dealer).toBe(0);
    expect(s.hand.mano).toBe(1);
    expect(trucoEngine.currentSeats(s)).toEqual([1]);
    expect(s.hand.inHand.every((h) => h.length === 3)).toBe(true);
  });

  it('the trick winner leads the next trick', () => {
    const s = play(
      newGame({
        hands: [
          ['4-copa', '7-oro', '5-espada'],
          ['1-espada', '4-oro', '6-copa'],
        ],
      }),
      [0, 'play_card:4-copa'],
      [1, 'play_card:1-espada'],
    );
    expect(s.hand.tricks[0]?.winner).toBe(1);
    expect(trucoEngine.currentSeats(s)).toEqual([1]);
  });

  it('cannot play a card you do not hold', () => {
    expect(() => play(hands(), [0, 'play_card:3-basto'])).toThrow(/Illegal move/);
  });
});

describe('parda', () => {
  it('parda in the first trick: the second trick decides', () => {
    let s = newGame({
      hands: [
        ['3-oro', '1-espada', '4-copa'],
        ['3-basto', '5-oro', '4-basto'],
      ],
    });
    s = play(s, [0, 'play_card:3-oro'], [1, 'play_card:3-basto']);
    expect(s.hand.tricks[0]?.winner).toBe('parda');
    // First top card played leads.
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
    s = play(s, [0, 'play_card:4-copa'], [1, 'play_card:5-oro']);
    expect(s.score).toEqual([0, 1]);
    expect(s.history[0]?.trickWinners).toEqual(['parda', 1]);
  });

  it('first trick won, second parda: first trick winner wins', () => {
    const s = play(
      newGame({
        hands: [
          ['1-espada', '4-copa', '5-oro'],
          ['3-basto', '4-basto', '6-oro'],
        ],
      }),
      [0, 'play_card:1-espada'],
      [1, 'play_card:3-basto'],
      [0, 'play_card:4-copa'],
      [1, 'play_card:4-basto'],
    );
    expect(s.score).toEqual([1, 0]);
    expect(s.history[0]?.trickWinners).toEqual([0, 'parda']);
  });

  it('first trick lost, second parda: first trick winner wins', () => {
    const s = play(
      newGame({
        hands: [
          ['4-copa', '5-oro', '6-espada'],
          ['1-espada', '5-basto', '7-copa'],
        ],
      }),
      [0, 'play_card:4-copa'],
      [1, 'play_card:1-espada'],
      [1, 'play_card:5-basto'],
      [0, 'play_card:5-oro'],
    );
    expect(s.score).toEqual([0, 1]);
  });

  it('one trick each and parda in the third: first trick winner wins', () => {
    const s = play(
      newGame({
        hands: [
          ['1-espada', '4-copa', '3-oro'],
          ['3-basto', '5-oro', '3-copa'],
        ],
      }),
      [0, 'play_card:1-espada'],
      [1, 'play_card:3-basto'],
      [0, 'play_card:4-copa'],
      [1, 'play_card:5-oro'],
      [1, 'play_card:3-copa'],
      [0, 'play_card:3-oro'],
    );
    expect(s.history[0]?.trickWinners).toEqual([0, 1, 'parda']);
    expect(s.score).toEqual([1, 0]);
  });

  it('two pardas then a win: the third trick decides', () => {
    const s = play(
      newGame({
        hands: [
          ['3-oro', '2-oro', '4-copa'],
          ['3-copa', '2-copa', '1-espada'],
        ],
      }),
      [0, 'play_card:3-oro'],
      [1, 'play_card:3-copa'],
      [0, 'play_card:2-oro'],
      [1, 'play_card:2-copa'],
      [0, 'play_card:4-copa'],
      [1, 'play_card:1-espada'],
    );
    expect(s.score).toEqual([0, 1]);
  });

  it('three pardas: the mano team wins (mano = seat 0)', () => {
    const s = play(
      newGame({
        hands: [
          ['3-oro', '2-oro', '12-oro'],
          ['3-copa', '2-copa', '12-copa'],
        ],
      }),
      [0, 'play_card:3-oro'],
      [1, 'play_card:3-copa'],
      [0, 'play_card:2-oro'],
      [1, 'play_card:2-copa'],
      [0, 'play_card:12-oro'],
      [1, 'play_card:12-copa'],
    );
    expect(s.history[0]?.trickWinners).toEqual(['parda', 'parda', 'parda']);
    expect(s.score).toEqual([1, 0]);
  });

  it('three pardas: the mano team wins (mano = seat 1)', () => {
    let s = play(
      newGame({
        hands: [
          ['1-espada', '7-oro', '4-copa'],
          ['3-basto', '2-copa', '5-oro'],
        ],
      }),
      [0, 'fold'],
    );
    expect(s.hand.mano).toBe(1);
    const before = s.score[1];
    s = rig(s, [
      ['3-oro', '2-oro', '12-oro'],
      ['3-copa', '2-copa', '12-copa'],
    ]);
    s = play(
      s,
      [1, 'play_card:3-copa'],
      [0, 'play_card:3-oro'],
      [1, 'play_card:2-copa'],
      [0, 'play_card:2-oro'],
      [1, 'play_card:12-copa'],
      [0, 'play_card:12-oro'],
    );
    expect(s.score[1]).toBe(before + 1);
  });
});

describe('purity and determinism', () => {
  it('apply never mutates its input', () => {
    const s = newGame({
      hands: [
        ['1-espada', '7-oro', '4-copa'],
        ['3-basto', '2-copa', '5-oro'],
      ],
    });
    const snapshot = JSON.stringify(s);
    trucoEngine.apply(s, 0, { type: 'call', call: 'truco' }, CTX);
    trucoEngine.apply(s, 0, { type: 'play_card', card: '1-espada' }, CTX);
    expect(JSON.stringify(s)).toBe(snapshot);
  });

  it('same seed deals the same cards; different seeds do not', () => {
    const cfg = trucoEngine.defaultConfig(2);
    const a = trucoEngine.setup(cfg, 2, 'seed-a');
    const b = trucoEngine.setup(cfg, 2, 'seed-a');
    const c = trucoEngine.setup(cfg, 2, 'seed-b');
    expect(a.hand.dealt).toEqual(b.hand.dealt);
    expect(a.hand.dealt).not.toEqual(c.hand.dealt);
  });

  it('rejects unsupported seat counts', () => {
    expect(() => trucoEngine.setup(trucoEngine.defaultConfig(3), 3, 'x')).toThrow(/2 or 4 players/);
  });
});
