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

  it('rejects unknown codes and stops somebody guessing them', async () => {
    const s = client();
    let last: Res = { ok: true, data: { code: '' } };
    for (let i = 0; i < 25; i++) last = await ask(s, 'join', { code: 'ZZZZZZ' });
    expect(last).toEqual({ ok: false, error: 'Probá de nuevo en un minuto.' });
  });
});
