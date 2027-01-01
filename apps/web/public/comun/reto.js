// Dares by link: at the end of a match alone, a button sends the result to a friend, who opens the
// link, plays the same match and finds out who did better. Every game but the races, which have
// their own, goes through here. What is compared in each one is in marcas.js.
import { compartir } from './invitar.js';
import { contarMarca, leerReto, presentar } from './marcas.js';
import { cuentaReto } from './cuenta.js';
import { Opinion } from './opinion.js';

const ESTILO = `
.reto{width:min(92vw,440px);max-height:92dvh;overflow:auto;padding:28px 24px;border:0;border-radius:20px;background:#fff;color:#16202c;
text-align:center;font:500 20px/1.4 Archivo,system-ui,sans-serif}
.reto::backdrop{background:#0b1118d9}
.reto svg{display:block;width:112px;height:auto;margin:0 auto}
.reto h2{margin:8px 0;font:800 30px/1.15 Archivo,system-ui,sans-serif;color:inherit}
.reto p{margin:0 0 12px;color:inherit;font-size:20px}
.reto .marca{font-weight:800;font-size:24px;line-height:1.25}
.reto button{display:block;width:100%;min-height:68px;margin-top:16px;border:0;border-radius:14px;cursor:pointer;
background:#f2c14b;color:#16202c;font:800 26px/1 Archivo,system-ui,sans-serif}
.reto button:focus-visible,.retar:focus-visible{outline:3px solid #1c6fd1;outline-offset:3px}
.retoDice{display:grid;gap:4px;padding:12px;border-radius:12px;background:#0000000f;font-size:19px;line-height:1.3}
.retoDice.gana{background:#ffe08a}
.retoDice b{font-size:23px;line-height:1.2}
.retar{display:block;width:100%;min-height:60px;padding:8px 16px;border:0;border-radius:12px;cursor:pointer;
background:#12703a;color:#fff;font:800 20px/1.2 Archivo,system-ui,sans-serif}
.retar:hover{background:#0e5c2f}
.retoNota{margin:0;font-size:18px;line-height:1.35}
.retoDice[hidden],.retar[hidden],.retoNota:empty{display:none}`;

const COPA = `<svg viewBox="0 0 112 80" aria-hidden="true"><path d="M36 8h40v22a20 20 0 0 1-40 0z" fill="#f2c14b"/>
<path d="M36 14H20c0 16 6 22 18 23M76 14h16c0 16-6 22-18 23" fill="none" stroke="#f2c14b" stroke-width="6"/>
<path d="M56 50v12M38 70h36" stroke="#16202c" stroke-width="8" stroke-linecap="round"/></svg>`;

const crear = (que, clase, texto = '') => {
  const e = document.createElement(que);
  e.className = clase;
  e.textContent = texto;
  return e;
};

export class Reto {
  /**
   * Needs the end screen of the game: `#fin`, with the button `#otra`.
   * @param {string} juego its folder, also for the English page
   */
  constructor(juego) {
    this.juego = juego;
    // An invitation to play together is another kind of link.
    this.reto =
      location.hash.length > 1 ? null : leerReto(juego, new URLSearchParams(location.search));
    document.head.append(crear('style', '', ESTILO));
    this.dice = crear('div', 'retoDice');
    this.dice.setAttribute('role', 'status');
    this.boton = crear('button', 'retar', 'Desafiar a un amigo');
    this.boton.type = 'button';
    this.nota = crear('p', 'retoNota');
    this.nota.setAttribute('role', 'status');
    this.boton.addEventListener('click', () => void this.mandar());
    const otra = document.getElementById('otra');
    otra.before(this.dice);
    otra.after(this.boton, this.nota);
    this.dice.hidden = this.boton.hidden = true;
    this.opinion = new Opinion(juego, otra.parentElement);
  }

  /**
   * Shows the dare, if the page was opened with one.
   * @param {(nivel: number) => void} jugar goes to the match, against that rival
   * @param {string} aviso something else that the friend has to know
   */
  recibir(jugar, aviso = '') {
    if (!this.reto) return;
    cuentaReto('reto-abierto');
    const { texto, como, nivel } = presentar(this.juego, this.reto);
    const d = crear('dialog', 'reto');
    d.setAttribute('aria-label', 'Tu amigo te desafió');
    d.innerHTML = COPA;
    d.append(
      crear('h2', '', 'Tu amigo te desafió'),
      crear('p', 'marca', texto),
      crear('p', '', como),
    );
    if (nivel) d.append(crear('p', '', nivel));
    if (aviso) d.append(crear('p', '', aviso));
    const dale = crear('button', '', 'Jugar');
    dale.type = 'button';
    dale.addEventListener('click', () => {
      d.close();
      jugar(this.reto.nivel);
    });
    d.append(dale);
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    dale.focus();
  }

  /**
   * The end of a match.
   * @param {{ marca: object, nivel: number } | null} hizo null if it was with a friend: there is
   *   nothing to dare
   */
  fin(hizo) {
    this.opinion.preguntar();
    this.nota.textContent = '';
    this.mensaje = hizo && contarMarca(this.juego, hizo, this.reto);
    const contra = this.mensaje?.contra;
    this.dice.hidden = !contra;
    // Who is behind plays again first: that is the big button.
    this.boton.hidden = !hizo || !!contra?.pierde;
    if (!contra) return;
    cuentaReto('reto-jugado');
    this.dice.classList.toggle('gana', contra.gana);
    this.dice.replaceChildren(crear('b', '', contra.titulo), crear('span', '', contra.suya));
  }

  /** Where a friend goes: to the dare, if there is one, or to the game. */
  get link() {
    return `${location.origin}${location.pathname}${this.mensaje?.pide ?? ''}`;
  }
  async mandar() {
    const { link } = this;
    const { texto } = this.mensaje;
    const mensaje = { texto, link, copia: `${texto} ${link}` };
    const salio = await compartir(this.boton, mensaje, this.nota, {
      mandado: '¡Listo! Ahora le toca a tu amigo.',
      copiado: 'Pegalo en un mensaje para tu amigo.',
    });
    if (salio) cuentaReto('reto');
  }
}
