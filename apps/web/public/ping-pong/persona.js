// The people at the table. Each one is a body with elbows and knees that reaches for the ball: the
// hands and feet are told where to go and the joints follow, so no animation is recorded anywhere.
// Built facing +z, one unit per metre; their right hand, the one with the paddle, is at -x.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { lienzo, malla, mate, paleta } from './piezas.js';

/** `remera` paints the shirt: the canvas goes round the body, its middle is the chest. */
export const PERSONAS = [
  {
    // El Pibe
    modelo: 'pibe',
    talla: 0.9,
    ancho: 0.9,
    piel: '#c98f66',
    pelo: '#2b1a10',
    peinado: 'rulos',
    pantalon: '#1c2740',
    medias: '#ffffff',
    zapas: '#e8e8e8',
    manga: '#74acdf',
    remera(x, w, h) {
      for (let i = 0; i < 14; i++) {
        x.fillStyle = i % 2 ? '#74acdf' : '#f7f7f2';
        x.fillRect((i * w) / 14, 0, w / 14 + 1, h);
      }
      x.fillStyle = '#1c2740';
      x.font = '150px "Alfa Slab One", Georgia, serif';
      x.fillText('10', w / 2, h * 0.52);
    },
  },
  {
    // La Tía Norma
    modelo: 'norma',
    talla: 0.94,
    ancho: 1.12,
    cadera: 1.16,
    piel: '#e2b08e',
    pelo: '#d5d0ca',
    peinado: 'rodete',
    lentes: '#7a1f3d',
    aros: true,
    labios: '#b3344a',
    pantalon: '#4d2352',
    largo: true,
    zapas: '#f3e9ee',
    manga: '#8f3a91',
    mangaLarga: true,
    remera(x, w, h) {
      x.fillStyle = '#8f3a91';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#f3dcef';
      x.fillRect(w / 2 - 4, 0, 8, h);
      x.fillRect(w * 0.3, 0, 12, h);
      x.fillRect(w * 0.7 - 12, 0, 12, h);
      x.beginPath();
      x.moveTo(w * 0.42, 0);
      x.lineTo(w * 0.58, 0);
      x.lineTo(w / 2, h * 0.3);
      x.fill();
    },
  },
  {
    // El Profe
    modelo: 'profe',
    talla: 1.04,
    ancho: 1.14,
    panza: 1.22,
    piel: '#d79c78',
    pelo: '#5b5450',
    peinado: 'pelado',
    bigote: true,
    vincha: '#c8322b',
    pantalon: '#1f5a46',
    medias: '#ffffff',
    zapas: '#2b2b2b',
    manga: '#f4f1e6',
    silbato: true,
    remera(x, w, h) {
      x.fillStyle = '#f4f1e6';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#1f5a46';
      x.fillRect(0, h * 0.44, w, 34);
      x.fillRect(w / 2 - 5, 0, 10, h * 0.24);
      x.fillStyle = '#c8322b';
      x.fillRect(0, h * 0.44 + 42, w, 12);
    },
  },
  {
    // Un amigo
    modelo: 'vecino',
    talla: 1,
    ancho: 1,
    piel: '#d8a27d',
    pelo: '#4a2a16',
    peinado: 'jopo',
    pantalon: '#24324f',
    medias: '#ffffff',
    zapas: '#c8322b',
    manga: '#f2b92f',
    remera(x, w, h) {
      x.fillStyle = '#f2b92f';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#24324f';
      x.fillRect(0, h * 0.4, w, 60);
    },
  },
  {
    // Vos, visto desde enfrente
    modelo: 'vos',
    talla: 1,
    ancho: 1,
    piel: '#cf9770',
    pelo: '#1d1410',
    peinado: 'jopo',
    pantalon: '#22262e',
    medias: '#ffffff',
    zapas: '#f4f1e6',
    manga: '#c8322b',
    remera(x, w, h) {
      x.fillStyle = '#c8322b';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff3cf';
      x.beginPath();
      x.moveTo(w * 0.24, 0);
      x.lineTo(w * 0.36, 0);
      x.lineTo(w * 0.76, h);
      x.lineTo(w * 0.64, h);
      x.fill();
    },
  },
];

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const EJE = V(0, 1, 0);
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const bola = (r) => new T.SphereGeometry(r, 20, 14);
const suave = (k) => k * k * (3 - 2 * k);

