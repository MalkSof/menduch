// The neighbourhood pitch, seen by whoever heads the ball (from in front of the goal) or by whoever
// saves (from behind it, with their gloves in front). With two people on one screen, both at once.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { FUTBOLISTAS, Futbolista, guante } from './futbolistas.js';
import { ALTO, CABEZA, GUANTES_Z, MEDIO, otro } from './partido.js';

const PELOTA = 0.13;
const YO = 4; // how the one who plays here is dressed
const CIELO = '#9fd3ee';
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const grados = (r) => (r * 180) / Math.PI;

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    r.setScissorTest(true);
    const s = (this.s = new T.Scene());
    s.background = new T.Color(CIELO);
    s.fog = new T.Fog(CIELO, 24, 60);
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
    this.tribuna(this.fondos.arco, -6.2);
    // Between the posts and the keeper, where nothing covers them, and at each side of the goal.
    this.fondos.arco.add(
      poner(0, 2.15, -1.5, 0.62, -2.7),
      poner(1, 2.15, 1.5, 0.62, -2.7),
      poner(1, 3, -5, 0.6, -2.7),
      poner(0, 3, 5, 0.6, -2.7),
    );
    this.tribuna(this.fondos.medio, 15);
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
    this.gente = { yo: new Futbolista(FUTBOLISTAS[YO]), rival: null };
    s.add(this.gente.yo.g);
    this.vestir(0);
    this.medir();
    addEventListener('resize', () => this.medir());
  }
  medir() {
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.r.setSize(innerWidth, innerHeight, false);
  }
  vestir(i) {
    if (this.quien === i) return;
    this.quien = i;
    if (this.gente.rival) this.s.remove(this.gente.rival.g);
    this.gente.rival = new Futbolista(FUTBOLISTAS[i]);
    this.s.add(this.gente.rival.g);
  }

  // -------------------------------------------------------------- the place
  luces() {
    const sol = new T.DirectionalLight('#fff3d6', 2.5);
    sol.position.set(-6, 11, 7);
    sol.target.position.set(0, 0, 3);
    sol.castShadow = true;
    sol.shadow.mapSize.set(1536, 1536);
    Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 8, bottom: -7, near: 1, far: 30 });
    sol.shadow.bias = -0.0006;
    this.s.add(new T.HemisphereLight('#e4f4ff', '#5d7a3c', 1.5), sol, sol.target);
  }
  pasto() {
    const dibujo = lienzo(1024, 2048, (x, w, h) => {
      for (let i = 0; i < 16; i++) {
        x.fillStyle = i % 2 ? '#4f9a3c' : '#5aa845';
        x.fillRect(0, (i * h) / 16, w, h / 16 + 1);
      }
      for (let i = 0; i < 26_000; i++) {
        x.fillStyle = i % 3 ? '#2f6b2414' : '#d7f0a518';
        x.fillRect((i * 397) % w, (i * 1213 + (i % 11) * 71) % h, 2, 5);
      }
    });
    const suelo = malla(
      new T.PlaneGeometry(16, 32).rotateX(-Math.PI / 2),
      mate('#fff', { map: dibujo, roughness: 1 }),
      0,
      0,
      6,
    );
    const lejos = malla(
      new T.PlaneGeometry(120, 120).rotateX(-Math.PI / 2),
      mate('#4b8f3a', { roughness: 1 }),
      0,
      -0.02,
      0,
    );
    this.s.add(suelo, lejos);
    const cal = new T.MeshBasicMaterial({ color: '#f4f7ec', transparent: true, opacity: 0.85 });
    const raya = (ancho, largo, x, z) => {
      const m = new T.Mesh(new T.PlaneGeometry(ancho, largo).rotateX(-Math.PI / 2), cal);
      m.position.set(x, 0.006, z);
      this.s.add(m);
    };
    raya(15, 0.09, 0, 0);
    raya(7.4, 0.09, 0, 3);
    raya(0.09, 3, -3.7, 1.5);
    raya(0.09, 3, 3.7, 1.5);
    raya(13, 0.09, 0, 8.6);
    raya(0.09, 8.6, -6.5, 4.3);
    raya(0.09, 8.6, 6.5, 4.3);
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
  /** Neighbours on the steps, and the neighbourhood behind them. `z`: where; they look at the goal area. */
  tribuna(grupo, z) {
    const hacia = z < 0 ? 1 : -1;
    const barrio = lienzo(2048, 512, (x, w, h) => {
      const casas = ['#e9c7a0', '#d98f6c', '#f0e2c4', '#a9c2c9', '#e3b04b', '#c9765a'];
      for (let i = 0, a = 0; a < w; i++) {
        const an = 110 + ((i * 53) % 90);
        const al = 130 + ((i * 97) % 190);
        x.fillStyle = casas[i % casas.length];
        x.fillRect(a, h - al, an - 6, al);
        x.fillStyle = '#3d556699';
        for (let y = h - al + 22; y < h - 40; y += 52)
          for (let v = a + 16; v < a + an - 36; v += 42) x.fillRect(v, y, 20, 28);
        a += an;
      }
      for (let i = 0; i < 22; i++) {
        x.fillStyle = i % 2 ? '#3f7f3a' : '#356f38';
        x.beginPath();
        x.arc(i * 97 + 30, h - 40, 52 + ((i * 31) % 26), 0, Math.PI * 2);
        x.fill();
      }
    });
    const fondo = new T.Mesh(
      new T.PlaneGeometry(52, 11),
      new T.MeshBasicMaterial({ map: barrio, transparent: true }),
    );
    fondo.position.set(0, 4.6, z - hacia * 9);
    if (hacia < 0) fondo.rotation.y = Math.PI;
    grupo.add(fondo);

    const filas = 3;
    const porFila = 24;
    const n = filas * porFila;
    for (let f = 0; f < filas; f++) {
      grupo.add(
        malla(
          new T.BoxGeometry(17, 0.5 * (f + 1), 0.9),
          mate(f % 2 ? '#c9ccc4' : '#b9beb6'),
          0,
          0.25 * (f + 1),
          z - hacia * f * 0.9,
        ),
      );
    }
    const cuerpo = new T.InstancedMesh(new T.CapsuleGeometry(0.19, 0.42, 6, 14), mate('#fff'), n);
    const cabeza = new T.InstancedMesh(new T.SphereGeometry(0.13, 18, 14), mate('#fff'), n);
    const ropa = ['#d5362c', '#f2b92f', '#2a6fb0', '#f4f1e6', '#1f7a5c', '#8f3a91', '#3b4252'];
    const piel = ['#d8a27d', '#b97f58', '#e2b08e', '#8d5a3c'];
    const lugares = [];
    for (let i = 0; i < n; i++) {
      const f = Math.floor(i / porFila);
      const u = (i % porFila) / (porFila - 1) - 0.5;
      lugares.push([u * 15.6 + f * 0.2, 0.5 * (f + 1) + 0.36, z - hacia * f * 0.9, i * 1.7]);
      cuerpo.setColorAt(i, new T.Color(ropa[(i * 5) % ropa.length]));
      cabeza.setColorAt(i, new T.Color(piel[(i * 3) % piel.length]));
    }
    cuerpo.frustumCulled = cabeza.frustumCulled = false;
    grupo.add(cuerpo, cabeza);
    (this.publico ??= []).push({ grupo, cuerpo, cabeza, lugares });
  }
  pelota() {
    const f = (1 + Math.sqrt(5)) / 2;
    const largo = Math.hypot(1, f);
    const puntas = [];
    for (const a of [-1, 1]) for (const b of [-f, f]) puntas.push([0, a, b], [a, b, 0], [b, 0, a]);
    const cuero = lienzo(512, 256, (x, w, h) => {
      const d = x.createImageData(w, h);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const [fi, te] = [(i / w) * Math.PI * 2, (j / h) * Math.PI];
          const p = [Math.cos(fi) * Math.sin(te), Math.cos(te), Math.sin(fi) * Math.sin(te)];
          const cerca = puntas
            .map((q) => (p[0] * q[0] + p[1] * q[1] + p[2] * q[2]) / largo)
            .toSorted((m, n) => n - m);
          // Black around each corner, and a seam halfway between two.
          let c = 250;
          if (cerca[0] > 0.93) c = 28;
          else if (cerca[0] - cerca[1] < 0.03) c = 170;
          d.data.set([c, c, c + 4, 255], (j * w + i) * 4);
        }
      }
      x.putImageData(d, 0, 0);
    });
    this.bola = malla(
      new T.SphereGeometry(PELOTA, 36, 24),
      mate('#fff', { map: cuero, roughness: 0.5 }),
    );
    this.s.add(this.bola);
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
    for (const v of vistas) {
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
    const m = new T.Matrix4();
    for (const { cuerpo, cabeza, lugares } of this.publico) {
      lugares.forEach(([x, y, z, f], i) => {
        const salta = Math.abs(Math.sin(t * (3 + (i % 3)) + f)) * (0.015 + this.animo * 0.3);
        cuerpo.setMatrixAt(i, m.makeTranslation(x, y + salta, z));
        cabeza.setMatrixAt(i, m.makeTranslation(x, y + 0.52 + salta, z));
      });
      cuerpo.instanceMatrix.needsUpdate = cabeza.instanceMatrix.needsUpdate = true;
    }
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
    const color = FUTBOLISTAS[de === 'yo' ? YO : this.quien].manga;
    this.propios.forEach((g, i) => {
      g.position.set(gs[i].x, gs[i].y, GUANTES_Z);
      // Backs of the hands to the player; they tilt outwards with the arms.
      const medio = (gs[0].x + gs[1].x) / 2;
      g.rotation.z = lim(-(gs[i].x - medio * 0.4) * 0.35, -1, 1);
      g.children[0].material.color.set(color);
      // Until the ball comes, they let see who is about to head it.
      g.traverse(({ material }) => {
        if (!material) return;
        material.transparent = !vuela && p.fase !== 'resultado';
        material.opacity = material.transparent ? 0.6 : 1;
      });
    });
  }
}
