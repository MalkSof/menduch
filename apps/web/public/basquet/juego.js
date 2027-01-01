// Puts it together: the menu, the camera or the keys, the two moves to learn, and the match.
import { Amigo, panelAmigo } from '../amigos/amigo.js';
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { Video } from '../comun/video.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Distancia, Turnos, ganador } from './duelo.js';
import { Dos, VENTANA } from './dos.js';
import { Escena } from './escena.js';
import { Gestos } from './gestos.js';
import { AMIGOS, COLORES } from './jugadores.js';
import { DURA, DURA_TURNO, Partido, RIVALES } from './partido.js';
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
const DICEN = ['Fácil', 'Normal', 'Difícil'];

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
// 'solo', 'dos' (a friend here: one shoots, the other one stops it), 'aca' (a friend here, taking
// turns) or 'lejos' (one with the link)
let con = 'solo';
let empieza = 0; // who shoots first when both play at once
let turnos = null; // two friends taking turns here
let finDesde = 0;

// ---------------------------------------------------------------- what the player does
const manual = { x: 0, y: 0 };
const teclas = { izq: false, der: false };
const gestos = new Gestos((t) => tirar(t));
const gestos2 = new Gestos((t) => levanto(1, t)); // the second person in front of the camera
const ellos = [gestos, gestos2];
const manos = () => {
  if (modo !== 'camara') return manual;
  return con === 'dos' && partido ? ellos[partido.tira].mano : gestos.mano;
};

/** Two at once: player `i` raised the arms, or pressed their button. */
function levanto(i, t) {
  if (practica) {
    if (practica.paso !== i + 1) return;
    sonido.esquiva();
    practica.paso++;
    if (practica.paso > 2) empezar();
    return;
  }
  if (!partido || pausado) return;
  if (partido.fase === 'fin') {
    if (performance.now() - finDesde > 4000) otra();
  } else if (i === partido.tira) partido.tirar(t);
  else partido.saltar();
}

