import { describe, expect, it } from 'vitest';
import { legal, newGame, play } from '../helpers/truco.js';

const hands = {
  hands: [
    ['1-espada', '7-oro', '4-copa'],
    ['3-basto', '2-copa', '5-oro'],
  ],
} as const;
const game = (foldPenalty = true) =>
  newGame({
    hands: hands.hands.map((h) => h.slice()),
    config: { foldPenalty },
  });

describe('irse al mazo', () => {
  it('first trick, no envido yet: rivals get 1 + 1 penalty', () => {
    const s = play(game(), [0, 'fold']);
    expect(s.score).toEqual([0, 2]);
    expect(s.history[0]?.foldedBy).toBe(0);
    expect(s.history[0]?.scored).toEqual([
      { kind: 'fold_penalty', team: 1, points: 1 },
      { kind: 'truco', team: 1, points: 1 },
    ]);
  });

  it('penalty can be disabled', () => {
    expect(play(game(false), [0, 'fold']).score).toEqual([0, 1]);
  });

  it('no penalty once envido was played', () => {
    const s = play(game(), [0, 'call:envido'], [1, 'answer:no_quiero'], [0, 'fold']);
    expect(s.score).toEqual([1, 1]);
  });

  it('no penalty after the first trick; rivals get the accepted truco value', () => {
    const s = play(
      game(),
      [0, 'call:truco'],
      [1, 'answer:quiero'],
      [0, 'play_card:1-espada'],
      [1, 'play_card:3-basto'],
      [0, 'fold'],
    );
    expect(s.score).toEqual([0, 2]);
  });

  it('folding in answer to truco gives the previous level (plus penalty)', () => {
    const s = play(game(), [0, 'call:truco'], [1, 'fold']);
    expect(s.score).toEqual([2, 0]);
  });

  it('folding with retruco accepted gives 3', () => {
    const s = play(
      game(),
      [0, 'play_card:4-copa'],
      [1, 'play_card:3-basto'],
      [1, 'call:truco'],
      [0, 'call:retruco'],
      [1, 'answer:quiero'],
      [1, 'fold'],
    );
    expect(s.score).toEqual([3, 0]);
  });

  it('cannot fold while an envido is pending', () => {
    const s = play(game(), [0, 'call:envido']);
    expect(legal(s, 1)).not.toContain('fold');
    expect(() => play(s, [1, 'fold'])).toThrow(/Illegal move/);
  });
});
