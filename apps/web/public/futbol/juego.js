// The page: picks who to play against and the camera, checks that the camera sees the players, and
// runs the match with what it sees: against the machine, with a friend at their side (half of the
// screen each) or with a friend on another device. One step per screen. From the check on,
// everything can be done from two steps away.
import { Amigo, panelAmigo } from '../amigos/amigo.js';
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { Video } from '../comun/video.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { dibujar } from './dibujos.js';
import { Escena } from './escena.js';
import { FUTBOLISTAS } from './futbolistas.js';
import { Gestos } from './gestos.js';
import { Partido, RIVALES, TIROS } from './partido.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const escribir = (e, t) => {
  if (e.textContent !== String(t)) e.textContent = t;
};
const poner = (id, t) => escribir($(id), t);
const PANTALLAS = ['inicio', 'invitado', 'contra', 'donde', 'amigo', 'camaras', 'prueba'];
const AMIGO = 3; // how the scene dresses a friend
const PERDIDO = 2500; // ms without seeing a player before stopping
const DEMORA = 0.06; // seconds from a move to its picture getting here
const TACTIL = matchMedia('(pointer: coarse)').matches;
const COLOR = { yo: '#ff6a5e', rival: '#ffd23f' };
if (TACTIL) {
  if (innerWidth < 860) $('aca').dataset.dibujo = 'celu';
  $('sin').dataset.dibujo = 'dedo';
}
dibujar();

// The shirts and the signs have letters, so the font has to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
let contra = 'maquina'; // or 'juntos', or 'lejos'
let rival = 0;
let modo = null; // 'aca', 'celu' or 'teclas'
let donde = 'inicio'; // one of PANTALLAS, or 'partido'
let partido = null;
let pausado = false;
let solo = false; // paused because somebody was missing: goes on by itself
const invitacion = Amigo.invitacion();
const reto = new Reto('futbol');
const video = new Video('futbol', {
  al: 'al fútbol',
  lienzos: () => [$('escena')],
  camara: () => camara,
  cuerpos: () =>
    deAca()
      .filter((j) => !falta(j))
      .map((j) => [j.ultimo, COLOR[j.quien]]),
  marcador: () =>
    ['yo', 'rival'].map((quien) => ({
      nombre: nombre(quien),
      valor: partido?.goles(quien) ?? 0,
      color: COLOR[quien],
    })),
  cartel: () => document.querySelector('#v0 .cartel.ve')?.textContent ?? '',
  sonido,
  otra: otraVez,
  espejito: $('mini'),
  antesDe: document.querySelector('#camaras .opciones'),
});

function ir(a) {
  donde = a;
  for (const p of PANTALLAS) $(p).hidden = p !== a;
  $('juego').hidden = a !== 'partido';
  $('fin').hidden = $('pausa').hidden = true;
}

// ---------------------------------------------------------------- the camera
const jugador = (quien) => ({
  quien,
  ultimo: null, // the last body
  visto: 0,
  desde: 0, // seen without a break since
  firme: 0, // seconds with both hands up
  hecho: { pC: false, pA: false },
  gestos: new Gestos((g) => cabezazo(quien, g)),
});
const jugadores = { yo: jugador('yo'), rival: jugador('rival') };
const deAca = () => (contra === 'juntos' ? [jugadores.yo, jugadores.rival] : [jugadores.yo]);
const camara = new Camara({ cuerpo: mirar, estado: estadoCamara });
$('espejo').prepend(camara.video);

function mirar(c) {
  const j = c.quien === 1 && contra === 'juntos' ? jugadores.rival : jugadores.yo;
  if (c.quien === 1 && contra !== 'juntos') return;
  j.ultimo = c;
  j.gestos.ver(c);
  const ahora = performance.now();
  if (!j.gestos.visible) return;
  if (ahora - j.visto > 600) j.desde = ahora;
  j.visto = ahora;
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
    if (!lista && donde === 'partido') {
      for (const j of deAca()) j.visto = 0; // so that it goes on only when the phone is back
      pausar(true, 'No llega nada del celu. Fijate que tenga la pantalla prendida.', true);
    }
  }
  if (texto) {
    if (donde === 'prueba' || donde === 'partido' || donde === 'amigo') aCamaras();
    poner('aviso', texto);
  }
}
const falta = (j, ms = 600) => performance.now() - j.visto > ms;
const color = (quien) => (quien === 'yo' ? 'Rojo' : 'Amarillo');

