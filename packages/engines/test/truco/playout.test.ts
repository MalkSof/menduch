import { describe, expect, it } from 'vitest';
import { createRng, nextInt } from '../../src/core/rng.js';
import { replay, type LoggedMove } from '../../src/core/replay.js';
import { trucoEngine } from '../../src/truco/engine.js';
import type { TrucoConfig, TrucoMove, TrucoState } from '../../src/truco/types.js';

/** Random agent; folds rarely so hands last longer. */
function pick(rng: ReturnType<typeof createRng>, moves: TrucoMove[]): TrucoMove {
  const nonFold = moves.filter((m) => m.type !== 'fold');
  const pool = nonFold.length > 0 && nextInt(rng, 50) !== 0 ? nonFold : moves;
  const move = pool[nextInt(rng, pool.length)];
  if (!move) throw new Error('No legal moves');
  return move;
}

function checkInvariants(s: TrucoState): void {
  const target = s.config.targetScore;
  expect(s.score[0]).toBeLessThanOrEqual(target);
  expect(s.score[1]).toBeLessThanOrEqual(target);

  const current = trucoEngine.currentSeats(s);
  expect(s.winner !== null || current.length > 0).toBe(true);
  for (let seat = 0; seat < s.seats; seat++) {
    const moves = trucoEngine.legalMoves(s, seat);
    // Exactly the seats expected to act have legal moves.
    expect(moves.length > 0).toBe(current.includes(seat));
  }

  // Card conservation: held + played = dealt.
  const played = s.hand.tricks.flatMap((t) => t.plays);
  for (let seat = 0; seat < s.seats; seat++) {
    const mine = played.filter((p) => p.seat === seat).map((p) => p.card);
    expect([...(s.hand.inHand[seat] ?? []), ...mine].toSorted()).toEqual(
      (s.hand.dealt[seat] ?? []).toSorted(),
    );
  }

  // No seat ever sees another seat's unplayed cards.
  for (let seat = 0; seat < s.seats; seat++) {
    // lastHand.shown legitimately reveals cards from a finished hand.
    const { lastHand: _lastHand, ...view } = trucoEngine.view(s, seat);
    const json = JSON.stringify(view);
    for (let other = 0; other < s.seats; other++) {
      if (other === seat) continue;
      for (const card of s.hand.inHand[other] ?? []) expect(json).not.toContain(`"${card}"`);
    }
  }
}

const VARIANTS: { seats: 2 | 4; config: Partial<TrucoConfig> }[] = [
  { seats: 2, config: {} },
  { seats: 2, config: { flor: true } },
  { seats: 2, config: { targetScore: 15, faltaEnvido: 'malas_wins_game' } },
  { seats: 4, config: {} },
  { seats: 4, config: { flor: true } },
  { seats: 4, config: { flor: true, targetScore: 15, foldPenalty: false } },
];

describe('random playouts', () => {
  it.each(VARIANTS.flatMap((v) => Array.from({ length: 25 }, (_, i) => ({ ...v, i }))))(
    'seats=$seats config=$config #$i ends cleanly and replays identically',
    ({ seats, config, i }) => {
      const seed = `playout-${seats}-${JSON.stringify(config)}-${i}`;
      const cfg = { ...trucoEngine.defaultConfig(seats), ...config };
      const rng = createRng(`agent-${seed}`);
      let s = trucoEngine.setup(cfg, seats, seed);
      const log: LoggedMove<TrucoMove>[] = [];
      let steps = 0;
      while (!trucoEngine.isOver(s).over) {
        if (++steps > 20_000) throw new Error('Match did not end');
        if (steps % 7 === 0) checkInvariants(s);
        const actors = trucoEngine.currentSeats(s);
        const seat = actors[nextInt(rng, actors.length)] ?? 0;
        const move = pick(rng, trucoEngine.legalMoves(s, seat));
        // Moves must survive the string codec used by MCP.
        const decoded = trucoEngine.decodeMove(trucoEngine.encodeMove(move));
        s = trucoEngine.apply(s, seat, decoded, { now: steps });
        log.push({ seat, move: decoded, now: steps });
      }
      checkInvariants(s);
      expect(s.winner).not.toBeNull();
      expect(Math.max(...s.score)).toBe(cfg.targetScore);
      const totals = s.history.reduce<[number, number]>(
        (acc, h) => [acc[0] + h.points[0], acc[1] + h.points[1]],
        [0, 0],
      );
      // History points add up to the score (minus whatever was capped at the target).
      expect(totals[0]).toBeGreaterThanOrEqual(s.score[0]);
      expect(totals[1]).toBeGreaterThanOrEqual(s.score[1]);
      expect(replay(trucoEngine, cfg, seats, seed, log)).toEqual(s);
    },
  );
});
