// What you see: a clay court in Buenos Aires at sunset, the rival, yourself from behind and the
// ball. Simple shapes and painted canvases, so there is nothing to download but three.js.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { PERSONAS } from '../ping-pong/persona.js';
import { carteles } from '../comun/carteles.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { CANCHA, FONDO, RADIO } from './fisica.js';
import { Tenista } from './jugador.js';

const LEJOS = 0.7; // how far behind the ball people stand
/** The two friends: numbers in PERSONAS. */
export const ROJO = 4;
export const AMARILLO = 3;
const RAQUETAS = ['#1d6fb8', '#8f3a91', '#1f5a46', '#24324f', '#f2c14b'];
/** A generator that always paints the same city. */
const dados = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const piso = (geo) => geo.rotateX(-Math.PI / 2);
/** The green canvas around the court, with something written on it. */
const lona = (largo, pintar) =>
  mate('#fff', {
    map: lienzo(largo * 64, 160, (x, w, h) => {
      x.fillStyle = '#174a39';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#ffffff12';
      for (let i = 0; i < w; i += 128) x.fillRect(i, 0, 3, h);
      x.fillStyle = '#f6ecd2';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '74px "Alfa Slab One", Georgia, serif';
      pintar(x, w, h);
    }),
  });

export class Escena {
  /** `vos`: which of PERSONAS is seen from behind. */
  constructor(canvas, vos = ROJO) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true }));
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
    this.yo.add(this.vos.g);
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
    this.medir();
    addEventListener('resize', () => this.medir());
  }

  medir() {
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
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
    this.suyo = new Tenista(PERSONAS[i], RAQUETAS[i]);
    this.rival.add(this.suyo.g);
  }
  golpeo(quien) {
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
    this.r.render(this.s, this.c);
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
    this.s.add(new T.HemisphereLight('#ffe9cf', '#8a4a2c', 1.9));
    const sol = new T.DirectionalLight('#ffd9a0', 3);
    sol.position.set(-14, 17, 12);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.bias = -0.0006;
    Object.assign(sol.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, far: 60 });
    this.s.add(sol);
  }

  cancha() {
    const W = 18;
    const L = 36;
    const E = 56; // pixels per metre
    const azar = dados(11);
    const tierra = lienzo(W * E, L * E, (x, w, h) => {
      x.fillStyle = '#b9572f';
      x.fillRect(0, 0, w, h);
      // The marks of the drag net, and of a whole afternoon of matches.
      for (let i = 0; i < 260; i++) {
        x.fillStyle = i % 2 ? '#a94c280f' : '#d0714412';
        x.fillRect(azar() * w, 0, 3 + azar() * 22, h);
      }
      for (let i = 0; i < 700; i++) {
        const cerca = azar() < 0.8;
        const y = cerca ? (azar() < 0.5 ? 0.13 : 0.87) * h + (azar() - 0.5) * 260 : azar() * h;
        x.fillStyle = i % 2 ? '#9a42221c' : '#dc865a1f';
        x.beginPath();
        x.ellipse(w / 2 + (azar() - 0.5) * w * 0.7, y, 6 + azar() * 24, 4, azar() * 3, 0, 7);
        x.fill();
      }
      x.fillStyle = '#fbf3e2';
      const raya = (x0, z0, x1, z1) => {
        const g = 0.065;
        x.fillRect(
          (x0 + W / 2 - g / 2) * E,
          (z0 + L / 2 - g / 2) * E,
          (x1 - x0 + g) * E,
          (z1 - z0 + g) * E,
        );
      };
      const a = CANCHA.ancho / 2;
      const l = CANCHA.largo / 2;
      const s = CANCHA.saque;
      for (const lado of [-1, 1]) {
        raya(lado * a, -l, lado * a, l);
        raya(lado * 5.485, -l, lado * 5.485, l);
        raya(-5.485, lado * l, 5.485, lado * l);
        raya(-a, lado * s, a, lado * s);
        raya(0, lado * l - 0.12, 0, lado * l + 0.12);
      }
      raya(0, -s, 0, s);
    });
    const suelo = malla(
      new T.PlaneGeometry(W, L).rotateX(-Math.PI / 2),
      mate('#fff', { map: tierra, roughness: 1 }),
    );
    suelo.castShadow = false;
    this.s.add(suelo);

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
    s.add(malla(new T.CircleGeometry(90, 40).rotateX(-Math.PI / 2), mate('#5f7a3a'), 0, -0.03, 0));
    // The sky and the towers of the neighbourhood, painted on a big curved wall.
    const azar = dados(5);
    const cielo = lienzo(2048, 1024, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#4f8fc4');
      g.addColorStop(0.55, '#f0c995');
      g.addColorStop(0.8, '#f7a869');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      for (let capa = 0; capa < 2; capa++) {
        for (let i = -20; i < w;) {
          const a = 34 + azar() * 62;
          const alto = (capa ? 60 : 110) + azar() * (capa ? 110 : 190);
          x.fillStyle = capa ? '#a5745f' : '#cf967a';
          x.fillRect(i, h - 110 - alto, a, alto + 110);
          x.fillStyle = capa ? '#ffd98a' : '#e8b592';
          for (let vy = h - 100 - alto; vy < h - 130; vy += 13) {
            for (let vx = i + 6; vx < i + a - 8; vx += 11) {
              if (azar() < 0.4) x.fillRect(vx, vy, 5, 6);
            }
          }
          i += a + azar() * (capa ? 70 : 20);
        }
      }
    });
    const pared = new T.Mesh(
      new T.CylinderGeometry(75, 75, 60, 40, 1, true, Math.PI * 0.6, Math.PI * 0.8),
      new T.MeshBasicMaterial({ map: cielo, side: T.BackSide, toneMapped: false }),
    );
    pared.position.y = 24;
    s.add(pared);
    s.background = new T.Color('#4f8fc4');

    const fondo = malla(
      new T.PlaneGeometry(22, 2.5),
      lona(22, () => undefined),
      0,
      1.25,
      -18.2,
    );
    s.add(fondo);
    // The advertisers, on the canvas behind the rival.
    const poner = (this.poner = carteles('tenis'));
    s.add(
      poner(0, 6, -7, 1.25, -18.1, 0, [6, -4.9, 1.25]),
      poner(1, 6, 7, 1.25, -18.1, 0, [6, 4.9, 1.25]),
    );
    for (const lado of [-1, 1]) {
      const l = malla(
        new T.PlaneGeometry(32, 1.3),
        lona(32, (x, w, h) => {
          for (const u of [0.15, 0.5, 0.85]) x.fillText('MENDUCH', w * u, h * 0.52);
        }),
        lado * 10.9,
        0.65,
        -2.2,
      );
      l.rotation.y = -lado * (Math.PI / 2);
      s.add(l);
    }
    const palo = mate('#2c3b34');
    for (let i = 0; i <= 11; i++) {
      s.add(malla(new T.CylinderGeometry(0.035, 0.035, 3.9), palo, -11 + i * 2, 1.95, -18.3));
    }
    // Plane trees and tipas behind the fence, all in two draws.
    const n = 26;
    const copas = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), mate('#fff'), n * 4);
    const troncos = new T.InstancedMesh(new T.CylinderGeometry(0.13, 0.2, 4), mate('#6b4c36'), n);
    const m = new T.Matrix4();
    const tono = new T.Color();
    for (let i = 0; i < n; i++) {
      const atras = i < 12;
      const lado = i % 2 ? 1 : -1;
      const x = atras ? -20 + i * 3.6 + azar() : lado * (14 + azar() * 4);
      const z = atras ? -22 - azar() * 4 : -20 + (i - 12) * 2.1;
      troncos.setMatrixAt(i, m.makeTranslation(x, 2, z));
      for (let j = 0; j < 4; j++) {
        const r = 1.1 + azar() * 0.9;
        m.makeScale(r * 1.15, r * 0.85, r);
        m.setPosition(x + (azar() - 0.5) * 2, 4 + azar() * 1.5, z + (azar() - 0.5) * 1.6);
        copas.setMatrixAt(i * 4 + j, m);
        copas.setColorAt(i * 4 + j, tono.setHSL(0.2 + azar() * 0.07, 0.42, 0.24 + azar() * 0.13));
      }
    }
    s.add(copas, troncos);
  }
}
