import { describe, expect, it } from 'vitest';
// The fencing game (apps/web/public/esgrima) ships as plain modules, without types.
import {
  ARRIBA,
  COSTADO,
  Espada,
  PUNTA,
  Rumbo,
  cuaternion,
  hoja,
  // @ts-expect-error plain module
} from '../public/esgrima/espada.js';
import {
  ACOSTADA,
  AMIGO,
  Duelo,
  META,
  PARADA,
  RIVALES,
  tapa,
  // @ts-expect-error plain module
} from '../public/esgrima/duelo.js';
// @ts-expect-error plain module
import { Espejo, anotar, contarDuelo } from '../public/esgrima/espejo.js';

type Vec = { x: number; y: number; z: number };
type Quat = Vec & { w: number };
type Attack = { t: number; pico: number; clase: number };

const mul = (a: Quat, b: Quat): Quat => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});
const turn = (axis: Vec, a: number): Quat => {
  const s = Math.sin(a / 2);
  return { x: axis.x * s, y: axis.y * s, z: axis.z * s, w: Math.cos(a / 2) };
};
const into = (q: Quat, v: Vec): Vec => {
  const r = mul(mul({ x: -q.x, y: -q.y, z: -q.z, w: q.w }, { ...v, w: 0 }), q);
  return { x: r.x, y: r.y, z: r.z };
};
const X = { x: 1, y: 0, z: 0 };
const Y = { x: 0, y: 1, z: 0 };
const Z = { x: 0, y: 0, z: 1 };

/** A phone turning about axes of the room (x right, y ahead, z up), at 60 Hz with noise. */
function move(start: Quat, steps: { axis: Vec; angle: number; ms: number; push?: number[] }[]) {
  const out: Attack[] = [];
  const sword = new Espada((g: Attack) => out.push(g));
  let q = start;
  let t = 0;
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.5;
  const dt = 1 / 60;
  const all = [
    { axis: X, angle: 0, ms: 500 },
    ...steps,
    { axis: X, angle: 0, ms: 500 },
  ] as typeof steps;
  for (const s of all) {
    const n = Math.max(1, Math.round(s.ms / 1000 / dt));
    let gone = 0;
    for (let i = 1; i <= n; i++) {
      const at = (s.angle * (1 - Math.cos((Math.PI * i) / n))) / 2;
      const speed = (at - gone) / dt;
      q = mul(turn(s.axis, at - gone), q);
      gone = at;
      t += dt * 1000;
      const w = into(q, { x: s.axis.x * speed, y: s.axis.y * speed, z: s.axis.z * speed });
      const giro = { x: w.x + noise(), y: w.y + noise(), z: w.z + noise() };
      const a = s.push ? s.push[Math.floor(((i - 1) * s.push.length) / n)]! : 0;
      sword.muestra(t, giro, { x: 0, y: a + noise(), z: 0 }, q);
    }
  }
  return out;
}
const kinds = (a: Attack[]) => a.map((g) => g.clase);
const FLAT: Quat = { x: 0, y: 0, z: 0, w: 1 }; // blade ahead, screen up
const UP = turn(X, Math.PI / 2); // blade up, screen to the player
const GUARD = turn(X, Math.PI / 4);

describe('the phone as a sword', () => {
  it('knows where the blade points, and learns where the screen is', () => {
    expect(hoja(cuaternion(0, 0, 0)).y).toBeCloseTo(1);
    expect(hoja(cuaternion(0, 90, 0)).z).toBeCloseTo(1);
    // Lying on its side: the tip keeps pointing ahead, however it rolls.
    expect(hoja(cuaternion(0, 0, 60)).y).toBeCloseTo(1);
    for (const alpha of [0, 77, 190, 300]) {
      for (const beta of [20, 50, 89]) {
        const heading = new Rumbo();
        const q = cuaternion(alpha, beta, 5);
        heading.centrar(q);
        const ahead = hoja(heading.aplicar(q));
        expect(Math.abs(ahead.x)).toBeLessThan(0.12);
        expect(ahead.y).toBeGreaterThan(0);
        // A quarter turn to the left from there.
        expect(hoja(heading.aplicar(cuaternion(alpha + 90, beta, 5))).x).toBeLessThan(0);
      }
    }
  });

  it('reads a cut from above, also after raising the sword', () => {
    expect(kinds(move(UP, [{ axis: X, angle: -1.7, ms: 260 }]))).toEqual([ARRIBA]);
    const raised = [
      { axis: X, angle: 1.2, ms: 260 },
      { axis: X, angle: -1.9, ms: 240 },
    ];
    expect(kinds(move(GUARD, raised))).toEqual([ARRIBA]);
  });

  it('reads one cut from each side, not two when the arm goes back first', () => {
    for (const side of [1, -1]) {
      expect(kinds(move(FLAT, [{ axis: Z, angle: 1.8 * side, ms: 260 }]))).toEqual([COSTADO]);
      const wound = [
        { axis: Z, angle: -1 * side, ms: 200 },
        { axis: Z, angle: 2.2 * side, ms: 230 },
      ];
      expect(kinds(move(GUARD, wound))).toEqual([COSTADO]);
    }
  });

  it('reads a thrust, and not the arm coming back', () => {
    const thrust = { axis: X, angle: 0, ms: 300, push: [14, 14, -14, -14] };
    const back = { axis: X, angle: 0, ms: 300, push: [-10, -10, 10, 10] };
    expect(kinds(move(FLAT, [thrust, back]))).toEqual([PUNTA]);
    expect(kinds(move(FLAT, [back]))).toEqual([]);
  });

  it('does not take covering for attacking', () => {
    // Laying the blade down to either side, quickly, and standing it up again.
    for (const side of [1, -1]) {
      const cover = [
        { axis: Y, angle: (side * Math.PI) / 2, ms: 220 },
        { axis: Y, angle: (-side * Math.PI) / 2, ms: 220 },
      ];
      expect(kinds(move(UP, cover))).toEqual([]);
    }
    // Turning as it goes down, as an arm does.
    const slanted = { x: 0, y: 0.8, z: 0.6 };
    for (const side of [1, -1]) {
      expect(kinds(move(UP, [{ axis: slanted, angle: side * 1.7, ms: 280 }]))).toEqual([]);
    }
    expect(kinds(move(GUARD, [{ axis: X, angle: 0.7, ms: 400 }]))).toEqual([]);
  });
});

