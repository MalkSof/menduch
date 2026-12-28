import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import { z, ZodError } from 'zod';
import type { Auth, AuthUser } from '../auth.js';
import { webOrigins, type Env } from '../env.js';
import { AppError, forbidden } from '../errors.js';
import { CHANNELS, type LiveStore, type Unsubscribe } from '../live/store.js';
import type { Services } from '../services/index.js';
import type { MatchSnapshot } from '../services/matches.js';
import type { SignalDTO } from '../services/table-talk.js';
import { ControlPairs } from './control.js';
import { RaceRooms } from './race.js';

interface SocketData {
  user: AuthUser | null;
  /** Room being watched and the seat whose view this socket receives (null = spectator). */
  watch: { roomId: string; seat: number | null } | null;
}

type Ack = (
  response: { ok: true; data?: unknown } | { ok: false; error: { code: string; message: string } },
) => void;

const watchInput = z.object({
  roomId: z.string(),
  seat: z.number().int().min(0).nullable().optional(),
  inviteCode: z.string().optional(),
});
const moveInput = z.object({
  matchId: z.string(),
  seat: z.number().int().min(0),
  move: z.union([z.string(), z.record(z.string(), z.unknown())]),
});
const chatInput = z.object({
  roomId: z.string(),
  text: z.string(),
  seat: z.number().int().optional(),
});
const signalInput = z.object({ matchId: z.string(), seat: z.number().int(), signal: z.string() });

function toHeaders(raw: Record<string, string | string[] | undefined>): Headers {
  const headers = new Headers();
  for (const [k, v] of Object.entries(raw)) {
    if (v === undefined) continue;
    headers.set(k, Array.isArray(v) ? v.join(', ') : v);
  }
  return headers;
}

function errorOf(err: unknown): { code: string; message: string } {
  if (err instanceof AppError) return { code: err.code, message: err.message };
  if (err instanceof ZodError) return { code: 'validation_error', message: 'Invalid payload' };
  console.error('[socket] unhandled error', err);
  return { code: 'internal', message: 'Internal server error' };
}

/** Wrap a handler so it always answers its ack, with errors mapped to codes. */
function handle<T>(fn: (payload: unknown) => Promise<T>) {
  return (payload: unknown, ack?: Ack) => {
    fn(payload).then(
      (data) => ack?.({ ok: true, data }),
      (err: unknown) => ack?.({ ok: false, error: errorOf(err) }),
    );
  };
}

export class RealtimeHub {
  readonly io: Server<
    Record<string, never>,
    Record<string, never>,
    Record<string, never>,
    SocketData
  >;
  private unsubscribers: Unsubscribe[] = [];
  private readonly race: RaceRooms;
  private readonly control: ControlPairs;

  constructor(
    httpServer: HttpServer,
    private readonly deps: { auth: Auth; services: Services; store: LiveStore; env: Env },
  ) {
    this.io = new Server(httpServer, {
      path: '/socket.io',
      cors: { origin: webOrigins(deps.env), credentials: true },
      // Websocket upgrades bypass Hono: check the CDN secret here too.
      allowRequest: (req, callback) => {
        const secret = deps.env.ORIGIN_SECRET;
        callback(null, !secret || req.headers['x-origin-secret'] === secret);
      },
    });
    this.io.use((socket, next) => {
      void (async () => {
        let error: Error | undefined;
        try {
          const session = await deps.auth.api.getSession({
            headers: toHeaders(socket.handshake.headers),
          });
          socket.data.user = session?.user ?? null;
          socket.data.watch = null;
        } catch (err) {
          error = err instanceof Error ? err : new Error('auth failed');
        }
        next(error);
      })();
    });
    this.io.on('connection', (socket) => {
      this.register(socket);
    });
    this.race = new RaceRooms(this.io);
    this.control = new ControlPairs(this.io);
  }

  async start(): Promise<void> {
    const { store } = this.deps;
    this.unsubscribers.push(
      await store.subscribe(CHANNELS.matchUpdates, (msg) => {
        void this.onMatchUpdate(msg as { matchId: string; roomId: string });
      }),
      await store.subscribe(CHANNELS.roomUpdates, (msg) => {
        void this.onRoomUpdate(msg as { roomId: string; kind: string; payload?: unknown });
      }),
    );
  }

  async close(): Promise<void> {
    await Promise.all(this.unsubscribers.map((u) => u()));
    this.unsubscribers = [];
    this.race.close();
    this.control.close();
    await this.io.close();
  }

