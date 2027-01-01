// The dance steps, and the body that does them: numbers only, no DOM and no three.js, so that the
// same step moves the dancer (bailarin.js), is drawn on its card (dibujos.js) and is compared with
// what the camera sees (puntaje.js).
//
// A pose is seen from the front, as in a mirror: I is the left of the screen and D the right, so
// whoever copies it moves the hand that is on that side. Metres, for a body with its hips at 0.86.
//   manoI, manoD: [x, y, z]          pieI, pieD: [x, how high, z]
//   codoI, codoD: where the elbow points
//   cadera: [to a side, down]        torso: [leans to a side, turns, leans forward]

const MANOS = { manoI: [-0.33, 0.98, 0.2], manoD: [0.33, 0.98, 0.2] };
const CODOS = { codoI: [-0.8, -0.5, -0.5], codoD: [0.8, -0.5, -0.5] };
const PIES = { pieI: [-0.15, 0, 0], pieD: [0.15, 0, 0] };
const QUIETO = { ...MANOS, ...CODOS, ...PIES, cadera: [0, 0.06], torso: [0, 0, 0.05] };
const CAMPOS = Object.keys(QUIETO);
/** Hand on the hip, the elbow out. */
const JARRA_I = { manoI: [-0.2, 0.93, 0.08], codoI: [-1, 0, -0.2] };
const JARRA_D = { manoD: [0.2, 0.93, 0.08], codoD: [1, 0, -0.2] };

