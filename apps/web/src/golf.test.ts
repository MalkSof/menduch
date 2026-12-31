import { describe, expect, it } from 'vitest';
// The golf game (apps/web/public/golf) ships as plain modules, without types.
// @ts-expect-error plain module
import * as swing from '../public/golf/swing.js';
// @ts-expect-error plain module
import * as fisica from '../public/golf/fisica.js';
// @ts-expect-error plain module
import { CANCHA, suelo } from '../public/golf/hoyos.js';
// @ts-expect-error plain module
import { DE_MAS, Partido, nombrePuntaje } from '../public/golf/partido.js';

type Hit = { atras: number; giro: number; rapidez: number };
const POINTING_DOWN = { x: 0, y: -0.7, z: 0.7 };

/**
 * A phone held still, taken `back` radians, swung through and stopped, sampled at 60 Hz. `side` picks
 * the way it goes round (a right- or left-handed player) and `twist` turns the wrists on the way down.
 */
function play(o: {
  back: number;
  down?: number;
  side?: 1 | -1;
  twist?: number;
  short?: boolean;
  up?: { x: number; y: number; z: number };
}): Hit[] {
  const hits: Hit[] = [];
  const d = new swing.DetectorDeSwing((g: Hit) => hits.push(g));
  d.corto = o.short ?? false;
  const down = o.down ?? 0.3;
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.1;
  let t = 0;
  const run = (seconds: number, x: (k: number) => number, y = 0) => {
    for (let s = 0; s < seconds; s += 1 / 60) {
      t += 1000 / 60;
      const w = { x: x(s / seconds) * (o.side ?? 1) + noise(), y: y + noise(), z: noise() };
      d.muestra(t, w, o.up ?? POINTING_DOWN);
    }
  };
  run(0.6, () => 0);
  run(0.9, (k) => ((o.back / 0.9) * Math.PI * Math.sin(Math.PI * k)) / 2);
  // Twice the way back, so the middle of it goes through the ball.
  run(
    down * 2,
    (k) => ((-o.back / down) * Math.PI * Math.sin(Math.PI * k)) / 2,
    (o.twist ?? 0) / down,
  );
  run(0.8, () => 0);
  return hits;
}

describe('swings from the gyroscope', () => {
  it('reads how far back it went, once, for both hands', () => {
    for (const side of [1, -1] as const) {
      for (const back of [0.6, 1.4, 2.1, 2.9]) {
        const hits = play({ back, side });
        expect(hits).toHaveLength(1);
        expect(Math.abs(hits[0]!.atras - back)).toBeLessThan(0.12);
        expect(swing.desvioDe(hits[0]!.giro)).toBe(0);
      }
    }
  });
  it('sends it right or left with the turn of the wrists, the same for both hands', () => {
    for (const side of [1, -1] as const) {
      expect(swing.desvioDe(play({ back: 1.4, side, twist: 0.8 })[0]!.giro)).toBeGreaterThan(0.1);
      expect(swing.desvioDe(play({ back: 1.4, side, twist: -0.8 })[0]!.giro)).toBeLessThan(-0.1);
    }
  });
  it('takes a gentle putt, but only with the putter', () => {
    expect(play({ back: 0.28, down: 0.4, short: true })).toHaveLength(1);
    expect(play({ back: 0.28, down: 0.4 })).toEqual([]);
  });
  it('lets them change their mind, and needs the phone to point at the floor', () => {
    expect(play({ back: 1.2, down: 3 })).toEqual([]);
    expect(play({ back: 1.4, up: { x: 0, y: 0.8, z: 0.6 } })).toEqual([]);
  });
});

describe('the course', () => {
  it('has a hole on every green and a dry tee', () => {
    for (const h of CANCHA) {
      expect(suelo(h, h.hoyo[0], h.hoyo[1])).toBe('green');
      expect(suelo(h, 0, 0)).toBe('corto');
      expect(suelo(h, 0, 90)).toBe('afuera');
    }
  });
  it('drops a putt that follows the mark, from any distance', () => {
    const h = CANCHA[0];
    for (const d of [0.5, 2, 6, 12]) {
      const desde = { x: h.hoyo[0], z: h.hoyo[1] + d };
      const o = { desde, rumbo: 0, palo: fisica.PUTTER, lejos: d };
      const ideal = fisica.fuerzaIdeal(h, o);
      expect(fisica.simular(h, { ...o, fuerza: ideal }).fin).toBe('hoyo');
      const weak = fisica.simular(h, { ...o, fuerza: ideal * 0.6 }).fin;
      expect(weak).toBe(d > 1 ? 'quieta' : 'hoyo');
    }
  });
  it('bends to the side of the mistake', () => {
    const o = { desde: { x: 0, z: 0 }, rumbo: 0, palo: fisica.PALOS[2], fuerza: 0.7 };
    expect(fisica.simular(CANCHA[0], { ...o, desvio: 0.5 }).donde.x).toBeGreaterThan(3);
    expect(fisica.simular(CANCHA[0], { ...o, desvio: -0.5 }).donde.x).toBeLessThan(-3);
  });
});

/** Plays whole rounds; `swingAt` gives the swing from the mark. */
function round(players: number, swingAt: (ideal: number) => { fuerza: number; desvio: number }) {
  let seed = 7;
  const azar = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const p = new Partido({ jugadores: players, azar });
  for (let i = 0; i < 60 * 60 * 60 && p.fase !== 'fin'; i++) {
    if (p.fase === 'pase') p.seguir();
    if (p.fase === 'pega') p.golpear(swingAt(p.ideal));
    p.avanzar(1 / 30);
  }
  return p;
}
describe('the round', () => {
  it('goes around par when the mark is followed, for every player', () => {
    const p = round(3, (ideal) => ({ fuerza: ideal, desvio: 0 }));
    expect(p.fase).toBe('fin');
    for (const card of p.tarjeta) expect(card).toHaveLength(CANCHA.length);
    for (const j of [0, 1, 2]) {
      expect(p.va(j)).toBeLessThanOrEqual(3);
      expect(p.va(j)).toBeGreaterThan(-12);
    }
  });
  it('always ends, however badly they play', () => {
    const p = round(1, () => ({ fuerza: 1, desvio: 1 }));
    expect(p.fase).toBe('fin');
    p.tarjeta[0].forEach((g: number, i: number) => {
      expect(g).toBeLessThanOrEqual(CANCHA[i].par + DE_MAS);
    });
  });
  it('charges a stroke for the water and plays again from the same place', () => {
    const p = new Partido({ azar: () => 0.5 });
    p.n = 1;
    p.preparar();
    p.seguir();
    p.golpear({ fuerza: p.ideal * 0.6, desvio: 0 });
    while (p.fase === 'vuela') p.avanzar(1 / 30);
    expect(p.tiro.fin).toBe('agua');
    expect(p.golpes).toBe(2);
    expect(p.pelota).toMatchObject({ x: 0, z: 0 });
  });
  it('names the scores', () => {
    expect(nombrePuntaje(1, 3)).toBe('¡Hoyo en uno!');
    expect(nombrePuntaje(3, 4)).toBe('¡Birdie!');
    expect(nombrePuntaje(9, 4)).toBe('5 sobre el par');
  });
});
