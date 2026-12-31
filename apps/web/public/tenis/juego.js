// The page: menu, getting in front of the camera, and the match on the screen.
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { Sonido } from '../ping-pong/sonido.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Cuerpo } from './cuerpo.js';
import { Escena } from './escena.js';
import { Partido, RIVALES, otro } from './partido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const leer = (k) => {
  try {
    return localStorage.getItem(`tenis-${k}`);
  } catch {
    return null;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(`tenis-${k}`, v);
  } catch {
    // Private windows: it just is not remembered.
  }
};
const DICEN = ['Fácil', 'Normal', 'Difícil'];
const PASO = 1.6; // metres on the court for each shoulder width you move
const RETRASO = 0.05; // seconds a camera takes to hand over what it saw
const LEVANTAR = 900; // ms with a hand up to begin
const PERDIDO = 1200; // ms out of sight before the match stops

// The signs on the court are painted once, so their letters have to be there first.
await Promise.race([
  document.fonts.load('74px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
let rival = Math.min(2, Math.max(0, Number(leer('rival')) || 0));
let partido = null;
let pausado = false;
let primero = 'yo';
let modo = null; // 'camara' or 'mouse'
let etapa = 'menu'; // menu, prepara, juego, fin
let xMouse = 0;
const teclas = new Set();

// ---------------------------------------------------------------- your body
const camara = new Camara({ cuerpo: llegaCuerpo, estado: cambiaCamara });
let vuelve = 0; // since when you are back in sight
const cuerpo = new Cuerpo((g) => {
  if (etapa !== 'juego' || pausado) return;
  golpear({ ...g, edad: (performance.now() - g.t) / 1000 + RETRASO });
});
function preparar(conCelu) {
  sonido.arrancar();
  cuerpo.borrar();
  modo = 'camara';
  etapa = 'prepara';
  $('aviso').textContent = '';
  $('menu').hidden = true;
  $('prepara').hidden = false;
  $('espejo').hidden = $('enlace').hidden = true;
  void (conCelu ? camara.conCelu() : camara.prenderAca());
}
function cambiaCamara({ fase, error, texto }) {
  if (error) {
    alMenu();
    $('aviso').textContent = texto;
    return;
  }
  if (etapa !== 'prepara') return;
  $('enlace').hidden = fase !== 'esperando' || !camara.link;
  if (fase === 'pidiendo')
    decir('Prendiendo la cámara', 'Si el navegador pregunta, tocá Permitir.');
  else if (fase === 'cargando') decir('Ya casi', 'La primera vez tarda unos segundos.');
  else if (fase === 'esperando' && camara.link) {
    dibujarQR($('qr'), camara.link);
    decir(
      'Escaneá el código con el celu',
      'Después apoyalo parado, mirándote, al lado de la pantalla.',
    );
  } else if (fase === 'esperando') decir('Preparando el código');
}
function llegaCuerpo(c) {
  cuerpo.muestra(c);
  const seVe = performance.now() - cuerpo.visto < 400;
  if (etapa === 'prepara') acomodarse(c, seVe);
  else if (etapa === 'fin' && cuerpo.arribaHace(c.t) > LEVANTAR) empezar();
  else if (etapa === 'juego') retratar($('mini'), c, false);
}
/** Out of sight, the match waits; back in sight, it goes on by itself. */
function vigilar(ahora) {
  if (etapa !== 'juego' || modo !== 'camara') return;
  const hace = ahora - cuerpo.visto;
  if (hace > 400) vuelve = 0;
  else vuelve ||= ahora;
  if (!pausado && hace > PERDIDO) {
    pausar(
      true,
      'No te veo',
      camara.fase === 'lista'
        ? 'Volvé frente a la cámara y el partido sigue solo.'
        : 'Se cortó la conexión con el celu. Fijate que tenga la pantalla prendida.',
    );
  } else if (pausado === 'No te veo' && vuelve && ahora - vuelve > 700) pausar(false);
}

function decir(titulo, detalle = '') {
  // Only when it changes: screen readers say it aloud each time.
  if ($('paso').textContent !== titulo) $('paso').textContent = titulo;
  if ($('detalle').textContent !== detalle) $('detalle').textContent = detalle;
}
/** You as the camera sees you, like in a mirror. A phone sends no picture: only the figure. */
function retratar(lienzo, c, conImagen) {
  const x = lienzo.getContext('2d');
  const { width: w, height: h } = lienzo;
  x.clearRect(0, 0, w, h);
  if (conImagen && camara.video.srcObject) {
    x.save();
    x.scale(-1, 1);
    x.drawImage(camara.video, -w, 0, w, h);
    x.restore();
  }
  dibujarCuerpo(lienzo, c, '#e4f04a');
}
/** One thing to do at a time: be seen, step back, raise the hand you play with. */
function acomodarse(c, seVe) {
  $('espejo').hidden = false;
  $('enlace').hidden = true;
  const v = $('vista');
  const ancho = Math.round(v.height * (c.ancho || 4 / 3));
  if (v.width !== ancho) v.width = ancho;
  retratar(v, c, true);
  let listo = 0;
  if (!seVe) decir('Ponete frente a la cámara', 'Tienen que entrar tu cabeza y tus brazos.');
  else if (cuerpo.escala > 0.36) decir('Alejate un poco', 'Dos pasos para atrás alcanzan.');
  else {
    decir('Levantá la mano con la que jugás', 'Dejala arriba hasta que se llene la barra.');
    listo = Math.min(1, cuerpo.arribaHace(c.t) / LEVANTAR);
  }
  $('carga').firstElementChild.style.transform = `scaleX(${listo})`;
  if (listo < 1) return;
  cuerpo.mano = cuerpo.levantada;
  cuerpo.centrar();
  empezar();
}

// ---------------------------------------------------------------- the match
const relojes = {};
function mostrar(id, texto, ms) {
  $(id).textContent = texto;
  $(id).classList.add('ve');
  clearTimeout(relojes[id]);
  relojes[id] = setTimeout(() => $(id).classList.remove('ve'), ms);
}
const PERDISTE = {
  afuera: 'Se te fue afuera',
  red: 'Quedó en la red',
  temprano: 'Le pegaste antes',
  tarde: 'Le pegaste tarde',
  lejos: 'Te quedó lejos',
  pasó: 'Pasó de largo',
};
const GANASTE = ['Punto tuyo', '¡Bien ahí!', '¡Qué punto!', '¡Golazo!'];
const nombre = (q) => (q === 'yo' ? 'Vos' : RIVALES[rival].nombre);

function golpear(g) {
  if (!partido || pausado) return;
  const le = partido.golpear({ ...g, mano: cuerpo.mano === 'izq' ? -1 : 1 });
  // A swing at nothing is heard too, so you know that it was seen.
  if (!le && g.fuerza > 0.25) sonido.toc(140, 0.08, 0.12, 'triangle');
}
const PASA = {
  saque({ quien }) {
    pintarTantos();
    const mio = quien === 'yo';
    if (partido.puntoDeOro) mostrar('golpe', 'El que gana este punto gana el game', 4000);
    const como = modo === 'camara' ? 'pegale al aire' : 'tocá la pantalla o la barra';
    mostrar('cartel', mio ? `Sacás vos: ${como}` : `Saca ${nombre(quien)}`, mio ? 60000 : 1600);
  },
  pega({ quien, fuerza, efecto, calidad, dif, saque }) {
    $('cartel').classList.remove('ve');
    escena.golpeo(quien);
    sonido.toc(300 + fuerza * 160, 0.4 + fuerza * 0.4, 0.09, 'triangle');
    sonido.toc(150, 0.35, 0.07);
    if (quien !== 'yo' || saque) return;
    let t = 'Justo';
    if (calidad <= 0.6) t = dif < 0 ? 'Un poco antes' : 'Un poco tarde';
    if (fuerza > 0.75) t += ', con todo';
    else if (efecto > 0.6) t += ', con efecto';
    mostrar('golpe', t, 900);
  },
  pique({ tipo, p }) {
    if (tipo === 'red') return sonido.red();
    escena.pico(p);
    sonido.toc(210, 0.22, 0.07);
  },
  punto({ quien, motivo, game }) {
    const mio = quien === 'yo';
    pintarTantos();
    sonido.punto(mio);
    let t = mio ? GANASTE[Math.floor(Math.random() * GANASTE.length)] : PERDISTE[motivo];
    if (mio && motivo === 'afuera') t = '¡Afuera! Punto tuyo';
    if (mio && motivo === 'red') t = '¡A la red! Punto tuyo';
    if (game) t = mio ? '¡Ganaste el game!' : `Game para ${nombre(quien)}`;
    mostrar('cartel', t, game ? 2100 : 1500);
  },
  fin({ gano }) {
    etapa = 'fin';
    sonido.final(gano);
    const g = partido.games;
    $('tFin').textContent = gano ? '¡Ganaste!' : `Ganó ${nombre('rival')}`;
    $('xFin').textContent =
      `${gano ? g.yo : g.rival} games a ${gano ? g.rival : g.yo}. El peloteo más largo fue de ${partido.mejorPeloteo} golpes.`;
    $('mFin').hidden = modo !== 'camara';
    $('fin').hidden = false;
    $('otra').focus();
  },
};
function pintarTantos() {
  for (const [id, quien] of [
    ['fYo', 'yo'],
    ['fRival', 'rival'],
  ]) {
    const [n, g, p] = $(id).children;
    n.textContent = nombre(quien);
    g.textContent = partido.games[quien];
    p.textContent = partido.tanto(quien);
    $(id).classList.toggle('saca', partido.saca === quien);
  }
}
function empezar() {
  sonido.arrancar();
  etapa = 'juego';
  pausado = false;
  vuelve = 0;
  partido = new Partido({ rival: RIVALES[rival], primero });
  partido.avisar = (que, d) => PASA[que](d);
  primero = otro(primero);
  for (const id of ['menu', 'prepara', 'fin', 'pausa']) $(id).hidden = true;
  $('juego').hidden = false;
  $('mini').hidden = modo !== 'camara';
  PASA.saque({ quien: partido.saca });
}
function pausar(si, titulo = 'En pausa', motivo = '') {
  if (etapa !== 'juego') return;
  pausado = si && titulo;
  $('pausa').hidden = !si;
  $('tPausa').textContent = titulo;
  $('xPausa').textContent = motivo;
  if (si) $('seguir').focus();
}
function alMenu() {
  etapa = 'menu';
  if (camara.fase !== 'apagada') camara.apagar();
  modo = partido = null;
  pausado = false;
  for (const id of ['prepara', 'juego', 'fin', 'pausa']) $(id).hidden = true;
  $('menu').hidden = false;
}

// ---------------------------------------------------------------- without a camera
function golpeDeMouse() {
  if (etapa !== 'juego' || modo !== 'mouse') return;
  const lado = partido.lugar && partido.lugar.x < partido.x.yo ? 1 : -1;
  golpear({ fuerza: 0.35 + Math.random() * 0.3, lado });
}
const apuntar = (e) => {
  // The middle half of the screen is the whole court: nobody has to reach the edges.
  xMouse = Math.min(4.5, Math.max(-4.5, (e.clientX / innerWidth - 0.5) * 14));
};
$('escena').addEventListener('pointermove', apuntar);
$('escena').addEventListener('pointerdown', (e) => {
  apuntar(e);
  golpeDeMouse();
});
addEventListener('keydown', (e) => {
  if (etapa !== 'juego') return;
  teclas.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (e.code === 'Space' && !pausado) {
    e.preventDefault();
    golpeDeMouse();
  }
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());

// ---------------------------------------------------------------- menu
function elegir(i) {
  rival = i;
  guardar('rival', i);
  [...$('rivales').children].forEach((b, k) => b.setAttribute('aria-checked', String(k === i)));
  escena.vestir(i);
}
RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.innerHTML = `<b>${r.nombre}</b><small>${DICEN[i]}</small>`;
  b.addEventListener('click', () => elegir(i));
  $('rivales').append(b);
});
elegir(rival);
alTocar('conCamara', () => preparar(false));
alTocar('conCelu', () => preparar(true));
alTocar('sinCamara', () => {
  modo = 'mouse';
  empezar();
});
alTocar('otra', empezar);
for (const id of ['cancelar', 'salir', 'salir2']) alTocar(id, alMenu);
alTocar('bPausa', () => pausar(true));
alTocar('seguir', () => pausar(false));
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  $('bSonido').textContent = sonido.mudo ? 'Activar sonido' : 'Silenciar';
});
addEventListener('pointerdown', () => sonido.arrancar());
addEventListener('pagehide', () => camara.apagar());
document.addEventListener('visibilitychange', () => document.hidden && !pausado && pausar(true));

/** Which way to go while the ball is coming and you are too far from it. */
function guiar() {
  const p = partido;
  const va = rival < 2 && p?.toca === 'yo' && !p.alAlcance && !p.pega ? p.lugar.x - p.x.yo : 0;
  const f = $('flecha');
  if (va) {
    f.textContent = va > 0 ? 'Movete para acá →' : '← Movete para acá';
    f.className = va > 0 ? 've der' : 've izq';
  } else f.classList.remove('ve');
}

let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  const conCuerpo = modo === 'camara';
  if (partido && !pausado) {
    const va = Number(teclas.has('ArrowRight')) - Number(teclas.has('ArrowLeft'));
    xMouse = Math.min(4.5, Math.max(-4.5, xMouse + va * dt * 6));
    partido.avanzar(dt, conCuerpo ? cuerpo.lateral * PASO : xMouse);
  }
  vigilar(performance.now());
  guiar();
  const yo = conCuerpo ? { manos: cuerpo.manos, mano: cuerpo.mano } : null;
  if (!pausado) escena.dibujar(dt, partido, yo, rival < 2);
}
requestAnimationFrame(cuadro);
