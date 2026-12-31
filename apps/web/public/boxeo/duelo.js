// A match against a friend who is on another device. Each side decides what happens to its own
// face: whoever gets the punch sees it coming and has the same time to cover, however slow the
// connection. The one that invited keeps the clock and says who won. No DOM and no clock of its
// own, so it can be tested. To the page it looks like a `Pelea`.
import { ASALTOS, DESCANSO, DURA, PREVIA, RECUPERA } from './pelea.js';

const FASES = ['previa', 'pelea', 'descanso', 'fin'];
export const VUELO = 0.34; // seconds from seeing a punch leave to having it on the face
const ABIERTO = 0.45; // seconds that whoever punches is uncovered
const SEGUIDO = 0.6; // punches closer than this hurt less: flailing is not the way to win
const VIDA = 100;
const AJENOS = 20; // about a second
const METIDO = 1;
const BLOQUEADO = 2;
const ESQUIVADO = 3;
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const QUIETAS = { I: { x: -0.7, y: 0.9 }, D: { x: 0.7, y: 0.9 } };
const CUBREN = { I: { x: -0.4, y: 0.25 }, D: { x: 0.4, y: 0.25 } };

export class Duelo {
  /** @param {{ anfitrion: boolean, avisar?: (que: string, d?: any) => void }} o */
  constructor({ anfitrion, avisar = () => {} }) {
    this.anfitrion = anfitrion;
    this.avisar = avisar;
    this.t = 0;
    this.pide = this.suPide = 0;
    this.parado = this.suParado = false; // stopped here, stopped there
    this.manos = null; // the player's, from the nose, in arms
    this.ladea = 0;
    this.tapado = this.esquiva = false;
    this.nuevo(0);
  }
  nuevo(partida) {
    this.partida = partida;
    this.ajenos = 0; // messages from another match since the last one of this
    this.vida = { yo: VIDA, rival: VIDA };
    this.fase = 'previa';
    this.asalto = 1;
    this.resta = PREVIA; // seconds left of this part
    this.gano = 0;
    this.ko = false;
    this.abierto = this.anterior = -9;
    this.mios = []; // punches thrown here
    this.vienen = []; // punches on their way
    this.oidos = 0; // how many of the other's have arrived
    this.pasaron = []; // what happened to each of them
    this.contados = 0; // of mine, how many I know the end of
    this.cuenta = { tirados: 0, metidos: 0, tapados: 0, recibidos: 0 };
    this.otro = { manos: QUIETAS, ladea: 0 };
    this.rival = { estado: 'libre', desde: this.t, hasta: this.t + 1 };
  }
  queda(quien) {
    return Math.max(0, this.vida[quien] / VIDA);
  }
  get reloj() {
    if (this.fase === 'previa') return DURA;
    return this.fase === 'descanso' ? 0 : Math.max(0, this.resta);
  }
  get jugando() {
    return this.partida > 0;
  }
  /** Ready for the next match. It starts once both are. */
  pedir() {
    this.pide = this.partida + 1;
  }
  cortar() {
    this.nuevo(0);
    this.pide = 0;
    this.avisar('corte');
  }

