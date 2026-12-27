import {
  bigint,
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { user } from './auth.js';

export const agentStatus = pgEnum('agent_status', ['active', 'revoked']);
export const roomVisibility = pgEnum('room_visibility', ['public', 'private']);
export const roomStatus = pgEnum('room_status', ['lobby', 'playing', 'finished']);
export const seatMode = pgEnum('seat_mode', ['agent', 'human', 'fallback_bot', 'house_ai']);
export const matchStatus = pgEnum('match_status', ['playing', 'finished', 'aborted']);
export const coachNoteKind = pgEnum('coach_note_kind', ['pregame', 'live']);

const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
};

/** An AI agent connected by a user (via MCP OAuth or a personal token). */
export const agent = pgTable(
  'agent',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** OAuth client id when connected through MCP OAuth. */
    oauthClientId: text('oauth_client_id'),
    /** Detected client / model, e.g. "Claude", "claude-opus-5-5". Used for model rankings. */
    clientName: text('client_name'),
    model: text('model'),
    status: agentStatus('status').default('active').notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('agent_user_idx').on(t.userId),
    uniqueIndex('agent_user_oauth_client_uq').on(t.userId, t.oauthClientId),
  ],
);

export const room = pgTable(
  'room',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    gameId: text('game_id').notNull(),
    config: jsonb('config').notNull(),
    seatCount: integer('seat_count').notNull(),
    visibility: roomVisibility('visibility').default('public').notNull(),
    /** Secret code for invite links (private rooms are only reachable through it). */
    inviteCode: text('invite_code').notNull().unique(),
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    status: roomStatus('status').default('lobby').notNull(),
    /** Max live coach notes per seat per segment (hand in truco). */
    coachNotesPerSegment: integer('coach_notes_per_segment').default(2).notNull(),
    currentMatchId: text('current_match_id'),
    ...timestamps,
  },
  (t) => [index('room_status_visibility_idx').on(t.status, t.visibility)],
);

export const seat = pgTable(
  'seat',
  {
    roomId: text('room_id')
      .notNull()
      .references(() => room.id, { onDelete: 'cascade' }),
    index: integer('index').notNull(),
    ownerUserId: text('owner_user_id').references(() => user.id, { onDelete: 'set null' }),
    agentId: text('agent_id').references(() => agent.id, { onDelete: 'set null' }),
    mode: seatMode('mode').default('human').notNull(),
    ready: boolean('ready').default(false).notNull(),
    /** Table personality: how the bot plays and how the seat talks (see engines/bots.ts). */
    personality: text('personality').default('clasico').notNull(),
    /** The DT's game plan for a seat played by the house AI (mode `house_ai`). */
    playbook: jsonb('playbook'),
  },
  (t) => [primaryKey({ columns: [t.roomId, t.index] })],
);

export const match = pgTable(
  'match',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id')
      .notNull()
      .references(() => room.id, { onDelete: 'cascade' }),
    gameId: text('game_id').notNull(),
    config: jsonb('config').notNull(),
    seatCount: integer('seat_count').notNull(),
    seed: text('seed').notNull(),
    status: matchStatus('status').default('playing').notNull(),
    /** Snapshot of who sat where when the match started. */
    lineup: jsonb('lineup').notNull(),
    outcome: jsonb('outcome'),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (t) => [index('match_room_idx').on(t.roomId)],
);

/** Append-only move log. `seed + events` reproduces the match exactly. */
export const matchEvent = pgTable(
  'match_event',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    matchId: text('match_id')
      .notNull()
      .references(() => match.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    seat: integer('seat').notNull(),
    move: jsonb('move').notNull(),
    /** Server timestamp passed to the engine (ms since epoch). */
    at: bigint('at', { mode: 'number' }).notNull(),
    /** Who acted: 'human' | 'agent' | 'fallback_bot'. */
    actor: text('actor').notNull(),
    agentId: text('agent_id'),
    ...timestamps,
  },
  (t) => [uniqueIndex('match_event_seq_uq').on(t.matchId, t.seq)],
);

export const coachNote = pgTable(
  'coach_note',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id')
      .notNull()
      .references(() => room.id, { onDelete: 'cascade' }),
    matchId: text('match_id').references(() => match.id, { onDelete: 'cascade' }),
    seatIndex: integer('seat_index').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    kind: coachNoteKind('kind').notNull(),
    text: text('text').notNull(),
    segment: integer('segment'),
    /** Button order for the house AI (engines TRUCO_ORDERS); null for free text. */
    order: text('order'),
    /** One-shot orders are marked once the house AI obeyed them. */
    done: boolean('done').default(false).notNull(),
    ...timestamps,
  },
  (t) => [index('coach_note_room_seat_idx').on(t.roomId, t.seatIndex)],
);

