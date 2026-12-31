// Puts it together: the menu, the camera or the keys, the two moves to learn, and the match.
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Escena } from './escena.js';
import { Gestos } from './gestos.js';
import { Partido, RIVALES } from './partido.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const leer = (k) => {
  try {
    return localStorage.getItem(`basquet-${k}`);
  } catch {
    return null;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(`basquet-${k}`, v);
  } catch {
    // Private windows: it just is not remembered.
  }
};
const DICEN = ['Fácil', 'Medio', 'Difícil'];

// The mural and the shirts are painted once, so their letters have to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
let rival = Math.min(2, Math.max(0, Number(leer('rival')) || 0));
let partido = null;
let pausado = false;
let modo = null; // 'camara' or 'manual' while playing
let practica = null; // { paso, desde } while learning the moves
let finDesde = 0;

// ---------------------------------------------------------------- what the player does
const manual = { x: 0, y: 0 };
const teclas = { izq: false, der: false };
const gestos = new Gestos((t) => tirar(t));
const manos = () => (modo === 'camara' ? gestos.mano : manual);

function tirar(t) {
  if (practica) {
    if (practica.paso === 2) empezar();
    return;
  }
  if (!partido || pausado) return;
  if (partido.fase !== 'fin') partido.tirar(t);
  else if (performance.now() - finDesde > 2500) empezar();
}
function moverManual(dt) {
  const va = (teclas.der ? 0.95 : 0) - (teclas.izq ? 0.95 : 0);
  manual.x += (va - manual.x) * (1 - Math.exp(-dt * 16));
}

// ---------------------------------------------------------------- the camera
let cam = null;
let dibujarCuerpo = null;
let visto = 0; // last time somebody was in the picture

async function camara() {
  if (cam) return cam;
  // Only now: it is the heavy part, and playing without a camera does not need it.
  const m = await import('../camara/camara.js');
  dibujarCuerpo = m.dibujarCuerpo;
  cam = new m.Camara({ cuerpo, estado: estadoCamara });
  return cam;
}
function cuerpo(c) {
  if (modo !== 'camara' && $('celu').hidden && !esperando) return;
  if (modo !== 'camara') practicar();
  gestos.muestra(c);
  if (gestos.hay) visto = performance.now();
  $('vista').hidden = false;
  pintarVista(c);
}
/** The small mirror: the picture, when it is this device's camera, and what was found in it. */
function pintarVista(c) {
  const v = $('vista');
  const x = v.getContext('2d');
  x.clearRect(0, 0, v.width, v.height);
  const { video } = cam;
  if (video?.videoWidth) {
    const e = Math.max(v.width / video.videoWidth, v.height / video.videoHeight);
    const w = video.videoWidth * e;
    const h = video.videoHeight * e;
    x.save();
    x.scale(-1, 1);
    x.drawImage(video, -(v.width + w) / 2, (v.height - h) / 2, w, h);
    x.restore();
  }
  dibujarCuerpo(v, c);
}
let esperando = false;
function esperar(si) {
  esperando = si;
  $('conCamara').disabled = si;
  $('conCamara').textContent = si ? 'Prendiendo la cámara' : 'Jugar con la cámara';
}
function estadoCamara({ fase, error, texto }) {
  if (error) {
    salir();
    $('aviso').textContent = texto;
    return;
  }
  if (fase === 'cargando' && esperando) $('conCamara').textContent = 'Preparando el juego';
  if ($('celu').hidden || !cam?.link) return;
  $('linkCelu').textContent = fase === 'esperando' ? '' : 'Celu conectado. Preparando el juego.';
  $('qr').hidden = fase !== 'esperando';
  if (fase === 'esperando') dibujarQR($('qr'), cam.link);
}
async function pedirCamara(como) {
  $('aviso').textContent = '';
  sonido.arrancar();
  try {
    const c = await camara();
    await como(c);
  } catch {
    salir();
    $('aviso').textContent = 'No se pudo cargar el juego con cámara. Fijate la conexión.';
  }
}

