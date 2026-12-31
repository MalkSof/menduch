// A body, as every camera game sees it: 13 named points, already mirrored, the way people see
// themselves in a mirror. No DOM needed except to draw, so it can be tested.
//
// { t, ancho, p, quien }: `quien` is 0, or 1 for the player at the right when there are two; `t` in ms of this page's performance.now(); `p` is null when nobody is there.
// Each point is { x, y, z, v }. The unit is the height of the picture for all three axes: x goes
// from 0 to `ancho`, y grows downwards, z is negative towards the camera, v is how visible it is.

/** Name of each point and its number in MediaPipe's list. I: the person's left. D: their right. */
const INDICES = {
  nariz: 0,
  hombroI: 11,
  hombroD: 12,
  codoI: 13,
  codoD: 14,
  manoI: 15,
  manoD: 16,
  caderaI: 23,
  caderaD: 24,
  rodillaI: 25,
  rodillaD: 26,
  tobilloI: 27,
  tobilloD: 28,
};
export const PUNTOS = Object.keys(INDICES);
export const HUESOS = [
  ['hombroI', 'hombroD'],
  ['hombroI', 'codoI'],
  ['codoI', 'manoI'],
  ['hombroD', 'codoD'],
  ['codoD', 'manoD'],
  ['hombroI', 'caderaI'],
  ['hombroD', 'caderaD'],
  ['caderaI', 'caderaD'],
  ['caderaI', 'rodillaI'],
  ['rodillaI', 'tobilloI'],
  ['caderaD', 'rodillaD'],
  ['rodillaD', 'tobilloD'],
];

/** From MediaPipe's 33 points (0 to 1 on each side of the raw picture) to a body. */
export function armarCuerpo(puntos, ancho, t) {
  if (!puntos) return { t, ancho, p: null };
  const p = {};
  for (const n of PUNTOS) {
    const o = puntos[INDICES[n]];
    p[n] = { x: (1 - o.x) * ancho, y: o.y, z: o.z * ancho, v: o.visibility ?? 1 };
  }
  return { t, ancho, p };
}

