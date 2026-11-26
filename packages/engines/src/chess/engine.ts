import { Chess, DEFAULT_POSITION } from 'chess.js';
import { z } from 'zod';
import {
  cloneState,
  IllegalMoveError,
  InvalidMoveFormatError,
  type ApplyContext,
  type GameEngine,
  type Locale,
} from '../core/engine.js';
import { chessRules } from './rules.js';
import type { ChessConfig, ChessMove, ChessResult, ChessState, ChessView } from './types.js';

const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export const chessConfigSchema: z.ZodType<ChessConfig> = z.object({
  initialTimeMs: z.number().int().positive().nullable(),
  incrementMs: z.number().int().min(0),
  startFen: z.string().min(1).optional(),
}) as z.ZodType<ChessConfig>;

export const chessMoveSchema: z.ZodType<ChessMove> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('move'), move: z.string().min(2).max(10) }),
  z.object({ type: z.literal('offer_draw') }),
  z.object({ type: z.literal('accept_draw') }),
  z.object({ type: z.literal('decline_draw') }),
  z.object({ type: z.literal('resign') }),
  z.object({ type: z.literal('claim_timeout') }),
]);

export const DEFAULT_CHESS_CONFIG: ChessConfig = { initialTimeMs: 5 * 60_000, incrementMs: 3_000 };

/** Rebuild a chess.js instance with full history (needed for threefold repetition). */
function board(state: ChessState): Chess {
  const chess = new Chess(state.startFen);
  for (const uci of state.moves) chess.move(uciToObject(uci));
  return chess;
}

function uciToObject(uci: string): { from: string; to: string; promotion?: string } {
  const promotion = uci.slice(4, 5);
  return promotion
    ? { from: uci.slice(0, 2), to: uci.slice(2, 4), promotion }
    : { from: uci.slice(0, 2), to: uci.slice(2, 4) };
}

function toMove(state: ChessState): 0 | 1 {
  return state.fen.split(' ')[1] === 'b' ? 1 : 0;
}

/** The clock starts once each side has made its first move. */
function clockRunning(state: ChessState): boolean {
  return state.clocks !== null && state.result === null && state.moves.length >= 2;
}

function remaining(state: ChessState, seat: 0 | 1, now: number): number {
  if (!state.clocks) return Infinity;
  const base = state.clocks[seat];
  if (seat !== toMove(state) || !clockRunning(state) || state.lastMoveAt === null) return base;
  return base - (now - state.lastMoveAt);
}

/** Can `seat` still deliver mate with its material (used when the opponent flags)? */
function hasMatingMaterial(chess: Chess, seat: 0 | 1): boolean {
  const color = seat === 0 ? 'w' : 'b';
  const pieces = chess
    .board()
    .flat()
    .filter((sq) => sq !== null && sq.color === color)
    .map((sq) => sq?.type);
  const nonKing = pieces.filter((p) => p !== 'k');
  if (nonKing.length === 0) return false;
  if (nonKing.length === 1 && (nonKing[0] === 'n' || nonKing[0] === 'b')) return false;
  return true;
}

function gameEndResult(chess: Chess, mover: 0 | 1): ChessResult | null {
  if (chess.isCheckmate()) return { winner: mover, reason: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, reason: 'insufficient_material' };
  if (chess.isThreefoldRepetition()) return { winner: null, reason: 'threefold_repetition' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, reason: 'fifty_moves' };
  return null;
}

function legalMoves(state: ChessState, seat: number): ChessMove[] {
  if (state.result !== null || (seat !== 0 && seat !== 1)) return [];
  const out: ChessMove[] = [];
  const other = seat === 0 ? 1 : 0;
  if (toMove(state) === seat) {
    for (const m of board(state).moves({ verbose: true })) out.push({ type: 'move', move: m.lan });
  }
  if (state.drawOffer === other) {
    out.push({ type: 'accept_draw' }, { type: 'decline_draw' });
  } else if (state.drawOffer === null) {
    out.push({ type: 'offer_draw' });
  }
  out.push({ type: 'resign' });
  if (state.clocks !== null && toMove(state) === other) out.push({ type: 'claim_timeout' });
  return out;
}

function flag(state: ChessState, loser: 0 | 1): void {
  const winner = loser === 0 ? 1 : 0;
  state.result = hasMatingMaterial(board(state), winner)
    ? { winner, reason: 'timeout' }
    : { winner: null, reason: 'timeout_vs_insufficient_material' };
}

