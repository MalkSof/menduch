import * as T from './lib/three.module.js';
import { Pista, edificios, piso, arboles, cielo } from './mundo.js';
import { monumentos, mobiliario, publico, largada, iluminar, flamear } from './monumentos.js';
import { AUTOS, auto, rival } from './autos.js';
import { Sonido } from './sonido.js';

const $ = (i) => document.getElementById(i);
const lim = (v, a, b) => Math.min(b, Math.max(a, v)), mez = (a, b, t) => a + (b - a) * t;
const LARGADA = 810;
const guardado = (() => { try { return JSON.parse(localStorage.getItem('vuelta-portena') || '{}'); } catch { return {}; } })();
const guardar = () => { try { localStorage.setItem('vuelta-portena', JSON.stringify(guardado)); } catch { /* sin almacenamiento */ } };
const tiempo = (t) => { if (!t || !isFinite(t)) return '--:--.--'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; };

// ---------------------------------------------------------------- carga con progreso real
const PESOS = { 'ciudad.bin': 0, 'fachadas0.jpg': 0, 'fachadas1.jpg': 0, 'fachadas2.jpg': 0 }, TOTAL = 9519127;
async function bajar(n) {
  const r = await fetch('circuitos/centro/' + n); if (!r.ok) throw new Error(`${n}: ${r.status}`);
  const l = r.body.getReader(), p = [];
  for (;;) { const { done, value } = await l.read(); if (done) break; p.push(value); PESOS[n] += value.length; const t = Object.values(PESOS).reduce((a, b) => a + b) / TOTAL; $('barra').style.width = lim(t * 100, 2, 96) + '%'; }
  return new Blob(p);
}

const tactil = matchMedia('(pointer: coarse)').matches;
const R = new T.WebGLRenderer({ canvas: $('escena'), antialias: true, powerPreference: 'high-performance' });
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
R.toneMapping = T.ACESFilmicToneMapping;
let calidad = Math.min(devicePixelRatio || 1, tactil ? 1.3 : 1.6);
const E = new T.Scene(), C = new T.PerspectiveCamera(62, 1, .3, 2000);
const encuadrar = () => { const m = document.body.dataset.p === 'menu' && innerWidth > 620; if (m) C.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .17, innerWidth, innerHeight); else C.clearViewOffset(); };
const medir = () => { const w = innerWidth, h = innerHeight; R.setPixelRatio(calidad); R.setSize(w, h, false); C.aspect = w / h; C.updateProjectionMatrix(); };
addEventListener('resize', () => { medir(); encuadrar(); }); medir();

const sol = new T.DirectionalLight('#fff', 3), hemi = new T.HemisphereLight('#fff', '#777', 1), cie = cielo();
sol.castShadow = true; sol.shadow.mapSize.set(tactil ? 1024 : 2048, tactil ? 1024 : 2048); sol.shadow.bias = -.0006; sol.shadow.normalBias = .12;
Object.assign(sol.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 520 });
E.add(sol, sol.target, hemi, cie);
const faros = new T.SpotLight('#ffe9c0', 0, 75, .5, .6, 1.1); E.add(faros, faros.target);

const MOMENTOS = {
  tarde: { alto: '#3f7fc4', bajo: '#cfe2ee', sol: [-.35, .72, .5], csol: '#fff0d0', luz: '#fff1d8', il: 3.3, cs: '#d6e6f5', cp: '#8d8574', ih: 1.55, niebla: '#c9dbe6', nd: .00095, exp: .92, noche: 0, est: 0, nub: '#ffffff' },
  ocaso: { alto: '#35508f', bajo: '#f7b27a', sol: [-.8, .3, .38], csol: '#ffb066', luz: '#ffb473', il: 3.7, cs: '#c3c6e2', cp: '#a08068', ih: 2.3, niebla: '#eab08a', nd: .0015, exp: 1.08, noche: .2, est: 0, nub: '#f2a58c' },
  noche: { alto: '#070b1c', bajo: '#33305a', sol: [-.4, .7, .35], csol: '#3b4468', luz: '#8fa4e0', il: .5, cs: '#6673b0', cp: '#6b5240', ih: 1.7, niebla: '#1f2038', nd: .0017, exp: 1.12, noche: 1, est: 1, nub: '#2a2b4c' },
};
let momento = MOMENTOS[guardado.momento] ? guardado.momento : 'ocaso', mob;
const dirSol = new T.Vector3();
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
  momento = k; const m = MOMENTOS[k], u = cie.material.uniforms;
  u.alto.value.set(m.alto); u.bajo.value.set(m.bajo); u.csol.value.set(m.csol); u.nub.value.set(m.nub); u.est.value = m.est;
  dirSol.set(...m.sol).normalize(); u.sol.value.copy(dirSol);
  sol.color.set(m.luz); sol.intensity = m.il; hemi.color.set(m.cs); hemi.groundColor.set(m.cp); hemi.intensity = m.ih;
  E.fog = new T.FogExp2(m.niebla, m.nd); R.toneMappingExposure = m.exp; iluminar(m.noche);
  reflejos(m); faros.visible = m.noche > .5; faros.intensity = 260; if (mob) mob.userData.nocturno.visible = m.noche > .1;
}

