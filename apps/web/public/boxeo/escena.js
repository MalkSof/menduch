// What the boxer sees: the club's ring, the rival in front and their own gloves.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { BOXEADORES, Boxeador, guante } from './boxeador.js';

const LADO = 2.7; // half of the ring
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const REPOSO = { I: { x: -0.7, y: 0.9 }, D: { x: 0.7, y: 0.9 } };
const GUARDIA = { I: { x: -0.4, y: 0.25 }, D: { x: 0.4, y: 0.25 } };

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    this.s = new T.Scene();
    this.s.background = new T.Color('#0f1d2e');
    this.s.fog = new T.Fog('#0f1d2e', 6, 13);
    this.c = new T.PerspectiveCamera(50, 1, 0.05, 40);
    this.s.add(this.c);
    this.t = 0;
    this.sacude = 0;
    this.lugar = new T.Group();
    this.s.add(this.lugar);
    this.salon();
    this.ring();
    this.mios = {};
    for (const k of ['I', 'D']) {
      const lado = k === 'I' ? -1 : 1;
      const g = guante('#c8322b', -lado);
      const brazo = malla(
        new T.CylinderGeometry(0.042, 0.06, 0.4, 20),
        mate('#cf9770'),
        0,
        0,
        -0.29,
      );
      brazo.rotation.x = Math.PI / 2;
      g.add(brazo);
      g.traverse((m) => (m.castShadow = false));
      g.scale.setScalar(0.74);
      this.c.add(g);
      this.mios[k] = { g, lado, t: -9, fuerza: 0, x: REPOSO[k].x, y: REPOSO[k].y };
    }
    this.chispas = this.hacerChispas();
    this.vestir(0);
    this.medir();
    addEventListener('resize', () => this.medir());
  }
  medir() {
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.r.setSize(innerWidth, innerHeight, false);
    const a = innerWidth / innerHeight;
    this.c.aspect = a;
    this.poner.acomodar(a);
    this.c.fov = a < 0.8 ? 62 : 50;
    this.atras = a < 0.8 ? 0.25 : 0;
    this.c.updateProjectionMatrix();
  }
  vestir(i) {
    if (this.quien === i) return;
    this.quien = i;
    this.lugar.clear();
    this.rival = new Boxeador(BOXEADORES[i]);
    this.lugar.add(this.rival.g);
  }

  salon() {
    const { s } = this;
    s.add(new T.HemisphereLight('#dfeaff', '#5a4630', 1.25));
    const foco = new T.SpotLight('#fff1cf', 60, 12, 0.75, 0.6, 1.6);
    foco.position.set(0.5, 5, 1.6);
    foco.target.position.set(0, 0.8, 0);
    foco.castShadow = true;
    foco.shadow.mapSize.set(1024, 1024);
    foco.shadow.bias = -0.0005;
    const cara = new T.DirectionalLight('#ffe9c9', 1.1);
    cara.position.set(-1, 2.4, 4);
    s.add(foco, foco.target, cara);

    const fondo = lienzo(2048, 640, (x, w, h) => {
      x.fillStyle = '#e9d7ae';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#1b4468';
      x.fillRect(0, h * 0.6, w, h);
      x.fillStyle = '#c8322b';
      x.fillRect(0, h * 0.585, w, 10);
      x.textAlign = 'center';
      // Faint: the match writes its messages over it.
      x.fillStyle = '#cfb98a';
      x.font = '78px "Alfa Slab One", Georgia, serif';
      x.fillText('CLUB MENDUCH', w * 0.32, 250);
      x.fillText('BOXEO', w * 0.67, 250);
    });
    const pared = malla(new T.PlaneGeometry(14, 5.4), mate('#fff', { map: fondo }), 0, 2.1, -5.4);
    s.add(pared);
    // The advertisers, on the wall at each side of the rival.
    const poner = (this.poner = carteles('boxeo'));
    s.add(
      poner(0, 2.6, -2.5, 2.1, -5.3, 0, [2.6, 0, 3.7]),
      poner(1, 2.6, 2.5, 2.1, -5.3, 0, [2.6, 0, 2.85]),
    );
    for (const l of [-1, 1]) {
      const p = malla(new T.PlaneGeometry(12, 5.4), mate('#1b4468'), l * 6.6, 2.1, 0);
      p.rotation.y = -l * (Math.PI / 2);
      s.add(p);
    }
    s.add(malla(new T.PlaneGeometry(16, 14).rotateX(-Math.PI / 2), mate('#4a3524'), 0, -0.6, 0));

    // The neighbours, on their chairs behind the ropes.
    const n = 34;
    const cuerpo = new T.InstancedMesh(new T.CapsuleGeometry(0.17, 0.42, 6, 14), mate('#fff'), n);
    const cabeza = new T.InstancedMesh(new T.SphereGeometry(0.115, 18, 14), mate('#fff'), n);
    const ropa = ['#c8322b', '#f2b92f', '#2a6fb0', '#e9e2d0', '#1f7a5c', '#8f3a91', '#3b4252'];
    const piel = ['#d8a27d', '#b97f58', '#e2b08e', '#8d5a3c'];
    this.gente = { cuerpo, cabeza, lugares: [] };
    for (let i = 0; i < n; i++) {
      const fila = i % 2;
      const u = Math.floor(i / 2) / (n / 2 - 1) - 0.5;
      this.gente.lugares.push([
        u * 9.6 + fila * 0.28,
        0.12 + fila * 0.3,
        -3.7 - fila * 0.75,
        i * 1.7,
      ]);
      cuerpo.setColorAt(i, new T.Color(ropa[(i * 5) % ropa.length]));
      cabeza.setColorAt(i, new T.Color(piel[(i * 3) % piel.length]));
    }
    cuerpo.frustumCulled = cabeza.frustumCulled = false;
    s.add(cuerpo, cabeza);
    this.animo = 0;
  }

  ring() {
    const { s } = this;
    const lona = lienzo(1024, 1024, (x, w) => {
      x.fillStyle = '#cfd9de';
      x.fillRect(0, 0, w, w);
      x.strokeStyle = '#1b446833';
      x.lineWidth = 60;
      x.strokeRect(30, 30, w - 60, w - 60);
      x.translate(w / 2, w / 2);
      x.fillStyle = '#1b4468';
      x.beginPath();
      x.arc(0, 0, 190, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#f6ecd2';
      x.textAlign = 'center';
      x.font = '58px "Alfa Slab One", Georgia, serif';
      x.fillText('MENDUCH', 0, 20);
    });
    const base = mate('#1b4468');
    const arriba = mate('#fff', { map: lona, roughness: 0.9 });
    s.add(
      malla(
        new T.BoxGeometry(LADO * 2 + 0.7, 0.6, LADO * 2 + 0.7),
        [base, base, arriba, base, base, base],
        0,
        -0.3,
        0,
      ),
    );
    const palo = new T.CylinderGeometry(0.05, 0.05, 1.5, 18);
    for (const x of [-LADO, LADO]) {
      s.add(malla(palo, mate(x < 0 ? '#c8322b' : '#2a6fb0', { roughness: 0.4 }), x, 0.72, -LADO));
      s.add(
        malla(
          new T.BoxGeometry(0.2, 1.05, 0.2),
          mate(x < 0 ? '#c8322b' : '#2a6fb0'),
          x * 0.965,
          0.85,
          -LADO * 0.965,
        ),
      );
    }
    ['#c8322b', '#f6ecd2', '#2a6fb0'].forEach((color, i) => {
      const y = 0.5 + i * 0.4;
      const soga = mate(color, { roughness: 0.5 });
      const atras = malla(new T.CylinderGeometry(0.022, 0.022, LADO * 2, 12), soga, 0, y, -LADO);
      atras.rotation.z = Math.PI / 2;
      s.add(atras);
      for (const x of [-LADO, LADO]) {
        const l = malla(new T.CylinderGeometry(0.022, 0.022, LADO * 2, 12), soga, x, y, 0);
        l.rotation.x = Math.PI / 2;
        s.add(l);
      }
    });
  }

  hacerChispas() {
    const estrella = lienzo(256, 256, (x) => {
      x.translate(128, 128);
      for (const [r, color] of [
        [122, '#ffd23f'],
        [78, '#fffbe6'],
      ]) {
        x.fillStyle = color;
        x.beginPath();
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          const q = i % 2 ? r * 0.48 : r * (0.8 + ((i * 7) % 5) * 0.05);
          x.lineTo(Math.cos(a) * q, Math.sin(a) * q);
        }
        x.fill();
      }
    });
    const m = new T.Sprite(
      new T.SpriteMaterial({ map: estrella, transparent: true, depthTest: false, fog: false }),
    );
    m.visible = false;
    this.s.add(m);
    return m;
  }

  // -------------------------------------------------------------- what happens
  tirar(mano, fuerza) {
    Object.assign(this.mios[mano], { t: this.t, fuerza });
  }
  /** `que`: 'metido', 'bloqueado', 'recibido' or 'tapado'. */
  impacto(que, { mano, fuerza = 0.5 }) {
    const lado = mano === 'I' ? -1 : 1;
    if (que === 'metido') {
      this.rival.recibir(this.t, lado, fuerza);
      this.animo = Math.min(1, this.animo + 0.3 + fuerza * 0.4);
      const alto = 1.52 * BOXEADORES[this.quien].talla;
      this.chispas.position.set(lado * 0.07, alto, 0.35);
      this.chispa = { t: this.t, tam: 0.3 + fuerza * 0.35 };
    } else if (que === 'recibido') this.sacude = 1;
    else this.sacude = Math.max(this.sacude, 0.3);
  }

  /** `p`: the match or null. `puesto`: where the player's hands are, or null. */
  dibujar(dt, p, { manos, tapado, ladea, fin }) {
    this.t += dt;
    const { t } = this;
    const r = p?.rival;
    const k = r ? lim((p.t - r.desde) / (r.hasta - r.desde), 0, 1) : 0;
    this.rival.mover(dt, t, {
      estado: p && p.fase !== 'descanso' ? r.estado : 'abierto',
      mano: r?.mano,
      real: fin ? null : p?.otro?.manos,
      ladea: lim(p?.otro?.ladea ?? 0, -1, 1),
      k,
      caido: fin === 'ko-rival',
      festeja: fin === 'ko-yo' || fin === 'perdi',
    });

    this.sacude *= Math.exp(-dt * 7);
    const q = this.sacude;
    const cae = fin === 'ko-yo' ? 1 : 0;
    this.suelo = (this.suelo ?? 0) + (cae - (this.suelo ?? 0)) * Math.min(1, dt * 3);
    this.lado =
      (this.lado ?? 0) +
      (lim(ladea ?? 0, -1, 1) * 0.3 * Math.min(1, this.c.aspect) - (this.lado ?? 0)) *
        Math.min(1, dt * 12);
    this.c.position.set(
      this.lado + Math.sin(t * 41) * q * 0.05,
      1.5 + Math.sin(t * 2.1) * 0.008 + Math.sin(t * 37) * q * 0.04 - this.suelo * 1.1,
      1.38 + this.atras + q * 0.12,
    );
    this.c.rotation.set(
      -0.06 + q * 0.1 + this.suelo * 0.4,
      -this.lado * 0.35,
      q * 0.09 + this.suelo * 0.5,
      'YXZ',
    );

    for (const m of ['I', 'D']) this.guantes(this.mios[m], m, dt, p, manos?.[m], tapado);
    this.efectos(dt);
    this.r.render(this.s, this.c);
  }
  guantes(m, k, dt, p, real, tapado) {
    const { t } = this;
    m.g.visible = !!p;
    const va = real ?? (tapado ? GUARDIA : REPOSO)[k];
    const e = Math.min(1, dt * 16);
    // A hand never crosses to the other side of the view, or nobody knows whose it is.
    const x = m.lado * lim(m.lado * va.x, 0.22, 1.15);
    m.x += (x - m.x) * e;
    m.y += (lim(va.y, -0.35, 1.5) - m.y) * e;
    const u = (t - m.t) / 0.3;
    const sale = u < 1 ? Math.sin(Math.min(1, u) ** 0.6 * Math.PI) : 0;
    const angosto = Math.min(1, this.c.aspect);
    const cerca = tapado ? 0.06 : 0;
    m.g.position.set(
      (m.x * 0.3 * (1 - sale) + m.lado * 0.05 * sale) * (0.55 + 0.45 * angosto),
      (-0.09 - m.y * 0.16) * (1 - sale) - 0.02 * sale + Math.sin(t * 5 + m.lado) * 0.004,
      -0.56 + cerca - sale * (0.42 + m.fuerza * 0.12),
    );
    // Knuckles to the rival, tilted up while waiting.
    m.g.rotation.set(-0.95 * (1 - sale), Math.PI + m.lado * 0.3 * (1 - sale), 0, 'YXZ');
  }
  efectos(dt) {
    const { chispas, chispa, t } = this;
    const u = chispa ? (t - chispa.t) / 0.22 : 1;
    chispas.visible = u < 1;
    if (u < 1) {
      chispas.scale.setScalar(chispa.tam * (0.5 + u * 0.8));
      chispas.material.opacity = 1 - u * u;
      chispas.material.rotation = chispa.t * 7;
    }
    this.animo *= Math.exp(-dt * 0.8);
    const m = new T.Matrix4();
    this.gente.lugares.forEach(([x, y, z, f], i) => {
      const salta = Math.abs(Math.sin(t * (3 + (i % 3)) + f)) * (0.015 + this.animo * 0.16);
      this.gente.cuerpo.setMatrixAt(i, m.makeTranslation(x, y + salta, z));
      this.gente.cabeza.setMatrixAt(i, m.makeTranslation(x, y + 0.5 + salta, z + 0.02));
    });
    this.gente.cuerpo.instanceMatrix.needsUpdate = true;
    this.gente.cabeza.instanceMatrix.needsUpdate = true;
  }
}
