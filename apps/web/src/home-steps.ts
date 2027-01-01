/**
 * The three drawings that say how a camera game starts, 64×64: on a computer the first one is the
 * computer, on a phone it is the phone standing up. HomeView.vue and home-html.ts both show them.
 */
const person = (arms: string, legs = 'M32 42l-7 16M32 42l7 16') =>
  `<circle cx="32" cy="12" r="6" /><path d="M32 20v22${arms}${legs}" />`;

export const STEP_ICONS = [
  '<path d="M8 14h48v32H8zM22 56h20M32 46v10" /><circle cx="32" cy="9" r="2.5" />',
  `${person('M32 25l-9 11M32 25l9 11')}<path d="M52 20v24M46 38l6 6 6-6" />`,
  `${person('M32 25L16 14M32 25l16-9', 'M32 42L20 56M32 42l13 13')}<path d="M9 22l-4-3M9 30H4M55 24l4-3M55 32h5" />`,
];
export const STEP_PHONE_ICON =
  '<rect x="21" y="6" width="22" height="42" rx="4" /><path d="M29 42h6M10 56h44M43 40l8 16" />';
