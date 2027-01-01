// Who advertises inside each game, and how their sign is painted. To put a client in a game, add
// them to its list; nothing else has to change:
//
//   boxeo: [{ titulo: 'Panadería Sol', bajada: 'Av. Siempreviva 123', logo: '/assets/anunciantes/sol.webp' }],
//
// `titulo` is the only thing needed. `fondo` and `letra` are the colours of the brand, and `logo` is
// a square picture kept on this site. Words that are not a name also go in src/en/texts/comun.ts.
import { logo } from '../malka.js';

export const ANUNCIANTES = {
  'vuelta-portena': [],
  'ping-pong': [],
  boxeo: [],
  basquet: [],
  tenis: [],
  golf: [],
  esgrima: [],
  futbol: [],
  baile: [],
};

// MalkaDigital's sign says one thing or the other, by visit.
const MALKA = ['IA y sistemas a medida', 'YouTube: @Malka_Digital'].map((bajada) => ({
  malka: true,
  titulo: 'MalkaDigital',
  bajada,
}));
const LIBRE = { titulo: 'Publicitá tu negocio acá', bajada: '11 4917-5002', fondo: '#f2b32e' };
/** The colours of a business that is only trying it out. */
export const MUESTRA = { fondo: '#c4242c', letra: '#fff' };
const LETRA = 'Archivo, Arial, sans-serif';
const PRUEBA = 'menduch-prueba';

/** The business typed in /publicita-en-los-juegos/, to see it in the games. Only this tab knows it. */
export function prueba() {
  try {
    const a = JSON.parse(sessionStorage.getItem(PRUEBA));
    return a?.titulo ? { ...MUESTRA, titulo: `${a.titulo}`, bajada: `${a.bajada ?? ''}` } : null;
  } catch {
    return null;
  }
}
export function probar(a) {
  try {
    if (a?.titulo) sessionStorage.setItem(PRUEBA, JSON.stringify(a));
    else sessionStorage.removeItem(PRUEBA);
  } catch {
    // Without storage the games show their usual signs.
  }
}

/** The `n` signs of a game. With more clients than signs, each visit starts at another one. */
export function enCartel(juego, n = 2) {
  const suya = prueba();
  if (suya) return Array.from({ length: n }, () => suya);
  const clientes = ANUNCIANTES[juego];
  const desde = clientes.length > n ? Math.floor(Math.random() * clientes.length) : 0;
  const malka = MALKA[Math.floor(Math.random() * MALKA.length)];
  const todos = [...clientes.slice(desde), ...clientes.slice(0, desde), malka, LIBRE];
  return Array.from({ length: n }, (_, i) => todos[i % todos.length]);
}

/** Splits in the two halves closest in length, or leaves it whole when it is one word. */
function partir(texto) {
  const p = texto.split(/\s+/);
  let mejor = [texto];
  let largo = Infinity;
  for (let i = 1; i < p.length; i++) {
    const dos = [p.slice(0, i).join(' '), p.slice(i).join(' ')];
    const l = Math.max(dos[0].length, dos[1].length);
    if (l < largo) [mejor, largo] = [dos, l];
  }
  return mejor;
}

/** Paints a wide sign. `dibujo` is the client's logo, once it has loaded. */
export function pintarCartel(x, w, h, a, dibujo) {
  const franja = h * 0.17;
  const letra = a.letra ?? (a.malka ? '#fff' : '#1a0d10');
  if (a.malka) {
    const g = x.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#0a1230');
    g.addColorStop(1, '#1763b8');
    x.fillStyle = g;
  } else x.fillStyle = a.fondo ?? '#fff6de';
  x.fillRect(0, 0, w, h);
  // Children play here: every sign says what it is.
  x.fillStyle = '#10151c';
  x.fillRect(0, 0, w, franja);
  x.fillStyle = '#fff';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = `700 ${h * 0.125}px ${LETRA}`;
  x.fillText('Publicidad', w / 2, franja * 0.54);

  const medio = (h + franja) / 2;
  const libre = h - franja;
  let izq = w * 0.04;
  if (a.malka || dibujo) {
    const lado = libre * 0.8;
    if (a.malka) logo(x, izq + lado / 2, medio, lado / 2);
    else {
      const k = lado / Math.max(dibujo.width, dibujo.height);
      const [an, al] = [dibujo.width * k, dibujo.height * k];
      x.drawImage(dibujo, izq + (lado - an) / 2, medio - al / 2, an, al);
    }
    izq += lado + w * 0.03;
  }
  const ancho = w * 0.96 - izq;
  const centro = izq + ancho / 2;
  const alto = libre * (a.bajada ? 0.66 : 0.9);
  // One line or two, whichever lets the letters be bigger.
  const [renglones, tam] = [[a.titulo], partir(a.titulo)]
    .map((l) => {
      x.font = `800 100px ${LETRA}`;
      const largo = Math.max(...l.map((r) => x.measureText(r).width));
      return [l, Math.min((ancho / largo) * 100, (alto / l.length) * 0.94)];
    })
    .reduce((p, q) => (q[1] > p[1] ? q : p));
  x.fillStyle = letra;
  x.font = `800 ${Number(tam)}px ${LETRA}`;
  const arriba = a.bajada ? franja + libre * 0.05 + alto / 2 : medio;
  renglones.forEach((r, i) => {
    x.fillText(r, centro, arriba + (i - (renglones.length - 1) / 2) * tam * 0.98 + tam * 0.05);
  });
  if (!a.bajada) return;
  x.fillStyle = a.letra ?? (a.malka ? '#4fd4ff' : '#7a1420');
  x.font = `700 ${libre * 0.22}px ${LETRA}`;
  x.fillText(a.bajada, centro, h - libre * 0.16, ancho);
}
