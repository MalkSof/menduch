// The page: picks the song and the camera, checks that the camera sees the dancers, and runs the
// dance: alone, with a friend at their side or with a friend on another device. One step per screen.
// From the check on, everything can be done from two steps away.
import { Amigo, panelAmigo } from '../amigos/amigo.js';
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { Video } from '../comun/video.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Imitador } from './bailarin.js';
import { dibujar, tarjeta } from './dibujos.js';
import { Escena } from './escena.js';
import { Lejos } from './lejos.js';
import { GRUPO, PASOS, parado } from './pasos.js';
import { NIVELES, Puntaje, PuntajeToques, estrellas, nivelDe } from './puntaje.js';
import { Sonido } from './sonido.js';
import { TEMAS } from './temas.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const escribir = (e, t) => {
  if (e.textContent !== String(t)) e.textContent = t;
};
const poner = (id, t) => escribir($(id), t);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const PANTALLAS = ['inicio', 'invitado', 'temas', 'donde', 'amigo', 'camaras', 'prueba'];
const PERDIDO = 2500; // ms without seeing a dancer before stopping
const TACTIL = matchMedia('(pointer: coarse)').matches;
const COLOR = { yo: '#ff6a5e', rival: '#ffd23f' };
if (TACTIL) {
  if (innerWidth < 860) $('aca').dataset.dibujo = 'celu';
  $('sin').dataset.dibujo = 'dedo';
}
dibujar();

// The signs have letters, so the font has to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
let contra = 'solo'; // or 'juntos', or 'lejos'
let cual = 0; // the song
let modo = null; // 'aca', 'celu' or 'toques'
let donde = 'inicio'; // one of PANTALLAS, or 'baile'
let baile = null; // the dance that is going on, or that has just ended
let pausado = false;
let solo = false; // paused because somebody was missing: goes on by itself
const invitacion = Amigo.invitacion();
const reto = new Reto('baile');
const video = new Video('baile', {
  al: 'al baile',
  lienzos: () => [$('escena')],
  camara: () => camara,
  cuerpos: () =>
    deAca()
      .filter((j) => !falta(j))
      .map((j) => [j.ultimo, COLOR[j.quien]]),
  marcador: () =>
    (contra === 'solo' ? ['yo'] : ['yo', 'rival']).map((quien) => ({
      nombre: contra === 'solo' ? TEMAS[cual].nombre : nombre(quien),
      valor: puntos(quien),
      color: COLOR[quien],
      barra: puntos(quien) / 100,
    })),
  cartel: () => (contra === 'solo' && $('cartel').matches('.ve') ? $('cartel').textContent : ''),
  sonido,
  otra: otraVez,
  espejito: $('mini'),
  antesDe: document.querySelector('#camaras .opciones'),
});

function ir(a) {
  donde = a;
  for (const p of PANTALLAS) $(p).hidden = p !== a;
  $('juego').hidden = a !== 'baile';
  $('fin').hidden = $('pausa').hidden = true;
}

// ---------------------------------------------------------------- the camera
const jugador = (quien) => ({
  quien,
  ultimo: null, // the last body
  visto: 0,
  arriba: false, // both hands over the head
  entero: 0, // seconds with the body in the picture
  firme: 0, // seconds with both hands up
  hecho: { pC: false, pA: false },
  copia: new Imitador(),
});
const jugadores = { yo: jugador('yo'), rival: jugador('rival') };
const deAca = () => (contra === 'juntos' ? [jugadores.yo, jugadores.rival] : [jugadores.yo]);
const camara = new Camara({ cuerpo: mirar, estado: estadoCamara });
$('espejo').prepend(camara.video);

