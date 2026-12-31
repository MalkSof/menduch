// The phone as the camera of a game that is on another screen. It finds the body here and sends
// only its points, so the picture stays in the phone and it also works over a slow connection.
import { llave } from '../comun/mesa.js';
import { Enlace } from '../vuelta-portena/enlace.js';
import { Camara } from './camara.js';
import { dibujarCuerpo, empaquetar } from './cuerpo.js';

const $ = (id) => document.getElementById(id);
const limpio = (t) => t.replace(/[^a-z]/gi, '').toUpperCase();
let codigo = limpio(location.hash).slice(0, 6);
$('pide').hidden = codigo.length === 6;
addEventListener('hashchange', () => location.reload()); // scanned another code with this page open

let cable = null;
let adentro = false;
let cual = 'user';
let luz = null;
const vistos = [false, false];
const lienzo = $('dibujo');
const camara = new Camara({ cuerpo: ver, estado: contar });
$('cuadro').prepend(camara.video);
void camara.despertar().catch(() => {}); // if it fails, the button tries again and says so

const poner = (id, t) => {
  if ($(id).textContent !== t) $(id).textContent = t;
};
/** What to change so that the whole of it can be seen. */
function consejo({ p, ancho }) {
  if (!p) return 'No te veo. Ponete delante del celu.';
  const { hombroI: a, hombroD: b, nariz } = p;
  if (nariz.y < 0.04) return 'Se te corta la cabeza. Alejate un poco.';
  if (Math.hypot(a.x - b.x, a.y - b.y) > 0.42) return 'Estás muy cerca. Alejate un poco.';
  const medio = (a.x + b.x) / 2 / ancho;
  if (medio < 0.2 || medio > 0.8) return 'Ponete más al medio.';
  return 'Listo. Mirá la pantalla del juego.';
}
function ver(c) {
  if (!adentro) return;
  if (cable.par) cable.mandar(empaquetar(c));
  if (!c.quien) {
    lienzo.width = innerWidth;
    lienzo.height = innerHeight;
  }
  dibujarCuerpo(lienzo, c, c.quien ? '#5ad1ff' : undefined);
  if (camara.personas > 1) {
    vistos[c.quien] = !!c.p;
    if (!c.quien) return;
    const [a, b] = vistos;
    const falta =
      a || b ? 'Veo a uno solo. Pónganse los dos.' : 'No los veo. Pónganse delante del celu.';
    poner('dice', a && b ? 'Listo. Miren la pantalla del juego.' : falta);
    return;
  }
  poner('dice', cable.par ? consejo(c) : 'Se cortó la conexión con la compu. Esperá.');
}
function contar({ fase, texto }) {
  if (texto) afuera(texto);
  else if (!adentro) $('nota').textContent = fase === 'apagada' ? '' : 'Preparando la cámara';
}
async function prenderLuz() {
  try {
    luz ||= await navigator.wakeLock?.request('screen');
    luz?.addEventListener('release', () => (luz = null));
  } catch {
    // The screen may go off on its own.
  }
}
document.addEventListener(
  'visibilitychange',
  () => !document.hidden && adentro && void prenderLuz(),
);

$('prender').addEventListener('click', () => void prender());
async function prender() {
  if (!$('pide').hidden) codigo = limpio($('codigo').value);
  if (codigo.length !== 6) {
    $('nota').textContent = 'El código tiene 6 letras.';
    return;
  }
  $('prender').disabled = true;
  void prenderLuz();
  if (await camara.prenderAca(cual)) await conectar();
}
async function conectar() {
  $('nota').textContent = 'Conectando con la compu';
  cable?.cerrar();
  const mio = (cable = new Enlace({
    par: (hay) => !hay && adentro && poner('dice', 'Se cortó la conexión con la compu. Esperá.'),
    llega: ([personas]) => (camara.personas = personas === 2 ? 2 : 1),
  }));
  try {
    await mio.conectar(async () => {
      try {
        await mio.pedir('join', { code: codigo, key: llave() });
        mio.par = adentro = true;
        $('entrar').hidden = true;
        $('vista').hidden = false;
      } catch (e) {
        if (!mio.directo) fallo(e.message);
      }
    });
  } catch {
    fallo('No hay conexión. Probá de nuevo.');
  }
}
function fallo(t) {
  camara.apagar();
  afuera(t);
  $('pide').hidden = false;
  $('codigo').value = codigo;
}
function afuera(t) {
  adentro = false;
  cable?.cerrar();
  cable = null;
  $('entrar').hidden = false;
  $('vista').hidden = true;
  $('prender').disabled = false;
  $('nota').textContent = t;
}
$('girar').addEventListener('click', () => {
  cual = cual === 'user' ? 'environment' : 'user';
  void camara.prenderAca(cual);
});
$('cortar').addEventListener('click', () => {
  camara.apagar();
  afuera('');
});
