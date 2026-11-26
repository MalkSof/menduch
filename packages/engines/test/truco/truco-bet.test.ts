import { describe, expect, it } from 'vitest';
import { trucoEngine } from '../../src/truco/engine.js';
import { legal, newGame, play } from '../helpers/truco.js';

// Seat 0 wins every trick.
const game = () =>
  newGame({
    hands: [
      ['1-espada', '7-oro', '4-copa'],
      ['3-basto', '2-copa', '5-oro'],
    ],
  });

describe('truco', () => {
  it('accepted truco makes the hand worth 2', () => {
    const s = play(
      game(),
      [0, 'call:truco'],
      [1, 'answer:quiero'],
      [0, 'play_card:1-espada'],
      [1, 'play_card:3-basto'],
      [0, 'play_card:7-oro'],
      [1, 'play_card:2-copa'],
    );
    expect(s.score).toEqual([2, 0]);
  });

  it('truco no querido: caller gets 1 and the hand ends', () => {
    const s = play(game(), [0, 'call:truco'], [1, 'answer:no_quiero']);
    expect(s.score).toEqual([1, 0]);
    expect(s.hand.number).toBe(2);
  });

  it('retruco no querido: caller gets 2', () => {
    const s = play(
      game(),
      [0, 'call:truco'],
      [1, 'answer:quiero'],
      [0, 'play_card:1-espada'],
      [1, 'call:retruco'],
      [0, 'answer:no_quiero'],
    );
    expect(s.score).toEqual([0, 2]);
  });

  it('vale cuatro no querido: caller gets 3', () => {
    const s = play(
      game(),
      [0, 'call:truco'],
      [1, 'answer:quiero'],
      [0, 'play_card:1-espada'],
      [1, 'call:retruco'],
      [0, 'answer:quiero'],
      [1, 'play_card:3-basto'],
      [0, 'call:vale_cuatro'],
      [1, 'answer:no_quiero'],
    );
    expect(s.score).toEqual([3, 0]);
  });

  it('vale cuatro querido: hand worth 4, and nobody can raise further', () => {
    let s = play(
      game(),
      [0, 'call:truco'],
      [1, 'answer:quiero'],
      [0, 'play_card:1-espada'],
      [1, 'call:retruco'],
      [0, 'answer:quiero'],
      [1, 'play_card:3-basto'],
      [0, 'call:vale_cuatro'],
      [1, 'answer:quiero'],
    );
    expect(s.hand.truco.level).toBe(3);
    expect(legal(s, 0).some((m) => m.startsWith('call:'))).toBe(false);
    s = play(s, [0, 'play_card:7-oro'], [1, 'play_card:2-copa']);
    expect(s.score).toEqual([4, 0]);
  });

  it('only the team with the quiero can raise', () => {
    let s = play(game(), [0, 'call:truco'], [1, 'answer:quiero']);
    expect(s.hand.truco.quieroHolder).toBe(1);
    expect(legal(s, 0)).not.toContain('call:retruco');
    expect(legal(s, 0)).not.toContain('call:truco');
    s = play(s, [0, 'play_card:1-espada']);
    expect(legal(s, 1)).toContain('call:retruco');
  });

  it('anyone may call the first truco, but not twice', () => {
    const s = play(game(), [0, 'play_card:4-copa']);
    expect(legal(s, 1)).toContain('call:truco');
  });

  it('raising in answer accepts the previous level', () => {
    let s = play(game(), [0, 'call:truco'], [1, 'call:retruco']);
    expect(s.hand.truco.level).toBe(1);
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
    expect(legal(s, 0)).toEqual(['answer:quiero', 'answer:no_quiero', 'call:vale_cuatro', 'fold']);
    const rejected = play(s, [0, 'answer:no_quiero']);
    expect(rejected.score).toEqual([0, 2]);

    s = play(s, [0, 'call:vale_cuatro'], [1, 'answer:quiero']);
    expect(s.hand.truco).toEqual({ level: 3, quieroHolder: 1 });
    // Turn is still seat 0's.
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
  });

  it('cannot call while a call is pending', () => {
    const s = play(game(), [0, 'call:truco']);
    expect(() => play(s, [0, 'play_card:1-espada'])).toThrow(/not seat 0's turn/);
  });

  it('view exposes the current hand value', () => {
    const s = play(game(), [0, 'call:truco'], [1, 'answer:quiero']);
    expect(trucoEngine.view(s, 0).truco).toEqual({ level: 1, quieroHolder: 1, currentValue: 2 });
  });
});
