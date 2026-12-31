import { describe, expect, it } from 'vitest';
// @ts-expect-error plain module
import { Distancia, Turnos, ganador } from '../public/basquet/duelo.js';

/** Two computers whose messages may get lost. */
function pair() {
  const starts = [0, 0];
  const [a, b] = [0, 1].map((i) => new Distancia({ empieza: () => (starts[i]! += 1) }));
  const talk = () => {
    b.llega(a.mensaje(2));
    a.llega(b.mensaje(0));
  };
  return { a, b, starts, talk };
}

describe('two friends far away', () => {
  it('start together, once both are ready, and again for the next round', () => {
    const { a, b, starts, talk } = pair();
    a.preparado();
    talk();
    expect(starts).toEqual([0, 0]);
    b.preparado();
    talk();
    talk();
    expect(starts).toEqual([1, 1]);
    expect(b.suyo.rival).toBe(2);
    a.termine(9);
    talk();
    expect(a.termino).toBe(false);
    b.termine(12);
    talk();
    expect([a.termino, b.termino]).toEqual([true, true]);
    expect(ganador(9, a.suyo.puntos)).toBe('otro');
    b.preparado();
    talk();
    expect(a.termino).toBe(true); // the result stays while one of them decides
    a.preparado();
    talk();
    talk();
    expect(starts).toEqual([2, 2]);
    expect(a.termino).toBe(false);
  });

  it('nobody waits forever for a friend who left for the menu, or reloaded the page', () => {
    const { a, b, starts, talk } = pair();
    a.preparado();
    b.preparado();
    talk();
    talk();
    b.dejar();
    a.termine(4);
    talk();
    expect(a.termino).toBe(true);
    b.reiniciar();
    talk();
    talk();
    b.preparado();
    talk();
    expect(starts).toEqual([1, 1]);
    a.preparado();
    talk();
    talk();
    expect(starts).toEqual([2, 2]);
  });
});

it('taking turns, the second one knows how many to pass', () => {
  const t = new Turnos();
  expect([t.toca, t.meta]).toEqual([0, null]);
  t.anotar(0);
  expect([t.toca, t.meta, t.termino]).toEqual([1, 0, false]);
  t.anotar(5);
  expect(t.termino).toBe(true);
  expect(ganador(3, 3)).toBe('empate');
});
