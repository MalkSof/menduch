// What you see: the club, the table, the rival, your paddle and the ball. The club is one photograph
// made in Blender (apps/web/scripts/graficos/salones.py) over the walls and the floor.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { entrar, laMano, vestir } from '../comun/gente.js';
import { cuarto } from '../comun/lugar.js';
import { Ritmo } from '../comun/ritmo.js';
import { FONDO, MESA, RADIO } from './fisica.js';
import { otro } from './partido.js';
import { PERSONAS, Persona } from './persona.js';
import { lienzo, malla, mate, paleta } from './piezas.js';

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
    this.sigue = { x: 0, y: 0 };
    this.g.add(this.quien, this.mia, this.c);
    this.vestir(quien);
    void this.agarrar();
  }

  /** The paddle made with Blender, in a hand. */
  async agarrar() {
    try {
      const [pala, mano] = await Promise.all([
        laMano('paleta', 1, null),
        laMano('puno', 1, '#cf9770'),
      ]);
      const puno = malla(new T.CylinderGeometry(0.031, 0.033, 0.045, 24), mate('#f4f1e6'));
      puno.position.set(0.006, -0.012, -0.062);
      puno.rotation.x = Math.PI / 2 - 0.25;
      mano.add(puno);
      this.mia.clear();
      this.mia.add(pala, mano);
    } catch {
      // The simple one stays.
    }
  }

  vestir(quien) {
    this.quien.clear();
    const persona = (this.persona = new Persona(PERSONAS[quien]));
    void entrar(
      this.preparar(persona),
      () => this.persona === persona && this.quien.add(persona.g),
    );
  }
  async preparar(persona) {
    await vestir(persona, persona.p.modelo);
    const pala = await laMano('paleta', 1, null);
    persona.g.remove(persona.suya);
    persona.suya = pala;
    persona.g.add(pala);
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

  /**
   * `x`: where the paddle is, seen from here. `arriba`: the phone's "up", or null without one.
   * `mano`: where the camera sees the hand, and `cerca`, from 0 to 1, how close the ball is: the
   * paddle goes with the hand, and when the ball comes it finds it.
   */
  mover(dt, t, x, jugando, arriba, mano, cerca) {
    const k = (t - this.golpe.t) / 0.32;
    const { lado, efecto } = this.golpe;
    const arco = k < 1 ? Math.sin(k * Math.PI) : 0;
    let sube = 0;
    if (mano && jugando) {
      const k2 = Math.min(1, dt * 20);
      this.sigue.x += (lim(mano.x * 0.42, 0.8) - this.sigue.x) * k2;
      this.sigue.y += (lim((mano.y + 0.6) * 0.28, 0.32) - this.sigue.y) * k2;
      x = this.sigue.x + (x - this.sigue.x) * cerca;
      sube = this.sigue.y * (1 - cerca);
    }
    this.mia.position.set(
      x + (x >= 0 ? 0.09 : -0.09) * (1 - arco) - lado * arco * 0.2,
      (jugando ? 0.93 : 1) + sube + efecto * arco * 0.16,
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
    let cara = { boca: 0.1, enojo: 0.2, pena: 0, ojos: 0.95 };
    if (v.falta < 0.4 || v.golpe < 0.3) cara = { boca: 0.5, enojo: 0.3, pena: 0, ojos: 1 };
    else if (p?.fase === 'fin') {
      const gana = p.puntos && p.puntos[quien] > p.puntos[otro(quien)];
      cara = { boca: gana ? 0.9 : 0.2, enojo: 0, pena: gana ? 0 : 0.8, ojos: 0.9 };
    }
    this.persona.buena?.seguir(dt, cara);
  }
}

const lim = (v, tope) => Math.min(tope, Math.max(-tope, v));
/** How far behind the ball people stand. */
const LEJOS = 0.4;

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }));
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
    this.ritmo = new Ritmo(() => this.medir());
    this.medir();
    addEventListener('resize', () => this.medir());
  }

  /** Whose eyes to show: one, or both side by side. */
  mirar(vistas) {
    this.vistas = vistas;
    this.medir();
  }
  medir() {
    this.r.setPixelRatio(this.ritmo.px);
    this.r.setSize(innerWidth, innerHeight, false);
    const ancho = innerWidth / this.vistas.length;
    this.poner.acomodar(ancho / innerHeight);
    for (const v of this.vistas) this.puestos[v].encuadrar(ancho / innerHeight);
  }
  vestir(i) {
    this.puestos.rival.vestir(i);
  }
  golpeo(quien, d) {
    this.puestos[quien].golpe = { t: this.t, lado: d.lado || 1, efecto: d.efecto || 0 };
  }

  /** `p` is the match, or null in the menu. `arriba`: each phone's "up", if there is a phone.
   * `manos`: each hand, if there is a camera. */
  dibujar(dt, p, arriba, ayuda, manos = {}) {
    this.t += dt;
    const jugando = !!p && p.fase !== 'fin';
    this.bola.visible = this.sombra.visible = jugando;
    if (jugando) this.pelota(p);
    else {
      this.pasos.length = 0;
      for (const m of this.estela) m.visible = false;
    }
    for (const [q, s] of [
      ['yo', 1],
      ['rival', -1],
    ]) {
      const cerca = p?.toca === q ? Math.min(1, Math.max(0, 1 - (p.ideal - p.t - 0.08) / 0.4)) : 0;
      this.puestos[q].mover(dt, this.t, p ? s * p.x[q] : 0, !!p, arriba[q], manos[q], cerca);
    }
    for (const q of this.vistas) this.puestos[otro(q)].animar(dt, this.t, p, otro(q));

    const n = this.vistas.length;
    const w = innerWidth / n;
    this.r.setScissorTest(n > 1);
    this.ritmo.cuadro(() =>
      this.vistas.forEach((v, i) => {
        this.cuarto.rotation.y = v === 'yo' ? 0 : Math.PI;
        const mio = this.puestos[v];
        const suyo = this.puestos[otro(v)];
        mio.quien.visible = suyo.mia.visible = false;
        mio.mia.visible = suyo.quien.visible = true;
        this.aro.visible = false;
        if (jugando && ayuda && p.toca === v) this.anillo(p, mio.c);
        this.r.setViewport(i * w, 0, w, innerHeight);
        this.r.setScissor(i * w, 0, w, innerHeight);
        this.r.render(this.s, mio.c);
      }),
    );
  }

  salon() {
    const s = this.s;
    s.add(new T.HemisphereLight('#fff6dc', '#8a6a48', 1.55));
    const l = new T.SpotLight('#fff1cf', 20, 12, 0.85, 0.6, 1.6);
    // From the players' side, so faces are not left in the dark.
    for (const z of [-3.5, 3.5]) {
      const cara = new T.DirectionalLight('#ffe9c9', 1.35);
      cara.position.set(z * 0.5, 1.7, z);
      s.add(cara);
    }
    l.position.set(0.6, 4.4, 0.8);
    l.target.position.set(0, 0.7, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(1536, 1536);
    l.shadow.bias = -0.0004;
    l.shadow.radius = 5;
    s.add(l, l.target);

    this.cuarto = cuarto(
      [11, 3.9, 9.9],
      { ojo: [0, 1.8, 3.55], lon: [-62, 62], lat: [-52, 46] },
      '/assets/ping-pong/modelos/club-1.webp',
      '#8d7a58',
    );
    s.add(this.cuarto);
    // The advertisers' boards, behind each player and to the sides, where the ball never hides them.
    const poner = (this.poner = carteles('ping-pong'));
    for (const z of [-1, 1]) {
      for (const lado of [-1, 1]) {
        const angosta = [1.6, lado * 1.45, 0.36];
        s.add(
          poner(
            lado * -z < 0 ? 0 : 1,
            2.4,
            lado * 2.4,
            0.36,
            z * 3.7,
            z > 0 ? Math.PI : 0,
            angosta,
          ),
        );
      }
    }
  }

  mesa() {
    const s = this.s;
    const tapa = lienzo(1024, 1840, (x, w, h) => {
      x.fillStyle = '#174a8c';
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