type Notice = [string, { quien?: string; tipo?: number } | undefined];
function duel(rival: unknown, azar = () => 0.5) {
  const seen: Notice[] = [];
  const d = new Duelo({ rival, azar, avisar: (q: string, x: Notice[1]) => seen.push([q, x]) });
  const run = (until: () => boolean, each = () => {}) => {
    for (let i = 0; i < 6000 && !until(); i++) {
      each();
      d.avanzar(1 / 60);
    }
    expect(until()).toBe(true);
  };
  return { d, seen, run };
}

describe('a duel', () => {
  it('stops crossed swords and lets parallel ones through', () => {
    expect(tapa(ARRIBA)).toBe(ACOSTADA);
    expect(tapa(COSTADO)).toBe(PARADA);
    expect(tapa(PUNTA)).toBe(PARADA);
  });

  it('ends when somebody touches five times', () => {
    const { d, seen, run } = duel(RIVALES[0]);
    // Somebody who never covers.
    run(
      () => d.fase === 'fin',
      () => d.poner('yo', d.rival.golpe && tapa(d.rival.golpe.tipo) === PARADA ? 0 : 1),
    );
    expect(d.puntos).toEqual({ yo: 0, rival: META });
    expect(seen.at(-1)).toEqual(['fin', { quien: 'rival' }]);
  });

  it('is won by covering and answering, against all three', () => {
    for (const r of RIVALES) {
      let seed = 3;
      const { d, run } = duel(r, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
      run(
        () => d.fase === 'fin',
        () => {
          const g = d.rival.golpe;
          // A person takes a third of a second to see it and move.
          if (g && d.t - g.desde > 0.35) d.poner('yo', tapa(g.tipo) === PARADA ? 1 : 0);
          else if (d.descubierto('rival')) d.golpear('yo', { tipo: COSTADO });
        },
      );
      expect(d.puntos.yo).toBe(META);
      expect(d.tapadas).toBeGreaterThan(2);
    }
  });

  it('does not reward hitting without looking', () => {
    let seed = 11;
    const azar = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let won = 0;
    for (let k = 0; k < 20; k++) {
      const { d, run } = duel(RIVALES[2], azar);
      let last = 0;
      run(
        () => d.fase === 'fin',
        () => {
          d.poner('yo', 1);
          if (d.t - last < 0.5) return;
          last = d.t;
          d.golpear('yo', { tipo: azar() < 0.5 ? ARRIBA : COSTADO });
        },
      );
      if (d.puntos.yo === META) won++;
    }
    expect(won).toBeLessThan(10);
  });

  it('between friends, a stopped attack leaves its owner uncovered', () => {
    const { d, seen, run } = duel(AMIGO);
    run(() => d.fase === 'duelo');
    d.poner('rival', 1);
    d.golpear('yo', { tipo: COSTADO });
    run(
      () => !d.yo.golpe,
      () => d.poner('rival', 1),
    );
    expect(seen.at(-1)).toEqual(['choque', { quien: 'yo', tipo: COSTADO }]);
    expect(d.descubierto('yo')).toBe(true);
    expect(d.golpear('yo', { tipo: ARRIBA })).toBe(false);
    d.poner('yo', 1);
    d.golpear('rival', { tipo: COSTADO });
    run(
      () => d.fase === 'toque',
      () => d.poner('yo', 1),
    );
    expect(d.puntos).toEqual({ yo: 0, rival: 1 });
  });

  it('reaches the friend far away, even when a message is lost', () => {
    const { d, run } = duel(AMIGO);
    const news = { n: 0, ultimo: 0, previo: 0 };
    const seen: string[] = [];
    d.avisar = (q: string, x: object) => {
      if (['golpe', 'choque', 'toque', 'fin'].includes(q)) {
        Object.assign(news, { n: news.n + 1, ultimo: anotar(q, x), previo: news.ultimo });
      }
    };
    const copy = new Espejo((q: string) => seen.push(q));
    const send = () => {
      const m = contarDuelo(d, false, 1, news, { x: 0, y: 1, z: 0 });
      // What the server lets through, counting the number each message carries.
      expect(m.length).toBeLessThan(10);
      expect(m.every((v: number) => Number.isFinite(v) && Math.abs(v) <= 1e6)).toBe(true);
      copy.llega(m);
    };
    send();
    run(() => d.fase === 'duelo');
    send();
    d.golpear('rival', { tipo: ARRIBA });
    run(
      () => d.fase === 'toque',
      () => d.poner('yo', 1),
    );
    send(); // the attack and the touch arrive together
    expect(seen).toEqual(['partida', 'guardia', 'dale', 'golpe', 'toque']);
    expect(copy.puntos).toEqual({ yo: 0, rival: 1 });
  });
});