// ---------------------------------------------------------------- estado
let P, ciudad, yo, rivales = [], mates = [], estado = 'carga', modo = 'carrera', vueltas = 2, elegido = Math.max(0, AUTOS.findIndex(a => a.id === guardado.auto));
let reloj = 0, cuenta = 0, camModo = 0, sacudon = 0, fin = null, chispas, humo, son = new Sonido(), sueltoT = 0;
const tecla = {}, dedo = {};
const camP = new T.Vector3(), camO = new T.Vector3(), v3 = new T.Vector3();

function nuevoAuto(cfg) { const m = auto(cfg); E.add(m); return m; }
function crearYo() {
  if (yo) E.remove(yo.m);
  const c = AUTOS[elegido]; yo = { cfg: c, m: nuevoAuto(c), x: 0, y: 0, h: 0, vx: 0, vy: 0, dir: 0, i: -1, s: 0, d: 0, prog: 0, vuelta: 0, tv: 0, mejor: Infinity, nitro: .35, rumbo: 0, humo: 0 };
}
const perfilVel = (alat, vmax, frena) => {
  const n = P.n, v = P.k.map(k => Math.min(vmax, Math.sqrt(alat / Math.max(Math.abs(k), 1e-4))));
  for (let q = 0; q < 2; q++) for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * frena * P.paso));
  return v;
};
function grilla() {
  for (const r of rivales) E.remove(r.m); rivales = [];
  const pone = (k) => [LARGADA - 9 - k * 8.5, (k % 2 ? 1 : -1) * 3.3];
  if (modo === 'carrera') for (let i = 0; i < 5; i++) {
    const [s, d] = pone(i); const nivel = [1, .975, .955, .935, .915][i];
    rivales.push({ m: nuevoAuto(rival(i)), s, d, dq: d, v: 0, prog: s - LARGADA, perfil: perfilVel(23 * nivel ** 2, 53.5 * nivel, 13), acel: 13.5 + 2 * nivel, fase: i * 1.7, golpe: 0, gir: 0, nombre: ['La Milonga', 'Tacho 1100', 'El Polaco', 'Bolita Verde', 'La Morocha'][i] });
  }
  const [s, d] = pone(modo === 'carrera' ? 5 : 0), o = P.en(s, d);
  Object.assign(yo, { x: o.x, y: o.y, h: Math.atan2(o.ty, o.tx), vx: 0, vy: 0, dir: 0, i: -1, s, d, prog: s - LARGADA, vuelta: 0, tv: 0, mejor: Infinity, nitro: .35, rumbo: 0 });
  reloj = 0; fin = null; for (const m of mates) m.t = 0;
  const a = Math.atan2(o.ty, o.tx); camP.set(o.x - Math.cos(a) * 16, 6, -(o.y - Math.sin(a) * 16)); camO.set(o.x, 1, -o.y);
}

// ---------------------------------------------------------------- particulas
class Particulas {
  constructor(n, color, tam, aditivo, grav) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-99); this.v = new Float32Array(n * 3); this.t = new Float32Array(n); this.g = grav;
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(this.p, 3));
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), r = x.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 64, 64);
    this.o = new T.Points(b, new T.PointsMaterial({ color, size: tam, map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: aditivo ? 1 : .22, blending: aditivo ? T.AdditiveBlending : T.NormalBlending })); this.o.frustumCulled = false; E.add(this.o);
  }
  tirar(x, y, z, vx, vy, vz, t) { const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.t[i] = t; }
  paso(dt) { for (let i = 0; i < this.n; i++) if (this.t[i] > 0) { this.t[i] -= dt; const k = i * 3; this.v[k + 1] -= this.g * dt; for (let j = 0; j < 3; j++) this.p[k + j] += this.v[k + j] * dt; if (this.t[i] <= 0) this.p[k + 1] = -99; } this.o.geometry.attributes.position.needsUpdate = true; }
}

