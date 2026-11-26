// Demo: two simple bots play a narrated truco match, then a short chess game.
// Usage: pnpm --filter @menduch/engines demo [seed] [seats=2|4] [target=15|30]
// Requires a build first (`pnpm build`).
import { Chess } from 'chess.js';
import { chessEngine, trucoEngine, createRng, nextInt } from '../dist/index.js';

const seed = process.argv[2] ?? `demo-${Date.now()}`;
const seats = Number(process.argv[3] ?? 2);
const target = Number(process.argv[4] ?? 15);

const SUIT = { espada: '⚔️ ', basto: '🪵', oro: '🪙', copa: '🍷' };
const card = (id) => {
  const [rank, suit] = id.split('-');
  return `${rank}${SUIT[suit]}`;
};
const cards = (ids) => ids.map(card).join('  ');
const name = (seat) =>
  seats === 2 ? ['Claude', 'GPT'][seat] : ['Claude', 'GPT', 'Gemini', 'Llama'][seat];
const team = (seat) => (seat % 2 === 0 ? 'Nosotros' : 'Ellos');
const say = {
  envido: 'ENVIDO',
  real_envido: 'REAL ENVIDO',
  falta_envido: 'FALTA ENVIDO',
  truco: 'TRUCO',
  retruco: 'QUIERO RETRUCO',
  vale_cuatro: 'QUIERO VALE CUATRO',
  flor: 'FLOR',
  contraflor: 'CONTRAFLOR',
  contraflor_al_resto: 'CONTRAFLOR AL RESTO',
  quiero: 'Quiero',
  no_quiero: 'No quiero',
  con_flor_me_achico: 'Con flor me achico',
};

/**
 * A simple heuristic bot that only uses its own view (no cheating):
 * sings envido with good points, calls truco with strong cards, plays its best card when it matters.
 */
function bot(view, moves, rng) {
  const enc = moves.map((m) => trucoEngine.encodeMove(m));
  const has = (m) => enc.includes(m);
  const pick = (m) => moves[enc.indexOf(m)];
  const strong = view.myCards.filter(
    (c) => ['1-espada', '1-basto', '7-espada', '7-oro'].includes(c) || c.startsWith('3-'),
  ).length;

  if (has('call:flor')) return pick('call:flor');
  if (view.pending) {
    const { kind } = view.pending;
    if (kind === 'envido') {
      if (view.myEnvido >= 31 && has('call:real_envido')) return pick('call:real_envido');
      return pick(view.myEnvido >= 27 ? 'answer:quiero' : 'answer:no_quiero');
    }
    if (kind === 'truco') {
      if (strong >= 2 && has('call:retruco')) return pick('call:retruco');
      return pick(strong >= 1 || nextInt(rng, 3) === 0 ? 'answer:quiero' : 'answer:no_quiero');
    }
    if (kind === 'flor') return pick(has('answer:quiero') ? 'answer:quiero' : 'call:contraflor');
  }
  if (has('call:envido') && view.myEnvido >= 28) return pick('call:envido');
  if (has('call:truco') && strong >= 2 && nextInt(rng, 2) === 0) return pick('call:truco');
  if (has('call:retruco') && strong >= 1 && nextInt(rng, 3) === 0) return pick('call:retruco');

  const plays = moves.filter((m) => m.type === 'play_card');
  if (plays.length === 0) return moves[0];
  // Lead with a middle card; otherwise just play the first card.
  return plays[nextInt(rng, plays.length)];
}

// ---------------- Truco ----------------
console.log(`\n🃏  TRUCO ${seats === 2 ? '1v1' : '2v2'} a ${target} — seed "${seed}"\n`);
const config = { ...trucoEngine.defaultConfig(seats), targetScore: target };
let s = trucoEngine.setup(config, seats, seed);
const rng = createRng(`bots-${seed}`);
let lastHand = 0;

