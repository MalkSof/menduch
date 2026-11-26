import { botMove, PERSONALITIES, type Personality } from '@menduch/engines';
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

/**
 * Plays for seats in `fallback_bot` mode, and stands in for agents that do
 * not move in time: first a warning, then the server bot plays that one move
 * and the seat owner is notified (they can take control from the web).
 *
 * Every instance may try; the match lock and live-store CAS keep it to one move.
 */
export class BotRunner {
  private unsubscribe: Unsubscribe | null = null;
  private readonly botTimers = new Map<string, NodeJS.Timeout>();
  private readonly turnTimers = new Map<string, TurnTimer>();

  constructor(
    private readonly ctx: Ctx,
    private readonly services: Services,
    private readonly delayMs: number,
  ) {}

  async start(): Promise<void> {
    this.unsubscribe = await this.ctx.store.subscribe(CHANNELS.matchUpdates, (msg) => {
      const matchId = (msg as { matchId: string }).matchId;
      this.scheduleBot(matchId);
      void this.scheduleTurnTimeout(matchId);
    });
  }

  async stop(): Promise<void> {
    for (const t of this.botTimers.values()) clearTimeout(t);
    for (const t of this.turnTimers.values()) {
      clearTimeout(t.warn);
      clearTimeout(t.act);
    }
    this.botTimers.clear();
    this.turnTimers.clear();
    await this.unsubscribe?.();
    this.unsubscribe = null;
  }

  // ---------- fallback_bot seats ----------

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
      const personality = seats.find((x) => x.index === botSeat)?.personality;
      const move = botMove(
        m.gameId,
        engine.view(live.state, botSeat),
        moves,
        Math.random,
        (PERSONALITIES as readonly string[]).includes(personality ?? '')
          ? (personality as Personality)
          : 'clasico',
      );
      await this.services.matches.submitMove(matchId, { kind: 'system' }, botSeat, move);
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
