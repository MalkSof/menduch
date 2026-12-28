// El transito de las picadas: autos, taxis, camionetas y colectivos que van a lo suyo y hay que esquivar.
// Son pocos y siempre los mismos: los que quedan atras vuelven a aparecer adelante, lejos.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { lienzo, textura } from './mundo.js';
import { piezas } from './autos.js';
import { lanzar, pasoVuelo } from './golpes.js';

const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const TIPOS = {
  hatch: { masa: 1, vel: 13.5, cuantos: 5 },
  moderno: { masa: 1.15, vel: 14, cuantos: 6 },
  suv: { masa: 1.6, vel: 14, cuantos: 3 },
  pickup: { masa: 1.8, vel: 13.5, cuantos: 2 },
  furgon: { masa: 1.5, vel: 12.5, cuantos: 3 },
  colectivo: { masa: 5.5, vel: 11, cuantos: 2 },
};
const COLOR = ['#f2f2ef', '#f2f2ef', '#c4c8cc', '#8d9298', '#3b3e43', '#17181b', '#17181b', '#9d1f24', '#23406e', '#5f6b52', '#b9a88a'];
const LINEAS = [['60', '#f0c51c', '#c5262c'], ['152', '#1f4fa0', '#e9e6dc'], ['39', '#2d7a46', '#f0e9d2'], ['132', '#c5262c', '#f1efe8'], ['106', '#e8e4da', '#c5262c'], ['34', '#24787d', '#efe9da']];
// cuantos por cada 400 m de calle, y cuantos vienen de contramano
export const NIVEL_TRANSITO = { tranqui: { n: 11, contra: 0 }, normal: { n: 19, contra: 0 }, pico: { n: 28, contra: 3 } };
const TOPE = 30, ATRAS = 70, ADELANTE = 430, CARRILES = 4;

export class Transito {
  constructor(E, tactil) { this.E = E; this.tactil = tactil; this.l = []; this.o = null; this.activo = false; this.hora = null; }

