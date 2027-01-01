import { describe, expect, it } from 'vitest';
// @ts-expect-error plain module
import { DURA_SALTO, Dos, TIROS, VENTANA } from '../public/basquet/dos.js';

const PASO = 1 / 60;
/** A match where every free shot goes in. */
function match(o = {}) {
  const seen: string[] = [];
  const p = new Dos({ azar: () => 0.5, avisar: (q: string) => seen.push(q), ...o });
  const run = (s: number) => {
    for (let i = 0; i < Math.round(s / PASO); i++) p.avanzar(PASO);
  };
  const until = (fase: string) => {
    for (let i = 0; i < 8000 && p.fase !== fase; i++) p.avanzar(PASO);
    expect(p.fase).toBe(fase);
  };
  return { p, seen, run, until };
}

describe('one shoots, the other one stops it', () => {
  it('goes in when nobody jumps', () => {
    const { p, seen, until } = match();
    until('abierto');
    expect(p.tirar({ fuerza: 1, x: 0 })).toBe(true);
    until('cae');
    expect(seen).toContain('adentro');
    expect(p.total(0)).toBe(2);
  });
  it('is stopped by a jump made while the ball goes up', () => {
    const { p, seen, run, until } = match();
    until('abierto');
    p.tirar({ fuerza: 1, x: 0 });
    run(VENTANA.camara - 0.1);
    expect(p.frenable).toBe(true);
    p.saltar();
    until('cae');
    expect(seen).toContain('tapa');
    expect(p.total(0)).toBe(0);
  });
  it('is not stopped by a jump that came too soon or too late', () => {
    const early = match();
    early.until('abierto');
    early.p.saltar();
    early.run(DURA_SALTO + 0.1);
    early.p.tirar({ fuerza: 1, x: 0 });
    early.p.saltar(); // still tired from the other one
    early.until('cae');
    expect(early.seen).toContain('adentro');

    const late = match();
    late.until('abierto');
    late.p.tirar({ fuerza: 1, x: 0 });
    late.run(VENTANA.camara + 0.05);
    late.p.saltar();
    late.until('cae');
    expect(late.seen).toContain('adentro');
  });
  it('moves the ball without jumps from the hands to the hoop', () => {
    const { p, until } = match();
    until('abierto');
    p.tirar({ fuerza: 1, x: 0 });
    let last = p.pelota;
    while (p.fase === 'vuelo') {
      p.avanzar(PASO);
      const b = p.pelota;
      expect(Math.hypot(b.x - last.x, b.y - last.y, b.z - last.z)).toBeLessThan(0.2);
      last = b;
    }
  });
  it('gives five shots to each, and keeps the points of both', () => {
    const { p, seen, until } = match({ empieza: 1 });
    for (let i = 0; i < TIROS * 2; i++) {
      until('abierto');
      expect(p.tira).toBe(i < TIROS ? 1 : 0);
      p.tirar({ fuerza: 1, x: 0 });
      until('vuelo');
      if (i >= TIROS) p.saltar();
      until('cae');
    }
    until('fin');
    expect(seen.filter((q) => q === 'cambio')).toHaveLength(1);
    expect([p.total(0), p.total(1)]).toEqual([0, 12]);
  });
  it('does not wait forever for a shot', () => {
    const { seen, until } = match();
    until('fin');
    expect(seen.filter((q) => q === 'tarde')).toHaveLength(TIROS * 2);
  });
});
