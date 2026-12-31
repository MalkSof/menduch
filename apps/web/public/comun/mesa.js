// The table two screens meet at: a computer and a phone, or two friends far apart. Its code goes in
// a link or in a drawing, and has to stay good: sending the link takes a phone to another app, which
// cuts the page off, and a phone may even load it again on coming back. So the page remembers its
// code, asks for the same one again, and both sides keep trying until the other is there.

const ESPERAS = [2, 3, 5, 8]; // seconds between tries, so as not to hit the server's limit
export const TEXTOS = {
  sinRed: 'No hay conexión. Fijate el wifi.',
  noEsta: 'Tu amigo no está en el juego. Pedile que lo abra, o que te mande otro link.',
  lleno: 'Tu amigo ya está jugando con otra persona.',
};

/** Kept while the tab lives. Without a value it only reads; `null` forgets it. */
export function recordar(clave, valor) {
  try {
    if (valor) sessionStorage.setItem(clave, valor);
    else if (valor === null) sessionStorage.removeItem(clave);
    return sessionStorage.getItem(clave);
  } catch {
    return null; // private windows
  }
}
let mia = null;
/** Who this page is: the server gives a place back to whoever knows its secret. */
export function llave() {
  mia ??= recordar('amigo-llave');
  if (!mia) {
    const azar = crypto.getRandomValues(new Uint8Array(16));
    mia = Array.from(azar, (b) => b.toString(16).padStart(2, '0')).join('');
    recordar('amigo-llave', mia);
  }
  return mia;
}

/**
 * Asks now, every time the connection comes back, and again a while after each failure.
 * @param {import('../vuelta-portena/enlace.js').Enlace} enlace
 * @param {{ pedir: () => Promise<any>, bien?: (r: any) => void, mal: (texto: string) => void }} a
 * @returns {{ probar: () => void, parar: () => void }}
 */
export function insistir(enlace, { pedir, bien = () => {}, mal }) {
  let intento = 0;
  let reloj = 0;
  let parado = false;
  const fallo = (texto) => !parado && !enlace.directo && mal(texto);
  const probar = async () => {
    clearTimeout(reloj);
    if (parado || !enlace.s?.connected) return; // tries again when it connects
    try {
      const r = await pedir();
      intento = 0;
      if (!parado) bien(r);
    } catch (e) {
      if (parado) return;
      fallo(e.message);
      reloj = setTimeout(probar, ESPERAS[Math.min(intento++, ESPERAS.length - 1)] * 1000);
    }
  };
  enlace.conectar(probar).then(
    () => enlace.s?.on('connect_error', () => fallo(TEXTOS.sinRed)),
    () => fallo(TEXTOS.sinRed),
  );
  return {
    probar: () => void probar(),
    parar() {
      parado = true;
      clearTimeout(reloj);
    },
  };
}

/**
 * Opens a table. `nombre` tells apart the ones of this page; `codigo` gets the code each time.
 * `fijo` is the code it has to have: the seats of `/juntos/` are the same in every game.
 */
export function abrirMesa(enlace, nombre, { codigo, mal, fijo = null }) {
  const guardado = `amigo-${location.pathname}${nombre}`;
  let mio = fijo ?? recordar(guardado);
  return insistir(enlace, {
    async pedir() {
      const { code } = await enlace.pedir('open', { ...(mio && { code: mio }), key: llave() });
      return code;
    },
    bien(code) {
      if (!fijo) {
        mio = code;
        recordar(guardado, code);
      }
      codigo(code);
    },
    mal,
  });
}

/** Goes to a friend's table, and waits there if they are away: call `probar` when they leave. */
export function irAMesa(enlace, code, { bien, mal }) {
  return insistir(enlace, {
    pedir: () => enlace.pedir('join', { code, key: llave() }),
    bien() {
      enlace.avisar(true);
      bien?.();
    },
    mal: (texto) =>
      mal(
        texto === TEXTOS.sinRed
          ? texto
          : /ya tiene otro|already has someone/.test(texto)
            ? TEXTOS.lleno
            : TEXTOS.noEsta,
      ),
  });
}
