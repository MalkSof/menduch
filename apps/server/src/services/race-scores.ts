import { and, asc, count, desc, eq, gt, lt, sql } from 'drizzle-orm';
import { z } from 'zod';
import type { Ctx } from '../context.js';
import { raceScore } from '../db/schema/index.js';
import { CARS, CIRCUITS, nameSchema } from '../realtime/race.js';
import { statsDay } from './stats.js';

type Circuit = (typeof CIRCUITS)[number];
/** Laps are timed (less is better); drifts are points (more is better). */
type Kind = 'vuelta' | 'derrape';

const TOP = 20;
const DAY_MS = 86_400_000;
/** A good lap in ms from a standing start, as measured in the game. Nobody goes 25% faster. */
const PAR: Record<Circuit, number> = {
  centro: 128_200,
  palermo: 116_900,
  recoleta: 122_700,
  once: 89_900,
  santelmo: 104_200,
  belgrano: 99_300,
  nunez: 127_300,
  caballito: 96_900,
};
const HOURS = ['tarde', 'ocaso', 'noche'] as const;
/** Names shown to everybody: these become "Piloto". */
const RUDE =
  /put[oa]|mierd|conch|pij[ao]|verga|cul[oi]ad|forr[oa]|nazi|hitler|judio|negr[oa]|sudac|trol[oa]|mogolic|fuck|shit|nigg|cunt|https?|www|\.com/;

const lapMs = z
  .number()
  .int()
  .max(30 * 60_000);
const points = z.number().int().min(1).max(100_000);
export const raceScoreInput = z.object({
  player: z.string().regex(/^[\w-]{16,40}$/),
  name: nameSchema,
  car: z.enum(CARS),
  circuit: z.enum(CIRCUITS),
  lap: lapMs.optional(),
  drift: points.optional(),
  daily: z.object({ day: z.iso.date(), score: z.number().int().min(1).max(1_800_000) }).optional(),
});
export const raceBoardInput = z.object({
  circuit: z.enum(CIRCUITS),
  player: z.string().max(40).optional(),
});

export interface RaceRow {
  name: string;
  car: string;
  score: number;
  you: boolean;
}
export interface RaceBoard {
  kind: Kind;
  top: RaceRow[];
  total: number;
  /** The player's own place, even outside the top. */
  mine: { rank: number; score: number } | null;
}
export interface DailyRace {
  day: string;
  circuit: Circuit;
  time: (typeof HOURS)[number];
  car: (typeof CARS)[number];
  kind: Kind;
}

/** The same race for everybody, a different one each day. */
export function dailyRace(day: string): DailyRace {
  const n = Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
  return {
    day,
    circuit: CIRCUITS[(n * 3) % CIRCUITS.length] ?? 'centro',
    time: HOURS[n % HOURS.length] ?? 'ocaso',
    car: CARS[(n * 3 + 1) % CARS.length] ?? 'taxi',
    // Shifts every eight days, so each circuit gets both kinds.
    kind: (n + Math.floor(n / CIRCUITS.length)) % 2 ? 'derrape' : 'vuelta',
  };
}

export function publicName(name: string): string {
  const plain = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\s_\-*]/g, '');
  return RUDE.test(plain) ? 'Piloto' : name;
}

const possible = (circuit: Circuit, kind: Kind, score: number) =>
  kind === 'derrape' ? score <= 100_000 : score >= PAR[circuit] * 0.75;

export class RaceScoreService {
  constructor(private readonly ctx: Ctx) {}

  today(): DailyRace {
    return dailyRace(statsDay(this.ctx.now()));
  }

  /** Keeps the player's best marks and answers where each one stands. */
  async submit(input: z.infer<typeof raceScoreInput>) {
    const { circuit, player, car } = input;
    const name = publicName(input.name);
    const place = async (board: string, kind: Kind, score: number | undefined) => {
      if (score === undefined || !possible(circuit, kind, score)) return null;
      const better =
        kind === 'derrape'
          ? sql`excluded.score > ${raceScore.score}`
          : sql`excluded.score < ${raceScore.score}`;
      await this.ctx.db
        .insert(raceScore)
        .values({ board, player, name, car, score })
        .onConflictDoUpdate({
          target: [raceScore.board, raceScore.player],
          set: {
            name,
            score: sql`case when ${better} then excluded.score else ${raceScore.score} end`,
            car: sql`case when ${better} then excluded.car else ${raceScore.car} end`,
          },
        });
      const { mine, total } = await this.standing(board, kind, player);
      return mine && { kind, ...mine, total };
    };
    // A race that started just before midnight still counts for the day it started.
    const now = this.ctx.now();
    const day = [statsDay(now), statsDay(now - DAY_MS)].find((d) => d === input.daily?.day);
    const race = day === undefined ? null : dailyRace(day);
    return {
      lap: await place(`vuelta:${circuit}`, 'vuelta', input.lap),
      drift: await place(`derrape:${circuit}`, 'derrape', input.drift),
      daily:
        race?.circuit === circuit && race.car === car
          ? await place(`dia:${race.day}`, race.kind, input.daily?.score)
          : null,
    };
  }

  async circuit(circuit: Circuit, player?: string) {
    const [lap, drift] = await Promise.all([
      this.board(`vuelta:${circuit}`, 'vuelta', player),
      this.board(`derrape:${circuit}`, 'derrape', player),
    ]);
    return { circuit, lap, drift };
  }

  async daily(player?: string) {
    const race = this.today();
    return { ...race, board: await this.board(`dia:${race.day}`, race.kind, player) };
  }

  private async board(board: string, kind: Kind, player?: string): Promise<RaceBoard> {
    const rows = await this.ctx.db
      .select()
      .from(raceScore)
      .where(eq(raceScore.board, board))
      .orderBy(
        kind === 'derrape' ? desc(raceScore.score) : asc(raceScore.score),
        asc(raceScore.createdAt),
      )
      .limit(TOP);
    return {
      kind,
      top: rows.map((r) => ({
        name: r.name,
        car: r.car,
        score: r.score,
        you: r.player === player,
      })),
      ...(await this.standing(board, kind, player)),
    };
  }

  private async standing(board: string, kind: Kind, player?: string) {
    const here = eq(raceScore.board, board);
    const [[all], [own]] = await Promise.all([
      this.ctx.db.select({ n: count() }).from(raceScore).where(here),
      this.ctx.db
        .select({ score: raceScore.score })
        .from(raceScore)
        .where(and(here, eq(raceScore.player, player ?? ''))),
    ]);
    const total = all?.n ?? 0;
    if (!own) return { total, mine: null };
    const ahead =
      kind === 'derrape' ? gt(raceScore.score, own.score) : lt(raceScore.score, own.score);
    const [before] = await this.ctx.db
      .select({ n: count() })
      .from(raceScore)
      .where(and(here, ahead));
    return { total, mine: { rank: (before?.n ?? 0) + 1, score: own.score } };
  }
}
