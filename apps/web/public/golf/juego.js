// The computer's side: shows the round, listens to the phone and tells it what happened.
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { empiezaPartida, terminaPartida } from '../comun/cuenta.js';
import { Reto } from '../comun/reto.js';
import { Video } from '../comun/video.js';
import { invitar } from '../comun/invitar.js';
import { lugarDe } from '../juntos/juegos.js';
import { Panel } from '../juntos/panel.js';
import { Sala } from '../juntos/sala.js';
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Cuerpo } from './cuerpo.js';
import { Escena } from './escena.js';
import { CANCHA, PAR } from './hoyos.js';
import { Mando } from './mando.js';
import { Distancia } from './distancia.js';
import { Partido, nombrePuntaje } from './partido.js';
import { Sonido } from './sonido.js';
import { ATRAS, LISTO, TOPE, fuerzaDe } from './swing.js';

const $ = (id) => document.getElementById(id);
const alTocar = (id, f) => $(id).addEventListener('click', f);
const leer = (k) => {
  try {
    return localStorage.getItem(`golf-${k}`);
  } catch {
    return null;
  }
};
const guardar = (k, v) => {
  try {
    localStorage.setItem(`golf-${k}`, v);
  } catch {
    // Private windows: it just is not remembered.
  }
};
const RESPIRO = 1500; // ms without news from the phone before the round stops
const PRUEBA = 0.6; // the mark in the menu, as a share of a full swing
const LEVANTAR = 900; // ms with a hand up to go on, for whoever is far from the keys
const CARGA = 1.5; // seconds holding the key for a full swing

// The club house has its name painted on, so the letters have to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
escena.poner(CANCHA[0]);
const sonido = new Sonido();
// An invitation: the address carries the code of the friend's game.
const invitacion = /^#([a-z]{6})$/i.exec(location.hash)?.[1].toUpperCase() ?? null;
/** 'solo', 'aca' (passing one phone), 'lejos' (each one at home) or 'sala' (a phone each, here). */
let modo = 'solo';
let jugadores = 2;
const soy = invitacion ? 1 : 0;
let partido = null;
let pausado = false;
/** The swing with the key or the finger: how full it is, and what is left of the way down. */
const mano = { carga: null, baja: null };

const reto = new Reto('golf');
const enCurso = () => !!partido && partido.fase !== 'fin';
const lejos = () => modo === 'lejos' && !!partido;
/** Whether the stroke is made here. */
const meToca = () => !lejos() || partido.turno === soy;
const corto = () => !!partido?.palo.corto;
const tope = () => (corto() ? TOPE.corto : TOPE.largo);

// ---------------------------------------------------------------- the phone
const paginaCelu = new URL('control.html', location.href);
paginaCelu.search = paginaCelu.hash = '';
let mando = new Mando({
  cambio() {
    alCambiarMando();
    if (mando.par) {
      $('aviso').textContent = '';
      if (pausado && porCorte) pausar(false);
    } else if (enCurso()) {
      if (!pausado) cortado('Tu celu se fue. Tocá Conectar en el celu.');
    } else $('aviso').textContent = 'Tu celu se fue. Abrí el dibujo otra vez.';
  },
  golpe: ({ atras, desvio }) => golpe(fuerzaDe(atras, corto()), desvio),
  orden: ordenar,
  mira: (n) => apuntar(n),
  codigo(c) {
    dibujarQR($('qr'), `${paginaCelu.href}#${c}`);
    $('codigo').textContent = c;
  },
  error: (t) => ($('aviso').textContent = t),
});
let porCorte = false;

