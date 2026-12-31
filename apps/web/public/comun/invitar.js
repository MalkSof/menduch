// "Mandar el link": the same button in every game. A phone opens its own list of apps to send it
// with; a computer copies it and says what to do next.

/** True on a phone or a tablet, where sending opens the list of apps. */
const conDedo = () => matchMedia('(pointer: coarse)').matches;

/**
 * Opens the phone's list of apps, or copies the message.
 * @param {HTMLButtonElement} boton says "¡Link copiado!" for a moment
 * @param {{ texto: string, link: string, copia: string }} mensaje `copia` is what a computer copies
 * @param {HTMLElement} nota where to say what comes next
 * @param {{ mandado: string, copiado: string }} dice
 * @returns {Promise<boolean>} whether it left, as far as the page can tell
 */
export async function compartir(boton, { texto, link, copia }, nota, { mandado, copiado }) {
  if (navigator.share && conDedo()) {
    try {
      await navigator.share({ text: texto, url: link });
      nota.textContent = mandado;
      return true;
    } catch (e) {
      if (e.name === 'AbortError') return false;
      // This phone cannot share: copy it.
    }
  }
  try {
    await navigator.clipboard.writeText(copia);
  } catch {
    nota.textContent = `Copiá este link y mandáselo a tu amigo: ${link}`;
    return true;
  }
  nota.textContent = copiado;
  const era = boton.textContent;
  if (era === '¡Link copiado!') return true;
  boton.textContent = '¡Link copiado!';
  setTimeout(() => (boton.textContent = era), 2500);
  return true;
}

/**
 * @param {HTMLButtonElement} boton says "Mandar el link", and "¡Link copiado!" for a moment
 * @param {string} link
 * @param {string} juego as in "Te invito a jugar al ping pong"
 * @param {HTMLElement} nota where to say what comes next
 */
export async function invitar(boton, link, juego, nota) {
  const texto = `Te invito a jugar ${juego} en Menduch`;
  await compartir(boton, { texto, link, copia: link }, nota, {
    mandado: 'Cuando tu amigo lo abra, empiezan.',
    copiado: 'Pegalo en un mensaje para tu amigo. Cuando lo abra, empiezan.',
  });
}
