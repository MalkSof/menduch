import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { connectPglite } from '../src/db/client.js';
import { coachNote } from '../src/db/schema/index.js';
import { loadEnv } from '../src/env.js';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { createMenduch, type Menduch } from '../src/server.js';
import { createTestMenduch, TestUser, type RoomBody, type SnapshotBody } from './helpers.js';

const PLAYBOOK = { bluff: 2, aggression: 1, voice: 'chamuyero' } as const;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A table where the user's seat is played by the house AI against a bot. */
async function dtTable(u: TestUser): Promise<{ roomId: string; matchId: string }> {
  const created = await u.post<RoomBody>('/api/rooms', {
    gameId: 'truco',
    visibility: 'private',
    config: { targetScore: 15 },
  });
  const roomId = created.body.id;
  await u.post(`/api/rooms/${roomId}/join`, { seat: 0 });
  const mine = await u.post<RoomBody & { seats: { playbook: unknown }[] }>(
    `/api/rooms/${roomId}/seats/0/house`,
    { playbook: PLAYBOOK },
  );
  expect(mine.status).toBe(200);
  expect(mine.body.seats[0]).toMatchObject({ mode: 'house_ai', playbook: PLAYBOOK });
  await u.post(`/api/rooms/${roomId}/bot`, { seat: 1 });
  const started = await u.post<SnapshotBody>(`/api/rooms/${roomId}/start`);
  expect(started.status).toBe(201);
  return { roomId, matchId: started.body.matchId };
}

describe('the house AI plays for its DT', () => {
  let m: Menduch;
  let ana: TestUser;
  beforeAll(async () => {
    m = await createTestMenduch();
    ana = await TestUser.signUp(m, 'Ana');
  });
  afterAll(async () => {
    await m.bots.stop();
    await m.database.close();
  });

  it('needs a valid game plan', async () => {
    const created = await ana.post<RoomBody>('/api/rooms', { gameId: 'truco' });
    await ana.post(`/api/rooms/${created.body.id}/join`, { seat: 0 });
    const bad = await ana.post(`/api/rooms/${created.body.id}/seats/0/house`, {
      playbook: { bluff: 7, aggression: 1, voice: 'chamuyero' },
    });
    expect(bad.status).toBe(400);
    // Without a plan the seat cannot be handed to the house AI.
    const mode = await ana.post(`/api/rooms/${created.body.id}/seats/0/mode`, { mode: 'house_ai' });
    expect(mode.status).toBe(400);
  });

  it('plays the whole match by itself, and the DT can take control and give it back', async () => {
    const { roomId, matchId } = await dtTable(ana);
    // The DT cannot move while the AI has the seat.
    const blocked = await ana.post(`/api/matches/${matchId}/moves`, { seat: 0, move: 'fold' });
    expect(blocked.status).toBe(403);

    let over = false;
    for (let i = 0; i < 600 && !over; i++) {
      const s = await ana.get<SnapshotBody>(`/api/matches/${matchId}?seat=0`);
      over = s.body.status !== 'playing';
      if (!over) await sleep(10);
    }
    expect(over).toBe(true);

    const again = await dtTable(ana);
    const human = await ana.post<RoomBody>(`/api/rooms/${again.roomId}/seats/0/mode`, {
      mode: 'human',
    });
    expect(human.body.seats[0]).toMatchObject({ mode: 'human' });
    const back = await ana.post<RoomBody>(`/api/rooms/${again.roomId}/seats/0/mode`, {
      mode: 'house_ai',
    });
    expect(back.body.seats[0]).toMatchObject({ mode: 'house_ai' });
    expect(roomId).not.toBe(again.roomId);
  });

  it('says whether Google sign-in is on', async () => {
    const res = await m.app.request('/api/config');
    expect(await res.json()).toMatchObject({ google: false, houseThinkMs: 0 });
  });
});

