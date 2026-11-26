import { trucoEngine } from '../../src/truco/engine.js';
import { DEFAULT_TRUCO_CONFIG } from '../../src/truco/logic.js';
import { withHands } from '../../src/truco/testing.js';
import type { CardId } from '../../src/truco/cards.js';
import type { TrucoConfig, TrucoState } from '../../src/truco/types.js';

export const CTX = { now: 0 };

export interface GameOptions {
  seats?: 2 | 4;
  config?: Partial<TrucoConfig>;
  hands: CardId[][];
  score?: [number, number];
  seed?: string;
}

/** New match with the first hand rigged. Seat 0 is mano in the first hand. */
export function newGame(opts: GameOptions): TrucoState {
  const state = trucoEngine.setup(
    { ...DEFAULT_TRUCO_CONFIG, ...opts.config },
    opts.seats ?? 2,
    opts.seed ?? 'test-seed',
  );
  return withHands(state, opts.hands, opts.score ? { score: opts.score } : {});
}

export type Step = readonly [seat: number, move: string];

/** Apply a sequence of encoded moves. */
export function play(state: TrucoState, ...steps: Step[]): TrucoState {
  let s = state;
  for (const [seat, move] of steps) {
    s = trucoEngine.apply(s, seat, trucoEngine.decodeMove(move), CTX);
  }
  return s;
}

export function legal(state: TrucoState, seat: number): string[] {
  return trucoEngine.legalMoves(state, seat).map((m) => trucoEngine.encodeMove(m));
}

/** Rig the hands of the current (e.g. second) hand. */
export function rig(state: TrucoState, hands: CardId[][]): TrucoState {
  return withHands(state, hands);
}