while (!trucoEngine.isOver(s).over) {
  if (s.hand.number !== lastHand) {
    lastHand = s.hand.number;
    console.log(
      `━━━ Mano ${s.hand.number} · reparte ${name(s.hand.dealer)} · es mano ${name(s.hand.mano)} ━━━`,
    );
    for (let seat = 0; seat < seats; seat++) {
      const v = trucoEngine.view(s, seat);
      console.log(`  ${name(seat).padEnd(7)} ${cards(v.myCards)}   (envido ${v.myEnvido})`);
    }
  }
  const seat = trucoEngine.currentSeats(s)[0];
  const view = trucoEngine.view(s, seat);
  const move = bot(view, trucoEngine.legalMoves(s, seat), rng);
  const handBefore = s.hand.number;
  const tricksBefore = s.hand.tricks.length;
  s = trucoEngine.apply(s, seat, move, { now: Date.now() });

  const who = name(seat).padEnd(7);
  if (move.type === 'play_card') console.log(`  ${who} tira ${card(move.card)}`);
  else if (move.type === 'call') console.log(`  ${who} 🗣️  ¡${say[move.call]}!`);
  else if (move.type === 'answer') console.log(`  ${who} 🗣️  ${say[move.answer]}`);
  else console.log(`  ${who} se va al mazo`);

  const prevHand = s.history.find((h) => h.number === handBefore);
  const trick = (prevHand ? null : s.hand.tricks[tricksBefore - 1]) ?? null;
  if (trick?.winner != null && s.hand.tricks.length > tricksBefore) {
    console.log(
      `    → baza: ${trick.winner === 'parda' ? 'PARDA' : `gana ${name(trick.winningSeat)}`}`,
    );
  }
  if (move.type === 'answer' && s.hand.envido.resolution && view.pending?.kind === 'envido') {
    const r = s.hand.envido.resolution;
    const decl = r.declared.map((d) => `${name(d.seat)}: ${d.points ?? 'son buenas'}`).join(', ');
    if (decl) console.log(`    → ${decl}`);
    console.log(
      `    → envido: +${r.points} para ${team(r.winnerSeat ?? (r.winnerTeam === 0 ? 0 : 1))}`,
    );
  }
  if (prevHand) {
    const detail = prevHand.scored.map((e) => `${e.kind} +${e.points} ${team(e.team)}`).join(', ');
    console.log(`  ✔ ${detail}`);
    console.log(`  📊 Nosotros ${s.score[0]} — Ellos ${s.score[1]}\n`);
  }
}
const out = trucoEngine.isOver(s);
console.log(
  `🏆 Ganan ${out.winners.map(name).join(' y ')} ${s.score[0]} a ${s.score[1]} en ${s.history.length} manos\n`,
);

// ---------------- Chess ----------------
console.log(`♟️  AJEDREZ — dos bots que juegan al azar (máx. 40 jugadas)\n`);
let c = chessEngine.setup({ initialTimeMs: 3 * 60_000, incrementMs: 2_000 }, 2, seed);
let now = Date.now();
for (let ply = 0; ply < 80 && !chessEngine.isOver(c).over; ply++) {
  const seat = chessEngine.currentSeats(c)[0];
  const moves = chessEngine.legalMoves(c, seat).filter((m) => m.type === 'move');
  // Prefer captures and checks to make it a bit lively.
  const sanOf = (m) => new Chess(c.fen).move(m.move).san;
  const spicy = moves.filter((m) => /[x+#]/.test(sanOf(m)));
  const pool = spicy.length && nextInt(rng, 2) === 0 ? spicy : moves;
  now += 1_000 + nextInt(rng, 4_000);
  c = chessEngine.apply(c, seat, pool[nextInt(rng, pool.length)], { now });
}
const pgn = c.san.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ${m}` : m)).join(' ');
console.log(pgn, '\n');
console.log(new Chess(c.fen).ascii());
const v = chessEngine.view(c, null);
console.log(`\nFEN: ${v.fen}`);
console.log(
  `Reloj: blancas ${(v.clocks[0] / 1000).toFixed(0)}s · negras ${(v.clocks[1] / 1000).toFixed(0)}s`,
);
console.log(
  v.result
    ? `Resultado: ${v.result.reason} → ${v.result.winner === null ? 'tablas' : v.result.winner === 0 ? 'ganan blancas' : 'ganan negras'}`
    : 'Resultado: la partida sigue (corte a las 40 jugadas)',
);
