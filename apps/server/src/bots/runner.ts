import {
  botMove,
  DEFAULT_PLAYBOOK,
  houseThinkFactor,
  isPlaybook,
  ONE_SHOT_ORDERS,
  PERSONALITIES,
  trucoCoachedBot,
  type Personality,
} from '@menduch/engines';
import type { Ctx } from '../context.js';
import { AppError } from '../errors.js';
import { CHANNELS, type Unsubscribe } from '../live/store.js';
import type { Services } from '../services/index.js';

interface TurnTimer {
  seq: number;
  seat: number;
  warn: NodeJS.Timeout;
  act: NodeJS.Timeout;
}

/** After an order from the DT the house AI acts almost at once. */
const HURRY_MS = 500;

/**
 * Plays for seats in `fallback_bot` mode and for seats a DT handed to the
 * house AI (`house_ai`), and stands in for agents that do not move in time:
 * first a warning, then the server bot plays that one move and the seat owner
 * is notified (they can take control from the web).
 *
 * The house AI waits `houseThinkMs` before each move so its DT can give an
 * order; an order makes it act right away.
 *
 * Every instance may try; the match lock and live-store CAS keep it to one move.
 */
export class BotRunner {
  private unsubscribe: Unsubscribe | null = null;
  private readonly botTimers = new Map<string, NodeJS.Timeout>();
  private readonly houseTimers = new Map<string, NodeJS.Timeout>();
  /** Latest scheduling request per match: an older one that resolves late is dropped. */
  private readonly housePlans = new Map<string, number>();
  private readonly turnTimers = new Map<string, TurnTimer>();

  constructor(
    private readonly ctx: Ctx,
    private readonly services: Services,
    private readonly delayMs: number,
    private readonly houseThinkMs: number = delayMs,
  ) {}

  async start(): Promise<void> {
    this.unsubscribe = await this.ctx.store.subscribe(CHANNELS.matchUpdates, (msg) => {
      const { matchId, reason } = msg as { matchId: string; reason?: string };
      this.scheduleBot(matchId);
      this.scheduleHouse(matchId, reason === 'coach_order');
      void this.scheduleTurnTimeout(matchId);
    });
  }

  async stop(): Promise<void> {
    for (const t of this.botTimers.values()) clearTimeout(t);
    for (const t of this.houseTimers.values()) clearTimeout(t);
    for (const t of this.turnTimers.values()) {
      clearTimeout(t.warn);
      clearTimeout(t.act);
    }
    this.botTimers.clear();
    this.houseTimers.clear();
    this.housePlans.clear();
    this.turnTimers.clear();
    await this.unsubscribe?.();
    this.unsubscribe = null;
  }

  // ---------- fallback_bot and house_ai seats ----------

  private scheduleBot(matchId: string): void {
    clearTimeout(this.botTimers.get(matchId));
    this.botTimers.set(
      matchId,
      setTimeout(() => {
        this.botTimers.delete(matchId);
        void this.act(matchId, (mode) => mode === 'fallback_bot');
      }, this.delayMs),
    );
  }

  private scheduleHouse(matchId: string, hurry: boolean): void {
    clearTimeout(this.houseTimers.get(matchId));
    this.houseTimers.delete(matchId);
    const plan = (this.housePlans.get(matchId) ?? 0) + 1;
    this.housePlans.set(matchId, plan);
    void (async () => {
      const wait = hurry ? Math.min(HURRY_MS, this.houseThinkMs) : await this.houseWait(matchId);
      if (this.housePlans.get(matchId) !== plan) return;
      if (wait === null) {
        this.housePlans.delete(matchId);
        return;
      }
      this.houseTimers.set(
        matchId,
        setTimeout(() => {
          this.houseTimers.delete(matchId);
          void this.act(matchId, (mode) => mode === 'house_ai');
        }, wait),
      );
    })();
  }

  /**
   * How long the house AI waits before moving: the full time when it has a call
   * to answer, less for a routine play, and hardly at all once its DT has no
   * orders left in the hand. Null when no house AI is to move.
   */
  private async houseWait(matchId: string): Promise<number | null> {
    try {
      const m = await this.services.matches.row(matchId);
      if (m.status !== 'playing') return null;
      const table = await this.services.matches.snapshot(matchId, null);
      const seats = await this.services.rooms.seats(m.roomId);
      const seat = table.awaiting.find(
        (i) => seats.find((s) => s.index === i)?.mode === 'house_ai',
      );
      if (seat === undefined) return null;
      const { remainingLive } = await this.services.coach.current(m.roomId, seat);
      const deciding = Boolean((table.view as { pending?: unknown } | null)?.pending);
      return Math.round(this.houseThinkMs * houseThinkFactor(remainingLive > 0, deciding));
    } catch (err) {
      if (!(err instanceof AppError)) console.error('[bots] house timer failed', err);
      return null;
    }
  }

