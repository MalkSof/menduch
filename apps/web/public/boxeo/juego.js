// The page: picks the rival and the camera, checks that the camera sees the player, and runs the
// match with what it sees, against the machine or a friend on another device. One step per screen.
// From the check on, everything can be done from two steps away.
import { Amigo, panelAmigo } from '../amigos/amigo.js';
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { Video } from '../comun/video.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { dibujar } from './dibujos.js';
import { Duelo } from './duelo.js';
import { Escena } from './escena.js';
import { Gestos } from './gestos.js';
import { ASALTOS, Pelea, RIVALES } from './pelea.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const poner = (id, t) => {
  if ($(id).textContent !== String(t)) $(id).textContent = t;
};
const PANTALLAS = ['inicio', 'invitado', 'contra', 'amigo', 'camaras', 'prueba'];
const AMIGO = 3; // how the scene dresses a friend
const PERDIDO = 2500; // ms without seeing the player before stopping
const TACTIL = matchMedia('(pointer: coarse)').matches;
if (TACTIL) {
  if (innerWidth < 860) $('aca').dataset.dibujo = 'celu';
  $('sin').dataset.dibujo = 'dedo';
}
dibujar();

// The club's name is painted on the wall, so its letters have to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
let rival = 0;
let modo = null; // 'aca', 'celu' or 'teclas'
let donde = 'inicio'; // one of PANTALLAS, or 'pelea'
let conAmigo = false;
let pelea = null;
let pausado = false;
let solo = false; // paused because nobody was there: goes on by itself
let final = null;
let teclaTapa = false;
const invitacion = Amigo.invitacion();
const reto = new Reto('boxeo');
const lado = (nombre, quien, color) => {
  const barra = pelea?.queda(quien) ?? 1;
  return { nombre, valor: Math.ceil(barra * 100), color, barra };
};
const video = new Video('boxeo', {
  al: 'al boxeo',
  lienzos: () => [$('escena')],
  camara: () => camara,
  cuerpos: () => (nadie() ? [] : [[ultimo, tapado() ? '#4cc46a' : '#ffd23f']]),
  marcador: () => [
    lado('Vos', 'yo', '#4cc46a'),
    lado(conAmigo ? 'Tu amigo' : RIVALES[rival].nombre, 'rival', '#ff6a5e'),
  ],
  cartel: () => ($('cartel').classList.contains('ve') ? $('cartel').textContent : ''),
  sonido,
  otra: otraVez,
  espejito: $('mini'),
  antesDe: document.querySelector('#camaras .opciones'),
});

function ir(a) {
  donde = a;
  for (const p of PANTALLAS) $(p).hidden = p !== a;
  $('juego').hidden = a !== 'pelea';
  $('fin').hidden = $('pausa').hidden = true;
}

// ---------------------------------------------------------------- the camera
let ultimo = null; // the last body
let visto = 0;
const gestos = new Gestos((g) => golpe(g));
const camara = new Camara({ cuerpo: mirar, estado: estadoCamara });
$('espejo').prepend(camara.video);

function mirar(c) {
  ultimo = c;
  gestos.ver(c);
  if (gestos.visible) visto = performance.now();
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
    if (!lista && donde === 'pelea') {
      visto = 0; // so that it goes on only when the phone is back
      pausar(true, 'No llega nada del celu. Fijate que tenga la pantalla prendida.', true);
    }
  }
  if (texto) {
    if (donde === 'prueba' || donde === 'pelea' || donde === 'amigo') aCamaras();
    poner('aviso', texto);
  }
}
const nadie = () => performance.now() - visto > 600;
const tapado = () => (modo === 'teclas' ? teclaTapa : gestos.visible && gestos.tapado);

/** Where the hands are for the view: from the nose, in arms. */
function manos() {
  if (modo === 'teclas' || !ultimo?.p || nadie()) return null;
  const { p } = ultimo;
  const de = (m) => ({
    x: (m.x - p.nariz.x) / gestos.brazo,
    y: (m.y - p.nariz.y) / gestos.brazo,
  });
  return { I: de(p.manoI), D: de(p.manoD) };
}

