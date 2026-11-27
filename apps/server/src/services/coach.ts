import { TRUCO_ORDERS, type TrucoOrder } from '@menduch/engines';
import { and, asc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Ctx } from '../context.js';
import { coachNote, room } from '../db/schema/index.js';
import { AppError, badRequest, conflict } from '../errors.js';
import { CHANNELS } from '../live/store.js';
import type { MatchService } from './matches.js';
import type { RoomService } from './rooms.js';

export const coachNoteInput = z
  .object({
    seat: z.number().int().min(0),
    kind: z.enum(['pregame', 'live']),
    text: z.string().trim().max(1000).default(''),
    /** A button order for the house AI (seats in `house_ai` mode obey it). */
    order: z.enum(TRUCO_ORDERS).optional(),
  })
  .refine((n) => n.text.length > 0 || n.order !== undefined, {
    message: 'text or order is required',
    path: ['text'],
  });

export interface CoachNoteDTO {
  id: string;
  kind: 'pregame' | 'live';
  text: string;
  order: string | null;
  /** One-shot orders are done once the house AI obeyed them. */
  done: boolean;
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

/** "Panel del DT": the seat owner's instructions to their agent or to the house AI. */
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
    if (input.order && input.kind !== 'live') {
      throw badRequest('Orders can only be given during a hand', 'order_not_live');
    }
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
      text: input.text || (input.order ?? ''),
      order: input.order ?? null,
      done: false,
      segment,
      createdAt: new Date(this.ctx.now()),
    };
    await this.ctx.db.insert(coachNote).values(note);
    await this.rooms.notify(roomId, 'coach', { seat: input.seat });
    if (input.order && matchId) {
      // Wake the house AI up: it acts on the order right away.
      await this.ctx.store.publish(CHANNELS.matchUpdates, {
        matchId,
        roomId,
        reason: 'coach_order',
      });
    }
    return toDTO(note);
  }

  /** Orders the house AI still has to obey in this hand, oldest first. */
  async activeOrders(
    matchId: string,
    seatIndex: number,
    segment: number,
  ): Promise<{ id: string; order: TrucoOrder }[]> {
    const rows = await this.ctx.db
      .select({ id: coachNote.id, order: coachNote.order })
      .from(coachNote)
      .where(
        and(
          eq(coachNote.matchId, matchId),
          eq(coachNote.seatIndex, seatIndex),
          eq(coachNote.kind, 'live'),
          eq(coachNote.segment, segment),
          eq(coachNote.done, false),
          isNotNull(coachNote.order),
        ),
      )
      .orderBy(asc(coachNote.createdAt));
    return rows.flatMap((n) =>
      (TRUCO_ORDERS as readonly string[]).includes(n.order ?? '')
        ? [{ id: n.id, order: n.order as TrucoOrder }]
        : [],
    );
  }

  async markDone(roomId: string, seatIndex: number, noteId: string): Promise<void> {
    await this.ctx.db.update(coachNote).set({ done: true }).where(eq(coachNote.id, noteId));
    await this.rooms.notify(roomId, 'coach', { seat: seatIndex });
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
  order: string | null;
  done: boolean;
  segment: number | null;
  createdAt: Date;
}): CoachNoteDTO {
  return {
    id: n.id,
    kind: n.kind,
    text: n.text,
    order: n.order,
    done: n.done,
    segment: n.segment,
    createdAt: n.createdAt.toISOString(),
  };
}
