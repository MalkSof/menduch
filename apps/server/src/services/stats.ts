import { createHmac } from 'node:crypto';
import { and, desc, gte, inArray, lt, ne, not, notInArray, sql } from 'drizzle-orm';
import type { Ctx } from '../context.js';
import { match, pageView, user } from '../db/schema/index.js';

/** Days are counted in Argentina's time, where the site's audience is. */
export const STATS_TIME_ZONE = 'America/Argentina/Buenos_Aires';
/** The zone as a SQL literal: a bound parameter would make each GROUP BY expression different. */
const TZ = sql.raw(`'${STATS_TIME_ZONE}'`);

/** One visitor reloading a page all day counts as this many views at most. */
const MAX_VIEWS_PER_PAGE = 200;

const BOT =
  /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor|curl|wget|python|playwright|puppeteer|scrap/i;

export interface StatsDay {
  day: string;
  /** Pages opened, and how many different visitors opened them. */
  views: number;
  visitors: number;
  /** Guest sessions started ("Jugar ahora") and accounts created. */
  guests: number;
  signups: number;
  /** Matches started and finished, and how many different people sat at them. */
  matches: number;
  finished: number;
  players: number;
}

export interface StatsReport {
  timeZone: string;
  days: StatsDay[];
  pages: { path: string; views: number; visitors: number }[];
  referrers: { referrer: string; visitors: number }[];
  /** The racing game step by step: opened, loaded, raced, finished; and advertiser interest. */
  race: { path: string; times: number; visitors: number }[];
  /** Clicks on MalkaDigital's ads, by the page or the part of the app that shows them. */
  ads: { place: string; clicks: number; visitors: number }[];
  /** People who opened the racing game by where they came from, and how far they got. */
  raceSources: { source: string; opened: number; raced: number; finished: number }[];
  /** Since the site opened. */
  totals: { accounts: number; guests: number; matches: number };
}

/** `2026-12-06` for a moment in time, in the site's time zone. */
export function statsDay(at: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: STATS_TIME_ZONE }).format(new Date(at));
}

/** Screens of the app that are counted under their own address. */
const APP_PAGES = new Set(['/truco', '/rankings', '/login', '/agents', '/consent', '/admin']);

/** What people do inside the racing game, which is one page: it reports each step as an address. */
const RACE_PAGE = '/vuelta-portena/';
const RACE_STEPS = [
  '/vuelta-portena/listo',
  '/vuelta-portena/carrera',
  '/vuelta-portena/carrera-con-amigos',
  '/vuelta-portena/llegada',
  '/vuelta-portena/desafio-del-dia',
  '/vuelta-portena/compartir',
  '/vuelta-portena/video',
  '/vuelta-portena/publicitar',
  // How far into the race people get, and where they leave.
  '/vuelta-portena/cuarto',
  '/vuelta-portena/mitad',
  '/vuelta-portena/tres-cuartos',
  '/vuelta-portena/otra-carrera',
  '/vuelta-portena/se-fue-cargando',
  '/vuelta-portena/se-fue-corriendo',
  '/vuelta-portena/salio-al-menu',
  '/vuelta-portena/reto-abierto',
  '/vuelta-portena/reto-corrido',
  '/vuelta-portena/anotado',
  '/vuelta-portena/barrio-elegido',
  '/vuelta-portena/barrio-compartido',
  '/vuelta-portena/taller',
  '/vuelta-portena/foto',
  '/vuelta-portena/contra-record',
  '/vuelta-portena/celu-control',
  '/vuelta-portena/picada-con-amigos',
  '/vuelta-portena/instalar',
  // How smoothly the race ran on phones: 48 frames a second or more, 30 or more, and less.
  '/vuelta-portena/celu-fluido',
  '/vuelta-portena/celu-justo',
  '/vuelta-portena/celu-trabado',
];
const RACED = ['/vuelta-portena/carrera', '/vuelta-portena/carrera-con-amigos'];
const FINISHED = '/vuelta-portena/llegada';

