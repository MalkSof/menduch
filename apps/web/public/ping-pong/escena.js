// What you see: the club, the table, the rival, your paddle and the ball. Everything is drawn here
// with simple shapes and painted canvases, so there is nothing to download but three.js.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { logo } from '../malka.js';
import { FONDO, MESA, RADIO } from './fisica.js';
import { otro } from './partido.js';
import { PERSONAS, Persona } from './persona.js';
import { lienzo, malla, mate, paleta } from './piezas.js';

/** A printed board, lit enough to be read. */
const impresa = (map) =>
  mate('#fff', { map, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.25 });

/** One end of the table: who stands there, their paddle seen from their eyes, and those eyes. */
class Puesto {
  constructor(quien) {
    this.g = new T.Group();
    this.c = new T.PerspectiveCamera(42, 1, 0.05, 40);
    this.mia = paleta('#c8322b');
    this.mia.scale.setScalar(1.25);
    this.quien = new T.Group();
    // People are built facing +z; from here everybody looks at the table.
    this.quien.rotation.y = Math.PI;
    this.quien.position.z = FONDO + LEJOS;
    this.arriba = new T.Vector3(0, 1, 0);
    this.golpe = { t: -9, lado: 1, efecto: 0 };
    this.inclina = 0;
    this.g.add(this.quien, this.mia, this.c);
    this.vestir(quien);
  }

  vestir(quien) {
    this.quien.clear();
    this.persona = new Persona(PERSONAS[quien]);
    this.quien.add(this.persona.g);
  }

  encuadrar(aspecto) {
    this.c.aspect = aspecto;
    // Narrow views step back and open up until the whole table fits across.
    const atras = Math.max(0, 1.25 - aspecto) * 2.1;
    this.c.position.set(0, 1.78 + atras * 0.45, Math.min(4.75, 3.55 + atras));
    this.c.fov = 42 + Math.max(0, 0.95 - aspecto) * 34;
    this.c.rotation.x = -Math.atan2(this.c.position.y - 0.8, this.c.position.z + 0.35);
    this.c.updateProjectionMatrix();
  }

  /** `x`: where the paddle is, seen from here. `arriba`: the phone's "up", or null without one. */
  mover(dt, t, x, jugando, arriba) {
    const k = (t - this.golpe.t) / 0.32;
    const { lado, efecto } = this.golpe;
    const arco = k < 1 ? Math.sin(k * Math.PI) : 0;
    this.mia.position.set(
      x + (x >= 0 ? 0.09 : -0.09) * (1 - arco) - lado * arco * 0.2,
      (jugando ? 0.93 : 1) + efecto * arco * 0.16,
      (jugando ? FONDO + 0.12 : 2.15) - arco * 0.2,
    );
    // The head points outwards, as an arm would hold it; the phone says how much and how far forward.
    let caida = 0.9;
    let cabecea = -0.15;
    if (arriba) {
      this.arriba.lerp(arriba, Math.min(1, dt * 18));
      caida = Math.acos(Math.min(1, Math.max(-1, this.arriba.y)));
      cabecea = Math.asin(Math.min(1, Math.max(-1, this.arriba.z))) * 0.8;
    }
    this.inclina += ((x >= 0 ? -caida : caida) - this.inclina) * Math.min(1, dt * 14);
    const { inclina } = this;
    this.mia.rotation.set(
      cabecea - arco * 0.3,
      lado * arco * 1.1,
      inclina + lado * arco * 0.5,
      'YXZ',
    );
  }

  /** What this person sees and does, in their own space: they face +z, and x grows to their left. */
  animar(dt, t, p, quien) {
    const s = quien === 'yo' ? 1 : -1;
    const v = { x: 0, bola: null, falta: Infinity, saca: false, golpe: t - this.golpe.t };
    if (p) {
      v.x = -s * p.x[quien];
      if (p.fase !== 'fin') {
        const b = p.pelota;
        v.bola = { x: -s * b.x, y: b.y, z: FONDO + LEJOS - s * b.z };
      }
      v.saca = p.fase === 'saque' && p.saca === quien;
      if (p.toca === quien) v.falta = p.ideal - p.t;
      else if (quien === 'rival' && p.plan?.llega) v.falta = p.plan.t - p.t;
    }
    this.persona.mover(dt, t, v);
  }
}

