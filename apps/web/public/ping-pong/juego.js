// The computer's side: shows the match, listens to the phones and tells them what happened.
import { aviso, publicita } from '../malka.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Escena } from './escena.js';
import { Espejo, contarMarcha, contarTiro } from './espejo.js';
import { Mando, Visita } from './mandos.js';
import { AMIGO, Partido, RIVALES, TARDE, TEMPRANO, otro } from './partido.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const leer = (k) => {
  try {
    return localStorage.getItem(`pingpong-${k}`);
  } catch {
    return null;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(`pingpong-${k}`, v);
  } catch {
    // Private windows: it just is not remembered.
  }
};
const OPCIONES = [...RIVALES, AMIGO];
const DICEN = [
  'Tira despacio y perdona',
  'Pareja y con mañas',
  'Rápida y al ángulo',
  'En esta pantalla o cada uno en su casa',
];
const CON_AMIGO = 3;
const RESPIRO = 1500; // ms without news from a controller before the match stops

// The club's sign is painted on the wall, so its letters have to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
const sonido = new Sonido();
// An invitation: the address carries the code of the friend's table.
const invitacion = /^#([a-z]{6})$/i.exec(location.hash)?.[1].toUpperCase() ?? null;
const soy = invitacion ? 'rival' : 'yo';
let rival = Math.min(CON_AMIGO, Math.max(0, Number(leer('rival')) || 0));
// The home page's "play with a friend" lands with that already chosen.
if (new URLSearchParams(location.search).has('amigo')) rival = CON_AMIGO;
let partido = null;
let pausado = false;
let partidas = 0;
let primero = 'yo';

const enCurso = () => !!partido && partido.fase !== 'fin';
const conAmigo = () => !!invitacion || rival === CON_AMIGO;
/** Two people in front of this screen. */
const juntos = () =>
  !invitacion && rival === CON_AMIGO && !!mandos.rival?.par && !mandos.rival.remoto;

// ---------------------------------------------------------------- controllers
const paginaCelu = new URL('control.html', location.href);
paginaCelu.search = paginaCelu.hash = '';
const mandos = {};
let linkAmigo = '';

function crearMando(quien, qr, codigo) {
  const m = new Mando({
    cambio: () => cambioMando(quien),
    golpe: (g) => golpe(quien, g),
    orden: ordenar,
    codigo: (c) => {
      dibujarQR($(qr), `${paginaCelu.href}#${c}`);
      $(qr).hidden = false;
      codigo(c);
    },
    error: (t) => ($('aviso').textContent = t),
  });
  mandos[quien] = m;
  void m.abrir();
}
function cambioMando(quien) {
  pintarMenu();
  const m = mandos[quien];
  if (!m || m.par) {
    $('aviso').textContent = '';
    return;
  }
  const t = quien === soy ? 'Se desconectó el celu.' : 'Se desconectó tu amigo.';
  if (invitacion || !partido) $('aviso').textContent = t;
  else if (!pausado) {
    const como =
      quien === soy ? 'Tocá Conectar en el celu para volver.' : 'Puede volver con el mismo código.';
    pausar(true, `${t} ${como}`);
  }
}

const ESTADO = { menu: 0, juego: 1, saque: 2, pausa: 3, fin: 4 };
function contar() {
  const p = partido?.puntos ?? { yo: 0, rival: 0 };
  for (const quien of ['yo', 'rival']) {
    const m = mandos[quien];
    if (!m?.par) continue;
    if (m.remoto) {
      m.enlace.mandar(contarMarcha(partido, pausado));
      if (partido?.fase === 'vuelo') m.enlace.mandar(contarTiro(partido));
      continue;
    }
    let e = ESTADO.menu;
    if (partido?.fase === 'fin') e = ESTADO.fin;
    else if (partido && pausado) e = ESTADO.pausa;
    else if (partido) {
      e = partido.fase === 'saque' && partido.saca === quien ? ESTADO.saque : ESTADO.juego;
    }
    m.contar(e, p[quien], p[otro(quien)]);
  }
}
setInterval(() => {
  contar();
  if (invitacion || !enCurso() || pausado) return;
  for (const m of Object.values(mandos)) {
    if (m.par && performance.now() - m.visto > RESPIRO) {
      pausar(true, 'No llega la señal del celu. Fijate que tenga la pantalla prendida.');
    }
  }
}, 120);

