import { describe, expect, it } from 'vitest';
// The basketball game (apps/web/public/basquet) ships as plain modules, without types.
// @ts-expect-error plain module
import { Gestos } from '../public/basquet/gestos.js';
// @ts-expect-error plain module
import { ARO, LUGARES, Partido, RIVALES, parabola } from '../public/basquet/partido.js';

type Shot = { fuerza: number; x: number };
type Hands = { x: number; y: number; seen?: boolean };
const ASPECT = 16 / 9;

/** A body whose shoulders are `width` of the picture's height apart, hands in shoulder widths. */
function body(hands: Hands[], { width = 0.2, middle = 0.5 } = {}) {
  const points: Record<string, { x: number; y: number; z: number; v: number }> = {};
  const put = (name: string, x: number, y: number, seen = true) => {
    points[name] = { x: middle * ASPECT + x * width, y: 0.5 - y * width, z: 0, v: seen ? 1 : 0 };
  };
  put('nariz', 0, 0.75);
  put('hombroI', -0.5, 0);
  put('hombroD', 0.5, 0);
  hands.forEach((h, i) => put(i ? 'manoD' : 'manoI', h.x, h.y, h.seen));
  return points;
}
const both = (x: number, y: number): Hands[] => [
  { x: x - 0.25, y },
  { x: x + 0.25, y },
];
/** Plays `path(seconds)` at `fps` through the detector. */
function track(path: (t: number) => ReturnType<typeof body>, seconds: number, fps = 25) {
  const shots: Shot[] = [];
  const g = new Gestos((s: Shot) => shots.push(s));
  for (let t = 0; t < seconds; t += 1 / fps) g.muestra({ t: t * 1000, p: path(t) });
  return { shots, g };
}
const raise = (t: number, at: number, takes: number) =>
  -0.3 + 1.8 * Math.min(1, Math.max(0, (t - at) / takes));

describe('reading the body', () => {
  it.each([
    ['far away', 0.1, 25],
    ['close', 0.35, 25],
    ['on a slow computer', 0.2, 10],
  ])('sees one firm shot per raise of the arms, %s', (_, width, fps) => {
    const { shots } = track((t) => body(both(0, raise(t, 0.5, 0.35)), { width }), 2, fps);
    expect(shots).toHaveLength(1);
    expect(shots[0]!.fuerza).toBeGreaterThan(0.55);
    expect(Math.abs(shots[0]!.x)).toBeLessThan(0.1);
  });

  it('calls a lazy raise weak, and a very slow one nothing', () => {
    const lazy = track((t) => body(both(0, raise(t, 0.5, 1.8))), 3).shots;
    expect(lazy).toHaveLength(1);
    expect(lazy[0]!.fuerza).toBeLessThan(0.5);
    expect(track((t) => body(both(0, raise(t, 0.5, 6))), 7).shots).toHaveLength(0);
  });

  it('counts hands that leave through the top of the picture', () => {
    const { shots } = track((t) => {
      const y = raise(t, 0.5, 0.35);
      return body(both(0, y).map((h) => ({ ...h, seen: y < 0.9 })));
    }, 2);
    expect(shots).toHaveLength(1);
  });

  it('needs the hands back at the chest before another shot', () => {
    const { shots } = track(
      (t) => body(both(0, t < 1 ? raise(t, 0.3, 0.3) : 1.3 + Math.sin(t * 9) * 0.2)),
      4,
    );
    expect(shots).toHaveLength(1);
  });

  it('follows the ball to the side, with the arms or with the whole body', () => {
    const arms = track((t) => body(both(t < 0.5 ? 0 : -0.8, -0.2)), 0.8).g;
    expect(arms.mano.x).toBeLessThan(-0.6);
    const step = track((t) => body(both(0, -0.2), { middle: t < 0.5 ? 0.5 : 0.6 }), 0.8).g;
    expect(step.mano.x).toBeGreaterThan(0.4);
  });

  it('gives no side to arms that just hang, and notices when nobody is there', () => {
    const { g } = track(
      () =>
        body([
          { x: -0.9, y: -1.8 },
          { x: 0.9, y: -1.75 },
        ]),
      1,
    );
    expect(Math.abs(g.mano.x)).toBeLessThan(0.1);
    expect(g.hay).toBe(true);
    g.muestra({ t: 1100, p: null });
    expect(g.hay).toBe(false);
  });
});