/** A limb from its joint upwards, thicker at one end, with round tips. */
function hueso(largo, r1, r2, mat) {
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6 - 1) * (Math.PI / 2);
    pts.push(new T.Vector2(Math.cos(a) * r1, Math.sin(a) * r1));
  }
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new T.Vector2(Math.cos(a) * r2, largo + Math.sin(a) * r2));
  }
  return malla(new T.LatheGeometry(pts, 18), mat);
}
function apuntar(m, desde, hasta) {
  m.position.copy(desde);
  m.quaternion.setFromUnitVectors(EJE, hasta.clone().sub(desde).normalize());
}
/** Where the elbow or the knee goes, bending towards `polo`. Brings `fin` closer if out of reach. */
function doblar(ini, fin, a, b, polo) {
  const d = fin.clone().sub(ini);
  const l = lim(d.length(), Math.abs(a - b) + 0.01, a + b - 0.004);
  d.normalize();
  fin.copy(ini).addScaledVector(d, l);
  const k = (a * a - b * b + l * l) / (2 * l);
  const lado = polo.clone().addScaledVector(d, -polo.dot(d)).normalize();
  return ini
    .clone()
    .addScaledVector(d, k)
    .addScaledVector(lado, Math.sqrt(Math.max(0, a * a - k * k)));
}

const BRAZO = [0.27, 0.25];
const PIERNA = [0.42, 0.42];
const CADERA = 0.86;

export class Persona {
  constructor(p) {
    this.p = p;
    this.g = new T.Group();
    this.g.scale.setScalar(p.talla);
    this.piel = mate(p.piel, { roughness: 0.62 });
    this.torso = new T.Group();
    this.g.add(this.torso);
    this.hacerTorso();
    this.hacerCabeza();
    const manga = mate(p.manga);
    this.brazos = [-1, 1].map((lado) => {
      const b = {
        hombro: V(lado * 0.175 * p.ancho, 0.44, 0),
        mano: V(lado * 0.3, 1, 0.3),
        alto: new T.Group(),
        bajo: hueso(BRAZO[1], 0.036, 0.027, p.mangaLarga ? manga : this.piel),
        puno: this.hacerMano(lado),
      };
      b.alto.add(hueso(BRAZO[0], 0.046, 0.036, p.mangaLarga ? manga : this.piel));
      if (!p.mangaLarga) {
        const corta = hueso(BRAZO[0] * 0.5, 0.061, 0.058, manga);
        b.alto.add(corta);
      } else b.alto.add(hueso(0.06, 0.053, 0.046, manga));
      this.g.add(b.alto, b.bajo, b.puno);
      return b;
    });
    this.suya = paleta('#c8322b');
    this.g.add(this.suya);
    const tela = mate(p.pantalon);
    const zapa = mate(p.zapas, { roughness: 0.6 });
    this.piernas = [-1, 1].map((lado) => {
      const l = {
        lado,
        pie: V(lado * 0.17, 0, 0),
        desde: V(),
        paso: 1,
        muslo: new T.Group(),
        canilla: new T.Group(),
        zapa: new T.Group(),
      };
      l.muslo.add(hueso(PIERNA[0], 0.085, 0.055, p.largo ? tela : this.piel));
      if (!p.largo) l.muslo.add(hueso(PIERNA[0] * 0.62, 0.098, 0.088, tela));
      l.canilla.add(
        hueso(
          PIERNA[1],
          p.largo ? 0.058 : 0.052,
          p.largo ? 0.05 : 0.034,
          p.largo ? tela : this.piel,
        ),
      );
      if (p.medias) {
        const m = hueso(0.13, 0.043, 0.038, mate(p.medias));
        m.position.y = PIERNA[1] - 0.14;
        l.canilla.add(m);
      }
      const punta = malla(new T.SphereGeometry(0.055, 18, 12), zapa, 0, 0.04, 0.07);
      punta.scale.set(0.9, 0.75, 1.75);
      const suela = malla(new T.BoxGeometry(0.085, 0.022, 0.2), mate('#f7f7f2'), 0, 0.011, 0.06);
      l.zapa.add(punta, suela);
      l.zapa.rotation.y = lado * 0.25;
      this.g.add(l.muslo, l.canilla, l.zapa);
      return l;
    });
    this.x = 0;
    this.vx = 0;
    this.alcance = 0.4;
    this.torsion = 0;
    this.mira = V(0, 1, 2);
  }

