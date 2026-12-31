import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { isPlaybook, PERSONALITIES, type AnyGameEngine, type Playbook } from '@menduch/engines';
import type { Ctx } from '../context.js';
import { agent, room, seat, user } from '../db/schema/index.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../errors.js';
import { CHANNELS } from '../live/store.js';

export const createRoomInput = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  gameId: z.string().min(1),
  seats: z.number().int().positive().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
  visibility: z.enum(['public', 'private']).default('public'),
  coachNotesPerSegment: z.number().int().min(0).max(20).default(2),
});
export type CreateRoomInput = z.input<typeof createRoomInput>;

export const joinRoomInput = z.object({
  seat: z.number().int().min(0).optional(),
  mode: z.enum(['human', 'agent']).default('human'),
  agentId: z.string().optional(),
  inviteCode: z.string().optional(),
});
export type JoinRoomInput = z.input<typeof joinRoomInput>;

export type SeatMode = 'agent' | 'human' | 'fallback_bot' | 'house_ai';

export interface SeatDTO {
  index: number;
  user: { id: string; name: string } | null;
  agent: { id: string; name: string; clientName: string | null; lastSeenAt: string | null } | null;
  mode: SeatMode;
  personality: string;
  /** The DT's game plan when the house AI plays this seat. */
  playbook: Playbook | null;
}

export interface RoomDTO {
  id: string;
  name: string;
  gameId: string;
  config: unknown;
  seatCount: number;
  visibility: 'public' | 'private';
  /** Only included for the owner and seated users. */
  inviteCode: string | null;
  owner: { id: string; name: string };
  status: 'lobby' | 'playing' | 'finished';
  coachNotesPerSegment: number;
  currentMatchId: string | null;
  seats: SeatDTO[];
  createdAt: string;
}

type RoomRow = typeof room.$inferSelect;
type SeatRow = typeof seat.$inferSelect;

export class RoomService {
  constructor(private readonly ctx: Ctx) {}

  engine(gameId: string): AnyGameEngine {
    if (!this.ctx.registry.has(gameId))
      throw badRequest(`Unknown game "${gameId}"`, 'unknown_game');
    return this.ctx.registry.get(gameId);
  }

  async create(userId: string, raw: CreateRoomInput): Promise<RoomDTO> {
    const input = createRoomInput.parse(raw);
    const engine = this.engine(input.gameId);
    const seatCount = input.seats ?? engine.seatCounts[0] ?? 2;
    if (!engine.seatCounts.includes(seatCount)) {
      throw badRequest(
        `${engine.id} supports ${engine.seatCounts.join(' or ')} seats`,
        'invalid_seat_count',
      );
    }
    const merged: unknown = { ...(engine.defaultConfig(seatCount) as object), ...input.config };
    const parsed = engine.configSchema.safeParse(merged);
    if (!parsed.success) {
      throw new AppError(400, 'invalid_config', `Invalid config: ${parsed.error.message}`);
    }

    const id = this.ctx.shortId();
    const owner = await this.userName(userId);
    await this.ctx.db.transaction(async (tx) => {
      await tx.insert(room).values({
        id,
        name: input.name ?? `${engine.id === 'chess' ? 'Ajedrez' : 'Truco'} de ${owner}`,
        gameId: engine.id,
        config: parsed.data,
        seatCount,
        visibility: input.visibility,
        inviteCode: this.ctx.shortId(),
        ownerId: userId,
        coachNotesPerSegment: input.coachNotesPerSegment,
      });
      await tx
        .insert(seat)
        .values(Array.from({ length: seatCount }, (_, index) => ({ roomId: id, index })));
    });
    return this.get(id, userId);
  }

  async listPublic(filter: { gameId?: string } = {}): Promise<RoomDTO[]> {
    const conds = [
      eq(room.visibility, 'public'),
      inArray(room.status, ['lobby', 'playing'] as const),
    ];
    if (filter.gameId) conds.push(eq(room.gameId, filter.gameId));
    const rows = await this.ctx.db
      .select()
      .from(room)
      .where(and(...conds))
      .orderBy(desc(room.createdAt))
      .limit(100);
    return this.toDTOs(rows, null);
  }

