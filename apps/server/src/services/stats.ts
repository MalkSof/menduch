import { createHmac } from 'node:crypto';
import { and, desc, eq, gte, inArray, lt, min, not, sql, type SQL } from 'drizzle-orm';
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
  /** Different people who opened the site, and who started a match of any game. */
  visitors: number;
  players: number;
  /** Matches started, of any game. */
  matches: number;
  /** Accounts created. */
  signups: number;
}

/** What people did in one game. People are counted once a day. */
export interface StatsGame {
  /** The folder of its page (`ping-pong`), or the id of a game of the tables (`truco`). */
  id: string;
  /** People who opened its page; null for the games of the tables, which share one. */
  opened: number | null;
  /** People who started a match, and who got to the end of one. */
  players: number;
  finished: number;
  matches: number;
  /** Matches between two people or more. */
  withFriends: number;
  /** Results sent to a friend by link, and links like those that were opened. */
  daresSent: number;
  daresOpened: number;
  /** Videos of somebody playing that were made, and shared or saved. */
  videos: number;
  videosShared: number;
  /** What they answered at the end of a match, by answer (`opina-bien`: 3). */
  opinions: Record<string, number>;
}

export interface StatsReport {
  timeZone: string;
  days: StatsDay[];
  /** The same number of days, right before these. */
  previous: Omit<StatsDay, 'day'>;
  games: StatsGame[];
  /** First day with a match counted in the games other than the races, truco and chess. */
  playsSince: string | null;
  pages: { path: string; views: number; visitors: number }[];
  /** Where people came from, and how many of them started a match in a game with its own page. */
  sources: { source: string; visitors: number; players: number }[];
  /** The racing game step by step: opened, loaded, raced, finished; and advertiser interest. */
  race: { path: string; times: number; visitors: number }[];
  /** Clicks on MalkaDigital's ads, by the page or the part of the app that shows them. */
  ads: { place: string; clicks: number; visitors: number }[];
  /** Since the site opened. */
  totals: { accounts: number; guests: number; matches: number };
}

/** `2026-12-06` for a moment in time, in the site's time zone. */
export function statsDay(at: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: STATS_TIME_ZONE }).format(new Date(at));
}

/** Screens of the app that are counted under their own address. */
const APP_PAGES = new Set(['/truco', '/rankings', '/login', '/agents', '/consent', '/admin']);

/** English pages of games whose folder has another name. The dashboard has one row per game. */
const ENGLISH_GAMES: Partial<Record<string, string>> = {
  soccer: 'futbol',
  dance: 'baile',
  boxing: 'boxeo',
  basketball: 'basquet',
  tennis: 'tenis',
  fencing: 'esgrima',
};

/** The same names the other way round. */
export const ENGLISH_FOLDERS: Partial<Record<string, string>> = Object.fromEntries(
  Object.entries(ENGLISH_GAMES).map(([en, es]) => [es, en]),
);

