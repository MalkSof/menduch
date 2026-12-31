// "Mandar el link": the same button in every game. A phone opens its own list of apps to send it
// with; a computer copies it and says what to do next.

/**
 * @param {HTMLButtonElement} boton says "Mandar el link", and "¡Link copiado!" for a moment
 * @param {string} link
 * @param {string} juego as in "Te invito a jugar al ping pong"
 * @param {HTMLElement} nota where to say what comes next
 */
export async function invitar(boton, link, juego, nota) {
  const texto = `Te invito a jugar ${juego} en Menduch`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ text: texto, url: link });
      nota.textContent = 'Cuando tu amigo lo abra, empiezan.';
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
      // This phone cannot share: copy it.
    }
  }
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    nota.textContent = `Copiá este link y mandáselo a tu amigo: ${link}`;
    return;
  }
  nota.textContent = 'Pegalo en un mensaje para tu amigo. Cuando lo abra, empiezan.';
  const era = boton.textContent;
  if (era === '¡Link copiado!') return;
  boton.textContent = '¡Link copiado!';
  setTimeout(() => (boton.textContent = era), 2500);
}
