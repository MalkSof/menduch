// The moves of the game drawn, for whoever does not read yet. Each one goes in an <svg> that takes
// its color from the text.
const ROJO = '#d5362c';
const linea = (d, grosor = 9) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round"/>`;
const cabeza = (x, y) => `<circle cx="${x}" cy="${y}" r="16" fill="currentColor"/>`;
const pelota = (x, y, r = 14) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#16202c" stroke-width="4"/><path d="M${x} ${y - 6}l6 4-2 7h-8l-2-7z" fill="#16202c"/>`;
const mano = (x, y) =>
  `<circle cx="${x}" cy="${y}" r="11" fill="${ROJO}" stroke="#fff" stroke-width="3"/>`;
const flecha = (d, punta) =>
  `<path d="${d}" fill="none" stroke="#e39a12" stroke-width="7" stroke-linecap="round"/><path d="${punta}" fill="#e39a12"/>`;
const aparato = (x) =>
  `<g fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">${x}</g>`;
const amigo = (x) =>
  cabeza(x, 36) + linea(`M${x} 58V98M${x} 98l-13 30M${x} 98l13 30M${x} 66l-20 16M${x} 66l20 16`);

const DIBUJOS = {
  cabecear:
    cabeza(62, 44) +
    linea('M58 66 52 104M52 104 34 134M52 104 70 134M58 72 36 84 26 72M58 72 78 88 92 82') +
    pelota(92, 24) +
    flecha('M112 24H126', 'M124 13 142 24 124 35z'),
  atajar:
    cabeza(75, 56) +
    linea('M75 78V108M75 108 60 136M75 108 90 136M75 82 52 62 48 38M75 82 98 62 102 38') +
    mano(50, 32) +
    mano(100, 32) +
    pelota(75, 20, 13),
  costado:
    cabeza(52, 48) +
    linea('M52 70V104M52 104 38 134M52 104 66 134M52 76 78 74 100 66M52 76 76 88 100 84') +
    mano(106, 62) +
    mano(106, 86) +
    pelota(132, 74, 13),
  aca:
    aparato('<rect x="33" y="26" width="84" height="62" rx="8"/><path d="M19 110h112"/>') +
    `<circle cx="75" cy="40" r="7" fill="${ROJO}"/>`,
  celu:
    aparato('<rect x="51" y="12" width="48" height="96" rx="10"/><path d="M35 118h80"/>') +
    `<circle cx="75" cy="30" r="7" fill="${ROJO}"/>`,
  dedo:
    aparato('<rect x="45" y="10" width="60" height="112" rx="12"/>') +
    `<circle cx="75" cy="62" r="10" fill="${ROJO}"/><circle cx="75" cy="62" r="20" fill="none" stroke="${ROJO}" stroke-width="5"/>`,
  sin: `<g transform="translate(15)" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><rect x="42" y="22" width="36" height="34" rx="6"/><rect x="0" y="64" width="36" height="34" rx="6"/><rect x="42" y="64" width="36" height="34" rx="6"/><rect x="84" y="64" width="36" height="34" rx="6"/><path d="M24 74 12 81l12 7M96 74l12 7-12 7"/></g>`,
  juntos: amigo(44) + amigo(106),
  casas:
    aparato('<path d="M8 70 38 42l30 28v52H8zM82 70l30-28 30 28v52H82z"/>') +
    `<circle cx="38" cy="86" r="10" fill="${ROJO}"/><circle cx="112" cy="86" r="10" fill="#e39a12"/>`,
};
/** Puts the drawings in their places. */
export function dibujar() {
  for (const e of document.querySelectorAll('[data-dibujo]')) {
    e.insertAdjacentHTML(
      'afterbegin',
      `<svg viewBox="0 0 150 140" aria-hidden="true">${DIBUJOS[e.dataset.dibujo]}</svg>`,
    );
  }
}
