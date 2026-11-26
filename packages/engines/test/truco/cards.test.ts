import { describe, expect, it } from 'vitest';
import {
  DECK,
  envidoPoints,
  florPoints,
  hasFlor,
  isCardId,
  trucoRank,
  type CardId,
} from '../../src/truco/cards.js';

describe('deck', () => {
  it('has 40 unique cards without 8s and 9s', () => {
    expect(DECK).toHaveLength(40);
    expect(new Set(DECK).size).toBe(40);
    expect(DECK.some((c) => c.startsWith('8-') || c.startsWith('9-'))).toBe(false);
  });

  it('validates card ids', () => {
    expect(isCardId('1-espada')).toBe(true);
    expect(isCardId('8-espada')).toBe(false);
    expect(isCardId('1-espadas')).toBe(false);
  });
});

describe('truco hierarchy', () => {
  // Groups from strongest to weakest; cards in a group tie.
  const groups: CardId[][] = [
    ['1-espada'],
    ['1-basto'],
    ['7-espada'],
    ['7-oro'],
    ['3-espada', '3-basto', '3-oro', '3-copa'],
    ['2-espada', '2-basto', '2-oro', '2-copa'],
    ['1-copa', '1-oro'],
    ['12-espada', '12-basto', '12-oro', '12-copa'],
    ['11-espada', '11-basto', '11-oro', '11-copa'],
    ['10-espada', '10-basto', '10-oro', '10-copa'],
    ['7-copa', '7-basto'],
    ['6-espada', '6-basto', '6-oro', '6-copa'],
    ['5-espada', '5-basto', '5-oro', '5-copa'],
    ['4-espada', '4-basto', '4-oro', '4-copa'],
  ];

  it('covers the whole deck', () => {
    expect(groups.flat().toSorted()).toEqual(DECK.toSorted());
  });

  it('ties cards within a group', () => {
    for (const group of groups) {
      const ranks = new Set(group.map(trucoRank));
      expect(ranks.size).toBe(1);
    }
  });

  it('orders groups strictly', () => {
    for (let i = 0; i < groups.length - 1; i++) {
      const a = trucoRank(groups[i]![0]!);
      const b = trucoRank(groups[i + 1]![0]!);
      expect(a).toBeGreaterThan(b);
    }
  });
});

describe('envido points', () => {
  it.each<[CardId[], number]>([
    [['7-oro', '6-oro', '4-copa'], 33],
    [['12-oro', '11-oro', '1-copa'], 20],
    [['10-espada', '1-espada', '3-copa'], 21],
    [['7-oro', '5-copa', '3-basto'], 7],
    [['10-oro', '11-copa', '12-basto'], 0],
    [['7-oro', '6-oro', '5-oro'], 33], // three of a suit: best two
    [['4-basto', '5-basto', '7-copa'], 29],
    [['1-espada', '7-espada', '4-copa'], 28],
  ])('%j = %i', (cards, points) => {
    expect(envidoPoints(cards)).toBe(points);
  });
});

describe('flor', () => {
  it('detects three cards of the same suit', () => {
    expect(hasFlor(['1-oro', '5-oro', '12-oro'])).toBe(true);
    expect(hasFlor(['1-oro', '5-oro', '12-copa'])).toBe(false);
  });

  it('scores 20 + card values', () => {
    expect(florPoints(['7-oro', '6-oro', '5-oro'])).toBe(38);
    expect(florPoints(['10-oro', '11-oro', '12-oro'])).toBe(20);
  });
});
