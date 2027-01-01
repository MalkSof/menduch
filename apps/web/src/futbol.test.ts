import { describe, expect, it } from 'vitest';
// The football game (apps/web/public/futbol) ships as plain modules, without types.
// @ts-expect-error plain module
import { Gestos } from '../public/futbol/gestos.js';
// @ts-expect-error plain module
import { ENTRE_AMIGOS, Partido, RIVALES, destino } from '../public/futbol/partido.js';

type Side = 'yo' | 'rival';
type Spot = { x: number; y: number };
type Header = { dir: number; alto: number; edad?: number };
interface Match {
  fase: string;
  t: number;
  turno: number;
  partida: number;
  que: string;
  ganador: Side | null;
  tirador: Side;
  arquero: Side;
  parado: boolean;
  hechos: Record<Side, string[]>;
  guantes: Record<Side, Spot[]>;
  tiro: (Spot & { dura: number }) | null;
  goles(side: Side): number;
  bola(): (Spot & { z: number }) | null;
  cabecear(side: Side, h: Header): boolean | 'pronto';
  avanzar(dt: number): void;
  pedir(): void;
  contar(): number[];
  llega(d: number[]): void;
}
const DT = 1 / 60;
/** Always the same "random" numbers. */
function dice(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 48_271) % 2_147_483_647;
    return s / 2_147_483_647;
  };
}
const hands = ({ x, y }: Spot): Spot[] => [
  { x: x - 0.2, y },
  { x: x + 0.2, y },
];
describe('the match', () => {
  const against = (level: number, seed: number, good: boolean) => {
    const nivel = RIVALES[level];
    const m: Match = new Partido({ contra: 'maquina', nivel, azar: dice(seed) });
    const random = dice(seed + 77);
    let h = { dir: 1, alto: 0.6 };
    let turn = -1;
    for (let i = 0; i < 60 * 600 && m.fase !== 'fin'; i++) {
      if (turn !== m.turno) {
        turn = m.turno;
        // A good player aims for the sides; anybody else, anywhere, and not on time.
        const side = random() < 0.5 ? -1 : 1;
        h = { dir: good ? side : random() * 2 - 1, alto: random() };
      }
      if (m.tirador === 'yo' && m.t > nivel.centro + (good ? 0 : 0.3)) {
        m.cabecear('yo', h);
      }
      if (m.arquero === 'yo' && m.fase === 'vuelo' && m.tiro && m.t > (good ? 0.45 : 1.1)) {
        m.guantes.yo = hands(m.tiro);
      }
      m.avanzar(DT);
    }
    return m;
  };

  it('takes five each, alternating, and then goes on until somebody is ahead', () => {
    for (let seed = 1; seed < 40; seed++) {
      const m = against(1, seed, true);
      expect(m.fase).toBe('fin');
      const { yo, rival } = m.hechos;
      expect(yo.length).toBe(rival.length);
      expect(yo.length).toBeGreaterThanOrEqual(5);
      expect(m.goles(m.ganador!)).toBeGreaterThan(m.goles(m.ganador === 'yo' ? 'rival' : 'yo'));
    }
  });

  it('gets harder with each rival, and never impossible nor given away', () => {
    const scored = [0, 1, 2].map((level) => {
      let goals = 0;
      let headers = 0;
      for (let seed = 1; seed <= 60; seed++) {
        const m = against(level, seed * 13, true);
        goals += m.goles('yo');
        headers += m.hechos.yo.length;
      }
      return goals / headers;
    });
    expect(scored[0]).toBeGreaterThan(scored[1]!);
    expect(scored[1]).toBeGreaterThan(scored[2]!);
    expect(scored[0]).toBeLessThan(0.97);
    expect(scored[2]).toBeGreaterThan(0.25);
  });

  it('only takes a header when the ball is close, and lets the last one count', () => {
    const m: Match = new Partido({ contra: 'juntos', azar: dice() });
    const centro: number = ENTRE_AMIGOS.centro;
    const until = (t: number) => {
      while (m.fase !== 'centro' || m.t < t) m.avanzar(DT);
    };
    expect(m.cabecear('yo', { dir: 1, alto: 0 })).toBe(false);
    until(0.5);
    expect(m.cabecear('yo', { dir: 1, alto: 0 })).toBe('pronto');
    until(centro - 0.3);
    expect(m.cabecear('rival', { dir: 1, alto: 0 })).toBe(false);
    // Leaning back to the left and then heading to the right.
    expect(m.cabecear('yo', { dir: -1, alto: 0.5 })).toBe(true);
    until(centro - 0.05);
    expect(m.cabecear('yo', { dir: 1, alto: 0.5 })).toBe(true);
    while (m.fase === 'centro') m.avanzar(DT);
    expect(m.tiro!.x).toBeGreaterThan(1.5);
  });

  it('lets the ball pass when nobody heads it', () => {
    const m: Match = new Partido({ contra: 'juntos' });
    while (m.fase !== 'resultado') m.avanzar(DT);
    expect(m.hechos.yo).toEqual(['paso']);
  });

  it('is a save with a hand on the ball and a goal without it', () => {
    for (const saves of [true, false]) {
      const m: Match = new Partido({ contra: 'juntos', azar: dice() });
      while (m.fase !== 'centro' || m.t < ENTRE_AMIGOS.centro) m.avanzar(DT);
      m.cabecear('yo', { dir: -1, alto: 0.5 });
      if (saves) m.guantes.rival = hands(m.tiro!);
      while ((m.fase as string) !== 'resultado') m.avanzar(DT);
      expect(m.que).toBe(saves ? 'atajada' : 'gol');
      // And the ball goes on from where it was.
      const before = m.bola()!;
      m.avanzar(DT);
      expect(Math.abs(m.bola()!.z - before.z)).toBeLessThan(0.3);
    }
  });

  it('tells the post from the net and from outside', () => {
    expect([
      destino(0, 1),
      destino(2.5, 1),
      destino(0, 2.1),
      destino(3, 1),
      destino(0, 2.6),
    ]).toEqual(['gol', 'palo', 'palo', 'afuera', 'afuera']);
  });
});

