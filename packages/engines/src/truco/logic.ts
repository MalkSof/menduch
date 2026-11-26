import { cloneState, IllegalMoveError } from '../core/engine.js';
import { createRng, shuffle } from '../core/rng.js';
import { DECK, envidoPoints, florPoints, hasFlor, type CardId } from './cards.js';
import { encodeTrucoMove } from './moves.js';
import {
  envidoNoQueridoPoints,
  envidoQueridoPoints,
  faltaValue,
  florNoQueridoPoints,
  florQueridoPoints,
  nextEnvidoCalls,
  otherTeam,
  teamOf,
  trucoValue,
} from './scoring.js';
import { actionRecord, applyHighlightsToStats, emptyStats, handHighlights } from './reveal.js';
import { handWinner, resolveTrick } from './tricks.js';
import type {
  Answer,
  Call,
  EnvidoCall,
  HandState,
  HandSummary,
  PendingCall,
  ScoreKind,
  Team,
  Trick,
  TrucoCall,
  TrucoConfig,
  TrucoMove,
  TrucoState,
} from './types.js';

export const DEFAULT_TRUCO_CONFIG: TrucoConfig = {
  targetScore: 30,
  flor: false,
  turnTimeoutSec: 60,
  faltaEnvido: 'leader_remaining',
  foldPenalty: true,
  revealHands: true,
};

const ENVIDO_CALLS: readonly EnvidoCall[] = ['envido', 'real_envido', 'falta_envido'];
const TRUCO_CALLS: readonly TrucoCall[] = ['truco', 'retruco', 'vale_cuatro'];

const isEnvidoCall = (c: Call): c is EnvidoCall => (ENVIDO_CALLS as readonly Call[]).includes(c);
const isTrucoCall = (c: Call): c is TrucoCall => (TRUCO_CALLS as readonly Call[]).includes(c);

function trucoLevelOf(call: TrucoCall): 1 | 2 | 3 {
  return (TRUCO_CALLS.indexOf(call) + 1) as 1 | 2 | 3;
}

// ---------- Seat helpers ----------

/** Seats in play order starting at `from`. */
export function seatOrder(seats: number, from: number): number[] {
  return Array.from({ length: seats }, (_, i) => (from + i) % seats);
}

function currentTrick(hand: HandState): Trick {
  const trick = hand.tricks[hand.tricks.length - 1];
  if (!trick) throw new Error('Hand has no trick');
  return trick;
}

function hasPlayedFirstTrick(hand: HandState, seat: number): boolean {
  if (hand.tricks.length > 1) return true;
  return currentTrick(hand).plays.some((p) => p.seat === seat);
}

function dealtTo(hand: HandState, seat: number): CardId[] {
  return hand.dealt[seat] ?? [];
}

/** Seat holds a flor that it has not sung yet, and flor can still be sung. */
export function hasUnsungFlor(state: TrucoState, seat: number): boolean {
  const { flor } = state.hand;
  return (
    flor !== null &&
    flor.status === 'open' &&
    !flor.sung.includes(seat) &&
    hasFlor(dealtTo(state.hand, seat))
  );
}

/** Flor must be sung before the seat plays its first card. */
function mustSingFlor(state: TrucoState, seat: number): boolean {
  return (
    hasUnsungFlor(state, seat) &&
    state.hand.tricks.length === 1 &&
    !hasPlayedFirstTrick(state.hand, seat)
  );
}

function canCallEnvido(state: TrucoState, seat: number): boolean {
  const { hand } = state;
  return (
    hand.envido.status === 'available' &&
    hand.tricks.length === 1 &&
    !hasPlayedFirstTrick(hand, seat) &&
    hand.truco.level === 0 &&
    (hand.flor === null || (hand.flor.sung.length === 0 && !hasUnsungFlor(state, seat)))
  );
}

function nextTrucoCall(state: TrucoState, seat: number): TrucoCall | null {
  const { truco } = state.hand;
  if (truco.level >= 3) return null;
  if (truco.quieroHolder !== null && truco.quieroHolder !== teamOf(seat)) return null;
  return TRUCO_CALLS[truco.level] ?? null;
}

// ---------- Setup ----------

function newHand(state: TrucoState, number: number, dealer: number): HandState {
  const seats = state.seats;
  const mano = (dealer + 1) % seats;
  const deck = shuffle(state.rng, DECK);
  const dealt: CardId[][] = Array.from({ length: seats }, () => []);
  let k = 0;
  for (let round = 0; round < 3; round++) {
    for (const seat of seatOrder(seats, mano)) {
      const card = deck[k++];
      if (card) dealt[seat]?.push(card);
    }
  }
  return {
    number,
    dealer,
    mano,
    dealt,
    inHand: dealt.map((cards) => cards.slice()),
    tricks: [{ leader: mano, plays: [], winner: null, winningSeat: null }],
    turn: mano,
    pending: [],
    envido: { status: 'available', chain: [], resolution: null },
    truco: { level: 0, quieroHolder: null },
    flor: state.config.flor ? { sung: [], chain: [], status: 'open', resolution: null } : null,
    scored: [],
    foldedBy: null,
    actions: [],
  };
}