function mirar(c) {
  if (c.quien === 1 && contra !== 'juntos') return;
  const j = c.quien === 1 ? jugadores.rival : jugadores.yo;
  const { p } = c;
  j.ultimo = c;
  j.arriba = false;
  if (!p || p.hombroI.v < 0.5 || p.hombroD.v < 0.5) return;
  j.visto = performance.now();
  j.arriba = ['manoI', 'manoD'].every((n) => p[n].v > 0.4 && p[n].y < p.nariz.y);
  j.copia.ver(c);
  const t = sonido.tiempo;
  // The picture is from a little before now.
  if (bailando() && t !== null) {
    baile.puntaje[j.quien].ver(c, t - (performance.now() - c.t) / 1000);
  }
}
function estadoCamara({ fase, texto }) {
  if (modo === 'celu') {
    if (camara.codigo) {
      dibujarQR($('qr'), camara.link);
      poner('codigo', camara.codigo);
    }
    const lista = fase === 'lista';
    $('paraCelu').hidden = lista || fase === 'cargando';
    $('ensayo').hidden = !$('paraCelu').hidden;
    if (fase === 'cargando') poner('tEnsayo', '¡Bien! Prendé la cámara en el celu');
    if (!lista && donde === 'baile') {
      for (const j of deAca()) j.visto = 0; // so that it goes on only when the phone is back
      pausar(true, 'No llega nada del celu. Fijate que tenga la pantalla prendida.', true);
    }
  }
  if (texto) {
    if (donde === 'prueba' || donde === 'baile' || donde === 'amigo') aCamaras();
    poner('aviso', texto);
  }
}
const falta = (j, ms = 600) => performance.now() - j.visto > ms;
const color = (quien) => (quien === 'yo' ? 'Rojo' : 'Amarillo');

// ---------------------------------------------------------------- the check before the dance
async function probar(como) {
  modo = como;
  camara.personas = contra === 'juntos' ? 2 : 1;
  ir('prueba');
  poner('aviso', '');
  traer();
  for (const q of Object.keys(jugadores)) jugadores[q] = jugador(q);
  poner('tEnsayo', 'Prendiendo la cámara');
  $('saltar').hidden = true;
  $('paraCelu').hidden = como !== 'celu';
  $('ensayo').hidden = como === 'celu';
  if (como === 'celu') await camara.conCelu();
  else await camara.prenderAca();
}
/** From the head to the hips: with less than that there is no dance to see. */
function seVe({ p }) {
  return ['nariz', 'hombroI', 'hombroD', 'caderaI', 'caderaD'].every(
    (n) => p[n].v > 0.5 && p[n].y > 0.02 && p[n].y < 0.99,
  );
}
function ensayar(dt) {
  if (camara.fase !== 'lista') return;
  pintarCuerpos($('cuerpo'), 640, 480);
  $('saltar').hidden = false;
  const estan = deAca();
  const juntos = contra === 'juntos';
  if (estan.some((j) => falta(j))) {
    for (const j of estan) j.firme = j.entero = 0;
    const ninguno = estan.every((j) => falta(j));
    let t = 'No te veo. Ponete adelante de la cámara';
    if (juntos) {
      t = ninguno
        ? 'No los veo. Pónganse adelante de la cámara'
        : 'Veo a uno solo. Pónganse uno al lado del otro';
    }
    return poner('tEnsayo', t);
  }
  let cerca = false;
  for (const j of estan) {
    const { p } = j.ultimo;
    const bien = p && seVe(j.ultimo) && Math.abs(p.hombroI.x - p.hombroD.x) < 0.42;
    if (!bien) cerca = true;
    j.entero = bien ? j.entero + dt : 0;
    if (j.entero > 0.7) j.hecho.pC = true;
    j.firme = j.arriba && j.hecho.pC ? j.firme + dt : 0;
    if (j.firme > 0.5) j.hecho.pA = true;
  }
  const listos = (k) => estan.every((j) => j.hecho[k]);
  const va = ['pC', 'pA'].find((k) => !listos(k));
  for (const k of ['pC', 'pA']) $(k).className = listos(k) ? 'ya' : k === va ? 'va' : '';
  let t = '¡Listo!';
  if (va === 'pC') {
    t = juntos ? '¡Los veo! Quédense ahí' : '¡Te veo! Quedate ahí';
    if (cerca) t = juntos ? 'Muy cerca. Vayan para atrás' : 'Muy cerca. Andá para atrás';
  } else if (va) {
    const quien = estan.find((j) => !j.hecho[va]).quien;
    t = juntos ? 'Ahora levanten las manos' : 'Ahora levantá las manos';
    if (juntos && estan.some((j) => j.hecho[va])) t = `Ahora el ${color(quien)}`;
  }
  poner('tEnsayo', t);
  if (!va) listo();
}
function pintarCuerpos(lienzo, w, h) {
  if (lienzo.width !== w) {
    lienzo.width = w;
    lienzo.height = h;
  }
  const x = lienzo.getContext('2d');
  x.clearRect(0, 0, w, h);
  for (const j of deAca()) {
    if (falta(j)) continue;
    dibujarCuerpo(lienzo, j.ultimo, COLOR[j.quien]);
    if (bailando()) pintarBrazos(x, w, h, j);
  }
}
/** Each arm goes green when it is where it has to be. */
function pintarBrazos(x, w, h, { ultimo: { p, ancho }, quien }) {
  if (!p) return;
  const e = Math.max(h, w / ancho);
  const en = (n) => [p[n].x * e + (w - ancho * e) / 2, p[n].y * e + (h - e) / 2];
  x.lineWidth = e * 0.05;
  x.lineCap = x.lineJoin = 'round';
  for (const k of ['I', 'D']) {
    if (baile.puntaje[quien].ahora[k] < 0.55 || p[`mano${k}`].v < 0.3) continue;
    x.strokeStyle = '#3df07d';
    x.beginPath();
    x.moveTo(...en(`hombro${k}`));
    x.lineTo(...en(`codo${k}`));
    x.lineTo(...en(`mano${k}`));
    x.stroke();
  }
}

