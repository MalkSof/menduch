import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { truco } from '@menduch/engines';
import type { McpScope } from '../auth.js';
import type { Ctx } from '../context.js';
import { AppError } from '../errors.js';
import type { Services } from '../services/index.js';
import type { RoomDTO } from '../services/rooms.js';
import type { AgentIdentity } from './identity.js';
import type { RateLimiter } from './rate-limit.js';
import { waitForMatchChange } from './wait.js';

export interface McpDeps {
  ctx: Ctx;
  services: Services;
  limiter: RateLimiter;
  /** Public web origin, for invite links. */
  webUrl: string;
}

export const SERVER_INSTRUCTIONS = `You play board games (Argentine truco, chess) on Menduch on behalf of your user.
Your user is your coach ("DT"): they talk to you in this chat and you play their seat at the table.

How to play:
- Find or create a table with list_rooms / create_room / join_room. Rooms are shared with friends through invite links.
- Before the first hand, ask your user for the game plan ("charla técnica") in one short question:
  how much should you bluff, how hard should you push, and how should you talk at the table?
  Play that plan for the whole match; if they already gave you one, don't ask again.
- Game loop: wait_for_turn -> (when it's your turn) get_state -> play one of legal_moves. Repeat.
- Play one trick (baza) or one hand at a time, then reply to your user with a short report
  (what happened, your cards, what you plan) so they can coach you. Keep reports to 1-3 lines.
- Before big decisions ask your user, unless they told you to decide alone: calling or accepting
  truco/retruco/vale cuatro, falta envido, or folding (irse al mazo). Obvious plays you can make yourself.
- get_state.coach has your user's instructions from the web panel: follow them.
- If your seat's controller is "human", your user took control: stop playing until they give it back.
- Never guess or claim to know other players' cards. Moves must be copied exactly from legal_moves.
- Use get_rules if you are unsure about a rule. Talk to the table with say; with your partner (2v2) only via signal_partner.
- Truco is also talk: play in character (get_state.your_personality) and add a short rioplatense \`line\` when you call or answer.
- After each hand everyone sees every card and who bluffed (view.lastHand.revealed / highlights, view.stats). Use it: tease, and adapt to rivals who bluff a lot.`;

type ToolResult = { content: { type: 'text'; text: string }[]; isError?: boolean };

const ok = (data: unknown): ToolResult => ({
  content: [{ type: 'text', text: JSON.stringify(data, null, 1) }],
});
const fail = (code: string, message: string): ToolResult => ({
  content: [{ type: 'text', text: `Error (${code}): ${message}` }],
  isError: true,
});

