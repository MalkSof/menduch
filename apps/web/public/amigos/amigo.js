// A friend far away: two computers (or phones) joined by a link. Each side sends short lists of
// numbers, never a picture. Straight from one to the other when possible, else through the server.
//
//   const amigo = new Amigo({ link, cambio, llega, error });
//   const codigo = Amigo.invitacion();          // the page was opened with a friend's link
//   if (codigo) amigo.entrar(codigo);
//   else amigo.invitar();                       // `link` gets the address to share
//   amigo.mandar([puntos, segundos]);           // up to 9 numbers
//
// Messages can get lost or skipped: each one has to carry the whole state, not only what changed.
import { Enlace } from '../vuelta-portena/enlace.js';

const SIN_SERVIDOR = 'No hay conexión con el servidor. Recargá la página.';

export class Amigo {
  /** @param {{ link?: (url: string) => void, cambio?: (hay: boolean) => void, llega: (d: number[]) => void, error?: (texto: string) => void }} a */
  constructor({ link = () => {}, cambio = () => {}, llega, error = () => {} }) {
    this.a = { link, cambio, llega, error };
    this.soy = null; // 'anfitrion' or 'visita'
    this.enlace = null;
  }
  /** The code in the address of an invitation, or null. */
  static invitacion(hash = location.hash) {
    return /^#([a-z]{6})$/i.exec(hash)?.[1].toUpperCase() ?? null;
  }
  get hay() {
    return !!this.enlace?.par;
  }

  /** Opens a place for a friend. After a cut it opens another one, with another link. */
  invitar() {
    return this.conectar('anfitrion', async (enlace) => {
      const { code } = await enlace.pedir('open');
      this.a.link(`${location.origin}${location.pathname}#${code}`);
    });
  }
  /** Goes to a friend's place. */
  entrar(codigo) {
    return this.conectar('visita', async (enlace) => {
      await enlace.pedir('join', { code: codigo });
      enlace.avisar(true);
    });
  }
  async conectar(soy, pasar) {
    this.cerrar();
    this.soy = soy;
    const enlace = (this.enlace = new Enlace({
      par: (hay) => this.enlace === enlace && this.a.cambio(hay),
      llega: (d) => this.enlace === enlace && this.a.llega(d),
    }));
    enlace.llama = soy === 'anfitrion';
    const falla = (texto) => this.enlace === enlace && this.a.error(texto);
    try {
      await enlace.conectar(async () => {
        try {
          await pasar(enlace);
        } catch (e) {
          // A link that already works directly does not need the server back.
          if (enlace.directo) return;
          falla(
            soy === 'visita' ? 'Ese link ya no sirve. Pedile a tu amigo uno nuevo.' : e.message,
          );
        }
      });
    } catch {
      falla(SIN_SERVIDOR);
    }
  }
  mandar(numeros) {
    if (this.hay) this.enlace.mandar(numeros);
  }
  cerrar() {
    this.enlace?.cerrar();
    this.enlace = this.soy = null;
  }
}
