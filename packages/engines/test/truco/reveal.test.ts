import { describe, expect, it } from 'vitest';
import { trucoEngine } from '../../src/truco/engine.js';
import { newGame, play } from '../helpers/truco.js';

// Seat 0: 4 of envido, nothing strong. Seat 1: 1-espada and 7-oro.
const weakVsStrong = (revealHands = true) =>
  newGame({
    config: { revealHands },
    hands: [
      ['4-copa', '5-oro', '6-basto'],
      ['1-espada', '7-oro', '12-copa'],
    ],
  });

describe('la revelación', () => {
  it('reveals every hand and the bluffs that worked', () => {
    const s = play(
      weakVsStrong(),
      [0, 'call:envido'], // 4 of envido: a bluff
      [1, 'answer:no_quiero'],
      [0, 'call:truco'], // no card of 3 or better: a bluff
      [1, 'answer:no_quiero'], // holding 1-espada: scared
    );
    const last = s.history[0];
    expect(last?.revealed).toEqual([
      ['4-copa', '5-oro', '6-basto'],
      ['1-espada', '7-oro', '12-copa'],
    ]);
    expect(last?.highlights).toEqual([
      { seat: 0, kind: 'envido_bluff', envido: 6, move: 'call:envido' },
      { seat: 0, kind: 'bluff_won', move: 'call:truco' },
      { seat: 1, kind: 'scared', card: '1-espada', move: 'answer:no_quiero' },
    ]);
    expect(s.stats).toEqual({ bluffs: [2, 0], bluffsWon: [1, 0], scared: [0, 1] });
  });

  it('a truco bluff that gets called is just a bluff', () => {
    const s = play(
      weakVsStrong(),
      [0, 'call:truco'],
      [1, 'answer:quiero'],
      [0, 'play_card:6-basto'],
      [1, 'play_card:1-espada'],
      [1, 'play_card:7-oro'],
      [0, 'play_card:5-oro'],
    );
    expect(s.history[0]?.highlights).toEqual([
      { seat: 0, kind: 'truco_bluff', move: 'call:truco' },
    ]);
  });

  it('honest play has no highlights', () => {
    const s = play(
      newGame({
        hands: [
          ['7-oro', '6-oro', '1-espada'],
          ['4-copa', '5-basto', '6-copa'],
        ],
      }),
      [0, 'call:envido'],
      [1, 'answer:no_quiero'],
      [0, 'call:truco'],
      [1, 'answer:no_quiero'],
    );
    expect(s.history[0]?.highlights).toEqual([]);
  });

  it('classic mode reveals nothing beyond envido/flor', () => {
    const s = play(weakVsStrong(false), [0, 'call:truco'], [1, 'answer:no_quiero']);
    expect(s.history[0]?.revealed).toBeNull();
    expect(s.history[0]?.highlights).toEqual([]);
  });

  it('nothing about the current hand leaks before it ends', () => {
    const s = play(weakVsStrong(), [0, 'call:envido']);
    const json = JSON.stringify(trucoEngine.view(s, 1));
    // Seat 0's cards and real envido stay hidden while the hand is played.
    for (const card of ['4-copa', '5-oro', '6-basto']) expect(json).not.toContain(`"${card}"`);
    expect(json).not.toContain('"actions"');
    expect(trucoEngine.view(s, 1).stats).toEqual({
      bluffs: [0, 0],
      bluffsWon: [0, 0],
      scared: [0, 0],
    });
  });
});
