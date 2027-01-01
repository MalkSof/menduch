// The page: shows the duel, reads the arms in front of the camera (or the phones held as swords) and
// runs the match with them, against the machine or a friend. It all fits in one phone.
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { invitar } from '../comun/invitar.js';
import { Video } from '../comun/video.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Brazo } from './brazo.js';
import { dibujar, dibujarEspada, figura } from './dibujos.js';
import { ACOSTADA, AMIGO, Duelo, META, PARADA, RIVALES, otro, tapa } from './duelo.js';
import { ARRIBA, COSTADO, PUNTA } from './espada.js';
import { Escena } from './escena.js';
import { Espejo, anotar, contarDuelo } from './espejo.js';
import { Mando, Visita } from './mandos.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const OPCIONES = [...RIVALES, AMIGO];
const reto = new Reto('esgrima');
const DICEN = ['Fácil', 'Normal', 'Difícil'];
const CON_AMIGO = 3;
const PERDIDO = 2500; // ms without seeing the player before the match stops
const LEJOS = 5; // arms between two players in front of the same camera, so that they do not hit each other
const ENCIMA = 3.6; // and how close they can get before the match stops
const TACTIL = matchMedia('(pointer: coarse)').matches;
/** A phone: it is the screen and the camera at once, too small for two people. */
const ES_CELU = TACTIL && Math.min(screen.width, screen.height) < 600;
const RESPIRO = 1500; // ms without news from a controller before the match stops

if (TACTIL) $('sinNada').dataset.figura = 'dedo';
dibujar();

// The name of the house is painted on the banners, so its letters have to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
// An invitation: the address carries the code of the friend's table.
const invitacion = /^#([a-z]{6})$/i.exec(location.hash)?.[1].toUpperCase() ?? null;
const soy = invitacion ? 'rival' : 'yo';
let rival = 0;
let paso = 'inicio';
const listos = { yo: false, rival: false };
let partido = null;
let pausado = false;
let partidas = 0;
/** What this player holds: 'camara' (their arm), 'celu' (a phone), 'teclas' (or touch), or null. */
let modo = null;
let solo = false; // stopped because somebody could not be seen: goes on by itself

const enCurso = () => !!partido && partido.fase !== 'fin';
const conAmigo = () => !!invitacion || rival === CON_AMIGO;
/** Two people in front of this screen. */
const juntos = () =>
  !invitacion &&
  rival === CON_AMIGO &&
  (modo === 'camara' ? camino === 'juntos' : !!mandos.rival?.par && !mandos.rival.remoto);

// ---------------------------------------------------------------- controllers
const paginaCelu = new URL('control.html', location.href);
paginaCelu.search = paginaCelu.hash = '';
const mandos = {};
let linkAmigo = '';

function crearMando(quien, qr, codigo) {
  if (mandos[quien]) return;
  const m = new Mando(quien, {
    cambio: () => cambioMando(quien),
    golpe: (g) => golpe(quien, g),
    orden: () => ordenar(quien),
    codigo: (c) => {
      dibujarQR($(qr), `${paginaCelu.href}#${c}`);
      $(qr).hidden = false;
      codigo(c);
    },
    error: (t) => ($('aviso').textContent = t),
  });
  mandos[quien] = m;
  m.abrir();
}
function cambioMando(quien) {
  const m = mandos[quien];
  if (quien === soy && modo !== 'celu') return; // a phone that is no longer the sword
  if (quien === 'rival' && !invitacion) listos.rival = false;
  if (!partido) revisarPaso();
  if (!m || m.par) {
    if (m && pausado && camino === 'lejos') {
      $('xPausa').textContent = '¡Tu amigo volvió! Tocá Seguir.';
    }
    $('aviso').textContent = '';
    return;
  }
  const t = quien === soy ? 'Se desconectó el celu.' : 'Se desconectó tu amigo.';
  if (invitacion || !partido) $('aviso').textContent = partido ? t : '';
  else if (!pausado) {
    const como = quien === soy ? 'Tocá Conectar en el celu para volver.' : 'Esperalo un momento.';
    pausar(true, `${t} ${como}`);
  }
}

