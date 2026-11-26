import { trucoRank } from './cards.js';
import { teamOf } from './scoring.js';
import type { Team, TrickPlay } from './types.js';

/**
 * Resolve a complete trick. The highest card wins; if the top cards belong to
 * different teams it is parda. The seat that leads the next trick is the first
 * seat (in play order) that played a top card.
 */
export function resolveTrick(plays: readonly TrickPlay[]): {
  winner: Team | 'parda';
  winningSeat: number;
} {
  const first = plays[0];
  if (!first) throw new Error('Cannot resolve an empty trick');
  let top = -1;
  for (const p of plays) top = Math.max(top, trucoRank(p.card));
  const topPlays = plays.filter((p) => trucoRank(p.card) === top);
  const teams = new Set(topPlays.map((p) => teamOf(p.seat)));
  const leader = topPlays[0] ?? first;
  if (teams.size > 1) return { winner: 'parda', winningSeat: leader.seat };
  return { winner: teamOf(leader.seat), winningSeat: leader.seat };
}

/**
 * Decide the hand winner from the finished tricks, or `null` if it continues.
 *
 * - Two tricks won by the same team win the hand.
 * - Parda in the first trick: the next trick that has a winner decides.
 * - First trick won and a later one parda: the winner of the first trick wins.
 * - Three pardas: the team of the mano wins.
 */
export function handWinner(
  results: readonly (Team | 'parda' | null)[],
  manoTeam: Team,
): Team | null {
  const done = results.filter((r): r is Team | 'parda' => r !== null);
  const wins: [number, number] = [0, 0];
  for (const r of done) if (r !== 'parda') wins[r]++;
  if (wins[0] >= 2) return 0;
  if (wins[1] >= 2) return 1;

  const first = done[0];
  if (done.length >= 2) {
    // Parda in the first trick: first decided trick wins.
    if (first === 'parda') {
      const decided = done.find((r) => r !== 'parda');
      if (decided !== undefined) return decided;
    } else if (first !== undefined && done.slice(1).includes('parda')) {
      // First trick has a winner and a later trick is parda.
      return first;
    }
  }
  if (done.length === 3) {
    // Only reachable with three pardas (1-1-parda is handled above).
    if (first !== undefined && first !== 'parda') return first;
    return manoTeam;
  }
  return null;
}
