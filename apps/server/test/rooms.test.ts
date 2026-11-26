import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Menduch } from '../src/server.js';
import { anonymous, createTestMenduch, TestUser, type RoomBody } from './helpers.js';

let m: Menduch;
let ana: TestUser;
let beto: TestUser;
let caro: TestUser;

beforeAll(async () => {
  m = await createTestMenduch();
  [ana, beto, caro] = await Promise.all([
    TestUser.signUp(m, 'Ana'),
    TestUser.signUp(m, 'Beto'),
    TestUser.signUp(m, 'Caro'),
  ]);
});
afterAll(async () => {
  await m.database.close();
});

describe('auth', () => {
  it('signs up and exposes the session user', async () => {
    const me = await ana.get<{ user: { id: string; name: string } }>('/api/me');
    expect(me.body.user).toMatchObject({ id: ana.id, name: 'Ana' });
    expect((await anonymous<{ user: null }>(m, '/api/me')).body.user).toBeNull();
  });

  it('protected endpoints require a session', async () => {
    const res = await m.app.request('/api/rooms', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ gameId: 'truco' }),
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({
      error: { code: 'unauthorized', message: 'Sign in required' },
    });
  });
});

describe('games', () => {
  it('lists engines with their seat counts and default config', async () => {
    const res = await anonymous<{ id: string; seatCounts: number[] }[]>(m, '/api/games');
    expect(res.body.map((g) => [g.id, g.seatCounts])).toEqual([
      ['truco', [2, 4]],
      ['chess', [2]],
    ]);
    const rules = await anonymous<string>(m, '/api/games/truco/rules?locale=es');
    expect(rules.body).toContain('Truco argentino');
  });
});

