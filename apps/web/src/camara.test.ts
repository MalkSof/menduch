import { describe, expect, it } from 'vitest';
// The camera shared by the games (apps/web/public/camara) ships as plain modules, without types.
import {
  PUNTOS,
  Pareja,
  Reloj,
  armarCuerpo,
  desempaquetar,
  empaquetar,
  // @ts-expect-error plain module
} from '../public/camara/cuerpo.js';

type Point = { x: number; y: number; z: number; v: number };
type Body = { t: number; ancho: number; p: Record<string, Point> | null };

const raw = Array.from({ length: 33 }, (_, i) => ({
  x: 0.1 + i * 0.025,
  y: 0.9 - i * 0.02,
  z: -0.8 + i * 0.05,
  visibility: i % 2,
}));

describe('camera bodies', () => {
  it('mirrors the picture and measures everything in picture heights', () => {
    const c: Body = armarCuerpo(raw, 4 / 3, 5);
    expect(Object.keys(c.p!)).toHaveLength(13);
    expect(c.p!.nariz).toEqual({ x: 0.9 * (4 / 3), y: 0.9, z: -0.8 * (4 / 3), v: 0 });
    // The person's right hand is on the left of the raw picture and on the right of a mirror.
    const facing = raw.map((p, i) => ({ ...p, x: i === 16 ? 0.2 : 0.8 }));
    const m: Body = armarCuerpo(facing, 1, 0);
    expect(m.p!.manoD!.x).toBeGreaterThan(m.p!.manoI!.x);
  });

  it('survives the trip in nine numbers the server accepts', () => {
    const c: Body = armarCuerpo(raw, 9 / 16, 70_123);
    const sent: number[] = empaquetar(c);
    expect(sent).toHaveLength(9);
    expect(sent.every(Number.isSafeInteger)).toBe(true);
    const back: Body = desempaquetar(JSON.parse(JSON.stringify(sent)));
    expect(back.t).toBe(70_123 % 65_536);
    expect(desempaquetar(empaquetar({ ...c, quien: 1 })).quien).toBe(1);
    expect(back.ancho).toBeCloseTo(9 / 16, 2);
    for (const n of PUNTOS as string[]) {
      expect(back.p![n]!.x).toBeCloseTo(c.p![n]!.x, 2);
      expect(back.p![n]!.y).toBeCloseTo(c.p![n]!.y, 2);
      expect(Math.abs(back.p![n]!.z - c.p![n]!.z)).toBeLessThan(0.01);
      expect(back.p![n]!.v).toBeCloseTo(c.p![n]!.v, 5);
    }
    expect(desempaquetar(empaquetar({ ...c, p: null })).p).toBeNull();
  });

  it('keeps points far out of the picture at the edge instead of wrapping them', () => {
    const far = raw.map((p) => ({ ...p, x: -9, y: 9, z: -9 }));
    const back: Body = desempaquetar(empaquetar(armarCuerpo(far, 1, 0)));
    expect(back.p!.nariz!.x).toBeCloseTo(3, 1);
    expect(back.p!.nariz!.y).toBeCloseTo(3, 1);
    expect(back.p!.nariz!.z).toBe(-2);
  });

  it('spaces the pictures as the phone took them, however late each one arrives', () => {
    const clock = new Reloj();
    const late = [20, 5, 60, 5, 150, 5, 5];
    // The phone's clock wraps around half way.
    const got = late.map((d, i) => clock.pasar((65_450 + i * 33) % 65_536, 1000 + i * 33 + d));
    for (let i = 2; i < got.length; i++) expect(got[i]! - got[i - 1]!).toBeCloseTo(33, -0.5);
    expect(got.at(-1)).toBeLessThanOrEqual(1000 + 6 * 33 + 5);
  });

  it('knows who is who with two people, also when they cross or one hides', () => {
    const at = (x: number) => ({
      p: { hombroI: { x: x - 0.1, y: 0.4 }, hombroD: { x: x + 0.1, y: 0.4 } },
    });
    const pair = new Pareja();
    let t = 0;
    const see = (...xs: number[]) =>
      (pair.repartir(xs.map(at), 1.6, (t += 40)) as { p: { hombroI: { x: number } } | null }[]).map(
        (c) => c.p && Math.round((c.p.hombroI.x + 0.1) * 100) / 100,
      );
    expect(see(1.2, 0.4)).toEqual([0.4, 1.2]);
    // The first one walks to the other side, passing by, and the detector's order means nothing.
    for (let x = 0.4; x < 1.1; x += 0.05) see(1.2 - (x - 0.4), x);
    const [first, second] = see(0.5, 1.1);
    expect([first, second]).toEqual([1.1, 0.5]);
    expect(see(0.52)).toEqual([null, 0.52]);
    expect(see(1.08)).toEqual([1.08, null]);
    expect(see(1.08, 1.1, 0.5)).toEqual([1.08, 0.5]); // the same person twice
    expect(see()).toEqual([null, null]);
    // Long gone: the sides count again.
    t += 5000;
    expect(see(1.2)).toEqual([null, 1.2]);
  });
});
