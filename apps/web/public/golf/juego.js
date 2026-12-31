// The computer's side: shows the round, listens to the phone and tells it what happened.
import { dibujarQR } from '../vuelta-portena/qr.js';
import { Escena } from './escena.js';
import { CANCHA, PAR } from './hoyos.js';
import { Mando } from './mando.js';
import { Partido, contra, nombrePuntaje } from './partido.js';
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
const CARGA = 1.5; // seconds holding the key for a full swing

// The club house has its name painted on, so the letters have to be there first.
await Promise.race([
  document.fonts.load('92px "Alfa Slab One"').catch(() => null),
  new Promise((r) => setTimeout(r, 1500)),
]);
const escena = new Escena($('escena'));
escena.poner(CANCHA[0]);
const sonido = new Sonido();
let jugadores = Math.min(4, Math.max(1, Number(leer('jugadores')) || 1));
let partido = null;
let pausado = false;
/** The swing with the key or the finger: how full it is, and what is left of the way down. */
const mano = { carga: null, baja: null };

const enCurso = () => !!partido && partido.fase !== 'fin';
const corto = () => !!partido?.palo.corto;
const tope = () => (corto() ? TOPE.corto : TOPE.largo);

// ---------------------------------------------------------------- the phone
const paginaCelu = new URL('control.html', location.href);
paginaCelu.search = paginaCelu.hash = '';
const mando = new Mando({
  cambio() {
    pintarMenu();
    if (mando.par) {
      $('aviso').textContent = '';
      if (pausado && porCorte) pausar(false);
    } else if (enCurso()) {
      if (!pausado) cortado('Se desconectó el celu. Tocá Conectar en el celu para volver.');
    } else $('aviso').textContent = 'Se desconectó el celu.';
  },
  golpe: ({ atras, desvio }) => golpe(fuerzaDe(atras, corto()), desvio),
  orden: ordenar,
  mira: (n) => apuntar(n),
  codigo(c) {
    dibujarQR($('qr'), `${paginaCelu.href}#${c}`);
    $('qr').hidden = false;
    $('codigo').textContent = c;
  },
  error: (t) => ($('aviso').textContent = t),
});
let porCorte = false;
function cortado(motivo) {
  pausar(true, motivo);
  porCorte = true;
}

const ESTADO = { menu: 0, pega: 1, mira: 2, pausa: 3, fin: 4, pase: 5, vista: 6 };
function contar() {
  let e = ESTADO.menu;
  if (partido) e = ESTADO[partido.fase] ?? ESTADO.mira;
  if (pausado) e = ESTADO.pausa;
  mando.contar(
    e,
    corto(),
    (partido ? partido.ideal : PRUEBA) * tope(),
    partido?.varios ? partido.turno + 1 : 0,
    partido?.golpes ?? 0,
  );
}
setInterval(() => {
  contar();
  if (enCurso() && !pausado && mando.par && performance.now() - mando.visto > RESPIRO) {
    cortado('No llega la señal del celu. Fijate que tenga la pantalla prendida.');
  }
}, 100);