  hacerTorso() {
    const { p } = this;
    const c = p.cadera ?? 1;
    const z = p.panza ?? 1;
    // Half of the outline, from the hips to the neck: [radius, height over the hips].
    const perfil = [
      [0.001, -0.06],
      [0.1, -0.055],
      [0.155 * c, -0.02],
      [0.16 * c, 0.04],
      [0.15 * (c + z - 1), 0.12],
      [0.152 * z, 0.2],
      [0.165, 0.3],
      [0.178, 0.38],
      [0.17, 0.44],
      [0.135, 0.485],
      [0.08, 0.515],
      [0.052, 0.53],
    ].map(([r, y]) => new T.Vector2(r, y));
    const curva = new T.SplineCurve(perfil).getPoints(48);
    const tela = lienzo(1024, 512, (x, w, h) => {
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      p.remera(x, w, h);
      x.fillStyle = '#00000018';
      x.fillRect(0, h * 0.93, w, h * 0.07);
    });
    const t = malla(
      new T.LatheGeometry(curva, 48, Math.PI),
      new T.MeshStandardMaterial({ map: tela, roughness: 0.85 }),
    );
    t.scale.set(p.ancho, 1, 0.68);
    const short = malla(
      new T.SphereGeometry(0.168 * c * p.ancho, 28, 14, 0, Math.PI * 2, Math.PI * 0.42),
      mate(p.pantalon),
      0,
      0.02,
      0,
    );
    short.scale.z = 0.74;
    this.torso.add(
      t,
      short,
      malla(new T.CylinderGeometry(0.044, 0.054, 0.12, 20), this.piel, 0, 0.555, 0.004),
    );
    const cuello = malla(new T.TorusGeometry(0.06, 0.012, 10, 30), mate(p.manga), 0, 0.522, 0.003);
    cuello.rotation.x = Math.PI / 2 + 0.18;
    this.torso.add(cuello);
    if (p.silbato) {
      const soga = malla(
        new T.TorusGeometry(0.075, 0.0045, 8, 30, Math.PI),
        mate('#c8322b'),
        0,
        0.47,
        0.105,
      );
      soga.rotation.set(-0.35, 0, Math.PI);
      soga.scale.y = 1.7;
      this.torso.add(
        soga,
        malla(
          new T.SphereGeometry(0.017, 14, 10),
          mate('#f2c14b', { metalness: 0.6, roughness: 0.3 }),
          0,
          0.345,
          0.15,
        ),
      );
    }
  }