  /** Play one bot move for the first awaiting seat accepted by `pick`. */
  private async act(
    matchId: string,
    pick: (mode: string, seat: number) => boolean,
    onPlayed?: (seat: number, move: string) => Promise<void>,
  ): Promise<void> {
    try {
      const m = await this.services.matches.row(matchId);
      if (m.status !== 'playing') return;
      const table = await this.services.matches.snapshot(matchId, null);
      const seats = await this.services.rooms.seats(m.roomId);
      const botSeat = table.awaiting.find((i) => {
        const mode = seats.find((s) => s.index === i)?.mode;
        return mode !== undefined && pick(mode, i);
      });
      if (botSeat === undefined) return;

      const engine = this.ctx.registry.get(m.gameId);
      const live = await this.services.matches.live(m);
      const moves = engine.legalMoves(live.state, botSeat);
      const view = engine.view(live.state, botSeat);
      const row = seats.find((x) => x.index === botSeat);

      let move: unknown;
      let obeyed: string | null = null;
      if (row?.mode === 'house_ai' && m.gameId === 'truco') {
        const orders = await this.services.coach.activeOrders(matchId, botSeat, table.segment);
        const played = trucoCoachedBot(
          view as Parameters<typeof trucoCoachedBot>[0],
          moves as Parameters<typeof trucoCoachedBot>[1],
          Math.random,
          isPlaybook(row.playbook) ? row.playbook : DEFAULT_PLAYBOOK,
          orders.map((o) => o.order),
        );
        move = played.move;
        const used = played.used;
        if (used && ONE_SHOT_ORDERS.includes(used)) {
          obeyed = orders.find((o) => o.order === used)?.id ?? null;
        }
      } else {
        const personality = row?.personality;
        move = botMove(
          m.gameId,
          view,
          moves,
          Math.random,
          (PERSONALITIES as readonly string[]).includes(personality ?? '')
            ? (personality as Personality)
            : 'clasico',
        );
      }
      await this.services.matches.submitMove(matchId, { kind: 'system' }, botSeat, move);
      if (obeyed) await this.services.coach.markDone(m.roomId, botSeat, obeyed);
      await onPlayed?.(botSeat, engine.encodeMove(move));
    } catch (err) {
      // Races with humans or other instances are expected; anything else is logged.
      if (!(err instanceof AppError)) console.error('[bots] failed to act', err);
    }
  }

  // ---------- agent turn timeouts ----------

  private async scheduleTurnTimeout(matchId: string): Promise<void> {
    const previous = this.turnTimers.get(matchId);
    if (previous) {
      clearTimeout(previous.warn);
      clearTimeout(previous.act);
      this.turnTimers.delete(matchId);
    }
    try {
      const m = await this.services.matches.row(matchId);
      if (m.status !== 'playing') return;
      const timeoutSec = (m.config as { turnTimeoutSec?: unknown }).turnTimeoutSec;
      // Only games with a per-move timer (truco). Chess relies on its clock.
      if (typeof timeoutSec !== 'number' || timeoutSec <= 0) return;
      const table = await this.services.matches.snapshot(matchId, null);
      const seats = await this.services.rooms.seats(m.roomId);
      const seat = table.awaiting.find((i) => seats.find((s) => s.index === i)?.mode === 'agent');
      if (seat === undefined) return;

      const seq = table.seq;
      const ms = timeoutSec * 1000;
      const still = async () => {
        const now = await this.services.matches.snapshot(matchId, null);
        return now.seq === seq && now.awaiting.includes(seat) && now.status === 'playing';
      };
      const warn = setTimeout(() => {
        void (async () => {
          if (!(await still())) return;
          await this.services.rooms.notify(m.roomId, 'notice', {
            kind: 'turn_warning',
            seat,
            secondsLeft: Math.round((ms - ms * 0.66) / 1000),
          });
        })();
      }, ms * 0.66);
      const act = setTimeout(() => {
        this.turnTimers.delete(matchId);
        void (async () => {
          if (!(await still())) return;
          await this.act(
            matchId,
            (mode, i) => mode === 'agent' && i === seat,
            (playedSeat, move) =>
              this.services.rooms.notify(m.roomId, 'notice', {
                kind: 'fallback_played',
                seat: playedSeat,
                move,
              }),
          );
        })();
      }, ms);
      this.turnTimers.set(matchId, { seq, seat, warn, act });
    } catch (err) {
      if (!(err instanceof AppError)) console.error('[bots] turn timer failed', err);
    }
  }
}
