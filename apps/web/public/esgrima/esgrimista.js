// The fencers: the people of the ping pong club in other clothes, with a sword in their hand. As
// there, hands and feet are told where to go and the joints follow.
// Built facing +z, one unit per metre; the sword hand is at -x.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { vestir } from '../comun/gente.js';
import { Persona } from '../ping-pong/persona.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { ARRIBA, PUNTA } from './espada.js';
import { ACOSTADA } from './duelo.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

const chaqueta = (color, cruz) => (x, w, h) => {
  x.fillStyle = '#f3efe4';
  x.fillRect(0, 0, w, h);
  x.fillStyle = '#d9d2c0';
  for (let i = 0; i < 5; i++) x.fillRect(w * 0.2, h * (0.12 + i * 0.17), w * 0.6, 3);
  x.fillStyle = color;
  x.fillRect(w / 2 - 4, 0, 8, h);
  // The sash.
  x.beginPath();
  x.moveTo(w * 0.2, 0);
  x.lineTo(w * 0.31, 0);
  x.lineTo(w * (cruz ? 0.31 : 0.8), h);
  x.lineTo(w * (cruz ? 0.2 : 0.69), h);
  x.fill();
};
export const ESGRIMISTAS = [
  {
    // El Grumete
    modelo: 'grumete',
    talla: 0.9,
    ancho: 0.92,
    piel: '#c98f66',
    pelo: '#3a1f10',
    peinado: 'rulos',
    vincha: '#b3273a',
    pantalon: '#4a3322',
    largo: true,
    zapas: '#2a1a10',
    manga: '#f3efe4',
    espada: 'alfanje',
    remera(x, w, h) {
      for (let i = 0; i < 9; i++) {
        x.fillStyle = i % 2 ? '#b3273a' : '#f3efe4';
        x.fillRect(0, (i * h) / 9, w, h / 9 + 1);
      }
    },
  },
  {
    // La Mosquetera
    modelo: 'mosquetera',
    talla: 0.98,
    ancho: 0.94,
    cadera: 1.06,
    piel: '#e0ac86',
    pelo: '#7a2f14',
    peinado: 'jopo',
    aros: true,
    labios: '#b3344a',
    sombrero: true,
    pantalon: '#3b2a4a',
    largo: true,
    zapas: '#24160e',
    manga: '#f3efe4',
    mangaLarga: true,
    espada: 'ropera',
    remera(x, w, h) {
      x.fillStyle = '#2c4f9e';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#e8b23a';
      x.fillRect(w * 0.2, 0, 10, h);
      x.fillRect(w * 0.8 - 10, 0, 10, h);
      x.fillStyle = '#f3efe4';
      x.fillRect(w / 2 - 16, h * 0.16, 32, h * 0.56);
      x.fillRect(w / 2 - 80, h * 0.32, 160, h * 0.12);
    },
  },
  {
    // El Maestro
    modelo: 'maestro',
    talla: 1.04,
    ancho: 1.06,
    piel: '#d79c78',
    pelo: '#8d8780',
    peinado: 'pelado',
    bigote: true,
    pantalon: '#f3efe4',
    largo: true,
    zapas: '#22242c',
    manga: '#22242c',
    mangaLarga: true,
    espada: 'florete',
    remera(x, w, h) {
      x.fillStyle = '#22242c';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#e8b23a';
      for (let i = 0; i < 5; i++) {
        for (const l of [-1, 1]) {
          x.beginPath();
          x.arc(w / 2 + l * 46, h * (0.14 + i * 0.17), 11, 0, 7);
          x.fill();
        }
      }
      x.fillRect(w / 2 - 3, 0, 6, h);
    },
  },
  {
    // Un amigo
    modelo: 'verde',
    talla: 1,
    ancho: 1,
    piel: '#d8a27d',
    pelo: '#4a2a16',
    peinado: 'jopo',
    pantalon: '#f3efe4',
    largo: true,
    zapas: '#24365f',
    manga: '#f3efe4',
    mangaLarga: true,
    espada: 'ropera',
    remera: chaqueta('#2a8f7a'),
  },
  {
    // Vos, visto desde enfrente
    modelo: 'punzo',
    talla: 1,
    ancho: 1,
    piel: '#cf9770',
    pelo: '#1d1410',
    peinado: 'jopo',
    pantalon: '#f3efe4',
    largo: true,
    zapas: '#b3273a',
    manga: '#f3efe4',
    mangaLarga: true,
    espada: 'ropera',
    remera: chaqueta('#b3273a'),
  },
];