// ---------------------------------------------------------------- fisica del jugador
const mandos = () => {
  const g = navigator.getGamepads?.()[0], e = (a) => a.some(k => tecla[k]);
  let dir = (e(['ArrowRight', 'KeyD']) || dedo.der ? 1 : 0) - (e(['ArrowLeft', 'KeyA']) || dedo.izq ? 1 : 0);
  let gas = e(['ArrowUp', 'KeyW']) ? 1 : 0, freno = e(['ArrowDown', 'KeyS']) || dedo.freno ? 1 : 0, mano = e(['Space']) || !!dedo.mano, turbo = e(['ShiftLeft', 'ShiftRight', 'KeyN']) || !!dedo.mate;
  if (tactil && !freno) gas = 1;
  if (g) { if (Math.abs(g.axes[0]) > .12) dir = g.axes[0]; gas = Math.max(gas, g.buttons[7]?.value || 0); freno = Math.max(freno, g.buttons[6]?.value || 0); mano ||= g.buttons[0]?.pressed; turbo ||= g.buttons[2]?.pressed || g.buttons[1]?.pressed; }
  return { dir, gas, freno, mano, turbo };
};
function manejar(a, m, dt) {
  const c = a.cfg; let cx = Math.cos(a.h), cy = Math.sin(a.h);
  let f = a.vx * cx + a.vy * cy, l = a.vx * cy - a.vy * cx; // adelante, derecha
  a.dir = mez(a.dir, m.dir, 1 - Math.exp(-dt * (m.dir ? 7.5 : 11)));
  a.turbo = m.turbo && a.nitro > 0 && f > 4; if (a.turbo) a.nitro = Math.max(0, a.nitro - dt * .3);
  const vm = c.vel * (a.turbo ? 1.2 : 1);
  let ac = m.gas * c.acel * (a.turbo ? 1.7 : 1) * (1 - Math.min(1, Math.max(0, f) / vm) ** 2.2);
  if (m.freno) ac -= f > .8 ? 27 * m.freno : f > -11 ? 9 * m.freno : 0;
  if (f > vm) ac -= (f - vm) * 1.2;
  f += ac * dt; f -= f * (m.gas ? .02 : .32) * dt; if (m.mano) f -= Math.sign(f) * Math.min(Math.abs(f), 7 * dt);
  const v = Math.abs(f), gir = Math.min(2.35 * lim(v / 7, 0, 1), c.agarre / Math.max(v, 1)) * (m.mano ? 1.55 : 1);
  a.rumbo = mez(a.rumbo, -a.dir * gir * Math.sign(f || 1), 1 - Math.exp(-dt * 10)); a.h += a.rumbo * dt;
  const ag = m.mano ? 1.5 : Math.abs(l) > 6 ? 3.6 : 8; 
  cx = Math.cos(a.h); cy = Math.sin(a.h);
  const wx = a.vx + (f - (a.vx * Math.cos(a.h - a.rumbo * dt) + a.vy * Math.sin(a.h - a.rumbo * dt))) * cx, wy = a.vy + (f - (a.vx * Math.cos(a.h - a.rumbo * dt) + a.vy * Math.sin(a.h - a.rumbo * dt))) * cy;
  let F = wx * cx + wy * cy, D = wx * cy - wy * cx; const antes = Math.abs(D); D *= Math.exp(-ag * dt); F += (antes - Math.abs(D)) * .35 * Math.sign(F);
  a.vx = F * cx + D * cy; a.vy = F * cy - D * cx; a.x += a.vx * dt; a.y += a.vy * dt;
  a.f = F; a.lat = D; a.ac = ac;
  // contra la defensa
  const p = P.proyectar(a.x, a.y, a.i); let ds = p.s - a.s; if (ds > P.L / 2) ds -= P.L; if (ds < -P.L / 2) ds += P.L;
  a.prog += ds; Object.assign(a, { i: p.i, s: p.s, d: p.d });
  const ang = a.h - Math.atan2(p.ty, p.tx), med = a.m.userData.W / 2 * Math.abs(Math.cos(ang)) + a.m.userData.largo / 2 * Math.abs(Math.sin(ang)), tope = p.w + .6 - med;
  if (Math.abs(p.d) > tope) {
    const q = Math.sign(p.d), nx = -p.ty * q, ny = p.tx * q, ex = Math.abs(p.d) - tope; a.x += nx * ex; a.y += ny * ex; a.d = q * tope;
    const vn = a.vx * nx + a.vy * ny;
    if (vn < 0) {
      a.vx -= nx * vn * 1.25; a.vy -= ny * vn * 1.25; const roce = Math.max(.86, 1 - Math.abs(vn) * .012); a.vx *= roce; a.vy *= roce;
      const e = Math.sin(ang); a.h -= e * Math.min(1, Math.abs(vn) * .028) * Math.sign(Math.cos(ang)) * .8;
      if (vn < -1.5) { choque(a.x - nx * med, a.y - ny * med, -vn); }
    }
  }
}
function choque(x, y, f) {
  sacudon = Math.min(1, sacudon + f * .045); son.golpe(f);
  for (let i = 0; i < Math.min(16, 3 + f); i++) chispas.tirar(x, .5, -y, yo.vx * .5 + (Math.random() - .5) * 9, 1 + Math.random() * 5, -yo.vy * .5 + (Math.random() - .5) * 9, .25 + Math.random() * .4);
}

