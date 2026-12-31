// El celu como volante: manda para donde dobla y que botones estan apretados. El juego corre en la compu.
import { llave } from '../comun/mesa.js';
import { Enlace, ESTADOS, inclinacion } from './enlace.js';

const $ = (i) => document.getElementById(i), leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, anotar = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin memoria */ } };
let codigo = location.hash.slice(1).replace(/[^a-z]/gi, '').slice(0, 6).toUpperCase(), flechas = leer('volante') === 'flechas', cable = null, adentro = false, giro = { v: 0, t: 0 }, dir = 0, orden = 0, accion = 0, vib = null, estado = 'menu', oye = false, luz = null;
const dedo = {}, BITS = { freno: 1, mano: 2, mate: 4 };
$('pideCodigo').hidden = codigo.length === 6;
addEventListener('hashchange', () => location.reload()); // escanearon otro codigo con esta pagina abierta

function alGirar(e) { if (e.beta == null) return; giro.v = inclinacion(e); giro.t = performance.now(); }
async function preparar() { // tiene que salir de un toque: iPhone pide permiso para el sensor
  const D = window.DeviceOrientationEvent; if (D && !oye) { try { if (!D.requestPermission || await D.requestPermission() === 'granted') { addEventListener('deviceorientation', alGirar); oye = true; } } catch { /* quedan las flechas */ } }
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* no todos dejan */ } prender();
}
async function prender() { try { luz ||= await navigator.wakeLock?.request('screen'); luz?.addEventListener('release', () => { luz = null; }); } catch { /* sin permiso */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && adentro) prender(); else for (const k in dedo) soltar(k); });

function pintarModo() { for (const b of document.querySelectorAll('[data-b=izq],[data-b=der]')) b.hidden = !flechas; $('como').textContent = flechas ? 'Doblar inclinando' : 'Doblar con flechas'; }
$('como').onclick = () => { flechas = !flechas; anotar('volante', flechas ? 'flechas' : 'inclinar'); if (!flechas) preparar(); pintarModo(); };

$('conectar').onclick = async () => {
  if (codigo.length !== 6 || !$('pideCodigo').hidden) codigo = $('codigo').value.trim().toUpperCase(); if (!/^[A-Z]{6}$/.test(codigo)) { $('nota').textContent = 'El código tiene 6 letras.'; return; }
  const b = $('conectar'); b.disabled = true; $('nota').textContent = 'Conectando'; const listo = preparar();
  if (cable) cable.cerrar(); cable = new Enlace({ par(hay) { if (!hay && adentro) afuera('La compu se desconectó.'); }, llega: contar });
  try { await cable.conectar(entrar); await listo; } catch { fallo('No hay conexión. Probá de nuevo.'); }
  setTimeout(() => { if (!adentro && b.disabled) fallo('No hay conexión con la compu. Probá de nuevo.'); }, 9000);
};
async function entrar() { // tambien al volver de un corte: el codigo sigue sirviendo mientras la compu no cierre
  if (cable.directo) return cable.pedir('join', { code: codigo, key: llave() }).catch(() => {});
  try { await cable.pedir('join', { code: codigo, key: llave() }); cable.par = true; adentro = true; $('entrar').hidden = true; $('mando').hidden = false; $('conectar').disabled = false; $('punto').className = ''; if (!oye && !leer('volante')) flechas = true; pintarModo(); setTimeout(() => { if (!flechas && !giro.t) { flechas = true; pintarModo(); } }, 1500); } catch (e) { fallo(e.message); }
}
function fallo(t) { afuera(t); cable?.cerrar(); cable = null; $('pideCodigo').hidden = false; }
function afuera(t) { adentro = false; $('entrar').hidden = false; $('mando').hidden = true; $('conectar').disabled = false; $('nota').textContent = t; }

const soltar = (k) => { dedo[k] = false; document.querySelector(`[data-b=${k}]`)?.classList.remove('on'); };
for (const b of document.querySelectorAll('[data-b]')) { const k = b.dataset.b; b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); dedo[k] = true; b.classList.add('on'); navigator.vibrate?.(8); mandar(); }); for (const x of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(x, () => { soltar(k); mandar(); }); }
document.addEventListener('contextmenu', (e) => e.preventDefault());
const ordenar = (k) => { accion = k; orden++; navigator.vibrate?.(15); mandar(); }; $('accion').onclick = () => ordenar(1); $('menu').onclick = () => ordenar(2);

function mandar() {
  if (!adentro) return; const boton = (dedo.der ? 1 : 0) - (dedo.izq ? 1 : 0); dir = boton || (!flechas && performance.now() - giro.t < 1500 ? giro.v : 0); let b = 0; for (const k in BITS) if (dedo[k]) b |= BITS[k];
  cable.mandar([Math.round(dir * 1000) / 1000, b, orden, accion]); $('rueda').style.transform = `rotate(${dir * 95}deg)`;
}
setInterval(mandar, 25);

let puestoAnt = '';
function contar([e, mate, puesto, vel, n, ms, sala]) { // lo que avisa la compu
  estado = ESTADOS[e] || 'menu'; if (vib === null) vib = n; if (n !== vib) { vib = n; navigator.vibrate?.(ms); }
  $('bMate').style.setProperty('--v', mate); const t = estado === 'carrera' ? `${puesto ? `${puesto}.º  ` : ''}${vel} km/h` : { menu: sala ? 'En la sala' : 'Elegí todo en la compu', cuenta: 'Preparate', pausa: 'En pausa', fin: 'Llegaste', carga: 'Cargando' }[estado]; if (t !== puestoAnt) $('que').textContent = puestoAnt = t;
  const a = { menu: 'Largar', cuenta: 'Pausa', carrera: 'Pausa', pausa: 'Seguir', fin: 'Revancha' }[estado]; if ($('accion').textContent !== a) $('accion').textContent = a; $('menu').hidden = estado !== 'pausa' && estado !== 'fin';
}
pintarModo();