const acero = mate('#f2f5fa', { metalness: 1, roughness: 0.24 });
const oro = mate('#edb840', { metalness: 1, roughness: 0.3 });
const taza = oro.clone();
taza.side = T.DoubleSide;
/** What the swords reflect: the lamps, the walls and the floor of the hall. */
export function pulir(r) {
  const sala = lienzo(256, 128, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    for (const [k, c] of [
      [0, '#6a5244'],
      [0.3, '#b98a7a'],
      [0.5, '#8a5a44'],
      [0.62, '#4a2c1c'],
      [1, '#a8744a'],
    ])
      g.addColorStop(k, c);
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.fillStyle = '#fff';
    for (let i = 0; i < 6; i++) x.fillRect(12 + i * 43, 14 + (i % 2) * 22, 15, 20);
  });
  sala.mapping = T.EquirectangularReflectionMapping;
  const p = new T.PMREMGenerator(r);
  const { texture } = p.fromEquirectangular(sala);
  for (const m of [acero, oro, taza]) {
    Object.assign(m, { envMap: texture, envMapIntensity: 1.7 }).needsUpdate = true;
  }
  p.dispose();
  sala.dispose();
}

/** A sword along +y, held at the origin. */
export function espada(tipo = 'ropera', largo = 0.86) {
  const g = new T.Group();
  const ancho = tipo === 'alfanje' ? 0.034 : tipo === 'florete' ? 0.011 : 0.02;
  const f = new T.Shape();
  if (tipo === 'alfanje') {
    f.moveTo(-ancho * 0.6, 0);
    f.quadraticCurveTo(-ancho * 1.3, largo * 0.6, ancho * 1.5, largo);
    f.quadraticCurveTo(ancho * 1.5, largo * 0.6, ancho * 0.7, 0);
  } else {
    f.moveTo(-ancho, 0);
    f.lineTo(-ancho * 0.7, largo * 0.93);
    f.lineTo(0, largo);
    f.lineTo(ancho * 0.7, largo * 0.93);
    f.lineTo(ancho, 0);
  }
  const hoja = new T.ExtrudeGeometry(f, {
    depth: 0.004,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
    curveSegments: 16,
  });
  hoja.translate(0, 0.07, -0.002);
  g.add(malla(hoja, acero));
  g.add(malla(new T.CylinderGeometry(0.014, 0.016, 0.13, 14), mate('#6d1d2a'), 0, -0.015, 0));
  g.add(malla(new T.SphereGeometry(0.022, 16, 12), oro, 0, -0.09, 0));
  if (tipo === 'florete') {
    const media = new T.SphereGeometry(0.06, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.42);
    g.add(malla(media, taza, 0, 0.02, 0));
  } else {
    const cruz = malla(new T.CapsuleGeometry(0.0095, 0.19, 6, 12), oro, 0, 0.06, 0);
    cruz.rotation.z = Math.PI / 2;
    const arco = malla(new T.TorusGeometry(0.068, 0.006, 8, 24, Math.PI), oro, 0, -0.014, 0);
    arco.rotation.set(0, Math.PI / 2, -Math.PI / 2);
    g.add(cruz, arco);
  }
  return g;
}