// ---------------------------------------------------------------- the check before the match
async function probar(como) {
  modo = como;
  camara.personas = contra === 'juntos' ? 2 : 1;
  ir('prueba');
  poner('aviso', '');
  sonido.arrancar();
  for (const j of Object.values(jugadores)) {
    j.hecho = { pC: false, pA: false };
    j.firme = j.visto = 0;
    j.ultimo = null;
    j.gestos.reiniciar();
  }
  poner('tEnsayo', 'Prendiendo la cámara');
  $('saltar').hidden = true;
  $('paraCelu').hidden = como !== 'celu';
  $('ensayo').hidden = como === 'celu';
  if (como === 'celu') await camara.conCelu();
  else await camara.prenderAca();
}
function ensayar(dt) {
  if (camara.fase !== 'lista') return;
  pintarCuerpos($('cuerpo'), 640, 480);
  $('saltar').hidden = false;
  const estan = deAca();
  const ausente = estan.find((j) => falta(j));
  if (ausente) {
    for (const j of estan) j.firme = 0;
    const ninguno = estan.every((j) => falta(j));
    let t = 'No te veo. Ponete adelante de la cámara';
    if (contra === 'juntos') {
      t = ninguno
        ? 'No los veo. Pónganse adelante de la cámara'
        : 'Veo a uno solo. Pónganse uno al lado del otro';
    }
    return poner('tEnsayo', t);
  }
  for (const j of estan) {
    j.firme = j.gestos.arriba ? j.firme + dt : 0;
    if (j.hecho.pC && j.firme > 0.4) j.hecho.pA = true;
  }
  const listos = (k) => estan.every((j) => j.hecho[k]);
  const va = ['pC', 'pA'].find((k) => !listos(k));
  for (const k of ['pC', 'pA']) $(k).className = listos(k) ? 'ya' : k === va ? 'va' : '';
  const cerca = estan.some(({ ultimo: { p } }) => p && Math.abs(p.hombroI.x - p.hombroD.x) > 0.5);
  const quien = va && estan.find((j) => !j.hecho[va]).quien;
  let t = '¡Listo!';
  if (cerca) t = 'Muy cerca. Un paso para atrás';
  else if (va && contra !== 'juntos') t = '¡Te veo! Ahora hacé esto';
  else if (va) {
    t = estan.some((j) => j.hecho[va]) ? `Ahora el ${color(quien)}` : '¡Los veo! Ahora hagan esto';
  }
  poner('tEnsayo', t);
  if (!va) listo();
}
function pintarCuerpos(lienzo, w, h) {
  if (lienzo.width !== w) {
    lienzo.width = w;
    lienzo.height = h;
  }
  lienzo.getContext('2d').clearRect(0, 0, w, h);
  for (const j of deAca()) if (!falta(j)) dibujarCuerpo(lienzo, j.ultimo, COLOR[j.quien]);
}

// ---------------------------------------------------------------- the match
/** Who sees each part of the screen. */
function vistas() {
  const [w, h] = [innerWidth, innerHeight];
  if (!partido || contra !== 'juntos') return [{ de: 'yo', x: 0, y: 0, w, h }];
  if (w < h) {
    const m = Math.round(h / 2);
    return [
      { de: 'yo', x: 0, y: 0, w, h: m },
      { de: 'rival', x: 0, y: m, w, h: h - m },
    ];
  }
  const m = Math.round(w / 2);
  return [
    { de: 'yo', x: 0, y: 0, w: m, h },
    { de: 'rival', x: m, y: 0, w: w - m, h },
  ];
}
function acomodar() {
  const v = vistas();
  $('juego').classList.toggle('dos', v.length > 1);
  $('juego').classList.toggle('parado', innerWidth < innerHeight);
  $('v1').hidden = v.length < 2;
  v.forEach((o, i) => {
    Object.assign($(`v${i}`).style, {
      left: `${o.x}px`,
      top: `${o.y}px`,
      width: `${o.w}px`,
      height: `${o.h}px`,
    });
  });
}
addEventListener('resize', acomodar);

const relojes = {};
/** Writes on the part of the screen of that side. `que`: 'cartel' or 'ayuda'. */
function mostrar(de, que, texto, ms) {
  const i = de === 'rival' ? 1 : 0;
  const e = $(`v${i}`).querySelector(`.${que}`);
  escribir(e, texto);
  e.classList.add('ve');
  clearTimeout(relojes[que + i]);
  relojes[que + i] = setTimeout(() => e.classList.remove('ve'), ms);
}
const lados = () => vistas().map((v) => v.de);