// ---------------------------------------------------------------- the check before the match
const hecho = { pI: false, pD: false, pG: false };
let firme = 0; // seconds covered in a row

async function probar(como) {
  modo = como;
  ir('prueba');
  poner('aviso', '');
  sonido.arrancar();
  for (const k of Object.keys(hecho)) hecho[k] = false;
  firme = visto = 0;
  ultimo = null;
  gestos.reiniciar();
  poner('tEnsayo', 'Prendiendo la cámara');
  $('saltar').hidden = true;
  $('paraCelu').hidden = como !== 'celu';
  $('ensayo').hidden = como === 'celu';
  if (como === 'celu') await camara.conCelu();
  else await camara.prenderAca();
}
function ensayar(dt) {
  if (camara.fase !== 'lista') return;
  const lienzo = $('cuerpo');
  pintarCuerpo(lienzo, 640, 480);
  $('saltar').hidden = false;
  if (nadie()) {
    poner('tEnsayo', 'No te veo. Ponete adelante de la cámara');
    firme = 0;
    return;
  }
  const { p } = ultimo;
  const ancho = p ? Math.hypot(p.hombroI.x - p.hombroD.x, p.hombroI.y - p.hombroD.y) : 0;
  firme = tapado() ? firme + dt : 0;
  if (hecho.pI && hecho.pD && firme > 0.8) hecho.pG = true;
  const va = Object.keys(hecho).find((k) => !hecho[k]);
  for (const k of Object.keys(hecho)) {
    $(k).className = hecho[k] ? 'ya' : k === va ? 'va' : '';
  }
  if (ancho > 0.5) poner('tEnsayo', 'Estás muy cerca. Alejate un paso');
  else poner('tEnsayo', va ? '¡Te veo! Ahora hacé esto' : '¡Listo!');
  if (!va) listo();
}
function pintarCuerpo(lienzo, w, h) {
  if (lienzo.width !== w) {
    lienzo.width = w;
    lienzo.height = h;
  }
  lienzo.getContext('2d').clearRect(0, 0, w, h);
  if (!nadie()) dibujarCuerpo(lienzo, ultimo, tapado() ? '#4cc46a' : '#ffd23f');
}

