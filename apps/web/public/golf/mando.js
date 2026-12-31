// The phone that is the club, seen from the computer: shows a code and listens to whoever joins.
import { Enlace } from '../vuelta-portena/enlace.js';

const VIEJO = 1200; // ms: a swing reported later than this is no longer news

export class Mando {
  /** @param {{ cambio: () => void, golpe: (g: any) => void, orden: () => void, mira: (n: number) => void, codigo: (c: string) => void, error: (t: string) => void }} a */
  constructor(a) {
    this.a = a;
    this.par = false;
    this.visto = 0;
    this.nAviso = this.que = this.ms = 0;
    this.reiniciar();
    this.enlace = new Enlace({
      par: (hay) => {
        this.par = hay;
        this.visto = performance.now();
        this.reiniciar();
        a.cambio();
      },
      llega: (d) => this.llega(d),
    });
    this.enlace.llama = true;
  }
  reiniciar() {
    this.fase = this.atras = 0;
    this.previo = null;
  }
  async abrir() {
    try {
      await this.enlace.conectar(async () => {
        try {
          this.a.codigo((await this.enlace.pedir('open')).code);
          this.a.error('');
        } catch (e) {
          this.a.error(e.message);
        }
      });
    } catch {
      this.a.error('No hay conexión con el servidor. Recargá la página.');
    }
  }
  /**
   * [phase of the swing, how far back, swing number, its size, its turn, ms ago, order number, aim]
   * Every message repeats the last swing, order and aim, so losing one message loses nothing.
   */
  llega([fase, atras, n, tope, desvio, hace, orden, mira]) {
    this.visto = performance.now();
    this.fase = fase;
    this.atras = atras;
    const p = this.previo;
    this.previo = { n, orden, mira };
    if (!p) return;
    if (mira !== p.mira) this.a.mira(mira - p.mira);
    if (orden !== p.orden) this.a.orden();
    if (n !== p.n && hace < VIEJO) this.a.golpe({ atras: tope, desvio });
  }
  /** `que`: 1 they hit it, 2 it went in, 3 it was lost. The phone buzzes and sounds. */
  avisar(que, ms) {
    this.nAviso++;
    this.que = que;
    this.ms = ms;
  }
  contar(estado, corto, marca, jugador, golpes) {
    if (!this.par) return;
    this.enlace.mandar([
      estado,
      corto ? 1 : 0,
      Math.round(marca * 1000),
      jugador,
      golpes,
      this.nAviso,
      this.que,
      this.ms,
    ]);
  }
}
