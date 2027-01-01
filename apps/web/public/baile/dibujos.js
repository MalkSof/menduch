// The drawings of the steps, made from the steps themselves, and the ones of the first screens.
import { PASOS, esqueleto } from './pasos.js';

const HUESOS = [
  ['hombroI', 'hombroD'],
  ['hombroI', 'codoI', 'manoI'],
  ['hombroD', 'codoD', 'manoD'],
  ['hombroI', 'caderaI', 'rodillaI', 'tobilloI'],
  ['hombroD', 'caderaD', 'rodillaD', 'tobilloD'],
  ['caderaI', 'caderaD'],
];
const n = (v) => Math.round(v * 10) / 10;

/** One pose as a figure of thick lines, for a space of 150 by 140. */
function figura(pose, tenue = false) {
  const e = esqueleto(pose);
  const en = ([x, y]) => `${n(75 + x * 66)} ${n(133 - y * 66)}`;
  const d = HUESOS.map((h) => `M${h.map((k) => en(e[k])).join('L')}`).join('');
  const [hx, hy] = [(e.hombroI[0] + e.hombroD[0]) / 2, (e.hombroI[1] + e.hombroD[1]) / 2];
  const [x, y] = [e.nariz[0] * 0.8 + hx * 0.2, hy + 0.27];
  const manos = ['manoI', 'manoD']
    .map((k) => {
      const [cx, cy] = en(e[k]).split(' ');
      return `<circle cx="${cx}" cy="${cy}" r="8" fill="#ff3d81" stroke="#fff" stroke-width="2.5"/>`;
    })
    .join('');
  return `<g${tenue ? ' opacity=".28"' : ''}>
    <path d="${d}" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${n(75 + x * 66)}" cy="${n(133 - y * 66)}" r="12" fill="currentColor"/>${tenue ? '' : manos}</g>`;
}
const marco = (adentro) => `<svg viewBox="0 0 150 140" aria-hidden="true">${adentro}</svg>`;

/** The card of a step: where it gets to and, behind and lighter, where it goes next. */
export function tarjeta(paso) {
  const { muestra, cuadros } = PASOS[paso];
  const poses = muestra.map((t) => cuadros.find(([b]) => b === t)?.[1] ?? cuadros[1][1]);
  return marco((poses[1] ? figura(poses[1], true) : '') + figura(poses[0]));
}

const ROJO = '#ff3d81';
const aparato = (x) =>
  `<g fill="none" stroke="currentColor" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">${x}</g>`;
const DIBUJOS = {
  copiar: () =>
    `<g transform="translate(-32 6)scale(.95)">${figura(PASOS.equis.cuadros[1][1])}</g>
     <g transform="translate(38 6)scale(.95)" color="#8a5cff">${figura(PASOS.equis.cuadros[1][1])}</g>`,
  estrellas: () =>
    [30, 75, 120]
      .map(
        (x, i) =>
          `<path transform="translate(${x} ${i === 1 ? 56 : 78})scale(${i === 1 ? 1.35 : 1})" d="M0-24 7-8 24-7 11 5 15 22 0 13-15 22-11 5-24-7-7-8z" fill="#ffc933" stroke="#14202c" stroke-width="3.5" stroke-linejoin="round"/>`,
      )
      .join(''),
  cuerpo: () =>
    aparato('<path d="M14 32V12H34M116 12H136V32M14 112V132H34M116 132H136V112"/>') +
    `<g transform="translate(9 10)scale(.88)">${figura(PASOS.ritmo.cuadros[0][1])}</g>`,
  manos: () => figura(PASOS.equis.cuadros[1][1]),
  aca: () =>
    aparato('<rect x="33" y="26" width="84" height="62" rx="8"/><path d="M19 110h112"/>') +
    `<circle cx="75" cy="40" r="7" fill="${ROJO}"/>`,
  celu: () =>
    aparato('<rect x="51" y="12" width="48" height="96" rx="10"/><path d="M35 118h80"/>') +
    `<circle cx="75" cy="30" r="7" fill="${ROJO}"/>`,
  dedo: () =>
    aparato('<rect x="45" y="10" width="60" height="112" rx="12"/>') +
    `<circle cx="75" cy="62" r="10" fill="${ROJO}"/><circle cx="75" cy="62" r="20" fill="none" stroke="${ROJO}" stroke-width="5"/>`,
  sin: () =>
    aparato('<rect x="18" y="56" width="114" height="36" rx="9"/><path d="M52 75h46"/>') +
    `<path d="M75 12v24M62 26l13 14 13-14" fill="none" stroke="${ROJO}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  juntos: () =>
    `<g transform="translate(-28 6)scale(.95)">${figura(PASOS.avion.cuadros[0][1])}</g>
     <g transform="translate(36 6)scale(.95)">${figura(PASOS.avion.cuadros[1][1])}</g>`,
  casas: () =>
    aparato('<path d="M8 70 38 42l30 28v52H8zM82 70l30-28 30 28v52H82z"/>') +
    `<circle cx="38" cy="86" r="10" fill="${ROJO}"/><circle cx="112" cy="86" r="10" fill="#8a5cff"/>`,
};
/** Puts the drawings in their places. */
export function dibujar() {
  for (const e of document.querySelectorAll('[data-dibujo]')) {
    e.insertAdjacentHTML('afterbegin', marco(DIBUJOS[e.dataset.dibujo]()));
  }
}