  armar() { // recien cuando se corre la primera picada
    if (this.o) return; const g = this.o = new T.Group(), sombra = TOPE; this.tipos = {};
    for (const [id, t] of Object.entries(TIPOS)) {
      const p = piezas(id), max = TOPE, m = p.lote.map(([geo, mat], i) => { const o = new T.InstancedMesh(geo, mat, max); o.count = 0; o.frustumCulled = false; o.castShadow = !this.tactil && i < 2; if (i < 2) o.setColorAt(0, new T.Color('#fff')); g.add(o); return o; });
      this.tipos[id] = { ...t, id, m, W: p.W, largo: p.largo, alto: p.alto };
    }
    this.som = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: textura(lienzo(64, 128, (x) => { x.filter = 'blur(9px)'; x.fillStyle = '#000'; x.fillRect(13, 16, 38, 96); })), transparent: true, opacity: .7, depthWrite: false }), sombra);
    const cartel = textura(lienzo(256, 72, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 72); x.fillStyle = '#b3151c'; x.font = '900 58px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('TAXI', 128, 57); }));
    this.taxi = new T.InstancedMesh(new T.BoxGeometry(.6, .17, .2), new T.MeshBasicMaterial({ map: cartel }), TOPE);
    // el numero de linea: una sola textura con todas, y cada colectivo usa su renglon
    const n = LINEAS.length, tx = textura(lienzo(256, 64 * n, (x) => LINEAS.forEach(([t], i) => { x.fillStyle = '#101216'; x.fillRect(0, i * 64, 256, 64); x.fillStyle = '#ffb52e'; x.font = '900 54px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.fillText(t, 128, i * 64 + 51); })));
    const geo = new T.PlaneGeometry(1.3, .33), fi = this.fila = new T.InstancedBufferAttribute(new Float32Array(TOPE * 2), 1), mat = new T.MeshBasicMaterial({ map: tx }); geo.setAttribute('aFila', fi);
    mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFila;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y = (vMapUv.y + ${(n - 1).toFixed(1)} - aFila) / ${n.toFixed(1)};`); };
    this.num = new T.InstancedMesh(geo, mat, TOPE * 2);
    for (const o of [this.som, this.taxi, this.num]) { o.count = 0; o.frustumCulled = false; g.add(o); }
    this.som.renderOrder = 1; g.visible = false; this.E.add(g);
  }

  // P: la pista; prog: por donde van los que corren; nivel: tranqui, normal o pico
  largar(P, largada, nivel, semilla = 1) {
    this.armar(); this.hora = null; this.P = P; this.largada = largada; this.az = semilla * 7919 % 2147483647 || 1; this.nivel = NIVEL_TRANSITO[nivel] || NIVEL_TRANSITO.normal; this.activo = true; this.o.visible = true; this.l = [];
    const total = this.nivel.n, mazo = Object.entries(TIPOS).flatMap(([id, t]) => Array(t.cuantos).fill(id));
    for (let i = 0; i < total; i++) { const c = this.nuevo(mazo[Math.floor(this.azar() * mazo.length)], i < this.nivel.contra); this.l.push(c); this.acomodarEn(c, 95 + (i + .3 + this.azar() * .5) * (ADELANTE - 95) / total); }
    this.dibujar(0, 0);
  }
  // Con amigos: el transito da vueltas a todo el circuito y cada auto sale de la hora comun, asi todos ven los mismos en el
  // mismo lugar sin mandar nada. Solo viajan los que alguien choco; despues, de a poco, vuelven a su horario.
  largarJuntos(P, largada, nivel, semilla, hora) {
    this.largar(P, largada, nivel, semilla); this.l = []; this.hora = hora; this.todos = []; const n = Math.round(P.L * this.nivel.n / 500), cada = this.nivel.contra ? Math.round(this.nivel.n / this.nivel.contra) : 0, mazo = Object.entries(TIPOS).flatMap(([id, t]) => Array(t.cuantos).fill(id));
    for (let i = 0; i < n; i++) { const c = this.nuevo(mazo[Math.floor(this.azar() * mazo.length)], cada > 0 && i % cada === 2); if (!this.acomodarEn(c, 110 + (i + .3 + this.azar() * .5) * (P.L - 180) / n) || c.prog > P.L - 60) continue; c.i = this.todos.length; c.p0 = c.prog; c.v0 = c.contra ? -12.5 : 12.5; this.todos.push(c); this.l.push(c); }
    this.l = []; this.mirar(0);
  }
  base(c, cerca) { const b = c.p0 + c.v0 * Math.max(0, this.hora()), L = this.P.L; return b + Math.round((cerca - b) / L) * L; }
  entrar(c, prog) { Object.assign(c, { act: true, prog, v: c.v0, vq: c.v0, corr: 0, vl: 0, vg: 0, gir: 0, golpe: 0, antes: undefined, vu: null, lanzado: 0, mio: false, boci: 0 }); c.s = this.largada + prog; c.d = this.ancho(0, prog, c.u); this.poner(c); }
  mirar(prog) { // solo se mueven los que estan cerca tuyo
    let cambio = false; for (const c of this.todos) {
      if (c.act) { if (c.prog - prog < -75 || c.prog - prog > 470) { c.act = false; cambio = true; c.fuera = Math.abs(c.prog - this.base(c, c.prog)) > 8; } continue; }
      const q = this.base(c, prog + 190) - prog; if (c.fuera && (q < -70 || q > 300)) c.fuera = false; if (c.fuera || q < -70 || q > 450) continue; this.entrar(c, prog + q); cambio = true;
    }
    if (cambio) this.l = this.todos.filter(c => c.act);
  }
  // lo que se cuenta de un auto chocado, y como lo recibe el resto
  contar(c) { const u = c.vu, r = (v) => Math.round(lim(v, -499, 499) * 100) / 100, sube = u && !u.bote && u.t < .12; return [c.i, [c.prog - this.base(c, c.prog), c.corr, c.v, c.vl, c.vg, c.gir, c.golpe, sube ? u.vy : 0, sube ? Math.round(u.fin / Math.PI) - Math.round(u.r0 / Math.PI) : 0, u?.eje === 'z' ? 1 : 0].map(r)]; }
  recibir(i, [off, corr, v, vl, vg, gir, golpe, vy, k, z]) { const c = this.todos?.[i]; if (!this.activo || !c?.act) return null; Object.assign(c, { prog: this.base(c, c.prog) + off, corr, v, vl, vg, gir, golpe, lanzado: 0, mio: false }); c.s = this.largada + c.prog; c.d = this.ancho(0, c.prog, c.u) + corr; if (vy > 0) lanzar(c, vy, k, z ? 'z' : 'x'); this.poner(c); return c; }
  soltar() { this.activo = false; this.hora = null; this.l = []; if (this.o) this.o.visible = false; }
  azar() { this.az = this.az * 48271 % 2147483647; return this.az / 2147483647; }

  nuevo(id, contra) {
    const t = this.tipos[id], c = { transito: true, t, contra, masa: t.masa, d: 0, v: 0, vl: 0, vg: 0, gir: 0, prog: 0, s: 0, o: {}, dano: 0, golpe: 0, m: { userData: { W: t.W, largo: t.largo, alto: t.alto, color: '#888' } } }; return this.pintar(c);
  }
  pintar(c) {
    const id = c.t.id; c.taxi = (id === 'moderno' || id === 'hatch') && this.azar() < .42; c.linea = id === 'colectivo' ? Math.floor(this.azar() * LINEAS.length) : -1;
    const base = COLOR[Math.floor(this.azar() * COLOR.length)]; c.c1 = new T.Color(c.taxi ? '#17181b' : c.linea >= 0 ? LINEAS[c.linea][1] : id === 'furgon' ? (this.azar() < .7 ? '#f2f2ef' : base) : base); c.c2 = new T.Color(c.taxi ? '#f7c415' : c.linea >= 0 ? LINEAS[c.linea][2] : '#fff'); if (!c.taxi && c.linea < 0) c.c2.copy(c.c1); c.m.userData.color = `#${c.c1.getHexString()}`; return c;
  }
  ancho(d, prog, u) { return u * (this.P.en(this.largada + prog, 0, this.q ||= {}).w - 1.75); }
  // en que carril cabe sin tapar la calle: nunca mas de dos a la par
  acomodarEn(c, prog) {
    for (let k = 0; k < 14; k++) {
      const carril = c.contra ? 0 : c.linea >= 0 ? 3 : Math.floor(this.azar() * (CARRILES - (this.nivel.contra ? 1 : 0))) + (this.nivel.contra ? 1 : 0), p = prog + k * 11, cerca = this.l.filter(o => o !== c && Math.abs(o.prog - p) < 13 + (o.t.largo + c.t.largo) / 2);
      if (cerca.some(o => o.carril === carril) || cerca.length > 1 || (c.linea >= 0 && cerca.length)) continue;
      Object.assign(c, { carril, u: carril / (CARRILES - 1) * 2 - 1, prog: p, v: (c.contra ? -1 : 1) * c.t.vel * (.88 + this.azar() * .24), corr: 0, vl: 0, vg: 0, gir: 0, golpe: 0, dano: 0, antes: undefined, toco: false, vu: null, lanzado: 0, mio: false }); c.vq = c.v; c.s = this.largada + p; c.d = this.ancho(0, p, c.u); this.poner(c); return true;
    }
    c.prog = prog + 170; c.v = c.vq = c.t.vel; c.carril = 3; c.u = 1; c.corr = c.vl = c.vg = c.gir = c.golpe = 0; c.contra = false; c.vu = null; c.lanzado = 0; c.mio = false; c.antes = undefined; c.s = this.largada + c.prog; c.d = this.ancho(0, c.prog, 1); this.poner(c); return false;
  }
  poner(c) { const o = this.P.en(c.s, c.d, c.o); c.x = o.x; c.y = o.y; c.vx = o.tx * c.v + o.ty * c.vl; c.vy = o.ty * c.v - o.tx * c.vl; c.h = Math.atan2(o.ty, o.tx) + (c.contra ? Math.PI : 0) + c.gir; }

  // corren: el jugador y sus rivales, para que nadie les frene encima
  paso(dt, corren, alFrenar, alCaer) {
    if (!this.activo) return; if (this.hora) this.mirar(corren[0].prog); const yo = corren[0], punta = Math.max(...corren.map(a => a.prog)), cola = Math.min(yo.prog, ...corren.slice(1).filter(a => yo.prog - a.prog < 160).map(a => a.prog));
    for (const c of this.l) {
      if (this.hora) c.vq = c.v0 + lim((this.base(c, c.prog) - c.prog) * .5, -4, 5); else if (c.prog < cola - ATRAS) { const p = Math.max(yo.prog + ADELANTE - 60, Math.min(punta + 60, yo.prog + ADELANTE)); this.pintar(c); this.acomodarEn(c, p + this.azar() * 90); continue; }
      const cae = pasoVuelo(c, dt), aire = c.vu?.y > .3; if (cae) alCaer?.(c, cae); if (c.vu) c.golpe = Math.max(c.golpe, 1); c.lanzado = Math.max(0, c.lanzado - dt);
      c.golpe = Math.max(0, c.golpe - dt); let vq = c.golpe ? 0 : c.vq, juntos = 0; const sg = c.contra ? -1 : 1;
      for (const o of this.l) {
        if (o === c) continue; const a = (o.prog - c.prog) * sg, hueco = a - (o.t.largo + c.t.largo) / 2; if (a <= 0 || hueco > 26) continue;
        if (Math.abs(o.d - c.d) < (o.t.W + c.t.W) / 2 + .3) vq = sg * Math.min(Math.abs(vq), Math.max(0, o.v * sg + (hueco - 5) * .7)); else if (!c.contra && !o.contra && hueco < 9 && ++juntos > 1) vq = Math.min(vq, Math.max(4, o.v - 2)); // dos adelante: este espera, asi queda por donde pasar
      }
      if (!c.golpe) for (const a of corren) { const q = (a.prog - c.prog) * sg, hueco = q - c.t.largo / 2 - 2.3; if (q > 0 && hueco < 24 && Math.abs(a.d - c.d) < c.t.W / 2 + 1.2) { const va = (a.v ?? a.f ?? 0) * sg, w = Math.max(0, va + (hueco - 4) * .8); if (w < Math.abs(vq)) { vq = sg * w; if (a === yo && w < 6 && !c.boci) { c.boci = 1; alFrenar?.(c); } } } }
      const fr = (aire ? 1 : c.vu ? 13 : 9) * dt; c.v += lim(vq - c.v, -fr, fr); c.vl *= Math.exp(-dt * (aire ? .4 : 2.2)); c.corr = lim(c.corr + c.vl * dt, -16, 16);
      if (!c.golpe && Math.abs(c.corr) > .02) c.corr -= lim(c.corr, -1.4, 1.4) * Math.min(1, Math.abs(c.v) / 6) * dt; // vuelve a su carril
      c.vg *= Math.exp(-dt * 1.6); c.gir += c.vg * dt; if (Math.abs(c.vg) < 1.2 && !c.golpe) { const t = Math.round(c.gir / (2 * Math.PI)) * 2 * Math.PI; c.gir = t + (c.gir - t) * Math.exp(-dt * 2.2); }
      c.prog += c.v * dt; c.s = this.largada + c.prog; const w = this.P.en(c.s, 0, this.q ||= {}).w, tope = w + .4 - c.t.W / 2; c.d = c.u * (w - 1.75) + c.corr; if (Math.abs(c.d) > tope) { const e = Math.sign(c.d); c.d = e * tope; c.corr = c.d - c.u * (w - 1.75); if (c.vl * e > 0) c.vl *= -.3; }
      this.poner(c);
    }
  }
  // despues de un choque la posicion ya cambio: se guarda como corrimiento del carril
  corrido(c) { const w = this.P.en(c.s, 0, this.q ||= {}).w; c.corr = c.d - c.u * (w - 1.75); }

  dibujar(x, y, cx = 0, cy = 0) { // (x, y): la camara; (cx, cy): hacia donde mira
    if (!this.o?.visible) return; const M = this.M ||= new T.Matrix4(), N = this.N ||= new T.Matrix4(), B = this.B ||= new T.Matrix4(), Q = this.Q ||= new T.Quaternion(), V = this.V ||= new T.Vector3(), U = this.U ||= new T.Vector3(1, 1, 1), up = this.up ||= new T.Vector3(0, 1, 0), S = this.S ||= new T.Vector3(); let ns = 0, nt = 0, nn = 0; for (const t of Object.values(this.tipos)) t.n = 0;
    for (const c of this.l) {
      const dx = c.x - x, dy = c.y - y, l2 = dx * dx + dy * dy; if (l2 > 2.2e5 || (l2 > 200 && dx * cx + dy * cy < 0)) continue; const t = c.t, i = t.n; if (i >= TOPE) continue; t.n++;
      Q.setFromAxisAngle(up, c.h + Math.PI / 2); M.compose(V.set(c.x, .05, -c.y), Q, U); const u = c.vu; if (u) { M.compose(V.set(c.x, .05 + u.y + t.alto / 2, -c.y), Q, U).multiply(u.eje === 'x' ? N.makeRotationX(u.r) : N.makeRotationZ(u.r)).multiply(N.makeTranslation(0, -t.alto / 2, 0)); B.copy(M); } for (const m of t.m) m.setMatrixAt(i, M); t.m[0].setColorAt(i, c.c1); t.m[1].setColorAt(i, c.c2);
      const f = Math.cos(c.h), g = Math.sin(c.h);
      if (c.taxi && nt < TOPE) this.taxi.setMatrixAt(nt++, u ? B.multiply(N.makeTranslation(0, t.alto + .08, -.2)) : M.compose(V.set(c.x - f * .2, t.alto + .13, -(c.y - g * .2)), Q, U));
      if (c.linea >= 0 && nn < TOPE * 2 - 1) for (const q of [1, -1]) { const e = t.largo / 2 * .985 + (q > 0 ? -.16 : .03); this.fila.setX(nn, c.linea); this.num.setMatrixAt(nn++, M.compose(V.set(c.x + f * e * q, q > 0 ? 2.62 : 2.42, -(c.y + g * e * q)), Q.setFromAxisAngle(up, c.h + (q > 0 ? Math.PI / 2 : -Math.PI / 2)), U)); }
      if (ns < this.som.instanceMatrix.count && l2 < 4e4) { Q.setFromAxisAngle(up, c.h + Math.PI / 2); this.som.setMatrixAt(ns++, M.compose(V.set(c.x, .1, -c.y), Q, S.set(t.W * 1.62, 1, t.largo * 1.28))); }
    }
    for (const t of Object.values(this.tipos)) for (const m of t.m) { m.count = t.n; m.visible = t.n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    for (const [o, n] of [[this.som, ns], [this.taxi, nt], [this.num, nn]]) { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; } this.fila.needsUpdate = true;
  }

  // Para los rivales: por donde conviene ir y a que velocidad. al: hasta donde se puede abrir.
  hueco(r, ideal, al, vq) {
    let mejor = r.d, nota = Infinity, sale = vq; const v = r.v;
    for (let k = 0; k <= 10; k++) {
      const d = -al + 2 * al * k / 10; let n = Math.abs(d - r.d) * .5 + Math.abs(d - ideal) * .22, tope = vq;
      for (const c of this.l) { const a = c.prog - r.prog, cierra = Math.max(0, v - c.v), ve = 14 + cierra * 1.9; if (a < -5 || a > ve || Math.abs(c.d - d) > c.t.W / 2 + 1.55) continue; const cerca = 1 - Math.max(0, a) / ve; n += 9 + cerca * 26; if (Math.abs(c.d - r.d) < c.t.W / 2 + 1.1 && a > 0) tope = Math.min(tope, Math.max(3, c.v + (a - c.t.largo / 2 - 4) * 1.35)); }
      if (n < nota) { nota = n; mejor = d; sale = tope; }
    }
    return [mejor, sale];
  }
}
