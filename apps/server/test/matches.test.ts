import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { replay, trucoEngine, type truco } from '@menduch/engines';
import { MemoryLiveStore } from '../src/live/memory-store.js';
import { MatchService } from '../src/services/matches.js';
import type { Menduch } from '../src/server.js';
import {
  createTestMenduch,
  startMatch,
  TestUser,
  type RoomBody,
  type SnapshotBody,
} from './helpers.js';

let m: Menduch;
let ana: TestUser;
let beto: TestUser;
let caro: TestUser;
let dani: TestUser;

beforeAll(async () => {
  m = await createTestMenduch();
  [ana, beto, caro, dani] = await Promise.all([
    TestUser.signUp(m, 'Ana'),
    TestUser.signUp(m, 'Beto'),
    TestUser.signUp(m, 'Caro'),
    TestUser.signUp(m, 'Dani'),
  ]);
});
afterAll(async () => {
  await m.database.close();
});

type Err = { error: { code: string } };

/** Play a match to the end, each seat choosing the first non-fold legal move. */
async function playOut(
  matchId: string,
  bySeat: TestUser[],
  maxMoves = 2000,
): Promise<SnapshotBody> {
  for (let i = 0; i < maxMoves; i++) {
    const spectator = await bySeat[0]!.get<SnapshotBody>(`/api/matches/${matchId}`);
    if (spectator.body.status !== 'playing') return spectator.body;
    const seat = spectator.body.awaiting[0]!;
    const snap = await bySeat[seat]!.get<SnapshotBody>(`/api/matches/${matchId}?seat=${seat}`);
    const move =
      snap.body.legalMoves.find((mv) => mv.startsWith('play_card') || mv.startsWith('move:')) ??
      snap.body.legalMoves.find((mv) => mv === 'answer:no_quiero') ??
      snap.body.legalMoves[0]!;
    const res = await bySeat[seat]!.post(`/api/matches/${matchId}/moves`, { seat, move });
    if (res.status !== 200) throw new Error(`move failed: ${JSON.stringify(res.body)}`);
  }
  throw new Error('match did not end');
}