/** Clicks on MalkaDigital's ads: `/aviso/` and the static page's folder, or one of these. */
const AD = '/aviso/';
const APP_ADS = new Set([
  'footer',
  'lobby',
  'agents',
  'consent',
  'result',
  'publicitar',
  'youtube',
]);
const isAd = sql`${pageView.path} like ${`${AD}%`}`;

/**
 * The page a view is filed under. Tables, invites and replays are grouped, so the report shows
 * "people opened a table" instead of one line per table. `guides` are the static pages the
 * server knows (their folder names); any other address is filed as "(otra)", so a mistyped or
 * made-up link cannot add lines to the report.
 */
export function pagePath(raw: string, guides: ReadonlySet<string> = new Set()): string {
  const path = (raw.split(/[?#]/)[0] ?? '').slice(0, 200).replace(/\/+$/, '') || '/';
  if (path === '/') return '/';
  if (`${path}/` === RACE_PAGE) return RACE_PAGE;
  if (/^\/r\/[^/]+$/.test(path)) return '/r/*';
  if (/^\/i\/[^/]+$/.test(path)) return '/i/*';
  if (/^\/m\/[^/]+\/replay$/.test(path)) return '/m/*/replay';
  if (APP_PAGES.has(path) || RACE_STEPS.includes(path)) return path;
  if (path.startsWith(AD)) {
    const place = path.slice(AD.length);
    return APP_ADS.has(place) || guides.has(place) ? path : '(otra)';
  }
  if (guides.has(path.slice(1))) return `${path}/`;
  return '(otra)';
}

/** The site a visitor came from, without the page or the query: `instagram.com`. */
export function referrerHost(raw: string | undefined, siteHost: string): string {
  if (!raw) return '';
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^www\./, '');
    return host === siteHost.replace(/^www\./, '') ? '' : host.slice(0, 100);
  } catch {
    return '';
  }
}

/** Networks by the name used in our links (`?utm_source=` or the short `?r=`) and by their sites. */
const NETWORKS: [name: string, tag: RegExp, host: RegExp, app?: RegExp][] = [
  ['instagram', /^(ig|instagram)/, /(^|\.)instagram\.com$/, /Instagram/],
  ['tiktok', /^(tt|tiktok)/, /(^|\.)tiktok\.com$/, /musical_ly|BytedanceWebview|TikTok/i],
  ['whatsapp', /^(w|wa|wsp|whatsapp)$/, /(^|\.)(whatsapp\.com|wa\.me)$/, /WhatsApp/],
  ['youtube', /^(yt|youtube)/, /(^|\.)(youtube\.com|youtu\.be)$/],
  ['x', /^(x|tw|twitter)$/, /^(t\.co|x\.com|(.+\.)?twitter\.com)$|^com\.twitter\./, /Twitter/],
  ['facebook', /^(fb|facebook)/, /(^|\.)facebook\.com$/, /FBAN|FBAV/],
  ['google', /^google$/, /(^|\.)google\.[a-z.]+$|^com\.google\./],
];

/**
 * Where a visitor came from: the network when it can be told, else the site's host. The apps of
 * Instagram or TikTok open links without a referrer, but their built-in browsers say who they are.
 */
export function trafficSource(
  hit: { referrer?: string | undefined; source?: string | undefined; userAgent?: string },
  siteHost: string,
): string {
  const tag = hit.source?.toLowerCase();
  const host = referrerHost(hit.referrer, siteHost);
  const from =
    (tag && NETWORKS.find(([, t]) => t.test(tag))) ||
    (host && NETWORKS.find(([, , h]) => h.test(host)));
  if (from) return from[0];
  if (host) return host;
  return NETWORKS.find(([, , , app]) => app?.test(hit.userAgent ?? ''))?.[0] ?? '';
}

const byDay = <T extends { day: string }>(rows: T[]) => new Map(rows.map((r) => [r.day, r]));

export class StatsService {
  constructor(
    private readonly ctx: Ctx,
    private readonly opts: { secret: string; siteHost: string; guides: ReadonlySet<string> },
  ) {}

  /**
   * Counts one page view. The address and browser are only used to tell visitors apart within
   * the same day: what is stored is a keyed hash of them and the date, never the values.
   * Returns false when the view is not counted (a crawler or a script).
   */
  async hit(input: {
    path: string;
    referrer?: string | undefined;
    /** The tag of the link, `?utm_source=` or `?r=`. */
    source?: string | undefined;
    ip: string;
    userAgent: string;
  }): Promise<boolean> {
    if (!input.userAgent || BOT.test(input.userAgent)) return false;
    const day = statsDay(this.ctx.now());
    const visitor = createHmac('sha256', this.opts.secret)
      .update(`${day}|${input.ip}|${input.userAgent}`)
      .digest('base64url')
      .slice(0, 22);
    await this.ctx.db
      .insert(pageView)
      .values({
        day,
        visitor,
        path: pagePath(input.path, this.opts.guides),
        referrer: trafficSource(input, this.opts.siteHost),
      })
      .onConflictDoUpdate({
        target: [pageView.day, pageView.visitor, pageView.path],
        set: {
          views: sql`${pageView.views} + 1`,
          referrer: sql`case when ${pageView.referrer} = '' then excluded.referrer else ${pageView.referrer} end`,
        },
        setWhere: lt(pageView.views, MAX_VIEWS_PER_PAGE),
      });
    return true;
  }

  /** Visits and play for the last `days` days, today included, oldest first. */
  async report(days: number): Promise<StatsReport> {
    const db = this.ctx.db;
    const now = this.ctx.now();
    const dayList = Array.from({ length: days }, (_, i) =>
      statsDay(now - (days - 1 - i) * 86_400_000),
    );
    const from = dayList[0] ?? statsDay(now);

    const userDay = sql<string>`((${user.createdAt} at time zone 'UTC') at time zone ${TZ})::date::text`;
    const matchDay = sql<string>`(${match.startedAt} at time zone ${TZ})::date::text`;

    const [
      views,
      users,
      matches,
      players,
      pages,
      referrers,
      userTotals,
      matchTotals,
      race,
      raceVisitors,
      ads,
    ] = await Promise.all([
      db
        .select({
          day: pageView.day,
          // Steps inside the game and clicks on ads are not pages.
          views: sql<number>`coalesce(sum(${pageView.views}) filter (where ${notInArray(pageView.path, RACE_STEPS)} and not ${isAd}), 0)::int`,
          visitors: sql<number>`count(distinct ${pageView.visitor})::int`,
        })
        .from(pageView)
        .where(gte(pageView.day, from))
        .groupBy(pageView.day),
      db
        .select({
          day: userDay,
          guests: sql<number>`count(*) filter (where ${user.isAnonymous})::int`,
          signups: sql<number>`count(*) filter (where not coalesce(${user.isAnonymous}, false))::int`,
        })
        .from(user)
        .where(sql`${userDay} >= ${from}`)
        .groupBy(sql`1`),
      db
        .select({
          day: matchDay,
          matches: sql<number>`count(*)::int`,
          finished: sql<number>`count(*) filter (where ${match.status} = 'finished')::int`,
        })
        .from(match)
        .where(sql`${matchDay} >= ${from}`)
        .groupBy(sql`1`),
      // The lineup is a JSON list with one entry per seat; bots have no user.
      db
        .select({
          day: matchDay,
          players: sql<number>`count(distinct seat_entry ->> 'userId')::int`,
        })
        .from(sql`${match} cross join lateral jsonb_array_elements(${match.lineup}) as seat_entry`)
        .where(sql`${matchDay} >= ${from}`)
        .groupBy(sql`1`),
      db
        .select({
          path: pageView.path,
          views: sql<number>`sum(${pageView.views})::int`,
          visitors: sql<number>`count(distinct (${pageView.day}, ${pageView.visitor}))::int`,
        })
        .from(pageView)
        .where(and(gte(pageView.day, from), notInArray(pageView.path, RACE_STEPS), not(isAd)))
        .groupBy(pageView.path)
        .orderBy(desc(sql`3`))
        .limit(20),
      db
        .select({
          referrer: pageView.referrer,
          visitors: sql<number>`count(distinct (${pageView.day}, ${pageView.visitor}))::int`,
        })
        .from(pageView)
        .where(sql`${pageView.day} >= ${from} and ${ne(pageView.referrer, '')}`)
        .groupBy(pageView.referrer)
        .orderBy(desc(sql`2`))
        .limit(20),
      db
        .select({
          accounts: sql<number>`count(*) filter (where not coalesce(${user.isAnonymous}, false))::int`,
          guests: sql<number>`count(*) filter (where ${user.isAnonymous})::int`,
        })
        .from(user),
      db.select({ matches: sql<number>`count(*)::int` }).from(match),
      db
        .select({
          path: pageView.path,
          times: sql<number>`sum(${pageView.views})::int`,
          visitors: sql<number>`count(distinct (${pageView.day}, ${pageView.visitor}))::int`,
        })
        .from(pageView)
        .where(and(gte(pageView.day, from), inArray(pageView.path, [RACE_PAGE, ...RACE_STEPS])))
        .groupBy(pageView.path),
      // One row per person and day: the steps carry no referrer, only the page they landed on.
      db
        .select({
          source: sql<string>`coalesce(max(${pageView.referrer}), '')`,
          raced: sql<boolean>`bool_or(${inArray(pageView.path, RACED)})`,
          finished: sql<boolean>`bool_or(${pageView.path} = ${FINISHED})`,
        })
        .from(pageView)
        .where(gte(pageView.day, from))
        .groupBy(pageView.day, pageView.visitor)
        .having(sql`bool_or(${pageView.path} = ${RACE_PAGE})`),
      db
        .select({
          path: pageView.path,
          clicks: sql<number>`sum(${pageView.views})::int`,
          visitors: sql<number>`count(distinct (${pageView.day}, ${pageView.visitor}))::int`,
        })
        .from(pageView)
        .where(and(gte(pageView.day, from), isAd))
        .groupBy(pageView.path)
        .orderBy(desc(sql`2`)),
    ]);

    const sources = new Map<string, StatsReport['raceSources'][number]>();
    for (const r of raceVisitors) {
      // Older rows keep the host as it came.
      const source = r.source && trafficSource({ referrer: `https://${r.source}` }, '');
      const row = sources.get(source || r.source) ?? {
        source: source || r.source,
        opened: 0,
        raced: 0,
        finished: 0,
      };
      row.opened += 1;
      row.raced += Number(r.raced);
      row.finished += Number(r.finished);
      sources.set(row.source, row);
    }

    const v = byDay(views);
    const u = byDay(users);
    const m = byDay(matches);
    const p = byDay(players);
    return {
      timeZone: STATS_TIME_ZONE,
      days: dayList.map((day) => ({
        day,
        views: v.get(day)?.views ?? 0,
        visitors: v.get(day)?.visitors ?? 0,
        guests: u.get(day)?.guests ?? 0,
        signups: u.get(day)?.signups ?? 0,
        matches: m.get(day)?.matches ?? 0,
        finished: m.get(day)?.finished ?? 0,
        players: p.get(day)?.players ?? 0,
      })),
      pages,
      referrers,
      race: [RACE_PAGE, ...RACE_STEPS].map((path) => {
        const row = race.find((r) => r.path === path);
        return { path, times: row?.times ?? 0, visitors: row?.visitors ?? 0 };
      }),
      ads: ads.map(({ path, ...ad }) => ({ place: path.slice(AD.length), ...ad })),
      raceSources: [...sources.values()].toSorted((a, b) => b.opened - a.opened).slice(0, 20),
      totals: {
        accounts: userTotals[0]?.accounts ?? 0,
        guests: userTotals[0]?.guests ?? 0,
        matches: matchTotals[0]?.matches ?? 0,
      },
    };
  }
}