function cabezazo(quien, g) {
  if (donde === 'prueba') {
    const j = jugadores[quien];
    // Whoever is still walking to their place is not heading anything.
    if (performance.now() - j.desde < 900 || j.hecho.pC) return;
    j.hecho.pC = true;
    return sonido.cabezazo();
  }
  if (donde !== 'partido' || pausado) return;
  cabecear(quien, { ...g, edad: (performance.now() - g.t) / 1000 + DEMORA });
}
let avisado = -1; // the turn in which somebody was told to wait
function cabecear(quien, g) {
  const r = partido.cabecear(quien, g);
  if (r !== 'pronto' || avisado === partido.turno || partido.t < 0.8) return;
  avisado = partido.turno;
  mostrar(quien, 'cartel', '¡Esperá la pelota!', 800);
}
const CABECEA = {
  gol: '¡Golazo!',
  atajada: '¡Te la atajó!',
  afuera: '¡Se fue afuera!',
  palo: '¡Pegó en el palo!',
  paso: 'Se te pasó la pelota',
};
const ATAJA = {
  gol: 'Fue gol',
  atajada: '¡La atajaste!',
  afuera: '¡Se fue afuera!',
  palo: '¡Pegó en el palo!',
  paso: 'No le pegó',
};
function comoSeHace(cabecea) {
  if (modo !== 'teclas') {
    return cabecea
      ? 'Cabeceá cuando se cierra el círculo'
      : 'Poné las manos en el círculo amarillo';
  }
  if (TACTIL) {
    return cabecea
      ? 'Cuando se cierra el círculo, tocá el arco'
      : 'Llevá los guantes con el dedo hasta el círculo';
  }
  return cabecea
    ? 'Cuando se cierra el círculo, apretá una flecha'
    : 'Mové los guantes con las flechas o el mouse';
}
const PASA = {
  turno({ tirador }) {
    sonido.silbato();
    dedo = null;
    for (const de of lados()) {
      const cabecea = de === tirador;
      let t = cabecea ? '¡Te toca cabecear!' : '¡Te toca atajar!';
      if (partido.turno === TIROS * 2) t = `¡Empate! ${t}`;
      mostrar(de, 'cartel', t, 2000);
      // Two times each thing is enough to learn it.
      if (partido.turno < 4) mostrar(de, 'ayuda', comoSeHace(cabecea), 4800);
    }
  },
  centro: () => sonido.aire(),
  cabezazo: ({ calidad = 0.6 }) => sonido.cabezazo(calidad),
  resultado({ que, tirador, arquero }) {
    const mio = contra === 'juntos' || tirador === 'yo';
    const buena = que === 'gol' ? mio : que === 'atajada' && (arquero === 'yo' || mio);
    video.jugada(buena ? 2 : 1);
    if (que === 'gol') {
      escena.gol();
      sonido.gol(mio);
    } else if (que === 'atajada') {
      sonido.atajada();
      sonido.publico(0.3, 1.6);
      if (arquero === 'yo' || contra === 'juntos') navigator.vibrate?.(60);
    } else if (que === 'palo') sonido.palo();
    if (que === 'gol' || que === 'atajada') escena.festejar();
    for (const de of lados()) {
      mostrar(de, 'cartel', (de === tirador ? CABECEA : ATAJA)[que], 1700);
      if (que === 'paso' && de === tirador) mostrar(de, 'ayuda', comoSeHace(true), 2200);
    }
  },
  partida: () => empezarCon(partidoLejos),
  corte: () => esperar(),
  fin({ ganador }) {
    terminaPartida();
    sonido.final(contra === 'juntos' || ganador === 'yo');
    sonido.publico(0.35, 3);
    escena.festejar();
    const este = partido;
    setTimeout(() => partido === este && partido.fase === 'fin' && mostrarFin(), 1500);
  },
};
const nombre = (quien) => {
  if (contra === 'juntos') return color(quien);
  if (quien === 'yo') return 'Vos';
  return contra === 'lejos' ? 'Tu amigo' : RIVALES[rival].nombre;
};
function mostrarFin() {
  const [yo, suyos] = [partido.goles('yo'), partido.goles('rival')];
  const gano = partido.ganador === 'yo';
  let t = gano ? '¡Ganaste!' : 'Perdiste';
  if (contra === 'juntos') t = gano ? '¡Ganó el Rojo!' : '¡Ganó el Amarillo!';
  poner('tFin', t);
  poner('resultado', `${yo} - ${suyos}`);
  const n = partido.cuenta.atajadas;
  let x = n === 1 ? 'Atajaste una pelota.' : `Atajaste ${n} pelotas.`;
  if (!n) x = 'La próxima atajás alguna.';
  poner('xFin', contra === 'juntos' ? '¿Revancha?' : x);
  $('xOtra').hidden = modo === 'teclas';
  $('otra').disabled = false;
  poner('otra', 'Jugar otra vez');
  reto.fin(contra === 'maquina' ? { marca: { yo, rival: suyos }, nivel: rival } : null);
  void video.fin(reto);
  for (const j of deAca()) j.firme = 0;
  $('fin').hidden = false;
  $('otra').focus();
}