/** What people do inside the racing game, which is one page: it reports each step as an address. */
const RACE_PAGE = '/vuelta-portena/';
const RACE_PAGE_EN = '/en/vuelta-portena/';
const RACE_STEPS = [
  '/vuelta-portena/listo',
  '/vuelta-portena/carrera',
  // A race with friends: whoever made the room, and everybody else in it.
  '/vuelta-portena/carrera-con-amigos',
  '/vuelta-portena/carrera-invitado',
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

/**
 * What the other games report from public/comun/cuenta.js, as `/<game>/<step>`: a match alone, one
 * with a friend or with a stranger, the other side of that same match, and getting to the end.
 */
const GAME_STEPS = ['jugo', 'con-amigo', 'online', 'invitado', 'termino'];
/** A dare by link, from public/comun/reto.js: sent, opened by the friend, and played by them. */
const DARE_STEPS = ['reto', 'reto-abierto', 'reto-jugado'];
/** From public/comun/video.js. Only that there was one: the video never leaves the device. */
const VIDEO_STEPS = ['video', 'video-compartido'];
/**
 * What people think of a game, from public/comun/opinion.js: whether they liked it, and what they
 * would change. Always one of these answers, never something written.
 */
const OPINION_STEPS = [
  'opina-bien',
  'opina-maso',
  'opina-mal',
  'pide-facil',
  'pide-dificil',
  'pide-explicar',
  'pide-andar',
  'pide-mas',
  'pide-nada',
];
/** Truco is a screen of the app, without a folder: its matches come from the tables. */
const isGameAt = (game: string, step: string, guides: ReadonlySet<string>) =>
  DARE_STEPS.includes(step)
    ? guides.has(game) || game === 'truco'
    : [...GAME_STEPS, ...VIDEO_STEPS, ...OPINION_STEPS].includes(step) && guides.has(game);
const isDareStep = sql`${pageView.path} ~ ${`^/[^/]+/(${DARE_STEPS.join('|')})$`}`;
const isGameStep = sql`${pageView.path} ~ ${`^/[^/]+/(${[...GAME_STEPS, ...VIDEO_STEPS, ...OPINION_STEPS].join('|')})$`}`;
const isStep = sql`(${inArray(pageView.path, RACE_STEPS)} or ${isGameStep} or ${isDareStep})`;

/** The game's folder, the Spanish one also for its English page. */
const englishFolder = sql`split_part(${pageView.path}, '/', 3)`;
const folder = sql<string>`case when ${pageView.path} like '/en/%' then case ${englishFolder} ${sql.raw(
  Object.entries(ENGLISH_GAMES)
    .map(([en, es]) => `when '${en}' then '${es}'`)
    .join(' '),
)} else ${englishFolder} end else split_part(${pageView.path}, '/', 2) end`;
const step = sql`split_part(${pageView.path}, '/', 3)`;
/** Steps that mean that somebody is playing. */
const isPlay = sql`(${isStep} and ${step} in ('jugo', 'con-amigo', 'online', 'invitado', 'carrera', 'carrera-con-amigos', 'carrera-invitado'))`;
/** The ones that open a match: the friend's side is the same match again. */
const isMatch = sql`(${isStep} and ${step} in ('jugo', 'con-amigo', 'online', 'carrera', 'carrera-con-amigos'))`;
const isWithFriend = sql`(${isStep} and ${step} in ('con-amigo', 'carrera-con-amigos'))`;
/** Dares sent and opened; the races have had theirs for longer. */
const isDareSent = sql`(${isStep} and ${step} in ('reto', 'compartir'))`;
const isDareOpened = sql`(${isStep} and ${step} = 'reto-abierto')`;
const isVideo = sql`(${isStep} and ${step} = 'video')`;
const isVideoShared = sql`(${isStep} and ${step} = 'video-compartido')`;
const isEnd = sql`(${isStep} and ${step} in ('termino', 'llegada'))`;
/** Opening the English page of the races counts as the first step too. */
const racePath = sql<string>`case ${pageView.path} when ${sql.raw(`'${RACE_PAGE_EN}' then '${RACE_PAGE}'`)} else ${pageView.path} end`;
/** Different people: the visitor is another one every day. */
const people = sql<number>`count(distinct (${pageView.day}, ${pageView.visitor}))::int`;
const peopleWho = (what: SQL) =>
  sql<number>`(count(distinct (${pageView.day}, ${pageView.visitor})) filter (where ${what}))::int`;
const timesOf = (what: SQL) =>
  sql<number>`coalesce(sum(${pageView.views}) filter (where ${what}), 0)::int`;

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
  if (/^\/en(?:\/|$)/.test(path)) return englishPath(path, guides);
  if (`${path}/` === RACE_PAGE) return RACE_PAGE;
  if (/^\/r\/[^/]+$/.test(path)) return '/r/*';
  if (/^\/i\/[^/]+$/.test(path)) return '/i/*';
  if (/^\/m\/[^/]+\/replay$/.test(path)) return '/m/*/replay';
  if (APP_PAGES.has(path) || RACE_STEPS.includes(path)) return path;
  if (path.startsWith(AD)) {
    const place = path.slice(AD.length);
    return APP_ADS.has(place) || guides.has(place) ? path : '(otra)';
  }
  const [, game = '', did = '', more] = path.split('/');
  if (more === undefined && isGameAt(game, did, guides)) return path;
  if (guides.has(path.slice(1))) return `${path}/`;
  return '(otra)';
}

