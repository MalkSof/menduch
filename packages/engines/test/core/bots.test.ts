import { describe, expect, it } from 'vitest';
import { botMove } from '../../src/bots.js';
import { chessEngine } from '../../src/chess/engine.js';
import { createRng, nextUint32 } from '../../src/core/rng.js';
import { trucoEngine } from '../../src/truco/engine.js';
import type { AnyGameEngine } from '../../src/core/engine.js';

function selfPlay(engine: AnyGameEngine, seats: number, seed: string, maxSteps: number) {
  const rng = createRng(seed);
  const random = () => nextUint32(rng) / 0x100000000;
  let s: unknown = engine.setup(engine.defaultConfig(seats), seats, seed);
  let steps = 0;
  while (!engine.isOver(s).over && steps++ < maxSteps) {
    const seat = engine.currentSeats(s)[0]!;
    const moves = engine.legalMoves(s, seat);
    const move = botMove(engine.id, engine.view(s, seat), moves, random);
    expect(moves).toContainEqual(move);
    s = engine.apply(s, seat, move, { now: steps * 1000 });
  }
  return { s, steps };
}

describe('bots', () => {
  it.each([2, 4])('truco bots finish a %i-seat match with legal moves only', (seats) => {
    for (let i = 0; i < 5; i++) {
      const { s } = selfPlay(trucoEngine, seats, `bot-${seats}-${i}`, 20_000);
      expect(trucoEngine.isOver(s as never).over).toBe(true);
    }
  });

  it('chess bots only play legal moves and take free material', () => {
    selfPlay(chessEngine, 2, 'chess-bot', 60);
    // White can capture an undefended queen.
    const s = chessEngine.setup(
      { initialTimeMs: null, incrementMs: 0, startFen: '4k3/8/8/3q4/4P3/8/8/4K3 w - - 0 1' },
      2,
      'x',
    );
    const move = botMove('chess', chessEngine.view(s, 0), chessEngine.legalMoves(s, 0), () => 0);
    expect(move).toEqual({ type: 'move', move: 'e4d5' });
  }, 30_000);
});

describe('personalities', () => {
  it.each(['clasico', 'chamuyero', 'conservador', 'picante'] as const)(
    '%s plays legal moves to the end',
    (personality) => {
      const rng = createRng(`p-${personality}`);
      const random = () => nextUint32(rng) / 0x100000000;
      let s: unknown = trucoEngine.setup(trucoEngine.defaultConfig(2), 2, personality);
      let steps = 0;
      while (!trucoEngine.isOver(s as never).over && steps++ < 20_000) {
        const seat = trucoEngine.currentSeats(s as never)[0]!;
        const moves = trucoEngine.legalMoves(s as never, seat);
        const move = botMove(
          'truco',
          trucoEngine.view(s as never, seat),
          moves,
          random,
          personality,
        );
        expect(moves).toContainEqual(move);
        s = trucoEngine.apply(s as never, seat, move as never, { now: steps });
      }
      expect(trucoEngine.isOver(s as never).over).toBe(true);
    },
  );

  it('the chamuyero bluffs much more than the conservador', () => {
    const bluffs = (personality: 'chamuyero' | 'conservador') => {
      let total = 0;
      for (let g = 0; g < 10; g++) {
        const rng = createRng(`bluff-${personality}-${g}`);
        const random = () => nextUint32(rng) / 0x100000000;
        let s: unknown = trucoEngine.setup(trucoEngine.defaultConfig(2), 2, `b${g}`);
        let steps = 0;
        while (!trucoEngine.isOver(s as never).over && steps++ < 20_000) {
          const seat = trucoEngine.currentSeats(s as never)[0]!;
          const moves = trucoEngine.legalMoves(s as never, seat);
          s = trucoEngine.apply(
            s as never,
            seat,
            botMove(
              'truco',
              trucoEngine.view(s as never, seat),
              moves,
              random,
              personality,
            ) as never,
            { now: steps },
          );
        }
        const st = (s as { stats: { bluffs: number[] } }).stats;
        total += st.bluffs.reduce((a, b) => a + b, 0);
      }
      return total;
    };
    expect(bluffs('chamuyero')).toBeGreaterThan(bluffs('conservador') * 3);
  });

  it('has a table line for every call in every personality', async () => {
    const { tableLine } = await import('../../src/truco/voice.js');
    for (const p of ['clasico', 'chamuyero', 'conservador', 'picante'] as const) {
      for (const m of [
        'call:envido',
        'call:truco',
        'call:retruco',
        'call:vale_cuatro',
        'answer:quiero',
        'answer:no_quiero',
        'fold',
      ]) {
        expect(tableLine(m, p, () => 0.5)).toBeTruthy();
      }
      expect(tableLine('play_card:1-espada', p, () => 0)).toBeNull();
    }
  });
});