function tirar(t) {
  if (con === 'dos') return levanto(0, t);
  if (practica) {
    if (practica.paso === 2) listo();
    return;
  }
  if (!partido || pausado) return;
  if (partido.fase !== 'fin') partido.tirar(t);
  else if (performance.now() - finDesde > (con === 'aca' ? 4000 : 2500)) otra();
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
  const segundo = c.quien === 1;
  ellos[segundo ? 1 : 0].muestra(c);
  ultimos[segundo ? 1 : 0] = c;
  if (seVen()) visto = performance.now();
  $('vista').hidden = false;
  // With two, the first one clears the picture and the second one goes over it.
  if (!segundo) pintarVista(c);
  else dibujarCuerpo($('vista'), c, COLORES[1]);
  if (con === 'dos') numerar(c, segundo ? 1 : 0);
}
/** Everybody who plays is in the picture. */
const seVen = () => gestos.hay && (con !== 'dos' || gestos2.hay);
/** The number of each player over their head, so they know which one they are. */
function numerar({ p, ancho }, i) {
  if (!p) return;
  const v = $('vista');
  const x = v.getContext('2d');
  const e = Math.max(v.height, v.width / ancho);
  const r = v.height * 0.08;
  const a = p.nariz.x * e + (v.width - ancho * e) / 2;
  const hombros = Math.hypot(p.hombroI.x - p.hombroD.x, p.hombroI.y - p.hombroD.y);
  const b = Math.max(r + 2, (p.nariz.y - hombros * 0.5) * e + (v.height - e) / 2 - r);
  x.fillStyle = COLORES[i];
  x.beginPath();
  x.arc(a, b, r, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#1d2233';
  x.font = `800 ${r * 1.5}px Archivo, system-ui, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(i + 1, a, b);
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
  dibujarCuerpo(v, c, con === 'dos' ? COLORES[0] : undefined);
}
let esperando = false;
function esperar(si) {
  esperando = si;
  for (const id of ['conCamara', 'conCelu', 'sinCamara']) $(id).disabled = si;
  $('conCamara').textContent = si ? 'Prendiendo la cámara' : 'Con la cámara';
}
function estadoCamara({ fase, error, texto }) {
  if (error) {
    salir();
    $('aviso').textContent = texto;
    return;
  }
  if (fase === 'cargando' && esperando) $('conCamara').textContent = 'Ya casi...';
  if ($('celu').hidden || !cam?.link) return;
  $('linkCelu').textContent = fase === 'esperando' ? '' : '¡Listo! Ya casi...';
  $('qr').hidden = fase !== 'esperando';
  if (fase === 'esperando') dibujarQR($('qr'), cam.link);
}
async function pedirCamara(como) {
  $('aviso').textContent = '';
  sonido.arrancar();
  try {
    const c = await camara();
    c.personas = con === 'dos' ? 2 : 1;
    // Seen from further away, and with more to tell apart.
    $('vista').width = con === 'dos' ? 480 : 240;
    $('vista').height = con === 'dos' ? 360 : 180;
    await como(c);
  } catch {
    salir();
    $('aviso').textContent = 'No se pudo cargar el juego con cámara. Fijate la conexión.';
  }
}

// ---------------------------------------------------------------- learning the two moves
const PASOS = [
  ['quieto', 'Andá para atrás: te tengo que ver las manos'],
  ['izquierda', 'Probá: llevá la pelota para allá'],
  ['arriba', 'Ahora levantá los brazos'],
  ['quieto', 'Listo. Esperá a tu amigo'],
];
const ESPERA = 3;
/** Shoulders wider than this, in heights of the picture: too close for the hands to fit. */
const CERCA = 0.5;
function ordenar(clase, texto) {
  $('orden').hidden = !texto;
  if (!texto) return;
  $('orden').className = clase;
  if ($('xOrden').textContent !== texto) $('xOrden').textContent = texto;
}
function practicar() {
  esperar(false);
  modo = 'camara';
  for (const g of ellos) g.olvidar();
  visto = performance.now();
  prepararse(0);
}
function prepararse(paso) {
  practica = { paso, desde: performance.now(), hay: performance.now() };
  partido = null;
  $('menu').hidden = $('celu').hidden = $('fin').hidden = true;
  $('juego').hidden = false;
  $('tablero').hidden = $('bPausa').hidden = true;
  $('botones').hidden = $('teclas').hidden = true;
  document.body.classList.remove('manual');
  document.body.classList.add('practica');
  document.body.classList.toggle('dos', con === 'dos');
  $('dosJuegan').hidden = true;
}
const PASOS_DOS = [
  ['quieto', 'Pónganse los dos frente a la cámara'],
  ['arriba', 'Jugador 1: levantá los brazos para tirar'],
  ['arriba', 'Jugador 2: levantá los brazos para frenarla'],
];
function practicarDos(ahora) {
  const { paso } = practica;
  if (!seVen()) practica.desde = ahora;
  if (paso === 0 && ahora - practica.desde > 900) practica.paso = 1;
  // One step back is enough to start over: whoever left has to come back first.
  else if (paso > 0 && ahora - visto > 2500) practica.paso = 0;
  const uno = gestos.hay !== gestos2.hay;
  if (practica.paso === 0 && uno) {
    ordenar('quieto', 'Veo a uno solo. Vayan los dos para atrás');
  } else ordenar(...PASOS_DOS[practica.paso]);
}
function avanzarPractica(ahora) {
  if (con === 'dos') return practicarDos(ahora);
  if (practica.paso === ESPERA) {
    // Nothing to do until the friend is ready too.
  } else if (!gestos.hay) {
    practica.paso = 0;
    practica.desde = practica.hay = ahora;
  } else if (practica.paso === 0) {
    // In a small room there may be nowhere to go: after a while it starts anyway.
    if (gestos.ancho > CERCA && ahora - practica.hay < 6000) practica.desde = ahora;
    if (ahora - practica.desde > 900) practica.paso = 1;
  } else if (practica.paso === 1 && gestos.mano.x < -0.55) {
    practica.paso = 2;
    sonido.esquiva();
  }
  ordenar(...PASOS[practica.paso]);
}
/** The player knows the moves and is in place. */
function listo() {
  if (con !== 'lejos') return empezar();
  prepararse(ESPERA);
  distancia.preparado();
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
    if (lugar.vale === 3) cartel('Vale 3 puntos', '', 900);
  },
  aviso: () => sonido.aviso(),
  esquiva: () => sonido.esquiva(),
  robo() {
    sonido.robo();
    cartel('Te la sacó', 'mal', 1300);
  },
  tapa() {
    sonido.robo();
    video.jugada(con === 'dos' ? 2 : 0.5);
    if (con === 'dos') cartel(`¡La frenó el Jugador ${partido.defiende + 1}!`, 'bien', 1400);
    else cartel('Te la tapó', 'mal', 1200);
  },
  tarde: () => cartel('Tardó mucho en tirar', 'mal', 1200),
  cambio({ tira }) {
    sonido.chicharra();
    vestirDos();
    cartel(`¡Cambio! Ahora tira el Jugador ${tira + 1}`, 'bien', 3600);
  },
  afuera({ falla }) {
    if (falla !== 'corto') sonido.aro();
    cartel(FALLAS[falla](), 'mal', 1200);
  },
  adentro({ vale, limpia, racha }) {
    escena.enceste();
    video.jugada(vale + (limpia ? 0.5 : 0) + Math.min(racha, 5) * 0.2);
    sonido.adentro(limpia);
    const suyos = $(con === 'dos' && partido.tira === 1 ? 'pOtro' : 'puntos');
    suyos.textContent = partido.puntos;
    suyos.classList.remove('suma');
    void suyos.offsetWidth; // so the animation starts again
    suyos.classList.add('suma');
    let t = limpia ? `Limpia, +${vale}` : `Adentro, +${vale}`;
    if (racha >= 3) t = `${racha} seguidas, +${vale}`;
    cartel(t, 'bien');
  },
  fin() {
    finDesde = performance.now();
    sonido.chicharra();
    if (con === 'aca') turnos.anotar(partido.puntos);
    if (con !== 'aca' || turnos.termino) terminaPartida();
    if (con === 'lejos') distancia.termine(partido.puntos);
    pintarFin();
    reto.fin(con === 'solo' ? { marca: { puntos: partido.puntos }, nivel: rival } : null);
    void video.fin(reto);
    $('fin').hidden = false;
    if (!$('otra').disabled) $('otra').focus();
  },
};
const puntosDe = (n) => (n === 1 ? '1 punto' : `${n} puntos`);

/** The end card: `duelo` is [name, points, wins] for each of two players. */
function tarjeta({ titulo, texto = '', marca = '', boton, duelo = null }) {
  $('tFin').textContent = titulo;
  $('xFin').textContent = texto;
  $('xFin').hidden = !texto;
  $('xMarca').textContent = marca;
  $('duelo').hidden = !duelo;
  duelo?.forEach(([nombre, puntos, gana], i) => {
    $(`n${i + 1}`).textContent = nombre;
    $(`d${i + 1}`).textContent = puntos;
    $(`d${i + 1}`).parentElement.classList.toggle('gana', gana);
  });
  $('otra').hidden = !boton;
  $('otra').disabled = !!boton?.espera;
  $('otra').textContent = boton?.texto ?? '';
  $('xOtra').hidden = modo !== 'camara' || !boton || !!boton.espera;
}
function pintarFin() {
  const { puntos, metidos, tiros } = partido;
  if (con === 'aca') return finTurno(puntos);
  if (con === 'dos') return finDos(partido.total(0), partido.total(1));
  if (con === 'lejos') return finLejos(puntos);
  const clave = `marca-${RIVALES[rival].id}`;
  const antes = Number(leer(clave)) || 0;
  if (puntos > antes) guardar(clave, puntos);
  let marca = antes ? `Tu récord es ${antes}.` : '';
  if (puntos > antes && antes) marca = `¡Récord nuevo! Antes tenías ${antes}.`;
  tarjeta({
    titulo: puntosDe(puntos),
    texto: `Metiste ${metidos} de ${tiros} tiros.`,
    marca,
    boton: { texto: 'Jugar otra vez' },
  });
}
function finTurno(puntos) {
  if (!turnos.termino) {
    tarjeta({
      titulo: 'Ahora juega el Jugador 2',
      texto: `El Jugador 1 hizo ${puntosDe(puntos)}. Cambien de lugar.`,
      boton: { texto: 'Empezar' },
    });
    return;
  }
  finDos(...turnos.puntos);
}
function finDos(a, b) {
  const g = ganador(a, b);
  const quien = g === 'yo' ? 'Jugador 1' : 'Jugador 2';
  tarjeta({
    titulo: g === 'empate' ? '¡Empate!' : `¡Ganó el ${quien}!`,
    duelo: [
      ['Jugador 1', a, g === 'yo'],
      ['Jugador 2', b, g === 'otro'],
    ],
    boton: { texto: 'Jugar otra vez' },
  });
}
const RESULTADO = { yo: '¡Ganaste!', otro: 'Ganó tu amigo', empate: '¡Empate!' };
function finLejos(puntos) {
  const { suyo, termino, lista, ronda } = distancia;
  const g = ganador(puntos, suyo.puntos);
  const duelo = [
    ['Vos', puntos, termino && g === 'yo'],
    ['Tu amigo', suyo.puntos, termino && g === 'otro'],
  ];
  if (!termino) {
    if (!amigo.hay || !distancia.juntos) {
      const espera = lista > ronda;
      tarjeta({
        titulo: puntosDe(puntos),
        texto: amigo.hay ? 'Tu amigo salió del partido.' : 'Tu amigo se desconectó.',
        boton: amigo.hay && { texto: espera ? 'Esperá a tu amigo' : 'Jugar otra vez', espera },
      });
      return;
    }
    tarjeta({
      titulo: 'Terminaste',
      texto: 'Tu amigo todavía está jugando.',
      duelo,
      boton: { texto: 'Esperá a tu amigo', espera: true },
    });
    return;
  }
  let texto = '';
  let boton = { texto: 'Jugar otra vez' };
  if (!amigo.hay) {
    texto = 'Tu amigo se desconectó.';
    boton = null;
  } else if (lista > ronda) boton = { texto: 'Esperá a tu amigo', espera: true };
  else if (suyo.lista > ronda) texto = 'Tu amigo quiere jugar otra vez.';
  tarjeta({ titulo: RESULTADO[g], texto, duelo, boton });
}
/** The big button of the end card, or the arms up. */
function otra() {
  if ($('otra').hidden || $('otra').disabled || video.viendo) return;
  if (con !== 'lejos') return empezar();
  distancia.preparado();
  // It may have started right there, if the friend was waiting.
  if (partido?.fase === 'fin') pintarFin();
}

function empezar() {
  sonido.arrancar();
  practica = null;
  pausado = false;
  visto = performance.now();
  video.empieza(modo === 'camara');
  if (con === 'aca' && (!turnos || turnos.termino)) turnos = new Turnos();
  // The second turn is the same match.
  if (con !== 'aca' || turnos.toca === 0) empiezaPartida(con !== 'solo', !!visita);
  if (con === 'dos') return empezarDos();
  document.body.classList.remove('dos');
  $('dosJuegan').hidden = true;
  $('nReloj').textContent = 'segundos';
  escena.mangas();
  const nivel = visita ? distancia.suyo.rival : rival;
  escena.vestir(nivel);
  const p = new Partido({ rival: RIVALES[nivel], dura: con === 'aca' ? DURA_TURNO : DURA });
  partido = p;
  p.avisar = (que, d) => PASA[que]?.(d);
  $('menu').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('juego').hidden = $('tablero').hidden = $('bPausa').hidden = false;
  $('botones').hidden = $('teclas').hidden = modo !== 'manual';
  document.body.classList.toggle('manual', modo === 'manual');
  document.body.classList.remove('practica');
  $('puntos').textContent = 0;
  let mios = con === 'solo' ? 'puntos' : 'vos';
  if (con === 'aca') mios = `Jugador ${turnos.toca + 1}`;
  $('nPuntos').textContent = mios;
  $('cajaOtro').hidden = con === 'solo' || (con === 'aca' && turnos.meta === null);
  $('nOtro').textContent = con === 'aca' ? 'Jugador 1' : 'tu amigo';
  $('pOtro').textContent = (con === 'aca' && turnos.meta) || 0;
  cartel(con === 'aca' ? `Juega el Jugador ${turnos.toca + 1}` : '¡A jugar!', 'bien', 1200);
}
/** Who shoots is the hands; who defends is the one in front. */
function vestirDos() {
  escena.vestir(AMIGOS + partido.defiende);
  escena.mangas(COLORES[partido.tira]);
  $('puntos').parentElement.classList.toggle('tira', partido.tira === 0);
  $('cajaOtro').classList.toggle('tira', partido.tira === 1);
}
function empezarDos() {
  const p = new Dos({ ventana: VENTANA[modo], empieza });
  partido = p;
  // Next time the other one shoots first.
  empieza = 1 - empieza;
  p.avisar = (que, d) => PASA[que]?.(d);
  for (const id of ['menu', 'fin', 'pausa', 'botones', 'teclas', 'orden']) $(id).hidden = true;
  for (const id of ['juego', 'tablero', 'bPausa', 'cajaOtro', 'dosJuegan']) $(id).hidden = false;
  document.body.classList.toggle('manual', modo === 'manual');
  document.body.classList.remove('practica');
  document.body.classList.add('dos');
  $('reloj').parentElement.classList.remove('poco');
  $('puntos').textContent = $('pOtro').textContent = 0;
  $('nPuntos').textContent = 'Jugador 1';
  $('nOtro').textContent = 'Jugador 2';
  $('nReloj').textContent = 'tiros';
  vestirDos();
  cartel(`Tira el Jugador ${p.tira + 1}`, 'bien', 1600);
}
/** What each one has to do now, in their box. */
function indicarDos() {
  const { fase, tira, frenable } = partido;
  const conCamara = modo === 'camara';
  const dice = [];
  const ya = [false, false];
  const otro = 1 - tira;
  dice[tira] = 'Te toca tirar';
  dice[otro] = 'Te toca frenarla';
  if (fase === 'abierto') {
    dice[tira] = conCamara ? '¡Brazos arriba para tirar!' : '¡Tirá!';
    dice[otro] = 'Esperá a que tire';
    ya[tira] = true;
  } else if (frenable) {
    dice[otro] = conCamara ? '¡Brazos arriba!' : '¡Frenala!';
    ya[otro] = true;
  }
  ellos.forEach((g, i) => {
    if (conCamara && fase !== 'fin' && !ya[otro] && g.colgado) {
      dice[i] = 'Bajá los brazos';
      ya[i] = false;
    }
    const caja = $(`j${i + 1}`);
    const b = caja.querySelector('b');
    if (b.textContent !== dice[i]) b.textContent = dice[i];
    caja.classList.toggle('ya', ya[i]);
  });
  const quedan = String(partido.quedan);
  if ($('reloj').textContent !== quedan) $('reloj').textContent = quedan;
}
/** The big order at the bottom: always the one thing to do now. */
function indicar() {
  const { fase, lado } = partido;
  let toca = null; // the button to press, when playing with buttons
  if (fase === 'aviso' || fase === 'manotazo') {
    const va = lado > 0 ? 'izquierda' : 'derecha';
    if (partido.aSalvo()) ordenar('quieto', '¡Bien! Quedate ahí');
    else ordenar(va, '¡Llevala para allá!');
    toca = lado > 0 ? 'aIzq' : 'aDer';
  } else if (fase === 'abierto') {
    ordenar('arriba', modo === 'camara' ? '¡Levantá los brazos!' : '¡Tirá ahora!');
    toca = 'aTirar';
  } else if (fase === 'marca') ordenar('quieto', 'Esperá...');
  else ordenar('', '');
  for (const id of ['aIzq', 'aTirar', 'aDer']) $(id).classList.toggle('ya', id === toca);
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
  if (!pausado && ahora - visto > (con === 'dos' ? 2500 : 1500)) {
    if (con === 'dos')
      pausar(true, 'No los veo a los dos', 'Pónganse frente a la cámara y seguimos.');
    else pausar(true, 'No te veo', 'Ponete frente a la cámara y seguimos.');
    pausaSola = true;
    visto = -Infinity;
  } else if (pausado && pausaSola && seVen() && ahora - visto < 200) pausar(false);
}
function salir() {
  video.tirar();
  if (con === 'lejos') distancia.dejar();
  // Back to the start, or to the friend who is still there.
  if (partido) camino = con === 'lejos' && !visita ? ['inicio', 'link'] : ['inicio'];
  mostrarPaso();
  turnos = null;
  partido = practica = modo = null;
  pausado = false;
  cam?.apagar();
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = $('celu').hidden = true;
  $('vista').hidden = true;
  $('menu').hidden = false;
  document.body.classList.remove('manual', 'practica', 'dos');
  escena.vestir(rival);
  escena.mangas();
  empieza = 0;
  esperar(false);
}

// ---------------------------------------------------------------- a friend far away
const distancia = new Distancia({
  empieza: () => empezar(),
  cambia() {
    if (!partido) return;
    if (partido.fase === 'fin') pintarFin();
    else if (distancia.juntos) $('pOtro').textContent = distancia.suyo.puntos;
  },
});
const amigo = new Amigo({
  cambio(hay) {
    pintarMenu();
    if (partido?.fase === 'fin') pintarFin();
    else if (partido && !hay) cartel('Tu amigo se desconectó', 'mal', 1800);
  },
  llega: (d) => distancia.llega(d),
});
amigo.oyentes.add(() => pintarMenu());
setInterval(() => {
  if (!amigo.hay) return;
  if (partido && partido.fase !== 'fin') {
    distancia.puntos = partido.puntos;
    distancia.queda = Math.ceil(partido.queda);
  }
  amigo.mandar(distancia.mensaje(rival));
}, 200);

// ---------------------------------------------------------------- menu and keys
// One question per screen; `camino` is how the player got to the one they are seeing.
const visita = Amigo.invitacion();
const reto = new Reto('basquet');
const ultimos = [null, null]; // the last body of each one in front of the camera
const caja = (nombre, puntos, color) => ({
  nombre: $(nombre).textContent,
  valor: $(puntos).textContent,
  color,
});
const video = new Video('basquet', {
  al: 'al básquet',
  lienzos: () => [$('escena')],
  camara: () => cam,
  cuerpos: () =>
    con === 'dos' ? ultimos.map((c, i) => [c, COLORES[i]]) : [[ultimos[0], COLORES[0]]],
  marcador: () => [
    caja('nPuntos', 'puntos', COLORES[0]),
    $('cajaOtro').hidden ? caja('nReloj', 'reloj', '#ffffff') : caja('nOtro', 'pOtro', COLORES[1]),
  ],
  cartel: () => ($('cartel').classList.contains('ve') ? $('cartel').textContent : ''),
  sonido,
  otra,
  espejito: $('vista'),
  antesDe: $('conCamara'),
});
let camino = ['inicio'];
function mostrarPaso() {
  const paso = camino.at(-1);
  for (const e of document.querySelectorAll('[data-paso]')) e.hidden = e.dataset.paso !== paso;
  $('aviso').textContent = '';
  $('menu').scrollTop = 0;
}
function ir(paso) {
  camino.push(paso);
  mostrarPaso();
}
function pintarMenu() {
  $('jugarLejos').hidden = !amigo.hay;
  if (!visita) return;
  $('bajada').textContent = 'Tu amigo te invitó a jugar.';
  $('conAmigo').hidden = true;
  $('jugar').disabled = !amigo.hay;
  $('estadoVisita').hidden = amigo.hay;
  $('estadoVisita').textContent = amigo.texto || 'Buscando a tu amigo...';
}
alTocar('jugar', () => {
  con = visita ? 'lejos' : 'solo';
  ir(visita ? 'camara' : 'rival');
});
alTocar('conAmigo', () => ir('amigo'));
alTocar('aca', () => ir('juntos'));
alTocar('dos', () => {
  con = 'dos';
  ir('camara');
});
alTocar('turnos', () => {
  con = 'aca';
  ir('camara');
});
alTocar('lejos', () => {
  con = 'lejos';
  amigo.invitar();
  ir('link');
});
alTocar('jugarLejos', () => ir('camara'));
for (const b of document.querySelectorAll('.volverPaso')) {
  b.addEventListener('click', () => {
    camino.pop();
    mostrarPaso();
  });
}
function elegir(i) {
  rival = i;
  guardar('rival', i);
  escena.vestir(i);
}
RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'opcion';
  b.innerHTML = `<span class="pelotas" aria-hidden="true">${'<i></i>'.repeat(i + 1)}</span>
    <span><b>${DICEN[i]}</b><small>${r.nombre}</small></span>`;
  b.addEventListener('click', () => {
    elegir(i);
    ir('camara');
  });
  // They come forward while you think about it.
  b.addEventListener('pointerenter', () => escena.vestir(i));
  $('rivales').append(b);
});
elegir(rival);
addEventListener('hashchange', () => location.reload());
if (visita) amigo.entrar(visita);
else {
  $('panel').append(panelAmigo(amigo, 'al básquet'));
  if (new URLSearchParams(location.search).has('amigo')) ir('amigo');
  reto.recibir((i) => {
    con = 'solo';
    elegir(i);
    ir('camara');
  });
}
pintarMenu();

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
  listo();
});
alTocar('otra', otra);
for (const id of ['salir', 'salir2', 'bSalir']) alTocar(id, salir);
alTocar('bPausa', () => pausar(true));
alTocar('seguir', () => pausar(false));
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  $('bSonido').classList.toggle('mudo', sonido.mudo);
  $('bSonido').setAttribute('aria-label', sonido.mudo ? 'Poner el sonido' : 'Sacar el sonido');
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
for (const i of [0, 1]) {
  $(`j${i + 1}`).addEventListener('pointerdown', () => modo === 'manual' && levanto(i));
}
const DE_CADA_UNO = { KeyA: 0, KeyL: 1 };
const FLECHAS = { ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der' };
addEventListener('keydown', (e) => {
  if (e.repeat || !enCurso()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') return pausar(!pausado);
  if (modo !== 'manual' || pausado) return;
  if (con === 'dos') {
    if (e.code in DE_CADA_UNO) levanto(DE_CADA_UNO[e.code]);
    return;
  }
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
    if (con === 'dos') partido.cuerpo = modo === 'camara' ? ellos[partido.defiende].brazos : null;
    partido.avanzar(dt);
    if (con === 'dos') indicarDos();
    else indicar();
  }
  escena.dibujar(pausado ? 0 : dt, partido, modo && manos());
  video.cuadro(enCurso() && !pausado);
}
requestAnimationFrame(cuadro);
