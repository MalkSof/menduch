// The flight of the ball on a tennis court, in metres and seconds. Every stretch between two bounces
// is a parabola, so a whole shot is worked out the moment it is hit.
// x goes across the court, y up, z along it: the player stands at +z and the rival at -z.

export const CANCHA = { largo: 23.77, ancho: 8.23, saque: 6.4, red: 0.95 };
export const RADIO = 0.035;
export const FONDO = 12.3; // where each player waits for the ball
const G = 9;

const enTramo = (s, t) => ({
  x: s.p.x + s.v.x * t,
  y: s.p.y + s.v.y * t - (s.g * t * t) / 2,
  z: s.p.z + s.v.z * t,
});

/** Flies a ball from p with speed v. Returns its stretches and what it touches, in order. */
export function volar(p, v, efecto = 0) {
  const tramos = [];
  const eventos = [];
  let s = { t0: 0, p, v, g: G + 1.5 * efecto };
  for (let i = 0; i < 4; i++) {
    tramos.push(s);
    let t = (s.v.y + Math.sqrt(s.v.y ** 2 + 2 * s.g * Math.max(0, s.p.y - RADIO))) / s.g;
    let tipo = 'piso';
    const tRed = s.v.z === 0 ? -1 : -s.p.z / s.v.z;
    if (tRed > 1e-6 && tRed < t && enTramo(s, tRed).y < CANCHA.red + RADIO) {
      t = tRed;
      tipo = 'red';
    }
    const q = enTramo(s, t);
    const vy = s.v.y - s.g * t;
    const dentro = Math.abs(q.x) <= CANCHA.ancho / 2 + 0.05 && Math.abs(q.z) <= CANCHA.largo / 2;
    eventos.push({ t: s.t0 + t, tipo, dentro, lado: q.z > 0 ? 'yo' : 'rival', p: q });
    let w;
    if (tipo === 'red') {
      q.z = Math.sign(s.p.z) * 0.1; // drops on the side it came from
      w = { x: s.v.x * 0.2, y: Math.min(0, vy * 0.2), z: -s.v.z * 0.05 };
    } else w = { x: s.v.x * 0.78, y: -vy * 0.74, z: s.v.z * (0.74 + 0.08 * efecto) };
    s = { t0: s.t0 + t, p: q, v: w, g: G };
  }
  return { tramos, eventos, efecto };
}

export function posicion(tray, t) {
  let s = tray.tramos[0];
  for (const n of tray.tramos) if (n.t0 <= t) s = n;
  return enTramo(s, Math.max(0, t - s.t0));
}

/** A shot from p that lands on `destino` after T seconds, or a bit more if the net is in the way. */
export function tiro(p, destino, T, efecto = 0) {
  const g = G + 1.5 * efecto;
  for (let i = 0, d = T; ; i++, d *= 1.05) {
    const v = {
      x: (destino.x - p.x) / d,
      y: (RADIO - p.y + (g * d * d) / 2) / d,
      z: (destino.z - p.z) / d,
    };
    const tray = volar(p, v, efecto);
    if (i > 24 || tray.eventos[0].tipo !== 'red') return tray;
  }
}

/** A shot that dies half way up the net. */
export function tiroALaRed(p, x) {
  const T = 0.75;
  const y = CANCHA.red * 0.6;
  return volar(p, { x: (x - p.x) / T, y: (y - p.y + (G * T * T) / 2) / T, z: -p.z / T });
}

/** When a good ball is best hit by whoever waits at z = plano, or before if it falls short. */
export function encuentro(tray, plano) {
  const pique = tray.eventos[0].t;
  const s = tray.tramos[1];
  const llega = (plano - s.p.z) / s.v.z;
  const dura = tray.eventos[1].t - pique;
  return pique + (llega > 0 && llega < dura * 0.72 ? llega : dura * 0.6);
}
