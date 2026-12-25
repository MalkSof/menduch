// La campaña para jugar solo: 24 niveles en tres categorias, cada uno con hasta tres estrellas.
import { CIRCUITOS } from './circuitos.js';
// Vuelta ideal de cada circuito, en segundos, con largada detenida (medida con el juego).
const PAR = { centro: 128.2, palermo: 116.9, recoleta: 122.7, once: 89.9, santelmo: 104.2, belgrano: 99.3, nunez: 127.3, caballito: 96.9 };
const ORDEN = ['centro', 'palermo', 'once', 'recoleta', 'santelmo', 'belgrano', 'caballito', 'nunez'];
const TIPOS = [
  ['carrera', 'derrape', 'carrera', 'reloj', 'duelo', 'carrera', 'derrape', 'carrera'],
  ['reloj', 'carrera', 'derrape', 'duelo', 'carrera', 'derrape', 'reloj', 'carrera'],
  ['duelo', 'reloj', 'carrera', 'derrape', 'carrera', 'duelo', 'carrera', 'carrera'],
];
const HORAS = ['ocaso', 'tarde', 'tarde', 'ocaso', 'noche', 'tarde', 'ocaso', 'noche'];
export const CATEGORIAS = ['Debut', 'Picada', 'Leyenda'];
export const NOMBRES = { carrera: 'Carrera', derrape: 'Derrape', reloj: 'Contra reloj', duelo: 'Mano a mano' };
export const min = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const cual = (id) => CIRCUITOS.find(c => c.id === id) || CIRCUITOS[0];

export const NIVELES = TIPOS.flatMap((fila, cat) => fila.map((tipo, i) => {
  const n = cat * 8 + i, final = n === 23, c = cual(final ? 'centro' : ORDEN[i]), a = n / 23;
  const nivel = { n, cat, tipo, circ: c.id, barrio: c.nombre, hora: final ? 'noche' : HORAS[(i + cat * 3) % 8], modo: tipo === 'duelo' ? 'carrera' : tipo, rivales: tipo === 'duelo' ? 1 : 5, vueltas: tipo === 'carrera' ? (final ? 3 : cat ? 2 : 1) : tipo === 'duelo' && cat ? 2 : 1, bravura: (tipo === 'duelo' ? .85 : .82) + a * .15 };
  if (tipo === 'derrape') nivel.metas = [90, 220, 420].map(q => Math.round(q * c.km * (1 + cat * .25) / 50) * 50);
  if (tipo === 'reloj') nivel.metas = [1.32, 1.2, 1.1].map(q => Math.round((PAR[c.id] || c.km * 21) * (q - cat * .025) * 2) / 2);
  return nivel;
}));

// Que hay que hacer para la primera, segunda y tercera estrella.
export function objetivos(v) {
  const m = v.metas;
  if (v.tipo === 'carrera') return ['Llegar al podio', 'Llegar 2.º', 'Ganar la carrera'];
  if (v.tipo === 'duelo') return ['Ganarle al rival', 'Ganarle por 3 segundos', 'Ganarle por 7 segundos'];
  if (v.tipo === 'derrape') return m.map(q => `Sumar ${q.toLocaleString('es-AR')} puntos derrapando`);
  return m.map(q => `Bajar de ${min(q)}`);
}
// r: { puesto, ventaja (segundos), puntos, tiempo }
export function estrellas(v, r) {
  if (v.tipo === 'carrera') return Math.max(0, 4 - r.puesto);
  if (v.tipo === 'duelo') return r.puesto > 1 ? 0 : r.ventaja >= 7 ? 3 : r.ventaja >= 3 ? 2 : 1;
  return v.metas.filter(q => (v.tipo === 'derrape' ? r.puntos >= q : r.tiempo <= q)).length;
}
