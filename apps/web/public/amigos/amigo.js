// Playing with a friend who is on another device: the invitation, the connection and the panel
// that explains it, the same in every game. What the messages say is each game's business.
//
//   const amigo = new Amigo({ cambio: (hay) => {}, llega: (numeros) => {} });
//   ficha.append(panelAmigo(amigo, 'al boxeo'));
//   const codigo = Amigo.invitacion();          // the page was opened from an invitation
//   if (codigo) amigo.entrar(codigo); else amigo.invitar();
//   amigo.mandar([1, 2, 3]);                    // up to 9 numbers
//
// Messages can get lost, so each one has to carry the whole state. The one that invites is
// `soy === 'anfitrion'` and runs the match. Neither side has to do anything after a cut: both keep
// trying, `cambio(false)` and `cambio(true)` say how it goes, and the link stays the same.
import { invitar } from '../comun/invitar.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { dibujarQR } from '../vuelta-portena/qr.js';

const ESPERAS = [2, 3, 5, 8]; // seconds between tries, so as not to hit the server's limit
const TEXTOS = {
  sinRed: 'No hay conexión. Fijate el wifi.',
  noEsta: 'Tu amigo no está en el juego. Pedile que lo abra, o que te mande otro link.',
  lleno: 'Tu amigo ya está jugando con otra persona.',
};

/** Who this page is, kept while the tab lives: a phone may reload it on coming back to it. */
function recordar(clave, valor) {
  try {
    if (valor) sessionStorage.setItem(clave, valor);
    return sessionStorage.getItem(clave);
  } catch {
    return null; // private windows
  }
}
const letras = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');

export class Amigo {
  /** @param {{ link?: (url: string) => void, cambio?: (hay: boolean) => void, llega?: (d: number[]) => void, error?: (texto: string) => void }} a */
  constructor({ link = () => {}, cambio = () => {}, llega = () => {}, error = () => {} } = {}) {
    this.a = { link, cambio, llega, error };
    this.hay = false;
    this.soy = this.link = this.enlace = null;
    this.texto = ''; // what is wrong, to show as it is
    this.oyentes = new Set();
    this.vuelta = 0;
  }
  /** The code in the address, or null. */
  static invitacion() {
    return /^#([a-z]{6})$/i.exec(location.hash)?.[1].toUpperCase() ?? null;
  }

  /** Opens a table and gets its link. Calling it again does nothing. */
  invitar() {
    if (this.enlace) return;
    this.soy = 'anfitrion';
    const guardado = `amigo-${location.pathname}`;
    let codigo = recordar(guardado);
    this.abrir(async (e) => {
      const { code } = await e.pedir('open', { ...(codigo && { code: codigo }), key: this.llave });
      if (e !== this.enlace) return;
      codigo = code;
      recordar(guardado, code);
      this.link = `${location.origin}${location.pathname}#${code}`;
      this.a.link(this.link);
    });
  }
  /** Goes to a friend's table, and waits there if they are away. */
  entrar(codigo) {
    if (this.enlace) return;
    this.soy = 'visita';
    this.abrir(async (e) => {
      await e.pedir('join', { code: codigo, key: this.llave });
      if (e === this.enlace) e.avisar(true);
    });
  }
  abrir(pedido) {
    this.llave ??= recordar('amigo-llave') ?? recordar('amigo-llave', letras()) ?? letras();
    const e = (this.enlace = new Enlace({
      par: (hay) => {
        if (e !== this.enlace) return;
        this.hay = hay;
        if (hay) this.decir('');
        this.a.cambio(hay);
        this.avisar();
        if (!hay && this.soy === 'visita') void probar();
      },
      llega: (d) => e === this.enlace && this.a.llega(d),
    }));
    e.llama = this.soy === 'anfitrion';
    let intento = 0;
    const probar = async () => {
      clearTimeout(this.vuelta);
      if (e !== this.enlace || !e.s?.connected) return; // tries again when it connects
      try {
        await pedido(e);
        intento = 0;
        if (e === this.enlace) this.decir('');
      } catch (err) {
        if (e !== this.enlace) return;
        if (!e.directo && this.soy === 'visita') {
          this.decir(/ya tiene otro/.test(err.message) ? TEXTOS.lleno : TEXTOS.noEsta);
        } else if (!e.directo) this.decir(err.message);
        this.vuelta = setTimeout(probar, ESPERAS[Math.min(intento++, 3)] * 1000);
      }
    };
    void e.conectar(probar).then(
      () =>
        e.s?.on('connect_error', () => {
          if (e === this.enlace && !e.directo) this.decir(TEXTOS.sinRed);
        }),
      () => this.decir(TEXTOS.sinRed),
    );
  }
  decir(t) {
    if (this.texto !== t) {
      this.texto = t;
      if (t) this.a.error(t);
    }
    this.avisar();
  }
  avisar() {
    for (const f of this.oyentes) f();
  }