const OLVIDA = 1500; // ms after which a place is free again
const centro = ({ hombroI: a, hombroD: b }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const lejos = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Where somebody would be by now, had they kept walking: that is how people cross. */
const sigue = (l, t) => {
  const dt = Math.min(400, t - l.t);
  return { x: l.x + l.vx * dt, y: l.y + l.vy * dt };
};
const mover = (l, m, t) => {
  if (!l) return { ...m, t, vx: 0, vy: 0 };
  const dt = Math.max(1, t - l.t);
  const k = Math.min(1, dt / 120);
  return {
    ...m,
    t,
    vx: l.vx + ((m.x - l.x) / dt - l.vx) * k,
    vy: l.vy + ((m.y - l.y) / dt - l.vy) * k,
  };
};

/**
 * Two people in front of the same camera: says who is who, always the same. 0 is the one who
 * started at the left of the screen and 1 the one at the right, also after crossing or while the
 * other cannot be seen.
 */
export class Pareja {
  constructor() {
    this.lugar = [null, null]; // where each one was, and when
  }
  /** `cuerpos`: the ones found in one picture, zero to two or more. Returns two, with `quien`. */
  repartir(cuerpos, ancho, t) {
    const hay = [];
    for (const c of cuerpos) {
      const m = centro(c.p);
      const talla = lejos(c.p.hombroI, c.p.hombroD);
      // The same person found twice.
      if (hay.length < 2 && !hay.some((o) => lejos(o.m, m) < Math.max(talla, o.talla) * 0.5)) {
        hay.push({ c, m, talla });
      }
    }
    this.lugar = this.lugar.map((l) => (l && t - l.t < OLVIDA ? l : null));
    const [a, b] = this.lugar;
    // How far each one would have moved; an empty place takes whoever is on its side.
    const cuesta = ({ m }, i) => {
      if (this.lugar[i]) return lejos(m, sigue(this.lugar[i], t));
      const suyo = m.x < ancho / 2 === (i === 0);
      return a || b ? ancho * 0.4 : suyo ? 0 : ancho;
    };
    let orden = [null, null];
    if (hay.length === 1)
      orden = cuesta(hay[0], 0) <= cuesta(hay[0], 1) ? [hay[0], null] : [null, hay[0]];
    else if (hay.length === 2) {
      const [x, y] = hay;
      if (!a && !b) orden = x.m.x < y.m.x ? [x, y] : [y, x];
      else orden = cuesta(x, 0) + cuesta(y, 1) <= cuesta(y, 0) + cuesta(x, 1) ? [x, y] : [y, x];
    }
    return orden.map((o, quien) => {
      if (o) this.lugar[quien] = mover(this.lugar[quien], o.m, t);
      return { t, ancho, p: o?.c.p ?? null, quien };
    });
  }
}

// ---------------------------------------------------------------- from the phone to the computer
// The server only relays short lists of numbers, so a whole body travels packed in nine of them,
// 52 bits each: 13 points of 12 + 12 + 8 + 2 bits, then time, width, which player it is and
// whether somebody is there.
const CAMPOS = [
  ['x', 12, (v) => (v + 1) * 1024, (n) => n / 1024 - 1],
  ['y', 12, (v) => (v + 1) * 1024, (n) => n / 1024 - 1],
  ['z', 8, (v) => (v + 2) * 64, (n) => n / 64 - 2],
  ['v', 2, (v) => v * 3, (n) => n / 3],
];
const TROZO = 52n;
const TROZOS = 9;
const VUELTA = 65536; // the time travels in 16 bits

export function empaquetar(c) {
  let todo = 0n;
  const poner = (v, bits) => {
    const n = Math.min(2 ** bits - 1, Math.max(0, Math.round(v) || 0));
    todo = (todo << BigInt(bits)) | BigInt(n);
  };
  for (const n of PUNTOS) {
    for (const [k, bits, a] of CAMPOS) poner(c.p ? a(c.p[n][k]) : 0, bits);
  }
  poner(Math.round(c.t) % VUELTA, 16);
  poner(c.ancho * 64, 8);
  poner(c.quien ?? 0, 1);
  poner(c.p ? 1 : 0, 1);
  const r = [];
  for (let i = 0; i < TROZOS; i++) {
    r.push(Number(todo & ((1n << TROZO) - 1n)));
    todo >>= TROZO;
  }
  return r;
}
/** `t` comes back as the phone's time, modulo 65536: see `Reloj`. */
export function desempaquetar(d) {
  let todo = 0n;
  for (let i = TROZOS - 1; i >= 0; i--) todo = (todo << TROZO) | BigInt(d[i]);
  const sacar = (bits) => {
    const n = Number(todo & ((1n << BigInt(bits)) - 1n));
    todo >>= BigInt(bits);
    return n;
  };
  const hay = sacar(1) === 1;
  const quien = sacar(1);
  const ancho = sacar(8) / 64;
  const t = sacar(16);
  const p = {};
  for (const n of PUNTOS.toReversed()) {
    const o = (p[n] = {});
    for (const [k, bits, , de] of CAMPOS.toReversed()) o[k] = de(sacar(bits));
  }
  return { t, ancho, p: hay ? p : null, quien };
}

/**
 * Puts the phone's times on this page's clock. The message that took the least says how far apart
 * both clocks are, so a late message does not look like a slow movement.
 */
export class Reloj {
  constructor() {
    this.dif = null;
  }
  /** `t`: the phone's, modulo 65536. `llego`: when it got here. */
  pasar(t, llego) {
    const seguido = this.dif !== null && llego - this.llego < VUELTA / 4;
    this.llego = llego;
    const dif = (((llego - t) % VUELTA) + VUELTA) % VUELTA;
    if (!seguido) this.dif = dif;
    else {
      const mas = ((dif - this.dif + VUELTA * 1.5) % VUELTA) - VUELTA / 2;
      // Creeps up, so that clocks drifting apart are followed.
      this.dif = (this.dif + (mas < 0 ? mas : Math.min(mas, 0.05)) + VUELTA) % VUELTA;
    }
    const tarde = (((dif - this.dif) % VUELTA) + VUELTA) % VUELTA;
    return llego - (tarde > VUELTA / 2 ? 0 : tarde);
  }
}

// ---------------------------------------------------------------- to show it
/** Draws the body over a canvas that covers the whole picture. Does not clear it. */
export function dibujarCuerpo(lienzo, c, color = '#ffd23f') {
  if (!c?.p) return;
  const x = lienzo.getContext('2d');
  const h = lienzo.height;
  // The picture fills the canvas and what does not fit is cut, as with object-fit: cover.
  const e = Math.max(h, lienzo.width / c.ancho);
  const dx = (lienzo.width - c.ancho * e) / 2;
  const dy = (h - e) / 2;
  const { p } = c;
  const ve = (n) => p[n].v > 0.4;
  x.strokeStyle = x.fillStyle = color;
  x.lineWidth = e * 0.016;
  x.lineCap = 'round';
  x.beginPath();
  for (const [a, b] of HUESOS) {
    if (!ve(a) || !ve(b)) continue;
    x.moveTo(p[a].x * e + dx, p[a].y * e + dy);
    x.lineTo(p[b].x * e + dx, p[b].y * e + dy);
  }
  x.stroke();
  const hombros = Math.hypot(p.hombroI.x - p.hombroD.x, p.hombroI.y - p.hombroD.y);
  for (const [n, r] of [
    ['nariz', Math.max(0.03, hombros * 0.3)],
    ['manoI', 0.025],
    ['manoD', 0.025],
  ]) {
    if (!ve(n)) continue;
    x.beginPath();
    x.arc(p[n].x * e + dx, p[n].y * e + dy, r * e, 0, Math.PI * 2);
    if (n === 'nariz') x.stroke();
    else x.fill();
  }
}
