// The phone's side: it is the club. It finds the swing itself, with every sample of its sensors, and
// tells the computer, which runs the round.
import { llave } from '../comun/mesa.js';
import { lugarDe } from '../juntos/juegos.js';
import { enJuntos, sentarse } from '../juntos/silla.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { arribaDesdeAngulos } from '../ping-pong/golpe.js';
import { ATRAS, DetectorDeSwing, LISTO, SIGUE, desvioDe, fuerzaDe } from './swing.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const RAD = Math.PI / 180;
const CADA = 33; // ms between messages
let codigo = location.hash
  .slice(1)
  .replace(/[^a-z]/gi, '')
  .slice(0, 6)
  .toUpperCase();
$('pide').hidden = codigo.length === 6;
if (enJuntos) $('conectar').textContent = 'Listo';
addEventListener('hashchange', () => location.reload()); // scanned another code with this page open

const JUEGA = 1; // what the computer says: it is time to hit the ball
const MENU = 0;
let cable = null;
let adentro = false;
let orden = 0;
let mira = 0;
let luz = null;
let estado = MENU;
let marca = 0;
const sonido = new Sonido();

// ---------------------------------------------------------------- sensors
let arriba = null;
let oye = false;
let muestras = 0;
let avisoMarca = false;
const golpe = { n: 0, atras: 0, desvio: 0, t: 0 };
const detector = new DetectorDeSwing((g) => {
  Object.assign(golpe, { n: golpe.n + 1, atras: g.atras, desvio: desvioDe(g.giro), t: g.t });
  mandar(); // at once: they are waiting to see it go
});

