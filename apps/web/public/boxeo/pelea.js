// A boxing match against the machine: when the rival guards, attacks and opens up, what a punch does
// and who wins. No DOM and no clock of its own, so it can be tested.
export const RIVALES = [
  // aviso: seconds a punch is announced. dano: what it takes. abre: seconds open after attacking.
  // guarda: seconds covered between attacks. serie: most punches in a row.
  // pasa: how much of a punch gets through a guard.
  {
    id: 'flaco',
    nombre: 'El Flaco',
    nivel: 'Fácil',
    vida: 140,
    aviso: 1,
    dano: 8,
    abre: 2.2,
    guarda: 1.3,
    serie: 1,
    pasa: 0.08,
  },
  {
    id: 'tana',
    nombre: 'La Tana',
    nivel: 'Normal',
    vida: 160,
    aviso: 0.8,
    dano: 10,
    abre: 1.7,
    guarda: 1.5,
    serie: 2,
    pasa: 0.14,
  },
  {
    id: 'toro',
    nombre: 'El Toro',
    nivel: 'Difícil',
    vida: 250,
    aviso: 0.62,
    dano: 14,
    abre: 1.4,
    guarda: 1.6,
    serie: 3,
    pasa: 0.22,
  },
];
export const ASALTOS = 3;
export const DURA = 45; // seconds each round
export const PREVIA = 2.5; // before the bell
export const DESCANSO = 9;
export const RECUPERA = 12;
/** The camera's news arrive late: a guard that comes up this long after the punch still counts. */
export const GRACIA = 0.13;
const LLEGA = 0.16; // seconds from the end of the warning to the face
const HARTO = 4; // punches on their guard before they answer
const VIDA = 100;

export class Pelea {
  /** @param {{ rival: any, avisar?: (que: string, d?: any) => void, azar?: () => number }} o */
  constructor({ rival, avisar = () => {}, azar = Math.random }) {
    this.r = rival;
    this.avisar = avisar;
    this.azar = azar;
    this.vida = { yo: VIDA, rival: rival.vida };
    this.t = 0;
    this.asalto = 0;
    this.tapado = this.esquiva = false;
    this.cuenta = { tirados: 0, metidos: 0, tapados: 0, recibidos: 0 };
    this.poner('guardia', 1);
    this.preparar();
  }
  /** From 0 to 1, for the bars. */
  queda(quien) {
    return Math.max(0, this.vida[quien] / (quien === 'yo' ? VIDA : this.r.vida));
  }
  preparar() {
    this.asalto++;
    this.fase = 'previa';
    this.hasta = this.t + PREVIA;
  }
  /** What the rival is doing: 'guardia', 'abierto', 'prepara', 'pega', 'cansado' or 'dolido'. */
  poner(estado, dura, mas = {}) {
    this.rival = { estado, desde: this.t, hasta: this.t + dura, ...mas };
  }
  get reloj() {
    if (this.fase === 'fin') return this.quedo;
    if (this.fase === 'previa') return DURA;
    return this.fase === 'descanso' ? 0 : Math.max(0, this.hasta - this.t);
  }

  avanzar(dt) {
    this.t += dt;
    if (this.fase === 'fin') return;
    if (this.fase !== 'pelea') {
      if (this.t < this.hasta) return;
      if (this.fase === 'descanso') return this.preparar();
      this.fase = 'pelea';
      this.hasta = this.t + DURA;
      this.poner('guardia', 1.2);
      this.quedan = 0;
      this.enGuardia = 0;
      return this.avisar('campana', { asalto: this.asalto });
    }
    if (this.t >= this.hasta) return this.cerrar();
    if (this.t >= this.rival.hasta) this.seguir();
  }
  cerrar() {
    this.poner('guardia', 1);
    if (this.asalto === ASALTOS) return this.terminar('puntos');
    this.fase = 'descanso';
    this.hasta = this.t + DESCANSO;
    this.vida.yo = Math.min(VIDA, this.vida.yo + RECUPERA);
    this.vida.rival = Math.min(this.r.vida, this.vida.rival + RECUPERA);
    this.avisar('descanso', { asalto: this.asalto });
  }
  terminar(como) {
    this.quedo = this.reloj; // the clock stops
    this.fase = 'fin';
    const gano = como === 'ko' ? this.vida.rival <= 0 : this.queda('yo') >= this.queda('rival');
    this.avisar('fin', { gano, como });
  }

  // -------------------------------------------------------------- the rival
  seguir() {
    const { estado, mano } = this.rival;
    if (estado === 'prepara') return this.poner('pega', LLEGA + GRACIA, { mano });
    if (estado === 'pega') return this.llegar(mano);
    if (estado === 'guardia' || estado === 'abierto') {
      this.quedan = 1 + Math.floor(this.azar() * this.r.serie);
      return this.atacar();
    }
    // Tired or hurt: covers again.
    this.enGuardia = 0;
    this.poner('guardia', this.r.guarda * (0.7 + this.azar() * 0.6));
  }
  atacar(apuro = 1) {
    const mano = this.azar() < 0.5 ? 'I' : 'D';
    this.quedan--;
    this.poner('prepara', this.r.aviso * apuro, { mano });
    this.avisar('prepara', { mano });
  }
  llegar(mano) {
    if (this.esquiva) this.avisar('esquivado', { mano });
    else if (this.tapado) {
      this.cuenta.tapados++;
      this.vida.yo = Math.max(1, this.vida.yo - this.r.dano * this.r.pasa);
      this.avisar('tapado', { mano });
    } else {
      this.cuenta.recibidos++;
      this.vida.yo -= this.r.dano * (0.85 + this.azar() * 0.3);
      this.avisar('recibido', { mano });
      if (this.vida.yo <= 0) return this.terminar('ko');
    }
    // The next ones of a series come sooner.
    if (this.quedan > 0) return this.atacar(0.75);
    this.poner('cansado', this.r.abre * (this.esquiva ? 1.3 : 1));
  }

  // -------------------------------------------------------------- the player
  /** `mano`: 'I' or 'D'. `fuerza`: 0 to 1. */
  golpear({ mano, fuerza }) {
    if (this.fase !== 'pelea') return;
    this.cuenta.tirados++;
    const { estado } = this.rival;
    if (estado === 'guardia') {
      this.avisar('bloqueado', { mano, fuerza });
      if (++this.enGuardia >= HARTO) {
        this.enGuardia = 0;
        this.quedan = 1;
        this.atacar();
      }
      return;
    }
    this.cuenta.metidos++;
    this.vida.rival -= (3.5 + 4 * fuerza) * (estado === 'cansado' ? 1.25 : 1);
    this.avisar('metido', { mano, fuerza });
    if (this.vida.rival <= 0) return this.terminar('ko');
    // A good one stops the punch they were getting ready. Otherwise they carry on.
    if (estado === 'prepara' && fuerza > 0.35) this.poner('dolido', 0.7);
  }
}
