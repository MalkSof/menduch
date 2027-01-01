// What you see: the hall, the rival, your sword and the sparks. The hall is one photograph made in
// Blender (apps/web/scripts/graficos/salones.py) over the walls and the floor.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { antebrazo, entrar, laMano } from '../comun/gente.js';
import { cuarto } from '../comun/lugar.js';
import { Ritmo } from '../comun/ritmo.js';
import { PARADA, otro } from './duelo.js';
import { ESGRIMISTAS, Esgrimista, espada, pulir } from './esgrimista.js';

const OJOS = 1.34; // how far from the middle each one's eyes are
const CUERPO = 0.98; // and their body, as the other sees it
const AL_FRENTE = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
const HOJA = new T.Vector3(0, 1, 0);
const ESTELA = 14;

/** One end of the strip: who stands there, their sword seen from their eyes, and those eyes. */
class Puesto {
  constructor(quien) {
    this.g = new T.Group();
    this.c = new T.PerspectiveCamera(50, 1, 0.05, 40);
    this.mia = espada('ropera', 0.74);
    this.quien = new T.Group();
    this.quien.rotation.y = Math.PI;
    this.quien.position.z = CUERPO;
    this.giro = new T.Quaternion();
    this.meta = new T.Quaternion();
    this.mano = new T.Vector3(0.2, 1.2, OJOS - 0.95);
    this.punta = new T.Vector3(0, 1, 0);
    this.marca = { paso: { t: -9, tipo: 1 }, tocado: -9, freno: -9 };
    this.g.add(this.quien, this.mia, this.c);
    this.hacerEstela();
    this.hacerGuia();
    this.vestir(quien);
    void this.agarrar();
  }

  vestir(quien) {
    this.quien.clear();
    const persona = (this.persona = new Esgrimista(ESGRIMISTAS[quien]));
    void entrar(persona.vestirse(), () => this.persona === persona && this.quien.add(persona.g));
  }
  /** Their own hand on the sword, in a glove, and the sleeve. */
  async agarrar() {
    try {
      const [mano, manga] = await Promise.all([laMano('puno', 1, '#7a4a2b'), antebrazo('#c8322b')]);
      this.mia.add(mano);
      manga.scale.set(1.35, 1.2, 1.35);
      this.manga = manga;
      this.g.add(manga);
    } catch {
      // The sword alone, as before.
    }
  }