const pose = (a) => ({ ...QUIETO, ...a });
const gira = ([x, ...r]) => [-x, ...r];
/** The same, to the other side. */
export const espejo = (p) => ({
  manoI: gira(p.manoD),
  manoD: gira(p.manoI),
  codoI: gira(p.codoD),
  codoD: gira(p.codoI),
  pieI: gira(p.pieD),
  pieD: gira(p.pieI),
  cadera: gira(p.cadera),
  torso: [-p.torso[0], -p.torso[1], p.torso[2]],
});
/** First to one side and then to the other. `cuadros`: [[beat, pose], ...]. */
const ambos = (medio, cuadros) => [...cuadros, ...cuadros.map(([t, p]) => [t + medio, espejo(p)])];
const IZQ = { cadera: [-0.13, 0.07], pieI: [-0.34, 0, 0], pieD: [0.1, 0, 0] };
const JUNTA = { cadera: [-0.1, 0.03], pieI: [-0.26, 0, 0], pieD: [-0.02, 0, 0] };
const vuelta = (cx, cy, r, desde, n = 4) =>
  Array.from({ length: n }, (_, i) => {
    const a = desde + (i / n) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

/**
 * `cuadros`: where the body is at each beat; they repeat every `largo` beats. `rebote`: how much the
 * knees give on every beat. `muestra`: the beats drawn on its card.
 */
export const PASOS = {
  ritmo: {
    nombre: 'Seguí el ritmo',
    largo: 4,
    rebote: 0.04,
    muestra: [0],
    cuadros: ambos(2, [
      [0, pose({ cadera: [-0.07, 0.06], torso: [0.05, 0, 0.05], manoI: [-0.3, 1.02, 0.25] })],
    ]),
  },
  costado: {
    nombre: 'Paso al costado',
    largo: 4,
    rebote: 0.03,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          ...IZQ,
          torso: [0.1, 0.25, 0.05],
          manoI: [-0.58, 1.12, 0.15],
          manoD: [-0.12, 1.12, 0.36],
        }),
      ],
      [1, pose({ ...JUNTA, manoI: [-0.36, 0.95, 0.2], manoD: [0.2, 0.95, 0.3] })],
    ]),
  },
  arriba: {
    nombre: 'Brazos arriba',
    largo: 4,
    rebote: 0.035,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          cadera: [0.1, 0.05],
          torso: [0.12, 0, 0],
          manoI: [-0.56, 1.68, 0.06],
          manoD: [0.02, 1.84, 0.06],
        }),
      ],
    ]),
  },
  panuelo: {
    nombre: 'Revoleá el pañuelo',
    largo: 8,
    rebote: 0.035,
    muestra: [0.5],
    cuadros: ambos(
      4,
      [0, 1].flatMap((v) =>
        vuelta(0.36, 1.76, 0.17, 0).map(([x, y], i) => [
          v * 2 + i * 0.5,
          pose({
            ...JARRA_I,
            manoD: [x, y, 0.1],
            cadera: [i < 2 ? -0.1 : 0.06, 0.06],
            torso: [i < 2 ? 0.08 : -0.04, 0, 0.02],
          }),
        ]),
      ),
    ),
  },
  palmas: {
    nombre: 'Palmas arriba',
    largo: 4,
    rebote: 0.04,
    muestra: [0, 1],
    cuadros: ambos(2, [
      [
        0,
        pose({
          manoI: [-0.62, 1.3, 0.1],
          manoD: [0.62, 1.3, 0.1],
          cadera: [-0.06, 0.08],
          pieI: [-0.24, 0, 0],
          pieD: [0.2, 0, 0],
        }),
      ],
      [1, pose({ manoI: [-0.035, 1.72, 0.2], manoD: [0.035, 1.72, 0.2], cadera: [-0.03, 0.02] })],
    ]),
  },
  cielo: {
    nombre: 'Señalá al cielo',
    largo: 8,
    rebote: 0.03,
    muestra: [0, 1],
    cuadros: ambos(
      4,
      [0, 2].flatMap((t) => [
        [
          t,
          pose({
            ...JARRA_I,
            manoD: [-0.14, 0.9, 0.32],
            cadera: [-0.1, 0.1],
            torso: [0.05, -0.3, 0.12],
            pieD: [0.3, 0, 0],
          }),
        ],
        [
          t + 1,
          pose({
            ...JARRA_I,
            manoD: [0.54, 1.72, 0.05],
            cadera: [0.13, 0.04],
            torso: [0.06, 0.25, -0.02],
            pieD: [0.3, 0, 0],
          }),
        ],
      ]),
    ),
  },
  robot: {
    nombre: 'El robot',
    largo: 4,
    rebote: 0.02,
    muestra: [0, 2],
    duro: true,
    cuadros: ambos(2, [
      [
        0,
        pose({
          manoI: [-0.46, 1.56, 0.06],
          codoI: [-0.7, -0.8, 0],
          manoD: [0.46, 1.03, 0.06],
          codoD: [0.7, 0.8, 0],
          cadera: [-0.05, 0.06],
          torso: [0, 0.12, 0],
          pieI: [-0.2, 0, 0],
          pieD: [0.2, 0, 0],
        }),
      ],
    ]),
  },
  flecha: {
    nombre: 'Arco y flecha',
    largo: 4,
    rebote: 0.03,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          manoI: [-0.67, 1.34, 0.05],
          manoD: [0.12, 1.3, 0.16],
          codoD: [1, 0.3, 0],
          cadera: [-0.14, 0.12],
          torso: [0.02, 0.2, 0],
          pieI: [-0.36, 0, 0],
          pieD: [0.2, 0, 0],
        }),
      ],
      [
        1,
        pose({
          manoI: [-0.67, 1.36, 0.05],
          manoD: [0.2, 1.3, 0.14],
          codoD: [1, 0.3, 0],
          cadera: [-0.1, 0.06],
          torso: [0.02, 0.1, 0],
          pieI: [-0.36, 0, 0],
          pieD: [0.2, 0, 0],
        }),
      ],
    ]),
  },
  equis: {
    nombre: 'Cruzá y abrí',
    largo: 4,
    rebote: 0.04,
    muestra: [0, 2],
    cuadros: [
      [
        0,
        pose({
          manoI: [0.14, 1.22, 0.3],
          manoD: [-0.14, 1.22, 0.33],
          cadera: [0, 0.14],
          torso: [0, 0, 0.14],
        }),
      ],
      [
        2,
        pose({
          manoI: [-0.52, 1.7, 0.05],
          manoD: [0.52, 1.7, 0.05],
          cadera: [0, 0.03],
          torso: [0, 0, -0.06],
          pieI: [-0.28, 0, 0],
          pieD: [0.28, 0, 0],
        }),
      ],
    ],
  },
  avion: {
    nombre: 'El avión',
    largo: 4,
    rebote: 0.03,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          manoI: [-0.6, 1.02, 0.05],
          manoD: [0.6, 1.58, 0.05],
          cadera: [-0.08, 0.07],
          torso: [0.24, 0, 0.02],
          pieI: [-0.26, 0, 0],
          pieD: [0.26, 0, 0],
        }),
      ],
    ]),
  },
  molinete: {
    nombre: 'Enrollá los brazos',
    largo: 8,
    rebote: 0.035,
    muestra: [0, 1],
    cuadros: ambos(
      4,
      [0, 1, 2, 3].flatMap((t) =>
        [0, 0.5].map((m) => {
          const s = m ? -1 : 1;
          return [
            t + m,
            pose({
              manoI: [-0.2, 1.24 + s * 0.13, 0.32 - s * 0.03],
              manoD: [-0.06, 1.24 - s * 0.13, 0.32 + s * 0.03],
              codoI: [-1, -0.2, 0],
              codoD: [1, -0.2, 0],
              cadera: [-0.12, 0.08],
              torso: [0.04, 0.25, 0.08],
              pieI: [-0.28, 0, 0],
              pieD: [0.12, 0, 0],
            }),
          ];
        }),
      ),
    ),
  },
  tunga: {
    nombre: 'Tunga tunga',
    largo: 4,
    rebote: 0.05,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          ...IZQ,
          manoI: [-0.36, 1.58, 0.2],
          manoD: [0.34, 0.98, 0.25],
          torso: [0.1, 0.12, 0.06],
        }),
      ],
      [
        1,
        pose({
          ...JUNTA,
          manoI: [-0.34, 1.42, 0.22],
          manoD: [0.34, 1.06, 0.25],
          torso: [0.04, 0.06, 0.06],
        }),
      ],
    ]),
  },
  rodillas: {
    nombre: 'Rodilla arriba',
    largo: 4,
    rebote: 0.03,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          ...JARRA_I,
          manoD: [0.34, 1.78, 0.1],
          pieI: [-0.15, 0.36, 0.1],
          pieD: [0.08, 0, 0],
          cadera: [0.08, 0.02],
          torso: [-0.08, 0, 0],
        }),
      ],
      [1, pose({ ...JARRA_I, manoD: [0.4, 1.2, 0.2], cadera: [0, 0.09] })],
    ]),
  },
  patada: {
    nombre: 'La patada',
    largo: 4,
    rebote: 0.03,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          manoI: [-0.6, 1.2, 0.1],
          manoD: [0.6, 1.2, 0.1],
          pieI: [-0.4, 0.5, 0.42],
          pieD: [0.07, 0, 0],
          cadera: [0.08, 0.01],
          torso: [-0.1, 0, -0.1],
        }),
      ],
      [1, pose({ ...JARRA_I, ...JARRA_D, cadera: [0, 0.1], torso: [0, 0, 0.08] })],
    ]),
  },
  pollera: {
    nombre: 'Mové la pollera',
    largo: 4,
    rebote: 0.035,
    muestra: [0, 2],
    cuadros: ambos(2, [
      [
        0,
        pose({
          manoI: [-0.58, 0.96, 0.2],
          manoD: [0.5, 1.56, 0.12],
          cadera: [-0.12, 0.08],
          torso: [0.14, 0.2, 0.05],
          pieI: [-0.28, 0, 0],
          pieD: [0.16, 0, 0],
        }),
      ],
    ]),
  },
  final: {
    nombre: '¡Pose final!',
    largo: 8,
    rebote: 0,
    muestra: [2],
    cuadros: [
      [0, pose({ manoI: [-0.3, 1.1, 0.3], manoD: [0.3, 1.1, 0.3], cadera: [0, 0.14] })],
      ...[1.5, 7].map((t) => [
        t,
        pose({
          ...JARRA_I,
          manoD: [0.52, 1.74, 0.06],
          cadera: [0.13, 0.06],
          torso: [-0.06, 0.15, -0.05],
          pieI: [-0.34, 0, 0.05],
          pieD: [0.16, 0, 0],
        }),
      ]),
    ],
  },
};

