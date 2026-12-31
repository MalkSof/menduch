import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { io as connect, type Socket } from 'socket.io-client';
import type { RunningServer } from '../src/server.js';
import { startTestServer } from './helpers.js';

let server: RunningServer;
const sockets: Socket[] = [];
type Res = { ok: true; data: { code: string } } | { ok: false; error: string };

const client = () => {
  const s = connect(`${server.url}/control`, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  return s;
};
const ask = (s: Socket, event: string, payload: unknown = null) =>
  s.timeout(5000).emitWithAck(event, payload) as Promise<Res>;
const next = (s: Socket, event: string) =>
  new Promise<unknown>((resolve) => {
    s.once(event, resolve);
  });
async function open(s: Socket): Promise<string> {
  const r = await ask(s, 'open');
  if (!r.ok) throw new Error(r.error);
  return r.data.code;
}

beforeAll(async () => {
  server = await startTestServer();
});
afterAll(async () => {
  for (const s of sockets) s.disconnect();
  await server.close();
});

describe('phone as a controller', () => {
  it('pairs by code and relays both ways', async () => {
    const [pc, phone] = [client(), client()];
    const code = await open(pc);
    const arrived = next(pc, 'peer');
    expect((await ask(phone, 'join', { code: code.toLowerCase() })).ok).toBe(true);
    expect(await arrived).toBe(true);

    const signal = next(phone, 'signal');
    await ask(pc, 'signal', 'offer');
    expect(await signal).toBe('offer');

    const steer = next(pc, 'm');
    phone.emit('m', ['x']);
    phone.emit('m', [1, -0.5, 3]);
    expect(await steer).toEqual([1, -0.5, 3]);
    // The camera games pack a whole body in numbers of 52 bits.
    const body = next(pc, 'm');
    phone.emit('m', [2, 2 ** 52 - 1]);
    expect(await body).toEqual([2, 2 ** 52 - 1]);
    const back = next(phone, 'm');
    pc.emit('m', [2, 1]);
    expect(await back).toEqual([2, 1]);
  });

  it('takes one phone at a time, and lets it come back', async () => {
    const [pc, phone, other] = [client(), client(), client()];
    const code = await open(pc);
    expect((await ask(phone, 'join', { code })).ok).toBe(true);
    expect((await ask(other, 'join', { code })).ok).toBe(false);
    const gone = next(pc, 'peer');
    phone.disconnect();
    expect(await gone).toBe(false);
    expect((await ask(other, 'join', { code })).ok).toBe(true);
    const closed = next(other, 'peer');
    pc.disconnect();
    expect(await closed).toBe(false);
    expect((await ask(client(), 'join', { code })).ok).toBe(false);
  });

  it('gives each side its place back, and keeps the code of an invitation', async () => {
    const [pc, friend, stranger] = [client(), client(), client()];
    const [mine, theirs] = ['host-secret-0123456', 'friend-secret-01234'];
    const r = await ask(pc, 'open', { key: mine });
    const code = r.ok ? r.data.code : '';
    expect((await ask(friend, 'join', { code, key: theirs })).ok).toBe(true);
    // Both come back while the server still believes in their old connections.
    const pc2 = client();
    const peer = next(pc2, 'peer');
    expect(await ask(pc2, 'open', { code, key: mine })).toEqual({ ok: true, data: { code } });
    expect(await peer).toBe(true);
    expect((await ask(client(), 'join', { code, key: theirs })).ok).toBe(true);
    // The old connection going away takes nothing with it.
    pc.disconnect();
    expect((await ask(stranger, 'join', { code, key: 'somebody-else-0123' })).ok).toBe(false);
    // Somebody else asking for a code in use gets another one.
    const other = await ask(stranger, 'open', { code, key: 'somebody-else-0123' });
    expect(other.ok && other.data.code !== code).toBe(true);
    // And once it is free, it can be opened again.
    const closed = next(friend, 'disconnect').catch(() => null);
    friend.disconnect();
    await closed;
    await ask(pc2, 'leave');
    expect(await ask(pc2, 'open', { code, key: mine })).toEqual({ ok: true, data: { code } });
  });

  it('rejects unknown codes and stops somebody guessing them', async () => {
    const s = client();
    let last: Res = { ok: true, data: { code: '' } };
    for (let i = 0; i < 25; i++) last = await ask(s, 'join', { code: 'ZZZZZZ' });
    expect(last).toEqual({ ok: false, error: 'Probá de nuevo en un minuto.' });
  });
});
