import type { ApplyContext, GameEngine } from './engine.js';

/** One entry of a match event log. */
export interface LoggedMove<Move> {
  seat: number;
  move: Move;
  now: number;
}

/**
 * Rebuild a match state from its seed and move log. Because engines are pure
 * and seeded, this reproduces the exact same match.
 */
export function replay<State, Move, View, Config>(
  engine: GameEngine<State, Move, View, Config>,
  config: Config,
  seats: number,
  seed: string,
  log: readonly LoggedMove<Move>[],
  setupCtx?: ApplyContext,
): State {
  let state = engine.setup(config, seats, seed, setupCtx);
  for (const entry of log) {
    state = engine.apply(state, entry.seat, entry.move, { now: entry.now });
  }
  return state;
}
