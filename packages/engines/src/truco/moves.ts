import { z } from 'zod';
import { InvalidMoveFormatError } from '../core/engine.js';
import { DECK, isCardId, type CardId } from './cards.js';
import type { Answer, Call, TrucoConfig, TrucoMove } from './types.js';

export const CALLS = [
  'envido',
  'real_envido',
  'falta_envido',
  'truco',
  'retruco',
  'vale_cuatro',
  'flor',
  'contraflor',
  'contraflor_al_resto',
] as const satisfies readonly Call[];

export const ANSWERS = [
  'quiero',
  'no_quiero',
  'con_flor_me_achico',
] as const satisfies readonly Answer[];

const cardSchema = z.enum(DECK as [CardId, ...CardId[]]);

export const trucoMoveSchema: z.ZodType<TrucoMove> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('play_card'), card: cardSchema }),
  z.object({ type: z.literal('call'), call: z.enum(CALLS) }),
  z.object({ type: z.literal('answer'), answer: z.enum(ANSWERS) }),
  z.object({ type: z.literal('fold') }),
]);

export const trucoConfigSchema: z.ZodType<TrucoConfig> = z.object({
  targetScore: z.union([z.literal(15), z.literal(30)]),
  flor: z.boolean(),
  turnTimeoutSec: z.number().int().min(5).max(600),
  faltaEnvido: z.enum(['leader_remaining', 'malas_wins_game']),
  foldPenalty: z.boolean(),
  revealHands: z.boolean().default(true),
});

/** "play_card:1-espada" | "call:envido" | "answer:quiero" | "fold" */
export function encodeTrucoMove(move: TrucoMove): string {
  switch (move.type) {
    case 'play_card':
      return `play_card:${move.card}`;
    case 'call':
      return `call:${move.call}`;
    case 'answer':
      return `answer:${move.answer}`;
    case 'fold':
      return 'fold';
  }
}

const isCall = (v: string): v is Call => (CALLS as readonly string[]).includes(v);
const isAnswer = (v: string): v is Answer => (ANSWERS as readonly string[]).includes(v);

export function decodeTrucoMove(input: string): TrucoMove {
  const raw = input.trim().toLowerCase();
  if (raw === 'fold' || raw === 'mazo') return { type: 'fold' };
  const sep = raw.indexOf(':');
  if (sep === -1) throw new InvalidMoveFormatError(`Unrecognized truco move "${input}"`);
  const kind = raw.slice(0, sep);
  const arg = raw.slice(sep + 1);
  if (kind === 'play_card' && isCardId(arg)) return { type: 'play_card', card: arg };
  if (kind === 'call' && isCall(arg)) return { type: 'call', call: arg };
  if (kind === 'answer' && isAnswer(arg)) return { type: 'answer', answer: arg };
  throw new InvalidMoveFormatError(`Unrecognized truco move "${input}"`);
}