/** The camera is ready, or there is none. */
function listo() {
  sonido.arrancar();
  if (contra === 'lejos') return esperar();
  const nivel = contra === 'maquina' ? RIVALES[rival] : undefined;
  empezarCon(new Partido({ contra, nivel, avisar: (que, d) => PASA[que]?.(d) }));
}
function empezarCon(p) {
  empiezaPartida(contra !== 'maquina', !!invitacion);
  partido = p;
  ir('partido');
  pausado = solo = suya = false;
  avisado = -1;
  dedo = null;
  for (const j of deAca()) {
    j.firme = 0;
    j.visto = performance.now();
  }
  $('mini').hidden = modo === 'teclas';
  $('eRival').style.setProperty('--color', FUTBOLISTAS[escena.quien].manga);
  acomodar();
  PASA.turno({ tirador: partido.tirador });
  video.empieza(modo !== 'teclas');
  void prenderLuz();
}
function otraVez() {
  if ($('otra').disabled || video.viendo) return;
  if (contra !== 'lejos') return listo();
  partidoLejos.pedir();
  $('otra').disabled = true;
  $('xOtra').hidden = true;
  poner('otra', 'Esperando a tu amigo');
}

// ---------------------------------------------------------------- a friend on another device
const amigo = new Amigo({
  cambio(hay) {
    if (hay && donde === 'amigo' && !modo) aCamaras();
    pintarEspera();
  },
  llega(d) {
    oido = performance.now();
    partidoLejos?.llega(d);
  },
});
let partidoLejos = null;
let oido = 0; // when the last news of the friend came
let suya = false; // the pause on the screen is the friend's
$('panel').append(panelAmigo(amigo, 'al fútbol'));

function abrirAmigo() {
  contra = 'lejos';
  escena.vestir(AMIGO);
  partidoLejos ??= new Partido({
    contra,
    empieza: invitacion ? 'rival' : 'yo',
    // Before it is on the screen there is no turn to announce.
    avisar: (que, d) => (partido || que !== 'turno') && PASA[que]?.(d),
  });
  if (invitacion) amigo.entrar(invitacion);
  else {
    amigo.invitar();
    // Phones load the page again after going out to send the link: it has to come back to here.
    history.replaceState(null, '', '?amigo=lejos');
  }
}
/** Ready to play: waits until the friend is too. */
function esperar() {
  partido = null;
  ir('amigo');
  partidoLejos.pedir();
  pintarEspera();
}
function pintarEspera() {
  const espera = !!modo;
  const ahi = amigo.hay ? 'Tu amigo se está preparando' : 'Esperando a tu amigo';
  poner('tAmigo', espera ? ahi : 'Jugá con un amigo');
  let t = 'Cada uno juega con su compu o su celu.';
  if (espera) t = 'Un secreto: mové la cabeza para el lado donde querés que vaya la pelota.';
  poner('xAmigo', t);
}
setInterval(() => {
  if (!partidoLejos || !amigo.hay) return;
  partidoLejos.parado = pausado;
  amigo.mandar(partidoLejos.contar());
}, 50);
/** Whatever stops the friend stops the match here too. */
function verAmigo() {
  if (partido.fase === 'fin') {
    if (!amigo.hay && !$('fin').hidden) {
      $('otra').disabled = true;
      poner('otra', 'Tu amigo se fue');
    }
    return;
  }
  const noEsta = !amigo.hay || performance.now() - oido > 2500;
  if (noEsta) partido.suParado = true;
  if (pausado) return;
  if (partido.suParado) {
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
  }
}