  private register(
    socket: Socket<Record<string, never>, Record<string, never>, Record<string, never>, SocketData>,
  ) {
    const { services } = this.deps;
    const userId = () => socket.data.user?.id ?? null;
    const requireUser = () => {
      const id = userId();
      if (!id) throw new AppError(401, 'unauthorized', 'Sign in required');
      return id;
    };

    socket.on(
      'room:watch',
      handle(async (payload) => {
        const input = watchInput.parse(payload);
        const r = await services.rooms.row(input.roomId);
        const seats = await services.rooms.seats(input.roomId);
        if (!services.rooms.canSee(r, seats, userId()) && input.inviteCode !== r.inviteCode) {
          throw forbidden('Not allowed in this room');
        }
        const seat = input.seat ?? null;
        if (seat !== null) await services.rooms.ownedSeat(requireUser(), r.id, seat);

        if (socket.data.watch) await socket.leave(`room:${socket.data.watch.roomId}`);
        socket.data.watch = { roomId: r.id, seat };
        await socket.join(`room:${r.id}`);

        const room = await services.rooms
          .get(r.id, userId())
          .catch(() => services.rooms.getByInvite(r.inviteCode, userId()));
        return {
          room,
          match: r.currentMatchId ? await services.matches.snapshot(r.currentMatchId, seat) : null,
          chat: await services.talk.recentChat(r.id),
          signals:
            seat !== null && r.currentMatchId && r.seatCount >= 4
              ? await services.talk.signals(r.currentMatchId, seat)
              : [],
          coach: seat !== null ? await services.coach.current(r.id, seat) : null,
        };
      }),
    );

    socket.on(
      'room:unwatch',
      handle(async () => {
        if (socket.data.watch) await socket.leave(`room:${socket.data.watch.roomId}`);
        socket.data.watch = null;
      }),
    );

    socket.on(
      'match:move',
      handle(async (payload) => {
        const input = moveInput.parse(payload);
        return services.matches.submitMove(
          input.matchId,
          { kind: 'user', userId: requireUser() },
          input.seat,
          input.move,
        );
      }),
    );

    socket.on(
      'chat:send',
      handle(async (payload) => {
        const input = chatInput.parse(payload);
        return services.talk.say({ kind: 'user', userId: requireUser() }, input.roomId, {
          text: input.text,
          ...(input.seat === undefined ? {} : { seat: input.seat }),
        });
      }),
    );

    socket.on(
      'signal:send',
      handle(async (payload) => {
        const input = signalInput.parse(payload);
        return services.talk.signal({ kind: 'user', userId: requireUser() }, input.matchId, {
          seat: input.seat,
          signal: input.signal,
        });
      }),
    );
  }

  private async localSockets(roomId: string) {
    return this.io.local.in(`room:${roomId}`).fetchSockets();
  }

  private async onMatchUpdate(msg: { matchId: string; roomId: string }): Promise<void> {
    try {
      const sockets = await this.localSockets(msg.roomId);
      const cache = new Map<number | null, MatchSnapshot>();
      for (const s of sockets) {
        const seat = s.data.watch?.seat ?? null;
        let snap = cache.get(seat);
        if (!snap) {
          snap = await this.deps.services.matches.snapshot(msg.matchId, seat);
          cache.set(seat, snap);
        }
        s.emit('match:snapshot', snap);
      }
    } catch (err) {
      console.error('[socket] match update failed', err);
    }
  }

  private async onRoomUpdate(msg: {
    roomId: string;
    kind: string;
    payload?: unknown;
  }): Promise<void> {
    try {
      const sockets = await this.localSockets(msg.roomId);
      if (msg.kind === 'chat') {
        for (const s of sockets) s.emit('chat:message', msg.payload);
        return;
      }
      if (msg.kind === 'signal') {
        const signal = msg.payload as SignalDTO;
        for (const s of sockets) {
          const seat = s.data.watch?.seat;
          if (seat != null && seat % 2 === signal.team) s.emit('signal', signal);
        }
        return;
      }
      if (msg.kind === 'notice') {
        for (const s of sockets) s.emit('notice', msg.payload);
        return;
      }
      if (msg.kind === 'coach') {
        const { seat } = msg.payload as { seat: number };
        for (const s of sockets) {
          if (s.data.watch?.seat === seat) {
            s.emit('coach:update', await this.deps.services.coach.current(msg.roomId, seat));
          }
        }
        return;
      }
      for (const s of sockets) {
        s.emit(
          'room:update',
          await this.deps.services.rooms.get(msg.roomId, s.data.user?.id ?? null).catch(() => null),
        );
      }
    } catch (err) {
      console.error('[socket] room update failed', err);
    }
  }
}