  /** @param {number[]} d up to 9 */
  mandar(d) {
    if (this.hay) this.enlace.mandar(d);
  }
  cerrar() {
    clearTimeout(this.vuelta);
    const e = this.enlace;
    this.enlace = this.link = null;
    this.hay = false;
    e?.cerrar();
    this.avisar();
  }
}

// ---------------------------------------------------------------- the panel
const ESTILO = `
.amigo{display:grid;gap:14px;padding:18px;border-radius:14px;text-align:left;background:#fff;color:#14202c;font-size:18px;line-height:1.35}
.amigo p{margin:0}
.amigo [hidden]{display:none!important}
.amigo-dice{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px}
.amigo-dice::before{content:'';flex:none;width:16px;height:16px;border-radius:50%;background:#e39a12}
.amigo.esta .amigo-dice::before{background:#1f9d4d}
.amigo-manda{display:grid;gap:14px}
.amigo button{min-height:64px;padding:8px 16px;border:0;border-radius:14px;font:inherit;font-weight:800;font-size:22px;cursor:pointer;
background:#f2c14b;color:#16202c}
.amigo button:focus-visible{outline:3px solid #1c6fd1;outline-offset:3px}
.amigo-nota:empty{display:none}
.amigo-nota{overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}
.amigo-lado{display:flex;align-items:center;gap:14px}
.amigo-lado canvas{width:128px;height:128px;flex:none;border-radius:6px}`;

/**
 * How to bring a friend, with the button to do it. Follows the connection by itself. `juego` is
 * as in "Te invito a jugar al boxeo".
 */
export function panelAmigo(amigo, juego) {
  if (!document.getElementById('amigo-estilo')) {
    const e = document.createElement('style');
    e.id = 'amigo-estilo';
    e.textContent = ESTILO;
    document.head.append(e);
  }
  const d = document.createElement('div');
  d.className = 'amigo';
  d.innerHTML = `
    <p class="amigo-dice" role="status"></p>
    <div class="amigo-manda">
      <button type="button">Mandar el link</button>
      <p class="amigo-nota" role="status"></p>
      <div class="amigo-lado">
        <canvas width="328" height="328" role="img" aria-label="Dibujo de cuadraditos para que entre tu amigo"></canvas>
        <p><b>¿Tu amigo está al lado?</b><br />Que apunte la cámara de su celu a este dibujo.</p>
      </div>
    </div>`;
  const ver = (q) => d.querySelector(q);
  let dibujado = null;
  const pintar = () => {
    let t = 'Esperando a tu amigo';
    if (amigo.soy === 'visita') t = 'Buscando a tu amigo';
    else if (!amigo.link) t = 'Preparando el link';
    if (amigo.texto) t = amigo.texto;
    if (amigo.hay) t = '¡Tu amigo ya está!';
    if (ver('.amigo-dice').textContent !== t) ver('.amigo-dice').textContent = t;
    d.classList.toggle('esta', amigo.hay);
    ver('.amigo-manda').hidden = amigo.hay || !amigo.link;
    if (amigo.link && amigo.link !== dibujado) {
      dibujado = amigo.link;
      dibujarQR(ver('canvas'), amigo.link);
    }
  };
  const boton = ver('button');
  boton.addEventListener('click', () => void invitar(boton, amigo.link, juego, ver('.amigo-nota')));
  amigo.oyentes.add(pintar);
  pintar();
  return d;
}