  /** Load a room the viewer may see (public, or private and they are a member). */
  async get(roomId: string, viewerId: string | null): Promise<RoomDTO> {
    const row = await this.row(roomId);
    const seats = await this.seats(roomId);
    if (!this.canSee(row, seats, viewerId)) throw notFound('Room');
    const [dto] = await this.toDTOs([row], viewerId, seats);
    if (!dto) throw notFound('Room');
    return dto;
  }

  async getByInvite(code: string, viewerId: string | null): Promise<RoomDTO> {
    const [row] = await this.ctx.db.select().from(room).where(eq(room.inviteCode, code));
    if (!row) throw notFound('Room');
    const [dto] = await this.toDTOs([row], viewerId);
    if (!dto) throw notFound('Room');
    return dto;
  }

  canSee(row: RoomRow, seats: SeatRow[], viewerId: string | null): boolean {
    if (row.visibility === 'public') return true;
    if (viewerId === null) return false;
    return row.ownerId === viewerId || seats.some((s) => s.ownerUserId === viewerId);
  }

  async join(userId: string, roomId: string, raw: JoinRoomInput): Promise<RoomDTO> {
    const input = joinRoomInput.parse(raw);
    const r = await this.row(roomId);
    if (r.status !== 'lobby') throw conflict('The match already started', 'room_not_in_lobby');
    const seats = await this.seats(roomId);
    if (
      r.visibility === 'private' &&
      r.ownerId !== userId &&
      input.inviteCode !== r.inviteCode &&
      !seats.some((s) => s.ownerUserId === userId)
    ) {
      throw forbidden('This room is private; use the invite link', 'invite_required');
    }

    const target =
      input.seat === undefined
        ? seats.find((s) => s.ownerUserId === null)
        : seats.find((s) => s.index === input.seat);
    if (!target) throw conflict('No free seat', 'room_full');
    if (target.ownerUserId !== null && target.ownerUserId !== userId) {
      throw conflict('Seat already taken', 'seat_taken');
    }

    let agentId: string | null = null;
    if (input.mode === 'agent') {
      if (!input.agentId) throw badRequest('agentId is required for agent seats');
      const [a] = await this.ctx.db
        .select()
        .from(agent)
        .where(and(eq(agent.id, input.agentId), eq(agent.userId, userId)));
      if (!a || a.status !== 'active')
        throw badRequest('Unknown or revoked agent', 'invalid_agent');
      agentId = a.id;
    }

    await this.ctx.db
      .update(seat)
      .set({ ownerUserId: userId, agentId, mode: input.mode })
      .where(and(eq(seat.roomId, roomId), eq(seat.index, target.index)));
    await this.notify(roomId, 'seats');
    return this.get(roomId, userId);
  }

  /**
   * An agent sits on behalf of its owner. If the owner already has a seat in
   * the room (e.g. they sat from the web), the agent takes it over, even mid-match.
   */
  async joinAsAgent(
    userId: string,
    agentId: string,
    roomId: string,
    opts: { seat?: number; inviteCode?: string } = {},
  ): Promise<{ room: RoomDTO; seat: number }> {
    const r = await this.row(roomId);
    const seats = await this.seats(roomId);
    const own = seats.find(
      (s) =>
        s.ownerUserId === userId &&
        s.mode !== 'fallback_bot' &&
        (opts.seat === undefined || s.index === opts.seat),
    );
    if (own) {
      await this.ctx.db
        .update(seat)
        .set({ agentId, mode: 'agent' })
        .where(and(eq(seat.roomId, roomId), eq(seat.index, own.index)));
      await this.notify(roomId, 'seats');
      if (r.currentMatchId) {
        await this.ctx.store.publish(CHANNELS.matchUpdates, {
          matchId: r.currentMatchId,
          roomId,
          reason: 'seat_mode',
        });
      }
      return { room: await this.get(roomId, userId), seat: own.index };
    }
    const joined = await this.join(userId, roomId, {
      mode: 'agent',
      agentId,
      ...(opts.seat === undefined ? {} : { seat: opts.seat }),
      ...(opts.inviteCode === undefined ? {} : { inviteCode: opts.inviteCode }),
    });
    const taken = joined.seats.find((s) => s.agent?.id === agentId && s.user?.id === userId);
    if (!taken) throw conflict('Could not take a seat');
    return { room: joined, seat: taken.index };
  }

