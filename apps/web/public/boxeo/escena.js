// What the boxer sees: the club's ring, the rival in front and their own gloves. The club is a wide
// photograph made in Blender (apps/web/scripts/graficos/club.py) laid over plain walls, so its light is
// free; only what moves is lit here.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { textura } from '../comun/modelo.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { fundir } from '../vuelta-portena/liviano.js';
import { Regulador } from '../vuelta-portena/fluidez.js';
import { BOXEADORES, Boxeador, brazoBueno, espejar, guante, guanteBueno } from './boxeador.js';

const CARPETA = '/assets/boxeo/modelos';
const LADO = 2.7; // half of the ring
// Where the photograph was taken from and the degrees it covers: the same as in club.py.
const FOTO = { ojo: [0, 1.5, 1.38], lon: [-64, 64], lat: [-50, 60] };
const VECINOS = 8; // in the picture of the public
const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const M = new T.Matrix4();
const GIRO = new T.Quaternion();
const HOMBRO = new T.Vector3();
const ARRIBA = new T.Vector3(0, 1, 0);
const REPOSO = { I: { x: -0.7, y: 0.9 }, D: { x: 0.7, y: 0.9 } };
const GUARDIA = { I: { x: -0.4, y: 0.25 }, D: { x: 0.4, y: 0.25 } };

