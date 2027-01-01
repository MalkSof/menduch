import type { Lang } from './web-shell.js';

/**
 * The dare of a link, `?reto=11-7&nivel=1`, in the words that WhatsApp shows with it. The pages
 * read the same link in `apps/web/public/comun/marcas.js` (truco in `apps/web/src/lib/dare.ts`):
 * keep them in step. Null for anything that is not a result that can be.
 */
type Query = (key: string) => string | undefined;
type Say = Record<Lang, string>;

const LEVELS: readonly Say[] = [
  { es: 'Fácil', en: 'Easy' },
  { es: 'Normal', en: 'Normal' },
  { es: 'Difícil', en: 'Hard' },
];

/** Games to so many points against the machine: where, the points to win and the most there can be. */
const VERSUS: Partial<Record<string, { at: Say; goal: number; most: number }>> = {
  'ping-pong': { at: { es: 'en el ping pong', en: 'at ping pong' }, goal: 11, most: 99 },
  futbol: { at: { es: 'en el fútbol', en: 'at soccer' }, goal: 1, most: 30 },
  tenis: { at: { es: 'en el tenis', en: 'at tennis' }, goal: 7, most: 7 },
  esgrima: { at: { es: 'en la esgrima', en: 'at fencing' }, goal: 5, most: 5 },
  truco: { at: { es: 'en el truco', en: 'at truco' }, goal: 15, most: 15 },
};
export const DARE_GAMES = [...Object.keys(VERSUS), 'boxeo', 'basquet', 'golf'];

const whole = (text: string | undefined, most: number) =>
  text !== undefined && /^\d{1,3}$/.test(text) && Number(text) <= most ? Number(text) : null;

export function dareText(
  game: string,
  query: Query,
  lang: Lang,
): { title: string; text: string } | null {
  const mark = query('reto');
  const level = LEVELS[whole(query('nivel') ?? '0', LEVELS.length - 1) ?? -1];
  if (!mark || !level) return null;
  const said = result(game, mark);
  if (!said) return null;
  // The course and the card table have no levels.
  const how = game === 'golf' || game === 'truco' ? '' : { es: 'Nivel', en: 'Level' }[lang];
  const free = {
    es: 'Gratis y sin registrarte.',
    en: 'Free, no sign-up.',
  }[lang];
  return { title: said[lang], text: how ? `${how}: ${level[lang]}. ${free}` : free };
}

function result(game: string, mark: string): Say | null {
  const versus = VERSUS[game];
  if (versus) {
    const [a, b, more] = mark.split('-');
    const mine = whole(a, versus.most);
    const theirs = whole(b, versus.most);
    if (more !== undefined || mine === null || theirs === null || mine === theirs) return null;
    if (Math.max(mine, theirs) < versus.goal) return null;
    const { es, en } = versus.at;
    return mine > theirs
      ? {
          es: `Tu amigo le ganó ${mine} a ${theirs} a la máquina ${es}. ¿Podés hacerlo mejor?`,
          en: `Your friend beat the computer ${mine} to ${theirs} ${en}. Can you do better?`,
        }
      : {
          es: `Tu amigo perdió ${mine} a ${theirs} con la máquina ${es}. ¿Vos podés?`,
          en: `Your friend lost ${mine} to ${theirs} to the computer ${en}. Can you win?`,
        };
  }
  if (game === 'boxeo') {
    const life = whole(mark, 100);
    if (life === null) return null;
    return life
      ? {
          es: `Tu amigo ganó una pelea de boxeo y le quedaron ${life} de vida. ¿Podés hacerlo mejor?`,
          en: `Your friend won a boxing match with ${life} health left. Can you do better?`,
        }
      : {
          es: 'Tu amigo perdió una pelea de boxeo. ¿Vos podés?',
          en: 'Your friend lost a boxing match. Can you win?',
        };
  }
  if (game === 'basquet') {
    const points = whole(mark, 300);
    if (points === null) return null;
    return {
      es: `Tu amigo hizo ${points === 1 ? '1 punto' : `${points} puntos`} en el básquet. ¿Le ganás?`,
      en: `Your friend scored ${points === 1 ? '1 point' : `${points} points`} at basketball. Can you beat that?`,
    };
  }
  if (game === 'golf') {
    const strokes = whole(mark, 200);
    if (!strokes) return null;
    return {
      es: `Tu amigo terminó la cancha de golf en ${strokes} golpes. ¿Le ganás?`,
      en: `Your friend finished the golf course in ${strokes} shots. Can you beat that?`,
    };
  }
  return null;
}
