import { describe, expect, it } from 'vitest';
import { trucoEngine } from '../../src/truco/engine.js';
import type { CardId } from '../../src/truco/cards.js';
import { legal, newGame, play } from '../helpers/truco.js';

const FLOR_31: CardId[] = ['1-oro', '5-oro', '6-oro'];
const FLOR_38: CardId[] = ['7-copa', '6-copa', '5-copa'];
const NO_FLOR: CardId[] = ['3-basto', '2-copa', '5-espada'];

const game = (hands: CardId[][], score?: [number, number]) =>
  newGame({ hands, config: { flor: true }, ...(score ? { score } : {}) });

describe('flor', () => {
  it('must be sung before playing the first card', () => {
    const s = game([FLOR_31, NO_FLOR]);
    expect(legal(s, 0)).toEqual(['call:flor', 'fold']);
    expect(() => play(s, [0, 'play_card:1-oro'])).toThrow(/Illegal move/);
    expect(trucoEngine.view(s, 0).myFlor).toBe(true);
  });

  it('uncontested flor scores 3 and kills envido', () => {
    let s = play(game([FLOR_31, NO_FLOR]), [0, 'call:flor']);
    expect(s.score).toEqual([3, 0]);
    expect(s.hand.envido.status).toBe('closed');
    expect(legal(s, 0)).toEqual([
      'play_card:1-oro',
      'play_card:5-oro',
      'play_card:6-oro',
      'call:truco',
      'fold',
    ]);
    s = play(s, [0, 'play_card:1-oro']);
    expect(legal(s, 1)).not.toContain('call:envido');
  });

  it('a seat with flor answers envido with flor (envido is void)', () => {
    let s = play(game([NO_FLOR, FLOR_31]), [0, 'call:envido']);
    expect(legal(s, 1)).toEqual(['call:flor']);
    s = play(s, [1, 'call:flor']);
    expect(s.score).toEqual([0, 3]);
    expect(s.hand.envido.status).toBe('closed');
    expect(s.hand.pending).toEqual([]);
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
  });

  it('flor may answer a truco, then the truco is answered', () => {
    let s = play(game([NO_FLOR, FLOR_31]), [0, 'call:truco']);
    expect(legal(s, 1)).toContain('call:flor');
    expect(legal(s, 1)).not.toContain('call:envido');
    s = play(s, [1, 'call:flor']);
    expect(s.score).toEqual([0, 3]);
    expect(trucoEngine.currentSeats(s)).toEqual([1]);
    s = play(s, [1, 'answer:quiero']);
    expect(s.hand.truco.level).toBe(1);
  });

  describe('both teams have flor', () => {
    const contested = (score?: [number, number]) => game([FLOR_31, FLOR_38], score);

    it('rival must answer', () => {
      const s = play(contested(), [0, 'call:flor']);
      expect(trucoEngine.currentSeats(s)).toEqual([1]);
      expect(legal(s, 1)).toEqual([
        'answer:con_flor_me_achico',
        'call:contraflor',
        'call:contraflor_al_resto',
      ]);
    });

    it('con flor me achico: 4 to the singer', () => {
      const s = play(contested(), [0, 'call:flor'], [1, 'answer:con_flor_me_achico']);
      expect(s.score).toEqual([4, 0]);
      expect(s.hand.flor?.status).toBe('resolved');
      // Seat 1 does not have to sing anymore.
      const after = play(s, [0, 'play_card:1-oro']);
      expect(legal(after, 1)).toContain('play_card:7-copa');
    });

    it('contraflor querida: 6 to the best flor', () => {
      const s = play(contested(), [0, 'call:flor'], [1, 'call:contraflor'], [0, 'answer:quiero']);
      expect(s.score).toEqual([0, 6]);
      expect(s.hand.flor?.resolution).toEqual({ winnerTeam: 1, points: 6, winnerSeat: 1 });
    });

    it('contraflor no querida: 4 to the contraflor caller', () => {
      const s = play(
        contested(),
        [0, 'call:flor'],
        [1, 'call:contraflor'],
        [0, 'answer:no_quiero'],
      );
      expect(s.score).toEqual([0, 4]);
    });

    it('contraflor al resto querida: falta value to the best flor', () => {
      const s = play(
        contested([10, 20]),
        [0, 'call:flor'],
        [1, 'call:contraflor_al_resto'],
        [0, 'answer:quiero'],
      );
      expect(s.score).toEqual([10, 30]);
      expect(s.winner).toBe(1);
    });

    it('contraflor -> al resto no querida: 6 to the caller', () => {
      const s = play(
        contested(),
        [0, 'call:flor'],
        [1, 'call:contraflor'],
        [0, 'call:contraflor_al_resto'],
        [1, 'answer:no_quiero'],
      );
      expect(s.score).toEqual([6, 0]);
    });

    it('play continues after the contest', () => {
      const s = play(contested(), [0, 'call:flor'], [1, 'call:contraflor'], [0, 'answer:quiero']);
      expect(trucoEngine.currentSeats(s)).toEqual([0]);
      expect(legal(s, 0)).toContain('play_card:1-oro');
      // Both flors are shown at the end of the hand.
      const end = play(s, [0, 'fold']);
      expect(end.history[0]?.shown).toEqual({ 0: FLOR_31, 1: FLOR_38 });
    });
  });

  it('2v2: each uncontested flor scores 3', () => {
    const s = play(
      newGame({
        seats: 4,
        config: { flor: true },
        hands: [
          FLOR_31,
          ['3-basto', '2-copa', '5-espada'],
          FLOR_38,
          ['4-basto', '4-copa', '6-espada'],
        ],
      }),
      [0, 'call:flor'],
      [0, 'play_card:1-oro'],
      [1, 'play_card:3-basto'],
      [2, 'call:flor'],
    );
    expect(s.score).toEqual([6, 0]);
  });

  it('2v2: a partner with flor sings it over the envido of their teammate', () => {
    let s = play(
      newGame({
        seats: 4,
        config: { flor: true },
        hands: [
          NO_FLOR,
          ['4-basto', '4-copa', '6-espada'],
          FLOR_31,
          ['5-basto', '6-copa', '7-espada'],
        ],
      }),
      [0, 'call:envido'],
    );
    expect(trucoEngine.currentSeats(s)).toEqual([2]);
    expect(legal(s, 2)).toEqual(['call:flor']);
    s = play(s, [2, 'call:flor']);
    expect(s.score).toEqual([3, 0]);
    expect(s.hand.envido.status).toBe('closed');
    expect(trucoEngine.currentSeats(s)).toEqual([0]);
  });

  it('disabled flor: a flor hand plays normally and may call envido', () => {
    const s = newGame({ hands: [FLOR_31, NO_FLOR] });
    expect(legal(s, 0)).toContain('play_card:1-oro');
    expect(legal(s, 0)).toContain('call:envido');
    expect(legal(s, 0)).not.toContain('call:flor');
    expect(trucoEngine.view(s, 0).myFlor).toBeNull();
  });
});
