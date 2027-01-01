// A dance with a friend who is somewhere else: what each device tells the other. Each one plays its
// own music and scores its own dancer; only the pose and the points travel, never the picture. No
// DOM, so that it can be tested.
import { parado } from './pasos.js';

const lim = (v, a, b) => Math.min(b, Math.max(a, v));
// Six numbers of 8 bits go in each one that travels: from -1 m to 2.18 m.
const GRUPOS = [
  [
    ['manoI', 3],
    ['manoD', 3],
  ],
  [
    ['codoI', 3],
    ['codoD', 3],
  ],
  [
    ['pieI', 3],
    ['pieD', 3],
  ],
  [
    ['cadera', 2],
    ['torso', 3],
  ],
];
const meter = (v) => Math.round(lim((v + 1) * 80, 0, 255));
export function empacar(pose) {
  return GRUPOS.map((g) =>
    g.flatMap(([k, n]) => pose[k].slice(0, n)).reduce((s, v) => s * 256 + meter(v), 0),
  );
}
export function desempacar(numeros) {
  const pose = parado();
  GRUPOS.forEach((g, i) => {
    let resto = numeros[i];
    for (const [k, n] of g.toReversed()) {
      const v = [];
      for (let j = 0; j < n; j++) {
        v.unshift((resto % 256) / 80 - 1);
        resto = Math.floor(resto / 256);
      }
      pose[k] = v;
    }
  });
  return pose;
}

const AJENO = 1.5; // seconds of the friend being in another dance before going back to wait

export class Lejos {
  tema = -1; // the song: whoever invites chooses it
  partida = 0; // the number of this dance
  quiere = false; // ready for the next one
  parado = false;
  t = 0; // second of the song
  puntos = 0;
  marcas = 0;
  q = 0; // how the last mark went
  pose = parado();
  suyo = null; // the friend's, the same things
  ajeno = 0;
  /** @param {{ invita: boolean, empieza: (t: number) => void, corta: () => void, tema?: (i: number) => void }} a */
  constructor(a) {
    this.a = a;
  }
  contar() {
    return [
      (this.tema + 1) * 10_000 + this.partida * 10 + this.quiere * 2 + this.parado * 1,
      Math.round((this.t + 100) * 1000),
      this.puntos * 100_000 + this.marcas * 1000 + Math.round(this.q * 100),
      ...empacar(this.pose),
    ];
  }
  /** What came from the friend. `jugando`: whether a dance is going on here; `ahora` in seconds. */
  llega([cual, t, va, ...pose], jugando, ahora) {
    const s = (this.suyo = {
      tema: Math.floor(cual / 10_000) - 1,
      partida: Math.floor((cual % 10_000) / 10),
      quiere: cual % 10 >= 2,
      parado: cual % 2 === 1,
      t: t / 1000 - 100,
      puntos: Math.floor(va / 100_000),
      marcas: Math.floor((va % 100_000) / 1000),
      q: (va % 1000) / 100,
      pose: desempacar(pose),
    });
    const { invita } = this.a;
    if (!invita && s.tema >= 0 && s.tema !== this.tema) {
      this.tema = s.tema;
      this.a.tema?.(s.tema);
    }
    if (this.quiere && invita && s.quiere) this.empezar(Math.max(this.partida, s.partida) + 1, -2);
    else if (this.quiere && !invita && s.partida > this.partida && !s.quiere && s.t < 2) {
      this.empezar(s.partida, s.t + 0.06);
    } else if (jugando && s.partida !== this.partida) {
      // Either the news has not got there yet, or they came back from scratch.
      this.ajeno ||= ahora;
      if (ahora - this.ajeno > AJENO) {
        this.ajeno = 0;
        this.a.corta();
      }
    } else this.ajeno = 0;
  }
  empezar(partida, t) {
    Object.assign(this, { partida, t, quiere: false, parado: false, puntos: 0, marcas: 0, q: 0 });
    this.ajeno = 0;
    if (this.suyo) Object.assign(this.suyo, { puntos: 0, marcas: 0, q: 0, parado: false });
    this.a.empieza(t);
  }
}
