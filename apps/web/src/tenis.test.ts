import { describe, expect, it } from 'vitest';
// The tennis game (apps/web/public/tenis) ships as plain modules, without types.
// @ts-expect-error plain module
import { CANCHA, FONDO, posicion, tiro, tiroALaRed } from '../public/tenis/fisica.js';
// @ts-expect-error plain module
import { AMIGO, META, Partido, RIVALES, Vuelta, quienSaca } from '../public/tenis/partido.js';
import {
  Espejo,
  Oido,
  contarGolpe,
  contarLugar,
  contarMarcha,
  contarTiro,
  // @ts-expect-error plain module
} from '../public/tenis/espejo.js';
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
    p.avanzar(1 / 60, { yo: x });
    if (p.fase === 'saque' && p.saca === 'yo' && p.t > p.sacaEn) p.golpear({ fuerza: 0.5 });
    if (p.toca === 'yo' && !p.pega && p.t >= p.ideal + aim) {
      p.golpear({ fuerza: 0.3 + azar() * 0.5, lado: p.lugar.x > x ? -1 : 1 });
    }
  }
  return { p, log };
}

describe('the match', () => {
  it('counts one by one up to seven, with two serves each', () => {
    const { p, log } = play(1, 7, 0.2);
    expect(p.fase).toBe('fin');
    expect(Math.max(p.puntos.yo, p.puntos.rival)).toBe(META);
    expect(log.filter((l) => l.que === 'punto')).toHaveLength(p.puntos.yo + p.puntos.rival);
    expect([0, 1, 2, 3, 4].map((n) => quienSaca('yo', n))).toEqual([
      'yo',
      'yo',
      'rival',
      'rival',
      'yo',
    ]);
  });

  it('gets harder from one rival to the next, and the first one can be beaten by a beginner', () => {
    const wins = [0, 1, 2].map((r) => {
      let n = 0;
      for (let s = 1; s <= 40; s++) if (play(r, s * 97, 0.3).p.puntos.yo === META) n++;
      return n;
    });
    expect(wins[0]).toBeGreaterThan(24);
    expect(wins[0]).toBeGreaterThan(wins[1]!);
    expect(wins[1]).toBeGreaterThan(wins[2]!);
    // With good timing even the last one falls now and then.
    let n = 0;
    for (let s = 1; s <= 40; s++) if (play(2, s * 97, 0.08).p.puntos.yo === META) n++;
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
      expect(serves).toBeGreaterThan(30);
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
    for (let i = 0; i < 600 && reasons.length === 0; i++)
      p.avanzar(1 / 60, { yo: p.lugar?.x ?? 0 });
    expect(reasons).toEqual(['pasó']);
  });
});

/**
 * Two people, `late` seconds apart by the network, or in front of the same screen. The second one
 * plays on a copy, from the other end. Returns the match, the copy and what each was told.
 */
