import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { getConnInfo } from '@hono/node-server/conninfo';
import { serveStatic } from '@hono/node-server/serve-static';
import { DARE_GAMES } from './dare.js';
import { ENGLISH_FOLDERS } from '../services/stats.js';
import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { etag } from 'hono/etag';
import { RateLimiter } from '../mcp/rate-limit.js';
import {
  barrioBoardInput,
  barrioFinishInput,
  raceBoardInput,
  raceGhostInput,
  raceRankInput,
  raceScoreInput,
} from '../services/race-scores.js';
import { HTTPException } from 'hono/http-exception';
import { z, ZodError } from 'zod';
import { PERSONALITIES } from '@menduch/engines';
import type { Auth, AuthUser } from '../auth.js';
import type { Ctx } from '../context.js';
import { adminEmails, webOrigins, type Env } from '../env.js';
import { AppError, notFound } from '../errors.js';
import type { Services } from '../services/index.js';
import { createRoomInput, joinRoomInput } from '../services/rooms.js';
import { coachNoteInput } from '../services/coach.js';
import { chatInput, signalInput } from '../services/table-talk.js';
import { createAgentInput } from '../services/agents.js';
import { mountMcp } from '../mcp/route.js';
import { PERSONAL_TOKEN_PREFIX } from '../auth.js';
import {
  classifyPath,
  renderDare,
  renderRaceInvite,
  renderRaceRecords,
  renderShell,
  staticPageDirs,
  withoutTrailingSlash,
  type Lang,
} from './web-shell.js';

type Vars = { user: AuthUser | null };
type C = Context<{ Variables: Vars }>;

function requireUser(c: C): AuthUser {
  const u = c.get('user');
  if (!u) throw new AppError(401, 'unauthorized', 'Sign in required');
  return u;
}

async function body<T extends z.ZodType>(c: C, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await c.req.json();
  } catch {
    json = {};
  }
  return schema.parse(json);
}

/**
 * The visitor's address as the CDN saw it. CloudFront appends it to X-Forwarded-For, so the last
 * entry is the one a client cannot forge.
 */
function clientIp(c: C): string {
  const forwarded = c.req.header('x-forwarded-for');
  if (forwarded) return forwarded.split(',').at(-1)?.trim() ?? '';
  try {
    return getConnInfo(c).remote.address ?? '';
  } catch {
    return '';
  }
}

const seatParam = z.coerce.number().int().min(0);
const hitInput = z.object({
  path: z.string().max(300),
  referrer: z.string().max(2000).optional(),
  source: z.string().max(60).optional().catch(undefined),
});
const statsDays = z.coerce.number().int().min(1).max(90).default(30);
const dial = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const playbookInput = z.object({ bluff: dial, aggression: dial, voice: z.enum(PERSONALITIES) });

