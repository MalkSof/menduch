import { randomInt } from 'node:crypto';
import type { Namespace, Server, Socket } from 'socket.io';
import { z } from 'zod';
import { RateLimiter } from '../mcp/rate-limit.js';
import { clientIp } from './client-ip.js';
import { ONLINE_GAMES, Strangers } from './strangers.js';

/**
 * A phone as a controller, on the `/control` namespace: the steering wheel of Vuelta Porteña and
 * the paddle of the ping pong game. Also two friends' computers, when they play each other.
 *
 * The computer opens a pair and shows its code as a QR; the phone that scans it joins. Both then
 * try a direct WebRTC channel, using this server only to find each other (`signal`). When the
 * direct channel fails, `m` messages are relayed here. One phone per computer, nothing is stored.
 *
 * Several people in front of one screen (`/juntos/`) are a party: one code for everybody, and a
 * pair of its own for each seat. A phone sits down with the party's code and gets a seat, which
 * stays theirs while the screen goes from one game to another.
 */

const MAX_PAIRS = 1000;
const MAX_SOCKETS_PER_IP = 40;
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_LENGTH = 6;
/** Session descriptions run to a few kB; anything larger is not one. */
const MAX_SIGNAL = 12_000;

/** `key`: a secret each side makes up, to get its place back after losing the connection. */
const key = z.string().min(16).max(64).optional();
const openSchema = z
  .object({
    code: z
      .string()
      .regex(new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`))
      .optional(),
    key,
  })
  .nullish();
const SEATS = 4;
/** The screen of a party changes pages, and a computer may sleep for a while. */
const PARTY_GRACE_MS = 20 * 60_000;
/** A seat whose phone has been away this long can be given to somebody else. */
const SEAT_GRACE_MS = 20_000;
const codeSchema = z.string().regex(new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`));
const secret = z.string().min(16).max(64);
/** `code` and `seats` are the ones this screen had, in case the server has forgotten them. */
const partySchema = z.object({
  key: secret,
  code: codeSchema.optional(),
  seats: z.array(codeSchema).length(SEATS).optional(),
});
/** Two strangers who were matched have this long to get to their table. */
const TABLE_MS = 60_000;
const seekSchema = z.object({ key: secret, game: z.enum(ONLINE_GAMES) });
const sitSchema = z.object({ code: z.string().max(12), key: secret });
const joinSchema = z.object({ code: z.string().max(12), key });
const signalSchema = z.string().max(MAX_SIGNAL);
/**
 * Steering, buttons, game state or a body packed by the camera games: a few numbers, forwarded as
 * they came.
 */
/** Messages that can wait for a slow connection before new ones are dropped. */
const MAX_WAITING = 16;
const messageSchema = z
  .array(z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER))
  .min(1)
  .max(10);

interface Seat {
  code: string;
  /** Of the phone it belongs to, even while that phone is away. */
  key: string | null;
  /** When that phone left, or was told to come. */
  away: number;
}
interface Party {
  code: string;
  key: string;
  host: string | null;
  seats: Seat[];
  timer: NodeJS.Timeout | null;
}
interface Pair {
  code: string;
  /** Null only in a party, while its screen changes pages. */
  host: string | null;
  phone: string | null;
  hostKey?: string | undefined;
  phoneKey?: string | undefined;
  /**
   * They do not know each other: everything goes through here, because a direct channel would
   * show each of them the network address of the other.
   */
  strangers?: boolean;
}
interface ControlSocketData {
  code: string | null;
  party: string | null;
}
type Events = Record<string, never>;
type ControlSocket = Socket<Events, Events, Events, ControlSocketData>;
type Ack = (r: { ok: true; data?: unknown } | { ok: false; error: string }) => void;

class ControlError extends Error {}

export class ControlPairs {
  private readonly pairs = new Map<string, Pair>();
  private readonly strangers = new Strangers({
    tell: (id, event, data) => {
      this.ns.to(id).emit(event as never, data as never);
    },
    table: (hostKey) => {
      const code = this.freeCode();
      const pair: Pair = { code, host: null, phone: null, hostKey, strangers: true };
      this.pairs.set(code, pair);
      setTimeout(() => {
        if (pair.host === null && this.pairs.get(code) === pair) this.pairs.delete(code);
      }, TABLE_MS).unref();
      return code;
    },
  });
  private readonly parties = new Map<string, Party>();
  /** The party of a seat, by the seat's code. */
  private readonly seated = new Map<string, Party>();
  private readonly ns: Namespace<Events, Events, Events, ControlSocketData>;
  /**
   * Wrong codes count too, so nobody can go looking for somebody else's car. Phones on the same
   * mobile network can share an address, and a page keeps trying while its friend is away.
   */
  private readonly joins = new RateLimiter(60);
  private readonly actions = new RateLimiter(240);
  private readonly messages = new RateLimiter(60 * 50);
  private readonly perIp = new Map<string, number>();

  constructor(
    io: Pick<Server, 'of'>,
    private readonly now: () => number = () => Date.now(),
  ) {
    this.ns = io.of('/control');
    this.ns.on('connection', (socket) => {
      this.register(socket);
    });
  }