  /** Stand an agent up: frees the seat in the lobby, hands it back to its owner mid-match. */
  async leaveAsAgent(userId: string, agentId: string, roomId: string): Promise<RoomDTO> {
    const r = await this.row(roomId);
    const mine = (await this.seats(roomId)).filter(
      (s) => s.agentId === agentId && s.ownerUserId === userId,
    );
    if (mine.length === 0) throw forbidden('You are not seated in this room', 'not_seated');
    for (const s of mine) {
      await this.ctx.db
        .update(seat)
        .set(
          r.status === 'lobby'
            ? { ownerUserId: null, agentId: null, mode: 'human' }
            : { mode: 'human' },
        )
        .where(and(eq(seat.roomId, roomId), eq(seat.index, s.index)));
    }
    await this.notify(roomId, 'seats');
    if (r.currentMatchId) {
      await this.ctx.store.publish(CHANNELS.matchUpdates, {
        matchId: r.currentMatchId,
        roomId,
        reason: 'seat_mode',
      });
    }
    return this.get(roomId, userId);
  }

  /** Rooms (any status but finished) where a user owns a seat or is the owner. */
  async roomsOfUser(userId: string): Promise<RoomDTO[]> {
    const seatRooms = await this.ctx.db
      .select({ roomId: seat.roomId })
      .from(seat)
      .where(eq(seat.ownerUserId, userId));
    const owned = await this.ctx.db
      .select({ id: room.id })
      .from(room)
      .where(eq(room.ownerId, userId));
    const ids = [...new Set([...seatRooms.map((s) => s.roomId), ...owned.map((o) => o.id)])];
    if (ids.length === 0) return [];
    const rows = await this.ctx.db
      .select()
      .from(room)
      .where(and(inArray(room.id, ids), inArray(room.status, ['lobby', 'playing'] as const)))
      .orderBy(desc(room.createdAt))
      .limit(50);
    return this.toDTOs(rows, userId);
  }

  /** Running matches where an agent holds a seat. */
  async playingRoomsOfAgent(agentId: string): Promise<{ roomId: string; matchId: string }[]> {
    const rows = await this.ctx.db
      .select({ roomId: room.id, matchId: room.currentMatchId })
      .from(seat)
      .innerJoin(room, eq(seat.roomId, room.id))
      .where(and(eq(seat.agentId, agentId), eq(room.status, 'playing')));
    const out = new Map<string, { roomId: string; matchId: string }>();
    for (const r of rows)
      if (r.matchId) out.set(r.roomId, { roomId: r.roomId, matchId: r.matchId });
    return [...out.values()];
  }

  /** Seats controlled by an agent in a room. */
  async agentSeats(roomId: string, agentId: string): Promise<SeatRow[]> {
    return (await this.seats(roomId)).filter((s) => s.agentId === agentId);
  }

  /** Table personality of a seat (its owner chooses; for bots, the room owner). */
  async setPersonality(
    userId: string,
    roomId: string,
    seatIndex: number,
    personality: string,
  ): Promise<RoomDTO> {
    if (!(PERSONALITIES as readonly string[]).includes(personality)) {
      throw badRequest(`Unknown personality "${personality}"`, 'invalid_personality');
    }
    const s = await this.ownedSeat(userId, roomId, seatIndex);
    await this.ctx.db
      .update(seat)
      .set({ personality })
      .where(and(eq(seat.roomId, roomId), eq(seat.index, s.index)));
    await this.notify(roomId, 'seats');
    return this.get(roomId, userId);
  }