/** Private signals between partners (truco 2v2 "señas"). */
export const teamSignal = pgTable(
  'team_signal',
  {
    id: text('id').primaryKey(),
    matchId: text('match_id')
      .notNull()
      .references(() => match.id, { onDelete: 'cascade' }),
    team: integer('team').notNull(),
    seatIndex: integer('seat_index').notNull(),
    signal: text('signal').notNull(),
    fromAgentId: text('from_agent_id'),
    ...timestamps,
  },
  (t) => [index('team_signal_match_team_idx').on(t.matchId, t.team)],
);

export const chatMessage = pgTable(
  'chat_message',
  {
    id: text('id').primaryKey(),
    roomId: text('room_id')
      .notNull()
      .references(() => room.id, { onDelete: 'cascade' }),
    matchId: text('match_id'),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    agentId: text('agent_id'),
    seatIndex: integer('seat_index'),
    text: text('text').notNull(),
    /** 'chat' = typed message, 'verso' = what a seat said with a call. */
    kind: text('kind').default('chat').notNull(),
    ...timestamps,
  },
  (t) => [index('chat_room_idx').on(t.roomId, t.createdAt)],
);

/** Elo rating per user and game. */
export const rating = pgTable(
  'rating',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    gameId: text('game_id').notNull(),
    rating: integer('rating').default(1200).notNull(),
    games: integer('games').default(0).notNull(),
    wins: integer('wins').default(0).notNull(),
    losses: integer('losses').default(0).notNull(),
    draws: integer('draws').default(0).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.gameId] })],
);

/** Aggregated results per agent client/model ("Claude vs GPT at truco"). */
export const agentStat = pgTable(
  'agent_stat',
  {
    clientKey: text('client_key').notNull(),
    gameId: text('game_id').notNull(),
    games: integer('games').default(0).notNull(),
    wins: integer('wins').default(0).notNull(),
    losses: integer('losses').default(0).notNull(),
    draws: integer('draws').default(0).notNull(),
  },
  (t) => [primaryKey({ columns: [t.clientKey, t.gameId] })],
);

/**
 * Page views per day, for the owner's dashboard. No cookies and no IP addresses are kept:
 * `visitor` is a keyed hash that changes every day, so one row says "somebody opened this page
 * today" and nothing links it to the same person tomorrow.
 */
export const pageView = pgTable(
  'page_view',
  {
    /** Calendar day in the site's time zone. */
    day: date('day').notNull(),
    visitor: text('visitor').notNull(),
    path: text('path').notNull(),
    /** Site the visitor came from when they first opened this page that day ('' if none). */
    referrer: text('referrer').default('').notNull(),
    views: integer('views').default(1).notNull(),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.day, t.visitor, t.path] })],
);

/**
 * Best marks of Vuelta Porteña, one row per board and player. Nobody signs in to race: `player` is
 * a random id the browser made up, never shown to others.
 */
export const raceScore = pgTable(
  'race_score',
  {
    /** `vuelta:palermo` or `corta:palermo` (ms), `derrape:palermo` (points) or `dia:2026-12-25`. */
    board: text('board').notNull(),
    player: text('player').notNull(),
    name: text('name').notNull(),
    car: text('car').notNull(),
    score: integer('score').notNull(),
    ...timestamps,
  },
  (t) => [
    primaryKey({ columns: [t.board, t.player] }),
    index('race_score_board_idx').on(t.board, t.score),
  ],
);

/**
 * The lap behind a challenge link of Vuelta Porteña: whoever opens it races against that car.
 * The browser makes up the id, so the link can be sent before the lap finishes uploading.
 */
export const raceGhost = pgTable(
  'race_ghost',
  {
    id: text('id').primaryKey(),
    player: text('player').notNull(),
    name: text('name').notNull(),
    car: text('car').notNull(),
    circuit: text('circuit').notNull(),
    /** `vuelta`, or `corta` for the 45-second race. */
    kind: text('kind').notNull(),
    /** Milliseconds. */
    score: integer('score').notNull(),
    /** x, y, heading and progress five times a second, each as the change from the one before. */
    track: jsonb('track').$type<number[]>().notNull(),
    ...timestamps,
  },
  (t) => [index('race_ghost_player_idx').on(t.player, t.createdAt)],
);

/** Points each player made for the neighbourhood they race for, one row per day and player. */
export const raceBarrio = pgTable(
  'race_barrio',
  {
    day: date('day').notNull(),
    player: text('player').notNull(),
    barrio: text('barrio').notNull(),
    points: integer('points').notNull(),
    ...timestamps,
  },
  (t) => [primaryKey({ columns: [t.day, t.player] })],
);
