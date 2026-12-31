// The phone's side: it is the paddle. It finds the strokes itself, with every sample of its sensors,
// and sends them to the computer, which runs the match.
import { llave } from '../comun/mesa.js';
import { lugarDe } from '../juntos/juegos.js';
import { enJuntos, sentarse } from '../juntos/silla.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { DetectorDeGolpes, arribaDesdeAngulos } from './golpe.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const RAD = Math.PI / 180;
const CADA = 25; // ms between messages
let codigo = location.hash
  .slice(1)
  .replace(/[^a-z]/gi, '')
  .slice(0, 6)
  .toUpperCase();
$('pide').hidden = codigo.length === 6;
if (enJuntos) $('conectar').textContent = 'Listo';
addEventListener('hashchange', () => location.reload()); // scanned another code with this page open

let cable = null;
let adentro = false;
let orden = 0;
let luz = null;
const sonido = new Sonido();

// ---------------------------------------------------------------- sensors
const NADA = { x: 0, y: 0, z: 0 };
let arriba = NADA;
let oye = false;
let muestras = 0;
let sinSensores = false;
let silla = null; // in `/juntos/`
const golpe = { n: 0, pico: 0, efecto: 0, lado: 0, t: 0 };
const detector = new DetectorDeGolpes((g) => pegar(g));

function pegar(g) {
  Object.assign(golpe, g);
  golpe.n++;
  mandar(); // at once: the ball is on its way
}
function alMover(e) {
  const r = e.rotationRate;
  const t = performance.now();
  if (r && r.alpha !== null) {
    muestras++;
    // Every phone browser gives alpha, beta, gamma around x, y, z here, in degrees per second.
    detector.muestra(t, { x: r.alpha * RAD, y: r.beta * RAD, z: r.gamma * RAD }, arriba);
    return;
  }
  // No gyroscope (some cheap phones): the shake stands for the speed, without side or spin.
  const a = e.accelerationIncludingGravity;
  if (!a || a.x === null) return;
  muestras++;
  const fuerza = Math.abs(Math.hypot(a.x, a.y, a.z) - 9.8);
  detector.muestra(t, { x: fuerza * 0.6, y: 0, z: 0 }, NADA);
}
function alGirar(e) {
  if (e.beta !== null) arriba = arribaDesdeAngulos(e.beta, e.gamma);
}
/** Has to come straight from a tap: iPhones ask for permission, both questions at once. */
async function pedirSensores() {
  if (oye) return true;
  const M = window.DeviceMotionEvent;
  const O = window.DeviceOrientationEvent;
  if (!M) return false;
  try {
    const r = await Promise.all([
      M.requestPermission?.() ?? 'granted',
      O?.requestPermission?.() ?? 'granted',
    ]);
    // Some browsers answer 'prompt' and send the movement all the same.
    if (r[0] === 'denied') return false;
  } catch {
    return false;
  }
  addEventListener('devicemotion', alMover);
  addEventListener('deviceorientation', alGirar);
  oye = true;
  return true;
}
async function prender() {
  try {
    luz ||= await navigator.wakeLock?.request('screen');
    luz?.addEventListener('release', () => (luz = null));
  } catch {
    // The screen may go off; the computer will say so.
  }
}
async function pantalla() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    }
    await screen.orientation?.lock?.('portrait'); // or it would turn with every stroke
  } catch {
    // iPhones do not allow it. The game works the same.
  }
}
document.addEventListener('visibilitychange', () => !document.hidden && adentro && void prender());

