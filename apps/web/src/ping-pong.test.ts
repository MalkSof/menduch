import { describe, expect, it } from 'vitest';
// The ping pong game (apps/web/public/ping-pong) ships as plain modules, without types.
// @ts-expect-error plain module
import { DetectorDeGolpes, arribaDesdeAngulos, fuerzaDe } from '../public/ping-pong/golpe.js';
// @ts-expect-error plain module
import { FONDO, encuentro, posicion, saque, tiro } from '../public/ping-pong/fisica.js';
// @ts-expect-error plain module
import { AMIGO, Partido, RIVALES, otro, quienSaca, termino } from '../public/ping-pong/partido.js';
// @ts-expect-error plain module
import { Espejo, contarMarcha, contarTiro } from '../public/ping-pong/espejo.js';

type Vec = { x: number; y: number; z: number };
type Stroke = { t: number; pico: number; efecto: number; lado: number };
const cross = (a: Vec, b: Vec): Vec => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;

/**
 * A phone swung about `axis` (room axes: x right, y up, z towards the player), sampled at 60 Hz with
 * noise: rest, a bell of speed with that peak, rest. `head` is where its top edge points and `screen`
 * where its screen faces.
 */
function swing(o: { axis: Vec; head: Vec; screen: Vec; peak: number; ms?: number }): Stroke[] {
  const out: Stroke[] = [];
  const detector = new DetectorDeGolpes((g: Stroke) => out.push(g));
  let head = o.head;
  let screen = o.screen;
  const ms = o.ms ?? 300;
  const dt = 1000 / 60;
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.6;
  for (let t = 0; t < 900; t += dt) {
    const k = (t - 200) / ms;
    const speed = k > 0 && k < 1 ? o.peak * Math.sin(Math.PI * k) ** 2 : 0;
    const right = cross(head, screen);
    const w = { x: o.axis.x * speed, y: o.axis.y * speed, z: o.axis.z * speed };
    const up = { x: 0, y: 1, z: 0 };
    detector.muestra(
      t,
      { x: dot(w, right) + noise(), y: dot(w, head) + noise(), z: dot(w, screen) + noise() },
      { x: dot(up, right), y: dot(up, head), z: dot(up, screen) },
    );
    const turn = (v: Vec): Vec => {
      const d = cross(w, v);
      const n = {
        x: v.x + (d.x * dt) / 1000,
        y: v.y + (d.y * dt) / 1000,
        z: v.z + (d.z * dt) / 1000,
      };
      const l = Math.hypot(n.x, n.y, n.z);
      return { x: n.x / l, y: n.y / l, z: n.z / l };
    };
    head = turn(head);
    screen = turn(screen);
  }
  return out;
}
const RIGHT = { x: 1, y: 0, z: 0 };
const UP = { x: 0, y: 1, z: 0 };
const AHEAD = { x: 0, y: 0, z: -1 };
const LEFT = { x: -1, y: 0, z: 0 };
const BACK = { x: 0, y: 0, z: 1 };

describe('strokes from the gyroscope', () => {
  it('reads a forehand and a backhand, whichever way the screen faces', () => {
    for (const screen of [UP, AHEAD, BACK]) {
      const [forehand, ...extra] = swing({ axis: UP, head: RIGHT, screen, peak: 14 });
      expect(extra).toEqual([]);
      expect(forehand!.lado).toBeGreaterThan(0.8);
      expect(Math.abs(forehand!.efecto)).toBeLessThan(0.2);
      expect(forehand!.pico).toBeGreaterThan(12.5);
      // The peak of the bell is at 350 ms.
      expect(Math.abs(forehand!.t - 350)).toBeLessThan(35);
      const [backhand] = swing({ axis: { x: 0, y: -1, z: 0 }, head: LEFT, screen, peak: 14 });
      expect(backhand!.lado).toBeLessThan(-0.8);
    }
  });

  it('tells topspin from backspin', () => {
    const [top] = swing({ axis: RIGHT, head: BACK, screen: LEFT, peak: -14 });
    const [chop] = swing({ axis: RIGHT, head: AHEAD, screen: LEFT, peak: -14 });
    expect(Math.abs(top!.efecto)).toBeGreaterThan(0.5);
    expect(Math.sign(top!.efecto)).toBe(-Math.sign(chop!.efecto));
    expect(chop!.efecto).toBeLessThan(0);
  });

  it('ignores a gentle move, a twist of the wrist and a knock', () => {
    expect(swing({ axis: UP, head: RIGHT, screen: BACK, peak: 5 })).toEqual([]);
    expect(swing({ axis: RIGHT, head: RIGHT, screen: BACK, peak: 25 })).toEqual([]);
    expect(swing({ axis: UP, head: RIGHT, screen: BACK, peak: 14, ms: 30 })).toEqual([]);
  });

  it('grows with the speed, and knows up from the angles', () => {
    expect(fuerzaDe(6)).toBe(0);
    expect(fuerzaDe(10)).toBeLessThan(fuerzaDe(15));
    expect(fuerzaDe(40)).toBe(1);
    expect(arribaDesdeAngulos(0, 0).z).toBeCloseTo(1);
    expect(arribaDesdeAngulos(90, 0).y).toBeCloseTo(1);
    expect(arribaDesdeAngulos(0, 90).x).toBeCloseTo(-1);
  });
});