export function setupTruco(config: TrucoConfig, seats: number, seed: string): TrucoState {
  if (seats !== 2 && seats !== 4) {
    throw new Error(`Truco is played by 2 or 4 players, got ${seats}`);
  }
  const state: TrucoState = {
    config: { ...config },
    seats,
    rng: createRng(seed),
    score: [0, 0],
    // Placeholder replaced right below; dealing needs the rng in place.
    hand: undefined as unknown as HandState,
    history: [],
    winner: null,
    stats: emptyStats(seats),
  };
  // Dealer is the last seat, so seat 0 is mano in the first hand.
  state.hand = newHand(state, 1, seats - 1);
  return state;
}

// ---------- Queries ----------

export function currentSeats(state: TrucoState): number[] {
  if (state.winner !== null) return [];
  const top = state.hand.pending[state.hand.pending.length - 1];
  if (top) return top.respondents.slice();
  return [state.hand.turn];
}

export function legalMoves(state: TrucoState, seat: number): TrucoMove[] {
  if (!currentSeats(state).includes(seat)) return [];
  const { hand } = state;
  const moves: TrucoMove[] = [];
  const call = (c: Call) => moves.push({ type: 'call', call: c });
  const answer = (a: Answer) => moves.push({ type: 'answer', answer: a });
  const top = hand.pending[hand.pending.length - 1];

  if (top) {
    switch (top.kind) {
      case 'envido': {
        if (hasUnsungFlor(state, seat)) {
          // Flor kills envido: a seat with flor must sing it.
          call('flor');
          break;
        }
        answer('quiero');
        answer('no_quiero');
        nextEnvidoCalls(hand.envido.chain).forEach(call);
        break;
      }
      case 'truco': {
        answer('quiero');
        answer('no_quiero');
        const level = trucoLevelOf(top.call as TrucoCall);
        const raise = TRUCO_CALLS[level];
        if (raise) call(raise);
        // "El envido está primero": envido may be called in answer to a first-trick truco.
        if (canCallEnvido(state, seat)) ENVIDO_CALLS.forEach(call);
        if (mustSingFlor(state, seat)) call('flor');
        moves.push({ type: 'fold' });
        break;
      }
      case 'flor': {
        if (top.call === 'flor') {
          answer('con_flor_me_achico');
          call('contraflor');
          call('contraflor_al_resto');
        } else {
          answer('quiero');
          answer('no_quiero');
          if (top.call === 'contraflor') call('contraflor_al_resto');
        }
        break;
      }
    }
    return moves;
  }

  // Own turn, no pending call.
  if (mustSingFlor(state, seat)) {
    call('flor');
    moves.push({ type: 'fold' });
    return moves;
  }
  for (const card of hand.inHand[seat] ?? []) moves.push({ type: 'play_card', card });
  if (canCallEnvido(state, seat)) ENVIDO_CALLS.forEach(call);
  const truco = nextTrucoCall(state, seat);
  if (truco) call(truco);
  moves.push({ type: 'fold' });
  return moves;
}

// ---------- Apply ----------

export function applyTruco(state: TrucoState, seat: number, move: TrucoMove): TrucoState {
  if (state.winner !== null) throw new IllegalMoveError('The match is over', 'match_over');
  if (!currentSeats(state).includes(seat)) {
    throw new IllegalMoveError(`It is not seat ${seat}'s turn to act`, 'not_your_turn');
  }
  const encoded = encodeTrucoMove(move);
  const legal = legalMoves(state, seat).map(encodeTrucoMove);
  if (!legal.includes(encoded)) {
    throw new IllegalMoveError(
      `Illegal move "${encoded}". Legal moves: ${legal.join(', ')}`,
      'illegal_move',
    );
  }

  const s = cloneState(state);
  // Context for the end-of-hand reveal, taken before the move changes the hand.
  if (move.type !== 'play_card') s.hand.actions.push(actionRecord(s.hand, seat, encoded));
  switch (move.type) {
    case 'play_card':
      playCard(s, seat, move.card);
      break;
    case 'call':
      handleCall(s, seat, move.call);
      break;
    case 'answer':
      handleAnswer(s, seat, move.answer);
      break;
    case 'fold':
      handleFold(s, seat);
      break;
  }
  // A mid-hand score (envido, flor) can end the match.
  if (s.winner !== null && !handRecorded(s)) recordHand(s);
  return s;
}