// ---------------------------------------------------------------- the match
const relojes = {};
function mostrar(id, texto, ms) {
  poner(id, texto);
  $(id).classList.add('ve');
  clearTimeout(relojes[id]);
  relojes[id] = setTimeout(() => $(id).classList.remove('ve'), ms);
}
function golpe(g) {
  if (donde === 'prueba') {
    const k = `p${g.mano}`;
    if (!hecho[k]) sonido.metido(0.3);
    hecho[k] = true;
    return;
  }
  if (!pelea || pausado || pelea.fase !== 'pelea') return;
  escena.tirar(g.mano, g.fuerza);
  sonido.aire();
  pelea.golpear(g);
}
const ENTRA = ['¡Pum!', '¡Bien ahí!', '¡Qué piña!', '¡Justo!'];
const PASA = {
  campana() {
    sonido.campana(1);
    mostrar('cartel', '¡Pegale!', 900);
  },
  prepara() {
    sonido.prepara();
    mostrar('orden', '¡Tapate!', RIVALES[rival].aviso * 1000);
  },
  metido(d) {
    escena.impacto('metido', d);
    video.jugada(d.fuerza);
    sonido.metido(d.fuerza);
    if (d.fuerza > 0.55) mostrar('cartel', ENTRA[Math.floor(Math.random() * ENTRA.length)], 500);
  },
  bloqueado(d) {
    escena.impacto('bloqueado', d);
    sonido.bloqueado();
    mostrar('cartel', 'Se tapó', 450);
  },
  tapado(d) {
    escena.impacto('tapado', d);
    video.jugada(0.5);
    sonido.bloqueado();
    ahora(conAmigo ? '¡Te tapaste!' : '¡Te tapaste! Pegale');
  },
  esquivado() {
    sonido.aire();
    ahora(conAmigo ? '¡Te corriste!' : '¡Te corriste! Pegale');
  },
  esquivo: () => mostrar('cartel', 'Se corrió', 450),
  recibido(d) {
    escena.impacto('recibido', d);
    sonido.recibido();
    $('dolor').classList.remove('ve');
    void $('dolor').offsetWidth; // so that the flash starts again
    $('dolor').classList.add('ve');
    $('orden').classList.remove('ve');
    navigator.vibrate?.(90);
  },
  descanso({ asalto }) {
    sonido.campana(2);
    sonido.publico();
    $('orden').classList.remove('ve');
    mostrar('cartel', `Fin del round ${asalto}. Descansá`, 6500);
  },
  partida: () => empezarCon(duelo),
  corte: () => esperar(),
  fin({ gano, como, empate = false }) {
    terminaPartida();
    video.jugada(3);
    sonido.campana(3);
    sonido.publico(0.35, 3);
    $('orden').classList.remove('ve');
    final =
      como === 'ko' && !empate ? `ko-${gano ? 'rival' : 'yo'}` : gano || empate ? 'gane' : 'perdi';
    mostrar('cartel', como === 'ko' ? '¡Nocaut!' : 'Final', 1900);
    const esta = pelea;
    setTimeout(
      () => pelea === esta && pelea.fase === 'fin' && mostrarFin(gano, como, empate),
      2100,
    );
  },
};
function ahora(t) {
  $('orden').classList.remove('ve');
  mostrar('cartel', t, 1000);
}
function mostrarFin(gano, como, empate) {
  const { tirados, metidos, tapados } = pelea.cuenta;
  const nombre = conAmigo ? 'Tu amigo' : RIVALES[rival].nombre;
  let t = gano ? `${nombre} no se levantó.` : `${nombre} te noqueó.`;
  if (como === 'puntos')
    t = `${gano ? 'Te' : `A ${nombre.replace(/^(El|Tu)/, (a) => a.toLowerCase())} le`} quedó más vida.`;
  poner('tFin', empate ? '¡Empate!' : gano ? '¡Ganaste!' : 'Perdiste');
  poner('xFin', empate ? 'Los dos pelearon igual de bien.' : t);
  poner('fTirados', tirados);
  poner('fMetidos', metidos);
  poner('fTapados', tapados);
  $('xOtra').hidden = modo === 'teclas';
  $('otra').disabled = false;
  poner('otra', 'Jugar otra vez');
  // Rounded so that whoever wins has something left.
  const vida = gano ? Math.ceil(pelea.queda('yo') * 100) : 0;
  reto.fin(conAmigo ? null : { marca: { vida }, nivel: rival });
  void video.fin(reto);
  firme = 0;
  $('fin').hidden = false;
  $('otra').focus();
}

/** The camera is ready, or there is none. */
function listo() {
  sonido.arrancar();
  if (conAmigo) return esperar();
  empezarCon(new Pelea({ rival: RIVALES[rival], avisar: (que, d) => PASA[que]?.(d) }));
}
function empezarCon(p) {
  empiezaPartida(conAmigo, !!invitacion);
  ir('pelea');
  pausado = solo = suya = false;
  final = null;
  firme = 0;
  asaltoVisto = 1;
  visto = performance.now();
  const teclas = modo === 'teclas';
  $('mini').hidden = teclas;
  $('teclas').hidden = !teclas;
  $('cubrir').hidden = !teclas || !TACTIL;
  poner(
    'teclas',
    TACTIL ? 'Tocá un lado o el otro para pegar' : 'Flechas: piñas. Barra de espacio: taparte',
  );
  poner('nRival', conAmigo ? 'Tu amigo' : RIVALES[rival].nombre);
  $('orden').classList.remove('ve');
  pelea = p;
  mostrar('cartel', 'Round 1', 2200);
  video.empieza(modo !== 'teclas');
  void prenderLuz();
}
function otraVez() {
  if ($('otra').disabled || video.viendo) return;
  if (!conAmigo) return listo();
  duelo.pedir();
  $('otra').disabled = true;
  $('xOtra').hidden = true;
  poner('otra', 'Esperando a tu amigo');
}