export const GRUPO = 8; // beats that each step lasts in a song

const suave = (u) => u * u * (3 - 2 * u);
const mezcla = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** A whole song: one step after the other, each reached right on its beat. */
export class Coreo {
  /** @param {string[]} pasos one of PASOS for every eight beats */
  constructor(pasos) {
    this.pasos = pasos;
    this.tiempos = pasos.length * GRUPO;
    this.cuadros = pasos.flatMap((n, g) => {
      const { largo, cuadros } = PASOS[n];
      const veces = GRUPO / largo;
      return Array.from({ length: veces }, (_, v) =>
        cuadros.map(([t, p]) => ({ t: g * GRUPO + v * largo + t, p, n })),
      ).flat();
    });
  }
  /** Which step goes at a beat. */
  paso(t) {
    return this.pasos[Math.min(this.pasos.length - 1, Math.max(0, Math.floor(t / GRUPO)))];
  }
  /** The pose at a beat, that need not be a whole one. */
  pose(t) {
    const { cuadros } = this;
    let a = 0;
    let b = cuadros.length - 1;
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (cuadros[m].t <= t) a = m;
      else b = m - 1;
    }
    const de = cuadros[a];
    const hacia = cuadros[a + 1] ?? de;
    const dura = hacia.t - de.t || 1;
    const { duro } = PASOS[de.n];
    // Stays a little where it got to, and then goes: that is what makes the beat be seen.
    const queda = duro ? 0.5 : dura > 0.9 ? 0.22 : 0;
    const u = Math.min(1, Math.max(0, ((t - de.t) / dura - queda) / (1 - queda)));
    const k = suave(u);
    const r = {};
    for (const c of CAMPOS) r[c] = mezcla(de.p[c], hacia.p[c], k);
    for (const c of ['pieI', 'pieD']) {
      // A foot that changes place leaves the floor.
      const lejos = Math.abs(de.p[c][0] - hacia.p[c][0]);
      r[c][1] += Math.sin(Math.PI * k) * Math.min(0.06, lejos * 0.4);
    }
    const rebote = PASOS[de.n].rebote;
    r.cadera[1] += rebote * (0.5 + 0.5 * Math.cos(t * Math.PI * 2));
    return r;
  }
}

