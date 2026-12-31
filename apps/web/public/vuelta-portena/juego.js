import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { NIVELES, CATEGORIAS, NOMBRES, objetivos, estrellas, min } from './niveles.js';
import { MUESTRA, prueba as probado } from '../comun/anunciantes.js';
import { avisos, probarAviso, Dirigible, apaisado, ANUNCIOS } from './avisos.js';
import { fundir, quieto, Recorte } from './liviano.js';
import { lienzo, textura, ajuste, fusion, Pista, edificios, techos, filas, piso, arboles, cielo } from './mundo.js';
import { monumentos, mobiliario, publico, largada, iluminar, flamear } from './monumentos.js';
import { detalles } from './detalles.js';
import { AUTOS, auto, rival } from './autos.js';
import { MASA, abollar, rayar, Pedazos, Bultos, Huellas, lanzar, pasoVuelo } from './golpes.js';
import { CIRCUITOS } from './circuitos.js';
import { Sala, olvidarSala, salaDeAntes } from './sala.js';
import { abrirMesa } from '../comun/mesa.js';
import { Opinion } from '../comun/opinion.js';
import { Enlace, ESTADOS, inclinacion } from './enlace.js';
import { Baches, DICHOS } from './baches.js';
import { Sonido } from './sonido.js';
import { Cinta, Repeticion } from './repeticion.js';
import { Marcas, nuevoId } from './marcas.js';
import { EQUIPOS, elegirEquipo, comoVa } from './equipos.js';
import { Fantasma } from './fantasma.js';
import { Taller, PINTURAS } from './taller.js';
import { sacarFoto, rotular } from './afiche.js';
import { Lluvia } from './clima.js';
import { Palomas } from './palomas.js';
import { Transito, NIVEL_TRANSITO } from './transito.js';
import { Pulso, Calentador, Regulador, subirDeAPoco } from './fluidez.js';

const $ = (i) => document.getElementById(i);
const lim = (v, a, b) => Math.min(b, Math.max(a, v)), mez = (a, b, t) => a + (b - a) * t, corto = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const guardado = (() => { try { return JSON.parse(localStorage.getItem('vuelta-portena') || '{}'); } catch { return {}; } })();
const guardar = () => { try { localStorage.setItem('vuelta-portena', JSON.stringify(guardado)); } catch { /* sin almacenamiento */ } };
guardado.records ||= guardado.record ? { centro: guardado.record } : {}; guardado.derrapes ||= {}; guardado.tut ||= {}; guardado.niveles ||= {}; delete guardado.record; if (!guardado.auto) guardado.nuevo = 1; // hasta que termine su primera carrera
const tiempo = (t) => { if (!t || !isFinite(t)) return '--:--.--'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };
const miles = (n) => Math.round(n).toLocaleString('es-AR');
const tactil = matchMedia('(pointer: coarse)').matches, tocando = tactil;

if (tactil) Object.assign(ajuste, { bloque: 2.6, grupo: 1.9 });
let opinion = null; // what they thought of the race, asked at the end
let repe = null; // repeticion del mejor derrape en pantalla
const R = new T.WebGLRenderer({ canvas: $('escena'), antialias: true, powerPreference: 'high-performance' });
R.debug.checkShaderErrors = false; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
R.toneMapping = T.ACESFilmicToneMapping;
const vis = guardado.vis?.v === 1 ? guardado.vis : {}, densidad = devicePixelRatio || 1; // lo que aguanto este aparato la ultima vez
const pulso = new Pulso(), calor = new Calentador();
const regula = new Regulador({ px: Math.min(densidad, vis.px || (tactil ? 1.5 : 1.6)), alivio: vis.alivio || 0, minimo: Math.min(densidad, tactil ? 1.1 : .8), maximo: Math.min(densidad, vis.tope || (tactil ? 2 : 1.6)), aplicar(q) { medir(); aliviar(q.alivio); guardado.vis = { v: 1, px: q.px, alivio: q.alivio, tope: q.bajo ? q.px : vis.tope }; } });
const E = new T.Scene(), C = new T.PerspectiveCamera(62, 1, .3, 2000);
const encuadrar = () => { const m = document.body.dataset.p === 'menu' && innerWidth > 620; if (m) C.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .17, innerWidth, innerHeight); else C.clearViewOffset(); };
const medir = () => { if (repe) return; const w = innerWidth, h = innerHeight; R.setPixelRatio(regula.px); R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); };
addEventListener('resize', () => { medir(); encuadrar(); if (estado === 'menu') ubicarLlave(); }); medir();

const sol = new T.DirectionalLight('#fff', 3), hemi = new T.HemisphereLight('#fff', '#777', 1), cie = cielo();
sol.castShadow = true; sol.shadow.mapSize.set(tactil ? 1024 : 2048, tactil ? 1024 : 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .12; sol.shadow.autoUpdate = !tactil; sol.shadow.needsUpdate = true;
{ const l = tactil ? 58 : 85; Object.assign(sol.shadow.camera, { left: -l, right: l, top: l, bottom: -l, near: 10, far: 520 }); }
E.add(sol, sol.target, hemi, cie);
const faros = new T.SpotLight('#ffe9c0', 0, 75, .5, .6, 1.1); E.add(faros, faros.target);

const MOMENTOS = {
  tarde: { alto: '#3f7fc4', bajo: '#cfe2ee', sol: [-.35, .72, .5], csol: '#fff0d0', luz: '#fff1d8', il: 3.3, cs: '#d6e6f5', cp: '#8d8574', ih: 1.55, niebla: '#c9dbe6', nd: .00095, exp: .92, noche: 0, est: 0, nub: '#ffffff' },
  ocaso: { alto: '#35508f', bajo: '#f7b27a', sol: [-.8, .3, .38], csol: '#ffb066', luz: '#ffb473', il: 3.7, cs: '#c3c6e2', cp: '#a08068', ih: 2.3, niebla: '#eab08a', nd: .0015, exp: 1.08, noche: .2, est: 0, nub: '#f2a58c' },
  noche: { alto: '#070b1c', bajo: '#33305a', sol: [-.4, .7, .35], csol: '#3b4468', luz: '#8fa4e0', il: .5, cs: '#6673b0', cp: '#6b5240', ih: 1.7, niebla: '#1f2038', nd: .0017, exp: 1.12, noche: 1, est: 1, nub: '#2a2b4c' },
  lluvia: { alto: '#5d6a7a', bajo: '#a9b3bb', sol: [-.3, .8, .4], csol: '#aab4bd', luz: '#cfd9e4', il: .9, cs: '#b9c6d6', cp: '#6d6a66', ih: 1.75, niebla: '#97a3ad', nd: .0032, exp: .95, noche: .35, est: 0, nub: '#79848f' },
};
let primerPortico = 0, recorte = null, momento = MOMENTOS[guardado.momento] ? guardado.momento : 'ocaso', mob;
const dirSol = new T.Vector3(), lluvia = new Lluvia(E, tactil);
function mojar() { const m = mundo?.userData.calle; if (!m) return; const si = momento === 'lluvia'; m.seco ||= m.material; if (si && !m.mojado) { m.mojado = m.seco.clone(); if (!tactil) { m.mojado = new T.MeshStandardMaterial({ map: m.seco.map, side: T.DoubleSide, roughness: .22, metalness: .25, envMapIntensity: 1.5 }); } m.mojado.color.set(tactil ? '#b4bac2' : '#7d828a'); } m.material = si ? m.mojado : m.seco; }
// los autos reflejan este mismo cielo, con una linea de edificios alrededor
const pm = new T.PMREMGenerator(R), escRef = new T.Scene(), cieRef = cielo(), muroRef = new T.MeshBasicMaterial({ side: T.DoubleSide }), pisoRef = new T.MeshBasicMaterial();
cieRef.material = cie.material; escRef.add(cieRef);
for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; if (Math.abs(Math.sin(a)) < .2) continue; const h = 9 + (i * 7 % 11) * 1.4, b = new T.Mesh(new T.BoxGeometry(8.5, h, 1), muroRef); b.position.set(Math.cos(a) * 34, h / 2 - 1, Math.sin(a) * 34); b.lookAt(0, h / 2, 0); escRef.add(b); }
{ const p = new T.Mesh(new T.CircleGeometry(60, 24).rotateX(-Math.PI / 2), pisoRef); p.position.y = -1; escRef.add(p); }
let refAnt;
function reflejos(m) {
  muroRef.color.set(m.cp).lerp(new T.Color(m.bajo), .3).multiplyScalar(m.noche > .5 ? 1.5 : .8); pisoRef.color.set(m.noche > .5 ? '#2a2628' : '#5a5856');
  const r = pm.fromScene(escRef, .02, .1, 100); E.environment = r.texture; E.environmentIntensity = m.noche > .5 ? 1.6 : .8; refAnt?.dispose(); refAnt = r;
}
function ambientar(k) {
  momento = k; const m = MOMENTOS[k], u = cie.material.uniforms; lluvia.o.visible = k === 'lluvia'; son?.llover(k === 'lluvia'); mojar();
  u.alto.value.set(m.alto); u.bajo.value.set(m.bajo); u.csol.value.set(m.csol); u.nub.value.set(m.nub); u.est.value = m.est;
  dirSol.set(...m.sol).normalize(); u.sol.value.copy(dirSol);
  sol.color.set(m.luz); sol.intensity = m.il; hemi.color.set(m.cs); hemi.groundColor.set(m.cp); hemi.intensity = m.ih;
  E.fog = new T.FogExp2(m.niebla, m.nd); R.toneMappingExposure = m.exp; iluminar(m.noche);
  reflejos(m); faros.visible = m.noche > .5; faros.intensity = 260; if (mob) mob.userData.nocturno.visible = m.noche > .1;
}


// ---------------------------------------------------------------- circuitos: bajar y armar el barrio
async function bajar(n, avance) {
  const r = await fetch(n); if (!r.ok) throw new Error(`${n}: ${r.status}`);
  const l = r.body.getReader(), p = [];
  for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); avance(value.length); }
  return new Blob(p);
}
const fuentes = Promise.race([Promise.allSettled([document.fonts.load('700 40px "Grenze Gotisch"'), document.fonts.load('800 20px Archivo')]), new Promise(r => setTimeout(r, 5000))]);
const abrirBulto = (b) => new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).json();
async function fachada(b) { const i = await createImageBitmap(b, { imageOrientation: 'flipY' }), t = new T.Texture(i); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; }
// Con el menu ya abierto se viste la calle, unos milisegundos por cuadro: la entrada no espera.
async function vestir(c, w, macizos) {
  const g = new T.Group(), sigue = () => mundo === w, t0 = performance.now(); let t = t0; w.add(g); quieto(g, true);
  const tope = () => (['menu', 'carga', 'fin'].includes(estado) ? 22 : 3.5), turno = () => new Promise(ok => { const m = setTimeout(ok, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(m); ok(); })); });
  const respiro = async () => { if (performance.now() - t < tope()) return false; await turno(); t = performance.now(); return !sigue(); };
  const poner = (o) => { o.matrixAutoUpdate = false; g.add(o); recorte.sumar(o, tactil ? 230 : 420); calor.sumar(o); };
  try {
    const d = await detalles(ciudad, P, tactil, macizos, P.en(c.largada, 0, {}), respiro, poner); if (!d || !sigue()) return;
    const pub = publico(P, d.ocupado); w.add(pub); quieto(pub, true); recorte.sumar(pub, tactil ? 190 : 380); calor.sumar(pub); w.userData.det = { ...d.cuenta, ms: Math.round(performance.now() - t0) };
  } catch (e) { console.warn('La calle quedó sin vestir', e); }
}
// Con el juego ya abierto llega el resto: fachadas nitidas de a una y techos (estos, nunca en plena carrera).
async function completar(c, w, edi) {
  const dir = `/assets/vuelta-portena/circuitos/${c.id}/`, nada = () => {}, sigue = () => mundo === w;
  try {
    const lista = !tactil && R.capabilities.maxTextureSize >= 4096 ? c.fachadas : c.celu;
    for (let i = 0; i < lista.length; i++) { const t = await fachada(await bajar(dir + lista[i], nada)), m = edi.userData.fotos[i]; if (!sigue() || !m) { t.dispose(); t.image.close?.(); continue; } const n = await subirDeAPoco(R, t.image, sigue); if (!n) return; const v = m.map; m.map = n; v?.dispose(); v?.image?.close?.(); await new Promise(r => setTimeout(r, 120)); }
    // los techos traban un instante: se arman cuando no se esta corriendo
    const te = filas(await abrirBulto(await bajar(dir + c.techos, nada))); while (sigue() && !['menu', 'carga', 'fin'].includes(estado)) await new Promise(r => setTimeout(r, 400));
    if (!sigue()) return; const g = techos(te); w.add(g); quieto(g, true); recorte.sumar(g, tactil ? 1100 : 2000); calor.sumar(g);
  } catch (e) { console.warn('El detalle del barrio no llegó', e); } // se juega igual con lo que hay
}
let mundo, circ, cargando = null, P, ciudad, bultos, baches, palomas;
const soltar = (g) => { E.remove(g); g.traverse(o => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { for (const k of ['map', 'emissiveMap']) m[k]?.dispose(); m.dispose(); } o.dispose?.(); }); };
// la carrera corta: unos 45 segundos desde la largada, con la meta en una recta y lejos de los porticos
let arcoCorto = null;
function metaCorta(porticos) {
  const perf = perfilVel(16.5, 46, 13); let s = circ.largada, v = 0, t = 0; while (t < 43) { v = Math.min(v + 11 * .1, perf[Math.floor((s % P.L) / P.paso) % P.n]); s += v * .1; t += .1; }
  const q = s - circ.largada, torcida = (d) => { let k = 0; for (let e = -45; e <= 15; e += 5) k = Math.max(k, Math.abs(P.en(circ.largada + d + e).k)); return k; };
  let mejor = q, nota = Infinity; for (let d = q - 160; d <= q + 160; d += 10) { const n = torcida(d) * 400 + Math.abs(d - q) / 160 + (porticos.some(p => Math.abs(p - d) < 45) ? 5 : 0); if (n < nota) { nota = n; mejor = d; } } return mejor;
}
const esCorta = () => !vueltas && modo !== 'libre', enPicada = () => modo === 'picada', compite = () => modo === 'carrera' || modo === 'picada', largo = () => vueltas * P.L || P.corta, claveRec = () => circ.id + (esCorta() ? '-corta' : '') + (enPicada() ? '-picada' : '');
function cargarCircuito(id, avance) {
  if (circ?.id === id && !cargando) return Promise.resolve();
  if (cargando?.id === id) return cargando.p;
  const c = CIRCUITOS.find(q => q.id === id), yoCarga = { id }; cargando = yoCarga;
  yoCarga.p = (async () => {
    let van = 0; const suma = (b) => { van += b; if (cargando === yoCarga) avance?.(Math.min(.97, van / c.bytes)); }, dir = `/assets/vuelta-portena/circuitos/${id}/`;
    const [j, ...f] = await Promise.all([c.calle, ...c.lejos].map(n => bajar(dir + n, suma))); await fuentes; // los carteles se dibujan con estas letras
    const datos = await abrirBulto(j); datos.photo = filas(datos.photo); datos.plain = filas(datos.plain);
    const at = await Promise.all(f.map(fachada));
    if (cargando !== yoCarga) { for (const t of at) t.dispose(); return cargando?.p; } // eligieron otro mientras bajaba
    if (mundo) soltar(mundo);
    ciudad = datos; P = new Pista(ciudad); circ = c; mundo = new T.Group();
    const mon = monumentos(c); for (const m of mon.children) if (m.isGroup) fundir(m); mob = mobiliario(ciudad, P, c.guirnaldas);
    const macizos = mon.children.map((m) => { const b = new T.Box3().setFromObject(m), v = b.getSize(new T.Vector3()); return [(b.min.x + b.max.x) / 2, -(b.min.z + b.max.z) / 2, Math.hypot(v.x, v.z) / 2]; }).filter(q => q[2] < 90);
    const arb = arboles(ciudad, tactil),  sal = largada(P, c.largada), edi = edificios(ciudad, at); fundir(sal); const pis = piso(ciudad, P, c.carteles);
    mundo.userData.calle = pis.userData.calle; mundo.add(pis, edi, arb, mon, mob, sal); const avi = avisos(P, c); fundir(avi); mundo.add(avi); primerPortico = avi.userData.primero ?? c.largada; P.corta = metaCorta(avi.userData.porticos || []); arcoCorto = largada(P, c.largada + P.corta, 'Llegada'); fundir(arcoCorto); mundo.add(arcoCorto); quieto(mundo); for (const g of [pis, edi, arb, sal, avi, arcoCorto]) quieto(g, true); dirigible ||= new Dirigible(E); const rec = new Recorte(); rec.escala = [1, .75, .55, .55][regula.alivio]; rec.sumar(pis, tactil ? 700 : 1600); rec.sumar(arb, 800); rec.sumar(mon, tactil ? 1000 : 1800); rec.sumar(mob, tactil ? 420 : 800); rec.sumar(avi, tactil ? 330 : 520); rec.sumar(edi, tactil ? 1100 : 2000); recorte = rec;
    bultos = new Bultos(mundo, P); baches = new Baches(mundo, P, c.largada, c.id); palomas = new Palomas(mundo, P, c.largada, () => son.aleteo()); ponerMates(); E.add(mundo); calor.borrar(); calor.sumar(E); armarTomas(); ambientar(momento); mapa(); if (yo) yo.i = -1; cargando = null; avance?.(1); vestir(c, mundo, macizos).then(() => completar(c, mundo, edi));
  })();
  yoCarga.p.catch(() => { if (cargando === yoCarga) cargando = null; });
  return yoCarga.p;
}

// ---------------------------------------------------------------- estado
let yo, rivales = [], mates = [], estado = 'carga', modo = guardado.modo || 'carrera', vueltas = guardado.vueltas ?? (guardado.nuevo ? 0 : 1), elegido = Math.max(0, AUTOS.findIndex(a => a.id === guardado.auto));
let reloj = 0, cuenta = 0, camModo = 0, sacudon = 0, fin = null, chispas, humo, polvo, fuegos = [], pedazos, huellas, son = new Sonido(), sueltoT = 0, lenta = 0, quieta = 0, carreras = 0;
const tecla = {}, dedo = {};
const camP = new T.Vector3(), camO = new T.Vector3(), v3 = new T.Vector3();
let red = null; const remotos = new Map(); // carrera online en curso
let prueba = null, antes = null, ganadas = 0; // nivel de la campaña en juego
const BRAVURA = { tranqui: .84, picante: .92, bravo: .99 }; let rivalidad = BRAVURA[guardado.rivalidad] ? guardado.rivalidad : 'tranqui';
const taller = new Taller(guardado), cinta = new Cinta(), marcas = new Marcas(guardado, guardar); let diario = null, reto = null; // desafio del dia y marca que mando un amigo
const otros = () => (red ? [...remotos.values()] : rivales), calleTomada = () => (tra.activo ? [...otros(), ...tra.l] : otros());
const tra = new Transito(E, tactil); let densa = NIVEL_TRANSITO[guardado.transito] ? guardado.transito : 'normal'; // el transito de las picadas
const pic = { n: 0, finitos: 0, racha: 0, pts: 0, t: 0, mejor: 0 }; let semilla = 1; // con la misma semilla sale el mismo transito: asi el reto es parejo

