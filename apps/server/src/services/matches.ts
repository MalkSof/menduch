import { and, asc, eq, sql } from 'drizzle-orm';
import {
  IllegalMoveError,
  InvalidMoveFormatError,
  PERSONALITIES,
  replay,
  truco,
  type AnyGameEngine,
  type Personality,
  type GameOutcome,
} from '@menduch/engines';
import type { Actor, Ctx } from '../context.js';
import {
  agent,
  agentStat,
  chatMessage,
  match,
  matchEvent,
  rating,
  room,
  seat,
  user,
} from '../db/schema/index.js';
import { AppError, badRequest, conflict, forbidden, notFound } from '../errors.js';
import { CHANNELS, type LiveMatch } from '../live/store.js';
import { computeEloUpdates } from './elo.js';

export interface LineupSeat {
  index: number;
  userId: string | null;
  agentId: string | null;
  clientKey: string | null;
}

export interface MatchSnapshot {
  matchId: string;
  roomId: string;
  gameId: string;
  status: 'playing' | 'finished' | 'aborted';
  seq: number;
  /** Seat this snapshot was built for (`null` = spectator). */
  seat: number | null;
  view: unknown;
  /** Seats expected to act now. */
  awaiting: number[];
  /** Encoded legal moves for `seat` (empty for spectators or when not your turn). */
  legalMoves: string[];
  segment: number;
  outcome: GameOutcome | null;
  /** Last applied move (public information) and what the seat said with it. */
  lastMove: { seat: number; move: string; line?: string | null } | null;
}

export interface MoveResult {
  seq: number;
  over: boolean;
}

type MatchRow = typeof match.$inferSelect;

/** Postgres unique_violation, possibly wrapped by Drizzle. */
function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err; e instanceof Error || (typeof e === 'object' && e !== null);) {
    if ((e as { code?: unknown }).code === '23505') return true;
    e = (e as { cause?: unknown }).cause;
    if (e === undefined) break;
  }
  return false;
}

export class MatchService {
  constructor(private readonly ctx: Ctx) {}

  private engine(gameId: string): AnyGameEngine {
    return this.ctx.registry.get(gameId);
  }

  /** Start a match for a room whose seats are all taken. Called by the room owner. */
  async start(userId: string, roomId: string): Promise<MatchSnapshot> {
    return this.ctx.lock.run(`room:${roomId}`, async () => {
      const [r] = await this.ctx.db.select().from(room).where(eq(room.id, roomId));
      if (!r) throw notFound('Room');
      if (r.ownerId !== userId) throw forbidden('Only the room owner can start the match');
      if (r.status !== 'lobby') throw conflict('The match already started', 'room_not_in_lobby');
      const seats = await this.ctx.db
        .select({ seat, agent })
        .from(seat)
        .leftJoin(agent, eq(seat.agentId, agent.id))
        .where(eq(seat.roomId, roomId))
        .orderBy(asc(seat.index));
      if (seats.some((s) => s.seat.ownerUserId === null)) {
        throw conflict('All seats must be taken to start', 'seats_not_full');
      }

      const engine = this.engine(r.gameId);
      const now = this.ctx.now();
      const matchId = this.ctx.id();
      const seed = this.ctx.id();
      const state: unknown = engine.setup(r.config, r.seatCount, seed, { now });
      const lineup: LineupSeat[] = seats.map(({ seat: s, agent: a }) => ({
        index: s.index,
        userId: s.ownerUserId,
        agentId: s.agentId,
        clientKey: a ? (a.model ?? a.clientName ?? null) : null,
      }));

      await this.ctx.db.transaction(async (tx) => {
        await tx.insert(match).values({
          id: matchId,
          roomId,
          gameId: r.gameId,
          config: r.config,
          seatCount: r.seatCount,
          seed,
          lineup,
          startedAt: new Date(now),
        });
        await tx
          .update(room)
          .set({ status: 'playing', currentMatchId: matchId })
          .where(eq(room.id, roomId));
      });

      const live: LiveMatch = {
        matchId,
        gameId: r.gameId,
        seatCount: r.seatCount,
        state,
        seq: 0,
        version: 1,
      };
      await this.ctx.store.compareAndSet(live, 0);
      await this.ctx.store.publish(CHANNELS.roomUpdates, { roomId, kind: 'status' });
      await this.ctx.store.publish(CHANNELS.matchUpdates, { matchId, roomId, seq: 0 });
      return this.snapshotFrom(await this.row(matchId), live, null);
    });
  }

