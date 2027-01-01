// What you see: a clay court in Buenos Aires at sunset, the rival, yourself from behind and the ball.
// The club around is one wide photograph made in Blender (apps/web/scripts/graficos/barrio.py) over
// plain walls; the clay is real, because the shadows fall on it.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { PERSONAS } from '../ping-pong/persona.js';
import { carteles } from '../comun/carteles.js';
import { entrar } from '../comun/gente.js';
import { Publico, fotografia, pintada, revelar, suelo, telon } from '../comun/lugar.js';
import { Ritmo } from '../comun/ritmo.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { CANCHA, FONDO, RADIO } from './fisica.js';
import { Tenista } from './jugador.js';

const LEJOS = 0.7; // how far behind the ball people stand
/** The two friends: numbers in PERSONAS. */
export const ROJO = 4;
export const AMARILLO = 3;
const RAQUETAS = ['#1d6fb8', '#8f3a91', '#1f5a46', '#24324f', '#f2c14b'];
const piso = (geo) => geo.rotateX(-Math.PI / 2);
const CARPETA = '/assets/tenis/modelos';
// Where the canvas around the court is: behind the rival and at each side.
const [ATRAS, COSTADO] = [-18.25, 10.95];
const FOTO = { ojo: [0, 4.9, 22.5], lon: [-44, 44], lat: [-15, 24] };

