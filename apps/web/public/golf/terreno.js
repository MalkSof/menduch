// The ground of a hole and what stands on it. The grass, sand and water are painted by the graphics
// card from the same ellipses the ball uses, so the edges stay sharp however close the camera gets.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { ANCHO, BORDE, alto, casaDe } from './hoyos.js';

const MAX = 6;
const PINTA = /* glsl */ `
  uniform vec2 uCam[${MAX}];
  uniform vec4 uArena[${MAX}];
  uniform vec4 uAgua[${MAX}];
  uniform vec4 uGreen, uIsla;
  uniform float uT;
  varying vec3 vP;
  float azar(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float ruido(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x),
               mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y);
  }
  float orilla(vec4 e, vec2 p) { return (length((p - e.xy) / e.zw) - 1.0) * min(e.z, e.w); }
  float alCamino(vec2 p) {
    float d = 1e5;
    for (int i = 1; i < ${MAX}; i++) {
      vec2 a = uCam[i - 1], v = uCam[i] - a;
      d = min(d, length(p - a - v * clamp(dot(p - a, v) / max(dot(v, v), 1e-4), 0.0, 1.0)));
    }
    return d;
  }
  float dentro(float d) { float w = fwidth(d) + 0.02; return 1.0 - smoothstep(-w, w, d); }
  float brillo = 0.0;
  vec3 pasto(vec2 p) {
    float lejos = length(vP - cameraPosition);
    float fino = mix(ruido(p * 22.0), 0.5, smoothstep(6.0, 40.0, lejos));
    float medio = mix(ruido(p * 3.0), 0.5, smoothstep(60.0, 220.0, lejos));
    float grande = ruido(p * 0.12);
    float d = alCamino(p);
    vec3 c = mix(vec3(0.13, 0.27, 0.07), vec3(0.24, 0.36, 0.10), grande * 0.6 + medio * 0.4);
    c *= 0.72 + fino * 0.56;
    c = mix(c, vec3(0.40, 0.36, 0.17), smoothstep(${BORDE - 2}.0, ${BORDE + 30}.0, d) * 0.75);
    float raya = smoothstep(-0.12, 0.12, sin(p.y * 0.52)) * 0.5 + 0.5;
    vec3 corto = mix(vec3(0.22, 0.42, 0.10), vec3(0.31, 0.52, 0.14), raya) * (0.86 + fino * 0.28);
    float fw = min(d - ${ANCHO}.0, length(p) - 3.4);
    if (uIsla.z > 0.0) fw = min(fw, orilla(uIsla, p));
    c = mix(c, corto, dentro(fw));
    float g = orilla(uGreen, p);
    c = mix(c, vec3(0.27, 0.50, 0.15) * (0.9 + fino * 0.2), dentro(g - 1.3));
    float cuadro = step(0.0, sin(p.x * 1.6)) * 0.5 + step(0.0, sin(p.y * 1.6)) * 0.5;
    c = mix(c, mix(vec3(0.33, 0.61, 0.22), vec3(0.38, 0.67, 0.26), cuadro) * (0.94 + fino * 0.12), dentro(g));
    float agua = 1e5, arena = 1e5;
    for (int i = 0; i < ${MAX}; i++) {
      if (uAgua[i].z > 0.0) agua = min(agua, orilla(uAgua[i], p));
      if (uArena[i].z > 0.0) arena = min(arena, orilla(uArena[i], p));
    }
    if (uIsla.z > 0.0) agua = max(agua, -orilla(uIsla, p));
    agua = max(agua, -g);
    c = mix(c, vec3(0.36, 0.29, 0.17), dentro(agua - 0.5));
    vec2 o = p * 0.7 + vec2(uT * 0.25, uT * 0.18);
    float onda = ruido(o) + ruido(o * 2.3 - uT * 0.3) * 0.5;
    float ras = 1.0 - clamp(normalize(cameraPosition - vP).y, 0.0, 1.0);
    vec3 a = mix(vec3(0.03, 0.17, 0.24), vec3(0.42, 0.64, 0.80), pow(ras, 3.0) * 0.8 + onda * 0.08);
    a += smoothstep(1.22, 1.4, onda) * 0.25;
    c = mix(c, a, dentro(agua));
    c = mix(c, vec3(0.16, 0.33, 0.08), dentro(arena - 0.35));
    c = mix(c, vec3(0.86, 0.76, 0.54) * (0.86 + fino * 0.22 + sin(length(p - uGreen.xy) * 9.0) * 0.02), dentro(arena));
    return c;
  }
`;

