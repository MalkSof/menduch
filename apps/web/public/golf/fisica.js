// The ball: it flies, bounces, rolls and drops. A shot is worked out whole before it is shown.
import { suelo } from './hoyos.js';

const G = 9.8;
export const PASO = 1 / 60;
/** `alcance`: metres through the air with a full swing. `sube`: angle it leaves with. */
export const PALOS = [
  { nombre: 'Approach', alcance: 26, sube: 0.8 },
  { nombre: 'Sand wedge', alcance: 62, sube: 0.88 },
  { nombre: 'Hierro 9', alcance: 112, sube: 0.74 },
  { nombre: 'Hierro 5', alcance: 160, sube: 0.6 },
  { nombre: 'Madera 1', alcance: 215, sube: 0.46 },
];
export const PUTTER = { nombre: 'Putter', corto: true };
const PUTT = 7.4; // m/s with a full swing
const FRENA = { green: 1.1, corto: 3.6, pasto: 9, arena: 40 };
const REBOTE = { green: [0.32, 0.4], corto: [0.38, 0.66], pasto: [0.22, 0.45], arena: [0, 0.12] };
/** A wide and patient hole: this is a party game. */
export const BOCA = 0.24;
const COPA = 20; // no tree is taller
const CAE = 2.7; // m/s: faster than this it jumps over
const ABRE = { corto: 0.07, largo: 0.24 }; // rad off line with the worst swing

/**
 * @param {{ desde: {x: number, z: number}, rumbo: number, palo: any, fuerza: number, desvio?: number }} o
 * `rumbo`: radians to the right of -z.
 */
export function simular(h, { desde, rumbo, palo, fuerza, desvio = 0 }) {
  const puntos = [];
  const eventos = [];
  let { x, z } = desde;
  let y = 0;
  let [vx, vy, vz] = [0, 0, 0];
  let curva = 0;
  let rueda = !!palo.corto;
  // Off-line shots start half way there and bend the rest.
  const r = rumbo + desvio * (palo.corto ? ABRE.corto : ABRE.largo * 0.5);
  if (rueda) {
    const v = fuerza * PUTT;
    vx = Math.sin(r) * v;
    vz = -Math.cos(r) * v;
  } else {
    const alcance = Math.max(1, palo.alcance * fuerza);
    const v = Math.sqrt((alcance * G) / Math.sin(2 * palo.sube));
    const plano = v * Math.cos(palo.sube);
    vy = v * Math.sin(palo.sube);
    vx = Math.sin(r) * plano;
    vz = -Math.cos(r) * plano;
    const dura = (2 * vy) / G;
    curva = (2 * alcance * desvio * ABRE.largo * 0.5) / dura ** 2;
  }
  const [hx, hz] = h.hoyo;
  const tocados = new Set();
  const lado = { x: Math.cos(r), z: Math.sin(r) };
  let fin = 'quieta';

  puntos.push([x, y, z]);
  for (let i = 1; i < 60 * 30; i++) {
    if (rueda) {
      const v = Math.hypot(vx, vz);
      const s = suelo(h, x, z);
      const queda = v - (FRENA[s] ?? FRENA.pasto) * PASO;
      if (queda <= 0.02) break;
      vx *= queda / v;
      vz *= queda / v;
    } else {
      vx += lado.x * curva * PASO;
      vz += lado.z * curva * PASO;
      vy -= G * PASO;
      y += vy * PASO;
    }
    x += vx * PASO;
    z += vz * PASO;
    if (y > 0 && y < COPA) {
      for (const a of h.arboles) {
        const dx = x - a[0];
        const dz = z - a[1];
        const copa = a[2] * 0.85;
        if (dx * dx + dz * dz > copa * copa) continue;
        if (y > a[3] || y < a[3] * 0.22 || tocados.has(a)) continue;
        tocados.add(a);
        eventos.push({ i, tipo: 'hojas' });
        vx *= 0.18;
        vz *= 0.18;
        vy = Math.min(vy, 0);
        curva = 0;
      }
    }
    if (y <= 0) {
      y = 0;
      const s = suelo(h, x, z);
      if (s === 'agua' || s === 'afuera') {
        fin = s;
        eventos.push({ i, tipo: s });
        puntos.push([x, y, z]);
        break;
      }
      if (!rueda) {
        const [salta, sigue] = REBOTE[s];
        eventos.push({ i, tipo: 'pique', suelo: s });
        curva = 0;
        vy = -vy * salta;
        vx *= sigue;
        vz *= sigue;
        if (vy < 1.1) {
          rueda = true;
          vy = 0;
          if (s === 'green') {
            // Shots come in with backspin and bite.
            vx *= 0.4;
            vz *= 0.4;
          }
        }
      }
    }
    puntos.push([x, y, z]);
    if (y < 0.12 && Math.hypot(x - hx, z - hz) < BOCA && Math.hypot(vx, vz) < CAE) {
      fin = 'hoyo';
      eventos.push({ i, tipo: 'hoyo' });
      puntos.push([hx, 0, hz]);
      break;
    }
  }
  return { puntos, eventos, fin, donde: { x, z } };
}