  hacerCabeza() {
    const { p, piel } = this;
    const c = (this.cabeza = new T.Group());
    c.position.set(0, 0.578, 0.014);
    c.scale.setScalar(1.12);
    this.torso.add(c);
    const add = (geo, mat, x, y, z, s) => {
      const m = malla(geo, mat, x, y, z);
      if (s) m.scale.set(...s);
      c.add(m);
      return m;
    };
    // The skull: narrower towards the chin and flatter in front.
    const craneo = new T.SphereGeometry(0.11, 48, 36);
    const q = craneo.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const y = q.getY(i) / 0.11;
      const abajo = Math.max(0, -y);
      q.setXYZ(
        i,
        q.getX(i) * (0.95 - 0.26 * abajo * abajo),
        q.getY(i) * 1.2,
        q.getZ(i) * (q.getZ(i) > 0 ? 0.95 - 0.06 * abajo : 1.02 - 0.22 * abajo),
      );
    }
    craneo.computeVertexNormals();
    add(craneo, piel, 0, 0.11, 0);
    const oscuro = mate('#1a1210', { roughness: 0.25 });
    const pelo = mate(p.pelo, { roughness: 0.9 });
    this.parpados = [];
    for (const l of [-1, 1]) {
      add(bola(0.024), piel, l * 0.104, 0.1, -0.006, [0.5, 1.15, 0.8]); // ear
      const ojo = new T.Group();
      ojo.position.set(l * 0.039, 0.122, 0.087);
      ojo.rotation.y = l * 0.28;
      const blanco = malla(bola(0.0205), mate('#fffdf6', { roughness: 0.3 }));
      blanco.scale.set(0.95, 1.12, 0.6);
      const iris = malla(bola(0.0115), mate('#4b2e1a', { roughness: 0.25 }), -l * 0.002, 0, 0.0085);
      iris.scale.z = 0.5;
      const pupila = malla(bola(0.0065), oscuro, -l * 0.002, 0, 0.0125);
      pupila.scale.z = 0.4;
      const brillo = malla(
        bola(0.0024),
        new T.MeshBasicMaterial({ color: '#fff' }),
        0.003,
        0.005,
        0.0155,
      );
      const parpado = malla(
        new T.SphereGeometry(0.0222, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        piel,
      );
      parpado.scale.set(0.98, 1.1, 0.68);
      ojo.add(blanco, iris, pupila, brillo, parpado);
      c.add(ojo);
      this.parpados.push(parpado);
      const ceja = add(new T.CapsuleGeometry(0.0052, 0.032, 6, 10), pelo, l * 0.041, 0.163, 0.096);
      ceja.rotation.set(0, l * 0.3, Math.PI / 2 - l * 0.13);
      add(
        bola(0.02),
        mate('#e0705a', { transparent: true, opacity: 0.22 }),
        l * 0.057,
        0.078,
        0.076,
        [1, 0.8, 0.35],
      ).castShadow = false;
    }
    add(bola(0.017), piel, 0, 0.092, 0.107, [0.95, 0.95, 1]);
    add(bola(0.012), piel, 0, 0.112, 0.102, [0.75, 1.7, 0.8]);
    const boca = add(
      new T.TorusGeometry(0.026, 0.0042, 8, 24, Math.PI * 0.72),
      mate(p.labios ?? '#8f4034'),
      0,
      0.071,
      0.09,
    );
    boca.rotation.set(0.12, 0, Math.PI + Math.PI * 0.14);
    if (p.bigote) {
      for (const l of [-1, 1]) {
        const b = add(new T.CapsuleGeometry(0.0095, 0.026, 6, 12), pelo, l * 0.018, 0.068, 0.106);
        b.rotation.set(0, l * 0.35, Math.PI / 2 - l * 0.32);
      }
    }
    if (p.lentes) {
      const marco = mate(p.lentes, { roughness: 0.3 });
      for (const l of [-1, 1]) {
        const m = add(
          new T.TorusGeometry(0.029, 0.0036, 10, 32),
          marco,
          l * 0.04,
          0.12,
          0.109,
          [1.08, 0.92, 1],
        );
        m.rotation.y = l * 0.16;
        const patilla = add(
          new T.CylinderGeometry(0.0028, 0.0028, 0.11, 8),
          marco,
          l * 0.088,
          0.123,
          0.052,
        );
        patilla.rotation.set(Math.PI / 2, 0, l * 0.28);
      }
      add(new T.CylinderGeometry(0.003, 0.003, 0.022, 8), marco, 0, 0.124, 0.113).rotation.z =
        Math.PI / 2;
    }
    if (p.aros)
      for (const l of [-1, 1])
        add(
          bola(0.0085),
          mate('#f2c14b', { metalness: 0.7, roughness: 0.25 }),
          l * 0.112,
          0.068,
          0,
        );
    if (p.vincha) {
      const v = add(
        new T.CylinderGeometry(0.0955, 0.103, 0.026, 40, 1, true),
        mate(p.vincha, { side: T.DoubleSide }),
        0,
        0.183,
        -0.004,
      );
      v.rotation.x = -0.12;
      v.scale.set(0.93, 1, 1.0);
    }
    this.hacerPelo(add, pelo);
  }

