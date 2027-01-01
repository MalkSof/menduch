import { describe, expect, it } from 'vitest';
// The dance game (apps/web/public/baile) ships as plain modules, without types.
// @ts-expect-error plain module
import { Coreo, GRUPO, PASOS, esqueleto } from '../public/baile/pasos.js';
// @ts-expect-error plain module
import { NIVELES, Puntaje, PuntajeToques, estrellas } from '../public/baile/puntaje.js';
// @ts-expect-error plain module
import { TEMAS } from '../public/baile/temas.js';

// @ts-expect-error plain module
import { Lejos, desempacar, empacar } from '../public/baile/lejos.js';

type V3 = [number, number, number];
type Joints = Record<string, V3>;
interface Song {
  id: string;
  coreo: { pose(t: number): object; tiempos: number; pasos: string[] };
  tiempo: number;
  cuenta: number;
  cada: number;
  bpm: number;
}
interface Mark {
  paso: string;
  q: number;
}
interface Score {
  puntos: number;
  total: number;
  marcas: Mark[];
  ver(c: object, t: number): void;
  avanzar(t: number): Mark | null;
  tocar(t: number): number;
  resumen(): { puntos: number; estrellas: number; ritmo: number; brazos: number };
}
const songs = TEMAS as Song[];
const joints = esqueleto as (p: object) => Joints;

/** Always the same "random" numbers. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 48_271) % 2_147_483_647;
    return s / 2_147_483_647 - 0.5;
  };
}
interface How {
  late?: number;
  noise?: number;
  size?: number;
  fps?: number;
  /** Bends what they should be doing. */
  does?: (beat: number, song: Song) => Joints;
  legs?: boolean;
}
/** Somebody dances a whole song in front of the camera. */
function dance(
  song: Song,
  { late = 0.3, noise = 0.02, size = 0.3, fps = 15, does, legs = true }: How,
) {
  const score = new Puntaje(song) as Score;
  const random = dice(5);
  const good = (beat: number) => joints(song.coreo.pose(Math.max(0, beat)));
  const end = song.coreo.tiempos * song.tiempo + 1;
  for (let i = 0; i < end * fps; i++) {
    const t = i / fps;
    const e = (does ?? good)((t - late) / song.tiempo, song);
    const p = Object.fromEntries(
      Object.entries(e).map(([k, [x, y]]) => [
        k,
        {
          x: 0.7 + x * size + random() * noise * size * 2,
          y: 0.9 - y * size * 1.05 + random() * noise * size * 2,
          z: 0,
          v: !legs && /rodilla|tobillo/.test(k) ? 0.1 : 1,
        },
      ]),
    );
    score.ver({ p }, t);
    score.avanzar(t);
  }
  return score;
}

describe('the steps', () => {
  it.each(songs.map((s) => [s.id, s] as const))('%s is danced without jumps', (_id, s) => {
    const dt = 1 / 30;
    let before = joints(s.coreo.pose(0));
    let fastest = 0;
    for (let t = dt; t < s.coreo.tiempos * s.tiempo; t += dt) {
      const e = joints(s.coreo.pose(t / s.tiempo));
      for (const [k, v] of Object.entries(e)) {
        const d = Math.hypot(...v.map((n, i) => n - before[k]![i]!));
        // `Math.max` lets a NaN through, and then the check fails.
        fastest = Math.max(fastest, d / dt);
      }
      before = e;
    }
    // Nobody moves a hand faster than some ten metres a second.
    expect(fastest).toBeLessThan(10);
  });

  it('every step fits in its eight beats, and every one is danced', () => {
    const danced = new Set(songs.flatMap((s) => s.coreo.pasos));
    for (const [n, p] of Object.entries(
      PASOS as Record<string, { largo: number; cuadros: [number, object][] }>,
    )) {
      expect(GRUPO % p.largo).toBe(0);
      expect(p.cuadros.every(([t], i) => t < p.largo && (!i || t > p.cuadros[i - 1]![0]))).toBe(
        true,
      );
      expect(danced).toContain(n);
    }
  });
});

