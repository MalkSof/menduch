import { describe, expect, it } from 'vitest';
import { IllegalMoveError, InvalidMoveFormatError } from '../../src/core/engine.js';
import { chessEngine } from '../../src/chess/engine.js';
import type { ChessConfig, ChessState } from '../../src/chess/types.js';

const NO_CLOCK: ChessConfig = { initialTimeMs: null, incrementMs: 0 };

function play(state: ChessState, ...moves: [number, string, number?][]): ChessState {
  let s = state;
  for (const [seat, move, now] of moves) {
    s = chessEngine.apply(s, seat, chessEngine.decodeMove(move), { now: now ?? 0 });
  }
  return s;
}

const fresh = (config: ChessConfig = NO_CLOCK) => chessEngine.setup(config, 2, 'seed');

describe('chess basics', () => {
  it('white (seat 0) moves first; accepts UCI and SAN', () => {
    let s = fresh();
    expect(chessEngine.currentSeats(s)).toEqual([0]);
    s = play(s, [0, 'move:e2e4'], [1, 'e5'], [0, 'move:Nf3']);
    expect(s.moves).toEqual(['e2e4', 'e7e5', 'g1f3']);
    expect(s.san).toEqual(['e4', 'e5', 'Nf3']);
    expect(chessEngine.currentSeats(s)).toEqual([1]);
  });

  it('rejects illegal moves and moves out of turn', () => {
    const s = fresh();
    expect(() => play(s, [0, 'move:e2e5'])).toThrow(IllegalMoveError);
    expect(() => play(s, [1, 'move:e7e5'])).toThrow(/not your turn/);
  });

  it('legal moves are UCI and include resign/offer_draw', () => {
    const moves = chessEngine.legalMoves(fresh(), 0).map((m) => chessEngine.encodeMove(m));
    expect(moves).toHaveLength(20 + 2);
    expect(moves).toContain('move:e2e4');
    expect(moves).toContain('resign');
    expect(moves).toContain('offer_draw');
  });

  it('promotion', () => {
    const s = chessEngine.setup({ ...NO_CLOCK, startFen: '8/P7/8/8/8/8/8/k6K w - - 0 1' }, 2, 'x');
    const after = play(s, [0, 'move:a7a8q']);
    expect(after.san).toEqual(['a8=Q+']);
  });

  it('apply is pure', () => {
    const s = fresh();
    const snap = JSON.stringify(s);
    play(s, [0, 'move:e2e4']);
    expect(JSON.stringify(s)).toBe(snap);
  });
});

describe('game end', () => {
  it("scholar's mate", () => {
    const s = play(
      fresh(),
      [0, 'e4'],
      [1, 'e5'],
      [0, 'Qh5'],
      [1, 'Nc6'],
      [0, 'Bc4'],
      [1, 'Nf6'],
      [0, 'Qxf7#'],
    );
    expect(s.result).toEqual({ winner: 0, reason: 'checkmate' });
    expect(chessEngine.isOver(s)).toEqual({ over: true, winners: [0], score: s.result });
    expect(chessEngine.currentSeats(s)).toEqual([]);
    expect(() => play(s, [1, 'resign'])).toThrow(/over/);
  });

  it('stalemate', () => {
    const s = chessEngine.setup({ ...NO_CLOCK, startFen: 'k7/8/1Q6/8/8/8/8/7K w - - 0 1' }, 2, 'x');
    expect(play(s, [0, 'Qc7']).result).toEqual({ winner: null, reason: 'stalemate' });
  });

  it('insufficient material', () => {
    const s = chessEngine.setup({ ...NO_CLOCK, startFen: 'k7/8/8/8/8/8/1p6/K7 w - - 0 1' }, 2, 'x');
    expect(play(s, [0, 'Kxb2']).result).toEqual({ winner: null, reason: 'insufficient_material' });
  });

  it('threefold repetition', () => {
    const s = play(
      fresh(),
      [0, 'Nf3'],
      [1, 'Nf6'],
      [0, 'Ng1'],
      [1, 'Ng8'],
      [0, 'Nf3'],
      [1, 'Nf6'],
      [0, 'Ng1'],
      [1, 'Ng8'],
    );
    expect(s.result).toEqual({ winner: null, reason: 'threefold_repetition' });
  });

  it('fifty-move rule', () => {
    const s = chessEngine.setup(
      { ...NO_CLOCK, startFen: 'k7/8/8/8/8/8/R7/K7 w - - 99 80' },
      2,
      'x',
    );
    expect(play(s, [0, 'Rb2']).result).toEqual({ winner: null, reason: 'fifty_moves' });
  });

  it('resignation', () => {
    const s = play(fresh(), [0, 'e4'], [0, 'resign']);
    expect(s.result).toEqual({ winner: 1, reason: 'resignation' });
  });
});

