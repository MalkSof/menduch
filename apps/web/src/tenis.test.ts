import { describe, expect, it } from 'vitest';
// The tennis game (apps/web/public/tenis) ships as plain modules, without types.
// @ts-expect-error plain module
import { CANCHA, FONDO, posicion, tiro, tiroALaRed } from '../public/tenis/fisica.js';
// @ts-expect-error plain module
import { GAMES, Partido, RIVALES } from '../public/tenis/partido.js';
// @ts-expect-error plain module
import { Cuerpo } from '../public/tenis/cuerpo.js';

type Stroke = { t: number; fuerza: number; efecto: number; lado: number };
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

describe('the ball', () => {
  it('lands where it was aimed and clears the net', () => {
    for (const x of [-3, 0, 3]) {
      const shot = tiro({ x: 1, y: 1, z: FONDO }, { x, z: -9 }, 1.1);
      expect(shot.eventos[0]).toMatchObject({ tipo: 'piso', dentro: true, lado: 'rival' });
      expect(shot.eventos[0].p.x).toBeCloseTo(x);
      expect(posicion(shot, shot.eventos[0].t).z).toBeCloseTo(-9);
    }
  });
  it('stays on the side of whoever sends it to the net, and is out past the lines', () => {
    const net = tiroALaRed({ x: 0, y: 1, z: FONDO }, 0);
    expect(net.eventos[0].tipo).toBe('red');
    expect(net.eventos[1].lado).toBe('yo');
    const wide = tiro({ x: 0, y: 1, z: FONDO }, { x: CANCHA.ancho / 2 + 0.6, z: -9 }, 1.2);
    expect(wide.eventos[0].dentro).toBe(false);
  });
});

/** Plays a whole match with a player who swings `off` seconds around the right moment. */
function play(rival: number, seed: number, off: number, follow = 1) {
  const azar = seeded(seed);
  const log: { que: string; d: any }[] = []; // oxlint-disable-line typescript/no-explicit-any
  const p = new Partido({ rival: RIVALES[rival], azar });
  p.avisar = (que: string, d: unknown) => log.push({ que, d });
  let x = 0;
  let aim = 0;
  let ball: unknown = null;
  for (let i = 0; i < 60 * 60 * 30 && p.fase !== 'fin'; i++) {
    if (p.lugar !== ball) {
      ball = p.lugar;
      aim = (azar() * 2 - 1) * off;
    }
    x += Math.max(-0.05, Math.min(0.05, (p.lugar?.x ?? 0) * follow - x));
    p.avanzar(1 / 60, x);
    if (p.fase === 'saque' && p.saca === 'yo' && p.t > p.sacaEn) p.golpear({ fuerza: 0.5 });
    if (p.toca === 'yo' && !p.pega && p.t >= p.ideal + aim) {
      p.golpear({ fuerza: 0.3 + azar() * 0.5, lado: p.lugar.x > x ? -1 : 1 });
    }
  }
  return { p, log };
}

describe('the match', () => {
  it('ends at three games, counting 15, 30, 40 and a deciding point at 40 all', () => {
    const { p, log } = play(1, 7, 0.2);
    expect(p.fase).toBe('fin');
    expect(Math.max(p.games.yo, p.games.rival)).toBe(GAMES);
    expect(log.filter((l) => l.que === 'punto' && l.d.game)).toHaveLength(
      p.games.yo + p.games.rival,
    );
    p.puntos = { yo: 3, rival: 3 };
    expect(p.tanto('yo')).toBe('40');
    expect(p.puntoDeOro).toBe(true);
    const before = p.games.rival;
    p.anotar('rival');
    expect(p.games.rival).toBe(before + 1);
    expect(p.tanto('yo')).toBe('0');
  });

  it('gets harder from one rival to the next, and the first one can be beaten by a beginner', () => {
    const wins = [0, 1, 2].map((r) => {
      let n = 0;
      for (let s = 1; s <= 40; s++) if (play(r, s * 97, 0.3).p.games.yo === GAMES) n++;
      return n;
    });
    expect(wins[0]).toBeGreaterThan(24);
    expect(wins[0]).toBeGreaterThan(wins[1]!);
    expect(wins[1]).toBeGreaterThan(wins[2]!);
    // With good timing even the last one falls now and then.
    let n = 0;
    for (let s = 1; s <= 40; s++) if (play(2, s * 97, 0.08).p.games.yo === GAMES) n++;
    expect(n).toBeGreaterThan(8);
  });

  it('has your serve answered most of the times', () => {
    for (const r of [0, 1, 2]) {
      let serves = 0;
      let aces = 0;
      for (let s = 1; s <= 15; s++) {
        const { log } = play(r, s * 31, 0.2);
        const hits = log.filter((l) => l.que !== 'pique' && l.que !== 'saque');
        hits.forEach((l, i) => {
          if (l.que !== 'pega' || !l.d.saque || l.d.quien !== 'yo') return;
          serves++;
          if (hits[i + 1]?.que === 'punto') aces++;
        });
      }
      expect(serves).toBeGreaterThan(40);
      expect(aces / serves).toBeLessThan(0.25);
    }
  });

  it('says why a ball was lost', () => {
    const still = play(2, 5, 0.05, 0).log.filter((l) => l.que === 'punto' && l.d.quien === 'rival');
    expect(still.some((l) => l.d.motivo === 'lejos')).toBe(true);
    const p = new Partido({ rival: RIVALES[0], primero: 'rival', azar: () => 0.5 });
    const reasons: string[] = [];
    p.avisar = (que: string, d: { motivo: string }) => {
      if (que === 'punto') reasons.push(d.motivo);
    };
    for (let i = 0; i < 600 && reasons.length === 0; i++) p.avanzar(1 / 60, p.lugar?.x ?? 0);
    expect(reasons).toEqual(['pasó']);
  });
});

