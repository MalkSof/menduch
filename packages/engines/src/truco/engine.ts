import type { GameEngine } from '../core/engine.js';
import { applyTruco, currentSeats, DEFAULT_TRUCO_CONFIG, legalMoves, setupTruco } from './logic.js';
import { decodeTrucoMove, encodeTrucoMove, trucoConfigSchema, trucoMoveSchema } from './moves.js';
import { trucoRules } from './rules.js';
import type { TrucoConfig, TrucoMove, TrucoState, TrucoView } from './types.js';
import { trucoView } from './view.js';

export const trucoEngine: GameEngine<TrucoState, TrucoMove, TrucoView, TrucoConfig> = {
  id: 'truco',
  seatCounts: [2, 4],
  configSchema: trucoConfigSchema,
  moveSchema: trucoMoveSchema,
  defaultConfig: () => ({ ...DEFAULT_TRUCO_CONFIG }),
  setup: (config, seats, seed) => setupTruco(trucoConfigSchema.parse(config), seats, seed),
  legalMoves,
  apply: (state, seat, move) => applyTruco(state, seat, move),
  view: trucoView,
  isOver: (state) =>
    state.winner === null
      ? { over: false }
      : {
          over: true,
          winners: Array.from({ length: state.seats }, (_, i) => i).filter(
            (seat) => seat % 2 === state.winner,
          ),
          score: [state.score[0], state.score[1]],
        },
  currentSeats,
  segment: (state) => state.hand.number,
  encodeMove: encodeTrucoMove,
  decodeMove: decodeTrucoMove,
  rules: trucoRules,
};
