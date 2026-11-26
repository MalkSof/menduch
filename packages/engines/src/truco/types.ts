import type { RngState } from '../core/rng.js';
import type { CardId } from './cards.js';

/** Team of a seat: `seat % 2`. In 2v2, seats 0 & 2 play against 1 & 3. */
export type Team = 0 | 1;

export type EnvidoCall = 'envido' | 'real_envido' | 'falta_envido';
export type TrucoCall = 'truco' | 'retruco' | 'vale_cuatro';
export type FlorCall = 'flor' | 'contraflor' | 'contraflor_al_resto';
export type Call = EnvidoCall | TrucoCall | FlorCall;
export type Answer = 'quiero' | 'no_quiero' | 'con_flor_me_achico';

export interface TrucoConfig {
  /** Points to win the match. Malas/buenas are each half of it. */
  targetScore: 15 | 30;
  /** Enable flor (3 cards of the same suit). */
  flor: boolean;
  /** Seconds a seat has to act. Enforced by the server, not the engine. */
  turnTimeoutSec: number;
  /**
   * How many points a won falta envido / contraflor al resto is worth.
   * - `leader_remaining`: what the leading team lacks to win the match.
   * - `malas_wins_game`: like above, but if both teams are in malas the winner takes the match.
   */
  faltaEnvido: 'leader_remaining' | 'malas_wins_game';
  /** Folding in the first trick before envido was called gives the opponents +1. */
  foldPenalty: boolean;
  /**
   * "La revelación": when a hand ends, everyone sees every hand and who
   * bluffed or chickened out. Off = classic truco (only envido/flor cards are shown).
   */
  revealHands: boolean;
}

// ---------- Moves ----------

export type TrucoMove =
  | { type: 'play_card'; card: CardId }
  | { type: 'call'; call: Call }
  | { type: 'answer'; answer: Answer }
  | { type: 'fold' };

// ---------- Server-side state ----------

export interface TrickPlay {
  seat: number;
  card: CardId;
}

export interface Trick {
  leader: number;
  plays: TrickPlay[];
  /** `null` while the trick is in progress. */
  winner: Team | 'parda' | null;
  /** Seat that leads the next trick (the top card; on parda, the first top card played). */
  winningSeat: number | null;
}

export interface PendingCall {
  kind: 'envido' | 'truco' | 'flor';
  call: Call;
  bySeat: number;
  /** Seats allowed to answer. In 2v2 either opponent may answer; the first answer counts. */
  respondents: number[];
}

export interface EnvidoDeclaration {
  seat: number;
  /** `null` = "son buenas" (did not beat the best declared so far). */
  points: number | null;
}

export interface EnvidoState {
  status: 'available' | 'pending' | 'accepted' | 'rejected' | 'closed';
  chain: EnvidoCall[];
  resolution: {
    winnerTeam: Team;
    winnerSeat: number | null;
    points: number;
    declared: EnvidoDeclaration[];
  } | null;
}

export interface FlorState {
  /** Seats that sang flor this hand. */
  sung: number[];
  /** Contest chain once both teams have flor, e.g. ['flor', 'contraflor']. */
  chain: FlorCall[];
  /** `open` = flor can still be sung; `resolved` = a flor contest settled it. */
  status: 'open' | 'pending' | 'resolved';
  resolution: { winnerTeam: Team; points: number; winnerSeat: number | null } | null;
}

export interface TrucoBet {
  /** Accepted level: 0 = no truco (hand worth 1), 1 truco, 2 retruco, 3 vale cuatro. */
  level: 0 | 1 | 2 | 3;
  /** Team allowed to raise next; `null` = anyone may call truco. */
  quieroHolder: Team | null;
}

export type ScoreKind = 'envido' | 'flor' | 'truco' | 'fold_penalty';

export interface ScoreEntry {
  kind: ScoreKind;
  team: Team;
  points: number;
}

