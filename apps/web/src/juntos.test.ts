import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// Several people in front of one screen (apps/web/public/juntos) ships as plain modules, without types.
// @ts-expect-error plain module
import { Cola } from '../public/juntos/cola.js';
// @ts-expect-error plain module
import { CARAS, COLORES, LUGARES, lugarDe } from '../public/juntos/juegos.js';
// @ts-expect-error plain module
import { otraCara } from '../public/juntos/sala.js';
// @ts-expect-error plain module
import { AMIGO, Partido as PingPong, termino } from '../public/ping-pong/partido.js';
// @ts-expect-error plain module
import { CANCHA } from '../public/golf/hoyos.js';
// @ts-expect-error plain module
import { Partido as Golf } from '../public/golf/partido.js';

const root = join(import.meta.dirname, '../public');
interface Place {
  id: string;
  href: string;
  celu: string;
  foto?: string;
  minimo?: number;
}

describe('the games of one screen', () => {
  it.each((LUGARES as Place[]).map((l) => [l.id, l] as const))(
    '%s has its two pages, and both know the way back',
    (id, l) => {
      expect(existsSync(join(root, l.href, 'index.html'))).toBe(true);
      expect(existsSync(join(root, l.celu))).toBe(true);
      if (id === 'elegir') return;
      expect(existsSync(join(root, l.foto ?? ''))).toBe(true);
      expect(l.minimo).toBeGreaterThan(0);
      const code = (file: string) => readFileSync(join(root, l.href, file), 'utf8');
      expect(code('juego.js')).toContain(`lugarDe('${id}')`);
      expect(code('juego.js')).toContain('Sala.sigue()');
      expect(code('control.js')).toContain(`sentarse(lugarDe('${id}')`);
      expect(lugarDe(id)).toBeGreaterThan(0);
    },
  );

  it('gives everybody a different animal', () => {
    const faces: (number | null)[] = [null, null, null, null];
    faces.forEach((_, i) => (faces[i] = otraCara(faces, i)));
    expect(new Set(faces).size).toBe(4);
    for (let k = 0; k < 20; k++) {
      faces[1] = otraCara(faces, 1);
      expect(new Set(faces).size).toBe(4);
      expect(CARAS[faces[1]!]).toBeDefined();
    }
    expect(COLORES).toHaveLength(4);
  });
});

describe('taking turns at a game for two', () => {
  it('keeps the winner and sends the loser to the end of the line', () => {
    const line = new Cola([0, 1, 2]);
    const here = [0, 1, 2, 3];
    expect(line.duelo(here)).toEqual([0, 1]);
    line.termino(1, 0);
    expect(line.duelo(here)).toEqual([1, 2]);
    line.sumar(3);
    line.sumar(3);
    line.termino(1, 2);
    expect(line.orden).toEqual([1, 0, 3, 2]);
    expect([line.gano(1), line.gano(0)]).toEqual([2, 0]);
  });
  it('skips whoever is away, and waits when there are not two', () => {
    const line = new Cola([0, 1, 2]);
    expect(line.duelo([0, 2])).toEqual([0, 2]);
    expect(line.duelo([2])).toBeNull();
  });

  it('plays short ping pong matches when others wait: first to five', () => {
    expect([termino(5, 4, 5, 1), termino(4, 3, 5, 1), termino(11, 10)]).toEqual([
      true,
      false,
      false,
    ]);
    const match = new PingPong({ rival: AMIGO, meta: 5, ventaja: 1 });
    for (let i = 0; i < 60 * 200 && match.fase !== 'fin'; i++) {
      match.avanzar(1 / 60);
      if (match.fase === 'saque') match.golpear({ fuerza: 0.4, lado: 1 }, match.saca);
    }
    // Nobody returns a ball, so whoever serves gets the point.
    expect(match.puntos).toEqual({ yo: 5, rival: 4 });
  });
});

describe('golf with a phone each', () => {
  it('goes round one stroke each, for one to four people', () => {
    for (const people of [1, 2, 3, 4]) {
      const course = CANCHA.slice(0, 3);
      const round = new Golf({ jugadores: people, alterna: true, cancha: course });
      const turns: number[] = [];
      for (let i = 0; i < 20_000 && round.fase !== 'fin'; i++) {
        if (round.fase === 'pega') {
          turns.push(round.turno);
          round.golpear({ fuerza: round.ideal, desvio: 0 });
        }
        round.avanzar(1);
      }
      expect(round.fase).toBe('fin');
      expect(turns.slice(0, people)).toEqual(Array.from({ length: people }, (_, i) => i));
      for (const card of round.tarjeta) expect(card).toHaveLength(3);
    }
  });
});
