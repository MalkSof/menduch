import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import { MAX_PLAYERS, type RoomView } from '../src/realtime/race.js';
import type { RunningServer } from '../src/server.js';
import { startTestServer } from './helpers.js';

let server: RunningServer;
const sockets: Socket[] = [];
const options = { circuit: 'centro', time: 'ocaso', laps: 1 };
type Res<T> = { ok: true; data: T } | { ok: false; error: string };
interface Entered {
  me: string;
  room: RoomView;
}

const client = () => {
  const s = connect(`${server.url}/race`, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  return s;
};
const ask = <T>(s: Socket, event: string, payload: unknown = null) =>
  s.timeout(5000).emitWithAck(event, payload) as Promise<Res<T>>;
const next = <T>(s: Socket, event: string) =>
  new Promise<T>((resolve) => {
    s.once(event, (...args: unknown[]) => {
      resolve((args.length > 1 ? args : args[0]) as T);
    });
  });
async function data<T>(p: Promise<Res<T>>): Promise<T> {
  const r = await p;
  if (!r.ok) throw new Error(r.error);
  return r.data;
}
const create = (s: Socket, name = 'Ana') =>
  data(ask<Entered>(s, 'create', { name, car: 'taxi', options }));
const join = (s: Socket, code: string, name = 'Beto') =>
  ask<Entered>(s, 'join', { name, car: 'bondi', code });

beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  for (const s of sockets) s.disconnect();
  await server.close();
});

describe('race rooms', () => {
  it('lets friends join by code without an account and relays positions and hits', async () => {
    const [a, b] = [client(), client()];
    const { room, me: ana } = await create(a);
    const joined = await data(join(b, room.code.toLowerCase()));
    expect(joined.room.players.map((p) => p.name)).toEqual(['Ana', 'Beto']);
    expect(joined.room.host).toBe(ana);

    const started = next<RoomView>(b, 'start');
    await data(ask(a, 'start'));
    expect((await started).startAt).toBeGreaterThan(Date.now());

    const state = [1, 2, 0.5, 10, 0, 0, 0, 40];
    const seen = next<[string, number, number[]]>(b, 's');
    a.emit('s', [1, 2, 'x']);
    a.emit('s', state);
    const [from, , got] = await seen;
    expect(from).toBe(ana);
    expect(got).toEqual(state);

    const hit = next<{ from: string; j: number[] }>(b, 'hit');
    await data(ask(a, 'hit', { to: joined.me, j: [5, 0], at: [0.8, 1] }));
    expect(await hit).toMatchObject({ from: ana, j: [5, 0] });
  });

  it('only the host decides, and hosting passes on when they leave', async () => {
    const [a, b] = [client(), client()];
    const { room } = await create(a);
    const { me: beto } = await data(join(b, room.code));
    expect((await ask(b, 'start')).ok).toBe(false);
    expect((await ask(b, 'options', options)).ok).toBe(false);
    const update = next<RoomView>(b, 'room');
    a.disconnect();
    expect((await update).host).toBe(beto);
    expect((await ask(b, 'start')).ok).toBe(true);
  });

  it('rejects impossible finish times and bad input', async () => {
    const a = client();
    const { room } = await create(a, '  <b>\u202eNombre larguísimo de verdad ');
    const [player] = room.players;
    expect(player?.name.length).toBeLessThanOrEqual(14);
    expect(player?.name).not.toMatch(/[<>\u202e]/);
    expect((await ask(a, 'options', { ...options, circuit: 'monza' })).ok).toBe(false);
    await data(ask(a, 'start'));
    expect((await ask(a, 'finish', { best: 10 })).ok).toBe(false);
  });

  it('caps the players and forgets empty rooms', async () => {
    const host = client();
    const { room } = await create(host);
    const rest = Array.from({ length: MAX_PLAYERS - 1 }, client);
    for (const s of rest) await data(join(s, room.code));
    expect((await join(client(), room.code)).ok).toBe(false);
    for (const s of [host, ...rest]) await ask(s, 'leave');
    expect((await join(client(), room.code)).ok).toBe(false);
  });
});