/** Where the hand goes and where the blade points: [hand, tip]. */
const POSES = {
  parada: [V(-0.2, 1.12, 0.4), V(0.12, 1, 0.12)],
  acostada: [V(-0.34, 1.5, 0.36), V(1, 0.06, 0.12)],
  // Getting ready for each attack, and its end.
  arriba: [V(-0.16, 1.72, -0.02), V(0.1, 0.75, -0.65)],
  arribaFin: [V(-0.04, 1.2, 0.5), V(0.02, 0.05, 1)],
  costado: [V(-0.6, 1.3, 0.06), V(-0.92, 0.3, -0.2)],
  costadoFin: [V(0.1, 1.2, 0.5), V(0.6, 0.1, 0.8)],
  punta: [V(-0.36, 1.12, -0.08), V(0.1, 0.12, 1)],
  puntaFin: [V(-0.08, 1.3, 0.54), V(0.05, 0.05, 1)],
  abierto: [V(-0.58, 0.86, 0), V(-0.75, -0.5, 0.25)],
};
const nombrePose = (tipo) => (tipo === ARRIBA ? 'arriba' : tipo === PUNTA ? 'punta' : 'costado');
const BAJADA = 0.17; // seconds the blade takes to come down

export class Esgrimista extends Persona {
  constructor(p) {
    super(p);
    this.g.remove(this.suya);
    this.suya = espada(p.espada);
    this.g.add(this.suya);
    this.mano = V(-0.2, 1.12, 0.4);
    this.punta = V(0, 1, 0);
    this.inclina = 0;
    if (p.sombrero) this.ponerSombrero();
  }

