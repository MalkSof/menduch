/** Spanish 40-card deck (no 8s, 9s or jokers). */
export const SUITS = ['espada', 'basto', 'oro', 'copa'] as const;
export const RANKS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const;

export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number];
/** Canonical card id, e.g. "1-espada", "7-oro", "12-copa". */
export type CardId = `${Rank}-${Suit}`;

export interface Card {
  rank: Rank;
  suit: Suit;
}

export const DECK: readonly CardId[] = SUITS.flatMap((suit) =>
  RANKS.map((rank): CardId => `${rank}-${suit}`),
);

const CARD_SET: ReadonlySet<string> = new Set(DECK);

export function isCardId(value: string): value is CardId {
  return CARD_SET.has(value);
}

export function parseCard(id: CardId): Card {
  const dash = id.indexOf('-');
  return { rank: Number(id.slice(0, dash)) as Rank, suit: id.slice(dash + 1) as Suit };
}

/**
 * Truco strength of a card: higher beats lower, equal values tie (parda).
 * 1♠ > 1♣ > 7♠ > 7♦ > 3s > 2s > 1♥/1♦ > 12s > 11s > 10s > 7♥/7♣ > 6s > 5s > 4s
 * (♥ = copa, ♦ = oro, ♣ = basto).
 */
export function trucoRank(id: CardId): number {
  switch (id) {
    case '1-espada':
      return 14;
    case '1-basto':
      return 13;
    case '7-espada':
      return 12;
    case '7-oro':
      return 11;
    default:
      break;
  }
  const { rank } = parseCard(id);
  switch (rank) {
    case 3:
      return 10;
    case 2:
      return 9;
    case 1:
      return 8; // 1 de copa / 1 de oro
    case 12:
      return 7;
    case 11:
      return 6;
    case 10:
      return 5;
    case 7:
      return 4; // 7 de copa / 7 de basto
    case 6:
      return 3;
    case 5:
      return 2;
    case 4:
      return 1;
  }
}

/** Envido value of a single card: face cards (10, 11, 12) are worth 0. */
export function envidoCardValue(id: CardId): number {
  const { rank } = parseCard(id);
  return rank >= 10 ? 0 : rank;
}

/**
 * Envido points of a hand: two cards of the same suit = 20 + their values
 * (best two if three share a suit); otherwise the highest single card value.
 */
export function envidoPoints(cards: readonly CardId[]): number {
  let best = 0;
  for (const suit of SUITS) {
    const values = cards
      .filter((c) => parseCard(c).suit === suit)
      .map(envidoCardValue)
      .toSorted((a, b) => b - a);
    if (values.length >= 2) {
      best = Math.max(best, 20 + (values[0] ?? 0) + (values[1] ?? 0));
    } else if (values.length === 1) {
      best = Math.max(best, values[0] ?? 0);
    }
  }
  return best;
}

/** A hand has flor when its three cards share a suit. */
export function hasFlor(cards: readonly CardId[]): boolean {
  if (cards.length !== 3) return false;
  const suits = new Set(cards.map((c) => parseCard(c).suit));
  return suits.size === 1;
}

/** Flor points: 20 + the envido value of the three cards. */
export function florPoints(cards: readonly CardId[]): number {
  return 20 + cards.reduce((sum, c) => sum + envidoCardValue(c), 0);
}