// ---------------------------------------------------------------- a friend
const amigo = new Amigo({
  cambio(hay) {
    if (hay && donde === 'amigo' && !modo) aCamaras();
    pintarEspera();
  },
  llega(d) {
    oido = performance.now();
    duelo?.llega(d);
  },
});
let duelo = null;
let oido = 0; // when the last news of the friend came
let suya = false; // the pause on the screen is the friend's
$('panel').append(panelAmigo(amigo, 'al boxeo'));

function abrirAmigo() {
  conAmigo = true;
  escena.vestir(AMIGO);
  duelo ??= new Duelo({ anfitrion: !invitacion, avisar: (que, d) => PASA[que]?.(d) });
  if (invitacion) amigo.entrar(invitacion);
  else {
    amigo.invitar();
    // Phones load the page again after going out to send the link: it has to come back to here.
    history.replaceState(null, '', '?amigo');
  }
}
/** Ready to fight: waits until the friend is too. */
function esperar() {
  pelea = null;
  ir('amigo');
  duelo.pedir();
  pintarEspera();
}
function pintarEspera() {
  const espera = !!modo;
  const ahi = amigo.hay ? 'Tu amigo se está preparando' : 'Esperando a tu amigo';
  poner('tAmigo', espera ? ahi : 'Jugá con un amigo');
  let t = 'Cada uno juega con su compu o su celu.';
  if (espera) t = 'Un secreto: cuando tirás una piña te destapás. ¡Volvé a taparte rápido!';
  poner('xAmigo', t);
}
setInterval(() => {
  if (!duelo || !amigo.hay) return;
  duelo.parado = pausado;
  amigo.mandar(duelo.contar());
}, 50);
/** Whatever stops the friend stops the match here too. */
function verAmigo() {
  if (pelea.fase === 'fin') {
    if (!amigo.hay && !$('fin').hidden) {
      $('otra').disabled = true;
      poner('otra', 'Tu amigo se fue');
    }
    return;
  }
  const falta = !amigo.hay || performance.now() - oido > 2500;
  if (falta) duelo.suParado = true;
  if (pausado) return;
  if (duelo.suParado) {
    suya = true;
    $('pausa').hidden = false;
    $('seguir').hidden = true;
    poner('tPausa', falta ? 'Tu amigo no está' : 'Pausa de tu amigo');
    poner(
      'xPausa',
      falta ? 'Se cortó internet o cerró el juego. Si vuelve, siguen.' : 'Esperalo un poquito.',
    );
  } else if (suya) {
    suya = false;
    $('pausa').hidden = true;
  }
}

function pausar(si, motivo = '', porAusencia = false) {
  if (!pelea || pelea.fase === 'fin') return;
  pausado = si;
  solo = si && porAusencia;
  suya = false;
  $('pausa').hidden = !si;
  $('seguir').hidden = false;
  poner('tPausa', solo ? 'No te veo' : 'Pausa');
  poner('xPausa', motivo);
  if (si) $('seguir').focus();
  else visto = performance.now();
}
function soltarJuego() {
  video.tirar();
  camara.apagar();
  pelea = final = modo = null;
  pausado = solo = suya = false;
}
function aCamaras() {
  soltarJuego();
  poner('aviso', '');
  ir('camaras');
}
function salir() {
  if (invitacion) return location.assign(location.pathname); // the invitation is over
  soltarJuego();
  if (conAmigo) history.replaceState(null, '', location.pathname);
  amigo.cerrar();
  duelo = null;
  conAmigo = false;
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

let asaltoVisto = 1;
function pintar() {
  for (const [id, quien] of [
    ['vYo', 'yo'],
    ['vRival', 'rival'],
  ]) {
    const v = pelea.queda(quien);
    $(id).style.width = `${v * 100}%`;
    $(id).classList.toggle('poca', v < 0.3);
  }
  poner('seg', Math.ceil(pelea.reloj));
  poner('asalto', `Round ${pelea.asalto} de ${ASALTOS}`);
  if (pelea.asalto !== asaltoVisto) {
    asaltoVisto = pelea.asalto;
    if (asaltoVisto > 1) mostrar('cartel', `Round ${asaltoVisto}`, 2200);
  }
  if (modo !== 'teclas') pintarCuerpo($('mini'), 200, 150);
}

// ---------------------------------------------------------------- menu
RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  const bolas = [0, 1, 2].map((k) => `<i class="${k <= i ? 'lleno' : ''}"></i>`).join('');
  b.innerHTML = `<img src="/assets/boxeo/rival-${r.id}-2.webp" width="320" height="320" alt="" />
    <b>${r.nombre}</b><span>${bolas}${r.nivel}</span>`;
  b.addEventListener('click', () => pelearContra(i));
  $('rivales').append(b);
});
function pelearContra(i) {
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
  conAmigo = false;
  ir('contra');
});
alTocar('conAmigo', () => {
  abrirAmigo();
  pintarEspera();
  ir('amigo');
});
alTocar('acepto', () => aCamaras());
for (const b of document.querySelectorAll('[data-ir]')) {
  b.addEventListener('click', () => ir(b.dataset.ir));
}
alTocar('deCamaras', () => (conAmigo ? salir() : ir('contra')));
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

