// Playing with a friend who is on another device: the invitation, the connection and the panel
// that explains it, the same in every game. What the messages say is each game's business.
//
//   const amigo = new Amigo({ cambio: (hay) => {}, llega: (numeros) => {} });
//   ficha.append(panelAmigo(amigo));
//   const codigo = Amigo.invitacion();          // the page was opened from an invitation
//   if (codigo) amigo.entrar(codigo); else amigo.invitar();
//   amigo.mandar([1, 2, 3]);                    // up to 9 numbers
//
// Messages can get lost, so each one has to carry the whole state. The one that invites is
// `soy === 'anfitrion'` and runs the match. Neither side has to do anything after a cut: both keep
// trying, `cambio(false)` and `cambio(true)` say how it goes, and the link stays the same.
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
.amigo-botones{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}
.amigo-botones a,.amigo-botones button{display:grid;place-items:center;min-height:60px;padding:8px 16px;border:0;border-radius:10px;
font:inherit;font-weight:800;text-align:center;text-decoration:none;cursor:pointer;background:#dfe6ec;color:#14202c}
.amigo-botones a{background:#117a3d;color:#fff}
.amigo-lado{display:flex;align-items:center;gap:14px}
.amigo-lado canvas{width:128px;height:128px;flex:none;border-radius:6px}
.amigo-link{overflow-wrap:anywhere;-webkit-user-select:all;user-select:all}`;

/**
 * How to bring a friend, with the buttons to do it. Follows the connection by itself. `invita`
 * is the message that goes with the link.
 */
export function panelAmigo(amigo, { invita = '¡Jugá conmigo en Menduch! Tocá acá:' } = {}) {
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
      <div class="amigo-botones">
        <a target="_blank" rel="noopener">Mandar por WhatsApp</a>
        <button type="button">Copiar el link</button>
      </div>
      <p class="amigo-link" hidden></p>
      <div class="amigo-lado">
        <canvas width="328" height="328" role="img" aria-label="Código QR para que entre tu amigo"></canvas>
        <p><b>¿Está al lado tuyo?</b><br />Que apunte la cámara de su celu acá.</p>
      </div>
    </div>`;
  const ver = (q) => d.querySelector(q);
  let dibujado = null;
  const pintar = () => {
    const anfitrion = amigo.soy !== 'visita';
    let t = anfitrion ? 'Mandale el link a tu amigo' : 'Buscando a tu amigo';
    if (anfitrion && !amigo.link) t = 'Preparando el link';
    if (amigo.texto) t = amigo.texto;
    if (amigo.hay) t = '¡Tu amigo ya está!';
    if (ver('.amigo-dice').textContent !== t) ver('.amigo-dice').textContent = t;
    d.classList.toggle('esta', amigo.hay);
    ver('.amigo-manda').hidden = amigo.hay || !amigo.link;
    if (amigo.link && amigo.link !== dibujado) {
      dibujado = amigo.link;
      ver('a').href = `https://wa.me/?text=${encodeURIComponent(`${invita} ${amigo.link}`)}`;
      ver('.amigo-link').textContent = amigo.link;
      dibujarQR(ver('canvas'), amigo.link);
    }
  };
  ver('button').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(amigo.link);
      ver('button').textContent = 'Link copiado';
      setTimeout(() => (ver('button').textContent = 'Copiar el link'), 2000);
    } catch {
      ver('.amigo-link').hidden = false; // to copy by hand
    }
  });
  amigo.oyentes.add(pintar);
  pintar();
  return d;
}