// ---------------------------------------------------------------- a friend's table
const espejo =
  invitacion && new Espejo((que, d) => (que === 'partida' ? otraPartida(d) : pasa(que, d)));
const visita =
  invitacion &&
  new Visita(invitacion, {
    llega: (d) => espejo.llega(d),
    error: (t) => ($('estadoVisita').textContent = t),
    cambio(hay) {
      $('estadoVisita').textContent = hay
        ? 'Ya estás en la mesa. Conectá tu celu y esperá a que tu amigo toque Jugar.'
        : 'Se cortó la conexión con tu amigo.';
      if (!hay) salir();
    },
  });
let miGolpe = null; // the last stroke made here, to say how it was once it touches the ball

function otraPartida({ partida }) {
  if (!partida) salir();
  else abrirMesa(espejo);
}

// ---------------------------------------------------------------- strokes
function describir(g) {
  let t = 'Golpe';
  if (g.lado > 0.35) t = 'De derecha a izquierda';
  else if (g.lado < -0.35) t = 'De izquierda a derecha';
  if (g.efecto > 0.4) t += ', de abajo hacia arriba';
  else if (g.efecto < -0.4) t += ', de arriba hacia abajo';
  return `${t}. Fuerza ${Math.round(g.fuerza * 100)}.`;
}
function golpe(quien, g) {
  escena.golpeo(quien, g);
  if (!partido) {
    if (quien !== soy) return;
    $('medidor').firstElementChild.style.width = `${Math.round(8 + g.fuerza * 92)}%`;
    $('lectura').textContent = describir(g);
    return;
  }
  if (invitacion) {
    const dif = espejo.medir(g.edad);
    const margen = AMIGO.margen * (dif < 0 ? TEMPRANO : TARDE);
    miGolpe = { ...g, dif, calidad: 1 - Math.abs(dif) / margen };
    visita.golpe(miGolpe);
  } else if (!pausado) partido.golpear(g, quien);
}
/** Without a phone: a click or the space bar is a middling stroke towards the right side. */
function golpeDeCompu() {
  if (!enCurso() || pausado || mandos[soy].par) return;
  const x = (soy === 'yo' ? 1 : -1) * (partido.xIdeal ?? 1);
  golpe(soy, { fuerza: 0.35 + Math.random() * 0.25, efecto: 0, lado: Math.sign(x) || 1, edad: 0 });
}

// ---------------------------------------------------------------- the match
const relojes = {};
function mostrar(id, texto, ms) {
  $(id).textContent = texto;
  $(id).classList.add('ve');
  clearTimeout(relojes[id]);
  relojes[id] = setTimeout(() => $(id).classList.remove('ve'), ms);
}
const PERDISTE = {
  afuera: 'Se te fue',
  temprano: 'Le pegaste antes',
  tarde: 'Le pegaste tarde',
  pasó: 'Pasó de largo',
};
const GANASTE = ['Punto tuyo', 'Bien ahí', 'Qué punto', 'Adentro'];
function nombre(quien) {
  if (juntos()) return quien === 'yo' ? 'Jugador 1' : 'Jugador 2';
  if (quien === soy) return 'Vos';
  return invitacion ? 'Tu amigo' : OPCIONES[rival].nombre;
}

