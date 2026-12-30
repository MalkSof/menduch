// The flight of the ball, in metres and seconds. Every stretch between two bounces is a parabola, so
// a whole shot is worked out the moment it is hit: the game knows when the ball will arrive.
// x goes across the table, y up, z along it: the player stands at +z and the machine at -z.

export const MESA = { largo: 2.74, ancho: 1.525, alto: 0.76, red: 0.1525 };
export const RADIO = 0.02;
export const FONDO = 1.55; // where each player meets the ball
const G = 7.2; // a bit floaty: gives people time to swing
const SUELO = MESA.alto + RADIO;

const enTramo = (s, t) => ({
  x: s.p.x + s.v.x * t,
  y: s.p.y + s.v.y * t - (s.g * t * t) / 2,
  z: s.p.z + s.v.z * t,
});
/** When a stretch comes down to height y, or Infinity. */
function caeA(s, y) {
  const d = s.v.y ** 2 + 2 * s.g * (s.p.y - y);
  return d < 0 ? Infinity : (s.v.y + Math.sqrt(d)) / s.g;
}

/** Flies a ball from p with speed v. Returns its stretches and what it touches, in order. */
export function volar(p, v, efecto = 0) {
  const tramos = [];
  const eventos = [];
  let s = { t0: 0, p, v, g: G + 2.4 * efecto };
  let ef = efecto;
  for (let i = 0; i < 6; i++) {
    tramos.push(s);
    const choques = [];
    const tMesa = caeA(s, SUELO);
    const m = enTramo(s, tMesa);
    if (tMesa > 1e-6 && Math.abs(m.x) <= MESA.ancho / 2 && Math.abs(m.z) <= MESA.largo / 2) {
      choques.push({ t: tMesa, tipo: 'mesa' });
    }
    const tRed = s.v.z === 0 ? -1 : -s.p.z / s.v.z;
    if (tRed > 1e-6) {
      const r = enTramo(s, tRed);
      const alto = r.y - MESA.alto;
      if (Math.abs(r.x) < MESA.ancho / 2 + 0.15 && alto > 0 && alto < MESA.red + RADIO) {
        choques.push({ t: tRed, tipo: 'red' });
      }
    }
    choques.push({ t: caeA(s, RADIO), tipo: 'piso' });
    const c = choques.reduce((a, b) => (b.t < a.t ? b : a));
    const q = enTramo(s, c.t);
    const vy = s.v.y - s.g * c.t;
    const t = s.t0 + c.t;
    eventos.push({ t, tipo: c.tipo, lado: q.z > 0 ? 'yo' : 'rival', p: q });
    let w;
    if (c.tipo === 'red') {
      q.z = Math.sign(s.p.z) * RADIO; // drops on the side it came from
      w = { x: s.v.x * 0.25, y: Math.min(0, vy * 0.2), z: -s.v.z * 0.07 };
    } else if (c.tipo === 'mesa') {
      w = { x: s.v.x * 0.9, y: -vy * (0.87 - 0.05 * ef), z: s.v.z * (0.84 + 0.13 * ef) };
    } else w = { x: s.v.x * 0.7, y: -vy * 0.6, z: s.v.z * 0.7 };
    ef *= 0.3;
    s = { t0: t, p: q, v: w, g: G };
  }
  return { tramos, eventos, efecto };
}

export function posicion(tray, t) {
  let s = tray.tramos[0];
  for (const n of tray.tramos) if (n.t0 <= t) s = n;
  return enTramo(s, Math.max(0, t - s.t0));
}

/** A shot from p that lands on `destino` after T seconds. Rises over the net unless `alaRed`. */
export function tiro(p, destino, T, efecto = 0, alaRed = false) {
  const g = G + 2.4 * efecto;
  for (let i = 0, d = T; ; i++, d *= 1.06) {
    const v = {
      x: (destino.x - p.x) / d,
      y: (SUELO - p.y + (g * d * d) / 2) / d,
      z: (destino.z - p.z) / d,
    };
    const tray = volar(p, v, efecto);
    if (alaRed || i > 16 || tray.eventos[0].tipo !== 'red') return tray;
  }
}

/** The height that sends a ball from p into the net. */
export function tiroALaRed(p, x) {
  const T = 0.4;
  const y = MESA.alto + MESA.red * 0.6;
  return volar(p, { x: (x - p.x) / T, y: (y - p.y + (G * T * T) / 2) / T, z: -p.z / T }, 0);
}

/** A serve from p: one bounce on the server's side, then `destino`, T seconds after that bounce. */
export function saque(p, destino, T) {
  for (let i = 0, d = T; ; i++, d *= 1.05) {
    const vy2 = (G * d) / 2;
    const vy1 = vy2 / 0.87;
    const cae = (vy1 - Math.sqrt(Math.max(0, vy1 * vy1 - 2 * G * (p.y - SUELO)))) / G;
    // Where the first bounce goes depends on the speed, and the speed on where it goes.
    let b = { x: p.x, z: p.z * 0.6 };
    for (let k = 0; k < 12; k++) {
      b = {
        x: p.x + ((destino.x - b.x) / d / 0.9) * cae,
        z: p.z + ((destino.z - b.z) / d / 0.84) * cae,
      };
    }
    const v = { x: (b.x - p.x) / cae, y: -(vy1 - G * cae), z: (b.z - p.z) / cae };
    const tray = volar(p, v, 0);
    if (i > 16 || tray.eventos[1].tipo !== 'red') return tray;
  }
}

/** When the ball that bounced at event `i` is best hit by whoever waits at z = plano. */
export function encuentro(tray, i, plano) {
  const pique = tray.eventos[i].t;
  const s = tray.tramos[i + 1];
  const llega = s.v.z === 0 ? Infinity : (plano - s.p.z) / s.v.z;
  const dura = tray.eventos[i + 1].t - pique;
  // A short ball would bounce twice before getting there: go and meet it.
  return pique + (llega > 0 && llega < dura * 0.8 ? llega : dura * 0.55);
}
