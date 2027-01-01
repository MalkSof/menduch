// The neighbourhood pitch, seen by whoever heads the ball (from in front of the goal) or by whoever
// saves (from behind it, with their gloves in front). With two people on one screen, both at once. What
// is around is one wide photograph for each view, made in Blender (apps/web/scripts/graficos/barrio.py).
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { entrar } from '../comun/gente.js';
import { Publico, forrar, fotografia, pintada, revelar, suelo, telon } from '../comun/lugar.js';
import { Ritmo } from '../comun/ritmo.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { FUTBOLISTAS, Futbolista, guante, guanteBueno } from './futbolistas.js';
import { ALTO, CABEZA, GUANTES_Z, MEDIO, otro } from './partido.js';

const PELOTA = 0.13;
const YO = 4; // how the one who plays here is dressed
const CIELO = '#9fd3ee';
const CARPETA = '/assets/futbol/modelos';
const SOL = [-0.55, 0.67, 0.5]; // the same as in the photographs
// Where the low walls around the pitch are: behind the goal, behind whoever heads, and at the sides.
const [ATRAS, ADELANTE, COSTADO] = [-6.02, 15.02, 11.12];
/** The two photographs, as they were taken in barrio.py. */
const FOTOS = {
  arco: { ojo: [0, 1.6, 7.6], lon: [-54, 54], lat: [-11, 46] },
  medio: { ojo: [0, 1.5, -3.2], lon: [-54, 54], lat: [-11, 40], atras: true },
};
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const grados = (r) => (r * 180) / Math.PI;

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
    r.setScissorTest(true);
    const s = (this.s = new T.Scene());
    s.background = new T.Color(CIELO);
    this.c = new T.PerspectiveCamera(50, 1, 0.05, 90);
    this.t = 0;
    this.red = this.animo = 0;
    this.luces();
    this.pasto();
    this.arco();
    // What is behind the goal, and what is behind whoever heads: each view sees only the other end.
    this.fondos = { arco: new T.Group(), medio: new T.Group() };
    s.add(this.fondos.arco, this.fondos.medio);
    const poner = carteles('futbol');
    this.barrio('arco');
    // Between the posts and the keeper, where nothing covers them, and at each side of the goal.
    this.fondos.arco.add(
      poner(0, 2.15, -1.5, 0.62, -2.7),
      poner(1, 2.15, 1.5, 0.62, -2.7),
      poner(1, 3, -5, 0.6, -2.7),
      poner(0, 3, 5, 0.6, -2.7),
    );
    this.barrio('medio');
    this.fondos.medio.add(
      poner(1, 5, -3.5, 0.85, 11.4, Math.PI),
      poner(0, 5, 3.5, 0.85, 11.4, Math.PI),
    );
    this.pelota();
    this.marcas();
    this.propios = [1, -1].map((l) => {
      const g = guante('#d5362c', l);
      g.scale.setScalar(1.9);
      s.add(g);
      return g;
    });
    void this.calzar();
    this.gente = { yo: new Futbolista(FUTBOLISTAS[YO]), rival: null };
    this.llega(this.gente.yo);
    this.vestir(0);
    this.ritmo = new Ritmo(() => this.medir());
    this.medir();
    addEventListener('resize', () => this.medir());
  }
  medir() {
    this.r.setPixelRatio(this.ritmo.px);
    this.r.setSize(innerWidth, innerHeight, false);
  }
  vestir(i) {
    if (this.quien === i) return;
    this.quien = i;
    if (this.gente.rival) this.s.remove(this.gente.rival.g);
    this.gente.rival = new Futbolista(FUTBOLISTAS[i]);
    this.llega(this.gente.rival);
  }
  llega(persona) {
    const esta = () => Object.values(this.gente).includes(persona);
    void entrar(persona.vestirse(), () => esta() && this.s.add(persona.g));
  }
  /** The gloves that whoever saves sees as their own, when they come. */
  async calzar() {
    try {
      const buenos = await Promise.all([-1, 1].map((l) => guanteBueno('e', l)));
      this.s.remove(...this.propios);
      for (const g of buenos) g.scale.setScalar(1.9);
      this.propios = buenos;
      this.s.add(...buenos);
      this.buenos = { e: buenos.map((g) => g.tela.map) };
    } catch {
      // The simple ones stay.
    }
  }

  // -------------------------------------------------------------- the place
  luces() {
    const sol = new T.DirectionalLight('#fff0d2', 3.1);
    sol.position.set(...SOL).multiplyScalar(16);
    sol.position.z += 3;
    sol.target.position.set(0, 0, 3);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1536, 1536);
    Object.assign(sol.shadow.camera, { left: -6, right: 6, top: 7, bottom: -6, near: 4, far: 30 });
    sol.shadow.bias = -0.0005;
    sol.shadow.normalBias = 0.02;
    // The sky from the other side, so that whoever has their back to the sun can be seen.
    const cielo = new T.DirectionalLight('#bcd9ff', 1.1);
    cielo.position.set(4, 5, -8);
    this.s.add(new T.HemisphereLight('#dcecff', '#7c9a55', 1.55), sol, sol.target, cielo);
  }
  pasto() {
    const largo = ADELANTE - ATRAS;
    const piso = suelo(COSTADO * 2, largo, 1.3, { color: '#5da13c', tinte: '#d4d6c8' });
    piso.position.z = (ADELANTE + ATRAS) / 2;
    piso.seguir(4.5, 4); // on an upright phone, whoever saves is seen from far behind
    this.s.add(piso);
    piso.pintar(`${CARPETA}/cesped-1.webp`, `${CARPETA}/pasto-1.webp`).catch(() => null);
  }
  arco() {
    const cano = mate('#ffffff', { roughness: 0.35 });
    const palo = new T.CylinderGeometry(0.06, 0.06, ALTO + 0.06, 20);
    for (const l of [-1, 1]) this.s.add(malla(palo, cano, l * MEDIO, ALTO / 2, 0));
    const travesano = malla(
      new T.CylinderGeometry(0.06, 0.06, MEDIO * 2 + 0.12, 20),
      cano,
      0,
      ALTO + 0.03,
      0,
    );
    travesano.rotation.z = Math.PI / 2;
    this.s.add(travesano);

    const hilos = lienzo(64, 64, (x) => {
      x.strokeStyle = '#ffffff';
      x.lineWidth = 5;
      x.strokeRect(0, 0, 64, 64);
    });
    hilos.wrapS = hilos.wrapT = T.RepeatWrapping;
    const pano = (w, h) => {
      const map = hilos.clone();
      map.repeat.set(Math.round(w / 0.16), Math.round(h / 0.16));
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({
          map,
          transparent: true,
          opacity: 0.75,
          side: T.DoubleSide,
          depthWrite: false,
        }),
      );
      return m;
    };
    const atras = (this.fondoRed = pano(MEDIO * 2, ALTO));
    atras.position.set(0, ALTO / 2, -1.2);
    const techo = pano(MEDIO * 2, 1.2);
    techo.rotation.x = Math.PI / 2;
    techo.position.set(0, ALTO, -0.6);
    this.laRed = new T.Group();
    this.laRed.add(atras, techo);
    for (const l of [-1, 1]) {
      const lado = pano(1.2, ALTO);
      lado.rotation.y = Math.PI / 2;
      lado.position.set(l * MEDIO, ALTO / 2, -0.6);
      this.laRed.add(lado);
    }
    this.s.add(this.laRed);
  }
  /** What is beyond the low wall, and the neighbours on the steps. `k`: which end. */
  barrio(k) {
    const lejos = k === 'arco';
    const grupo = this.fondos[k];
    const foto = fotografia(FOTOS[k]);
    const borde = lejos ? ATRAS : ADELANTE;
    // The low wall, the steps and the houses, as far as each of them is in the photograph.
    const perfil = [
      [0, 0],
      [0, 1],
      [0.3, 1],
      [3.7, 1.9],
      [11, 2.2],
      [11, 45],
    ];
    const lado = perfil.with(3, [3, 1]);
    for (const g of [
      telon(perfil, 60, lejos ? 0 : Math.PI, 0, borde),
      telon(lado, 60, Math.PI / 2, -COSTADO, 4),
      telon(lado, 60, -Math.PI / 2, COSTADO, 4),
    ]) {
      const m = new T.Mesh(pintada(g, '#cfe3e6'), foto);
      m.renderOrder = 9; // only the dots that nothing covers get drawn
      m.frustumCulled = false;
      grupo.add(m);
    }
    revelar(foto, `${CARPETA}/${k}-1.webp`).catch(() => null);
    const hacia = lejos ? -1 : 1;
    const gente = new Publico({
      filas: [0, 1, 2, 3].map((f) => [borde + hacia * (0.83 + f * 0.8), 0.5 + f * 0.45, 1]),
      n: 27,
      paso: 0.68,
      tinte: lejos ? [1.06, 1, 0.92] : [0.74, 0.78, 0.86],
      atras: !lejos,
    });
    gente.traer().catch(() => null);
    grupo.add(gente.m);
    (this.publico ??= []).push(gente);
  }
  pelota() {
    const cuero = mate('#fff', { roughness: 0.42 });
    this.bola = malla(new T.SphereGeometry(PELOTA, 40, 28), cuero);
    this.s.add(this.bola);
    forrar(cuero, `${CARPETA}/pelota`).catch(() => null);
  }
  marcas() {
    const aro = (r1, r2, color) => {
      const m = new T.Mesh(
        new T.RingGeometry(r1, r2, 56),
        new T.MeshBasicMaterial({
          color,
          transparent: true,
          depthTest: false,
          side: T.DoubleSide,
          toneMapped: false,
          fog: false,
        }),
      );
      m.renderOrder = 5;
      m.position.set(CABEZA.x, CABEZA.y, CABEZA.z);
      this.s.add(m);
      return m;
    };
    // When to head: the big ring closes on the small one as the ball comes.
    this.fijo = aro(0.142, 0.152, '#ffffff');
    this.cierra = aro(0.142, 0.16, '#ffd23f');
    // Where to put the hands.
    this.blanco = aro(0.3, 0.38, '#ffd23f');
  }

  // -------------------------------------------------------------- each view
  /** Puts the camera where that side sees from. */
  camara(cabecea, aspecto, ladea) {
    const { c } = this;
    c.aspect = aspecto;
    if (cabecea) {
      // The whole goal has to fit, also on an upright phone.
      c.fov = lim(grados(2 * Math.atan(Math.tan(0.385) / aspecto)), 46, 84);
      c.position.set(ladea * 0.22, 1.66, CABEZA.z + 1.35);
      c.rotation.set(-0.09, -ladea * 0.03, -ladea * 0.05, 'YXZ');
    } else {
      c.fov = 50;
      const ancho = Math.tan((c.fov * Math.PI) / 360) * aspecto;
      const z = Math.max(3.2, (MEDIO + 0.45) / ancho);
      c.position.set(0, 1.45 + (z - 3.2) * 0.08, -z);
      c.rotation.set(-0.05, Math.PI, 0, 'YXZ');
    }
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }
  /** The place of the goal under a point of the screen, for whoever saves with a finger. */
  enArco(x, y, v) {
    this.camara(false, v.w / v.h, 0);
    const d = new T.Vector3(((x - v.x) / v.w) * 2 - 1, 1 - ((y - v.y) / v.h) * 2, 0.5)
      .unproject(this.c)
      .sub(this.c.position);
    const k = (GUANTES_Z - this.c.position.z) / d.z;
    return { x: this.c.position.x + d.x * k, y: this.c.position.y + d.y * k };
  }

  gol() {
    this.red = 1;
  }
  festejar() {
    this.animo = 1;
  }

  /**
   * `p`: the match, or null in the menu. `vistas`: who sees each part of the screen,
   * [{ de, x, y, w, h }] in pixels from the top left.
   */
  dibujar(dt, p, vistas) {
    this.t += dt;
    const bola = p?.bola() ?? null;
    this.mover(dt, p, bola);
    this.ritmo.cuadro(() => {
      for (const v of vistas) this.vista(p, v);
    });
  }
  /** What one of them sees, on their part of the screen. */
  vista(p, v) {
    const cabecea = !p || p.tirador === v.de;
    this.r.setViewport(v.x, innerHeight - v.y - v.h, v.w, v.h);
    this.r.setScissor(v.x, innerHeight - v.y - v.h, v.w, v.h);
    this.camara(cabecea, v.w / v.h, p && cabecea ? p.ladea[v.de] : 0);
    this.fondos.arco.visible = this.laRed.visible = cabecea;
    this.fondos.medio.visible = !cabecea;
    this.gente[v.de].g.visible = false;
    this.gente[otro(v.de)].g.visible = true;
    this.ayudas(p, v, cabecea);
    this.r.render(this.s, this.c);
  }
  mover(dt, p, bola) {
    const { t } = this;
    this.bola.visible = !!bola;
    if (bola) {
      this.bola.position.set(bola.x, bola.y, bola.z);
      this.bola.rotation.x -= dt * (p.fase === 'vuelo' ? 14 : 6);
    }
    const tirador = p?.tirador ?? 'yo';
    const arquero = otro(tirador);
    let [aT, aA] = [0, 0];
    if (p?.fase === 'resultado' && p.t > 0.45) {
      if (p.que === 'gol') [aT, aA] = [1, -1];
      else [aT, aA] = [-1, p.que === 'atajada' ? 1 : 0];
    }
    if (p?.fase === 'fin') [aT, aA] = p.ganador === tirador ? [1, -1] : [-1, 1];
    let falta = null;
    if (p?.fase === 'centro') falta = p.nivel.centro - p.t;
    if (p?.fase === 'vuelo') falta = -p.t;
    const menu = [
      { x: -0.45 + Math.sin(t * 1.7) * 0.2, y: 1.15 },
      { x: 0.45 + Math.sin(t * 1.7) * 0.2, y: 1.15 },
    ];
    this.gente[arquero].atajar(dt, t, p?.guantes[arquero] ?? menu, bola, aA);
    this.gente[tirador].cabecear(dt, t, {
      ladea: p?.ladea[tirador] ?? 0,
      falta,
      bola,
      animo: aT,
    });

    this.red *= Math.exp(-dt * 3);
    this.fondoRed.position.z = -1.2 - this.red * Math.cos(t * 16) * 0.22;
    this.animo *= Math.exp(-dt * 0.7);
    for (const g of this.publico) g.mover(t, this.animo);
  }
  /** With two people on one screen, the same pair of gloves is of one colour and then of the other. */
  tenir(tinte) {
    if (!this.buenos) return;
    const mapas = (this.buenos[tinte] ??= [null, null]);
    if (!mapas[0]) {
      mapas[0] = this.buenos.e[0];
      guanteBueno(tinte, 1)
        .then((g) => mapas.fill(g.tela.map))
        .catch(() => null);
    }
    this.propios.forEach((g) => (g.tela.map = mapas[0]));
  }
  /** The rings and the own gloves: only for whoever needs them. */
  ayudas(p, { de }, cabecea) {
    const u = p?.fase === 'centro' ? p.t / p.nivel.centro : 9;
    this.fijo.visible = this.cierra.visible = cabecea && u < 1.12;
    if (this.cierra.visible) {
      const falta = Math.abs(1 - u) * p.nivel.centro;
      this.cierra.scale.setScalar(1 + Math.max(0, 1 - u) * 2.6);
      this.cierra.material.color.set(falta < 0.26 ? '#5dff7e' : '#ffd23f');
      this.cierra.material.opacity = lim(u * 3, 0, 1);
    }
    const vuela = !cabecea && p.fase === 'vuelo';
    this.blanco.visible = vuela;
    if (vuela) {
      const k = lim(p.t / p.tiro.dura, 0, 1);
      this.blanco.position.set(p.tiro.x, p.tiro.y, GUANTES_Z);
      this.blanco.scale.setScalar(1.5 - k * 0.5);
      this.blanco.material.opacity = lim(k * 5, 0, 0.95);
    }
    for (const g of this.propios) g.visible = !cabecea;
    if (cabecea) return;
    // Seen from behind, the goal's +x is at the left.
    const gs = p.guantes[de].toSorted((a, b) => b.x - a.x);
    const { manga, tinte } = FUTBOLISTAS[de === 'yo' ? YO : this.quien];
    this.tenir(tinte);
    this.propios.forEach((g, i) => {
      g.position.set(gs[i].x, gs[i].y, GUANTES_Z);
      // Backs of the hands to the player; they tilt outwards with the arms.
      const medio = (gs[0].x + gs[1].x) / 2;
      g.rotation.z = lim(-(gs[i].x - medio * 0.4) * 0.35, -1, 1);
      if (!g.tela) g.children[0].material.color.set(manga);
      // Until the ball comes, they let see who is about to head it.
      g.traverse(({ material }) => {
        if (!material) return;
        material.transparent = !vuela && p.fase !== 'resultado';
        material.opacity = material.transparent ? 0.6 : 1;
      });
    });
  }
}
