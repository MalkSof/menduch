// The page: one question per screen, getting in front of the camera, and the match. The same code
// plays against the machine, with a friend at home (see espejo.js) and with one on this screen.
import { Amigo } from '../amigos/amigo.js';
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { empaquetar, desempaquetar } from '../camara/cuerpo.js';
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { Video } from '../comun/video.js';
import { invitar } from '../comun/invitar.js';
import { Sonido } from '../ping-pong/sonido.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Cuerpo } from './cuerpo.js';
import { AMARILLO, Escena, ROJO } from './escena.js';
import {
  Espejo,
  ORDEN,
  Oido,
  contarGolpe,
  contarLugar,
  contarMarcha,
  contarTiro,
} from './espejo.js';
import { AMIGO, Partido, RIVALES, Vuelta, otro } from './partido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const DICEN = ['Fácil', 'Normal', 'Difícil'];
const PASO = 1.6; // metres on the court for each shoulder width you move
const PASO_JUNTOS = 2.4; // two people in one picture have half the room
const RETRASO = 0.05; // seconds a camera takes to hand over what it saw
const LEVANTAR = 900; // ms with a hand up to begin
const PERDIDO = 1200; // ms out of sight before the match stops
const AVISOS = 90; // ms between messages: the server lets 50 a second through
const DE_CUERPO = 9; // numbers in a packed body; every other message is shorter
const APRENDE = 4; // strokes that get a "now!"
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const tactil = matchMedia('(pointer: coarse)').matches;

