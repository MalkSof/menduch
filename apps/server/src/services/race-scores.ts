import { and, asc, count, desc, eq, gt, gte, inArray, lt, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';
import type { Ctx } from '../context.js';
import { raceBarrio, raceGhost, raceScore } from '../db/schema/index.js';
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
  flores: 78_000,
  devoto: 91_900,
  delparque: 88_900,
  paternal: 71_500,
  retiro: 80_700,
  barracas: 107_300,
  villacrespo: 110_700,
};
const HOURS = ['tarde', 'ocaso', 'noche'] as const;
/** Names shown to everybody: these become "Piloto". */
const RUDE =
  /put[oa]|mierd|conch|pij[ao]|verga|cul[oi]ad|forr[oa]|nazi|hitler|judio|negr[oa]|sudac|trol[oa]|mogolic|fuck|shit|nigg|cunt|https?|www|\.com/;

const playerId = z.string().regex(/^[\w-]{16,40}$/);
const lapMs = z
  .number()
  .int()
  .max(30 * 60_000);
const driftPoints = z.number().int().min(1).max(100_000);
export const raceScoreInput = z.object({
  player: playerId,
  name: nameSchema,
  car: z.enum(CARS),
  circuit: z.enum(CIRCUITS),
  lap: lapMs.optional(),
  /** The 45-second race, from the grid to the short finish line. */
  short: lapMs.optional(),
  drift: driftPoints.optional(),
  daily: z.object({ day: z.iso.date(), score: z.number().int().min(1).max(1_800_000) }).optional(),
});
/** Where a mark would stand, before the player gives a name. */
export const raceRankInput = z.object({
  circuit: z.enum(CIRCUITS),
  board: z.enum(['vuelta', 'corta', 'derrape', 'dia']),
  score: z.coerce.number().int().min(1).max(1_800_000),
});
export const raceBoardInput = z.object({
  circuit: z.enum(CIRCUITS),
  player: z.string().max(40).optional(),
});

/** Five samples of four numbers a second, for ten minutes at most. */
const MAX_TRACK = 600 * 5 * 4;
export const raceGhostInput = z.object({
  id: z.string().regex(/^[a-z0-9]{16}$/),
  player: playerId,
  name: nameSchema,
  car: z.enum(CARS),
  circuit: z.enum(CIRCUITS),
  kind: z.enum(['vuelta', 'corta']),
  score: z.number().int().min(1).max(1_800_000),
  track: z
    .array(z.number().int().min(-1_000_000).max(1_000_000))
    .min(80)
    .max(MAX_TRACK)
    .refine((t) => t.length % 4 === 0),
});
const GHOSTS_PER_PLAYER = 30;

/** Who people race for. The game shows the same list, with its accents, in `barrios.js`. */
export const BARRIOS = [
  'agronomia',
  'almagro',
  'balvanera',
  'barracas',
  'belgrano',
  'boedo',
  'caballito',
  'chacarita',
  'coghlan',
  'colegiales',
  'constitucion',
  'flores',
  'floresta',
  'la-boca',
  'la-paternal',
  'liniers',
  'mataderos',
  'monte-castro',
  'monserrat',
  'nueva-pompeya',
  'nunez',
  'once',
  'palermo',
  'parque-avellaneda',
  'parque-chacabuco',
  'parque-chas',
  'parque-patricios',
  'puerto-madero',
  'recoleta',
  'retiro',
  'saavedra',
  'san-cristobal',
  'san-nicolas',
  'san-telmo',
  'velez-sarsfield',
  'versalles',
  'villa-crespo',
  'villa-del-parque',
  'villa-devoto',
  'villa-general-mitre',
  'villa-lugano',
  'villa-luro',
  'villa-ortuzar',
  'villa-pueyrredon',
  'villa-real',
  'villa-riachuelo',
  'villa-santa-rita',
  'villa-soldati',
  'villa-urquiza',
  'zona-norte',
  'zona-oeste',
  'zona-sur',
  'la-plata',
  'mar-del-plata',
  'rosario',
  'cordoba',
  'mendoza',
  'tucuman',
  'resto-del-mundo',
] as const;
const barrioId = z.enum(BARRIOS);
export const barrioFinishInput = z.object({
  player: playerId,
  barrio: barrioId,
  /** Place in a race against rivals, or 1 when the player beat a friend's challenge. */
  place: z.number().int().min(1).max(8).optional(),
});
export const barrioBoardInput = z.object({ barrio: barrioId.optional().catch(undefined) });
/** What one person can add to their neighbourhood in a day: about ten races. */
const MAX_DAY_POINTS = 200;
const finishPoints = (place?: number) => (place === 1 ? 20 : place && place <= 3 ? 15 : 10);