function award(s: TrucoState, team: Team, points: number, kind: ScoreKind): void {
  if (points <= 0 || s.winner !== null) return;
  s.hand.scored.push({ kind, team, points });
  s.score[team] = Math.min(s.config.targetScore, s.score[team] + points);
  if (s.score[team] >= s.config.targetScore) s.winner = team;
}

function playCard(s: TrucoState, seat: number, card: CardId): void {
  const { hand } = s;
  hand.inHand[seat] = (hand.inHand[seat] ?? []).filter((c) => c !== card);
  const trick = currentTrick(hand);
  trick.plays.push({ seat, card });
  if (trick.plays.length < s.seats) {
    hand.turn = (seat + 1) % s.seats;
    return;
  }

  const { winner, winningSeat } = resolveTrick(trick.plays);
  trick.winner = winner;
  trick.winningSeat = winningSeat;
  if (hand.tricks.length === 1 && hand.envido.status === 'available') {
    hand.envido.status = 'closed';
  }

  const result = handWinner(
    hand.tricks.map((t) => t.winner),
    teamOf(hand.mano),
  );
  if (result !== null) {
    award(s, result, trucoValue(hand.truco.level), 'truco');
    finishHand(s);
    return;
  }
  hand.tricks.push({ leader: winningSeat, plays: [], winner: null, winningSeat: null });
  hand.turn = winningSeat;
}

function opponentsOf(s: TrucoState, seat: number): number[] {
  return seatOrder(s.seats, seat).filter((x) => teamOf(x) !== teamOf(seat));
}

function popPending(s: TrucoState): PendingCall {
  const top = s.hand.pending.pop();
  if (!top) throw new Error('No pending call');
  return top;
}

function handleCall(s: TrucoState, seat: number, call: Call): void {
  const { hand } = s;
  const top = hand.pending[hand.pending.length - 1];

  if (isEnvidoCall(call)) {
    if (top?.kind === 'envido') popPending(s); // raise
    hand.envido.chain.push(call);
    hand.envido.status = 'pending';
    let respondents = opponentsOf(s, seat);
    // Flor kills envido: anyone holding an unsung flor (rival or partner) must sing it now.
    const florists = seatOrder(s.seats, seat).filter((x) => x !== seat && hasUnsungFlor(s, x));
    if (florists.length > 0) respondents = florists;
    hand.pending.push({ kind: 'envido', call, bySeat: seat, respondents });
    return;
  }

  if (isTrucoCall(call)) {
    if (top?.kind === 'truco') {
      // Raising in answer implies accepting the previous level.
      popPending(s);
      hand.truco.level = trucoLevelOf(top.call as TrucoCall);
    }
    hand.pending.push({ kind: 'truco', call, bySeat: seat, respondents: opponentsOf(s, seat) });
    return;
  }

  // Flor family.
  if (call === 'flor') {
    singFlor(s, seat);
    return;
  }
  const flor = requireFlor(s);
  popPending(s);
  flor.chain.push(call);
  if (!flor.sung.includes(seat)) flor.sung.push(seat);
  hand.pending.push({
    kind: 'flor',
    call,
    bySeat: seat,
    respondents: floristsOf(s, otherTeam(teamOf(seat))),
  });
}

function requireFlor(s: TrucoState) {
  const flor = s.hand.flor;
  if (!flor) throw new Error('Flor is disabled');
  return flor;
}

function floristsOf(s: TrucoState, team: Team): number[] {
  return seatOrder(s.seats, s.hand.mano).filter(
    (x) => teamOf(x) === team && hasFlor(dealtTo(s.hand, x)),
  );
}

function singFlor(s: TrucoState, seat: number): void {
  const { hand } = s;
  const flor = requireFlor(s);
  flor.sung.push(seat);

  // Flor kills envido.
  if (hand.envido.status === 'pending') {
    hand.pending = hand.pending.filter((p) => p.kind !== 'envido');
    hand.envido.status = 'closed';
  } else if (hand.envido.status === 'available') {
    hand.envido.status = 'closed';
  }

  const rivals = floristsOf(s, otherTeam(teamOf(seat)));
  if (rivals.length > 0) {
    flor.chain = ['flor'];
    flor.status = 'pending';
    hand.pending.push({ kind: 'flor', call: 'flor', bySeat: seat, respondents: rivals });
    return;
  }
  award(s, teamOf(seat), 3, 'flor');
}

function bestSeat(
  s: TrucoState,
  candidates: (seat: number) => boolean,
  points: (seat: number) => number,
): { seat: number; declared: { seat: number; points: number | null }[] } {
  let best = -1;
  let bestPts = -1;
  const declared: { seat: number; points: number | null }[] = [];
  for (const seat of seatOrder(s.seats, s.hand.mano)) {
    if (!candidates(seat)) continue;
    const pts = points(seat);
    // Ties go to the seat closer to the mano, which declared first.
    if (pts > bestPts) {
      best = seat;
      bestPts = pts;
      declared.push({ seat, points: pts });
    } else {
      declared.push({ seat, points: null });
    }
  }
  return { seat: best, declared };
}