// The signs on the court are painted once, so their letters have to be there first.
await Promise.race([
  document.fonts.load('74px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
let escena2 = null; // only for two people on one screen
const sonido = new Sonido();

const codigo = Amigo.invitacion();
const reto = new Reto('tenis');
const video = new Video('tenis', {
  al: 'al tenis',
  lienzos: () => (contra === 'juntos' ? [$('escena'), $('escena2')] : [$('escena')]),
  camara: () => camara,
  cuerpos: () => enPantalla().map((_, i) => [ultimos[i], i ? '#f2b92f' : '#ff6a5c']),
  marcador: () =>
    [soy, otro(soy)].map((quien, i) => ({
      nombre: nombre(quien),
      valor: partido?.puntos[quien] ?? 0,
      color: i ? '#f2b92f' : '#ff6a5c',
    })),
  cartel: () => ($('cartel').classList.contains('ve') ? $('cartel').textContent : ''),
  sonido,
  otra: otraVez,
  espejito: $('mini'),
  alto: 480, // the court is long
  antesDe: $('conCamara'),
});
let contra = codigo ? 'lejos' : 'maquina'; // 'maquina', 'lejos' or 'juntos'
let rival = 0;
const soy = codigo ? 'rival' : 'yo'; // who I am in the match; with two here, the one on the left
let partido = null; // the match, or a copy of the one that runs at a friend's
let vistas = []; // [{ e: Escena, de: whose eyes, v: the match as they see it, n: which half }]
/** @type {false | string} the title of the pause */
let pausado = false;
let partidas = 0;
let primero = 'yo';
let modo = null; // 'camara' or 'mano'
let etapa = 'menu'; // menu, prepara, espera (for the friend), juego, fin
const xMano = { yo: 0, rival: 0 }; // without a camera, seen by each one
const golpes = { yo: 0, rival: 0 };
const teclas = new Set();
const conAmigo = () => contra !== 'maquina';
const deAca = () => (contra === 'juntos' ? ['yo', 'rival'] : [soy]);

// ---------------------------------------------------------------- one question at a time
const PASOS = ['pQuien', 'pRival', 'pDonde', 'pLink', 'pComo'];
let camino = [];
function ir(paso, seguir = true) {
  if (seguir) camino.push(paso);
  for (const p of PASOS) $(p).hidden = p !== paso;
  $('atras').hidden = camino.length < 2;
  // Ads and the way out stay on the first screen, away from the buttons of the game.
  $('pie').hidden = camino.length > 1;
  if (paso === 'pLink') invitarAmigo();
  if (paso === 'pComo') pintarComo();
  $('aviso').textContent = '';
  $('menu').scrollTop = 0;
}
function pintarComo() {
  let t = '¿Cómo querés jugar?';
  if (contra === 'lejos') t = codigo ? 'Tu amigo te invitó a jugar' : '¡Llegó tu amigo!';
  $('tComo').textContent = t;
  $('conCamara').textContent = codigo ? 'Jugar' : 'Jugar con la cámara';
}
function volver() {
  camino.pop();
  if (camino.at(-1) === 'pLink') camino.pop();
  if (camino.at(-1) !== 'pComo' && !codigo) amigo.cerrar();
  ir(camino.at(-1), false);
}
RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = i ? 'boton claro' : 'boton';
  b.innerHTML = `${DICEN[i]}<small>${r.nombre}</small>`;
  b.addEventListener('click', () => jugarContra(i));
  $('rivales').append(b);
});
function jugarContra(i) {
  rival = i;
  escena.vestir(i);
  ir('pComo');
}
alTocar('bJugar', () => {
  contra = 'maquina';
  ir('pRival');
});
alTocar('bAmigo', () => ir('pDonde'));
alTocar('bAca', () => {
  contra = 'juntos';
  ir('pComo');
});
alTocar('bLejos', () => {
  contra = 'lejos';
  ir('pLink');
});
alTocar('atras', volver);

// ---------------------------------------------------------------- the friend at home
const amigo = new Amigo({
  cambio: cambiaAmigo,
  llega: llegaDeLejos,
  error: decirAmigo,
  link: verLink,
});
const suCuerpo = new Cuerpo();
const espejo =
  codigo && new Espejo((que, d) => (que === 'partida' ? otraPartida(d) : pasa(que, d)));
const oido = new Oido({
  golpe(g) {
    if (!partido || pausado || soy !== 'yo') return;
    // Where they were when they swung, which is what they saw.
    partido.avanzar(0, { rival: g.x });
    partido.golpear({ ...g, mano: oido.lugar.mano || 1 }, 'rival');
  },
  orden(que) {
    if (soy !== 'yo') return;
    if (que === ORDEN.pausa) pausar(true, 'Esperá a tu amigo', '');
    else if (que === ORDEN.seguir) pausar(false);
    else if (etapa === 'fin') empezar();
  },
});
let ultimoGolpe = { n: 0, fuerza: 0, efecto: 0, lado: 0, dif: 0, x: 0 };
let nOrden = 0;
let mandado = 0; // when a body was last sent

function invitarAmigo() {
  oido.borrar();
  amigo.invitar();
  verLink();
  if (amigo.hay) ir('pComo');
}
function verLink() {
  const { link } = amigo;
  $('mandar').disabled = !link;
  $('qrAmigo').hidden = !link;
  if (link) dibujarQR($('qrAmigo'), link);
}
function decirAmigo(texto) {
  if (contra !== 'lejos') return;
  if (camino.at(-1) === 'pLink') $('esperando').textContent = texto;
  else if (etapa === 'espera') decir(texto);
  else if (etapa === 'menu') $('aviso').textContent = texto;
}
function cambiaAmigo(hay) {
  if (contra !== 'lejos') return;
  if (hay) {
    $('aviso').textContent = '';
    $('esperando').textContent = 'Esperando a tu amigo';
    if (etapa === 'menu' && camino.at(-1) === 'pLink') ir('pComo');
  } else {
    oido.borrar();
    if (etapa === 'juego') {
      mostrarPausa(true, 'Se cortó con tu amigo', 'Esperá un poquito. Si vuelve, siguen jugando.');
    }
  }
  if (etapa === 'espera') esperar();
}
function llegaDeLejos(d) {
  if (d.length === DE_CUERPO)
    return suCuerpo.muestra({ ...desempaquetar(d), t: performance.now() });
  oido.llega(d);
  if (espejo) espejo.llega(d);
}
function otraPartida({ partida }) {
  if (partida && etapa !== 'menu' && etapa !== 'prepara') abrir(espejo);
  else if (!partida && (etapa === 'juego' || etapa === 'fin')) esperar();
}
/** I am ready; the match begins when the other one is too. */
function esperar() {
  etapa = 'espera';
  partido = null;
  for (const id of ['menu', 'juego', 'fin', 'pausa', 'espejo', 'enlace', 'prepSin'])
    $(id).hidden = true;
  $('prepara').hidden = false;
  decir(
    amigo.hay ? '¡Ya casi! Falta tu amigo' : 'Esperando a tu amigo',
    amigo.hay ? 'Se está preparando.' : 'Tiene que abrir el link.',
  );
}
setInterval(() => {
  if (contra !== 'lejos' || !amigo.hay) return;
  const yo = cuerpos.yo;
  const mano = modo === 'camara' ? (yo.mano === 'izq' ? -1 : 1) : 0;
  const pronto = etapa === 'espera' || etapa === 'juego' || etapa === 'fin';
  amigo.mandar(contarLugar({ x: xDe('yo') * (soy === 'yo' ? 1 : -1), mano, listo: pronto }));
  if (soy === 'rival') return amigo.mandar(contarGolpe(ultimoGolpe, nOrden));
  amigo.mandar(contarMarcha(partido, pausado !== false));
  if (partido?.tray) amigo.mandar(contarTiro(partido));
  if (etapa === 'espera' && oido.lugar.listo) empezar();
  // They came back after a cut.
  else if (pausado === 'Se cortó con tu amigo' && oido.lugar.listo) pausar(false);
}, AVISOS);
function ordenar(que) {
  nOrden = (Math.floor(nOrden / 4) + 1) * 4 + que;
}

// ---------------------------------------------------------------- bodies
const crearCuerpo = (quien) =>
  new Cuerpo((g) => {
    if (etapa !== 'juego' || pausado) return;
    golpear(quien, { ...g, edad: (performance.now() - g.t) / 1000 + RETRASO });
  });
// Mine is always 'yo' here, also when I am the visitor; the second one is for two on one screen.
const cuerpos = { yo: crearCuerpo('yo'), rival: crearCuerpo('rival') };
const enPantalla = () => (contra === 'juntos' ? ['yo', 'rival'] : ['yo']);
let camara = null;
let vuelve = 0; // since when everybody is back in sight
const ultimos = [null, null]; // the last body of each, to draw them

function preparar(conCelu) {
  sonido.arrancar();
  for (const c of Object.values(cuerpos)) c.borrar();
  listos.yo = listos.rival = false;
  modo = 'camara';
  etapa = 'prepara';
  $('aviso').textContent = '';
  $('menu').hidden = true;
  $('prepara').hidden = $('prepSin').hidden = false;
  $('espejo').hidden = $('enlace').hidden = true;
  const n = enPantalla().length;
  $('espejo').classList.toggle('dos', n === 2);
  $('espejo').lastElementChild.hidden = n !== 2;
  camara ??= new Camara({ cuerpo: llegaCuerpo, estado: cambiaCamara });
  camara.personas = n;
  void (conCelu ? camara.conCelu() : camara.prenderAca());
}
function cambiaCamara({ fase, error, texto }) {
  if (error) {
    // Back to "how do you want to play": there is always a way without the camera.
    alMenu();
    $('aviso').textContent = texto;
    return;
  }
  if (etapa !== 'prepara') return;
  $('enlace').hidden = fase !== 'esperando' || !camara.link;
  if (fase === 'pidiendo') decir('Prendiendo la cámara');
  else if (fase === 'cargando') decir('Ya casi', 'La primera vez tarda un ratito.');
  else if (fase === 'esperando' && camara.link) {
    dibujarQR($('qr'), camara.link);
    decir('Apuntá la cámara del celu acá', 'Después dejalo parado, mirándote.');
  } else if (fase === 'esperando') decir('Ya casi');
}
function llegaCuerpo(c) {
  const quien = c.quien === 1 ? 'rival' : 'yo';
  const cuerpo = cuerpos[quien];
  ultimos[c.quien === 1 ? 1 : 0] = c;
  cuerpo.muestra(c);
  if (etapa === 'prepara') acomodarse(c);
  else if (etapa === 'fin' && cuerpo.arribaHace(c.t) > LEVANTAR) otraVez();
  else if (etapa === 'juego') retratar($('mini'), false);
  if (contra === 'lejos' && c.t - mandado > AVISOS) {
    mandado = c.t;
    amigo.mandar(empaquetar(c));
  }
}
const seVe = (c) => performance.now() - c.visto < 400;
/** Out of sight, the match waits; back in sight, it goes on by itself. */
function vigilar(ahora) {
  if (etapa !== 'juego' || modo !== 'camara') return;
  const hace = Math.max(...enPantalla().map((q) => ahora - cuerpos[q].visto));
  if (hace > 400) vuelve = 0;
  else vuelve ||= ahora;
  if (!pausado && hace > PERDIDO) {
    pausar(
      true,
      contra === 'juntos' ? 'No los veo a los dos' : 'No te veo',
      camara.fase === 'lista'
        ? `${contra === 'juntos' ? 'Pónganse' : 'Ponete'} frente a la cámara y sigue solo.`
        : 'Fijate que el celu tenga la pantalla prendida.',
    );
  } else if (/^No (te|los)/.test(pausado || '') && vuelve && ahora - vuelve > 700) pausar(false);
}
function decir(titulo, detalle = '') {
  // Only when it changes: screen readers say it aloud each time.
  if ($('paso').textContent !== titulo) $('paso').textContent = titulo;
  if ($('detalle').textContent !== detalle) $('detalle').textContent = detalle;
}
/** What the camera sees, like in a mirror. A phone sends no picture: only the figure. */
function retratar(lienzo, conImagen) {
  const x = lienzo.getContext('2d');
  const { width: w, height: h } = lienzo;
  x.clearRect(0, 0, w, h);
  if (conImagen && camara.video.srcObject) {
    x.save();
    x.scale(-1, 1);
    x.drawImage(camara.video, -w, 0, w, h);
    x.restore();
  }
  enPantalla().forEach((_, i) => dibujarCuerpo(lienzo, ultimos[i], i ? '#f2b92f' : '#ff6a5c'));
}
/** One thing to do at a time: be seen, step back, raise the hand you play with. */
const listos = { yo: false, rival: false };
function acomodarse(c) {
  $('espejo').hidden = false;
  $('enlace').hidden = true;
  const v = $('vista');
  const ancho = Math.round(v.height * (c.ancho || 4 / 3));
  if (v.width !== ancho) v.width = ancho;
  retratar(v, true);
  const todos = enPantalla();
  const dos = todos.length === 2;
  const barras = $('espejo').querySelectorAll('.carga i');
  const lejos = todos.every((q) => cuerpos[q].escala < 0.36);
  if (!todos.every((q) => seVe(cuerpos[q]))) {
    listos.yo = listos.rival = false;
    if (dos) decir('Pónganse los dos frente a la cámara', 'Uno al lado del otro, bien separados.');
    else decir('Ponete frente a la cámara', 'Se tienen que ver tu cabeza y tus brazos.');
  } else if (!lejos) decir(dos ? 'Aléjense dos pasos' : 'Alejate dos pasos');
  else {
    decir(
      dos ? 'Levanten la mano con la que juegan' : 'Levantá la mano con la que jugás',
      dos ? 'Los dos, hasta que se llene la barra.' : 'Hasta que se llene la barra.',
    );
  }
  todos.forEach((q, i) => {
    const u = cuerpos[q];
    const va = lejos && seVe(u) ? lim(u.arribaHace(c.t) / LEVANTAR, 0, 1) : 0;
    if (va === 1 && !listos[q]) {
      listos[q] = true;
      u.mano = u.levantada;
      u.centrar();
      sonido.toc(880, 0.2, 0.15);
    }
    barras[i].style.transform = `scaleX(${listos[q] ? 1 : va})`;
  });
  if (todos.every((q) => listos[q])) listo();
}
/** Everything is ready on this side. */
function listo() {
  if (contra === 'lejos') esperar();
  else empezar();
}

// ---------------------------------------------------------------- the match
const relojes = new Map();
function mostrar(e, texto, ms) {
  e.textContent = texto;
  e.classList.add('ve');
  clearTimeout(relojes.get(e));
  relojes.set(
    e,
    setTimeout(() => e.classList.remove('ve'), ms),
  );
}
/** `lado`: for only one of the two that share the screen. */
function cartel(texto, ms, lado = '') {
  $('cartel').className = lado;
  mostrar($('cartel'), texto, ms);
}
const deVista = (n, clase) => $('juego').querySelectorAll(`.vista .${clase}`)[n];
const PERDISTE = {
  afuera: 'Se te fue afuera',
  red: 'Quedó en la red',
  temprano: 'Muy rápido: esperá la pelota',
  tarde: 'Un poco tarde: pegale antes',
  lejos: 'Estabas lejos: andá al círculo',
  pasó: 'Movés el brazo y le pegás',
};
const GANASTE = ['¡Punto para vos!', '¡Muy bien!', '¡Qué golpe!', '¡Genial!'];
function nombre(quien) {
  if (contra === 'juntos') return quien === 'yo' ? 'Rojo' : 'Amarillo';
  if (quien === soy) return 'Vos';
  return contra === 'lejos' ? 'Tu amigo' : RIVALES[rival].nombre;
}

const enFrase = (quien) => nombre(quien).replace('Tu', 'tu');

/** `quien`: whose swing, of those in front of this screen. */
function golpear(quien, g) {
  if (!partido || pausado || etapa !== 'juego') return;
  const mano = cuerpos[quien].mano === 'izq' && modo === 'camara' ? -1 : 1;
  let le = true;
  if (espejo) {
    // The one who runs the match decides; the timing is the one of this screen.
    ultimoGolpe = {
      ...g,
      n: ultimoGolpe.n + 1,
      dif: espejo.medir(g.edad ?? 0),
      x: -xDe('yo'),
    };
    amigo.mandar(contarGolpe(ultimoGolpe, nOrden));
  } else le = partido.golpear({ ...g, mano }, quien);
  // A swing at nothing is heard too, so you know that it was seen.
  if (!le && g.fuerza > 0.25) sonido.toc(140, 0.08, 0.12, 'triangle');
}
const PASA = {
  saque({ quien }) {
    pintarTantos();
    const mio = deAca().includes(quien);
    if (!mio) return cartel(`Saca ${enFrase(quien)}`, 1600);
    let como = 'Mové el brazo para sacar';
    if (modo !== 'camara') como = tactil ? 'Tocá la pantalla para sacar' : 'Hacé clic para sacar';
    if (contra !== 'juntos') return cartel(como, 60000);
    if (modo === 'mano' && !tactil)
      como = `Tocá ${quien === 'yo' ? 'la W' : 'la flecha ↑'} para sacar`;
    if (modo === 'mano' && tactil) como = 'Tocá tu lado para sacar';
    cartel(como, 60000, quien === 'yo' ? 'solo' : 'solo der');
  },
  pega({ quien, fuerza, calidad, dif, saque }) {
    $('cartel').classList.remove('ve');
    sonido.toc(300 + fuerza * 160, 0.4 + fuerza * 0.4, 0.09, 'triangle');
    sonido.toc(150, 0.35, 0.07);
    for (const { e, de } of vistas) e.golpeo(quien === de ? 'yo' : 'rival');
    const n = vistas.findIndex((v) => v.de === quien);
    if (n < 0 || saque) return;
    // Once they know how, it is out of the way.
    if (++golpes[quien] === APRENDE) deVista(n, 'ayuda').hidden = true;
    if (calidad === undefined) return;
    let t = '¡Perfecto!';
    if (calidad <= 0.6) t = dif < 0 ? 'Un poquito antes' : 'Un poquito tarde';
    mostrar(deVista(n, 'golpe'), t, 900);
  },
  pique({ tipo, p }) {
    if (tipo === 'red') return sonido.red();
    for (const { e, de } of vistas) e.pico(de === 'yo' ? p : { x: -p.x, z: -p.z });
    sonido.toc(210, 0.22, 0.07);
  },
  punto({ quien, motivo }) {
    pintarTantos();
    const juntos = contra === 'juntos';
    const mio = quien === soy;
    video.jugada(mio || juntos ? 2 : 1);
    sonido.punto(mio || juntos);
    let t = mio ? GANASTE[Math.floor(Math.random() * GANASTE.length)] : PERDISTE[motivo];
    if (juntos) t = `¡Punto para ${nombre(quien)}!`;
    else if (mio && motivo === 'afuera') t = '¡Se le fue! Punto para vos';
    else if (mio && motivo === 'red') t = '¡A la red! Punto para vos';
    cartel(t ?? 'Punto', 1900);
  },
  fin({ gano }) {
    terminaPartida();
    etapa = 'fin';
    const mio = gano === soy;
    const juntos = contra === 'juntos';
    sonido.final(mio || juntos);
    const { puntos: p } = partido;
    $('tFin').textContent = mio && !juntos ? '¡Ganaste!' : `¡Ganó ${enFrase(gano)}!`;
    $('xFin').textContent = `${p[gano]} a ${p[otro(gano)]}`;
    $('mFin').hidden = modo !== 'camara';
    reto.fin(conAmigo() ? null : { marca: { yo: p.yo, rival: p.rival }, nivel: rival });
    void video.fin(reto);
    $('fin').hidden = false;
    $('otra').focus();
  },
};
const pasa = (que, d) => PASA[que](d);
function pintarTantos() {
  for (const [id, quien] of [
    ['lYo', soy],
    ['lRival', otro(soy)],
  ]) {
    $(id).querySelector('span').textContent = nombre(quien);
    $(id).querySelector('b').textContent = partido.puntos[quien];
    $(id).classList.toggle('saca', partido.saca === quien);
  }
}
function comoSeMueve(quien) {
  if (tactil) return 'Deslizá el dedo para moverte. Tocá para pegar.';
  if (contra !== 'juntos') return 'Mové el mouse para moverte. Hacé clic para pegar.';
  return quien === 'yo' ? 'Moverte: A y D. Pegar: W' : 'Moverte: ← y →. Pegar: ↑';
}
function abrir(p) {
  empiezaPartida(conAmigo(), !!codigo);
  partido = p;
  etapa = 'juego';
  pausado = false;
  vuelve = 0;
  const juntos = contra === 'juntos';
  for (const id of ['menu', 'prepara', 'fin', 'pausa']) $(id).hidden = true;
  $('juego').hidden = false;
  $('mini').hidden = modo !== 'camara';
  document.body.classList.toggle('juntos', juntos);
  $('escena2').hidden = !juntos;
  $('juego').querySelectorAll('.vista')[1].hidden = !juntos;
  escena.vestir(conAmigo() ? AMARILLO : rival);
  vistas = [{ e: escena, de: soy, v: soy === 'yo' ? p : new Vuelta(p) }];
  if (juntos) {
    if (!escena2) {
      escena2 = new Escena($('escena2'), AMARILLO);
      escena2.vestir(ROJO);
    }
    vistas.push({ e: escena2, de: 'rival', v: new Vuelta(p) });
  }
  for (const { e } of vistas) e.medir();
  golpes.yo = golpes.rival = 0;
  vistas.forEach(({ de }, n) => {
    const e = deVista(n, 'ayuda');
    e.textContent = modo === 'camara' ? '' : comoSeMueve(de);
    e.hidden = modo === 'camara';
  });
  pintarTantos();
  video.empieza(modo === 'camara');
}
function empezar() {
  sonido.arrancar();
  const p = new Partido({
    rival: conAmigo() ? AMIGO : RIVALES[rival],
    primero,
    lejos: contra === 'lejos',
  });
  p.partida = ++partidas;
  primero = otro(primero);
  abrir(p);
  p.avisar = pasa;
  pasa('saque', { quien: p.saca });
}
function otraVez() {
  if (video.viendo) return;
  if (espejo) ordenar(ORDEN.otra);
  else empezar();
}
function pausar(si, titulo = 'En pausa', motivo = '') {
  if (etapa !== 'juego') return;
  if (espejo) ordenar(si ? ORDEN.pausa : ORDEN.seguir);
  mostrarPausa(si, titulo, motivo);
}
function mostrarPausa(si, titulo, motivo) {
  pausado = si ? titulo : false;
  $('pausa').hidden = !si;
  if (!si) return;
  $('tPausa').textContent = titulo;
  $('xPausa').textContent = motivo;
  $('seguir').focus();
}
/** `inicio`: all the way back; otherwise, to the last question. */
function alMenu(inicio = false) {
  video.tirar();
  etapa = 'menu';
  if (camara && camara.fase !== 'apagada') camara.apagar();
  modo = partido = null;
  pausado = false;
  vistas = [];
  document.body.classList.remove('juntos');
  for (const id of ['prepara', 'juego', 'fin', 'pausa', 'escena2']) $(id).hidden = true;
  $('menu').hidden = false;
  escena.medir();
  if (inicio) {
    amigo.cerrar();
    camino = [];
    ir('pQuien');
  } else ir(camino.at(-1), false);
}
function salir() {
  // An invitation is for one friend: leaving goes to the game itself.
  if (codigo) location.assign(location.pathname);
  else alMenu(true);
}

// ---------------------------------------------------------------- without a camera
function golpeDeMano(quien) {
  if (etapa !== 'juego' || modo !== 'mano') return;
  const v = vistas.find((w) => w.de === (contra === 'juntos' ? quien : soy)).v;
  const lado = v.lugar && v.lugar.x < v.x.yo ? 1 : -1;
  golpear(quien, { fuerza: 0.35 + Math.random() * 0.3, efecto: 0, lado });
}
/** The middle half of each view is the whole court: nobody has to reach the edges. */
function apuntar(ev, quien) {
  const r = ev.currentTarget.getBoundingClientRect();
  xMano[quien] = lim(((ev.clientX - r.left) / r.width - 0.5) * 14, -4.5, 4.5);
}
for (const [id, quien] of [
  ['escena', 'yo'],
  ['escena2', 'rival'],
]) {
  $(id).addEventListener('pointermove', (ev) => {
    // Two people share the keyboard, not the mouse.
    if (contra !== 'juntos' || ev.pointerType === 'touch') apuntar(ev, quien);
  });
  $(id).addEventListener('pointerdown', (ev) => {
    if (contra === 'juntos' && ev.pointerType !== 'touch') return;
    // A finger that slides over the line keeps moving its own player.
    ev.currentTarget.setPointerCapture?.(ev.pointerId);
    apuntar(ev, quien);
    golpeDeMano(quien);
  });
}
const PEGAN = { Space: 'yo', KeyW: 'yo', ArrowUp: 'rival', Enter: 'rival' };
addEventListener('keydown', (e) => {
  if (etapa !== 'juego') return;
  teclas.add(e.code);
  if (e.repeat) return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (PEGAN[e.code] && !pausado) {
    e.preventDefault();
    golpeDeMano(contra === 'juntos' ? PEGAN[e.code] : 'yo');
  }
});
addEventListener('keyup', (e) => teclas.delete(e.code));
addEventListener('blur', () => teclas.clear());
function moverConTeclas(dt) {
  const va = (a, b) => (Number(teclas.has(b)) - Number(teclas.has(a))) * dt * 7;
  const juntos = contra === 'juntos';
  xMano.yo += va('KeyA', 'KeyD') + (juntos ? 0 : va('ArrowLeft', 'ArrowRight'));
  if (juntos) xMano.rival += va('ArrowLeft', 'ArrowRight');
  for (const q of ['yo', 'rival']) xMano[q] = lim(xMano[q], -4.5, 4.5);
}

// ---------------------------------------------------------------- buttons
alTocar('conCamara', () => preparar(false));
alTocar('conCelu', () => preparar(true));
function sinCamara() {
  sonido.arrancar();
  if (camara && camara.fase !== 'apagada') camara.apagar();
  modo = 'mano';
  xMano.yo = xMano.rival = 0;
  listo();
}
alTocar('sinCamara', sinCamara);
alTocar('prepSin', sinCamara);
alTocar('mandar', () => void invitar($('mandar'), amigo.link, 'al tenis', $('notaLink')));
alTocar('otra', otraVez);
alTocar('cancelar', () => alMenu(etapa === 'espera' && !codigo));
for (const id of ['salir', 'salir2']) alTocar(id, salir);
alTocar('bPausa', () => pausar(true));
alTocar('seguir', () => {
  if (pausado !== 'Se cortó con tu amigo') pausar(false);
});
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  $('bSonido').textContent = sonido.mudo ? 'Con sonido' : 'Silenciar';
});
addEventListener('pointerdown', () => sonido.arrancar());
addEventListener('hashchange', () => location.reload());
addEventListener('pagehide', () => camara?.apagar());
document.addEventListener('visibilitychange', () => document.hidden && !pausado && pausar(true));