// ---------------------------------------------------------------- the camera: your body swings
let camara = null;
let visto = null; // the last body, to draw it
let pruebas = 0; // swings tried before the round
let listoYa = 0; // the round begins in a moment
let finDesde = 0;
const conCamara = () => !!camara && camara.fase !== 'apagada';
const cuerpo = new Cuerpo(({ fuerza }) => {
  if (paso === 'camara' && !partido) probarCuerpo(fuerza);
  else if (partido) golpe(fuerza, (Math.random() - 0.5) * 0.3);
});
function prender(conCelu) {
  sonido.arrancar();
  cuerpo.borrar();
  visto = null;
  pruebas = listoYa = 0;
  ir('camara');
  camara ??= new Camara({ cuerpo: llegaCuerpo, estado: cambiaCamara });
  void (conCelu ? camara.conCelu() : camara.prenderAca());
}
function apagarCamara() {
  clearTimeout(listoYa);
  if (conCamara()) camara.apagar();
}
function cambiaCamara({ fase, error, texto }) {
  if (error) {
    // There is always a way without the camera.
    if (partido || paso !== 'camara') return;
    volver();
    $('aviso').textContent = texto;
    return;
  }
  if (paso !== 'camara') return;
  $('verCamara').hidden = fase !== 'lista';
  $('enlace').hidden = fase !== 'esperando' || !camara.link;
  if (fase === 'pidiendo') decir('Prendiendo la cámara');
  else if (fase === 'cargando') decir('Ya casi', 'La primera vez tarda un ratito.');
  else if (fase === 'esperando' && camara.link) {
    dibujarQR($('qrCamara'), camara.link);
    decir('Apuntá la cámara del celu acá', 'Después dejalo parado, mirándote.');
  } else if (fase === 'esperando') decir('Ya casi');
}
function decir(titulo, detalle = '') {
  poner('tCamara', titulo);
  poner('xCamara', detalle);
}
function llegaCuerpo(c) {
  visto = c;
  const antes = cuerpo.fase;
  const falto = cuerpo.fuerza;
  cuerpo.corto = corto();
  cuerpo.muestra(c);
  const puede = paso === 'camara' || (partido?.fase === 'pega' && meToca() && !pausado);
  if (puede && cuerpo.fase === LISTO && antes !== LISTO) sonido.listo();
  const marca = (partido?.ideal ?? PRUEBA) - 0.04;
  if (puede && cuerpo.fase === ATRAS && falto < marca && cuerpo.fuerza >= marca) sonido.marca();
  retratar();
  if (!partido || cuerpo.arribaHace(c.t) < LEVANTAR) return;
  // A hand up does what the big button does.
  if (pausado) pausar(false);
  else if (partido.fase === 'pase') partido.seguir();
  else if (partido.fase === 'fin' && c.t - finDesde > 2500 && !video.viendo) {
    if (modo !== 'lejos' || (amigo.par && !amigo.c.listo)) empezar();
  } else return;
  cuerpo.desde = 0;
}
/** What the camera sees, like in a mirror. A phone sends no picture: only the figure. */
function retratar() {
  const lienzo = partido ? $('mini') : $('espejo');
  const ancho = Math.round(lienzo.height * (visto.ancho || 4 / 3));
  if (lienzo.width !== ancho) lienzo.width = ancho;
  const { width: w, height: h } = lienzo;
  const x = lienzo.getContext('2d');
  x.clearRect(0, 0, w, h);
  if (camara?.video.srcObject) {
    x.save();
    x.scale(-1, 1);
    x.drawImage(camara.video, -w, 0, w, h);
    x.restore();
  }
  dibujarCuerpo(lienzo, visto);
}
/** What to do now, said to somebody who is two steps away. */
function guia(ideal) {
  if (performance.now() - cuerpo.visto > 700 || cuerpo.falta === 'nadie')
    return 'No te veo. Ponete frente a la cámara';
  if (cuerpo.falta) return 'Alejate un paso';
  if (cuerpo.fase === ATRAS) return cuerpo.fuerza < ideal - 0.06 ? 'Más atrás' : '¡Ahí! Pegale';
  if (cuerpo.fase === LISTO) return 'Llevá las manos a un costado, hasta la estrella';
  return 'Juntá las manos abajo y quedate quieto';
}
function probarCuerpo(fuerza) {
  if (listoYa) return;
  golpe(fuerza, 0);
  pruebas++;
  const e = fuerza - PRUEBA;
  // Nobody is kept here: the second one is good enough.
  const sale = Math.abs(e) <= 0.1 || pruebas > 1;
  let t = '¡Muy bien!';
  if (!sale) t = e > 0 ? 'Te pasaste de la estrella' : 'No llegaste a la estrella';
  decir(t, sale ? 'Ahora empieza el juego.' : 'Probá otra vez.');
  if (sale) listoYa = setTimeout(seguir, 1700);
}
function cortado(motivo) {
  pausar(true, motivo);
  porCorte = true;
}

const ESTADO = {
  menu: 0,
  pega: 1,
  mira: 2,
  pausa: 3,
  fin: 4,
  pase: 5,
  vista: 6,
  ajeno: 7,
  otro: 8,
  sala: 9,
};
function contar() {
  if (sala) return contarSala();
  let e = ESTADO.menu;
  if (partido) e = ESTADO[partido.fase] ?? ESTADO.mira;
  if (partido?.fase === 'pega' && !meToca()) e = ESTADO.ajeno;
  if (pausado) e = ESTADO.pausa;
  mando.contar(
    e,
    corto(),
    (partido ? partido.ideal : PRUEBA) * tope(),
    partido?.varios && !lejos() ? partido.turno + 1 : 0,
    partido?.golpes ?? 0,
  );
}
setInterval(() => {
  contar();
  if (enCurso() && !pausado && mando.par && performance.now() - mando.visto > RESPIRO) {
    cortado('Prendé la pantalla de tu celu.');
  }
}, 100);

