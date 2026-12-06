import type { Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { serve } from '@hono/node-server';
import { createAuth, type Auth } from './auth.js';
import { createCtx, type Ctx } from './context.js';
import { connectPglite, connectPostgres, type Database } from './db/client.js';
import type { Env } from './env.js';
import { BotRunner } from './bots/runner.js';
import { createApp, type App } from './http/app.js';
import { MemoryLiveStore } from './live/memory-store.js';
import { RedisLiveStore } from './live/redis-store.js';
import type { LiveStore } from './live/store.js';
import { RealtimeHub } from './realtime/hub.js';
import { createServices, type Services } from './services/index.js';

export interface Menduch {
  env: Env;
  database: Database;
  store: LiveStore;
  ctx: Ctx;
  auth: Auth;
  services: Services;
  app: App;
  bots: BotRunner;
}

/** Build the whole server graph without listening (used by tests and `listen`). */
export async function createMenduch(
  env: Env,
  overrides: { database?: Database; store?: LiveStore; ctx?: Partial<Ctx> } = {},
): Promise<Menduch> {
  const database =
    overrides.database ??
    (env.DATABASE_URL
      ? await connectPostgres(env.DATABASE_URL)
      : await connectPglite(env.PGLITE_DIR));
  if (env.MIGRATE_ON_START) await database.migrate();
  const store =
    overrides.store ??
    (env.REDIS_URL ? await RedisLiveStore.connect(env.REDIS_URL) : new MemoryLiveStore());
  const ctx = createCtx(database.db, store, overrides.ctx);
  const auth = createAuth(database.db, env);
  const services = createServices(ctx, env);
  const app = createApp({ ctx, auth, services, env });
  const bots = new BotRunner(ctx, services, env.BOT_DELAY_MS, env.HOUSE_AI_THINK_MS);
  await bots.start();
  return { env, database, store, ctx, auth, services, app, bots };
}

export interface RunningServer extends Menduch {
  http: HttpServer;
  hub: RealtimeHub;
  url: string;
  close(): Promise<void>;
}

export async function listen(
  m: Menduch,
  port = m.env.PORT,
  host = m.env.HOST,
): Promise<RunningServer> {
  const http = await new Promise<HttpServer>((resolve) => {
    const server = serve({ fetch: m.app.fetch, port, hostname: host }, () => {
      resolve(server as HttpServer);
    });
  });
  const hub = new RealtimeHub(http, {
    auth: m.auth,
    services: m.services,
    store: m.store,
    env: m.env,
  });
  await hub.start();
  const address = http.address() as AddressInfo;
  const shownHost = host === '0.0.0.0' ? 'localhost' : host;
  return {
    ...m,
    http,
    hub,
    url: `http://${shownHost}:${address.port}`,
    async close() {
      await m.bots.stop();
      await hub.close();
      await new Promise<void>((resolve) => {
        http.close(() => {
          resolve();
        });
      });
      await m.store.close();
      await m.database.close();
    },
  };
}