const llenar = (lista, de) =>
  Array.from({ length: MAX }, (_, i) => (lista[i] ? de(lista[i]) : new T.Vector4()));

const v4 = (e) => new T.Vector4(...e);

function pisar(h, reloj) {
  const xs = h.camino.map((c) => c[0]);
  const zs = h.camino.map((c) => c[1]);
  const [x0, x1] = [Math.min(...xs) - 200, Math.max(...xs) + 200];
  const [z0, z1] = [Math.min(...zs) - 230, 90];
  const geo = new T.PlaneGeometry(
    x1 - x0,
    z1 - z0,
    Math.round((x1 - x0) / 3.2),
    Math.round((z1 - z0) / 3.2),
  );
  geo.rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, alto(h, p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const mat = new T.MeshLambertMaterial();
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uT: reloj,
      // A shorter path repeats its last point.
      uCam: {
        value: Array.from(
          { length: MAX },
          (_, i) => new T.Vector2(...(h.camino[i] ?? h.camino.at(-1))),
        ),
      },
      uArena: { value: llenar(h.arena, v4) },
      uAgua: { value: llenar(h.agua, v4) },
      uGreen: { value: v4(h.green) },
      uIsla: { value: h.isla ? v4(h.isla) : new T.Vector4() },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PINTA}`)
      .replace('#include <map_fragment>', 'diffuseColor.rgb = pow(pasto(vP.xz), vec3(1.9));');
  };
  const m = new T.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

// ---------------------------------------------------------------- trees
/** A lumpy ball of leaves. */
function copa(semilla) {
  const g = new T.IcosahedronGeometry(1, 3);
  const p = g.attributes.position;
  const v = new T.Vector3();
  const color = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n =
      Math.sin(v.x * 5 + semilla) * Math.sin(v.y * 6 + semilla * 2) * Math.sin(v.z * 5 - semilla);
    const fino = Math.sin(v.x * 17 + semilla) * Math.sin(v.y * 15) * Math.sin(v.z * 19);
    const luz = 0.5 + v.y * 0.3 + n * 0.3 + fino * 0.25;
    v.multiplyScalar(1 + n * 0.22 + fino * 0.1);
    p.setXYZ(i, v.x, v.y, v.z);
    color.push(luz, luz, luz);
  }
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.computeVertexNormals();
  return g;
}
function pino() {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const y = i / 5;
    pts.push(new T.Vector2((1 - y) * 0.98, y * 2 - 1), new T.Vector2((1 - y) * 0.6, y * 2 - 0.68));
  }
  pts.push(new T.Vector2(0.001, 1));
  const g = new T.LatheGeometry(pts, 14);
  const p = g.attributes.position;
  g.setAttribute(
    'color',
    new T.Float32BufferAttribute(
      Array.from({ length: p.count }, (_, i) => Array(3).fill(i % 2 ? 0.5 : 0.95)).flat(),
      3,
    ),
  );
  return g;
}
// Kinds: eucalyptus, pine and ombú. Each blob is [x, y, z, width, height] in shares of the tree.
const CLASES = [
  {
    tono: '#6f8f5a',
    tronco: ['#b9ab97', 0.09],
    copas: [
      [0, 0.8, 0, 0.75, 0.2],
      [0.4, 0.62, 0.2, 0.62, 0.15],
      [-0.42, 0.56, -0.15, 0.6, 0.16],
      [0.05, 0.42, 0.3, 0.5, 0.12],
    ],
  },
  { tono: '#2f5c34', tronco: ['#5b4030', 0.1], copas: [[0, 0.56, 0, 1, 0.44]], pino: true },
  {
    tono: '#4b7a30',
    tronco: ['#7a6248', 0.17],
    copas: [
      [0, 0.72, 0, 0.8, 0.28],
      [0.5, 0.56, 0.25, 0.58, 0.22],
      [-0.5, 0.58, 0.1, 0.6, 0.23],
      [0.05, 0.54, -0.5, 0.6, 0.22],
    ],
  },
];
function arbolar(h, grupo) {
  const m = new T.Matrix4();
  const q = new T.Quaternion();
  const eje = new T.Vector3(0, 1, 0);
  CLASES.forEach((c, tipo) => {
    const son = h.arboles.filter((a) => a[4] === tipo);
    if (!son.length) return;
    const tronco = new T.InstancedMesh(
      new T.CylinderGeometry(0.6, 1, 1, 8).translate(0, 0.5, 0),
      mate(c.tronco[0]),
      son.length,
    );
    const hojas = new T.InstancedMesh(
      c.pino ? pino() : copa(tipo + 1),
      new T.MeshLambertMaterial({ vertexColors: true }),
      son.length * c.copas.length,
    );
    const tono = new T.Color();
    son.forEach(([x, z, r, alt], i) => {
      const y = alto(h, x, z) - 0.2;
      q.setFromAxisAngle(eje, x * 3 + z);
      m.compose(
        new T.Vector3(x, y, z),
        q,
        new T.Vector3(r * c.tronco[1], alt * 0.7, r * c.tronco[1]),
      );
      tronco.setMatrixAt(i, m);
      c.copas.forEach(([cx, cy, cz, w, a], j) => {
        const d = new T.Vector3(cx * r, cy * alt, cz * r).applyQuaternion(q);
        m.compose(d.add(new T.Vector3(x, y, z)), q, new T.Vector3(w * r, a * alt, w * r));
        const n = i * c.copas.length + j;
        hojas.setMatrixAt(n, m);
        tono.set(c.tono).offsetHSL(Math.sin(i * 7) * 0.02, 0, Math.sin(i * 5 + j) * 0.05);
        hojas.setColorAt(n, tono);
      });
    });
    for (const x of [tronco, hojas]) {
      x.castShadow = true;
      grupo.add(x);
    }
  });
}

// ---------------------------------------------------------------- things on the course
function bandera(h) {
  const g = new T.Group();
  const [x, z] = h.hoyo;
  g.position.set(x, 0, z);
  const boca = new T.Mesh(
    new T.CircleGeometry(0.12, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: '#0b120c' }),
  );
  boca.position.y = 0.012;
  const aro = new T.Mesh(
    new T.RingGeometry(0.118, 0.14, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: '#f4f4ee' }),
  );
  aro.position.y = 0.014;
  const palo = malla(new T.CylinderGeometry(0.014, 0.014, 2.5, 8), mate('#fbfbf5'), 0, 1.25, 0);
  const tela = malla(
    new T.PlaneGeometry(0.8, 0.5, 10, 1).translate(0.4, 0, 0),
    mate('#e2342b', { side: T.DoubleSide, emissive: '#e2342b', emissiveIntensity: 0.25 }),
    0,
    2.22,
    0,
  );
  g.add(boca, aro, palo, tela);
  g.userData = { tela, palo };
  return g;
}

/** The club house, behind the green: a verandah, a red roof and the name painted on the front. */
function casa(h) {
  const g = new T.Group();
  const { x, z, dx, dz } = casaDe(h);
  g.position.set(x, alto(h, x, z) - 0.6, z);
  g.rotation.y = Math.atan2(-dx, -dz);
  const cal = mate('#f3ead6');
  g.add(malla(new T.BoxGeometry(24, 7, 9), cal, 0, 3.5, 0));
  const techo = new T.CylinderGeometry(0.01, 8.2, 4, 4, 1).rotateY(Math.PI / 4);
  const t = malla(techo, mate('#a63c2a'), 0, 8.9, 0);
  t.scale.set(2.4, 1, 1.05);
  g.add(t, malla(new T.BoxGeometry(26, 0.3, 4), mate('#a63c2a'), 0, 3.6, 6));
  for (let i = -3; i <= 3; i++) {
    g.add(malla(new T.CylinderGeometry(0.16, 0.16, 3.5, 10), cal, i * 4, 1.75, 7.6));
    if (i) g.add(malla(new T.BoxGeometry(1.5, 1.9, 0.1), mate('#2c5a4a'), i * 3.3, 1.6, 4.55));
  }
  g.add(malla(new T.BoxGeometry(2, 2.8, 0.1), mate('#5a3a22'), 0, 1.4, 4.55));
  const cartel = lienzo(1024, 160, (c, w, a) => {
    c.fillStyle = '#1f5a46';
    c.fillRect(0, 0, w, a);
    c.fillStyle = '#f6ecd2';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '104px "Alfa Slab One", Georgia, serif';
    c.fillText('CLUB MENDUCH', w / 2, a / 2 + 6);
  });
  g.add(malla(new T.PlaneGeometry(14, 2.2), mate('#fff', { map: cartel }), 0, 5.5, 4.56));
  return g;
}

/** The advertisers: at both sides of the way out of the tee, and between the green and the house. */
function avisos(h, g) {
  const poner = carteles('golf');
  const pata = mate('#5a3a22');
  const plantar = (i, x, z, giro, ancho) => {
    const p = new T.Group();
    p.position.set(x, alto(h, x, z), z);
    p.rotation.y = giro;
    p.add(poner(i, ancho, 0, 0.7 + ancho * 0.15, 0));
    for (const l of [-1, 1]) {
      p.add(malla(new T.BoxGeometry(0.14, 1.4, 0.14), pata, l * ancho * 0.4, 0.5, -0.1));
    }
    g.add(p);
  };
  // Closer together on an upright phone, or they stay out of the picture.
  const [lado, ancho] = innerWidth < innerHeight ? [8.4, 6] : [12.5, 7];
  plantar(0, -lado, -34, 0.25, ancho);
  plantar(1, lado, -34, -0.25, ancho);
  const { x, z, dx, dz } = casaDe(h);
  for (const l of [-1, 1]) {
    // Sideways to the hole is (-dz, dx).
    const [a, b] = [x - dx * 30 - dz * l * 5.5, z - dz * 30 + dx * l * 5.5];
    plantar(l > 0 ? 1 : 0, a, b, Math.atan2(-dx, -dz), 9);
  }
}

/** Sky and mountains, on a drum that goes along with the camera. */
export function cielo() {
  const tela = lienzo(4096, 1024, (c, w, a) => {
    const g = c.createLinearGradient(0, 0, 0, a * 0.8);
    g.addColorStop(0, '#2f7fc4');
    g.addColorStop(0.6, '#8cc3e6');
    g.addColorStop(1, '#dcebea');
    c.fillStyle = g;
    c.fillRect(0, 0, w, a);
    let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {
      const x = r() * w;
      const y = a * (0.14 + r() * 0.38);
      const largo = 60 + r() * 170;
      for (let k = 0; k < 26; k++) {
        const px = x + (r() - 0.5) * largo * 2;
        const py = y - r() * 26 * (1 - Math.abs(px - x) / largo);
        const rr = 14 + r() * 30;
        const n = c.createRadialGradient(px, py, 0, px, py, rr);
        n.addColorStop(0, '#ffffff60');
        n.addColorStop(1, '#ffffff00');
        c.fillStyle = n;
        c.fillRect(px - rr, py - rr, rr * 2, rr * 2);
      }
    }
    // The mountains, two ranges: whole waves only, so both ends of the canvas meet.
    const cordon = (base, alt, sem, color, nieve) => {
      const y = (x) => {
        const u = (x / w) * Math.PI * 2;
        let v = 0;
        for (const [f, p] of [
          [5, 1],
          [11, 0.6],
          [23, 0.42],
          [47, 0.24],
          [97, 0.12],
        ])
          v += (1 - Math.abs(Math.sin((u * f) / 2 + sem * f))) * p;
        return base - v * alt;
      };
      const tono = c.createLinearGradient(0, base - alt * 2.2, 0, base + 20);
      tono.addColorStop(0, color[0]);
      tono.addColorStop(1, color[1]);
      for (let x = 0; x < w; x += 2) {
        const p = y(x);
        c.fillStyle = tono;
        c.fillRect(x, p, 2, a - p);
        if (!nieve || p > nieve) continue;
        // Snow runs further down some gullies than others.
        const canal = Math.abs(Math.sin(x * 0.11) + Math.sin(x * 0.047 + 2) * 0.8) / 1.8;
        c.fillStyle = '#f4f8fa';
        c.fillRect(x, p, 2, (nieve - p) * (0.45 + 0.55 * canal));
      }
    };
    cordon(a * 0.8, 78, 1.3, ['#6f8ba6', '#b4cad8'], a * 0.7);
    cordon(a * 0.84, 34, 4.1, ['#5f7f6a', '#7d9478'], 0);
    c.fillStyle = '#7d9478';
    c.fillRect(0, a * 0.83, w, a * 0.17);
  });
  tela.wrapS = T.RepeatWrapping;
  const m = new T.Mesh(
    new T.CylinderGeometry(900, 900, 700, 64, 1, true),
    new T.MeshBasicMaterial({
      map: tela,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  m.position.y = 222;
  m.renderOrder = -1;
  return m;
}

/** Everything that belongs to one hole. */
export function armar(h, reloj) {
  const g = new T.Group();
  const b = bandera(h);
  g.add(pisar(h, reloj), b, casa(h));
  arbolar(h, g);
  avisos(h, g);
  for (const x of [-2.6, 2.6]) {
    g.add(malla(new T.SphereGeometry(0.13, 18, 12), mate('#e2342b'), x, 0.11, -0.3));
  }
  g.userData = b.userData;
  return g;
}
export function desarmar(g) {
  g.traverse((o) => {
    o.geometry?.dispose();
    for (const m of [o.material].flat()) {
      m?.map?.dispose();
      m?.dispose();
    }
    o.dispose?.();
  });
}
