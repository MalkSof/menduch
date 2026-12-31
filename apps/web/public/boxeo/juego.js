// The page: picks the rival and the camera, checks that the camera sees the player, and runs the
// match with what it sees. From the check on, everything can be done from two steps away.
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Escena } from './escena.js';
import { Gestos } from './gestos.js';
import { ASALTOS, Pelea, RIVALES } from './pelea.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const poner = (id, t) => {
  if ($(id).textContent !== String(t)) $(id).textContent = t;
};
const DICEN = ['Lento y avisa todo', 'Rápida y mañosa', 'Pega fuerte y seguido'];
const PERDIDO = 2500; // ms without seeing the player before stopping
const TACTIL = matchMedia('(pointer: coarse)').matches;

// The club's name is painted on the wall, so its letters have to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
let rival = 0;
try {
  rival = Math.min(2, Math.max(0, Number(localStorage.getItem('boxeo-rival')) || 0));
} catch {
  // Private windows: it just is not remembered.
}
let modo = null; // 'aca', 'celu' or 'teclas'
let donde = 'menu'; // 'menu', 'prueba' or 'pelea'
let pelea = null;
let pausado = false;
let solo = false; // paused because nobody was there: goes on by itself
let final = null;
let teclaTapa = false;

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
    if (fase === 'cargando') poner('tEnsayo', 'Celu conectado. Prendiendo su cámara');
    if (!lista && donde === 'pelea') {
      visto = 0; // so that it goes on only when the phone is back
      pausar(true, 'Se cortó la conexión con el celu. Cuando vuelva, sigue sola.', true);
    }
  }
  if (texto) {
    if (donde !== 'menu') salir();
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
  donde = 'prueba';
  poner('aviso', '');
  sonido.arrancar();
  for (const k of Object.keys(hecho)) hecho[k] = false;
  firme = visto = 0;
  ultimo = null;
  gestos.reiniciar();
  poner('tEnsayo', 'Prendiendo la cámara');
  $('menu').hidden = true;
  $('prueba').hidden = false;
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
    poner('tEnsayo', 'No te veo. Ponete delante de la cámara');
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
  else poner('tEnsayo', va ? 'Te veo. Ahora probá' : 'Listo');
  if (!va) empezar();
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
const ENTRA = ['Entró', 'Bien ahí', 'Qué mano', 'Justo'];
const PASA = {
  campana() {
    sonido.campana(1);
    mostrar('cartel', 'Pegale', 900);
  },
  prepara() {
    sonido.prepara();
    // The first rivals teach when to cover. El Toro expects you to know.
    if (rival < 2) mostrar('orden', 'Cubrite', RIVALES[rival].aviso * 1000);
  },
  metido(d) {
    escena.impacto('metido', d);
    sonido.metido(d.fuerza);
    if (d.fuerza > 0.55) mostrar('cartel', ENTRA[Math.floor(Math.random() * ENTRA.length)], 500);
  },
  bloqueado(d) {
    escena.impacto('bloqueado', d);
    sonido.bloqueado();
    mostrar('cartel', 'Se cubrió', 450);
  },
  tapado(d) {
    escena.impacto('tapado', d);
    sonido.bloqueado();
    ahora('Lo tapaste. Pegale');
  },
  esquivado() {
    sonido.aire();
    ahora('Lo esquivaste. Pegale');
  },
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
    mostrar('cartel', `Fin del asalto ${asalto}. Respirá`, 6500);
  },
  fin({ gano, como }) {
    sonido.campana(3);
    sonido.publico(0.35, 3);
    $('orden').classList.remove('ve');
    final = como === 'ko' ? `ko-${gano ? 'rival' : 'yo'}` : gano ? 'gane' : 'perdi';
    mostrar('cartel', como === 'ko' ? 'Nocaut' : 'Final', 1900);
    setTimeout(() => pelea?.fase === 'fin' && mostrarFin(gano, como), 2100);
  },
};
function ahora(t) {
  $('orden').classList.remove('ve');
  mostrar('cartel', t, 1000);
}
function mostrarFin(gano, como) {
  const { tirados, metidos, tapados } = pelea.cuenta;
  const { nombre } = RIVALES[rival];
  poner('tFin', gano ? 'Ganaste' : 'Perdiste');
  let t = gano ? `${nombre} no se levantó.` : `${nombre} te noqueó.`;
  if (como === 'puntos') t = gano ? 'Terminaste más entero.' : `${nombre} terminó más entero.`;
  poner('xFin', t);
  poner('fTirados', tirados);
  poner('fMetidos', metidos);
  poner('fTapados', tapados);
  $('xOtra').hidden = modo === 'teclas';
  firme = 0;
  $('fin').hidden = false;
  $('otra').focus();
}

