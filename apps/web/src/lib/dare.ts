/**
 * Dares by link in truco: `/truco?reto=15-9&con=1` is my result against one of the machine's
 * players, and my friend plays the same one. The other games do it in public/comun/reto.js, and
 * the server reads the same link for the preview of WhatsApp (apps/server/src/http/dare.ts).
 */
export const RIVALS = ['chamuyero', 'picante', 'clasico'] as const;
export const GOAL = 15;

export interface Score {
  mine: number;
  theirs: number;
}
export interface Dare extends Score {
  /** Index in RIVALS. */
  rival: number;
}
/** What this browser remembers of a table that can end in a dare. */
export interface Duel {
  rival: number;
  /** The one that brought me here. */
  dare: Dare | null;
  /** Its result was counted. */
  told?: boolean;
}

export function readDare(query: Record<string, unknown>): Dare | null {
  const said = (key: string) => (typeof query[key] === 'string' ? query[key] : null);
  const [, a, b] = /^(\d{1,2})-(\d{1,2})$/.exec(said('reto') ?? '') ?? [];
  const [, con] = /^([0-2])$/.exec(said('con') ?? '0') ?? [];
  if (a === undefined || b === undefined || con === undefined) return null;
  const dare = { mine: Number(a), theirs: Number(b), rival: Number(con) };
  const played = Math.max(dare.mine, dare.theirs) === GOAL && dare.mine !== dare.theirs;
  return played ? dare : null;
}

export const writeDare = ({ mine, theirs, rival }: Dare) =>
  `/truco?reto=${mine}-${theirs}&con=${rival}`;

export type Verdict = 'won' | 'tied' | 'behind';
/** The bigger the difference, the better. */
export function compare(me: Score, friend: Score): Verdict {
  const d = me.mine - me.theirs - (friend.mine - friend.theirs);
  if (d === 0) return 'tied';
  return d > 0 ? 'won' : 'behind';
}
/** The most points the machine can make for me to do better; null if a tie is all there is. */
export function mostToAllow(friend: Score): number | null {
  const most = GOAL - (friend.mine - friend.theirs) - 1;
  return most < 0 ? null : most;
}

const key = (roomId: string) => `menduch.duel.${roomId}`;
export function keepDuel(roomId: string, duel: Duel): void {
  try {
    sessionStorage.setItem(key(roomId), JSON.stringify(duel));
  } catch {
    // storage unavailable: the match goes on without a dare at the end
  }
}
export function duelOf(roomId: string): Duel | null {
  try {
    return JSON.parse(sessionStorage.getItem(key(roomId)) ?? 'null') as Duel | null;
  } catch {
    return null;
  }
}
