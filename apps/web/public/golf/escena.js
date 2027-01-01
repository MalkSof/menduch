// What you see: the hole, the player, the ball and the camera that goes after it.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { Ritmo } from '../comun/ritmo.js';
import { malla, mate } from '../ping-pong/piezas.js';
import { alto } from './hoyos.js';
import { Golfista } from './golfista.js';
import { armar, cielo, desarmar } from './terreno.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const RADIO = 0.024;
const ESTELA = 90;

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    const s = (this.s = new T.Scene());
    s.background = new T.Color('#2f7fc4');
    s.fog = new T.Fog('#b4cfdf', 140, 900);
    this.c = new T.PerspectiveCamera(46, 1, 0.1, 1400);
    this.reloj = { value: 0 };
    this.cielo = cielo();
    s.add(this.cielo, new T.HemisphereLight('#dcefff', '#7f8a58', 1.9));
    this.sol = new T.DirectionalLight('#fff0d2', 3);
    this.sol.castShadow = true;
    this.sol.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 160 });
    this.sol.shadow.bias = -0.0006;
    this.sol.shadow.normalBias = 0.04;
    s.add(this.sol, this.sol.target);

    this.bola = malla(
      new T.SphereGeometry(RADIO, 24, 16),
      mate('#fff', { roughness: 0.35, emissive: '#fff', emissiveIntensity: 0.35 }),
    );
    this.sombra = new T.Mesh(
      new T.CircleGeometry(RADIO * 1.5, 20).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#000',
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
      }),
    );
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(ESTELA * 6), 3));
    const idx = [];
    for (let i = 0; i < ESTELA - 1; i++) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    g.setIndex(idx);
    this.estela = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: '#fff6c9',
        transparent: true,
        opacity: 0.6,
        side: T.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    this.estela.frustumCulled = false;
    this.pasos = [];
    // The aim: dots along the line and a ring where it should end up.
    this.puntos = new T.InstancedMesh(
      new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#fff',
        transparent: true,
        opacity: 0.85,
        depthTest: false,
        fog: false,
      }),
      26,
    );
    this.puntos.frustumCulled = false;
    this.aro = new T.Mesh(
      new T.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#ffd34d',
        transparent: true,
        depthTest: false,
        fog: false,
      }),
    );
    this.puntos.renderOrder = this.aro.renderOrder = 2;
    this.otra = this.bola.clone();
    this.otra.material = this.bola.material.clone();
    s.add(this.otra, this.bola, this.sombra, this.estela, this.puntos, this.aro);
    this.ojo = V(0, 3, 6);
    this.mira = V(0, 1, -20);
    this.t = 0;
    this.gente = [];
    this.vestir(0);
    this.ritmo = new Ritmo(() => this.medir());
    this.medir();
    addEventListener('resize', () => this.medir());
  }
  medir() {
    this.r.setPixelRatio(this.ritmo.px);
    this.r.setSize(innerWidth, innerHeight, false);
    this.c.aspect = innerWidth / innerHeight;
    this.c.fov = this.c.aspect < 1 ? 62 : 46;
    this.c.updateProjectionMatrix();
  }
  vestir(i) {
    if (this.quien === i) return;
    this.quien = i;
    // They take turns, so each one is made once and kept.
    if (this.golfista) this.golfista.lugar.visible = false;
    this.golfista = this.gente[i];
    if (!this.golfista) {
      this.golfista = this.gente[i] = new Golfista(i);
      this.s.add(this.golfista.lugar);
    }
    this.golfista.lugar.visible = true;
  }
  poner(h) {
    if (this.h === h) return;
    if (this.campo) {
      this.s.remove(this.campo);
      desarmar(this.campo);
    }
    this.h = h;
    this.campo = armar(h, this.reloj);
    this.s.add(this.campo);
  }
  /** The next picture jumps to its place instead of travelling. */
  cortar() {
    this.salta = true;
  }

  /** `p`: the round, or null in the menu. `atras`: how far back the phone is, in radians. */
  dibujar(dt, p, atras) {
    this.t += dt;
    this.reloj.value = this.t;
    if (p) this.poner(p.hoyo);
    const b = p?.pelota ?? { x: 0, y: 0, z: 0 };
    const rumbo = p?.rumbo ?? 0;
    const piso = alto(this.h, b.x, b.z);
    const bola = V(b.x, piso + b.y + RADIO, b.z);
    const fase = p?.fase ?? 'menu';
    const enMano = fase === 'menu' || fase === 'pega' || fase === 'pase' || fase === 'vista';

    // While the ball travels the player stays where they hit it.
    if (enMano) {
      this.golfista.lugar.position.set(b.x, piso, b.z);
      this.golfista.lugar.rotation.y = -rumbo;
      this.golfista.lugar.updateMatrixWorld();
    }
    this.golfista.mover(dt, this.t, { atras, mira: fase === 'vuela' ? bola : null });

    this.camara(dt, fase, b, bola, rumbo, p);
    const lejos = this.c.position.distanceTo(bola);
    this.bola.position.copy(bola);
    this.bola.visible = !(fase === 'hoyado' && !p.levanta);
    this.bola.scale.setScalar(Math.max(1, lejos * 0.13));
    this.pintarBolas(p);
    this.sombra.visible = this.bola.visible;
    this.sombra.position.set(b.x, piso + 0.02, b.z);
    this.sombra.scale.setScalar(Math.max(1, lejos * 0.11));
    this.rastro(fase === 'vuela' && !p.palo.corto, bola);
    this.guia(fase === 'pega' && atras < 0.3, p, bola);
    const { tela, palo } = this.campo.userData;
    // On the green the flag is out of the way.
    palo.visible = tela.visible = !(p?.palo.corto && p.alHoyo < 5) || fase === 'vista';
    const o = tela.geometry.attributes.position;
    for (let i = 0; i < o.count; i++) {
      const x = o.getX(i);
      o.setZ(i, Math.sin(x * 7 - this.t * 7) * 0.09 * x);
    }
    o.needsUpdate = true;

    // Shadows only around what is being looked at.
    const foco = enMano || fase === 'vuela' ? bola : this.mira;
    this.sol.target.position.set(Math.round(foco.x), 0, Math.round(foco.z));
    this.sol.position.copy(this.sol.target.position).add(V(-38, 62, 34));
    this.cielo.position.copy(this.c.position);
    this.ritmo.cuadro(() => this.r.render(this.s, this.c));
  }

  /** Taking turns stroke by stroke, the ball of the other player waits where it stopped. */
  pintarBolas(p) {
    const colores = ['#ffffff', '#ff9a2e'];
    const j = p?.alterna ? p.turno : 0;
    const suya = p?.alterna ? p.bolas[1 - j] : null;
    this.otra.visible = !!suya && !suya.hecho && suya.golpes > 0;
    for (const [m, c] of [
      [this.bola, colores[j]],
      [this.otra, colores[1 - j]],
    ]) {
      m.material.color.set(c);
      m.material.emissive.set(c);
    }
    if (!this.otra.visible) return;
    const { x, z } = suya.pelota;
    this.otra.position.set(x, alto(this.h, x, z) + RADIO, z);
    this.otra.scale.setScalar(Math.max(1, this.c.position.distanceTo(this.otra.position) * 0.13));
  }

  camara(dt, fase, b, bola, rumbo, p) {
    const d = V(Math.sin(rumbo), 0, -Math.cos(rumbo));
    const der = V(Math.cos(rumbo), 0, Math.sin(rumbo));
    const ojo = V();
    const mira = V();
    let k = 3.2;
    if (fase === 'vista') {
      // Along the hole, from over the green back to the tee.
      const u = Math.min(1, p.t / 3.2);
      const s = u * u * (3 - 2 * u);
      const [hx, hz] = p.hoyo.hoyo;
      const de = this.enCamino(p.hoyo, 1 - s);
      ojo.set(de.x, 15 - s * 12.9, de.z + 34 * (1 - s) + 4.6 * s);
      mira.set(hx, 0.8, hz).lerp(V(bola.x + d.x * 26, 0.8, bola.z + d.z * 26), s);
      k = p.t < 0.1 ? 1e3 : 9;
    } else if (fase === 'vuela') {
      const corto = p.palo.corto;
      const atras = corto ? 3 : 9 + b.y * 0.25;
      ojo.copy(bola).addScaledVector(d, -atras);
      ojo.y = alto(this.h, ojo.x, ojo.z) + b.y * 0.8 + (corto ? 1.6 : 3.2);
      mira.copy(bola).addScaledVector(d, corto ? 1 : 5);
      // Lets it go before running after it.
      k = p.t < 0.35 ? 0 : Math.min(4.5, (p.t - 0.35) * 5);
    } else if (fase === 'hoyado' || fase === 'fin') {
      const [hx, hz] = p.hoyo.hoyo;
      const g = this.t * 0.25;
      ojo.set(hx + Math.sin(g) * 5, 2, hz + Math.cos(g) * 5);
      mira.set(hx, 0.7, hz);
      k = 1.8;
    } else {
      const corto = p?.palo.corto;
      // On an upright screen the player only fits from a bit further away.
      const alta = this.c.aspect < 1;
      const atras = (corto ? 3.3 : 4.6) * (alta ? 1.15 : 1);
      ojo
        .copy(bola)
        .addScaledVector(d, -atras)
        .addScaledVector(der, alta ? -0.35 : 0.75);
      ojo.y += corto ? 1.75 : 1.95;
      const adelante = corto ? Math.max(1.4, Math.min(6, p.alHoyo * 0.6)) : 26;
      mira
        .copy(bola)
        .addScaledVector(d, adelante)
        .addScaledVector(der, alta ? -0.3 : corto ? 0.1 : 0.4);
      // Looking down a bit leaves room under the ball for the meter.
      mira.y = bola.y - (corto ? 0.6 : 4);
      if (fase === 'menu') {
        const g = Math.sin(this.t * 0.12) * 0.5;
        ojo.set(bola.x + 2.4 + g, 1.7, bola.z + 3.6);
        mira.set(-1.4, 0.9, -6);
      }
    }
    ojo.y = Math.max(ojo.y, alto(this.h, ojo.x, ojo.z) + 0.7);
    const f = this.salta ? 1 : 1 - Math.exp(-k * dt);
    this.salta = false;
    this.ojo.lerp(ojo, f);
    this.mira.lerp(mira, f);
    // Even before running after it, the eyes follow the ball.
    if (fase === 'vuela' && k < 4.5) this.mira.lerp(bola, 1 - Math.exp(-6 * dt));
    this.c.position.copy(this.ojo);
    this.c.lookAt(this.mira);
  }

  /** A point of the middle of the fairway, from 0 at the tee to 1 at the green. */
  enCamino(h, k) {
    const c = h.camino;
    const largos = c.slice(1).map((q, i) => Math.hypot(q[0] - c[i][0], q[1] - c[i][1]));
    let falta = k * largos.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < largos.length - 1 && falta > largos[i]) falta -= largos[i++];
    const u = falta / largos[i];
    return { x: c[i][0] + (c[i + 1][0] - c[i][0]) * u, z: c[i][1] + (c[i + 1][1] - c[i][1]) * u };
  }

  rastro(vuela, bola) {
    if (vuela) this.pasos.push(bola.clone());
    else if (this.pasos.length) this.pasos.splice(0, 3);
    if (this.pasos.length > ESTELA) this.pasos.shift();
    const n = this.pasos.length;
    this.estela.visible = n > 2;
    if (n < 3) return;
    const p = this.estela.geometry.attributes.position;
    const v = V();
    for (let i = 0; i < ESTELA; i++) {
      const a = this.pasos[Math.min(i, n - 1)];
      const s = this.pasos[Math.min(i + 1, n - 1)];
      v.copy(s).sub(this.pasos[Math.max(0, Math.min(i, n - 1) - 1)]);
      v.cross(a.clone().sub(this.c.position)).normalize();
      const w = a.distanceTo(this.c.position) * 0.0024 * Math.min(1, i / n);
      p.setXYZ(i * 2, a.x + v.x * w, a.y + v.y * w, a.z + v.z * w);
      p.setXYZ(i * 2 + 1, a.x - v.x * w, a.y - v.y * w, a.z - v.z * w);
    }
    p.needsUpdate = true;
  }

  guia(ve, p, bola) {
    this.puntos.visible = this.aro.visible = ve;
    if (!ve) return;
    const n = this.puntos.count;
    const m = new T.Matrix4();
    const en = V();
    for (let i = 0; i < n; i++) {
      // Closer together near the ball, so they look evenly spread from behind it.
      const l = p.lejos * ((i + 1) / n) ** (p.palo.corto ? 1 : 2.4);
      en.set(bola.x + Math.sin(p.rumbo) * l, 0, bola.z - Math.cos(p.rumbo) * l);
      en.y = alto(this.h, en.x, en.z) + 0.03;
      const s = Math.max(0.03, this.c.position.distanceTo(en) * 0.0065);
      m.makeScale(s, 1, s).setPosition(en);
      this.puntos.setMatrixAt(i, m);
    }
    this.puntos.instanceMatrix.needsUpdate = true;
    this.aro.position.copy(en);
    const late = 1 + Math.sin(this.t * 4) * 0.08;
    this.aro.scale.setScalar((p.palo.corto ? 0.28 : Math.max(1.5, p.lejos * 0.03)) * late);
  }

  /** Where the flag is on the screen, in pixels, or null when it is out of sight. */
  banderaEn() {
    const [x, z] = this.h.hoyo;
    const v = V(x, 2.7, z).project(this.c);
    if (v.z > 1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.9) return null;
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }
}