/** How far behind the ball people stand. */
const LEJOS = 0.4;

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    const s = (this.s = new T.Scene());
    s.background = new T.Color('#16332b');
    this.salon();
    this.mesa();
    this.puestos = {
      yo: new Puesto(4),
      rival: new Puesto(0),
    };
    this.puestos.rival.g.rotation.y = Math.PI;
    s.add(this.puestos.yo.g, this.puestos.rival.g);
    this.vistas = ['yo'];
    this.bola = malla(
      new T.SphereGeometry(RADIO * 1.25, 24, 16),
      mate('#ff9a2e', { emissive: '#ff7a00', emissiveIntensity: 0.35, roughness: 0.4 }),
    );
    s.add(this.bola);
    // The blob under the ball: without it nobody can tell how far it is.
    this.sombra = new T.Mesh(
      new T.CircleGeometry(0.035, 24).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#000',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      }),
    );
    s.add(this.sombra);
    this.aro = new T.Mesh(
      new T.RingGeometry(0.86, 1, 48),
      new T.MeshBasicMaterial({
        color: '#fff3cf',
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    );
    s.add(this.aro);
    this.estela = [];
    for (let i = 0; i < 14; i++) {
      const m = new T.Mesh(
        new T.SphereGeometry(RADIO * (1.1 - i * 0.06), 10, 8),
        new T.MeshBasicMaterial({
          transparent: true,
          opacity: 0.32 * (1 - i / 14),
          depthWrite: false,
        }),
      );
      s.add(m);
      this.estela.push(m);
    }
    this.pasos = [];
    this.t = 0;
    this.medir();
    addEventListener('resize', () => this.medir());
  }

  /** Whose eyes to show: one, or both side by side. */
  mirar(vistas) {
    this.vistas = vistas;
    this.medir();
  }
  medir() {
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.r.setSize(innerWidth, innerHeight, false);
    const ancho = innerWidth / this.vistas.length;
    for (const v of this.vistas) this.puestos[v].encuadrar(ancho / innerHeight);
  }
  vestir(i) {
    this.puestos.rival.vestir(i);
  }
  golpeo(quien, d) {
    this.puestos[quien].golpe = { t: this.t, lado: d.lado || 1, efecto: d.efecto || 0 };
  }

  /** `p` is the match, or null in the menu. `arriba`: each phone's "up", if there is a phone. */
  dibujar(dt, p, arriba, ayuda) {
    this.t += dt;
    const jugando = !!p && p.fase !== 'fin';
    this.bola.visible = this.sombra.visible = jugando;
    if (jugando) this.pelota(p);
    else {
      this.pasos.length = 0;
      for (const m of this.estela) m.visible = false;
    }
    this.puestos.yo.mover(dt, this.t, p ? p.x.yo : 0, !!p, arriba.yo);
    this.puestos.rival.mover(dt, this.t, p ? -p.x.rival : 0, !!p, arriba.rival);
    for (const q of this.vistas) this.puestos[otro(q)].animar(dt, this.t, p, otro(q));

    const n = this.vistas.length;
    const w = innerWidth / n;
    this.r.setScissorTest(n > 1);
    this.vistas.forEach((v, i) => {
      const mio = this.puestos[v];
      const suyo = this.puestos[otro(v)];
      mio.quien.visible = suyo.mia.visible = false;
      mio.mia.visible = suyo.quien.visible = true;
      this.aro.visible = false;
      if (jugando && ayuda && p.toca === v) this.anillo(p, mio.c);
      this.r.setViewport(i * w, 0, w, innerHeight);
      this.r.setScissor(i * w, 0, w, innerHeight);
      this.r.render(this.s, mio.c);
    });
  }

  salon() {
    const s = this.s;
    s.add(new T.HemisphereLight('#fff6dc', '#7a6248', 2.3));
    const l = new T.SpotLight('#fff1cf', 34, 12, 0.85, 0.5, 1.6);
    // From the players' side, so faces are not left in the dark.
    for (const z of [-3.5, 3.5]) {
      const cara = new T.DirectionalLight('#ffe9c9', 0.9);
      cara.position.set(z * 0.5, 2.6, z);
      s.add(cara);
    }
    l.position.set(0.6, 4.4, 0.8);
    l.target.position.set(0, 0.7, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    l.shadow.bias = -0.0004;
    s.add(l, l.target);

    const piso = lienzo(1024, 1024, (x, w, h) => {
      const tonos = ['#a5672f', '#b0733a', '#9a5d29', '#ab6b34', '#a16430'];
      for (let i = 0; i < 16; i++) {
        for (let j = -1; j < 5; j++) {
          x.fillStyle = tonos[(i * 7 + j * 3 + 10) % 5];
          const y = j * 256 + (i % 2) * 128;
          x.fillRect(i * 64, y, 63, 255);
          x.fillStyle = '#0000000d';
          for (let k = 0; k < 6; k++) x.fillRect(i * 64 + 5 + ((k * 23 + i * 11) % 54), y, 1, 255);
        }
      }
      x.strokeStyle = '#6b3d1833';
      x.strokeRect(0, 0, w, h);
    });
    piso.wrapS = piso.wrapT = T.RepeatWrapping;
    piso.repeat.set(5, 5);
    const suelo = malla(
      new T.PlaneGeometry(14, 14).rotateX(-Math.PI / 2),
      mate('#fff', { map: piso, roughness: 0.45 }),
    );
    s.add(suelo);

    // Half cream, half green oil paint: every neighbourhood club has this wall.
    const fondo = lienzo(2048, 640, (x, w, h) => {
      x.fillStyle = '#ead9b0';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#1f5a46';
      x.fillRect(0, h * 0.58, w, h);
      x.fillStyle = '#c8322b';
      x.fillRect(0, h * 0.565, w, 9);
      x.fillStyle = '#1f5a46';
      x.textAlign = 'center';
      x.font = '64px "Alfa Slab One", Georgia, serif';
      // To the sides: the middle belongs to the score and the rival.
      x.fillText('CLUB MENDUCH', w * 0.21, 285);
      x.fillText('TENIS DE MESA', w * 0.79, 285);
    });
    for (const lado of [-1, 1]) {
      const pared = malla(
        new T.PlaneGeometry(11, 3.44),
        mate('#fff', { map: fondo }),
        0,
        1.72,
        lado * 4.9,
      );
      if (lado > 0) pared.rotation.y = Math.PI;
      s.add(pared);
    }
    for (const lado of [-1, 1]) {
      const pared = malla(new T.PlaneGeometry(12, 2.0), mate('#e2d0a5'), lado * 5.5, 2.45, 0);
      const zocalo = malla(
        new T.PlaneGeometry(12, 1.45),
        mate('#1f5a46', { roughness: 0.5 }),
        lado * 5.5,
        0.725,
        0,
      );
      pared.rotation.y = zocalo.rotation.y = -lado * (Math.PI / 2);
      s.add(pared, zocalo);
      // Stacked chairs waiting for Saturday's dance.
      for (let i = 0; i < 5; i++) {
        s.add(
          malla(
            new T.BoxGeometry(0.42, 0.035, 0.42),
            mate(i % 2 ? '#c8322b' : '#b32a24'),
            lado * 3.5,
            0.45 + i * 0.11,
            -4,
          ),
        );
        s.add(
          malla(
            new T.BoxGeometry(0.42, 0.26, 0.03),
            mate(i % 2 ? '#c8322b' : '#b32a24'),
            lado * 3.5,
            0.72 + i * 0.11,
            -4.2,
          ),
        );
      }
      for (const [dx, dz] of [
        [-0.18, -0.18],
        [0.18, -0.18],
        [-0.18, 0.18],
        [0.18, 0.18],
      ]) {
        s.add(
          malla(
            new T.CylinderGeometry(0.012, 0.012, 0.9),
            mate('#3a3a3a'),
            lado * 3.5 + dx,
            0.45,
            -4 + dz,
          ),
        );
      }
    }
    // The advertisers' boards (MalkaDigital on the left, free on the right), behind each player and to the sides, where the ball never hides them.
    const valla = lienzo(1024, 300, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, '#0a1230');
      g.addColorStop(1, '#1763b8');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      logo(x, 150, h / 2, 105);
      x.textBaseline = 'middle';
      x.fillStyle = '#fff';
      x.font = '800 112px Archivo, Arial, sans-serif';
      x.fillText('MalkaDigital', 290, 118, 700);
      x.fillStyle = '#4fd4ff';
      x.font = '700 62px Archivo, Arial, sans-serif';
      x.fillText('IA y sistemas a medida', 294, 216, 690);
    });
    const libre = lienzo(1024, 300, (x, w, h) => {
      x.fillStyle = '#f2b32e';
      x.fillRect(0, 0, w, h);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#1a0d10';
      x.font = '800 104px Archivo, Arial, sans-serif';
      x.fillText('Publicitá', w / 2, 78, 940);
      x.fillText('tu negocio acá', w / 2, 178, 940);
      x.fillStyle = '#7a1420';
      x.font = '700 58px Archivo, Arial, sans-serif';
      x.fillText('11 4917-5002', w / 2, 256, 940);
    });
    const caras = { [-1]: impresa(valla), 1: impresa(libre) };
    const canto = mate('#0a1230');
    for (const z of [-1, 1]) {
      for (const lado of [-1, 1]) {
        const v = malla(
          new T.BoxGeometry(2.4, 0.7, 0.05),
          [canto, canto, canto, canto, caras[lado * -z], canto],
          lado * 2.4,
          0.36,
          z * 3.7,
        );
        if (z > 0) v.rotation.y = Math.PI;
        s.add(v);
      }
    }
    const colores = ['#c8322b', '#fff3cf', '#2a6fb0', '#f2c14b', '#1f5a46'];
    const punta = new T.Shape([
      new T.Vector2(-0.12, 0),
      new T.Vector2(0.12, 0),
      new T.Vector2(0, -0.26),
    ]);
    for (let i = 0; i < 27; i++) {
      const u = i / 26;
      const b = malla(
        new T.ShapeGeometry(punta),
        mate(colores[i % 5], { side: T.DoubleSide }),
        -4.4 + u * 8.8,
        3.12 - Math.sin(((u * 3) % 1) * Math.PI) * 0.2,
        -4.65,
      );
      b.castShadow = false;
      s.add(b);
    }
  }

  mesa() {
    const s = this.s;
    const tapa = lienzo(1024, 1840, (x, w, h) => {
      x.fillStyle = '#1c5596';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f6f3e6';
      x.lineWidth = 28;
      x.strokeRect(0, 0, w, h);
      x.fillStyle = '#f6f3e6';
      x.fillRect(w / 2 - 2, 0, 4, h);
    });
    const azul = mate('#153f70');
    const arriba = new T.MeshStandardMaterial({ map: tapa, roughness: 0.5 });
    s.add(
      malla(
        new T.BoxGeometry(MESA.ancho, 0.03, MESA.largo),
        [azul, azul, arriba, azul, azul, azul],
        0,
        MESA.alto - 0.015,
        0,
      ),
    );
    for (const x of [-0.6, 0.6]) {
      for (const z of [-1.05, 1.05])
        s.add(malla(new T.BoxGeometry(0.05, 0.73, 0.05), mate('#2b2b2b'), x, 0.365, z));
    }
    const hilos = lienzo(1024, 96, (x, w, h) => {
      x.strokeStyle = '#ffffff8c';
      x.lineWidth = 1.5;
      for (let i = 0; i <= w; i += 8) x.strokeRect(i, 0, 0.1, h);
      for (let j = 0; j <= h; j += 8) x.strokeRect(0, j, w, 0.1);
      x.fillStyle = '#fff';
      x.fillRect(0, 0, w, 11);
    });
    const red = new T.Mesh(
      new T.PlaneGeometry(MESA.ancho + 0.3, MESA.red),
      new T.MeshStandardMaterial({
        map: hilos,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    red.position.set(0, MESA.alto + MESA.red / 2, 0);
    s.add(red);
    for (const x of [-1, 1]) {
      s.add(
        malla(
          new T.CylinderGeometry(0.012, 0.012, MESA.red + 0.03),
          mate('#2b2b2b'),
          x * (MESA.ancho / 2 + 0.15),
          MESA.alto + MESA.red / 2,
          0,
        ),
      );
    }
  }

  pelota(p) {
    const b = p.pelota;
    this.bola.position.set(b.x, b.y, b.z);
    const enMesa =
      Math.abs(b.x) < MESA.ancho / 2 && Math.abs(b.z) < MESA.largo / 2 && b.y > MESA.alto;
    const base = enMesa ? MESA.alto + 0.002 : 0.004;
    this.sombra.position.set(b.x, base, b.z);
    this.sombra.scale.setScalar(1 + (b.y - base) * 0.7);
    this.sombra.material.opacity = Math.max(0.12, 0.5 - (b.y - base) * 0.45);

    // The trail says what spin it carries: red over the top, light blue under, plain otherwise.
    const ef = p.tray?.efecto ?? 0;
    const color = ef > 0.3 ? '#ff4a3a' : ef < -0.3 ? '#7cc4ff' : '#ffd9a0';
    if (p.tray) this.pasos.unshift([b.x, b.y, b.z]);
    else this.pasos.length = 0;
    this.pasos.length = Math.min(this.pasos.length, 15);
    this.estela.forEach((e, i) => {
      const q = this.pasos[i + 1];
      e.visible = !!q;
      if (q) {
        e.position.set(...q);
        e.material.color.set(color);
      }
    });
  }

  /** The ring closes on the ball: swing when it gets there. */
  anillo(p, camara) {
    const falta = p.ideal - p.t;
    if (falta > 0.75 || falta < -0.12) return;
    const { x, y, z } = p.lugar;
    this.aro.visible = true;
    this.aro.position.set(x, y, z);
    this.aro.lookAt(camara.getWorldPosition(new T.Vector3()));
    this.aro.scale.setScalar(0.045 + Math.max(0, falta) * 0.42);
    this.aro.material.opacity = Math.min(1, (0.75 - falta) * 3);
    this.aro.material.color.set(Math.abs(falta) < 0.07 ? '#35f26a' : '#fff3cf');
  }
}