describe('the ball', () => {
  const from = { x: 0.3, y: 1.05, z: FONDO };
  it('clears the net and lands where it was sent', () => {
    for (const T of [0.8, 0.6, 0.44]) {
      for (const spin of [-1, 0, 1]) {
        const shot = tiro(from, { x: -0.4, z: -1 }, T, spin);
        expect(shot.eventos[0]).toMatchObject({ tipo: 'mesa', lado: 'rival' });
        expect(shot.eventos[0].p.x).toBeCloseTo(-0.4);
        expect(shot.eventos[0].p.z).toBeCloseTo(-1);
        const p = posicion(shot, encuentro(shot, 0, -FONDO));
        expect(p.y).toBeGreaterThan(0.7);
      }
    }
  });
  it('serves with a bounce on each side', () => {
    for (const T of [0.62, 0.5, 0.42]) {
      const shot = saque(from, { x: 0.2, z: -0.9 }, T);
      expect(
        shot.eventos.slice(0, 2).map((e: { lado: string; tipo: string }) => e.tipo + e.lado),
      ).toEqual(['mesayo', 'mesarival']);
    }
  });
});

describe('the match', () => {
  const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  /** Plays a whole match; `swingAt` gives the stroke for each ball, or null to let it go. */
  function play(rival: number, seed: number, swingAt: (r: () => number) => object | null) {
    const azar = random(seed);
    const hits: string[] = [];
    const match = new Partido({
      rival: RIVALES[rival],
      azar,
      avisar: (what: string, d: { quien: string }) => what === 'pega' && hits.push(d.quien),
    });
    let ball: number | null = null;
    let next = null as { fuerza: number; dif: number } | null;
    for (let i = 0; i < 60 * 60 * 30 && match.fase !== 'fin'; i++) {
      match.avanzar(1 / 60);
      if (match.fase === 'saque' && match.saca === 'yo' && match.t > match.sacaEn) {
        match.golpear({ fuerza: 0.4, lado: 1 });
      }
      if (match.ideal !== ball) {
        ball = match.ideal;
        next = ball === null ? null : (swingAt(azar) as typeof next);
      }
      if (next && ball !== null && match.t >= ball + next.dif + 0.07) {
        // The news from the phone arrives 70 ms late.
        match.golpear({ ...next, lado: Math.sign(match.xIdeal), edad: match.t - ball - next.dif });
        next = null;
      }
    }
    expect(match.fase).toBe('fin');
    return { match, hits };
  }

  it('is won by timing, and lost by standing still', () => {
    const good = (r: () => number) => ({ fuerza: 0.3 + r() * 0.5, dif: (r() - 0.5) * 0.16 });
    for (const rival of [0, 1]) {
      let won = 0;
      for (let s = 1; s <= 20; s++) {
        const { puntos } = play(rival, s * 7919, good).match;
        won += Number(puntos.yo > puntos.rival);
      }
      expect(won).toBeGreaterThan(10);
    }
    const { puntos } = play(0, 5, () => null).match;
    expect(puntos.rival).toBe(11);
  });

  it('takes longer rallies and beats clumsier players as the rival gets better', () => {
    const clumsy = (r: () => number) => ({ fuerza: 0.4, dif: (r() - 0.5) * 0.44 });
    const points = [0, 1, 2].map((rival) => {
      let mine = 0;
      for (let s = 1; s <= 20; s++) mine += play(rival, s * 104729, clumsy).match.puntos.yo;
      return mine;
    });
    expect(points[0]).toBeGreaterThan(points[1]!);
    expect(points[1]).toBeGreaterThan(points[2]!);
  });

  it('hits only when the ball is there, and forgives the backswing', () => {
    const match = new Partido({ rival: RIVALES[1], azar: random(3), primero: 'rival' });
    while (match.ideal === null) match.avanzar(1 / 120);
    expect(match.golpear({ fuerza: 0.9, lado: 1 })).toBe(false); // far too early
    while (match.t < match.ideal) match.avanzar(1 / 120);
    match.xIdeal = 0.4;
    expect(match.golpear({ fuerza: 0.2, lado: -1 })).toBe(false); // taking the paddle back
    expect(match.golpear({ fuerza: 0.6, lado: 1 })).toBe(true);
    match.avanzar(1 / 120);
    expect(match.pego).toBe('yo');
  });

  it('ends at eleven with two ahead, and shares the serves', () => {
    expect([termino(11, 9), termino(11, 10), termino(13, 11)]).toEqual([true, false, true]);
    const serves = [0, 1, 2, 3, 4].map((n) => quienSaca('yo', n, 0));
    expect(serves).toEqual(['yo', 'yo', 'rival', 'rival', 'yo']);
    expect([quienSaca('yo', 10, 10), quienSaca('yo', 11, 10)]).toEqual(['yo', 'rival']);
  });

  it('is even between two friends, and the far computer sees the same match', () => {
    const wins = { yo: 0, rival: 0 };
    for (let s = 1; s <= 20; s++) {
      const azar = random(s * 6151);
      const seen: string[] = [];
      const real: string[] = [];
      const match = new Partido({
        rival: AMIGO,
        azar,
        avisar: (what: string, d: { quien: string }) => what === 'punto' && real.push(d.quien),
      });
      match.partida = 1;
      const copy = new Espejo(
        (what: string, d: { quien: string }) => what === 'punto' && seen.push(d.quien),
      );
      // 60 ms each way, and one message in five gets lost.
      const toCopy: [number, number[]][] = [];
      const toMatch: [number, object][] = [];
      let hit: number | null = null;
      let far: number | null = null;
      let dif = 0;
      for (let i = 0; i < 60 * 60 * 30 && copy.fase !== 'fin'; i++) {
        const now = i / 60;
        match.avanzar(1 / 60);
        copy.avanzar(1 / 60);
        if (match.fase === 'saque' && match.saca === 'yo' && match.t > match.sacaEn)
          match.golpear({ fuerza: 0.4, lado: 1 });
        if (match.toca === 'yo' && match.ideal !== hit) {
          hit = match.ideal;
          dif = (azar() - 0.5) * 0.4;
        }
        if (match.toca === 'yo' && match.t >= match.ideal + dif)
          match.golpear({ fuerza: 0.5, lado: Math.sign(match.xIdeal), edad: 0 });
        // The friend looks only at the copy, and answers from it.
        if (copy.fase === 'saque' && copy.saca === 'rival' && i % 30 === 0)
          toMatch.push([now + 0.06, { fuerza: 0.4, lado: 1, dif: 0 }]);
        if (copy.toca === 'rival' && copy.ideal !== far && copy.t >= copy.ideal + dif) {
          far = copy.ideal;
          toMatch.push([
            now + 0.06,
            { fuerza: 0.5, lado: -Math.sign(copy.xIdeal), dif: copy.medir(0) },
          ]);
          dif = (azar() - 0.5) * 0.4;
        }
        if (i % 7 === 0) {
          if (azar() > 0.2) toCopy.push([now + 0.06, contarMarcha(match, false)]);
          if (match.fase === 'vuelo' && azar() > 0.2) toCopy.push([now + 0.06, contarTiro(match)]);
        }
        while (toCopy[0] && toCopy[0][0] <= now) copy.llega(toCopy.shift()![1]);
        while (toMatch[0] && toMatch[0][0] <= now) match.golpear(toMatch.shift()![1], 'rival');
      }
      expect(copy.puntos).toEqual(match.puntos);
      expect(seen).toEqual(real);
      wins[match.puntos.yo > match.puntos.rival ? 'yo' : 'rival']++;
    }
    expect(Math.min(wins.yo, wins.rival)).toBeGreaterThan(3);
    expect(otro('yo')).toBe('rival');
  }, 30_000); // twenty whole matches, frame by frame: slow on a busy CI machine

  it('fits every message in what the server relays: ten numbers at most', () => {
    const match = new Partido({ rival: AMIGO, azar: random(9) });
    match.partida = 1;
    match.avanzar(1.6);
    match.golpear({ fuerza: 1, efecto: 1, lado: 1 });
    match.avanzar(9);
    for (const message of [contarTiro(match), contarMarcha(match, true)]) {
      expect(message.length).toBeLessThan(10); // and the sequence number
      for (const n of message) expect(Math.abs(n)).toBeLessThan(1e6);
    }
  });
});
