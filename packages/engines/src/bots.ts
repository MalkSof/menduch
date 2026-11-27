import { Chess } from 'chess.js';
import type { ChessMove, ChessView } from './chess/types.js';
import { trucoRank } from './truco/cards.js';
import type { TrucoMove, TrucoView } from './truco/types.js';

/** Uniform random number in [0, 1). */
export type Random = () => number;

const pickRandom = <T>(items: readonly T[], random: Random): T => {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('No moves to pick from');
  return item;
};

/** Table personalities: how a seat plays and talks. */
export const PERSONALITIES = ['clasico', 'chamuyero', 'conservador', 'picante'] as const;
export type Personality = (typeof PERSONALITIES)[number];

interface Style {
  /** Minimum envido points to sing envido / accept it. */
  envidoCall: number;
  envidoAccept: number;
  /** Chance of singing envido as a bluff with poor points. */
  envidoBluff: number;
  /** Strength (strong cards + tricks won) needed to call / accept truco. */
  trucoCall: number;
  trucoAccept: number;
  /** Chance of calling truco as a bluff, and of accepting without cards. */
  trucoBluff: number;
  acceptAnyway: number;
  /** Raises hard: falta envido with great points, retruco with a decent hand. */
  wild: boolean;
}

const STYLES: Record<Personality, Style> = {
  clasico: {
    envidoCall: 28,
    envidoAccept: 27,
    envidoBluff: 0.05,
    trucoCall: 2,
    trucoAccept: 1,
    trucoBluff: 0.08,
    acceptAnyway: 0.25,
    wild: false,
  },
  chamuyero: {
    envidoCall: 27,
    envidoAccept: 26,
    envidoBluff: 0.35,
    trucoCall: 2,
    trucoAccept: 1,
    trucoBluff: 0.4,
    acceptAnyway: 0.35,
    wild: false,
  },
  conservador: {
    envidoCall: 30,
    envidoAccept: 29,
    envidoBluff: 0,
    trucoCall: 3,
    trucoAccept: 2,
    trucoBluff: 0,
    acceptAnyway: 0.05,
    wild: false,
  },
  picante: {
    envidoCall: 26,
    envidoAccept: 25,
    envidoBluff: 0.2,
    trucoCall: 1,
    trucoAccept: 1,
    trucoBluff: 0.3,
    acceptAnyway: 0.5,
    wild: true,
  },
};

/**
 * Simple truco bot (the server's `fallback_bot`). Uses only its own view.
 * Sings envido with good points, calls/accepts truco with strong cards,
 * wins tricks with the cheapest card that beats the table. The personality
 * changes thresholds and how often it bluffs.
 */
export function trucoBot(
  view: TrucoView,
  moves: readonly TrucoMove[],
  random: Random,
  personality: Personality = 'clasico',
): TrucoMove {
  return styledTrucoBot(view, moves, random, STYLES[personality]);
}

/** How the DT wants the house AI to play (the "charla técnica"). Dials go from 0 to 2. */
export interface Playbook {
  /** How much it lies: 0 never, 1 sometimes, 2 a lot. */
  bluff: 0 | 1 | 2;
  /** How hard it pushes: 0 careful, 1 normal, 2 all in. */
  aggression: 0 | 1 | 2;
  /** How it talks at the table. */
  voice: Personality;
}

export const DEFAULT_PLAYBOOK: Playbook = { bluff: 1, aggression: 1, voice: 'chamuyero' };

/** Orders the DT can give the house AI during a hand. */
export const TRUCO_ORDERS = [
  'call_envido',
  'call_truco',
  'accept_all',
  'reject_all',
  'fold',
] as const;
export type TrucoOrder = (typeof TRUCO_ORDERS)[number];
/** Orders that are spent once obeyed; the others last for the whole hand. */
export const ONE_SHOT_ORDERS: readonly TrucoOrder[] = ['call_envido', 'call_truco', 'fold'];

/**
 * Share of its thinking time the house AI takes before a move: all of it when
 * it has a call to answer, less for a routine play, and very little once its
 * DT cannot give more orders in the hand.
 */
