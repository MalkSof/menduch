// Looks for a rival among the people who want to play the same game right now. Many are children, so
// all that anybody learns about the other is an animal: no names, no chat, and every move goes
// through the server, because a direct connection would show each one the address of the other.
import { CARAS } from '../juntos/juegos.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { insistir, llave } from './mesa.js';

/** `?online` looks for a rival, `?online=otra` for one more. And what `?online=3#CODE` or `?online=3&mesa=CODE` says: who the rival is, and who runs the match. */
export function leerOnline(donde = location) {
  const q = new URLSearchParams(donde.search);
  const n = q.get('online');
  if (n === null) return null;
  const mesa = /^[A-Z]{6}$/.exec(q.get('mesa') ?? '')?.[0] ?? null;
  const rival = CARAS[/^\d$/.test(n) ? Number(n) : -1] ?? null;
  return { rival, mesa, otra: n === 'otra' };
}
export const linkOnline = ({ code, host, rival }) =>
  `?online=${rival}${host ? `&mesa=${code}` : `#${code}`}`;

/** Between two people who do not know each other nothing goes directly. */
export function porElServidor(enlace) {
  enlace.llama = false;
  enlace.senal = async () => {};
}

/**
 * Keeps looking until it is told to stop. `cambio` gets where it is:
 * 'busca' nobody yet, 'hay' somebody is there and both have to say yes, 'espera' this one said yes,
 * 'dormido' somebody came and nobody answered here, 'va' the match is on and here is its table.
 */
export class Buscador {
  /** @param {{ juego: string, cambio: (estado: string, mesa?: any) => void, mal: (t: string) => void }} a */
  constructor(a) {
    this.a = a;
    this.estado = '';
  }
  poner(estado, mesa) {
    this.estado = estado;
    this.a.cambio(estado, mesa);
  }
  buscar() {
    if (this.enlace) return;
    const e = (this.enlace = new Enlace({ par: () => {}, llega: () => {} }));
    this.poner('busca');
    this.ruego = insistir(e, {
      pedir: () => {
        if (!this.oye) {
          this.oye = true;
          e.s.on('rival', () => this.poner('hay'));
          e.s.on('gone', ({ looking }) => {
            if (looking) return this.poner('busca');
            this.dejar();
            this.poner('dormido');
          });
          e.s.on('play', (mesa) => {
            this.dejar();
            this.poner('va', mesa);
          });
        }
        return e.pedir('seek', { key: llave(), game: this.a.juego });
      },
      bien: () => this.a.mal(''),
      mal: (t) => {
        // The other one was told that this one left: whoever comes next will be another.
        if (this.estado !== 'busca') this.poner('busca');
        this.a.mal(t);
      },
    });
  }
  aceptar() {
    if (this.estado !== 'hay') return;
    this.poner('espera');
    this.enlace.pedir('accept').catch(() => {});
  }
  dejar() {
    this.ruego?.parar();
    this.enlace?.cerrar();
    this.enlace = this.ruego = null;
    this.oye = false;
    this.estado = '';
  }
}