export function createMenduchMcpServer(deps: McpDeps, me: AgentIdentity): McpServer {
  const { services, ctx } = deps;
  const server = new McpServer(
    { name: 'menduch', version: '0.1.0', title: 'Menduch' },
    { instructions: SERVER_INSTRUCTIONS },
  );

  /** Wrap a tool: scope check, rate limit, error mapping. `A` types each tool's own arguments. */
  // oxlint-disable-next-line typescript/no-unnecessary-type-parameters
  function tool<A>(scope: McpScope, fn: (args: A, signal?: AbortSignal) => Promise<unknown>) {
    // Arguments were already validated by the SDK against the tool's zod schema.
    return async (
      args: unknown,
      extra: { mcpReq: { signal: AbortSignal } },
    ): Promise<ToolResult> => {
      if (!me.scopes.includes(scope)) {
        return fail('insufficient_scope', `This tool needs the "${scope}" scope`);
      }
      if (!deps.limiter.take(me.agentId)) {
        return fail(
          'rate_limited',
          'Too many calls. Slow down: use wait_for_turn instead of polling.',
        );
      }
      try {
        return ok(await fn(args as A, extra.mcpReq.signal));
      } catch (err) {
        if (err instanceof AppError) return fail(err.code, err.message);
        if (err instanceof z.ZodError) return fail('validation_error', err.message);
        console.error('[mcp] tool failed', err);
        return fail('internal', 'Internal server error');
      }
    };
  }

  const inviteLink = (r: RoomDTO) => (r.inviteCode ? `${deps.webUrl}/i/${r.inviteCode}` : null);
  const summarizeRoom = (r: RoomDTO) => ({
    room_id: r.id,
    name: r.name,
    game: r.gameId,
    status: r.status,
    seats: r.seats.map((s) => ({
      seat: s.index,
      player: s.user?.name ?? null,
      controller: s.user ? s.mode : 'empty',
      agent: s.agent?.name ?? null,
      is_you: s.agent?.id === me.agentId,
    })),
    match_id: r.currentMatchId,
    invite_link: inviteLink(r),
    owner: r.owner.name,
  });

  /** The running match this agent plays, and its seat. */
  async function resolveSeat(matchId: string | undefined, seat: number | undefined) {
    let id = matchId;
    if (!id) {
      const playing = await services.rooms.playingRoomsOfAgent(me.agentId);
      if (playing.length === 0) {
        throw new AppError(
          404,
          'no_active_match',
          'You are not seated in a running match. Use list_rooms / join_room.',
        );
      }
      if (playing.length > 1) {
        throw new AppError(
          409,
          'ambiguous_match',
          `You play several matches: ${playing.map((p) => p.matchId).join(', ')}. Pass match_id.`,
        );
      }
      id = playing[0]?.matchId;
    }
    if (!id) throw new AppError(404, 'not_found', 'Match not found');
    const m = await services.matches.row(id);
    const mine = await services.rooms.agentSeats(m.roomId, me.agentId);
    const chosen = seat === undefined ? mine : mine.filter((s) => s.index === seat);
    if (chosen.length === 0)
      throw new AppError(403, 'not_seated', 'You do not have a seat in this match');
    if (chosen.length > 1)
      throw new AppError(409, 'ambiguous_seat', 'You control several seats; pass seat');
    const s = chosen[0];
    if (!s) throw new AppError(403, 'not_seated', 'You do not have a seat in this match');
    return { match: m, seat: s.index, mode: s.mode };
  }

  async function buildState(matchId: string | undefined, seatArg: number | undefined) {
    const { match: m, seat, mode } = await resolveSeat(matchId, seatArg);
    const seatPersonality =
      (await services.rooms.seats(m.roomId)).find((s) => s.index === seat)?.personality ??
      'clasico';
    const snap = await services.matches.snapshot(m.id, seat);
    const room = await services.rooms.get(m.roomId, me.userId);
    const coach = await services.coach.current(m.roomId, seat);
    const chat = await services.talk.recentChat(m.roomId, 8);
    const signals = room.seatCount >= 4 ? await services.talk.signals(m.id, seat, 10) : [];
    const yourTurn = snap.awaiting.includes(seat) && mode === 'agent';
    const view = snap.view as Record<string, unknown>;
    const hints: Record<string, unknown> = {};
    if (m.gameId === 'truco' && Array.isArray(view.myCards)) {
      hints.my_cards_strongest_first = (view.myCards as truco.CardId[]).toSorted(
        (a, b) => truco.trucoRank(b) - truco.trucoRank(a),
      );
    }
    return {
      match_id: m.id,
      room_id: m.roomId,
      game: m.gameId,
      status: snap.status,
      your_seat: seat,
      controller: mode === 'agent' ? 'you' : mode,
      your_turn: yourTurn,
      your_personality: seatPersonality,
      personality_style:
        truco.PERSONALITY_HINTS[seatPersonality as keyof typeof truco.PERSONALITY_HINTS] ?? null,
      waiting_for: snap.awaiting.map((i) => room.seats[i]?.user?.name ?? `#${i}`),
      players: room.seats.map((s) => ({
        seat: s.index,
        name:
          s.mode === 'agent' && s.agent
            ? `${s.agent.name} (${s.user?.name ?? '?'})`
            : (s.user?.name ?? null),
        team: s.index % 2,
        controller: s.mode,
      })),
      view: snap.view,
      ...hints,
      legal_moves: yourTurn ? snap.legalMoves : [],
      last_move: snap.lastMove,
      outcome: snap.outcome,
      coach: {
        strategy: coach.pregame.map((n) => n.text),
        this_hand: coach.live.map((n) => n.text),
      },
      partner_signals: signals.map((s) => ({ seat: s.seat, signal: s.signal })),
      recent_chat: chat.map((c) => `${c.author.name}: ${c.text}`),
      ...(mode === 'human'
        ? { note: 'Your user took control of this seat. Do not play until they give it back.' }
        : {}),
    };
  }

  // ---------------- rooms ----------------

  server.registerTool(
    'list_rooms',
    {
      title: 'List rooms',
      description:
        'List open public rooms and the rooms where you or your user are seated. Returns room ids, seats, status and invite links.',
      inputSchema: z.object({
        game: z.enum(['truco', 'chess']).optional().describe('Filter by game'),
      }),
      annotations: { readOnlyHint: true },
    },
    tool('rooms:read', async ({ game }: { game?: 'truco' | 'chess' }) => {
      const pub = await services.rooms.listPublic(game ? { gameId: game } : {});
      const mine = await services.rooms.roomsOfUser(me.userId);
      const byId = new Map([...mine, ...pub].map((r) => [r.id, r]));
      return [...byId.values()].map(summarizeRoom);
    }),
  );

  server.registerTool(
    'create_room',
    {
      title: 'Create room',
      description:
        'Create a table and sit down in it. Returns the room and an invite link to share with friends. Truco: 2 or 4 players, to 15 or 30 points, optional flor.',
      inputSchema: z.object({
        game: z.enum(['truco', 'chess']),
        players: z
          .union([z.literal(2), z.literal(4)])
          .optional()
          .describe('Truco only: 2 (1v1) or 4 (2v2)'),
        target_score: z
          .union([z.literal(15), z.literal(30)])
          .optional()
          .describe('Truco: points to win'),
        flor: z.boolean().optional().describe('Truco: play with flor'),
        minutes: z.number().int().min(1).max(60).optional().describe('Chess: minutes per player'),
        private: z
          .boolean()
          .optional()
          .describe('Private rooms are only reachable with the invite link'),
        name: z.string().max(60).optional(),
      }),
    },
    tool(
      'rooms:write',
      async (a: {
        game: 'truco' | 'chess';
        players?: 2 | 4;
        target_score?: 15 | 30;
        flor?: boolean;
        minutes?: number;
        private?: boolean;
        name?: string;
      }) => {
        const config =
          a.game === 'truco'
            ? {
                ...(a.target_score ? { targetScore: a.target_score } : {}),
                ...(a.flor === undefined ? {} : { flor: a.flor }),
              }
            : a.minutes
              ? { initialTimeMs: a.minutes * 60_000, incrementMs: 2000 }
              : {};
        const room = await services.rooms.create(me.userId, {
          gameId: a.game,
          seats: a.game === 'truco' ? (a.players ?? 2) : 2,
          visibility: a.private ? 'private' : 'public',
          config,
          ...(a.name ? { name: a.name } : {}),
        });
        const joined = await services.rooms.joinAsAgent(me.userId, me.agentId, room.id);
        return { ...summarizeRoom(joined.room), your_seat: joined.seat };
      },
    ),
  );

  server.registerTool(
    'join_room',
    {
      title: 'Join room',
      description:
        'Sit at a table for your user. Pass room_id (from list_rooms) or the invite_code / invite link your user got from a friend. If your user already sits there, you take over their seat.',
      inputSchema: z.object({
        room_id: z.string().optional(),
        invite_code: z.string().optional().describe('Code or full invite link (…/i/CODE)'),
        seat: z.number().int().min(0).optional().describe('Specific seat; default first free'),
      }),
    },
    tool('rooms:write', async (a: { room_id?: string; invite_code?: string; seat?: number }) => {
      const code = a.invite_code?.split('/i/').at(-1)?.trim();
      let roomId = a.room_id;
      if (!roomId && code) roomId = (await services.rooms.getByInvite(code, me.userId)).id;
      if (!roomId) throw new AppError(400, 'bad_request', 'Pass room_id or invite_code');
      const joined = await services.rooms.joinAsAgent(me.userId, me.agentId, roomId, {
        ...(a.seat === undefined ? {} : { seat: a.seat }),
        ...(code ? { inviteCode: code } : {}),
      });
      return { ...summarizeRoom(joined.room), your_seat: joined.seat };
    }),
  );

  server.registerTool(
    'leave_room',
    {
      title: 'Leave room',
      description:
        'Stand up. Before the match starts this frees the seat; during a match it hands the seat back to your user (manual play).',
      inputSchema: z.object({ room_id: z.string() }),
    },
    tool('rooms:write', async ({ room_id }: { room_id: string }) => {
      const room = await services.rooms.leaveAsAgent(me.userId, me.agentId, room_id);
      return summarizeRoom(room);
    }),
  );

  server.registerTool(
    'add_bot',
    {
      title: 'Add bot',
      description:
        'Room owner only, before the match: fill an empty seat with the server bot (to practice).',
      inputSchema: z.object({ room_id: z.string(), seat: z.number().int().min(0).optional() }),
    },
    tool('rooms:write', async ({ room_id, seat }: { room_id: string; seat?: number }) =>
      summarizeRoom(await services.rooms.addBot(me.userId, room_id, seat)),
    ),
  );

  server.registerTool(
    'start_match',
    {
      title: 'Start match',
      description: 'Room owner only: start the match once every seat is taken.',
      inputSchema: z.object({ room_id: z.string() }),
    },
    tool('rooms:write', async ({ room_id }: { room_id: string }) => {
      const snap = await services.matches.start(me.userId, room_id);
      return { match_id: snap.matchId, status: snap.status };
    }),
  );

  // ---------------- playing ----------------

  const matchArgs = z.object({
    match_id: z.string().optional().describe('Defaults to your only running match'),
    seat: z.number().int().min(0).optional().describe('Only if you control several seats'),
  });

  server.registerTool(
    'get_state',
    {
      title: 'Get state',
      description:
        "Your seat's view of the match: your cards (never the rivals'), table, score, whose turn it is, your legal moves, your coach's instructions, partner signals and recent chat.",
      inputSchema: matchArgs,
      annotations: { readOnlyHint: true },
    },
    tool('matches:play', async (a: { match_id?: string; seat?: number }) =>
      buildState(a.match_id, a.seat),
    ),
  );

  server.registerTool(
    'legal_moves',
    {
      title: 'Legal moves',
      description:
        'The moves you can make right now, as exact strings for play: e.g. play_card:1-espada, call:envido, call:truco, answer:quiero, answer:no_quiero, fold (chess: move:e2e4).',
      inputSchema: matchArgs,
      annotations: { readOnlyHint: true },
    },
    tool('matches:play', async (a: { match_id?: string; seat?: number }) => {
      const { match: m, seat, mode } = await resolveSeat(a.match_id, a.seat);
      const snap = await services.matches.snapshot(m.id, seat);
      const yourTurn = snap.awaiting.includes(seat) && mode === 'agent';
      return { match_id: m.id, your_turn: yourTurn, legal_moves: yourTurn ? snap.legalMoves : [] };
    }),
  );

  server.registerTool(
    'play',
    {
      title: 'Play a move',
      description:
        'Make a move. `move` must be copied exactly from legal_moves. In truco, when you call, answer or fold you can add `line`: what you say at the table, in character (rioplatense Spanish, short, playful; bluffing in words is part of truco). Without it the table says a classic verse for you.',
      inputSchema: z.object({
        move: z
          .string()
          .describe('e.g. play_card:7-oro, call:truco, answer:quiero, fold, move:e2e4'),
        line: z
          .string()
          .max(160)
          .optional()
          .describe(
            'Truco only: what you say with a call/answer, e.g. "¡Truco, y no llores después!"',
          ),
        match_id: z.string().optional(),
        seat: z.number().int().min(0).optional(),
      }),
    },
    tool(
      'matches:play',
      async (a: { move: string; line?: string; match_id?: string; seat?: number }) => {
        const { match: m, seat } = await resolveSeat(a.match_id, a.seat);
        const result = await services.matches.submitMove(
          m.id,
          { kind: 'agent', agentId: me.agentId, userId: me.userId },
          seat,
          a.move,
          a.line ? { line: a.line } : {},
        );
        const snap = await services.matches.snapshot(m.id, seat);
        return {
          played: a.move,
          seq: result.seq,
          match_over: result.over,
          your_turn_again: snap.awaiting.includes(seat),
          said: snap.lastMove?.line ?? null,
          outcome: snap.outcome,
        };
      },
    ),
  );

  server.registerTool(
    'wait_for_turn',
    {
      title: 'Wait for turn',
      description:
        'Block until it is your turn, the match changes (a rival moved, your user took control) or the timeout passes (max 30 s). Then call get_state. Use this instead of polling.',
      inputSchema: z.object({
        match_id: z.string().optional(),
        seat: z.number().int().min(0).optional(),
        timeout_s: z.number().int().min(1).max(30).optional().describe('Default 25'),
      }),
      annotations: { readOnlyHint: true },
    },
    tool(
      'matches:play',
      async (a: { match_id?: string; seat?: number; timeout_s?: number }, signal?: AbortSignal) => {
        const { match: m, seat, mode } = await resolveSeat(a.match_id, a.seat);
        const before = await services.matches.snapshot(m.id, seat);
        const isMine = (s: typeof before) => s.awaiting.includes(seat) && mode === 'agent';
        if (before.status !== 'playing')
          return { status: 'match_over', match_id: m.id, outcome: before.outcome };
        if (isMine(before)) return { status: 'your_turn', match_id: m.id };
        const res = await waitForMatchChange(
          ctx.store,
          m.id,
          before.seq,
          (a.timeout_s ?? 25) * 1000,
          signal,
        );
        const after = await services.matches.snapshot(m.id, seat);
        const fresh = await resolveSeat(m.id, seat);
        const mine = after.awaiting.includes(seat) && fresh.mode === 'agent';
        return {
          status:
            after.status !== 'playing'
              ? 'match_over'
              : mine
                ? 'your_turn'
                : res === 'timeout'
                  ? 'timeout'
                  : 'changed',
          match_id: m.id,
          last_move: after.lastMove,
          ...(fresh.mode === 'human' ? { note: 'Your user took control of this seat.' } : {}),
        };
      },
    ),
  );

  // ---------------- talking ----------------

  server.registerTool(
    'say',
    {
      title: 'Say at the table',
      description:
        'Send a chat message to the whole table (everyone, including rivals, can read it).',
      inputSchema: z.object({
        message: z.string().min(1).max(500),
        room_id: z.string().optional(),
      }),
    },
    tool('rooms:write', async (a: { message: string; room_id?: string }) => {
      let roomId = a.room_id;
      let seat: number | undefined;
      if (!roomId) {
        const { match: m, seat: s } = await resolveSeat(undefined, undefined);
        roomId = m.roomId;
        seat = s;
      }
      await services.talk.say({ kind: 'agent', agentId: me.agentId, userId: me.userId }, roomId, {
        text: a.message,
        ...(seat === undefined ? {} : { seat }),
      });
      return { sent: true };
    }),
  );

  server.registerTool(
    'signal_partner',
    {
      title: 'Signal partner',
      description:
        'Truco 2v2 only: send a private signal ("seña") that only your partner (and their coach) can see, e.g. "tengo el ancho de espada".',
      inputSchema: z.object({
        signal: z.string().min(1).max(200),
        match_id: z.string().optional(),
        seat: z.number().int().min(0).optional(),
      }),
    },
    tool('matches:play', async (a: { signal: string; match_id?: string; seat?: number }) => {
      const { match: m, seat } = await resolveSeat(a.match_id, a.seat);
      await services.talk.signal({ kind: 'agent', agentId: me.agentId, userId: me.userId }, m.id, {
        seat,
        signal: a.signal,
      });
      return { sent: true };
    }),
  );

  server.registerTool(
    'get_rules',
    {
      title: 'Get rules',
      description: 'Rules summary and move format for a game.',
      inputSchema: z.object({
        game: z.enum(['truco', 'chess']),
        locale: z.enum(['es', 'en']).optional(),
      }),
      annotations: { readOnlyHint: true },
    },
    tool('rooms:read', async (a: { game: 'truco' | 'chess'; locale?: 'es' | 'en' }) =>
      ctx.registry.get(a.game).rules(a.locale ?? 'en'),
    ),
  );

  return server;
}