  ponerSombrero() {
    const fieltro = mate('#2b1d3a', { roughness: 0.95, side: T.DoubleSide });
    const s = new T.Group();
    const ala = malla(new T.CylinderGeometry(0.21, 0.2, 0.012, 40), fieltro);
    // One side turned up, as musketeers wore it.
    const q = ala.geometry.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i);
      q.setY(i, q.getY(i) + (x > 0 ? x * x * 2.4 : x * x * 0.5));
    }
    ala.geometry.computeVertexNormals();
    s.add(ala);
    s.add(malla(new T.CylinderGeometry(0.088, 0.118, 0.1, 32), fieltro, 0, 0.05, 0));
    s.add(malla(new T.CylinderGeometry(0.115, 0.12, 0.022, 32), mate('#e8b23a'), 0, 0.018, 0));
    const pluma = mate('#f3efe4', { roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      const b = malla(new T.SphereGeometry(0.034 - 0.018 * u, 12, 8), pluma);
      b.position.set(0.11 + u * 0.05, 0.05 + Math.sin(u * 2.6) * 0.1, 0.05 - u * 0.24);
      b.scale.set(0.5, 0.8, 1.2);
      s.add(b);
    }
    s.position.set(0, 0.215, -0.012);
    s.rotation.set(-0.16, 0, 0.05);
    this.cabeza.add(s);
  }

  vestirse() {
    return vestir(this, this.p.modelo);
  }
  /** What the face says while they attack, get hurt, are open or win. */
  gestos(dt, v) {
    let a = { boca: 0.1, enojo: 0.5, pena: 0, ojos: 0.85 };
    if (v.festeja) a = { boca: 1, enojo: 0, pena: 0, ojos: 0.8 };
    else if (v.tocado < 0.7) a = { boca: 0.8, enojo: 0, pena: 1, ojos: 0.3 };
    else if (v.abierto) a = { boca: 0.4, enojo: 0, pena: 0.8, ojos: 1 };
    else if (v.golpe || v.paso?.hace < 0.3) a = { boca: 0.7, enojo: 1, pena: 0, ojos: 0.9 };
    this.buena?.seguir(dt, a);
  }

  /**
   * `v.guardia`, `v.abierto`; `v.golpe`: the attack under way { tipo, falta, dura } in seconds;
   * `v.paso`: { tipo, hace } the last one that arrived; `v.tocado`, `v.freno`: seconds since they
   * were hit or stopped; `v.festeja`; `v.hoja`: where the blade points if a person moves it.
   */
  mover(dt, t, v) {
    const k = (n) => 1 - Math.exp(-dt * n);
    const respira = Math.sin(t * 2.6);
    let [mano, punta] = POSES[v.guardia === ACOSTADA ? 'acostada' : 'parada'];
    let veloz = 11;
    let avance = 0;
    let torsion = 0.25;
    if (v.hoja) {
      // A person's sword: it points where the phone does and the hand goes along.
      punta = V(-v.hoja.x, v.hoja.z, v.hoja.y);
      mano = V(-0.2 - punta.x * 0.24, 1.36 - Math.max(0, punta.y) * 0.24, 0.4);
      veloz = 30;
    }
    if (v.abierto) {
      [mano, punta] = POSES.abierto;
      if (v.hoja) punta = V(-v.hoja.x, v.hoja.z, v.hoja.y);
      veloz = 14;
      avance = -0.12;
      torsion = -0.45;
    }
    if (v.golpe && !v.hoja) {
      const n = nombrePose(v.golpe.tipo);
      const baja = v.golpe.falta < BAJADA;
      [mano, punta] = POSES[baja ? `${n}Fin` : n];
      veloz = baja ? 22 : 9;
      avance = baja ? 0.42 : -0.1;
      torsion = baja ? 0.55 : -0.5;
    } else if (v.paso?.hace < 0.22) {
      if (!v.hoja) [mano, punta] = POSES[`${nombrePose(v.paso.tipo)}Fin`];
      veloz = 24;
      avance = 0.42;
      torsion = 0.55;
    }
    if (v.festeja) {
      mano = V(-0.3, 1.78, 0.1);
      punta = V(-0.1, 1, 0);
      veloz = 7;
      avance = 0;
    }
    const duele = v.tocado < 0.7 ? Math.sin(Math.PI * (v.tocado / 0.7) ** 0.5) : 0;
    const freno = v.freno < 0.35 ? Math.sin((Math.PI * v.freno) / 0.35) : 0;

    this.g.position.z += (avance - duele * 0.3 - freno * 0.1 - this.g.position.z) * k(16);
    this.torsion += (torsion - this.torsion) * k(12);
    this.inclina += (avance * 0.5 - duele * 0.4 - freno * 0.16 - this.inclina) * k(16);
    this.x = Math.sin(t * 0.9) * 0.05;

    const cadera = V(this.x, 0.76 + respira * 0.006 - Math.max(0, avance) * 0.14, 0);
    this.torso.position.copy(cadera);
    this.torso.rotation.set(0.06 + this.inclina, this.torsion, 0, 'YXZ');
    this.torso.updateMatrix();
    this.caminar(dt, cadera, 0);
    this.mirar(dt, t, {}, this.p.talla);
    if (duele > 0) this.cabeza.rotation.x -= duele * 0.35;

    this.mano.lerp(V(this.x, respira * 0.008).add(mano), k(veloz));
    this.punta.lerp(punta.clone().normalize(), k(veloz));
    if (this.punta.lengthSq() < 0.01) this.punta.set(0.1, 0.1, 1);
    const dir = this.punta.clone().normalize();
    const [der, izq] = this.brazos;
    der.mano.copy(this.mano);
    // The free arm stays back, for balance.
    izq.mano.lerp(V(this.x + 0.42, 1.2 + respira * 0.01, -0.22), k(8));
    this.estirar(der, V(-0.7, -0.8, -0.3));
    this.estirar(izq, V(0.5, -0.9, -0.2));

    // The flat of the blade faces whoever is in front.
    const frente = V(0.05, 0.1, 1);
    if (Math.abs(dir.z) > 0.9) frente.set(1, 0, 0);
    frente.addScaledVector(dir, -frente.dot(dir)).normalize();
    const cruz = dir.clone().cross(frente);
    this.suya.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(cruz, dir, frente));
    this.suya.position.copy(der.mano);
    der.puno.quaternion.copy(this.suya.quaternion);
    this.gestos(dt, v);
  }
}
