import { describe, expect, it } from 'vitest';
import { IllegalMoveError, InvalidMoveFormatError } from '../../src/core/engine.js';
import { trucoEngine } from '../../src/truco/engine.js';
import { newGame, play } from '../helpers/truco.js';

const H = [
  ['7-oro', '6-oro', '4-copa'],
  ['1-espada', '2-basto', '3-basto'],
] as const;
const hands = () => H.map((h) => [...h]);

describe('end of match', () => {
  it('reaching the target ends the match', () => {
    const s = play(
      newGame({ hands: hands(), score: [29, 0] }),
      [0, 'call:truco'],
      [1, 'answer:no_quiero'],
    );
    expect(s.winner).toBe(0);
    expect(s.score).toEqual([30, 0]);
    expect(trucoEngine.isOver(s)).toEqual({ over: true, winners: [0], score: [30, 0] });
    expect(trucoEngine.currentSeats(s)).toEqual([]);
    expect(trucoEngine.legalMoves(s, 0)).toEqual([]);
    expect(() => play(s, [0, 'play_card:7-oro'])).toThrow(IllegalMoveError);
  });

  it('envido can end the match mid-hand; score is capped at the target', () => {
    const s = play(
      newGame({ hands: hands(), score: [29, 0] }),
      [0, 'call:envido'],
      [1, 'answer:quiero'],
    );
    expect(s.winner).toBe(0);
    expect(s.score).toEqual([30, 0]);
    expect(s.history).toHaveLength(1);
    expect(s.history[0]?.scored).toEqual([{ kind: 'envido', team: 0, points: 2 }]);
    // Envido winner shows the cards.
    expect(s.history[0]?.shown[0]).toEqual(H[0]);
  });

  it('falta envido: leader remaining', () => {
    const s = play(
      newGame({ hands: hands(), score: [20, 25] }),
      [0, 'call:falta_envido'],
      [1, 'answer:quiero'],
    );
    expect(s.score).toEqual([25, 25]);
    expect(s.winner).toBeNull();
  });

  it('falta envido in malas wins the match with malas_wins_game', () => {
    const s = play(
      newGame({ hands: hands(), score: [5, 10], config: { faltaEnvido: 'malas_wins_game' } }),
      [0, 'call:falta_envido'],
      [1, 'answer:quiero'],
    );
    expect(s.score).toEqual([30, 10]);
    expect(s.winner).toBe(0);
  });

  it('matches to 15', () => {
    const s = play(newGame({ hands: hands(), score: [0, 14], config: { targetScore: 15 } }), [
      0,
      'fold',
    ]);
    expect(s.score).toEqual([0, 15]);
    expect(s.winner).toBe(1);
  });

  it('a full random match always ends', () => {
    let s = trucoEngine.setup(trucoEngine.defaultConfig(2), 2, 'full-match');
    let guard = 0;
    while (!trucoEngine.isOver(s).over && guard++ < 10_000) {
      const seat = trucoEngine.currentSeats(s)[0] ?? 0;
      const moves = trucoEngine.legalMoves(s, seat);
      // Deterministic simple policy: play the first card, accept nothing.
      const move =
        moves.find((m) => m.type === 'play_card') ??
        moves.find((m) => m.type === 'answer' && m.answer === 'no_quiero') ??
        moves[0];
      if (!move) throw new Error('no legal moves');
      s = trucoEngine.apply(s, seat, move, { now: 0 });
    }
    expect(trucoEngine.isOver(s).over).toBe(true);
    expect(Math.max(...s.score)).toBe(30);
  });
});

describe('move codec', () => {
  it('round-trips', () => {
    for (const str of [
      'play_card:1-espada',
      'play_card:12-copa',
      'call:envido',
      'call:vale_cuatro',
      'call:contraflor_al_resto',
      'answer:quiero',
      'answer:con_flor_me_achico',
      'fold',
    ]) {
      expect(trucoEngine.encodeMove(trucoEngine.decodeMove(str))).toBe(str);
    }
  });

  it('is lenient with case and spaces; "mazo" means fold', () => {
    expect(trucoEngine.decodeMove('  CALL:Truco ')).toEqual({ type: 'call', call: 'truco' });
    expect(trucoEngine.decodeMove('mazo')).toEqual({ type: 'fold' });
  });

  it.each(['play_card:8-espada', 'call:flower', 'answer:maybe', 'play', ''])(
    'rejects %j',
    (bad) => {
      expect(() => trucoEngine.decodeMove(bad)).toThrow(InvalidMoveFormatError);
    },
  );

  it('zod schema validates moves and config', () => {
    expect(trucoEngine.moveSchema.safeParse({ type: 'play_card', card: '1-espada' }).success).toBe(
      true,
    );
    expect(trucoEngine.moveSchema.safeParse({ type: 'play_card', card: '9-espada' }).success).toBe(
      false,
    );
    expect(trucoEngine.configSchema.safeParse(trucoEngine.defaultConfig(2)).success).toBe(true);
    expect(
      trucoEngine.configSchema.safeParse({ ...trucoEngine.defaultConfig(2), targetScore: 20 })
        .success,
    ).toBe(false);
  });

  it('has rules in both languages', () => {
    expect(trucoEngine.rules('es')).toContain('Envido');
    expect(trucoEngine.rules('en')).toContain('Envido');
  });
});
