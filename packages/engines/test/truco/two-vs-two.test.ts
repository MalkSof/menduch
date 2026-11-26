import { describe, expect, it } from 'vitest';
import { trucoEngine } from '../../src/truco/engine.js';
import type { CardId } from '../../src/truco/cards.js';
import { legal, newGame, play } from '../helpers/truco.js';

const HANDS: CardId[][] = [
  ['1-espada', '4-copa', '5-copa'], // seat 0 (team 0): envido 29
  ['3-basto', '4-basto', '5-basto'], // seat 1 (team 1): envido 29
  ['7-oro', '6-oro', '4-oro'], // seat 2 (team 0): envido 33
  ['2-copa', '6-copa', '7-copa'], // seat 3 (team 1): envido 33
];
const game = () => newGame({ seats: 4, hands: HANDS.map((h) => h.slice()) });

describe('truco 2v2', () => {
  it('turns go around the table from the mano', () => {
    let s = game();
    const order: number[] = [];
    for (const card of ['1-espada', '3-basto', '7-oro', '2-copa'] as const) {
      const seat = trucoEngine.currentSeats(s)[0] ?? -1;
      order.push(seat);
      s = play(s, [seat, `play_card:${card}`]);
    }
    expect(order).toEqual([0, 1, 2, 3]);
    expect(s.hand.tricks[0]?.winner).toBe(0);
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
  });

  it('both rivals may answer a call; the first answer counts', () => {
    let s = play(game(), [0, 'call:envido']);
    expect(trucoEngine.currentSeats(s)).toEqual([1, 3]);
    expect(legal(s, 2)).toEqual([]);
    s = play(s, [3, 'answer:quiero']);
    expect(() => play(s, [1, 'answer:quiero'])).toThrow(/not seat 1's turn/);
    // Seat 2 has 33 and declares before seat 3 (also 33, loses the tie).
    expect(s.hand.envido.resolution).toEqual({
      winnerTeam: 0,
      winnerSeat: 2,
      points: 2,
      declared: [
        { seat: 0, points: 29 },
        { seat: 1, points: null },
        { seat: 2, points: 33 },
        { seat: 3, points: null },
      ],
    });
    expect(s.score).toEqual([2, 0]);
  });

  it('truco: the partner of the accepting player can raise', () => {
    let s = play(game(), [0, 'call:truco'], [3, 'answer:quiero'], [0, 'play_card:5-copa']);
    expect(legal(s, 1)).toContain('call:retruco');
    s = play(s, [1, 'call:retruco']);
    expect(trucoEngine.currentSeats(s)).toEqual([2, 0]);
  });

  it('a fold folds the whole team', () => {
    const s = play(game(), [0, 'play_card:1-espada'], [1, 'fold']);
    expect(s.score).toEqual([2, 0]);
    expect(trucoEngine.isOver(s).over).toBe(false);
  });

  it('winners are both seats of the team', () => {
    const s = play(newGame({ seats: 4, hands: HANDS.map((h) => h.slice()), score: [0, 29] }), [
      0,
      'fold',
    ]);
    expect(trucoEngine.isOver(s)).toMatchObject({ over: true, winners: [1, 3] });
  });

  it('the partner never sees your cards', () => {
    const v = trucoEngine.view(game(), 2);
    expect(v.myCards).toEqual(HANDS[2]);
    const json = JSON.stringify(v);
    for (const seat of [0, 1, 3]) {
      for (const card of HANDS[seat] ?? []) expect(json).not.toContain(`"${card}"`);
    }
  });

  it('hands rotate around four seats', () => {
    let s = game();
    const manos: number[] = [];
    for (let i = 0; i < 5; i++) {
      manos.push(s.hand.mano);
      s = play(s, [s.hand.mano, 'fold']);
    }
    expect(manos).toEqual([0, 1, 2, 3, 0]);
  });
});
