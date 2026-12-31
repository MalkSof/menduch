import { describe, expect, it } from 'vitest';
// The boxing game (apps/web/public/boxeo) ships as plain modules, without types.
// @ts-expect-error plain module
import { Duelo } from '../public/boxeo/duelo.js';

type News = [what: string, data?: { gano?: boolean; empate?: boolean; como?: string }];
interface Duel {
  fase: string;
  asalto: number;
  partida: number;
  tapado: boolean;
  esquiva: boolean;
  parado: boolean;
  reloj: number;
  vida: { yo: number; rival: number };
  cuenta: Record<string, number>;
  otro: { manos: { I: { x: number; y: number } } };
  manos: unknown;
  pedir(): void;
  contar(): number[];
  llega(d: number[]): void;
  avanzar(dt: number): void;
  golpear(g: { mano: string; fuerza: number }): void;
}
/** Two sides, with messages that take `delay` steps and get lost one time out of `loses`. */
function table({ delay = 3, loses = 0 } = {}) {
  const make = (anfitrion: boolean) => {
    const news: News[] = [];
    const d: Duel = new Duelo({ anfitrion, avisar: (...n: News) => news.push(n) });
    return { d, news, inbox: [] as [number, number[]][] };
  };
  const [a, b] = [make(true), make(false)];
  let i = 0;
  let sent = 0;
  const step = (n: number, play: (i: number) => void = () => {}) => {
    for (const end = i + n; i < end; i++) {
      play(i);
      for (const [me, other] of [
        [a, b],
        [b, a],
      ] as const) {
        me.d.avanzar(1 / 60);
        const m = me.d.contar();
        expect(m.length).toBeLessThanOrEqual(9);
        expect(m.every(Number.isSafeInteger)).toBe(true);
        if (i % 3 === 0 && !(loses && ++sent % loses === 0)) other.inbox.push([i + delay, m]);
        while (me.inbox[0] && me.inbox[0][0] <= i) me.d.llega(me.inbox.shift()![1]);
      }
    }
  };
  return { a, b, step };
}
const heard = (n: News[], what: string) => n.filter((x) => x[0] === what);

describe('boxing against a friend', () => {
  it('starts when both are ready, and both see the same rounds and the same end', () => {
    const { a, b, step } = table();
    a.d.pedir();
    step(60);
    expect([a.d.partida, b.d.partida]).toEqual([0, 0]);
    b.d.pedir();
    step(60 * 200);
    for (const s of [a, b]) {
      expect(heard(s.news, 'campana')).toHaveLength(3);
      expect(heard(s.news, 'fin')).toEqual([
        ['fin', { gano: false, empate: true, como: 'puntos' }],
      ]);
    }
    a.d.pedir();
    b.d.pedir();
    step(30);
    expect([a.d.partida, b.d.partida, b.d.vida.yo]).toEqual([2, 2, 100]);
  });

  it('counts every punch once, though messages get lost', () => {
    const { a, b, step } = table({ delay: 6, loses: 3 });
    a.d.pedir();
    b.d.pedir();
    b.d.tapado = true;
    step(200);
    step(600, (i) => i % 20 === 0 && a.d.golpear({ mano: i % 40 ? 'I' : 'D', fuerza: 0.5 }));
    step(60);
    expect(a.d.cuenta.tirados).toBe(30);
    expect(b.d.cuenta.tapados).toBe(30);
    expect(heard(a.news, 'bloqueado')).toHaveLength(30);
    expect(b.d.vida.yo).toBeGreaterThan(80);
    expect(a.d.vida.rival).toBeCloseTo(b.d.vida.yo, 0);
  });

  it('hurts whoever is not covered, and punching uncovers', () => {
    const { a, b, step } = table();
    a.d.pedir();
    b.d.pedir();
    a.d.tapado = b.d.tapado = true;
    step(200);
    // Both trade punches at the same time: the guard is down while the hand is out.
    step(60 * 5, (i) => {
      if (i % 50 === 0) for (const s of [a, b]) s.d.golpear({ mano: 'I', fuerza: 0.5 });
    });
    expect(a.d.cuenta.recibidos).toBeGreaterThan(3);
    expect(b.d.cuenta.recibidos).toBeGreaterThan(3);
    const before = b.d.vida.yo;
    b.d.esquiva = true;
    step(60 * 2, (i) => i % 50 === 0 && a.d.golpear({ mano: 'D', fuerza: 1 }));
    expect(b.d.vida.yo).toBe(before);
    expect(heard(a.news, 'esquivo').length).toBeGreaterThan(0);
  });

  it.each([true, false])('a knockout ends it for both (the one that invited wins: %s)', (host) => {
    const { a, b, step } = table();
    a.d.pedir();
    b.d.pedir();
    const [wins, loses] = host ? [a, b] : [b, a];
    step(60 * 100, (i) => i % 25 === 0 && wins.d.golpear({ mano: 'D', fuerza: 1 }));
    expect(heard(wins.news, 'fin')[0]![1]).toEqual({ gano: true, empate: false, como: 'ko' });
    expect(heard(loses.news, 'fin')[0]![1]).toEqual({ gano: false, empate: false, como: 'ko' });
  });

  it('stops for both when one stops, and tells when the other left the match', () => {
    const { a, b, step } = table();
    a.d.pedir();
    b.d.pedir();
    step(300);
    b.d.parado = true;
    step(30);
    const at = a.d.reloj;
    step(120);
    expect(a.d.reloj).toBe(at);
    // The visitor's page was loaded again: it knows nothing of this match.
    b.d = new Duelo({ anfitrion: false });
    step(90);
    expect(heard(a.news, 'corte')).toHaveLength(1);
    a.d.pedir();
    b.d.pedir();
    step(60);
    expect([a.d.partida, b.d.partida]).toEqual([1, 1]);
  });

  it('shows the hands of the other', () => {
    const { a, b, step } = table();
    a.d.pedir();
    b.d.pedir();
    a.d.manos = { I: { x: -0.42, y: -1.1 }, D: { x: 0.8, y: 2 } };
    step(30);
    expect(b.d.otro.manos.I.x).toBeCloseTo(-0.42, 1);
    expect(b.d.otro.manos.I.y).toBeCloseTo(-1.1, 1);
  });
});