describe('orders from the DT', () => {
  let m: Menduch;
  let ana: TestUser;
  beforeAll(async () => {
    // The house AI waits before moving, which leaves time to give it an order.
    m = await createMenduch(
      loadEnv({
        NODE_ENV: 'test',
        BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-0123456789',
        PGLITE_DIR: 'memory',
        BOT_DELAY_MS: '0',
        HOUSE_AI_THINK_MS: '1500',
      }),
      { database: await connectPglite('memory'), store: new MemoryLiveStore() },
    );
    ana = await TestUser.signUp(m, 'Ana');
  });
  afterAll(async () => {
    await m.bots.stop();
    await m.database.close();
  });

  it('the house AI calls truco when its DT orders it, and the order is spent', async () => {
    const { roomId, matchId } = await dtTable(ana);
    const state = () => ana.get<SnapshotBody>(`/api/matches/${matchId}?seat=0`);

    // Wait until it is the AI's turn and truco can be called.
    let ready = false;
    for (let i = 0; i < 1500 && !ready; i++) {
      const s = (await state()).body;
      ready = s.awaiting.includes(0) && s.legalMoves.includes('call:truco');
      if (!ready) await sleep(10);
    }
    expect(ready).toBe(true);

    const order = await ana.post<{ id: string }>(`/api/rooms/${roomId}/coach-notes`, {
      seat: 0,
      kind: 'live',
      order: 'call_truco',
    });
    expect(order.status).toBe(201);

    // Read the note itself: once the hand ends it leaves the "this hand" list.
    let done = false;
    for (let i = 0; i < 1000 && !done; i++) {
      const [note] = await m.ctx.db
        .select({ done: coachNote.done })
        .from(coachNote)
        .where(eq(coachNote.id, order.body.id));
      done = note?.done ?? false;
      if (!done) await sleep(10);
    }
    expect(done).toBe(true);
    const chat = await ana.get<{ seat: number; kind: string; author: { name: string } }[]>(
      `/api/rooms/${roomId}/chat`,
    );
    expect(chat.body.some((c) => c.seat === 0 && c.author.name === 'IA de Ana')).toBe(true);
  }, 60_000);

  it('orders are for a hand in play, not for the briefing', async () => {
    const created = await ana.post<RoomBody>('/api/rooms', { gameId: 'truco' });
    await ana.post(`/api/rooms/${created.body.id}/join`, { seat: 0 });
    const res = await ana.post(`/api/rooms/${created.body.id}/coach-notes`, {
      seat: 0,
      kind: 'pregame',
      order: 'fold',
    });
    expect(res.status).toBe(400);
  });
});

describe('a guest who signs up keeps their table', () => {
  let m: Menduch;
  beforeAll(async () => {
    m = await createTestMenduch();
  });
  afterAll(async () => {
    await m.bots.stop();
    await m.database.close();
  });

  it('moves rooms and seats to the new account', async () => {
    const cookies = (res: Response) =>
      res.headers
        .getSetCookie()
        .map((c) => c.split(';')[0])
        .join('; ');
    const guestRes = await m.app.request('/api/auth/sign-in/anonymous', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    const guestCookie = cookies(guestRes);
    const post = async (cookie: string, path: string, body: unknown) => {
      const r = await m.app.request(path, {
        method: 'POST',
        headers: { cookie, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      return { status: r.status, body: (await r.json()) as RoomBody, res: r };
    };
    const room = await post(guestCookie, '/api/rooms', { gameId: 'truco', visibility: 'private' });
    await post(guestCookie, `/api/rooms/${room.body.id}/join`, { seat: 0 });

    const signUp = await m.app.request('/api/auth/sign-up/email', {
      method: 'POST',
      headers: { cookie: guestCookie, 'content-type': 'application/json' },
      body: JSON.stringify({
        email: `guest-${Math.random().toString(36).slice(2)}@test.dev`,
        password: 'correct-horse-battery',
        name: 'Ex Invitado',
      }),
    });
    expect(signUp.status).toBe(200);
    const { user } = (await signUp.json()) as { user: { id: string } };

    const after = await m.app.request(`/api/rooms/${room.body.id}`, {
      headers: { cookie: cookies(signUp) },
    });
    expect(after.status).toBe(200);
    const body = (await after.json()) as RoomBody & { owner: { id: string } };
    expect(body.owner.id).toBe(user.id);
    expect(body.seats[0]?.user?.id).toBe(user.id);
  });
});