function pausar(si, motivo = '', porAusencia = false) {
  if (!partido || partido.fase === 'fin') return;
  pausado = si;
  solo = si && porAusencia;
  suya = false;
  $('pausa').hidden = !si;
  $('seguir').hidden = false;
  const juntos = contra === 'juntos';
  poner('tPausa', solo ? (juntos ? 'No veo a los dos' : 'No te veo') : 'Pausa');
  poner('xPausa', motivo);
  if (si) $('seguir').focus();
  else for (const j of deAca()) j.visto = performance.now();
}
function soltarJuego() {
  video.tirar();
  camara.apagar();
  partido = modo = null;
  pausado = solo = suya = false;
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
      : 'Hacé lugar y no te tires al piso. Nadie ve tu imagen.',
  );
  ir('camaras');
}
function salir() {
  if (invitacion) return location.assign(location.pathname); // the invitation is over
  soltarJuego();
  if (contra === 'lejos') history.replaceState(null, '', location.pathname);
  amigo.cerrar();
  partidoLejos = null;
  contra = 'maquina';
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

/** The score, with a mark for each header. */
function pintar() {
  for (const [id, quien] of [
    ['eYo', 'yo'],
    ['eRival', 'rival'],
  ]) {
    const e = $(id);
    const van = partido.hechos[quien];
    escribir(e.querySelector('span'), nombre(quien));
    escribir(e.querySelector('b'), partido.goles(quien));
    const sigue = partido.fase !== 'fin' && partido.fase !== 'resultado';
    const turno = sigue && partido.tirador === quien ? van.length : -1;
    // After five each, only the last ones.
    const desde = Math.max(0, Math.max(van.length, turno + 1) - TIROS);
    const clave = `${van.join()} ${turno}`;
    if (e.dataset.va === clave) continue;
    e.dataset.va = clave;
    e.querySelector('i').innerHTML = Array.from({ length: TIROS }, (_, n) => {
      const h = van[desde + n];
      if (h) return h === 'gol' ? '<u class="gol"></u>' : '<u class="no">✕</u>';
      return `<u class="${desde + n === turno ? 'va' : ''}"></u>`;
    }).join('');
  }
  if (modo !== 'teclas') pintarCuerpos($('mini'), 200, 150);
}

// ---------------------------------------------------------------- menu
RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  const bolas = [0, 1, 2].map((k) => `<i class="${k <= i ? 'lleno' : ''}"></i>`).join('');
  b.innerHTML = `<img src="/assets/futbol/rival-${r.id}-2.webp" width="320" height="320" alt="" />
    <b>${r.nombre}</b><span>${bolas}${r.nivel}</span>`;
  b.addEventListener('click', () => jugarContra(i));
  $('rivales').append(b);
});
function jugarContra(i) {
  contra = 'maquina';
  rival = i;
  escena.vestir(i);
  aCamaras();
}
$('celu').hidden = TACTIL && innerWidth < 860; // on a phone, its own camera is this one
if (TACTIL) poner('tSin', 'Tocando la pantalla');
poner('link', `${location.host}/camara/celu.html`.replace(/^www\./, ''));
alTocar('aca', () => void probar('aca'));
alTocar('celu', () => void probar('celu'));
alTocar('sin', () => {
  modo = 'teclas';
  listo();
});
alTocar('jugar', () => {
  contra = 'maquina';
  ir('contra');
});
alTocar('conAmigo', () => ir('donde'));
alTocar('juntos', () => {
  contra = 'juntos';
  escena.vestir(AMIGO);
  aCamaras();
});
alTocar('lejos', () => {
  abrirAmigo();
  pintarEspera();
  ir('amigo');
});
alTocar('deDonde', salir);
alTocar('acepto', () => aCamaras());
for (const b of document.querySelectorAll('[data-ir]')) {
  b.addEventListener('click', () => ir(b.dataset.ir));
}
alTocar('deCamaras', () => {
  if (contra === 'maquina') ir('contra');
  else if (contra === 'juntos') ir('donde');
  else salir();
});
alTocar('saltar', listo);
alTocar('otra', otraVez);
alTocar('atras', aCamaras);
for (const id of ['dejar', 'salir', 'salir2']) alTocar(id, salir);
alTocar('seguir', () => pausar(false));
alTocar('bPausa', () => pausar(true));
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  poner('bSonido', sonido.mudo ? 'Activar sonido' : 'Silenciar');
});

