import { PERSONALITIES, truco } from '@menduch/engines';
import { describe, expect, it } from 'vitest';
import lines from '../i18n/table-lines';
import { allFromServer, fromServer } from './from-server';

const MOVES = [
  'envido',
  'real_envido',
  'falta_envido',
  'truco',
  'retruco',
  'vale_cuatro',
  'flor',
  'contraflor',
  'contraflor_al_resto',
].map((call) => `call:${call}`);
const ANSWERS = ['answer:quiero', 'answer:no_quiero', 'answer:con_flor_me_achico', 'fold'];

describe('what the server says, in English', () => {
  it('has every line of the truco table', () => {
    const said = PERSONALITIES.flatMap((who) =>
      [...MOVES, ...ANSWERS].flatMap((move) =>
        Array.from({ length: 10 }, (_, i) => truco.tableLine(move, who, () => i / 10) ?? ''),
      ),
    );
    expect(new Set(said).size).toBeGreaterThan(60);
    for (const line of said) expect(lines).toHaveProperty([line]);
  });

  it('names guests and tables, and leaves what people write', () => {
    expect(fromServer('Invitado 1234', 'en')).toBe('Guest 1234');
    expect(fromServer('Truco de Invitado 1234', 'en')).toBe('Guest 1234’s truco table');
    expect(fromServer('Ajedrez de Ana', 'en')).toBe('Ana’s chess table');
    expect(fromServer('La mesa de Ana', 'en')).toBe('La mesa de Ana');
    expect(fromServer('Invitado 1234', 'es')).toBe('Invitado 1234');
    const room = { id: 'Quiero.', seats: [{ user: { name: 'Invitado 1234' } }], line: 'Quiero.' };
    expect(allFromServer(room, 'en')).toEqual({
      id: 'Quiero.',
      seats: [{ user: { name: 'Guest 1234' } }],
      line: 'I accept.',
    });
  });
});