// ---------------------------------------------------------------- the joints of a pose
const BRAZO = [0.27, 0.25];
const PIERNA = [0.42, 0.42];
export const LARGO_BRAZO = BRAZO[0] + BRAZO[1];
export const CADERA = 0.86;
const TRONCO = 0.44; // from the hips to the shoulders
const MEDIO = 0.175; // half of the shoulders

const punto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mas = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unidad = (a) => {
  const l = Math.hypot(...a) || 1;
  return a.map((v) => v / l);
};
/** The joint in the middle and the end, that comes closer when it is out of reach. */
function doblar(ini, fin, [a, b], polo) {
  const v = mas(fin, ini, -1);
  const l = Math.min(a + b - 0.004, Math.max(Math.abs(a - b) + 0.01, Math.hypot(...v)));
  const d = unidad(v);
  const k = (a * a - b * b + l * l) / (2 * l);
  const lado = unidad(mas(polo, d, -punto(polo, d)));
  return [mas(mas(ini, d, k), lado, Math.sqrt(Math.max(0, a * a - k * k))), mas(ini, d, l)];
}
/** A point of the trunk, turned as three.js does with 'YXZ'. */
function enTorso([lado, giro, adelante], [x, y, z]) {
  const [x1, y1] = [
    x * Math.cos(lado) - y * Math.sin(lado),
    x * Math.sin(lado) + y * Math.cos(lado),
  ];
  const [y2, z2] = [
    y1 * Math.cos(adelante) - z * Math.sin(adelante),
    y1 * Math.sin(adelante) + z * Math.cos(adelante),
  ];
  return [
    x1 * Math.cos(giro) + z2 * Math.sin(giro),
    y2,
    -x1 * Math.sin(giro) + z2 * Math.cos(giro),
  ];
}

/** Every joint of a pose, with the names of camara/cuerpo.js. Metres, y up, +z to whoever looks. */
export function esqueleto(p) {
  const base = [p.cadera[0], CADERA - p.cadera[1], 0];
  const r = { nariz: mas(base, enTorso(p.torso, [0, 0.7, 0.11])) };
  for (const [k, l] of [
    ['I', -1],
    ['D', 1],
  ]) {
    const h = mas(base, enTorso(p.torso, [l * MEDIO, TRONCO, 0]));
    const [codo, mano] = doblar(h, p[`mano${k}`], BRAZO, p[`codo${k}`]);
    const c = mas(base, [l * 0.085, -0.02, 0]);
    const [x, y, z] = p[`pie${k}`];
    const [rodilla, tobillo] = doblar(c, [x, y + 0.075, z - 0.02], PIERNA, [l * 0.25, 0, 1]);
    Object.assign(r, {
      [`hombro${k}`]: h,
      [`codo${k}`]: codo,
      [`mano${k}`]: mano,
      [`cadera${k}`]: c,
      [`rodilla${k}`]: rodilla,
      [`tobillo${k}`]: tobillo,
    });
  }
  return r;
}
/** Somebody at rest. */
export const parado = () => structuredClone(QUIETO);