// ---------------------------------------------------------------- the dance
/** Brings the song while they get ready. */
function traer() {
  sonido.arrancar();
  if (contra !== 'lejos' || lejos.tema >= 0) sonido.cargar(TEMAS[cual]).catch(() => null);
}
const bailando = () => baile?.fase === 'va' && !pausado && !suya;
const puntos = (quien) =>
  quien === 'rival' && contra === 'lejos'
    ? (lejos?.suyo?.puntos ?? 0)
    : (baile?.puntaje[quien]?.puntos ?? 0);
const nombre = (quien) => {
  if (contra === 'juntos') return color(quien);
  return quien === 'yo' ? 'Vos' : 'Tu amigo';
};

/** The camera is ready, or there is none. */
function listo() {
  traer();
  if (contra === 'lejos') return esperar();
  empezar(-1.5);
}
/** `t`: the second of the song to begin from; before 0 there is silence. */
function empezar(t) {
  empiezaPartida(contra !== 'solo', !!invitacion);
  const tema = TEMAS[cual];
  const nuevo = () => (modo === 'toques' ? new PuntajeToques(tema) : new Puntaje(tema));
  const puntaje = { yo: nuevo() };
  if (contra === 'juntos') puntaje.rival = nuevo();
  baile = { tema, puntaje, t, fase: 'va', cuenta: null, suyas: 0, golpes: -1, gracia: 0 };
  ir('baile');
  pausado = solo = suya = false;
  for (const j of deAca()) {
    j.firme = 0;
    j.visto = performance.now();
  }
  escena.invitar({
    guia: tema.baila,
    yo: 'yo',
    ...(contra === 'solo' ? {} : { rival: 'rival' }),
  });
  $('juego').classList.toggle('dos', contra !== 'solo');
  $('juego').classList.toggle('sinCamara', modo === 'toques');
  $('eRival').hidden = contra === 'solo';
  $('mini').hidden = modo === 'toques';
  $('toque').hidden = modo !== 'toques';
  $('este').dataset.paso = $('sigue').dataset.paso = '';
  for (const id of ['eYo', 'eRival']) $(id).querySelector('em').className = '';
  mostrar('cartel', tema.nombre, 1800);
  mostrar(
    'ayuda',
    modo === 'toques'
      ? 'Tocá cada vez que se prende el botón'
      : 'Copiá los pasos, como en un espejo',
    5200,
  );
  void sonido.poner(tema, t);
  video.empieza(modo !== 'toques');
  void prenderLuz();
}
function otraVez() {
  if ($('otra').disabled || video.viendo) return;
  if (contra !== 'lejos') return listo();
  lejos.quiere = true;
  $('otra').disabled = true;
  $('xOtra').hidden = true;
  poner('otra', 'Esperando a tu amigo');
}