// ---------------------------------------------------------------- several people here, a phone each
let sala = null;
let panel = null;
let juegan = []; // the seats that play this round, in order
const suTurno = (i) => partido?.fase === 'pega' && juegan[partido.turno] === i;
/** From `/juntos/`: the phones are already here, and there is no menu. */
function abrirSala() {
  modo = 'sala';
  $('salir').textContent = $('salir2').textContent = 'Elegir otro juego';
  sala = new Sala(lugarDe('golf'), {
    crear: (i) =>
      new Mando({
        cambio: () => cambioSala(i),
        golpe: ({ atras, desvio }) => suTurno(i) && golpe(fuerzaDe(atras, corto()), desvio),
        orden: () => (panel.abierto ? panel.jugar() : juegan.includes(i) && ordenar()),
        mira: (n) => suTurno(i) && apuntar(n),
        codigo: () => {},
        error: () => {},
      }),
  });
  panel = new Panel(sala);
  sala.abrir();
  esperarSala();
}
function cambioSala(i) {
  const esta = sala.mandos[i].par;
  if (esta) {
    sala.recibir(i);
    sala.ubicar();
  }
  if (panel.abierto) return esperarSala();
  if (sala.mandos[i] !== mando || !enCurso()) return;
  if (esta && pausado && porCorte) pausar(false);
  else if (!esta && !pausado) cortado(`Se fue ${sala.nombre(i)}. Que mire su celu.`);
}
/** Everybody says they are ready with their phone, and then the round starts. */
function esperarSala() {
  const { presentes } = sala;
  const todos = [...new Set([...sala.jugadores, ...presentes])].toSorted((a, b) => a - b);
  const faltan = todos.filter((i) => !presentes.includes(i));
  $('fin').hidden = true;
  panel.mostrar({
    titulo: faltan.length ? '¿Están listos?' : '¡Están todos!',
    texto: 'Un golpe cada uno. Gana el que hace menos golpes.',
    fichas: todos.map((i) => ({
      i,
      dice: presentes.includes(i) ? '¡Listo!' : 'Tocá Listo en tu celu',
      clase: presentes.includes(i) ? '' : 'falta',
    })),
    boton: presentes.length ? (faltan.length ? 'Jugar los que están' : 'Jugar') : 'Esperando…',
    puede: presentes.length > 0,
    alJugar() {
      juegan = presentes;
      sala.jugadores = presentes;
      mando = sala.mandos[juegan[0]];
      panel.cerrar();
      abrirPartido();
    },
  });
}
function contarSala() {
  sala.mandos.forEach((m, i) => {
    const j = juegan.indexOf(i);
    let e = ESTADO.otro;
    if (panel.abierto) e = ESTADO.sala;
    else if (partido?.fase === 'fin') e = ESTADO.fin;
    else if (partido && pausado) e = ESTADO.pausa;
    else if (partido && partido.fase !== 'pega') e = ESTADO[partido.fase] ?? ESTADO.mira;
    else if (partido && partido.turno === j) e = ESTADO.pega;
    const suyo = partido?.turno === j;
    m.contar(e, corto(), (partido?.ideal ?? PRUEBA) * tope(), 0, suyo ? partido.golpes : 0);
  });
}

