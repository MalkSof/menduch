import { randomInt } from 'node:crypto';
import type { Namespace, Server, Socket } from 'socket.io';
import { z } from 'zod';
import { RateLimiter } from '../mcp/rate-limit.js';
import { clientIp } from './client-ip.js';

/**
 * A phone as a controller, on the `/control` namespace: the steering wheel of Vuelta Porteña and
 * the paddle of the ping pong game. Also two friends' computers, when they play each other.
 *
 * The computer opens a pair and shows its code as a QR; the phone that scans it joins. Both then
 * try a direct WebRTC channel, using this server only to find each other (`signal`). When the
 * direct channel fails, `m` messages are relayed here. One phone per computer, nothing is stored.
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
const joinSchema = z.object({ code: z.string().max(12), key });
const signalSchema = z.string().max(MAX_SIGNAL);
/**
 * Steering, buttons, game state or a body packed by the camera games: a few numbers, forwarded as
 * they came.
 */
const messageSchema = z
  .array(z.number().min(-Number.MAX_SAFE_INTEGER).max(Number.MAX_SAFE_INTEGER))
  .min(1)
  .max(10);

interface Pair {
  code: string;
  host: string;
  phone: string | null;
  hostKey?: string | undefined;
  phoneKey?: string | undefined;
}
interface ControlSocketData {
  code: string | null;
}
type Events = Record<string, never>;
type ControlSocket = Socket<Events, Events, Events, ControlSocketData>;
type Ack = (r: { ok: true; data?: unknown } | { ok: false; error: string }) => void;

class ControlError extends Error {}

export class ControlPairs {
  private readonly pairs = new Map<string, Pair>();
  private readonly ns: Namespace<Events, Events, Events, ControlSocketData>;
  /**
   * Wrong codes count too, so nobody can go looking for somebody else's car. Phones on the same
   * mobile network can share an address, and a page keeps trying while its friend is away.
   */
  private readonly joins = new RateLimiter(60);
  private readonly actions = new RateLimiter(240);
  private readonly messages = new RateLimiter(60 * 50);
  private readonly perIp = new Map<string, number>();

  constructor(io: Pick<Server, 'of'>) {
    this.ns = io.of('/control');
    this.ns.on('connection', (socket) => {
      this.register(socket);
    });
  }

  close(): void {
    this.pairs.clear();
  }

  private register(socket: ControlSocket): void {
    socket.data.code = null;
    const ip = clientIp(socket);
    const open = (this.perIp.get(ip) ?? 0) + 1;
    this.perIp.set(ip, open);
    socket.on('disconnect', () => {
      const left = (this.perIp.get(ip) ?? 1) - 1;
      if (left > 0) this.perIp.set(ip, left);
      else this.perIp.delete(ip);
      this.leave(socket);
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
      if (!this.joins.take(ip) || this.pairs.size >= MAX_PAIRS) {
        throw new ControlError('Hay demasiados celus conectados. Probá en un rato.');
      }
      const asked = openSchema.parse(payload);
      const mine = asked?.code ? this.pairs.get(asked.code) : undefined;
      if (mine?.hostKey && mine.hostKey === asked?.key) {
        // The same computer, back before its old connection was given up for lost.
        if (socket.data.code !== mine.code) this.leave(socket);
        mine.host = socket.id;
        socket.data.code = mine.code;
        if (mine.phone) this.ns.to(socket.id).emit('peer' as never, true);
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
      this.ns.to(pair.host).emit('peer' as never, true);
      return { code };
    });
    on('leave', () => {
      this.leave(socket);
    });
    on('signal', (payload) => {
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
        if (message.success) this.ns.to(other).volatile.emit('m' as never, message.data);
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
    if (pair.host === socket.id) {
      this.pairs.delete(pair.code);
      if (pair.phone) this.ns.to(pair.phone).emit('peer' as never, false);
    } else if (pair.phone === socket.id) {
      pair.phone = null;
      this.ns.to(pair.host).emit('peer' as never, false);
    }
  }

  private freeCode(): string {
    for (;;) {
      const code = Array.from(
        { length: CODE_LENGTH },
        () => CODE_LETTERS[randomInt(CODE_LETTERS.length)],
      ).join('');
      if (!this.pairs.has(code)) return code;
    }
  }
}