const relojes = {};
function mostrar(id, texto, ms) {
  poner(id, texto);
  $(id).classList.add('ve');
  clearTimeout(relojes[id]);
  relojes[id] = setTimeout(() => $(id).classList.remove('ve'), ms);
}
/** How a mark went: in the middle for one, on each one's score for two. */
function calificar(quien, q) {
  const n = nivelDe(q);
  const { texto, vale } = NIVELES[n];
  if (contra === 'solo') {
    $('cartel').dataset.nivel = vale;
    mostrar('cartel', texto, 1100);
  } else {
    const e = $(quien === 'yo' ? 'eYo' : 'eRival').querySelector('em');
    escribir(e, vale ? texto : '¡Vamos!');
    e.className = 've';
    clearTimeout(relojes[quien]);
    relojes[quien] = setTimeout(() => (e.className = ''), 1300);
  }
  if (quien === 'rival' && contra === 'lejos') return;
  if (vale) sonido.bien(vale);
  if (vale > 2) escena.festejar(1);
  video.jugada(vale);
}

const CUENTA = ['3', '2', '1', '¡Ahora!'];
function avanzar(dt) {
  const { tema } = baile;
  const real = sonido.tiempo;
  if (real !== null) {
    // The clock of the sound goes in small jumps: this one goes with the screen and follows it.
    const d = real - (baile.t + dt);
    baile.t = Math.abs(d) > 0.12 ? real : baile.t + dt + d * 0.08;
  }
  const pulso = baile.t / tema.tiempo;
  const falta4 = Math.floor(pulso - tema.cuenta * GRUPO) + 3;
  if (falta4 !== baile.cuenta && CUENTA[falta4]) {
    $('cartel').dataset.nivel = '';
    mostrar('cartel', CUENTA[falta4], 700);
  }
  baile.cuenta = falta4;
  for (const [quien, p] of Object.entries(baile.puntaje)) {
    const m = p.avanzar(baile.t);
    if (m) calificar(quien, m.q);
  }
  if (contra === 'lejos') {
    const mio = baile.puntaje.yo;
    lejos.t = baile.t;
    lejos.puntos = mio.puntos;
    lejos.marcas = mio.marcas.length;
    lejos.q = mio.marcas.at(-1)?.q ?? 0;
    const s = lejos.suyo;
    if (s.marcas > baile.suyas) {
      baile.suyas = s.marcas;
      calificar('rival', s.q);
    }
  }
  if (baile.t > tema.coreo.tiempos * tema.tiempo + 1.6) terminar();
}
function terminar() {
  const mio = baile.puntaje.yo;
  // The last points of the friend may still be on their way.
  if (contra === 'lejos' && lejos.suyo.marcas < mio.total && (baile.gracia += 1) < 240) return;
  baile.fase = 'fin';
  sonido.cortar();
  terminaPartida();
  const bien =
    contra === 'juntos' ||
    (contra === 'lejos' ? puntos('yo') >= puntos('rival') : mio.puntos >= 35);
  sonido.final(bien);
  sonido.publico(0.35, 3);
  escena.festejar(1.4);
  mostrarFin();
}
const barra = (n, v) =>
  `<dt>${n}</dt><dd><i style="width:${Math.round(lim(v, 0.03, 1) * 100)}%"></i></dd>`;
