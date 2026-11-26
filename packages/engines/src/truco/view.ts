import { envidoPoints, hasFlor } from './cards.js';
import { currentSeats } from './logic.js';
import { teamOf, trucoValue } from './scoring.js';
import type { TrucoState, TrucoView } from './types.js';

/**
 * Build the view for one seat (or a spectator when `seat` is null).
 * Never includes other seats' cards, the deck, or the RNG state.
 */
export function trucoView(state: TrucoState, seat: number | null): TrucoView {
  const { hand } = state;
  const isPlayer = seat !== null && seat >= 0 && seat < state.seats;
  const myDealt = isPlayer ? (hand.dealt[seat] ?? []) : [];
  const top = hand.pending[hand.pending.length - 1];

  return {
    seat: isPlayer ? seat : null,
    myTeam: isPlayer ? teamOf(seat) : null,
    seats: state.seats,
    config: { ...state.config },
    score: [state.score[0], state.score[1]],
    handNumber: hand.number,
    dealer: hand.dealer,
    mano: hand.mano,
    awaiting: currentSeats(state),
    turn: hand.turn,
    myCards: isPlayer ? (hand.inHand[seat] ?? []).slice() : [],
    myEnvido: isPlayer ? envidoPoints(myDealt) : null,
    myFlor: isPlayer && state.config.flor ? hasFlor(myDealt) : null,
    cardCounts: hand.inHand.map((cards) => cards.length),
    tricks: structuredClone(hand.tricks),
    pending: top
      ? { kind: top.kind, call: top.call, bySeat: top.bySeat, respondents: top.respondents.slice() }
      : null,
    envido: structuredClone(hand.envido),
    truco: { ...hand.truco, currentValue: trucoValue(hand.truco.level) },
    flor: hand.flor
      ? { sung: hand.flor.sung.slice(), chain: hand.flor.chain.slice(), status: hand.flor.status }
      : null,
    handScored: structuredClone(hand.scored),
    lastHand: structuredClone(state.history[state.history.length - 1] ?? null),
    stats: structuredClone(state.stats),
    over: state.winner !== null,
    winnerTeam: state.winner,
  };
}
