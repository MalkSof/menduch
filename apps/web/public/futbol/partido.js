// The match: one heads the ball, the other saves, and then they swap. Five each, and then one more
// each until somebody is ahead. No DOM and no clock of its own, so it can be tested.
//
// Two sides, 'yo' and 'rival'. Each one is a person in front of this screen, the machine, or a
// friend on another device. With a friend, each device decides what its own player does: the one who
// heads says where the ball goes and the one who saves says whether it went in, so a slow
// connection never spoils a save.
//
// Metres. The goal is at z = 0; whoever heads stands at z = 6.9 looking at it, with +x at their right.

export const MEDIO = 2.5; // half of the goal
export const ALTO = 2.1;
export const CABEZA = { x: 0, y: 1.72, z: 6.25 }; // where the cross meets the head
export const GUANTES_Z = 0.45;
export const TIROS = 5; // each
const PREVIA = 2.4;
const RESULTADO = 2.3;
const PRONTO = 0.45; // seconds before the ball gets there that a header already counts
const TARDE = 0.38; // and after
const AJENOS = 60; // messages, about three seconds: more than any connection takes
const POSTE = 0.1;
const LADO_Y = 1.1; // height of a keeper's hands while waiting
export const QUE = ['', 'gol', 'atajada', 'afuera', 'palo', 'paso'];

/**
 * `centro`: how long the cross takes. `arquero`: speed, reaction and how often they guess wrong.
 * `tiro`: how long their headers take and how far from the middle they go. `guante`: how far from a
 * hand the ball is still saved.
 */
export const RIVALES = [
  {
    id: 'tero',
    nombre: 'El Tero',
    nivel: 'Fácil',
    centro: 2.3,
    arquero: { v: 2.4, r: 0.34, yerra: 0.3 },
    tiro: { dura: 1.6, abre: 0.62, sale: 0.12 },
    guante: 0.66,
  },
  {
    id: 'rulo',
    nombre: 'La Rulo',
    nivel: 'Normal',
    centro: 1.95,
    arquero: { v: 2.5, r: 0.27, yerra: 0.32 },
    tiro: { dura: 1.22, abre: 0.8, sale: 0.1 },
    guante: 0.56,
  },
  {
    id: 'muro',
    nombre: 'El Muro',
    nivel: 'Difícil',
    centro: 1.65,
    arquero: { v: 2.6, r: 0.2, yerra: 0.27 },
    tiro: { dura: 0.92, abre: 0.92, sale: 0.07 },
    guante: 0.48,
  },
];
/** Between two people. */
export const ENTRE_AMIGOS = { centro: 2.1, guante: 0.55 };

const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const mezcla = (a, b, k) => a + (b - a) * k;
export const otro = (q) => (q === 'yo' ? 'rival' : 'yo');
const quietos = () => [
  { x: -0.4, y: LADO_Y },
  { x: 0.4, y: LADO_Y },
];

/** What a ball that nobody touches does at (x, y) of the goal. */
export function destino(x, y) {
  const a = Math.abs(x);
  if (Math.abs(a - MEDIO) < POSTE && y < ALTO + POSTE) return 'palo';
  if (Math.abs(y - ALTO) < POSTE && a < MEDIO) return 'palo';
  return a < MEDIO && y < ALTO ? 'gol' : 'afuera';
}

export class Partido {
  /**
   * @param {{ contra: 'maquina' | 'juntos' | 'lejos', nivel?: any, empieza?: 'yo' | 'rival',
   *   avisar?: (que: string, d?: any) => void, azar?: () => number }} o
   */
  constructor({
    contra,
    nivel = ENTRE_AMIGOS,
    empieza = 'yo',
    avisar = () => {},
    azar = Math.random,
  }) {
    Object.assign(this, { contra, nivel, empieza, azar });
    this.avisar = () => {}; // nothing to tell until somebody has the match
    this.pide = this.suPide = this.partida = 0;
    this.parado = this.suParado = false;
    this.nuevo(contra === 'lejos' ? 0 : 1);
    this.avisar = avisar;
  }
  nuevo(partida) {
    this.partida = partida;
    this.ajenos = 0;
    this.turno = 0;
    this.hechos = { yo: [], rival: [] }; // how each header ended
    this.guantes = { yo: quietos(), rival: quietos() };
    this.ladea = { yo: 0, rival: 0 }; // heads, from -1 to 1
    this.suyo = { turno: 0, fase: 0, t: 0, tiro: null, res: null };
    this.ultimoTiro = this.ultimoRes = null; // mine, for the friend
    this.cuenta = { atajadas: 0 };
    this.ganador = null;
    this.entrar('previa');
  }
  get tirador() {
    return this.turno % 2 ? otro(this.empieza) : this.empieza;
  }
  get arquero() {
    return otro(this.tirador);
  }
  get jugando() {
    return this.partida > 0;
  }
  /** Whether a person in front of this screen moves that side. */
  esDeAca(q) {
    return q === 'yo' || this.contra === 'juntos';
  }
  goles(q) {
    return this.hechos[q].filter((h) => h === 'gol').length;
  }