function duel(o: { seed: number; late?: number; off?: number; lose?: number; same?: boolean }) {
  const { seed, late = 0, off = 0.1, lose = 0, same = false } = o;
  const azar = seeded(seed);
  const host: string[] = [];
  const guest: string[] = [];
  const say =
    (to: string[]) => (que: string, d: { quien?: string; gano?: string; motivo?: string }) => {
      if (que === 'punto') to.push(`${d.quien} ${d.motivo}`);
      if (que === 'fin') to.push(`fin ${d.gano}`);
    };
  const p = new Partido({ rival: AMIGO, azar, lejos: !same });
  p.avisar = say(host);
  p.partida = 1;
  const copy = new Espejo(say(guest));
  const ear = new Oido({
    golpe: (g: { x: number }) => {
      p.avanzar(0, { rival: g.x });
      p.golpear(g, 'rival');
    },
  });
  const post: { i: number; at: number; d: number[]; to: 'host' | 'guest' }[] = [];
  const players = ['yo', 'rival'].map((who) => ({ who, x: 0, aim: 0, ball: null as unknown }));
  let last = { n: 0, fuerza: 0, efecto: 0, lado: 0, dif: 0, x: 0 };
  let longest = 0;
  let posted = 0;
  for (let i = 0; i < 60 * 60 * 10 && host.at(-1)?.startsWith('fin') !== true; i++) {
    const now = i / 60;
    for (const pl of players) {
      // Each sees the match on their own screen and from their own end.
      const seen = pl.who === 'yo' ? p : new Vuelta(same ? p : copy);
      if (seen.tray !== pl.ball) {
        pl.ball = seen.tray;
        pl.aim = (azar() * 2 - 1) * off;
      }
      const mine = seen.toca === 'yo';
      pl.x += Math.max(-0.08, Math.min(0.08, (mine ? seen.lugar.x : 0) - pl.x));
      const serve = seen.fase === 'saque' && seen.saca === 'yo' && azar() < 0.02;
      const hit = mine && !seen.pega && seen.t >= seen.ideal + pl.aim;
      if (!serve && !hit) continue;
      const g = {
        fuerza: 0.3 + azar() * 0.5,
        efecto: 0,
        lado: mine && seen.lugar.x < pl.x - 0.2 ? 1 : -1,
      };
      if (pl.who === 'yo' || same) p.golpear(g, pl.who);
      else if (now * 60 - last.n > 20) {
        last = { ...g, n: Math.round(now * 60), dif: copy.medir(0), x: -pl.x };
        if (hit) copy.pega = true;
      }
    }
    if (!same && i % 3 === 0) {
      const send = (to: 'host' | 'guest', d: number[]) => {
        // What the server takes: up to ten numbers, one of them the count of the link.
        if (
          d.length >= 9 ||
          !d.every((v) => Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER)
        )
          throw new Error('too much for the server');
        if (azar() >= lose)
          post.push({ i: posted++, at: now + late * (0.7 + azar() * 0.6), d, to });
      };
      send('guest', contarMarcha(p, false));
      if (p.tray) send('guest', contarTiro(p));
      send('host', contarLugar({ x: -players[1]!.x, mano: 1, listo: true }));
      send('host', contarGolpe(last, 0));
    }
    // In order: the link throws away whatever arrives after something newer.
    for (const m of post.filter((one) => one.at <= now)) {
      if (!post.includes(m)) continue;
      post.splice(0, post.length, ...post.filter((other) => other.to !== m.to || other.i > m.i));
      (m.to === 'host' ? ear : copy).llega(m.d);
    }
    longest = Math.max(longest, p.mejorPeloteo);
    p.avanzar(1 / 60, { yo: players[0]!.x, rival: same ? -players[1]!.x : ear.lugar.x });
    copy.avanzar(1 / 60, { yo: players[0]!.x, rival: -players[1]!.x });
  }
  copy.llega(contarMarcha(p, false));
  return { p, copy, host, guest, longest, seconds: p.t };
}

describe('a match against a friend', () => {
  it('is the same match on both screens, even with a slow connection that loses messages', () => {
    for (const [late, lose] of [
      [0.02, 0],
      [0.09, 0.2],
    ] as const) {
      const { p, copy, host, guest, longest } = duel({ seed: 5, late, lose, off: 0.2 });
      expect(host.at(-1)).toMatch(/^fin/);
      expect(guest).toEqual(host);
      expect(copy.puntos).toEqual(p.puntos);
      expect(longest).toBeGreaterThan(4);
    }
  });

  it('gives both the same chances, near or far', () => {
    for (const same of [true, false]) {
      const wins = { yo: 0, rival: 0 };
      let seconds = 0;
      for (let s = 1; s <= 30; s++) {
        const d = duel({ seed: s * 91, late: 0.05, off: 0.33, same });
        wins[d.p.puntos.yo > d.p.puntos.rival ? 'yo' : 'rival']++;
        seconds += d.seconds / 30;
      }
      expect(Math.min(wins.yo, wins.rival)).toBeGreaterThan(7);
      expect(seconds).toBeLessThan(300);
    }
  });

  it('looks the same from the other end', () => {
    const p = new Partido({ rival: AMIGO, azar: () => 0.5, primero: 'rival' });
    const v = new Vuelta(p);
    p.avanzar(1, { yo: 1, rival: -2 });
    expect(v.saca).toBe('yo');
    expect(v.x).toEqual({ yo: 2, rival: -1 });
    p.avanzar(1);
    expect(p.golpear({ fuerza: 0.5 }, 'yo')).toBe(false);
    expect(p.golpear({ fuerza: 0.5 }, 'rival')).toBe(true);
    expect(p.toca).toBe('yo');
    expect(v.toca).toBe('rival');
    expect(v.pelota.z).toBeCloseTo(-p.pelota.z);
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