  /** The mark of where the sword has to be to stop what is coming. */
  hacerGuia() {
    this.guia = new T.Mesh(
      new T.CapsuleGeometry(0.045, 0.72, 8, 20),
      new T.MeshBasicMaterial({
        color: '#ffd76a',
        transparent: true,
        opacity: 0.4,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.guia.renderOrder = 5;
    this.guia.visible = false;
    this.g.add(this.guia);
  }
  hacerEstela() {
    this.pasos = [];
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(ESTELA * 6), 3));
    geo.setAttribute('color', new T.BufferAttribute(new Float32Array(ESTELA * 6), 3));
    const indice = [];
    for (let i = 0; i < ESTELA - 1; i++) {
      const a = i * 2;
      indice.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(indice);
    this.estela = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        blending: T.AdditiveBlending,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    );
    this.estela.frustumCulled = false;
    this.g.add(this.estela);
  }

  encuadrar(aspecto) {
    this.c.aspect = aspecto;
    this.c.fov = 50 + Math.max(0, 1.1 - aspecto) * 26;
    this.c.updateProjectionMatrix();
  }

  /** `m`: { q } from a phone, or { hoja } when only the tip is known. */
  mover(dt, t, m, guardia) {
    if (m.q) {
      this.meta.set(m.q.x, m.q.y, m.q.z, m.q.w).premultiply(AL_FRENTE);
    } else {
      const { x, y, z } = m.hoja;
      this.meta.setFromUnitVectors(HOJA, new T.Vector3(x, z, -y).normalize());
    }
    this.giro.slerp(this.meta, 1 - Math.exp(-dt * 34));
    const p = this.punta.copy(HOJA).applyQuaternion(this.giro);
    const ataca = t - this.marca.paso.t;
    const va = ataca < 0.36 ? Math.sin((Math.PI * ataca) / 0.36) : 0;
    const frena = t - this.marca.freno;
    const rebota = frena < 0.3 ? Math.sin((Math.PI * frena) / 0.3) : 0;
    // The hand balances the blade, so the sword stays in view wherever it points.
    this.mano.set(
      0.19 * (1 - Math.abs(p.x)) - p.x * 0.4,
      1.36 - Math.max(-0.4, p.y) * 0.3,
      OJOS - 0.92 - va * 0.5 + rebota * 0.14,
    );
    this.mia.position.lerp(this.mano, 1 - Math.exp(-dt * 26));
    this.mia.quaternion.copy(this.giro);
    if (this.manga) {
      const codo = new T.Vector3(0.3 + this.mia.position.x * 0.4, 1.02, this.mia.position.z + 0.5);
      this.manga.position.copy(this.mia.position);
      this.manga.quaternion.setFromUnitVectors(
        new T.Vector3(0, -1, 0),
        codo.sub(this.mia.position).normalize(),
      );
    }

    const duele = t - this.marca.tocado;
    const golpe = duele < 0.5 ? (1 - duele / 0.5) * 0.05 : 0;
    this.c.position.set(
      Math.sin(t * 71) * golpe,
      1.6 + Math.sin(t * 1.7) * 0.006 + Math.cos(t * 83) * golpe,
      OJOS - va * 0.16,
    );
    this.c.rotation.set(-0.19, 0, Math.sin(t * 60) * golpe * 0.6);
    this.dejarEstela(t, p);

    this.guia.visible = !!guardia;
    if (guardia) {
      const parada = guardia.pide === PARADA;
      this.guia.position.set(parada ? 0.17 : 0, parada ? 1.45 : 1.6, OJOS - 0.95);
      this.guia.rotation.z = parada ? 0 : Math.PI / 2;
      this.guia.material.color.set(guardia.bien ? '#3ddc84' : '#ffd76a');
      this.guia.material.opacity = guardia.bien ? 0.55 : 0.4 + Math.sin(t * 14) * 0.15;
    }
  }

  dejarEstela(t, p) {
    const { x, y, z } = this.mia.position;
    this.pasos.unshift([
      t,
      new T.Vector3(x, y, z).addScaledVector(p, 0.3),
      new T.Vector3(x, y, z).addScaledVector(p, 0.8),
    ]);
    this.pasos.length = Math.min(this.pasos.length, ESTELA);
    const pos = this.estela.geometry.attributes.position;
    const col = this.estela.geometry.attributes.color;
    for (let i = 0; i < ESTELA; i++) {
      const a = this.pasos[Math.min(i, this.pasos.length - 1)];
      const b = this.pasos[Math.min(i + 1, this.pasos.length - 1)];
      pos.setXYZ(i * 2, ...a[1]);
      pos.setXYZ(i * 2 + 1, ...a[2]);
      const v = a[0] > b[0] ? a[2].distanceTo(b[2]) / (a[0] - b[0]) : 0;
      const luz = Math.min(1, Math.max(0, (v - 2.5) / 5)) * Math.max(0, 1 - (t - a[0]) / 0.17);
      col.setXYZ(i * 2, 0.1 * luz, 0.14 * luz, 0.25 * luz);
      col.setXYZ(i * 2 + 1, 0.55 * luz, 0.7 * luz, luz);
    }
    pos.needsUpdate = col.needsUpdate = true;
  }

  /** What this person does, as the other sees it. */
  animar(dt, t, d, quien, m) {
    const f = d?.[quien];
    const humano = quien === 'yo' || !!d?.r.humano;
    const { paso, tocado, freno } = this.marca;
    this.persona.mover(dt, t, {
      guardia: f?.guardia ?? PARADA,
      abierto: !!d?.descubierto(quien) && !this.festeja,
      golpe: !humano && f?.golpe ? { tipo: f.golpe.tipo, falta: f.golpe.llega - d.t } : null,
      paso: { tipo: paso.tipo, hace: t - paso.t },
      tocado: t - tocado,
      freno: t - freno,
      festeja: this.festeja,
      hoja: humano && d ? m.hoja : null,
    });
  }
}

const CHISPAS = 46;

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
    s.background = new T.Color('#141b2e');
    pulir(r);
    this.sala();
    this.puestos = { yo: new Puesto(4), rival: new Puesto(0) };
    this.puestos.rival.g.rotation.y = Math.PI;
    s.add(this.puestos.yo.g, this.puestos.rival.g);
    this.vistas = ['yo'];
    this.chispas = Array.from({ length: CHISPAS }, () => {
      const m = new T.Mesh(
        new T.SphereGeometry(0.009, 6, 5),
        new T.MeshBasicMaterial({ color: '#ffd76a', transparent: true }),
      );
      m.visible = false;
      m.v = new T.Vector3();
      m.nace = -9;
      s.add(m);
      return m;
    });
    this.proxima = 0;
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

