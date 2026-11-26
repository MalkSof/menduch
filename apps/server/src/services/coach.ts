import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Ctx } from '../context.js';
import { coachNote, room } from '../db/schema/index.js';
import { AppError, conflict } from '../errors.js';
import type { MatchService } from './matches.js';
import type { RoomService } from './rooms.js';

export const coachNoteInput = z.object({
  seat: z.number().int().min(0),
  kind: z.enum(['pregame', 'live']),
  text: z.string().trim().min(1).max(1000),
});

export interface CoachNoteDTO {
  id: string;
  kind: 'pregame' | 'live';
  text: string;
  segment: number | null;
  createdAt: string;
}

export interface CoachNotesView {
  pregame: CoachNoteDTO[];
  /** Live notes for the current segment (hand). */
  live: CoachNoteDTO[];
  remainingLive: number;
  segment: number;
}

/** "Panel del DT": the seat owner's instructions to their agent. */
export class CoachService {
  constructor(
    private readonly ctx: Ctx,
    private readonly rooms: RoomService,
    private readonly matches: MatchService,
  ) {}

  async add(
    userId: string,
    roomId: string,
    raw: z.input<typeof coachNoteInput>,
  ): Promise<CoachNoteDTO> {
    const input = coachNoteInput.parse(raw);
    const r = await this.rooms.row(roomId);
    await this.rooms.ownedSeat(userId, roomId, input.seat);

    let segment: number | null = null;
    let matchId: string | null = null;
    if (input.kind === 'live') {
      if (r.status !== 'playing' || !r.currentMatchId) {
        throw conflict('Live instructions are only available during a match', 'not_playing');
      }
      matchId = r.currentMatchId;
      segment = (await this.matches.snapshot(matchId, null)).segment;
      const [row] = await this.ctx.db
        .select({ n: sql<number>`count(*)::int` })
        .from(coachNote)
        .where(
          and(
            eq(coachNote.matchId, matchId),
            eq(coachNote.seatIndex, input.seat),
            eq(coachNote.kind, 'live'),
            eq(coachNote.segment, segment),
          ),
        );
      if ((row?.n ?? 0) >= r.coachNotesPerSegment) {
        throw new AppError(
          429,
          'coach_limit',
          `Only ${r.coachNotesPerSegment} live instructions per hand`,
        );
      }
    } else if (r.status === 'finished') {
      throw conflict('The match is over');
    }

    const note = {
      id: this.ctx.id(),
      roomId,
      matchId,
      seatIndex: input.seat,
      userId,
      kind: input.kind,
      text: input.text,
      segment,
      createdAt: new Date(this.ctx.now()),
    };
    await this.ctx.db.insert(coachNote).values(note);
    await this.rooms.notify(roomId, 'coach', { seat: input.seat });
    return toDTO(note);
  }

  /** Instructions currently in force for a seat (pregame + live notes of this hand). */
  async current(roomId: string, seatIndex: number): Promise<CoachNotesView> {
    const [r] = await this.ctx.db.select().from(room).where(eq(room.id, roomId));
    const matchId = r?.currentMatchId ?? null;
    const segment =
      matchId && r?.status !== 'lobby' ? (await this.matches.snapshot(matchId, null)).segment : 0;
    const rows = await this.ctx.db
      .select()
      .from(coachNote)
      .where(
        and(
          eq(coachNote.roomId, roomId),
          eq(coachNote.seatIndex, seatIndex),
          or(
            eq(coachNote.kind, 'pregame'),
            and(
              matchId ? eq(coachNote.matchId, matchId) : isNull(coachNote.matchId),
              eq(coachNote.segment, segment),
            ),
          ),
        ),
      )
      .orderBy(asc(coachNote.createdAt));
    const live = rows.filter((n) => n.kind === 'live').map(toDTO);
    return {
      pregame: rows.filter((n) => n.kind === 'pregame').map(toDTO),
      live,
      remainingLive: Math.max(0, (r?.coachNotesPerSegment ?? 0) - live.length),
      segment,
    };
  }
}

function toDTO(n: {
  id: string;
  kind: 'pregame' | 'live';
  text: string;
  segment: number | null;
  createdAt: Date;
}): CoachNoteDTO {
  return {
    id: n.id,
    kind: n.kind,
    text: n.text,
    segment: n.segment,
    createdAt: n.createdAt.toISOString(),
  };
}
