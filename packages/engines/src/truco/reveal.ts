import { envidoPoints, trucoRank } from './cards.js';
import type { ActionRecord, HandHighlight, HandState, MatchStats } from './types.js';

/** Below this, calling envido is a bluff. */
const ENVIDO_BLUFF_BELOW = 24;
/** 3s and better count as strong cards for truco. */
const STRONG_RANK = 10;
/** 1-espada, 1-basto, 7-espada, 7-oro. */
const BRAVO_RANK = 11;

export function emptyStats(seats: number): MatchStats {
  return {
    bluffs: Array.from({ length: seats }, () => 0),
    bluffsWon: Array.from({ length: seats }, () => 0),
    scared: Array.from({ length: seats }, () => 0),
  };
}

/** Snapshot of a seat when it calls, answers or folds (taken before the move is applied). */
export function actionRecord(hand: HandState, seat: number, move: string): ActionRecord {
  const held = hand.inHand[seat] ?? [];
  const top = hand.pending[hand.pending.length - 1];
  const bravo = held
    .filter((c) => trucoRank(c) >= BRAVO_RANK)
    .toSorted((a, b) => trucoRank(b) - trucoRank(a))[0];
  return {
    seat,
    move,
    answering: move.startsWith('answer:') || move === 'fold' ? (top?.kind ?? null) : null,
    envido: envidoPoints(hand.dealt[seat] ?? []),
    strong: held.filter((c) => trucoRank(c) >= STRONG_RANK).length,
    bravo: bravo ?? null,
  };
}

const isEnvidoCall = (m: string) =>
  m === 'call:envido' || m === 'call:real_envido' || m === 'call:falta_envido';
const isTrucoCall = (m: string) =>
  m === 'call:truco' || m === 'call:retruco' || m === 'call:vale_cuatro';
const teamOf = (seat: number) => seat % 2;

/**
 * Memorable moments of a finished hand:
 * - envido_bluff: sang envido with poor points;
 * - truco_bluff: called truco/raised with no strong card left;
 * - bluff_won: a truco bluff the rivals did not accept;
 * - scared: declined a truco or folded while holding a top card.
 */
export function handHighlights(hand: HandState): HandHighlight[] {
  const out: HandHighlight[] = [];
  const seen = new Set<string>();
  const add = (h: HandHighlight) => {
    const key = `${h.seat}:${h.kind}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(h);
  };

  hand.actions.forEach((a, i) => {
    if (isEnvidoCall(a.move) && a.envido < ENVIDO_BLUFF_BELOW) {
      add({ seat: a.seat, kind: 'envido_bluff', envido: a.envido, move: a.move });
    }
    if (isTrucoCall(a.move) && a.strong === 0) {
      const reply = hand.actions
        .slice(i + 1)
        .find((r) => teamOf(r.seat) !== teamOf(a.seat) && r.answering === 'truco');
      const won =
        reply !== undefined && (reply.move === 'answer:no_quiero' || reply.move === 'fold');
      add({ seat: a.seat, kind: won ? 'bluff_won' : 'truco_bluff', move: a.move });
    }
    const declinedTruco =
      (a.move === 'answer:no_quiero' && a.answering === 'truco') || a.move === 'fold';
    if (declinedTruco && a.bravo) {
      add({ seat: a.seat, kind: 'scared', card: a.bravo, move: a.move });
    }
  });
  return out;
}

export function applyHighlightsToStats(stats: MatchStats, highlights: HandHighlight[]): void {
  for (const h of highlights) {
    if (h.kind === 'envido_bluff' || h.kind === 'truco_bluff' || h.kind === 'bluff_won') {
      stats.bluffs[h.seat] = (stats.bluffs[h.seat] ?? 0) + 1;
    }
    if (h.kind === 'bluff_won') stats.bluffsWon[h.seat] = (stats.bluffsWon[h.seat] ?? 0) + 1;
    if (h.kind === 'scared') stats.scared[h.seat] = (stats.scared[h.seat] ?? 0) + 1;
  }
}
