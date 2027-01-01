// The moves drawn, for whoever does not read yet: a player seen from the front, with the forearm that
// is the sword in gold. Each one goes in an <svg> that takes the rest of its color from the text.
const ESPADA = '#e39a12';
const cuerpo = (x = 32) =>
  `<circle cx="${x}" cy="23" r="6.5" fill="currentColor"/><path d="M${x} 32v14M${x} 46l-7 14M${x} 46l7 14M${x} 35l-9 9"/>`;
const hoja = (d) => `<path d="${d}" stroke="${ESPADA}" stroke-width="6.5"/>`;
const aire = (d) => `<path d="${d}" stroke-width="3.5"/>`;

const FIGURAS = {
  parada: `${cuerpo(26)}<path d="M26 35l16 3"/>${hoja('M42 38V9')}`,
  acostada: `${cuerpo(30)}<path d="M30 35 50 24 50 9"/>${hoja('M50 9H14')}`,
  pega: `${cuerpo(22)}<path d="M22 35l13-3"/>${hoja('M35 32 57 24')}${aire('M38 5c9 3 14 7 17 12M33 11c7 2 11 5 14 9')}`,
  camara: `${cuerpo(44)}<path d="M44 35l12 3"/>${hoja('M56 38V14')}<rect x="3" y="22" width="18" height="30" rx="3.5"/><circle cx="12" cy="29" r="1.6" fill="currentColor"/>`,
  celu: '<rect x="20" y="6" width="24" height="42" rx="4"/><path d="M29 41h6M32 48v11M24 52h16"/>',
  filma:
    '<rect x="19" y="5" width="26" height="46" rx="4"/><circle cx="32" cy="14" r="2.5" fill="currentColor"/><path d="M10 59h44"/>',
  flechas:
    '<rect x="23" y="12" width="18" height="17" rx="3"/><rect x="3" y="33" width="18" height="17" rx="3"/><rect x="23" y="33" width="18" height="17" rx="3"/><rect x="43" y="33" width="18" height="17" rx="3"/>',
  dedo: '<rect x="16" y="4" width="32" height="56" rx="5"/><path d="M32 15v32M23 38l9 9 9-9"/>',
  dedoCruza:
    '<rect x="16" y="4" width="32" height="56" rx="5"/><path d="M23 32h18M30 24l-7 8 7 8M34 24l7 8-7 8"/>',
};
export const figura = (cual) =>
  `<svg class="gesto" viewBox="0 0 64 64" aria-hidden="true">${FIGURAS[cual]}</svg>`;

/** Puts the drawings in their places. */
export function dibujar() {
  for (const e of document.querySelectorAll('[data-figura]')) {
    e.insertAdjacentHTML('afterbegin', figura(e.dataset.figura));
  }
}

/** The blade that comes out of the hand, over the picture of the camera (as dibujarCuerpo does). */
export function dibujarEspada(lienzo, c, brazo) {
  const m = c?.p?.[`mano${brazo.mano}`];
  if (!m || !brazo.visible || m.v < 0.25) return;
  const e = Math.max(lienzo.height, lienzo.width / c.ancho);
  const a = [
    m.x * e + (lienzo.width - c.ancho * e) / 2,
    m.y * e + (lienzo.height - e) / 2,
    brazo.brazo * e * 1.9,
  ];
  const x = lienzo.getContext('2d');
  x.lineCap = 'round';
  for (const [color, ancho] of [
    ['#101829', 0.034],
    ['#f2f5fa', 0.018],
  ]) {
    x.strokeStyle = color;
    x.lineWidth = e * ancho;
    x.beginPath();
    x.moveTo(a[0], a[1]);
    x.lineTo(a[0] + brazo.hoja.x * a[2], a[1] - brazo.hoja.z * a[2]);
    x.stroke();
  }
}
