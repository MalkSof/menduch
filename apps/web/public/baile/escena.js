// The dance hall: the one who shows the steps in front, whoever copies them behind, and a floor whose
// lights go with the music. What is around is one wide photograph made in Blender
// (apps/web/scripts/graficos/pista.py).
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { entrar } from '../comun/gente.js';
import { cuarto } from '../comun/lugar.js';
import { Ritmo } from '../comun/ritmo.js';
import { Bailarin } from './bailarin.js';
import { parado } from './pasos.js';

const [COLUMNAS, FILAS] = [12, 10]; // tiles of the floor
const PISO = { ancho: 6, largo: 5, z: -0.7 }; // where pista.py left room for it
const COLORES = ['#ff3d81', '#ffb52e', '#25c9ff', '#8a5cff'];
const en = (b, x, z) => b?.g.position.set(x, 0.03, z);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    const s = (this.s = new T.Scene());
    s.background = new T.Color('#0d0a22');
    this.c = new T.PerspectiveCamera(40, 1, 0.1, 40);
    this.t = this.brillo = this.fiesta = 0;
    s.add(
      cuarto(
        [11, 5, 11],
        { ojo: [0, 1.55, 4], lon: [-64, 64], lat: [-56, 52] },
        '/assets/baile/modelos/pista-1.webp',
        '#1b1440',
      ),
    );
    this.luces();
    this.piso();
    const poner = (this.poner = carteles('baile'));
    // At each side of the lights; on an upright phone, high, over everybody's head.
    s.add(
      poner(0, 1.9, -4.15, 2.95, -5.3, 0, [1.55, -0.92, 4.22]),
      poner(1, 1.9, 4.15, 2.95, -5.3, 0, [1.55, 0.92, 4.22]),
    );
    this.gente = {};
    this.ritmo = new Ritmo(() => this.medir());
    this.medir();
    addEventListener('resize', () => this.medir());
  }
  medir() {
    this.r.setPixelRatio(this.ritmo.px);
    this.r.setSize(innerWidth, innerHeight, false);
    const a = innerWidth / innerHeight;
    this.c.aspect = a;
    this.parada = a < 0.85;
    this.poner.acomodar(a);
    // Whole bodies, with room above for raised arms and below for the cards.
    if (this.parada) {
      this.c.fov = 54;
      this.c.position.set(0, 1.75, 4.35);
      this.c.rotation.set(-0.2, 0, 0);
    } else {
      this.c.fov = 41;
      this.c.position.set(0, 1.35, 4);
      this.c.rotation.set(-0.125, 0, 0);
    }
    this.c.updateProjectionMatrix();
  }
  luces() {
    const { s } = this;
    s.add(new T.HemisphereLight('#c9c0ff', '#ff7ab8', 1.5));
    const frente = new T.DirectionalLight('#fff0dc', 2.5);
    frente.position.set(-1.6, 4.4, 4.6);
    frente.target.position.set(0, 0.9, -0.6);
    frente.castShadow = true;
    frente.shadow.mapSize.set(1024, 1024);
    Object.assign(frente.shadow.camera, {
      left: -2.6,
      right: 2.6,
      top: 2.4,
      bottom: -2,
      near: 1,
      far: 12,
    });
    frente.shadow.bias = -0.0005;
    frente.shadow.normalBias = 0.02;
    s.add(frente, frente.target);
    // From behind, one of each colour: they cut the dancers out of the dark.
    this.atras = [
      ['#ff3d9a', -3],
      ['#38b6ff', 3],
    ].map(([color, x]) => {
      const l = new T.DirectionalLight(color, 3);
      l.position.set(x, 3.2, -4);
      s.add(l);
      return l;
    });
    // The beams: cones that are brightest at the lamp.
    const geo = new T.ConeGeometry(0.75, 5, 28, 1, true).translate(0, -2.5, 0);
    this.haces = [-2.7, -0.95, 0.95, 2.7].map((x, i) => {
      const m = new T.Mesh(
        geo,
        new T.ShaderMaterial({
          uniforms: { color: { value: new T.Color(COLORES[i]) }, k: { value: 0 } },
          vertexShader: `
            varying float v;
            void main() { v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            uniform vec3 color; uniform float k; varying float v;
            void main() { gl_FragColor = vec4(color * k * v * v * 0.5, 1.0); }`,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          side: T.DoubleSide,
        }),
      );
      m.position.set(x, 4.75, -3.6);
      m.frustumCulled = false;
      s.add(m);
      return m;
    });
  }
  piso() {
    const geo = new T.PlaneGeometry(PISO.ancho, PISO.largo).rotateX(-Math.PI / 2);
    const m = new T.MeshLambertMaterial({ color: '#ffffff' });
    this.baldosas = {
      golpe: { value: 0 },
      vuelta: { value: 0 },
      fuerza: { value: 0.5 },
      colores: { value: COLORES.map((c) => new T.Color(c)) },
    };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.baldosas);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vPiso;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPiso = uv;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec2 vPiso;
          uniform float golpe; uniform float vuelta; uniform float fuerza; uniform vec3 colores[4];
          float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`,
        )
        .replace(
          '#include <map_fragment>',
          `vec2 g = vPiso * vec2(${COLUMNAS}.0, ${FILAS}.0);
          vec2 cual = floor(g);
          vec2 d = abs(fract(g) - 0.5);
          float ancho = fwidth(g.y) + 0.004;
          float junta = 1.0 - smoothstep(0.455, 0.455 + ancho, max(d.x, d.y));
          float n = mod(cual.x + cual.y * 2.0 + vuelta, 4.0);
          vec3 tono = n < 1.0 ? colores[0] : n < 2.0 ? colores[1] : n < 3.0 ? colores[2] : colores[3];
          // Each beat another half of them lights up.
          float suya = step(0.5, fract(azar(cual) + vuelta * 0.37));
          float k = fuerza * (0.06 + suya * (0.3 + 0.7 * golpe)) * (1.0 - 0.9 * dot(d, d));
          diffuseColor.rgb = mix(vec3(0.01), tono * tono * 0.22 + 0.01, junta);
          totalEmissiveRadiance += tono * k * junta;`,
        );
    };
    const piso = (this.suelo = new T.Mesh(geo, m));
    piso.position.set(0, 0.03, PISO.z);
    piso.receiveShadow = true;
    this.s.add(piso);
  }

  // -------------------------------------------------------------- the people
  /** Who is on the floor: `{ guia: 'luz', yo: 'yo', rival: 'rival' }`; whoever is missing goes. */
  invitar(quienes) {
    for (const k of Object.keys(this.gente)) {
      if (this.gente[k].quien === quienes[k]) continue;
      this.s.remove(this.gente[k].g);
      delete this.gente[k];
    }
    for (const [k, quien] of Object.entries(quienes)) {
      if (this.gente[k]) continue;
      const b = (this.gente[k] = new Bailarin(quien));
      b.pose = parado();
      void entrar(b.vestirse(), () => this.gente[k] === b && this.s.add(b.g));
    }
    this.acomodar();
  }
  acomodar() {
    const { guia, yo, rival } = this.gente;
    const p = this.parada;
    if (rival) {
      en(guia, 0, p ? -0.55 : 0);
      en(yo, p ? -0.78 : -1.35, p ? -1.9 : -0.95);
      en(rival, p ? 0.78 : 1.35, p ? -1.9 : -0.95);
    } else if (yo) {
      en(guia, p ? -0.33 : -0.5, 0);
      en(yo, p ? 0.55 : 0.95, p ? -1.3 : -0.6);
    } else en(guia, 0, -0.2);
  }
  /** Somebody did it very well. */
  festejar(k = 1) {
    this.fiesta = Math.max(this.fiesta, k);
  }

  /**
   * `tiempo`: the beat of the song, or null without music. `poses`: { guia, yo, rival }, each one
   * `{ pose, firme, animo }`.
   */
  dibujar(dt, tiempo, poses) {
    this.t += dt;
    const b = tiempo ?? this.t * 1.6;
    const golpe = Math.exp(-(((b % 1) + 1) % 1) * 3.2);
    this.fiesta *= Math.exp(-dt * 1.1);
    const { golpe: g, vuelta, fuerza } = this.baldosas;
    g.value = golpe;
    vuelta.value = (((Math.floor(b) % 64) + 64) % 64) * 1;
    fuerza.value = tiempo === null ? 0.4 : 0.75 + this.fiesta * 0.7;
    this.haces.forEach((h, i) => {
      h.rotation.set(0.5 + Math.sin(b * 0.39 + i) * 0.1, 0, Math.sin(b * 0.39 + i * 1.7) * 0.42);
      const suyo = Math.floor(b) % 2 === i % 2 ? golpe : 0;
      h.material.uniforms.k.value = (tiempo === null ? 0.35 : 0.5) + suyo * 0.5 + this.fiesta * 0.6;
    });
    this.atras.forEach((l, i) => {
      l.intensity = 2.4 + (Math.floor(b) % 2 === i ? golpe * 2 : 0);
    });
    this.acomodar();
    for (const [k, q] of Object.entries(this.gente)) {
      const { pose = parado(), firme, animo } = poses[k] ?? {};
      q.bailar(Math.max(dt, 1e-4), this.t, pose, { firme, golpe, animo: lim(animo ?? 0.6, 0, 1) });
    }
    this.ritmo.cuadro(() => this.r.render(this.s, this.c));
  }
}
