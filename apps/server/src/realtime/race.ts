import { randomInt } from 'node:crypto';
import type { Namespace, Server, Socket } from 'socket.io';
import { z } from 'zod';
import { RateLimiter } from '../mcp/rate-limit.js';
import { clientIp } from './client-ip.js';

/**
 * Online rooms for Vuelta Porteña (`/vuelta-portena/`), on the `/race` namespace.
 *
 * Nobody needs an account: a room is a short code shared as a link. Each client simulates its own
 * car and the server relays positions, starts the race on a shared clock and keeps the results.
 * Rooms live in this process only, so they are lost on restart; nothing is persisted.
 */

export const MAX_PLAYERS = 8;
const MAX_ROOMS = 400;
const MAX_SOCKETS_PER_IP = 40;
/** Time between the host pressing start and the green light, so everyone can load the circuit. */
export const START_DELAY_MS = 5200;
/** Once somebody finishes, the rest have this long before the race is closed. */
const FINISH_GRACE_MS = 75_000;
/**
 * A room whose last player lost the connection waits this long. Sending the invitation takes a
 * phone to another app, which cuts the page off, and the link has to work all the same.
 */
const EMPTY_GRACE_MS = 10 * 60_000;
/** No circuit can be lapped faster than this, whatever a client says. */
const MIN_LAP_MS = 45_000;
/** The short race (`laps: 0`) is a stretch of about 45 seconds, never a full lap. */
const MIN_SHORT_MS = 20_000;
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

export const CIRCUITS = [
  'centro',
  'palermo',
  'recoleta',
  'once',
  'santelmo',
  'belgrano',
  'nunez',
  'caballito',
  'flores',
  'devoto',
  'delparque',
  'paternal',
  'retiro',
  'barracas',
  'villacrespo',
] as const;
export const CARS = ['taxi', 'toro', 'fito', 'bondi'] as const;

export const nameSchema = z
  .string()
  .max(60)
  // Control and direction-override characters could disguise a name.
  .transform((s) =>
    s
      .replace(/[\p{C}<>]/gu, '')
      .trim()
      .slice(0, 14),
  )
  .transform((s) => s || 'Piloto');
const playerSchema = z.object({ name: nameSchema, car: z.enum(CARS) });
const optionsSchema = z.object({
  circuit: z.enum(CIRCUITS),
  time: z.enum(['tarde', 'ocaso', 'noche']),
  /** 0 is the short race: a stretch instead of whole laps. */
  laps: z.number().int().min(0).max(5),
  /** Pages loaded before picadas went online send neither of these. */
  mode: z.enum(['carrera', 'picada']).default('carrera'),
  traffic: z.enum(['tranqui', 'normal', 'pico']).default('normal'),
});
/** A secret each page makes up, to get its place back after losing the connection. */
const key = z.string().min(16).max(64).optional();
const createSchema = playerSchema.extend({ options: optionsSchema, key });
const joinSchema = playerSchema.extend({ code: z.string().max(12), key });
const coordinate = z.number().min(-6000).max(6000);
/** x, y, heading, velocity x, velocity y, steering, flags, progress in metres. */
const stateSchema = z.tuple([
  coordinate,
  coordinate,
  z.number().min(-1e4).max(1e4),
  z.number().min(-120).max(120),
  z.number().min(-120).max(120),
  z.number().min(-1).max(1),
  z.number().int().min(0).max(255),
  z.number().min(-1e5).max(1e5),
]);
/** A crash as the hitting client saw it: who, impulse x/y, and where on the victim's body. */
const hitSchema = z.object({
  to: z.string().max(40),
  j: z.tuple([z.number().min(-60).max(60), z.number().min(-60).max(60)]),
  at: z.tuple([z.number().min(-6).max(6), z.number().min(-6).max(6)]),
});
/**
 * A traffic car somebody hit. Every client moves the traffic by the shared clock, so only the
 * ones knocked off their course travel: which car, then how far from its course and how it moves.
 */