// ---------------------------------------------------------------- connection
$('conectar').addEventListener('click', () => void conectar());
async function conectar() {
  if (codigo.length !== 6 || !$('pide').hidden) codigo = $('codigo').value.trim().toUpperCase();
  if (!/^[A-Z]{6}$/.test(codigo)) {
    $('nota').textContent = 'El código tiene 6 letras.';
    return;
  }
  $('conectar').disabled = true;
  $('nota').textContent = 'Conectando';
  sonido.arrancar();
  const permiso = pedirSensores();
  void pantalla();
  void prender();
  if (!(await permiso)) {
    afuera(
      'Así el celu no puede ser la paleta. Cerrá esta página, volvé a apuntar al dibujo y tocá Permitir. Si no sale, pedile ayuda a un grande.',
    );
    return;
  }
  cable?.cerrar();
  if (enJuntos) return sentar();
  cable = new Enlace({
    par: (hay) => !hay && adentro && afuera('Se cortó. Tocá Conectar otra vez.'),
    llega: contar,
  });
  try {
    await cable.conectar(entrar);
  } catch {
    fallo('No hay internet. Fijate el wifi y tocá Conectar otra vez.');
  }
  setTimeout(() => {
    if (!adentro && $('conectar').disabled)
      fallo('No encuentro la compu. Fijate que siga abierto el juego y tocá Conectar otra vez.');
  }, 9000);
}
/** One of several people in front of the same screen: the seat lasts from game to game. */
function sentar() {
  silla = sentarse(lugarDe('ping-pong'), codigo, {
    entra: jugar,
    sale() {
      adentro = false;
      poner('dice', 'Esperá un momento');
    },
    llega: contar,
    ubica(yo, [lado]) {
      if (sinSensores) return;
      const donde = ['', 'mirá la izquierda', 'mirá la derecha'][lado];
      poner('que', donde ? `${yo.cara} ${yo.nombre}: ${donde}` : `${yo.cara} ${yo.nombre}`);
    },
    mal: (t) => !adentro && ($('nota').textContent = t),
  });
  cable = silla.enlace;
}
/** Also runs when the connection comes back: the code is good while the computer stays open. */
async function entrar() {
  try {
    await cable.pedir('join', { code: codigo, key: llave() });
    cable.par = true;
    jugar();
  } catch (e) {
    if (!cable?.directo) fallo(e.message);
  }
}
function jugar() {
  aviso = null;
  adentro = true;
  $('entrar').hidden = true;
  $('paleta').hidden = false;
  $('conectar').disabled = false;
  $('nota').textContent = '';
  setTimeout(() => {
    sinSensores = !muestras;
    if (sinSensores) $('que').textContent = 'Este celu no manda movimiento';
  }, 2000);
}
function fallo(t) {
  afuera(t);
  cable?.cerrar();
  cable = null;
  $('pide').hidden = false;
  $('codigo').value = codigo;
}
function afuera(t) {
  adentro = false;
  $('entrar').hidden = false;
  $('paleta').hidden = true;
  $('conectar').disabled = false;
  $('nota').textContent = t;
}

const tres = (v) => Math.round(v * 1000) / 1000;
function mandar() {
  if (!adentro) return;
  const { n, pico, efecto, lado, t } = golpe;
  const hace = Math.min(9999, Math.round(performance.now() - t));
  cable.mandar([
    ...[arriba.x, arriba.y, arriba.z].map(tres),
    n,
    tres(pico),
    tres(efecto),
    tres(lado),
    hace,
    orden,
  ]);
}
setInterval(mandar, CADA);
$('accion').addEventListener('click', () => {
  orden++;
  mandar();
});

// ---------------------------------------------------------------- what the computer says
let aviso = null;
const DICE = [
  'Movelo como si le pegaras',
  'Mirá la compu',
  '¡Sacás vos! Movelo',
  'En pausa',
  'Terminó el partido',
  'Ahora juegan otros. Mirá la pantalla',
];
const MIRA = 5;
const BOTON = ['Jugar', 'Pausa', 'Pausa', 'Seguir', 'Otra vez'];
const poner = (id, t) => {
  if ($(id).textContent !== t) $(id).textContent = t;
};
function contar([estado, mios, suyos, n, que, ms]) {
  if (aviso === null) aviso = n;
  else if (n !== aviso) {
    aviso = n;
    navigator.vibrate?.(que === 3 ? [60, 60, 60] : ms); // iPhones do not vibrate: they knock
    if (que === 1) {
      sonido.paleta(0.8);
      $('goma').classList.add('pega');
      setTimeout(() => $('goma').classList.remove('pega'), 90);
    }
  }
  poner('tantos', estado === 0 || estado === MIRA ? '' : `${mios}-${suyos}`);
  poner('dice', DICE[estado] ?? '');
  poner('accion', BOTON[estado] ?? 'Jugar');
  $('accion').hidden = estado === MIRA;
  silla?.ofrecerOtro(estado === 0 || estado === 3);
}
