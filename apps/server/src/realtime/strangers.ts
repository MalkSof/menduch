import { randomInt } from 'node:crypto';

/**
 * Finds a rival among the people who are looking for one right now, on the `/control` namespace.
 *
 * Many of them are children, so nobody learns anything about the other: an animal picked here is
 * all they get, and there is no way to say anything but moves of the game. Somebody can wait while
 * they play the machine, so both have to accept before a match starts.
 */

/** Games that can be played against a stranger. */
export const ONLINE_GAMES = ['ping-pong'] as const;
/** The animals of public/juntos/juegos.js. */
const FACES = 8;
/** Somebody who does not answer is not there. */
const ANSWER_MS = 20_000;

interface Seeker {
  id: string;
  key: string;
  game: string;
  accepted: boolean;
  match: Match | null;
}
interface Match {
  /** The first one has been waiting longer, and runs the game. */
  sides: [Seeker, Seeker];
  timer: NodeJS.Timeout;
}
interface Actions {
  tell: (id: string, event: 'rival' | 'play' | 'gone', data: unknown) => void;
  /** Makes the table where they meet, and gives its code. */
  table: (hostKey: string) => string;
}

export class Strangers {
  private readonly seekers = new Map<string, Seeker>();

  constructor(
    private readonly actions: Actions,
    private readonly answerMs = ANSWER_MS,
  ) {}

  close(): void {
    for (const s of this.seekers.values()) if (s.match) clearTimeout(s.match.timer);
    this.seekers.clear();
  }

  seek(id: string, key: string, game: string): void {
    this.leave(id);
    const me: Seeker = { id, key, game, accepted: false, match: null };
    this.seekers.set(id, me);
    this.look(me);
  }

  accept(id: string): void {
    const match = this.seekers.get(id)?.match;
    if (!match) return;
    for (const s of match.sides) if (s.id === id) s.accepted = true;
    if (!match.sides.every((s) => s.accepted)) return;
    clearTimeout(match.timer);
    const [host, guest] = match.sides;
    const code = this.actions.table(host.key);
    const face = randomInt(FACES);
    const other = (face + 1 + randomInt(FACES - 1)) % FACES;
    for (const s of match.sides) this.seekers.delete(s.id);
    this.actions.tell(host.id, 'play', { code, host: true, rival: other });
    this.actions.tell(guest.id, 'play', { code, host: false, rival: face });
  }

  /** They do not want to, stopped looking or closed the page. The other one goes on looking. */
  leave(id: string): void {
    const me = this.seekers.get(id);
    if (!me) return;
    this.seekers.delete(id);
    if (me.match) this.undo(me.match);
  }

  private look(me: Seeker): void {
    // In order of arrival: a Map keeps it.
    for (const other of this.seekers.values()) {
      if (other.match || other.key === me.key || other.game !== me.game) continue;
      const match: Match = {
        sides: [other, me],
        timer: setTimeout(() => {
          this.expire(match);
        }, this.answerMs),
      };
      match.timer.unref();
      for (const s of match.sides) {
        s.match = match;
        s.accepted = false;
      }
      for (const s of match.sides) this.actions.tell(s.id, 'rival', null);
      return;
    }
  }

  private expire(match: Match): void {
    for (const s of match.sides) {
      if (s.accepted) continue;
      this.seekers.delete(s.id);
      this.actions.tell(s.id, 'gone', { looking: false });
    }
    this.undo(match);
  }

  private undo(match: Match): void {
    clearTimeout(match.timer);
    const left = match.sides.filter((s) => this.seekers.get(s.id) === s);
    for (const s of left) {
      s.match = null;
      s.accepted = false;
      this.actions.tell(s.id, 'gone', { looking: true });
    }
    for (const s of left) if (!s.match) this.look(s);
  }
}
