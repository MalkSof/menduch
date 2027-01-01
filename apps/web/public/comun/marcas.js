// What a dare compares in each game, and how it reads. No DOM, so it can be tested. The result
// travels in the link: `?reto=11-7&nivel=1` against the machine, `?reto=24&nivel=0` for one number.
// Nothing about the player goes with it. The server reads the same link for the preview that
// WhatsApp shows (apps/server/src/http/dare.ts): keep both in step.

const NIVELES = ['Fácil', 'Normal', 'Difícil'];
const entero = (t, max) => (/^\d{1,3}$/.test(t ?? '') && Number(t) <= max ? Number(t) : null);

/** Games to so many points against the machine. The bigger the difference, the better. */
const contra = (donde, meta, tope) => ({
  leer(t) {
    const [a, b, mas] = t.split('-');
    const yo = entero(a, tope);
    const rival = entero(b, tope);
    if (mas !== undefined || yo === null || rival === null) return null;
    return yo !== rival && Math.max(yo, rival) >= meta ? { yo, rival } : null;
  },
  escribir: ({ yo, rival }) => `${yo}-${rival}`,
  // Any win is better than any defeat.
  vale: ({ yo, rival }) => yo - rival,
  corta: ({ yo, rival }) => `${yo} a ${rival}`,
  mia: ({ yo, rival }, nivel) =>
    yo > rival
      ? `Le gané ${yo} a ${rival} a la máquina ${donde}, en ${nivel}. ¿Me ganás?`
      : `Perdí ${yo} a ${rival} con la máquina ${donde}, en ${nivel}. ¿Vos podés?`,
  suya: ({ yo, rival }) =>
    yo > rival
      ? `Tu amigo le ganó ${yo} a ${rival} a la máquina. ¿Podés hacerlo mejor?`
      : `Tu amigo perdió ${yo} a ${rival} con la máquina. ¿Vos podés?`,
  como({ yo, rival }) {
    if (yo < rival) return 'Ganale a la máquina y le ganás a tu amigo.';
    const deja = meta - (yo - rival) - 1;
    if (deja < 0) return 'Hizo el mejor resultado que hay. ¿Lo empatás?';
    return `Para ganarle, terminá ${meta} a ${deja} o mejor.`;
  },
});

const enPuntos = (n) => (n === 1 ? '1 punto' : `${n} puntos`);

