export type Result = 'win' | 'loss' | 'draw';

export interface EloParticipant {
  userId: string;
  side: number;
  result: Result;
}

export interface EloUpdate {
  userId: string;
  result: Result;
  rating: number;
}

const K = 32;

/**
 * Two-sided Elo. Team games use the average rating of each side; every
 * player on a side gets the same delta. Users appearing on one side twice
 * (e.g. two seats) are updated once.
 */
export function computeEloUpdates(
  participants: readonly EloParticipant[],
  ratings: ReadonlyMap<string, number>,
): EloUpdate[] {
  const ratingOf = (id: string) => ratings.get(id) ?? 1200;
  const avg = (side: number) => {
    const ids = [...new Set(participants.filter((p) => p.side === side).map((p) => p.userId))];
    return ids.length === 0 ? 1200 : ids.reduce((s, id) => s + ratingOf(id), 0) / ids.length;
  };
  const sideRating = [avg(0), avg(1)];

  const seen = new Set<string>();
  const out: EloUpdate[] = [];
  for (const p of participants) {
    if (seen.has(p.userId)) continue;
    seen.add(p.userId);
    const own = sideRating[p.side] ?? 1200;
    const opp = sideRating[1 - p.side] ?? 1200;
    const expected = 1 / (1 + 10 ** ((opp - own) / 400));
    const score = p.result === 'win' ? 1 : p.result === 'draw' ? 0.5 : 0;
    out.push({
      userId: p.userId,
      result: p.result,
      rating: Math.round(ratingOf(p.userId) + K * (score - expected)),
    });
  }
  return out;
}
