/**
 * Storage for live (in-progress) match state plus a pub/sub bus.
 *
 * Postgres keeps the durable event log; the live store keeps the current state
 * so moves don't replay the whole log, and fans out updates to every server
 * instance (and to agents blocked in `wait_for_turn`).
 */
export interface LiveMatch {
  matchId: string;
  gameId: string;
  seatCount: number;
  /** Engine state (plain JSON). Never sent to clients as-is. */
  state: unknown;
  /** Number of moves applied. */
  seq: number;
  /** Optimistic-concurrency version, incremented on every write. */
  version: number;
  /** Last applied move, encoded (for "speech bubbles" in the UI). */
  lastMove?: { seat: number; move: string; line?: string | null } | null;
}

export type Unsubscribe = () => Promise<void>;

export interface LiveStore {
  get(matchId: string): Promise<LiveMatch | null>;
  /**
   * Write `next` only if the stored version still equals `expectedVersion`
   * (0 = must not exist). Returns false on conflict.
   */
  compareAndSet(next: LiveMatch, expectedVersion: number): Promise<boolean>;
  delete(matchId: string): Promise<void>;
  publish(channel: string, message: unknown): Promise<void>;
  subscribe(channel: string, handler: (message: unknown) => void): Promise<Unsubscribe>;
  close(): Promise<void>;
}

export const CHANNELS = {
  /** Every match update, for realtime fan-out: `{ matchId, seq }`. */
  matchUpdates: 'menduch:match-updates',
  /** Room-level changes (seats, status, chat): `{ roomId, kind }`. */
  roomUpdates: 'menduch:room-updates',
} as const;