  // -------------------------------------------------------------- what people do
  /**
   * A header. `dir`: -1 to 1, their left to their right. `alto`: 0 low, 1 high. `edad`: seconds
   * since it happened. Says 'pronto' if the ball is still far, or true if it counts.
   */
  cabecear(quien, { dir, alto, edad = 0 }) {
    if (!this.jugando || this.fase !== 'centro' || quien !== this.tirador) return false;
    const d = this.t - edad - this.nivel.centro;
    if (d < -PRONTO) return 'pronto';
    const calidad = lim(1 - (Math.abs(d) - 0.12) / 0.36, 0, 1);
    // Leaning back first and then heading are two moves: the last one before the ball counts.
    this.toque = { dir: lim(dir, -1, 1), alto: lim(alto, 0, 1), calidad };
    if (this.t >= this.nivel.centro) this.patear();
    return true;
  }
  patear() {
    const { dir, alto, calidad } = this.toque;
    const falla = (1 - calidad) * (this.azar() * 2 - 1);
    const base = this.contra === 'maquina' ? 1.05 : 1.3;
    this.tirar({
      x: dir * MEDIO * 0.84 + falla * 1.2,
      y: Math.max(0.15, 0.35 + alto * 1.4 + falla * 0.7),
      dura: base - 0.3 * calidad,
      calidad,
    });
  }
  /** `t` is null when nobody got to the ball. */
  tirar(t) {
    this.tiro = t;
    if (this.contra === 'lejos' && this.tirador === 'yo') {
      this.ultimoTiro = { turno: this.turno, ...(t ?? { x: 0, y: 0, dura: 0 }) };
    }
    if (!t) return this.terminar('paso');
    // A header that arrives late from the friend still starts at their head.
    this.desde = this.t < this.nivel.centro * 0.9 ? CABEZA : this.bola();
    if (this.contra === 'maquina' && this.arquero === 'rival') this.pensar(t);
    this.entrar('vuelo');
    this.avisar('cabezazo', { quien: this.tirador, ...t });
  }
  /** The machine's keeper chooses where to go. */
  pensar({ x, y }) {
    const yerra = this.azar() < this.nivel.arquero.yerra;
    this.va = {
      x: yerra ? -Math.sign(x || this.azar() - 0.5) * 1.3 : x + (this.azar() - 0.5) * 0.3,
      y: yerra ? 1.2 : y,
      v: this.nivel.arquero.v * (0.7 + this.azar() * 0.6), // some jumps come out better
    };
  }

