import type { Personality, Random } from '../bots.js';

/**
 * "La voz de la mesa": what a seat says when it calls, answers or folds, in
 * the style of its personality. Original lines written for Menduch in the
 * spirit of traditional truco verses (rioplatense Spanish).
 */
type Lines = Partial<Record<string, string[]>>;

const CLASICO: Lines = {
  'call:envido': [
    'Envido, compañero.',
    'Tengo algo para el envido…',
    'Envido, y que hable la baraja.',
  ],
  'call:real_envido': ['Real envido, que la noche es larga.', 'Real envido, a ver qué tenés.'],
  'call:falta_envido': [
    '¡Falta envido! Acá se define todo.',
    'Falta envido, que la suerte decida.',
  ],
  'call:truco': ['¡Truco!', '¡Truco, y a ver quién se planta!', '¡Truco, mi amigo!'],
  'call:retruco': ['¡Quiero retruco!', '¡Retruco, que no me achico!'],
  'call:vale_cuatro': ['¡Quiero vale cuatro!', '¡Vale cuatro, y que tiemble la mesa!'],
  'call:flor': ['Flor, que la tengo y la canto.', 'Tengo flor y la canto con gusto.'],
  'call:contraflor': ['Contraflor, que la mía es más linda.'],
  'call:contraflor_al_resto': ['¡Contraflor al resto!'],
  'answer:quiero': ['Quiero.', 'Quiero, vamos.', 'Quiero, a ver qué tenés.'],
  'answer:no_quiero': ['No quiero.', 'Esta no, compañero.'],
  'answer:con_flor_me_achico': ['Con flor me achico, bien jugado.'],
  fold: ['Me voy al mazo.', 'Al mazo, esta no es mi mano.'],
};

const CHAMUYERO: Lines = {
  'call:envido': [
    'Envido… y no me mires así que me ponés nervioso.',
    'Envido, tengo treinta y pico… o eso dicen.',
    'Envido, que estas cartas me hablan.',
  ],
  'call:real_envido': [
    'Real envido, y no es farol… ¿o sí?',
    'Real envido, que hoy estoy inspirado.',
  ],
  'call:falta_envido': ['¡Falta envido! Si perdés, la culpa es de la baraja.'],
  'call:truco': [
    '¡Truco! Y tengo la mano del año.',
    '¡Truco! Mirá que el ancho me guiñó el ojo.',
    '¡Truco, y prepará la billetera!',
  ],
  'call:retruco': [
    '¡Retruco! ¿Pensabas que me iba a quedar callado?',
    '¡Quiero retruco, y sonrío!',
  ],
  'call:vale_cuatro': [
    '¡Vale cuatro! Esta la cuento en el asado.',
    '¡Vale cuatro, y no me tiembla el pulso!',
  ],
  'call:flor': ['Flor, y de las que perfuman la mesa.'],
  'answer:quiero': [
    'Quiero, total la noche es joven.',
    'Quiero, y ya me estoy riendo.',
    'Quiero… vos sabrás lo que hacés.',
  ],
  'answer:no_quiero': ['No quiero, te la regalo… por ahora.', 'No quiero, pero no te agrandes.'],
  fold: ['Me voy al mazo, pero la próxima es mía.', 'Al mazo, y anotá que vuelvo.'],
};

const CONSERVADOR: Lines = {
  'call:envido': ['Envido, con respeto.', 'Envido, tengo con qué.'],
  'call:real_envido': ['Real envido, esta la tengo.'],
  'call:falta_envido': ['Falta envido. Lo pensé bien.'],
  'call:truco': ['Truco. Con cartas.', 'Truco, sin apuro.'],
  'call:retruco': ['Quiero retruco, tengo con qué.'],
  'call:vale_cuatro': ['Vale cuatro. Lo tengo seguro.'],
  'call:flor': ['Flor.'],
  'answer:quiero': ['Quiero.', 'Quiero, con calma.'],
  'answer:no_quiero': ['No quiero, prefiero esperar.', 'No quiero, no es el momento.'],
  fold: ['Al mazo, mejor cuidar los puntos.', 'Me retiro esta mano.'],
};

const PICANTE: Lines = {
  'call:envido': ['¡Envido! ¿Te animás o te escondés?', 'Envido, y andá contando los porotos.'],
  'call:real_envido': ['¡Real envido! Dale que se enfría.', '¡Real envido, y no me hagas esperar!'],
  'call:falta_envido': [
    '¡FALTA ENVIDO! Se terminó la joda.',
    '¡Falta envido, y al que no le guste que se vaya!',
  ],
  'call:truco': [
    '¡TRUCO! ¿Y ahora qué?',
    '¡Truco, y no llores después!',
    '¡Truco! A ver esa cara de póker.',
  ],
  'call:retruco': ['¡QUIERO RETRUCO! Vos empezaste.', '¡Retruco, y subile si te da!'],
  'call:vale_cuatro': ['¡VALE CUATRO! Acá no se achica nadie.', '¡Vale cuatro, y que se escuche!'],
  'call:flor': ['¡Flor, y te la canto en la cara!'],
  'call:contraflor_al_resto': ['¡Contraflor al resto, y que sea lo que sea!'],
  'answer:quiero': [
    '¡Quiero! ¿Qué te pensabas?',
    '¡Quiero, y vas a ver!',
    '¡Quiero, mostrá lo que tenés!',
  ],
  'answer:no_quiero': ['No quiero… pero te estoy mirando.', 'No quiero, disfrutalo mientras dure.'],
  fold: ['¡Al mazo! Esta te la dejo, la que viene no.', 'Me voy, pero no te acostumbres.'],
};

const LINES: Record<Personality, Lines> = {
  clasico: CLASICO,
  chamuyero: CHAMUYERO,
  conservador: CONSERVADOR,
  picante: PICANTE,
};

/** A line for this move and personality, or null for moves that are not spoken (playing a card). */
export function tableLine(move: string, personality: Personality, random: Random): string | null {
  const options = LINES[personality][move] ?? CLASICO[move];
  if (!options || options.length === 0) return null;
  return options[Math.floor(random() * options.length)] ?? null;
}

/** One-line description of each personality, for agents and the UI. */
export const PERSONALITY_HINTS: Record<Personality, string> = {
  clasico: 'Classic truquero: plays by the book, polite and traditional at the table.',
  chamuyero: 'Smooth talker: bluffs often, charms and confuses rivals, always has a line.',
  conservador: 'Prudent: only calls with cards, rarely bluffs, few words.',
  picante: 'Spicy: aggressive, raises everything, trash-talks (friendly) and never backs down.',
};
