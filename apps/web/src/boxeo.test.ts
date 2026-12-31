import { describe, expect, it } from 'vitest';
// The boxing game (apps/web/public/boxeo) ships as plain modules, without types.
// @ts-expect-error plain module
import { Gestos } from '../public/boxeo/gestos.js';
// @ts-expect-error plain module
import { ASALTOS, DURA, Pelea, RIVALES } from '../public/boxeo/pelea.js';

type Vec = [x: number, y: number];
/** Elbow and hand of one arm, measured from its shoulder, in arms. Right is towards +x. */
interface Arm {
  codo: Vec;
  mano: Vec;
}
const GUARD: Arm = { codo: [0.15, 0.95], mano: [-0.3, 0.1] };
const HANGING: Arm = { codo: [0.1, 1], mano: [0.12, 1.95] };
const STRAIGHT: Arm = { codo: [-0.1, 0.2], mano: [-0.75, -0.3] };
/** The same with the camera close and high: the elbow stays low and the fist comes at the lens. */
const AT_LENS: Arm = { codo: [0.2, 0.85], mano: [0.25, 0.8] };
const COVERED: Arm = { codo: [-0.1, 0.5], mano: [-0.4, -0.35] };

const ARM = 0.15; // of the height of the picture
function body(t: number, left: Arm, right: Arm, at: Vec = [0.6, 0.35]) {
  const p: Record<string, { x: number; y: number; z: number; v: number }> = {};
  const put = (n: string, x: number, y: number) => (p[n] = { x, y, z: 0, v: 1 });
  put('nariz', at[0], at[1] - ARM * 0.7);
  for (const [k, side, arm] of [
    ['I', -1, left],
    ['D', 1, right],
  ] as const) {
    const x = at[0] + side * ARM * 0.6;
    put(`hombro${k}`, x, at[1]);
    put(`codo${k}`, x + side * arm.codo[0] * ARM, at[1] + arm.codo[1] * ARM);
    put(`mano${k}`, x + side * arm.mano[0] * ARM, at[1] + arm.mano[1] * ARM);
  }
  return { t, ancho: 4 / 3, p };
}
const mix = (a: Vec, b: Vec, k: number): Vec => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
];
const blend = (a: Arm, b: Arm, k: number): Arm => ({
  codo: mix(a.codo, b.codo, k),
  mano: mix(a.mano, b.mano, k),
});

/** Goes through poses, each in its time, seen at `fps`. */
function watch(poses: { left: Arm; right: Arm; ms: number; at?: Vec }[], fps = 30) {
  const hits: string[] = [];
  const g = new Gestos((e: { mano: string }) => hits.push(e.mano));
  let t = 0;
  let from = poses[0]!;
  for (const to of poses) {
    const n = Math.round((to.ms * fps) / 1000);
    for (let i = 1; i <= n; i++) {
      const k = i / n;
      const at = mix(from.at ?? [0.6, 0.35], to.at ?? [0.6, 0.35], k);
      t += 1000 / fps;
      g.ver(body(t, blend(from.left, to.left, k), blend(from.right, to.right, k), at));
    }
    from = to;
  }
  return { hits, g };
}
const still = { left: GUARD, right: GUARD, ms: 500 };