// ---------------------------------------------------------------- every frame
/** Where one of those here stands, in metres from the middle, to their own right. */
function xDe(quien) {
  if (modo !== 'camara') return xMano[quien];
  return cuerpos[quien].lateral * (contra === 'juntos' ? PASO_JUNTOS : PASO);
}
let xLejos = 0; // the friend's place, smoothed: their news come some ten times a second
function lugares(dt) {
  if (contra === 'maquina') return { yo: xDe('yo') };
  if (contra === 'juntos') return { yo: xDe('yo'), rival: -xDe('rival') };
  xLejos += (oido.lugar.x - xLejos) * Math.min(1, dt * 14);
  return soy === 'yo' ? { yo: xDe('yo'), rival: xLejos } : { yo: xLejos, rival: -xDe('yo') };
}
/** Which way to go while the ball is coming, and when to swing the first times. */
function guiar({ v, de, n }, ayuda) {
  const f = deVista(n, 'flecha');
  let t = '';
  let clase = '';
  if (ayuda && v.toca === 'yo' && !v.pega) {
    const va = v.lugar.x - v.x.yo;
    const falta = v.ideal - v.t;
    if (Math.abs(va) > (conAmigo() ? AMIGO : RIVALES[rival]).alcance) {
      t = va > 0 ? 'Para allá →' : '← Para allá';
      clase = va > 0 ? ' der' : ' izq';
    } else if (golpes[de] < APRENDE && falta < 0.2 && falta > -0.2) t = '¡Ahora!';
  }
  if (t && f.textContent !== t) f.textContent = t;
  f.className = `flecha${clase}${t ? ' ve' : ''}`;
}
const manosDe = (c) => ({ manos: c.manos, mano: c.mano });
let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  if (espejo && etapa === 'juego' && amigo.hay && espejo.pausado !== (pausado !== false)) {
    // Give my own order the time to get there before believing the other side.
    if (ahora - cambioPausa > 600) {
      cambioPausa = ahora;
      mostrarPausa(espejo.pausado, 'En pausa', '');
    }
  } else cambioPausa = ahora;
  moverConTeclas(dt);
  if (partido && !pausado) partido.avanzar(dt, lugares(dt));
  vigilar(performance.now());
  if (!vistas.length) return escena.dibujar(dt, null, null, false);
  if (pausado) return video.cuadro(false);
  const ayuda = conAmigo() || rival < 2;
  suCuerpo.mano = oido.lugar.mano < 0 ? 'izq' : 'der';
  vistas.forEach(({ e, de, v }, n) => {
    guiar({ v, de, n }, ayuda && etapa === 'juego');
    const mio = contra === 'juntos' ? de : 'yo';
    const yo = modo === 'camara' ? manosDe(cuerpos[mio]) : null;
    let el = null;
    if (contra === 'juntos' && modo === 'camara') el = manosDe(cuerpos[otro(mio)]);
    if (contra === 'lejos' && oido.lugar.mano) el = manosDe(suCuerpo);
    e.dibujar(dt, v, yo, ayuda, el);
  });
  video.cuadro(etapa === 'juego');
}
let cambioPausa = 0;

// ---------------------------------------------------------------- begin
if (codigo) {
  $('aviso').textContent = '';
  ir('pComo');
  amigo.entrar(codigo);
} else {
  ir('pQuien');
  // The home page's "play with a friend" lands with that already chosen.
  if (new URLSearchParams(location.search).has('amigo')) ir('pDonde');
  reto.recibir(jugarContra);
}
requestAnimationFrame(cuadro);
