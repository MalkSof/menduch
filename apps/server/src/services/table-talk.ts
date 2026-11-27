import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Actor, Ctx } from '../context.js';
import { agent, chatMessage, seat, teamSignal, user } from '../db/schema/index.js';
import { badRequest, conflict, forbidden } from '../errors.js';
import type { MatchService } from './matches.js';
import type { RoomService } from './rooms.js';

export const chatInput = z.object({
  text: z.string().trim().min(1).max(500),
  seat: z.number().int().min(0).optional(),
});

export const signalInput = z.object({
  seat: z.number().int().min(0),
  signal: z.string().trim().min(1).max(200),
});

export interface ChatMessageDTO {
  id: string;
  author: { kind: 'user' | 'agent' | 'bot'; id: string; name: string };
  seat: number | null;
  text: string;
  /** 'verso' = said with a call (la voz de la mesa). */
  kind: 'chat' | 'verso';
  createdAt: string;
}

export interface SignalDTO {
  id: string;
  seat: number;
  team: number;
  signal: string;
  createdAt: string;
}

/** Table chat (public to the room) and team signals ("señas", private to a team). */
export class TableTalkService {
  constructor(
    private readonly ctx: Ctx,
    private readonly rooms: RoomService,
    private readonly matches: MatchService,
  ) {}

  async say(actor: Actor, roomId: string, raw: z.input<typeof chatInput>): Promise<ChatMessageDTO> {
    if (actor.kind === 'system') throw forbidden('System cannot chat');
    const input = chatInput.parse(raw);
    const r = await this.rooms.row(roomId);
    const seats = await this.rooms.seats(roomId);
    if (!this.rooms.canSee(r, seats, actor.userId)) throw forbidden('Not allowed in this room');
    if (input.seat !== undefined) {
      const s = seats.find((x) => x.index === input.seat);
      if (s?.ownerUserId !== actor.userId) throw forbidden('That seat is not yours');
    }

    const name =
      actor.kind === 'agent'
        ? (
            await this.ctx.db
              .select({ name: agent.name })
              .from(agent)
              .where(eq(agent.id, actor.agentId))
          )[0]?.name
        : (
            await this.ctx.db
              .select({ name: user.name })
              .from(user)
              .where(eq(user.id, actor.userId))
          )[0]?.name;

    const row = {
      id: this.ctx.id(),
      roomId,
      matchId: r.currentMatchId,
      userId: actor.kind === 'user' ? actor.userId : null,
      agentId: actor.kind === 'agent' ? actor.agentId : null,
      seatIndex: input.seat ?? null,
      text: input.text,
      createdAt: new Date(this.ctx.now()),
    };
    await this.ctx.db.insert(chatMessage).values(row);
    const dto: ChatMessageDTO = {
      id: row.id,
      author: {
        kind: actor.kind,
        id: actor.kind === 'agent' ? actor.agentId : actor.userId,
        name: name ?? '?',
      },
      seat: row.seatIndex,
      text: row.text,
      kind: 'chat',
      createdAt: row.createdAt.toISOString(),
    };
    await this.rooms.notify(roomId, 'chat', dto);
    return dto;
  }

  async recentChat(roomId: string, limit = 50): Promise<ChatMessageDTO[]> {
    const rows = await this.ctx.db
      .select({ m: chatMessage, userName: user.name, agentName: agent.name })
      .from(chatMessage)
      .leftJoin(user, eq(chatMessage.userId, user.id))
      .leftJoin(agent, eq(chatMessage.agentId, agent.id))
      .where(eq(chatMessage.roomId, roomId))
      .orderBy(desc(chatMessage.createdAt))
      .limit(limit);
    // Lines the server played on someone's own seat come from their house AI.
    const owners = new Map(
      (
        await this.ctx.db
          .select({ index: seat.index, mode: seat.mode, owner: user.name })
          .from(seat)
          .leftJoin(user, eq(seat.ownerUserId, user.id))
          .where(eq(seat.roomId, roomId))
      ).map((s) => [s.index, s]),
    );
    const botName = (index: number | null) => {
      const s = index === null ? undefined : owners.get(index);
      return s && s.mode !== 'fallback_bot' && s.owner ? `IA de ${s.owner}` : 'Bot';
    };
    return rows.toReversed().map(({ m, userName, agentName }) => ({
      id: m.id,
      author: m.agentId
        ? { kind: 'agent' as const, id: m.agentId, name: agentName ?? '?' }
        : m.userId
          ? { kind: 'user' as const, id: m.userId, name: userName ?? '?' }
          : { kind: 'bot' as const, id: '', name: botName(m.seatIndex) },
      seat: m.seatIndex,
      text: m.text,
      kind: m.kind === 'verso' ? ('verso' as const) : ('chat' as const),
      createdAt: m.createdAt.toISOString(),
    }));
  }

  /** Send a private signal to your partner. Only for team games (truco 2v2). */
  async signal(
    actor: Actor,
    matchId: string,
    raw: z.input<typeof signalInput>,
  ): Promise<SignalDTO> {
    if (actor.kind === 'system') throw forbidden('System cannot signal');
    const input = signalInput.parse(raw);
    const m = await this.matches.row(matchId);
    if (m.status !== 'playing') throw conflict('The match is over', 'match_over');
    if (m.seatCount < 4) throw badRequest('Signals are only available in team games', 'no_teams');
    const seats = await this.rooms.seats(m.roomId);
    const s = seats.find((x) => x.index === input.seat);
    if (s?.ownerUserId !== actor.userId) throw forbidden('That seat is not yours');
    if (actor.kind === 'agent' && s.agentId !== actor.agentId) {
      throw forbidden('This agent does not control that seat');
    }
    const row = {
      id: this.ctx.id(),
      matchId,
      team: input.seat % 2,
      seatIndex: input.seat,
      signal: input.signal,
      fromAgentId: actor.kind === 'agent' ? actor.agentId : null,
      createdAt: new Date(this.ctx.now()),
    };
    await this.ctx.db.insert(teamSignal).values(row);
    const dto = toSignal(row);
    await this.rooms.notify(m.roomId, 'signal', dto);
    return dto;
  }

  /** Signals visible to the team of `seat` (caller must own `seat`). */
  async signals(matchId: string, seatIndex: number, limit = 30): Promise<SignalDTO[]> {
    const rows = await this.ctx.db
      .select()
      .from(teamSignal)
      .where(and(eq(teamSignal.matchId, matchId), eq(teamSignal.team, seatIndex % 2)))
      .orderBy(desc(teamSignal.createdAt))
      .limit(limit);
    return rows.toReversed().map(toSignal);
  }
}

function toSignal(row: {
  id: string;
  team: number;
  seatIndex: number;
  signal: string;
  createdAt: Date;
}): SignalDTO {
  return {
    id: row.id,
    seat: row.seatIndex,
    team: row.team,
    signal: row.signal,
    createdAt: row.createdAt.toISOString(),
  };
}