function mostrarFin() {
  const r = baile.puntaje.yo.resumen();
  const dos = contra !== 'solo';
  const [a, b] = [puntos('yo'), puntos('rival')];
  let t = [
    '¡A practicar!',
    '¡Vas bien!',
    '¡Vas bien!',
    '¡Qué bien bailás!',
    '¡Bailás genial!',
    '¡Bailás genial!',
  ][r.estrellas];
  if (dos) {
    if (a === b) t = '¡Empate!';
    else if (contra === 'juntos') t = a > b ? '¡Ganó el Rojo!' : '¡Ganó el Amarillo!';
    else t = a > b ? '¡Ganaste!' : 'Ganó tu amigo';
  }
  poner('tFin', t);
  const n = estrellas(dos ? Math.max(a, b) : a);
  $('estrellas').innerHTML = [0, 1, 2, 3, 4]
    .map((i) => `<u class="${i < n ? 'si' : ''}">★</u>`)
    .join('');
  $('estrellas').setAttribute('aria-label', n === 1 ? '1 estrella' : `${n} estrellas`);
  poner('resultado', dos ? `${a} - ${b}` : `${a} de 100`);
  const ve = contra !== 'juntos';
  $('notas').hidden = $('xFin').hidden = $('mejores').hidden = !ve;
  if (ve) {
    const cuales =
      modo === 'toques'
        ? [['Ritmo', r.brazos]]
        : [
            ['Brazos', r.brazos],
            ['Cuerpo', r.cuerpo],
            ['Ritmo', r.ritmo],
          ];
    $('notas').innerHTML = cuales
      .filter(([, v]) => v !== null)
      .map(([k, v]) => barra(k, v))
      .join('');
    poner('xFin', consejo(r));
    const pasos = [['Tu mejor paso', r.mejor]];
    if (r.practicar !== r.mejor) pasos.push(['Para practicar', r.practicar]);
    $('mejores').hidden = modo === 'toques' || contra === 'lejos' || r.mejor.q < 0.2;
    $('mejores').innerHTML = pasos
      .map(
        ([k, { paso }]) =>
          `<div><small>${k}</small>${tarjeta(paso)}<b>${PASOS[paso].nombre}</b></div>`,
      )
      .join('');
  }
  $('xOtra').hidden = modo === 'toques';
  $('otra').disabled = false;
  poner('otra', 'Jugar otra vez');
  $('cambiar').hidden = contra === 'lejos';
  reto.fin(contra === 'solo' ? { marca: { puntos: a }, nivel: cual } : null);
  void video.fin(reto);
  for (const j of deAca()) j.firme = 0;
  $('fin').hidden = false;
  $('fin').scrollTop = 0;
  $('otra').focus({ preventScroll: true });
}
/** One thing to do better, in plain words. */
function consejo(r) {
  if (modo === 'toques')
    return r.puntos > 80 ? '¡Tenés mucho ritmo!' : 'Escuchá el bombo y tocá con él.';
  if (r.puntos < 15) return 'Mirá al de adelante y mové los brazos como él.';
  if (r.tarde !== null && r.tarde > 0.17)
    return 'Vas un poco tarde. Mirá el paso que viene después.';
  if (r.tarde !== null && r.tarde < -0.17) return 'Vas un poco antes. Esperá la música.';
  if (r.cuerpo !== null && r.cuerpo < r.brazos - 0.2)
    return 'Muy bien los brazos. Ahora mové más las piernas.';
  if (r.brazos < 0.55) return 'Estirá más los brazos.';
  return r.puntos > 82 ? '¡Te salió casi perfecto!' : '¡Muy bien! Cada vez te va a salir mejor.';
}

// ---------------------------------------------------------------- a friend on another device
const amigo = new Amigo({
  cambio(hay) {
    if (hay && donde === 'amigo' && !modo) aCamaras();
    pintarEspera();
  },
  llega(d) {
    oido = performance.now();
    lejos?.llega(d, baile?.fase === 'va', oido / 1000);
  },
});
let lejos = null;
let oido = 0; // when the last news of the friend came
let suya = false; // the pause on the screen is the friend's
$('panel').append(panelAmigo(amigo, 'al baile'));

