import { describe, expect, it } from 'vitest';
import { trucoEngine } from '../../src/truco/engine.js';
import { newGame, play } from '../helpers/truco.js';

const H = [
  ['7-oro', '6-oro', '4-copa'],
  ['1-espada', '2-basto', '3-basto'],
] as const;
const game = () => newGame({ hands: H.map((h) => [...h]) });

const hiddenCardsOf = (seat: number, played: string[] = []) =>
  (H[seat] ?? []).filter((c) => !played.includes(c));

describe('truco view', () => {
  it('shows own cards and hints, never the rival cards', () => {
    const v = trucoEngine.view(game(), 0);
    expect(v.seat).toBe(0);
    expect(v.myTeam).toBe(0);
    expect(v.myCards).toEqual(H[0]);
    expect(v.myEnvido).toBe(33);
    expect(v.cardCounts).toEqual([3, 3]);
    const json = JSON.stringify(v);
    for (const card of hiddenCardsOf(1)) expect(json).not.toContain(`"${card}"`);
    expect(json).not.toMatch(/"rng"|"dealt"|"inHand"/);
  });

  it('spectators see no cards in hand', () => {
    const v = trucoEngine.view(game(), null);
    expect(v.seat).toBeNull();
    expect(v.myCards).toEqual([]);
    expect(v.myEnvido).toBeNull();
    const json = JSON.stringify(v);
    for (const card of [...hiddenCardsOf(0), ...hiddenCardsOf(1)])
      expect(json).not.toContain(`"${card}"`);
  });

  it('played cards are public', () => {
    const s = play(game(), [0, 'play_card:4-copa']);
    const v = trucoEngine.view(s, 1);
    expect(v.tricks[0]?.plays).toEqual([{ seat: 0, card: '4-copa' }]);
    expect(v.cardCounts).toEqual([2, 3]);
    const json = JSON.stringify(v);
    for (const card of hiddenCardsOf(0, ['4-copa'])) expect(json).not.toContain(`"${card}"`);
  });

  it('exposes the pending call and who must answer', () => {
    const v = trucoEngine.view(play(game(), [0, 'call:truco']), 1);
    expect(v.pending).toEqual({ kind: 'truco', call: 'truco', bySeat: 0, respondents: [1] });
    expect(v.awaiting).toEqual([1]);
  });

  it('lastHand shows the envido winner cards once the hand is over', () => {
    const s = play(game(), [0, 'call:envido'], [1, 'answer:quiero'], [0, 'fold']);
    const v = trucoEngine.view(s, 1);
    expect(v.lastHand?.shown).toEqual({ 0: H[0] });
    expect(v.lastHand?.points).toEqual([2, 1]);
  });
});