const JUEGOS = {
  'ping-pong': contra('en el ping pong', 11, 99),
  tenis: contra('en el tenis', 7, 7),
  esgrima: contra('en la esgrima', 5, 5),
  futbol: {
    ...contra('en el fútbol', 1, 30),
    como({ yo, rival }) {
      if (yo < rival) return 'Ganale a la máquina y le ganás a tu amigo.';
      const d = yo - rival;
      if (d >= 5) return 'Hizo el mejor resultado que hay. ¿Lo empatás?';
      return `Para ganarle, ganá por ${d + 1} goles o más.`;
    },
  },
  boxeo: {
    // The life left after a win; 0 is a defeat.
    leer: (t) => {
      const vida = entero(t, 100);
      return vida === null ? null : { vida };
    },
    escribir: ({ vida }) => `${vida}`,
    vale: ({ vida }) => vida,
    corta: ({ vida }) => (vida ? `ganó con ${vida} de vida` : 'perdió la pelea'),
    mia: ({ vida }, nivel) =>
      vida
        ? `Gané la pelea de boxeo en ${nivel} y me quedaron ${vida} de vida. ¿Me ganás?`
        : `Perdí la pelea de boxeo en ${nivel}. ¿Vos podés?`,
    suya: ({ vida }) =>
      vida
        ? `Tu amigo ganó la pelea y le quedaron ${vida} de vida. ¿Podés hacerlo mejor?`
        : 'Tu amigo perdió la pelea. ¿Vos podés?',
    como({ vida }) {
      if (!vida) return 'Ganá la pelea y le ganás a tu amigo.';
      if (vida === 100) return 'Hizo el mejor resultado que hay. ¿Lo empatás?';
      return `Para ganarle, ganá y que te queden más de ${vida} de vida.`;
    },
  },
  basquet: {
    leer: (t) => {
      const puntos = entero(t, 300);
      return puntos === null ? null : { puntos };
    },
    escribir: ({ puntos }) => `${puntos}`,
    vale: ({ puntos }) => puntos,
    corta: ({ puntos }) => enPuntos(puntos),
    mia: ({ puntos }, nivel) => `Hice ${enPuntos(puntos)} en el básquet, en ${nivel}. ¿Me ganás?`,
    suya: ({ puntos }) => `Tu amigo hizo ${enPuntos(puntos)}. ¿Le ganás?`,
    como: ({ puntos }) => `Para ganarle, llegá a ${puntos + 1}.`,
  },
  baile: {
    // Here the level is the song (baile/temas.js).
    niveles: ['La cumbia', 'El pop', 'El cuarteto', 'El cancán'],
    dice: 'Canción',
    leer: (t) => {
      const puntos = entero(t, 100);
      return puntos === null ? null : { puntos };
    },
    escribir: ({ puntos }) => `${puntos}`,
    vale: ({ puntos }) => puntos,
    corta: ({ puntos }) => enPuntos(puntos),
    mia: ({ puntos }, tema) => `Bailé “${tema}” y saqué ${puntos} de 100. ¿Me ganás?`,
    suya: ({ puntos }) => `Tu amigo bailó y sacó ${puntos} de 100. ¿Le ganás?`,
    como: ({ puntos }) =>
      puntos >= 100
        ? 'Hizo el mejor resultado que hay. ¿Lo empatás?'
        : `Para ganarle, llegá a ${puntos + 1}.`,
  },
  golf: {
    // Fewer is better.
    leer: (t) => {
      const golpes = entero(t, 200);
      return golpes ? { golpes } : null;
    },
    escribir: ({ golpes }) => `${golpes}`,
    vale: ({ golpes }) => -golpes,
    corta: ({ golpes }) => `${golpes} golpes`,
    mia: ({ golpes }) => `Terminé la cancha de golf en ${golpes} golpes. ¿Me ganás?`,
    suya: ({ golpes }) => `Tu amigo terminó la cancha en ${golpes} golpes. ¿Le ganás?`,
    como: ({ golpes }) => `En el golf gana el que hace menos. Terminá en ${golpes - 1} o menos.`,
  },
};

/**
 * The dare of a link, or null if it carries none that can be.
 * @param {string} juego its folder
 * @param {URLSearchParams} pide
 */
export function leerReto(juego, pide) {
  const { leer, niveles = NIVELES } = JUEGOS[juego];
  const marca = leer(pide.get('reto') ?? '');
  const nivel = entero(pide.get('nivel') ?? '0', niveles.length - 1);
  return marca && nivel !== null ? { marca, nivel } : null;
}

/** What to say about a result: what I tell my friend, and how it went if they had dared me. */
export function contarMarca(juego, { marca, nivel }, reto = null) {
  const j = JUEGOS[juego];
  const pide = new URLSearchParams({ reto: j.escribir(marca), nivel });
  const dice = {
    pide: `?${pide}`,
    texto: j.mia(marca, (j.niveles ?? NIVELES)[nivel]),
    contra: null,
  };
  // Another rival is another match: it does not answer the dare.
  if (reto && reto.nivel === nivel) {
    const d = j.vale(marca) - j.vale(reto.marca);
    let titulo = '¡Empataste con tu amigo!';
    if (d > 0) titulo = '¡Le ganaste a tu amigo!';
    if (d < 0) titulo = 'Todavía gana tu amigo';
    dice.contra = { gana: d > 0, pierde: d < 0, titulo, suya: `Tu amigo: ${j.corta(reto.marca)}.` };
  }
  return dice;
}

/** What the friend reads when they open the link. */
export function presentar(juego, { marca, nivel }) {
  const j = JUEGOS[juego];
  return {
    texto: j.suya(marca),
    como: j.como(marca),
    // The golf course is the same for everybody.
    nivel: juego === 'golf' ? '' : `${j.dice ?? 'Nivel'}: ${(j.niveles ?? NIVELES)[nivel]}`,
  };
}