  // -------------------------------------------------------------- time
  entrar(fase) {
    this.fase = fase;
    this.t = 0;
    if (fase === 'previa') {
      this.tiro = this.toque = this.va = this.que = null;
      this.lado = Math.floor(this.turno / 2) % 2 ? -1 : 1; // where the cross comes from
      if (this.jugando) this.avisar('turno', { tirador: this.tirador, arquero: this.arquero });
    }
    if (fase === 'centro') this.avisar('centro', { tirador: this.tirador });
  }
  avanzar(dt) {
    if (!this.jugando || this.fase === 'fin') {
      this.t += dt;
      const empieza = this.pide > this.partida && this.suPide > this.partida;
      if (this.contra === 'lejos' && this.empieza === 'yo' && empieza) {
        this.nuevo(this.partida + 1);
        this.avisar('partida');
      }
      return;
    }
    if (this.parado || this.suParado) return;
    this.t += dt;
    this[this.fase]();
  }
  previa() {
    this.mueveArquero();
    if (this.t < PREVIA) return;
    if (this.contra !== 'lejos') return this.entrar('centro');
    // Whoever heads waits until the friend is there to save; the friend follows.
    const { turno, fase } = this.suyo;
    const listo = this.tirador === 'yo' || turno > this.turno || fase > 0;
    if (turno >= this.turno && listo) this.entrar('centro');
  }
  centro() {
    this.mueveArquero();
    const falta = this.t - this.nivel.centro;
    if (this.tirador === 'rival' && this.contra !== 'juntos') {
      if (this.contra === 'maquina') {
        if (falta >= 0) this.tirar(this.inventar());
      } else if (this.suyo.tiro?.turno === this.turno) {
        const { x, y, dura } = this.suyo.tiro;
        this.tirar(dura ? { x, y, dura } : null);
      }
      return;
    }
    if (falta >= 0 && this.toque) this.patear();
    else if (falta > TARDE) this.tirar(null);
  }
  /** A header of the machine. */
  inventar() {
    const { dura, abre, sale } = this.nivel.tiro;
    const lado = this.azar() < 0.5 ? -1 : 1;
    const fuera = this.azar() < sale;
    return {
      x: lado * (fuera ? MEDIO + 0.35 + this.azar() * 0.5 : MEDIO * abre * this.azar() ** 0.6),
      y: 0.35 + this.azar() * 1.45,
      dura: dura * (0.94 + this.azar() * 0.12),
    };
  }
  vuelo() {
    this.mueveArquero();
    const { tiro, arquero } = this;
    if (this.contra === 'lejos' && arquero === 'rival') {
      if (this.suyo.res?.turno === this.turno) this.terminar(this.suyo.res.que);
      return;
    }
    const falta = tiro.dura - this.t;
    if (falta < 0.16 && this.ataja(arquero)) return this.terminar('atajada');
    if (falta <= -0.02) this.terminar(destino(tiro.x, tiro.y));
  }
  ataja(quien) {
    const b = this.bola();
    const maquina = this.contra === 'maquina' && quien === 'rival';
    // The machine only reaches the ball in the last moment, with its arms open.
    if (maquina && this.t < this.tiro.dura - 0.03) return false;
    const alcance = maquina ? 0.72 : this.nivel.guante;
    return this.guantes[quien].some((g) => Math.hypot(g.x - b.x, g.y - b.y) < alcance);
  }
  mueveArquero() {
    if (this.contra !== 'maquina' || this.arquero !== 'rival') return;
    const { r } = this.nivel.arquero;
    let x = Math.sin(this.turno + this.t * 1.6) * 0.15;
    let y = LADO_Y;
    if (this.fase === 'vuelo') {
      const corre = Math.max(0, this.t - r) * this.va.v;
      x = Math.sign(this.va.x) * Math.min(Math.abs(this.va.x), corre);
      y = mezcla(LADO_Y, this.va.y, lim((this.t - r) / 0.3, 0, 1));
    }
    this.guantes.rival = [
      { x: x - 0.17, y },
      { x: x + 0.17, y },
    ];
  }
  terminar(que) {
    this.que = que;
    this.fin = this.bola();
    this.hechos[this.tirador].push(que);
    const aca = this.esDeAca(this.arquero);
    if (que === 'atajada' && this.arquero === 'yo') this.cuenta.atajadas++;
    if (this.contra === 'lejos' && aca) this.ultimoRes = { turno: this.turno, que };
    this.entrar('resultado');
    this.avisar('resultado', { que, tirador: this.tirador, arquero: this.arquero });
  }
  resultado() {
    if (this.t < RESULTADO) return;
    this.turno++;
    const [a, b] = [this.goles('yo'), this.goles('rival')];
    if (this.turno >= TIROS * 2 && this.turno % 2 === 0 && a !== b) {
      this.ganador = a > b ? 'yo' : 'rival';
      this.entrar('fin');
      this.avisar('fin', { ganador: this.ganador });
    } else this.entrar('previa');
  }
  /** One more each, after five all. */
  get desempate() {
    return this.turno >= TIROS * 2;
  }