const trafficSchema = z.tuple([
  z.number().int().min(0).max(999),
  z.array(z.number().min(-500).max(500)).length(10),
]);
const finishSchema = z.object({ best: z.number().min(0).max(3600).nullable() });

export type RaceOptions = z.infer<typeof optionsSchema>;
type Player = z.infer<typeof playerSchema> & {
  id: string;
  /** Finish time in ms since the green light, or null while racing. */
  finish: number | null;
  best: number | null;
  /** Took part in the current race (people can join the lobby while others race). */
  racing: boolean;
};
interface Room {
  code: string;
  host: string;
  options: RaceOptions;
  phase: 'lobby' | 'racing';
  startAt: number;
  players: Map<string, Player>;
  timer: NodeJS.Timeout | null;
  /** The secret of whoever is in the room, by socket. Never sent to anybody. */
  keys: Map<string, string>;
  /** Of whoever made the room: hosting is theirs again when they come back. */
  hostKey: string | undefined;
  /** Runs while there is nobody in. */
  empty: NodeJS.Timeout | null;
}
export interface RoomView {
  code: string;
  host: string;
  options: RaceOptions;
  phase: Room['phase'];
  startAt: number;
  players: Player[];
}

interface RaceSocketData {
  code: string | null;
}
type Events = Record<string, never>;
type RaceSocket = Socket<Events, Events, Events, RaceSocketData>;
type Ack = (r: { ok: true; data?: unknown } | { ok: false; error: string }) => void;

class RaceError extends Error {}

const view = (r: Room): RoomView => ({
  code: r.code,
  host: r.host,
  options: r.options,
  phase: r.phase,
  startAt: r.startAt,
  players: [...r.players.values()],
});

export class RaceRooms {
  private readonly rooms = new Map<string, Room>();
  private readonly ns: Namespace<Events, Events, Events, RaceSocketData>;
  private readonly actions = new RateLimiter(90);
  private readonly states = new RateLimiter(60 * 30);
  private readonly crashes = new RateLimiter(300);
  private readonly creations = new RateLimiter(12);
  private readonly perIp = new Map<string, number>();

  constructor(
    io: Pick<Server, 'of'>,
    private readonly now: () => number = () => Date.now(),
  ) {
    this.ns = io.of('/race');
    this.ns.on('connection', (socket) => {
      this.register(socket);
    });
  }

  close(): void {
    for (const r of this.rooms.values()) this.stopTimers(r);
    this.rooms.clear();
  }