function nuevoAuto(cfg) { const m = auto(cfg); if (tactil) m.traverse(o => { o.castShadow = false; }); E.add(m); calor.sumar(m); return m; }
function quitarAuto(m) { E.remove(m); m.traverse(o => { if (o.geometry && o.parent !== null) o.geometry.dispose(); }); }
function crearYo(base = AUTOS[elegido]) {
  const cfg = taller.pintar(base);
  if (yo) quitarAuto(yo.m);
  yo = { cfg, masa: MASA[cfg.forma], m: nuevoAuto(cfg), x: 0, y: 0, h: 0, vx: 0, vy: 0, f: 0, dir: 0, i: -1, s: 0, d: 0, prog: 0, vuelta: 0, tv: 0, mejor: Infinity, nitro: .35, rumbo: 0, giro: 0, der: 0, beta: 0, carga: 0, imp: 0, dano: 0, golpes: 0, pts: 0, cadena: 0, multi: 1, linkT: 0, mejorDer: 0 };
}
const perfilVel = (alat, vmax, frena) => {
  const n = P.n, v = P.k.map(k => Math.min(vmax, Math.sqrt(alat / Math.max(Math.abs(k), 1e-4))));
  for (let q = 0; q < 2; q++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * frena * P.paso));
  return v;
};
if (tactil) document.body.dataset.t = '1';
// con quien se corre la picada: i es su auto; n, cuanto anda
const BRAVOS = { polaco: { nombre: 'El Polaco', i: 2, n: 1 }, morocha: { nombre: 'La Morocha', i: 4, n: 1.02 }, turco: { nombre: 'El Turco', i: 0, n: .99 }, tano: { nombre: 'El Tano', i: 3, n: .985 }, bondi: { nombre: 'El Bondi', i: 5, n: .97 } }, BANDA = Object.values(BRAVOS);
const vaContra = (k) => k === 'todos' || k === 'sorpresa' || !!BRAVOS[k];
let contrario = vaContra(guardado.contrario) ? guardado.contrario : 'todos', bravo = 'polaco'; // el elegido y el que toco
const lugar = (k) => (enPicada() ? [circ.largada - 9 - (k >> 1) * 8, (k % 2 ? 1 : -1) * 2.4] : [circ.largada - 9 - k * 8.5, (k % 2 ? 1 : -1) * 3.1]); // en la picada salen de a dos
function ubicar(k, desde, lado = 0) {
  const [s, d] = desde == null ? lugar(k) : [desde, lado], o = P.en(s, d), a = Math.atan2(o.ty, o.tx);
  Object.assign(yo, { x: o.x, y: o.y, h: a, i: -1, s, d, prog: s - circ.largada });
  camP.set(o.x - Math.cos(a) * 16, 6, -(o.y - Math.sin(a) * 16)); camO.set(o.x, 1, -o.y);
}
function grilla() {
  for (const r of rivales) quitarAuto(r.m); rivales = []; bravo = retoAca()?.con || (contrario === 'sorpresa' ? Object.keys(BRAVOS)[carreras % 5] : contrario); const guapo = enPicada() && BRAVOS[bravo];
  if (compite() && !red) for (let i = 0; i < (guapo ? 1 : prueba?.rivales ?? 5); i++) {
    const [s, d] = lugar(enPicada() && i ? i + 1 : i), quien = guapo || (enPicada() && BANDA[i]), nivel = [1, .975, .955, .935, .915][i] * (prueba?.bravura ?? BRAVURA[rivalidad] * (guardado.nuevo ? .95 : 1) * (ayuda ? (rivalidad === 'tranqui' ? 1.03 : 1.1) : 1)) * (quien ? quien.n : 1), cfg = rival(quien ? quien.i : i);
    rivales.push({ m: nuevoAuto(cfg), masa: MASA[cfg.forma], s, d, dq: d, v: 0, prog: s - circ.largada, perfil: perfilVel(23 * nivel ** 2, 53.5 * nivel, 13), acel: 13.5 + 2 * nivel, fase: i * 1.7, golpe: 0, gir: 0, vg: 0, vl: 0, beta: 0, dano: 0, nombre: quien ? quien.nombre : ['La Milonga', 'Tacho 1100', 'El Polaco', 'Bolita Verde', 'La Morocha'][i] });
  }
  Object.assign(pic, { n: 0, finitos: 0, racha: 0, pts: 0, t: 0, mejor: 0, volados: 0, pozos: 0 }); gritoT = 0; $('grito').className = ''; if (enPicada()) { if (red) { const { startAt, options } = red.sala; semilla = 1 + startAt % 9973; tra.largarJuntos(P, circ.largada, options.traffic, semilla, () => (red ? red.ahora - startAt : 0) / 1000); contar('picada-con-amigos'); } else { semilla = retoAca()?.sem || 1 + Math.floor(Math.random() * 9999); tra.largar(P, circ.largada, densa, semilla); contar('picada'); } if (!tra.listo) { tra.listo = true; calor.sumar(tra.o); } } else tra.soltar();
  ponerFantasma(); rebufo = 0; reloj = 0; fin = null; lenta = quieta = golpazo = 0; yo.vu = null; yo.tVuelo = 0; cinta.borrar(); for (const m of mates) m.t = 0; bultos.reponer(); baches.reponer(!diario && !prueba && modo !== 'derrape'); huellas.limpiar();
}
// el fantasma de la mejor vuelta corre cuando no hay rivales; la diferencia de tiempo se ve siempre
let marca = null, espectro = null, guia = null; // guia: la vuelta contra la que se corre, tuya o de un amigo
function ponerFantasma() {
  if (marca?.id !== claveRec()) marca = new Fantasma(claveRec()); marca.largar(); arcoCorto.visible = esCorta(); guia = enDuelo ? Fantasma.de(duelo) : marca; if (espectro) { quitarAuto(espectro); espectro.traverse(o => { if (o.material) for (const m of [].concat(o.material)) { if (o.isSprite) m.map.dispose(); m.dispose(); } }); espectro = null; }
  if (!guia.mejor || compite() || modo === 'derrape' || red) return; const cfg = AUTOS.find(a => a.id === guia.mejor.auto) || yo.cfg; espectro = nuevoAuto(cfg);
  const palido = (m) => { const c = m.clone(); c.transparent = true; c.opacity = enDuelo ? .55 : .3; c.depthWrite = false; return c; }; espectro.traverse(o => { if (o.material) { o.castShadow = false; o.material = Array.isArray(o.material) ? o.material.map(palido) : palido(o.material); } }); if (enDuelo) espectro.add(chapita(reto.de));
}
function chapita(t) { const s = new T.Sprite(new T.SpriteMaterial({ map: textura(lienzo(256, 64, (x) => { x.fillStyle = '#7a1420e6'; x.beginPath(); x.roundRect(4, 4, 248, 56, 14); x.fill(); x.fillStyle = '#fff3cf'; x.font = '800 34px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(t, 128, 44, 228); })), depthWrite: false })); s.scale.set(3.6, .9, 1); s.position.y = 3; return s; }
function moverFantasma() { const p = guia.en(estado === 'cuenta' ? 0 : yo.tv); espectro.visible = !!p && (p.x - yo.x) ** 2 + (p.y - yo.y) ** 2 > (enDuelo ? 4 : 12); if (p) { espectro.position.set(p.x, .05, -p.y); espectro.rotation.y = p.h + Math.PI / 2; if (enDuelo && espectro.position.distanceToSquared(C.position) < 34) espectro.visible = false; } }

// ---------------------------------------------------------------- largada perfecta, rebufo y pasadas finitas
let rebufo = 0, pulsado = false, avisoT = 0;
const avisar = (t, d = 1.3) => { $('aviso').textContent = t; $('aviso').className = 'ver'; avisoT = d; };
function toqueLargada(m) { // Mate justo en el "Dale" sale con envion; si lo tocas antes, esa largada ya fue
  const p = m.turbo || m.mano, toca = p && !pulsado; pulsado = p; if (!toca || yo.salio || (estado === 'carrera' && reloj > .4)) return;
  if (estado === 'cuenta' && cuenta > .3) { yo.salio = 1; return; } yo.salio = 2; if (estado === 'carrera') premioLargada();
}
function premioLargada() { yo.salio = 3; yo.imp = 1.2; yo.nitro = Math.min(1, yo.nitro + .15); son.envion(2); avisar('¡Largada perfecta!', 1.8); guardado.tut.larga = (guardado.tut.larga || 0) + 1; vibrar(35); }
function transito(dt) {
  const c = Math.cos(yo.h), s = Math.sin(yo.h); let pegado = false;
  for (const r of otros()) {
    const dx = r.x - yo.x, dy = r.y - yo.y; if (dx * dx + dy * dy > 700) { r.antes = undefined; continue; } const ad = dx * c + dy * s, la = Math.abs(dx * s - dy * c);
    if (ad > 4 && ad < 23 && la < 1.7) pegado = true; if (ad > 5) r.g0 = yo.golpes;
    if (r.antes > 0 && ad <= 0 && la < 3 && yo.f > 20 && r.g0 === yo.golpes) { yo.nitro = Math.min(1, yo.nitro + .1); son.mate(); avisar('¡Finito!'); } r.antes = ad;
  }
  if (tra.activo) finitos(dt, c, s);
  rebufo = pegado && !yo.der && yo.f > 22 ? rebufo + dt : Math.max(0, Math.min(rebufo, .9) - dt * 2);
  if (rebufo > .5) { yo.nitro = Math.min(1, yo.nitro + dt * .13); if (yo.f < yo.cfg.vel * 1.07) { yo.vx += c * 4 * dt; yo.vy += s * 4 * dt; } if (avisoT <= 0 || $('aviso').textContent === 'Rebufo') avisar('Rebufo', .3); }
}
// en la picada se suma por pasar cerca: cada finito seguido vale mas, y un choque corta la racha
function finitos(dt, c, s) {
  if (pic.t > 0 && (pic.t -= dt) <= 0) cerrarRacha(); if (!pic.dicho && reloj > 1.2) { pic.dicho = 1; if ((guardado.tut.picada || 0) < 2) { guardado.tut.picada = (guardado.tut.picada || 0) + 1; avisar('Esquivá los autos. Si pasás pegado, suma', 3.2); } }
  for (const r of tra.l) {
    const dx = r.x - yo.x, dy = r.y - yo.y, ad = dx * c + dy * s; if (dx * dx + dy * dy > 900) { r.antes = ad; continue; } if (ad > 5) r.g0 = yo.golpes;
    if (r.antes > 0 && ad <= 0 && yo.f > 14) {
      pic.n++; const aire = Math.abs(dx * s - dy * c) - (r.t.W + yo.m.userData.W) / 2, pasa = yo.f - r.v;
      if (r.g0 === yo.golpes && aire < 1.35 && pasa > 9) { pic.finitos++; pic.racha++; pic.t = 3.2; pic.pts += Math.round((30 + pasa * 2 + (1.35 - Math.max(0, aire)) * 60) * Math.min(pic.racha, 8) * (r.contra ? 2 : 1)); yo.nitro = Math.min(1, yo.nitro + .07); son.pasada(Math.sign(dy * c - dx * s), r.contra || r.t.id === 'colectivo'); avisar(pic.racha > 1 ? `¡Finito! ×${pic.racha}` : '¡Finito!', 1); vibrar(12); gritar(r); }
    } r.antes = ad;
  }
}
// lo que te gritan los demas: nunca muy seguido, asi no cansa
const GRITOS = {
  taxi: ['¿Te regalaron el registro?', 'Treinta años en la calle y nunca vi algo así', '¡Tranquilo, que la ciudad no se va!', '¿A dónde vas, a apagar un incendio?'],
  colectivo: ['¡Correte al fondo que hay lugar!', '¡Atrás vienen todos vacíos!', '¡Pará en la parada, por lo menos!'],
  resto: ['¡El guiño, maestro, el guiño!', '¿El registro te vino en el alfajor?', '¡Usá el espejito, que es gratis!', '¡Casi me volcás el mate!', '¡Más despacio, que no regalan nada!'],
  golpe: ['¡Lo estaba pagando en cuotas!', '¡Era de mi suegro!', '¡Me tiraste las facturas!', '¡Recién lo saco del chapista!', '¡Tengo seguro contra terceros nomás!', '¡Lo lavé hoy!'],
};
let gritoT = 0; const yaDicho = {};
function decir(k, lista) { let i; do i = Math.random() * lista.length | 0; while (lista.length > 1 && i === yaDicho[k]); yaDicho[k] = i; return lista[i]; }
function gritar(c, golpe) {
  if (gritoT > 0 || (!golpe && Math.random() < .55)) return; gritoT = 5; const bondi = c.linea >= 0, e = $('grito'), b = document.createElement('b'); b.textContent = bondi ? 'Colectivero' : c.taxi ? 'Tachero' : 'Uno que pasaba';
  e.replaceChildren(b, decir(golpe ? 'golpe' : bondi ? 'colectivo' : c.taxi ? 'taxi' : 'resto', golpe ? GRITOS.golpe : bondi ? GRITOS.colectivo : c.taxi ? GRITOS.taxi : GRITOS.resto)); e.className = 'ver'; }
// pozos y lomos de burro
function pisar(a, b, lado, v) {
  const mio = a === yo, u = a.m.userData.sus; if (!mio && (a.x - yo.x) ** 2 + (a.y - yo.y) ** 2 > 8000) return;
  if (b.clase === 'lomo') { if (v > 13 && a.masa < 3) lanzar(a, lim(1.2 + v * .075, 2, 4.6), 0, 'x'); else if (u) u.vy += 1.4; if (mio) { son.golpe(4, 'cosa'); avisar(decir('lomo', DICHOS.lomo), 1.1); vibrar(25); } return; }
  if (u) { u.vy -= 1.2 + v * .05; u.vz += lado * (.8 + v * .05); u.vx += .9; } if (b.cosa && b.m.visible) { pedazos.tirar(b.x, b.y, a.vx * .7, a.vy * .7, 12, { silla: '#e9e4d6', rama: '#5f7d3a', goma: '#1b1c1f', changuito: '#aab0b6' }[b.cosa]); }
  for (let i = 0; i < 7; i++) polvo.tirar(b.x + (Math.random() - .5), .3, -b.y + (Math.random() - .5), a.vx * .3 + (Math.random() - .5) * 4, 1 + Math.random() * 2, -a.vy * .3 + (Math.random() - .5) * 4, .7);
  if (!mio) return; const k = a.masa > 3 ? .97 : .9; yo.vx *= k; yo.vy *= k; yo.dano = Math.min(1, yo.dano + .015); sacudon = Math.min(1.2, sacudon + .35); son.golpe(8, 'pared'); vibrar(70); pic.pozos++; avisar(b.cosa && b.m.visible ? decir(b.cosa, DICHOS[b.cosa]) : decir('pozo', DICHOS.pozo), 1.6);
}
function cerrarRacha() { pic.mejor = Math.max(pic.mejor, pic.pts); pic.racha = 0; pic.pts = 0; pic.t = 0; }
function ponerMates() {
  mates = [];
  const geo = fusion([{ geo: new T.SphereGeometry(.42, 14, 12).scale(1, 1.1, 1), color: '#a65a28' }, { geo: new T.CylinderGeometry(.3, .3, .08, 14).translate(0, .43, 0), color: '#8fc33f' }, { geo: new T.CylinderGeometry(.04, .04, 1, 6).rotateZ(-.35).translate(.14, .75, 0), color: '#f2f2f4' }, { geo: new T.TorusGeometry(.95, .05, 8, 32), color: '#ffdf7a' }]), mat = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#6b4a1c', emissiveIntensity: .8 });
  for (let s = 180, i = 0; s < P.L - 60; s += 390, i++) for (const q of [-1, 1]) { const g = new T.Mesh(geo, mat); const o = P.en(s, (i % 2 ? 1 : -1) * 3 + q * 1.6); g.position.set(o.x, .9, -o.y); mundo.add(g); mates.push({ g, x: o.x, y: o.y, s: s + q, t: 0 }); }
}

// ---------------------------------------------------------------- particulas
class Particulas {
  constructor(n, color, tam, aditivo, grav) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-99); this.v = new Float32Array(n * 3); this.t = new Float32Array(n); this.g = grav;
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(this.p, 3));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.o = new T.Points(b, new T.PointsMaterial({ color, size: tam, map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: aditivo ? 1 : .22, blending: aditivo ? T.AdditiveBlending : T.NormalBlending })); this.o.frustumCulled = false; this.o.visible = false; this.vivas = 0; E.add(this.o);
  }
  tirar(x, y, z, vx, vy, vz, t) { this.vivas = Math.max(this.vivas, t); const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.t[i] = t; }
  paso(dt) { this.o.visible = this.vivas > 0; if (this.vivas <= 0) return; this.vivas -= dt; for (let i = 0; i < this.n; i++) if (this.t[i] > 0) { this.t[i] -= dt; const k = i * 3; this.v[k + 1] -= this.g * dt; for (let j = 0; j < 3; j++) this.p[k + j] += this.v[k + j] * dt; if (this.t[i] <= 0) this.p[k + 1] = -99; } this.o.geometry.attributes.position.needsUpdate = true; }
}

// ---------------------------------------------------------------- celular: el telefono es el volante
const giro = { anda: false, v: 0, t: 0 };
let doblar = guardado.doblar || 'inclinar';
function alInclinar(e) {
  if (e.beta == null) return; giro.v = inclinacion(e); giro.t = performance.now(); if (!giro.anda) { giro.anda = true; pintarGiro(); }
}
const pintarGiro = () => { document.body.toggleAttribute('data-giro', tactil && doblar === 'inclinar' && giro.anda); };
async function prepararCelu() { // tiene que salir de un toque: iPhone pide permiso para el sensor
  if (!tactil) return; const D = window.DeviceOrientationEvent;
  if (doblar === 'inclinar' && D && !giro.oye) { try { if (!D.requestPermission || await D.requestPermission() === 'granted') { addEventListener('deviceorientation', alInclinar); giro.oye = true; } } catch { /* sin sensor: quedan los botones */ } }
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* no todos dejan */ }
  try { giro.luz ||= await navigator.wakeLock?.request('screen'); giro.luz?.addEventListener('release', () => { giro.luz = null; }); } catch { /* sin permiso */ }
  pintarGiro();
}

// ---------------------------------------------------------------- jugar en la compu con el celu de control
const celu = { par: false, t: 0, m: { dir: 0, b: 0 }, acc: null, vib: 0, vibN: 0, codigo: '', cable: null }, conCelu = () => celu.par && performance.now() - celu.t < 1200;
const vibrar = (ms) => { navigator.vibrate?.(ms); if (celu.par) { celu.vib = Math.min(200, ms); celu.vibN++; contarleAlCelu(true); } };
function abrirCelu() {
  son.arrancar(); celu.volver = estado === 'pausa' ? 'pausa' : $('amigos').hidden ? 'menu' : 'amigos'; mostrar('celu'); pintarCelu(); contar('celu-control');
  if (celu.cable) return; const nota = (t) => { $('celuNota').textContent = t; };
  celu.cable = new Enlace({
    par(hay) { celu.par = hay; if (hay) { celu.t = performance.now(); celu.acc = null; celu.m = { dir: 0, b: 0 }; } pintarCelu(); if (hay && !$('celu').hidden) { mostrar(celu.volver); if (celu.volver === 'amigos') $('menu').hidden = true; } if (hay) return noticia('Celu conectado: ya podés manejar con él.'); if (!celu.cable) return; if (estado === 'carrera' && !red) pausar(true); noticia('Se desconectó el celu.', 'Conectar otra vez', abrirCelu); },
    llega([dir, b, n, acc]) { celu.t = performance.now(); celu.m = { dir: lim(dir || 0, -1, 1), b: b | 0 }; if (celu.acc === null) celu.acc = n; else if (n !== celu.acc) { celu.acc = n; ordenCelu(acc); } },
  }); celu.cable.llama = true;
  celu.mesa = abrirMesa(celu.cable, 'celu', { codigo(c) { celu.codigo = c; pintarCelu(); nota(''); }, mal: nota });
}
function pintarCelu() {
  const l = `${location.origin}${location.pathname.replace(/[^/]*$/, '')}control.html#${celu.codigo}`; $('celuQr').hidden = !celu.codigo; $('celuCod').textContent = celu.codigo || '······'; $('celuLink').textContent = l.replace(/^https?:\/\//, '').replace(/#.*/, ''); if (celu.codigo) import('./qr.js').then(q => q.dibujarQR($('celuQr'), l));
  for (const b of ['bCelu', 'sCelu']) $(b).lastElementChild.textContent = celu.par ? 'Celu conectado' : 'Usá tu celu de volante'; $('celuFuera').hidden = !celu.par; document.body.toggleAttribute('data-celu', celu.par);
}
function ordenCelu(k) { // el boton grande del celu: larga, pausa, sigue o revancha; 2 vuelve al menu
  if (k === 2) return estado !== 'menu' && $('salir').click(); if (estado === 'carrera' || estado === 'cuenta') return $('pausa').hidden ? pausar(true) : pausar(false); if (estado === 'pausa') return pausar(false);
  if (estado === 'fin' && !$('fin').hidden) return $('otra').click(); if (estado === 'menu') { if (!$('menu').hidden && !$('largar').disabled) largar(); else if (!$('amigos').hidden && sala?.anfitrion && !$('sLargar').disabled) $('sLargar').click(); }
}
let celuT = 0; // lo que ve el celu: en que anda el juego, cuanto mate queda, el puesto y si tiene que vibrar
function contarleAlCelu(ya) { const t = performance.now(); if (celu.par && !ya && estado === 'carrera' && !red && t - celu.t > 2500 && $('pausa').hidden) pausar(true); if (!celu.par || (!ya && t - celuT < 120)) return; celuT = t; const corre = estado === 'carrera' && yo; celu.cable.mandar([ESTADOS.indexOf(estado === 'carrera' && !$('pausa').hidden ? 'pausa' : estado), corre ? Math.round(yo.nitro * 100) : 0, corre && compite() ? puesto() : 0, corre ? Math.round(Math.abs(yo.f || 0) * 3.6) : 0, celu.vibN, celu.vib, estado === 'menu' && !$('amigos').hidden ? 1 : 0]); }

// ---------------------------------------------------------------- ayuda al volante
// En el celular se acelera solo: esto levanta antes de la curva, acompaña la calle y esquiva al de adelante. Lo que hace el jugador siempre pesa mas.
let ayuda = guardado.ayuda ?? tactil, frenaSolo = guardado.frena ?? tactil; const oAy = {};
// Freno automatico, si el jugador lo quiere: baja hasta la velocidad del que va adelante. Apenas abris para pasar, suelta.
function topeTransito(a) {
  let tope = 99; if (!frenaSolo || !tra.activo) return tope; const v = Math.max(0, a.f || 0);
  for (const o of tra.l) { const ad = o.prog - a.prog - (o.t.largo + a.m.userData.largo) / 2, gana = v - o.v; if (ad < -1 || gana <= 0 || ad > 4 + gana * 1.1 || Math.abs(o.d - a.d) > (o.t.W + a.m.userData.W) / 2 + .15) continue; tope = Math.min(tope, Math.max(0, o.v) + Math.sqrt(2 * 17 * Math.max(0, ad - 1.5))); }
  return tope;
}
function frenar(a, m) { // para quien maneja sin ayuda: solo el freno
  let tope = topeTransito(a); const v = Math.max(0, a.f || 0); if (frenaSolo) for (const o of otros()) { if (o.d == null) continue; const ad = o.prog - a.prog; if (ad > 1 && ad < 14 && Math.abs(o.d - a.d) < 2) tope = Math.min(tope, Math.max(6, (o.v || 0) + (ad - 5) * 1.2)); }
  const pasa = v - tope; return pasa > 0 ? { ...m, gas: 0, freno: Math.max(m.freno, pasa > .8 ? lim(pasa / 6, .15, 1) : 0), turbo: false } : m;
}
function ayudar(a, m) {
  const v = Math.max(0, a.f || 0), i = Math.max(0, a.i), borde = P.w[i] - 1.5; let u = m.dir, tope = 99;
  if (Math.abs(u) > .12 || m.mano || m.turbo) a.toco = reloj; else if (reloj - (a.toco || 0) > 6) tope = 41; // solo, el auto pasea
  // hacia la defensa o hacia el auto de al lado se dobla menos
  if (a.d * u > 0 && Math.abs(a.d) > borde - .8 || otros().some(r => r.d != null && Math.abs(r.prog - a.prog) < 7 && (r.d - a.d) * u > 0 && Math.abs(r.d - a.d) < 4.4)) u *= .35;
  if (Math.abs(u) > .12 || a.carril == null) a.carril = a.d; a.carril = lim(a.carril, -borde, borde); let va = a.carril;
  const suelto = a.der || m.mano, agarre = a.cfg.agarre * (suelto ? 1.2 : .86), sin = a.cfg.agarre * .34; // derrapando se entra mas rapido; si no doblas vos, la curva va despacio
  for (let q = 0, n = Math.ceil((v * v / 34 + 12) / P.paso); q < n; q++) { const c = P.k[(i + q) % P.n], k = Math.abs(c); if (k > .004) tope = Math.min(tope, Math.sqrt((suelto || -u * Math.sign(c) > .12 || q * P.paso > 16 + v * .35 ? agarre : sin) / k + 34 * Math.max(0, q * P.paso - 4))); }
  let cerca = 1e9; for (const o of otros()) { // el que va adelante y mas lento
    if (o.d == null) continue; const ad = o.prog - a.prog, gana = v - Math.max(0, o.v || 0); if (ad < 1 || ad > 9 + Math.max(0, gana) * 1.8 || ad > cerca || Math.abs(o.d - va) > 2.9) continue; cerca = ad;
    const libre = (d) => Math.abs(d) <= borde && !otros().some(r => r !== o && r.d != null && Math.abs(r.prog - o.prog) < 9 && Math.abs(r.d - d) < 2.6), l = [o.d - 3.5, o.d + 3.5].filter(libre).sort((x, y) => Math.abs(x - a.d) - Math.abs(y - a.d));
    if (l.length) va = l[0]; if (frenaSolo && ad < 14 && Math.abs(o.d - a.d) < 2.2) tope = Math.min(tope, Math.max(6, (o.v || 0) + (ad - 5) * (l.length ? 1.6 : .7)));
  }
  tope = Math.min(tope, topeTransito(a));
  const p = P.en(a.s + 7 + v * .42, va, oAy), rumbo = a.der ? Math.atan2(a.vy, a.vx) : a.h, quiere = lim(-corto(Math.atan2(p.y - a.y, p.x - a.x) - rumbo) * 2.8, -1, 1);
  let dir = lim(u * .8 + quiere * (1 - .45 * Math.abs(u)), -1, 1); if (m.mano && !a.der && Math.abs(dir) < .35) { const k = P.k[(i + Math.round(v * .2 / P.paso)) % P.n]; if (Math.abs(k) > .009) dir = -Math.sign(k) * .5; }
  const pasa = v - tope; return { ...m, dir, gas: pasa > 0 ? 0 : m.gas, freno: Math.max(m.freno, pasa > .8 ? lim(pasa / 6, .15, 1) : 0), turbo: m.turbo && pasa < -2 };
}

// ---------------------------------------------------------------- fisica del jugador
const mandos = () => {
  const g = navigator.getGamepads?.()[0], e = (a) => a.some(k => tecla[k]);
  let dir = (e(['ArrowRight', 'KeyD']) || dedo.der ? 1 : 0) - (e(['ArrowLeft', 'KeyA']) || dedo.izq ? 1 : 0);
  let gas = e(['ArrowUp', 'KeyW']) ? 1 : 0, freno = e(['ArrowDown', 'KeyS']) || dedo.freno ? 1 : 0, mano = e(['Space']) || !!dedo.mano, turbo = e(['ShiftLeft', 'ShiftRight', 'KeyN']) || !!dedo.mate;
  if (conCelu()) { const c = celu.m; freno = Math.max(freno, c.b & 1); if (!freno) gas = 1; mano ||= !!(c.b & 2); turbo ||= !!(c.b & 4); if (!dir) dir = c.dir; }
  if (tactil && !freno) gas = 1;
  if (tactil && !dir && doblar === 'inclinar' && performance.now() - giro.t < 1500) dir = giro.v;
  if (g) { if (Math.abs(g.axes[0]) > .12) dir = g.axes[0]; gas = Math.max(gas, g.buttons[7]?.value || 0); freno = Math.max(freno, g.buttons[6]?.value || 0); mano ||= g.buttons[0]?.pressed; turbo ||= g.buttons[2]?.pressed || g.buttons[1]?.pressed; }
  return { dir, gas, freno, mano, turbo };
};
const CARGAS = [1, 2.3, 4.2], nivelDe = (c) => CARGAS.filter(n => c > n).length;
function manejar(a, m, dt) {
  const c = a.cfg, tope0 = c.vel * (1 - .08 * a.dano); a.giro *= Math.exp(-dt * 2.8); a.imp = Math.max(0, a.imp - dt);
  a.dir = mez(a.dir, m.dir, 1 - Math.exp(-dt * (m.dir ? 7.5 : 11)));
  if (!a.der && m.mano && Math.abs(m.dir) > .3 && a.f > 9 && Math.abs(a.giro) < 1.2) { if (a.linkT <= 0) cinta.empieza(reloj); a.der = Math.sign(m.dir); a.beta = 0; a.carga = 0; a.cadena = a.linkT > 0 ? a.cadena : 0; a.multi = a.linkT > 0 ? Math.min(5, a.multi + 1) : 1; a.m.userData.sus && (a.m.userData.sus.vz += a.der * 1.1); }
  a.turbo = (m.turbo && a.nitro > 0 && a.f > 4) || a.imp > 0; if (m.turbo && a.nitro > 0 && a.f > 4 && !a.imp) a.nitro = Math.max(0, a.nitro - dt * .3);
  const vm = tope0 * (a.turbo ? 1.2 : 1);
  if (a.der) {
    // derrape: la trompa apunta adentro de la curva y el auto sigue abriendose; el volante abre o cierra
    let V = Math.hypot(a.vx, a.vy), fi = Math.atan2(a.vy, a.vx); const sale = !m.mano || V < 6, k = sale ? 0 : m.dir * a.der;
    a.beta += ((sale ? 0 : .46 + .2 * k) - a.beta) * (1 - Math.exp(-dt * (sale ? 6.5 : 4.6)));
    const w = c.agarre * 1.22 / Math.max(V, 9) * (.5 + .62 * k) * (sale ? a.beta : Math.min(1, a.beta / .3)); fi -= a.der * w * dt;
    a.ac = m.gas * c.acel * (a.turbo ? 1.3 : .82) * (1 - Math.min(1, V / vm) ** 2.2) - (1.2 + 4.2 * a.beta) - 24 * m.freno; V = Math.max(0, V + a.ac * dt);
    a.vx = Math.cos(fi) * V; a.vy = Math.sin(fi) * V; a.h = fi - a.der * a.beta; a.rumbo = -a.der * w; a.f = V * Math.cos(a.beta); a.lat = -a.der * V * Math.sin(a.beta);
    if (!sale) { a.carga += dt * a.beta * V / 14; const g = a.beta * V * dt * 7; a.cadena += g; }
    if (sale && a.beta < .09) soltarDerrape(a);
    a.x += a.vx * dt; a.y += a.vy * dt;
  } else {
    let cx = Math.cos(a.h), cy = Math.sin(a.h); const f0 = a.vx * cx + a.vy * cy, l = a.vx * cy - a.vy * cx; let f = f0; // adelante, derecha
    let ac = m.gas * c.acel * (a.turbo ? 1.7 : 1) * (1 - Math.min(1, Math.max(0, f) / vm) ** 2.2);
    if (m.freno) ac -= f > .8 ? 27 * m.freno : f > -11 ? 9 * m.freno : 0;
    if (f > vm) ac -= (f - vm) * 1.2;
    f += ac * dt; f -= f * (m.gas ? .02 : .32) * dt; if (m.mano) f -= Math.sign(f) * Math.min(Math.abs(f), 9 * dt);
    const v = Math.abs(f), gir = Math.min(2.35 * lim(v / 7, 0, 1), c.agarre / Math.max(v, 1));
    a.rumbo = mez(a.rumbo, -a.dir * gir * Math.sign(f || 1), 1 - Math.exp(-dt * 10)); a.vx += (f - f0) * cx; a.vy += (f - f0) * cy; a.h += (a.rumbo + a.giro) * dt;
    const ag = Math.abs(a.giro) > 1 ? 1.6 : Math.abs(l) > 6 ? 3.6 : 8; cx = Math.cos(a.h); cy = Math.sin(a.h);
    let F = a.vx * cx + a.vy * cy, D = a.vx * cy - a.vy * cx; const antes = Math.abs(D); D *= Math.exp(-ag * dt); F += (antes - Math.abs(D)) * .35 * Math.sign(F);
    a.vx = F * cx + D * cy; a.vy = F * cy - D * cx; a.x += a.vx * dt; a.y += a.vy * dt; a.f = F; a.lat = D; a.ac = ac;
    if (a.linkT > 0 && (a.linkT -= dt) <= 0) cobrarDerrape(a);
  }
  // contra la defensa
  const p = P.proyectar(a.x, a.y, a.i); let ds = p.s - a.s; if (ds > P.L / 2) ds -= P.L; if (ds < -P.L / 2) ds += P.L;
  a.prog += ds; Object.assign(a, { i: p.i, s: p.s, d: p.d });
  const an = a.h - Math.atan2(p.ty, p.tx), u = a.m.userData, med = u.W / 2 * Math.abs(Math.cos(an)) + u.largo / 2 * Math.abs(Math.sin(an)), tope = p.w + .6 - med; a.roza = 0;
  // clavado de trompa contra la defensa: casi sin velocidad no se puede doblar, asi que se acomoda solo hacia la pista
  a.trabado = m.gas && !m.freno && !a.der && Math.abs(p.d) > tope - .25 && Math.hypot(a.vx, a.vy) < 5 ? (a.trabado || 0) + dt : 0;
  if (a.trabado > .3 && Math.abs(an) > .06) { const e = corto(an - Math.sign(p.d) * .12), g = Math.min(Math.abs(e), 2.8 * dt); a.h -= Math.sign(e) * g; a.giro *= .9; }
  if (Math.abs(p.d) > tope) {
    const q = Math.sign(p.d), nx = -p.ty * q, ny = p.tx * q, ex = Math.abs(p.d) - tope; a.x += nx * ex; a.y += ny * ex; a.d = q * tope;
    const vn = a.vx * nx + a.vy * ny, V = Math.hypot(a.vx, a.vy); a.roza = V > 6 ? q : 0;
    if (vn < 0) {
      a.vx -= nx * vn * 1.28; a.vy -= ny * vn * 1.28; const roce = Math.max(.72, 1 - Math.abs(vn) * .016); a.vx *= roce; a.vy *= roce;
      const lado = Math.sign(Math.cos(an)) || 1, e = Math.sin(an);
      if (a.der) { a.h -= e * .3; if (vn < -3) perderDerrape(a); }
      a.h -= e * Math.min(1, Math.abs(vn) * .028) * lado * .8; if (vn < -5) a.giro -= e * lado * lim(Math.abs(vn) * .16, 0, 2.6) * (ayuda && a === yo ? .4 : 1);
      if (vn < -1.5) { // punta de la caja que toca primero
        const cx = Math.cos(a.h), cy = Math.sin(a.h), sf = Math.sign(-(cx * nx + cy * ny)) || 1, sr = Math.sign(-(cy * nx - cx * ny)) || 1, lf = sf * u.largo / 2, lr = sr * u.W / 2;
        impacto(a, a.x + cx * lf + cy * lr, a.y + cy * lf - cx * lr, nx, ny, -vn, 'pared');
      }
    }
  }
}
function soltarDerrape(a) {
  const n = nivelDe(a.carga); a.der = 0; a.beta = 0; if (n) { a.imp = [0, .6, 1, 1.6][n]; a.nitro = Math.min(1, a.nitro + .08 * n); son.envion(n); guardado.tut.derrape = (guardado.tut.derrape || 0) + 1; } a.carga = 0; a.linkT = 1.5;
}
function cobrarDerrape(a) {
  const t = a.cadena * a.multi; a.linkT = 0; a.cadena = 0; a.multi = 1; if (t < 90) { $('derrape').className = ''; return; } a.pts += t; if (t > a.mejorDer) { a.mejorDer = t; cinta.guardar(reloj, t); }
  $('derPts').textContent = '+' + miles(t); $('derTxt').textContent = t > 4000 ? '¡De otro planeta!' : t > 2200 ? '¡Qué mano, hermano!' : t > 1100 ? '¡Tremendo derrape!' : t > 450 ? '¡Bien ahí!' : 'Derrape'; $('derrape').className = 'ver cobra'; clearTimeout(cobrarDerrape.t); cobrarDerrape.t = setTimeout(() => { if (!yo.der) $('derrape').className = ''; }, 1500);
}
function perderDerrape(a) { const habia = a.cadena > 150; a.der = 0; a.beta = 0; a.carga = 0; a.cadena = 0; a.multi = 1; a.linkT = 0; if (habia) { $('derPts').textContent = '0'; $('derTxt').textContent = 'Se cortó'; $('derrape').className = 'ver corta'; clearTimeout(cobrarDerrape.t); cobrarDerrape.t = setTimeout(() => { $('derrape').className = ''; }, 900); } }

// ---------------------------------------------------------------- choques
// (x, y) punto de contacto, (nx, ny) hacia donde sale despedido el auto a, f en m/s
// un golpe fuerte de verdad: el auto sale por el aire. Los que corren siempre caen parados; los del transito, a veces no
let tGrande = 0, golpazo = 0;
const PUM = ['¡Pum!', '¡Crash!', '¡Zas!', '¡Tomá!', '¡Paf!'];
function despegar(a, f, nxl, nz) {
  const ahora = performance.now(), de = Math.abs(nz) > Math.abs(nxl), eje = de ? 'x' : 'z', q = de ? Math.sign(nz) || 1 : -Math.sign(nxl) || 1;
  if (a.vu?.y > .6) return false;
  if (a.transito) {
    if (f < 8) return false; if (a.masa > 3 || f < 13) { lanzar(a, Math.min(3.6, f * .17), 0, a.vu?.eje || eje); return false; }
    const k = f > 27 ? (Math.random() < .55 ? 2 : 3) : Math.random() < .5 ? 1 : 2; lanzar(a, lim(4.6 + f * .12, 5.5, 9.6) + (de ? .8 : 0), k * q, eje); return true;
  }
  if (a.masa > 3 || f < (a === yo ? 30 : 18) || (a === yo && camModo === 2) || ahora - (a.tVuelo || 0) < 7000) return false;
  a.tVuelo = ahora; lanzar(a, de ? 7.4 : 6.2, 2 * q, eje); return true;
}
function caida(a, v) { // vuelve al piso: chispas, tierra y otro golpe
  const l = Math.hypot(a.x - yo.x, a.y - yo.y); if (l > 90) return; for (let i = 0; i < 10; i++) { chispas.tirar(a.x + (Math.random() - .5) * 2, .2, -a.y + (Math.random() - .5) * 2, a.vx * .6 + (Math.random() - .5) * 9, 1 + Math.random() * 3, -a.vy * .6 + (Math.random() - .5) * 9, .3 + Math.random() * .4); if (i < 6) polvo.tirar(a.x + (Math.random() - .5) * 2, .3, -a.y + (Math.random() - .5) * 2, (Math.random() - .5) * 6, 1 + Math.random(), (Math.random() - .5) * 6, .9); }
  son.golpe(v * 1.5 / (1 + l * .05), 'pared'); if (l < 25) sacudon = Math.min(1.6, sacudon + v * .05);
}
function grande(f) { // el choque que merece camara lenta, sin que canse
  const ahora = performance.now(); golpazo = Math.max(golpazo, Math.min(1, f / 30)); if (red || ahora - tGrande < 4500) return; tGrande = ahora; quieta = .06; lenta = .85; mensaje(PUM[Math.floor(Math.random() * PUM.length)], .32); if (Math.random() < .45) son.alarma();
}
function impacto(a, x, y, nx, ny, f, contra) {
  const mio = a === yo, u = a.m.userData, c = Math.cos(a.h), s = Math.sin(a.h), dx = x - a.x, dy = y - a.y;
  const lz = dx * c + dy * s, lx = -(dx * s - dy * c), nz = nx * c + ny * s, nxl = -(nx * s - ny * c), sus = u.sus;
  if (sus) { sus.vx += nz * f * .1; sus.vz -= nxl * f * .13; sus.vy += Math.min(2.4, f * .11); }
  const volo = contra === 'auto' && despegar(a, f, nxl, nz); if (volo) a.volado = true;
  const cerca = mio || (x - yo.x) ** 2 + (y - yo.y) ** 2 < 6400; if (!cerca) return;
  const vx = (a.vx || 0), vy = (a.vy || 0), ch = Math.min(26, 3 + f * 1.5);
  for (let i = 0; i < ch; i++) chispas.tirar(x, .4 + Math.random() * .5, -y, vx * .5 + (Math.random() - .5) * (7 + f), 1 + Math.random() * (3 + f * .3), -vy * .5 + (Math.random() - .5) * (7 + f), .25 + Math.random() * .45);
  if (f > 3.2 && !a.transito) { abollar(a.m, lx, lz, nxl, nz, f); a.dano = Math.min(1, (a.dano || 0) + f * .013 / Math.sqrt(a.masa)); }
  if (volo && !mio) pedazos.rueda(x, y, yo.vx, yo.vy, f);
  if (f > 5) { pedazos.tirar(x, y, vx, vy, f, u.color); for (let i = 0; i < 5 + f * .4; i++) polvo.tirar(x + (Math.random() - .5), .5, -y + (Math.random() - .5), vx * .25 + (Math.random() - .5) * 4, 1 + Math.random() * 2, -vy * .25 + (Math.random() - .5) * 4, .8 + Math.random() * .5); }
  const lejos = mio ? 1 : 1 / (1 + Math.hypot(x - yo.x, y - yo.y) * .07); son.golpe(f * lejos, contra);
  if (mio) {
    sacudon = Math.min(1.6, sacudon + f * .065); if (f > 4) { a.golpes++; if (pic.racha) { cerrarRacha(); avisar('Se cortó la racha', 1); } } if (f > 11 && !red) lenta = Math.max(lenta, Math.min(.3, .1 + f * .008)); if (volo) grande(f);
    if (f > 6) { const e = $('golpe'); e.classList.remove('ver'); void e.offsetWidth; e.style.setProperty('--f', lim(f / 22, .25, .9)); e.classList.add('ver'); }
    vibrar(Math.min(180, f * 9)); navigator.getGamepads?.()[0]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 80 + f * 12, strongMagnitude: lim(f / 18, .1, 1), weakMagnitude: lim(f / 10, .1, 1) })?.catch?.(() => {});
  }
}
// cajas orientadas: devuelve normal (de b hacia a), profundidad y punto de contacto
const esquinas = (o) => { const c = Math.cos(o.h), s = Math.sin(o.h), l = o.m.userData.largo / 2 * .97, w = o.m.userData.W / 2; return [[l, w], [l, -w], [-l, w], [-l, -w]].map(([f, r]) => [o.x + c * f + s * r, o.y + s * f - c * r]); };
function tocar(a, b) {
  const ea = esquinas(a), eb = esquinas(b), ejes = [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2].map(t => [Math.cos(t), Math.sin(t)]); let prof = 1e9, n;
  for (const [ex, ey] of ejes) {
    const pa = ea.map(p => p[0] * ex + p[1] * ey), pb = eb.map(p => p[0] * ex + p[1] * ey), a0 = Math.min(...pa), a1 = Math.max(...pa), b0 = Math.min(...pb), b1 = Math.max(...pb), o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return null; if (o < prof) { prof = o; const g = (a.x - b.x) * ex + (a.y - b.y) * ey < 0 ? -1 : 1; n = [ex * g, ey * g]; }
  }
  const den = (o, p) => { const c = Math.cos(o.h), s = Math.sin(o.h), dx = p[0] - o.x, dy = p[1] - o.y; return Math.abs(dx * c + dy * s) < o.m.userData.largo / 2 + .05 && Math.abs(dx * s - dy * c) < o.m.userData.W / 2 + .05; };
  const q = [...ea.filter(p => den(b, p)), ...eb.filter(p => den(a, p))], k = q.length || 1; const pt = q.length ? [q.reduce((t, p) => t + p[0], 0) / k, q.reduce((t, p) => t + p[1], 0) / k] : [(a.x + b.x) / 2, (a.y + b.y) / 2];
  return { nx: n[0], ny: n[1], prof, x: pt[0], y: pt[1] };
}
const torcer = (o, x, y, jx, jy, m) => lim(((x - o.x) * jy - (y - o.y) * jx) / m * .3, -5, 5);
function empujarRival(r, dvx, dvy, x, y, f) { // el rival va sobre su linea: el golpe se reparte entre avance, costado y trompo
  const { tx, ty } = r.o; r.v += dvx * tx + dvy * ty; if (!r.transito) r.v = Math.max(0, r.v); r.vl += dvx * ty - dvy * tx; r.vg += torcer(r, x, y, dvx * r.masa, dvy * r.masa, r.masa); if (f / r.masa > 9) { r.vg = (Math.sign(r.vg) || 1) * 6.4; r.golpe = r.transito ? 5 : 1.3; } else if (r.transito && f > 3) r.golpe = Math.max(r.golpe, 1.6);
}
function chocar(a, b, t) { // a: yo o un rival; b: rival o remoto
  if (a.vu?.y > 1.3 || b.vu?.y > 1.3) return; // pasa por abajo del que va volando
  const c = tocar(a, b); if (!c) return; const { nx, ny } = c, ma = a.masa, mb = b.masa, pa = mb / (ma + mb);
  const mover = (o, k) => { if (o === yo) { o.x += nx * k; o.y += ny * k; } else if (!o.remoto) { o.d += (nx * o.o.ty - ny * o.o.tx) * k; const s = (nx * o.o.tx + ny * o.o.ty) * k; o.s += s; o.prog += s; o.x += nx * k; o.y += ny * k; if (o.transito) tra.corrido(o); } };
  mover(a, c.prof * (b.remoto ? 1 : pa)); mover(b, -c.prof * (1 - pa));
  const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (vn >= 0) return; const f = -vn, j = 1.3 * f / (1 / ma + 1 / mb), jx = nx * j, jy = ny * j;
  const pasa = b.transito && mb < 3 ? .68 : 1; // un auto del transito no te clava: sale volando y vos seguis
  if (a === yo) { a.vx += jx / ma * pasa; a.vy += jy / ma * pasa; if (f > 2.5) { a.giro = lim(a.giro + torcer(a, c.x, c.y, jx, jy, ma) * (ayuda ? .4 : 1), -5, 5); if (a.der && f > 5) perderDerrape(a); } } else empujarRival(a, jx / ma, jy / ma, c.x, c.y, f * pa);
  if (b.remoto) { b.toque = t; if (f > 1.5 && !(t - b.aviso < 300)) { b.aviso = t; const cb = Math.cos(b.h), sb = Math.sin(b.h), dx = c.x - b.x, dy = c.y - b.y; red.golpear({ to: b.id, j: [lim(-jx / mb, -60, 60), lim(-jy / mb, -60, 60)], at: [lim(dx * cb + dy * sb, -6, 6), lim(dx * sb - dy * cb, -6, 6)] }); } } else empujarRival(b, -jx / mb, -jy / mb, c.x, c.y, f * (1 - pa));
  if (f > 1.3) { impacto(a, c.x, c.y, nx, ny, f * 2 * pa ** .6 * .75, 'auto'); b.volado = false; impacto(b, c.x, c.y, -nx, -ny, f * 2 * (1 - pa) ** .6 * .75, 'auto');
    if (b.transito && f > 5) b.lanzado = a.transito ? a.lanzado : 2.5; if (a.transito && f > 5) a.lanzado = Math.max(a.lanzado, 1); if (a === yo && b.transito) b.mio = f > 5 || b.mio; if (red && b.transito && f > 2) { avisados.add(b); if (a.transito) avisados.add(a); } if (a === yo && b.transito && f > 6) gritar(b, true);
    if (b.volado) { b.volado = false; if (a === yo) { pic.volados++; grande(f); avisar('¡Lo hiciste volar!', 1.2); } else if (a.transito && a.mio) { b.mio = true; pic.volados++; avisar('¡Carambola!', 1.4); } } }
}
let avisados = new Set(); // autos del transito que choque yo en una picada con amigos
function contarChoques() { if (!avisados.size) return; const t = performance.now(); for (const c of avisados) { if (c.act && t - (c.tc || 0) > 200) { c.tc = t; red.chocarTransito(tra.contar(c)); } } avisados.clear(); }
function contactos() {
  const l = otros(), t = performance.now();
  for (const r of l) if ((r.x - yo.x) ** 2 + (r.y - yo.y) ** 2 < 70 && !(r.remoto && t - r.recibido < 350)) chocar(yo, r, t);
  if (tra.activo) { for (const a of red ? [yo] : [yo, ...l]) for (const r of tra.l) if ((r.x - a.x) ** 2 + (r.y - a.y) ** 2 < 95) chocar(a, r, t); for (const a of tra.l) if (a.lanzado > 0) for (const r of tra.l) if (r !== a && (r.x - a.x) ** 2 + (r.y - a.y) ** 2 < 95) chocar(a, r, t); } if (red) contarChoques(); // el que sale despedido se lleva puesto a otro
  if (!red) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if ((l[i].x - l[j].x) ** 2 + (l[i].y - l[j].y) ** 2 < 70) chocar(l[i], l[j], t);
}

// ---------------------------------------------------------------- rivales sobre su linea
function correr(r, dt) {
  const i = Math.floor(((r.s % P.L) + P.L) % P.L / P.paso) % P.n, dif = r.prog - yo.prog;
  let vq = r.perfil[i] * (fin ? .8 : guardado.nuevo && !red ? lim(1 - dif * .0022, .74, 1.01) : tra.activo ? lim(1 - dif * .0021, .72, rivalidad === 'tranqui' ? 1.05 : 1.12) : lim(1 - dif * .0007, .9, 1.09)) * (1 - .06 * r.dano);
  const k = P.k[(i + 7) % P.n], w = P.w[i], ap = w - (r.m.userData.W > 2 ? 1.4 : 1.1), al = ap - 1.1;
  r.dq = lim(-Math.sign(k) * Math.min(1, Math.abs(k) * 45) * al * .75 + Math.sin(reloj * .23 + r.fase) * 2.6, -al, al);
  for (const o of [...rivales, yo]) if (o !== r) { const a = o.prog - r.prog; if (a > 0 && a < 15 && Math.abs(o.d - r.d) < 2.5) { r.dq = lim(o.d + (o.d > 0 ? -3.3 : 3.3), -al, al); const vo = o === yo ? Math.max(0, yo.f || 0) : o.v; if (a < 7.5) vq = Math.min(vq, vo + 1); } }
  if (Math.abs(dif) < 6.5) { const l = yo.d - r.d; if (Math.abs(l) < 3.2 && Math.abs(l) > 1.2 && Math.sign(r.dq - r.d) === Math.sign(l)) r.dq = r.d; } // no se tiran encima del que tienen al lado
  if (tra.activo) { if (!(r.mira > 0)) { r.mira = 4; r.hueco = tra.hueco(r, r.dq, al, vq); } r.mira--; r.dq = r.hueco[0]; vq = Math.min(vq, r.hueco[1]); } // busca por donde pasar 30 veces por segundo: alcanza
  r.golpe = Math.max(0, r.golpe - dt); if (r.golpe) vq = Math.min(vq, 6);
  r.v += lim(vq - r.v, (r.golpe ? -11 : -24) * dt, r.golpe ? 0 : r.acel * (1 - (r.v / 64) ** 2) * dt);
  const vd = r.golpe ? 0 : lim((r.dq - r.d) * (tra.activo ? 2 : 1), ...(tra.activo ? [-7, 7] : [-3.4, 3.4])) * Math.min(1, r.v / 9); r.vl *= Math.exp(-dt * 2.4); r.d += (vd + r.vl) * dt; r.vd = vd;
  r.s += r.v * dt; r.prog += r.v * dt; const o = P.en(r.s, r.d, r.o ||= {});
  if (Math.abs(r.d) > ap) { const q = Math.sign(r.d), g = r.vl * q; r.d = q * ap; if (g > 0) { r.vl *= -.35; if (g > 2.5) { r.v *= Math.max(.6, 1 - g * .03); impacto(r, o.x + o.ty * q * .8, o.y - o.tx * q * .8, -o.ty * q, o.tx * q, g, 'pared'); } } }
  r.vg *= Math.exp(-dt * 1.5); r.gir += r.vg * dt; if (Math.abs(r.vg) < 1.6) { const t = Math.round(r.gir / (2 * Math.PI)) * 2 * Math.PI; r.gir = t + (r.gir - t) * Math.exp(-dt * 4); }
  const ks = P.k[(i + 2) % P.n], bq = Math.abs(ks) > .016 && r.v > 12 && r.m.userData.forma !== 'bondi' ? Math.sign(ks) * .36 : 0; r.beta = mez(r.beta, bq, 1 - Math.exp(-dt * 4)); // tambien derrapan
  r.x = o.x; r.y = o.y; r.vx = o.tx * r.v + o.ty * (vd + r.vl); r.vy = o.ty * r.v - o.tx * (vd + r.vl); r.h = Math.atan2(o.ty, o.tx) - Math.atan2(vd, Math.max(r.v, 6)) + r.gir + r.beta;
}

// ---------------------------------------------------------------- autos de los amigos
function crearRemoto(p, i) {
  const cfg = pintarDe(p.car, i), m = nuevoAuto(cfg), c = document.createElement('canvas'); c.width = 384; c.height = 80; const x = c.getContext('2d'); x.font = '800 44px Archivo, sans-serif'; x.textAlign = 'center'; const w = Math.min(372, x.measureText(p.name).width + 48); x.fillStyle = '#14202ee6'; x.beginPath(); x.roundRect(192 - w / 2, 6, w, 66, 16); x.fill(); x.fillStyle = COLORES[i % COLORES.length]; x.fillRect(192 - w / 2 + 14, 62, w - 28, 5); x.fillStyle = '#fff'; x.fillText(p.name, 192, 53, 340);
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const e = new T.Sprite(new T.SpriteMaterial({ map: tx, depthWrite: false, fog: false, toneMapped: false })); e.scale.set(4.4, .92, 1); e.position.y = m.userData.alto + 1.1; m.add(e);
  const [s, d] = lugar(i), o = P.en(s, d); return { remoto: true, id: p.id, nombre: p.name, color: COLORES[i % COLORES.length], m, masa: MASA[cfg.forma], x: o.x, y: o.y, h: Math.atan2(o.ty, o.tx), vx: 0, vy: 0, v: 0, dir: 0, fl: 0, prog: s - circ.largada, dano: 0, buf: [], recibido: -1e9, aviso: -1e9 };
}
const COLORES = ['#f7c415', '#e0413a', '#4aa3df', '#59b35c', '#c46be0', '#f08a2c', '#f4f1e8', '#34c3b5'];
const pintarDe = (id, i) => { const c = AUTOS.find(a => a.id === id) || AUTOS[0]; return c.id === 'taxi' ? c : { ...c, pintura: COLORES[i % COLORES.length], ...(c.forma === 'bondi' ? {} : { techo: COLORES[i % COLORES.length] }) }; };
function moverRemoto(r, dt) {
  const t = red.ahora - 130, b = r.buf; while (b.length > 2 && b[1].t <= t) b.shift(); if (!b.length) return;
  const A = b[0], B = b[1]; let x, y, h;
  if (B && t >= A.t) { const k = lim((t - A.t) / Math.max(1, B.t - A.t), 0, 1); x = mez(A.x, B.x, k); y = mez(A.y, B.y, k); h = A.h + corto(B.h - A.h) * k; Object.assign(r, { vx: mez(A.vx, B.vx, k), vy: mez(A.vy, B.vy, k), prog: mez(A.prog, B.prog, k) }); } else { const k = lim((t - A.t) / 1000, 0, .35); x = A.x + A.vx * k; y = A.y + A.vy * k; h = A.h; Object.assign(r, { vx: A.vx, vy: A.vy, prog: A.prog }); }
  const s = 1 - Math.exp(-dt * 18), lejos = (x - r.x) ** 2 + (y - r.y) ** 2 > 400; r.x = lejos ? x : mez(r.x, x, s); r.y = lejos ? y : mez(r.y, y, s); r.h += corto(h - r.h) * s; r.dir = A.dir; r.fl = A.fl; r.v = r.vx * Math.cos(r.h) + r.vy * Math.sin(r.h);
  if (tra.activo) { const o = P.en(circ.largada + r.prog, 0, r.o ||= {}); r.d = (r.x - o.x) * o.ty - (r.y - o.y) * o.tx; }
}
let mandoT = 0;
function transmitir(dt) {
  if ((mandoT -= dt) > 0) return; mandoT = 1 / 15; const r = (v, n = 100) => Math.round(v * n) / n;
  red.mandar([r(yo.x), r(yo.y), r(corto(yo.h), 1000), r(lim(yo.vx, -119, 119)), r(lim(yo.vy, -119, 119)), r(lim(yo.dir, -1, 1)), (yo.frena ? 1 : 0) | (yo.turbo ? 2 : 0) | (yo.der ? 4 : 0) | (yo.dano > .55 ? 8 : 0), r(yo.prog, 10)]);
}

// ---------------------------------------------------------------- vueltas, puestos, cartel de calle
const puesto = () => 1 + otros().filter(r => (r.fin ?? Infinity) < (yo.fin ?? Infinity) || (!yo.fin && !r.fin && r.prog > yo.prog)).length;
let calleAct = '', msjT = 0;
function mensaje(t, d = 1.6) { $('mensaje').textContent = t; $('mensaje').className = 'ver'; msjT = d; }
function vueltasYmates(dt) {
  yo.tv += dt; marca.grabar(yo.tv, yo.prog - yo.vuelta * P.L, yo);
  const hechas = Math.floor(yo.prog / P.L), corta = modo !== 'libre'; if (corta) while (tramosHechos < 3 && yo.prog >= largo() * (tramosHechos + 1) / 4) contar(['cuarto', 'mitad', 'tres-cuartos'][tramosHechos++]);
  if (enDuelo && !yaLlego && yo.tv > duelo.score / 1000) { yaLlego = true; avisar(`${reto.de[0].toUpperCase() + reto.de.slice(1)} ya llegó`, 2); }
  if (esCorta() && yo.prog >= P.corta) { yo.tramo = yo.tv; marca.cerrar(yo.tv, yo.cfg.id); const g = guardado.records[claveRec()]; if (!g || yo.tv < g) guardado.records[claveRec()] = yo.tv; mensaje('¡Llegada!', 2); terminar(); return; }
  if (yo.prog > 0 && hechas > yo.vuelta) {
    yo.vuelta = hechas; marca.cerrar(yo.tv, yo.cfg.id); if (yo.tv < yo.mejor) yo.mejor = yo.tv;
    const g = guardado.records[claveRec()]; if (!g || yo.tv < g) { guardado.records[claveRec()] = yo.tv; guardar(); mensaje(`Récord: ${tiempo(yo.tv)}`, 2.6); } else mensaje(corta && hechas === vueltas - 1 ? 'Última vuelta' : tiempo(yo.tv), 2.2);
    yo.tv = 0; if (corta && hechas >= vueltas) terminar();
  }
  for (const r of rivales) if (!r.fin && r.prog >= largo()) r.fin = reloj;
  for (const m of mates) { if (m.t > 0) { m.t -= dt; m.g.visible = m.t <= 0; continue; } m.g.visible = (m.x - yo.x) ** 2 + (m.y - yo.y) ** 2 < 9e4; if (!m.g.visible) continue; m.g.rotation.y += dt * 2; m.g.position.y = .9 + Math.sin(reloj * 3 + m.s) * .15; if ((m.x - yo.x) ** 2 + (m.y - yo.y) ** 2 < 7) { m.t = 14; yo.nitro = Math.min(1, yo.nitro + .34); son.mate(); } }
}
const FRASES = { gana: ['El barrio es tuyo. Hay pizza de parado para todos.', 'Ni el 60 te alcanzaba. Tremendo.', 'Para el asado llevás vos la copa.'], podio: ['Cerquita. En la revancha largá los derrapes antes de la curva.', 'Podio con olor a choripán. Nada mal.', '“Te lo cuidé, jefe”, dice el trapito. Dejale algo.'], resto: ['Derrapá más: cada derrape carga el mate y te da envión.', 'Guardá el mate para la avenida larga, que es donde se pasa.', 'Hoy manejaron todos bien, menos vos. ¿Revancha?'] };
const alAzar = (l) => l[Math.random() * l.length | 0];
function tablaDe(filas) { $('tabla').replaceChildren(...filas.map((f, i) => { const li = document.createElement('li'); if (f.yo) li.className = 'yo'; for (const t of [`${i + 1}`, f.n, f.t ? (i ? '+' + (f.t - filas[0].t).toFixed(2) : tiempo(f.t)) : f.fuera ? 'No llegó' : `a ${Math.max(1, Math.round((filas[0].g ?? yo.prog) - f.g))} m`]) { const s = document.createElement('span'); s.textContent = t; li.append(s); } return li; })); }
const tituloPuesto = (p) => (p === 1 ? '¡Ganaste!' : p <= 3 ? `Podio: ${p}.º puesto` : `Llegaste ${p}.º`);
function terminar() {
  contar('llegada'); contarFluidez(); const teniaP = taller.abiertas();
  if (yo.linkT > 0 || yo.der) { yo.der = 0; cobrarDerrape(yo); } yo.fin = reloj; const p = puesto(); fin = { p, t: reloj }; estado = 'fin'; $('derrape').className = '';
  const solo = !compite() && !red; if (pic.racha) cerrarRacha(); son.fanfarria(solo ? 1 : p); if (solo || p <= 3) papelitos();
  let titulo = tituloPuesto(p), frase = alAzar(p === 1 ? FRASES.gana : p <= 3 ? FRASES.podio : FRASES.resto);
  if (enPicada()) { const g = guardado.ganadas ||= {}, uno = !red && rivales.length === 1; if (p === 1 && !red) { g[bravo] = (g[bravo] || 0) + 1; guardar(); } titulo = p === 1 ? '¡Ganaste la picada!' : uno ? `Te ganó ${rivales[0].nombre}` : tituloPuesto(p); frase = `${uno && p === 1 && g[bravo] > 1 ? `${rivales[0].nombre}: ya le ganaste ${g[bravo]} veces. ` : ''}Pasaste ${pic.n} ${pic.n === 1 ? 'auto' : 'autos'}, ${pic.finitos} ${pic.finitos === 1 ? 'finito' : 'finitos'}${pic.volados ? ` y ${pic.volados} ${pic.volados === 1 ? 'voló' : 'volaron'} por el aire` : ''}${pic.pozos ? `. Agarraste ${pic.pozos} ${pic.pozos === 1 ? 'pozo' : 'pozos'}` : ''}. ${pic.mejor ? `Tu mejor racha: ${miles(pic.mejor)} puntos.` : 'Pasá bien cerca sin tocar: suma puntos y carga el mate.'}`; }
  if (modo === 'derrape' && !red) { const a = guardado.derrapes[circ.id] || 0, nuevo = yo.pts > a; if (nuevo) guardado.derrapes[circ.id] = Math.round(yo.pts); titulo = `${miles(yo.pts)} puntos`; frase = nuevo && a ? `Nuevo récord de derrape. El anterior era ${miles(a)}.` : nuevo ? 'Primer récord de derrape en este circuito.' : `Tu récord acá es ${miles(a)}.`; }
  $('finEst').hidden = !prueba; if (prueba) {
    const v = prueba, r1 = rivales[0], falta = r1 && !r1.fin ? (vueltas * P.L - r1.prog) / Math.max(18, r1.v) : 0; ganadas = estrellas(v, { puesto: p, ventaja: falta, puntos: yo.pts, tiempo: reloj }); const era = guardado.niveles[v.n] || 0; if (ganadas > era) guardado.niveles[v.n] = ganadas;
    titulo = ganadas ? `¡Nivel ${v.n + 1} superado!` : `Nivel ${v.n + 1}: todavía no`; frase = ganadas === 3 ? (v.n === 23 ? 'Tres estrellas en el último nivel. La ciudad es tuya.' : 'Tres estrellas. Impecable.') : `Para ${ganadas ? 'la próxima estrella' : 'pasar'}: ${objetivos(v)[ganadas].toLowerCase()}.`;
    if (v.tipo === 'derrape') frase = `Hiciste ${miles(yo.pts)} puntos. ` + frase; if (v.tipo === 'reloj') frase = `Tu tiempo: ${min(reloj)}. ` + frase; $('finEst').replaceChildren(...estrellitas(ganadas)); $('finEst').setAttribute('aria-label', `${ganadas} de 3 estrellas`); if (!ganadas) son.silencio(false);
  }
  if (diario) { titulo = diario.kind === 'derrape' ? `${miles(yo.pts)} puntos` : tiempo(reloj); frase = 'Desafío de hoy completo. Podés mejorarlo hasta la medianoche.'; }
  const vsReto = contraReto(); if (vsReto) { titulo = vsReto.gano ? `¡Le ganaste a ${reto.de}!` : enPicada() && !vsReto.igual ? `Te ganó ${reto.de}` : titulo; frase = vsReto.frase; }
  if (enDuelo && !vsReto?.gano) titulo = vsReto?.igual ? '¡Empate!' : `Te ganó ${reto.de}`; const primera = guardado.nuevo; delete guardado.nuevo;
  premios(teniaP); guardar(); anotarMarca(); prepararCompartir(); sumarBarrio(vsReto?.gano ? 1 : solo ? undefined : p); $('finTitulo').textContent = titulo; $('finFrase').textContent = frase; $('tabla').hidden = solo;
  if (red) { red.pedir('finish', { best: isFinite(yo.mejor) ? Math.round(yo.mejor * 1000) / 1000 : null }).catch(() => {}); resultadosRed(); } else tablaDe([...rivales.map(r => ({ n: r.nombre, t: r.fin ?? null, g: r.prog })), { n: 'Vos', t: yo.fin, g: yo.prog, yo: 1 }].sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || b.g - a.g));
  const datos = [esCorta() ? ['Tu tiempo', tiempo(yo.tramo)] : ['Mejor vuelta', tiempo(yo.mejor)], ['Récord acá', tiempo(guardado.records[claveRec()])], enPicada() ? ['Mejor racha', `${miles(pic.mejor)} pts`] : ['Mejor derrape', `${miles(yo.mejorDer)} pts`], ['El chapista', yo.golpes ? `$ ${miles(Math.round((yo.golpes * 38 + yo.dano * 900) * yo.masa) * 1000)}` : 'Ni un rayón']];
  (opinion ||= new Opinion('vuelta-portena', $('finDatos').parentElement)).preguntar();
  $('finDatos').replaceChildren(...datos.map(([a, b]) => { const d = document.createElement('div'), x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; d.append(x, y); return d; }));
  $('otra').textContent = red ? 'Volver a la sala' : diario ? 'Mejorarlo' : prueba ? (ganadas && prueba.n < 23 ? 'Siguiente nivel' : ganadas ? 'Correrlo otra vez' : 'Reintentar') : (sigueEntera = !!primera && !red && !enDuelo && p <= 3 && !vueltas) ? 'Vuelta entera' : 'Revancha'; $('volver').textContent = prueba ? 'Ver niveles' : 'Menú'; setTimeout(() => { if (estado === 'fin') { mostrar('fin'); $('fin').scrollTop = 0; $('otra').focus({ preventScroll: true }); } }, 1700);
}
function papelitos() { for (let i = 0; i < 90; i++) fuegos[i % 3].tirar(yo.x + (Math.random() - .5) * 14, 3 + Math.random() * 5, -yo.y + (Math.random() - .5) * 14, yo.vx * .6 + (Math.random() - .5) * 8, 2 + Math.random() * 6, -yo.vy * .6 + (Math.random() - .5) * 8, 1.4 + Math.random()); if (momento === 'noche') for (let i = 0; i < 4; i++) setTimeout(cohete, i * 420); }
let coheteT = 4;
function cohete() { const o = P.en(yo.s + 150 + Math.random() * 160, (Math.random() - .5) * 90), y = 46 + Math.random() * 26, f = fuegos[Math.random() * 3 | 0]; for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28, b = Math.acos(2 * Math.random() - 1), v = 13 + Math.random() * 4; f.tirar(o.x, y, -o.y, Math.cos(a) * Math.sin(b) * v, Math.cos(b) * v + 3, Math.sin(a) * Math.sin(b) * v, 1 + Math.random() * .9); } son.estallido(); }
function cartel() {
  const n = ciudad.names; let q = n.at(-1); for (const c of n) if (c[0] <= yo.s + 8) q = c;
  if (q[1] !== calleAct) { calleAct = q[1]; const e = $('calle'); e.textContent = calleAct; e.classList.remove('nuevo'); void e.offsetWidth; e.classList.add('nuevo'); }
}