function abrirAmigo() {
  contra = 'lejos';
  lejos ??= new Lejos({
    invita: !invitacion,
    empieza: empezar,
    corta: esperar,
    tema(i) {
      if (!TEMAS[i]) return;
      cual = i;
      escena.invitar({ guia: TEMAS[i].baila });
      if (sonido.c) traer();
      if (donde === 'amigo') void alistar();
    },
  });
  if (invitacion) amigo.entrar(invitacion);
  else {
    lejos.tema = cual;
    amigo.invitar();
    // Phones load the page again after going out to send the link: it has to come back to here.
    history.replaceState(null, '', `?amigo=lejos&tema=${cual}`);
  }
}
/** Ready to dance: waits until the friend is too. */
function esperar() {
  sonido.cortar();
  video.tirar();
  baile = null;
  pausado = solo = suya = false;
  ir('amigo');
  pintarEspera();
  void alistar();
}
async function alistar() {
  if (lejos.tema < 0) return; // the friend has not said which song yet
  const este = lejos;
  await sonido.cargar(TEMAS[cual]).catch(() => null);
  if (lejos === este && donde === 'amigo' && modo) este.quiere = true;
}
function pintarEspera() {
  const espera = !!modo;
  const ahi = amigo.hay ? 'Tu amigo se está preparando' : 'Esperando a tu amigo';
  poner('tAmigo', espera ? ahi : 'Jugá con un amigo');
  let t = 'Cada uno baila con su compu o su celu.';
  if (espera) t = 'Un secreto: mirá el paso que viene después, así no llegás tarde.';
  poner('xAmigo', t);
}
setInterval(() => {
  if (!lejos || !amigo.hay) return;
  lejos.parado = pausado;
  lejos.pose = yoBaila();
  amigo.mandar(lejos.contar());
}, 60);
/** Whatever stops the friend stops the dance here too. */
function verAmigo() {
  if (baile.fase === 'fin') {
    if (!amigo.hay && !$('fin').hidden) {
      $('otra').disabled = true;
      poner('otra', 'Tu amigo se fue');
    }
    return;
  }
  const noEsta = !amigo.hay || performance.now() - oido > 2500;
  if (pausado) return;
  // They may be seconds ahead at the end: their pause is no longer about this dance.
  if (noEsta || lejos.suyo.parado) {
    if (!suya) sonido.cortar();
    suya = true;
    $('pausa').hidden = false;
    $('seguir').hidden = true;
    poner('tPausa', noEsta ? 'Tu amigo no está' : 'Pausa de tu amigo');
    poner(
      'xPausa',
      noEsta ? 'Se cortó internet o cerró el juego. Si vuelve, siguen.' : 'Esperalo un poquito.',
    );
  } else if (suya) {
    suya = false;
    $('pausa').hidden = true;
    retomar();
  }
}

// ---------------------------------------------------------------- pause and ways out
/** The music goes on from a little before, to get back into it. */
function retomar() {
  baile.t -= baile.tema.tiempo * 2;
  void sonido.poner(baile.tema, baile.t);
}
function pausar(si, motivo = '', porAusencia = false) {
  if (baile?.fase !== 'va') return;
  const antes = pausado;
  pausado = si;
  solo = si && porAusencia;
  if (si && !antes && !suya) sonido.cortar();
  suya = false;
  $('pausa').hidden = !si;
  $('seguir').hidden = false;
  poner('tPausa', solo ? (contra === 'juntos' ? 'No veo a los dos' : 'No te veo') : 'Pausa');
  poner('xPausa', motivo);
  if (si) return $('seguir').focus();
  for (const j of deAca()) j.visto = performance.now();
  if (antes) retomar();
}
function soltarJuego() {
  video.tirar();
  sonido.cortar();
  camara.apagar();
  if (lejos) lejos.quiere = false;
  baile = modo = null;
  pausado = solo = suya = false;
  escena.invitar({ guia: TEMAS[cual].baila });
}
function aCamaras() {
  soltarJuego();
  poner('aviso', '');
  const juntos = contra === 'juntos';
  $('sin').hidden = juntos;
  poner(
    'lugar',
    juntos
      ? 'Pónganse uno al lado del otro, sin tocarse. Nadie ve su imagen.'
      : 'Hacé lugar alrededor tuyo. Nadie ve tu imagen.',
  );
  ir('camaras');
}
function salir() {
  if (invitacion) return location.assign(location.pathname); // the invitation is over
  soltarJuego();
  if (contra === 'lejos') history.replaceState(null, '', location.pathname);
  amigo.cerrar();
  lejos = null;
  contra = 'solo';
  ir('inicio');
}
let luz = null;
async function prenderLuz() {
  try {
    luz ||= await navigator.wakeLock?.request('screen');
    luz?.addEventListener('release', () => (luz = null));
  } catch {
    // The screen may go off on its own.
  }
}

