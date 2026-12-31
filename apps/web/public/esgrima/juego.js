// The computer's side: shows the duel, listens to the phones and tells them what happened.
import { dibujarQR } from '../vuelta-portena/qr.js';
import { AMIGO, Duelo, META, PARADA, RIVALES, otro, tapa } from './duelo.js';
import { ARRIBA, COSTADO, PUNTA } from './espada.js';
import { Escena } from './escena.js';
import { Espejo, anotar, contarDuelo } from './espejo.js';
import { Mando, Visita } from './mandos.js';
import { Sonido } from './sonido.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const leer = (k) => {
  try {
    return localStorage.getItem(`esgrima-${k}`);
  } catch {
    return null;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(`esgrima-${k}`, v);
  } catch {
    // Private windows: it just is not remembered.
  }
};
const OPCIONES = [...RIVALES, AMIGO];
const DICEN = [
  'Lento y distraído. Para aprender',
  'Rápida, y cubre lo que repetís',
  'Amaga de un lado y va del otro',
  'En esta pantalla o cada uno en su casa',
];
const CON_AMIGO = 3;
const RESPIRO = 1500; // ms without news from a controller before the match stops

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
let rival = Math.min(CON_AMIGO, Math.max(0, Number(leer('rival')) || 0));
// The home page's "play with a friend" lands with that already chosen.
if (new URLSearchParams(location.search).has('amigo')) rival = CON_AMIGO;
let partido = null;
let pausado = false;
let partidas = 0;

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
    m.contar(e, p[quien], p[otro(quien)]);
  }
}
let vueltas = 0;
setInterval(() => {
  // A friend far away has to see the sword move; a phone only needs the score.
  if (mandos.rival?.remoto || vueltas++ % 3 === 0) contar();
  if (invitacion || !enCurso() || pausado) return;
  for (const m of Object.values(mandos)) {
    if (m.par && performance.now() - m.visto > RESPIRO) {
      pausar(true, 'No llega la señal del celu. Fijate que tenga la pantalla prendida.');
    }
  }
}, 45);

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
        ? 'Ya estás adentro. Conectá tu celu y esperá a que tu amigo toque Jugar.'
        : 'Se cortó la conexión con tu amigo.';
      if (!hay) salir();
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
  const m = mandos[quien];
  if (m?.par && m.hoja) return { q: m.q, hoja: m.hoja };
  if (quien === soy) return { q: null, hoja: hojaDeTeclas() };
  return { q: null, hoja: espejo?.hoja ?? { x: 0, y: 0.2, z: 1 } };
}
const alto = ({ hoja: { x, y, z } }) => z / (Math.hypot(x, y, z) || 1);

