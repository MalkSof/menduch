import { describe, expect, it } from 'vitest';
// The golf game (apps/web/public/golf) ships as plain modules, without types.
// @ts-expect-error plain module
import * as swing from '../public/golf/swing.js';
// @ts-expect-error plain module
import { Cuerpo } from '../public/golf/cuerpo.js';
// @ts-expect-error plain module
import * as fisica from '../public/golf/fisica.js';
// @ts-expect-error plain module
import { CANCHA, suelo } from '../public/golf/hoyos.js';
// @ts-expect-error plain module
import { Cuaderno } from '../public/golf/distancia.js';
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

/**
 * Somebody in front of the camera: hands together and down, taken `back` radians to one side and
 * swung to the other. The points tremble as the detector's do, and there are `fps` pictures a second.
 */
function swingBody(o: {
  back: number;
  down?: number;
  side?: 1 | -1;
  short?: boolean;
  fps?: number;
  apart?: boolean;
  over?: boolean;
}) {
  const hits: number[] = [];
  const c = new Cuerpo((g: { fuerza: number }) => hits.push(g.fuerza));
  c.corto = o.short ?? false;
  const phases = new Set<number>();
  const ms = 1000 / (o.fps ?? 30);
  const down = o.down ?? 0.35;
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.012;
  let t = 0;
  const show = (a: number) => {
    const at = (x: number, y: number) => ({ x: x + noise(), y: y + noise(), z: 0, v: 0.9 });
    const hx = 0.65 + Math.sin(a) * 0.3;
    const hy = 0.35 + Math.cos(a) * 0.3;
    const gap = o.apart ? 0.18 : 0.02;
    c.muestra({
      t: (t += ms),
      p: {
        nariz: at(0.65, 0.22),
        hombroI: at(0.55, 0.35),
        hombroD: at(0.75, 0.35),
        manoI: at(hx - gap, hy),
        manoD: at(hx + gap, hy),
        caderaI: at(0.59, 0.65),
        caderaD: at(0.71, 0.65),
      },
    });
    phases.add(c.fase);
  };
  const side = o.side ?? 1;
  const run = (s: number, f: (k: number) => number) => {
    for (let k = 0; k < 1; k += ms / 1000 / s) show(f(k) * side);
  };
  const ease = (k: number) => (1 - Math.cos(Math.PI * k)) / 2;
  run(0.7, () => 0);
  run(0.9, (k) => o.back * ease(k));
  run(0.5, () => o.back);
  if (o.over) run(0.9, (k) => o.back + (2 * Math.PI - o.back) * ease(k));
  else {
    run(down * 2, (k) => o.back * (1 - 2 * ease(k)));
    run(0.8, (k) => -o.back * (1 - ease(k)));
  }
  run(0.7, () => 0);
  return { hits, phases, c };
}

describe('swings in front of the camera', () => {
  it('reads how far back the hands went, once, on both sides and with few pictures', () => {
    for (const side of [1, -1] as const) {
      for (const fps of [12, 20, 30, 60]) {
        for (const back of [0.7, 1.2, 1.7]) {
          const { hits } = swingBody({ back, side, fps });
          expect(hits, `${back} ${side} ${fps}`).toHaveLength(1);
          expect(Math.abs(hits[0]! - back / 2.1)).toBeLessThan(0.06);
        }
      }
    }
  });
  it('takes a gentle putt, but only with the putter', () => {
    const { hits } = swingBody({ back: 0.3, down: 0.5, short: true });
    expect(hits).toHaveLength(1);
    expect(Math.abs(hits[0]! - 0.2)).toBeLessThan(0.06);
    expect(swingBody({ back: 0.3, down: 0.5 }).hits).toEqual([]);
  });
  it('lets them change their mind, and does not take other movements for a swing', () => {
    expect(swingBody({ back: 1.2, down: 2.5 }).hits).toEqual([]);
    expect(swingBody({ back: 1.5, apart: true }).hits).toEqual([]);
    expect(swingBody({ back: 1.5, over: true }).hits).toEqual([]);
  });
  it('is ready again after each swing', () => {
    expect(swingBody({ back: 1.5 }).c.fase).toBe(swing.LISTO);
  });
  it('knows a raised hand, and somebody who left', () => {
    const { c } = swingBody({ back: 1.5 });
    const t = c.t as number;
    const p = (x: number, y: number) => ({ x, y, z: 0, v: 1 });
    const body = {
      nariz: p(0.65, 0.22),
      hombroI: p(0.55, 0.35),
      hombroD: p(0.75, 0.35),
      manoI: p(0.5, 0.1),
      manoD: p(0.75, 0.65),
      caderaI: p(0.59, 0.65),
      caderaD: p(0.71, 0.65),
    };
    for (let i = 1; i <= 30; i++) c.muestra({ t: t + i * 33, p: body });
    expect(c.arribaHace(t + 990)).toBeGreaterThan(900);
    expect(c.falta).toBeNull();
    c.muestra({ t: t + 2500, p: null });
    expect(c.falta).toBe('nadie');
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
  it('names the scores in plain words', () => {
    expect(nombrePuntaje(1, 3)).toBe('¡De un solo golpe!');
    expect(nombrePuntaje(3, 4)).toBe('¡Buenísimo!');
    expect(nombrePuntaje(4, 4)).toBe('¡Muy bien!');
    expect(nombrePuntaje(9, 4)).toBe('¡Adentro!');
  });
});

describe('a friend somewhere else', () => {
  it('keeps the same round on both sides, with lost messages and a page reloaded half way', () => {
    let seed = 11;
    const azar = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const side = () => ({
      p: new Partido({ jugadores: 2, alterna: true, azar }),
      c: new Cuaderno(),
      done: 0,
    });
    const both = [side(), side()];
    for (const s of both) s.c.empezar(1);
    const turns: number[] = [];
    let reloaded = false;
    for (let i = 0; i < 200_000 && both.some((s) => s.p.fase !== 'fin'); i++) {
      both.forEach((s, me) => {
        for (const m of s.c.mensajes()) if (azar() > 0.4) both[1 - me]!.c.llega(m);
      });
      both.forEach((s, me) => {
        const { p, c } = s;
        if (p.fase === 'pega' && s.done < c.tiros.length) p.repetir(c.tiros[s.done++]);
        else if (p.fase === 'pega' && p.turno === me && !c.falta && c.suyo) {
          c.tiros.push(p.golpear({ fuerza: p.ideal * (0.8 + azar() * 0.4), desvio: azar() - 0.5 }));
          s.done++;
          turns.push(me);
        }
        p.avanzar(1);
      });
      if (!reloaded && turns.length === 6 && both.every((s) => s.done === 6)) {
        reloaded = true;
        both[1] = side();
        both[1].c.empezar(1);
      }
    }
    expect(reloaded).toBe(true);
    expect(turns.slice(0, 2)).toEqual([0, 1]);
    expect(both[0]!.p.fase).toBe('fin');
    expect(both[1]!.p.fase).toBe('fin');
    expect(both[1]!.p.tarjeta).toEqual(both[0]!.p.tarjeta);
  });
});