// Without a camera: arrows and space bar, or taps.
const TECLAS = { ArrowLeft: 'I', KeyA: 'I', ArrowRight: 'D', KeyD: 'D' };
const TAPAN = new Set(['Space', 'ArrowDown', 'KeyS']);
let anterior = 0;
function aMano(mano) {
  const t = performance.now();
  if (modo !== 'teclas' || teclaTapa || t - anterior < 260) return;
  anterior = t;
  golpe({ mano, fuerza: 0.3 + Math.random() * 0.4 });
}
addEventListener('keydown', (e) => {
  if (e.repeat || donde !== 'pelea' || pelea.fase === 'fin') return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (pausado || modo !== 'teclas') return;
  else if (TECLAS[e.code]) aMano(TECLAS[e.code]);
  else if (TAPAN.has(e.code)) teclaTapa = true;
  else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => TAPAN.has(e.code) && (teclaTapa = false));
$('escena').addEventListener('pointerdown', (e) => aMano(e.clientX < innerWidth / 2 ? 'I' : 'D'));
$('cubrir').addEventListener('pointerdown', () => (teclaTapa = true));
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => (teclaTapa = false));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && donde === 'pelea') pausar(true);
  else if (donde === 'pelea') void prenderLuz();
});

let antes = performance.now();
function cuadro(t) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (t - antes) / 1000));
  antes = t;
  if (donde === 'prueba') ensayar(dt);
  if (duelo && !pelea) duelo.avanzar(dt);
  if (pelea) {
    if (conAmigo) verAmigo();
    const camaraSi = modo !== 'teclas';
    if (camaraSi && !pausado && performance.now() - visto > PERDIDO) {
      pausar(true, 'Ponete adelante de la cámara y sigue.', true);
    } else if (solo && performance.now() - visto < 100) pausar(false);
    if (!pausado) {
      pelea.manos = manos();
      pelea.ladea = camaraSi && gestos.visible ? gestos.ladea : 0;
      pelea.tapado = tapado();
      pelea.esquiva = camaraSi && gestos.esquiva;
      pelea.avanzar(dt);
    }
    if (pelea.fase === 'fin' && camaraSi && !$('fin').hidden) {
      firme = tapado() && !nadie() && !video.viendo ? firme + dt : 0;
      if (firme > 2) otraVez();
    }
    pintar();
  }
  escena.dibujar(pausado || suya ? 0 : dt, pelea, {
    manos: manos(),
    tapado: tapado(),
    ladea: modo && modo !== 'teclas' && gestos.visible ? gestos.ladea : 0,
    fin: final,
  });
  video.cuadro(!!pelea && !pausado && !suya);
}
requestAnimationFrame(cuadro);

if (invitacion) {
  abrirAmigo();
  ir('invitado');
} else if (new URLSearchParams(location.search).has('amigo')) $('conAmigo').click();
else reto.recibir(pelearContra);
