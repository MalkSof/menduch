import { describe, expect, it } from 'vitest';
// @ts-expect-error plain module of public/, without types
import * as marcas from '../public/comun/marcas.js';
import { compare, mostToAllow, readDare, writeDare } from './lib/dare';

interface Result {
  marca: Record<string, number>;
  nivel: number;
}
const { leerReto, contarMarca, presentar } = marcas as {
  leerReto: (game: string, query: URLSearchParams) => Result | null;
  contarMarca: (
    game: string,
    mine: Result,
    dare?: Result | null,
  ) => { pide: string; texto: string; contra: { gana: boolean; pierde: boolean } | null };
  presentar: (game: string, dare: Result) => { texto: string; como: string; nivel: string };
};
const read = (game: string, query: string) => leerReto(game, new URLSearchParams(query));
const versus = (yo: number, rival: number, nivel = 0) => ({ marca: { yo, rival }, nivel });

describe('dares by link', () => {
  it.each([
    ['ping-pong', versus(11, 7, 1)],
    ['ping-pong', versus(12, 14, 2)],
    ['tenis', versus(7, 0)],
    ['esgrima', versus(2, 5, 2)],
    ['boxeo', { marca: { vida: 64 }, nivel: 1 }],
    ['boxeo', { marca: { vida: 0 }, nivel: 0 }],
    ['basquet', { marca: { puntos: 0 }, nivel: 2 }],
    // Four songs: one more than the levels of the others.
    ['baile', { marca: { puntos: 72 }, nivel: 3 }],
    ['golf', { marca: { golpes: 14 }, nivel: 0 }],
  ])('%s: the link carries the result and nothing else', (game, result) => {
    const { pide } = contarMarca(game, result);
    expect(pide).toMatch(/^\?reto=[\d-]+&nivel=\d$/);
    expect(read(game, pide)).toEqual(result);
  });

  it('ignores results that cannot be', () => {
    for (const q of ['', 'reto=', 'reto=11', 'reto=5-3', 'reto=11-11', 'reto=11-7-1', 'reto=a-b']) {
      expect(read('ping-pong', q)).toBeNull();
    }
    expect(read('esgrima', 'reto=9-1')).toBeNull();
    expect(read('basquet', 'reto=20&nivel=3')).toBeNull();
    expect(read('boxeo', 'reto=101')).toBeNull();
    expect(read('golf', 'reto=0')).toBeNull();
  });

  it('says who did better, only against the same rival', () => {
    const won = (game: string, mine: Result, dare: Result) => {
      const c = contarMarca(game, mine, dare).contra;
      return c && (c.gana ? 'yes' : c.pierde ? 'no' : 'tie');
    };
    expect(won('ping-pong', versus(11, 6), versus(11, 7))).toBe('yes');
    expect(won('ping-pong', versus(13, 11), versus(11, 7))).toBe('no');
    expect(won('ping-pong', versus(11, 9), versus(9, 11))).toBe('yes');
    expect(won('esgrima', versus(5, 0), versus(5, 0))).toBe('tie');
    expect(won('tenis', versus(7, 0, 1), versus(7, 6, 2))).toBeNull();
    const golf = (golpes: number) => ({ marca: { golpes }, nivel: 0 });
    expect(won('golf', golf(13), golf(14))).toBe('yes');
    const box = (vida: number) => ({ marca: { vida }, nivel: 0 });
    expect(won('boxeo', box(1), box(0))).toBe('yes');
  });

  it('asks for a result that does win, as little as possible', () => {
    expect(presentar('tenis', versus(7, 0)).como).toContain('empatás');
    for (let theirs = 1; theirs < 7; theirs++) {
      const dare = versus(7, theirs);
      expect(presentar('tenis', dare).como).toContain(`7 a ${theirs - 1} o mejor`);
      expect(contarMarca('tenis', versus(7, theirs - 1), dare).contra?.gana).toBe(true);
      expect(contarMarca('tenis', versus(7, theirs), dare).contra?.gana).toBe(false);
    }
  });
});

describe('dares of truco', () => {
  it('go and come back in the link', () => {
    const dare = { mine: 15, theirs: 9, rival: 2 };
    const query = Object.fromEntries(new URL(writeDare(dare), 'https://x.test').searchParams);
    expect(readDare(query)).toEqual(dare);
    for (const reto of ['15-15', '8-3', '30-2', 'x', undefined]) {
      expect(readDare({ reto })).toBeNull();
    }
    expect(readDare({ reto: '15-9', con: '7' })).toBeNull();
  });

  it('are won by a bigger difference', () => {
    const friend = { mine: 15, theirs: 9 };
    expect(compare({ mine: 15, theirs: 8 }, friend)).toBe('won');
    expect(compare({ mine: 15, theirs: 9 }, friend)).toBe('tied');
    expect(compare({ mine: 9, theirs: 15 }, friend)).toBe('behind');
    expect(mostToAllow(friend)).toBe(8);
    expect(mostToAllow({ mine: 15, theirs: 0 })).toBeNull();
  });
});