// ---------------------------------------------------------------- a friend who is somewhere else
let amigo = null;
let hechos = 0; // shots of the list already shown here
let linkAmigo = '';
function abrirDistancia() {
  amigo = new Distancia(invitacion, {
    cambio() {
      if (amigo.par && paso === 'mandar') ir('como', true);
      decirEspera();
    },
    llega: llegaAmigo,
    codigo(c) {
      linkAmigo = `${location.origin}${location.pathname}#${c}`;
      $('mandar').disabled = false;
    },
    error(t) {
      if (invitacion && t) poner('estadoEspera', t);
      else $('aviso').textContent = t;
    },
  });
  amigo.abrir();
}
function decirEspera() {
  if (partido?.fase === 'fin') poner('otra', amigo.par ? 'Jugar otra vez' : 'Tu amigo se fue');
  poner('estadoEspera', amigo.par ? 'Esperando a tu amigo' : 'Tu amigo se fue. Esperá un momento');
}
function llegaAmigo() {
  const { c } = amigo;
  if (!c.suyo) return;
  if (!invitacion) {
    // Whoever invited starts the round, once both have said they are ready.
    if (c.listo && c.suyo.listo && c.suyo.partida === c.partida && !enCurso()) {
      c.empezar(++rondas);
      abrirPartido();
    }
    return;
  }
  if (c.suyo.partida === c.partida) return;
  c.empezar(c.suyo.partida);
  if (c.partida) abrirPartido();
  else {
    salir();
    ir('esperar', true);
  }
}
let rondas = 0;
const alDia = () => hechos === amigo.c.tiros.length && !amigo.c.falta;
/** Shows the shots that came from the other side; those from long ago, all at once. */
function repetir() {
  if (!lejos() || pausado) return;
  const { tiros, suyo } = amigo.c;
  if (tiros.length - hechos > 1) {
    partido.avisar = () => {};
    while (hechos < tiros.length - 1) {
      if (partido.fase !== 'pega') partido.avanzar(60);
      else partido.repetir(tiros[hechos++]);
    }
    while (partido.fase !== 'pega') partido.avanzar(60);
    partido.avisar = pasa;
    escena.vestir(partido.turno);
    pasa('pega');
  }
  if (partido.fase !== 'pega') return;
  if (hechos < tiros.length) {
    partido.repetir(tiros[hechos++]);
    escena.golfista.golpear();
    sonido.golpe(partido.ultimo.fuerza, corto());
  } else if (!meToca() && suyo && suyo.mira !== partido.mira)
    partido.apuntar(suyo.mira - partido.mira);
}

// ---------------------------------------------------------------- swings
function golpe(fuerza, desvio) {
  if (!partido) {
    if (sala) return;
    escena.golfista.golpear();
    sonido.golpe(fuerza, false);
    mando.avisar(1, 40);
    const e = fuerza - PRUEBA;
    let t = '¡Perfecto! Ya podés jugar.';
    if (e > 0.08) t = 'Te pasaste de la estrella. Probá otra vez.';
    else if (e < -0.08) t = 'No llegaste a la estrella. Probá otra vez.';
    $('lectura').textContent = t;
    ultima = performance.now();
    return;
  }
  if (pausado || !meToca() || (lejos() && !alDia())) return;
  const tiro = partido.golpear({ fuerza, desvio });
  if (!tiro) return;
  if (lejos()) {
    hechos++;
    amigo.anotar(tiro);
  }
  escena.golfista.golpear();
  sonido.golpe(fuerza, corto());
  mando.avisar(1, Math.round(25 + fuerza * 40));
  contar();
}
let ultima = -1e9;
function apuntar(n) {
  if (partido?.fase === 'pega' && !pausado && meToca()) partido.apuntar(n);
}
function apretar() {
  if (!partido || pausado) return;
  if (partido.fase !== 'pega') partido.seguir();
  else if (meToca() && (sala || !mando.par) && mano.baja === null) mano.carga = 0;
}
function largar() {
  if (mano.carga === null) return;
  const f = mano.carga;
  mano.carga = null;
  // A tap is not a swing.
  if (f > 0.05) mano.baja = { f, t: 0 };
}
/** Moves the swing of the key, and says how far back the club is, in radians. */
function moverMano(dt) {
  if (partido?.fase !== 'pega' || pausado || !meToca()) {
    mano.carga = mano.baja = null;
    return 0;
  }
  if (mano.carga !== null) {
    mano.carga = Math.min(1, mano.carga + dt / CARGA);
    return mano.carga * tope();
  }
  if (mano.baja) {
    mano.baja.t += dt / 0.16;
    const { f, t } = mano.baja;
    if (t < 1) return f * tope() * (1 - t * t);
    mano.baja = null;
    golpe(f, (Math.random() - 0.5) * 0.3);
  }
  return 0;
}

// ---------------------------------------------------------------- the round
let reloj = 0;
function cartel(titulo, texto, ms) {
  $('cartel').firstElementChild.textContent = titulo;
  $('cartel').lastElementChild.textContent = texto;
  $('cartel').classList.add('ve');
  clearTimeout(reloj);
  if (ms) reloj = setTimeout(() => $('cartel').classList.remove('ve'), ms);
}
const sacarCartel = () => $('cartel').classList.remove('ve');
const metros = (m) => (m < 10 ? `${m.toFixed(1).replace('.', ',')} m` : `${Math.round(m)} m`);
const enLetras = (n) => (n === 1 ? '1 golpe' : `${n} golpes`);
function nombre(j) {
  if (sala) return sala.nombre(juegan[j]);
  if (!lejos()) return `Jugador ${j + 1}`;
  return j === soy ? 'Vos' : 'Tu amigo';
}