// ---------------------------------------------------------------- learning the two moves
const PASOS = [
  ['quieto', 'Alejate dos pasos: quiero verte la cabeza y las manos'],
  ['izquierda', 'Pelota a un costado'],
  ['arriba', 'Levantá los brazos para tirar'],
];
function ordenar(clase, texto) {
  $('orden').hidden = !texto;
  if (!texto) return;
  $('orden').className = clase;
  if ($('xOrden').textContent !== texto) $('xOrden').textContent = texto;
}
function practicar() {
  esperar(false);
  modo = 'camara';
  gestos.olvidar();
  visto = performance.now();
  practica = { paso: 0, desde: performance.now() };
  partido = null;
  $('menu').hidden = $('celu').hidden = true;
  $('juego').hidden = false;
  $('tablero').hidden = $('bPausa').hidden = true;
  $('botones').hidden = true;
  document.body.classList.remove('manual');
  document.body.classList.add('practica');
}
function avanzarPractica(ahora) {
  if (!gestos.hay) {
    practica.paso = 0;
    practica.desde = ahora;
  } else if (practica.paso === 0 && ahora - practica.desde > 900) practica.paso = 1;
  else if (practica.paso === 1 && Math.abs(gestos.mano.x) > 0.55) {
    practica.paso = 2;
    sonido.esquiva();
  }
  ordenar(...PASOS[practica.paso]);
}

// ---------------------------------------------------------------- the match
let relojCartel = 0;
function cartel(texto, clase = '', ms = 1100) {
  $('cartel').textContent = texto;
  $('cartel').className = `ve ${clase}`;
  clearTimeout(relojCartel);
  relojCartel = setTimeout(() => $('cartel').classList.remove('ve'), ms);
}
const FALLAS = {
  corto: () => (modo === 'camara' ? 'Corta: subí los brazos más rápido' : 'Corta'),
  derecha: () => 'Se fue a la derecha',
  izquierda: () => 'Se fue a la izquierda',
  aro: () => (partido.tiro.libre ? 'Pegó en el aro' : 'Te apuraron'),
};
const PASA = {
  posesion({ lugar }) {
    sonido.pique();
    if (lugar.vale === 3) cartel('Este vale 3', '', 900);
  },
  aviso: () => sonido.aviso(),
  esquiva: () => sonido.esquiva(),
  robo() {
    sonido.robo();
    cartel('Te la sacó', 'mal', 1300);
  },
  tapa() {
    sonido.robo();
    cartel('Te la tapó', 'mal', 1200);
  },
  afuera({ falla }) {
    if (falla !== 'corto') sonido.aro();
    cartel(FALLAS[falla](), 'mal', 1200);
  },
  adentro({ vale, limpia, racha }) {
    escena.enceste();
    sonido.adentro(limpia);
    $('puntos').textContent = partido.puntos;
    $('puntos').classList.remove('suma');
    void $('puntos').offsetWidth; // so the animation starts again
    $('puntos').classList.add('suma');
    let t = limpia ? `Limpia, +${vale}` : `Adentro, +${vale}`;
    if (racha >= 3) t = `${racha} seguidas, +${vale}`;
    cartel(t, 'bien');
  },
  fin() {
    finDesde = performance.now();
    sonido.chicharra();
    const { puntos, metidos, tiros, tapadas } = partido;
    const clave = `marca-${RIVALES[rival].id}`;
    const antes = Number(leer(clave)) || 0;
    if (puntos > antes) guardar(clave, puntos);
    $('tFin').textContent = puntos === 1 ? '1 punto' : `${puntos} puntos`;
    $('xFin').textContent =
      `Metiste ${metidos} de ${tiros} tiros y te cubriste ${tapadas} ${tapadas === 1 ? 'vez' : 'veces'}.`;
    let marca = antes ? `Tu mejor marca contra ${RIVALES[rival].nombre}: ${antes}.` : '';
    if (puntos > antes) marca = antes ? `Nueva marca: antes tenías ${antes}.` : '';
    $('xMarca').textContent = marca;
    $('xOtra').hidden = modo !== 'camara';
    $('fin').hidden = false;
    $('otra').focus();
  },
};