// ---------------------------------------------------------------- what is on the screen
function pintar() {
  for (const [id, quien] of [
    ['eYo', 'yo'],
    ['eRival', 'rival'],
  ]) {
    const e = $(id);
    if (e.hidden) continue;
    const va = puntos(quien);
    const n = contra === 'solo' ? 'Puntos' : nombre(quien);
    escribir(e.querySelector('span'), n);
    escribir(e.querySelector('b'), va);
    if (e.dataset.va !== `${va}`) {
      e.dataset.va = va;
      e.querySelector('u').style.width = `${va}%`;
    }
  }
  const { coreo } = baile.tema;
  const pulso = Math.max(0, baile.t / baile.tema.tiempo);
  const g = Math.min(coreo.pasos.length - 1, Math.floor(pulso / GRUPO));
  const este = coreo.pasos[g];
  let s = g + 1;
  while (coreo.pasos[s] === este) s++;
  ponerPaso($('este'), este);
  ponerPaso($('sigue'), coreo.pasos[s]);
  // How long until the next one.
  let desde = g;
  while (coreo.pasos[desde - 1] === este) desde--;
  const va = lim((pulso / GRUPO - desde) / (s - desde), 0, 1);
  $('este').querySelector('i').style.transform = `scaleX(${va.toFixed(3)})`;
  $('sigue').classList.toggle('ya', (s - desde) * GRUPO * (1 - va) < 4);
  if (modo === 'toques') pintarToque();
  else pintarCuerpos($('mini'), 200, 150);
}
function ponerPaso(e, paso) {
  e.style.visibility = paso ? '' : 'hidden';
  if (!paso || e.dataset.paso === paso) return;
  e.dataset.paso = paso;
  e.querySelector('div').innerHTML = tarjeta(paso);
  escribir(e.querySelector('b'), PASOS[paso].nombre);
}

// ---------------------------------------------------------------- without a camera
let compas = 0; // how well they have been tapping lately, 0 to 1
function pintarToque() {
  const cada = baile.puntaje.yo.cada * baile.tema.tiempo;
  const f = (((baile.t / cada) % 1) + 1) % 1;
  $('toque').style.setProperty('--k', Math.exp(-f * 4).toFixed(3));
}
function tocar() {
  if (modo !== 'toques' || donde !== 'baile' || !bailando()) return;
  const q = baile.puntaje.yo.tocar(sonido.tiempo ?? baile.t);
  compas += (q - compas) * 0.35;
  const b = $('toque');
  b.className = q > 0.5 ? 'bien' : 'mal';
  clearTimeout(relojes.toque);
  relojes.toque = setTimeout(() => (b.className = ''), 180);
}
for (const id of ['toque', 'escena']) $(id).addEventListener('pointerdown', tocar);
addEventListener('keydown', (e) => {
  if (e.repeat || donde !== 'baile' || baile?.fase !== 'va') return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (!pausado && modo === 'toques' && ['Space', 'Enter'].includes(e.code)) tocar();
  else return;
  e.preventDefault();
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && donde === 'baile') pausar(true);
  else if (donde === 'baile') void prenderLuz();
});

