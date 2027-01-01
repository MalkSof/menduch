// What you see: the playground, the hoop, the defender, and your hands with the ball. The block around is
// one wide photograph made in Blender (apps/web/scripts/graficos/barrio.py) over plain walls.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { GENTE, entrar, laMano } from '../comun/gente.js';
import { Publico, forrar, fotografia, pintada, revelar, suelo, telon } from '../comun/lugar.js';
import { modelo, telas } from '../comun/modelo.js';
import { Ritmo } from '../comun/ritmo.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { fundir } from '../vuelta-portena/liviano.js';
import { JUGADORES, Jugador } from './jugadores.js';
import { ARO, BOLA, LUGARES, enMano } from './partido.js';

const RIVAL_Z = -1.55;
const PIEL = '#cf9770';
const CARPETA = '/assets/basquet/modelos';
const CERCO = -4.2; // the wire behind the hoop, where the photograph starts
const FOTO = { ojo: [0, 1.66, 4.8], lon: [-95, 95], lat: [-9, 44] };
const V = (x, y, z) => new T.Vector3(x, y, z);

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
    this.c = new T.PerspectiveCamera(56, 1, 0.05, 90);
    // Everything that turns when the player changes place, around the hoop.
    this.cancha = new T.Group();
    s.add(this.cancha);
    this.luces();
    this.piso();
    this.barrio();
    this.tablero();
    this.giro = 0;
    this.d = LUGARES[0].d;

    this.puesto = new T.Group();
    this.puesto.position.z = RIVAL_Z;
    s.add(this.puesto);
    this.vestir(0);

    const cuero = mate('#d9702a', { roughness: 0.62 });
    this.bola = malla(new T.SphereGeometry(BOLA, 40, 28), cuero);
    forrar(cuero, `${CARPETA}/pelota`).catch(() => null);
    s.add(this.bola);
    this.sombra = new T.Mesh(
      new T.CircleGeometry(BOLA, 24).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: '#000',
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
      }),
    );
    s.add(this.sombra);
    this.manos = [-1, 1].map((lado) => this.hacerMano(lado));
    void this.mejorManos();
    // Where the ball has to go to be safe.
    this.refugio = new T.Mesh(
      new T.RingGeometry(BOLA * 1.25, BOLA * 1.55, 40),
      new T.MeshBasicMaterial({ color: '#8dff9d', transparent: true, depthTest: false }),
    );
    this.refugio.renderOrder = 5;
    s.add(this.refugio);
    this.t = 0;
    this.red = 0;
    this.animo = 0;
    this.ritmo = new Ritmo(() => this.medir());
    this.medir();
    addEventListener('resize', () => this.medir());
  }

  medir() {
    this.r.setPixelRatio(this.ritmo.px);
    this.r.setSize(innerWidth, innerHeight, false);
    this.c.aspect = innerWidth / innerHeight;
    this.poner.acomodar(this.c.aspect);
    // Upright phones open up until both sides of the defender fit.
    this.c.fov = 56 + Math.max(0, 1 - this.c.aspect) * 26;
    this.c.updateProjectionMatrix();
    // On narrow screens the ball travels less to the sides, so it never leaves the picture.
    const medio = 0.85 * Math.tan((this.c.fov * Math.PI) / 360) * this.c.aspect;
    this.angosto = Math.min(1, Math.max(0.3, (medio - 0.11) / 0.42));
  }
  vestir(i) {
    this.puesto.clear();
    const rival = (this.rival = new Jugador(JUGADORES[i]));
    void entrar(rival.vestirse(), () => this.rival === rival && this.puesto.add(rival.g));
  }
  /** Your sleeves, to know whose hands they are. */
  mangas(color = PIEL) {
    for (const m of this.manos) m.brazo.material.color.set(color);
    this.manga = color;
  }
  enceste() {
    this.red = this.animo = 1;
  }

  /** `p` is the match, or null outside of one. `mano`: the hands, or null in the menu. */
  dibujar(dt, p, mano) {
    this.t += dt;
    const lugar = p?.lugar ?? LUGARES[0];
    // Walk to the next place instead of jumping there.
    const k = 1 - Math.exp(-dt * 7);
    this.d += (lugar.d - this.d) * k;
    this.giro += (lugar.giro - this.giro) * k;
    this.cancha.position.z = -this.d;
    this.cancha.rotation.y = (this.giro * Math.PI) / 180;

    const bola = p ? p.pelota : mano && enMano(mano);
    if (bola && p?.fase !== 'vuelo' && p?.fase !== 'cae') bola.x *= this.angosto;
    this.bola.visible = this.sombra.visible = !!bola;
    if (bola) {
      this.bola.position.set(bola.x, bola.y, bola.z);
      if (p?.fase === 'vuelo' || p?.fase === 'cae') this.bola.rotation.x += dt * 9;
      else this.bola.rotation.set(0.35, 0.5 + bola.x * 1.5, 0.25);
      this.sombra.position.set(bola.x, 0.012, bola.z);
      this.sombra.scale.setScalar(1 + bola.y * 0.25);
    }
    this.susManos(dt, p, mano, bola);

    this.refugio.visible = !!p && (p.fase === 'aviso' || p.fase === 'manotazo');
    if (this.refugio.visible) {
      const s = enMano({ x: -p.lado * 0.95, y: 0 });
      this.refugio.position.set(s.x * this.angosto, s.y, s.z);
      this.refugio.material.color.set(p.aSalvo() ? '#8dff9d' : '#fff3cf');
      this.refugio.scale.setScalar(1 + Math.sin(this.t * 11) * 0.06);
    }

    const suya = bola && { x: bola.x, y: bola.y, z: bola.z - RIVAL_Z };
    this.puesto.visible = !!p || !mano; // alone while practising
    this.rival.defender(dt, this.t, p, suya);

    this.red = Math.max(0, this.red - dt * 1.7);
    const onda = Math.sin(this.red * 14) * this.red;
    this.hilos.scale.set(1 - onda * 0.18, 1 + onda * 0.28, 1 - onda * 0.18);
    this.animo *= Math.exp(-dt * 0.7);
    this.publico.mover(this.t, this.animo);
    this.c.position.set(0, 1.66, 0);
    this.c.rotation.x = 0.045;
    this.ritmo.cuadro(() => this.r.render(this.s, this.c));
  }

  hacerMano(lado) {
    const g = new T.Group();
    const piel = mate(PIEL, { roughness: 0.62 });
    const palma = malla(new T.SphereGeometry(0.048, 18, 14), piel);
    palma.scale.set(0.5, 1.15, 1);
    g.add(palma);
    for (let i = 0; i < 4; i++) {
      const d = malla(
        new T.CapsuleGeometry(0.0125, 0.06, 5, 8),
        piel,
        -lado * 0.012,
        0.055 - i * 0.03,
        -0.055,
      );
      d.rotation.set(Math.PI / 2, 0, -lado * 0.3);
      g.add(d);
    }
    const pulgar = malla(
      new T.CapsuleGeometry(0.014, 0.045, 5, 8),
      piel,
      -lado * 0.018,
      0.05,
      0.02,
    );
    pulgar.rotation.z = lado * 0.7;
    g.add(pulgar);
    const brazo = malla(
      new T.CylinderGeometry(0.036, 0.055, 1, 16),
      mate(PIEL, { roughness: 0.62 }),
    );
    this.s.add(g, brazo);
    return { lado, g, brazo, p: V(lado * 0.2, 1.2, -0.8) };
  }

  /** The hands made with Blender, in place of the simple ones. */
  async mejorManos() {
    try {
      const [forma, tela] = await Promise.all([
        modelo(`${GENTE}/antebrazo`),
        telas(`${GENTE}/antebrazo`),
      ]);
      // Open hands with the thumb up: the right one has it at +x before it turns.
      const dedos = await Promise.all(this.manos.map((m) => laMano('abierta', m.lado, PIEL)));
      this.manos.forEach((m, i) => {
        this.s.remove(m.g, m.brazo);
        m.g = dedos[i];
        m.g.scale.setScalar(1.18);
        m.brazo = malla(forma.mallas.antebrazo, tela.clone());
        m.brazo.material.color.set(this.manga ?? PIEL);
        m.brazo.scale.setScalar(1.18);
        m.brazo.add((m.alto = m.brazo.clone(false))); // from the elbow to the shoulder
        m.alto.position.y = -0.42;
        m.alto.scale.setScalar(0.98);
        m.buena = true;
        this.s.add(m.g, m.brazo);
      });
    } catch {
      // The simple ones stay.
    }
  }

  /** Your hands hold the ball, push it up when you shoot, and wait with the palms open. */
  susManos(dt, p, mano, bola) {
    const conBola = !!bola && !['vuelo', 'cae', 'robada'].includes(p?.fase);
    for (const m of this.manos) {
      m.g.visible = m.brazo.visible = !!bola;
      if (!bola) continue;
      const tira = p?.fase === 'vuelo' && p.t - p.desde < 0.4;
      let va = V(m.lado * 0.24, 1.22, -0.72);
      if (conBola) va = V(bola.x + m.lado * (BOLA + 0.012), bola.y - 0.015, bola.z + 0.03);
      else if (tira) va = V(m.lado * 0.13, 1.98, -0.95);
      m.p.lerp(va, conBola ? 1 : Math.min(1, dt * 14));
      m.g.position.copy(m.p);
      const codo = V(m.lado * 0.34 + m.p.x * 0.5, 0.98, -0.12);
      // Once the ball is in the air the elbows come forward, away from the eyes.
      if (m.buena) codo.lerp(V(m.lado * 0.4, 1.5, -0.66), T.MathUtils.smoothstep(m.p.y, 1.45, 1.9));
      const largo = codo.clone().sub(m.p);
      if (m.buena) {
        this.agarrar(m, conBola, largo.normalize());
        continue;
      }
      m.brazo.scale.y = largo.length();
      m.brazo.position.copy(m.p).addScaledVector(largo, 0.5);
      m.brazo.quaternion.setFromUnitVectors(V(0, -1, 0), largo.normalize());
    }
  }

  /** Palm to the ball and fingers forward; with nothing to hold, palms to the front. */
  agarrar(m, conBola, atras) {
    const palma = conBola ? V(-m.lado, 0.12, -0.15) : V(-m.lado * 0.35, 0.2, -1);
    const dedos = (conBola ? V(-m.lado * 0.1, 0.5, -0.86) : V(-m.lado * 0.12, 1, -0.1)).normalize();
    palma.addScaledVector(dedos, -palma.dot(dedos)).normalize();
    m.g.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(dedos.clone().cross(palma), dedos, palma),
    );
    if (conBola) m.g.position.addScaledVector(dedos, -0.065).addScaledVector(palma, -0.016);
    m.brazo.position.copy(m.g.position);
    m.brazo.quaternion.setFromUnitVectors(V(0, -1, 0), atras);
    const codo = m.p.clone().addScaledVector(atras, 0.5);
    const hombro = V(m.lado * 0.24, 1.3, 0.05)
      .sub(codo)
      .normalize();
    m.alto.quaternion
      .setFromUnitVectors(V(0, -1, 0), hombro)
      .premultiply(m.brazo.quaternion.clone().invert());
  }

  luces() {
    const s = this.s;
    const cielo = lienzo(16, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#27406f');
      g.addColorStop(0.42, '#8d6f9c');
      g.addColorStop(0.62, '#f0a06a');
      g.addColorStop(1, '#ffd39a');
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
    });
    s.background = cielo;
    s.add(new T.HemisphereLight('#ffe3cf', '#6a5a72', 1.7));
    // From behind the player, so the defender's face is lit.
    const sol = new T.DirectionalLight('#ffe0b5', 2.3);
    sol.position.set(4, 7, 5);
    sol.target.position.set(0, 0, -3);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1536, 1536);
    Object.assign(sol.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, far: 25 });
    sol.shadow.bias = -0.0006;
    // The lights of the court, from behind the hoop: they draw the edges of whoever is under it.
    const borde = new T.DirectionalLight('#9db8ff', 1.5);
    borde.position.set(-4, 5, -7);
    s.add(sol, sol.target, borde);
  }

  /** The hoop is over the origin of the court; the baseline is behind it. */
  piso() {
    const piso = suelo(20.4, 20, 1.6, { color: '#2f858c', roughness: 0.82, tinte: '#e6e2e6' });
    piso.position.z = CERCO + 10;
    this.cancha.add(piso);
    piso.pintar(`${CARPETA}/piso-1.webp`, `${CARPETA}/asfalto-1.webp`).catch(() => null);
  }

  /** The block around: the wire, what is behind it in the photograph, and the neighbours. */
  barrio() {
    const g = this.cancha;
    const foto = fotografia(FOTO);
    const casas = [
      [0, 0],
      [0.2, 0],
      [0.2, 0.46],
      [2, 1],
      [4.4, 0.1],
      [4.4, 50],
    ];
    const calle = [
      [0, 0],
      [10.8, 0],
      [10.8, 50],
    ];
    for (const t of [
      telon(casas, 60, 0, 0, CERCO),
      telon(calle, 60, Math.PI / 2, -10.2, 8),
      telon(calle, 60, -Math.PI / 2, 10.2, 8),
    ]) {
      const m = new T.Mesh(pintada(t, '#8d7f8e'), foto);
      m.renderOrder = 9; // only the dots that nothing covers get drawn
      m.frustumCulled = false;
      g.add(m);
    }
    revelar(foto, '/assets/basquet/modelos/barrio-1.webp').catch(() => null);
    this.publico = new Publico({
      filas: [
        [CERCO - 0.65, 0.46, 1],
        [CERCO - 1.45, 0.9, 0.9],
      ],
      n: 24,
      paso: 0.74,
      tinte: [0.95, 0.8, 0.72],
    });
    this.publico.traer().catch(() => null);
    g.add(this.publico.m);

    const alambre = lienzo(256, 256, (x, w, h) => {
      x.strokeStyle = '#c9d4d8b0';
      x.lineWidth = 5;
      for (let i = -h; i < w; i += 64) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i + h, h);
        x.moveTo(i + h, 0);
        x.lineTo(i, h);
        x.stroke();
      }
    });
    alambre.wrapS = alambre.wrapT = T.RepeatWrapping;
    alambre.repeat.set(36, 6.4);
    const cerco = new T.MeshBasicMaterial({
      map: alambre,
      transparent: true,
      opacity: 0.75,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const postes = new T.Group();
    const poste = mate('#3f5f59', { roughness: 0.45 });
    for (const [x, z, giro] of [
      [0, CERCO + 0.1, 0],
      [-10.1, CERCO + 10, Math.PI / 2],
      [10.1, CERCO + 10, Math.PI / 2],
    ]) {
      const c = new T.Mesh(new T.PlaneGeometry(20.2, 3.6), cerco);
      c.position.set(x, 1.8, z);
      c.rotation.y = giro;
      c.renderOrder = 10;
      g.add(c);
      const palo = (largo, px, py, pz, eje) => {
        const m = malla(new T.CylinderGeometry(0.04, 0.04, largo, 10), poste, px, py, pz);
        if (eje) m.rotation[eje] = Math.PI / 2;
        m.castShadow = false;
        postes.add(m);
      };
      for (let i = -10; i <= 10; i += 4) palo(3.65, giro ? x : i, 1.83, giro ? z + i : z);
      palo(20.2, x, 3.6, z, giro ? 'x' : 'z');
    }
    fundir(postes);
    g.add(postes);
    // The advertisers, hanging from the wire behind the hoop.
    const poner = (this.poner = carteles('basquet'));
    g.add(
      poner(0, 3, -2.9, 1.15, -3.9, 0, [2.3, -1.6, 1.2]),
      poner(1, 3, 2.9, 1.15, -3.9, 0, [2.3, 1.6, 1.2]),
    );
  }

  tablero() {
    const g = this.cancha;
    const vidrio = lienzo(720, 420, (x, w, h) => {
      x.fillStyle = '#fbf7ea';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = '#c8322b';
      x.lineWidth = 22;
      x.strokeRect(11, 11, w - 22, h - 22);
      x.lineWidth = 14;
      x.strokeRect(w / 2 - 118, h - 236, 236, 180);
    });
    const cara = mate('#fff', { map: vidrio, roughness: 0.5 });
    const canto = mate('#d8d2c0');
    g.add(
      malla(
        new T.BoxGeometry(1.8, 1.05, 0.05),
        [canto, canto, canto, canto, cara, canto],
        0,
        3.43,
        -0.4,
      ),
    );
    const fierro = mate('#27406f', { roughness: 0.5 });
    g.add(malla(new T.CylinderGeometry(0.09, 0.11, 3.5, 20), fierro, 0, 1.75, -1.5));
    const brazo = malla(new T.BoxGeometry(0.12, 0.12, 1.15), fierro, 0, 3.4, -0.98);
    g.add(brazo);
    const aro = malla(
      new T.TorusGeometry(ARO.r, 0.017, 12, 48).rotateX(Math.PI / 2),
      mate('#ff5a1f', { emissive: '#ff4a10', emissiveIntensity: 0.35 }),
      0,
      ARO.y,
      0,
    );
    g.add(aro, malla(new T.BoxGeometry(0.12, 0.05, 0.17), mate('#ff5a1f'), 0, ARO.y - 0.01, -0.3));

    // The net: threads crossing from the ring to a narrower mouth.
    const pts = [];
    const n = 12;
    const punto = (i, j) => {
      const r = ARO.r * (1 - 0.13 * j);
      const a = ((i + (j % 2) / 2) / n) * Math.PI * 2;
      return V(Math.cos(a) * r, -j * 0.105, Math.sin(a) * r);
    };
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < n; i++) {
        const otra = j % 2 ? i + 1 : i - 1;
        pts.push(punto(i, j), punto(i, j + 1), punto(i, j), punto(otra, j + 1));
      }
    }
    this.hilos = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(pts),
      new T.LineBasicMaterial({ color: '#ffffff' }),
    );
    this.hilos.position.y = ARO.y;
    g.add(this.hilos);
  }
}
