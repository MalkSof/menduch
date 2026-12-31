// The moves of the game drawn, for whoever does not read yet. Each one goes in an <svg> that takes
// its color from the text; the gloves are always red.
const GUANTE = '#d5362c';
const linea = (d) =>
  `<path d="${d}" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
const puno = (x, y, r = 13) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${GUANTE}" stroke="#fff" stroke-width="3"/>`;
const cabeza = (x = 60, y = 34) => `<circle cx="${x}" cy="${y}" r="17" fill="currentColor"/>`;
const flecha = (d, punta) =>
  `<path d="${d}" fill="none" stroke="#e39a12" stroke-width="7" stroke-linecap="round"/><path d="${punta}" fill="#e39a12"/>`;
const CUERPO = linea('M60 58V104M60 104 44 134M60 104 76 134');

const pegar =
  cabeza() +
  CUERPO +
  linea('M60 66 44 76 48 60') +
  linea('M60 66 96 62') +
  puno(48, 54, 11) +
  puno(108, 61, 16) +
  '<path d="M130 44l8-7M133 61h12M130 78l8 7" stroke="#e39a12" stroke-width="6" stroke-linecap="round"/>';
const DIBUJOS = {
  D: pegar,
  I: `<g transform="translate(150) scale(-1 1)">${pegar}</g>`,
  cubrir: `<g transform="translate(15)">${cabeza()}${CUERPO}${linea('M60 66 38 82 44 48')}${linea('M60 66 82 82 76 48')}${puno(45, 42, 14)}${puno(75, 42, 14)}</g>`,
  esquivar:
    cabeza(92, 42) +
    linea('M84 64 60 104M60 104 44 134M60 104 76 134M82 70 66 74 70 60M82 70 98 84 104 68') +
    puno(70, 56, 11) +
    puno(106, 64, 11) +
    flecha('M30 24Q52 8 72 14', 'M70 2 88 18 66 26z'),
  // Where the game looks at the player from, and the two of them far apart.
  aca: `<g transform="translate(15)" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"><rect x="18" y="26" width="84" height="62" rx="8"/><path d="M4 110h112"/></g><circle cx="75" cy="40" r="7" fill="${GUANTE}"/>`,
  celu: `<g transform="translate(15)" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"><rect x="36" y="12" width="48" height="96" rx="10"/><path d="M20 118h80"/></g><circle cx="75" cy="30" r="7" fill="${GUANTE}"/>`,
  dedo: `<g transform="translate(15)" fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"><rect x="30" y="10" width="60" height="112" rx="12"/><path d="M60 28V104" stroke-width="4" stroke-dasharray="3 11"/></g><circle cx="60" cy="66" r="9" fill="${GUANTE}"/><circle cx="90" cy="66" r="9" fill="${GUANTE}"/>`,
  sin: `<g transform="translate(15)" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"><rect x="42" y="22" width="36" height="34" rx="6"/><rect x="0" y="64" width="36" height="34" rx="6"/><rect x="42" y="64" width="36" height="34" rx="6"/><rect x="84" y="64" width="36" height="34" rx="6"/><path d="M24 74 12 81l12 7M96 74l12 7-12 7"/></g>`,
};
const dibujo = (cual) => `<svg viewBox="0 0 150 140" aria-hidden="true">${DIBUJOS[cual]}</svg>`;
/** Puts the drawings in their places. */
export function dibujar() {
  for (const e of document.querySelectorAll('[data-dibujo]')) {
    e.insertAdjacentHTML('afterbegin', dibujo(e.dataset.dibujo));
  }
}