export class Escena {
  /** `vos`: which of PERSONAS is seen from behind. */
  constructor(canvas, vos = ROJO) {
    const r = (this.r = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    this.s = new T.Scene();
    this.c = new T.PerspectiveCamera(28, 1, 0.1, 160);
    this.luces();
    this.barrio();
    this.cancha();
    this.yo = new T.Group();
    this.yo.rotation.y = Math.PI;
    this.rival = new T.Group();
    this.s.add(this.yo, this.rival);
    this.vos = new Tenista(PERSONAS[vos], RAQUETAS[vos]);
    void entrar(this.vos.vestirse(), () => this.yo.add(this.vos.g));
    this.vestir(0);

    this.bola = malla(
      new T.SphereGeometry(RADIO * 1.9, 20, 14),
      mate('#e4f04a', { emissive: '#c9dc1e', emissiveIntensity: 0.55 }),
    );
    this.bola.castShadow = false; // it has its own, which is easier to follow
    const plano = (geo, color, opacity) => {
      const m = new T.Mesh(
        geo,
        new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }),
      );
      this.s.add(m);
      return m;
    };
    this.sombra = plano(piso(new T.CircleGeometry(0.13, 24)), '#000', 0.5);
    this.lugar = plano(piso(new T.RingGeometry(0.5, 0.62, 48)), '#fff', 0.9);
    this.marca = plano(piso(new T.CircleGeometry(0.12, 20)), '#fff4d8', 0);
    this.aro = plano(new T.RingGeometry(0.93, 1, 48), '#fff', 1);
    this.aro.material.depthTest = false;
    this.s.add(this.bola);
    this.estela = Array.from({ length: 14 }, (_, i) =>
      plano(new T.SphereGeometry(RADIO * (1.7 - i * 0.09), 10, 8), '#fff', 0.35 * (1 - i / 14)),
    );
    this.pasos = [];
    this.golpes = { yo: -9, rival: -9 };
    this.t = 0;
    this.mira = 0;
    this.ritmo = new Ritmo(() => this.medir());
    this.medir();
    addEventListener('resize', () => this.medir());
  }

  medir() {
    this.r.setPixelRatio(this.ritmo.px);
    const { clientWidth: w, clientHeight: h } = this.r.domElement;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    const a = w / h;
    this.c.aspect = a;
    this.poner.acomodar(a);
    this.c.fov = 28 + Math.max(0, 1.5 - a) * 17;
    this.c.updateProjectionMatrix();
  }
  vestir(i) {
    this.rival.clear();
    const suyo = (this.suyo = new Tenista(PERSONAS[i], RAQUETAS[i]));
    void entrar(suyo.vestirse(), () => this.suyo === suyo && this.rival.add(suyo.g));
  }
  golpeo(quien) {
    this.animo = Math.min(0.3, (this.animo ?? 0) + 0.08);
    this.golpes[quien] = this.t;
  }
  pico(p) {
    this.marca.position.set(p.x, 0.013, p.z);
    this.marca.material.opacity = 0.75;
  }

  /**
   * `p`: the match, or null in the menu. `yo`: { manos, mano } from the camera, or null without it;
   * `el`, the same for a friend. `ayuda`: whether to show where to stand and when to swing.
   */
  dibujar(dt, p, yo, ayuda, el = null) {
    this.t += dt;
    const jugando = !!p && p.fase !== 'fin';
    const bola = jugando ? p.pelota : null;
    const x = p?.x.yo ?? 0;
    this.gente(dt, p, bola, yo, el);
    this.bola.visible = this.sombra.visible = jugando;
    if (jugando) this.pelota(p, bola);
    this.estela.forEach((e, i) => {
      const q = jugando && p.tray && this.pasos[i + 1];
      e.visible = !!q;
      if (q) e.position.copy(q);
    });
    if (!jugando || !p.tray) this.pasos.length = 0;
    this.marca.material.opacity *= 1 - Math.min(1, dt * 1.2);

    const falta = jugando && p.toca === 'yo' && !p.pega ? p.ideal - p.t : -9;
    this.lugar.visible = ayuda && falta > -0.1;
    if (this.lugar.visible) {
      const zurdo = yo?.mano === 'izq' ? -1 : 1;
      this.lugar.position.set(p.lugar.x - 0.5 * zurdo, 0.016, p.lugar.z + LEJOS);
      this.lugar.material.color.set(p.alAlcance ? '#8dff9d' : '#fff');
      this.lugar.scale.setScalar(1 + Math.sin(this.t * 9) * 0.05);
    }
    this.aro.visible = ayuda && falta < 0.8 && falta > -0.12;
    if (this.aro.visible) {
      this.aro.position.copy(p.lugar);
      this.aro.quaternion.copy(this.c.quaternion);
      this.aro.scale.setScalar(0.14 + Math.max(0, falta) * 1.1);
      this.aro.material.opacity = Math.min(1, (0.8 - falta) * 3);
      this.aro.material.color.set(Math.abs(falta) < 0.1 ? '#8dff9d' : '#fff');
    }

    this.mira += (x - this.mira) * Math.min(1, dt * 4);
    this.c.position.set(this.mira * 0.75, 4.9, FONDO + 10.2);
    this.c.lookAt(this.mira * 0.45, -0.1, 3.2);
    this.animo = Math.max(this.animo ?? 0, p?.fase === 'fin' ? 0.9 : 0) * Math.exp(-dt * 0.5);
    this.publico.mover(this.t, this.animo);
    this.ritmo.cuadro(() => this.r.render(this.s, this.c));
  }

  gente(dt, p, bola, yo, el) {
    const { t } = this;
    const zYo = (p?.z.yo ?? FONDO) + LEJOS;
    const zRival = (p?.z.rival ?? -FONDO) - LEJOS;
    this.yo.position.z = zYo;
    this.rival.position.z = zRival;
    const reves = el?.mano === 'izq' ? -1 : 1;
    this.rival.scale.x = reves;
    let falta = p?.plan?.llega ? p.plan.t - p.t : Infinity;
    if (p?.toca === 'rival') falta = p.ideal - p.t;
    const s = {
      x: reves * (p?.x.rival ?? 0),
      bola: bola && { x: reves * bola.x, y: bola.y, z: bola.z - zRival },
      falta,
      saca: !!p && p.fase === 'saque' && p.saca === 'rival',
      golpe: t - this.golpes.rival,
    };
    if (el) this.suyo.copiar(dt, t, { ...s, ...el });
    else this.suyo.jugar(dt, t, s);

    // Left-handed people are the same figure seen in a mirror.
    const zurdo = yo?.mano === 'izq' ? -1 : 1;
    this.yo.scale.x = zurdo;
    const v = {
      x: -zurdo * (p?.x.yo ?? 0),
      bola: bola && { x: -zurdo * bola.x, y: bola.y, z: zYo - bola.z },
      golpe: t - this.golpes.yo,
      falta: p?.toca === 'yo' && p.alAlcance ? p.ideal - p.t : Infinity,
      saca: !!p && p.fase === 'saque' && p.saca === 'yo',
    };
    if (yo) this.vos.copiar(dt, t, { ...v, ...yo });
    else this.vos.jugar(dt, t, v);
  }

  pelota(p, b) {
    this.bola.position.copy(b);
    this.sombra.position.set(b.x, 0.014, b.z);
    this.sombra.scale.setScalar(1 + b.y * 0.25);
    this.sombra.material.opacity = Math.max(0.2, 0.55 - b.y * 0.1);
    this.pasos.unshift(new T.Vector3(b.x, b.y, b.z));
    this.pasos.length = Math.min(this.pasos.length, 15);
  }

  luces() {
    this.s.add(new T.HemisphereLight('#e9e2ee', '#9a5a3c', 1.55));
    const sol = new T.DirectionalLight('#ffd7a0', 3.1);
    sol.position.set(-17, 13, 15);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.bias = -0.0006;
    Object.assign(sol.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, far: 60 });
    this.s.add(sol);
  }

  cancha() {
    const suelto = suelo(COSTADO * 2, 36.5, 1.5, { color: '#b9572f', tinte: '#e2dcd8' });
    this.s.add(suelto);
    suelto.pintar(`${CARPETA}/piso-1.webp`, `${CARPETA}/polvo-1.webp`).catch(() => null);

    const hilos = lienzo(1024, 90, (x, w, h) => {
      x.fillStyle = '#10181555';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#0d1512';
      x.lineWidth = 1.5;
      for (let i = 0; i <= w; i += 7) x.strokeRect(i, 0, 0.1, h);
      for (let j = 0; j <= h; j += 7) x.strokeRect(0, j, w, 0.1);
      x.fillStyle = '#fff';
      x.fillRect(0, 0, w, 9);
      x.fillRect(w / 2 - 3, 0, 6, h);
    });
    const red = malla(
      new T.PlaneGeometry(11.9, CANCHA.red),
      new T.MeshStandardMaterial({ map: hilos, transparent: true, side: T.DoubleSide }),
      0,
      CANCHA.red / 2,
      0,
    );
    this.s.add(red);
    const metal = mate('#20352c');
    for (const x of [-5.95, 5.95]) {
      this.s.add(malla(new T.CylinderGeometry(0.05, 0.05, 1.05), metal, x, 0.52, 0));
    }
    // The umpire's chair and a bench.
    const blanco = mate('#f4efe0');
    for (const [dx, dz] of [
      [-0.35, -0.35],
      [0.35, -0.35],
      [-0.35, 0.35],
      [0.35, 0.35],
    ]) {
      this.s.add(malla(new T.CylinderGeometry(0.03, 0.03, 1.8), blanco, -7.1 + dx, 0.9, dz));
    }
    this.s.add(
      malla(new T.BoxGeometry(0.8, 0.06, 0.8), blanco, -7.1, 1.8, 0),
      malla(new T.BoxGeometry(0.06, 0.7, 0.8), blanco, -7.47, 2.15, 0),
      malla(new T.BoxGeometry(0.5, 0.07, 1.7), blanco, -7.1, 0.45, -3.2),
      malla(new T.BoxGeometry(0.5, 0.07, 1.7), blanco, 7.1, 0.45, -3.2),
    );
  }

  barrio() {
    const { s } = this;
    s.background = new T.Color('#9fb8cf');
    const foto = fotografia(FOTO);
    const fondo = [
      [0, 0],
      [0, 2.5],
      [0.6, 2.5],
      [3.9, 4],
      [9, 4.4],
      [9, 60],
    ];
    const lado = [
      [0, 0],
      [0, 1.3],
      [1, 0],
      [5, 0],
      [5, 60],
    ];
    for (const t of [
      telon(fondo, 90, 0, 0, ATRAS),
      telon(lado, 90, Math.PI / 2, -COSTADO, 0),
      telon(lado, 90, -Math.PI / 2, COSTADO, 0),
    ]) {
      const m = new T.Mesh(pintada(t, '#4c7a5c'), foto);
      m.renderOrder = 9; // only the dots that nothing covers get drawn
      m.frustumCulled = false;
      s.add(m);
    }
    revelar(foto, `${CARPETA}/club-1.webp`).catch(() => null);
    this.publico = new Publico({
      filas: [0, 1, 2, 3].map((f) => [-19.3 - f * 0.85, 2.3 + f * 0.5, 1]),
      n: 21,
      paso: 0.68,
      tinte: [1.08, 0.94, 0.8],
    });
    this.publico.traer().catch(() => null);
    s.add(this.publico.m);
    // The advertisers, on the canvas behind the rival.
    const poner = (this.poner = carteles('tenis'));
    s.add(
      poner(0, 6, -7, 1.25, -18.1, 0, [6, -4.9, 1.25]),
      poner(1, 6, 7, 1.25, -18.1, 0, [6, 4.9, 1.25]),
    );
  }
}