/** A call, answer or fold, with the context of the seat at that moment (for the reveal). */
export interface ActionRecord {
  seat: number;
  /** Encoded move, e.g. "call:truco", "answer:no_quiero", "fold". */
  move: string;
  /** Kind of call being answered, when the move is an answer or a fold. */
  answering: PendingCall['kind'] | null;
  /** The seat's envido points. */
  envido: number;
  /** Cards still in hand that are 3 or better. */
  strong: number;
  /** Strongest card still in hand, if it is one of 1-espada, 1-basto, 7-espada, 7-oro. */
  bravo: CardId | null;
}

export type HighlightKind = 'envido_bluff' | 'truco_bluff' | 'bluff_won' | 'scared';

/** Memorable moments of a hand, revealed when it ends. */
export interface HandHighlight {
  seat: number;
  kind: HighlightKind;
  /** envido_bluff: the points they actually had. */
  envido?: number;
  /** scared: the big card they were holding. */
  card?: CardId;
  /** The move involved, e.g. "call:retruco". */
  move: string;
}

export interface MatchStats {
  /** Per seat: times they bluffed (envido or truco). */
  bluffs: number[];
  /** Per seat: bluffs the rivals fell for. */
  bluffsWon: number[];
  /** Per seat: times they declined or folded holding a top card. */
  scared: number[];
}

export interface HandState {
  number: number;
  dealer: number;
  /** First to act in the hand: the seat after the dealer. */
  mano: number;
  /** Original three cards per seat (needed for envido/flor and the final show). */
  dealt: CardId[][];
  /** Cards still held per seat. */
  inHand: CardId[][];
  tricks: Trick[];
  /** Seat expected to play or call when there is no pending call. */
  turn: number;
  /** Stack of calls awaiting an answer; the last one is active. */
  pending: PendingCall[];
  envido: EnvidoState;
  truco: TrucoBet;
  flor: FlorState | null;
  scored: ScoreEntry[];
  foldedBy: number | null;
  /** Calls, answers and folds of this hand. */
  actions: ActionRecord[];
}

export interface HandSummary {
  number: number;
  mano: number;
  dealer: number;
  points: [number, number];
  scored: ScoreEntry[];
  trickWinners: (Team | 'parda')[];
  foldedBy: number | null;
  /** Cards shown at the end of the hand to justify envido/flor. */
  shown: Record<number, CardId[]>;
  /** Every seat's three cards, when `revealHands` is on. */
  revealed: CardId[][] | null;
  highlights: HandHighlight[];
}

export interface TrucoState {
  config: TrucoConfig;
  seats: number;
  rng: RngState;
  score: [number, number];
  hand: HandState;
  history: HandSummary[];
  winner: Team | null;
  stats: MatchStats;
}

// ---------- What leaves the server ----------

export interface TrucoView {
  /** `null` = spectator. */
  seat: number | null;
  myTeam: Team | null;
  seats: number;
  config: TrucoConfig;
  score: [number, number];
  handNumber: number;
  dealer: number;
  mano: number;
  /** Seats expected to act now. */
  awaiting: number[];
  /** Seat whose turn it is to play a card (ignoring pending calls). */
  turn: number;
  myCards: CardId[];
  /** Hints for agents: own envido points and whether the hand has flor. */
  myEnvido: number | null;
  myFlor: boolean | null;
  /** Cards each seat still holds (count only). */
  cardCounts: number[];
  tricks: Trick[];
  pending: { kind: PendingCall['kind']; call: Call; bySeat: number; respondents: number[] } | null;
  envido: EnvidoState;
  truco: TrucoBet & { currentValue: number };
  flor: { sung: number[]; chain: FlorCall[]; status: FlorState['status'] } | null;
  handScored: ScoreEntry[];
  lastHand: HandSummary | null;
  /** Bluff / scared counters per seat over the match (from finished hands). */
  stats: MatchStats;
  over: boolean;
  winnerTeam: Team | null;
}