const NOMBRES = { [ARRIBA]: 'Corte de arriba', [COSTADO]: 'Corte de costado', [PUNTA]: 'Estocada' };
const hecho = (id) => $(id).classList.add('si');
function practicar() {
  if (!mandos[soy]?.par || !mandos[soy].hoja) return;
  const a = Math.abs(alto(espadaDe(soy)));
  if (a > 0.85) hecho('pParada');
  else if (a < 0.4) hecho('pAcostada');
}
function golpe(quien, g) {
  if (!partido) {
    if (quien !== soy) return;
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
  if (!enCurso() || pausado || mandos[soy].par) return;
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
const ORDENES = {
  parada: ['Parala: viene de costado', dibujo('pParada')],
  punta: ['Parala: viene de punta', dibujo('pParada')],
  acostada: ['Acostala: viene de arriba', dibujo('pAcostada')],
  bien: ['Quedate así', ''],
  ya: ['¡Ahora, pegale!', dibujo('pCorte')],
  tapado: ['Se cubre arriba: pegale de costado', dibujo('pCorte')],
  libre: ['Se cubre el costado: pegale de arriba', dibujo('pCorte')],
};
let orden = null;
function ordenarle(o, clase = '') {
  if (o === orden) return;
  orden = o;
  $('orden').className = o ? `ve ${clase}` : '';
  if (o) $('orden').innerHTML = `${ORDENES[o][1]}<span>${ORDENES[o][0]}</span>`;
}
/** What to do right now, against the machine. The best of them gives no hints to cover. */
function guiar() {
  const guias = {};
  if (!enCurso() || pausado || partido.fase !== 'duelo' || conAmigo()) {
    const ya = enCurso() && !pausado && !juntos() && partido.descubierto(otro(soy));
    ordenarle(ya ? 'ya' : null, 'pega');
    return guias;
  }
  const m = partido.rival;
  if (m.golpe) {
    if (rival > 1) {
      ordenarle(null);
      return guias;
    }
    const pide = tapa(m.golpe.tipo);
    const bien = partido.yo.guardia === pide;
    guias.yo = { pide, bien };
    ordenarle(bien ? 'bien' : m.golpe.tipo === PUNTA ? 'punta' : pide, bien ? 'bien' : '');
  } else if (partido.descubierto('rival')) ordenarle('ya', 'pega');
  else if (rival === 0) ordenarle(m.guardia === PARADA ? 'libre' : 'tapado');
  else ordenarle(null);
  return guias;
}

const PASA = {
  guardia() {
    pintarTantos();
    mostrar('En guardia', 1300);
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
    for (const q of ['yo', 'rival']) mandos[q]?.avisar(1, q === quien ? 70 : 40);
    if (juntos()) return;
    if (quien === soy) mostrar('Te la frenó', 700);
    else if (quien) mostrar('¡Tapaste!', 900);
  },
  toque({ quien, tipo }) {
    const mio = quien === soy;
    pintarTantos(quien);
    sonido.toque();
    sonido.punto(mio || juntos());
    for (const q of ['yo', 'rival']) mandos[q]?.avisar(q === quien ? 2 : 3, q === quien ? 90 : 160);
    if (juntos()) return mostrar(`Toque de ${nombre(quien)}`, 1500);
    if (mio) return mostrar('¡Tocado!', 1500);
    $('dolor').classList.remove('ve');
    void $('dolor').offsetWidth;
    $('dolor').classList.add('ve');
    mostrar(`Te tocó. Era ${tapa(tipo)}`, 1700);
  },
  fin({ quien }) {
    const mio = quien === soy;
    const p = partido.puntos;
    sonido.final(mio || juntos());
    $('tFin').textContent = mio && !juntos() ? 'Ganaste' : `Ganó ${nombre(quien)}`;
    $('xFin').textContent =
      `${p[quien]} a ${p[otro(quien)]}.` +
      (partido.tapadas ? ` Le frenaste ${partido.tapadas} de sus ataques.` : '');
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
  const p = new Duelo({ rival: OPCIONES[rival] });
  partidas++;
  sucesos = { n: 0, ultimo: 0, previo: 0 };
  abrirSala(p);
  // Only now: there was no duel to show while it was being made.
  p.avisar = pasa;
  pasa('guardia');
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
  ordenarle(null);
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
const TECLAS = { ArrowUp: ARRIBA, ArrowLeft: COSTADO, ArrowRight: COSTADO, ArrowDown: PUNTA };
addEventListener('pointerdown', () => sonido.arrancar());
addEventListener('hashchange', () => location.reload());
addEventListener('keydown', (e) => {
  if (e.repeat || !enCurso()) return;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (!pausado && (TECLAS[e.code] || e.code === 'Space')) {
    e.preventDefault();
    if (e.code === 'Space') teclas.acostada = true;
    else golpeDeCompu(TECLAS[e.code]);
  }
});
addEventListener('keyup', (e) => {
  if (e.code === 'Space') teclas.acostada = false;
});
document.addEventListener('visibilitychange', () => document.hidden && !pausado && pausar(true));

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
  const espadas = { yo: espadaDe('yo'), rival: espadaDe('rival') };
  if (visita) visita.hoja = espadas.rival.hoja;
  if (partido && !pausado) {
    for (const q of ['yo', 'rival']) {
      if (q === 'yo' || conAmigo()) partido.poner(q, alto(espadas[q]));
    }
    partido.avanzar(dt);
  } else if (!partido) practicar();
  escena.dibujar(dt, partido, espadas, guiar());
}
requestAnimationFrame(cuadro);