describe('the score', () => {
  it.each(songs.map((s) => [s.id, s] as const))('%s: copying well gets five stars', (_id, s) => {
    for (const how of [{}, { size: 0.16, late: 0.45, fps: 10, noise: 0.05 }, { legs: false }]) {
      const r = dance(s, how).resumen();
      expect(r.estrellas).toBe(5);
    }
  });

  it.each(songs.map((s) => [s.id, s] as const))(
    '%s: not dancing gets next to nothing',
    (_id, s) => {
      const still = joints(s.coreo.pose(0));
      expect(dance(s, { does: () => still }).puntos).toBeLessThan(22);
      const random = dice(9);
      let hands: V3[] = [];
      const flail = (beat: number) => {
        const e = structuredClone(joints(s.coreo.pose(0)));
        if (!hands.length || beat % 1 < 0.1)
          hands = [0, 1].map(() => [random(), 1.35 + random(), 0]);
        [e.manoI, e.manoD] = [hands[0]!, hands[1]!];
        return e;
      };
      expect(dance(s, { does: flail }).puntos).toBeLessThan(45);
    },
  );

  it.each(songs.map((s) => [s.id, s] as const))('%s: in between is in between', (_id, s) => {
    // Small and shy, half way between standing and dancing.
    const still = joints(s.coreo.pose(0));
    const shy = dance(s, {
      does: (b) => {
        const e = joints(s.coreo.pose(Math.max(0, b)));
        for (const k of Object.keys(e)) e[k] = e[k]!.map((v, i) => (v + still[k]![i]!) / 2) as V3;
        return e;
      },
    });
    expect(shy.puntos).toBeGreaterThan(30);
    expect(shy.puntos).toBeLessThan(88);
  });

  it('tells who is late from who is on time', () => {
    const [good, late] = [0.25, 0.6].map((l) => dance(songs[0]!, { late: l }).resumen());
    expect(good!.ritmo).toBeGreaterThan(0.85);
    expect(late!.ritmo).toBeLessThan(0.5);
  });

  it('never stops when nobody is there', () => {
    const score = new Puntaje(songs[0]) as Score;
    score.avanzar(1000);
    expect(score.marcas).toHaveLength(score.total);
    expect(score.puntos).toBe(0);
    expect(score.resumen().estrellas).toBe(0);
  });

  it('without a camera, tapping on the beat is what counts', () => {
    for (const s of songs) {
      const play = (gap: number, off: number) => {
        const score = new PuntajeToques(s) as Score;
        const end = s.coreo.tiempos * s.tiempo;
        for (let t = off; t < end; t += gap) score.tocar(t);
        score.avanzar(end + 1);
        return score.puntos;
      };
      const beat = s.tiempo * (s.bpm > 130 ? 2 : 1);
      expect(play(beat, 0.03)).toBe(100);
      expect(play(beat, beat / 2)).toBeLessThan(20);
      expect(play(0.1, 0)).toBeLessThan(50);
    }
  });

  it('has a level for any quality', () => {
    expect((NIVELES as { desde: number }[]).at(-1)!.desde).toBe(0);
    expect([0, 50, 100].map((p) => (estrellas as (n: number) => number)(p))).toEqual([0, 2, 5]);
    expect(new Coreo(['ritmo']).tiempos).toBe(8);
  });
});

describe('a friend far away', () => {
  interface Side {
    tema: number;
    partida: number;
    quiere: boolean;
    parado: boolean;
    puntos: number;
    marcas: number;
    q: number;
    t: number;
    suyo: { puntos: number; marcas: number; q: number; t: number; parado: boolean };
    contar(): number[];
    llega(d: number[], jugando: boolean, ahora: number): void;
  }
  const pair = () => {
    const began: string[] = [];
    const make = (invita: boolean) =>
      new Lejos({
        invita,
        empieza: (t: number) => began.push(`${invita ? 'a' : 'b'}${Math.round(t)}`),
        corta: () => began.push(`${invita ? 'a' : 'b'} cut`),
      }) as Side;
    return { a: make(true), b: make(false), began };
  };

  it('sends a pose in numbers that travel whole', () => {
    const pose = (TEMAS as Song[])[0]!.coreo.pose(13.3) as Joints;
    const numbers = empacar(pose) as number[];
    for (const n of numbers) expect(n).toBeLessThan(2 ** 52);
    const back = desempacar(numbers) as Joints;
    for (const [k, v] of Object.entries(pose)) {
      v.forEach((x, i) => expect(Math.abs(back[k]![i]! - x)).toBeLessThan(0.0066));
    }
  });

  it('starts when both are ready, with the song of whoever invites', () => {
    const { a, b, began } = pair();
    a.tema = 2;
    a.quiere = true;
    b.llega(a.contar(), false, 0);
    expect(b.tema).toBe(2);
    a.llega(b.contar(), false, 0);
    expect(began).toEqual([]);
    b.quiere = true;
    a.llega(b.contar(), false, 0);
    b.llega(a.contar(), false, 0);
    expect(began).toEqual(['a-2', 'b-2']);
    expect([a.partida, b.partida]).toEqual([1, 1]);
    Object.assign(a, { puntos: 87, marcas: 21, q: 0.93, t: 33.25, parado: true });
    expect(a.contar().length).toBeLessThanOrEqual(9);
    b.llega(a.contar(), true, 0);
    expect(b.suyo).toMatchObject({ puntos: 87, marcas: 21, q: 0.93, t: 33.25, parado: true });
  });

  it('goes back to wait when the friend loads the page again', () => {
    const { a, b, began } = pair();
    a.tema = 0;
    a.quiere = b.quiere = true;
    a.llega(b.contar(), false, 0);
    b.llega(a.contar(), false, 0);
    const fresh = pair().b;
    a.llega(fresh.contar(), true, 10);
    expect(began).toHaveLength(2);
    a.llega(fresh.contar(), true, 12);
    expect(began.at(-1)).toBe('a cut');
    a.quiere = fresh.quiere = true;
    a.llega(fresh.contar(), false, 13);
    fresh.llega(a.contar(), false, 13);
    expect([a.partida, fresh.partida]).toEqual([2, 2]);
  });
});
