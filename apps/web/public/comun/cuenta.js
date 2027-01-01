// Counts the matches of a game for the site's own statistics (/admin). Nothing about the player is
// sent or kept. Every game calls these two; the server files them under the game's folder.

function mandar(paso) {
  try {
    // `/boxeo/`, or `/en/boxing/` in English: the server knows that they are the same game.
    const juego = location.pathname.replace(/\/[^/]*$/, '');
    const cuerpo = JSON.stringify({ path: `${juego}/${paso}` });
    navigator.sendBeacon('/api/hit', new Blob([cuerpo], { type: 'application/json' }));
  } catch {
    // Never get in the way of the game.
  }
}

/**
 * A match begins.
 * @param {boolean} conAmigo two people play it, here or each at home
 * @param {boolean} invitado this is the friend's side: the same match is counted at the other one
 * @param {boolean} online against somebody they do not know
 */
export function empiezaPartida(conAmigo, invitado = false, online = false) {
  let paso = conAmigo ? 'con-amigo' : 'jugo';
  if (online) paso = 'online';
  if (invitado) paso = 'invitado';
  mandar(paso);
}

/** Somebody got to the end of a match. */
export const terminaPartida = () => mandar('termino');

/**
 * A dare by link (reto.js).
 * @param {'reto' | 'reto-abierto' | 'reto-jugado'} paso sent, opened by the friend, or played by them
 */
export const cuentaReto = (paso) => mandar(paso);

/** A video of them playing (video.js): made, and shared or saved. The video itself never comes here. */
export const cuentaVideo = (paso) => mandar(paso);

/** What they answered at the end (opinion.js): `opina-…` if they liked it, `pide-…` what to change. */
export const cuentaOpinion = (paso) => mandar(paso);
