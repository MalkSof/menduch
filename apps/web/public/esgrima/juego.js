// The computer's side: shows the duel, listens to the phones and tells them what happened.
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { invitar } from '../comun/invitar.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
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
let rival = 0;
let paso = 'inicio';
const listos = { yo: false, rival: false };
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
  const m = mandos[quien];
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
  const [texto, svg, clase = ''] = ORDENES[o];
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
    for (const q of ['yo', 'rival']) mandos[q]?.avisar(1, q === quien ? 70 : 40);
    if (juntos()) return;
    if (quien && quien !== soy) mostrar('¡Te tapaste!', 900);
  },
  toque({ quien, tipo }) {
    const mio = quien === soy;
    pintarTantos(quien);
    sonido.toque();
    sonido.punto(mio || juntos());
    for (const q of ['yo', 'rival']) mandos[q]?.avisar(q === quien ? 2 : 3, q === quien ? 90 : 160);
    if (juntos()) return mostrar(`Punto para ${nombre(quien)}`, 1500);
    if (mio) return mostrar('¡Punto tuyo!', 1500);
    $('dolor').classList.remove('ve');
    void $('dolor').offsetWidth;
    $('dolor').classList.add('ve');
    mostrar(
      tapa(tipo) === ACOSTADA
        ? '¡Te tocó! Era con la espada acostada'
        : '¡Te tocó! Era con la espada parada',
      1700,
    );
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
  if (rival === CON_AMIGO && !mandos.rival?.par) return ir('inicio');
  listos.yo = listos.rival = false;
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
  else if (enCurso()) pausar(!pausado);
  else if (partido) empezar();
  else if (mandos[quien].remoto) {
    listos.rival = true;
    revisarPaso();
  } else document.querySelector(`#${paso} [data-principal]:enabled`)?.click();
}

// ---------------------------------------------------------------- menu, one step per screen
const CAMINOS = {
  compu: ['nivel', 'celu', 'probar'],
  juntos: ['modo', 'celu', 'amigoAca', 'probar'],
  lejos: ['modo', 'amigoLejos', 'celu', 'probar', 'espera'],
  visita: ['invitado', 'celu', 'probar', 'espera'],
};
let camino = invitacion ? 'visita' : 'compu';
let sinCelu = false;

/** Steps with nothing left to do are not shown. */
function sobra(p) {
  if (p === 'celu') return sinCelu || !!mandos[soy]?.par;
  if (p === 'amigoAca' || p === 'amigoLejos') return !!mandos.rival?.par;
  return false;
}
function ir(p) {
  paso = p;
  for (const e of document.querySelectorAll('.paso')) e.hidden = e.id !== p;
  $('movimientos').hidden = sinCelu;
  $('teclado').hidden = !sinCelu;
  $('menu').scrollTop = 0;
  if (p !== 'espera') listos.yo = false;
}
function avanzar() {
  const pasos = CAMINOS[camino];
  let i = pasos.indexOf(paso) + 1;
  while (i < pasos.length && sobra(pasos[i])) i++;
  if (i < pasos.length) ir(pasos[i]);
}
function volver() {
  const pasos = CAMINOS[camino];
  let i = pasos.indexOf(paso) - 1;
  // Going back from trying it out also undoes "without a phone".
  if (sinCelu && pasos[i] === 'celu') sinCelu = false;
  while (i >= 0 && sobra(pasos[i])) i--;
  ir(i < 0 ? 'inicio' : pasos[i]);
}
/** Somebody came or went, or is ready: the screen may have to change. */
function revisarPaso() {
  if (sobra(paso)) return avanzar();
  if (paso !== 'probar' && paso !== 'espera') return;
  const falta = CAMINOS[camino]
    .slice(0, -1)
    .find((p) => (p === 'celu' || p.startsWith('amigo')) && !sobra(p));
  if (falta) ir(falta);
  else if (listos.yo && listos.rival) empezar();
}
function elegir(i) {
  rival = i;
  escena.vestir(i);
  if (i === CON_AMIGO && !mandos.rival) {
    crearMando('rival', 'qrAmigo', (c) => {
      linkAmigo = `${location.origin}${location.pathname}#${c}`;
      $('mandar').disabled = false;
    });
  }
}
function conElAmigo(como) {
  camino = como;
  elegir(CON_AMIGO);
  avanzar();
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
alTocar('bAmigo', () => ir('modo'));
alTocar('mJuntos', () => conElAmigo('juntos'));
alTocar('mLejos', () => conElAmigo('lejos'));
alTocar('aceptar', avanzar);
alTocar('sinCelu', () => {
  sinCelu = true;
  avanzar();
});
for (const b of document.querySelectorAll('[data-volver]')) b.addEventListener('click', volver);
alTocar('mandar', async () => {
  await invitar($('mandar'), linkAmigo, 'a la esgrima', $('notaLink'));
  $('esperando').hidden = false;
});
alTocar('jugar', () => {
  sonido.arrancar();
  if (camino !== 'lejos' && camino !== 'visita') return empezar();
  // Far apart, nobody starts until both say so.
  ir('espera');
  listos.yo = true;
  if (invitacion) visita.ordenar();
  else revisarPaso();
});
alTocar('otra', empezar);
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
  ir('invitado');
  visita.entrar();
} else {
  elegir(0);
  // The home page's "with a friend" lands here.
  ir(new URLSearchParams(location.search).has('amigo') ? 'modo' : 'inicio');
  const enCelu = matchMedia('(pointer: coarse) and (max-width: 860px)').matches;
  reto.recibir(jugarContra, enCelu ? 'Este juego es para la compu. Abrí este link ahí.' : '');
}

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