const ESTADO = { menu: 0, juego: 1, pausa: 3, fin: 4 };
/** The last two things that happened, for the friend's computer. */
let sucesos = { n: 0, ultimo: 0, previo: 0 };
function contar() {
  const p = partido?.puntos ?? { yo: 0, rival: 0 };
  for (const quien of ['yo', 'rival']) {
    const m = mandos[quien];
    if (!m?.par) continue;
    if (m.remoto) {
      m.enlace.mandar(contarDuelo(partido, pausado, partidas, sucesos, espadaDe('yo').hoja));
      continue;
    }
    let e = ESTADO.menu;
    if (partido?.fase === 'fin') e = ESTADO.fin;
    else if (partido) e = pausado ? ESTADO.pausa : ESTADO.juego;
    m.contar(e, p[quien], p[otro(quien)], juntos() ? (quien === 'yo' ? 1 : 2) : 0);
  }
}
let vueltas = 0;
setInterval(() => {
  // A friend far away has to see the sword move; a phone only needs the score.
  if (mandos.rival?.remoto || vueltas++ % 3 === 0) contar();
  if (invitacion || !enCurso() || pausado) return;
  for (const [quien, m] of Object.entries(mandos)) {
    if (quien === soy && modo !== 'celu') continue;
    if (m.par && performance.now() - m.visto > RESPIRO) {
      pausar(
        true,
        m.remoto
          ? 'No llega nada de tu amigo. Esperalo un momento.'
          : 'No llega la señal del celu. Fijate que tenga la pantalla prendida.',
      );
    }
  }
}, 45);

// ---------------------------------------------------------------- the camera
let visto = 0; // when everybody who plays was last seen
let ensayado = false; // they already tried the moves
let ausencia = ''; // why the match stopped by itself
let juntosDesde = null; // since when two players are too close to each other
let brazosArriba = null; // after a match: seconds with both arms up, null until they are down
const ultimos = [null, null];
// The one at the left of the picture plays at the left.
const brazos = [new Brazo((g) => cortar(soy, g)), new Brazo((g) => cortar(otro(soy), g))];
const camara = new Camara({ cuerpo: mirar, estado: estadoCamara });
$('espejo').prepend(camara.video);
const deADos = () => camino === 'juntos';
const quienes = () => (deADos() ? brazos : [brazos[0]]);
function brazoDe(quien) {
  if (modo !== 'camara') return null;
  if (quien === soy) return brazos[0];
  return juntos() ? brazos[1] : null;
}
const cortar = (quien, { tipo, fuerza, t }) =>
  golpe(quien, { tipo, fuerza, edad: Math.min(0.2, (performance.now() - t) / 1000) });
function mirar(c) {
  const i = c.quien === 1 ? 1 : 0;
  ultimos[i] = c;
  brazos[i].ver(c);
  if (quienes().every((b) => b.visible)) visto = performance.now();
}
const seVen = () => performance.now() - visto < 600;

function estadoCamara({ fase, texto }) {
  if (modo !== 'camara') return;
  if (camara.codigo) {
    dibujarQR($('qrCamara'), camara.link);
    $('codigoCamara').textContent = camara.codigo;
    $('paraCelu').hidden = fase !== 'esperando';
    $('ensayo').hidden = fase === 'esperando';
    if (fase === 'cargando') $('tCamara').textContent = '¡Bien! Prendé la cámara en el celu';
  }
  if (!texto) return;
  if (enCurso()) return pausar(true, texto);
  if (fase === 'apagada') {
    dejarModo();
    ir('como');
    mostrarOtras(true);
  }
  $('aviso').textContent = texto;
}
async function conLaCamara(delCelu) {
  modo = 'camara';
  ensayado = false;
  visto = 0;
  for (const b of brazos) b.reiniciar();
  for (const e of ENSAYOS) e.hizo = [false, false];
  sostiene = 0;
  camara.personas = deADos() ? 2 : 1;
  sonido.arrancar();
  ir('camara');
  $('aviso').textContent = '';
  $('tCamara').textContent = 'Prendiendo la cámara';
  $('saltar').hidden = true;
  $('paraCelu').hidden = !delCelu;
  $('ensayo').hidden = delCelu;
  if (delCelu) await camara.conCelu();
  else await camara.prenderAca();
}
/** Nothing in the hand: they have to choose again. */
function dejarModo() {
  modo = null; // first, so that turning it off is not news
  ensayado = false;
  camara.apagar();
}
function mostrarOtras(si) {
  $('otras').hidden = !si;
  $('verOtras').hidden = si;
}