const PASA = {
  pase() {
    escena.cortar();
    let como = mando.par ? 'Pasale el celu' : 'Tocá la pantalla o la barra';
    if (conCamara()) como = 'Ponete frente a la cámara y levantá una mano';
    cartel(`Juega ${nombre(partido.turno).toLowerCase()}`, como, 0);
    escena.vestir(partido.turno);
  },
  vista() {
    const h = partido.hoyo;
    escena.vestir(partido.turno);
    cartel(`Hoyo ${partido.n + 1}`, `La meta: meterla en ${h.par} golpes`, 3300);
  },
  pega() {
    sacarCartel();
    cuerpo.soltar();
    escena.vestir(partido.turno);
    const clave = `${partido.n} ${partido.turno}`;
    if (vieja !== clave || partido.golpes === 0) escena.cortar();
    if (lejos() && vieja !== clave) cartel(meToca() ? '¡Te toca!' : 'Le toca a tu amigo', '', 1500);
    if (sala) {
      mando = sala.mandos[juegan[partido.turno]];
      if (!mando.par) cortado(`Se fue ${nombre(partido.turno)}. Que mire su celu.`);
      else if (juegan.length > 1 && vieja !== clave) {
        cartel(`${sala.cara(juegan[partido.turno])} ${nombre(partido.turno)}`, '¡Te toca!', 1800);
      }
    }
    vieja = clave;
  },
  vuela: sacarCartel,
  toca({ tipo, suelo }) {
    sonido[tipo](suelo);
    if (tipo === 'agua') cartel('¡Al agua!', 'Cuenta un golpe más. Se tira otra vez', 2600);
    if (tipo === 'afuera')
      cartel('Se fue de la cancha', 'Cuenta un golpe más. Se tira otra vez', 2600);
    if (tipo === 'agua' || tipo === 'afuera') mando.avisar(3, 0);
    if (tipo === 'hoyo') {
      mando.avisar(2, 0);
      video.jugada(3);
    }
  },
  queda() {
    if (partido.tiro.fin !== 'quieta') return;
    const donde = { green: '¡Muy cerca!', arena: 'En la arena', pasto: 'En el pasto alto' };
    let t = donde[partido.apoyo] ?? '¡Buen tiro!';
    if (partido.ultimo.desvio > 0.25) t = 'Se te fue a la derecha';
    else if (partido.ultimo.desvio < -0.25) t = 'Se te fue a la izquierda';
    video.jugada(1);
    cartel(t, `Faltan ${metros(partido.alHoyo)}`, 1500);
  },
  hoyado() {
    const { golpes, hoyo, turno, levanta, alterna } = partido;
    const quien = alterna ? `${nombre(turno)}: ` : '';
    if (levanta) cartel('Pasamos al que sigue', `${quien}${enLetras(golpes)} es el máximo`, 2900);
    else {
      const texto = `${quien}${enLetras(golpes)}. La meta era ${hoyo.par}`;
      cartel(nombrePuntaje(golpes, hoyo.par), texto, 2900);
    }
  },
  fin() {
    terminaPartida();
    sacarCartel();
    const total = partido.total(0);
    if (partido.varios) {
      const g = partido.ganadores();
      let t = '¡Empataron!';
      if (g.length === 1) {
        t = lejos() && g[0] === soy ? '¡Ganaste!' : `Ganó ${nombre(g[0]).toLowerCase()}`;
        if (sala) t = `¡Ganó ${nombre(g[0])}!`;
      }
      $('tFin').textContent = t;
      $('xFin').textContent = 'Gana el que hace menos golpes.';
    } else {
      const record = Number(leer('record')) || Infinity;
      const nuevo = total < record;
      $('tFin').textContent = nuevo && record < Infinity ? '¡Nuevo récord!' : `¡${total} golpes!`;
      if (nuevo) guardar('record', total);
      $('xFin').textContent = nuevo
        ? `La meta era ${PAR}. La próxima, tratá de hacer menos.`
        : `La meta era ${PAR}. Tu récord es ${record}.`;
    }
    pintarTarjeta();
    reto.fin(partido.varios ? null : { marca: { golpes: total }, nivel: 0 });
    sonido.final(!lejos() || partido.ganadores().includes(soy));
    $('manoFin').hidden = !conCamara();
    finDesde = performance.now();
    void video.fin(reto);
    $('fin').hidden = false;
    $('otra').focus();
  },
};
let vieja = '';
function pasa(que, d) {
  PASA[que]?.(d);
  if (que !== 'toca') contar();
}
const fila = (celdas, tag = 'td') => {
  const tr = document.createElement('tr');
  for (const [t, clase] of celdas) {
    const c = document.createElement(tag);
    c.textContent = t;
    if (clase) c.className = clase;
    tr.append(c);
  }
  return tr;
};
function pintarTarjeta() {
  const { cancha } = partido;
  const meta = cancha.reduce((s, h) => s + h.par, 0);
  $('tarjeta').replaceChildren(
    fila([['Hoyo'], ...cancha.map((_, i) => [i + 1]), ['Total']], 'th'),
    fila([['Meta'], ...cancha.map((h) => [h.par]), [meta]]),
    ...partido.tarjeta.map((g, j) =>
      fila([
        [partido.varios ? nombre(j) : 'Vos'],
        ...g.map((n, i) => [n, n < cancha[i].par ? 'bien' : '']),
        [partido.total(j)],
      ]),
    ),
  );
}