export function houseThinkFactor(canOrder: boolean, deciding: boolean): number {
  if (!canOrder) return 0.25;
  return deciding ? 1 : 0.6;
}

const dial = (n: unknown): boolean => n === 0 || n === 1 || n === 2;

export function isPlaybook(value: unknown): value is Playbook {
  if (typeof value !== 'object' || value === null) return false;
  const p = value as Record<string, unknown>;
  return (
    dial(p.bluff) &&
    dial(p.aggression) &&
    typeof p.voice === 'string' &&
    (PERSONALITIES as readonly string[]).includes(p.voice)
  );
}

function styleOf(p: Playbook): Style {
  const envidoCall = [30, 28, 26][p.aggression] ?? 28;
  return {
    envidoCall,
    envidoAccept: envidoCall - 1,
    envidoBluff: [0, 0.15, 0.45][p.bluff] ?? 0.15,
    trucoCall: [3, 2, 1][p.aggression] ?? 2,
    trucoAccept: [2, 1, 1][p.aggression] ?? 1,
    trucoBluff: [0, 0.15, 0.5][p.bluff] ?? 0.15,
    acceptAnyway: [0.05, 0.25, 0.55][p.aggression] ?? 0.25,
    wild: p.aggression === 2,
  };
}

/**
 * The house AI a DT directs: it plays the playbook's style, and obeys the
 * DT's orders whenever the rules allow. `used` is the order it just obeyed.
 */
export function trucoCoachedBot(
  view: TrucoView,
  moves: readonly TrucoMove[],
  random: Random,
  playbook: Playbook,
  orders: readonly TrucoOrder[],
): { move: TrucoMove; used: TrucoOrder | null } {
  const call = (c: string) => moves.find((m) => m.type === 'call' && m.call === c);
  const answer = (a: string) => moves.find((m) => m.type === 'answer' && m.answer === a);
  const has = (o: TrucoOrder) => orders.includes(o);
  const obey = (move: TrucoMove | undefined, used: TrucoOrder) => (move ? { move, used } : null);

  // Flor is mandatory when you have it: no order overrides the rules.
  const flor = call('flor');
  if (flor) return { move: flor, used: null };

  const raiseTruco = () => call('truco') ?? call('retruco') ?? call('vale_cuatro');
  const obeyed =
    (has('fold')
      ? obey(
          moves.find((m) => m.type === 'fold'),
          'fold',
        )
      : null) ??
    (has('call_envido') ? obey(call('envido') ?? call('real_envido'), 'call_envido') : null) ??
    (has('call_truco') ? obey(raiseTruco(), 'call_truco') : null) ??
    (view.pending && has('accept_all') ? obey(answer('quiero'), 'accept_all') : null) ??
    (view.pending && has('reject_all') ? obey(answer('no_quiero'), 'reject_all') : null);
  if (obeyed) return obeyed;

  return { move: styledTrucoBot(view, moves, random, styleOf(playbook)), used: null };
}