  hacerPelo(add, pelo) {
    const tipo = this.p.peinado;
    // A cap that follows the skull, open over the face.
    const casco = (r, baja, atras) => {
      const m = add(
        new T.SphereGeometry(r, 40, 20, 0, Math.PI * 2, 0, baja),
        pelo,
        0,
        0.112,
        -0.004,
        [0.97, 1.2, 1.03],
      );
      m.rotation.x = -atras;
    };
    if (tipo === 'pelado') {
      // Only what is left, around the back.
      const m = add(
        new T.SphereGeometry(
          0.115,
          40,
          20,
          Math.PI * 0.94,
          Math.PI * 1.12,
          Math.PI * 0.36,
          Math.PI * 0.27,
        ),
        pelo,
        0,
        0.11,
        -0.004,
        [0.97, 1.15, 1.02],
      );
      m.material = pelo.clone();
      m.material.side = T.DoubleSide;
      return;
    }
    casco(0.1155, 1.5, tipo === 'rodete' ? 0.3 : 0.52);
    if (tipo === 'rulos') {
      const n = 130;
      const rulos = new T.InstancedMesh(new T.SphereGeometry(0.021, 10, 8), pelo, n);
      rulos.castShadow = true;
      const m = new T.Matrix4();
      let k = 0;
      for (let i = 0; k < n && i < 400; i++) {
        // Points spread evenly over a sphere, keeping those where hair grows.
        const y = 1 - (i / 200) * 1.25;
        const a = i * 2.39996;
        const r = Math.sqrt(Math.max(0, 1 - y * y));
        const z = Math.sin(a) * r;
        if (y < -0.3) break;
        if (z > 0.15 && y < 0.62) continue;
        m.makeScale(1, 1, 1).setPosition(
          Math.cos(a) * r * 0.116,
          0.115 + y * 0.137,
          z * 0.118 - 0.004,
        );
        rulos.setMatrixAt(k++, m);
      }
      rulos.count = k;
      this.cabeza.add(rulos);
    } else if (tipo === 'rodete') {
      add(bola(0.05), pelo, 0, 0.262, -0.045, [1.05, 0.85, 1.05]);
      const aro = add(new T.TorusGeometry(0.031, 0.007, 8, 24), mate('#8f3a91'), 0, 0.235, -0.036);
      aro.rotation.x = Math.PI / 2 - 0.4;
      for (const l of [-1, 1]) {
        const onda = add(bola(0.04), pelo, l * 0.05, 0.2, 0.062, [1.35, 0.62, 0.8]);
        onda.rotation.z = -l * 0.5;
        add(bola(0.03), pelo, l * 0.099, 0.15, 0.012, [0.5, 1.4, 1]);
      }
    } else {
      // A quiff: locks combed up and to a side.
      for (let i = 0; i < 9; i++) {
        const u = i / 8 - 0.5;
        const mecha = add(
          new T.CapsuleGeometry(0.021, 0.05, 6, 12),
          pelo,
          u * 0.145,
          0.222 - u * u * 0.12,
          0.062 - u * u * 0.12,
        );
        mecha.rotation.set(0.85, 0, -0.5 - u * 0.9);
      }
      for (const l of [-1, 1]) add(bola(0.028), pelo, l * 0.1, 0.142, 0.004, [0.42, 1.5, 1]);
    }
  }

