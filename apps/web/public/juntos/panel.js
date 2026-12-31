// The card that a game of `/juntos/` shows on the big screen before each match: who plays, who is
// ready, and one button to go on. The same in every game.

const ESTILO = `
.sala{position:fixed;inset:0;z-index:20;overflow:auto;display:grid;place-content:safe center;padding:20px;background:#0c1a16e6;color:#1d2420;
font:500 22px/1.35 Archivo,system-ui,sans-serif}
.sala[hidden]{display:none!important}
.sala-in{width:min(980px,calc(100vw - 40px));display:grid;gap:22px;padding:32px;border-radius:16px;background:#f6ecd2;text-align:center}
.sala h2{margin:0;font:400 clamp(34px,5vw,58px)/1.05 'Alfa Slab One',Georgia,serif}
.sala p{margin:0}
.sala-fichas{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}
.sala-ficha{display:grid;gap:4px;align-content:center;justify-items:center;padding:18px 12px;border-radius:14px;color:#fff;font-weight:700;font-size:20px}
.sala-ficha i{font-style:normal;font-size:64px;line-height:1.15}
.sala-ficha b{font-size:30px;line-height:1.1;font-weight:800}
.sala-ficha.falta{outline:5px dashed #f2a900;outline-offset:-9px}
.sala-ficha.espera{opacity:.62}
.sala button{font:inherit;cursor:pointer;border:0}
.sala-jugar{min-height:84px;border-radius:14px;background:#ffc93c;color:#1d2420;font-weight:800!important;font-size:34px!important}
.sala-jugar:disabled{background:#d9cba4;color:#5d5641;cursor:default;font-size:24px!important}
.sala-otro{justify-self:center;min-height:52px;padding:0 20px;background:none;color:inherit;font-weight:700!important;text-decoration:underline;text-underline-offset:4px}
.sala button:focus-visible{outline:4px solid #1c63bd;outline-offset:4px}`;

export class Panel {
  /** @param {import('./sala.js').Sala} sala */
  constructor(sala) {
    this.sala = sala;
    const e = document.createElement('style');
    e.textContent = ESTILO;
    document.head.append(e);
    const d = (this.d = document.createElement('div'));
    d.className = 'sala';
    d.hidden = true;
    d.innerHTML = `<div class="sala-in"><h2></h2><p role="status"></p><div class="sala-fichas"></div>
      <button class="sala-jugar" type="button">Jugar</button>
      <button class="sala-otro" type="button">Elegir otro juego</button></div>`;
    document.body.append(d);
    this.alJugar = () => {};
    this.boton = d.querySelector('.sala-jugar');
    this.boton.addEventListener('click', () => this.jugar());
    d.querySelector('.sala-otro').addEventListener('click', () => sala.volver());
  }
  get abierto() {
    return !this.d.hidden;
  }
  jugar() {
    if (this.abierto && !this.boton.disabled) this.alJugar();
  }
  /**
   * @param {{ titulo: string, texto?: string, fichas: { i: number, dice: string, clase?: string }[], boton: string, puede: boolean, alJugar: () => void }} o
   */
  mostrar({ titulo, texto = '', fichas, boton, puede, alJugar }) {
    this.alJugar = alJugar;
    this.d.querySelector('h2').textContent = titulo;
    this.d.querySelector('p').textContent = texto;
    this.d.querySelector('.sala-fichas').replaceChildren(
      ...fichas.map(({ i, dice, clase = '' }) => {
        const f = document.createElement('div');
        f.className = `sala-ficha ${clase}`;
        f.style.background = this.sala.color(i);
        for (const [tag, t] of [
          ['i', this.sala.cara(i)],
          ['b', this.sala.nombre(i)],
          ['span', dice],
        ]) {
          const e = document.createElement(tag);
          e.textContent = t;
          f.append(e);
        }
        return f;
      }),
    );
    this.boton.textContent = boton;
    this.boton.disabled = !puede;
    this.d.hidden = false;
  }
  cerrar() {
    this.d.hidden = true;
  }
}