// ---------------------------------------------------------------- without a camera
const FLECHAS = {
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, 1],
  KeyW: [0, 1],
  ArrowDown: [0, -1],
  KeyS: [0, -1],
  Space: [0, 0],
};
const apretadas = new Set();
let dedo = null; // where the gloves go, on the goal
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const cabecea = () => partido?.tirador === 'yo';

addEventListener('keydown', (e) => {
  if (e.repeat || donde !== 'partido' || partido.fase === 'fin') return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (pausado || modo !== 'teclas' || !FLECHAS[e.code]) return;
  else {
    apretadas.add(e.code);
    const [x, y] = suma();
    if (cabecea()) cabecear('yo', { dir: x, alto: 0.45 + y * 0.45 });
  }
  e.preventDefault();
});
addEventListener('keyup', (e) => apretadas.delete(e.code));
addEventListener('blur', () => apretadas.clear());
function suma() {
  const s = [0, 0];
  for (const k of apretadas) for (const i of [0, 1]) s[i] += FLECHAS[k][i];
  return s.map((v) => lim(v, -1, 1));
}
function tocar(e) {
  if (modo !== 'teclas' || donde !== 'partido' || pausado) return;
  if (!cabecea()) {
    dedo = escena.enArco(e.clientX, e.clientY, vistas()[0]);
  } else if (e.type === 'pointerdown') {
    cabecear('yo', {
      dir: lim((e.clientX / innerWidth - 0.5) / 0.3, -1, 1),
      alto: lim((0.66 - e.clientY / innerHeight) / 0.28, 0, 1),
    });
  }
}
for (const e of ['pointerdown', 'pointermove']) $('escena').addEventListener(e, tocar);
/** The gloves go together where the finger, the mouse or the arrows say. */
function guantesAMano(dt) {
  dedo ??= { x: 0, y: 1.1 };
  const [x, y] = suma();
  dedo.x = lim(dedo.x - x * dt * 4.6, -MAX_X, MAX_X); // from behind the goal, +x is at the left
  dedo.y = lim(dedo.y + y * dt * 3.2, 0.2, 2.2);
  return [
    { x: dedo.x - 0.24, y: dedo.y },
    { x: dedo.x + 0.24, y: dedo.y },
  ];
}
const MAX_X = 2.7;

document.addEventListener('visibilitychange', () => {
  if (document.hidden && donde === 'partido') pausar(true);
  else if (donde === 'partido') void prenderLuz();
});

/** What the players do, for the match. */
function manejar(dt) {
  for (const j of deAca()) {
    const { gestos, quien } = j;
    if (modo === 'teclas') {
      if (!cabecea()) partido.guantes.yo = guantesAMano(dt);
      partido.ladea.yo = 0;
      continue;
    }
    partido.guantes[quien] = gestos.manos.map(({ x, y }) => ({ x: -x, y }));
    partido.ladea[quien] = gestos.visible ? gestos.ladea : 0;
  }
}
let antes = performance.now();
function cuadro(t) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (t - antes) / 1000));
  antes = t;
  if (donde === 'prueba') ensayar(dt);
  if (partidoLejos && !partido) partidoLejos.avanzar(dt);
  if (partido) {
    if (contra === 'lejos') verAmigo();
    const camaraSi = modo !== 'teclas';
    if (camaraSi && !pausado && deAca().some((j) => falta(j, PERDIDO))) {
      pausar(
        true,
        contra === 'juntos'
          ? 'Pónganse adelante de la cámara y sigue.'
          : 'Ponete adelante de la cámara y sigue.',
        true,
      );
    } else if (solo && deAca().every((j) => !falta(j, 250))) pausar(false);
    if (!pausado) {
      manejar(dt);
      partido.avanzar(dt);
    }
  }
  if (partido) {
    if (partido.fase === 'fin' && modo !== 'teclas' && !$('fin').hidden) {
      for (const j of deAca()) {
        j.firme = j.gestos.arriba && !falta(j) && !video.viendo ? j.firme + dt : 0;
      }
      if (deAca().every((j) => j.firme > 2)) otraVez();
    }
    pintar();
  }
  escena.dibujar(pausado || suya ? 0 : dt, partido, vistas());
  video.cuadro(!!partido && !pausado && !suya);
}
requestAnimationFrame(cuadro);

const pide = new URLSearchParams(location.search).get('amigo');
if (invitacion) {
  abrirAmigo();
  ir('invitado');
} else if (pide === 'lejos') $('lejos').click();
else if (pide !== null) ir('donde');
else reto.recibir(jugarContra);
