// The big screen of `/juntos/`: everybody comes in with their phone, somebody picks a game, and the
// phones follow the screen there. Two steps, each with one thing to do.
import { abrirMesa } from '../comun/mesa.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { ELIGE, LUGARES, lugarDe } from './juegos.js';
import { Sala } from './sala.js';

const $ = (id) => document.getElementById(id);
const direccion = (location.host + location.pathname).replace(/^www\.|\/$/g, '');
/** From the menu of a game: the game is already chosen. */
const directo = lugarDe(new URLSearchParams(location.search).get('juego'));
const ENTRAN = 0;
const ELIGEN = 1;
let paso = ENTRAN;

/** What a phone says while they choose: [88, faces changed, "we are all here", games chosen, game]. */
class Escucha {
  constructor(i) {
    this.i = i;
    this.par = false;
    this.previo = null;
    this.enlace = new Enlace({
      par: (hay) => {
        this.par = hay;
        this.previo = null;
        if (hay) sala.recibir(i);
        sala.ubicar();
        pintar();
      },
      llega: (d) => this.llega(d),
    });
    this.enlace.llama = true;
  }
  abrir(fijo) {
    abrirMesa(this.enlace, '', { fijo, codigo: () => {}, mal: () => {} });
  }
  /** Every message repeats the last of each, so losing one message loses nothing. */
  llega([que, caras, listos, elegidos, juego]) {
    if (que !== ELIGE) return;
    const p = this.previo;
    this.previo = { caras, listos, elegidos };
    if (!p) return;
    if (caras !== p.caras) {
      sala.cambiarCara(this.i);
      sala.ubicar();
      pintar();
    }
    if (this.i !== jefe()) return;
    if (listos !== p.listos) ir(paso === ENTRAN ? ELIGEN : ENTRAN);
    else if (elegidos !== p.elegidos && paso === ELIGEN) elegir(juego);
  }
}
const sala = new Sala(0, {
  crear: (i) => new Escucha(i),
  codigo(c) {
    dibujarQR($('qr'), `${location.origin}${location.pathname}celu.html#${c}`);
    $('codigo').textContent = c;
  },
  error(t) {
    for (const e of document.querySelectorAll('.aviso')) e.textContent = t;
  },
  extra: () => [paso, jefe(), sala.presentes.length],
});
/** Somebody has to choose: whoever came first and is still here. */
const jefe = () => sala.presentes[0] ?? -1;

function elegir(n) {
  const minimo = LUGARES[n]?.minimo;
  if (minimo && sala.presentes.length >= minimo) sala.ir(n);
}
function ir(a) {
  if (a === ELIGEN && !sala.presentes.length) return;
  if (a === ELIGEN && directo > 0) return elegir(directo);
  paso = a;
  pintar();
  sala.ubicar();
}

function sillas(donde) {
  donde.replaceChildren(
    ...[0, 1, 2, 3].map((i) => {
      const d = document.createElement('div');
      const esta = sala.mandos[i]?.par;
      d.className = 'silla';
      d.classList.toggle('esta', !!esta);
      if (!esta) {
        d.textContent = 'Libre';
        return d;
      }
      d.style.background = sala.color(i);
      const [cara, nombre] = ['i', 'b'].map((t) => document.createElement(t));
      cara.textContent = sala.cara(i);
      nombre.textContent = sala.nombre(i);
      d.append(cara, nombre);
      return d;
    }),
  );
}
const botones = LUGARES.slice(1).map((l, k) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'juego';
  const foto = document.createElement('img');
  foto.src = l.foto;
  foto.alt = '';
  const letras = document.createElement('span');
  const [nombre, texto] = [document.createElement('b'), document.createElement('em')];
  nombre.textContent = l.nombre;
  texto.style.fontStyle = 'normal';
  letras.append(nombre, texto);
  b.append(foto, letras);
  b.addEventListener('click', () => elegir(k + 1));
  $('juegos').append(b);
  return { b, texto, l };
});
function pintar() {
  const n = sala.presentes.length;
  $('entran').hidden = paso !== ENTRAN;
  $('eligen').hidden = paso !== ELIGEN;
  sillas($('sillasEntran'));
  sillas($('sillasEligen'));
  const faltan = n > 0 && directo > 0 && n < LUGARES[directo].minimo;
  $('estamos').disabled = n === 0 || faltan;
  $('estamos').textContent = n ? 'Ya estamos todos' : 'Esperando el primer celu…';
  if (faltan) $('estamos').textContent = 'Falta uno más para jugar';
  for (const { b, texto, l } of botones) {
    b.disabled = n < l.minimo;
    texto.textContent = b.disabled ? 'Falta uno más para jugar' : l.texto;
  }
}

$('estamos').addEventListener('click', () => ir(ELIGEN));
$('masGente').addEventListener('click', () => ir(ENTRAN));

if (matchMedia('(pointer: coarse) and (max-width: 860px)').matches) {
  // A phone cannot be the big screen: it says where to open it, or goes in with the letters.
  $('celu').hidden = false;
  $('direccion').textContent = direccion;
  $('formulario').addEventListener('submit', (e) => {
    e.preventDefault();
    const c = $('letras').value.trim().toUpperCase();
    if (/^[A-Z]{6}$/.test(c)) location.assign(`celu.html#${c}`);
    else $('nota').textContent = 'Son 6 letras. Fijate en la pantalla grande.';
  });
} else {
  $('link').textContent = direccion;
  // Coming back from a game, everybody is here already.
  if (sala.jugadores.length && directo < 1) paso = ELIGEN;
  sala.abrir();
  pintar();
}