  /** Apply a move on behalf of `actor`. The engine is the only authority. */
  async submitMove(
    matchId: string,
    actor: Actor,
    seatIndex: number,
    rawMove: unknown,
    opts: { line?: string } = {},
  ): Promise<MoveResult> {
    return this.ctx.lock.run(`match:${matchId}`, async () => {
      const m = await this.row(matchId);
      if (m.status !== 'playing') throw conflict('The match is over', 'match_over');
      const seatRow = await this.authorize(m, actor, seatIndex);

      const engine = this.engine(m.gameId);
      const live = await this.live(m);
      const move = this.parseMove(engine, rawMove);
      const now = this.ctx.now();

      let next: unknown;
      try {
        next = engine.apply(live.state, seatIndex, move, { now });
      } catch (err) {
        if (err instanceof IllegalMoveError) throw new AppError(422, err.code, err.message);
        throw err;
      }

      const seq = live.seq + 1;
      const encoded = engine.encodeMove(move);
      const line = this.spokenLine(m.gameId, encoded, seatRow.personality, opts.line);
      const updated: LiveMatch = {
        ...live,
        state: next,
        seq,
        version: live.version + 1,
        lastMove: { seat: seatIndex, move: encoded, line },
      };
      try {
        // The event row and the live state move together: if the CAS loses a race
        // with another instance, the transaction rolls the event back.
        await this.ctx.db.transaction(async (tx) => {
          await tx.insert(matchEvent).values({
            matchId,
            seq,
            seat: seatIndex,
            move,
            at: now,
            actor:
              actor.kind === 'system' ? 'fallback_bot' : actor.kind === 'agent' ? 'agent' : 'human',
            agentId: actor.kind === 'agent' ? actor.agentId : null,
          });
          if (!(await this.ctx.store.compareAndSet(updated, live.version))) {
            throw conflict('Concurrent update, retry', 'concurrent_update');
          }
        });
      } catch (err) {
        if (isUniqueViolation(err)) throw conflict('Concurrent update, retry', 'concurrent_update');
        throw err;
      }

      if (line) await this.speak(m, seatRow, actor, line, now);
      const outcome = engine.isOver(next);
      if (outcome.over) await this.finish(m, outcome);
      await this.ctx.store.publish(CHANNELS.matchUpdates, { matchId, roomId: m.roomId, seq });
      return { seq, over: outcome.over };
    });
  }

  /** Snapshot for one seat (validated by the caller) or for spectators. */
  async snapshot(matchId: string, seatIndex: number | null): Promise<MatchSnapshot> {
    const m = await this.row(matchId);
    return this.snapshotFrom(m, await this.live(m), seatIndex);
  }

  /** Full move log; only once the match is over (it would reveal hidden cards). */
  async replayLog(matchId: string) {
    const m = await this.row(matchId);
    if (m.status === 'playing') {
      throw forbidden('Replays are available when the match is over', 'match_in_progress');
    }
    const events = await this.events(matchId);
    return {
      matchId,
      gameId: m.gameId,
      config: m.config,
      seatCount: m.seatCount,
      seed: m.seed,
      lineup: m.lineup,
      outcome: m.outcome,
      events: events.map((e) => ({
        seq: e.seq,
        seat: e.seat,
        move: this.engine(m.gameId).encodeMove(e.move),
        at: e.at,
        actor: e.actor,
      })),
    };
  }

  async row(matchId: string): Promise<MatchRow> {
    const [m] = await this.ctx.db.select().from(match).where(eq(match.id, matchId));
    if (!m) throw notFound('Match');
    return m;
  }

  /** Current live state; rebuilt from the durable event log if the live store lost it. */
  async live(m: MatchRow): Promise<LiveMatch> {
    const cached = await this.ctx.store.get(m.id);
    if (cached) return cached;
    const events = await this.events(m.id);
    const state: unknown = replay(
      this.engine(m.gameId),
      m.config,
      m.seatCount,
      m.seed,
      events.map((e) => ({ seat: e.seat, move: e.move, now: e.at })),
      { now: m.startedAt.getTime() },
    );
    const rebuilt: LiveMatch = {
      matchId: m.id,
      gameId: m.gameId,
      seatCount: m.seatCount,
      state,
      seq: events.length,
      version: 1,
      lastMove: (() => {
        const last = events.at(-1);
        return last ? { seat: last.seat, move: this.engine(m.gameId).encodeMove(last.move) } : null;
      })(),
    };
    // Best effort: if another instance rebuilt it first, use theirs.
    if (!(await this.ctx.store.compareAndSet(rebuilt, 0))) {
      return (await this.ctx.store.get(m.id)) ?? rebuilt;
    }
    return rebuilt;
  }