// ---------------------------------------------------------------- consejos en carrera: aparecen cuando sirven y se van cuando los hiciste
let consejoAct = '';
const K = (t) => { const k = document.createElement('kbd'); k.textContent = t; return k; };
function consejo(id, partes) { if (consejoAct === id) return; consejoAct = id; const late = /^derrapa|^aguanta/.test(id) ? 'mano' : id === 'mate' || id === 'larga' ? 'mate' : ''; for (const b of document.querySelectorAll('#tactil [data-k]')) b.classList.toggle('late', b.dataset.k === late); const e = $('consejo'); e.hidden = !id; if (id) e.replaceChildren(...partes); }
function consejos() {
  const g = guardado.tut, tactil = tocando || celu.par; if (estado === 'cuenta' && (g.manejo || 0) < 3) return celu.par ? consejo('celu', ['Doblá con el celu. Acelera solo']) : tactil ? (giro.anda ? consejo('incli', ['Incliná el celu para doblar. ' + (ayuda ? 'Acelera y frena solo' : 'Acelera solo')]) : consejo('flechas', ['Doblá con ', K('←'), ' ', K('→'), '. ' + (ayuda ? 'Acelera y frena solo' : 'Acelera solo')])) : consejo('teclas', [K('↑'), ' acelera, ', K('←'), ' ', K('→'), ' doblan']);
  if (estado === 'cuenta' && (g.larga || 0) < 3) return consejo('larga', ['Tocá ', K(tactil ? 'Mate' : 'Shift'), ' justo en el ¡Dale! y salís con envión']);
  if (estado !== 'carrera' || yo.fin || avisoT > .15) return consejo(''); // un cartel a la vez
  if (Math.abs(yo.f) < 4 && reloj > 1.5 && !tactil) return consejo('gas', [K('↑'), ' o ', K('W'), ' para acelerar']);
  if ((g.derrape || 0) < 3) {
    if (yo.der) { const n = nivelDe(yo.carga); return n ? consejo('suelta', ['Ahora ', Object.assign(document.createElement('b'), { textContent: 'soltá' }), ': salís con envión']) : consejo('aguanta', ['Aguantá hasta que cambien las chispas']); }
    let k = 0; for (let j = 6; j < 22; j++) { const q = P.k[(Math.max(0, yo.i) + j) % P.n]; if (Math.abs(q) > Math.abs(k)) k = q; }
    if (Math.abs(k) > .014 && yo.f > 13) { const l = k > 0 ? '←' : '→'; return consejo('derrapa' + l, tactil ? ['Mantené ', K('Derrape'), ' y doblá ', K(l)] : ['Mantené ', K('Espacio'), ' y doblá ', K(l), ' para derrapar']); }
  }
  if ((g.mate || 0) < 2 && yo.nitro > .3 && !yo.der && yo.f > 18 && Math.abs(P.k[(Math.max(0, yo.i) + 10) % P.n]) < .004) return consejo('mate', [K(tactil ? 'Mate' : 'Shift'), ' toma un mate: turbo']);
  consejo('');
}