  /** The room owner fills an empty seat with the server bot. */
  async addBot(userId: string, roomId: string, seatIndex?: number): Promise<RoomDTO> {
    const r = await this.row(roomId);
    if (r.ownerId !== userId) throw forbidden('Only the room owner can add bots');
    if (r.status !== 'lobby') throw conflict('The match already started', 'room_not_in_lobby');
    const seats = await this.seats(roomId);
    const target =
      seatIndex === undefined
        ? seats.find((s) => s.ownerUserId === null)
        : seats.find((s) => s.index === seatIndex);
    if (!target) throw conflict('No free seat', 'room_full');
    if (target.ownerUserId !== null) throw conflict('Seat already taken', 'seat_taken');
    await this.ctx.db
      .update(seat)
      .set({ ownerUserId: userId, agentId: null, mode: 'fallback_bot' })
      .where(and(eq(seat.roomId, roomId), eq(seat.index, target.index)));
    await this.notify(roomId, 'seats');
    return this.get(roomId, userId);
  }

  async leave(userId: string, roomId: string, seatIndex: number): Promise<RoomDTO> {
    const r = await this.row(roomId);
    if (r.status !== 'lobby') throw conflict('Cannot leave a seat once the match started');
    const s = await this.ownedSeat(userId, roomId, seatIndex);
    await this.ctx.db
      .update(seat)
      .set({
        ownerUserId: null,
        agentId: null,
        mode: 'human',
        ready: false,
        personality: 'clasico',
        playbook: null,
      })
      .where(and(eq(seat.roomId, roomId), eq(seat.index, s.index)));
    await this.notify(roomId, 'seats');
    return this.get(roomId, userId);
  }

  /**
   * "Charla técnica": the seat owner hands their seat to the house AI with a
   * game plan. The AI plays that style and obeys the DT's orders (see CoachService).
   */
  async setHouseAi(
    userId: string,
    roomId: string,
    seatIndex: number,
    playbook: Playbook,
  ): Promise<RoomDTO> {
    const r = await this.row(roomId);
    if (r.status === 'finished') throw conflict('The match is over');
    const s = await this.ownedSeat(userId, roomId, seatIndex);
    if (s.mode === 'fallback_bot') throw conflict('That seat is a bot', 'seat_is_bot');
    await this.ctx.db
      .update(seat)
      .set({ mode: 'house_ai', playbook, personality: playbook.voice })
      .where(and(eq(seat.roomId, roomId), eq(seat.index, s.index)));
    await this.notify(roomId, 'seats');
    if (r.currentMatchId) {
      await this.ctx.store.publish(CHANNELS.matchUpdates, {
        matchId: r.currentMatchId,
        roomId,
        reason: 'seat_mode',
      });
    }
    return this.get(roomId, userId);
  }

  /** "Tomar el control / devolver al agente". Allowed in the lobby and during the match. */
  async setSeatMode(
    userId: string,
    roomId: string,
    seatIndex: number,
    mode: 'human' | 'agent' | 'house_ai',
  ): Promise<RoomDTO> {
    const r = await this.row(roomId);
    if (r.status === 'finished') throw conflict('The match is over');
    const s = await this.ownedSeat(userId, roomId, seatIndex);
    if (s.mode === 'fallback_bot') throw conflict('That seat is a bot', 'seat_is_bot');
    if (mode === 'agent' && s.agentId === null) {
      throw badRequest('This seat has no agent assigned', 'no_agent');
    }
    if (mode === 'house_ai' && !isPlaybook(s.playbook)) {
      throw badRequest('Give the house AI a game plan first', 'no_playbook');
    }
    await this.ctx.db
      .update(seat)
      .set({ mode })
      .where(and(eq(seat.roomId, roomId), eq(seat.index, s.index)));
    await this.notify(roomId, 'seats');
    if (r.currentMatchId) {
      await this.ctx.store.publish(CHANNELS.matchUpdates, {
        matchId: r.currentMatchId,
        roomId,
        reason: 'seat_mode',
      });
    }
    return this.get(roomId, userId);
  }

