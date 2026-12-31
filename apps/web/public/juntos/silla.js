// The phone's side of `/juntos/`. It sits down once with the party's code and keeps its seat while
// the big screen goes from game to game: the screen says where it is, and the phone opens the page
// that goes with that place. Every page of a phone uses this, the games' controllers too.
import { insistir, recordar } from '../comun/mesa.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { CARAS, COLORES, LUGARES, UBICA, VUELVE } from './juegos.js';

/** This controller was opened by a party. */
export const enJuntos = new URLSearchParams(location.search).has('juntos');
export const codigoDeLink = () => /^#([a-z]{6})$/i.exec(location.hash)?.[1].toUpperCase() ?? '';

/** Whose phone this is. Kept after closing the page: scanning again gives them their seat back. */
function llavero() {
  try {
    let k = localStorage.getItem('juntos-llave');
    if (!k) {
      const azar = crypto.getRandomValues(new Uint8Array(16));
      k = Array.from(azar, (b) => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem('juntos-llave', k);
    }
    return k;
  } catch {
    // Private windows: it lasts as long as the tab.
    let k = recordar('juntos-llave');
    k ??= Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    recordar('juntos-llave', k);
    return k;
  }
}

/**
 * Sits down, and keeps trying whenever the connection goes. `entra` and `sale` say how that is
 * going; `ubica` gets who this phone is and what else the screen says of the place.
 * @param {number} lugar the place this page is for
 * @param {string} codigo
 * @param {{ entra: () => void, sale: () => void, llega?: (d: number[]) => void, ubica?: (yo: any, extra: number[]) => void, mal: (t: string) => void }} a
 */
export function sentarse(lugar, codigo, { entra, sale, llega = () => {}, ubica = () => {}, mal }) {
  let seFue = false;
  const enlace = new Enlace({
    par(hay) {
      if (seFue) return;
      if (hay) return entra();
      sale();
      intento.probar();
    },
    llega(d) {
      if (seFue) return;
      if (d[0] !== UBICA) return llega(d);
      const [, donde, i, c, ...extra] = d;
      const alla = LUGARES[donde];
      if (alla && donde !== lugar) {
        seFue = true;
        enlace.cerrar();
        location.replace(`${alla.celu}?juntos#${codigo}`);
        return;
      }
      ubica({ i, ...CARAS[c], color: COLORES[i] }, extra);
    },
  });
  const intento = insistir(enlace, {
    pedir: () => enlace.pedir('sit', { code: codigo, key: llavero() }),
    bien: ({ here }) => here && enlace.avisar(true),
    mal,
  });
  const otro = document.createElement('button');
  otro.type = 'button';
  otro.textContent = 'Elegir otro juego';
  otro.hidden = true;
  otro.style.cssText =
    'position:fixed;left:16px;right:16px;bottom:max(16px,env(safe-area-inset-bottom));z-index:5;font-size:20px';
  otro.addEventListener('click', () => {
    // More than once, because a message can get lost.
    for (let k = 0; k < 3; k++) setTimeout(() => enlace.par && enlace.mandar([VUELVE]), k * 150);
  });
  document.body.append(otro);
  return {
    enlace,
    /** Between matches and in a pause, the phone can also take everybody to another game. */
    ofrecerOtro(si) {
      if (otro.hidden === si) otro.hidden = !si;
    },
    /** Not playing any more. */
    async levantarse() {
      seFue = true;
      intento.parar();
      await enlace.pedir('stand').catch(() => {});
      enlace.cerrar();
    },
  };
}