function comentar({ fuerza, efecto, calidad, dif }) {
  let t = 'Justo';
  if (calidad <= 0.72) t = dif < 0 ? 'Un poco antes' : 'Un poco tarde';
  if (efecto > 0.4) t += ', con efecto para adelante';
  else if (efecto < -0.4) t += ', cortada';
  else if (fuerza > 0.75) t += ', con todo';
  mostrar('golpe', t, 900);
}
const PASA = {
  saque({ quien }) {
    pintarTantos();
    const mio = quien === soy && !juntos();
    const como = mandos[soy].par ? 'mové el celu' : 'tocá la barra';
    mostrar('cartel', mio ? `Sacás vos: ${como}` : `Saca ${nombre(quien)}`, mio ? 60000 : 1600);
  },
  pega(d) {
    $('cartel').classList.remove('ve');
    sonido.paleta(d.fuerza);
    mandos[d.quien]?.avisar(1, Math.round(18 + d.fuerza * 40));
    // Strokes with a phone already moved their paddle when they were made.
    if (!mandos[d.quien]?.par || mandos[d.quien].remoto) escena.golpeo(d.quien, d);
    if (d.quien !== soy || juntos()) return;
    const mio = invitacion ? miGolpe : d;
    if (partido.peloteo !== 1 && mio?.dif) comentar(mio);
  },
  pique: (d) => sonido[d.tipo](),
  punto({ quien, motivo }) {
    const mio = quien === soy;
    pintarTantos(quien);
    sonido.punto(mio || juntos());
    for (const q of ['yo', 'rival']) mandos[q]?.avisar(q === quien ? 2 : 3, q === quien ? 90 : 160);
    let t = mio ? GANASTE[Math.floor(Math.random() * GANASTE.length)] : PERDISTE[motivo];
    if (juntos()) t = `Punto de ${nombre(quien)}`;
    mostrar('cartel', t ?? 'Punto', 1500);
  },
  fin({ gano }) {
    const quien = gano ? 'yo' : 'rival';
    const mio = quien === soy;
    const p = partido.puntos;
    sonido.final(mio || juntos());
    $('tFin').textContent = mio && !juntos() ? 'Ganaste' : `Ganó ${nombre(quien)}`;
    $('xFin').textContent =
      `${p[quien]} a ${p[otro(quien)]}. El peloteo más largo fue de ${partido.mejorPeloteo} golpes.`;
    $('publiFin').replaceChildren(aviso('ping-pong'), publicita());
    $('fin').hidden = false;
    $('otra').focus();
  },
};
function pasa(que, d) {
  PASA[que](d);
  if (que !== 'pique') contar();
}
function pintarTantos(cambio) {
  for (const [id, quien] of [
    ['pYo', soy],
    ['pRival', otro(soy)],
  ]) {
    const e = $(id);
    e.textContent = partido.puntos[quien];
    e.classList.toggle('pasa', cambio === quien);
    e.parentElement.classList.toggle('saca', partido.saca === quien);
  }
}

function abrirMesa(p) {
  partido = p;
  pausado = false;
  $('menu').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('juego').hidden = false;
  $('nYo').textContent = nombre(soy);
  $('nRival').textContent = nombre(otro(soy));
  escena.mirar(juntos() ? ['yo', 'rival'] : [soy]);
  document.body.classList.toggle('juntos', juntos());
}
function empezar() {
  sonido.arrancar();
  if (invitacion) return visita.ordenar();
  if (rival === CON_AMIGO && !mandos.rival?.par) return;
  const p = new Partido({
    rival: OPCIONES[rival],
    primero,
  });
  p.partida = ++partidas;
  abrirMesa(p);
  // Only now: there was no match to show while it was being made.
  p.avisar = pasa;
  pasa('saque', { quien: p.saca });
  primero = otro(primero);
}