describe('draw offers', () => {
  it('offer and accept', () => {
    let s = play(fresh(), [0, 'e4'], [0, 'offer_draw']);
    expect(chessEngine.legalMoves(s, 1).map((m) => m.type)).toContain('accept_draw');
    s = play(s, [1, 'accept_draw']);
    expect(s.result).toEqual({ winner: null, reason: 'agreement' });
  });

  it('decline, or moving, cancels the offer', () => {
    const declined = play(fresh(), [0, 'offer_draw'], [1, 'decline_draw']);
    expect(declined.drawOffer).toBeNull();
    const moved = play(fresh(), [0, 'e4'], [0, 'offer_draw'], [1, 'e5']);
    expect(moved.drawOffer).toBeNull();
  });

  it('cannot accept your own offer', () => {
    const s = play(fresh(), [0, 'offer_draw']);
    expect(() => play(s, [0, 'accept_draw'])).toThrow(IllegalMoveError);
  });
});

describe('clock', () => {
  const timed: ChessConfig = { initialTimeMs: 60_000, incrementMs: 2_000 };

  it('starts after both first moves, then deducts elapsed time and adds increment', () => {
    let s = fresh(timed);
    s = play(s, [0, 'e4', 1_000], [1, 'e5', 30_000]);
    // No time deducted for the first move of each side.
    expect(s.clocks).toEqual([60_000, 60_000]);
    s = play(s, [0, 'Nf3', 40_000]);
    expect(s.clocks).toEqual([60_000 - 10_000 + 2_000, 60_000]);
    expect(chessEngine.view(s, 0).clockRunning).toBe(true);
  });

  it('a move after the flag fell loses on time', () => {
    let s = play(fresh(timed), [0, 'e4', 0], [1, 'e5', 0]);
    s = play(s, [0, 'Nf3', 61_000]);
    expect(s.result).toEqual({ winner: 1, reason: 'timeout' });
    expect(s.moves).toHaveLength(2);
  });

  it('claim_timeout works only once the clock ran out', () => {
    const s = play(fresh(timed), [0, 'e4', 0], [1, 'e5', 0]);
    expect(() => play(s, [1, 'claim_timeout', 30_000])).toThrow(/not run out/);
    expect(play(s, [1, 'claim_timeout', 60_001]).result).toEqual({ winner: 1, reason: 'timeout' });
  });

  it('timeout against a lone king is a draw', () => {
    const s0 = chessEngine.setup({ ...timed, startFen: 'k7/8/8/8/8/8/8/KQ6 w - - 0 1' }, 2, 'x');
    const s = play(s0, [0, 'Qb2', 0], [1, 'Ka7', 0]);
    // White (K+Q) flags; black has a lone king and cannot mate, so it is a draw.
    expect(play(s, [1, 'claim_timeout', 70_000]).result).toEqual({
      winner: null,
      reason: 'timeout_vs_insufficient_material',
    });
  });
});

describe('chess view and codec', () => {
  it('view shows FEN, history and the viewer legal moves', () => {
    const s = play(fresh(), [0, 'e4']);
    const black = chessEngine.view(s, 1);
    expect(black.color).toBe('black');
    expect(black.toMove).toBe(1);
    expect(black.fen).toContain(' b ');
    expect(black.lastMove).toBe('e2e4');
    expect(black.legalUci).toContain('e7e5');
    expect(chessEngine.view(s, 0).legalUci).toEqual([]);
    expect(chessEngine.view(s, null).color).toBeNull();
  });

  it('codec', () => {
    expect(chessEngine.decodeMove('e2e4')).toEqual({ type: 'move', move: 'e2e4' });
    expect(chessEngine.decodeMove('move:O-O')).toEqual({ type: 'move', move: 'O-O' });
    expect(chessEngine.decodeMove('resign')).toEqual({ type: 'resign' });
    expect(chessEngine.encodeMove({ type: 'move', move: 'e2e4' })).toBe('move:e2e4');
    expect(() => chessEngine.decodeMove('move:e2 e4')).toThrow(InvalidMoveFormatError);
  });

  it('rejects bad setups', () => {
    expect(() => chessEngine.setup(NO_CLOCK, 3, 'x')).toThrow(/2 players/);
    expect(() => chessEngine.setup({ ...NO_CLOCK, startFen: 'nonsense' }, 2, 'x')).toThrow(/FEN/);
  });

  it('has rules in both languages', () => {
    expect(chessEngine.rules('es')).toContain('Ajedrez');
    expect(chessEngine.rules('en')).toContain('Chess');
  });
});
