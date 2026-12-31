// The phone's side: it is the sword. It finds the attacks itself, with every sample of its sensors,
// and sends them to the computer, which runs the match.
import { llave } from '../comun/mesa.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { Espada, Rumbo, cieloDe, cuaternion } from './espada.js';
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
addEventListener('hashchange', () => location.reload()); // scanned another code with this page open

let cable = null;
let adentro = false;
let orden = 0;
let luz = null;
const sonido = new Sonido();

// ---------------------------------------------------------------- sensors
const CERO = { x: 0, y: 0, z: 0 };
let crudo = null; // the phone's attitude as it says it
let q = null; // the same, seen from the player: straight ahead is where they pointed
let oye = false;
let muestras = 0;
let antes = 0;
const golpe = { n: 0, pico: 0, clase: 0, t: 0 };
const rumbo = new Rumbo();
const espada = new Espada((g) => {
  Object.assign(golpe, g);
  golpe.n++;
  mandar(); // at once
});

function alMover(e) {
  const r = e.rotationRate;
  const t = performance.now();
  const g = e.accelerationIncludingGravity;
  if (r && r.alpha !== null) {
    muestras++;
    // Every phone browser gives alpha, beta, gamma around x, y, z here, in degrees per second.
    const giro = { x: r.alpha * RAD, y: r.beta * RAD, z: r.gamma * RAD };
    espada.muestra(t, giro, empuje(e.acceleration, g), q);
    return;
  }
  // No gyroscope (some cheap phones): the shake stands for the speed.
  if (!g || g.x === null) return;
  muestras++;
  const fuerza = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.8);
  espada.muestra(t, { x: fuerza * 0.6, y: 0, z: 0 }, null, null);
}
/** What the hand adds to gravity. iPhones give both with the opposite sign: gravity tells. */
let signo = 0;
function empuje(a, g) {
  if (!a || a.y === null || !g || !crudo) return null;
  const c = cieloDe(crudo);
  signo += (Math.sign(g.x * c.x + g.y * c.y + g.z * c.z) - signo) * 0.05;
  if (Math.abs(signo) < 0.5) return null;
  const s = Math.sign(signo);
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}
function alGirar(e) {
  if (e.beta === null) return;
  const t = performance.now();
  crudo = cuaternion(e.alpha ?? 0, e.beta, e.gamma);
  q = rumbo.aplicar(crudo, antes ? Math.min(0.1, (t - antes) / 1000) : 0);
  antes = t;
}
function centrar() {
  if (crudo) rumbo.centrar(crudo);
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
    $('nota').textContent = 'Son 6 letras. Fijate en la compu.';
    return;
  }
  $('conectar').disabled = true;
  $('nota').textContent = 'Conectando';
  sonido.arrancar();
  const permiso = pedirSensores();
  void pantalla();
  void prender();
  if (!(await permiso)) {
    afuera('Falta tocar Permitir. Cerrá esta página, apuntá otra vez al dibujo y tocá Permitir.');
    return;
  }
  cable?.cerrar();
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
/** Also runs when the connection comes back: the code is good while the computer stays open. */
async function entrar() {
  try {
    await cable.pedir('join', { code: codigo, key: llave() });
    cable.par = true;
    aviso = null;
    adentro = true;
    $('entrar').hidden = true;
    $('espada').hidden = false;
    $('conectar').disabled = false;
    $('nota').textContent = '';
    setTimeout(() => {
      if (!muestras) $('que').textContent = 'Este celu no manda movimiento';
    }, 2000);
  } catch (e) {
    if (!cable?.directo) fallo(e.message);
  }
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
  $('espada').hidden = true;
  $('conectar').disabled = false;
  $('nota').textContent = t;
}

const tres = (v) => Math.round(v * 1000) / 1000;
function mandar() {
  if (!adentro) return;
  const { x, y, z, w = 0 } = q ?? CERO;
  const { n, pico, clase, t } = golpe;
  const hace = Math.min(9999, Math.round(performance.now() - t));
  cable.mandar([tres(x), tres(y), tres(z), tres(w), n, tres(pico), clase, hace, orden]);
}
setInterval(mandar, CADA);
$('accion').addEventListener('click', () => {
  centrar(); // whoever taps is looking at the screen
  orden++;
  mandar();
});
$('centrar').addEventListener('click', centrar);

// ---------------------------------------------------------------- what the computer says
let aviso = null;
const DICE = [
  'Apuntá con el celu a la pantalla de la compu y tocá Jugar',
  '',
  '',
  'En pausa',
  'Terminó el duelo',
];
const BOTON = ['Jugar', 'Pausa', 'Pausa', 'Seguir', 'Jugar otra vez'];
const poner = (id, t) => {
  if ($(id).textContent !== t) $(id).textContent = t;
};
const LADO = ['Mirá la compu', 'Jugador 1: mirá la izquierda', 'Jugador 2: mirá la derecha'];
function contar([estado, mios, suyos, n, que, ms, lado = 0]) {
  if (aviso === null) aviso = n;
  else if (n !== aviso) {
    aviso = n;
    navigator.vibrate?.(que === 3 ? [60, 60, 60] : ms); // iPhones do not vibrate: they knock
    if (que === 1) {
      sonido.choque(0.7);
      $('hoja').classList.add('pega');
      setTimeout(() => $('hoja').classList.remove('pega'), 90);
    }
  }
  poner('tantos', estado === 0 ? '' : `${mios}-${suyos}`);
  poner('dice', estado === 1 ? LADO[lado] : (DICE[estado] ?? ''));
  poner('accion', BOTON[estado] ?? 'Jugar');
}