/** The moves to try before the match, one at a time; with two players, both do each one. */
const ENSAYOS = [
  { id: 'eParada', hace: (b) => b.hoja.z > 0.8, hizo: [false, false] },
  { id: 'eAcostada', hace: (b) => Math.abs(b.hoja.z) < 0.5, hizo: [false, false] },
  { id: 'ePega', hizo: [false, false] },
];
let sostiene = 0; // seconds holding the one that is being tried
const falta = () => ENSAYOS.find((e) => !quienes().every((_, i) => e.hizo[i]));
function ensayarGolpe(quien, g) {
  if (paso !== 'camara') return;
  sonido.aire(g.fuerza);
  const e = falta();
  if (e?.id === 'ePega' && lugar() !== 'juntos') e.hizo[quien === soy ? 0 : 1] = true;
}
/** What is wrong with where they stand, if anything. */
function lugar() {
  if (!seVen()) return deADos() && brazos[0].visible !== brazos[1].visible ? 'uno' : 'nadie';
  if (deADos() && separados() < LEJOS) return 'juntos';
  const cerca = quienes().some((b, i) => {
    const p = ultimos[i]?.p;
    return p && (Math.hypot(p.hombroI.x - p.hombroD.x, p.hombroI.y - p.hombroD.y) > 0.45 || p.nariz.y < 0.12); // prettier-ignore
  });
  return cerca ? 'cerca' : null;
}
/** How far apart the two players are, in arms. */
function separados() {
  const [a, b] = brazos;
  if (!a.centro || !b.centro) return 99;
  return Math.abs(a.centro.x - b.centro.x) / ((a.brazo + b.brazo) / 2);
}
const LUGAR = {
  nadie: () =>
    deADos() ? 'Pónganse los dos frente a la cámara' : 'No te veo. Ponete adelante de la cámara',
  uno: () => 'Veo a uno solo. Vayan los dos para atrás',
  juntos: () => 'Sepárense, así no se pegan de verdad',
  cerca: () =>
    deADos() ? 'Están muy cerca. Un paso para atrás' : 'Estás muy cerca. Alejate un paso',
};
function ensayar(dt) {
  if (camara.fase !== 'lista') return;
  $('ensayo').hidden = false;
  $('saltar').hidden = deADos();
  const mal = lugar();
  const va = falta();
  if (va?.hace && mal !== 'nadie' && mal !== 'uno' && mal !== 'juntos') {
    quienes().forEach((b, i) => {
      va.bien ??= [0, 0];
      va.bien[i] = b.visible && va.hace(b) ? va.bien[i] + dt : 0;
      if (va.bien[i] > 0.4 && !va.hizo[i]) {
        va.hizo[i] = true;
        sonido.choque(0.4);
      }
    });
  }
  const ahora = falta();
  for (const e of ENSAYOS) {
    const hecho = quienes().every((_, i) => e.hizo[i]);
    $(e.id).className = hecho ? 'ya' : e === ahora ? 'va' : '';
  }
  let t = '¡Listo!';
  if (mal) t = LUGAR[mal]();
  else if (ahora) t = deADos() ? 'Ahora hagan esto los dos' : '¡Te veo! Ahora hacé esto';
  if ($('tCamara').textContent !== t) $('tCamara').textContent = t;
  if (ahora || mal === 'juntos') sostiene = 0;
  else if ((sostiene += dt) > 0.7) terminarEnsayo();
}
function terminarEnsayo() {
  ensayado = true;
  sonido.arrancar();
  avanzar();
}
const COLORES = ['#e8b23a', '#3ddc84'];
function pintarCuerpos(lienzo) {
  const x = lienzo.getContext('2d');
  x.clearRect(0, 0, lienzo.width, lienzo.height);
  if (!seVen()) return;
  quienes().forEach((b, i) => {
    dibujarCuerpo(lienzo, ultimos[i], COLORES[i]);
    dibujarEspada(lienzo, ultimos[i], b);
  });
}
/** Every frame with the camera on: the try-out, and whether the match can go on. */
function vigilar(ahora, dt) {
  if (!partido) {
    if (paso !== 'camara') return;
    pintarCuerpos($('cuerpo'));
    return ensayar(dt);
  }
  pintarCuerpos($('mini'));
  if (partido.fase === 'fin') return repetir(dt);
  const cerca = juntos() && seVen() && separados() < (solo ? LEJOS - 0.5 : ENCIMA);
  juntosDesde = cerca ? (juntosDesde ?? ahora) : null;
  if (!pausado) {
    if (solo) return; // a guest asked to stop, and the other side has not answered yet
    if (ahora - visto > PERDIDO) {
      pausar(
        true,
        camara.codigo
          ? 'No te veo. Fijate que el celu tenga la pantalla prendida.'
          : 'No te veo. Ponete adelante de la cámara y sigue.',
        true,
      );
    } else if (juntosDesde && ahora - juntosDesde > 400) {
      pausar(true, 'Sepárense, así no se pegan de verdad.', true);
    }
  } else if (solo && !cerca && ahora - visto < 100) pausar(false);
}
/** After a match, from two steps away: both arms up play again. */
function repetir(dt) {
  if ($('fin').hidden || video.viendo || !seVen()) return;
  const si = quienes().some((b) => b.festeja);
  if (brazosArriba === null) {
    if (!si) brazosArriba = 0;
    return;
  }
  brazosArriba = si ? brazosArriba + dt : 0;
  if (brazosArriba > 1.5) {
    brazosArriba = null;
    otraVez();
  }
}
function otraVez() {
  if (!video.viendo) empezar();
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
const lado = (quien, color) => ({
  nombre: nombre(quien),
  valor: partido?.puntos[quien] ?? 0,
  color,
});
const video = new Video('esgrima', {
  al: 'a la esgrima',
  lienzos: () => [$('escena')],
  camara: () => camara,
  cuerpos: () => (seVen() ? quienes().map((_, i) => [ultimos[i], COLORES[i]]) : []),
  marcador: () => [lado(soy, '#3ddc84'), lado(otro(soy), '#ff6a5e')],
  cartel: () => ($('cartel').classList.contains('ve') ? $('cartel').textContent : ''),
  sonido,
  otra: otraVez,
  espejito: $('mini'),
  antesDe: $('conCamara'),
});

// ---------------------------------------------------------------- a friend's duel
const espejo =
  invitacion && new Espejo((que, d) => (que === 'partida' ? otraPartida(d) : pasa(que, d)));
const visita =
  invitacion &&
  new Visita(invitacion, {
    llega: (d) => espejo.llega(d),
    error: (t) => ($('estadoVisita').textContent = t),
    cambio(hay) {
      $('estadoVisita').textContent = hay
        ? '¡Lo encontramos!'
        : 'Tu amigo se fue. Esperá un momento';
      $('aceptar').disabled = !hay;
      if (hay) return;
      espejo.nuevo(0); // if they come back to the same duel, it opens again
      salir();
    },
  });

function otraPartida({ partida }) {
  if (!partida) salir();
  else abrirSala(espejo);
}

// ---------------------------------------------------------------- the swords
/** The sword of whoever plays without a phone: it moves by itself between the keys' two guards. */
const teclas = { acostada: false, tipo: 0, t: -9 };
const lerp3 = (a, b, k) => ({
  x: a.x + (b.x - a.x) * k,
  y: a.y + (b.y - a.y) * k,
  z: a.z + (b.z - a.z) * k,
});
const PASEO = {
  [ARRIBA]: [
    { x: 0, y: -0.3, z: 1 },
    { x: 0, y: 1, z: -0.1 },
  ],
  [COSTADO]: [
    { x: 1, y: 0.2, z: 0.2 },
    { x: -0.8, y: 0.7, z: 0.1 },
  ],
  [PUNTA]: [
    { x: 0, y: 1, z: 0.3 },
    { x: 0, y: 1, z: 0.1 },
  ],
};
function hojaDeTeclas() {
  const quieta = teclas.acostada ? { x: -1, y: 0.2, z: 0.1 } : { x: -0.05, y: 0.2, z: 1 };
  const k = (performance.now() / 1000 - teclas.t) / 0.3;
  if (k > 1) return quieta;
  const [a, b] = PASEO[teclas.tipo];
  return lerp3(a, b, Math.min(1, k * 1.6));
}
/** { q, hoja } of each fighter, whatever they hold. */
function espadaDe(quien) {
  const brazo = brazoDe(quien);
  if (brazo) return { q: null, hoja: brazo.hoja };
  const m = quien !== soy || modo === 'celu' ? mandos[quien] : null;
  if (m?.par && m.hoja) return { q: m.q, hoja: m.hoja };
  if (quien === soy) return { q: null, hoja: hojaDeTeclas() };
  return { q: null, hoja: espejo?.hoja ?? { x: 0, y: 0.2, z: 1 } };
}
const alto = ({ hoja: { x, y, z } }) => z / (Math.hypot(x, y, z) || 1);

const NOMBRES = {
  [ARRIBA]: '¡Golpe de arriba!',
  [COSTADO]: '¡Golpe de costado!',
  [PUNTA]: '¡Golpe de punta!',
};
const hecho = (id) => {
  $(id).classList.add('si');
  if (document.querySelectorAll('.pasos .si').length === 3) {
    $('regla').textContent = '¡Muy bien! Truco: primero tapate, y enseguida pegale.';
  }
};
function practicar() {
  if (modo !== 'celu' || !mandos[soy]?.par || !mandos[soy].hoja) return;
  const a = Math.abs(alto(espadaDe(soy)));
  if (a > 0.85) hecho('pParada');
  else if (a < 0.4) hecho('pAcostada');
}
function golpe(quien, g) {
  if (!partido) {
    if (modo === 'camara') return ensayarGolpe(quien, g);
    if (quien !== soy || modo !== 'celu') return;
    hecho('pCorte');
    $('pCorte').querySelector('b').textContent = NOMBRES[g.tipo];
    sonido.aire(g.fuerza);
    return;
  }
  if (invitacion) visita.golpe(g);
  else if (!pausado) partido.golpear(quien, g);
  if (!pausado) sonido.aire(g.fuerza);
}
function golpeDeCompu(tipo) {
  if (!enCurso() || pausado || modo !== 'teclas') return;
  Object.assign(teclas, { tipo, t: performance.now() / 1000 });
  golpe(soy, { tipo, fuerza: 0.5, edad: 0 });
}

// ---------------------------------------------------------------- the duel
let reloj = 0;
function mostrar(texto, ms) {
  $('cartel').textContent = texto;
  $('cartel').classList.add('ve');
  clearTimeout(reloj);
  reloj = setTimeout(() => $('cartel').classList.remove('ve'), ms);
}
function nombre(quien) {
  if (juntos()) return quien === 'yo' ? 'Jugador 1' : 'Jugador 2';
  if (quien === soy) return 'Vos';
  return invitacion ? 'Tu amigo' : OPCIONES[rival].nombre;
}
const dibujo = (id) => $(id).querySelector('svg').outerHTML;
/** With an arm, the same orders are told about the arm. */
const DEL_BRAZO = {
  [PARADA]: ['¡Brazo para arriba!', figura('parada')],
  [ACOSTADA]: ['¡Brazo acostado!', figura('acostada')],
  ya: ['¡Ahora, pegale!', figura('pega'), 'pega'],
  costado: ['Pegale de costado', figura('pega')],
  arriba: ['Pegale de arriba', figura('pega')],
};
const ORDENES = {
  [PARADA]: ['¡Pará la espada!', dibujo('pParada')],
  [ACOSTADA]: ['¡Acostá la espada!', dibujo('pAcostada')],
  bien: ['¡Muy bien, así!', '', 'bien'],
  ya: ['¡Ahora, pegale!', dibujo('pCorte'), 'pega'],
  costado: ['Pegale de costado', dibujo('pCorte')],
  arriba: ['Pegale de arriba', dibujo('pCorte')],
  espera: ['Te frenó. ¡Esperá!', '', 'espera'],
};
const dicho = {};
function ordenarle(quien, o) {
  if (o === dicho[quien]) return;
  dicho[quien] = o;
  // Alone, whoever plays here reads it in the middle.
  const e = $(quien === 'yo' ? 'ordenYo' : 'ordenRival');
  e.classList.toggle('ve', !!o);
  if (!o) return;
  const [texto, svg, clase = ''] = (modo === 'camara' && DEL_BRAZO[o]) || ORDENES[o];
  e.className = `orden ve ${clase}`;
  e.innerHTML = `${svg}<span>${texto}</span>`;
}
/** What each one has to do right now. Only the hardest rival gives no hint of what is coming. */
function guiar() {
  const guias = {};
  const juega = enCurso() && !pausado && partido.fase === 'duelo';
  for (const quien of ['yo', 'rival']) {
    const aca = quien === soy || juntos();
    ordenarle(quien, juega && aca ? consejo(quien, guias) : null);
  }
  return guias;
}
function consejo(quien, guias) {
  const el = partido[otro(quien)];
  const g = !conAmigo() && el.golpe;
  if (g) {
    if (rival > 1) return null;
    const pide = tapa(g.tipo);
    const bien = partido[quien].guardia === pide;
    guias[quien] = { pide, bien };
    return bien ? 'bien' : pide;
  }
  if (partido.descubierto(otro(quien))) return 'ya';
  if (conAmigo() && partido.descubierto(quien)) return 'espera';
  if (!conAmigo() && rival > 0) return null;
  return el.guardia === PARADA ? 'arriba' : 'costado';
}

const ERA = {
  espada: {
    [ACOSTADA]: '¡Te tocó! Era con la espada acostada',
    [PARADA]: '¡Te tocó! Era con la espada parada',
  },
  brazo: {
    [ACOSTADA]: '¡Te tocó! Era con el brazo acostado',
    [PARADA]: '¡Te tocó! Era con el brazo para arriba',
  },
};
const PASA = {
  guardia() {
    pintarTantos();
    mostrar('¿Listos?', 1300);
  },
  dale() {
    mostrar('¡Ya!', 600);
  },
  prepara() {
    sonido.alerta();
  },
  golpe() {},
  choque({ quien }) {
    sonido.choque();
    if (quien !== soy) video.jugada(1);
    for (const q of ['yo', 'rival']) mandos[q]?.avisar(1, q === quien ? 70 : 40);
    if (juntos()) return;
    if (quien && quien !== soy) mostrar('¡Te tapaste!', 900);
  },
  toque({ quien, tipo }) {
    const mio = quien === soy;
    pintarTantos(quien);
    sonido.toque();
    video.jugada(mio || juntos() ? 2 : 0.5);
    sonido.punto(mio || juntos());
    for (const q of ['yo', 'rival']) mandos[q]?.avisar(q === quien ? 2 : 3, q === quien ? 90 : 160);
    if (juntos()) return mostrar(`Punto para ${nombre(quien)}`, 1500);
    if (mio) return mostrar('¡Punto tuyo!', 1500);
    $('dolor').classList.remove('ve');
    void $('dolor').offsetWidth;
    $('dolor').classList.add('ve');
    navigator.vibrate?.(120);
    mostrar(ERA[modo === 'camara' ? 'brazo' : 'espada'][tapa(tipo)], 1700);
  },
  fin({ quien }) {
    terminaPartida();
    const mio = quien === soy;
    const p = partido.puntos;
    sonido.final(mio || juntos());
    $('tFin').textContent =
      mio && !juntos() ? '¡Ganaste!' : `Ganó ${nombre(quien).replace('Tu ', 'tu ')}`;
    $('xFin').textContent =
      `${p[quien]} a ${p[otro(quien)]}.` +
      (partido.tapadas
        ? ` Te tapaste ${partido.tapadas} ${partido.tapadas === 1 ? 'vez' : 'veces'}.`
        : '');
    reto.fin(conAmigo() ? null : { marca: { yo: p.yo, rival: p.rival }, nivel: rival });
    video.jugada(3);
    void video.fin(reto);
    $('xOtra').hidden = modo !== 'camara';
    brazosArriba = null;
    $('fin').hidden = false;
    $('otra').focus();
  },
};
function pasa(que, d) {
  if (!invitacion && ['golpe', 'choque', 'toque', 'fin'].includes(que)) {
    sucesos = { n: sucesos.n + 1, ultimo: anotar(que, d), previo: sucesos.ultimo };
  }
  escena.suceso(que, d);
  PASA[que](d ?? {});
  contar();
}
function pintarTantos(cambio) {
  for (const [id, quien] of [
    ['pYo', soy],
    ['pRival', otro(soy)],
  ]) {
    const n = partido.puntos[quien];
    $(id).innerHTML = Array.from({ length: META }, (_, i) => {
      const clase = i < n ? (cambio === quien && i === n - 1 ? 'si nuevo' : 'si') : '';
      return `<i class="${clase}"></i>`;
    }).join('');
    $(id).setAttribute('aria-label', `${n} de ${META}`);
  }
}

function abrirSala(p) {
  empiezaPartida(conAmigo(), !!invitacion);
  partido = p;
  pausado = solo = false;
  visto = performance.now();
  juntosDesde = null;
  $('menu').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('juego').hidden = false;
  $('nYo').textContent = nombre(soy);
  $('nRival').textContent = nombre(otro(soy));
  escena.mirar(juntos() ? ['yo', 'rival'] : [soy]);
  document.body.classList.toggle('juntos', juntos());
  document.body.classList.toggle('conCamara', modo === 'camara');
  $('mini').hidden = modo !== 'camara';
  document.body.classList.toggle('conDedo', modo === 'teclas' && TACTIL);
  $('acostar').hidden = modo !== 'teclas' || !TACTIL;
  video.empieza(modo === 'camara');
  void prenderLuz();
}
function empezar() {
  sonido.arrancar();
  if (invitacion) return visita.ordenar();
  if (rival === CON_AMIGO && !juntos() && !mandos.rival?.par) {
    salir();
    return;
  }
  listos.yo = listos.rival = false;
  const r = OPCIONES[rival];
  // A camera takes longer to see an arm than a phone to feel it move.
  const p = new Duelo({ rival: modo === 'camara' && r.aviso ? { ...r, aviso: r.aviso + 0.2 } : r });
  partidas++;
  sucesos = { n: 0, ultimo: 0, previo: 0 };
  abrirSala(p);
  // Only now: there was no duel to show while it was being made.
  p.avisar = pasa;
  pasa('guardia');
}

function pausar(si, motivo = '', porAusencia = false) {
  if (!enCurso()) return;
  solo = si && porAusencia;
  ausencia = solo ? motivo : '';
  if (!si) {
    visto = performance.now();
    juntosDesde = null;
    if (modo === 'camara' && camara.fase === 'apagada') void camara.prenderAca();
  }
  if (invitacion) {
    if (si !== pausado) visita.ordenar();
    return;
  }
  mostrarPausa(si, motivo);
  contar();
}
function mostrarPausa(si, motivo) {
  pausado = si;
  $('pausa').hidden = !si;
  $('tPausa').textContent = 'En pausa';
  $('xPausa').textContent = motivo;
  if (si) $('seguir').focus();
}
function salir() {
  video.tirar();
  dejarModo();
  partido = null;
  pausado = false;
  for (const q of ['yo', 'rival']) ordenarle(q, null);
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('menu').hidden = false;
  ir(invitacion ? 'invitado' : 'inicio');
  document.body.classList.remove('juntos');
  escena.mirar([soy]);
  contar();
}
/** The big button of any of the controllers: the same as the big button on the screen. */
function ordenar(quien) {
  if (invitacion && partido) visita.ordenar();
  else if (enCurso()) pausar(!pausado, mandos[quien].remoto ? 'Tu amigo frenó un momento.' : '');
  else if (partido) empezar();
  else if (mandos[quien].remoto) {
    listos.rival = true;
    revisarPaso();
  } else document.querySelector(`#${paso} [data-principal]:enabled`)?.click();
}

// ---------------------------------------------------------------- menu, one step per screen
const CAMINOS = {
  compu: ['nivel', 'como', 'celu', 'camara', 'probar'],
  juntos: ['modo', 'como', 'celu', 'amigoAca', 'camara', 'probar'],
  lejos: ['modo', 'amigoLejos', 'como', 'celu', 'camara', 'probar', 'espera'],
  visita: ['invitado', 'como', 'celu', 'camara', 'probar', 'espera'],
};
let camino = invitacion ? 'visita' : 'compu';

/** Steps with nothing left to do are not shown. */
function sobra(p) {
  if (p === 'modo') return ES_CELU;
  if (p === 'como') return !!modo;
  if (p === 'celu') return modo !== 'celu' || !!mandos[soy]?.par;
  if (p === 'camara') return modo !== 'camara' || ensayado;
  if (p === 'probar') return modo === 'camara';
  if (p === 'amigoAca') return modo !== 'celu' || !!mandos.rival?.par;
  if (p === 'amigoLejos') return !!mandos.rival?.par;
  return false;
}
function ir(p) {
  paso = p;
  for (const e of document.querySelectorAll('.paso')) e.hidden = e.id !== p;
  $('movimientos').hidden = modo === 'teclas';
  $('teclado').hidden = modo !== 'teclas' || TACTIL;
  $('dedos').hidden = modo !== 'teclas' || !TACTIL;
  $('menu').scrollTop = 0;
  if (p !== 'espera') listos.yo = false;
}
function avanzar() {
  const pasos = CAMINOS[camino];
  let i = pasos.indexOf(paso) + 1;
  while (i < pasos.length && sobra(pasos[i])) i++;
  if (pasos[i] === 'espera') esperarAmigo();
  else if (i < pasos.length) ir(pasos[i]);
  else empezar();
}
function volver() {
  const pasos = CAMINOS[camino];
  let i = pasos.indexOf(paso) - 1;
  $('aviso').textContent = '';
  if (i >= pasos.indexOf('como')) {
    // Whatever comes after choosing how to play goes back to choosing.
    dejarModo();
    return ir('como');
  }
  while (i >= 0 && sobra(pasos[i])) i--;
  ir(i < 0 ? 'inicio' : pasos[i]);
}
/** Somebody came or went, or is ready: the screen may have to change. */
function revisarPaso() {
  if (sobra(paso)) return avanzar();
  if (paso !== 'probar' && paso !== 'espera') return;
  const sinHacer = CAMINOS[camino]
    .slice(0, -1)
    .find((p) => (p === 'celu' || p.startsWith('amigo')) && !sobra(p));
  if (sinHacer) ir(sinHacer);
  else if (listos.yo && listos.rival) empezar();
}
function elegir(i) {
  rival = i;
  escena.vestir(i);
}
function abrirLugar() {
  crearMando('rival', 'qrAmigo', (c) => {
    linkAmigo = `${location.origin}${location.pathname}#${c}`;
    $('mandar').disabled = false;
  });
}
function conElAmigo(como) {
  camino = como;
  paso = 'modo';
  elegir(CON_AMIGO);
  if (como === 'lejos') abrirLugar();
  avanzar();
}
/** Far apart, nobody starts until both say so. */
function esperarAmigo() {
  ir('espera');
  listos.yo = true;
  if (invitacion) visita.ordenar();
  else revisarPaso();
}

RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = `<span><b>${DICEN[i]}</b>${r.nombre}</span><i>${dibujo('pParada').repeat(i + 1)}</i>`;
  b.addEventListener('click', () => jugarContra(i));
  $('rivales').append(b);
});
function jugarContra(i) {
  camino = 'compu';
  paso = 'nivel';
  elegir(i);
  avanzar();
}
alTocar('bJugar', () => {
  camino = 'compu';
  ir('nivel');
});
const conAlguien = () => (ES_CELU ? conElAmigo('lejos') : ir('modo'));
alTocar('bAmigo', conAlguien);
alTocar('mJuntos', () => conElAmigo('juntos'));
alTocar('mLejos', () => conElAmigo('lejos'));
alTocar('aceptar', avanzar);
alTocar('conCamara', () => void conLaCamara(false));
alTocar('camaraCelu', () => void conLaCamara(true));
alTocar('verOtras', () => mostrarOtras(true));
alTocar('celuEspada', () => {
  modo = 'celu';
  crearMando(soy, 'qr', (c) => ($('codigo').textContent = c));
  if (camino === 'juntos') abrirLugar();
  avanzar();
});
alTocar('sinNada', () => {
  modo = 'teclas';
  avanzar();
});
alTocar('saltar', terminarEnsayo);
for (const b of document.querySelectorAll('[data-volver]')) b.addEventListener('click', volver);
alTocar('mandar', async () => {
  await invitar($('mandar'), linkAmigo, 'a la esgrima', $('notaLink'));
  $('esperando').hidden = false;
});
alTocar('jugar', () => {
  sonido.arrancar();
  if (camino === 'lejos' || camino === 'visita') esperarAmigo();
  else empezar();
});
alTocar('otra', otraVez);
for (const id of ['salir', 'salir2']) {
  alTocar(id, () => (invitacion ? location.assign(location.pathname) : salir()));
}
alTocar('bPausa', () => pausar(true));
alTocar('seguir', () => pausar(false));
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  $('bSonido').textContent = sonido.mudo ? 'Activar sonido' : 'Silenciar';
});
const TECLAS = { ArrowUp: ARRIBA, ArrowLeft: COSTADO, ArrowRight: COSTADO, ArrowDown: PUNTA };
addEventListener('pointerdown', () => sonido.arrancar());
addEventListener('hashchange', () => location.reload());
addEventListener('keydown', (e) => {
  if (e.repeat || !enCurso()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (!pausado && modo === 'teclas' && (TECLAS[e.code] || e.code === 'Space')) {
    e.preventDefault();
    if (e.code === 'Space') teclas.acostada = true;
    else golpeDeCompu(TECLAS[e.code]);
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space') teclas.acostada = false;
});
// Without a camera on a phone: a finger that slides is a cut.
let dedo = null;
$('escena').addEventListener('pointerdown', (e) => {
  dedo = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', (e) => {
  if (dedo?.id !== e.pointerId) return;
  const x = Math.abs(e.clientX - dedo.x);
  const y = e.clientY - dedo.y;
  if (Math.max(x, y) < 50) return;
  dedo = null;
  golpeDeCompu(y > x ? ARRIBA : COSTADO);
});
$('acostar').addEventListener('pointerdown', () => (teclas.acostada = true));
for (const q of ['pointerup', 'pointercancel']) {
  addEventListener(q, (e) => {
    if (dedo?.id === e.pointerId) dedo = null;
    else teclas.acostada = false;
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!pausado) pausar(true);
  } else if (enCurso()) void prenderLuz();
});

$('link').textContent = (paginaCelu.host + paginaCelu.pathname).replace(/^www\./, '');
$('linkCamara').textContent = `${location.host}/camara/celu.html`.replace(/^www\./, '');
if (TACTIL) $('tSinNada').textContent = 'Tocando la pantalla';
if (ES_CELU) {
  // This phone is the camera and the screen: there is nothing else to hold.
  $('camaraCelu').hidden = $('celuEspada').hidden = true;
  $('xComo').textContent = 'Apoyá el celu parado y alejate dos pasos. La cámara ve cómo te movés.';
}
if (invitacion) {
  escena.vestir(CON_AMIGO);
  escena.mirar(['rival']);
  ir('invitado');
  visita.entrar();
} else {
  elegir(0);
  // The home page's "with a friend" lands here.
  ir('inicio');
  if (new URLSearchParams(location.search).has('amigo')) conAlguien();
  else reto.recibir(jugarContra);
}

let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  if (invitacion && partido && espejo.pausado !== pausado) {
    mostrarPausa(espejo.pausado, espejo.pausado ? ausencia : '');
    if (!pausado) solo = false;
  }
  if (modo === 'camara') vigilar(ahora, dt);
  const espadas = { yo: espadaDe('yo'), rival: espadaDe('rival') };
  if (visita) visita.hoja = espadas.rival.hoja;
  if (partido && !pausado) {
    for (const q of ['yo', 'rival']) {
      if (q === 'yo' || conAmigo()) partido.poner(q, alto(espadas[q]));
    }
    partido.avanzar(dt);
  } else if (!partido) practicar();
  escena.dibujar(dt, partido, espadas, guiar());
  video.cuadro(!!partido && !pausado);
}
requestAnimationFrame(cuadro);