// ---------------------------------------------------------------- rivales sobre su linea
function correr(r, dt) {
  const i = Math.floor(((r.s % P.L) + P.L) % P.L / P.paso) % P.n, dif = r.prog - yo.prog;
  let vq = r.perfil[i] * (fin ? .8 : lim(1 - dif * .0007, .9, 1.09));
  const k = P.k[(i + 7) % P.n], w = P.w[i], ap = w - 2.2;
  r.dq = lim(-Math.sign(k) * Math.min(1, Math.abs(k) * 45) * ap * .75 + Math.sin(reloj * .23 + r.fase) * 2.6, -ap, ap);
  for (const o of [...rivales, yo]) if (o !== r) { const a = o.prog - r.prog; if (a > 0 && a < 15 && Math.abs(o.d - r.d) < 2.5) { r.dq = o.d + (o.d > 0 ? -3.3 : 3.3); const vo = o === yo ? Math.max(0, yo.f || 0) : o.v; if (a < 7.5) vq = Math.min(vq, vo + 1); } }
  r.v += lim(vq - r.v, -24 * dt, r.acel * (1 - (r.v / 64) ** 2) * dt); r.golpe = Math.max(0, r.golpe - dt);
  const vd = lim(r.dq - r.d, -3.4, 3.4) * Math.min(1, r.v / 9); r.d = lim(r.d + vd * dt, -ap, ap); r.vd = vd;
  r.s += r.v * dt * (1 + 0); r.prog += r.v * dt;
  const o = P.en(r.s, r.d, r.o ||= {}); r.x = o.x; r.y = o.y; r.h = Math.atan2(o.ty, o.tx) - Math.atan2(vd, Math.max(r.v, 6)) + r.gir; r.gir *= Math.exp(-dt * 4);
}
function contactos() {
  for (const r of rivales) {
    const dx = r.x - yo.x, dy = r.y - yo.y; if (dx * dx + dy * dy > 60) continue;
    const c = Math.cos(yo.h), s = Math.sin(yo.h), a = dx * c + dy * s, b = dx * s - dy * c, A = (yo.m.userData.largo + r.m.userData.largo) / 2 * .95, B = (yo.m.userData.W + r.m.userData.W) / 2 + .05;
    if (Math.abs(a) > A || Math.abs(b) > B) continue;
    const pesado = yo.cfg.forma === 'bondi' ? .3 : .55, rv = [r.o.tx * r.v, r.o.ty * r.v], rel = (yo.vx - rv[0]) * c + (yo.vy - rv[1]) * s;
    if (B - Math.abs(b) < A - Math.abs(a)) { const q = Math.sign(b) || 1, e = B - Math.abs(b); yo.x -= s * q * e * pesado; yo.y += c * q * e * pesado; r.d += q * e * (1 - pesado) + q * .02; const l = (yo.vx * s - yo.vy * c) * q; if (l > 0) { yo.vx -= s * q * l * 1.1; yo.vy += c * q * l * 1.1; if (l > 1.5) choque((yo.x + r.x) / 2, (yo.y + r.y) / 2, l); r.gir -= q * l * .015; } }
    else { const q = Math.sign(a), e = A - Math.abs(a); yo.x -= c * q * e * pesado; yo.y -= s * q * e * pesado; r.s += q * e * (1 - pesado); r.prog += q * e * (1 - pesado); if (rel * q > 0) { yo.vx -= c * rel * pesado * 1.2; yo.vy -= s * rel * pesado * 1.2; r.v = Math.max(0, r.v + rel * (1 - pesado)); if (Math.abs(rel) > 1.5) choque((yo.x + r.x) / 2, (yo.y + r.y) / 2, Math.abs(rel)); } }
  }
}

// ---------------------------------------------------------------- vueltas, puestos, cartel de calle
const puesto = () => 1 + rivales.filter(r => (r.fin ?? Infinity) < (yo.fin ?? Infinity) || (!yo.fin && !r.fin && r.prog > yo.prog)).length;
let calleAct = '', msjT = 0;
function mensaje(t, d = 1.6) { $('mensaje').textContent = t; $('mensaje').className = 'ver'; msjT = d; }
function vueltasYmates(dt) {
  yo.tv += dt;
  const hechas = Math.floor(yo.prog / P.L);
  if (yo.prog > 0 && hechas > yo.vuelta) {
    yo.vuelta = hechas; if (yo.tv < yo.mejor) yo.mejor = yo.tv;
    const g = guardado.record; if (!g || yo.tv < g) { guardado.record = yo.tv; guardar(); mensaje(`Récord: ${tiempo(yo.tv)}`, 2.6); } else mensaje(modo === 'carrera' && hechas === vueltas - 1 ? 'Última vuelta' : tiempo(yo.tv), 2.2);
    yo.tv = 0; if (modo === 'carrera' && hechas >= vueltas) terminar();
  }
  for (const r of rivales) if (!r.fin && r.prog >= vueltas * P.L) r.fin = reloj;
  for (const m of mates) { if (m.t > 0) { m.t -= dt; m.g.visible = m.t <= 0; continue; } m.g.visible = true; m.g.rotation.y += dt * 2; m.g.position.y = .9 + Math.sin(reloj * 3 + m.s) * .15; if ((m.x - yo.x) ** 2 + (m.y - yo.y) ** 2 < 7) { m.t = 14; yo.nitro = Math.min(1, yo.nitro + .34); son.mate(); } }
}
function terminar() {
  yo.fin = reloj; const p = puesto(); fin = { p, t: reloj }; estado = 'fin'; son.fanfarria(p);
  $('finTitulo').textContent = modo !== 'carrera' ? 'Buen paseo' : p === 1 ? 'Ganaste' : p <= 3 ? `Podio: ${p}.º puesto` : `Llegaste ${p}.º`;
  $('finFrase').textContent = p === 1 ? 'El Centro es tuyo. Hay pizza de parado en Corrientes.' : p <= 3 ? 'Cerquita. En la revancha frená antes de Plaza de Mayo.' : 'Guardá mate para la 9 de Julio, que es donde se pasa.';
  const filas = [...rivales.map(r => ({ n: r.nombre, t: r.fin ?? null, g: r.prog })), { n: 'Vos', t: yo.fin, g: yo.prog, yo: 1 }].sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || b.g - a.g);
  $('tabla').replaceChildren(...filas.map((f, i) => { const li = document.createElement('li'); if (f.yo) li.className = 'yo'; for (const t of [`${i + 1}`, f.n, f.t ? (i ? '+' + (f.t - filas[0].t).toFixed(2) : tiempo(f.t)) : `a ${Math.round(yo.prog - f.g)} m`]) { const s = document.createElement('span'); s.textContent = t; li.append(s); } return li; }));
  $('finMejor').textContent = `Mejor vuelta ${tiempo(yo.mejor)} · Récord ${tiempo(guardado.record)}`;
  setTimeout(() => { if (estado === 'fin') { mostrar('fin'); $('otra').focus(); } }, 1500);
}
function cartel() {
  const n = ciudad.names; let q = n.at(-1); for (const c of n) if (c[0] <= yo.s + 8) q = c;
  if (q[1] !== calleAct) { calleAct = q[1]; const e = $('calle'); e.textContent = calleAct; e.classList.remove('nuevo'); void e.offsetWidth; e.classList.add('nuevo'); }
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
  for (const r of rivales) pt(r.x, r.y, '#e8574a', 3); pt(yo.x, yo.y, '#f7c415', 4.6);
}