  hacerMano(lado) {
    const m = new T.Group();
    const palma = malla(new T.SphereGeometry(0.034, 18, 14), this.piel);
    palma.scale.set(0.85, 1.12, 0.95);
    m.add(palma);
    for (let i = 0; i < 4; i++) {
      const d = malla(
        new T.CapsuleGeometry(0.0095, 0.022, 5, 8),
        this.piel,
        lado * 0.004,
        0.021 - i * 0.0145,
        0.03,
      );
      d.rotation.z = Math.PI / 2;
      m.add(d);
    }
    const pulgar = malla(
      new T.CapsuleGeometry(0.0105, 0.026, 5, 8),
      this.piel,
      -lado * 0.022,
      0.026,
      0.014,
    );
    pulgar.rotation.z = lado * 0.5;
    m.add(pulgar);
    return m;
  }

  /**
   * `v.x`: where their paddle has to be. `v.bola`: the ball. `v.falta`: seconds until they have to
   * hit it. `v.saca`: they hold it. `v.golpe`: seconds since their last stroke.
   */
  mover(dt, t, v) {
    const e = this.p.talla;
    const k = (n) => Math.min(1, dt * n);
    // They stand beside the ball, not in front of it; right behind it only to serve.
    this.alcance += ((v.saca ? 0.02 : 0.34) - this.alcance) * k(6);
    const antes = this.x;
    this.x = (v.x + this.alcance) / e;
    this.vx += ((dt > 0 ? (this.x - antes) / dt : 0) - this.vx) * k(8);
    const apuro = lim(this.vx, -1.6, 1.6);

    // The stroke: back while the ball comes, through it, and the arm carries on across the body.
    let atras = v.falta < 0.42 && v.falta > 0 ? Math.sin(Math.PI * suave(1 - v.falta / 0.42)) : 0;
    if (v.falta < 0.42 && v.falta > 0.21) atras = suave((0.42 - v.falta) / 0.21);
    const sigue = v.golpe < 0.5 ? Math.sin(Math.PI * Math.min(1, v.golpe / 0.5) ** 0.7) : 0;
    this.torsion += (sigue * 0.75 - atras * 0.6 - this.torsion) * k(20);

    const respira = Math.sin(t * 2.4);
    const baja = 0.085 + Math.abs(apuro) * 0.02 + atras * 0.02 + respira * 0.004;
    const cadera = V(this.x, CADERA - baja, 0);
    this.torso.position.copy(cadera);
    this.torso.rotation.set(0.2 + sigue * 0.06, this.torsion, -apuro * 0.07, 'YXZ');
    this.torso.updateMatrix();

    this.caminar(dt, cadera, apuro);
    this.mirar(dt, t, v, e);

    // The hand with the paddle. `punta`: where the paddle's head points.
    const pelota = v.bola && V(v.bola.x / e, v.bola.y / e, v.bola.z / e);
    const punta = V(-0.45, 0.85, 0.3);
    const mano = V(this.x - 0.27, 0.98 + respira * 0.008, 0.33);
    if (atras > 0) {
      mano.lerp(V(this.x - 0.5, 0.93, 0), atras);
      punta.lerp(V(-0.9, 0.15, -0.35), atras);
    }
    if (pelota && v.falta < 0.14 && v.falta > -0.12) {
      // The last stretch goes straight to the ball.
      const u = suave(lim((0.14 - v.falta) / 0.12, 0, 1));
      punta.lerp(V(-0.8, 0.45, 0.3), u).normalize();
      mano.lerp(pelota.clone().addScaledVector(punta, -0.12 / e), u);
    }
    if (sigue > 0) {
      mano.lerp(V(this.x + 0.2, 1.13, 0.4), sigue);
      punta.lerp(V(0.85, 0.5, 0.2), sigue);
    }
    const [der, izq] = this.brazos;
    der.mano.lerp(mano, k(26));
    // The other hand: balances, or holds the ball to serve.
    const libre =
      v.saca && pelota
        ? V(pelota.x, 0.97 / e, pelota.z)
        : V(this.x + 0.3, 1.0 - respira * 0.008, 0.26 - sigue * 0.2);
    izq.mano.lerp(libre, k(12));
    this.estirar(der, V(-0.75, -0.75, -0.45));
    this.estirar(izq, V(0.75, -0.75, -0.45));

    // The paddle sits in the fist, its rubber towards the table.
    punta.normalize();
    const frente = V(0.12, 0, 1).addScaledVector(punta, -punta.z).normalize();
    const cruz = punta.clone().cross(frente).normalize();
    frente.crossVectors(cruz, punta);
    const giro = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().makeBasis(cruz, punta, frente),
    );
    this.suya.quaternion.slerp(giro, k(24));
    this.suya.position.copy(der.mano).add(V(0, 0.03, 0).applyQuaternion(this.suya.quaternion));
    der.puno.quaternion.copy(this.suya.quaternion);
  }

  estirar(b, polo) {
    const h = b.hombro.clone().applyMatrix4(this.torso.matrix);
    const codo = doblar(h, b.mano, BRAZO[0], BRAZO[1], polo);
    apuntar(b.alto, h, codo);
    apuntar(b.bajo, codo, b.mano);
    b.puno.position.copy(b.mano);
    b.puno.quaternion.copy(b.bajo.quaternion);
  }

  /** Feet stay where they are until the body has gone too far, and then take a step. */
  caminar(dt, cadera, apuro) {
    const [a, b] = this.piernas;
    for (const l of this.piernas) {
      const va = this.x + l.lado * 0.2 + apuro * 0.1;
      const quieta = (l === a ? b : a).paso >= 1;
      if (l.paso >= 1 && quieta && Math.abs(va - l.pie.x) > 0.07) {
        l.paso = 0;
        l.desde.copy(l.pie);
      }
      if (l.paso < 1) {
        l.paso = Math.min(1, l.paso + dt / 0.15);
        l.pie.x = l.desde.x + (va - l.desde.x) * suave(l.paso);
        l.pie.y = Math.sin(l.paso * Math.PI) * 0.05;
      }
      l.pie.x = lim(l.pie.x, this.x - 0.5, this.x + 0.5);
      const h = V(cadera.x + l.lado * 0.085, cadera.y - 0.02, 0);
      const tobillo = V(l.pie.x, l.pie.y + 0.075, -0.02);
      const rodilla = doblar(h, tobillo, PIERNA[0], PIERNA[1], V(l.lado * 0.25, 0, 1));
      apuntar(l.muslo, h, rodilla);
      apuntar(l.canilla, rodilla, tobillo);
      l.zapa.position.set(tobillo.x, tobillo.y - 0.075, -0.02);
    }
  }

  /** Eyes on the ball, and a blink now and then. */
  mirar(dt, t, v, e) {
    const a = v.bola ? V(v.bola.x / e, v.bola.y / e, v.bola.z / e) : V(this.x, 1.45, 3);
    this.mira.lerp(a, Math.min(1, dt * 10));
    const d = this.mira.clone().sub(V(this.x, 1.5, 0));
    const giro = lim(Math.atan2(d.x, Math.max(0.3, d.z)), -0.8, 0.8);
    const alto = lim(Math.atan2(-d.y, Math.hypot(d.x, d.z)), -0.3, 0.42);
    this.cabeza.rotation.set(alto - 0.2, giro - this.torsion, 0, 'YXZ');
    const cierra = (t * 0.31) % 1 > 0.965;
    for (const p of this.parpados) p.rotation.x = cierra ? 0.55 : -0.62;
  }
}
