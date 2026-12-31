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

  it('seats several phones with one code, and keeps the seats while the screen changes', async () => {
    type Party = { ok: true; data: { code: string; seats: string[] } };
    type Sat = { ok: boolean; error?: string; data?: { seat: number; here: boolean } };
    const sit = (s: Socket, code: string, key: string) =>
      ask(s, 'sit', { code, key }) as unknown as Promise<Sat>;
    const phoneKey = (n: number) => `phone-secret-00000${n}`;
    const key = 'screen-secret-012345';
    const [door, first] = [client(), client()];
    const { data: party } = (await ask(door, 'party', { key })) as unknown as Party;
    expect(party.seats).toHaveLength(4);
    await ask(first, 'open', { code: party.seats[0], key });

    const phones = [0, 1, 2, 3].map(() => client());
    const arrived = next(first, 'peer');
    for (const [i, p] of phones.entries()) {
      const r = await sit(p, party.code, phoneKey(i));
      expect(r.data).toEqual({ seat: i, here: i === 0 });
    }
    expect(await arrived).toBe(true);
    const fifth = client();
    expect(await sit(fifth, party.code, phoneKey(9))).toMatchObject({ ok: false });

    // The screen goes to another page: the phone hears it leave and come back.
    const gone = next(phones[0]!, 'peer');
    door.disconnect();
    first.disconnect();
    expect(await gone).toBe(false);
    const back = next(phones[0]!, 'peer');
    const [door2, first2] = [client(), client()];
    const again = (await ask(door2, 'party', { key, ...party })) as unknown as Party;
    expect(again.data).toEqual(party);
    await ask(first2, 'open', { code: party.seats[0], key });
    expect(await back).toBe(true);
    const steer = next(first2, 'm');
    phones[0]!.emit('m', [7]);
    expect(await steer).toEqual([7]);

    // A phone that changes pages gets the same seat; one that says goodbye leaves it free.
    phones[2]!.disconnect();
    expect((await sit(client(), party.code, phoneKey(2))).data?.seat).toBe(2);
    await ask(phones[1]!, 'stand');
    expect((await sit(fifth, party.code, phoneKey(9))).data?.seat).toBe(1);

    // Another screen cannot take it, and one that the server forgot gets its codes back.
    const other = (await ask(client(), 'party', {
      ...party,
      key: 'another-secret-01234',
    })) as unknown as Party;
    expect(other.data.code).not.toBe(party.code);
    const forgotten = { code: 'QWERTY', seats: ['QWERTA', 'QWERTB', 'QWERTC', 'QWERTD'] };
    const revived = (await ask(client(), 'party', { key, ...forgotten })) as unknown as Party;
    expect(revived.data).toEqual(forgotten);
  });

  it('finds a rival among strangers, when both accept, and keeps their addresses apart', async () => {
    const seeker = (n: number) => {
      const s = client();
      return { s, key: `seeker-secret-00000${n}` };
    };
    const [a, b, c] = [seeker(1), seeker(2), seeker(3)];
    const seek = (x: typeof a) => ask(x.s, 'seek', { key: x.key, game: 'ping-pong' });
    let seen = [next(a.s, 'rival'), next(b.s, 'rival')];
    await seek(a);
    await seek(b);
    await Promise.all(seen);
    // The first one says no: the second goes on looking, and meets the third.
    const alone = next(b.s, 'gone');
    await ask(b.s, 'accept');
    await ask(a.s, 'unseek');
    expect(await alone).toEqual({ looking: true });
    seen = [next(b.s, 'rival'), next(c.s, 'rival')];
    await seek(c);
    await Promise.all(seen);
    type Play = { code: string; host: boolean; rival: number };
    const play = [next(b.s, 'play'), next(c.s, 'play')] as Promise<Play>[];
    await ask(b.s, 'accept');
    await ask(c.s, 'accept');
    const [host, guest] = await Promise.all(play);
    expect(host).toMatchObject({ code: guest!.code, host: true });
    expect(guest!.host).toBe(false);
    expect(host!.rival).not.toBe(guest!.rival);

    // They meet at a table of their own, whoever gets there first.
    const { code } = host!;
    const [pc, far] = [client(), client()];
    expect((await ask(far, 'join', { code, key: c.key })).ok).toBe(true);
    const there = next(pc, 'peer');
    await ask(pc, 'open', { code, key: b.key });
    expect(await there).toBe(true);
    let leaked = false;
    far.once('signal', () => (leaked = true));
    await ask(pc, 'signal', 'my address');
    const move = next(far, 'm');
    pc.emit('m', [5]);
    expect(await move).toEqual([5]);
    expect(leaked).toBe(false);
  });

  it('delivers everything that is sent together', async () => {
    const [pc, far] = [client(), client()];
    const opened = await ask(pc, 'open');
    if (!opened.ok) throw new Error(opened.error);
    const { code } = opened.data as { code: string };
    await ask(far, 'join', { code });
    const got: unknown[] = [];
    const all = new Promise<void>((done) => {
      far.on('m', (m: unknown) => {
        got.push(m);
        if (got.length === 6) done();
      });
    });
    for (let i = 0; i < 6; i++) pc.emit('m', [i]);
    await all;
    expect(got).toEqual([[0], [1], [2], [3], [4], [5]]);
  });

  it('rejects unknown codes and stops somebody guessing them', async () => {
    const s = client();
    let last: Res = { ok: true, data: { code: '' } };
    for (let i = 0; i < 70; i++) last = await ask(s, 'join', { code: 'ZZZZZZ' });
    expect(last).toEqual({ ok: false, error: 'Probá de nuevo en un minuto.' });
  });
});