const rad = ([a, b]) => new T.Vector2(a, b).multiplyScalar(Math.PI / 180);
/** Looks up in the photograph what is seen in the direction of each dot. Until it comes, plain colours. */
function fotografia() {
  return new T.ShaderMaterial({
    uniforms: {
      foto: { value: null },
      hay: { value: 0 },
      ojo: { value: new T.Vector3(...FOTO.ojo) },
      lon: { value: rad(FOTO.lon) },
      lat: { value: rad(FOTO.lat) },
    },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vLugar;
      varying vec3 vColor;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vLugar = p.xyz;
        vColor = color;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D foto;
      uniform float hay;
      uniform vec3 ojo;
      uniform vec2 lon;
      uniform vec2 lat;
      varying vec3 vLugar;
      varying vec3 vColor;
      void main() {
        vec3 d = vLugar - ojo;
        vec2 a = vec2(atan(d.x, -d.z), atan(d.y, length(d.xz)));
        vec2 uv = vec2((a.x - lon.x) / (lon.y - lon.x), (lat.y - a.y) / (lat.y - lat.x));
        gl_FragColor = vec4(mix(vColor, texture2D(foto, uv).rgb, hay), 1.0);
        #include <colorspace_fragment>
      }`,
    side: T.DoubleSide,
    toneMapped: false,
  });
}
/** Every corner of `geo` in one colour. */
function pintada(geo, color) {
  const c = new T.Color(color);
  const n = geo.attributes.position.count;
  const v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) v.set([c.r, c.g, c.b], i * 3);
  return geo.setAttribute('color', new T.BufferAttribute(v, 3));
}

export class Escena {
  constructor(canvas) {
    const r = (this.r = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }));
    r.shadowMap.enabled = true;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    this.s = new T.Scene();
    this.s.background = new T.Color('#0b0f16');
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
      const g = new T.Group();
      g.scale.setScalar(0.74);
      this.c.add(g);
      this.mios[k] = { g, lado, t: -9, fuerza: 0, x: REPOSO[k].x, y: REPOSO[k].y };
      void this.calzar(g, lado);
    }
    this.chispas = this.hacerChispas();
    this.gotas = this.hacerGotas();
    // A phone that cannot keep up draws fewer dots, and gets them back if it can.
    const px = Math.min(devicePixelRatio, 2);
    this.regulador = new Regulador({
      px,
      alivio: 3, // dots are all there is to give up
      minimo: Math.min(px, 1),
      maximo: px,
      aplicar: () => this.medir(),
    });
    this.medir();
    addEventListener('resize', () => this.medir());
  }
  /** The player's glove and forearm. */
  async calzar(g, lado) {
    let partes;
    try {
      partes = await Promise.all([guanteBueno('a', -lado), brazoBueno()]);
    } catch {
      const brazo = malla(
        new T.CylinderGeometry(0.042, 0.06, 0.4, 20),
        mate('#cf9770'),
        0,
        0,
        -0.29,
      );
      brazo.rotation.x = Math.PI / 2;
      partes = [guante('#c8322b', -lado), brazo];
    }
    g.add(...partes);
    g.traverse((m) => (m.castShadow = m.receiveShadow = false));
  }
  medir() {
    this.r.setPixelRatio(this.regulador.px);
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
    const rival = (this.rival = new Boxeador(BOXEADORES[i]));
    void this.entrar(rival);
  }
  /** Nobody is seen changing clothes: they come out when ready, or as they are if it takes long. */
  async entrar(rival) {
    const sale = () => this.rival === rival && this.lugar.add(rival.g);
    const tarde = setTimeout(sale, 6000);
    try {
      await rival.vestir();
    } catch {
      // Without the good body, the simple one.
    }
    clearTimeout(tarde);
    sale();
  }

  salon() {
    const { s } = this;
    // From the front and above, the light of the ring; from behind, two that draw the edges.
    const foco = new T.SpotLight('#fff0d6', 54, 12, 0.62, 0.7, 1.7);
    foco.position.set(0.9, 4.4, 2.3);
    foco.target.position.set(0, 0.9, 0);
    foco.castShadow = true;
    foco.shadow.mapSize.set(1024, 1024);
    foco.shadow.camera.near = 1.5;
    foco.shadow.camera.far = 7;
    foco.shadow.bias = -0.0004;
    foco.shadow.normalBias = 0.02;
    foco.shadow.radius = 1.6;
    const frio = new T.DirectionalLight('#8fbcff', 1.9);
    frio.position.set(-3, 2.6, -3.2);
    const tibio = new T.DirectionalLight('#ffc98a', 2.1);
    tibio.position.set(3, 3.2, -3);
    s.add(foco, foco.target, frio, tibio, new T.HemisphereLight('#ffe9cf', '#4a4a58', 1.05));

    const pared = (this.pared = fotografia());
    const sala = new T.Mesh(pintada(new T.BoxGeometry(13.2, 7, 12), '#173a59'), pared);
    sala.position.set(0, 2.9, 0.65);
    const tarima = pintada(new T.BoxGeometry(LADO * 2 + 0.7, 0.6, LADO * 2 + 0.7), '#b9c4ca');
    const piso = new T.Mesh(tarima, pared).translateY(-0.3);
    // What is behind everything goes last, so that only the dots that are seen get drawn.
    sala.renderOrder = 9;
    piso.renderOrder = 8;
    s.add(sala, piso);
    // The advertisers, on the wall at each side of the rival.
    const poner = (this.poner = carteles('boxeo'));
    s.add(
      poner(0, 2.6, -2.5, 2.1, -5.3, 0, [1.75, -0.92, 2.99]),
      poner(1, 2.6, 2.5, 2.1, -5.3, 0, [1.75, 0.92, 2.99]),
    );
    this.publico();
    this.iluminar().catch(() => null); // without pictures, plain walls
  }
  /** The pictures of the club, when they come. */
  async iluminar() {
    const [foto, gente] = await Promise.all([
      textura(`${CARPETA}/club-1.webp`),
      textura(`${CARPETA}/publico-1.webp`),
    ]);
    foto.generateMipmaps = false;
    foto.minFilter = T.LinearFilter;
    this.pared.uniforms.foto.value = foto;
    this.gente.m.material.uniforms.foto.value = gente;
    this.gente.m.visible = true;
    this.llega = this.t;
    const brillo = await new T.TextureLoader().loadAsync(`${CARPETA}/reflejo-1.webp`);
    brillo.colorSpace = T.SRGBColorSpace;
    brillo.mapping = T.EquirectangularReflectionMapping;
    const p = new T.PMREMGenerator(this.r);
    // Only for the leather, which is what shines: on everything else it costs and hardly shows.
    espejar(p.fromEquirectangular(brillo).texture, 1.3);
    p.dispose();
    brillo.dispose();
  }

  /** The neighbours, on the steps behind the ropes: flat pictures, sitting or with their arms up. */
  publico() {
    const filas = [
      [-3.95, -0.62, 1],
      [-4.45, -0.38, 0.72],
      [-4.95, -0.14, 0.5],
    ];
    const n = 17;
    const geo = new T.PlaneGeometry(0.81, 1.296).translate(0, 1.24, 0);
    const quien = new Float32Array(n * filas.length * 3); // who, standing or not, and how lit
    const lugares = [];
    for (const [f, [z, y, luz]] of filas.entries()) {
      for (let i = 0; i < n; i++) {
        const k = lugares.length;
        const x = (i - (n - 1) / 2) * 0.7 + (f % 2) * 0.35 + Math.sin(k * 7.3) * 0.07;
        quien.set([(i * 3 + f * 2 + (i >> 3)) % VECINOS, 0, luz], k * 3);
        lugares.push([x, y + Math.sin(k * 3.1) * 0.05, z, k * 1.7]);
      }
    }
    geo.setAttribute('quien', new T.InstancedBufferAttribute(quien, 3));
    const mat = new T.ShaderMaterial({
      uniforms: { foto: { value: null } },
      vertexShader: `
        attribute vec3 quien;
        varying vec2 vUv;
        varying float vLuz;
        void main() {
          vUv = vec2((uv.x + quien.x) / ${VECINOS}.0, (1.0 - uv.y + quien.y) / 2.0);
          vLuz = quien.z * (0.45 + 0.55 * uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D foto;
        varying vec2 vUv;
        varying float vLuz;
        void main() {
          vec4 c = texture2D(foto, vUv);
          if (c.a < 0.3) discard;
          gl_FragColor = vec4(c.rgb * vec3(0.72, 0.62, 0.52) * vLuz, clamp((c.a - 0.3) * 2.5, 0.0, 1.0));
          #include <colorspace_fragment>
        }`,
      alphaToCoverage: true,
      toneMapped: false,
    });
    const m = new T.InstancedMesh(geo, mat, lugares.length);
    m.frustumCulled = m.visible = false;
    m.renderOrder = 7;
    this.s.add(m);
    this.gente = { m, lugares, quien: geo.attributes.quien };
    this.animo = 0;
  }

  ring() {
    const { s } = this;
    // The canvas is in the photograph; this one only catches the shadow.
    const sombra = new T.Mesh(
      new T.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2),
      new T.ShadowMaterial({ color: '#141a2a', opacity: 0.55 }),
    );
    sombra.position.y = 0.004;
    sombra.receiveShadow = true;
    s.add(sombra);

    const g = new T.Group();
    const acero = mate('#9aa3ad', { roughness: 0.3, metalness: 0.9 });
    const palo = new T.CylinderGeometry(0.045, 0.045, 1.52, 18);
    const forma = new T.Shape();
    const [a, b, e] = [0.085, 0.075, 0.035];
    forma
      .moveTo(-a + e, -b)
      .lineTo(a - e, -b)
      .quadraticCurveTo(a, -b, a, -b + e);
    forma.lineTo(a, b - e).quadraticCurveTo(a, b, a - e, b);
    forma.lineTo(-a + e, b).quadraticCurveTo(-a, b, -a, b - e);
    forma.lineTo(-a, -b + e).quadraticCurveTo(-a, -b, -a + e, -b);
    const funda = new T.ExtrudeGeometry(forma, {
      depth: 1.0,
      bevelSize: 0.022,
      bevelThickness: 0.022,
      bevelSegments: 4,
      curveSegments: 6,
    }).rotateX(-Math.PI / 2);
    for (const l of [-1, 1]) {
      const color = l < 0 ? '#c8281f' : '#1f5fa8';
      g.add(malla(palo, acero, l * LADO, 0.74, -LADO));
      const p = malla(funda, mate(color, { roughness: 0.42 }), l * (LADO - 0.1), 0.36, -LADO + 0.1);
      p.rotation.y = -l * (Math.PI / 4);
      g.add(p);
      const letras = lienzo(512, 96, (x, w, h) => {
        x.fillStyle = '#f6ecd2';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.font = '76px "Alfa Slab One", Georgia, serif';
        x.fillText('MENDUCH', w / 2, h / 2 + 4);
      });
      const cinta = malla(
        new T.PlaneGeometry(0.72, 0.135).rotateZ(Math.PI / 2),
        mate('#fff', { map: letras, transparent: true, roughness: 0.5 }),
        0,
        0.5,
        b + 0.0235,
      );
      cinta.castShadow = false;
      cinta.userData.movil = true;
      p.userData.movil = true;
      p.add(cinta);
    }
    ['#c8281f', '#f3ead2', '#1f5fa8'].forEach((color, i) => {
      const y = 0.5 + i * 0.4;
      const soga = mate(color, { roughness: 0.45 });
      const larga = new T.CylinderGeometry(0.02, 0.02, LADO * 2 - 0.3, 12);
      const atras = malla(larga, soga, 0, y, -LADO);
      atras.rotation.z = Math.PI / 2;
      g.add(atras);
      for (const l of [-1, 1]) {
        const costado = malla(larga, soga, l * LADO, y, 0);
        costado.rotation.x = Math.PI / 2;
        g.add(costado);
        // What ties each rope to its post.
        const tensor = new T.CylinderGeometry(0.011, 0.011, 0.17, 8);
        const t = malla(tensor, acero, l * (LADO - 0.08), y, -LADO);
        t.rotation.z = Math.PI / 2;
        g.add(t);
      }
    });
    g.traverse((m) => (m.castShadow = false));
    fundir(g);
    s.add(g);
  }

  hacerChispas() {
    const estrella = lienzo(256, 256, (x) => {
      x.translate(128, 128);
      for (const [r, color] of [
        [124, '#ff8a1e'],
        [112, '#ffd23f'],
        [72, '#fffbe6'],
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
      new T.SpriteMaterial({
        map: estrella,
        transparent: true,
        depthTest: false,
        toneMapped: false,
      }),
    );
    m.visible = false;
    this.s.add(m);
    return m;
  }

  /** Drops of sweat that fly when a punch lands. */
  hacerGotas() {
    const n = 18;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    const redonda = lienzo(32, 32, (x) => {
      const g = x.createRadialGradient(13, 12, 1, 16, 16, 15);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#d8ecffcc');
      g.addColorStop(1, '#bfe0ff00');
      x.fillStyle = g;
      x.fillRect(0, 0, 32, 32);
    });
    const m = new T.Points(
      geo,
      new T.PointsMaterial({ map: redonda, size: 0.026, transparent: true, depthWrite: false }),
    );
    m.frustumCulled = m.visible = false;
    this.s.add(m);
    return { m, geo, v: new Float32Array(n * 3), t: -9 };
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
      const alto = 1.5 * BOXEADORES[this.quien].talla;
      this.chispas.position.set(lado * 0.07, alto, 0.35);
      this.chispa = { t: this.t, tam: 0.3 + fuerza * 0.35 };
      const { gotas } = this;
      gotas.t = this.t;
      const p = gotas.geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        p.setXYZ(i, lado * 0.05, alto + 0.02, 0.1);
        const a = Math.random() * Math.PI * 2;
        const q = (0.5 + Math.random()) * (0.6 + fuerza);
        gotas.v.set([Math.cos(a) * q - lado * 0.8, Math.sin(a) * q * 0.8 + 0.9, q * 0.5], i * 3);
      }
    } else if (que === 'recibido') this.sacude = 1;
    else this.sacude = Math.max(this.sacude, 0.3);
  }

  /** `p`: the match or null. `puesto`: where the player's hands are, or null. */
  dibujar(dt, p, { manos, tapado, ladea, fin }) {
    this.t += dt;
    const { t } = this;
    const r = p?.rival;
    const k = r ? lim((p.t - r.desde) / (r.hasta - r.desde), 0, 1) : 0;
    this.rival?.mover(dt, t, {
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
    const antes = performance.now();
    this.r.render(this.s, this.c);
    const ahora = performance.now();
    this.regulador.cuadro(antes - (this.previo ?? antes), ahora - antes, true);
    this.previo = antes;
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
    // Knuckles to the rival: tilted up while waiting, and in line with the shoulder when they go.
    m.g.rotation.set(-0.95, Math.PI + m.lado * 0.3, 0, 'YXZ');
    if (sale > 0) {
      const linea = m.g.position.clone().sub(HOMBRO.set(m.lado * 0.3, -0.38, 0.1));
      const canto = ARRIBA.clone().cross(linea.normalize()).normalize();
      M.makeBasis(canto, linea.clone().cross(canto), linea);
      m.g.quaternion.slerp(GIRO.setFromRotationMatrix(M), sale);
    }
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
    const { gotas } = this;
    const pasa = t - gotas.t;
    gotas.m.visible = pasa < 0.6;
    if (gotas.m.visible) {
      const p = gotas.geo.attributes.position;
      for (let i = 0; i < p.array.length; i++) {
        if (i % 3 === 1) gotas.v[i] -= 7 * dt;
        p.array[i] += gotas.v[i] * dt;
      }
      p.needsUpdate = true;
      gotas.m.material.opacity = 1 - (pasa / 0.6) ** 2;
    }
    if (this.llega !== undefined) {
      const { hay } = this.pared.uniforms;
      hay.value = Math.min(1, (t - this.llega) / 0.4);
    }

    this.animo *= Math.exp(-dt * 0.8);
    const { m, lugares, quien } = this.gente;
    lugares.forEach(([x, y, z, f], i) => {
      // The more they liked it, the more of them get up.
      const parado = this.animo > 0.22 + ((i * 7) % 10) * 0.07;
      const ritmo = Math.abs(Math.sin(t * (3 + (i % 3)) + f));
      const salta = ritmo * (0.008 + this.animo * 0.13) + (parado ? 0.1 : 0);
      quien.setY(i, parado ? 1 : 0);
      M.makeScale(i % 2 ? 1 : -1, 1, 1).setPosition(x, y + salta, z);
      m.setMatrixAt(i, M);
    });
    quien.needsUpdate = true;
    m.instanceMatrix.needsUpdate = true;
  }
}