// ---------------------------------------------------------------- minimapa
let mapaFondo, mt;
function mapa() {
  const c = $('mapa'), W = 230, H = 118, e = Math.min(2, devicePixelRatio || 1); c.width = W * e; c.height = H * e;
  const x0 = Math.min(...P.x), x1 = Math.max(...P.x), y0 = Math.min(...P.y), y1 = Math.max(...P.y), k = Math.min((W - 20) / (x1 - x0), (H - 20) / (y1 - y0));
  mt = (x, y) => [(10 + (x - x0) * k) * e, (H - 12 - (y - y0) * k) * e];
  mapaFondo = document.createElement('canvas'); mapaFondo.width = c.width; mapaFondo.height = c.height; const g = mapaFondo.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .8 * e; for (const s of ciudad.streets) { g.beginPath(); for (let i = 0; i < s.p.length; i += 2) g[i ? 'lineTo' : 'moveTo'](...mt(s.p[i], s.p[i + 1])); g.stroke(); }
  g.beginPath(); P.x.forEach((x, i) => g[i ? 'lineTo' : 'moveTo'](...mt(x, P.y[i]))); g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#10151c'; g.lineWidth = 7 * e; g.stroke(); g.strokeStyle = '#fff3cf'; g.lineWidth = 3.4 * e; g.stroke();
}
function pintarMapa() {
  const c = $('mapa'), g = c.getContext('2d'), e = c.width / 230; g.clearRect(0, 0, c.width, c.height); g.drawImage(mapaFondo, 0, 0);
  const pt = (x, y, col, r) => { const [a, b] = mt(x, y); g.beginPath(); g.arc(a, b, r * e, 0, 7); g.fillStyle = col; g.fill(); g.lineWidth = 1.2 * e; g.strokeStyle = '#10151c'; g.stroke(); };
  for (const r of otros()) pt(r.x, r.y, r.color || '#e8574a', r.remoto || tra.activo ? 3.8 : 3); pt(yo.x, yo.y, red ? '#fff' : '#f7c415', 4.6);
}

