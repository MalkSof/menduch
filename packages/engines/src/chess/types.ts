/** Seat 0 plays white, seat 1 plays black. */
export type ChessColor = 'white' | 'black';

export interface ChessConfig {
  /** Initial time per player in ms; `null` disables the clock. */
  initialTimeMs: number | null;
  /** Fischer increment per move in ms. */
  incrementMs: number;
  /** Optional starting position (FEN). Defaults to the standard position. */
  startFen?: string;
}

export type ChessMove =
  /** `move` accepts UCI ("e2e4", "e7e8q") or SAN ("Nf3", "O-O"). */
  | { type: 'move'; move: string }
  | { type: 'offer_draw' }
  | { type: 'accept_draw' }
  | { type: 'decline_draw' }
  | { type: 'resign' }
  /** Claim a win because the opponent's clock ran out. */
  | { type: 'claim_timeout' };

export type ChessEndReason =
  | 'checkmate'
  | 'stalemate'
  | 'threefold_repetition'
  | 'insufficient_material'
  | 'fifty_moves'
  | 'agreement'
  | 'resignation'
  | 'timeout'
  | 'timeout_vs_insufficient_material';

export interface ChessResult {
  /** Winning seat, or `null` for a draw. */
  winner: 0 | 1 | null;
  reason: ChessEndReason;
}

export interface ChessState {
  config: ChessConfig;
  startFen: string;
  /** Moves played, in UCI. */
  moves: string[];
  /** Moves played, in SAN (for display). */
  san: string[];
  fen: string;
  /** Remaining time per seat in ms, as of `lastMoveAt`. */
  clocks: [number, number] | null;
  lastMoveAt: number | null;
  /** Seat that has an open draw offer. */
  drawOffer: 0 | 1 | null;
  result: ChessResult | null;
}

export interface ChessView {
  seat: number | null;
  color: ChessColor | null;
  fen: string;
  toMove: 0 | 1;
  moves: string[];
  san: string[];
  lastMove: string | null;
  inCheck: boolean;
  /** Remaining time per seat in ms as of `lastMoveAt`; subtract elapsed time for the side to move. */
  clocks: [number, number] | null;
  lastMoveAt: number | null;
  clockRunning: boolean;
  drawOffer: 0 | 1 | null;
  /** Legal moves in UCI for the viewer (empty if not their turn). */
  legalUci: string[];
  over: boolean;
  result: ChessResult | null;
}