/** English pages keep their own address; what people do in a game goes with the Spanish ones. */
function englishPath(path: string, guides: ReadonlySet<string>): string {
  if (guides.has(path.slice(1))) return `${path}/`;
  const [, , game = '', did = '', more] = path.split('/');
  const spanish = ENGLISH_GAMES[game] ?? game;
  if (
    more === undefined &&
    isGameAt(spanish, did, new Set([guides.has(`en/${game}`) ? spanish : '']))
  )
    return `/${spanish}/${did}`;
  const same = path.startsWith(`/en${AD}`) ? '(otra)' : pagePath(path.slice(3));
  return same === '(otra)' || RACE_STEPS.includes(same) ? same : `/en${same}`;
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
    // Twice as many: the first half is what the last days are compared with.
    const dayList = Array.from({ length: days * 2 }, (_, i) =>
      statsDay(now - (days * 2 - 1 - i) * 86_400_000),
    );
    const from = dayList[days] ?? statsDay(now);
    const before = dayList[0] ?? from;
    const inRange = gte(pageView.day, from);

    const userDay = sql<string>`((${user.createdAt} at time zone 'UTC') at time zone ${TZ})::date::text`;
    const matchDay = sql<string>`(${match.startedAt} at time zone ${TZ})::date::text`;
    // The lineup is a JSON list with one entry per seat; bots have no user.
    const seats = sql`${match} cross join lateral jsonb_array_elements(${match.lineup}) as seat_entry`;
    const seated = sql`seat_entry ->> 'userId'`;
    const humans = sql`(select count(distinct seat ->> 'userId') from jsonb_array_elements(${match.lineup}) as seat)`;

    const [
      visits,
      users,
      tableMatches,
      tablePlayers,
      gamePages,
      tables,
      tablePeople,
      since,
      pages,
      visitors,
      userTotals,
      matchTotals,
      race,
      ads,
    ] = await Promise.all([
      db
        .select({
          day: pageView.day,
          visitors: people,
          players: peopleWho(isPlay),
          matches: timesOf(isMatch),
        })
        .from(pageView)
        .where(gte(pageView.day, before))
        .groupBy(pageView.day),
      db
        .select({
          day: userDay,
          signups: sql<number>`count(*) filter (where not coalesce(${user.isAnonymous}, false))::int`,
        })
        .from(user)
        .where(sql`${userDay} >= ${before}`)
        .groupBy(sql`1`),
      db
        .select({ day: matchDay, matches: sql<number>`count(*)::int` })
        .from(match)
        .where(sql`${matchDay} >= ${before}`)
        .groupBy(sql`1`),
      db
        .select({ day: matchDay, players: sql<number>`count(distinct ${seated})::int` })
        .from(seats)
        .where(sql`${matchDay} >= ${before}`)
        .groupBy(sql`1`),
      // Every page with a folder; the games are the ones the dashboard knows by name.
      db
        .select({
          id: folder,
          opened: peopleWho(not(isStep)),
          players: peopleWho(isPlay),
          finished: peopleWho(isEnd),
          matches: timesOf(isMatch),
          withFriends: timesOf(isWithFriend),
          daresSent: timesOf(isDareSent),
          daresOpened: timesOf(isDareOpened),
          videos: timesOf(isVideo),
          videosShared: timesOf(isVideoShared),
          opinions: sql<Record<string, number>>`json_build_object(${sql.join(
            OPINION_STEPS.map(
              (s) => sql`${sql.raw(`'${s}'`)}, ${timesOf(sql`(${isStep} and ${step} = ${s})`)}`,
            ),
            sql`, `,
          )})`,
        })
        .from(pageView)
        .where(and(inRange, sql`${pageView.path} like '/%/%'`, not(isAd)))
        .groupBy(sql`1`),
      db
        .select({
          id: match.gameId,
          matches: sql<number>`count(*)::int`,
          withFriends: sql<number>`(count(*) filter (where ${humans} > 1))::int`,
        })
        .from(match)
        .where(sql`${matchDay} >= ${from}`)
        .groupBy(match.gameId),
      db
        .select({
          id: sql<string>`${match.gameId}`,
          players: sql<number>`count(distinct (${matchDay}, ${seated}))::int`,
          finished: sql<number>`(count(distinct (${matchDay}, ${seated})) filter (where ${eq(match.status, 'finished')}))::int`,
        })
        .from(seats)
        .where(sql`${matchDay} >= ${from} and ${seated} is not null`)
        .groupBy(match.gameId),
      db
        .select({ day: min(pageView.day) })
        .from(pageView)
        .where(isGameStep),
      db
        .select({
          path: pageView.path,
          views: sql<number>`sum(${pageView.views})::int`,
          visitors: people,
        })
        .from(pageView)
        .where(and(inRange, not(isStep), not(isAd)))
        .groupBy(pageView.path)
        .orderBy(desc(sql`3`))
        .limit(20),
      // One row per person and day: the steps carry no referrer, only the page they landed on.
      db
        .select({
          source: sql<string>`coalesce(max(${pageView.referrer}), '')`,
          played: sql<boolean>`bool_or(${isPlay})`,
        })
        .from(pageView)
        .where(inRange)
        .groupBy(pageView.day, pageView.visitor),
      db
        .select({
          accounts: sql<number>`count(*) filter (where not coalesce(${user.isAnonymous}, false))::int`,
          guests: sql<number>`count(*) filter (where ${user.isAnonymous})::int`,
        })
        .from(user),
      db.select({ matches: sql<number>`count(*)::int` }).from(match),
      db
        .select({
          path: racePath,
          times: sql<number>`sum(${pageView.views})::int`,
          visitors: people,
        })
        .from(pageView)
        .where(and(inRange, inArray(pageView.path, [RACE_PAGE, RACE_PAGE_EN, ...RACE_STEPS])))
        .groupBy(racePath),
      db
        .select({
          path: pageView.path,
          clicks: sql<number>`sum(${pageView.views})::int`,
          visitors: people,
        })
        .from(pageView)
        .where(and(inRange, isAd))
        .groupBy(pageView.path)
        .orderBy(desc(sql`2`)),
    ]);

    const sources = new Map<string, StatsReport['sources'][number]>();
    for (const v of visitors) {
      // Older rows keep the host as it came.
      const source =
        (v.source && trafficSource({ referrer: `https://${v.source}` }, '')) || v.source;
      const row = sources.get(source) ?? { source, visitors: 0, players: 0 };
      row.visitors += 1;
      row.players += Number(v.played);
      sources.set(source, row);
    }

    const all = dayList.map((day): StatsDay => {
      const visit = visits.find((v) => v.day === day);
      return {
        day,
        visitors: visit?.visitors ?? 0,
        // Whoever plays both at a table and in a game with its own page counts in each.
        players: (visit?.players ?? 0) + (tablePlayers.find((p) => p.day === day)?.players ?? 0),
        matches: (visit?.matches ?? 0) + (tableMatches.find((m) => m.day === day)?.matches ?? 0),
        signups: users.find((u) => u.day === day)?.signups ?? 0,
      };
    });
    const previous = { visitors: 0, players: 0, matches: 0, signups: 0 };
    for (const d of all.slice(0, days)) {
      previous.visitors += d.visitors;
      previous.players += d.players;
      previous.matches += d.matches;
      previous.signups += d.signups;
    }

    return {
      timeZone: STATS_TIME_ZONE,
      days: all.slice(days),
      previous,
      games: [
        // Truco is there only for its dares: the rest comes from its tables.
        ...gamePages.filter((g) => !tables.some((t) => t.id === g.id)),
        ...tables.map((t) => {
          const who = tablePeople.find((p) => p.id === t.id);
          const dares = gamePages.find((g) => g.id === t.id);
          return {
            ...t,
            daresSent: dares?.daresSent ?? 0,
            daresOpened: dares?.daresOpened ?? 0,
            videos: 0,
            videosShared: 0,
            opinions: {},
            opened: null,
            players: who?.players ?? 0,
            finished: who?.finished ?? 0,
          };
        }),
      ],
      playsSince: since[0]?.day ?? null,
      pages,
      sources: [...sources.values()].toSorted((a, b) => b.visitors - a.visitors).slice(0, 20),
      race: [RACE_PAGE, ...RACE_STEPS].map((path) => {
        const row = race.find((r) => r.path === path);
        return { path, times: row?.times ?? 0, visitors: row?.visitors ?? 0 };
      }),
      ads: ads.map(({ path, ...ad }) => ({ place: path.slice(AD.length), ...ad })),
      totals: {
        accounts: userTotals[0]?.accounts ?? 0,
        guests: userTotals[0]?.guests ?? 0,
        matches: matchTotals[0]?.matches ?? 0,
      },
    };
  }
}