describe('boxing: what the camera sees', () => {
  it.each([30, 15])('tells one punch of each hand at %i pictures per second', (fps) => {
    for (const punch of [STRAIGHT, AT_LENS]) {
      const { hits } = watch(
        [
          still,
          { left: punch, right: GUARD, ms: 140 },
          { left: GUARD, right: GUARD, ms: 200 },
          still,
          { left: GUARD, right: punch, ms: 140 },
          still,
        ],
        fps,
      );
      expect(hits).toEqual(['I', 'D']);
    }
  });

  it('does not take other movements for punches', () => {
    const down = { left: HANGING, right: HANGING, ms: 500 };
    // Raising the guard, covering the face, lowering the hands and walking sideways.
    expect(
      watch([down, { ...still, ms: 250 }, { left: COVERED, right: COVERED, ms: 200 }, down]).hits,
    ).toEqual([]);
    expect(watch([still, { ...still, at: [0.95, 0.4], ms: 400 }]).hits).toEqual([]);
  });

  it('knows when the player is covered, leaning or gone', () => {
    expect(watch([still]).g.tapado).toBe(true);
    expect(watch([{ left: HANGING, right: HANGING, ms: 300 }]).g.tapado).toBe(false);
    expect(watch([still, { left: STRAIGHT, right: HANGING, ms: 150 }]).g.tapado).toBe(false);
    const { g } = watch([still, { ...still, at: [0.75, 0.38], ms: 250 }]);
    expect(g.esquiva).toBe(true);
    g.ver({ t: 5000, ancho: 1, p: null });
    expect(g.tapado).toBe(false);
    expect(g.esquiva).toBe(false);
    // Coming back after a while starts over instead of breaking.
    g.ver(body(9000, GUARD, GUARD));
    expect(g.tapado).toBe(true);
  });
});

interface Match {
  fase: string;
  asalto: number;
  tapado: boolean;
  esquiva: boolean;
  rival: { estado: string };
  vida: { yo: number; rival: number };
  cuenta: Record<string, number>;
  avanzar(dt: number): void;
  golpear(g: { mano: string; fuerza: number }): void;
}
/** Plays until the end with whatever `player` does on each step. */
function play(level: number, player: (m: Match, i: number) => void) {
  const news: string[] = [];
  let end: { gano: boolean; como: string } | undefined;
  let seed = 7;
  const m: Match = new Pelea({
    rival: RIVALES[level],
    azar: () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    avisar: (what: string, d: { gano: boolean; como: string }) => {
      news.push(what);
      if (what === 'fin') end = d;
    },
  });
  for (let i = 0; i < 60 * 240 && m.fase !== 'fin'; i++) {
    player(m, i);
    m.avanzar(1 / 60);
  }
  return { m, news, end: end! };
}
const attacking = (m: Match) => ['prepara', 'pega'].includes(m.rival.estado);

describe('boxing: the match', () => {
  it.each([0, 1, 2])('rival %i falls to somebody who covers and answers', (level) => {
    const { end, m } = play(level, (p, i) => {
      p.tapado = attacking(p);
      if (p.rival.estado === 'cansado' && i % 24 === 0) p.golpear({ mano: 'I', fuerza: 0.6 });
    });
    expect(end.gano).toBe(true);
    expect(m.cuenta.recibidos).toBe(0);
  });

  it('standing still loses, and harder rivals take less time', () => {
    const times = [0, 1, 2].map((level) => {
      let steps = 0;
      const { end } = play(level, () => steps++);
      expect(end).toEqual({ gano: false, como: 'ko' });
      return steps;
    });
    expect(times[0]).toBeGreaterThan(times[1]!);
    expect(times[1]).toBeGreaterThan(times[2]!);
  });

  it('only covering reaches the last bell and loses on points', () => {
    const { end, m, news } = play(1, (p) => (p.tapado = true));
    expect(end).toEqual({ gano: false, como: 'puntos' });
    expect(m.asalto).toBe(ASALTOS);
    expect(news.filter((n) => n === 'campana')).toHaveLength(ASALTOS);
    expect(DURA).toBeGreaterThan(0);
  });

  it('punches on the guard do nothing but bring an answer', () => {
    const { m, news } = play(0, (p) => {
      p.tapado = attacking(p);
      if (p.rival.estado === 'guardia') p.golpear({ mano: 'D', fuerza: 1 });
    });
    expect(m.cuenta.metidos).toBe(0);
    expect(news).toContain('prepara');
  });

  it('a guard that arrives a moment late still counts, and leaning avoids it all', () => {
    let since = 0;
    const late = play(0, (p) => {
      since = p.rival.estado === 'pega' ? since + 1 : 0;
      p.tapado = since > 12; // a fifth of a second after the punch leaves
    });
    expect(late.m.cuenta.recibidos).toBe(0);
    const lean = play(0, (p) => (p.esquiva = true));
    expect(lean.m.vida.yo).toBe(100);
  });
});