  private register(socket: RaceSocket): void {
    socket.data.code = null;
    const ip = clientIp(socket);
    const open = (this.perIp.get(ip) ?? 0) + 1;
    this.perIp.set(ip, open);
    socket.on('disconnect', () => {
      const left = (this.perIp.get(ip) ?? 1) - 1;
      if (left > 0) this.perIp.set(ip, left);
      else this.perIp.delete(ip);
      this.leave(socket, true);
    });
    if (open > MAX_SOCKETS_PER_IP) {
      socket.disconnect(true);
      return;
    }

    /** Request/answer events: rate limited, validated, errors go back as a message. */
    const on = (event: string, fn: (payload: unknown) => unknown) => {
      socket.on(
        event as never,
        ((payload: unknown, ack?: unknown) => {
          const answer: Ack = typeof ack === 'function' ? (ack as Ack) : () => undefined;
          if (!this.actions.take(socket.id)) {
            answer({ ok: false, error: 'Vas muy rápido, esperá un segundo.' });
            return;
          }
          try {
            answer({ ok: true, data: fn(payload) });
          } catch (err) {
            if (!(err instanceof RaceError || err instanceof z.ZodError))
              console.error('[race]', err);
            answer({
              ok: false,
              error: err instanceof RaceError ? err.message : 'No se pudo completar.',
            });
          }
        }) as never,
      );
    };

    on('time', () => this.now());
    on('create', (payload) => {
      const { options, key: secret, ...player } = createSchema.parse(payload);
      if (this.rooms.size >= MAX_ROOMS) this.dropEmpty();
      if (!this.creations.take(ip) || this.rooms.size >= MAX_ROOMS) {
        throw new RaceError('Hay demasiadas salas abiertas. Probá en un rato.');
      }
      this.leave(socket);
      const room: Room = {
        code: this.freeCode(),
        host: socket.id,
        options,
        phase: 'lobby',
        startAt: 0,
        players: new Map(),
        timer: null,
        keys: new Map(),
        hostKey: secret,
        empty: null,
      };
      this.rooms.set(room.code, room);
      return this.enter(socket, room, player, secret);
    });
    on('join', (payload) => {
      const { code, key: secret, ...player } = joinSchema.parse(payload);
      const room = this.rooms.get(code.trim().toUpperCase());
      if (!room) throw new RaceError('Esa sala no existe o ya se cerró.');
      this.replace(room, socket, secret);
      if (!room.players.has(socket.id) && room.players.size >= MAX_PLAYERS) {
        throw new RaceError('La sala está llena.');
      }
      if (socket.data.code !== room.code) this.leave(socket);
      return this.enter(socket, room, player, secret);
    });
    on('leave', () => {
      this.leave(socket);
    });
    on('player', (payload) => {
      const room = this.roomOf(socket);
      const me = room.players.get(socket.id);
      if (me) Object.assign(me, playerSchema.parse(payload));
      this.publish(room);
    });
    on('options', (payload) => {
      const room = this.hosted(socket);
      if (room.phase !== 'lobby') throw new RaceError('Esperá a que termine la carrera.');
      room.options = optionsSchema.parse(payload);
      this.publish(room);
    });
    on('start', () => {
      const room = this.hosted(socket);
      if (room.phase !== 'lobby') throw new RaceError('La carrera ya empezó.');
      room.phase = 'racing';
      room.startAt = this.now() + START_DELAY_MS;
      for (const p of room.players.values()) {
        Object.assign(p, { finish: null, best: null, racing: true });
      }
      this.publish(room);
      this.ns.to(room.code).emit('start' as never, view(room));
    });
    on('finish', (payload) => {
      const { best } = finishSchema.parse(payload);
      const room = this.roomOf(socket);
      const me = room.players.get(socket.id);
      const time = this.now() - room.startAt;
      if (!me?.racing || me.finish !== null || room.phase !== 'racing') return;
      if (time < (room.options.laps * MIN_LAP_MS || MIN_SHORT_MS))
        throw new RaceError('Ese tiempo no puede ser.');
      me.finish = time;
      me.best = best;
      room.timer ??= setTimeout(() => {
        this.endRace(room);
      }, FINISH_GRACE_MS);
      this.publish(room);
      this.endIfDone(room);
    });
    on('hit', (payload) => {
      const { to, j, at } = hitSchema.parse(payload);
      const room = this.roomOf(socket);
      if (room.phase === 'racing' && room.players.has(to)) {
        this.ns.to(to).emit('hit' as never, { from: socket.id, j, at });
      }
    });

    socket.on(
      'traffic' as never,
      ((payload: unknown) => {
        const { code } = socket.data;
        if (!code || !this.crashes.take(socket.id)) return;
        const crash = trafficSchema.safeParse(payload);
        if (crash.success)
          socket.to(code).emit('traffic' as never, ...(crash.data as unknown as never[]));
      }) as never,
    );

    // Positions: many per second, no answer, dropped instead of queued.
    socket.on(
      's' as never,
      ((payload: unknown) => {
        const { code } = socket.data;
        if (!code || !this.states.take(socket.id)) return;
        const state = stateSchema.safeParse(payload);
        if (!state.success) return;
        socket.volatile.to(code).emit('s' as never, socket.id, this.now(), state.data);
      }) as never,
    );
  }