// ---------------------------------------------------------------- cuadro
function voltear(a, dt) { // la vuelta en el aire de un auto que corre: gira sobre su centro y siempre cae parado
  const cae = pasoVuelo(a, dt), m = a.m, u = a.vu, r = m.rotation; if (cae) caida(a, cae); r.order = 'YXZ'; r.x = r.z = 0; if (!a.vu) return;
  const h = m.userData.alto / 2, s = Math.sin(u.r) * h, c = Math.cos(u.r) * h, q = r.y; m.position.y += u.y + h - c; if (u.eje === 'x') { r.x = u.r; m.position.x -= Math.sin(q) * s; m.position.z -= Math.cos(q) * s; } else { r.z = u.r; m.position.x += Math.cos(q) * s; m.position.z -= Math.sin(q) * s; }
}
function acomodar(a, dt, v) {
  if (a !== yo) { const l = Math.hypot(a.x - yo.x, a.y - yo.y), f = l < (tactil ? 20 : 110); a.m.visible = l < 420; if (a.fino !== f) { a.fino = f; for (const o of a.m.userData.finos) o.visible = f; for (const r of a.m.userData.ruedas) r.dir.visible = f; a.m.userData.lejos.visible = !f; } }
  const u = a.m.userData, s = u.sus ||= { x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0 }; a.m.position.set(a.x, .05, -a.y); a.m.rotation.y = a.h + Math.PI / 2; if (a.vu || a.volo) { voltear(a, dt); a.volo = !!a.vu; }
  for (const r of u.ruedas) { r.giro.rotation.x += v * dt / r.r; if (r.del) r.dir.rotation.y = -(a.dir || 0) * .42 + (a.der ? a.der * a.beta * .8 : (a.beta && !a.der ? -a.beta : 0)); }
  // suspension: resorte con golpe propio, para que cada choque mueva la carroceria
  const tz = lim((a.rumbo || (a.beta || 0) * .9) * (v || 0) * -.0026, -.09, .09), tx = lim(-(a.ac || 0) * .0018, -.035, .05), h = Math.min(dt, .033), k = 120, am = 11;
  s.vx += (-(s.x - tx) * k - s.vx * am) * h; s.vz += (-(s.z - tz) * k - s.vz * am) * h; s.vy += (-s.y * 150 - s.vy * 10) * h; s.x = lim(s.x + s.vx * h, -.22, .22); s.z = lim(s.z + s.vz * h, -.26, .26); s.y = lim(s.y + s.vy * h, -.09, .3);
  u.cuerpo.rotation.set(s.x, 0, s.z); u.cuerpo.position.y = Math.abs(s.z) * .25 + s.y + (Math.abs(v) > 3 ? Math.sin(a.x * 1.7 + a.y) * .006 : 0);
}
function estela(a, dt) { // humo, goma y chispas de cada auto que derrapa
  const patina = a.der || Math.abs(a.beta || 0) > .16 || Math.abs(a.lat || 0) > 4.2 || (a.fl & 4) || Math.abs(a.giro || 0) > 1.6 || Math.abs(a.vg || 0) > 2, v = Math.abs(a.f ?? a.v ?? 0), si = patina && v > 6, mio = a === yo; a.patina = si;
  if (!mio && (a.x - yo.x) ** 2 + (a.y - yo.y) ** 2 > 14000) return; const n = mio && a.der ? nivelDe(a.carga) : 0; let q = 0;
  for (const r of a.m.userData.ruedas) {
    if (r.del) continue; q++; const c = Math.cos(a.h), s = Math.sin(a.h), f = r.dir.position.z, l = r.dir.position.x, x = a.x + c * f - s * l, y = a.y + s * f + c * l; huellas.marcar(a.m.id * 4 + q, x, -y, si);
    if (si && Math.random() < dt * (mio ? 48 : 24)) humo.tirar(x, .3, -y, a.vx * .22 + (Math.random() - .5) * 2, .8 + Math.random() * 1.3, -a.vy * .22 + (Math.random() - .5) * 2, .75 + Math.random() * .45);
    if (momento === 'lluvia' && v > 14 && Math.random() < dt * (mio ? 26 : 10)) humo.tirar(x, .25, -y, a.vx * .55 + (Math.random() - .5) * 2.5, 1.2 + Math.random() * 1.6, -a.vy * .55 + (Math.random() - .5) * 2.5, .4 + Math.random() * .25);
    if (n) for (let j = 0; j < 2; j++) if (Math.random() < dt * 60) nivelCh[n - 1].tirar(x, .12, -y, a.vx * .55 + (Math.random() - .5) * 5, 1 + Math.random() * 3.4, -a.vy * .55 + (Math.random() - .5) * 5, .18 + Math.random() * .2);
  }
  if ((a.dano > .5 || a.fl & 8) && Math.random() < dt * 22 * (a.dano || .7)) { const q2 = a.m.userData.largo * .38; polvo.tirar(a.x + Math.cos(a.h) * q2, a.m.userData.alto * .7, -(a.y + Math.sin(a.h) * q2), (a.vx || 0) * .4, 1.6, -(a.vy || 0) * .4, 1.1); }
  if (a.turbo || a.fl & 2) { const c = Math.cos(a.h), s = Math.sin(a.h), b = a.m.userData.largo / 2; for (let i = 0; i < 2; i++) chispas.tirar(a.x - c * b, .4, -(a.y - s * b), a.vx * .75 + (Math.random() - .5) * 3, Math.random() * 1.5, -a.vy * .75 + (Math.random() - .5) * 3, .16); }
}
let dirigible = null, nCuadro = 0, nivelCh = [], ant = performance.now(), nHud = 0, vuelo = 0, tListo = Infinity;
const PASO = 1 / 120, aliviar = (n) => { if (recorte) recorte.escala = [1, .75, .55, .55][n]; sol.shadow.intensity = n > 2 ? 0 : 1; sol.shadow.autoUpdate = !tactil && n < 3; };
let saltea = false;
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const real = ahora - ant; if (tactil && real < 10 && (saltea = !saltea)) return; // pantallas de 120: 60 parejos gastan y calientan la mitad
  ant = ahora; let dt = Math.min(.05, pulso.paso(real) / 1000); if (estado === 'carga' || !P) return; if (repe) return cuadroRepe(dt); const t0 = performance.now();
  if (quieta > 0) { quieta -= dt; dt *= .04; } else if (lenta > 0) { lenta -= dt; dt *= .26; }
  if (estado !== 'pausa') { avanzar(dt); }
  if (dirigible) volarDirigible(dt); if (yo) lluvia.paso(dt, C, estado === 'menu' ? 0 : yo.vx, estado === 'menu' ? 0 : -yo.vy);
  if (nCuadro++ % 5 === 0) recorte.paso(C.position.x, C.position.z);
  if (estado === 'carrera' && real < 400) { flu.n++; flu.t += real; }
  calor.antes(estado === 'carrera' ? 1 : 5); R.render(E, C); calor.despues();
  if (t0 > tListo && !document.hidden && !calor.l.length) regula.cuadro(real, performance.now() - t0, estado !== 'carrera');
}
function avanzar(dt) {
  flamear(performance.now() / 1000); for (const p of [chispas, humo, polvo, ...nivelCh, ...fuegos, pedazos]) p.paso(dt);
  if (momento === 'noche' && (coheteT -= dt) < 0) { coheteT = 3 + Math.random() * 7; if (estado !== 'menu') cohete(); }
  if (espectro) espectro.visible = false; if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').className = '';
  if (estado === 'menu') return volar(dt);
  if (estado === 'cuenta') { const a = Math.ceil(cuenta); cuenta = red ? (red.sala ? (red.sala.startAt - red.ahora) / 1000 : 0) : cuenta - dt; const b = Math.ceil(cuenta); if (b !== a || b <= 0) { if (b > 0) { if (b < 4) { mensaje(String(b), .95); son.bip(0); } } else { mensaje('¡Dale!', 1); son.bip(1); estado = 'carrera'; if (enDuelo && guia.salida.v > 8) { const v = guia.salida.v; yo.vx = Math.cos(yo.h) * v; yo.vy = Math.sin(yo.h) * v; son.envion(1); } if (yo.salio === 2) premioLargada(); guardado.tut.manejo = (guardado.tut.manejo || 0) + 1; } } }
  const corre = estado === 'carrera' || estado === 'fin', md = mandos(); if (estado === 'cuenta' || estado === 'carrera') toqueLargada(md); if (espectro && estado !== 'fin') moverFantasma();
  if (corre) {
    const m = estado === 'fin' ? { dir: lim(yo.d * -.12 + ang(yo.h, P.en(yo.s + 12)) * -1.6, -1, 1), gas: yo.f < 14 ? .5 : 0, freno: yo.f > 24 ? .4 : 0 } : estado !== 'carrera' ? md : ayuda || conCelu() ? ayudar(yo, md) : frenaSolo ? frenar(yo, md) : md; if (m.turbo && yo.nitro > 0 && !yo.usaMate) { yo.usaMate = 1; guardado.tut.mate = (guardado.tut.mate || 0) + 1; }
    // el cuadro se reparte justo en pasos iguales: si sobra tiempo, el auto tiembla contra la camara
    const pasos = Math.max(1, Math.ceil(dt / PASO - .05)), h = dt / pasos; for (let i = 0; i < pasos; i++) { reloj += h; manejar(yo, m, h); for (const r of rivales) correr(r, h); if (red) for (const r of remotos.values()) moverRemoto(r, h); if (tra.activo) tra.paso(h, [yo, ...otros()], (c) => son.bocinazo(c.t.id === 'colectivo'), caida); contactos(); if (estado === 'carrera') { transito(h); vueltasYmates(h); } }
    if (estado === 'carrera') cinta.grabar(reloj, yo, otros()); if (red) transmitir(dt); bultos.paso(dt, [yo, ...otros()], (a, b, v) => { if (a === yo) { son.golpe(1.5 + v * .06, 'cosa'); sacudon = Math.min(1, sacudon + .12); yo.vx *= .985; yo.vy *= .985; } }); baches.paso([yo, ...otros()], pisar); if (gritoT > 0 && (gritoT -= dt) < 2.4) $('grito').className = '';
    // contramano o trabado
    const t = P.en(yo.s), pv = yo.vx * t.tx + yo.vy * t.ty; sueltoT = pv < -3 && !yo.der && Math.abs(yo.giro) < 1 ? sueltoT + dt : 0; if (sueltoT > 1.2 && estado === 'carrera') mensaje('Contramano', .3);
    if (yo.roza) { const q = yo.roza, x = yo.x + t.ty * q * yo.m.userData.W / 2, y = yo.y - t.tx * q * yo.m.userData.W / 2; chispas.tirar(x, .5, -y, yo.vx * .6 + (Math.random() - .5) * 3, 1 + Math.random() * 2, -yo.vy * .6 + (Math.random() - .5) * 3, .3); if (Math.random() < dt * 8) rayar(yo.m, -q * yo.m.userData.W / 2, .12); }
  } else { yo.f = 0; yo.lat = 0; for (const r of rivales) correr(r, 0); if (red) for (const r of remotos.values()) moverRemoto(r, dt); }
  yo.frena = tecla.ArrowDown || tecla.KeyS || dedo.freno; acomodar(yo, dt, yo.f || 0); estela(yo, dt); for (const r of otros()) { acomodar(r, dt, r.v); estela(r, dt); }
  for (const a of [yo, ...otros()]) for (const l of a.m.userData.freno) l.color.set((a === yo ? yo.frena : a.fl & 1) ? '#ff2a20' : momento === 'tarde' ? '#7a0d10' : '#b81814');
  son.motor(Math.abs(yo.f || 0) / yo.cfg.vel, estado === 'cuenta' ? .3 : md.gas, yo.patina, yo.turbo, false, !!yo.roza);
  if (tra.activo && nCuadro % 6 === 0) for (const c of tra.l) if (c.vu?.quieto && (c.x - yo.x) ** 2 + (c.y - yo.y) ** 2 < 6400) humo.tirar(c.x, 1.2, -c.y, .4, 1.6 + Math.random(), .3, 1.3); // humean los que quedaron dados vuelta
  camara(dt); if (tra.activo) { C.getWorldDirection(v3); tra.dibujar(C.position.x, -C.position.z, v3.x, -v3.z); }
  luzSobre(yo.x + Math.cos(yo.h) * 38, yo.y + Math.sin(yo.h) * 38);
  if (faros.visible) { faros.position.set(yo.x + Math.cos(yo.h) * 2, 1.1, -(yo.y + Math.sin(yo.h) * 2)); faros.target.position.set(yo.x + Math.cos(yo.h) * 24, .2, -(yo.y + Math.sin(yo.h) * 24)); }
  if (msjT > 0 && (msjT -= dt) <= 0) $('mensaje').className = '';
  if (corre) palomas.paso(dt, yo); if (estado === 'carrera') son.barrio(circ.id, dt, momento);
  if (++nHud % 3 === 0) hud();
}
const ang = (h, o) => corto(Math.atan2(o.ty, o.tx) - h);
let luzX, luzY, luzN = 0;
function luzSobre(x, y) {
  const q = tactil ? 12 : 4; x = Math.round(x / q) * q; y = Math.round(y / q) * q; if (tactil && (luzX !== x || luzY !== y || ++luzN > 120)) { sol.shadow.needsUpdate = regula.alivio < 3; luzN = 0; } luzX = x; luzY = y; // en el celu las sombras de la ciudad se rehacen cada cuatro metros, no en cada cuadro
  sol.target.position.set(x, 0, -y); sol.position.set(x, 0, -y).addScaledVector(dirSol, 260); }
let rolido = 0;
function camara(dt) {
  const v = Math.abs(yo.f || 0), al = yo.m.userData.alto, atras = [(5.7 + al * .95) * (C.aspect < 1 ? 1.08 + al * .1 : 1), 10.5 + al, -.35][camModo], alto = [1.9 + al * .8, 4.4 + al * .6, al * .82][camModo];
  const vh = Math.hypot(yo.vx, yo.vy) > 5 && camModo < 2 ? Math.atan2(yo.vy, yo.vx) : yo.h, dh = corto(vh - yo.h), h = yo.h + lim(dh, -.9, .9) * (Math.abs(yo.giro) > 1.2 ? .95 : .62);
  v3.set(yo.x - Math.cos(h) * atras, alto, -(yo.y - Math.sin(h) * atras));
  if (camModo === 2) camP.copy(v3); else { const k = 1 - Math.exp(-dt * 9); camP.x += yo.vx * dt; camP.z -= yo.vy * dt; camP.lerp(v3, k); }
  const m = camModo === 2 ? yo.h : yo.h + dh * .35; v3.set(yo.x + Math.cos(m) * 9, camModo === 2 ? al * .8 : al * .75 + .35, -(yo.y + Math.sin(m) * 9)); camO.x += yo.vx * dt; camO.z -= yo.vy * dt; camO.lerp(v3, camModo === 2 ? 1 : 1 - Math.exp(-dt * 13));
  C.position.copy(camP); sacudon *= Math.exp(-dt * 6); if (sacudon > .01) { C.position.x += (Math.random() - .5) * sacudon * .5; C.position.y += (Math.random() - .5) * sacudon * .4; }
  C.lookAt(camO); rolido = mez(rolido, yo.der ? -yo.der * yo.beta * .085 : 0, 1 - Math.exp(-dt * 5)); C.rotateZ(rolido + (sacudon > .05 ? (Math.random() - .5) * sacudon * .05 : 0)); golpazo *= Math.exp(-dt * 3.5);
  const fov = (C.aspect < 1 ? 76 : 60) + v * .2 + (yo.turbo ? 8 : 0) + (yo.der ? 4 : 0) + golpazo * 13; if (Math.abs(C.fov - fov) > .05) { C.fov = mez(C.fov, fov, 1 - Math.exp(-dt * 5)); C.updateProjectionMatrix(); }
}
// paseo de helicoptero detras del menu
let TOMAS = []; const fijaToma = { v: -1 };
function armarTomas() {
  TOMAS = [...(circ.tomas || [])]; const n = circ.tomas ? 3 : 6;
  for (let i = 0; i < n; i++) { const s = circ.largada + (i + .3) * P.L / n, a = P.en(s, -4), b = P.en(s + 170, 5), c = P.en(s + 420, 0); TOMAS.push([[a.x, a.y, 10 + i * 5], [b.x, b.y, 20 + i * 6], [c.x, c.y, 9]]); } vuelo = 0;
}
function volar(dt) {
  if (!$('taller').hidden && yo) return posar(dt);
  vuelo += dt / 13; const [a, b, m] = TOMAS[fijaToma.v >= 0 ? fijaToma.v : Math.floor(vuelo) % TOMAS.length], t = vuelo % 1, q = t * t * (3 - 2 * t);
  C.position.set(mez(a[0], b[0], q), mez(a[2], b[2], q), -mez(a[1], b[1], q)); C.lookAt(m[0], m[2], -m[1]); if (C.fov !== 58) { C.fov = 58; C.updateProjectionMatrix(); }
  luzSobre(mez(C.position.x, m[0], .45), -mez(C.position.z, -m[1], .45));
}
const pon = (id, campo, v) => { const e = $(id); v = String(v); if (e[campo] !== v) e[campo] = v; }; // reescribir lo mismo obliga a rearmar la pantalla
function hud() {
  const v = Math.abs(yo.f || 0); pon('vel', 'textContent', Math.round(v * 3.6)); $('aguja').style.strokeDashoffset = 264 * (1 - lim(v / 72, 0, 1) * .75);
  if (tactil) $('volante').firstElementChild.style.left = Math.round(50 + yo.dir * 50) + '%';
  $('nitro').style.width = yo.nitro * 100 + '%'; $('veloz').style.opacity = lim((v - 44) / 30, 0, .5) + (yo.turbo ? .35 : 0) + (rebufo > .5 ? .2 : 0);
  const comp = compite() || red, der = modo === 'derrape' && !red; pon('puesto', 'textContent', comp ? puesto() : ''); pon('de', 'textContent', comp ? `º de ${otros().length + 1}` : der ? `${miles(yo.pts)} pts` : enDuelo ? `Contra ${reto.de}` : prueba || diario ? 'Contra reloj' : 'Vuelta libre'); pon('de', 'className', der ? 'pts' : '');
  pon('vuelta', 'textContent', esCorta() ? `Meta a ${Math.max(0, Math.ceil((P.corta - yo.prog) / 10) * 10)} m` : modo !== 'libre' ? `Vuelta ${lim(yo.vuelta + 1, 1, vueltas)}/${vueltas}` : `Vuelta ${yo.vuelta + 1}`); pon('crono', 'textContent', tiempo(yo.tv || .0001)); pon('record', 'textContent', prueba ? meta() : diario ? 'Desafío de hoy' : retoAca() ? `Reto ${marcaTxt(reto.tipo, reto.valor)}` : der ? `Récord ${miles(guardado.derrapes[circ.id] || 0)} pts` : `Récord ${tiempo(guardado.records[claveRec()])}`);
  const dif = estado === 'carrera' && modo !== 'derrape' && yo.tv > 2 ? guia.diferencia(yo.tv, yo.prog - yo.vuelta * P.L) : null; pon('delta', 'textContent', dif == null || Math.abs(dif) > 60 ? '' : `${dif < 0 ? '−' : '+'}${Math.abs(dif).toFixed(1).replace('.', ',')}`); pon('delta', 'className', dif < 0 ? 'mejor' : '');
  if (yo.der || yo.linkT > 0) { if (yo.cadena > 60) { const n = nivelDe(yo.carga); pon('derPts', 'textContent', miles(yo.cadena) + (yo.multi > 1 ? ` ×${yo.multi}` : '')); pon('derTxt', 'textContent', yo.der ? ['Derrape', 'Envión', 'Envión doble', '¡Envión al mango!'][n] : 'Enganchá otro'); pon('derrape', 'className', `ver n${n}`); } }
  $('tDer').classList.toggle('on', !!yo.der); $('tMate').classList.toggle('on', !!yo.turbo); $('tMate').classList.toggle('listo', yo.nitro > .3); consejos(); cartel(); if (nHud % 2) pintarMapa();
}

