// A phone in `/juntos/` while they choose. It comes in by itself on opening the link, shows who it
// is, and whoever came first picks the game from here: the big screen may be a TV across the room.
import { ELIGE, LUGARES } from './juegos.js';
import { codigoDeLink, sentarse } from './silla.js';

const $ = (id) => document.getElementById(id);
const codigo = codigoDeLink();
const veces = { caras: 0, listos: 0, elegidos: 0 };
let juego = 0;
let silla = null;
let luz = null;
addEventListener('hashchange', () => location.reload()); // scanned another code with this page open

function afuera(titulo, texto) {
  $('buscando').hidden = false;
  $('adentro').hidden = true;
  $('tBuscando').textContent = titulo;
  $('nota').textContent = texto;
  document.body.style.background = '';
}
async function prender() {
  try {
    luz ||= await navigator.wakeLock?.request('screen');
    luz?.addEventListener('release', () => (luz = null));
  } catch {
    // The screen may go off: touching it brings the phone back.
  }
}
document.addEventListener('visibilitychange', () => !document.hidden && void prender());

function pintar({ i, cara, nombre, color }, [paso, jefe, cuantos]) {
  $('buscando').hidden = true;
  $('adentro').hidden = false;
  document.body.style.background = color;
  $('cara').textContent = cara;
  $('nombre').textContent = nombre;
  const elige = i === jefe;
  $('listos').hidden = !elige;
  $('listos').textContent = paso ? 'Falta alguien' : 'Ya estamos todos';
  $('listos').className = paso ? 'chico' : 'boton';
  $('juegos').hidden = !elige || !paso;
  $('cambiar').hidden = !!paso;
  let t = paso ? 'Otro está eligiendo el juego' : 'Mirá la pantalla grande';
  if (elige) t = paso ? '¿A qué jugamos?' : '¿Falta alguien? Que apunte al dibujo';
  $('dice').textContent = t;
  for (const { b, l } of botones) {
    b.disabled = cuantos < l.minimo;
    b.textContent = b.disabled ? `${l.nombre}: falta uno más` : l.nombre;
  }
}

function mandar() {
  if (!silla?.enlace.par) return;
  silla.enlace.mandar([ELIGE, veces.caras, veces.listos, veces.elegidos, juego]);
}
function contar(que) {
  veces[que]++;
  mandar();
}
const botones = LUGARES.slice(1).map((l, k) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.addEventListener('click', () => {
    juego = k + 1;
    contar('elegidos');
  });
  $('juegos').append(b);
  return { b, l };
});

if (codigo) {
  silla = sentarse(0, codigo, {
    entra() {
      void prender();
      mandar(); // what was tapped until now is not news
    },
    sale: () => afuera('Un momento…', 'La pantalla grande ya vuelve.'),
    ubica: pintar,
    mal: (t) => afuera('No pude entrar', t),
  });
  setInterval(mandar, 300);
  $('cambiar').addEventListener('click', () => contar('caras'));
  $('listos').addEventListener('click', () => contar('listos'));
  $('salir').addEventListener('click', () => {
    void silla.levantarse();
    afuera('¡Chau!', 'Para volver, apuntá otra vez al dibujo de la pantalla grande.');
  });
} else afuera('Falta el código', 'Apuntá con la cámara al dibujo de la pantalla grande.');