describe('truco 1v1 with the engine as authority', () => {
  let roomId: string;
  let matchId: string;

  beforeAll(async () => {
    ({ roomId, matchId } = await startMatch(ana, [ana, beto], {
      gameId: 'truco',
      config: { targetScore: 15 },
    }));
  });

  it('each seat gets only its own cards; spectators get none', async () => {
    const live = await m.store.get(matchId);
    const state = live?.state as truco.TrucoState;
    const s0 = await ana.get<SnapshotBody>(`/api/matches/${matchId}?seat=0`);
    const s1 = await beto.get<SnapshotBody>(`/api/matches/${matchId}?seat=1`);
    const spec = await caro.get<SnapshotBody>(`/api/matches/${matchId}`);
    expect(s0.body.view.myCards).toEqual(state.hand.inHand[0]);
    expect(s1.body.view.myCards).toEqual(state.hand.inHand[1]);
    for (const card of state.hand.inHand[1] ?? []) {
      expect(JSON.stringify(s0.body)).not.toContain(`"${card}"`);
      expect(JSON.stringify(spec.body)).not.toContain(`"${card}"`);
    }
    expect(spec.body.seat).toBeNull();
    expect(spec.body.legalMoves).toEqual([]);
    expect(s0.body.awaiting).toEqual([0]);
    expect(s0.body.legalMoves).toContain('call:truco');
  });

  it('you cannot look at or play for a seat that is not yours', async () => {
    expect((await beto.get(`/api/matches/${matchId}?seat=0`)).status).toBe(403);
    const res = await beto.post<Err>(`/api/matches/${matchId}/moves`, { seat: 0, move: 'fold' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('not_your_seat');
  });

  it('illegal and malformed moves are rejected', async () => {
    const outOfTurn = await beto.post<Err>(`/api/matches/${matchId}/moves`, {
      seat: 1,
      move: 'call:truco',
    });
    expect(outOfTurn.status).toBe(422);
    expect(outOfTurn.body.error.code).toBe('not_your_turn');
    const bad = await ana.post<Err>(`/api/matches/${matchId}/moves`, {
      seat: 0,
      move: 'call:flower',
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('invalid_move');
    const notHeld = await ana.post<Err>(`/api/matches/${matchId}/moves`, {
      seat: 0,
      move: { type: 'play_card', card: '9-espada' },
    });
    expect(notHeld.status).toBe(400);
  });

  it('concurrent moves are serialized: exactly one wins', async () => {
    const snap = await ana.get<SnapshotBody>(`/api/matches/${matchId}?seat=0`);
    const card = snap.body.legalMoves.find((x) => x.startsWith('play_card'))!;
    const results = await Promise.all([
      ana.post(`/api/matches/${matchId}/moves`, { seat: 0, move: card }),
      ana.post(`/api/matches/${matchId}/moves`, { seat: 0, move: card }),
    ]);
    expect(results.map((r) => r.status).toSorted((x, y) => x - y)).toEqual([200, 422]);
    expect((await m.store.get(matchId))?.seq).toBe(1);
  });

  it('replay is not available while playing', async () => {
    const res = await caro.get<Err>(`/api/matches/${matchId}/replay`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('match_in_progress');
  });

  it('survives losing the live store (rebuilds from the event log)', async () => {
    const before = await m.store.get(matchId);
    const fresh = new MemoryLiveStore();
    const service = new MatchService({ ...m.ctx, store: fresh });
    const snap = await service.snapshot(matchId, 0);
    expect(snap.seq).toBe(before?.seq);
    expect((await fresh.get(matchId))?.state).toEqual(before?.state);
  });

  it('plays to the end; room finishes, ratings update and the replay matches', async () => {
    const final = await playOut(matchId, [ana, beto]);
    expect(final.status).toBe('finished');
    expect(final.outcome?.over).toBe(true);
    const winners = final.outcome?.winners ?? [];
    expect(winners).toHaveLength(1);

    const room = await ana.get<RoomBody>(`/api/rooms/${roomId}`);
    expect(room.body.status).toBe('finished');
    const after = await ana.post<Err>(`/api/matches/${matchId}/moves`, { seat: 0, move: 'fold' });
    expect(after.body.error.code).toBe('match_over');

    const ranking =
      await ana.get<{ userId: string; rating: number; wins: number; games: number }[]>(
        '/api/rankings/truco',
      );
    const winnerId = winners[0] === 0 ? ana.id : beto.id;
    const top = ranking.body[0];
    expect(top).toMatchObject({ userId: winnerId, wins: 1, games: 1 });
    expect(top?.rating).toBeGreaterThan(1200);
    expect(ranking.body[1]?.rating).toBeLessThan(1200);

    const log = await caro.get<{
      seed: string;
      config: truco.TrucoConfig;
      events: { seat: number; move: string; at: number }[];
    }>(`/api/matches/${matchId}/replay`);
    expect(log.status).toBe(200);
    const rebuilt = replay(
      trucoEngine,
      log.body.config,
      2,
      log.body.seed,
      log.body.events.map((e) => ({
        seat: e.seat,
        move: trucoEngine.decodeMove(e.move),
        now: e.at,
      })),
    );
    expect(rebuilt).toEqual((await m.store.get(matchId))?.state);
  });
});

describe('take control / give back to the agent', () => {
  it('a seat in agent mode rejects human moves until the owner takes control', async () => {
    const agent = await caro.post<{ id: string }>('/api/me/agents', {
      name: 'Bot',
      clientName: 'Claude',
    });
    const created = await caro.post<RoomBody>('/api/rooms', { gameId: 'chess' });
    const roomId = created.body.id;
    await caro.post(`/api/rooms/${roomId}/join`, {
      seat: 0,
      mode: 'agent',
      agentId: agent.body.id,
    });
    await dani.post(`/api/rooms/${roomId}/join`, { seat: 1 });
    const { body } = await caro.post<SnapshotBody>(`/api/rooms/${roomId}/start`);

    const blocked = await caro.post<Err>(`/api/matches/${body.matchId}/moves`, {
      seat: 0,
      move: 'e2e4',
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('seat_in_agent_mode');

    const taken = await caro.post<RoomBody>(`/api/rooms/${roomId}/seats/0/mode`, { mode: 'human' });
    expect(taken.body.seats[0]?.mode).toBe('human');
    expect(
      (await caro.post(`/api/matches/${body.matchId}/moves`, { seat: 0, move: 'e2e4' })).status,
    ).toBe(200);

    const back = await caro.post<RoomBody>(`/api/rooms/${roomId}/seats/0/mode`, { mode: 'agent' });
    expect(back.body.seats[0]?.mode).toBe('agent');
    // Dani has no agent on seat 1.
    const noAgent = await dani.post<Err>(`/api/rooms/${roomId}/seats/1/mode`, { mode: 'agent' });
    expect(noAgent.body.error.code).toBe('no_agent');
  });
});

describe('chess', () => {
  it("scholar's mate ends the game and updates agent stats", async () => {
    const agent = await ana.post<{ id: string }>('/api/me/agents', {
      name: 'Opus',
      clientName: 'Claude',
      model: 'claude-opus-5-5',
    });
    const created = await ana.post<RoomBody>('/api/rooms', { gameId: 'chess' });
    const roomId = created.body.id;
    await ana.post(`/api/rooms/${roomId}/join`, { seat: 0, mode: 'agent', agentId: agent.body.id });
    await beto.post(`/api/rooms/${roomId}/join`, { seat: 1 });
    const { body } = await ana.post<SnapshotBody>(`/api/rooms/${roomId}/start`);
    await ana.post<RoomBody>(`/api/rooms/${roomId}/seats/0/mode`, { mode: 'human' });

    const moves: [TestUser, number, string][] = [
      [ana, 0, 'e4'],
      [beto, 1, 'e5'],
      [ana, 0, 'Qh5'],
      [beto, 1, 'Nc6'],
      [ana, 0, 'Bc4'],
      [beto, 1, 'Nf6'],
      [ana, 0, 'Qxf7#'],
    ];
    let last: { seq: number; over: boolean } = { seq: 0, over: false };
    for (const [u, seat, move] of moves) {
      const res = await u.post<{ seq: number; over: boolean }>(
        `/api/matches/${body.matchId}/moves`,
        {
          seat,
          move,
        },
      );
      expect(res.status).toBe(200);
      last = res.body;
    }
    expect(last).toEqual({ seq: 7, over: true });
    const stats = await ana.get<{ clientKey: string; wins: number }[]>(
      '/api/rankings/chess/agents',
    );
    expect(stats.body).toContainEqual(
      expect.objectContaining({ clientKey: 'claude-opus-5-5', wins: 1 }),
    );
  });
});

describe('coach notes and team signals', () => {
  it('limits live instructions per hand and resets on the next hand', async () => {
    const created = await ana.post<RoomBody>('/api/rooms', {
      gameId: 'truco',
      coachNotesPerSegment: 2,
    });
    const roomId = created.body.id;
    await ana.post(`/api/rooms/${roomId}/join`, { seat: 0 });
    await beto.post(`/api/rooms/${roomId}/join`, { seat: 1 });

    const pre = await ana.post(`/api/rooms/${roomId}/coach-notes`, {
      seat: 0,
      kind: 'pregame',
      text: 'Jugá agresivo, cantá truco con dos cartas buenas',
    });
    expect(pre.status).toBe(201);
    const early = await ana.post<Err>(`/api/rooms/${roomId}/coach-notes`, {
      seat: 0,
      kind: 'live',
      text: 'x',
    });
    expect(early.body.error.code).toBe('not_playing');
    expect(
      (await beto.post(`/api/rooms/${roomId}/coach-notes`, { seat: 0, kind: 'pregame', text: 'x' }))
        .status,
    ).toBe(403);

    const { body } = await ana.post<SnapshotBody>(`/api/rooms/${roomId}/start`);
    const live = (text: string) =>
      ana.post<Err>(`/api/rooms/${roomId}/coach-notes`, { seat: 0, kind: 'live', text });
    expect((await live('Cantá envido')).status).toBe(201);
    expect((await live('No quieras el truco')).status).toBe(201);
    const third = await live('Andate al mazo');
    expect(third.status).toBe(429);
    expect(third.body.error.code).toBe('coach_limit');

    const current = await ana.get<{ pregame: unknown[]; live: unknown[]; remainingLive: number }>(
      `/api/rooms/${roomId}/coach-notes?seat=0`,
    );
    expect(current.body.pregame).toHaveLength(1);
    expect(current.body.live).toHaveLength(2);
    expect(current.body.remainingLive).toBe(0);

    // Seat 0 is mano: folding ends hand 1.
    await ana.post(`/api/matches/${body.matchId}/moves`, { seat: 0, move: 'fold' });
    expect((await live('Nueva mano')).status).toBe(201);
    const next = await ana.get<{ live: unknown[]; remainingLive: number }>(
      `/api/rooms/${roomId}/coach-notes?seat=0`,
    );
    expect(next.body.live).toHaveLength(1);
    expect(next.body.remainingLive).toBe(1);
  });

  it('2v2 signals are only visible to the team', async () => {
    const { matchId } = await startMatch(ana, [ana, beto, caro, dani], {
      gameId: 'truco',
      seats: 4,
    });
    const sent = await ana.post(`/api/matches/${matchId}/signals`, {
      seat: 0,
      signal: 'guiño: ancho de espada',
    });
    expect(sent.status).toBe(201);
    const partner = await caro.get<{ signal: string }[]>(`/api/matches/${matchId}/signals?seat=2`);
    expect(partner.body.map((s) => s.signal)).toEqual(['guiño: ancho de espada']);
    const rival = await beto.get<{ signal: string }[]>(`/api/matches/${matchId}/signals?seat=1`);
    expect(rival.body).toEqual([]);
    // Beto cannot read team 0 signals by asking for seat 0.
    expect((await beto.get(`/api/matches/${matchId}/signals?seat=0`)).status).toBe(403);
  });
});

describe('playing against the server bot', () => {
  it('the bot answers every move until the match ends', async () => {
    const created = await ana.post<RoomBody>('/api/rooms', {
      gameId: 'truco',
      config: { targetScore: 15 },
    });
    const roomId = created.body.id;
    await ana.post(`/api/rooms/${roomId}/join`, { seat: 0 });
    expect((await beto.post(`/api/rooms/${roomId}/bot`, {})).status).toBe(403);
    const withBot = await ana.post<RoomBody>(`/api/rooms/${roomId}/bot`, {});
    expect(withBot.body.seats[1]).toMatchObject({ mode: 'fallback_bot', user: { id: ana.id } });
    const { body } = await ana.post<SnapshotBody>(`/api/rooms/${roomId}/start`);

    // Humans cannot play the bot's seat.
    const res = await ana.post<Err>(`/api/matches/${body.matchId}/moves`, {
      seat: 1,
      move: 'fold',
    });
    expect(res.status).toBe(403);

    const waitFor = async (pred: (s: SnapshotBody) => boolean) => {
      for (let i = 0; i < 200; i++) {
        const s = await ana.get<SnapshotBody>(`/api/matches/${body.matchId}?seat=0`);
        if (pred(s.body)) return s.body;
        await new Promise((r) => setTimeout(r, 10));
      }
      throw new Error('timed out waiting for the bot');
    };

    let snap = await waitFor((s) => s.status !== 'playing' || s.awaiting.includes(0));
    let moves = 0;
    while (snap.status === 'playing') {
      const move =
        snap.legalMoves.find((mv) => mv.startsWith('play_card')) ??
        snap.legalMoves.find((mv) => mv === 'answer:quiero') ??
        snap.legalMoves[0]!;
      expect((await ana.post(`/api/matches/${body.matchId}/moves`, { seat: 0, move })).status).toBe(
        200,
      );
      moves++;
      const seq = snap.seq;
      snap = await waitFor(
        (s) => s.status !== 'playing' || (s.seq > seq && s.awaiting.includes(0)),
      );
    }
    expect(moves).toBeGreaterThan(3);
    expect(snap.outcome?.over).toBe(true);
    // Self-play against your own bot does not change ratings.
    const ranking = await ana.get<{ userId: string; games: number }[]>('/api/rankings/truco');
    expect(ranking.body.find((r) => r.userId === ana.id)?.games).toBe(1);
  });
});

describe('la voz de la mesa', () => {
  it('calls come with a verse in the seat personality and land in the chat', async () => {
    const created = await ana.post<RoomBody>('/api/rooms', { gameId: 'truco' });
    const roomId = created.body.id;
    await ana.post(`/api/rooms/${roomId}/join`, { seat: 0 });
    await beto.post(`/api/rooms/${roomId}/join`, { seat: 1 });
    const bad = await ana.post<Err>(`/api/rooms/${roomId}/seats/0/personality`, {
      personality: 'mufa',
    });
    expect(bad.body.error.code).toBe('invalid_personality');
    expect(
      (await beto.post(`/api/rooms/${roomId}/seats/0/personality`, { personality: 'picante' }))
        .status,
    ).toBe(403);
    const set = await ana.post<RoomBody & { seats: { personality: string }[] }>(
      `/api/rooms/${roomId}/seats/0/personality`,
      { personality: 'picante' },
    );
    expect(set.body.seats[0]?.personality).toBe('picante');

    const { body } = await ana.post<SnapshotBody>(`/api/rooms/${roomId}/start`);
    await ana.post(`/api/matches/${body.matchId}/moves`, { seat: 0, move: 'call:truco' });
    const snap = await beto.get<SnapshotBody & { lastMove: { line: string } }>(
      `/api/matches/${body.matchId}?seat=1`,
    );
    expect(snap.body.lastMove.line).toMatch(/truco/i);

    // Playing a card says nothing.
    await beto.post(`/api/matches/${body.matchId}/moves`, { seat: 1, move: 'answer:quiero' });
    const chat = await ana.get<{ text: string; kind: string; author: { name: string } }[]>(
      `/api/rooms/${roomId}/chat`,
    );
    expect(chat.body.map((c) => c.kind)).toEqual(['verso', 'verso']);
    expect(chat.body[0]?.author.name).toBe('Ana');
    expect(chat.body[1]?.author.name).toBe('Beto');
  });

  it('the server bot talks too, as "Bot"', async () => {
    const created = await ana.post<RoomBody>('/api/rooms', { gameId: 'truco' });
    const roomId = created.body.id;
    await ana.post(`/api/rooms/${roomId}/join`, { seat: 0 });
    await ana.post(`/api/rooms/${roomId}/bot`, { seat: 1 });
    await ana.post(`/api/rooms/${roomId}/seats/1/personality`, { personality: 'chamuyero' });
    const { body } = await ana.post<SnapshotBody>(`/api/rooms/${roomId}/start`);
    await ana.post(`/api/matches/${body.matchId}/moves`, { seat: 0, move: 'call:envido' });
    // The bot answers the envido (quiero or no quiero) and says something.
    let chat: { kind: string; author: { kind: string; name: string } }[] = [];
    for (let i = 0; i < 100 && chat.length < 2; i++) {
      chat = (await ana.get<typeof chat>(`/api/rooms/${roomId}/chat`)).body;
      await new Promise((r) => setTimeout(r, 20));
    }
    expect(chat[1]).toMatchObject({ kind: 'verso', author: { kind: 'bot', name: 'Bot' } });
  });
});
