import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import type { RunningServer } from '../src/server.js';
import { startMatch, startTestServer, TestUser, type SnapshotBody } from './helpers.js';

let server: RunningServer;
let ana: TestUser;
let beto: TestUser;
let caro: TestUser;
let dani: TestUser;
const sockets: Socket[] = [];

type AckRes<T> = { ok: true; data: T } | { ok: false; error: { code: string } };

function client(user: TestUser | null): Socket {
  const s = connect(server.url, {
    path: '/socket.io',
    transports: ['websocket'],
    extraHeaders: user ? { cookie: user.cookie } : {},
    forceNew: true,
  });
  sockets.push(s);
  return s;
}

function emit<T>(s: Socket, event: string, payload: unknown): Promise<AckRes<T>> {
  return s.timeout(5000).emitWithAck(event, payload) as Promise<AckRes<T>>;
}

function next<T>(s: Socket, event: string): Promise<T> {
  return new Promise((resolve) => {
    s.once(event, (data: T) => {
      resolve(data);
    });
  });
}

/** Resolves with every event received within `ms`. */
function collect<T>(s: Socket, event: string, ms = 300): Promise<T[]> {
  const got: T[] = [];
  const handler = (d: T) => got.push(d);
  s.on(event, handler);
  return new Promise((resolve) => {
    setTimeout(() => {
      s.off(event, handler);
      resolve(got);
    }, ms);
  });
}

beforeAll(async () => {
  server = await startTestServer();
  [ana, beto, caro, dani] = await Promise.all([
    TestUser.signUp(server, 'Ana'),
    TestUser.signUp(server, 'Beto'),
    TestUser.signUp(server, 'Caro'),
    TestUser.signUp(server, 'Dani'),
  ]);
});
afterAll(async () => {
  for (const s of sockets) s.disconnect();
  await server.close();
});

describe('realtime', () => {
  it('pushes each socket the snapshot of its own seat', async () => {
    const { roomId, matchId } = await startMatch(ana, [ana, beto], { gameId: 'truco' });
    const a = client(ana);
    const b = client(beto);
    const spec = client(null);

    const watchA = await emit<{ match: SnapshotBody }>(a, 'room:watch', { roomId, seat: 0 });
    const watchB = await emit<{ match: SnapshotBody }>(b, 'room:watch', { roomId, seat: 1 });
    const watchS = await emit<{ match: SnapshotBody }>(spec, 'room:watch', { roomId });
    expect(watchA.ok && watchA.data.match.seat).toBe(0);
    expect(watchS.ok && watchS.data.match.seat).toBeNull();
    if (!watchA.ok || !watchB.ok) throw new Error('watch failed');
    const myCards = watchA.data.match.view.myCards as string[];

    // Beto cannot watch Ana's seat.
    const sneaky = await emit(client(beto), 'room:watch', { roomId, seat: 0 });
    expect(sneaky.ok).toBe(false);

    const pa = next<SnapshotBody>(a, 'match:snapshot');
    const pb = next<SnapshotBody>(b, 'match:snapshot');
    const ps = next<SnapshotBody>(spec, 'match:snapshot');
    const played = await emit<{ seq: number }>(a, 'match:move', {
      matchId,
      seat: 0,
      move: `play_card:${myCards[0]}`,
    });
    expect(played).toEqual({ ok: true, data: { seq: 1, over: false } });

    const [sa, sb, ss] = await Promise.all([pa, pb, ps]);
    expect(sa.seat).toBe(0);
    expect(sb.seat).toBe(1);
    expect(ss.seat).toBeNull();
    expect(sb.awaiting).toEqual([1]);
    expect(sb.legalMoves.length).toBeGreaterThan(0);
    expect(sa.legalMoves).toEqual([]);
    // Ana's remaining cards never reach Beto or the spectator.
    for (const card of myCards.slice(1)) {
      expect(JSON.stringify(sb)).not.toContain(`"${card}"`);
      expect(JSON.stringify(ss)).not.toContain(`"${card}"`);
    }
  });

  it('moves on a seat you do not control are rejected with a code', async () => {
    const { roomId, matchId } = await startMatch(ana, [ana, beto], { gameId: 'chess' });
    const b = client(beto);
    await emit(b, 'room:watch', { roomId, seat: 1 });
    const res = await emit(b, 'match:move', { matchId, seat: 0, move: 'e2e4' });
    expect(res).toEqual({
      ok: false,
      error: { code: 'not_your_seat', message: 'That seat is not yours' },
    });
    const anon = await emit(client(null), 'match:move', { matchId, seat: 0, move: 'e2e4' });
    expect(!anon.ok && anon.error.code).toBe('unauthorized');
  });

  it('broadcasts chat to the room and signals only to the team', async () => {
    const { roomId, matchId } = await startMatch(ana, [ana, beto, caro, dani], {
      gameId: 'truco',
      seats: 4,
    });
    const [a, b, c, d] = [client(ana), client(beto), client(caro), client(dani)];
    await Promise.all([a, b, c, d].map((s, seat) => emit(s, 'room:watch', { roomId, seat })));

    const chatOnB = next<{ text: string; author: { name: string } }>(b, 'chat:message');
    await emit(a, 'chat:send', { roomId, text: '¡Buenas!', seat: 0 });
    expect(await chatOnB).toMatchObject({ text: '¡Buenas!', author: { name: 'Ana' } });

    const signalsC = collect<{ signal: string }>(c, 'signal');
    const signalsB = collect<{ signal: string }>(b, 'signal');
    const signalsD = collect<{ signal: string }>(d, 'signal');
    const sent = await emit(a, 'signal:send', { matchId, seat: 0, signal: 'tengo el siete bravo' });
    expect(sent.ok).toBe(true);
    expect((await signalsC).map((s) => s.signal)).toEqual(['tengo el siete bravo']);
    expect(await signalsB).toEqual([]);
    expect(await signalsD).toEqual([]);
  });

  it('notifies seat changes ("tomar el control") as room updates', async () => {
    const agent = await ana.post<{ id: string }>('/api/me/agents', { name: 'Bot' });
    const created = await ana.post<{ id: string }>('/api/rooms', { gameId: 'chess' });
    const roomId = created.body.id;
    const s = client(beto);
    await emit(s, 'room:watch', { roomId });
    const update = next<{ seats: { mode: string }[] }>(s, 'room:update');
    await ana.post(`/api/rooms/${roomId}/join`, { seat: 0, mode: 'agent', agentId: agent.body.id });
    expect((await update).seats[0]?.mode).toBe('agent');
  });
});