function pausar(si, motivo = '') {
  if (!enCurso()) return;
  if (invitacion) return visita.ordenar();
  mostrarPausa(si, motivo);
  contar();
}
function mostrarPausa(si, motivo) {
  pausado = si;
  $('pausa').hidden = !si;
  $('xPausa').textContent = motivo;
  if (si) $('seguir').focus();
}
function salir() {
  partido = null;
  pausado = false;
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('menu').hidden = false;
  document.body.classList.remove('juntos');
  escena.mirar([soy]);
  contar();
}
/** The big button of any of the controllers. */
function ordenar() {
  if (invitacion) visita.ordenar();
  else if (!enCurso()) empezar();
  else pausar(!pausado);
}

// ---------------------------------------------------------------- menu
function pintarMenu() {
  const mio = mandos[soy]?.par;
  $('sinCelu').hidden = mio;
  $('conCelu').hidden = !mio;
  $('sinNada').hidden = mio;
  $('visita').hidden = !invitacion;
  $('eleccion').hidden = !!invitacion;
  const amigo = mandos.rival?.par && !invitacion;
  $('amigo').hidden = rival !== CON_AMIGO;
  $('faltaAmigo').hidden = amigo;
  $('estaAmigo').hidden = !amigo;
  $('jugar').disabled = rival === CON_AMIGO && !amigo;
  let t = mio ? 'Jugar' : 'Jugar sin celu';
  if ($('jugar').disabled) t = 'Falta tu amigo';
  $('jugar').textContent = t;
}
function elegir(i) {
  rival = i;
  guardar('rival', i);
  [...$('rivales').children].forEach((b, k) => b.setAttribute('aria-checked', String(k === i)));
  escena.vestir(i);
  if (i === CON_AMIGO && !mandos.rival) {
    crearMando('rival', 'qrAmigo', (c) => {
      linkAmigo = `${location.origin}${location.pathname}#${c}`;
      $('copiar').disabled = false;
    });
  }
  pintarMenu();
}
OPCIONES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.innerHTML = `<b>${i === CON_AMIGO ? 'Un amigo' : r.nombre}</b><small>${DICEN[i]}</small>`;
  b.addEventListener('click', () => elegir(i));
  $('rivales').append(b);
});
alTocar('copiar', async () => {
  try {
    await navigator.clipboard.writeText(linkAmigo);
    $('copiar').textContent = 'Link copiado';
    setTimeout(() => ($('copiar').textContent = 'Copiar link'), 2000);
  } catch {
    $('linkAmigo').textContent = linkAmigo;
  }
});
for (const id of ['jugar', 'otra']) alTocar(id, empezar);
for (const id of ['salir', 'salir2']) {
  alTocar(id, () => (invitacion ? location.assign(location.pathname) : salir()));
}
alTocar('bPausa', () => pausar(true));
alTocar('seguir', () => pausar(false));
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  $('bSonido').textContent = sonido.mudo ? 'Activar sonido' : 'Silenciar';
});
$('escena').addEventListener('pointerdown', golpeDeCompu);
addEventListener('pointerdown', () => sonido.arrancar());
addEventListener('hashchange', () => location.reload());
addEventListener('keydown', (e) => {
  if (e.repeat || !enCurso()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (e.code === 'Space' && !pausado) {
    e.preventDefault();
    golpeDeCompu();
  }
});
document.addEventListener('visibilitychange', () => document.hidden && !pausado && pausar(true));

$('publi').append(aviso('ping-pong'), publicita());
$('link').textContent = (paginaCelu.host + paginaCelu.pathname).replace(/^www\./, '');
crearMando(soy, 'qr', (c) => ($('codigo').textContent = c));
if (invitacion) {
  escena.vestir(CON_AMIGO);
  escena.mirar(['rival']);
  pintarMenu();
  visita.entrar();
} else elegir(rival);

let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  if (invitacion && partido && espejo.pausado !== pausado) mostrarPausa(espejo.pausado, '');
  if (partido && !pausado) partido.avanzar(dt);
  const arriba = { yo: mandos.yo?.arriba, rival: mandos.rival?.arriba };
  escena.dibujar(dt, partido, arriba, conAmigo() || rival < 2);
}
requestAnimationFrame(cuadro);