// ---------------------------------------------------------------- cuadro
function acomodar(a, dt, v) {
  const u = a.m.userData; a.m.position.set(a.x, 0.05, -a.y); a.m.rotation.y = a.h + Math.PI / 2;
  for (const r of u.ruedas) { r.giro.rotation.x += v * dt / r.r; if (r.del) r.dir.rotation.y = -(a.dir || 0) * .42; }
}
let dtAcum = 0, ant = performance.now(), nHud = 0, vuelo = 0, lento = 0, cuadros = 0, tCal = 0, tListo = Infinity;
const PASO = 1 / 120;
function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const dt = Math.min(.05, (ahora - ant) / 1000); const real = ahora - ant; ant = ahora; if (estado === 'carga') return;
  if (estado !== 'pausa') { avanzar(dt); }
  // si va lento bajamos resolucion y sombras, nunca la fluidez
  if (real < 200 && performance.now() > tListo) { cuadros++; tCal += real; } if (tCal > 2500) { const m = tCal / cuadros; if (m > 24 && !document.hidden) { if (calidad > .75) { calidad = Math.max(.75, calidad - .25); medir(); } else if (++lento === 2) { sol.castShadow = false; } } cuadros = tCal = 0; }
  R.render(E, C);
}
function avanzar(dt) {
  flamear(performance.now() / 1000);
  if (estado === 'menu') return volar(dt);
  if (estado === 'cuenta') { const a = Math.ceil(cuenta); cuenta -= dt; const b = Math.ceil(cuenta); if (b !== a) { if (b > 0) { mensaje(String(b), .95); son.bip(0); } else { mensaje('¡Dale!', 1); son.bip(1); estado = 'carrera'; } } }
  const corre = estado === 'carrera' || estado === 'fin';
  if (corre) {
    dtAcum += dt; const m = estado === 'fin' ? { dir: lim((yo.d * .12 + ang(yo.h, P.en(yo.s + 12)) * -1.6), -1, 1), gas: yo.f < 14 ? .5 : 0, freno: 0 } : mandos();
    while (dtAcum >= PASO) { dtAcum -= PASO; reloj += PASO; manejar(yo, m, PASO); for (const r of rivales) correr(r, PASO); contactos(); if (estado === 'carrera') vueltasYmates(PASO); }
    // contramano o trabado
    const t = P.en(yo.s), pv = yo.vx * t.tx + yo.vy * t.ty; sueltoT = pv < -3 ? sueltoT + dt : 0; if (sueltoT > 1.2 && estado === 'carrera') mensaje('Contramano', .3);
  } else { yo.f = 0; yo.lat = 0; for (const r of rivales) correr(r, 0); }
  acomodar(yo, dt, yo.f || 0); for (const r of rivales) acomodar(r, dt, r.v);
  const cu = yo.m.userData.cuerpo; cu.rotation.z = mez(cu.rotation.z, lim((yo.rumbo || 0) * (yo.f || 0) * -.0022, -.07, .07), .12); cu.rotation.x = mez(cu.rotation.x, lim(-(yo.ac || 0) * .0016, -.03, .045), .1);
  const fr = tecla.ArrowDown || tecla.KeyS || dedo.freno; for (const l of yo.m.userData.freno) l.color.set(fr ? '#ff2a20' : momento === 'tarde' ? '#7a0d10' : '#b81814');
  const patina = Math.abs(yo.lat || 0) > 4.2 && Math.abs(yo.f) > 6;
  if (patina && Math.random() < .7) for (const r of yo.m.userData.ruedas) if (!r.del) { r.dir.getWorldPosition(v3); humo.tirar(v3.x, .25, v3.z, yo.vx * .2, 1 + Math.random(), -yo.vy * .2, .7); }
  if (yo.turbo) { const c = Math.cos(yo.h), s = Math.sin(yo.h), q = yo.m.userData.largo / 2; for (let i = 0; i < 2; i++) chispas.tirar(yo.x - c * q, .4, -(yo.y - s * q), yo.vx * .75 + (Math.random() - .5) * 3, Math.random() * 1.5, -yo.vy * .75 + (Math.random() - .5) * 3, .16); }
  chispas.paso(dt); humo.paso(dt); son.motor(Math.abs(yo.f || 0) / yo.cfg.vel, estado === 'cuenta' ? .3 : mandos().gas, patina, yo.turbo);
  camara(dt); luzSobre(yo.x + Math.cos(yo.h) * 38, yo.y + Math.sin(yo.h) * 38);
  if (faros.visible) { faros.position.set(yo.x + Math.cos(yo.h) * 2, 1.1, -(yo.y + Math.sin(yo.h) * 2)); faros.target.position.set(yo.x + Math.cos(yo.h) * 24, .2, -(yo.y + Math.sin(yo.h) * 24)); }
  if (msjT > 0 && (msjT -= dt) <= 0) $('mensaje').className = '';
  if (++nHud % 3 === 0) hud();
}
const ang = (h, o) => { let a = Math.atan2(o.ty, o.tx) - h; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function luzSobre(x, y) { const q = 4; x = Math.round(x / q) * q; y = Math.round(y / q) * q; sol.target.position.set(x, 0, -y); sol.position.set(x, 0, -y).addScaledVector(dirSol, 260); }
function camara(dt) {
  const v = Math.abs(yo.f || 0), al = yo.m.userData.alto, atras = [5.7 + al * .95, 10.5 + al, -.35][camModo], alto = [1.9 + al * .8, 4.4 + al * .6, al * .82][camModo];
  const vh = Math.hypot(yo.vx, yo.vy) > 5 && camModo < 2 ? Math.atan2(yo.vy, yo.vx) : yo.h; let dh = vh - yo.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const h = yo.h + lim(dh, -.9, .9) * .6;
  v3.set(yo.x - Math.cos(h) * atras, alto, -(yo.y - Math.sin(h) * atras));
  if (camModo === 2) camP.copy(v3); else { const k = 1 - Math.exp(-dt * 9); camP.x += yo.vx * dt; camP.z -= yo.vy * dt; camP.lerp(v3, k); }
  v3.set(yo.x + Math.cos(yo.h) * 9, camModo === 2 ? al * .8 : al * .75 + .35, -(yo.y + Math.sin(yo.h) * 9)); camO.x += yo.vx * dt; camO.z -= yo.vy * dt; camO.lerp(v3, camModo === 2 ? 1 : 1 - Math.exp(-dt * 13));
  C.position.copy(camP); sacudon *= Math.exp(-dt * 7); if (sacudon > .01) { C.position.x += (Math.random() - .5) * sacudon * .5; C.position.y += (Math.random() - .5) * sacudon * .4; }
  C.lookAt(camO); const fov = (C.aspect < 1 ? 76 : 60) + v * .2 + (yo.turbo ? 7 : 0); if (Math.abs(C.fov - fov) > .05) { C.fov = mez(C.fov, fov, 1 - Math.exp(-dt * 5)); C.updateProjectionMatrix(); }
}
// paseo de helicoptero detras del menu
const TOMAS = [[[-330, -210, 105], [-120, -330, 120], [0, 0, 30]], [[880, -520, 20], [800, -505, 34], [1035, -497, 10]], [[-790, -640, 13], [-905, -655, 24], [-1010, -676, 42]], [[-560, -38, 9], [-330, -20, 13], [0, 2, 22]], [[330, -205, 12], [170, -103, 18], [-4, 1, 34]], [[20, -640, 60], [60, -330, 44], [0, 0, 30]]];
const fijaToma = { v: -1 };
function volar(dt) {
  vuelo += dt / 13; const [a, b, m] = TOMAS[fijaToma.v >= 0 ? fijaToma.v : Math.floor(vuelo) % TOMAS.length], t = vuelo % 1, q = t * t * (3 - 2 * t);
  C.position.set(mez(a[0], b[0], q), mez(a[2], b[2], q), -mez(a[1], b[1], q)); C.lookAt(m[0], m[2], -m[1]); if (C.fov !== 58) { C.fov = 58; C.updateProjectionMatrix(); }
  luzSobre(mez(C.position.x, m[0], .45), -mez(C.position.z, -m[1], .45)); 
}
function hud() {
  $('vel').textContent = Math.round(Math.abs(yo.f || 0) * 3.6); $('aguja').style.strokeDashoffset = 264 * (1 - lim(Math.abs(yo.f || 0) / 72, 0, 1) * .75);
  $('nitro').style.width = yo.nitro * 100 + '%'; $('nitro').parentElement.classList.toggle('listo', yo.nitro > .05);
  $('puesto').textContent = modo === 'carrera' ? puesto() : ''; $('de').textContent = modo === 'carrera' ? `º de ${rivales.length + 1}` : 'Vuelta libre';
  $('vuelta').textContent = modo === 'carrera' ? `Vuelta ${lim(yo.vuelta + 1, 1, vueltas)}/${vueltas}` : `Vuelta ${yo.vuelta + 1}`; $('crono').textContent = tiempo(yo.tv || .0001); $('record').textContent = `Récord ${tiempo(guardado.record)}`;
  cartel(); pintarMapa();
}

// ---------------------------------------------------------------- pantallas
function mostrar(k) { for (const i of ['carga', 'menu', 'fin', 'pausa']) $(i).hidden = i !== k; $('hud').hidden = k === 'menu' || k === 'carga'; $('tactil').hidden = !(tactil && !k); document.body.dataset.p = k || 'juego'; encuadrar(); }
function largar() {
  son.arrancar(); guardado.auto = AUTOS[elegido].id; guardado.momento = momento; guardar(); crearYo(); grilla(); calleAct = ''; estado = 'cuenta'; cuenta = 3.6; dtAcum = 0; yo.m.visible = true; mostrar(''); hud(); document.activeElement?.blur();
}
function alMenu() { estado = 'menu'; for (const r of rivales) r.m.visible = false; if (yo) yo.m.visible = false; son.motor(0, 0, false, false, true); mostrar('menu'); $('record2').textContent = guardado.record ? `Tu récord: ${tiempo(guardado.record)}` : 'Todavía no hay récord'; $('largar').focus({ preventScroll: true }); }
function pausar(v) { if (v && (estado === 'carrera' || estado === 'cuenta')) { pausar.de = estado; estado = 'pausa'; son.silencio(true); mostrar('pausa'); $('seguir').focus(); } else if (!v && estado === 'pausa') { estado = pausar.de; son.silencio(false); mostrar(''); } }
function opciones(id, lista, act, cb) { const c = $(id); lista.forEach(([v, t, html]) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-pressed', v === act); if (html) b.append(...html); else b.textContent = t; b.onclick = () => { for (const o of c.children) o.setAttribute('aria-pressed', o === b); cb(v); }; c.append(b); }); }

function retratos() { // cada auto se fotografia con el mismo renderer
  const w = 300, h = 170, r = new T.WebGLRenderTarget(w * 2, h * 2, { samples: 4, colorSpace: T.SRGBColorSpace }), e = new T.Scene(), c = new T.PerspectiveCamera(24, w / h, .1, 60), out = [];
  e.environment = E.environment; e.environmentIntensity = .9; e.add(new T.HemisphereLight('#fff', '#998', 1.5)); const l = new T.DirectionalLight('#fff', 3.4); l.position.set(4, 7, 6); e.add(l);
  const tm = R.toneMapping, buf = new Uint8Array(w * h * 16); R.toneMapping = T.NoToneMapping;
  for (const a of AUTOS) {
    const m = auto(a); m.rotation.y = .72; e.add(m); const q = m.userData.largo; c.position.set(0, 1 + q * .2, q * 1.45 + 1.5); c.lookAt(0, m.userData.alto * .46, 0);
    R.setRenderTarget(r); R.setClearColor(0, 0); R.clear(); R.render(e, c); R.readRenderTargetPixels(r, 0, 0, w * 2, h * 2, buf); e.remove(m);
    const k = document.createElement('canvas'); k.width = w * 2; k.height = h * 2; const x = k.getContext('2d'), d = x.createImageData(w * 2, h * 2);
    for (let y = 0; y < h * 2; y++) d.data.set(buf.subarray((h * 2 - 1 - y) * w * 8, (h * 2 - y) * w * 8), y * w * 8);
    
    x.putImageData(d, 0, 0); out.push(k);
  }
  R.setRenderTarget(null); R.toneMapping = tm; r.dispose(); return out;
}

async function iniciar() {
  requestAnimationFrame(cuadro);
  try {
    const [j, ...f] = await Promise.all(Object.keys(PESOS).map(bajar)); ciudad = await new Response(j.stream().pipeThrough(new DecompressionStream('gzip'))).json();
    await Promise.allSettled([document.fonts.load('700 40px "Grenze Gotisch"'), document.fonts.load('800 20px Archivo')]);
    const max = Math.min(R.capabilities.maxTextureSize, tactil ? 2048 : 4096);
    const at = await Promise.all(f.map(async (b) => { const i = await createImageBitmap(b, { imageOrientation: 'flipY', resizeWidth: max, resizeHeight: max, resizeQuality: 'high' }); const t = new T.Texture(i); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; }));
    P = new Pista(ciudad); mob = mobiliario(ciudad, P);
    E.add(piso(ciudad, P), edificios(ciudad, at), arboles(ciudad), monumentos(), mob, publico(P), largada(P, LARGADA));
  } catch (e) { $('cargaTxt').textContent = 'No se pudo cargar la ciudad. Recargá la página.'; console.error(e); return; }
  chispas = new Particulas(160, '#ffb64a', .34, true, 12); humo = new Particulas(140, '#dcd8d2', 2.4, false, -.6);
  const cal = new T.Mesh(new T.SphereGeometry(.42, 14, 12).scale(1, 1.1, 1), new T.MeshLambertMaterial({ color: '#8a4b22', emissive: '#40200a' })), yer = new T.Mesh(new T.CylinderGeometry(.3, .3, .08, 14), new T.MeshLambertMaterial({ color: '#7fae3a', emissive: '#2f4a10' })), bom = new T.Mesh(new T.CylinderGeometry(.04, .04, 1, 6), new T.MeshLambertMaterial({ color: '#e8e8ea', emissive: '#555' })), aro = new T.Mesh(new T.TorusGeometry(.95, .05, 8, 32), new T.MeshBasicMaterial({ color: '#f7d774' }));
  yer.position.y = .43; bom.position.set(.14, .75, 0); bom.rotation.z = -.35;
  for (let s = 180, i = 0; s < P.L - 60; s += 390, i++) for (const q of [-1, 1]) { const g = new T.Group(); g.add(cal.clone(), yer.clone(), bom.clone(), aro.clone()); const o = P.en(s, (i % 2 ? 1 : -1) * 3 + q * 1.6); g.position.set(o.x, .9, -o.y); E.add(g); mates.push({ g, x: o.x, y: o.y, s: s + q, t: 0 }); }
  ambientar(momento); mapa(); const ret = retratos();
  opciones('autos', AUTOS.map((a, i) => { const n = document.createElement('b'), d = document.createElement('small'); n.textContent = a.nombre; d.textContent = a.detalle; return [i, '', [ret[i], n, d]]; }), elegido, (v) => { elegido = v; });
  opciones('momentos', [['tarde', 'Mediodía'], ['ocaso', 'Atardecer'], ['noche', 'Noche']], momento, ambientar);
  opciones('modos', [['carrera', 'Carrera'], ['libre', 'Vuelta libre']], modo, (v) => { modo = v; $('gVueltas').hidden = v !== 'carrera'; });
  opciones('vueltas', [[1, '1'], [2, '2'], [3, '3']], vueltas, (v) => { vueltas = v; });
  crearYo(); R.compile(E, C); $('barra').style.width = '100%'; alMenu(); tListo = performance.now() + 4000;
}

// ---------------------------------------------------------------- entrada
addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) && (estado === 'carrera' || estado === 'cuenta')) e.preventDefault();
  if (e.repeat) return; tecla[e.code] = true;
  if (e.code === 'Escape' || e.code === 'KeyP') pausar(estado !== 'pausa'); if (e.code === 'KeyC') camModo = (camModo + 1) % 3; if (e.code === 'KeyM') son.musica(); if (e.code === 'KeyR' && estado === 'carrera') { const o = P.en(yo.s, 0); Object.assign(yo, { x: o.x, y: o.y, h: Math.atan2(o.ty, o.tx), vx: 0, vy: 0 }); }
});
addEventListener('keyup', (e) => { tecla[e.code] = false; });
addEventListener('blur', () => { for (const k in tecla) tecla[k] = false; pausar(true); });
for (const b of document.querySelectorAll('#tactil [data-k]')) { const k = b.dataset.k, on = (v) => (e) => { e.preventDefault(); dedo[k] = v; b.classList.toggle('on', v); }; b.addEventListener('pointerdown', on(true)); for (const x of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(x, on(false)); }
$('largar').onclick = largar; $('otra').onclick = largar; $('volver').onclick = $('salir').onclick = alMenu; $('seguir').onclick = () => pausar(false); $('bPausa').onclick = () => pausar(true); $('bCam').onclick = () => { camModo = (camModo + 1) % 3; $('bCam').blur(); }; $('bSon').onclick = () => { const v = son.musica(); $('bSon').textContent = v ? 'Música: sí' : 'Música: no'; $('bSon').blur(); };
// ganchos para las pruebas automaticas
window.__juego = { T, E, C, R, son, get P() { return P; }, get yo() { return yo; }, get rivales() { return rivales; }, get estado() { return estado; }, get reloj() { return reloj; }, tecla, avanzar, ambientar, fijaToma, camP, camO, ir(s, d = 0) { const o = P.en(s, d); Object.assign(yo, { x: o.x, y: o.y, h: Math.atan2(o.ty, o.tx), vx: 0, vy: 0, i: -1, s: ((s % P.L) + P.L) % P.L, d }); camP.set(o.x - o.tx * 9, 3, -(o.y - o.ty * 9)); camO.set(o.x + o.tx * 9, 1.4, -(o.y + o.ty * 9)); } };
iniciar();