  /** The same page on a new connection takes the place of its old one, if that is still there. */
  private replace(room: Room, socket: RaceSocket, secret: string | undefined): void {
    if (!secret) return;
    for (const [id, theirs] of room.keys) {
      if (theirs !== secret || id === socket.id) continue;
      room.keys.delete(id);
      room.players.delete(id);
      this.ns.in(id).socketsLeave(room.code);
      if (room.host === id) room.host = socket.id;
    }
  }

  private enter(
    socket: RaceSocket,
    room: Room,
    player: z.infer<typeof playerSchema>,
    secret: string | undefined,
  ) {
    if (room.empty) clearTimeout(room.empty);
    room.empty = null;
    if (secret) room.keys.set(socket.id, secret);
    const owner = secret !== undefined && secret === room.hostKey;
    if (owner || room.players.size === 0) room.host = socket.id;
    const old = room.players.get(socket.id);
    room.players.set(socket.id, {
      finish: null,
      best: null,
      racing: false,
      ...old,
      ...player,
      id: socket.id,
    });
    socket.data.code = room.code;
    void socket.join(room.code);
    this.publish(room);
    return { me: socket.id, now: this.now(), room: view(room) };
  }

  /** `lost`: the connection went away, which is not the same as wanting to leave. */
  private leave(socket: RaceSocket, lost = false): void {
    const { code } = socket.data;
    socket.data.code = null;
    const room = code ? this.rooms.get(code) : undefined;
    if (!room?.players.delete(socket.id)) return;
    room.keys.delete(socket.id);
    void socket.leave(room.code);
    const [next] = room.players.keys();
    if (next === undefined) {
      this.stopTimers(room);
      if (!lost) {
        this.rooms.delete(room.code);
        return;
      }
      room.phase = 'lobby';
      room.empty = setTimeout(() => this.rooms.delete(room.code), EMPTY_GRACE_MS);
      room.empty.unref();
      return;
    }
    if (room.host === socket.id) room.host = next;
    this.publish(room);
    this.endIfDone(room);
  }

  private stopTimers(room: Room): void {
    if (room.timer) clearTimeout(room.timer);
    if (room.empty) clearTimeout(room.empty);
    room.timer = room.empty = null;
  }
  /** With no place for more, the oldest room with nobody in it goes. */
  private dropEmpty(): void {
    for (const room of this.rooms.values()) {
      if (!room.empty) continue;
      this.stopTimers(room);
      this.rooms.delete(room.code);
      return;
    }
  }

  private endIfDone(room: Room): void {
    if (room.phase !== 'racing') return;
    if ([...room.players.values()].every((p) => !p.racing || p.finish !== null)) this.endRace(room);
  }

  private endRace(room: Room): void {
    if (room.timer) clearTimeout(room.timer);
    room.timer = null;
    if (room.phase !== 'racing' || this.rooms.get(room.code) !== room) return;
    room.phase = 'lobby';
    this.publish(room);
    this.ns.to(room.code).emit('end' as never, view(room));
  }

  private publish(room: Room): void {
    this.ns.to(room.code).emit('room' as never, view(room));
  }

  private roomOf(socket: RaceSocket): Room {
    const room = socket.data.code ? this.rooms.get(socket.data.code) : undefined;
    if (!room) throw new RaceError('No estás en ninguna sala.');
    return room;
  }

  private hosted(socket: RaceSocket): Room {
    const room = this.roomOf(socket);
    if (room.host !== socket.id) throw new RaceError('Eso lo decide quien armó la sala.');
    return room;
  }

  private freeCode(): string {
    for (;;) {
      const code = Array.from(
        { length: 5 },
        () => CODE_LETTERS[randomInt(CODE_LETTERS.length)],
      ).join('');
      if (!this.rooms.has(code)) return code;
    }
  }
}
