// What people think of a game, asked at the end of a match: a face, and then one thing they would
// change. They are answers to tap, never a box to write in: many are children, and that way no name
// or address can come in. Only counted, like everything in cuenta.js; the results are in /admin.
import { cuentaOpinion } from './cuenta.js';

const ESTILO = `
.opinion{display:grid;gap:10px;padding-top:14px;border-top:2px solid #00000018;font:600 19px/1.3 Archivo,system-ui,sans-serif;text-align:center}
.opinion p{margin:0;color:inherit;font-size:20px}
.opinion div{gap:10px}
.opinion button{min-height:56px;padding:6px 8px;border:2px solid #00000026;border-radius:12px;background:#fff;color:#16202c;cursor:pointer;
font:700 18px/1.15 Archivo,system-ui,sans-serif}
.opinion div{display:grid;grid-template-columns:1fr 1fr}
.opinion .caras{grid-template-columns:repeat(3,1fr)}
.opinion .caras button{display:grid;justify-items:center;align-content:start}
.opinion i{font-style:normal;font-size:36px;line-height:1.1}
.opinion button:hover{background:#fff6de}
.opinion button:focus-visible{outline:3px solid #1c6fd1;outline-offset:2px}`;

const GUSTO = [
  ['opina-bien', '😀', 'Mucho'],
  ['opina-maso', '😐', 'Más o menos'],
  ['opina-mal', '🙁', 'No mucho'],
];
const CAMBIOS = [
  ['pide-facil', 'Que sea más fácil'],
  ['pide-dificil', 'Que sea más difícil'],
  ['pide-explicar', 'Que se entienda mejor'],
  ['pide-andar', 'Que ande mejor'],
  ['pide-mas', 'Que tenga más cosas'],
  ['pide-nada', 'Nada, así está bien'],
];

export class Opinion {
  /**
   * @param {string} juego asked once per game while the tab is open
   * @param {HTMLElement} donde goes at the end of it
   */
  constructor(juego, donde) {
    this.clave = `opino-${juego}`;
    this.caja = document.createElement('div');
    this.caja.className = 'opinion';
    this.caja.setAttribute('role', 'group');
    this.caja.hidden = true;
    const estilo = document.createElement('style');
    estilo.textContent = `${ESTILO}\n.opinion[hidden]{display:none}`;
    document.head.append(estilo);
    donde.append(this.caja);
  }
  /** The end of a match. */
  preguntar() {
    let ya = this.ya;
    try {
      ya ||= sessionStorage.getItem(this.clave) !== null;
    } catch {
      // Private windows: it is asked again after loading the page.
    }
    this.caja.hidden = !!ya;
    if (ya) return;
    this.pintar('¿Te gustó?', GUSTO, 'caras', () => {
      this.ya = true;
      try {
        sessionStorage.setItem(this.clave, '1');
      } catch {
        // Nothing to do.
      }
      this.pintar('¿Qué le cambiarías?', CAMBIOS, '', () => this.pintar('¡Gracias por ayudarnos!'));
    });
  }
  pintar(pregunta, respuestas = [], clase = '', sigue = () => {}) {
    const p = document.createElement('p');
    p.textContent = pregunta;
    p.setAttribute('role', 'status');
    const fila = document.createElement('div');
    fila.className = clase;
    for (const [paso, ...partes] of respuestas) {
      const b = document.createElement('button');
      b.type = 'button';
      const texto = partes.pop();
      if (partes.length) {
        const cara = document.createElement('i');
        cara.textContent = partes[0];
        cara.setAttribute('aria-hidden', 'true');
        b.append(cara);
      }
      b.append(texto);
      b.addEventListener('click', () => {
        cuentaOpinion(paso);
        sigue();
      });
      fila.append(b);
    }
    this.caja.replaceChildren(p, ...(respuestas.length ? [fila] : []));
  }
}