  // -------------------------------------------------------------- the messages
  /** Everything about this side, in nine numbers. */
  contar() {
    const n = this.mios.length;
    const g = (i) =>
      i < 0 ? 0 : (this.mios[i].mano === 'I' ? 0 : 1) + 2 * Math.round(this.mios[i].fuerza * 100);
    const r = this.pasaron;
    const manos = this.manos ?? (this.tapado ? CUBREN : QUIETAS);
    let pose = 0;
    for (const v of [manos.I.x, manos.I.y, manos.D.x, manos.D.y]) {
      pose = pose * 1000 + Math.round(lim((v + 3) * 160, 0, 999));
    }
    return [
      this.partida * 1000 + this.pide,
      FASES.indexOf(this.fase) +
        4 * this.asalto +
        16 * this.gano +
        64 * this.ko +
        128 * this.parado,
      Math.round(this.resta * 1000),
      n,
      g(n - 1) + 1000 * g(n - 2),
      r.length * 100 + (r.at(-1) ?? 0) * 10 + (r.at(-2) ?? 0),
      Math.round(Math.max(0, this.vida.yo) * 10),
      pose,
      Math.round(lim(this.ladea, -2, 2) * 100),
    ];
  }
  llega([cual, estado, queda, n, golpes, res, vida, pose, ladea]) {
    const partida = Math.floor(cual / 1000);
    this.suPide = cual % 1000;
    this.suParado = estado >= 128;
    if (partida !== this.partida) {
      if (!this.anfitrion && partida && partida === this.pide) {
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
    this.vida.rival = vida / 10;
    const m = [];
    for (let i = 0, p = pose; i < 4; i++, p = Math.floor(p / 1000)) m.unshift((p % 1000) / 160 - 3);
    this.otro = { manos: { I: { x: m[0], y: m[1] }, D: { x: m[2], y: m[3] } }, ladea: ladea / 100 };
    this.oir(n, golpes);
    this.saber(res);
    if (!this.anfitrion) this.seguir(estado, queda / 1000);
  }
  /** Their punches: the last two come in every message, in case one gets lost. */
  oir(n, golpes) {
    for (let i = Math.max(this.oidos, n - 2); i < n; i++) {
      const g = i === n - 1 ? golpes % 1000 : Math.floor(golpes / 1000);
      this.vienen.push({
        mano: g % 2 ? 'D' : 'I',
        fuerza: Math.floor(g / 2) / 100,
        sale: this.t,
        n: i,
      });
    }
    this.oidos = Math.max(this.oidos, n);
  }
  /** What became of mine. */
  saber(res) {
    const n = Math.floor(res / 100);
    for (let i = Math.max(this.contados, n - 2); i < n; i++) {
      const que = i === n - 1 ? Math.floor(res / 10) % 10 : res % 10;
      const g = this.mios[i];
      if (!g) continue;
      if (que === METIDO) {
        this.cuenta.metidos++;
        this.avisar('metido', g);
      } else if (que === BLOQUEADO) this.avisar('bloqueado', g);
      else if (que === ESQUIVADO) this.avisar('esquivo', g);
    }
    this.contados = Math.max(this.contados, n);
  }
  /** The visitor follows the clock of the one that invited. */
  seguir(estado, queda) {
    const fase = FASES[estado % 4];
    const asalto = Math.floor(estado / 4) % 4;
    if (Math.abs(queda - this.resta) > 0.15 || fase !== this.fase) this.resta = queda;
    if (fase === this.fase && asalto === this.asalto) return;
    this.gano = Math.floor(estado / 16) % 4;
    this.ko = Math.floor(estado / 64) % 2 === 1;
    this.entrar(fase, asalto);
  }

  // -------------------------------------------------------------- time
  entrar(fase, asalto = this.asalto) {
    this.fase = fase;
    this.asalto = asalto;
    if (fase === 'pelea') this.avisar('campana', { asalto });
    if (fase !== 'pelea') this.soltar();
    if (fase === 'descanso') {
      this.vida.yo = Math.min(VIDA, this.vida.yo + RECUPERA);
      this.avisar('descanso', { asalto });
    }
    if (fase === 'fin') {
      const yo = this.anfitrion ? 1 : 2;
      this.avisar('fin', {
        gano: this.gano === yo,
        empate: this.gano === 3,
        como: this.ko ? 'ko' : 'puntos',
      });
    }
  }
  /** Punches in the air when the bell rings go nowhere. */
  soltar() {
    while (this.vienen.length) {
      this.vienen.shift();
      this.pasaron.push(ESQUIVADO);
    }
  }
  avanzar(dt) {
    if (!this.jugando) {
      if (this.anfitrion && this.pide > this.partida && this.suPide > this.partida) this.empezar();
      return;
    }
    if (this.fase === 'fin') {
      this.t += dt;
      if (this.anfitrion && this.pide > this.partida && this.suPide > this.partida) this.empezar();
      return;
    }
    if (this.parado || this.suParado) return;
    this.t += dt;
    this.resta -= dt;
    while (this.vienen.length && this.t >= this.vienen[0].sale + VUELO)
      this.recibir(this.vienen.shift());
    const g = this.vienen[0];
    this.rival = g
      ? { estado: 'pega', mano: g.mano, desde: g.sale, hasta: g.sale + VUELO }
      : { estado: 'libre', desde: this.t, hasta: this.t + 1 };
    if (!this.anfitrion) return;
    if (this.fase === 'pelea' && (this.vida.yo <= 0 || this.vida.rival <= 0))
      return this.terminar(true);
    if (this.resta > 0) return;
    if (this.fase === 'previa') {
      this.resta = DURA;
      this.entrar('pelea');
    } else if (this.fase === 'pelea') {
      if (this.asalto === ASALTOS) return this.terminar(false);
      this.resta = DESCANSO;
      this.entrar('descanso');
    } else {
      this.resta = PREVIA;
      this.entrar('previa', this.asalto + 1);
    }
  }
  empezar() {
    this.nuevo(this.partida + 1);
    this.avisar('partida');
  }
  terminar(ko) {
    const { yo, rival } = this.vida;
    this.ko = ko;
    this.gano = Math.abs(yo - rival) < 1 ? 3 : yo > rival ? 1 : 2;
    this.entrar('fin');
  }

  // -------------------------------------------------------------- punches
  golpear({ mano, fuerza }) {
    if (this.fase !== 'pelea' || !this.jugando) return;
    this.cuenta.tirados++;
    this.mios.push({ mano, fuerza });
    this.abierto = this.t + ABIERTO;
  }
  recibir({ mano, fuerza }) {
    const seguido = lim((this.t - this.anterior) / SEGUIDO, 0.4, 1);
    const dano = (2 + 2.5 * fuerza) * seguido;
    this.anterior = this.t;
    if (this.esquiva) {
      this.pasaron.push(ESQUIVADO);
      this.avisar('esquivado', { mano });
    } else if (this.tapado && this.t > this.abierto) {
      this.pasaron.push(BLOQUEADO);
      this.cuenta.tapados++;
      this.vida.yo = Math.max(Math.min(1, this.vida.yo), this.vida.yo - dano * 0.15);
      this.avisar('tapado', { mano });
    } else {
      this.pasaron.push(METIDO);
      this.cuenta.recibidos++;
      this.vida.yo = Math.max(0, this.vida.yo - dano);
      this.avisar('recibido', { mano, fuerza });
    }
  }
}