function handleAnswer(s: TrucoState, seat: number, answer: Answer): void {
  const { hand } = s;
  const top = popPending(s);
  const callerTeam = teamOf(top.bySeat);

  switch (top.kind) {
    case 'envido': {
      const chain = hand.envido.chain;
      if (answer === 'quiero') {
        hand.envido.status = 'accepted';
        const { seat: winnerSeat, declared } = bestSeat(
          s,
          () => true,
          (x) => envidoPoints(dealtTo(hand, x)),
        );
        const winnerTeam = teamOf(winnerSeat);
        const points = envidoQueridoPoints(chain, faltaValue(s.config, s.score, winnerTeam));
        hand.envido.resolution = { winnerTeam, winnerSeat, points, declared };
        award(s, winnerTeam, points, 'envido');
      } else {
        hand.envido.status = 'rejected';
        const points = envidoNoQueridoPoints(chain);
        hand.envido.resolution = { winnerTeam: callerTeam, winnerSeat: null, points, declared: [] };
        award(s, callerTeam, points, 'envido');
      }
      return;
    }

    case 'truco': {
      const level = trucoLevelOf(top.call as TrucoCall);
      if (answer === 'quiero') {
        hand.truco.level = level;
        hand.truco.quieroHolder = teamOf(seat);
        return;
      }
      award(s, callerTeam, trucoValue(hand.truco.level), 'truco');
      finishHand(s);
      return;
    }

    case 'flor': {
      const flor = requireFlor(s);
      if (!flor.sung.includes(seat)) flor.sung.push(seat);
      flor.status = 'resolved';
      if (answer === 'con_flor_me_achico') {
        flor.resolution = { winnerTeam: callerTeam, points: 4, winnerSeat: null };
        award(s, callerTeam, 4, 'flor');
        return;
      }
      if (answer === 'quiero') {
        const { seat: winnerSeat } = bestSeat(
          s,
          (x) => hasFlor(dealtTo(hand, x)),
          (x) => florPoints(dealtTo(hand, x)),
        );
        const winnerTeam = teamOf(winnerSeat);
        const points = florQueridoPoints(flor.chain, faltaValue(s.config, s.score, winnerTeam));
        flor.resolution = { winnerTeam, points, winnerSeat };
        award(s, winnerTeam, points, 'flor');
        return;
      }
      const points = florNoQueridoPoints(flor.chain);
      flor.resolution = { winnerTeam: callerTeam, points, winnerSeat: null };
      award(s, callerTeam, points, 'flor');
      return;
    }
  }
}

function handleFold(s: TrucoState, seat: number): void {
  const { hand } = s;
  const rivals = otherTeam(teamOf(seat));
  hand.foldedBy = seat;
  hand.pending = [];
  const envidoUntouched =
    hand.tricks.length === 1 &&
    hand.envido.status === 'available' &&
    (hand.flor === null || hand.flor.sung.length === 0);
  if (s.config.foldPenalty && envidoUntouched) award(s, rivals, 1, 'fold_penalty');
  award(s, rivals, trucoValue(hand.truco.level), 'truco');
  finishHand(s);
}

// ---------- Hand bookkeeping ----------

function handRecorded(s: TrucoState): boolean {
  return s.history[s.history.length - 1]?.number === s.hand.number;
}

function recordHand(s: TrucoState): void {
  const { hand } = s;
  const points: [number, number] = [0, 0];
  for (const entry of hand.scored) points[entry.team] += entry.points;
  const shown: Record<number, CardId[]> = {};
  const show = (x: number | null) => {
    if (x !== null && x >= 0) shown[x] = dealtTo(hand, x).slice();
  };
  show(hand.envido.resolution?.winnerSeat ?? null);
  hand.flor?.sung.forEach(show);
  const summary: HandSummary = {
    number: hand.number,
    mano: hand.mano,
    dealer: hand.dealer,
    points,
    scored: hand.scored.slice(),
    trickWinners: hand.tricks.map((t) => t.winner).filter((w): w is Team | 'parda' => w !== null),
    foldedBy: hand.foldedBy,
    shown,
    revealed: s.config.revealHands ? hand.dealt.map((cards) => cards.slice()) : null,
    highlights: s.config.revealHands ? handHighlights(hand) : [],
  };
  applyHighlightsToStats(s.stats, summary.highlights);
  s.history.push(summary);
}

function finishHand(s: TrucoState): void {
  if (!handRecorded(s)) recordHand(s);
  if (s.winner !== null) return;
  s.hand = newHand(s, s.hand.number + 1, (s.hand.dealer + 1) % s.seats);
}