const escucha = () => estado === JUEGA || estado === MENU;
function alMover(e) {
  const r = e.rotationRate;
  if (!r || r.alpha === null) return;
  muestras++;
  if (!escucha()) return;
  // The time of the sample, not of its arrival: the turns are added up with it.
  const ahora = performance.now();
  const t = Math.abs(e.timeStamp - ahora) < 500 ? e.timeStamp : ahora;
  const antes = detector.fase;
  detector.muestra(t, { x: r.alpha * RAD, y: r.beta * RAD, z: r.gamma * RAD }, arriba);
  if (detector.fase === LISTO && antes !== LISTO && antes !== ATRAS) {
    navigator.vibrate?.(35); // iPhones do not vibrate: they sound
    sonido.listo();
  }
  const llego = detector.fase === ATRAS && marca > 0 && detector.maximo >= marca;
  if (llego && !avisoMarca) {
    navigator.vibrate?.(60);
    sonido.marca();
  }
  avisoMarca = llego;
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
    await screen.orientation?.lock?.('portrait'); // or it would turn with every swing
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
      'Cerrá esta página, abrila otra vez y tocá Permitir. Si no sale, pedile ayuda a un grande.',
    );
    return;
  }
  cable?.cerrar();
  if (enJuntos) return sentar();
  cable = new Enlace({
    par: (hay) => !hay && adentro && afuera('Se cortó la conexión con la compu.'),
    llega: contar,
  });
  try {
    await cable.conectar(entrar);
  } catch {
    fallo('No hay conexión. Probá de nuevo.');
  }
  setTimeout(() => {
    if (!adentro && $('conectar').disabled) fallo('No hay conexión con la compu. Probá de nuevo.');
  }, 9000);
}
let silla = null;
let yo = ''; // the animal of whoever holds this phone, in `/juntos/`
/** One of several people in front of the same screen: the seat lasts from game to game. */
function sentar() {
  silla = sentarse(lugarDe('golf'), codigo, {
    entra: jugar,
    sale: () => (adentro = false),
    llega: contar,
    ubica: ({ cara, nombre }) => (yo = `${cara} ${nombre}`),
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
  $('palo').hidden = false;
  $('conectar').disabled = false;
  $('nota').textContent = '';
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
  $('palo').hidden = true;
  $('conectar').disabled = false;
  $('nota').textContent = t;
}

const tres = (v) => Math.round(v * 1000) / 1000;
function mandar() {
  if (!adentro) return;
  const activo = detector.fase === ATRAS || detector.fase === LISTO;
  cable.mandar([
    detector.fase,
    activo ? tres(detector.atras) : 0,
    golpe.n,
    tres(golpe.atras),
    tres(golpe.desvio),
    Math.min(9999, Math.round(Math.max(0, performance.now() - golpe.t))),
    orden,
    mira,
  ]);
}
setInterval(mandar, CADA);
$('accion').addEventListener('click', () => {
  orden++;
  detector.soltar();
  mandar();
});
for (const [id, paso] of [
  ['izq', -1],
  ['der', 1],
]) {
  let repite = null;
  const mover = () => {
    mira += paso;
    mandar();
  };
  const parar = () => clearInterval(repite);
  $(id).addEventListener('pointerdown', () => {
    mover();
    parar();
    repite = setInterval(mover, 160);
  });
  for (const e of ['pointerup', 'pointercancel', 'pointerleave']) $(id).addEventListener(e, parar);
}

// ---------------------------------------------------------------- what the computer says
let aviso = null;
const BOTON = [
  'Jugar',
  'Pausa',
  'Pausa',
  'Seguir',
  'Jugar otra vez',
  'Ya lo tengo',
  'Seguir',
  'Pausa',
  'Pausa',
  'Jugar',
];
const DICE = [
  '',
  '',
  'Mirá la pantalla',
  'En pausa',
  '¡Terminaron!',
  '',
  'Mirá la pantalla',
  'Le toca a tu amigo',
  'Esperá tu turno',
  '¡Listo! Mirá la pantalla',
];
const poner = (id, t) => {
  if ($(id).textContent !== t) $(id).textContent = t;
};
function contar([est, corto, mil, jugador, golpes, n, que, ms]) {
  if (est !== estado) {
    estado = est;
    detector.soltar();
  }
  detector.corto = corto === 1;
  marca = mil / 1000;
  if (aviso === null) aviso = n;
  else if (n !== aviso) {
    aviso = n;
    navigator.vibrate?.(que === 2 ? [80, 60, 80, 60, 160] : que === 3 ? [60, 60, 60] : ms);
    if (que === 1) sonido.golpe(0.6, detector.corto);
    if (que === 2) sonido.hoyo();
  }
  poner('accion', BOTON[estado] ?? 'Jugar');
  let t = estado === MENU ? 'Conectado' : '';
  if (estado === JUEGA) t = `Golpe ${golpes + 1}`;
  if (jugador)
    t = estado === JUEGA ? `Jugador ${jugador}, golpe ${golpes + 1}` : `Jugador ${jugador}`;
  silla?.ofrecerOtro(estado === 3 || estado === 4 || estado === 9);
  if (yo) t = estado === JUEGA ? `${yo}: golpe ${golpes + 1}` : yo;
  poner('quien', t);
}
function decir() {
  if (estado === 5) return 'Pasale el celu al que sigue';
  if (!escucha()) return DICE[estado] ?? '';
  if (!muestras) return 'Este celu no puede ser el palo. Jugá con la barra espaciadora de la compu';
  if (detector.fase === SIGUE) return '¡Buen golpe!';
  if (detector.fase === ATRAS) return avisoMarca ? '¡Ahí! Pegale' : 'Más atrás';
  if (detector.fase === LISTO) return 'Listo: llevalo atrás y pegale';
  return 'Apuntá el celu al piso y quedate quieto';
}
let entro = 0;
function cuadro(t) {
  requestAnimationFrame(cuadro);
  if (!adentro) {
    entro = t;
    return;
  }
  const activo = escucha();
  // The first samples take a moment to come.
  poner('dice', !muestras && t - entro < 1500 ? '' : decir());
  $('palo').classList.toggle('listo', activo && detector.fase === LISTO);
  $('palo').classList.toggle('marca', activo && avisoMarca);
  $('barra').hidden = !activo;
  $('apuntar').style.visibility = estado === JUEGA ? '' : 'hidden';
  const f = detector.fase === ATRAS ? fuerzaDe(detector.atras, detector.corto) : 0;
  $('barra').firstElementChild.style.transform = `scaleX(${f})`;
  $('barra').lastElementChild.style.left = `${fuerzaDe(marca, detector.corto) * 100}%`;
}
requestAnimationFrame(cuadro);