  // -------------------------------------------------------------- the ball
  /** Where it is, or null when it is not in play. */
  bola() {
    const { t, tiro } = this;
    if (this.fase === 'centro') return this.cruza(t / this.nivel.centro);
    if (this.fase === 'vuelo') {
      let k = t / tiro.dura;
      // Waiting for the friend to say what happened: it gets there slower and slower.
      const espera = this.contra === 'lejos' && this.arquero === 'rival';
      if (espera && k > 0.85) k = 1 - 0.15 * Math.exp(-(k - 0.85) / 0.15);
      return this.viaja(k);
    }
    if (this.fase !== 'resultado') return null;
    return this.sigue(t);
  }
  cruza(u) {
    const x = this.lado * 3.7;
    if (u <= 1) {
      return {
        x: mezcla(x, CABEZA.x, u),
        y: mezcla(0.15, CABEZA.y, u) + 4 * 1.5 * u * (1 - u),
        z: mezcla(1.4, CABEZA.z, u),
      };
    }
    const s = (u - 1) * this.nivel.centro;
    return {
      x: CABEZA.x - this.lado * s * 1.6,
      y: Math.max(0.11, CABEZA.y - s * 1.6 - 4.9 * s * s),
      z: CABEZA.z + s * 0.5,
    };
  }
  viaja(k) {
    const { tiro, desde } = this;
    return {
      x: mezcla(desde.x, tiro.x, k),
      y: Math.max(0.11, mezcla(desde.y, tiro.y, k) + 4 * 0.45 * k * (1 - k)),
      z: mezcla(desde.z, 0, k),
    };
  }
  /** After it ended. */
  sigue(t) {
    const { que, fin: f, tiro } = this;
    const cae = (y, vy) => Math.max(0.11, y + vy * t - 4.9 * t * t);
    if (que === 'paso') return this.cruza(1 + (TARDE + t) / this.nivel.centro);
    if (que === 'atajada') {
      const lado = f.x < 0 ? -1 : 1;
      return { x: f.x + lado * t * 1.1, y: cae(f.y, 2.2), z: f.z + Math.min(t, 1.2) * 3 };
    }
    if (que === 'palo') return { x: f.x * (1 + t * 0.1), y: cae(f.y, 1), z: f.z + t * 3.6 };
    const v = f.z > 0.3 ? 1 : this.desde.z / tiro.dura;
    // Into the net, which stops it, or past the goal.
    const fondo = que === 'gol' ? -1.05 : -5;
    return { x: f.x, y: cae(f.y, 0), z: Math.max(fondo, f.z - v * t) };
  }

  // -------------------------------------------------------------- a friend on another device
  /** Ready for the next match. It starts once both are. */
  pedir() {
    this.pide = this.partida + 1;
  }
  cortar() {
    this.nuevo(0);
    this.pide = 0;
    this.avisar('corte');
  }
  /** Everything about this side, in nine numbers. */
  contar() {
    const t = this.ultimoTiro;
    const r = this.ultimoRes;
    let pose = 0;
    for (const g of this.guantes.yo) {
      pose = pose * 1000 + Math.round(lim((g.x + 4) * 120, 0, 999));
      pose = pose * 1000 + Math.round(lim((g.y + 1) * 200, 0, 999));
    }
    return [
      this.partida * 1000 + this.pide,
      this.turno,
      (this.fase === 'previa' ? 0 : 1) + 2 * this.parado,
      t ? t.turno + 1 : 0,
      t ? Math.round(t.x * 1000) : 0,
      t ? Math.round(t.y * 1000) * 10_000 + Math.round(t.dura * 1000) : 0,
      r ? (r.turno + 1) * 10 + QUE.indexOf(r.que) : 0,
      pose,
      Math.round(this.ladea.yo * 100),
    ];
  }
  llega([cual, turno, estado, nTiro, x, resto, res, pose, ladea]) {
    const partida = Math.floor(cual / 1000);
    this.suPide = cual % 1000;
    this.suParado = estado >= 2;
    if (partida !== this.partida) {
      if (this.empieza === 'rival' && partida && partida === this.pide) {
        this.nuevo(partida);
        this.avisar('partida');
      } else {
        // Either the news of this match has not got there yet, or they came back from scratch.
        if (this.jugando && partida < this.partida && ++this.ajenos > AJENOS) this.cortar();
        return;
      }
    }
    if (!partida) return;
    this.ajenos = 0;
    const tiro = nTiro && {
      turno: nTiro - 1,
      x: x / 1000,
      y: Math.floor(resto / 10_000) / 1000,
      dura: (resto % 10_000) / 1000,
    };
    this.suyo = {
      turno,
      fase: estado % 2,
      tiro: tiro || null,
      res: res ? { turno: Math.floor(res / 10) - 1, que: QUE[res % 10] } : null,
    };
    const m = [];
    for (let i = 0, p = pose; i < 4; i++, p = Math.floor(p / 1000)) m.unshift(p % 1000);
    this.guantes.rival = [0, 2].map((i) => ({ x: m[i] / 120 - 4, y: m[i + 1] / 200 - 1 }));
    this.ladea.rival = ladea / 100;
  }
}