  // ---------- internals ----------

  private async events(matchId: string) {
    return this.ctx.db
      .select()
      .from(matchEvent)
      .where(eq(matchEvent.matchId, matchId))
      .orderBy(asc(matchEvent.seq));
  }

  private parseMove(engine: AnyGameEngine, raw: unknown): unknown {
    try {
      if (typeof raw === 'string') return engine.decodeMove(raw);
    } catch (err) {
      if (err instanceof InvalidMoveFormatError) throw badRequest(err.message, 'invalid_move');
      throw err;
    }
    const parsed = engine.moveSchema.safeParse(raw);
    if (!parsed.success) throw badRequest('Invalid move payload', 'invalid_move');
    return parsed.data;
  }

  /** "La voz de la mesa": the agent's own line, or a verse in the seat's personality. */
  private spokenLine(
    gameId: string,
    encoded: string,
    personality: string,
    agentLine: string | undefined,
  ): string | null {
    if (gameId !== 'truco' || encoded.startsWith('play_card:')) return null;
    const own = agentLine?.replaceAll(/\s+/g, ' ').trim().slice(0, 160);
    if (own) return own;
    const p = (PERSONALITIES as readonly string[]).includes(personality)
      ? (personality as Personality)
      : 'clasico';
    return truco.tableLine(encoded, p, Math.random);
  }

  private async speak(
    m: MatchRow,
    s: typeof seat.$inferSelect,
    actor: Actor,
    line: string,
    now: number,
  ): Promise<void> {
    const isBot = actor.kind === 'system' || s.mode === 'fallback_bot';
    const userId = !isBot && actor.kind === 'user' ? actor.userId : null;
    const agentId = !isBot && actor.kind === 'agent' ? actor.agentId : null;
    const row = {
      id: this.ctx.id(),
      roomId: m.roomId,
      matchId: m.id,
      userId,
      agentId,
      seatIndex: s.index,
      text: line,
      kind: 'verso',
      createdAt: new Date(now),
    };
    await this.ctx.db.insert(chatMessage).values(row);
    let name = 'Bot';
    if (agentId) {
      name =
        (await this.ctx.db.select({ name: agent.name }).from(agent).where(eq(agent.id, agentId)))[0]
          ?.name ?? '?';
    } else if (userId) {
      name =
        (await this.ctx.db.select({ name: user.name }).from(user).where(eq(user.id, userId)))[0]
          ?.name ?? '?';
    } else if (s.mode !== 'fallback_bot' && s.ownerUserId) {
      const owner = (
        await this.ctx.db.select({ name: user.name }).from(user).where(eq(user.id, s.ownerUserId))
      )[0]?.name;
      if (owner) name = `IA de ${owner}`;
    }
    await this.ctx.store.publish(CHANNELS.roomUpdates, {
      roomId: m.roomId,
      kind: 'chat',
      payload: {
        id: row.id,
        author: {
          kind: agentId ? 'agent' : userId ? 'user' : 'bot',
          id: agentId ?? userId ?? '',
          name,
        },
        seat: s.index,
        text: line,
        kind: 'verso',
        createdAt: row.createdAt.toISOString(),
      },
    });
  }

  private async authorize(
    m: MatchRow,
    actor: Actor,
    seatIndex: number,
  ): Promise<typeof seat.$inferSelect> {
    const [s] = await this.ctx.db
      .select()
      .from(seat)
      .where(and(eq(seat.roomId, m.roomId), eq(seat.index, seatIndex)));
    if (!s) throw notFound('Seat');
    if (actor.kind === 'system') return s;
    if (s.ownerUserId !== actor.userId) throw forbidden('That seat is not yours', 'not_your_seat');
    if (actor.kind === 'user' && s.mode !== 'human') {
      throw forbidden('Your agent controls this seat; take control first', 'seat_in_agent_mode');
    }
    if (actor.kind === 'agent' && (s.mode !== 'agent' || s.agentId !== actor.agentId)) {
      throw forbidden('This agent does not control that seat', 'seat_not_agent_controlled');
    }
    return s;
  }