// ---------------------------------------------------------------- niveles
const estrellitas = (n) => [0, 1, 2].map(i => { const e = document.createElement('i'); e.textContent = '★'; if (i < n) e.className = 'si'; return e; });
function meta() { // lo que falta para la proxima estrella
  const v = prueba, q = v.tipo === 'reloj' ? v.metas.filter(t => reloj <= t).length : v.tipo === 'derrape' ? Math.min(3, estrellas(v, { puntos: yo.pts }) + 1) : 0;
  return v.metas ? (q ? `${'★'.repeat(q)} ${v.tipo === 'reloj' ? min(v.metas[q - 1]) : miles(v.metas[q - 1]) + ' pts'}` : 'Fuera de tiempo') : `Nivel ${v.n + 1}`;
}
const abierto = (n) => !n || !!guardado.niveles[n - 1];
let mirado = 0;
function verNiveles(n) {
  if (red) return; son.arrancar(); if (estado !== 'menu' || diario) alMenu(); const sig = NIVELES.findIndex(v => !guardado.niveles[v.n]); mirado = n ?? (sig < 0 ? 23 : sig);
  $('nivTotal').textContent = `${Object.values(guardado.niveles).reduce((a, b) => a + b, 0)} de 72 estrellas`;
  $('nivLista').replaceChildren(...CATEGORIAS.map((t, c) => { const s = document.createElement('div'), h = document.createElement('h3'), g = document.createElement('div'); g.className = 'grillaN'; h.textContent = t; g.append(...NIVELES.filter(v => v.cat === c).map(v => {
    const b = document.createElement('button'), nu = document.createElement('b'), ba = document.createElement('span'), ti = document.createElement('small'), es = document.createElement('em'), e = guardado.niveles[v.n] || 0; b.type = 'button'; b.dataset.n = v.n; b.disabled = !abierto(v.n); nu.textContent = v.n + 1; ba.textContent = v.barrio; ti.textContent = NOMBRES[v.tipo]; es.append(...estrellitas(e)); es.setAttribute('aria-label', b.disabled ? 'Cerrado' : `${e} de 3 estrellas`); b.append(nu, ba, ti, es); b.onclick = () => mirar(v.n); return b;
  })); s.append(h, g); return s; }));
  mostrar('niveles'); $('menu').hidden = true; mirar(mirado); $('nivLista').querySelector(`[data-n="${mirado}"]`).scrollIntoView({ block: 'center' }); $('jugarN').focus({ preventScroll: true });
}
function mirar(n) {
  mirado = n; const v = NIVELES[n], e = guardado.niveles[n] || 0; for (const b of $('nivLista').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.n === String(n));
  $('nivT').textContent = `${n + 1}. ${v.barrio}, ${NOMBRES[v.tipo].toLowerCase()}`; $('nivO').replaceChildren(...objetivos(v).map((t, i) => { const l = document.createElement('li'), s = document.createElement('span'); s.textContent = '★'.repeat(i + 1); if (i < e) l.className = 'si'; l.append(s, ` ${t}`); return l; }));
}
async function jugarNivel(n) {
  if (cargando || !abierto(n)) return; const v = NIVELES[n], b = $('jugarN'), a0 = antes; son.arrancar(); await prepararCelu();
  if ($('niveles').hidden) { for (const r of rivales) r.m.visible = false; if (circ.id !== v.circ) { alMenu(); verNiveles(n); } } mirado = n; antes = a0 || { modo, vueltas, momento };
  if (circ.id !== v.circ) { b.disabled = true; try { await cargarCircuito(v.circ, (p) => { b.textContent = p < 1 ? `Cargando ${Math.round(p * 100)}%` : 'Correr'; }); } catch (e) { console.error(e); $('nivT').textContent = `No se pudo cargar ${v.barrio}. Revisá la conexión.`; antes = null; return; } finally { b.disabled = false; b.textContent = 'Correr'; } }
  prueba = v; modo = v.modo; vueltas = v.vueltas; ambientar(v.hora); guardado.auto = AUTOS[elegido].id; guardar(); crearYo(); grilla(); ubicar(rivales.length); empezar(); cuenta = 3.6;
}
function dejarPrueba() { if (!antes) return; probarAviso(null, dirigible); ({ modo, vueltas } = antes); ambientar(antes.momento); antes = prueba = diario = null; enDuelo = false; marcar('circuitos', circ.id); $('frase').textContent = circ.frase; }

// ---------------------------------------------------------------- pantallas
// ---------------------------------------------------------------- publicidad
const LINK = (medio) => `https://malkadigital.com/?utm_source=menduch&utm_medium=${medio}&utm_campaign=vuelta-portena`, WSP = (t) => `https://wa.me/5491169014504?text=${encodeURIComponent(t)}`;
const suAviso = () => ({ ...MUESTRA, titulo: $('pubNombre').value.trim() || 'Tu negocio', bajada: $('pubRubro').value.trim() });
function pintarAviso() { const c = $('pubMuestra'); apaisado(c.getContext('2d'), c.width, c.height, suAviso()); const n = $('pubNombre').value.trim(), q = $('pubRubro').value.trim(); $('pubWsp').href = WSP(`Hola MalkaDigital, vengo de Vuelta Porteña y quiero publicitar mi negocio en el juego.${n ? ` Se llama ${n}${q ? ` (${q})` : ''}.` : ''}`); }
function verPubli() { if (red) return; if (estado !== 'menu') alMenu(); mostrar('publi'); contar('publicitar'); if (!$('pubNombre').value) { const p = probado(); $('pubNombre').value = p?.titulo ?? ''; $('pubRubro').value = p?.bajada ?? ''; } pintarAviso(); if (!tactil) $('pubNombre').focus(); }
async function probarEnCalle() { if (cargando) return; son.arrancar(); await prepararCelu(); antes ||= { modo, vueltas, momento }; modo = 'libre'; crearYo(); grilla(); ubicar(0, primerPortico - 95); probarAviso(suAviso(), dirigible); empezar(); cuenta = 3.6; }
function volarDirigible(dt) {
  if (estado === 'menu') { C.getWorldDirection(v3); const l = Math.hypot(v3.x, v3.z) || 1, dx = v3.x / l, dz = v3.z / l; return dirigible.paso(dt, C.position.x + dx * 170 - dz * 96, C.position.y + v3.y * 170 + 22, C.position.z + dz * 170 + dx * 96, C.position); }
  const o = P.en(yo.s + 215, 30 + Math.sin(reloj * .07) * 12, dirigible.o ||= {}); dirigible.paso(dt, o.x, 57, -o.y, C.position, estado === 'cuenta' && cuenta > 3.4);
}

// ---------------------------------------------------------------- taller: las pinturas que ganaste, sobre tu auto en la calle
let vueltaT = 0;
function posar(dt) {
  vueltaT += dt * .35; const ancho = innerWidth > innerHeight, r = (5.4 + yo.m.userData.largo * .55) * (ancho ? 1 : 1.4), a = yo.h + .7 + vueltaT; C.position.set(yo.x + Math.cos(a) * r, 1.5 + yo.m.userData.alto * .55, -(yo.y + Math.sin(a) * r));
  C.lookAt(yo.x, yo.m.userData.alto * .45, -yo.y); if (C.fov !== 50) { C.fov = 50; C.updateProjectionMatrix(); } if (ancho) C.setViewOffset(innerWidth, innerHeight, innerWidth * -.2, 0, innerWidth, innerHeight); else C.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .24, innerWidth, innerHeight); luzSobre(yo.x, yo.y);
}
function ponerEnPose() { crearYo(); ubicar(0); yo.i = -1; for (const r of rivales) r.m.visible = false; yo.m.visible = true; acomodar(yo, .016, 0); }
function verTaller(auto) {
  if (cargando || red) return; if (estado !== 'menu') alMenu(); if (auto != null && auto !== elegido) { elegido = auto; marcar('autos', auto); ubicarLlave(); } mostrar('taller'); $('menu').hidden = true; contar('taller'); ponerEnPose(); pintarTaller(); $('tallerVolver').focus({ preventScroll: true });
}
function pintarTaller() {
  const id = AUTOS[elegido].id, act = taller.de(id).id, r = taller.racha(); marcar('tAutos', elegido);
  $('pinturas').replaceChildren(...PINTURAS.map(p => {
    const b = document.createElement('button'), i = document.createElement('i'), n = document.createElement('b'), s = document.createElement('small'), si = taller.abierta(p), c = p.pintura ? p : AUTOS[elegido]; b.type = 'button'; b.setAttribute('aria-pressed', p.id === act); b.disabled = !si;
    i.style.background = `linear-gradient(135deg, ${c.pintura} 0 48%, ${c.banda || c.techo} 48% 62%, ${c.techo} 62%)`; n.textContent = p.nombre; s.textContent = si ? (p.id === act ? 'Puesta' : 'Es tuya') : taller.pide(p); b.append(i, n, s);
    b.onclick = () => { taller.elegir(id, p.id); guardar(); ponerEnPose(); pintarTaller(); pintarLlave(); }; return b;
  }));
  $('tallerNota').textContent = `Tenés ${taller.estrellas} de 72 estrellas${r > 1 ? ` y corriste ${r} días seguidos` : ''}. ${taller.proxima()}`;
}
// el boton va al pie de la tarjeta del auto elegido
function ubicarLlave() { const c = $('autos').querySelector('[aria-pressed=true]'), b = $('bTaller'); if (!c) return; b.style.left = `${c.offsetLeft + 8}px`; b.style.width = `${c.offsetWidth - 16}px`; b.style.top = `${c.offsetTop + c.offsetHeight - b.offsetHeight - 8}px`; }
function pintarLlave() { const c = taller.pintar(AUTOS[elegido]); $('llaveMuestra').style.background = `linear-gradient(135deg, ${c.pintura} 0 52%, ${c.techo} 52%)`; ubicarLlave(); }

// ---------------------------------------------------------------- noticias en el menu: te pasaron, sumaste un dia
let espera = 0, instala = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); instala = e; });
function ofrecerInstalar() { // una sola vez, y a quien ya jugo
  if (guardado.instalar || !tactil || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone) return; const iphone = /iPhone|iPod/.test(navigator.userAgent) && 'standalone' in navigator; if (!instala && !iphone) return;
  guardado.instalar = 1; guardar(); if (instala) noticia('Poné el juego en tu celu: abre a pantalla completa.', 'Instalar', () => { instala.prompt(); contar('instalar'); instala = null; }); else noticia('Para jugar a pantalla completa: Compartir y “Agregar a inicio”.', 'Entendido', () => contar('instalar'));
}
const callar = () => { clearTimeout(espera); $('noticia').hidden = true; };
function noticia(texto, boton, hacer) { $('notTxt').textContent = texto; $('notBot').hidden = !boton; $('notBot').textContent = boton || ''; $('notBot').onclick = () => { callar(); hacer(); }; $('noticia').hidden = false; clearTimeout(espera); espera = setTimeout(callar, 14000); }
function anotarPuesto(tabla, id, rank, score) { const l = guardado.puestos ||= {}; if (tabla !== 'dia') { l[`${tabla}:${id}`] = { r: rank, s: score, t: Date.now() }; guardar(); } }
async function novedades() {
  const l = Object.entries(guardado.puestos || {}).sort((a, b) => b[1].t - a[1].t).slice(0, 4);
  for (const [k, v] of l) {
    const [tabla, id] = k.split(':'); let r; try { r = await marcas.puesto(id, tabla, v.s); } catch { return; } if (r.rank <= v.r || !r.above) { v.r = r.rank; continue; }
    v.r = r.rank; guardar(); if (estado !== 'menu' || $('menu').hidden) return;
    return noticia(`${r.above.name} te bajó al ${r.rank}.º puesto en ${barrioDe(id)}.`, 'Revancha', async () => { const m = tabla === 'derrape' ? 'derrape' : 'carrera'; $('modos').querySelector(`[data-v="${m}"]`)?.click(); $('vueltas').querySelector(`[data-v="${tabla === 'corta' ? 0 : 1}"]`)?.click(); if (circ.id !== id) { marcar('circuitos', id); await elegirCircuito(id); } if (circ.id === id) largar(); });
  }
  const n = taller.racha(); if (n && !taller.corrioHoy() && estado === 'menu' && !$('menu').hidden) noticia(`Venís corriendo ${n === 1 ? 'desde ayer' : `${n} días seguidos`}. Una hoy y sumás otro.`, 'Desafío de hoy', correrDiario); else if (estado === 'menu' && !$('menu').hidden && $('noticia').hidden) ofrecerInstalar();
}
// lo que ganaste al terminar: un dia mas o una pintura
function premios(antesP) {
  const e = $('finPremio'), n = taller.sumarDia(), nuevas = PINTURAS.filter(p => taller.abierta(p) && !antesP.includes(p.id)); e.replaceChildren(); e.hidden = !nuevas.length && n < 2; if (e.hidden) return;
  const t = document.createElement('span'); t.textContent = nuevas.length ? `Ganaste la pintura ${nuevas.map(p => p.nombre).join(' y ')}.` : `${n} días seguidos corriendo. ${n < 3 ? 'Al tercero ganás la pintura Celeste y blanco.' : n < 7 ? 'A los siete ganás la pintura Medianoche.' : 'Tremendo.'}`; e.append(t);
  if (nuevas.length && !red) { const b = document.createElement('button'); b.type = 'button'; b.className = 'enlace'; b.textContent = 'Ponésela al auto'; b.onclick = () => { taller.elegir(AUTOS[elegido].id, nuevas.at(-1).id); guardar(); verTaller(); }; e.append(' ', b); }
}

// ---------------------------------------------------------------- foto para historias
let fotoLista = null;
async function compartirFoto() {
  const b = $('finFoto'), era = 'Foto para historias'; if (b.disabled || estado !== 'fin') return; b.disabled = true;
  try {
    contar('foto'); const l = document.createElement('canvas'), der = modo === 'derrape', p = fin.p, comp = compite() && !red;
    sacarFoto({ R, E, C, yo, lienzo: l, dibujar: (x) => rotular(x, { grande: der ? miles(yo.pts) : tiempo(esCorta() ? yo.tramo : isFinite(yo.mejor) ? yo.mejor : reloj), chico: der ? 'puntos derrapando' : enDuelo ? 'contra un amigo' : comp ? (p === 1 ? (enPicada() ? 'Gané la picada' : 'Gané la carrera') : `Llegué ${p}.º de ${rivales.length + 1}`) : esCorta() ? 'carrera corta' : 'mejor vuelta', lugar: `${circ.nombre}, Buenos Aires`, nombre: guardado.nombre }) }); medir(); encuadrar();
    const blob = await new Promise(r => l.toBlob(r, 'image/jpeg', .9)); fotoLista = new File([blob], 'vuelta-portena.jpg', { type: 'image/jpeg' });
    if (tactil && navigator.canShare?.({ files: [fotoLista] })) { try { await navigator.share({ files: [fotoLista], text: `Corré contra mí en Vuelta Porteña 🏁 ${location.origin}${location.pathname}?r=ig` }); } catch (e) { if (e.name !== 'AbortError') throw e; } } else { const a = document.createElement('a'); a.href = URL.createObjectURL(fotoLista); a.download = fotoLista.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); b.textContent = 'Foto guardada'; setTimeout(() => { b.textContent = era; }, 2500); }
  } catch (e) { console.warn(e); b.textContent = 'No se pudo'; setTimeout(() => { b.textContent = era; }, 2500); } finally { b.disabled = false; }
}