const hasta = (a, x, z) => Math.hypot(x - a.x, z - a.z);

/** Where to aim: the hole if it can be reached, or else the furthest point of the fairway. */
export function blanco(h, desde) {
  const [hx, hz] = h.hoyo;
  const maximo = PALOS.at(-1).alcance * 0.88;
  if (hasta(desde, hx, hz) <= maximo) return { x: hx, z: hz, esHoyo: true };
  let mejor = null;
  for (let i = 1; i < h.camino.length; i++) {
    const [ax, az] = h.camino[i - 1];
    const [bx, bz] = h.camino[i];
    for (let k = 0; k <= 1; k += 0.05) {
      const p = { x: ax + (bx - ax) * k, z: az + (bz - az) * k };
      if (hasta(desde, p.x, p.z) > maximo || suelo(h, p.x, p.z) !== 'corto') continue;
      mejor = p; // they come in order: the last one is the closest to the green
    }
  }
  return { ...(mejor ?? { x: hx, z: hz }), esHoyo: false };
}

/** The club for that distance: one that gets there without a full swing. */
export function elegirPalo(h, desde, lejos) {
  if (suelo(h, desde.x, desde.z) === 'green') return PUTTER;
  return PALOS.find((p) => p.alcance * 0.88 >= lejos) ?? PALOS.at(-1);
}

/** The share of a full swing that leaves the ball closest to the target. */
export function fuerzaIdeal(h, { desde, rumbo, palo, lejos }) {
  if (palo.corto) {
    // Enough to go half a metre past it: a putt that falls short never drops.
    return Math.min(1, Math.sqrt(2 * FRENA.green * (lejos + 0.5)) / PUTT);
  }
  const meta = { x: desde.x + Math.sin(rumbo) * lejos, z: desde.z - Math.cos(rumbo) * lejos };
  let mejor = { d: Infinity, f: Math.min(1, lejos / palo.alcance) };
  const probar = (f) => {
    const s = simular(h, { desde, rumbo, palo, fuerza: f });
    if (s.fin === 'agua' || s.fin === 'afuera') return;
    const d = hasta(meta, s.donde.x, s.donde.z);
    if (d < mejor.d) mejor = { d, f };
  };
  for (let f = 0.1; f <= 1; f += 0.04) probar(f);
  const { f } = mejor;
  for (const e of [-0.02, -0.01, 0.01, 0.02]) probar(Math.min(1, f + e));
  return mejor.f;
}

/** Near the mark counts as almost on it; further off, the miss is forgiven a little. */
export function ayudar(fuerza, ideal) {
  const e = fuerza - ideal;
  return ideal + Math.sign(e) * Math.max(Math.abs(e) * 0.25, Math.abs(e) - 0.045);
}