function empezar() {
  sonido.arrancar();
  donde = 'pelea';
  pausado = solo = false;
  final = null;
  firme = 0;
  visto = performance.now();
  for (const id of ['menu', 'prueba', 'fin', 'pausa']) $(id).hidden = true;
  $('juego').hidden = false;
  const teclas = modo === 'teclas';
  $('mini').hidden = teclas;
  $('teclas').hidden = !teclas;
  $('cubrir').hidden = !teclas || !TACTIL;
  poner(
    'teclas',
    TACTIL ? 'Tocá a un lado o al otro para pegar' : 'Flechas: pegar. Espacio: cubrirse',
  );
  poner('nRival', RIVALES[rival].nombre);
  pelea = new Pelea({ rival: RIVALES[rival], avisar: (que, d) => PASA[que]?.(d) });
  mostrar('cartel', 'Asalto 1', 2200);
  void prenderLuz();
}
function pausar(si, motivo = '', porAusencia = false) {
  if (!pelea || pelea.fase === 'fin') return;
  pausado = si;
  solo = si && porAusencia;
  $('pausa').hidden = !si;
  poner('tPausa', solo ? 'No te veo' : 'En pausa');
  poner('xPausa', motivo);
  if (si) $('seguir').focus();
  else visto = performance.now();
}
function salir() {
  camara.apagar();
  pelea = final = modo = null;
  pausado = solo = false;
  donde = 'menu';
  for (const id of ['juego', 'fin', 'pausa', 'prueba']) $(id).hidden = true;
  $('menu').hidden = false;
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
  poner('asalto', `Asalto ${pelea.asalto} de ${ASALTOS}`);
  if (pelea.asalto !== asaltoVisto) {
    asaltoVisto = pelea.asalto;
    if (asaltoVisto > 1) mostrar('cartel', `Asalto ${asaltoVisto}`, 2200);
  }
  if (modo !== 'teclas') pintarCuerpo($('mini'), 200, 150);
}

// ---------------------------------------------------------------- menu
function elegir(i) {
  rival = i;
  try {
    localStorage.setItem('boxeo-rival', i);
  } catch {
    // Same as above.
  }
  [...$('rivales').children].forEach((b, k) => b.setAttribute('aria-checked', String(k === i)));
  escena.vestir(i);
}
RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.innerHTML = `<b>${r.nombre}</b><small>${DICEN[i]}</small>`;
  b.addEventListener('click', () => elegir(i));
  $('rivales').append(b);
});
elegir(rival);
$('celu').hidden = TACTIL && innerWidth < 860; // on a phone, its own camera is this one
$('camaras').style.gridTemplateColumns = $('celu').hidden ? '1fr' : '';
poner('link', `${location.host}/camara/celu.html`.replace(/^www\./, ''));
alTocar('aca', () => void probar('aca'));
alTocar('celu', () => void probar('celu'));
alTocar('sin', () => {
  modo = 'teclas';
  empezar();
});
alTocar('saltar', empezar);
alTocar('otra', empezar);
for (const id of ['atras', 'salir', 'salir2']) alTocar(id, salir);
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
  if (pelea) {
    const camaraSi = modo !== 'teclas';
    if (camaraSi && !pausado && performance.now() - visto > PERDIDO) {
      pausar(true, 'Volvé a ponerte delante de la cámara y sigue sola.', true);
    } else if (solo && performance.now() - visto < 100) pausar(false);
    if (!pausado) {
      pelea.tapado = tapado();
      pelea.esquiva = camaraSi && gestos.esquiva;
      pelea.avanzar(dt);
    }
    if (pelea.fase === 'fin' && camaraSi && !$('fin').hidden) {
      firme = tapado() && !nadie() ? firme + dt : 0;
      if (firme > 2) empezar();
    }
    pintar();
  }
  escena.dibujar(pausado ? 0 : dt, pelea, {
    manos: manos(),
    tapado: tapado(),
    ladea: modo && modo !== 'teclas' && gestos.visible ? gestos.ladea : 0,
    fin: final,
  });
}
requestAnimationFrame(cuadro);
