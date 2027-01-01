// What you see: the playground, the hoop, the defender, and your hands with the ball. Everything is
// drawn here with simple shapes and painted canvases; there is nothing to download but three.js.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { JUGADORES, Jugador } from './jugadores.js';
import { ARO, BOLA, LUGARES, enMano } from './partido.js';

const RIVAL_Z = -1.55;
const PIEL = '#cf9770';
const V = (x, y, z) => new T.Vector3(x, y, z);

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    const s = (this.s = new T.Scene());
    s.fog = new T.Fog('#e39a6b', 22, 60);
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

    const cuero = lienzo(1024, 512, (x, w, h) => {
      x.fillStyle = '#d9702a';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#00000012';
      for (let i = 0; i < 5000; i++) x.fillRect((i * 397) % w, (i * 211 + (i % 7) * 31) % h, 2, 2);
      x.strokeStyle = '#2a1509';
      x.lineWidth = 9;
      x.beginPath();
      for (const v of [0, 0.25, 0.5, 0.75]) {
        x.moveTo(v * w + 4, 0);
        x.lineTo(v * w + 4, h);
      }
      x.moveTo(0, h / 2);
      x.lineTo(w, h / 2);
      x.stroke();
    });
    this.bola = malla(
      new T.SphereGeometry(BOLA, 36, 24),
      mate('#fff', { map: cuero, roughness: 0.7 }),
    );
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
    // Where the ball has to go to be safe.
    this.refugio = new T.Mesh(
      new T.RingGeometry(BOLA * 1.25, BOLA * 1.55, 40),
      new T.MeshBasicMaterial({ color: '#8dff9d', transparent: true, depthTest: false }),
    );
    this.refugio.renderOrder = 5;
    s.add(this.refugio);
    this.t = 0;
    this.red = 0;
    this.medir();
    addEventListener('resize', () => this.medir());
  }

  medir() {
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2));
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
    this.rival = new Jugador(JUGADORES[i]);
    this.puesto.add(this.rival.g);
  }
  /** Your sleeves, to know whose hands they are. */
  mangas(color = PIEL) {
    for (const m of this.manos) m.brazo.material.color.set(color);
  }
  enceste() {
    this.red = 1;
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
    this.c.position.set(0, 1.66, 0);
    this.c.rotation.x = 0.045;
    this.r.render(this.s, this.c);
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

  /** Your hands hold the ball, push it up when you shoot, and wait with the palms open. */
  susManos(dt, p, mano, bola) {
    const conBola = !!bola && !['vuelo', 'cae', 'robada'].includes(p?.fase);
    for (const m of this.manos) {
      m.g.visible = m.brazo.visible = !!bola;
      if (!bola) continue;
      let va = V(m.lado * 0.24, 1.22, -0.72);
      if (conBola) va = V(bola.x + m.lado * (BOLA + 0.012), bola.y - 0.015, bola.z + 0.03);
      else if (p.fase === 'vuelo' && p.t - p.desde < 0.4) va = V(m.lado * 0.13, 1.98, -0.95);
      m.p.lerp(va, conBola ? 1 : Math.min(1, dt * 14));
      m.g.position.copy(m.p);
      const codo = V(m.lado * 0.34 + m.p.x * 0.5, 0.98, -0.12);
      const largo = codo.clone().sub(m.p);
      m.brazo.scale.y = largo.length();
      m.brazo.position.copy(m.p).addScaledVector(largo, 0.5);
      m.brazo.quaternion.setFromUnitVectors(V(0, -1, 0), largo.normalize());
    }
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
    s.add(new T.HemisphereLight('#ffe6cc', '#6a5a72', 2));
    // From behind the player, so the defender's face is lit.
    const sol = new T.DirectionalLight('#ffe0b5', 2.3);
    sol.position.set(4, 7, 5);
    sol.target.position.set(0, 0, -3);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 25 });
    sol.shadow.bias = -0.0006;
    s.add(sol, sol.target);
  }

  /** The hoop is over the origin of the court; the baseline is behind it. */
  piso() {
    const m = 1024 / 16; // pixels per metre: 16 m wide, 16 m deep
    const pintado = lienzo(1024, 1024, (x, w, h) => {
      x.fillStyle = '#2f7f86';
      x.fillRect(0, 0, w, h);
      const cx = w / 2;
      const aro = 2.8 * m; // the hoop, from the top edge of the painting
      const fondo = aro - 1.2 * m;
      x.fillStyle = '#c9573a';
      x.beginPath();
      x.arc(cx, aro, 6.6 * m, 0, Math.PI);
      x.lineTo(cx - 6.6 * m, fondo);
      x.lineTo(cx + 6.6 * m, fondo);
      x.fill();
      x.fillStyle = '#f0b03f';
      x.fillRect(cx - 2.45 * m, fondo, 4.9 * m, 5.8 * m);
      x.strokeStyle = '#fff8e6';
      x.lineWidth = 5;
      x.strokeRect(cx - 2.45 * m, fondo, 4.9 * m, 5.8 * m);
      x.beginPath();
      x.arc(cx, fondo + 5.8 * m, 1.8 * m, 0, Math.PI);
      x.moveTo(cx + 6.6 * m, fondo);
      x.lineTo(cx + 6.6 * m, aro);
      x.arc(cx, aro, 6.6 * m, 0, Math.PI);
      x.lineTo(cx - 6.6 * m, fondo);
      x.moveTo(0, fondo);
      x.lineTo(w, fondo);
      x.stroke();
      x.fillStyle = '#0000000a';
      for (let i = 0; i < 9000; i++) x.fillRect((i * 397) % w, (i * 733 + (i % 11) * 57) % h, 3, 2);
    });
    const suelo = malla(
      new T.PlaneGeometry(16, 16).rotateX(-Math.PI / 2),
      mate('#fff', { map: pintado, roughness: 0.9 }),
      0,
      0,
      8 - 2.8,
    );
    const vereda = malla(
      new T.PlaneGeometry(90, 90).rotateX(-Math.PI / 2),
      mate('#8b8580'),
      0,
      -0.02,
      0,
    );
    this.cancha.add(suelo, vereda);
  }

  /** The block around: a fence, party walls with a mural, water tanks and trees. */
  barrio() {
    const g = this.cancha;
    const alambre = lienzo(256, 256, (x, w, h) => {
      x.strokeStyle = '#dfe6e6b0';
      x.lineWidth = 3;
      for (let i = -h; i < w; i += 32) {
        x.beginPath();
        x.moveTo(i, 0);
        x.lineTo(i + h, h);
        x.moveTo(i + h, 0);
        x.lineTo(i, h);
        x.stroke();
      }
    });
    alambre.wrapS = alambre.wrapT = T.RepeatWrapping;
    alambre.repeat.set(20, 4);
    const cerco = new T.MeshStandardMaterial({
      map: alambre,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    });
    const poste = mate('#4c6a63');
    for (const [x, z, giro] of [
      [0, -4, 0],
      [-10, 6, Math.PI / 2],
      [10, 6, Math.PI / 2],
    ]) {
      const c = new T.Mesh(new T.PlaneGeometry(20, 3.6), cerco);
      c.position.set(x, 1.8, z);
      c.rotation.y = giro;
      g.add(c);
      for (let i = -10; i <= 10; i += 4) {
        g.add(
          malla(
            new T.CylinderGeometry(0.045, 0.045, 3.7),
            poste,
            giro ? x : i,
            1.85,
            giro ? z + i : z,
          ),
        );
      }
    }
    const mural = lienzo(1536, 768, (x, w, h) => {
      x.fillStyle = '#efe0c2';
      x.fillRect(0, 0, w, h);
      x.fillStyle = '#e2664a';
      x.beginPath();
      x.arc(w * 0.5, h * 1.02, h * 0.78, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#f0b03f';
      x.beginPath();
      x.arc(w * 0.5, h * 1.02, h * 0.56, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#27406f';
      x.font = '76px "Alfa Slab One", Georgia, serif';
      x.textAlign = 'center';
      // To the sides: the backboard covers the middle.
      x.fillText('MENDUCH', w * 0.155, h * 0.17);
      x.fillText('BÁSQUET', w * 0.845, h * 0.17);
    });
    const casas = [
      [-17, 8, 7, '#c98b6b'],
      [-9.6, 6.5, 9, '#d9c39a'],
      [9.4, 7, 8, '#b9a7b8'],
      [17, 9, 10, '#caa07c'],
    ];
    for (const [x, ancho, alto, color] of casas) {
      const c = malla(new T.BoxGeometry(ancho, alto, 6), mate(color), x, alto / 2, -11);
      g.add(c);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < Math.floor(alto / 2.6); j++) {
          const luz = (i * 5 + j * 3 + Math.round(x)) % 4 === 0;
          const v = malla(
            new T.PlaneGeometry(0.9, 1.25),
            luz
              ? new T.MeshBasicMaterial({ color: '#ffd98a' })
              : mate('#3f4a63', { roughness: 0.3 }),
            x + (i - 1) * (ancho / 3.4),
            1.9 + j * 2.5,
            -7.97,
          );
          v.castShadow = false;
          g.add(v);
        }
      }
      g.add(
        malla(new T.CylinderGeometry(0.8, 0.8, 1.5, 20), mate('#e8e2d6'), x + 1.3, alto + 0.9, -10),
      );
    }
    const pared = [
      mate('#d8c7a4'),
      mate('#d8c7a4'),
      mate('#d8c7a4'),
      mate('#d8c7a4'),
      mate('#fff', { map: mural }),
      mate('#d8c7a4'),
    ];
    g.add(malla(new T.BoxGeometry(12.4, 6.2, 5), pared, 0, 3.1, -11));
    // The advertisers, hanging from the fence behind the hoop.
    const poner = (this.poner = carteles('basquet'));
    g.add(
      poner(0, 3, -2.9, 1.15, -3.9, 0, [2.3, -1.6, 1.2]),
      poner(1, 3, 2.9, 1.15, -3.9, 0, [2.3, 1.6, 1.2]),
    );
    // The sides and the back of the block, seen when shooting from a corner.
    for (const l of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const alto = 5 + ((i * 7 + (l > 0 ? 3 : 0)) % 5);
        g.add(
          malla(
            new T.BoxGeometry(6, alto, 7),
            mate(['#c98b6b', '#d9c39a', '#9fb0a6', '#caa07c'][(i + (l > 0 ? 2 : 0)) % 4]),
            l * 21,
            alto / 2,
            -4 + i * 7.2,
          ),
        );
      }
      for (const z of [-2, 4, 10]) {
        g.add(malla(new T.CylinderGeometry(0.13, 0.19, 2.6), mate('#6b4a35'), l * 13, 1.3, z));
        // Jacarandas in flower.
        for (const [dx, dy, r] of [
          [0, 3.6, 1.5],
          [0.9, 3.1, 1.05],
          [-0.9, 3.2, 1.1],
        ]) {
          g.add(
            malla(new T.IcosahedronGeometry(r, 2), mate('#8a6cc0'), l * 13 + dx, dy, z + dx * 0.4),
          );
        }
      }
    }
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