describe('rooms', () => {
  it('creates a room with validated, merged config', async () => {
    const res = await ana.post<RoomBody & { config: Record<string, unknown>; seatCount: number }>(
      '/api/rooms',
      { gameId: 'truco', seats: 4, config: { targetScore: 15, flor: true } },
    );
    expect(res.status).toBe(201);
    expect(res.body.seatCount).toBe(4);
    expect(res.body.config).toMatchObject({ targetScore: 15, flor: true, foldPenalty: true });
    expect(res.body.seats).toHaveLength(4);
    expect(res.body.inviteCode).toBeTruthy();
    expect(res.body.status).toBe('lobby');
  });

  it.each([
    [{ gameId: 'poker' }, 'unknown_game'],
    [{ gameId: 'truco', seats: 3 }, 'invalid_seat_count'],
    [{ gameId: 'truco', config: { targetScore: 20 } }, 'invalid_config'],
    [{ gameId: 'chess', seats: 4 }, 'invalid_seat_count'],
  ])('rejects %j (%s)', async (input, code) => {
    const res = await ana.post<{ error: { code: string } }>('/api/rooms', input);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe(code);
  });

  it('public lobby hides private rooms and invite codes', async () => {
    const pub = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess', name: 'Public chess' });
    const priv = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess', visibility: 'private' });
    const lobby = await anonymous<RoomBody[]>(m, '/api/rooms?game=chess');
    const ids = lobby.body.map((r) => r.id);
    expect(ids).toContain(pub.body.id);
    expect(ids).not.toContain(priv.body.id);
    expect(lobby.body.every((r) => r.inviteCode === null)).toBe(true);
    expect((await beto.get(`/api/rooms/${priv.body.id}`)).status).toBe(404);
  });

  it('private rooms are joined through the invite code', async () => {
    const priv = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess', visibility: 'private' });
    const code = priv.body.inviteCode ?? '';
    const denied = await beto.post<{ error: { code: string } }>(
      `/api/rooms/${priv.body.id}/join`,
      {},
    );
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('invite_required');
    const viaInvite = await beto.get<RoomBody>(`/api/invite/${code}`);
    expect(viaInvite.body.id).toBe(priv.body.id);
    const joined = await beto.post<RoomBody>(`/api/rooms/${priv.body.id}/join`, {
      inviteCode: code,
    });
    expect(joined.status).toBe(200);
    expect(joined.body.seats[0]?.user?.id).toBe(beto.id);
    // Now Beto is a member and can see it.
    expect((await beto.get(`/api/rooms/${priv.body.id}`)).status).toBe(200);
  });

  it('seats: take, conflict, leave', async () => {
    const r = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess' });
    const id = r.body.id;
    expect((await beto.post(`/api/rooms/${id}/join`, { seat: 1 })).status).toBe(200);
    const taken = await caro.post<{ error: { code: string } }>(`/api/rooms/${id}/join`, {
      seat: 1,
    });
    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe('seat_taken');
    // No seat given: first free one.
    const auto = await caro.post<RoomBody>(`/api/rooms/${id}/join`, {});
    expect(auto.body.seats[0]?.user?.id).toBe(caro.id);
    const full = await ana.post<{ error: { code: string } }>(`/api/rooms/${id}/join`, {});
    expect(full.body.error.code).toBe('room_full');
    expect((await caro.post(`/api/rooms/${id}/leave`, { seat: 1 })).status).toBe(403);
    const left = await caro.post<RoomBody>(`/api/rooms/${id}/leave`, { seat: 0 });
    expect(left.body.seats[0]?.user).toBeNull();
  });

  it('only the owner starts, and only with every seat taken', async () => {
    const r = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess' });
    const id = r.body.id;
    await ana.post(`/api/rooms/${id}/join`, { seat: 0 });
    const notFull = await ana.post<{ error: { code: string } }>(`/api/rooms/${id}/start`);
    expect(notFull.body.error.code).toBe('seats_not_full');
    await beto.post(`/api/rooms/${id}/join`, { seat: 1 });
    expect((await beto.post(`/api/rooms/${id}/start`)).status).toBe(403);
    const started = await ana.post<{ matchId: string }>(`/api/rooms/${id}/start`);
    expect(started.status).toBe(201);
    const room = await ana.get<RoomBody>(`/api/rooms/${id}`);
    expect(room.body.status).toBe('playing');
    expect(room.body.currentMatchId).toBe(started.body.matchId);
    // Cannot join or start again.
    expect((await caro.post(`/api/rooms/${id}/join`, {})).status).toBe(409);
    expect((await ana.post(`/api/rooms/${id}/start`)).status).toBe(409);
  });

  it('agent seats require an active agent of your own', async () => {
    const r = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess' });
    const a = await ana.post<{ id: string }>('/api/me/agents', {
      name: 'Mi Claude',
      clientName: 'Claude',
    });
    const bad = await beto.post<{ error: { code: string } }>(`/api/rooms/${r.body.id}/join`, {
      mode: 'agent',
      agentId: a.body.id,
    });
    expect(bad.body.error.code).toBe('invalid_agent');
    const ok = await ana.post<RoomBody>(`/api/rooms/${r.body.id}/join`, {
      mode: 'agent',
      agentId: a.body.id,
    });
    expect(ok.body.seats[0]).toMatchObject({ mode: 'agent' });

    await ana.req('DELETE', `/api/me/agents/${a.body.id}`);
    const r2 = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess' });
    const revoked = await ana.post<{ error: { code: string } }>(`/api/rooms/${r2.body.id}/join`, {
      mode: 'agent',
      agentId: a.body.id,
    });
    expect(revoked.body.error.code).toBe('invalid_agent');
  });
});

describe('guests ("Jugar ahora")', () => {
  it('a guest signs in anonymously and plays against the bot without registering', async () => {
    const res = await m.app.request('/api/auth/sign-in/anonymous', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    });
    expect(res.status).toBe(200);
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ');
    const call = async (path: string, body?: unknown) => {
      const r = await m.app.request(path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { cookie, 'content-type': 'application/json' },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      return (await r.json()) as Record<string, unknown>;
    };
    const me = (await call('/api/me')) as { user: { name: string } };
    expect(me.user.name).toMatch(/^Invitado \d{4}$/);
    const room = (await call('/api/rooms', { gameId: 'truco', visibility: 'private' })) as {
      id: string;
    };
    await call(`/api/rooms/${room.id}/join`, { seat: 0 });
    await call(`/api/rooms/${room.id}/bot`, { seat: 1 });
    const started = await call(`/api/rooms/${room.id}/start`, {});
    expect(started.matchId).toBeTruthy();
  });
});