// ---------------------------------------------------------------- swings
function golpe(fuerza, desvio) {
  if (!partido) {
    escena.golfista.golpear();
    sonido.golpe(fuerza, false);
    mando.avisar(1, 40);
    const e = fuerza - PRUEBA;
    let t = '¡Justo en la marca!';
    if (e > 0.08) t = 'Te pasaste un poco. Va a ir más lejos.';
    else if (e < -0.08) t = 'Te faltó un poco. Va a quedar corta.';
    $('lectura').textContent = t;
    ultima = performance.now();
    return;
  }
  if (pausado || !partido.golpear({ fuerza, desvio })) return;
  escena.golfista.golpear();
  sonido.golpe(fuerza, corto());
  mando.avisar(1, Math.round(25 + fuerza * 40));
  contar();
}
let ultima = -1e9;
function apuntar(n) {
  if (partido?.fase === 'pega' && !pausado) partido.apuntar(n);
}
function apretar() {
  if (!partido || pausado) return;
  if (partido.fase !== 'pega') partido.seguir();
  else if (!mando.par && mano.baja === null) mano.carga = 0;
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
  if (partido?.fase !== 'pega' || pausado) {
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
const nombre = (j) => `Jugador ${j + 1}`;

const PASA = {
  pase() {
    escena.cortar();
    const como = mando.par ? 'Pasale el celu y tocá "Ya lo tengo"' : 'Tocá la pantalla o la barra';
    cartel(`Juega ${nombre(partido.turno).toLowerCase()}`, como, 0);
    escena.vestir(partido.turno);
  },
  vista() {
    const h = partido.hoyo;
    escena.vestir(partido.turno);
    const largo = Math.round(partido.alHoyo);
    cartel(
      h.nombre,
      `Hoyo ${partido.n + 1}, ${largo} metros. Par ${h.par}: hacelo en ${h.par} golpes`,
      3300,
    );
  },
  pega() {
    sacarCartel();
    if (vieja !== partido.n || partido.golpes === 0) escena.cortar();
    vieja = partido.n;
  },
  vuela: sacarCartel,
  toca({ tipo, suelo }) {
    sonido[tipo](suelo);
    if (tipo === 'agua')
      cartel('¡Al agua!', 'Suma un golpe y tirás otra vez desde el mismo lugar', 2600);
    if (tipo === 'afuera') cartel('Se fue de la cancha', 'Suma un golpe y tirás otra vez', 2600);
    if (tipo === 'agua' || tipo === 'afuera') mando.avisar(3, 0);
    if (tipo === 'hoyo') mando.avisar(2, 0);
  },
  queda() {
    if (partido.tiro.fin !== 'quieta') return;
    const donde = { green: 'En el green', arena: 'En la arena', pasto: 'En el pasto alto' };
    let t = donde[partido.apoyo] ?? 'Bien puesta';
    if (partido.ultimo.desvio > 0.25) t = 'Se te fue a la derecha';
    else if (partido.ultimo.desvio < -0.25) t = 'Se te fue a la izquierda';
    cartel(t, `Quedan ${metros(partido.alHoyo)}`, 1500);
  },
  hoyado() {
    const { golpes, hoyo, turno, levanta, varios } = partido;
    if (levanta) cartel('La levantamos', `${enLetras(golpes)}. Vamos al que sigue`, 2900);
    else {
      const va = varios ? '' : `. Venís ${contra(partido.va(turno))} en total`;
      cartel(nombrePuntaje(golpes, hoyo.par), `${enLetras(golpes)}${va}`, 2900);
    }
  },
  fin() {
    sacarCartel();
    const total = partido.total(0);
    if (partido.varios) {
      const g = partido.ganadores();
      $('tFin').textContent =
        g.length === 1 ? `Ganó ${nombre(g[0]).toLowerCase()}` : 'Empate en la punta';
      $('xFin').textContent = `${enLetras(partido.total(g[0]))} en los cinco hoyos.`;
    } else {
      const record = Number(leer('record')) || Infinity;
      const v = contra(partido.va(0));
      $('tFin').textContent =
        total < record && record < Infinity ? '¡Récord tuyo!' : `${total} golpes`;
      let t = v === 'par' ? 'Justo en el par.' : `${v} contra el par, que es ${PAR}.`;
      if (total < record) guardar('record', total);
      else t += ` Tu récord es ${record}.`;
      $('xFin').textContent = t;
    }
    pintarTarjeta();
    sonido.final(true);
    $('fin').hidden = false;
    $('otra').focus();
  },
};
let vieja = -1;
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
  $('tarjeta').replaceChildren(
    fila([['Hoyo'], ...CANCHA.map((_, i) => [i + 1]), ['Total']], 'th'),
    fila([['Par'], ...CANCHA.map((h) => [h.par]), [PAR]]),
    ...partido.tarjeta.map((g, j) =>
      fila([
        [partido.varios ? nombre(j) : 'Vos'],
        ...g.map((n, i) => [n, n < CANCHA[i].par ? 'bien' : '']),
        [partido.total(j)],
      ]),
    ),
  );
}

function empezar() {
  sonido.arrancar();
  const p = new Partido({ jugadores });
  partido = p;
  pausado = porCorte = false;
  vieja = -1;
  $('menu').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('juego').hidden = false;
  document.activeElement?.blur();
  // Only now: there was no round to show while it was being made.
  p.avisar = pasa;
  pasa(p.fase);
}
function pausar(si, motivo = '') {
  if (!enCurso()) return;
  pausado = si;
  porCorte = false;
  $('pausa').hidden = !si;
  $('xPausa').textContent = motivo;
  if (si) $('seguir').focus();
  else document.activeElement?.blur();
  contar();
}
function salir() {
  partido = null;
  pausado = false;
  $('juego').hidden = $('fin').hidden = $('pausa').hidden = true;
  $('menu').hidden = false;
  escena.poner(CANCHA[0]);
  escena.vestir(0);
  escena.cortar();
  contar();
}
/** The big button of the phone. */
function ordenar() {
  if (!enCurso()) empezar();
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
  if (!mando.par) {
    if (mano.carga !== null) return '¡Soltá en la marca amarilla!';
    return matchMedia('(pointer: coarse)').matches
      ? 'Mantené apretada la pantalla y soltá en la marca'
      : 'Mantené apretada la barra y soltá en la marca';
  }
  if (mando.fase === ATRAS) {
    return fuerzaDe(atras, corto()) < partido.ideal - 0.06
      ? 'Llevalo hasta la marca'
      : '¡Ahí! Pegale';
  }
  if (mando.fase === LISTO)
    return corto() ? 'Listo: llevalo atrás, suave, y pegale' : 'Listo: llevalo atrás y pegale';
  return 'Apuntá el celu al piso y quedate quieto';
}
function escribir(atras) {
  if (!partido) {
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
  poner('dHoyo', `Hoyo ${partido.n + 1} de ${CANCHA.length}`);
  const n = pega ? golpes + 1 : Math.max(1, golpes);
  poner('dGolpe', `${varios ? `${nombre(turno)}: g` : 'G'}olpe ${n}, par ${hoyo.par}`);
  const jugados = partido.tarjeta[turno].length;
  poner('dVa', jugados ? `En total ${contra(partido.va(turno))}` : '');
  $('abajo').classList.toggle('no', fase !== 'pega' && fase !== 'vuela');
  const u = fase === 'vuela' ? partido.ultimo : null;
  llenar($('medidor'), pega ? atras : 0, u ? u.ideal : partido.ideal, u ? u.fuerza : null);
  if (pega) {
    poner('ayuda', ayuda(atras));
    poner('palo', partido.palo.nombre);
  } else if (u) {
    const e = u.fuerza - u.ideal;
    poner('ayuda', Math.abs(e) < 0.06 ? '¡Justo!' : e > 0 ? 'Un poco fuerte' : 'Un poco corta');
  }
  const b = pega || fase === 'vista' ? escena.banderaEn() : null;
  $('bandera').hidden = !b || (corto() && partido.alHoyo < 5);
  if (b) {
    poner('bandera', metros(partido.alHoyo));
    $('bandera').style.transform = `translate(${b.x}px, ${b.y}px) translate(-50%, -100%)`;
  }
}

// ---------------------------------------------------------------- menu
const conDedo = matchMedia('(pointer: coarse) and (max-width: 860px)').matches;
function pintarMenu() {
  $('sinCelu').hidden = mando.par;
  $('conCelu').hidden = !mando.par;
  $('sinNada').hidden = mando.par;
  $('jugar').textContent = mando.par || conDedo ? 'Jugar' : 'Jugar sin celu';
}
if (conDedo)
  $('sinNada').textContent = 'Mantené apretada la pantalla y soltá en la marca amarilla.';
function elegir(n) {
  jugadores = n;
  guardar('jugadores', n);
  [...$('cuantos').children].forEach((b, i) => b.setAttribute('aria-checked', String(i + 1 === n)));
  $('notaCuantos').textContent =
    n === 1
      ? 'Jugás contra tu propio récord.'
      : 'Alcanza con un celu: se lo van pasando en cada hoyo.';
}
for (let n = 1; n <= 4; n++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('role', 'radio');
  b.textContent = n;
  b.addEventListener('click', () => elegir(n));
  $('cuantos').append(b);
}
for (const id of ['jugar', 'otra']) alTocar(id, empezar);
for (const id of ['salir', 'salir2']) alTocar(id, salir);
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

$('link').textContent = (paginaCelu.host + paginaCelu.pathname).replace(/^www\./, '');
void mando.abrir();
elegir(jugadores);
pintarMenu();
escena.cortar();

let antes = performance.now();
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(0.05, Math.max(0, (ahora - antes) / 1000));
  antes = ahora;
  let atras = moverMano(dt);
  if (mando.par && (!partido || partido.fase === 'pega')) atras = mando.atras;
  if (partido && !pausado) partido.avanzar(dt);
  escena.dibujar(pausado ? 0 : dt, partido, atras);
  escribir(atras);
}
requestAnimationFrame(cuadro);