function apply(state: ChessState, seat: number, move: ChessMove, ctx: ApplyContext): ChessState {
  if (state.result !== null) throw new IllegalMoveError('The game is over', 'match_over');
  if (seat !== 0 && seat !== 1) throw new IllegalMoveError(`Invalid seat ${seat}`, 'bad_seat');
  const s = cloneState(state);
  const other: 0 | 1 = seat === 0 ? 1 : 0;

  switch (move.type) {
    case 'move': {
      if (toMove(s) !== seat) throw new IllegalMoveError('It is not your turn', 'not_your_turn');
      // Flag check before the move is accepted.
      if (clockRunning(s) && remaining(s, seat, ctx.now) <= 0) {
        flag(s, seat);
        return s;
      }
      const chess = board(s);
      let played;
      try {
        played = chess.move(UCI_RE.test(move.move) ? uciToObject(move.move) : move.move);
      } catch {
        throw new IllegalMoveError(`Illegal move "${move.move}"`, 'illegal_move');
      }
      if (s.clocks && clockRunning(s) && s.lastMoveAt !== null) {
        const elapsed = Math.max(0, ctx.now - s.lastMoveAt);
        s.clocks[seat] = s.clocks[seat] - elapsed + s.config.incrementMs;
      }
      s.moves.push(played.lan);
      s.san.push(played.san);
      s.fen = chess.fen();
      s.lastMoveAt = ctx.now;
      if (s.drawOffer === other) s.drawOffer = null; // moving declines the offer
      s.result = gameEndResult(chess, seat);
      return s;
    }
    case 'offer_draw':
      if (s.drawOffer !== null) throw new IllegalMoveError('A draw offer is already open');
      s.drawOffer = seat;
      return s;
    case 'accept_draw':
      if (s.drawOffer !== other) throw new IllegalMoveError('No draw offer to accept');
      s.result = { winner: null, reason: 'agreement' };
      s.drawOffer = null;
      return s;
    case 'decline_draw':
      if (s.drawOffer !== other) throw new IllegalMoveError('No draw offer to decline');
      s.drawOffer = null;
      return s;
    case 'resign':
      s.result = { winner: other, reason: 'resignation' };
      return s;
    case 'claim_timeout':
      if (toMove(s) !== other || !clockRunning(s) || remaining(s, other, ctx.now) > 0) {
        throw new IllegalMoveError("The opponent's clock has not run out", 'no_timeout');
      }
      flag(s, other);
      return s;
  }
}

function encodeMove(move: ChessMove): string {
  return move.type === 'move' ? `move:${move.move}` : move.type;
}

function decodeMove(input: string): ChessMove {
  const raw = input.trim();
  switch (raw) {
    case 'offer_draw':
    case 'accept_draw':
    case 'decline_draw':
    case 'resign':
    case 'claim_timeout':
      return { type: raw };
    default:
      break;
  }
  const value = raw.startsWith('move:') ? raw.slice(5) : raw;
  if (/^[A-Za-z0-9+#=-]{2,10}$/.test(value)) return { type: 'move', move: value };
  throw new InvalidMoveFormatError(`Unrecognized chess move "${input}"`);
}

function view(state: ChessState, seat: number | null): ChessView {
  const isPlayer = seat === 0 || seat === 1;
  const chess = board(state);
  return {
    seat: isPlayer ? seat : null,
    color: isPlayer ? (seat === 0 ? 'white' : 'black') : null,
    fen: state.fen,
    toMove: toMove(state),
    moves: state.moves.slice(),
    san: state.san.slice(),
    lastMove: state.moves[state.moves.length - 1] ?? null,
    inCheck: chess.inCheck(),
    clocks: state.clocks ? [state.clocks[0], state.clocks[1]] : null,
    lastMoveAt: state.lastMoveAt,
    clockRunning: clockRunning(state),
    drawOffer: state.drawOffer,
    legalUci:
      isPlayer && toMove(state) === seat && state.result === null
        ? chess.moves({ verbose: true }).map((m) => m.lan)
        : [],
    over: state.result !== null,
    result: state.result ? { ...state.result } : null,
  };
}

export const chessEngine: GameEngine<ChessState, ChessMove, ChessView, ChessConfig> = {
  id: 'chess',
  seatCounts: [2],
  configSchema: chessConfigSchema,
  moveSchema: chessMoveSchema,
  defaultConfig: () => ({ ...DEFAULT_CHESS_CONFIG }),
  setup(config, seats) {
    if (seats !== 2) throw new Error(`Chess is played by 2 players, got ${seats}`);
    const parsed = chessConfigSchema.parse(config);
    const startFen = parsed.startFen ?? DEFAULT_POSITION;
    let chess: Chess;
    try {
      chess = new Chess(startFen);
    } catch {
      throw new Error(`Invalid start FEN "${startFen}"`);
    }
    const t = parsed.initialTimeMs;
    return {
      config: parsed,
      startFen,
      moves: [],
      san: [],
      fen: chess.fen(),
      clocks: t === null ? null : [t, t],
      lastMoveAt: null,
      drawOffer: null,
      result: null,
    };
  },
  legalMoves,
  apply,
  view,
  isOver: (state) =>
    state.result === null
      ? { over: false }
      : {
          over: true,
          winners: state.result.winner === null ? [] : [state.result.winner],
          score: state.result,
        },
  currentSeats: (state) => (state.result === null ? [toMove(state)] : []),
  // Every 10 full moves (20 plies) is a new segment.
  segment: (state) => Math.floor(state.moves.length / 20) + 1,
  encodeMove,
  decodeMove,
  rules: (locale: Locale) => chessRules(locale),
};