/** A person in front of the camera, already mirrored, `size` = shoulder width in screen heights. */
function person(o: {
  x?: number;
  size?: number;
  hand?: [number, number];
  left?: [number, number];
}) {
  const { x = 0.9, size = 0.2, hand = [0.7, -1], left = [-0.7, -1.3] } = o;
  const at = (dx: number, dy: number) => ({ x: x + dx * size, y: 0.4 - dy * size, z: 0, v: 1 });
  return {
    hombroI: at(-0.5, 0),
    hombroD: at(0.5, 0),
    manoI: at(...left),
    manoD: at(...hand),
  };
}
function watch(frames: (t: number) => Parameters<typeof person>[0], ms: number, fps = 30) {
  const out: Stroke[] = [];
  const c = new Cuerpo((g: Stroke) => out.push(g));
  for (let t = 0; t < ms; t += 1000 / fps) c.muestra({ t, p: person(frames(t)) });
  return { c, out };
}
const ease = (k: number) => {
  const u = Math.min(1, Math.max(0, k));
  return u * u * (3 - 2 * u);
};

describe('the body in front of the camera', () => {
  it.each([15, 30, 60])('sees one swing, its side and roughly when, at %i fps', (fps) => {
    for (const size of [0.08, 0.3]) {
      const { out } = watch(
        (t) => ({ size, hand: [1.4 - 2.4 * ease((t - 500) / 260), -0.6 + ease((t - 500) / 260)] }),
        1200,
        fps,
      );
      expect(out).toHaveLength(1);
      expect(out[0]!.lado).toBeLessThan(-0.5);
      expect(out[0]!.efecto).toBeGreaterThan(0.2);
      expect(Math.abs(out[0]!.t - 630)).toBeLessThan(90);
    }
  });
  it('takes the racket back and through as two movements', () => {
    const { out } = watch(
      (t) => ({ hand: [0.4 + 1.2 * ease((t - 300) / 220) - 2.6 * ease((t - 560) / 220), -0.4] }),
      1200,
    );
    expect(out.map((g) => Math.sign(g.lado))).toEqual([1, -1]);
    expect(out[1]!.fuerza).toBeGreaterThan(out[0]!.fuerza);
  });
  it('follows you sideways without taking it for a swing', () => {
    const { c, out } = watch((t) => ({ x: 0.9 + 0.27 * ease((t - 200) / 500) }), 1200);
    expect(out).toHaveLength(0);
    expect(c.lateral).toBeCloseTo(0.27 / 0.2, 1);
  });
  it('knows which hand is up, and only when it is one', () => {
    expect(watch(() => ({ hand: [0.5, 1.4] }), 900).c.levantada).toBe('der');
    expect(watch(() => ({ left: [-0.5, 1.4] }), 900).c.levantada).toBe('izq');
    const both = watch(() => ({ hand: [0.5, 1.4], left: [-0.5, 1.4] }), 900);
    expect(both.c.levantada).toBeNull();
    expect(watch(() => ({ hand: [0.5, 1.4] }), 900).c.arribaHace(870)).toBeGreaterThan(800);
  });
});