function styledTrucoBot(
  view: TrucoView,
  moves: readonly TrucoMove[],
  random: Random,
  st: Style,
): TrucoMove {
  const find = (pred: (m: TrucoMove) => boolean) => moves.find(pred);
  const call = (c: string) => find((m) => m.type === 'call' && m.call === c);
  const answer = (a: string) => find((m) => m.type === 'answer' && m.answer === a);

  const fallback = moves[0];
  if (!fallback) throw new Error('No legal moves');
  const flor = call('flor');
  if (flor) return flor;

  const strong = view.myCards.filter((c) => trucoRank(c) >= 10).length;
  const tricksWon = view.tricks.filter((t) => t.winner === view.myTeam).length;
  const envido = view.myEnvido ?? 0;
  const power = strong + tricksWon;

  if (view.pending) {
    switch (view.pending.kind) {
      case 'envido':
        if (envido >= 31) {
          const raise = st.wild ? call('falta_envido') : call('real_envido');
          return raise ?? answer('quiero') ?? fallback;
        }
        return (envido >= st.envidoAccept ? answer('quiero') : answer('no_quiero')) ?? fallback;
      case 'truco': {
        if (envido >= st.envidoCall + 1) {
          const first = call('envido');
          if (first) return first;
        }
        if (power >= 3 || (st.wild && power >= 2)) {
          return call('retruco') ?? call('vale_cuatro') ?? answer('quiero') ?? fallback;
        }
        if (power >= st.trucoAccept || random() < st.acceptAnyway) {
          return answer('quiero') ?? fallback;
        }
        return answer('no_quiero') ?? fallback;
      }
      case 'flor':
        return answer('quiero') ?? answer('con_flor_me_achico') ?? fallback;
    }
  }

  const envidoCall = call('envido');
  if (envidoCall && (envido >= st.envidoCall || random() < st.envidoBluff)) return envidoCall;
  const trucoCall = call('truco') ?? call('retruco') ?? call('vale_cuatro');
  if (trucoCall && (power >= st.trucoCall ? random() < 0.6 : random() < st.trucoBluff)) {
    return trucoCall;
  }

  const plays = moves.filter(
    (m): m is Extract<TrucoMove, { type: 'play_card' }> => m.type === 'play_card',
  );
  const byStrength = plays.toSorted((a, b) => trucoRank(a.card) - trucoRank(b.card));
  const weakest = byStrength[0];
  const strongest = byStrength[byStrength.length - 1];
  if (!weakest || !strongest) return fallback;

  const trick = view.tricks[view.tricks.length - 1];
  const onTable = trick?.plays ?? [];
  if (onTable.length === 0) {
    // Leading: open with the strongest card in the first trick, otherwise the weakest.
    return view.tricks.length === 1 ? strongest : weakest;
  }
  const best = onTable.reduce((top, p) => (trucoRank(p.card) > trucoRank(top.card) ? p : top));
  const partnerWinning = best.seat % 2 === view.myTeam;
  if (partnerWinning) return weakest;
  const beat = byStrength.find((m) => trucoRank(m.card) > trucoRank(best.card));
  return beat ?? weakest;
}

const PIECE_VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/** Simple chess bot: mates, then the best capture, then checks, otherwise random. */
export function chessBot(view: ChessView, moves: readonly ChessMove[], random: Random): ChessMove {
  const boardMoves = moves.filter(
    (m): m is Extract<ChessMove, { type: 'move' }> => m.type === 'move',
  );
  const fallback = moves[0];
  if (!fallback) throw new Error('No legal moves');
  if (boardMoves.length === 0) return fallback;
  let best: { move: ChessMove; score: number }[] = [];
  for (const m of boardMoves) {
    const chess = new Chess(view.fen);
    const played = chess.move({
      from: m.move.slice(0, 2),
      to: m.move.slice(2, 4),
      ...(m.move.length > 4 ? { promotion: m.move.slice(4) } : {}),
    });
    let score = random() * 0.5;
    if (chess.isCheckmate()) score += 1000;
    if (played.captured) score += 10 * (PIECE_VALUE[played.captured] ?? 0);
    if (played.promotion) score += 8;
    if (chess.inCheck()) score += 2;
    // Avoid hanging the moved piece to a cheaper attacker (very rough).
    if (chess.isAttacked(played.to, chess.turn())) score -= PIECE_VALUE[played.piece] ?? 0;
    if (best.length === 0 || score > (best[0]?.score ?? -Infinity)) best = [{ move: m, score }];
  }
  return best[0]?.move ?? pickRandom(boardMoves, random);
}

/** Bot move for any built-in game. */
export function botMove(
  gameId: string,
  view: unknown,
  moves: readonly unknown[],
  random: Random,
  personality: Personality = 'clasico',
): unknown {
  switch (gameId) {
    case 'truco':
      return trucoBot(view as TrucoView, moves as TrucoMove[], random, personality);
    case 'chess':
      return chessBot(view as ChessView, moves as ChessMove[], random);
    default:
      return pickRandom(moves, random);
  }
}