describe('with a friend on another device', () => {
  /** Two sides, with messages that take `delay` steps and get lost one time out of `loses`. */
  function play({ delay = 6, loses = 0, seed = 3 } = {}) {
    const sides = (['yo', 'rival'] as const).map((empieza) => {
      const m: Match = new Partido({ contra: 'lejos', empieza, azar: dice(seed) });
      return { m, inbox: [] as [number, number[]][], done: -1 };
    });
    const random = dice(seed * 31);
    let sent = 0;
    const step = (i: number) => {
      sides.forEach((me, k) => {
        const { m } = me;
        if (m.fase === 'centro' && m.tirador === 'yo' && me.done !== m.turno && m.t > 2) {
          me.done = m.turno;
          m.cabecear('yo', { dir: random() * 2 - 1, alto: random() });
        }
        if (m.fase === 'vuelo' && m.arquero === 'yo' && m.turno % 3 === 0) {
          m.guantes.yo = hands(m.tiro!);
        }
        m.avanzar(DT);
        if (i % 3 === 0 && !(loses && ++sent % loses === 0)) {
          sides[1 - k]!.inbox.push([i + delay, m.contar()]);
        }
        while (me.inbox[0] && me.inbox[0][0] <= i) m.llega(me.inbox.shift()![1]);
      });
    };
    return { a: sides[0]!, b: sides[1]!, step };
  }

  it.each([
    [0, 0],
    [6, 0],
    [25, 4],
    [60, 3],
  ])('both see the same match, with %i steps of delay', (delay, loses) => {
    const { a, b, step } = play({ delay, loses });
    a.m.pedir();
    for (let i = 0; i < 60; i++) step(i);
    expect(a.m.partida).toBe(0); // nobody starts alone
    b.m.pedir();
    for (let i = 60; i < 60 * 400 && !(a.m.fase === 'fin' && b.m.fase === 'fin'); i++) step(i);
    expect([a.m.fase, b.m.fase]).toEqual(['fin', 'fin']);
    expect(a.m.hechos.yo).toEqual(b.m.hechos.rival);
    expect(a.m.hechos.rival).toEqual(b.m.hechos.yo);
    expect(a.m.hechos.yo).toContain('atajada');
    expect(a.m.ganador).not.toBe(b.m.ganador);
  });

  it('stops for both when one stops, and can be played again', () => {
    const { a, b, step } = play();
    a.m.pedir();
    b.m.pedir();
    let i = 0;
    for (; i < 200; i++) step(i);
    b.m.parado = true;
    for (; i < 230; i++) step(i);
    const { t } = a.m;
    for (; i < 400; i++) step(i);
    expect(a.m.t).toBe(t);
    b.m.parado = false;
    for (; a.m.fase !== 'fin' || b.m.fase !== 'fin'; i++) step(i);
    b.m.pedir();
    a.m.pedir();
    a.done = b.done = -1;
    for (const end = i + 60; i < end; i++) step(i);
    expect([a.m.partida, b.m.partida, a.m.turno, b.m.turno]).toEqual([2, 2, 0, 0]);
  });

  it('ends when the friend comes back from scratch', () => {
    const { a, b, step } = play();
    a.m.pedir();
    b.m.pedir();
    for (let i = 0; i < 200; i++) step(i);
    const back: Match = new Partido({ contra: 'lejos', empieza: 'rival' });
    for (let i = 0; i < 70; i++) a.m.llega(back.contar());
    expect(a.m.partida).toBe(0);
  });
});

