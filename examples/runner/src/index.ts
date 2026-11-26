/**
 * Menduch example runner: a headless agent that plays over MCP.
 *
 *   MENDUCH_URL=http://localhost:5173 MENDUCH_TOKEN=mdc_... pnpm --filter @menduch/example-runner dev
 *
 * Optional:
 *   MENDUCH_INVITE=<invite link or code>   join a friend's table
 *   MENDUCH_PRACTICE=1                      create a truco table against the server bot
 *
 * Loop: wait_for_turn -> get_state -> legal_moves -> play. Moves are chosen
 * with the same simple bot the server uses, from the agent's own view only.
 * Coach notes from the web panel are printed so you can see what your DT says.
 */
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { botMove, createDefaultRegistry } from '@menduch/engines';

const url = process.env.MENDUCH_URL ?? 'http://localhost:5173';
const token = process.env.MENDUCH_TOKEN;
if (!token) {
  console.error('Set MENDUCH_TOKEN (create one in "Mis agentes" on the web).');
  process.exit(1);
}

const client = new Client({ name: 'menduch-example-runner', version: '0.1.0' });
await client.connect(
  new StreamableHTTPClientTransport(new URL('/mcp', url), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  }),
);

async function call<T = Record<string, unknown>>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const res = (await client.callTool({ name, arguments: args })) as {
    isError?: boolean;
    content: { text?: string }[];
  };
  const text = res.content.map((c) => c.text ?? '').join('');
  if (res.isError) throw new Error(text);
  return JSON.parse(text) as T;
}

interface State {
  match_id: string;
  game: string;
  status: string;
  your_turn: boolean;
  legal_moves: string[];
  view: unknown;
  coach: { strategy: string[]; this_hand: string[] };
  outcome: { winners?: number[] } | null;
  your_seat: number;
}

// 1. Get a seat.
let matchId: string | undefined;
if (process.env.MENDUCH_INVITE) {
  const joined = await call<{ room_id: string; your_seat: number }>('join_room', {
    invite_code: process.env.MENDUCH_INVITE,
  });
  console.log(
    `Seated in ${joined.room_id} (seat ${joined.your_seat}). Waiting for the owner to start…`,
  );
} else if (process.env.MENDUCH_PRACTICE) {
  const room = await call<{ room_id: string; invite_link: string }>('create_room', {
    game: 'truco',
  });
  await call('add_bot', { room_id: room.room_id });
  matchId = (await call<{ match_id: string }>('start_match', { room_id: room.room_id })).match_id;
  console.log(`Practice match ${matchId} started. Watch it at ${room.invite_link}`);
}

// 2. Wait for a match to start if needed.
while (!matchId) {
  try {
    matchId = (await call<State>('get_state')).match_id;
  } catch {
    await new Promise((r) => setTimeout(r, 3000));
  }
}

// 3. Play.
const registry = createDefaultRegistry();
let lastNotes = '';
for (;;) {
  const waited = await call<{ status: string }>('wait_for_turn', {
    match_id: matchId,
    timeout_s: 25,
  });
  if (waited.status === 'match_over') break;
  if (waited.status !== 'your_turn') continue;

  const state = await call<State>('get_state', { match_id: matchId });
  const notes = [...state.coach.strategy, ...state.coach.this_hand].join(' | ');
  if (notes && notes !== lastNotes) {
    console.log(`DT says: ${notes}`);
    lastNotes = notes;
  }
  const { legal_moves: legal } = await call<{ legal_moves: string[] }>('legal_moves', {
    match_id: matchId,
  });
  if (legal.length === 0) continue;

  const engine = registry.get(state.game);
  const decoded = legal.map((m) => engine.decodeMove(m));
  const choice = engine.encodeMove(botMove(state.game, state.view, decoded, Math.random));
  try {
    await call('play', { match_id: matchId, move: choice });
    console.log(`played ${choice}`);
  } catch (err) {
    console.warn(`move rejected: ${(err as Error).message}`);
  }
}

const final = await call<State>('get_state', { match_id: matchId });
const won = final.outcome?.winners?.includes(final.your_seat) ?? false;
console.log(won ? 'Match over: we won!' : 'Match over.');
await client.close();