// ---------------------------------------------------------------- menu
TEMAS.forEach((t, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  const bolas = [1, 2, 3].map((k) => `<i class="${k <= t.dificil ? 'lleno' : ''}"></i>`).join('');
  b.innerHTML = `<img src="/assets/baile/tema-${t.id}-1.webp" width="320" height="320" alt="" />
    <b>${t.nombre}</b><span>${bolas}${t.nivel}</span>`;
  b.addEventListener('click', () => elegir(i));
  $('canciones').append(b);
});
function elegir(i) {
  cual = i;
  escena.invitar({ guia: TEMAS[i].baila });
  if (contra !== 'lejos') return aCamaras();
  abrirAmigo();
  pintarEspera();
  ir('amigo');
}
$('celu').hidden = TACTIL && innerWidth < 860; // on a phone, its own camera is this one
if (TACTIL) poner('tSin', 'Tocando la pantalla');
poner('link', `${location.host}/camara/celu.html`.replace(/^www\./, ''));
alTocar('aca', () => void probar('aca'));
alTocar('celu', () => void probar('celu'));
alTocar('sin', () => {
  modo = 'toques';
  compas = 0;
  listo();
});
alTocar('jugar', () => {
  contra = 'solo';
  ir('temas');
});
alTocar('conAmigo', () => ir('donde'));
alTocar('juntos', () => {
  contra = 'juntos';
  ir('temas');
});
alTocar('lejos', () => {
  contra = 'lejos';
  ir('temas');
});
alTocar('deDonde', salir);
alTocar('deTemas', () => ir(contra === 'solo' ? 'inicio' : 'donde'));
alTocar('acepto', () => aCamaras());
alTocar('deCamaras', () => (contra === 'lejos' ? salir() : ir('temas')));
alTocar('saltar', listo);
alTocar('otra', otraVez);
alTocar('cambiar', () => {
  soltarJuego();
  ir('temas');
});
alTocar('atras', aCamaras);
for (const id of ['dejar', 'salir', 'salir2']) alTocar(id, salir);
alTocar('seguir', () => pausar(false));
alTocar('bPausa', () => pausar(true));
alTocar('bSonido', () => {
  sonido.callar(!sonido.mudo);
  poner('bSonido', sonido.mudo ? 'Activar sonido' : 'Silenciar');
});

// ---------------------------------------------------------------- every frame
const mezclar = (a, b, k) =>
  Object.fromEntries(
    Object.entries(a).map(([c, v]) => [c, v.map((x, i) => x + (b[c][i] - x) * k)]),
  );
const QUIETO = parado();
/** The pose of whoever plays here: the camera's or, by taps, as good as the taps. */
function yoBaila() {
  if (modo !== 'toques') return jugadores.yo.copia.pose;
  if (!baile) return QUIETO;
  return mezclar(QUIETO, baile.tema.coreo.pose(baile.t / baile.tema.tiempo), 0.3 + compas * 0.7);
}
let antes = performance.now();
let paseo = 0; // beats danced while nobody plays
function cuadro(t) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (t - antes) / 1000));
  antes = t;
  if (donde === 'prueba') ensayar(dt);
  if (baile) {
    if (contra === 'lejos') verAmigo();
    const camaraSi = modo !== 'toques' && baile.fase === 'va';
    if (camaraSi && !pausado && !suya && deAca().some((j) => falta(j, PERDIDO))) {
      pausar(
        true,
        contra === 'juntos'
          ? 'Pónganse adelante de la cámara y sigue.'
          : 'Ponete adelante de la cámara y sigue.',
        true,
      );
    } else if (solo && deAca().every((j) => !falta(j, 250))) pausar(false);
    if (bailando()) avanzar(dt);
  }
  if (baile) {
    if (baile.fase === 'fin' && modo !== 'toques') {
      for (const j of deAca()) {
        j.firme = j.arriba && !falta(j) && !video.viendo ? j.firme + dt : 0;
      }
      if (deAca().every((j) => j.firme > 2)) otraVez();
    }
    if (baile.fase === 'va') pintar();
  }
  const quieto = pausado || suya;
  const pulso = baile && baile.fase === 'va' ? baile.t / baile.tema.tiempo : null;
  paseo += dt * 1.6;
  const { coreo } = TEMAS[cual];
  const guia = { pose: coreo.pose(pulso ?? paseo % coreo.tiempos), animo: 0.7 };
  const suPose = contra === 'lejos' ? lejos?.suyo?.pose : jugadores.rival.copia.pose;
  escena.dibujar(quieto ? 0 : dt, pulso, {
    guia,
    yo: { pose: yoBaila(), firme: 16, animo: puntos('yo') / 100 + 0.3 },
    rival: { pose: suPose ?? QUIETO, firme: 12, animo: puntos('rival') / 100 + 0.3 },
  });
  video.cuadro(!!baile && !quieto);
}
requestAnimationFrame(cuadro);

const pide = new URLSearchParams(location.search);
if (invitacion) {
  abrirAmigo();
  ir('invitado');
} else if (pide.get('amigo') === 'lejos') {
  contra = 'lejos';
  if (TEMAS[pide.get('tema')]) elegir(Number(pide.get('tema')));
  else ir('temas');
} else if (pide.has('amigo')) ir('donde');
else reto.recibir(elegir);
