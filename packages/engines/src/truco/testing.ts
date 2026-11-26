import { cloneState } from '../core/engine.js';
import type { CardId } from './cards.js';
import type { TrucoState } from './types.js';

/**
 * Test helper: replace the cards of the current hand. Intended for tests and
 * scripted scenarios only; must be used before any card is played.
 */
export function withHands(
  state: TrucoState,
  hands: CardId[][],
  overrides: { score?: [number, number] } = {},
): TrucoState {
  if (hands.length !== state.seats) {
    throw new Error(`Expected ${state.seats} hands, got ${hands.length}`);
  }
  const all = hands.flat();
  if (new Set(all).size !== all.length) throw new Error('Duplicate cards in rigged hands');
  const s = cloneState(state);
  s.hand.dealt = hands.map((h) => h.slice());
  s.hand.inHand = hands.map((h) => h.slice());
  if (overrides.score) s.score = [overrides.score[0], overrides.score[1]];
  return s;
}
