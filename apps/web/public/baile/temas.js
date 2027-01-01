// The songs, in the order they are offered, and the steps of each one: a step for every eight beats.
// The music is made by apps/web/scripts/musica/componer.py: if the tempo or the length changes
// there, it has to change here.
import { Coreo } from './pasos.js';

const veces = (...pasos) => pasos.flatMap(([n, k]) => Array.from({ length: k }, () => n));

/**
 * `cuenta`: the eights before the dance counts. `baila`: who shows the steps (bailarin.js).
 * `cada`: how many beats go in each mark; fast songs get longer ones.
 */
export const TEMAS = [
  {
    id: 'cumbia',
    nombre: 'La cumbia',
    nivel: 'Fácil',
    dificil: 1,
    baila: 'luz',
    bpm: 94,
    cuenta: 1,
    cada: 4,
    pasos: veces(
      ['ritmo', 1],
      ['costado', 2],
      ['palmas', 2],
      ['arriba', 2],
      ['panuelo', 2],
      ['costado', 1],
      ['palmas', 1],
      ['arriba', 1],
      ['panuelo', 1],
      ['arriba', 1],
      ['final', 1],
    ),
  },
  {
    id: 'pop',
    nombre: 'El pop',
    nivel: 'Normal',
    dificil: 2,
    baila: 'nico',
    bpm: 118,
    cuenta: 2,
    cada: 4,
    pasos: veces(
      ['ritmo', 2],
      ['robot', 2],
      ['flecha', 2],
      ['equis', 2],
      ['cielo', 2],
      ['avion', 2],
      ['equis', 1],
      ['cielo', 1],
      ['robot', 1],
      ['final', 1],
    ),
  },
  {
    id: 'cuarteto',
    nombre: 'El cuarteto',
    nivel: 'Normal',
    dificil: 2,
    baila: 'beto',
    bpm: 144,
    cuenta: 1,
    cada: 8,
    pasos: veces(
      ['ritmo', 1],
      ['tunga', 2],
      ['molinete', 2],
      ['arriba', 2],
      ['palmas', 2],
      ['rodillas', 2],
      ['tunga', 2],
      ['arriba', 2],
      ['molinete', 1],
      ['palmas', 1],
      ['arriba', 1],
      ['final', 1],
    ),
  },
  {
    id: 'cancan',
    nombre: 'El cancán',
    nivel: 'Difícil',
    dificil: 3,
    baila: 'norma',
    bpm: 138,
    cuenta: 1,
    cada: 8,
    pasos: veces(
      ['ritmo', 1],
      ['patada', 2],
      ['pollera', 2],
      ['palmas', 1],
      ['equis', 2],
      ['patada', 2],
      ['rodillas', 2],
      ['avion', 2],
      ['patada', 2],
      ['pollera', 1],
      ['final', 1],
    ),
  },
].map((t) => ({
  ...t,
  coreo: new Coreo(t.pasos),
  tiempo: 60 / t.bpm, // seconds of a beat
  musica: `/assets/baile/${t.id}-1.mp3`,
}));