export function createApp(deps: { ctx: Ctx; auth: Auth; services: Services; env: Env }) {
  const { auth, services, ctx, env } = deps;
  const app = new Hono<{ Variables: Vars }>();

  // Baseline browser protections on every response. Nothing here limits which sites may open
  // ours in a new window: OAuth clients open the consent screen from their own origin.
  app.use('*', async (c, next) => {
    await next();
    c.res.headers.set('Strict-Transport-Security', 'max-age=31536000');
    c.res.headers.set('X-Content-Type-Options', 'nosniff');
    c.res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    c.res.headers.set('X-Frame-Options', 'SAMEORIGIN');
  });

  // Only traffic coming through the CDN/WAF (see ORIGIN_SECRET).
  if (env.ORIGIN_SECRET) {
    const secret = env.ORIGIN_SECRET;
    app.use('*', async (c, next) => {
      if (c.req.path === '/api/health' || c.req.header('x-origin-secret') === secret) {
        await next();
        return;
      }
      return c.json({ error: { code: 'forbidden', message: 'Direct access is not allowed' } }, 403);
    });
  }

  app.use(
    '/api/*',
    cors({
      origin: webOrigins(env),
      credentials: true,
      allowHeaders: ['Content-Type', 'Authorization'],
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    }),
  );

  app.on(['GET', 'POST'], '/api/auth/*', (c) => auth.handler(c.req.raw));

  // MCP endpoint + OAuth discovery (before the session middleware, bearer auth only).
  mountMcp(app, { ctx, auth, services, env });

  app.use('/api/*', async (c, next) => {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    c.set('user', session?.user ?? null);
    await next();
  });

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json({ error: { code: err.code, message: err.message } }, err.status);
    }
    if (err instanceof ZodError) {
      return c.json(
        { error: { code: 'validation_error', message: 'Invalid request', issues: err.issues } },
        400,
      );
    }
    if (err instanceof HTTPException) return err.getResponse();
    console.error('[http] unhandled error', err);
    return c.json({ error: { code: 'internal', message: 'Internal server error' } }, 500);
  });

  // ---------- meta ----------
  /** `version` is the commit the image was built from: a deploy checks that it is the right one. */
  app.get('/api/health', (c) => c.json({ ok: true, version: env.MENDUCH_VERSION ?? null }));
  /** What the web needs to know about this deployment. */
  app.get('/api/config', (c) =>
    c.json({
      google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      houseThinkMs: env.HOUSE_AI_THINK_MS,
    }),
  );

  app.get('/api/games', (c) =>
    c.json(
      ctx.registry.ids().map((id) => {
        const e = ctx.registry.get(id);
        return {
          id,
          seatCounts: e.seatCounts,
          defaultConfig: Object.fromEntries(
            e.seatCounts.map((n: number) => [n, e.defaultConfig(n) as unknown]),
          ),
        };
      }),
    ),
  );

  app.get('/api/games/:id/rules', (c) => {
    const id = c.req.param('id');
    if (!ctx.registry.has(id)) throw notFound('Game');
    const locale = c.req.query('locale') === 'en' ? 'en' : 'es';
    return c.text(ctx.registry.get(id).rules(locale));
  });

  // ---------- me & agents ----------
  app.get('/api/me', (c) => c.json({ user: c.get('user') }));
  app.get('/api/me/agents', async (c) => c.json(await services.agents.list(requireUser(c).id)));
  app.post('/api/me/agents', async (c) =>
    c.json(await services.agents.create(requireUser(c).id, await body(c, createAgentInput)), 201),
  );
  /** Issue a personal access token for a headless runner. Shown once. */
  app.post('/api/me/agents/:id/token', async (c) => {
    const u = requireUser(c);
    const agents = await services.agents.list(u.id);
    const a = agents.find((x) => x.id === c.req.param('id'));
    if (!a || a.status !== 'active') throw notFound('Agent');
    const created = await auth.api.createApiKey({
      body: {
        userId: u.id,
        name: `menduch:${a.name}`,
        prefix: PERSONAL_TOKEN_PREFIX,
        metadata: { agentId: a.id },
      },
    });
    return c.json({ token: created.key, agentId: a.id }, 201);
  });
  app.delete('/api/me/agents/:id', async (c) =>
    c.json(await services.agents.revoke(requireUser(c).id, c.req.param('id'))),
  );

  // ---------- rooms ----------
  app.get('/api/rooms', async (c) => {
    const gameId = c.req.query('game');
    return c.json(await services.rooms.listPublic(gameId ? { gameId } : {}));
  });
  app.post('/api/rooms', async (c) =>
    c.json(await services.rooms.create(requireUser(c).id, await body(c, createRoomInput)), 201),
  );
  app.get('/api/rooms/:id', async (c) =>
    c.json(await services.rooms.get(c.req.param('id'), c.get('user')?.id ?? null)),
  );
  app.get('/api/invite/:code', async (c) =>
    c.json(await services.rooms.getByInvite(c.req.param('code'), c.get('user')?.id ?? null)),
  );
  app.post('/api/rooms/:id/join', async (c) =>
    c.json(
      await services.rooms.join(requireUser(c).id, c.req.param('id'), await body(c, joinRoomInput)),
    ),
  );
  app.post('/api/rooms/:id/bot', async (c) => {
    const { seat } = await body(c, z.object({ seat: z.number().int().min(0).optional() }));
    return c.json(await services.rooms.addBot(requireUser(c).id, c.req.param('id'), seat));
  });
  app.post('/api/rooms/:id/leave', async (c) => {
    const { seat } = await body(c, z.object({ seat: z.number().int().min(0) }));
    return c.json(await services.rooms.leave(requireUser(c).id, c.req.param('id'), seat));
  });
  app.post('/api/rooms/:id/start', async (c) =>
    c.json(await services.matches.start(requireUser(c).id, c.req.param('id')), 201),
  );
  app.post('/api/rooms/:id/seats/:seat/personality', async (c) => {
    const { personality } = await body(c, z.object({ personality: z.string() }));
    return c.json(
      await services.rooms.setPersonality(
        requireUser(c).id,
        c.req.param('id'),
        seatParam.parse(c.req.param('seat')),
        personality,
      ),
    );
  });
  app.post('/api/rooms/:id/seats/:seat/mode', async (c) => {
    const { mode } = await body(c, z.object({ mode: z.enum(['human', 'agent', 'house_ai']) }));
    return c.json(
      await services.rooms.setSeatMode(
        requireUser(c).id,
        c.req.param('id'),
        seatParam.parse(c.req.param('seat')),
        mode,
      ),
    );
  });

  /** "Charla técnica": hand your seat to the house AI with a game plan. */
  app.post('/api/rooms/:id/seats/:seat/house', async (c) => {
    const { playbook } = await body(c, z.object({ playbook: playbookInput }));
    return c.json(
      await services.rooms.setHouseAi(
        requireUser(c).id,
        c.req.param('id'),
        seatParam.parse(c.req.param('seat')),
        playbook,
      ),
    );
  });

  // ---------- chat & coach ----------
  app.get('/api/rooms/:id/chat', async (c) => {
    await services.rooms.get(c.req.param('id'), c.get('user')?.id ?? null);
    return c.json(await services.talk.recentChat(c.req.param('id')));
  });
  app.post('/api/rooms/:id/chat', async (c) => {
    const u = requireUser(c);
    return c.json(
      await services.talk.say(
        { kind: 'user', userId: u.id },
        c.req.param('id'),
        await body(c, chatInput),
      ),
      201,
    );
  });
  app.get('/api/rooms/:id/coach-notes', async (c) => {
    const u = requireUser(c);
    const seat = seatParam.parse(c.req.query('seat'));
    await services.rooms.ownedSeat(u.id, c.req.param('id'), seat);
    return c.json(await services.coach.current(c.req.param('id'), seat));
  });
  app.post('/api/rooms/:id/coach-notes', async (c) =>
    c.json(
      await services.coach.add(requireUser(c).id, c.req.param('id'), await body(c, coachNoteInput)),
      201,
    ),
  );

  // ---------- matches ----------
  /** Snapshot for `?seat=N` (must be yours) or the spectator view. */
  app.get('/api/matches/:id', async (c) => {
    const matchId = c.req.param('id');
    const seatQ = c.req.query('seat');
    const m = await services.matches.row(matchId);
    const viewer = c.get('user')?.id ?? null;
    await services.rooms.get(m.roomId, viewer); // visibility check
    if (seatQ === undefined) return c.json(await services.matches.snapshot(matchId, null));
    const seat = seatParam.parse(seatQ);
    await services.rooms.ownedSeat(requireUser(c).id, m.roomId, seat);
    return c.json(await services.matches.snapshot(matchId, seat));
  });
  app.post('/api/matches/:id/moves', async (c) => {
    const u = requireUser(c);
    const input = await body(
      c,
      z.object({
        seat: z.number().int().min(0),
        move: z.union([z.string(), z.record(z.string(), z.unknown())]),
      }),
    );
    const result = await services.matches.submitMove(
      c.req.param('id'),
      { kind: 'user', userId: u.id },
      input.seat,
      input.move,
    );
    return c.json(result);
  });
  app.get('/api/matches/:id/replay', async (c) => {
    const m = await services.matches.row(c.req.param('id'));
    await services.rooms.get(m.roomId, c.get('user')?.id ?? null);
    return c.json(await services.matches.replayLog(m.id));
  });
  app.get('/api/matches/:id/signals', async (c) => {
    const u = requireUser(c);
    const seat = seatParam.parse(c.req.query('seat'));
    const m = await services.matches.row(c.req.param('id'));
    await services.rooms.ownedSeat(u.id, m.roomId, seat);
    return c.json(await services.talk.signals(m.id, seat));
  });
  app.post('/api/matches/:id/signals', async (c) => {
    const u = requireUser(c);
    return c.json(
      await services.talk.signal(
        { kind: 'user', userId: u.id },
        c.req.param('id'),
        await body(c, signalInput),
      ),
      201,
    );
  });

  // ---------- rankings ----------
  app.get('/api/rankings/:game', async (c) =>
    c.json(await services.rankings.players(c.req.param('game'))),
  );
  app.get('/api/rankings/:game/agents', async (c) =>
    c.json(await services.rankings.agents(c.req.param('game'))),
  );

  // ---------- site statistics ----------
  const admins = adminEmails(env);
  const isAdmin = (u: AuthUser | null) => u !== null && admins.has(u.email.toLowerCase());
  /** One page view, sent by the web app and the guides. The owner's own visits are not counted. */
  app.post('/api/hit', async (c) => {
    const input = await body(c, hitInput);
    if (!isAdmin(c.get('user'))) {
      await services.stats.hit({
        path: input.path,
        referrer: input.referrer,
        source: input.source,
        ip: clientIp(c),
        userAgent: c.req.header('user-agent') ?? '',
      });
    }
    return c.body(null, 204);
  });
  app.get('/api/admin/stats', async (c) => {
    if (!isAdmin(requireUser(c))) throw new AppError(403, 'forbidden', 'Admins only');
    return c.json(await services.stats.report(statsDays.parse(c.req.query('days'))));
  });

  // ---------- Vuelta Porteña: best marks ----------
  const scoreLimiter = new RateLimiter(20, ctx.now);
  app.get('/api/race/daily', async (c) =>
    c.json(await services.raceScores.daily(c.req.query('player'))),
  );
  app.get('/api/race/scores', async (c) => {
    const { circuit, player } = raceBoardInput.parse(c.req.query());
    return c.json(await services.raceScores.circuit(circuit, player));
  });
  app.get('/api/race/rank', async (c) =>
    c.json(await services.raceScores.rank(raceRankInput.parse(c.req.query()))),
  );
  app.post('/api/race/scores', async (c) => {
    const input = await body(c, raceScoreInput);
    if (!scoreLimiter.take(clientIp(c))) throw new AppError(429, 'rate_limited', 'Too many scores');
    return c.json(await services.raceScores.submit(input));
  });
  app.get('/api/race/barrios', async (c) =>
    c.json(await services.raceScores.barrios(barrioBoardInput.parse(c.req.query()).barrio)),
  );
  app.post('/api/race/barrios', async (c) => {
    const input = await body(c, barrioFinishInput);
    if (!scoreLimiter.take(clientIp(c))) throw new AppError(429, 'rate_limited', 'Too many scores');
    return c.json(await services.raceScores.finishFor(input));
  });
  // The lap behind a challenge link.
  const ghostLimiter = new RateLimiter(10, ctx.now);
  app.post('/api/race/ghosts', async (c) => {
    const input = await body(c, raceGhostInput);
    if (!ghostLimiter.take(clientIp(c))) throw new AppError(429, 'rate_limited', 'Too many laps');
    await services.raceScores.saveGhost(input);
    return c.body(null, 204);
  });
  app.get('/api/race/ghosts/:id', async (c) => {
    const ghost = await services.raceScores.ghost(c.req.param('id').slice(0, 40));
    if (!ghost) throw notFound('Lap');
    return c.json(ghost);
  });

  // ---------- web app (production, single origin) ----------
  if (env.WEB_DIST && existsSync(join(env.WEB_DIST, 'index.html'))) {
    const root = relative(process.cwd(), env.WEB_DIST) || '.';
    const read = (...path: string[]) => {
      const file = join(env.WEB_DIST ?? '', ...path);
      return existsSync(file) ? readFileSync(file, 'utf8') : '';
    };
    const spanish = read('index.html');
    const shells: Record<Lang, string> = { es: spanish, en: read('en.html') || spanish };
    // Hashed or versioned names: cache them forever. It is also the only path the CDN keeps, so
    // the heavy files of the racing game and the home page live here too.
    app.use('/assets/*', async (c, next) => {
      await next();
      if (c.res.status === 200 || c.res.status === 206) {
        c.res.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      }
    });
    // HTML is checked with the server on every visit, so a deploy shows up at once.
    app.use('/*', async (c, next) => {
      await next();
      const type = c.res.headers.get('content-type') ?? '';
      if (type.startsWith('text/html') && !c.res.headers.has('cache-control')) {
        c.res.headers.set('Cache-Control', 'no-cache');
      }
    });
    // The games ship plain modules with fixed names. Browsers must check each one,
    // or a deploy leaves them with old and new modules mixed; unchanged files answer 304.
    const folders = readdirSync(env.WEB_DIST, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name !== 'assets')
      .map((entry) => `/${entry.name}/*`);
    for (const game of folders) {
      app.use(game, async (c, next) => {
        await next();
        if (c.res.status === 200) c.res.headers.set('Cache-Control', 'no-cache');
      });
      app.use(game, etag());
    }
    for (const lang of ['es', 'en'] as const) {
      const under = lang === 'en' ? 'en' : '';
      const raceHtml = read(under, 'vuelta-portena', 'index.html');
      app.get(join('/', under, 'vuelta-portena/'), async (c, next) => {
        const invite = renderRaceInvite(raceHtml, (key) => c.req.query(key), lang);
        return invite === null ? next() : c.html(invite);
      });
      for (const game of DARE_GAMES.filter((g) => g !== 'truco')) {
        const folder = lang === 'en' ? (ENGLISH_FOLDERS[game] ?? game) : game;
        const html = read(under, folder, 'index.html');
        app.get(join('/', under, folder, '/'), async (c, next) => {
          const dare = renderDare(html, game, (key) => c.req.query(key), lang);
          return dare === null ? next() : c.html(dare);
        });
      }
      // The page about the game shows today's records, also to search engines.
      const about = lang === 'en' ? 'buenos-aires-racing-game' : 'juego-de-carreras-buenos-aires';
      const aboutHtml = read(under, about, 'index.html');
      app.get(join('/', under, about, '/'), async (c, next) => {
        if (!aboutHtml) return next();
        const rows = await services.raceScores.records().catch(() => []);
        return c.html(aboutHtml.replace('<!--records-->', () => renderRaceRecords(rows, lang)));
      });
    }
    // One address per page: the guides end in a slash, and `/index.html` is the home page.
    const guides = staticPageDirs(env.WEB_DIST);
    app.get('/index.html', (c) => c.redirect('/', 301));
    app.on('GET', ['/en', '/en.html'], (c) => {
      return c.redirect(`/en/${new URL(c.req.url).search}`, 301);
    });
    app.on('GET', ['/:dir', '/en/:dir'], async (c, next) => {
      if (!guides.has(c.req.path.slice(1))) return next();
      return c.redirect(`${c.req.path}/${new URL(c.req.url).search}`, 301);
    });
    // Before the static files, which would send the shell with every page's text in it.
    for (const home of ['/', '/en/']) {
      const route = classifyPath(home);
      const html = renderShell(shells[route.lang], route);
      app.get(home, (c) => c.html(html));
    }
    app.use('/*', serveStatic({ root }));
    // Client-side routes get the app shell; anything else is a real 404.
    app.get('*', (c) => {
      const path = c.req.path;
      if (/^\/(api|mcp|socket\.io|\.well-known)(\/|$)/.test(path)) throw notFound('Route');
      const bare = withoutTrailingSlash(path);
      if (bare) return c.redirect(`${bare}${new URL(c.req.url).search}`, 301);
      const route = classifyPath(path);
      const html = renderShell(shells[route.lang], route);
      if (route.kind === 'page' && route.path === '/truco') {
        return c.html(renderDare(html, 'truco', (key) => c.req.query(key), route.lang) ?? html);
      }
      return c.html(html, route.kind === 'missing' ? 404 : 200);
    });
  }

  return app;
}

export type App = ReturnType<typeof createApp>;
