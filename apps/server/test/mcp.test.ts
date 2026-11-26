import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import type { RunningServer } from '../src/server.js';
import { startTestServer, TestUser } from './helpers.js';

let server: RunningServer;
let ana: TestUser;
let beto: TestUser;
const clients: Client[] = [];

interface Agent {
  client: Client;
  call: <T = Record<string, unknown>>(name: string, args?: Record<string, unknown>) => Promise<T>;
  callRaw: (
    name: string,
    args?: Record<string, unknown>,
  ) => Promise<{ isError: boolean | undefined; text: string }>;
}

async function connect(token: string): Promise<Agent> {
  const client = new Client({ name: 'menduch-test-agent', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${server.url}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  await client.connect(transport);
  clients.push(client);
  const callRaw = async (name: string, args: Record<string, unknown> = {}) => {
    const res = (await client.callTool({ name, arguments: args })) as {
      isError?: boolean;
      content: { type: string; text?: string }[];
    };
    return { isError: res.isError, text: res.content.map((c) => c.text ?? '').join('') };
  };
  const call = async <T>(name: string, args: Record<string, unknown> = {}) => {
    const res = await callRaw(name, args);
    if (res.isError) throw new Error(`${name} failed: ${res.text}`);
    return JSON.parse(res.text) as T;
  };
  return { client, call, callRaw };
}

async function agentToken(
  user: TestUser,
  name: string,
): Promise<{ agentId: string; token: string }> {
  const a = await user.post<{ id: string }>('/api/me/agents', { name, clientName: name });
  const t = await user.post<{ token: string }>(`/api/me/agents/${a.body.id}/token`);
  expect(t.status).toBe(201);
  expect(t.body.token.startsWith('mdc_')).toBe(true);
  return { agentId: a.body.id, token: t.body.token };
}

beforeAll(async () => {
  server = await startTestServer();
  [ana, beto] = await Promise.all([
    TestUser.signUp(server, 'Ana'),
    TestUser.signUp(server, 'Beto'),
  ]);
});
afterAll(async () => {
  await Promise.allSettled(clients.map((c) => c.close()));
  await server.close();
});

describe('MCP server', () => {
  it('rejects requests without credentials and advertises OAuth discovery', async () => {
    const res = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate') ?? '').toMatch(/Bearer/i);

    const prm = (await (
      await fetch(`${server.url}/.well-known/oauth-protected-resource/mcp`)
    ).json()) as {
      resource: string;
      authorization_servers: string[];
      scopes_supported?: string[];
    };
    expect(prm.resource).toMatch(/\/mcp$/);
    expect(prm.authorization_servers.length).toBeGreaterThan(0);
    expect(prm.scopes_supported).toEqual(
      expect.arrayContaining(['rooms:read', 'rooms:write', 'matches:play']),
    );

    const as = (await (
      await fetch(`${server.url}/.well-known/oauth-authorization-server`)
    ).json()) as {
      authorization_endpoint: string;
      token_endpoint: string;
    };
    expect(as.authorization_endpoint).toMatch(/oauth2\/authorize/);
    expect(as.token_endpoint).toMatch(/oauth2\/token/);
  });

  it('rejects invalid personal tokens', async () => {
    const res = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { authorization: 'Bearer mdc_nope', 'content-type': 'application/json' },
      body: '{}',
    });
    expect(res.status).toBe(401);
  });

  it('lists tools with descriptions written for LLMs', async () => {
    const { token } = await agentToken(ana, 'Lister');
    const agent = await connect(token);
    const tools = await agent.client.listTools();
    const names = tools.tools.map((t) => t.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'list_rooms',
        'create_room',
        'join_room',
        'leave_room',
        'get_state',
        'legal_moves',
        'play',
        'wait_for_turn',
        'say',
        'signal_partner',
        'get_rules',
      ]),
    );
    expect(agent.client.getInstructions()).toMatch(/coach/i);
    const rules = await agent.call<string>('get_rules', { game: 'truco', locale: 'es' });
    expect(rules).toContain('Envido');
  });

  it('two agents play a full truco match through MCP', async () => {
    const a = await agentToken(ana, 'Claude de Ana');
    const b = await agentToken(beto, 'GPT de Beto');
    const agentA = await connect(a.token);
    const agentB = await connect(b.token);

    const created = await agentA.call<{ room_id: string; invite_link: string; your_seat: number }>(
      'create_room',
      { game: 'truco', players: 2, target_score: 15 },
    );
    expect(created.your_seat).toBe(0);
    expect(created.invite_link).toMatch(/\/i\//);

    // Beto's agent joins with the invite link his friend sent.
    const joined = await agentB.call<{ your_seat: number }>('join_room', {
      invite_code: created.invite_link,
    });
    expect(joined.your_seat).toBe(1);

    // Ana coaches from the web before the match.
    await ana.post(`/api/rooms/${created.room_id}/coach-notes`, {
      seat: 0,
      kind: 'pregame',
      text: 'Jugá tranquilo, no cantes falta envido',
    });

    const started = await agentA.call<{ match_id: string }>('start_match', {
      room_id: created.room_id,
    });
    const matchId = started.match_id;

    // Agents can talk in character with their moves.
    const persona = await agentA.call<{ your_personality: string; personality_style: string }>(
      'get_state',
    );
    expect(persona.your_personality).toBe('clasico');
    expect(persona.personality_style).toMatch(/Classic/);
    const said = await agentA.call<{ said: string }>('play', {
      move: 'call:truco',
      line: '¡Truco, y prepará los porotos!',
    });
    expect(said.said).toBe('¡Truco, y prepará los porotos!');
    await agentB.call('play', { move: 'answer:quiero' });

    const first = await agentA.call<{ coach: { strategy: string[] }; controller: string }>(
      'get_state',
    );
    expect(first.coach.strategy).toEqual(['Jugá tranquilo, no cantes falta envido']);
    expect(first.controller).toBe('you');

    interface State {
      your_turn: boolean;
      status: string;
      legal_moves: string[];
      view: { myCards: string[] };
    }

    async function playLoop(agent: Agent, other: Agent) {
      for (let i = 0; i < 400; i++) {
        const w = await agent.call<{ status: string }>('wait_for_turn', {
          match_id: matchId,
          timeout_s: 5,
        });
        if (w.status === 'match_over') return;
        if (w.status !== 'your_turn') continue;
        const s = await agent.call<State>('get_state', { match_id: matchId });
        if (s.status !== 'playing') return;
        // The other agent never sees these cards.
        const theirs = await other.call<State>('get_state', { match_id: matchId });
        // lastHand.revealed legitimately shows the previous hand's cards.
        const { lastHand: _lastHand, ...current } = theirs.view as Record<string, unknown>;
        for (const card of s.view.myCards) {
          expect(JSON.stringify(current)).not.toContain(`"${card}"`);
        }
        const move =
          s.legal_moves.find((m) => m.startsWith('play_card:')) ??
          s.legal_moves.find((m) => m === 'answer:quiero') ??
          s.legal_moves[0];
        if (!move) continue;
        const res = await agent.callRaw('play', { move, match_id: matchId });
        // Racing with the other agent is fine; anything else is a bug.
        if (res.isError && !/not_your_turn|concurrent/.test(res.text)) throw new Error(res.text);
      }
      throw new Error('match did not end');
    }

    await Promise.all([playLoop(agentA, agentB), playLoop(agentB, agentA)]);

    const final = await agentA.call<{
      status: string;
      outcome: { over: boolean; winners: number[] };
    }>('get_state', { match_id: matchId });
    expect(final.status).toBe('finished');
    expect(final.outcome.over).toBe(true);
    expect(final.outcome.winners).toHaveLength(1);

    // Model rankings picked up both clients.
    const stats = await ana.get<{ clientKey: string; games: number }[]>(
      '/api/rankings/truco/agents',
    );
    expect(stats.body.map((s) => s.clientKey)).toEqual(
      expect.arrayContaining(['Claude de Ana', 'GPT de Beto']),
    );
  });

  it('the DT can take control: the agent is blocked until it is given back', async () => {
    const a = await agentToken(ana, 'Opus');
    const agent = await connect(a.token);
    const room = await agent.call<{ room_id: string }>('create_room', { game: 'chess' });
    await agent.call('add_bot', { room_id: room.room_id });
    const { match_id } = await agent.call<{ match_id: string }>('start_match', {
      room_id: room.room_id,
    });

    // Ana takes control from the web.
    await ana.post(`/api/rooms/${room.room_id}/seats/0/mode`, { mode: 'human' });
    const blocked = await agent.callRaw('play', { move: 'move:e2e4', match_id });
    expect(blocked.isError).toBe(true);
    expect(blocked.text).toMatch(/seat_not_agent_controlled/);
    const s = await agent.call<{ controller: string; your_turn: boolean; note: string }>(
      'get_state',
      { match_id },
    );
    expect(s.controller).toBe('human');
    expect(s.your_turn).toBe(false);
    expect(s.note).toMatch(/took control/);

    await ana.post(`/api/rooms/${room.room_id}/seats/0/mode`, { mode: 'agent' });
    const played = await agent.call<{ played: string }>('play', { move: 'move:e2e4', match_id });
    expect(played.played).toBe('move:e2e4');
    // The bot answers and wait_for_turn wakes up.
    const w = await agent.call<{ status: string }>('wait_for_turn', { match_id, timeout_s: 10 });
    expect(w.status).toBe('your_turn');
  });

  it('if an agent does not move in time, the server bot plays for it', async () => {
    const a = await agentToken(ana, 'Lento');
    const agent = await connect(a.token);
    const room = await agent.call<{ room_id: string }>('create_room', { game: 'truco' });
    await server.services.rooms.row(room.room_id);
    // Shortest allowed per-move timer.
    await server.ctx.db
      .update((await import('../src/db/schema/index.js')).room)
      .set({
        config: {
          ...((await server.services.rooms.row(room.room_id)).config as object),
          turnTimeoutSec: 5,
        },
      })
      .where(
        (await import('drizzle-orm')).eq(
          (await import('../src/db/schema/index.js')).room.id,
          room.room_id,
        ),
      );
    await agent.call('add_bot', { room_id: room.room_id });
    const { match_id } = await agent.call<{ match_id: string }>('start_match', {
      room_id: room.room_id,
    });

    const notices: unknown[] = [];
    const off = await server.store.subscribe('menduch:room-updates', (msg) => {
      const m = msg as { kind: string; payload: unknown };
      if (m.kind === 'notice') notices.push(m.payload);
    });
    // The agent (seat 0, mano) never plays. After ~5 s the bot moves for it.
    const deadline = Date.now() + 9000;
    let seq = 0;
    while (Date.now() < deadline && seq === 0) {
      await new Promise((r) => setTimeout(r, 250));
      seq = (await server.services.matches.snapshot(match_id, null)).seq;
    }
    await off();
    expect(seq).toBeGreaterThan(0);
    expect(notices).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'turn_warning', seat: 0 }),
        expect.objectContaining({ kind: 'fallback_played', seat: 0 }),
      ]),
    );
  }, 20_000);

  it('a revoked agent loses access', async () => {
    const a = await agentToken(beto, 'Temporal');
    const agent = await connect(a.token);
    await agent.call('list_rooms');
    await beto.req('DELETE', `/api/me/agents/${a.agentId}`);
    const res = await fetch(`${server.url}/mcp`, {
      method: 'POST',
      headers: { authorization: `Bearer ${a.token}`, 'content-type': 'application/json' },
      body: '{}',
    });
    expect(res.status).toBe(403);
  });
});