function empezar() {
  sonido.arrancar();
  practica = null;
  pausado = false;
  visto = performance.now();
  const p = new Partido({ rival: RIVALES[rival] });
  partido = p;
  p.avisar = (que, d) => PASA[que]?.(d);
  $('menu').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('juego').hidden = $('tablero').hidden = $('bPausa').hidden = false;
  $('botones').hidden = modo !== 'manual';
  document.body.classList.toggle('manual', modo === 'manual');
  document.body.classList.remove('practica');
  $('puntos').textContent = 0;
  cartel('A jugar', 'bien', 900);
}
/** The big order at the bottom: always the one thing to do now. */
function indicar() {
  const { fase, lado } = partido;
  if (fase === 'aviso' || fase === 'manotazo') {
    if (partido.aSalvo()) ordenar('quieto', 'Aguantá ahí');
    else ordenar(lado > 0 ? 'izquierda' : 'derecha', 'Cubrí la pelota');
  } else if (fase === 'abierto') ordenar('arriba', 'Tirá ahora');
  else ordenar('', '');
  const queda = Math.ceil(partido.queda);
  if ($('reloj').textContent !== String(queda)) {
    $('reloj').textContent = queda;
    $('reloj').parentElement.classList.toggle('poco', queda <= 10);
  }
}

const enCurso = () => !!partido && partido.fase !== 'fin';
let pausaSola = false; // paused because nobody was in the picture
function pausar(si, titulo = 'En pausa', texto = '') {
  if (!enCurso()) return;
  pausado = si;
  pausaSola = false;
  $('tPausa').textContent = titulo;
  $('xPausa').textContent = texto;
  $('pausa').hidden = !si;
  visto = performance.now();
  if (si) $('seguir').focus();
}
function vigilar(ahora) {
  if (modo !== 'camara' || !enCurso()) return;
  if (!pausado && ahora - visto > 1500) {
    pausar(true, 'No te veo', 'Ponete frente a la cámara y seguimos solos.');
    pausaSola = true;
    visto = -Infinity;
  } else if (pausado && pausaSola && gestos.hay && ahora - visto < 200) pausar(false);
}
function salir() {
  partido = practica = modo = null;
  pausado = false;
  cam?.apagar();
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = $('celu').hidden = true;
  $('vista').hidden = true;
  $('menu').hidden = false;
  document.body.classList.remove('manual', 'practica');
  esperar(false);
}

// ---------------------------------------------------------------- menu and keys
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

alTocar('conCamara', () => {
  esperar(true);
  void pedirCamara((c) => c.prenderAca());
});
alTocar('conCelu', () => {
  $('qr').hidden = true;
  $('linkCelu').textContent = 'Buscando el código.';
  $('celu').hidden = false;
  void pedirCamara((c) => c.conCelu());
});
alTocar('cancelarCelu', salir);
alTocar('sinCamara', () => {
  modo = 'manual';
  teclas.izq = teclas.der = false;
  empezar();
});
alTocar('otra', empezar);
for (const id of ['salir', 'salir2']) alTocar(id, salir);
alTocar('bPausa', () => pausar(true));
alTocar('seguir', () => pausar(false));
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  $('bSonido').textContent = sonido.mudo ? 'Activar sonido' : 'Silenciar';
});
for (const [id, tecla] of [
  ['aIzq', 'izq'],
  ['aDer', 'der'],
]) {
  $(id).addEventListener('pointerdown', () => (teclas[tecla] = true));
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) {
    $(id).addEventListener(e, () => (teclas[tecla] = false));
  }
}
const tiroManual = () => tirar({ fuerza: 1, x: 0 });
$('aTirar').addEventListener('pointerdown', tiroManual);
const FLECHAS = { ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der' };
addEventListener('keydown', (e) => {
  if (e.repeat || !enCurso()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') return pausar(!pausado);
  if (modo !== 'manual' || pausado) return;
  if (FLECHAS[e.code]) teclas[FLECHAS[e.code]] = true;
  else if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    tiroManual();
  }
});
addEventListener('keyup', (e) => {
  if (FLECHAS[e.code]) teclas[FLECHAS[e.code]] = false;
});
document.addEventListener('visibilitychange', () => document.hidden && !pausado && pausar(true));

let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  if (modo === 'manual') moverManual(dt);
  if (practica) avanzarPractica(ahora);
  vigilar(performance.now());
  if (partido && !pausado) {
    partido.mano = manos();
    partido.avanzar(dt);
    indicar();
  }
  escena.dibujar(pausado ? 0 : dt, partido, modo && manos());
}
requestAnimationFrame(cuadro);
