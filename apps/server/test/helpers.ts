import { connectPglite } from '../src/db/client.js';
import { loadEnv } from '../src/env.js';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { createMenduch, listen, type Menduch, type RunningServer } from '../src/server.js';

export const TEST_ENV = loadEnv({
  NODE_ENV: 'test',
  BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-0123456789',
  BETTER_AUTH_URL: 'http://localhost:3000',
  WEB_ORIGIN: 'http://localhost:5173',
  PGLITE_DIR: 'memory',
  BOT_DELAY_MS: '0',
  HOUSE_AI_THINK_MS: '0',
  // Fake agents call far faster than an LLM; RateLimiter has its own unit test.
  MCP_RATE_LIMIT_PER_MIN: '100000',
});

export async function createTestMenduch(): Promise<Menduch> {
  return createMenduch(TEST_ENV, {
    database: await connectPglite('memory'),
    store: new MemoryLiveStore(),
  });
}

export async function startTestServer(): Promise<RunningServer> {
  return listen(await createTestMenduch(), 0, '127.0.0.1');
}

export interface Res<T = unknown> {
  status: number;
  body: T;
}

/** A signed-up user that talks to the Hono app in-process. */
export class TestUser {
  constructor(
    private readonly m: Menduch,
    readonly id: string,
    readonly name: string,
    readonly cookie: string,
  ) {}

  static async signUp(m: Menduch, name: string): Promise<TestUser> {
    const email = `${name.toLowerCase().replaceAll(/\W/g, '')}-${Math.random().toString(36).slice(2)}@test.dev`;
    const res = await m.app.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'correct-horse-battery', name }),
    });
    if (res.status !== 200) throw new Error(`sign-up failed: ${res.status} ${await res.text()}`);
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
    const { user } = (await res.json()) as { user: { id: string } };
    return new TestUser(m, user.id, name, cookie);
  }

  async req<T = unknown>(method: string, path: string, body?: unknown): Promise<Res<T>> {
    const res = await this.m.app.request(path, {
      method,
      headers: {
        cookie: this.cookie,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // plain text response
    }
    return { status: res.status, body: parsed as T };
  }

  get<T = unknown>(path: string) {
    return this.req<T>('GET', path);
  }
  post<T = unknown>(path: string, body: unknown = {}) {
    return this.req<T>('POST', path, body);
  }
}

export async function anonymous<T = unknown>(m: Menduch, path: string): Promise<Res<T>> {
  const res = await m.app.request(path);
  const text = await res.text();
  let parsed: unknown = text;
  try {
    parsed = JSON.parse(text);
  } catch {
    // plain text
  }
  return { status: res.status, body: parsed as T };
}

export interface RoomBody {
  id: string;
  inviteCode: string | null;
  status: string;
  currentMatchId: string | null;
  seats: { index: number; user: { id: string } | null; mode: string }[];
}

export interface SnapshotBody {
  matchId: string;
  seq: number;
  seat: number | null;
  status: string;
  view: Record<string, unknown>;
  awaiting: number[];
  legalMoves: string[];
  segment: number;
  outcome: { over: boolean; winners?: number[] } | null;
}

/** Create a room, seat the given users in order and start the match. */
export async function startMatch(
  owner: TestUser,
  players: TestUser[],
  room: Record<string, unknown>,
): Promise<{ roomId: string; matchId: string }> {
  const created = await owner.post<RoomBody>('/api/rooms', room);
  if (created.status !== 201) throw new Error(`create room: ${JSON.stringify(created.body)}`);
  const roomId = created.body.id;
  for (const [i, p] of players.entries()) {
    const joined = await p.post(`/api/rooms/${roomId}/join`, {
      seat: i,
      inviteCode: created.body.inviteCode,
    });
    if (joined.status !== 200) throw new Error(`join: ${JSON.stringify(joined.body)}`);
  }
  const started = await owner.post<SnapshotBody>(`/api/rooms/${roomId}/start`);
  if (started.status !== 201) throw new Error(`start: ${JSON.stringify(started.body)}`);
  return { roomId, matchId: started.body.matchId };
}