  chispear(z, color, n, fuerza) {
    for (let i = 0; i < n; i++) {
      const m = this.chispas[this.proxima++ % CHISPAS];
      m.position.set((Math.random() - 0.5) * 0.12, 1.42 + (Math.random() - 0.5) * 0.16, z);
      m.v.set(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5);
      m.v.multiplyScalar(fuerza * (0.5 + Math.random()));
      m.material.color.set(color);
      m.nace = this.t;
      m.visible = true;
    }
  }
  /** Something happened in the duel. */
  suceso(que, { quien, tipo } = {}) {
    const { yo, rival } = this.puestos;
    if (que === 'guardia') yo.festeja = rival.festeja = false;
    else if (que === 'golpe') this.puestos[quien].marca.paso = { t: this.t, tipo };
    else if (que === 'choque') {
      this.chispear(0, '#ffd76a', 22, 2.6);
      for (const p of quien ? [this.puestos[quien]] : [yo, rival]) p.marca.freno = this.t;
      if (quien)
        this.puestos[quien].marca.paso.t = Math.min(this.t - 0.1, this.puestos[quien].marca.paso.t);
    } else if (que === 'toque') {
      const p = this.puestos[otro(quien)];
      p.marca.tocado = this.t;
      if (this.t - this.puestos[quien].marca.paso.t > 0.6) {
        this.puestos[quien].marca.paso = { t: this.t, tipo };
      }
      this.chispear(quien === 'yo' ? -CUERPO + 0.2 : CUERPO - 0.2, '#ff7a5c', 16, 1.7);
    } else if (que === 'fin') this.puestos[quien].festeja = true;
  }

  /**
   * `d` is the duel, or null in the menu. `mandos`: each one's sword, { q } or { hoja }. `guias`:
   * the mark to show each one, { pide, bien } or nothing.
   */
  dibujar(dt, d, mandos, guias) {
    this.t += dt;
    for (const q of ['yo', 'rival']) this.puestos[q].mover(dt, this.t, mandos[q], guias[q]);
    for (const q of this.vistas) {
      this.puestos[otro(q)].animar(dt, this.t, d, otro(q), mandos[otro(q)]);
    }
    for (const m of this.chispas) {
      const edad = this.t - m.nace;
      m.visible = edad < 0.5;
      if (!m.visible) continue;
      m.v.y -= 5 * dt;
      m.position.addScaledVector(m.v, dt);
      m.material.opacity = 1 - edad / 0.5;
    }
    const n = this.vistas.length;
    const w = innerWidth / n;
    this.r.setScissorTest(n > 1);
    this.ritmo.cuadro(() =>
      this.vistas.forEach((v, i) => {
        this.cuarto.rotation.y = v === 'yo' ? 0 : Math.PI;
        const mio = this.puestos[v];
        const suyo = this.puestos[otro(v)];
        const guia = suyo.guia.visible;
        mio.quien.visible = suyo.mia.visible = suyo.estela.visible = suyo.guia.visible = false;
        mio.mia.visible = mio.estela.visible = suyo.quien.visible = true;
        if (mio.manga) mio.manga.visible = true;
        if (suyo.manga) suyo.manga.visible = false;
        this.r.setViewport(i * w, 0, w, innerHeight);
        this.r.setScissor(i * w, 0, w, innerHeight);
        this.r.render(this.s, mio.c);
        suyo.guia.visible = guia;
      }),
    );
  }

  sala() {
    const s = this.s;
    s.add(new T.HemisphereLight('#dfe8ff', '#6a4a35', 1.7));
    for (const z of [-3.2, 3.2]) {
      const cara = new T.DirectionalLight('#ffe3bd', 1.9);
      cara.position.set(z * 0.45, 1.7, z);
      s.add(cara);
    }
    const l = new T.SpotLight('#ffe9c4', 31, 14, 0.8, 0.6, 1.6);
    l.position.set(0.5, 4.8, 0);
    l.target.position.set(0, 0, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(1536, 1536);
    l.shadow.bias = -0.0004;
    l.shadow.radius = 5;
    s.add(l, l.target);

    this.cuarto = cuarto(
      [9.2, 5, 11.3],
      { ojo: [0, 1.6, OJOS], lon: [-62, 62], lat: [-50, 44] },
      '/assets/esgrima/modelos/sala-1.webp',
      '#4b2c2c',
      0.02,
    );
    s.add(this.cuarto);

    const poner = (this.poner = carteles('esgrima'));
    for (const lado of [-1, 1]) {
      // The advertisers, on the panelling under the cloths.
      for (const [i, x] of [-1.9, 1.9].entries()) {
        const angosta = [1.7, Math.sign(x) * 1.2, 1.15];
        s.add(
          poner(lado < 0 ? i : 1 - i, 2.2, x, 1.05, lado * 5.5, lado > 0 ? Math.PI : 0, angosta),
        );
      }
    }
  }
}