  close(): void {
    for (const p of this.parties.values()) if (p.timer) clearTimeout(p.timer);
    this.parties.clear();
    this.strangers.close();
    this.seated.clear();
    this.pairs.clear();
  }

  private register(socket: ControlSocket): void {
    socket.data.code = socket.data.party = null;
    const ip = clientIp(socket);
    const open = (this.perIp.get(ip) ?? 0) + 1;
    this.perIp.set(ip, open);
    socket.on('disconnect', () => {
      const left = (this.perIp.get(ip) ?? 1) - 1;
      if (left > 0) this.perIp.set(ip, left);
      else this.perIp.delete(ip);
      this.leave(socket);
      this.leaveParty(socket);
      this.strangers.leave(socket.id);
    });
    if (open > MAX_SOCKETS_PER_IP) {
      socket.disconnect(true);
      return;
    }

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
            if (!(err instanceof ControlError || err instanceof z.ZodError))
              console.error('[control]', err);
            answer({
              ok: false,
              error: err instanceof ControlError ? err.message : 'No se pudo completar.',
            });
          }
        }) as never,
      );
    };

    on('open', (payload) => {
      const asked = openSchema.parse(payload);
      const mine = asked?.code ? this.pairs.get(asked.code) : undefined;
      const known = !!mine?.hostKey && mine.hostKey === asked?.key;
      if (!known && (!this.joins.take(ip) || this.pairs.size >= MAX_PAIRS)) {
        throw new ControlError('Hay demasiados celus conectados. Probá en un rato.');
      }
      if (mine && known) {
        // The same computer, back before its old connection was given up for lost.
        if (socket.data.code !== mine.code) this.leave(socket);
        mine.host = socket.id;
        socket.data.code = mine.code;
        if (mine.phone) {
          this.ns.to(socket.id).emit('peer' as never, true);
          // The phones of a party wait for the screen without having to knock again.
          if (this.seated.has(mine.code)) this.ns.to(mine.phone).emit('peer' as never, true);
        }
        return { code: mine.code };
      }
      this.leave(socket);
      // An invitation already sent keeps working: its code can be asked for again.
      const code = asked?.code && !mine ? asked.code : this.freeCode();
      const pair: Pair = { code, host: socket.id, phone: null, hostKey: asked?.key };
      this.pairs.set(pair.code, pair);
      socket.data.code = pair.code;
      return { code: pair.code };
    });
    on('join', (payload) => {
      if (!this.joins.take(ip)) throw new ControlError('Probá de nuevo en un minuto.');
      const asked = joinSchema.parse(payload);
      const code = asked.code.trim().toUpperCase();
      const pair = this.pairs.get(code);
      if (!pair || pair.host === socket.id) {
        throw new ControlError('Ese código ya no sirve. Escaneá el que se ve ahora en la compu.');
      }
      const same = !!pair.phoneKey && pair.phoneKey === asked.key;
      if (pair.phone && pair.phone !== socket.id && !same) {
        throw new ControlError('Esa compu ya tiene otro celu conectado.');
      }
      if (socket.data.code !== code) this.leave(socket);
      pair.phone = socket.id;
      pair.phoneKey = asked.key;
      socket.data.code = code;
      if (pair.host) this.ns.to(pair.host).emit('peer' as never, true);
      return { code };
    });
    on('party', (payload) => {
      const asked = partySchema.parse(payload);
      const mine = asked.code ? this.parties.get(asked.code) : undefined;
      const known = mine?.key === asked.key;
      if (!known && (!this.joins.take(ip) || this.pairs.size + SEATS > MAX_PAIRS)) {
        throw new ControlError('Hay demasiados celus conectados. Probá en un rato.');
      }
      const party = mine && known ? mine : this.createParty(asked, !mine);
      if (socket.data.party !== party.code) this.leaveParty(socket);
      if (party.timer) clearTimeout(party.timer);
      party.timer = null;
      party.host = socket.id;
      socket.data.party = party.code;
      return { code: party.code, seats: party.seats.map((s) => s.code) };
    });
    /** `here`: the screen is there too; otherwise it will be along in a moment. */
    on('sit', (payload) => {
      const asked = sitSchema.parse(payload);
      const party = this.parties.get(asked.code.trim().toUpperCase());
      const own = party?.seats.find((s) => s.key === asked.key);
      if (!own && !this.joins.take(ip)) throw new ControlError('Probá de nuevo en un minuto.');
      if (!party) {
        throw new ControlError('Ese código ya no sirve. Escaneá el que se ve ahora en la compu.');
      }
      const seat = own ?? this.freeSeat(party);
      const pair = seat && this.pairs.get(seat.code);
      if (!seat || !pair) throw new ControlError('Ya hay cuatro jugando en esa pantalla.');
      if (socket.data.code !== seat.code) this.leave(socket);
      Object.assign(seat, { key: asked.key, away: this.now() });
      pair.phone = socket.id;
      pair.phoneKey = asked.key;
      socket.data.code = seat.code;
      if (pair.host) this.ns.to(pair.host).emit('peer' as never, true);
      return { seat: party.seats.indexOf(seat), here: pair.host !== null };
    });
    /** They are not playing any more: the seat is free at once. */
    on('stand', () => {
      const { code } = socket.data;
      const seat = code && this.seated.get(code)?.seats.find((s) => s.code === code);
      if (seat && this.pairs.get(code)?.phone === socket.id) seat.key = null;
      this.leave(socket);
    });
    on('leave', () => {
      this.leave(socket);
    });
    on('seek', (payload) => {
      const { key: mine, game } = seekSchema.parse(payload);
      this.strangers.seek(socket.id, mine, game);
    });
    on('accept', () => {
      this.strangers.accept(socket.id);
    });
    on('unseek', () => {
      this.strangers.leave(socket.id);
    });
    on('signal', (payload) => {
      if (socket.data.code && this.pairs.get(socket.data.code)?.strangers) return;
      const signal = signalSchema.parse(payload);
      const other = this.otherSide(socket);
      if (other) this.ns.to(other).emit('signal' as never, signal);
    });

    // Steering: many per second, no answer, dropped instead of queued.
    socket.on(
      'm' as never,
      ((payload: unknown) => {
        const other = this.otherSide(socket);
        if (!other || !this.messages.take(socket.id)) return;
        const message = messageSchema.safeParse(payload);
        if (!message.success) return;
        // Not `volatile`: that drops the second of two messages sent together, such as a score and
        // the shot that goes with it. Only a connection that is stuck loses them.
        const to = this.ns.sockets.get(other)?.conn;
        const engine = to as { writeBuffer?: unknown[] } | undefined;
        if ((engine?.writeBuffer?.length ?? 0) < MAX_WAITING)
          this.ns.to(other).emit('m' as never, message.data);
      }) as never,
    );
  }

  private otherSide(socket: ControlSocket): string | null {
    const pair = socket.data.code ? this.pairs.get(socket.data.code) : undefined;
    if (!pair) return null;
    if (pair.host === socket.id) return pair.phone;
    return pair.phone === socket.id ? pair.host : null;
  }

  private leave(socket: ControlSocket): void {
    const { code } = socket.data;
    socket.data.code = null;
    const pair = code ? this.pairs.get(code) : undefined;
    if (!pair) return;
    const party = this.seated.get(pair.code);
    if (pair.host === socket.id) {
      if (party) pair.host = null;
      else this.pairs.delete(pair.code);
      if (pair.phone) this.ns.to(pair.phone).emit('peer' as never, false);
    } else if (pair.phone === socket.id) {
      pair.phone = null;
      const seat = party?.seats.find((s) => s.code === pair.code);
      if (seat) seat.away = this.now();
      if (pair.host) this.ns.to(pair.host).emit('peer' as never, false);
    }
  }

  /** `keep`: the codes this screen had can be used again, because nobody else has them. */
  private createParty(asked: z.infer<typeof partySchema>, keep: boolean): Party {
    const old = keep && asked.code ? asked.seats : undefined;
    // After a restart, a seat may have been opened again before the party it belongs to.
    const usable =
      old &&
      new Set(old).size === SEATS &&
      old.every(
        (c) => !this.seated.has(c) && (this.pairs.get(c)?.hostKey ?? asked.key) === asked.key,
      );
    const codes = usable ? old : Array.from({ length: SEATS }, () => this.freeCode());
    const party: Party = {
      code: usable && asked.code ? asked.code : this.freeCode(),
      key: asked.key,
      host: null,
      seats: codes.map((code) => ({ code, key: null, away: 0 })),
      timer: null,
    };
    this.parties.set(party.code, party);
    for (const code of codes) {
      this.seated.set(code, party);
      if (!this.pairs.has(code))
        this.pairs.set(code, { code, host: null, phone: null, hostKey: asked.key });
    }
    return party;
  }

  private freeSeat(party: Party): Seat | undefined {
    const away = (s: Seat) => !this.pairs.get(s.code)?.phone && this.now() - s.away > SEAT_GRACE_MS;
    return party.seats.find((s) => s.key === null) ?? party.seats.find(away);
  }

  private leaveParty(socket: ControlSocket): void {
    const party = socket.data.party ? this.parties.get(socket.data.party) : undefined;
    socket.data.party = null;
    if (party?.host !== socket.id) return;
    party.host = null;
    party.timer = setTimeout(() => {
      this.endParty(party);
    }, PARTY_GRACE_MS);
    party.timer.unref();
  }
  private endParty(party: Party): void {
    this.parties.delete(party.code);
    for (const { code } of party.seats) {
      this.seated.delete(code);
      this.pairs.delete(code);
    }
  }

  private freeCode(): string {
    for (;;) {
      const code = Array.from(
        { length: CODE_LENGTH },
        () => CODE_LETTERS[randomInt(CODE_LETTERS.length)],
      ).join('');
      if (!this.pairs.has(code) && !this.parties.has(code)) return code;
    }
  }
}
