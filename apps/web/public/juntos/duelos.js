// The games for two, played in turns by everybody in front of the screen. The game goes on thinking
// that there are two controllers, `yo` on the left and `rival` on the right: this decides whose
// phones those are in each match, and shows who comes next.
import { Cola } from './cola.js';
import { Panel } from './panel.js';
import { Sala } from './sala.js';

const nada = () => {};
const LADOS = ['yo', 'rival'];
/** What the phones of the ones who wait are told. No game uses it for anything else. */
export const MIRA = 5;

export class Duelos {
  /**
   * @param {number} lugar
   * @param {{ Mando: any, mandos: any, golpe: (quien: string, g: any) => void, orden: () => void, pausar: (t: string) => void, volvio: (t: string) => void, empezar: (varios: boolean) => void, regla: (varios: boolean) => string, enJuego: () => boolean }} j
   */
  constructor(lugar, j) {
    this.j = j;
    this.par = null; // the seats that play: [left, right]
    this.previo = null; // how the last match ended
    this.cola = new Cola();
    this.sala = new Sala(lugar, {
      crear: (i) => this.crear(i),
      extra: (i) => [1 + (this.par?.indexOf(i) ?? -1)],
    });
    this.panel = new Panel(this.sala);
    for (const i of this.sala.jugadores) this.cola.sumar(i);
    this.sala.abrir();
    this.mostrar();
  }
  crear(i) {
    const suyo = () => this.j.enJuego() && LADOS[this.par.indexOf(i)];
    return new this.j.Mando(`silla${i}`, {
      cambio: () => this.cambio(i),
      golpe: (g) => suyo() && this.j.golpe(suyo(), g),
      orden: () => (this.panel.abierto ? this.panel.jugar() : suyo() && this.j.orden()),
      codigo: nada,
      error: nada,
    });
  }
  cambio(i) {
    const { sala } = this;
    const esta = sala.mandos[i].par;
    if (esta) {
      sala.recibir(i);
      this.cola.sumar(i);
      sala.ubicar();
    }
    if (this.panel.abierto) return this.mostrar();
    if (!this.par?.includes(i)) return;
    if (esta) this.j.volvio(`¡${sala.nombre(i)} volvió! Toquen Seguir.`);
    else this.j.pausar(`Se fue ${sala.nombre(i)}. Que mire su celu.`);
  }

  nombre(quien) {
    return this.sala.nombre(this.par[LADOS.indexOf(quien)]);
  }
  /** Who plays next, and whether they are ready. */
  mostrar() {
    const { sala, cola, previo } = this;
    const { presentes } = sala;
    const varios = cola.orden.length > 2;
    // Until somebody has played, everybody is waited for; then, only whoever is here counts.
    const toca = cola.duelo(cola.orden) ?? cola.orden;
    const faltan = toca.filter((i) => !presentes.includes(i));
    const duelo = cola.duelo(presentes);
    const juegan = faltan.length && duelo ? duelo : toca;
    const dice = (i) => {
      if (!presentes.includes(i)) return 'Tocá Listo en tu celu';
      if (previo && cola.gano(i)) return `Ganó ${cola.gano(i)}`;
      return juegan.includes(i) ? '¡Listo!' : 'Juega después';
    };
    const clase = (i) => {
      if (!presentes.includes(i)) return 'falta';
      return juegan.includes(i) ? '' : 'espera';
    };
    let texto = this.j.regla(varios);
    if (!duelo) texto = 'Faltan jugadores. Toquen Listo en su celu.';
    const [a, b] = juegan;
    const contra = b === undefined ? '' : `${sala.nombre(a)} contra ${sala.nombre(b)}`;
    this.panel.mostrar({
      titulo: previo ? `¡Ganó ${previo.nombre}! ${previo.tantos}` : contra,
      texto: previo && duelo ? `Ahora: ${contra}` : texto,
      fichas: cola.orden.map((i) => ({ i, dice: dice(i), clase: clase(i) })),
      boton: duelo ? 'Jugar' : 'Esperando…',
      puede: !!duelo,
      alJugar: () => this.jugar(duelo),
    });
  }
  jugar(duelo) {
    this.par = duelo;
    this.j.mandos.yo = this.sala.mandos[duelo[0]];
    this.j.mandos.rival = this.sala.mandos[duelo[1]];
    this.panel.cerrar();
    this.sala.ubicar();
    this.j.empezar(this.cola.orden.length > 2);
  }
  /** `quien` won this match, `tantos` to say it: "5 a 3". */
  fin(quien, tantos) {
    const [a, b] = quien === 'yo' ? this.par : this.par.toReversed();
    this.previo = { nombre: this.sala.nombre(a), tantos };
    this.cola.termino(a, b);
    // A moment to see the last point before the next match covers it.
    setTimeout(() => {
      this.par = this.cola.duelo(this.sala.presentes);
      this.mostrar();
    }, 1200);
  }
  /** Tells the phones that are not playing what is going on. */
  contar() {
    const juega = this.j.enJuego() ? this.par : [];
    const { presentes } = this.sala;
    const siguen = this.panel.abierto ? (this.cola.duelo(presentes) ?? presentes) : [];
    this.sala.mandos.forEach((m, i) => {
      if (!m.par || juega.includes(i)) return;
      m.contar(siguen.includes(i) ? 0 : MIRA, 0, 0, 0);
    });
  }
}