  // ---------- helpers ----------

  async row(roomId: string): Promise<RoomRow> {
    const [row] = await this.ctx.db.select().from(room).where(eq(room.id, roomId));
    if (!row) throw notFound('Room');
    return row;
  }

  async seats(roomId: string): Promise<SeatRow[]> {
    return this.ctx.db.select().from(seat).where(eq(seat.roomId, roomId)).orderBy(asc(seat.index));
  }

  async ownedSeat(userId: string, roomId: string, seatIndex: number): Promise<SeatRow> {
    const [s] = await this.ctx.db
      .select()
      .from(seat)
      .where(and(eq(seat.roomId, roomId), eq(seat.index, seatIndex)));
    if (!s) throw notFound('Seat');
    if (s.ownerUserId !== userId) throw forbidden('That seat is not yours', 'not_your_seat');
    return s;
  }

  async notify(roomId: string, kind: string, payload?: unknown): Promise<void> {
    await this.ctx.store.publish(CHANNELS.roomUpdates, { roomId, kind, payload });
  }

  private async userName(userId: string): Promise<string> {
    const [u] = await this.ctx.db.select({ name: user.name }).from(user).where(eq(user.id, userId));
    if (!u) throw notFound('User');
    return u.name;
  }

  private async toDTOs(
    rows: RoomRow[],
    viewerId: string | null,
    preloadedSeats?: SeatRow[],
  ): Promise<RoomDTO[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const seatRows =
      preloadedSeats ??
      (await this.ctx.db
        .select()
        .from(seat)
        .where(inArray(seat.roomId, ids))
        .orderBy(asc(seat.index)));
    const userIds = [
      ...new Set([
        ...rows.map((r) => r.ownerId),
        ...seatRows.flatMap((s) => (s.ownerUserId ? [s.ownerUserId] : [])),
      ]),
    ];
    const agentIds = [...new Set(seatRows.flatMap((s) => (s.agentId ? [s.agentId] : [])))];
    const users = new Map(
      (userIds.length
        ? await this.ctx.db
            .select({ id: user.id, name: user.name })
            .from(user)
            .where(inArray(user.id, userIds))
        : []
      ).map((u) => [u.id, u]),
    );
    const agents = new Map(
      (agentIds.length
        ? await this.ctx.db
            .select({
              id: agent.id,
              name: agent.name,
              clientName: agent.clientName,
              lastSeenAt: agent.lastSeenAt,
            })
            .from(agent)
            .where(inArray(agent.id, agentIds))
        : []
      ).map((a) => [a.id, a]),
    );

    return rows.map((r): RoomDTO => {
      const seats = seatRows.filter((s) => s.roomId === r.id);
      const member =
        viewerId !== null &&
        (r.ownerId === viewerId || seats.some((s) => s.ownerUserId === viewerId));
      return {
        id: r.id,
        name: r.name,
        gameId: r.gameId,
        config: r.config,
        seatCount: r.seatCount,
        visibility: r.visibility,
        inviteCode: member ? r.inviteCode : null,
        owner: users.get(r.ownerId) ?? { id: r.ownerId, name: '?' },
        status: r.status,
        coachNotesPerSegment: r.coachNotesPerSegment,
        currentMatchId: r.currentMatchId,
        createdAt: r.createdAt.toISOString(),
        seats: seats.map((s) => ({
          index: s.index,
          user: s.ownerUserId ? (users.get(s.ownerUserId) ?? null) : null,
          agent: (() => {
            const a = s.agentId ? agents.get(s.agentId) : undefined;
            return a ? { ...a, lastSeenAt: a.lastSeenAt?.toISOString() ?? null } : null;
          })(),
          mode: s.mode,
          personality: s.personality,
          playbook: isPlaybook(s.playbook) ? s.playbook : null,
        })),
      };
    });
  }
}
