import { describe, expect, it } from 'vitest';
// @ts-expect-error plain module of public/, without types
import * as cinta from '../public/comun/cinta.js';

type Trozo = [number, number];
const { elegir, mezclar } = cinta as {
  elegir: (marcas: { t: number; vale: number }[], fin: number) => Trozo[];
  mezclar: (
    sonido: { t: number; d: Float32Array }[],
    cortes: [number, number, number][],
    total: number,
    hz: number,
  ) => Float32Array;
};

const total = (trozos: [number, number][]) => trozos.reduce((s, [a, b]) => s + b - a, 0);

describe('what goes in the video of a match', () => {
  it('keeps the move that led to each good moment', () => {
    expect(
      elegir(
        [
          { t: 20, vale: 1 },
          { t: 60, vale: 1 },
        ],
        90,
      ),
    ).toEqual([
      [17, 21.7],
      [57, 61.7],
    ]);
  });
  it('joins moments that are close, and takes the best ones when they do not all fit', () => {
    const marcas = Array.from({ length: 12 }, (_, i) => ({
      t: 10 + i * 10,
      vale: i === 3 ? 9 : 1,
    }));
    const va = elegir(marcas, 130);
    expect(va).toContainEqual([37, 41.7]);
    expect(total(va)).toBeLessThanOrEqual(22);
    expect(va).toEqual(va.toSorted((a, b) => a[0] - b[0]));
    expect(
      elegir(
        [
          { t: 10, vale: 1 },
          { t: 12, vale: 1 },
          { t: 15, vale: 1 },
        ],
        90,
      ),
    ).toEqual([[7, 16.7]]);
  });
  it('has the last seconds when nothing happened, and never goes past the end', () => {
    expect(elegir([], 45)).toEqual([[37, 45]]);
    expect(elegir([], 5)).toEqual([[0, 5]]);
    expect(elegir([{ t: 44, vale: 3 }], 45)).toEqual([[37, 45]]);
  });
});

describe('the sound of the video', () => {
  it('goes with its piece, without gaps between blocks that came late', () => {
    const hz = 1000;
    const d = () => new Float32Array(100).fill(1);
    const sonido = [0, 0.11, 0.19, 0.3, 2, 2.1].map((t) => ({ t, d: d() }));
    const r = mezclar(
      sonido,
      [
        [0, 0.4, 0],
        [2, 2.2, 0.5],
      ] as [number, number, number][],
      1,
      hz,
    );
    expect(r).toHaveLength(1000);
    expect(r.slice(30, 370).every((v) => v === 1)).toBe(true);
    expect(r.slice(400, 500).every((v) => v === 0)).toBe(true);
    expect(r[600]).toBe(1);
    expect(r[800]).toBe(0);
  });
});
