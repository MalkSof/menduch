// The computer's side: shows the match, listens to the phones and tells them what happened.
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { invitar } from '../comun/invitar.js';
import { Buscador, leerOnline, linkOnline } from '../comun/online.js';
import { Duelos } from '../juntos/duelos.js';
import { lugarDe } from '../juntos/juegos.js';
import { Sala } from '../juntos/sala.js';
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
const reto = new Reto('ping-pong');
const DIFICIL = ['Fácil', 'Normal', 'Difícil'];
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
/** Against somebody they do not know: `rival` is the animal that stands for that person. */
const online = leerOnline();
const extrano = online && (invitacion || online.mesa) ? online.rival : null;
// A phone opening this page: the screen itself can be tapped, it does not need a second one.
const esCelu = matchMedia('(pointer: coarse) and (max-width: 860px)').matches;
let rival = Math.min(CON_AMIGO - 1, Math.max(0, Number(leer('rival')) || 0));
const relojes = {};
let partido = null;
let pausado = false;
let partidas = 0;
let primero = 'yo';

const enCurso = () => !!partido && partido.fase !== 'fin';
const conAmigo = () => !!invitacion || rival === CON_AMIGO;
/** The ring that closes on the ball: everybody has it but whoever chose the hard rival. */
const conAro = () => conAmigo() || rival < 2;
/** Two people in front of this screen. */
const juntos = () =>
  !!duelos || (!invitacion && rival === CON_AMIGO && !!mandos.rival?.par && !mandos.rival.remoto);

// ---------------------------------------------------------------- controllers
const paginaCelu = new URL('control.html', location.href);
paginaCelu.search = paginaCelu.hash = '';
const mandos = {};
let duelos = null; // several people taking turns in front of this screen (/juntos/)
let linkAmigo = '';

function crearMando(quien, qr, codigo) {
  // Against a stranger this phone may play on either side, and has to find the same place again.
  const m = new Mando(extrano ? 'yo' : quien, {
    cambio: () => cambioMando(quien),
    golpe: (g) => golpe(quien, g),
    orden: ordenar,
    codigo: (c) => {
      dibujarQR($(qr), `${paginaCelu.href}#${c}`);
      $(qr).hidden = false;
      codigo(c);
    },
    error: avisar,
  });
  mandos[quien] = m;
  m.abrir();
}
/** The place of somebody who comes from the search: there is nothing to scan. */
function esperarExtrano() {
  const m = new Mando(
    'extrano',
    {
      cambio: cambioExtrano,
      golpe: (g) => golpe('rival', g),
      orden: ordenar,
      codigo: () => {},
      error: avisar,
    },
    true,
  );
  mandos.rival = m;
  m.abrir(online.mesa);
}
function cambioExtrano() {
  const m = mandos.rival;
  if (m.par && !m.remoto) return; // until it says that it is a computer there is nobody to play with
  if (!partido) {
    if (m.par) empezar();
    return;
  }
  $('otra').hidden = $('seguir').hidden = !m.par;
  if (partido.fase === 'fin') {
    if (!m.par) $('xFin').textContent = `${nombre('rival')} se fue.`;
  } else if (!m.par) {
    pausar(true, `${nombre('rival')} se desconectó. Esperá un momento o buscá otro rival.`);
  } else if (pausado) pausar(false);
}
function cambioMando(quien) {
  const m = mandos[quien];
  if (quien === soy && m?.par) {
    sinCelu = false;
    if (paso === 'celu') ir('probar');
  }
  pintarMenu();
  if (m?.par && pausado && lejos) $('xPausa').textContent = '¡Tu amigo volvió! Tocá Seguir.';
  if (!m || m.par) return avisar('');
  const t = quien === soy ? 'Se desconectó el celu.' : 'Se desconectó tu amigo.';
  if (invitacion || !partido) avisar(t);
  else if (!pausado) {
    let como = 'Tocá Conectar en el celu para volver.';
    if (quien !== soy) {
      como = lejos ? 'Esperalo un momento.' : 'Tiene que tocar Conectar otra vez.';
    }
    pausar(true, `${t} ${como}`);
  }
}