describe('the body', () => {
  type Pose = { head?: Spot; hands?: Spot[]; shift?: number };
  /** Shoulders `width` apart, in heights of the picture; the rest in shoulder widths, y up. */
  function body({ head = { x: 0, y: 0.8 }, hands: h, shift = 0 }: Pose, width: number) {
    const put = (x: number, y: number) => ({
      x: 0.85 + (x + shift) * width,
      y: 0.5 - y * width,
      z: 0,
      v: 1,
    });
    const [l, r] = h ?? [
      { x: -0.6, y: -1.5 },
      { x: 0.6, y: -1.5 },
    ];
    const half = (side: number, { x, y }: Spot) => put((side * 0.5 + x) / 2, y / 2);
    return {
      nariz: put(head.x, head.y),
      hombroI: put(-0.5, 0),
      hombroD: put(0.5, 0),
      codoI: half(-1, l!),
      codoD: half(1, r!),
      manoI: put(l!.x, l!.y),
      manoD: put(r!.x, r!.y),
    };
  }
  function watch(pose: (t: number) => Pose, { seconds = 2, fps = 15, width = 0.2 } = {}) {
    const heads: { dir: number; alto: number; t: number }[] = [];
    const g = new Gestos((h: (typeof heads)[number]) => heads.push(h));
    for (let i = 0; i < seconds * fps; i++) {
      const t = i / fps;
      g.ver({ t: t * 1000, p: body(pose(t), width) });
    }
    return { heads, g };
  }
  /** From 0 to 1 between `from` and `from + lasts`. */
  const ramp = (t: number, from: number, lasts: number) =>
    Math.min(1, Math.max(0, (t - from) / lasts));

  it.each([
    [10, 0.12],
    [15, 0.2],
    [30, 0.2],
    [30, 0.45],
  ])('sees headers to each side, at %i pictures a second and %f of the height', (fps, width) => {
    for (const side of [-1, 1]) {
      const pose = (t: number) => ({
        head: { x: side * 0.5 * ramp(t, 1, 0.2), y: 0.8 - 0.15 * ramp(t, 1, 0.2) },
      });
      const { heads } = watch(pose, { fps, width });
      expect(heads).toHaveLength(1);
      expect(heads[0]!.dir * side).toBeGreaterThan(0.6);
    }
  });

  it('a nod goes low and to the middle, and a jump goes high', () => {
    const nod = watch((t) => ({
      head: { x: 0.04 * ramp(t, 1, 0.2), y: 0.8 - 0.4 * ramp(t, 1, 0.2) },
    }));
    expect(nod.heads).toHaveLength(1);
    expect(nod.heads[0]!.dir).toBe(0);
    expect(nod.heads[0]!.alto).toBeLessThan(0.2);
    const jump = watch((t) => ({ head: { x: 0, y: 0.8 + 0.4 * ramp(t, 1, 0.2) } }));
    expect(jump.heads[0]!.alto).toBeGreaterThan(0.7);
  });

  it('does not take swaying, walking or a shaky picture for a header', () => {
    const sway = watch((t) => ({ head: { x: 0.25 * Math.sin(t * 2.5), y: 0.8 } }), { seconds: 6 });
    expect(sway.heads).toHaveLength(0);
    const walk = watch((t) => ({ shift: 0.8 * t }), { seconds: 2 });
    expect(walk.heads).toHaveLength(0);
    const r = dice(5);
    const shaky = watch(() => ({ head: { x: r() * 0.08, y: 0.8 + r() * 0.08 } }), { seconds: 6 });
    expect(shaky.heads).toHaveLength(0);
  });

  it('reaches every corner of the goal with the arms', () => {
    const reach = (x: number, y: number) =>
      watch(() => ({
        hands: [
          { x: x - 0.15, y },
          { x: x + 0.15, y },
        ],
      })).g.manos as Spot[];
    const near = (hs: Spot[], x: number, y: number) =>
      Math.min(...hs.map((h) => Math.hypot(h.x - x, h.y - y)));
    for (const side of [-1, 1]) {
      expect(near(reach(side * 1.35, 0.9), side * 2.1, 1.8)).toBeLessThan(ENTRE_AMIGOS.guante);
      expect(near(reach(side * 1.3, -0.9), side * 2.1, 0.5)).toBeLessThan(ENTRE_AMIGOS.guante);
    }
    expect(near(reach(0, 1.4), 0, 1.9)).toBeLessThan(ENTRE_AMIGOS.guante);
  });
});