const PANT = ['celu', 'taller', 'records', 'repe', 'publi', 'carga', 'menu', 'fin', 'pausa', 'ayuda', 'amigos', 'niveles'];
function mostrar(k) { for (const i of PANT) $(i).hidden = i !== k && !(i === 'menu' && k === 'ayuda' && estado === 'menu'); if (k !== 'menu') callar(); $('hud').hidden = estado === 'menu' || k === 'carga' || k === 'repe'; $('tactil').hidden = !(tactil && !k); document.body.dataset.p = k === 'carga' ? 'inicio' : estado === 'menu' ? 'menu' : k || 'juego'; encuadrar(); if (k !== '') consejo(''); }
let trasAyuda = null;
function verAyuda(luego) { trasAyuda = luego; mostrar('ayuda'); $('entendi').focus(); }
async function largar() {
  if (cargando) return; son.arrancar(); await prepararCelu(); Object.assign(guardado, { auto: AUTOS[elegido].id, momento, modo, circuito: circ.id });
  guardar(); // sin ayuda previa: los consejos salen en carrera
  crearYo(); grilla(); ubicar(modo === 'carrera' ? 5 : modo === 'picada' ? 1 : 0); empezar(); cuenta = 3.6;
}
let tramosHechos = 0, yaLlego = false, seFue = false, envio = null, sigueEntera = false;
// como se movio el juego en los celulares: una vez por visita, para saber si hay que aliviarlo mas
const flu = { n: 0, t: 0, dicho: false };
function contarFluidez() { if (!tactil || flu.dicho || flu.t < 8000) return; flu.dicho = true; const f = flu.n * 1000 / flu.t; contar(f >= 48 ? 'celu-fluido' : f >= 30 ? 'celu-justo' : 'celu-trabado'); }
const contar = (paso) => { try { navigator.sendBeacon('/api/hit', new Blob([JSON.stringify({ path: `/vuelta-portena/${paso}` })], { type: 'application/json' })); } catch { /* contar nunca molesta al juego */ } };
function empezar() { regula.no.clear(); contar(!red ? 'carrera' : red.anfitrion ? 'carrera-con-amigos' : 'carrera-invitado'); if (carreras) contar('otra-carrera'); tramosHechos = 0; yaLlego = seFue = sigueEntera = false; envio = null; calleAct = ''; msjT = 0; $('mensaje').className = $('derrape').className = $('aviso').className = ''; avisoT = 0; pulsado = true; estado = 'cuenta'; sacudon = 0; rolido = 0; carreras++; repeVista = false; yo.m.visible = true; if (guardado.nuevo) yo.nitro = .85; mostrar(''); hud(); document.activeElement?.blur(); }
function alMenu() {
  dejarRed(); volverASolo(); dejarPrueba(); estado = 'menu'; tra.soltar(); for (const r of rivales) r.m.visible = false; if (yo) yo.m.visible = false; son.motor(0, 0, false, false, true); mostrar('menu'); pintarLlave(); pintarRecord(); $('largar').focus({ preventScroll: true }); if (carreras > 1) setTimeout(() => { if (estado === 'menu' && !$('menu').hidden && $('noticia').hidden) ofrecerInstalar(); }, 800);
}
function pintarRecord() { const r = circ && guardado.records[claveRec()], d = guardado.derrapes[circ?.id]; $('record2').textContent = modo === 'derrape' ? (d ? `Tu récord: ${miles(d)} pts` : 'Todavía no hay récord') : r ? `Tu récord: ${tiempo(r)}` : 'Todavía no hay récord'; }
function pausar(v) { if (v && (estado === 'carrera' || estado === 'cuenta')) { if (red) { $('pausaT').textContent = 'La carrera sigue'; } else { $('pausaT').textContent = 'En pausa'; pausar.de = estado; estado = 'pausa'; son.silencio(true); } mostrar('pausa'); $('seguir').focus(); } else if (!v) { if (estado === 'pausa') { estado = pausar.de; son.silencio(false); } if (estado !== 'menu') mostrar(''); } }
function opciones(id, lista, act, cb) { const c = $(id); c.replaceChildren(); lista.forEach(([v, t, html]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; b.setAttribute('aria-pressed', v === act); if (html) b.append(...html); else b.textContent = t; b.onclick = () => { marcar(id, v); cb(v); }; c.append(b); }); }
const marcar = (id, v) => { for (const o of $(id).children) o.setAttribute('aria-pressed', o.dataset.v === String(v)); };
const trazo = (c) => { const n = 'http://www.w3.org/2000/svg', s = document.createElementNS(n, 'svg'), p = document.createElementNS(n, 'path'); s.setAttribute('viewBox', '0 0 100 60'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', c.forma); s.append(p); return s; };
const tarjetas = () => CIRCUITOS.map(c => { const n = document.createElement('b'), k = document.createElement('small'); n.textContent = c.nombre; k.textContent = `${c.km.toLocaleString('es-AR')} km`; return [c.id, '', [trazo(c), n, k]]; });
async function elegirCircuito(id) {
  const c = CIRCUITOS.find(q => q.id === id), b = $('largar'); $('frase').textContent = c.frase; b.disabled = true;
  try { await cargarCircuito(id, (p) => { b.textContent = p < 1 ? `Cargando ${Math.round(p * 100)}%` : 'Largar'; }); } catch (e) { console.error(e); $('frase').textContent = `No se pudo cargar ${c.nombre}. Revisá la conexión y elegilo de nuevo.`; if (circ) marcar('circuitos', circ.id); }
  if (!cargando) { b.disabled = false; b.textContent = 'Largar'; pintarRecord(); }
}

const retrato = (a) => { const i = new Image(600, 340); i.src = `/assets/vuelta-portena/autos-1/${a.id}.webp`; i.alt = ''; i.className = 'foto'; return i; }; // hechas de antemano: dibujarlas al entrar trababa el celu


// ---------------------------------------------------------------- jugar con amigos
let sala, optSala;
const avisoSala = (t, mal) => { $('salaAviso').textContent = t || ''; $('salaAviso').className = mal ? 'mal' : ''; };
// para no pedirle a un chico que escriba su nombre: se puede cambiar en Más opciones
const APODOS = ['Rayo', 'Flecha', 'Trueno', 'Cometa', 'Chispa', 'Viento', 'Bala', 'Turbo'];
const miFicha = () => ({ name: ($('nombre').value || guardado.nombre || 'Piloto').slice(0, 40), car: AUTOS[elegido].id });
const linkSala = () => `${location.origin}${location.pathname}?sala=${sala.sala.code}`;
function crearSala() {
  return sala ||= new Sala({
    sala: pintarSala, estado(id, t, e) { const r = remotos.get(id); if (!r) return; const [x, y, h, vx, vy, dir, fl, prog] = e; r.buf.push({ t, x, y, h, vx, vy, dir, fl, prog }); if (r.buf.length > 12) r.buf.shift(); },
    golpe(g) { const r = remotos.get(g.from), t = performance.now(); if (!r || !red || estado !== 'carrera' || t - (r.toque || -1e9) < 350) return; r.recibido = t; const [jx, jy] = g.j.map(v => lim(v, -26, 26)), c = Math.cos(yo.h), s = Math.sin(yo.h), x = yo.x + c * g.at[0] + s * g.at[1], y = yo.y + s * g.at[0] - c * g.at[1], f = Math.hypot(jx, jy); yo.vx += jx; yo.vy += jy; yo.giro = lim(yo.giro + torcer(yo, x, y, jx, jy, 1), -5, 5); if (f > 1.3) impacto(yo, x, y, jx / f, jy / f, f, 'auto'); if (yo.der && f > 5) perderDerrape(yo); },
    largada: largarRed, final() { if (red) resultadosRed(true); }, choqueTransito(i, d) { if (!red || estado === 'menu') return; const c = tra.recibir(i, d); if (!c || (c.x - yo.x) ** 2 + (c.y - yo.y) ** 2 > 14000) return; for (let k = 0; k < 14; k++) chispas.tirar(c.x, .6, -c.y, c.vx * .5 + (Math.random() - .5) * 14, 1 + Math.random() * 5, -c.vy * .5 + (Math.random() - .5) * 14, .3 + Math.random() * .4); pedazos.tirar(c.x, c.y, c.vx, c.vy, 10, c.m.userData.color); son.golpe(12 / (1 + Math.hypot(c.x - yo.x, c.y - yo.y) * .07), 'auto'); },
    corriendo: () => !!red, ficha: miFicha, volviendo() { if (!$('amigos').hidden) avisoSala('Se cortó la conexión. Volviendo a la sala'); }, volvio() { if (!$('amigos').hidden) avisoSala(''); },
    corte() { if (red) { mensaje('Se cortó la conexión', 3); red = null; tra.soltar(); } if (!$('amigos').hidden) { verEntrada(); avisoSala('Se cortó la conexión. Entrá de nuevo con el código.', 1); } },
  });
}
function verEntrada() { $('entrada').hidden = false; $('lobby').hidden = true; }
function abrirAmigos() { son.arrancar(); prepararCelu(); $('nombre').value = guardado.nombre ||= alAzar(APODOS); avisoSala(''); if (sala?.sala) pintarSala(sala.sala); else verEntrada(); estado = 'menu'; mostrar('amigos'); $('menu').hidden = true; if (!sala?.sala) $($('crear').hidden ? 'aceptar' : 'crear').focus({ preventScroll: true }); }
async function entrarSala(ev, extra) {
  guardado.nombre = $('nombre').value.trim(); guardar(); avisoSala('Conectando'); prepararCelu(); for (const b of ['crear', 'unirse', 'aceptar']) $(b).disabled = true;
  try { await crearSala().entrar(ev, { ...miFicha(), ...extra }); avisoSala(''); } catch (e) { avisoSala(e.message, 1); }
  for (const b of ['crear', 'unirse', 'aceptar']) $(b).disabled = false;
}
function pintarSala(r) {
  const h = sala.anfitrion; $('entrada').hidden = true; $('lobby').hidden = false; $('codigo').textContent = r.code; $('linkSala').value = linkSala();
  $('gente').replaceChildren(...r.players.map((p, i) => { const li = document.createElement('li'), n = document.createElement('b'), d = document.createElement('span'); li.style.setProperty('--c', COLORES[i % COLORES.length]); n.textContent = p.name; d.textContent = [AUTOS.find(a => a.id === p.car)?.nombre, p.id === sala.yo && 'vos'].filter(Boolean).join(' · '); li.append(n, d); return li; }));
  if (!r.players.some(p => p.id === sala.yo)) return; optSala = r.options; for (const [id, v] of [['sCirc', r.options.circuit], ['sHora', r.options.time], ['sVueltas', r.options.laps], ['sModo', r.options.mode], ['sTransito', r.options.traffic]]) { marcar(id, v); for (const b of $(id).children) b.disabled = !h || r.phase !== 'lobby'; }
  const pica = r.options.mode === 'picada'; $('sTransito').hidden = !pica; const corriendo = r.phase === 'racing', solo = r.players.length < 2; $('sLargar').hidden = !h || solo; for (const b of ['wsp', 'copiar']) $(b).hidden = !solo && !h; $('wsp').classList.toggle('sec', !solo); $('sLargar').disabled = corriendo; $('sEspera').textContent = corriendo ? 'Hay una carrera en curso. Entrás en la próxima.' : solo ? 'Mandale el link a tu amigo y esperalo acá.' : h ? '¡Tu amigo ya está! Tocá Jugar.' : '¡Listo! Esperá a que tu amigo toque Jugar.';
  if (!red && momento !== r.options.time) { ambientar(r.options.time); marcar('momentos', momento); }
  if (!red && circ?.id !== r.options.circuit && cargando?.id !== r.options.circuit) { const n = CIRCUITOS.find(c => c.id === r.options.circuit); cargarCircuito(n.id, (p) => avisoSala(p < 1 ? `Cargando ${n.nombre} ${Math.round(p * 100)}%` : '')).then(() => { marcar('circuitos', circ.id); $('frase').textContent = circ.frase; }, () => avisoSala('No se pudo cargar el circuito.', 1)); }
  if (red) for (const p of r.players) { const o = remotos.get(p.id); if (o && p.finish) o.fin = p.finish / 1000; }
  if (red && estado === 'fin') resultadosRed(); for (const id of remotos.keys()) if (!r.players.some(p => p.id === id)) { quitarAuto(remotos.get(id).m); remotos.delete(id); }
}
const cambiarSala = (k, v) => { if (!sala.anfitrion) return; sala.pedir('options', { ...optSala, [k]: v }).catch(e => avisoSala(e.message, 1)); };
async function largarRed(r) {
  await cargarCircuito(r.options.circuit); if (!sala.sala || sala.sala.startAt !== r.startAt) return;
  dejarAutos(); modoSolo ??= [modo, vueltas]; modo = r.options.mode; vueltas = r.options.laps; ambientar(r.options.time); red = sala; const yoI = r.players.findIndex(p => p.id === sala.yo); crearYo(pintarDe(r.players[yoI].car, yoI)); grilla(); r.players.forEach((p, i) => { if (i !== yoI) remotos.set(p.id, crearRemoto(p, i)); }); ubicar(yoI); empezar(); cuenta = (r.startAt - sala.ahora) / 1000;
}
function dejarAutos() { for (const r of remotos.values()) quitarAuto(r.m); remotos.clear(); }
function dejarRed() { if (!red) return; red = null; dejarAutos(); volverASolo(); }
let modoSolo = null, alModo = () => {}; // lo que habias elegido para jugar solo vuelve al salir de la sala
function volverASolo() { if (!modoSolo) return; [modo, vueltas] = modoSolo; modoSolo = null; marcar('modos', modo); marcar('vueltas', vueltas); alModo(modo); }
function resultadosRed(final) {
  if (!sala.sala) return; const l = sala.sala.players.filter(p => p.racing).map(p => ({ n: p.name, t: p.finish ? p.finish / 1000 : p.id === sala.yo && yo.fin ? yo.fin : null, g: p.id === sala.yo ? yo.prog : remotos.get(p.id)?.prog ?? 0, yo: p.id === sala.yo, fuera: final })).sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || b.g - a.g);
  if (yo.fin) { tablaDe(l); if (yo.fin < 1e9) $('finTitulo').textContent = tituloPuesto(l.findIndex(q => q.yo) + 1); }
  if (final && !yo.fin) { yo.fin = 1e9; estado = 'fin'; $('finTitulo').textContent = 'Se terminó el tiempo'; $('finFrase').textContent = alAzar(FRASES.resto); $('finDatos').replaceChildren(); $('tabla').hidden = false; tablaDe(l); $('otra').textContent = 'Volver a la sala'; mostrar('fin'); }
}
const otraVez = () => { if (diario) correrDiario(); else if (enDuelo) correrReto(); else if (sigueEntera) { vueltas = 1; marcar('vueltas', 1); largar(); } else if (red) { dejarRed(); for (const r of rivales) r.m.visible = false; yo.m.visible = false; son.motor(0, 0, false, false, true); abrirAmigos(); } else if (prueba) jugarNivel(ganadas && prueba.n < 23 ? prueba.n + 1 : prueba.n); else largar(); };


// ---------------------------------------------------------------- inicio: se puede tocar "Correr ya" mientras carga
let quiero = null;
const DESDE_INICIO = { correrYa: () => (retoDiario ? correrDiario() : duelo ? correrReto() : largar()), iniDesafio: () => correrDiario(), iniMenu: () => { alMenu(); if (!guardado.nuevo) novedades(); }, iniAmigos: () => { alMenu(); abrirAmigos(); } };
function elegirInicio(k) {
  son.arrancar(); if (k !== 'iniMenu') prepararCelu(); if (estado !== 'carga') return DESDE_INICIO[k]();
  quiero = k; for (const b of document.querySelectorAll('#carga button')) b.setAttribute('aria-pressed', b.id === k); $('cargaTxt').textContent = k === 'correrYa' || k === 'iniDesafio' ? 'Largás apenas termine de cargar' : 'Abrimos apenas termine de cargar';
}

// ---------------------------------------------------------------- retos entre amigos: la marca viaja en el link
let retoDiario = false, duelo = null, enDuelo = false; // duelo: la vuelta del amigo, si el link la trae
const marcaTxt = (tipo, v) => (tipo === 'derrape' ? `${miles(v)} pts` : tiempo(v / 1000)), barrioDe = (id) => CIRCUITOS.find(c => c.id === id)?.nombre || '';
const retoAca = () => reto && !diario && !red && !prueba && circ?.id === reto.circ && ['derrape', 'picada'].every(t => (reto.tipo === t) === (modo === t)) && (reto.tipo === 'derrape' || (reto.tipo === 'picada' ? !!reto.corta : reto.tipo === 'corta') === esCorta()) && reto;
function leerReto(pide, id) {
  const v = Math.round(Number(pide.get('reto'))), de = (pide.get('de') || '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 14) || 'tu amigo', De = de[0].toUpperCase() + de.slice(1); if (pide.has('desafio')) { retoDiario = true; $('correrYa').textContent = 'Correr el desafío'; $('iniDesafio').hidden = true; $('iniReto').textContent = 'Desafío de hoy: la misma carrera para todos.'; }
  if (!(v > 0 && v < 1.8e6) || !pide.has('barrio')) return null; const tipo = ['derrape', 'corta', 'picada'].find(t => t === pide.get('modo')) || 'vuelta', cuantas = Number(pide.get('v') ?? 2); reto = { valor: v, de, tipo, circ: id, corta: !cuantas, sem: Number(pide.get('s')) || 0, con: BRAVOS[pide.get('vs')] || pide.get('vs') === 'todos' ? pide.get('vs') : BANDA.length && tipo === 'picada' ? 'polaco' : null }; contar('reto-abierto'); if (tipo === 'picada' && NIVEL_TRANSITO[pide.get('t')]) densa = pide.get('t');
  const sinAuto = () => { modo = tipo === 'derrape' || tipo === 'picada' ? tipo : 'carrera'; vueltas = tipo === 'corta' ? 0 : [0, 1, 2, 3].includes(cuantas) ? cuantas : 2; };
  $('iniReto').textContent = tipo === 'derrape' ? `${De} sumó ${marcaTxt(tipo, v)} derrapando en ${barrioDe(id)}. ¿Le ganás?` : tipo === 'picada' ? `${De} corrió una picada en ${barrioDe(id)} y clavó ${marcaTxt(tipo, v)}. ¿Le ganás?` : tipo === 'corta' ? `${De} hizo la carrera corta de ${barrioDe(id)} en ${marcaTxt(tipo, v)}. ¿Le ganás?` : `${De} hizo la vuelta de ${barrioDe(id)} en ${marcaTxt(tipo, v)}. ¿Le ganás?`; $('correrYa').textContent = pide.has('f') ? `Correr contra ${de}` : 'Aceptar el reto';
  if (!pide.has('f') || tipo === 'derrape' || tipo === 'picada') return sinAuto(); // baja junto con la ciudad; si no llega, queda el tiempo a batir
  return marcas.auto(pide.get('f')).then(d => { if (d.circuit !== id || d.kind !== tipo) throw new Error('otra vuelta'); reto.valor = d.score; duelo = d; }).catch((e) => { console.warn(e); $('correrYa').textContent = 'Aceptar el reto'; sinAuto(); });
}
async function correrContra(r, b) { // desde la tabla de records: baja la vuelta de esa marca y salen a la par
  if (cargando) return; b.disabled = true; b.textContent = 'Buscando'; son.arrancar(); await prepararCelu();
  try { const d = await marcas.auto(r.ghost); if (estado !== 'menu') alMenu(); reto = { valor: d.score, de: d.name || r.name, tipo: d.kind, circ: d.circuit }; duelo = d; contar('contra-record'); await cargarCircuito(d.circuit, (p) => { b.textContent = p < 1 ? `${Math.round(p * 100)}%` : 'Correrle'; }); await correrReto(); } catch (e) { console.warn(e); b.textContent = 'No se pudo'; } finally { b.disabled = false; }
}
async function correrReto() { // los dos salen a la par: mismo lugar y misma velocidad que en su vuelta
  if (cargando && estado !== 'menu') return; son.arrancar(); await prepararCelu(); await cargarCircuito(duelo.circuit); antes ||= { modo, vueltas, momento }; prueba = diario = null; enDuelo = true; modo = 'reloj'; vueltas = duelo.kind === 'corta' ? 0 : 1; guardado.auto = AUTOS[elegido].id; guardar();
  crearYo(); grilla(); const g = guia.salida, d = P.proyectar(g.x, g.y, -1).d; ubicar(0, circ.largada + g.prog, d > 0 ? d - 3.4 : d + 3.4); empezar(); cuenta = 3.6; contar('reto-corrido');
}
function contraReto() {
  if (!retoAca()) return null; const mia = reto.tipo === 'derrape' ? Math.round(yo.pts) : Math.round((esCorta() ? yo.tramo : yo.mejor) * 1000), dif = reto.tipo === 'derrape' ? mia - reto.valor : reto.valor - mia, gano = dif > 0, cuanto = reto.tipo === 'derrape' ? `${miles(Math.abs(dif))} puntos` : `${(Math.abs(dif) / 1000).toFixed(2).replace('.', ',')} segundos`;
  return { gano, igual: !dif, frase: gano ? `Le sacaste ${cuanto}. Mandale tu marca por WhatsApp.` : dif ? `Te faltaron ${cuanto} para ganarle a ${reto.de}.` : `Empataste con ${reto.de}.` };
}
function prepararCompartir() {
  const q = new URLSearchParams(), a = $('finWsp'), der = modo === 'derrape' || (diario?.kind === 'derrape'), v = diario ? (der ? Math.round(yo.pts) : Math.round(reloj * 1000)) : der ? Math.round(yo.pts) : Math.round((esCorta() ? yo.tramo : yo.mejor) * 1000); $('finReto').hidden = !(v > 0 && isFinite(v)); $('finVideo').hidden = !cinta.toma || !!red; if ($('finReto').hidden) return;
  if (!diario) { q.set('barrio', circ.id); q.set('reto', v); if (der) { q.set('modo', 'derrape'); q.set('v', vueltas); } else if (enPicada()) { q.set('modo', 'picada'); q.set('v', vueltas); q.set('t', red ? red.sala?.options.traffic || densa : densa); if (!red) q.set('s', semilla); q.set('vs', red ? 'todos' : bravo); } else { if (esCorta()) q.set('modo', 'corta'); const track = marca.paraMandar(); if (track?.length >= 80) { envio ||= { id: nuevoId(), car: yo.cfg.id, circuit: circ.id, kind: esCorta() ? 'corta' : 'vuelta', score: v, track }; q.set('f', envio.id); } } if (guardado.nombre) q.set('de', guardado.nombre); }
  const gane = retoAca() && contraReto()?.gano, link = `${location.origin}${location.pathname}?${diario ? 'desafio' : q}&r=w`, m = marcaTxt(der ? 'derrape' : 'vuelta', v);
  $('finRetoQue').textContent = `${der ? 'Tus puntos' : 'Tu tiempo'} ${diario ? 'en el desafío de hoy' : `en ${circ.nombre}`}`; $('finRetoM').textContent = m; a.textContent = gane ? `Mandáselo a ${reto.de}` : retoAca() ? 'Retá a otro amigo' : 'Retá a un amigo'; $('finRetoTxt').textContent = q.has('f') ? 'Va a correr contra tu auto.' : enPicada() && !red ? 'Sale entre el mismo tránsito que vos.' : 'A ver si te gana.'; $('finCopiar').dataset.link = link.replace('&r=w', '');
  a.href = `https://wa.me/?text=${encodeURIComponent(diario ? `Hice ${m} en el desafío de hoy de Vuelta Porteña 🏁 ¿Me ganás? ${link}` : der ? `Sumé ${m} derrapando en ${circ.nombre}, en Vuelta Porteña 🏁 ¿Me ganás? ${link}` : enPicada() ? `Corrí una picada en ${circ.nombre} entre el tránsito y clavé ${m} 🏁 ¿Me ganás? ${link}` : gane ? `Te gané 🏁 Hice ${m} en ${circ.nombre}. Corré contra mi auto: ${link}` : `Hice ${m} en ${circ.nombre}, en Vuelta Porteña 🏁 Corré contra mi auto: ${link}`)}`;
}

// ---------------------------------------------------------------- desafio del dia y tabla de records
let datosDia = null, volverDe = 'menu';
async function traerDia() { datosDia = await marcas.desafio(); const t = `${barrioDe(datosDia.circuit)}, ${datosDia.kind === 'derrape' ? 'puntos de derrape' : 'contra reloj'}`; $('iniDesafio').title = $('bDesafio').title = t; return datosDia; }
async function correrDiario() {
  if (cargando && estado !== 'menu') return; son.arrancar(); await prepararCelu(); const b = $(estado === 'fin' ? 'otra' : !$('carga').hidden ? (retoDiario ? 'correrYa' : 'iniDesafio') : !$('records').hidden ? 'recCorrer' : 'bDesafio'), era = b.textContent;
  try { b.disabled = true; const d = await traerDia().catch(() => datosDia); if (!d) throw new Error('sin desafio'); await cargarCircuito(d.circuit, (p) => { b.textContent = p < 1 ? `Cargando ${Math.round(p * 100)}%` : era; });
    antes ||= { modo, vueltas, momento }; prueba = null; diario = d; modo = d.kind === 'derrape' ? 'derrape' : 'reloj'; vueltas = 1; ambientar(d.time); crearYo(AUTOS.find(a => a.id === d.car)); grilla(); ubicar(0); empezar(); cuenta = 3.6; contar('desafio-del-dia');
  } catch (e) { console.warn(e); b.textContent = 'Sin conexión'; setTimeout(() => { b.textContent = era; }, 2200); return; } finally { b.disabled = false; } b.textContent = era;
}
// Al llegar: que puesto hiciste, a cuanto quedaste del de arriba y la invitacion a dejar tu nombre
function anotarMarca() {
  const e = $('finRank'), m = { car: yo.cfg.id, circuit: circ.id }; if (enPicada()) { /* con transito el tiempo no se compara: queda para los retos */ } else if (isFinite(yo.mejor)) m.lap = Math.round(yo.mejor * 1000); if (!enPicada() && esCorta() && yo.tramo) m.short = Math.round(yo.tramo * 1000); if (!enPicada() && yo.mejorDer >= 90) m.drift = Math.min(1e5, Math.round(yo.mejorDer)); if (diario) { const s = Math.round(diario.kind === 'derrape' ? yo.pts : reloj * 1000); if (s > 0) m.daily = { day: diario.day, score: s }; }
  const lugar = circ.nombre, mia = ++anotarMarca.n; e.replaceChildren(); e.className = ''; const algo = m.lap || m.short || m.drift || m.daily; if (!algo && guardado.nombre) return;
  const der = m.daily ? diario.kind === 'derrape' : modo === 'derrape' && m.drift || !m.lap && !m.short, tabla = m.daily ? 'dia' : der ? 'derrape' : m.lap ? 'vuelta' : 'corta', que = der ? (m.daily ? 'Tus puntos' : 'Tu derrape') : 'Tu tiempo', donde = m.daily ? 'de hoy' : `de ${lugar}`, son1 = der && m.daily ? 'son los' : 'es el';
  const el = (n, t, c) => { const x = document.createElement(n); if (t) x.textContent = t; if (c) x.className = c; return x; }, sigue = () => mia === anotarMarca.n;
  const enlace = () => { const b = el('button', 'Ver la tabla', 'enlace'); b.type = 'button'; b.onclick = () => verRecords(m.daily ? 'hoy' : m.circuit); return b; };
  const falta = (r, s) => { if (!r.above) return r.rank > 1 ? '' : 'Nadie hizo una marca mejor.'; const q = Math.abs(r.above.score - s), c = der ? `${miles(q + 1)} ${q ? 'puntos' : 'punto'}` : `${(Math.max(10, q) / 1000).toFixed(2).replace('.', ',')} segundos`; return `Te faltan ${c} para pasar a ${r.above.name}.`; };
  const cabeza = (r) => el('b', r.rank === 1 ? `¡${que} ${son1} récord ${donde}!`.replace('son los', 'son el') : `¡${que} ${son1} ${r.rank}.º ${donde}!`.replace('son los', 'están en el'), 'lugar');
  const mandar = async (nuevo) => {
    e.className = 'anota'; e.textContent = 'Buscando tu puesto';
    try {
      const r = await marcas.anotar(m); if (!sigue()) return; const q = m.daily ? r.daily : der ? r.drift : r.lap || r.short; if (!q) { e.className = ''; e.replaceChildren(enlace()); return; }
      anotarPuesto(tabla, m.circuit, q.rank, q.score); if (!der && !m.daily && q.rank <= 20 && envio && envio.score === q.score && !envio.salio) { const { salio, ...f } = envio; envio.salio = true; marcas.mandarAuto(f); } const arriba = q.rank > 1 ? await marcas.puesto(circ.id, tabla, q.score).catch(() => null) : null; if (!sigue()) return;
      const p = el('p', `${nuevo ? `Listo, ${guardado.nombre}: ya estás en la tabla. ` : ''}${q.rank}.º de ${q.total}. ${arriba?.above ? falta(arriba, q.score) : q.rank === 1 ? 'Sos la marca a vencer.' : ''} `); p.append(enlace()); e.replaceChildren(cabeza(q), p);
    } catch { if (sigue()) { e.className = ''; e.textContent = 'Sin conexión: esta marca no entró en la tabla.'; } }
  };
  if (guardado.nombre) return void mandar();
  const f = el('form'), i = el('input'), b = el('button', algo ? 'Anotarme' : 'Firmar el reto', 'boton'), t = el('div'); i.maxLength = 14; i.placeholder = 'Tu nombre'; i.setAttribute('aria-label', 'Tu nombre para la tabla de récords'); i.autocomplete = 'nickname'; i.enterKeyHint = 'done';
  f.append(i, b); f.onsubmit = (ev) => { ev.preventDefault(); const n = i.value.trim(); if (!n) return i.focus(); guardado.nombre = n; guardar(); prepararCompartir(); if (algo) { contar('anotado'); mandar(true); } else e.textContent = `Listo, ${n}: tus retos salen con tu nombre.`; }; e.className = 'anota'; e.append(t, f); if (!algo) return;
  const v = m.daily?.score ?? (der ? m.drift : m.lap || m.short); t.append(el('b', '¿Entrás en la tabla de récords?', 'lugar'), el('p', 'Poné tu nombre y guardá tu marca.'));
  marcas.puesto(circ.id, tabla, v).then(r => { if (sigue() && !guardado.nombre) t.replaceChildren(cabeza(r), el('p', `${falta(r, v)} Anotate y tu marca queda en la tabla.`.trim())); }).catch(() => {});
}
anotarMarca.n = 0;
// ---------------------------------------------------------------- barrio contra barrio
async function sumarBarrio(p) {
  const e = $('finBarrio'), mia = ++anotarMarca.b; e.replaceChildren();
  if (!guardado.equipo) { e.append('¿Para qué barrio corrés? Esta carrera ya le suma.', elegirEquipo('', (b) => { guardado.equipo = b; guardar(); contar('barrio-elegido'); sumarBarrio(p); })); return; }
  e.textContent = 'Sumando para tu barrio'; let r; try { r = await marcas.sumar(guardado.equipo, p); } catch { if (mia === anotarMarca.b) e.textContent = 'Sin conexión: esta carrera no sumó para tu barrio.'; return; } if (mia !== anotarMarca.b) return;
  const t = document.createElement('span'), b = document.createElement('button'); t.textContent = `+${r.points} para tu barrio. ${comoVa(r.mine)}.`; b.type = 'button'; b.className = 'enlace'; b.textContent = 'Ver barrios'; b.onclick = () => verRecords('barrios'); e.replaceChildren(t, ' ', b, ' ', convocar(r.mine));
}
anotarMarca.b = 0;
function convocar(m) { const a = document.createElement('a'); a.className = 'enlace'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Sumar gente'; a.href = `https://wa.me/?text=${encodeURIComponent(`${comoVa(m)} en Vuelta Porteña 🏁 Corré una y sumá: ${location.origin}${location.pathname}?por=${m.barrio}&r=w`)}`; a.onclick = () => contar('barrio-compartido'); return a; }
function tablaBarrios(d) {
  const c = document.createElement('div'), h = document.createElement('h3'), o = document.createElement('ol'), l = document.createElement('div'), n = document.createElement('p'); h.textContent = 'Esta semana'; o.className = 'marcas'; if (d.champion) { const g = document.createElement('p'); g.className = 'campeon'; g.textContent = `🏆 ${EQUIPOS.get(d.champion.barrio)} ganó la semana pasada con ${miles(d.champion.points)} puntos.`; c.append(g); }
  const fila = (r, i) => { const li = document.createElement('li'); if (r.barrio === guardado.equipo) li.className = 'yo'; for (const t of [i, `${EQUIPOS.get(r.barrio)} (${r.players})`, `${miles(r.points)} pts`]) { const s = document.createElement('span'); s.textContent = t; li.append(s); } return li; };
  o.append(...d.top.map((r, i) => fila(r, i + 1))); if (d.mine && d.mine.rank > d.top.length) o.append(fila(d.mine, d.mine.rank)); c.append(h, d.top.length ? o : 'Nadie sumó todavía. Tu barrio puede ser el primero.');
  l.className = 'miBarrio'; n.textContent = d.mine ? `${comoVa(d.mine)}.` : guardado.equipo ? `${EQUIPOS.get(guardado.equipo)} todavía no sumó esta semana. Terminá una carrera y arranca.` : 'Elegí para quién corrés.';
  const t = document.createElement('h3'); t.textContent = 'Tu barrio'; l.append(t, elegirEquipo(guardado.equipo, (b) => { if (!guardado.equipo) contar('barrio-elegido'); guardado.equipo = b; guardar(); verRecords('barrios'); }), n); if (d.mine) l.append(convocar(d.mine)); return [c, l];
}
async function anunciarBarrios(por) { // en el inicio: quien manda esta semana
  try { const d = await marcas.equipos(por || guardado.equipo), e = $('iniReto'); if (reto || retoDiario || $('carga').hidden) return; if (por) e.textContent = d.mine ? `${comoVa(d.mine)}. Corré una y sumale puntos.` : `Corré una y sumá los primeros puntos de ${EQUIPOS.get(por)}.`; else if (d.top.length > 1 && !guardado.nuevo) e.textContent = d.mine ? `${comoVa(d.mine)}.` : `Esta semana manda ${EQUIPOS.get(d.top[0].barrio)}. ¿Y tu barrio?`; } catch { /* sin conexion */ }
}
const filaR = (r, i, tipo) => { const li = document.createElement('li'); if (r.you) li.className = 'yo'; for (const t of [i, r.name, marcaTxt(tipo, r.score)]) { const s = document.createElement('span'); s.textContent = t; li.append(s); } if (r.ghost && !r.you && !red && !sala?.sala) { const b = document.createElement('button'); b.type = 'button'; b.className = 'enlace'; b.textContent = 'Correrle'; b.setAttribute('aria-label', `Correr contra ${r.name}`); b.onclick = () => correrContra(r, b); li.append(b); } return li; };
function lista(titulo, t) {
  const d = document.createElement('div'), h = document.createElement('h3'), o = document.createElement('ol'); o.className = 'marcas'; h.textContent = titulo; d.append(h, o); if (!t.top.length) { const p = document.createElement('p'); p.textContent = 'Nadie marcó todavía. La primera puede ser tuya.'; d.append(p); return d; }
  o.append(...t.top.map((r, i) => filaR(r, i + 1, t.kind))); if (t.mine && t.mine.rank > t.top.length) o.append(filaR({ name: guardado.nombre || 'Vos', score: t.mine.score, you: true }, t.mine.rank, t.kind)); return d;
}
async function verRecords(id) {
  if (!$('records').hidden) { /* cambia de barrio */ } else volverDe = estado === 'fin' ? 'fin' : !$('carga').hidden ? 'carga' : 'menu'; mostrar('records'); $('menu').hidden = true; marcar('recBarrios', id); $('recBarrios').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); const e = $('recListas'), mia = verRecords.n = (verRecords.n || 0) + 1; e.replaceChildren('Buscando las marcas'); $('recCorrer').hidden = true; $('recNota').textContent = '';
  try {
    if (id === 'barrios') { const d = await marcas.equipos(guardado.equipo); if (mia !== verRecords.n) return; e.replaceChildren(...tablaBarrios(d)); $('recNota').textContent = 'Cada carrera que terminás suma para tu barrio: 10 por llegar, 15 por podio y 20 por ganar. Empieza de cero cada lunes.'; } else if (id === 'hoy') { const d = await traerDia(); if (mia !== verRecords.n) return; e.replaceChildren(lista(d.kind === 'derrape' ? 'Más puntos derrapando' : 'Mejor tiempo', d.board)); $('recNota').textContent = `Una vuelta a ${barrioDe(d.circuit)}, igual para todos. Auto: ${AUTOS.find(a => a.id === d.car).nombre}. Cambia a la medianoche.`; $('recCorrer').hidden = !!red; } else { const d = await marcas.barrio(id); if (mia !== verRecords.n) return; e.replaceChildren(lista('Vuelta más rápida', d.lap), ...(d.short ? [lista('Carrera corta', d.short)] : []), lista('Mejor derrape', d.drift)); }
  } catch (x) { console.warn(x); if (mia === verRecords.n) e.replaceChildren('No se pudo traer la tabla. Revisá la conexión.'); }
}

// ---------------------------------------------------------------- el mejor derrape, en camara lenta y en video
let videoListo = null;
function verRepe() {
  if (repe || !cinta.toma || estado !== 'fin') return; son.arrancar(); if (!repeVista) contar('video'); repeVista = true; estado = 'repe'; if (tra.o) tra.o.visible = false; mostrar('repe'); videoListo = null; $('repeBots').hidden = true; $('repeTxt').textContent = 'Grabando tu video';
  repe = new Repeticion(cinta.toma, { yo, otros: otros(), P, R, C, son, lienzo: $('repeLienzo'), textos: { lugar: `${circ.nombre} · ${guardado.nombre || yo.cfg.nombre}` }, async alTerminar(p) {
    const esta = repe; videoListo = await p; if (repe !== esta) return; $('repeBots').hidden = false; $('repeGuardar').hidden = !videoListo; $('repeGuardar').textContent = puedeCompartir() ? 'Compartir' : 'Descargar'; $('repeTxt').textContent = videoListo ? 'Listo para tus redes' : 'Este navegador no puede guardar el video.'; son.motor(0, 0, false, false, true); } });
  repe.filmar();
}
let repeVista = false; const puedeCompartir = () => !!videoListo && tactil && !!navigator.canShare?.({ files: [videoListo] });
async function guardarVideo() { if (!videoListo) return; if (puedeCompartir()) { try { await navigator.share({ files: [videoListo], text: `Mi mejor derrape en Vuelta Porteña 🏁 ${location.origin}${location.pathname}` }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = URL.createObjectURL(videoListo); a.download = videoListo.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
function cerrarRepe() { if (!repe) return; const r = repe; repe = null; r.cerrar(); son.motor(0, 0, false, false, true); medir(); encuadrar(); if (tra.activo) tra.o.visible = true; estado = 'fin'; mostrar('fin'); }
function cuadroRepe(dt) {
  const d = repe.paso(dt), quieta = repe.fin; flamear(performance.now() / 1000); for (const p of [chispas, humo, polvo, ...nivelCh, ...fuegos, pedazos]) p.paso(d); acomodar(yo, d, yo.f || 0); if (!quieta) estela(yo, d); for (const r of otros()) { acomodar(r, d, r.v); if (r.fuera) r.m.visible = false; else if (!quieta) estela(r, d); }
  luzSobre(yo.x, yo.y); if (faros.visible) { faros.position.set(yo.x + Math.cos(yo.h) * 2, 1.1, -(yo.y + Math.sin(yo.h) * 2)); faros.target.position.set(yo.x + Math.cos(yo.h) * 24, .2, -(yo.y + Math.sin(yo.h) * 24)); }
  if (!quieta) son.motor(Math.abs(yo.f || 0) / yo.cfg.vel * .8, .5, yo.patina, yo.turbo, false, false); if (nCuadro++ % 5 === 0) recorte.paso(C.position.x, C.position.z); R.render(E, C); repe.pintar();
}

// las rayas de velocidad: una imagen chica hecha de antemano, que despues solo cambia de opacidad
{ const c = $('veloz'), x = c.getContext('2d'); c.width = 480; c.height = 270; x.translate(240, 124); x.scale(1, .5625); for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283 + Math.sin(i * 7) * .03, r = 150 + (i * 37 % 60), g = x.createLinearGradient(Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 300, Math.sin(a) * 300); g.addColorStop(0, '#fff0'); g.addColorStop(1, '#ffffff70'); x.strokeStyle = g; x.lineWidth = 1 + i % 3 * .7; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a) * 330, Math.sin(a) * 330); x.stroke(); } }

async function iniciar() {
  requestAnimationFrame(cuadro); setInterval(contarleAlCelu, 150); const pide = new URLSearchParams(location.search), invitado = pide.get('sala'), quiereC = [pide.get('barrio'), guardado.circuito].find(q => CIRCUITOS.some(c => c.id === q)) || 'centro'; // la portada manda ?barrio= y ?amigos
  if (pide.get('modo') === 'picada') modo = 'picada';
  const conAuto = leerReto(pide, quiereC); $('carga').classList.toggle('soloCarga', !!invitado || pide.has('amigos') || pide.has('amigo')); /* el que viene con un amigo va directo a la sala */ { const por = pide.get('por'), vale = EQUIPOS.has(por); if (vale && !guardado.equipo) { guardado.equipo = por; guardar(); } if (guardado.nuevo && !reto && !retoDiario) $('iniReto').textContent = 'Carreras y derrapes por Buenos Aires. La primera dura 45 segundos.'; anunciarBarrios(vale ? por : ''); } for (const b of document.querySelectorAll('#carga button')) b.disabled = false;
  chispas = new Particulas(220, '#ffb64a', .34, true, 12); humo = new Particulas(220, '#dcd8d2', 2.6, false, -.6); polvo = new Particulas(140, '#8d8780', 2.2, false, -.8); nivelCh = ['#58b8ff', '#ffc53a', '#ff4a5e'].map(c => new Particulas(110, c, .42, true, 9)); fuegos = ['#ffd257', '#74c4ff', '#ff6f7d'].map(c => new Particulas(260, c, 1.1, true, 6)); pedazos = new Pedazos(E); huellas = new Huellas(E);
  try { await cargarCircuito(quiereC, (p) => { $('barra').style.width = lim(p * 100, 2, 100) + '%'; }); } catch (e) { $('cargaTxt').textContent = 'No se pudo cargar la ciudad. Revisá la conexión y recargá la página.'; console.error(e); return; }
  await conAuto; opciones('circuitos', tarjetas(), circ.id, elegirCircuito); setTimeout(() => { const l = $('circuitos'), e = l.querySelector('[aria-pressed=true]'); if (e) l.scrollLeft = e.offsetLeft - l.offsetLeft - l.clientWidth / 2 + e.offsetWidth / 2; }, 400); $('frase').textContent = circ.frase;
  opciones('autos', AUTOS.map((a, i) => { const n = document.createElement('b'), d = document.createElement('small'); n.textContent = a.nombre; d.textContent = a.detalle;
    const f = document.createElement('span'); f.className = 'ficha'; for (const [t, v] of [['Velocidad', (a.vel - 44) / 16], ['Agarre', (a.agarre - 17) / 13], ['Peso', Math.sqrt(MASA[a.forma] / 3.4)]]) { const l = document.createElement('span'), i = document.createElement('i'); l.textContent = t; i.style.setProperty('--v', lim(v, .1, 1)); f.append(l, i); }
    return [i, '', [retrato(a), n, d, f]]; }), elegido, (v) => { elegido = v; pintarLlave(); });
  opciones('tAutos', AUTOS.map((a, i) => [i, a.nombre]), elegido, (v) => { elegido = v; marcar('autos', v); pintarLlave(); ponerEnPose(); pintarTaller(); });
  const horas = [['tarde', 'Día'], ['ocaso', 'Tarde'], ['noche', 'Noche']]; opciones('momentos', [...horas, ['lluvia', 'Lluvia']], momento, ambientar);
  alModo = (v) => { modo = v; $('gVueltas').hidden = v === 'libre'; $('gRival').hidden = v !== 'carrera' && v !== 'picada'; $('gTransito').hidden = $('gContra').hidden = $('ayPicada').hidden = v !== 'picada'; $('gRival').firstElementChild.textContent = v === 'picada' ? 'Nivel' : 'Rivales'; pintarRecord(); }; opciones('modos', [['carrera', 'Carrera'], ['picada', 'Picada'], ['derrape', 'Derrape'], ['libre', 'Libre']], modo, alModo); alModo(modo);
  opciones('recBarrios', [['barrios', 'Barrios'], ['hoy', 'Hoy'], ...CIRCUITOS.map(c => [c.id, c.nombre])], 'hoy', verRecords);
  opciones('contra', [['todos', 'Todos'], ['sorpresa', 'Sorpresa'], ...Object.entries(BRAVOS).map(([k, b]) => [k, b.nombre]), ['amigos', 'Amigos']], contrario, (v) => { if (v === 'amigos') { marcar('contra', contrario); return abrirAmigos(); } contrario = guardado.contrario = v; guardar(); });
  opciones('transito', [['tranqui', 'Poco'], ['normal', 'Normal'], ['pico', 'Hora pico']], densa, (v) => { densa = guardado.transito = v; guardar(); });
  opciones('rivalidad', [['tranqui', 'Tranqui'], ['picante', 'Picante'], ['bravo', 'Bravo']], rivalidad, (v) => { rivalidad = guardado.rivalidad = v; guardar(); });
  opciones('giros', [['inclinar', 'Inclinando'], ['botones', 'Con botones']], doblar, (v) => { doblar = guardado.doblar = v; guardar(); if (v === 'inclinar') prepararCelu(); pintarGiro(); });
  opciones('ayudas', [['si', 'Con ayuda'], ['no', 'Sin ayuda']], ayuda ? 'si' : 'no', (v) => { ayuda = guardado.ayuda = v === 'si'; guardar(); });
  opciones('frenos', [['si', 'Frena solo'], ['no', 'Freno yo']], frenaSolo ? 'si' : 'no', (v) => { frenaSolo = guardado.frena = v === 'si'; guardar(); });
  opciones('vueltas', [[0, 'Corta'], [1, '1'], [2, '2'], [3, '3']], vueltas, (v) => { vueltas = guardado.vueltas = v; guardar(); pintarRecord(); }); marcar('vueltas', vueltas);
  opciones('sCirc', CIRCUITOS.map(c => [c.id, c.nombre]), circ.id, (v) => cambiarSala('circuit', v)); opciones('sHora', horas, momento, (v) => cambiarSala('time', v)); opciones('sModo', [['carrera', 'Carrera'], ['picada', 'Picada']], 'carrera', (v) => cambiarSala('mode', v)); opciones('sTransito', [['tranqui', 'Poco'], ['normal', 'Normal'], ['pico', 'Hora pico']], densa, (v) => cambiarSala('traffic', v)); opciones('sVueltas', [[0, 'Corta'], [1, '1'], [2, '2'], [3, '3'], [5, '5']], 2, (v) => cambiarSala('laps', v));
  opciones('sAutos', AUTOS.map((a, i) => [i, a.nombre]), elegido, (v) => { elegido = v; marcar('autos', v); guardado.auto = AUTOS[v].id; guardar(); if (sala?.sala) sala.pedir('player', miFicha()).catch(() => {}); });
  crearYo(); await Promise.race([R.compileAsync(E, C).catch(() => {}), new Promise(r => setTimeout(r, 6000))]); estado = 'menu'; yo.m.visible = false; contar('listo'); tListo = performance.now() + 4000; $('carga').classList.add('lista');
  const quedo = !invitado && salaDeAntes(); /* el celu puede recargar la pagina al volver de mandar el link */
  if (quedo) { alMenu(); abrirAmigos(); await entrarSala('join', { code: quedo }); if (!sala?.sala) { olvidarSala(); avisoSala(''); } }
  else if (invitado) { alMenu(); $('codigoIn').value = invitado.slice(0, 8).toUpperCase(); $('amTit').textContent = 'Tu amigo te invitó a jugar'; $('crear').hidden = $('conCodigo').hidden = true; $('aceptar').hidden = false; abrirAmigos(); } else if (pide.has('amigos') || pide.has('amigo')) { alMenu(); abrirAmigos(); } else if (quiero) DESDE_INICIO[quiero](); else if ($('records').hidden) { mostrar('carga'); $('correrYa').focus({ preventScroll: true }); }
}

// ---------------------------------------------------------------- entrada
const volverAPista = () => { const o = P.en(yo.s, 0); Object.assign(yo, { x: o.x, y: o.y, h: Math.atan2(o.ty, o.tx), vx: 0, vy: 0, giro: 0, der: 0, beta: 0 }); };
addEventListener('keydown', (e) => {
  if (e.target.matches?.('input, select')) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && (estado === 'carrera' || estado === 'cuenta') && $('pausa').hidden) e.preventDefault();
  if (e.repeat) return; tecla[e.code] = true;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (!$('ayuda').hidden) $('entendi').click(); else pausar($('pausa').hidden); } if (e.code === 'KeyC') camModo = (camModo + 1) % 3; if (e.code === 'KeyM') $('bSon').click(); if (e.code === 'KeyR' && estado === 'carrera') volverAPista();
});
addEventListener('keyup', (e) => { tecla[e.code] = false; });
addEventListener('blur', () => { for (const k in tecla) tecla[k] = false; if (!red) pausar(true); });
for (const b of document.querySelectorAll('#tactil [data-k]')) { const k = b.dataset.k, on = (v) => (e) => { e.preventDefault(); dedo[k] = v; b.classList.toggle('on', v); }; b.addEventListener('pointerdown', on(true)); for (const x of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(x, on(false)); }
const clic = (o) => { for (const k in o) $(k).onclick = o[k]; };
for (const a of document.querySelectorAll('[data-malka]')) a.href = LINK(a.dataset.malka);
for (const i of ['pubNombre', 'pubRubro']) $(i).addEventListener('input', pintarAviso);
for (const k of Object.keys(DESDE_INICIO)) $(k).onclick = () => elegirInicio(k); const saleReto = () => { contar('compartir'); if (envio && !envio.salio) { envio.salio = true; const { salio, ...m } = envio; marcas.mandarAuto(m); } }; $('finWsp').addEventListener('click', saleReto);
$('finCopiar').onclick = async () => { const b = $('finCopiar'); try { await navigator.clipboard.writeText(b.dataset.link); saleReto(); b.textContent = 'Copiado'; } catch { b.textContent = 'No se pudo copiar'; } setTimeout(() => { b.textContent = 'Copiar link'; }, 1800); };
// donde se van: el celular a veces no avisa el cierre, pero si que la pagina quedo tapada
addEventListener('visibilitychange', () => { if (!document.hidden || seFue) return; const corria = ['cuenta', 'carrera', 'pausa'].includes(estado); if (corria) contarFluidez(); if (estado === 'carga' || corria) { seFue = true; contar(corria ? 'se-fue-corriendo' : 'se-fue-cargando'); } });
clic({ bTaller: () => verTaller(), tallerVolver: () => alMenu(), finFoto: compartirFoto, notCerrar: callar, bDesafio: correrDiario, bRecords: () => verRecords(circ.id), iniRecords: () => verRecords('hoy'), recCorrer: correrDiario, recVolver: () => { if (volverDe === 'menu') alMenu(); else mostrar(volverDe); }, finVideo: verRepe, repeGuardar: guardarVideo, repeOtra() { cerrarRepe(); verRepe(); }, repeVolver: cerrarRepe, bPubli: verPubli, pubProbar: probarEnCalle, pubVolver: () => alMenu(), largar, otra: otraVez, volver() { if (prueba) return verNiveles(prueba.n); sala?.salir(); alMenu(); }, bNiveles: () => verNiveles(), jugarN: () => jugarNivel(mirado), nivVolver: () => alMenu(), salir: () => { contar('salio-al-menu'); sala?.salir(); alMenu(); }, seguir: () => pausar(false), bPausa: () => pausar(true), bCam() { camModo = (camModo + 1) % 3; $('bCam').blur(); }, bSon() { const v = son.musica(); $('bSon').textContent = v ? 'Música: sí' : 'Música: no'; $('bSon').blur(); },
  bAyuda: () => verAyuda(null), pAyuda: () => verAyuda(() => { mostrar('pausa'); $('seguir').focus(); }), entendi() { const f = trasAyuda; trasAyuda = null; if (f) f(); else mostrar('menu'); },
  bCelu: abrirCelu, sCelu: abrirCelu, celuVolver() { mostrar(celu.volver); if (celu.volver === 'amigos') $('menu').hidden = true; }, celuFuera() { celu.mesa?.parar(); celu.cable?.cerrar(); celu.cable = null; celu.par = false; celu.codigo = ''; pintarCelu(); mostrar(celu.volver); if (celu.volver === 'amigos') $('menu').hidden = true; },
  bAmigos: abrirAmigos, crear: () => entrarSala('create', { options: { circuit: circ.id, time: momento === 'lluvia' ? 'ocaso' : momento, laps: vueltas, mode: modo === 'picada' ? 'picada' : 'carrera', traffic: densa } }), unirse() { const c = $('codigoIn').value.trim(); if (c.length < 5) return avisoSala('El código tiene 5 letras.', 1); entrarSala('join', { code: c }); }, sLargar: () => sala.pedir('start').catch(e => avisoSala(e.message, 1)),
  async copiar() { try { await navigator.clipboard.writeText(linkSala()); } catch { $('linkSala').select(); document.execCommand('copy'); } $('copiar').textContent = '¡Link copiado!'; setTimeout(() => { $('copiar').textContent = 'Copiar el link'; }, 2000); }, aceptar: () => $('unirse').click(), wsp() { open(`https://wa.me/?text=${encodeURIComponent(`Te corro una en Vuelta Porteña. Entrá: ${linkSala()}&r=w`)}`, '_blank', 'noopener'); }, irse() { sala?.salir(); alMenu(); } });
$('codigoIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('unirse').click(); }); $('nombre').addEventListener('change', () => { if (sala?.sala) sala.pedir('player', miFicha()).catch(() => {}); });
// ganchos para las pruebas automaticas
window.__juego = { get baches() { return baches; }, tra, pic, get palomas() { return palomas; }, giro, taller, noticia, novedades, verTaller, compartirFoto, get foto() { return fotoLista; }, get flu() { return flu; }, lluvia, get detalle() { return mundo.userData.det; }, get ayuda() { return ayuda; }, set ayuda(v) { ayuda = v; }, get tope() { return ayudar(yo, { dir: 0, gas: 1, freno: 0 }); }, get marca() { return marca; }, get espectro() { return espectro; }, get guia() { return guia; }, get duelo() { return duelo; }, get envio() { return envio; }, get vueltas() { return vueltas; }, get arcoCorto() { return arcoCorto; }, get rebufo() { return rebufo; }, cinta, verRepe, get repe() { return repe; }, get video() { return videoListo; }, terminar, T, E, C, R, son, guardado, remotos, get P() { return P; }, get yo() { return yo; }, get rivales() { return rivales; }, get estado() { return estado; }, get reloj() { return reloj; }, get circ() { return circ; }, get sala() { return sala; }, tecla, avanzar, ambientar, NIVELES, jugarNivel, verNiveles, perfilVel, get prueba() { return prueba; }, fijaToma, camP, camO, impacto, cargarCircuito, ir(s, d = 0) { const o = P.en(s, d); Object.assign(yo, { x: o.x, y: o.y, h: Math.atan2(o.ty, o.tx), vx: 0, vy: 0, i: -1, s: ((s % P.L) + P.L) % P.L, d }); camP.set(o.x - o.tx * 9, 3, -(o.y - o.ty * 9)); camO.set(o.x + o.tx * 9, 1.4, -(o.y + o.ty * 9)); } };
iniciar();
