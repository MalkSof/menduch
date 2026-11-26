import type { z } from 'zod';

/** Supported UI/rules languages. */
export type Locale = 'es' | 'en';

/**
 * Context injected by the authoritative server into every `apply` call.
 * Keeping time outside the state keeps `apply` pure: the same log of
 * `(seat, move, now)` always reproduces the same match.
 */
export interface ApplyContext {
  /** Server timestamp in milliseconds (epoch). */
  now: number;
}

export interface GameOutcome {
  over: boolean;
  /** Winning seats. Empty array on a draw. Undefined while the game is running. */
  winners?: number[];
  score?: unknown;
}

/**
 * Common contract every Menduch game implements.
 *
 * Rules for implementers:
 * - `State` must be plain JSON (no classes, Maps, Dates, functions) so it can be
 *   stored in Redis/Postgres and cloned freely.
 * - `apply` must be pure: never mutate the input state; throw `IllegalMoveError`
 *   for illegal moves.
 * - `view` must never leak hidden information (other players' cards, the deck).
 * - All randomness must come from the seed passed to `setup`.
 */
export interface GameEngine<State, Move, PlayerView, Config> {
  /** Stable identifier, e.g. "truco", "chess". */
  readonly id: string;
  /** Allowed seat counts, e.g. [2, 4] for truco. */
  readonly seatCounts: readonly number[];
  readonly configSchema: z.ZodType<Config>;
  readonly moveSchema: z.ZodType<Move>;
  /** Config used when a room does not specify one. */
  defaultConfig(seats: number): Config;

  setup(config: Config, seats: number, seed: string, ctx?: ApplyContext): State;
  legalMoves(state: State, seat: number): Move[];
  apply(state: State, seat: number, move: Move, ctx: ApplyContext): State;
  /** `seat === null` returns the spectator view. */
  view(state: State, seat: number | null): PlayerView;
  isOver(state: State): GameOutcome;
  /** Seats that are expected to act now (more than one when any of them may respond). */
  currentSeats(state: State): number[];
  /**
   * Monotonic "segment" of the match used for per-segment limits such as coach
   * notes: the hand number in truco, blocks of moves in chess. Defaults to 1.
   */
  segment?(state: State): number;

  /** Serialize a move to its canonical, LLM-friendly string, e.g. "play_card:1-espada". */
  encodeMove(move: Move): string;
  /** Parse a canonical move string. Throws `InvalidMoveFormatError` if it cannot be parsed. */
  decodeMove(input: string): Move;
  /** Human-readable rules summary for agents (MCP `get_rules`). */
  rules(locale: Locale): string;
}

/** Engine with erased generics, used by registries and the server. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameEngine = GameEngine<any, any, any, any>;

export class IllegalMoveError extends Error {
  constructor(
    message: string,
    readonly code: string = 'illegal_move',
  ) {
    super(message);
    this.name = 'IllegalMoveError';
  }
}

export class InvalidMoveFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMoveFormatError';
  }
}

/** Deep-clone plain JSON state. Engines use it to keep `apply` pure. */
export function cloneState<T>(state: T): T {
  return structuredClone(state);
}