function empezar() {
  sonido.arrancar();
  if (sala) return esperarSala();
  if (modo !== 'lejos') return abrirPartido();
  amigo.c.listo = true;
  poner('otra', 'Esperando a tu amigo');
  llegaAmigo();
}
function nuevoPartido() {
  if (modo === 'lejos') return new Partido({ jugadores: 2, alterna: true });
  if (modo !== 'sala') return new Partido({ jugadores: modo === 'aca' ? jugadores : 1 });
  // With many people, fewer holes: nobody should wait too long for a turn, or for the end.
  const cancha = juegan.length > 2 ? CANCHA.slice(0, 3) : CANCHA;
  return new Partido({ jugadores: juegan.length, alterna: true, cancha });
}
function abrirPartido() {
  empiezaPartida(modo === 'sala' ? juegan.length > 1 : modo !== 'solo', !!invitacion);
  const p = nuevoPartido();
  partido = p;
  hechos = 0;
  pausado = porCorte = false;
  vieja = '';
  $('menu').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('juego').hidden = false;
  poner('otra', 'Jugar otra vez');
  document.activeElement?.blur();
  $('mini').hidden = !conCamara();
  video.empieza(conCamara());
  // Only now: there was no round to show while it was being made.
  p.avisar = pasa;
  pasa(p.fase);
}
function pausar(si, motivo = '') {
  if (!enCurso()) return;
  pausado = si;
  porCorte = false;
  $('pausa').hidden = !si;
  $('xPausa').textContent = motivo || (conCamara() ? 'Para seguir, levantá una mano.' : '');
  if (si) $('seguir').focus();
  else document.activeElement?.blur();
  contar();
}
function salir() {
  if (sala) return sala.volver();
  if (!invitacion) amigo?.c.empezar(0);
  video.tirar();
  apagarCamara();
  partido = null;
  pausado = false;
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('menu').hidden = false;
  camino = [];
  ir('inicio', true);
  escena.poner(CANCHA[0]);
  escena.vestir(0);
  escena.cortar();
  contar();
}
/** The big button of the phone. */
function ordenar() {
  if (!partido) {
    if (paso === 'probar') seguir();
  } else if (!enCurso()) empezar();
  else if (pausado) pausar(false);
  else if (partido.fase === 'pase' || partido.fase === 'vista') partido.seguir();
  else pausar(true);
}

