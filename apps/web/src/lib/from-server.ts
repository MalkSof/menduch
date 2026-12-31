import lines from '../i18n/table-lines';
import { locale } from './locale';

/**
 * The server speaks Spanish: it names the guests and the tables, and its players say their lines
 * at the truco table (packages/engines/src/truco/voice.ts). This is what an English page shows
 * instead. What people write is left as it is.
 */
export function fromServer(text: string, to = locale): string {
  if (to === 'es') return text;
  const line = lines[text];
  if (line) return line;
  const guest = text.replace(/\bInvitado (\d{4})\b/g, 'Guest $1');
  const [, game, owner] = /^(Truco|Ajedrez) de (.+)$/.exec(guest) ?? [];
  return owner ? `${owner}’s ${game === 'Truco' ? 'truco' : 'chess'} table` : guest;
}

/** The same for everything in an answer of the server: names of people and tables, and lines. */
export function allFromServer<T>(data: T, to = locale): T {
  if (to === 'es') return data;
  const walk = (value: unknown, key = ''): unknown => {
    if (Array.isArray(value)) return value.map((v) => walk(v));
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, walk(v, k)]));
    }
    return typeof value === 'string' && /^(?:name|line|text)$/.test(key)
      ? fromServer(value, to)
      : value;
  };
  return walk(data) as T;
}