const ESTADO = { menu: 0, juego: 1, saque: 2, pausa: 3, fin: 4 };
function contar() {
  if (duelos && !enCurso()) return duelos.contar();
  const p = partido?.puntos ?? { yo: 0, rival: 0 };
  for (const quien of ['yo', 'rival']) {
    const m = mandos[quien];
    if (!m?.par) continue;
    if (m.remoto) {
      m.enlace.mandar(contarMarcha(partido, pausado, ultimo));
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
  duelos?.contar();
}
setInterval(() => {
  contar();
  if (invitacion || !enCurso() || pausado) return;
  for (const m of Object.values(mandos)) {
    if (m.par && performance.now() - m.visto > RESPIRO) {
      pausar(true, 'El celu no responde. Fijate que tenga la pantalla prendida.');
    }
  }
}, 120);

// ---------------------------------------------------------------- a friend's table
const espejo =
  invitacion && new Espejo((que, d) => (que === 'partida' ? otraPartida(d) : pasa(que, d)));
const visita =
  invitacion &&
  new Visita(
    invitacion,
    {
      llega: (d) => espejo.llega(d),
      error: avisar,
      cambio(hay) {
        if (extrano) {
          if (hay) return;
          espejo.nuevo(0);
          return seFue();
        }
        avisar(hay ? '' : 'Tu amigo se fue. Esperá un momento');
        if (hay) return;
        espejo.nuevo(0); // if they come back to the same match, it opens again
        salir();
      },
    },
    !!extrano,
  );
let miGolpe = null; // the last stroke made here, to say how it was once it touches the ball

function otraPartida({ partida }) {
  if (partida) abrirMesa(espejo);
  else if (extrano) seFue();
  else salir();
}

// ---------------------------------------------------------------- strokes
function golpe(quien, g) {
  escena.golpeo(quien, g);
  if (!partido) {
    prender(quien === 'yo' ? 'lYo' : 'lRival');
    if (quien !== soy) return;
    $('medidor').firstElementChild.style.width = `${Math.round(8 + g.fuerza * 92)}%`;
    $('lectura').textContent = g.fuerza > 0.6 ? '¡Eso! ¡Qué fuerte!' : '¡Muy bien! Así se pega.';
    return;
  }
  if (invitacion) {
    const dif = espejo.medir(g.edad);
    const margen = AMIGO.margen * (dif < 0 ? TEMPRANO : TARDE);
    miGolpe = { ...g, dif, calidad: 1 - Math.abs(dif) / margen };
    visita.golpe(miGolpe);
  } else if (!pausado) partido.golpear(g, quien);
}
/** Two phones, one screen: a swing lights up the side it plays on. */
function prender(id) {
  const texto = $(id).lastElementChild;
  $(id).classList.add('ve');
  texto.textContent = '¡Acá estás!';
  clearTimeout(relojes[id]);
  relojes[id] = setTimeout(() => {
    $(id).classList.remove('ve');
    texto.textContent = 'Juega de este lado';
  }, 900);
}
/** Without a phone: a click or the space bar is a middling stroke towards the right side. */
function golpeDeCompu() {
  if (!enCurso() || pausado || mandos[soy].par) return;
  const x = (soy === 'yo' ? 1 : -1) * (partido.xIdeal ?? 1);
  golpe(soy, { fuerza: 0.35 + Math.random() * 0.25, efecto: 0, lado: Math.sign(x) || 1, edad: 0 });
}

// ---------------------------------------------------------------- the match
function mostrar(id, texto, ms) {
  $(id).textContent = texto;
  $(id).classList.add('ve');
  clearTimeout(relojes[id]);
  relojes[id] = setTimeout(() => $(id).classList.remove('ve'), ms);
}
const PERDISTE = {
  afuera: '¡Se fue afuera!',
  temprano: '¡Muy pronto! Esperá un poquito',
  tarde: '¡Muy tarde! Pegale antes',
  pasó: '¡Se te pasó!',
};
const GANASTE = ['¡Punto tuyo!', '¡Muy bien!', '¡Qué golpe!', '¡Adentro!'];
function nombre(quien) {
  if (duelos) return duelos.nombre(quien);
  if (extrano && quien !== soy) return extrano.nombre;
  if (juntos()) return quien === 'yo' ? 'Jugador 1' : 'Jugador 2';
  if (quien === soy) return 'Vos';
  return invitacion ? 'Tu amigo' : OPCIONES[rival].nombre;
}

function comentar({ fuerza, efecto, calidad, dif }) {
  let t = '¡Justo!';
  if (calidad <= 0.72) t = dif < 0 ? 'Un poquito antes de tiempo' : 'Un poquito tarde';
  else if (efecto > 0.4 || efecto < -0.4) t = '¡Justo y con efecto!';
  else if (fuerza > 0.75) t = '¡Justo y con todo!';
  mostrar('golpe', t, 900);
}
/** How to hit without being told in words what the phone is for. */
const como = () => {
  if (mandos[soy].par) return 'mové el celu';
  return esCelu ? 'tocá la pantalla' : 'tocá la barra espaciadora';
};
let aciertos = 0; // returns made since the page opened: the explanation goes away once it is learnt
function explicar() {
  if (aciertos >= 3 || !conAro()) return;
  mostrar('golpe', `Cuando el círculo llega a la pelota, ${como()}`, 4000);
}
const PASA = {
  saque({ quien }) {
    pintarTantos();
    const mio = quien === soy && !juntos();
    mostrar(
      'cartel',
      mio ? `¡Sacás vos! ${como().replace(/^./, (l) => l.toUpperCase())}` : `Saca ${nombre(quien)}`,
      mio ? 60000 : 1600,
    );
    if (!mio) explicar();
  },
  pega(d) {
    $('cartel').classList.remove('ve');
    sonido.paleta(d.fuerza);
    mandos[d.quien]?.avisar(1, Math.round(18 + d.fuerza * 40));
    // Strokes with a phone already moved their paddle when they were made.
    if (!mandos[d.quien]?.par || mandos[d.quien].remoto) escena.golpeo(d.quien, d);
    if (juntos() || d.quien !== soy) {
      explicar();
      if (juntos()) aciertos++;
      return;
    }
    if (partido.peloteo !== 1) aciertos++;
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
    mostrar('cartel', t ?? `Punto de ${nombre(quien)}`, 1500);
  },
  fin({ gano }) {
    terminaPartida();
    const quien = gano ? 'yo' : 'rival';
    const mio = quien === soy;
    const p = partido.puntos;
    sonido.final(mio || juntos());
    if (duelos) return duelos.fin(quien, `${p[quien]} a ${p[otro(quien)]}`);
    $('tFin').textContent = mio && !juntos() ? '¡Ganaste!' : `Ganó ${nombre(quien)}`;
    $('xFin').textContent = `${p[quien]} a ${p[otro(quien)]}`;
    reto.fin(conAmigo() ? null : { marca: { yo: p.yo, rival: p.rival }, nivel: rival });
    $('fin').hidden = false;
    $('otra').focus();
  },
};
let ultimo = null; // the last point: the other screen says why it was lost too
function pasa(que, d) {
  if (que === 'punto') ultimo = d;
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
  empiezaPartida(conAmigo(), !!invitacion, !!extrano);
  clearTimeout(relojes.llega);
  partido = p;
  pausado = false;
  $('menu').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('juego').hidden = false;
  $('nYo').textContent = nombre(soy);
  $('nRival').textContent = extrano ? `${extrano.cara} ${extrano.nombre}` : nombre(otro(soy));
  escena.mirar(juntos() ? ['yo', 'rival'] : [soy]);
  document.body.classList.toggle('juntos', juntos());
}
function empezar() {
  sonido.arrancar();
  if (invitacion) return visita.ordenar();
  if (rival === CON_AMIGO && !mandos.rival?.par) return ir('amigo');
  jugarPartido(new Partido({ rival: OPCIONES[rival], primero }));
}
function jugarPartido(p) {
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
  if (duelos) return duelos.sala.volver();
  if (extrano) return location.assign(`${location.pathname}?online=otra`);
  partido = null;
  pausado = false;
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('menu').hidden = false;
  ir(invitacion ? 'invitado' : buscador.estado ? 'online' : 'inicio');
  document.body.classList.remove('juntos');
  escena.mirar([soy]);
  contar();
}
/** The phone's big button, with no match on: the same as the button on the screen. */
function avanzar() {
  if (partido || paso === 'rival' || paso === 'amigo') empezar();
  else if (paso === 'inicio') $('solo').click();
  else if (paso === 'probar') despuesDelCelu();
}
/** The big button of any of the controllers. */
function ordenar() {
  if (buscador.estado === 'hay') buscador.aceptar();
  else if (paso === 'online' && !partido) return;
  else if (invitacion) visita.ordenar();
  else if (!enCurso()) avanzar();
  else pausar(!pausado);
}

// ---------------------------------------------------------------- menu
// One question at a time. Playing alone: rival, phone, try it. With a friend: where they are, phone,
// try it, their phone. What is already connected is skipped.
const PASOS = {
  inicio: 'pasoInicio',
  donde: 'pasoDonde',
  celu: 'pasoCelu',
  probar: 'pasoProbar',
  rival: 'pasoRival',
  amigo: 'pasoAmigo',
  invitado: 'pasoInvitado',
  visita: 'pasoVisita',
  online: 'pasoOnline',
};
let paso = 'inicio';
let sinCelu = false; // they chose to play with the keyboard or by tapping
let lejos = false; // the friend is at home, not in this room

function avisar(t) {
  $('aviso').textContent = t;
}
/** These come after the phone. */
const conCelu = (p) => p === 'amigo' || p === 'visita' || (p === 'online' && !extrano);
const listo = () => mandos[soy]?.par || sinCelu;
function ir(p) {
  paso = conCelu(p) && !listo() ? 'celu' : p;
  pintarMenu();
  $('menu').scrollTop = 0;
}
/** The phone is in the hand, or they do not want one. */
function despuesDelCelu() {
  if (invitacion) ir('visita');
  else if (aOnline) buscarRival();
  else if (rival === CON_AMIGO) ir('amigo');
  else empezar();
}
function pintarMenu() {
  const mio = mandos[soy]?.par;
  if (!mio && (paso === 'probar' || (conCelu(paso) && !listo()))) paso = 'celu';
  for (const [p, id] of Object.entries(PASOS)) $(id).hidden = p !== paso;
  $('atras').hidden = paso === 'inicio' || !!invitacion || !!extrano;
  $('links').hidden = paso !== 'inicio';
  $('menu').classList.toggle('chico', paso !== 'inicio');
  $('siguiente').textContent = conAmigo() || aOnline ? 'Seguir' : 'Jugar';
  const amigo = !!mandos.rival?.par && !invitacion;
  const alLado = amigo && !mandos.rival.remoto;
  let t = lejos ? 'Mandale el link a tu amigo' : 'Ahora el celu de tu amigo';
  if (amigo) t = '¡Ya están los dos!';
  $('tAmigo').textContent = t;
  $('faltaAca').hidden = amigo || lejos;
  $('faltaLejos').hidden = amigo || !lejos;
  $('esperando').hidden = amigo;
  $('lados').hidden = !alLado;
  $('pruebenLados').hidden = !alLado || !mio;
  $('jugar').hidden = !amigo;
}
function elegir(i) {
  rival = i;
  if (i !== CON_AMIGO) guardar('rival', i);
  escena.vestir(i);
  if (i === CON_AMIGO && !mandos.rival) {
    crearMando('rival', 'qrAmigo', (c) => {
      linkAmigo = `${location.origin}${location.pathname}#${c}`;
      $('mandar').disabled = false;
    });
  }
}
function conAmigoEn(casa) {
  lejos = casa;
  ir('amigo');
}
/** Two people do not fit in front of a phone: there the friend is always at home. */
function preguntarDonde() {
  if (esCelu) conAmigoEn(true);
  else ir('donde');
}
RIVALES.forEach((r, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.innerHTML = `<b>${DIFICIL[i]}</b>${r.nombre}`;
  b.addEventListener('click', () => jugarContra(i));
  $('rivales').append(b);
});

// ---------------------------------------------------------------- online, against somebody unknown
let aOnline = false; // they chose it: after the phone comes the search
const ONLINE = {
  busca: {
    t: 'Buscando rival…',
    x: 'Ahora no hay nadie esperando. Quedate acá: te avisamos cuando llegue alguien.',
  },
  hay: { t: '¡Llegó un rival!', x: 'Es una persona, igual que vos.', b: 'Jugar' },
  espera: { t: '¡Ya casi!', x: 'Falta que tu rival toque Jugar.' },
  dormido: { t: '¿Seguís ahí?', x: 'Vino un rival y no tocaste Jugar.', b: 'Buscar otra vez' },
  va: { t: '¡A jugar!', x: 'Ya empieza el partido.' },
  seFue: { t: 'Tu rival se fue', x: 'Podés buscar a otra persona.', b: 'Buscar otro rival' },
};
let pantalla = 'busca';
function pintarOnline(cual) {
  pantalla = cual;
  const { t, x, b } = ONLINE[cual];
  $('tOnline').textContent = t;
  $('xOnline').textContent = x;
  $('siOnline').hidden = !b;
  $('siOnline').textContent = b ?? '';
  $('mientras').hidden = cual !== 'busca';
  $('caraOnline').textContent = cual === 'va' && extrano ? extrano.cara : '';
}
const buscador = new Buscador({
  juego: 'ping-pong',
  mal: avisar,
  cambio(estado, mesa) {
    pintarOnline(estado);
    $('buscando').hidden = estado !== 'busca';
    if (estado === 'va') return location.assign(linkOnline(mesa));
    if (estado === 'hay') {
      sonido.punto(true);
      mandos[soy]?.avisar(2, 200);
    }
    // They were playing the machine meanwhile: it stops, and they are asked.
    if (estado === 'hay' && partido) {
      if (enCurso()) mostrarPausa(true, '');
      $('pausa').hidden = true;
      $('xLlego').textContent = 'Es una persona. El partido con la máquina termina acá.';
      $('siLlego').hidden = $('noLlego').hidden = false;
      $('llego').hidden = false;
      $('siLlego').focus();
    } else if (estado === 'espera') {
      $('xLlego').textContent = ONLINE.espera.x;
      $('siLlego').hidden = $('noLlego').hidden = true;
    } else cerrarLlego();
  },
});
/** The offer went away: back to the machine, which was left stopped. */
function cerrarLlego() {
  if ($('llego').hidden) return;
  $('llego').hidden = true;
  if (enCurso()) mostrarPausa(true, 'Ese rival se fue. Seguí con la máquina.');
}
function buscarRival() {
  aOnline = true;
  ir('online');
  if (paso !== 'online') return;
  buscador.buscar();
}
/** The person on the other side left, or never came. */
function seFue() {
  partido = null;
  pausado = false;
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('menu').hidden = false;
  avisar('');
  ir('online');
  pintarOnline('seFue');
}
function noBuscar() {
  aOnline = false;
  buscador.dejar();
  $('buscando').hidden = true;
}
alTocar('bOnline', () => {
  elegir(Math.min(CON_AMIGO - 1, Math.max(0, Number(leer('rival')) || 0)));
  aOnline = true;
  if (listo()) buscarRival();
  else ir('celu');
});
alTocar('siOnline', () => {
  if (extrano) location.assign(`${location.pathname}?online=otra`);
  else if (pantalla === 'hay') buscador.aceptar();
  else buscarRival();
});
alTocar('mientras', empezar);
alTocar('siLlego', () => buscador.aceptar());
alTocar('noLlego', () => {
  noBuscar();
  $('llego').hidden = true;
  if (enCurso()) mostrarPausa(true, 'Listo, seguís con la máquina.');
});

function jugarContra(i) {
  elegir(i);
  if (listo()) empezar();
  else ir('celu');
}
alTocar('solo', () => {
  elegir(Math.min(CON_AMIGO - 1, Math.max(0, Number(leer('rival')) || 0)));
  ir('rival');
});
alTocar('conUnAmigo', () => {
  elegir(CON_AMIGO);
  preguntarDonde();
});
alTocar('aca', () => conAmigoEn(false));
alTocar('lejos', () => conAmigoEn(true));
alTocar('sinCelu', () => {
  sinCelu = true;
  despuesDelCelu();
});
alTocar('siguiente', despuesDelCelu);
alTocar('aceptar', () => ir('visita'));
alTocar('atras', () => {
  sinCelu = false;
  if (aOnline) {
    noBuscar();
    ir('inicio');
  } else if (paso === 'rival' || paso === 'donde') ir('inicio');
  else if (rival === CON_AMIGO) ir(esCelu ? 'inicio' : 'donde');
  else ir('rival');
});
alTocar('mandar', () => invitar($('mandar'), linkAmigo, 'al ping pong', $('linkAmigo')));
for (const id of ['jugar', 'otra']) alTocar(id, empezar);
for (const id of ['salir', 'salir2']) {
  alTocar(id, () => (invitacion && !extrano ? location.assign(location.pathname) : salir()));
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

$('link').textContent = (paginaCelu.host + paginaCelu.pathname).replace(/^www\./, '');
if (esCelu) {
  // This phone is the screen: nothing to point at, the way in is to tap.
  document.body.classList.add('esCelu');
  $('bajada').textContent = 'Tocá la pantalla para pegarle.';
  $('tCelu').textContent = 'Para pegarle, tocá la pantalla';
  $('sinCelu').textContent = 'Jugar';
  $('sinCelu').className = 'boton';
}
/** From `/juntos/`: the phones are already here, and there is no menu. */
function jugarJuntos() {
  rival = CON_AMIGO;
  escena.vestir(CON_AMIGO);
  escena.mirar(['yo', 'rival']);
  $('menu').hidden = true;
  $('salir').textContent = 'Elegir otro juego';
  duelos = new Duelos(lugarDe('ping-pong'), {
    Mando,
    mandos,
    golpe,
    orden: ordenar,
    pausar: (t) => pausar(true, t),
    volvio: (t) => pausado && ($('xPausa').textContent = t),
    enJuego: enCurso,
    regla: (varios) => (varios ? 'A 5 puntos. El que gana se queda.' : 'A 11 puntos.'),
    empezar(varios) {
      sonido.arrancar();
      // Short when others wait: whoever gets to 5 wins, with no need to be two ahead.
      const corto = varios && { meta: 5, ventaja: 1 };
      jugarPartido(new Partido({ rival: AMIGO, primero, ...corto }));
    },
  });
}
const enSala = !invitacion && Sala.sigue();
if (!enSala) crearMando(soy, 'qr', (c) => ($('codigo').textContent = c));
if (extrano) {
  // Both said yes a moment ago: nothing else to touch.
  rival = CON_AMIGO;
  escena.vestir(CON_AMIGO);
  escena.mirar([soy]);
  for (const id of ['salir', 'salir2']) $(id).textContent = 'Buscar otro rival';
  ir('online');
  pintarOnline('va');
  relojes.llega = setTimeout(seFue, 20000);
  if (invitacion) visita.entrar();
  else esperarExtrano();
} else if (enSala) jugarJuntos();
else if (invitacion) {
  escena.vestir(CON_AMIGO);
  escena.mirar(['rival']);
  ir('invitado');
  visita.entrar();
} else {
  escena.vestir(rival);
  // The home page's "play with a friend" lands on that question.
  const amigo = new URLSearchParams(location.search).has('amigo');
  if (amigo) elegir(CON_AMIGO);
  if (amigo) preguntarDonde();
  else if (online) {
    // Back from a match: they already know how they play, and a phone comes back on its own.
    sinCelu = online.otra;
    $('bOnline').click();
  } else ir('inicio');
  reto.recibir(jugarContra);
}

/** Nobody is kept waiting by a stranger who does not serve: after a while the ball is served. */
let quieto = 0;
function sacarPorEllos(dt) {
  if (!partido || pausado || partido.fase !== 'saque') return void (quieto = 0);
  quieto += dt;
  if (quieto < 20) return;
  quieto = 0;
  golpe(partido.saca, { fuerza: 0.4, efecto: 0, lado: 0, edad: 0, dif: 0 });
}

let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  if (invitacion && partido && espejo.pausado !== pausado) mostrarPausa(espejo.pausado, '');
  if (partido && !pausado) partido.avanzar(dt);
  if (extrano && !invitacion) sacarPorEllos(dt);
  const arriba = { yo: mandos.yo?.arriba, rival: mandos.rival?.arriba };
  escena.dibujar(dt, partido, arriba, conAro());
}
requestAnimationFrame(cuadro);