// ---------------------------------------------------------------- what is written on the screen
const poner = (id, t) => {
  if ($(id).textContent !== t) $(id).textContent = t;
};
function llenar(m, atras, marca, t) {
  m.children[0].style.transform = `scaleX(${fuerzaDe(atras, corto())})`;
  m.children[1].style.left = `${marca * 100}%`;
  if (m.children[2]) {
    m.children[2].hidden = t === null;
    m.children[2].style.left = `${(t ?? 0) * 100}%`;
  }
}
function ayuda(atras) {
  if (!meToca()) return amigo.par ? 'Le toca a tu amigo' : 'Tu amigo se fue. Lo esperamos';
  if (mano.carga !== null) return '¡Soltá en la estrella!';
  if (conCamara()) return guia(partido.ideal);
  if (!mando.par) {
    return matchMedia('(pointer: coarse)').matches
      ? 'Apretá la pantalla y soltá en la estrella'
      : 'Apretá la barra espaciadora y soltá en la estrella';
  }
  if (mando.fase === ATRAS) {
    return fuerzaDe(atras, corto()) < partido.ideal - 0.06
      ? 'Llevalo hasta la estrella'
      : '¡Ahí! Pegale';
  }
  if (mando.fase === LISTO)
    return corto() ? 'Listo: llevalo atrás, suave, y pegale' : 'Listo: llevalo atrás y pegale';
  return 'Apuntá el celu al piso y quedate quieto';
}
function escribir(atras) {
  if (!partido) {
    if (paso === 'camara') {
      llenar($('pruebaCamara'), atras, PRUEBA);
      if (camara.fase !== 'lista' || listoYa || performance.now() - ultima < 1800) return;
      decir(guia(PRUEBA), 'La estrella marca hasta dónde.');
      return;
    }
    if (!mando.par) return;
    llenar($('prueba'), atras, PRUEBA);
    if (performance.now() - ultima < 2500) return;
    let t = 'Apuntá el celu al piso y quedate quieto.';
    if (mando.fase === LISTO) t = 'Listo: llevalo atrás y pegale.';
    if (mando.fase === ATRAS) t = fuerzaDe(atras) < PRUEBA - 0.06 ? 'Más atrás' : '¡Ahí! Pegale';
    poner('lectura', t);
    return;
  }
  const { fase, hoyo, golpes, turno, varios } = partido;
  const pega = fase === 'pega';
  poner('dHoyo', `Hoyo ${partido.n + 1} de ${partido.cancha.length}`);
  const n = pega ? golpes + 1 : Math.max(1, golpes);
  poner('dGolpe', `${varios ? `${nombre(turno)}: g` : 'G'}olpe ${n}`);
  poner('dVa', `Meta: ${hoyo.par}`);
  $('abajo').classList.toggle('no', fase !== 'pega' && fase !== 'vuela');
  $('fila').classList.toggle('ajena', !meToca());
  const u = fase === 'vuela' ? partido.ultimo : null;
  llenar($('medidor'), pega ? atras : 0, u ? u.ideal : partido.ideal, u ? u.fuerza : null);
  if (pega) {
    poner('ayuda', ayuda(atras));
  } else if (u) {
    const e = u.fuerza - u.ideal;
    poner('ayuda', Math.abs(e) < 0.06 ? '¡Justo!' : e > 0 ? 'Un poco fuerte' : 'Un poco despacio');
  }
  const b = pega || fase === 'vista' ? escena.banderaEn() : null;
  $('bandera').hidden = !b || (corto() && partido.alHoyo < 5);
  if (b) {
    poner('bandera', metros(partido.alHoyo));
    $('bandera').style.transform = `translate(${b.x}px, ${b.y}px) translate(-50%, -100%)`;
  }
}