  private snapshotFrom(m: MatchRow, live: LiveMatch, seatIndex: number | null): MatchSnapshot {
    const engine = this.engine(m.gameId);
    const outcome = engine.isOver(live.state);
    return {
      matchId: m.id,
      roomId: m.roomId,
      gameId: m.gameId,
      status: outcome.over ? 'finished' : m.status,
      seq: live.seq,
      seat: seatIndex,
      view: engine.view(live.state, seatIndex),
      awaiting: engine.currentSeats(live.state),
      legalMoves:
        seatIndex === null
          ? []
          : engine.legalMoves(live.state, seatIndex).map((mv) => engine.encodeMove(mv)),
      segment: engine.segment?.(live.state) ?? 1,
      outcome: outcome.over ? outcome : null,
      lastMove: live.lastMove ?? null,
    };
  }

  private async finish(m: MatchRow, outcome: GameOutcome): Promise<void> {
    const lineup = m.lineup as LineupSeat[];
    await this.ctx.db.transaction(async (tx) => {
      await tx
        .update(match)
        .set({ status: 'finished', outcome, endedAt: new Date(this.ctx.now()) })
        .where(eq(match.id, m.id));
      await tx.update(room).set({ status: 'finished' }).where(eq(room.id, m.roomId));

      // Two-sided games: side = seat % 2 (truco teams, chess colors).
      const winners = new Set(outcome.winners ?? []);
      const resultOf = (index: number): 'win' | 'loss' | 'draw' =>
        winners.size === 0 ? 'draw' : winners.has(index) ? 'win' : 'loss';

      // User ratings (skipped when the same user plays both sides).
      const sides = [0, 1].map((side) =>
        lineup.filter((l) => l.index % 2 === side && l.userId !== null),
      );
      const usersA = new Set(sides[0]?.map((l) => l.userId));
      const selfPlay = (sides[1] ?? []).some((l) => usersA.has(l.userId));
      if (!selfPlay) {
        const ids = [...new Set(lineup.flatMap((l) => (l.userId ? [l.userId] : [])))];
        const current = new Map<string, number>();
        for (const id of ids) {
          const [row] = await tx
            .select()
            .from(rating)
            .where(and(eq(rating.userId, id), eq(rating.gameId, m.gameId)));
          current.set(id, row?.rating ?? 1200);
        }
        const updates = computeEloUpdates(
          lineup.flatMap((l) =>
            l.userId ? [{ userId: l.userId, side: l.index % 2, result: resultOf(l.index) }] : [],
          ),
          current,
        );
        for (const u of updates) {
          await tx
            .insert(rating)
            .values({
              userId: u.userId,
              gameId: m.gameId,
              rating: u.rating,
              games: 1,
              wins: u.result === 'win' ? 1 : 0,
              losses: u.result === 'loss' ? 1 : 0,
              draws: u.result === 'draw' ? 1 : 0,
            })
            .onConflictDoUpdate({
              target: [rating.userId, rating.gameId],
              set: {
                rating: u.rating,
                games: sql`${rating.games} + 1`,
                wins: sql`${rating.wins} + ${u.result === 'win' ? 1 : 0}`,
                losses: sql`${rating.losses} + ${u.result === 'loss' ? 1 : 0}`,
                draws: sql`${rating.draws} + ${u.result === 'draw' ? 1 : 0}`,
              },
            });
        }
      }

      // Agent client/model stats.
      for (const l of lineup) {
        if (!l.clientKey) continue;
        const r = resultOf(l.index);
        await tx
          .insert(agentStat)
          .values({
            clientKey: l.clientKey,
            gameId: m.gameId,
            games: 1,
            wins: r === 'win' ? 1 : 0,
            losses: r === 'loss' ? 1 : 0,
            draws: r === 'draw' ? 1 : 0,
          })
          .onConflictDoUpdate({
            target: [agentStat.clientKey, agentStat.gameId],
            set: {
              games: sql`${agentStat.games} + 1`,
              wins: sql`${agentStat.wins} + ${r === 'win' ? 1 : 0}`,
              losses: sql`${agentStat.losses} + ${r === 'loss' ? 1 : 0}`,
              draws: sql`${agentStat.draws} + ${r === 'draw' ? 1 : 0}`,
            },
          });
      }
    });
    await this.ctx.store.publish(CHANNELS.roomUpdates, { roomId: m.roomId, kind: 'status' });
  }
}