export interface BarrioRow {
  barrio: string;
  points: number;
  players: number;
}
export interface BarrioBoard {
  /** Monday the count started. */
  since: string;
  top: BarrioRow[];
  /** Who won last week. */
  champion: BarrioRow | null;
  /** The asked neighbourhood, with the one right above it. */
  mine: (BarrioRow & { rank: number; above: BarrioRow | null }) | null;
}

export interface RaceRow {
  name: string;
  car: string;
  score: number;
  you: boolean;
  /** The recorded lap behind the mark, to race against it. */
  ghost: string | null;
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
    circuit: CIRCUITS[(n * 7 + 10) % CIRCUITS.length] ?? 'centro',
    time: HOURS[n % HOURS.length] ?? 'ocaso',
    car: CARS[(n * 3 + 1) % CARS.length] ?? 'taxi',
    // There is an odd number of circuits, so each one gets both kinds.
    kind: n % 2 ? 'vuelta' : 'derrape',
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
/** The short finish line is 43 seconds away for a good driver, in every circuit. */
const MIN_SHORT = 30_000;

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
      const short = board.startsWith('corta:');
      if (score === undefined) return null;
      if (short ? score < MIN_SHORT : !possible(circuit, kind, score)) return null;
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
      short: await place(`corta:${circuit}`, 'vuelta', input.short),
      drift: await place(`derrape:${circuit}`, 'derrape', input.drift),
      daily:
        race?.circuit === circuit && race.car === car
          ? await place(`dia:${race.day}`, race.kind, input.daily?.score)
          : null,
    };
  }

  async circuit(circuit: Circuit, player?: string) {
    const [lap, short, drift] = await Promise.all([
      this.board(`vuelta:${circuit}`, 'vuelta', player),
      this.board(`corta:${circuit}`, 'vuelta', player),
      this.board(`derrape:${circuit}`, 'derrape', player),
    ]);
    return { circuit, lap, short, drift };
  }

  /** The place a mark would take, and who holds the next one up. Nothing is saved. */
  async rank({ circuit, board, score }: z.infer<typeof raceRankInput>) {
    const race = this.today();
    const kind: Kind = board === 'derrape' ? 'derrape' : board === 'dia' ? race.kind : 'vuelta';
    const here = eq(raceScore.board, board === 'dia' ? `dia:${race.day}` : `${board}:${circuit}`);
    const drift = kind === 'derrape';
    const ahead = and(here, drift ? gt(raceScore.score, score) : lt(raceScore.score, score));
    const [[all], [before], [next]] = await Promise.all([
      this.ctx.db.select({ n: count() }).from(raceScore).where(here),
      this.ctx.db.select({ n: count() }).from(raceScore).where(ahead),
      this.ctx.db
        .select({ name: raceScore.name, score: raceScore.score })
        .from(raceScore)
        .where(ahead)
        .orderBy(drift ? asc(raceScore.score) : desc(raceScore.score))
        .limit(1),
    ]);
    return { rank: (before?.n ?? 0) + 1, total: (all?.n ?? 0) + 1, above: next ?? null };
  }

  /** The fastest lap of every circuit somebody has raced. */
  async records() {
    const best = await Promise.all(
      CIRCUITS.map(async (circuit) => {
        const [row] = await this.ctx.db
          .select({ name: raceScore.name, score: raceScore.score })
          .from(raceScore)
          .where(eq(raceScore.board, `vuelta:${circuit}`))
          .orderBy(asc(raceScore.score), asc(raceScore.createdAt))
          .limit(1);
        return row ? [{ circuit, ...row }] : [];
      }),
    );
    return best.flat();
  }

  async daily(player?: string) {
    const race = this.today();
    return { ...race, board: await this.board(`dia:${race.day}`, race.kind, player) };
  }

  /** Keeps the lap of a challenge link. An id already taken stays as it was. */
  async saveGhost(input: z.infer<typeof raceGhostInput>): Promise<void> {
    await this.ctx.db
      .insert(raceGhost)
      .values({ ...input, name: publicName(input.name) })
      .onConflictDoNothing();
    // Old challenges give way to new ones; their links still carry the time to beat.
    const old = this.ctx.db
      .select({ id: raceGhost.id })
      .from(raceGhost)
      .where(eq(raceGhost.player, input.player))
      .orderBy(desc(raceGhost.createdAt))
      .offset(GHOSTS_PER_PLAYER);
    await this.ctx.db.delete(raceGhost).where(inArray(raceGhost.id, old));
  }

  async ghost(id: string) {
    const [row] = await this.ctx.db.select().from(raceGhost).where(eq(raceGhost.id, id));
    if (!row) return null;
    const { name, car, circuit, kind, score, track } = row;
    return { name, car, circuit, kind, score, track };
  }

  /** A finished race adds points to the player's neighbourhood, up to a daily limit. */
  async finishFor(input: z.infer<typeof barrioFinishInput>) {
    const day = statsDay(this.ctx.now());
    const points = finishPoints(input.place);
    await this.ctx.db
      .insert(raceBarrio)
      .values({ day, player: input.player, barrio: input.barrio, points })
      .onConflictDoUpdate({
        target: [raceBarrio.day, raceBarrio.player],
        // Whoever changes sides takes the points of the day along.
        set: {
          barrio: input.barrio,
          points: sql`least(${raceBarrio.points} + ${points}, ${MAX_DAY_POINTS})`,
        },
      });
    return { points, ...(await this.barrios(input.barrio)) };
  }

  /** This week's neighbourhood table. It starts over every Monday. */
  async barrios(barrio?: string): Promise<BarrioBoard> {
    const today = statsDay(this.ctx.now());
    const midnight = Date.parse(`${today}T00:00:00Z`);
    const sinceMonday = (new Date(midnight).getUTCDay() + 6) % 7;
    const since = new Date(midnight - sinceMonday * DAY_MS).toISOString().slice(0, 10);
    const before = new Date(midnight - (sinceMonday + 7) * DAY_MS).toISOString().slice(0, 10);
    const table = (when: SQL | undefined) =>
      this.ctx.db
        .select({
          barrio: raceBarrio.barrio,
          points: sql<number>`sum(${raceBarrio.points})::int`,
          players: sql<number>`count(distinct ${raceBarrio.player})::int`,
        })
        .from(raceBarrio)
        .where(when)
        .groupBy(raceBarrio.barrio)
        .orderBy(desc(sql`2`), asc(raceBarrio.barrio));
    const [rows, [champion]] = await Promise.all([
      table(gte(raceBarrio.day, since)),
      table(and(gte(raceBarrio.day, before), lt(raceBarrio.day, since))).limit(1),
    ]);
    const at = rows.findIndex((r) => r.barrio === barrio);
    const own = rows[at];
    return {
      since,
      top: rows.slice(0, TOP),
      champion: champion ?? null,
      mine: own ? { ...own, rank: at + 1, above: rows[at - 1] ?? null } : null,
    };
  }

  private async board(board: string, kind: Kind, player?: string): Promise<RaceBoard> {
    const [type, circuit] = board.split(':');
    const lap = type === 'vuelta' || type === 'corta';
    const ghost = this.ctx.db
      .select({ id: raceGhost.id })
      .from(raceGhost)
      .where(
        and(
          eq(raceGhost.player, raceScore.player),
          eq(raceGhost.circuit, circuit ?? ''),
          eq(raceGhost.kind, type ?? ''),
          eq(raceGhost.score, raceScore.score),
        ),
      )
      .limit(1);
    const rows = await this.ctx.db
      .select({
        player: raceScore.player,
        name: raceScore.name,
        car: raceScore.car,
        score: raceScore.score,
        ghost: lap ? sql<string | null>`(${ghost})` : sql<string | null>`null`,
      })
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
        ghost: r.ghost,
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