type Event = { que: string; d: { falla?: string } | undefined };
function match(rival = 0, seed = 7) {
  const events: Event[] = [];
  let s = seed;
  const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const p = new Partido({ rival: RIVALES[rival], azar });
  p.avisar = (que: string, d: Event['d']) => events.push({ que, d });
  return { p, events };
}
/** A whole minute with someone who does the right thing `skill` of the times. */
function play(rival: number, seed: number, o: { covers: boolean; waits: boolean }) {
  const { p, events } = match(rival, seed);
  let guard = 0;
  while (p.fase !== 'fin' && guard++ < 10000) {
    p.mano = { x: o.covers && ['aviso', 'manotazo'].includes(p.fase) ? -p.lado * 0.8 : 0, y: 0 };
    if (p.fase === (o.waits ? 'abierto' : 'marca') && p.avance > 0.3)
      p.tirar({ fuerza: 0.9, x: 0 });
    p.avanzar(1 / 60);
  }
  return { p, events };
}

describe('the match', () => {
  it('steals a ball left in the middle and misses one taken away', () => {
    for (const [side, what] of [
      [0, 'robo'],
      [0.8, 'robo'],
      [-0.8, 'esquiva'],
    ] as const) {
      const { p, events } = match();
      while (!events.some((e) => e.que === 'robo' || e.que === 'esquiva')) {
        p.mano = { x: (p.lado ?? 0) * side, y: 0 };
        p.avanzar(1 / 60);
      }
      expect(events.at(-1)!.que).toBe(what);
    }
  });

  it('pays for covering first and shooting with the way clear', () => {
    const total = (o: { covers: boolean; waits: boolean }) => {
      let sum = 0;
      for (let seed = 1; seed <= 30; seed++) sum += play(1, seed * 991, o).p.puntos;
      return sum / 30;
    };
    const well = total({ covers: true, waits: true });
    expect(well).toBeGreaterThan(total({ covers: false, waits: false }));
    expect(total({ covers: false, waits: true })).toBe(0);
  });

  it('says why a shot missed', () => {
    const why = (shot: Shot) => {
      const { p, events } = match();
      p.pasar('abierto', 2);
      p.tirar(shot);
      while (p.fase === 'vuelo') p.avanzar(1 / 60);
      return events.at(-1)!.d?.falla;
    };
    expect(why({ fuerza: 0.2, x: 0 })).toBe('corto');
    expect(why({ fuerza: 1, x: 1.4 })).toBe('derecha');
    expect(why({ fuerza: 1, x: -1.4 })).toBe('izquierda');
  });

  it('ends after a minute, but waits for a ball in the air', () => {
    const { p, events } = match();
    p.t = 59.9;
    p.pasar('abierto', 2);
    p.tirar({ fuerza: 1, x: 0 });
    while (p.fase !== 'fin') p.avanzar(1 / 60);
    const names = events.map((e) => e.que);
    expect(names.at(-1)).toBe('fin');
    expect(names.some((n) => n === 'adentro' || n === 'afuera')).toBe(true);
    expect(p.tirar()).toBe(false);
  });

  it('throws over the defender and comes down through the ring', () => {
    for (const { d } of LUGARES) {
      const from = { x: 0, y: 2.1, z: -0.85 };
      const to = { x: 0, y: ARO.y, z: -d };
      const T = 0.85 + d * 0.05;
      expect(parabola(from, to, T, T)).toMatchObject({
        y: expect.closeTo(ARO.y),
        z: expect.closeTo(-d),
      });
      expect(parabola(from, to, T, T - 0.05).y).toBeGreaterThan(ARO.y);
    }
  });
});
