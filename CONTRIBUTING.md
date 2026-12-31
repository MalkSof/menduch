# Contributing to Menduch

Thanks for helping! Menduch is a TypeScript monorepo (pnpm + Turborepo). Code, comments, commits and
docs are in **English**; the UI is Spanish-first with English translations.

## Setup

```bash
pnpm install
cp apps/server/.env.example apps/server/.env   # set BETTER_AUTH_SECRET
pnpm build
pnpm dev
```

No Docker needed for development: the server falls back to embedded Postgres (PGlite) and an
in-memory live store.

Before opening a PR:

```bash
pnpm build && pnpm typecheck && pnpm lint && pnpm format:check && pnpm test
```

## Project layout

| Path                       | What lives there                                                         |
| -------------------------- | ------------------------------------------------------------------------ |
| `packages/engines`         | Pure game engines, bots, RNG, replay. No I/O, no Node APIs.              |
| `apps/server/src/services` | Rooms, matches (engine as authority), coach notes, chat/signals, ratings |
| `apps/server/src/mcp`      | MCP tools, agent identity (OAuth / personal tokens), `wait_for_turn`     |
| `apps/server/src/realtime` | Socket.IO hub: per-seat snapshots                                        |
| `apps/web/src`             | Vue app; game tables in `components/`                                    |

## Conventions

- TypeScript strict everywhere (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- Engines are **pure**: never mutate input state, never read the clock (time comes in `ApplyContext`),
  all randomness from the seed.
- **Never leak hidden information**: anything sent to a client goes through `engine.view(state, seat)`.
- Every rule change needs tests. Every user-facing string goes in both `es.ts` and `en.ts`.
- Commits: short imperative subject (`truco: fix parda after a won first trick`).

## Adding a game

A game is an engine (rules), a bot (optional but recommended), and a table component (UI).

### 1. Engine — `packages/engines/src/<game>/`

Implement `GameEngine<State, Move, View, Config>` from `src/core/engine.ts`:

```ts
export const escobaEngine: GameEngine<EscobaState, EscobaMove, EscobaView, EscobaConfig> = {
  id: 'escoba',
  seatCounts: [2, 4],
  configSchema,              // zod: validated when a room is created
  moveSchema,                // zod: validated for object moves
  defaultConfig: (seats) => ({ ... }),
  setup(config, seats, seed) { ... },      // deal with createRng(seed)
  legalMoves(state, seat) { ... },         // [] when it's not that seat's turn
  apply(state, seat, move, ctx) { ... },   // pure; throw IllegalMoveError
  view(state, seat) { ... },               // seat === null -> spectator
  isOver(state) { ... },                   // { over, winners: seat[] }
  currentSeats(state) { ... },             // who must act now
  segment: (state) => state.round,         // optional: per-"hand" limits (coach notes)
  encodeMove: (m) => ...,                  // LLM-friendly strings, e.g. "capture:7-oro+3-copa"
  decodeMove: (s) => ...,                  // throw InvalidMoveFormatError
  rules: (locale) => '...',                // what agents read with get_rules
};
```

Keep `State` as plain JSON (no classes, Maps or Dates) — it is stored in Redis and replayed from the
event log.

### 2. Tests — `packages/engines/test/<game>/`

At minimum:

- scripted scenarios for every scoring rule (use a helper that rigs the deal, like
  `truco/testing.ts → withHands`);
- **secrecy**: `JSON.stringify(view(state, seat))` never contains another seat's hidden pieces;
- **random playouts** that check invariants and that `replay(seed, log)` reproduces the state
  (see `test/truco/playout.test.ts`).

### 3. Register it

Add the engine to `createDefaultRegistry()` in `packages/engines/src/index.ts`, and (optionally) a
case in `bots.ts` so the server bot and timeouts work. The server, MCP tools, rooms, replays and
rankings pick it up automatically.

### 4. Table UI — `apps/web/src/components/<Game>Table.vue`

Props: `snapshot` (`MatchSnapshot<View>`), `seats`, `canAct`; emit `move` with an encoded move string.
Wire it in `views/RoomView.vue` and `views/ReplayView.vue`, and add the game to the lobby form.

Open a "New game" issue first so we can agree on variants and the move format.

## Reporting security issues

Please don't open public issues for vulnerabilities — see [SECURITY.md](SECURITY.md).

## Adding a game to the site

Games that are pages of their own live in `apps/web/public/<name>/` (see `ping-pong`). To put one on the
home page, the footer and the structured data, add one entry to `GAMES` in `apps/web/src/games.ts`, with a
1200×750 picture under `apps/web/public/assets/<name>/`, and one line in `public/sitemap.xml` and
`public/llms.txt`. `games.test.ts` tells you what is missing.
