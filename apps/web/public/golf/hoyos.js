// The course. Metres; the tee is at 0,0 and the hole lies towards -z, with x growing to the right.
// `camino` is the middle of the fairway, from the tee to the green. Ellipses are [x, z, rx, rz].

const HOYOS = [
  {
    nombre: 'La largada',
    par: 3,
    camino: [
      [0, 0],
      [0, -95],
    ],
    green: [0, -97, 13, 12],
    hoyo: [2, -98],
    arena: [[-17, -90, 5, 7]],
    agua: [],
    isla: null,
  },
  {
    nombre: 'La laguna',
    par: 3,
    camino: [
      [0, 0],
      [6, -132],
    ],
    green: [6, -134, 14, 12],
    hoyo: [9, -136],
    arena: [
      [24, -128, 5, 6],
      [-11, -140, 4, 6],
    ],
    agua: [[0, -78, 46, 20]],
    isla: null,
  },
  {
    nombre: 'El codo',
    par: 4,
    camino: [
      [0, 0],
      [0, -180],
      [22, -212],
      [96, -272],
    ],
    green: [100, -275, 14, 13],
    hoyo: [103, -278],
    arena: [
      [-13, -200, 7, 10],
      [82, -284, 6, 5],
      [102, -256, 7, 4],
    ],
    agua: [],
    isla: null,
  },
  {
    nombre: 'La isla',
    par: 3,
    camino: [
      [0, 0],
      [0, -112],
    ],
    green: [0, -112, 13, 12],
    hoyo: [-3, -114],
    arena: [],
    agua: [[0, -108, 49, 46]],
    isla: [0, -112, 23, 22],
  },
  {
    nombre: 'El largo',
    par: 5,
    camino: [
      [0, 0],
      [-14, -150],
      [6, -300],
      [44, -425],
    ],
    green: [46, -430, 15, 13],
    hoyo: [43, -434],
    arena: [
      [-34, -185, 6, 11],
      [24, -290, 5, 9],
      [28, -424, 5, 7],
      [63, -420, 4, 7],
    ],
    agua: [[-20, -352, 20, 13]],
    isla: null,
  },
];

export const ANCHO = 17; // half the width of the fairway
export const BORDE = 50; // from the middle of the fairway: further than this is out of bounds
const TEE = [0, 0, 3.4, 3.4];

/** Around 0 at the edge of the ellipse, negative inside; roughly in metres. */
export const orilla = ([cx, cz, rx, rz], x, z) =>
  (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);

export function alCamino(camino, x, z) {
  let d = Infinity;
  for (let i = 1; i < camino.length; i++) {
    const [ax, az] = camino[i - 1];
    const [bx, bz] = camino[i];
    const [vx, vz] = [bx - ax, bz - az];
    const k = Math.min(1, Math.max(0, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
    d = Math.min(d, Math.hypot(x - ax - vx * k, z - az - vz * k));
  }
  return d;
}

/** What the ball is lying on. */
export function suelo(h, x, z) {
  if (orilla(h.green, x, z) < 0) return 'green';
  if (h.arena.some((e) => orilla(e, x, z) < 0)) return 'arena';
  if (h.isla && orilla(h.isla, x, z) < 0) return 'corto';
  if (h.agua.some((e) => orilla(e, x, z) < 0)) return 'agua';
  if (orilla(TEE, x, z) < 0) return 'corto';
  const d = alCamino(h.camino, x, z);
  if (d < ANCHO) return 'corto';
  return d < BORDE ? 'pasto' : 'afuera';
}

const entre = (a, b, v) => {
  const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/**
 * Height of the ground. It is only for show: the ball rolls as if it were flat, which is what makes
 * the game easy to read, so where it is played the slopes are gentle and the green has none.
 */
export function alto(h, x, z) {
  const d = alCamino(h.camino, x, z);
  let llano = Math.min(entre(2, 26, orilla(h.green, x, z)), entre(4, 30, Math.hypot(x, z)));
  for (const e of [...h.agua, ...h.arena]) llano = Math.min(llano, entre(1, 14, orilla(e, x, z)));
  const lomas = (Math.sin(x * 0.045 + 1) + Math.sin(z * 0.038) + Math.sin((x - z) * 0.03)) * 0.45;
  const lejos = entre(34, 120, d) * (7 + 5 * Math.sin(x * 0.021 + 2) * Math.sin(z * 0.017 + 1));
  return llano * lomas + lejos;
}

/** Where the club house stands: behind the green, a bit to the side. */
export function casaDe(h) {
  const [ax, az] = h.camino.at(-2);
  const [bx, bz] = h.camino.at(-1);
  const l = Math.hypot(bx - ax, bz - az);
  const [dx, dz] = [(bx - ax) / l, (bz - az) / l];
  return { x: bx + dx * 78 - dz * 16, z: bz + dz * 78 + dx * 16, dx, dz };
}

function azar(semilla) {
  let s = semilla;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** [x, z, radius of the crown, height, kind] */
function plantar(h, semilla) {
  const r = azar(semilla);
  const casa = casaDe(h);
  const zs = h.camino.map((c) => c[1]);
  const xs = h.camino.map((c) => c[0]);
  const [x0, x1] = [Math.min(...xs) - 95, Math.max(...xs) + 95];
  const [z0, z1] = [Math.min(...zs) - 110, 30];
  const out = [];
  for (let i = 0; i < 2600 && out.length < 330; i++) {
    const x = x0 + r() * (x1 - x0);
    const z = z0 + r() * (z1 - z0);
    const grupo = Math.sin(x * 0.07 + semilla) + Math.sin(z * 0.06 - semilla) + r() * 1.6;
    const tipo = Math.floor(r() * 3);
    const talla = 0.75 + r() * 0.6;
    const d = alCamino(h.camino, x, z);
    if (d < ANCHO + 9 || (d < BORDE && grupo < 1.1) || grupo < 0) continue;
    // Behind the tee is where the camera stands.
    if (z > -12 && Math.abs(x) < 30) continue;
    if ([h.green, ...h.agua, ...h.arena].some((e) => orilla(e, x, z) < 7)) continue;
    // Nothing between the green and the club house.
    const [cx, cz] = [x - casa.x, z - casa.z];
    const frente = -(cx * casa.dx + cz * casa.dz);
    const costado = Math.abs(cz * casa.dx - cx * casa.dz);
    if (frente > -9 && frente < 62 && costado < 17) continue;
    const [radio, altura] = [
      [2.6, 14],
      [2.3, 9],
      [4.6, 8],
    ][tipo];
    if (out.some((o) => Math.hypot(o[0] - x, o[1] - z) < o[2] + radio * talla)) continue;
    out.push([x, z, radio * talla, altura * talla, tipo]);
  }
  return out;
}

export const CANCHA = HOYOS.map((h, i) => ({ ...h, arboles: plantar(h, 77 + i * 131) }));
export const PAR = CANCHA.reduce((s, h) => s + h.par, 0);