// ---------------------------------------------------------------- menu: one step at a time
const conDedo = matchMedia('(pointer: coarse) and (max-width: 860px)').matches;
// Nobody holds a phone and looks at it at the same time: there it is the camera, or the finger.
if (conDedo) for (const id of ['conCelu', 'conPalo', 'varios']) $(id).hidden = true;
let paso = '';
let camino = []; // the steps gone through, to go back
function ir(a, vuelve = false) {
  if (paso && !vuelve) camino.push(paso);
  paso = a;
  for (const s of document.querySelectorAll('.paso')) s.hidden = s.dataset.paso !== a;
  $('menu').scrollTop = 0;
  $('aviso').textContent = '';
  // Behind the practice the player does what the phone does: let it be seen.
  document.body.classList.toggle('prueba', a === 'probar' || a === 'camara');
  if (amigo) amigo.c.listo = a === 'esperar';
  if (a === 'mandar' && amigo?.par) ir('como', true);
  if (a === 'celu' && mando.par) ir('probar', true);
}
function volver() {
  if (amigo) amigo.c.listo = false;
  apagarCamara();
  ir(camino.pop() ?? (invitacion ? 'invitado' : 'inicio'), true);
}
/** The phone came or went. */
function alCambiarMando() {
  if (paso === 'celu' && mando.par) ir('probar', true);
  else if (paso === 'probar' && !mando.par) ir('celu', true);
}
/** Ready to play: right away, or once the friend is ready too. */
function seguir() {
  listoYa = 0;
  if (modo === 'lejos') ir('esperar', true);
  else empezar();
}
function elegirModo(m) {
  modo = m;
  if (m === 'lejos' && !amigo) abrirDistancia();
}
function jugarSolo() {
  elegirModo('solo');
  ir('como');
}
alTocar('bJugar', jugarSolo);
alTocar('bAmigo', () => ir('amigo'));
alTocar('bAca', () => ir('cuantos'));
alTocar('bCasa', () => {
  elegirModo('lejos');
  ir('mandar');
});
alTocar('bEntrar', () => ir('como'));
alTocar('conCamara', () => prender(false));
alTocar('conCelu', () => prender(true));
alTocar('conPalo', () => ir('celu'));
for (const id of ['sinCamara', 'sinCamara2', 'sinCelu']) {
  alTocar(id, () => {
    apagarCamara();
    seguir();
  });
}
alTocar('listo', seguir);
alTocar('mandar', () => void invitar($('mandar'), linkAmigo, 'al golf', $('notaMandar')));
for (const b of document.querySelectorAll('.atras')) b.addEventListener('click', volver);
for (let n = 2; n <= 4; n++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'boton';
  b.textContent = n;
  b.addEventListener('click', () => {
    jugadores = n;
    elegirModo('aca');
    ir('como');
  });
  $('cuantos').append(b);
}
alTocar('otra', empezar);
for (const id of ['salir', 'salir2']) {
  alTocar(id, () => (invitacion ? location.assign(location.pathname) : salir()));
}
addEventListener('hashchange', () => location.reload());
alTocar('bPausa', () => pausar(true));
alTocar('seguir', () => pausar(false));
alTocar('izq', () => apuntar(-1));
alTocar('der', () => apuntar(1));
alTocar('bSonido', () => {
  sonido.mudo = !sonido.mudo;
  $('bSonido').textContent = sonido.mudo ? 'Activar sonido' : 'Silenciar';
});
$('escena').addEventListener('pointerdown', apretar);
$('escena').addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointerup', largar);
addEventListener('pointercancel', () => (mano.carga = null));
addEventListener('blur', () => (mano.carga = null));
addEventListener('pointerdown', () => sonido.arrancar());
addEventListener('keydown', (e) => {
  if (!enCurso()) return;
  if (e.code === 'ArrowLeft') apuntar(-1);
  if (e.code === 'ArrowRight') apuntar(1);
  if (e.repeat) {
    if (e.code === 'Space' && !pausado) e.preventDefault();
    return;
  }
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(!pausado);
  else if (e.code === 'Space' && !pausado) {
    e.preventDefault();
    apretar();
  }
});
addEventListener('keyup', (e) => e.code === 'Space' && largar());
document.addEventListener('visibilitychange', () => document.hidden && !pausado && pausar(true));

const video = new Video('golf', {
  al: 'al golf',
  lienzos: () => [$('escena')],
  camara: () => camara,
  cuerpos: () => [[visto, '#ffd23f']],
  marcador: () => [
    { nombre: `Hoyo ${(partido?.n ?? 0) + 1}`, valor: '', color: '#ffd34d' },
    { nombre: 'Golpes', valor: partido?.golpes ?? 0, color: '#ffd34d' },
  ],
  cartel: () => ($('cartel').classList.contains('ve') ? $('cartel').firstChild.textContent : ''),
  sonido,
  otra: empezar,
  espejito: $('mini'),
  antesDe: $('conCamara'),
});
addEventListener('pagehide', () => camara?.apagar());

$('link').textContent = (paginaCelu.host + paginaCelu.pathname).replace(/^www\./, '');
if (Sala.sigue() && !invitacion) abrirSala();
else mando.abrir();
if (sala) $('menu').hidden = true;
else if (invitacion) {
  elegirModo('lejos');
  ir('invitado');
} else {
  ir('inicio');
  // The home page's "with a friend" lands with that already chosen.
  if (new URLSearchParams(location.search).has('amigo')) ir('amigo');
  reto.recibir(jugarSolo);
}
escena.cortar();

let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  let atras = moverMano(dt);
  const conTecla = mano.carga !== null || mano.baja;
  const puede = !conTecla && (!partido || partido.fase === 'pega');
  if (puede && conCamara()) atras = cuerpo.fuerza * tope();
  else if (puede && mando.par) atras = mando.atras;
  if (lejos()) {
    amigo.c.atras = meToca() ? atras : 0;
    amigo.c.mira = meToca() ? partido.mira : 0;
    if (!meToca() && partido.fase === 'pega') atras = amigo.c.suyo?.atras ?? 0;
    repetir();
  }
  if (partido && !pausado) partido.avanzar(dt);
  escena.dibujar(pausado ? 0 : dt, partido, atras);
  video.cuadro(enCurso() && !pausado);
  escribir(atras);
}
requestAnimationFrame(cuadro);
