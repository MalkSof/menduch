// The ground of a hole and what stands on it. The grass, sand and water are painted by the graphics
// card from the same ellipses the ball uses, so the edges stay sharp however close the camera gets.
// The sky, the trees and the house are pictures made in Blender (apps/web/scripts/graficos/campo.py).
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { carteles } from '../comun/carteles.js';
import { fotografia, pintada, revelar } from '../comun/lugar.js';
import { textura } from '../comun/modelo.js';
import { malla, mate } from '../ping-pong/piezas.js';
import { ANCHO, BORDE, alto, casaDe } from './hoyos.js';

const CARPETA = '/assets/golf/modelos';
const MAX = 6;
const PINTA = /* glsl */ `
  uniform vec2 uCam[${MAX}];
  uniform vec4 uArena[${MAX}];
  uniform vec4 uAgua[${MAX}];
  uniform vec4 uGreen, uIsla;
  uniform float uT;
  uniform sampler2D uGrano;
  uniform float uHay;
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
    float d = 1e9;
    for (int i = 1; i < ${MAX}; i++) {
      vec2 a = uCam[i - 1], v = uCam[i] - a;
      vec2 q = p - a;
      q -= v * clamp(dot(q, v) / max(dot(v, v), 1e-4), 0.0, 1.0);
      d = min(d, dot(q, q));
    }
    return sqrt(d);
  }
  float dentro(float d) { float w = fwidth(d) + 0.02; return 1.0 - smoothstep(-w, w, d); }
  float brillo = 0.0;
  vec3 pasto(vec2 p) {
    float lejos = length(vP - cameraPosition);
    // Blades of grass from close up, and the same picture, larger, from far away.
    vec3 hebra = mix(vec3(1.0), texture2D(uGrano, p / 1.3).rgb * 2.0, uHay);
    vec3 manto = mix(vec3(1.0), texture2D(uGrano, p / 7.1).rgb * 2.0, uHay);
    float fino = mix(clamp(hebra.g * 0.5, 0.0, 1.0), 0.5, smoothstep(6.0, 40.0, lejos));
    float medio = clamp(manto.g * 0.5, 0.0, 1.0);
    float grande = ruido(p * 0.12);
    float d = alCamino(p);
    vec3 c = mix(vec3(0.13, 0.27, 0.07), vec3(0.24, 0.36, 0.10), grande * 0.6 + medio * 0.4);
    c *= 0.72 + fino * 0.56;
    c = mix(c, vec3(0.40, 0.36, 0.17), smoothstep(${BORDE - 2}.0, ${BORDE + 30}.0, d) * 0.75);
    float raya = smoothstep(-0.12, 0.12, sin(p.y * 0.52)) * 0.5 + 0.5;
    vec3 corto = mix(vec3(0.25, 0.42, 0.13), vec3(0.34, 0.51, 0.18), raya) * (0.86 + fino * 0.28);
    float fw = min(d - ${ANCHO}.0, length(p) - 3.4);
    if (uIsla.z > 0.0) fw = min(fw, orilla(uIsla, p));
    c = mix(c, corto, dentro(fw));
    float g = orilla(uGreen, p);
    c = mix(c, vec3(0.27, 0.50, 0.15) * (0.9 + fino * 0.2), dentro(g - 1.3));
    float cuadro = step(0.0, sin(p.x * 1.6)) * 0.5 + step(0.0, sin(p.y * 1.6)) * 0.5;
    c = mix(c, mix(vec3(0.35, 0.57, 0.24), vec3(0.40, 0.63, 0.28), cuadro) * (0.94 + fino * 0.12), dentro(g));
    float agua = 1e5, arena = 1e5;
    for (int i = 0; i < ${MAX}; i++) {
      if (uAgua[i].z > 0.0) agua = min(agua, orilla(uAgua[i], p));
      if (uArena[i].z > 0.0) arena = min(arena, orilla(uArena[i], p));
    }
    if (uIsla.z > 0.0) agua = max(agua, -orilla(uIsla, p));
    agua = max(agua, -g);
    float cerca = 1.0 - smoothstep(12.0, 60.0, lejos);
    float corta = dentro(g);
    c *= mix(vec3(1.0), mix(manto, hebra, cerca * 0.75), mix(0.8, 0.45, corta));
    c = mix(c, vec3(0.36, 0.29, 0.17), dentro(agua - 0.5));
    float moja = dentro(agua);
    if (moja > 0.0) {
      vec2 o = p * 0.7 + vec2(uT * 0.25, uT * 0.18);
      float onda = ruido(o) + ruido(o * 2.3 - uT * 0.3) * 0.5;
      float ras = 1.0 - clamp(normalize(cameraPosition - vP).y, 0.0, 1.0);
      vec3 a = mix(vec3(0.03, 0.17, 0.24), vec3(0.42, 0.64, 0.80), pow(ras, 3.0) * 0.8 + onda * 0.08);
      a += smoothstep(1.22, 1.4, onda) * 0.25;
      c = mix(c, a, moja);
    }
    c = mix(c, vec3(0.16, 0.33, 0.08), dentro(arena - 0.35));
    c = mix(c, vec3(0.86, 0.76, 0.54) * (0.86 + fino * 0.22 + sin(length(p - uGreen.xy) * 9.0) * 0.02), dentro(arena));
    return c;
  }
`;

const llenar = (lista, de) =>
  Array.from({ length: MAX }, (_, i) => (lista[i] ? de(lista[i]) : new T.Vector4()));

const v4 = (e) => new T.Vector4(...e);

// Every hole uses the same pictures: they come once and stay.
const fotos = {};
const foto = (ruta) => (fotos[ruta] ??= textura(ruta));
/** Without a picture, that thing is simply not there. */
async function cuando(viene, sigue) {
  try {
    sigue(await viene);
  } catch {
    // Nothing to put.
  }
}
async function hierba() {
  const t = await (fotos.hierba ??= textura('/assets/futbol/modelos/pasto-1.webp', false));
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 2;
  return t;
}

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
  const grano = { value: null };
  const hay = { value: 0 };
  void cuando(hierba(), (t) => {
    grano.value = t;
    hay.value = 1;
  });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      uT: reloj,
      uGrano: grano,
      uHay: hay,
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
// Eucalyptus, pine and ombú: metres each picture is wide and high, and how tall that tree is counted.
const CLASES = [
  [11.12, 13.9, 14],
  [7.6, 9.5, 9],
  [10.2, 12.75, 8],
];
const SOMBRA = [0.61, -0.55]; // how far a shadow goes for each metre of height, as the sun falls
const NIEBLA = `
  #include <colorspace_fragment>
  #include <fog_fragment>`;

/** Flat pictures that stand on the grass and turn to whoever looks, and their shadows. */
function arbolar(h, grupo) {
  const n = h.arboles.length;
  const donde = new Float32Array(n * 4); // where, and which of the pictures
  const talla = new Float32Array(n * 3); // how wide, how high, how lit
  h.arboles.forEach(([x, z, , alt, tipo], i) => {
    const [w, a, mide] = CLASES[tipo];
    const k = alt / mide;
    const otro = Math.sin(x * 12.9 + z * 4.1) > 0 ? 1 : 0;
    donde.set([x, alto(h, x, z), z, tipo + otro * 3], i * 4);
    // Some of them looking the other way.
    const giro = Math.sin(x * 3.3 - z) > 0 ? 1 : -1;
    talla.set([w * k * giro, a * k, 0.96 + Math.sin(i * 5.3) * 0.12], i * 3);
  });
  const armarlos = (geo, vertexShader, fragmentShader, extra) => {
    const g = new T.InstancedBufferGeometry();
    g.index = geo.index;
    g.attributes = { ...geo.attributes };
    g.setAttribute('donde', new T.InstancedBufferAttribute(donde, 4));
    g.setAttribute('talla', new T.InstancedBufferAttribute(talla, 3));
    g.instanceCount = n;
    const m = new T.ShaderMaterial({
      uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), foto: { value: null } },
      vertexShader: `
        attribute vec4 donde;
        attribute vec3 talla;
        varying vec2 vUv;
        varying vec2 vCelda;
        varying float vLuz;
        #include <fog_pars_vertex>
        void main() {
          ${vertexShader}
          vec4 mvPosition = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          vLuz = talla.z;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform sampler2D foto;
        varying vec2 vUv;
        varying vec2 vCelda;
        varying float vLuz;
        #include <fog_pars_fragment>
        void main() {
          ${fragmentShader}
          ${NIEBLA}
        }`,
      fog: true,
      toneMapped: false,
      ...extra,
    });
    const o = new T.Mesh(g, m);
    o.frustumCulled = false;
    grupo.add(o);
    return o;
  };
  armarlos(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    `float r = abs(talla.x) * 0.36;
     vec3 p = donde.xyz + vec3(position.x * r, 0.12, position.z * r);
     p.xz += vec2(${SOMBRA[0]}, ${SOMBRA[1]}) * (talla.y * 0.35 + position.x * r * 0.5 - position.z * r * 0.5);
     p += (cameraPosition - p) * 0.03; // never under the grass
     vUv = position.xz;`,
    `float d = length(vUv);
     if (d > 1.0) discard;
     gl_FragColor = vec4(0.03, 0.07, 0.02, 0.5 * (1.0 - smoothstep(0.35, 1.0, d)));`,
    { transparent: true, depthWrite: false },
  );
  const copas = armarlos(
    new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    `vec2 a = normalize(cameraPosition.xz - donde.xz);
     vec3 p = donde.xyz + vec3(a.y, 0.0, -a.x) * position.x * talla.x;
     p.y += position.y * talla.y - 0.25;
     vUv = vec2(uv.x, 1.0 - uv.y);
     vCelda = vec2(mod(donde.w, 3.0), floor(donde.w / 3.0));`,
    `vec2 q = (vCelda + clamp(vUv, 0.004, 0.996)) / vec2(3.0, 2.0);
     vec4 c = texture2D(foto, q);
     // From far away the pictures get blurred and the thin leaves would vanish.
     float w = max(fwidth(vUv.x) * 512.0, 1.0);
     if (c.a * (1.0 + log2(w) * 0.25) < 0.5) discard;
     gl_FragColor = vec4(c.rgb * vLuz, 1.0);`,
    { side: T.DoubleSide },
  );
  copas.visible = false;
  void cuando(foto(`${CARPETA}/arboles-1.webp`), (t) => {
    copas.material.uniforms.foto.value = t;
    copas.visible = true;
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

/** The club house, behind the green: a picture, because it is only seen from the front. */
function casa(h) {
  const { x, z, dx, dz } = casaDe(h);
  const m = new T.MeshBasicMaterial({ alphaTest: 0.5, toneMapped: false });
  const c = new T.Mesh(new T.PlaneGeometry(34, 17), m);
  const { uv } = c.geometry.attributes;
  for (let i = 0; i < 4; i++) uv.setY(i, 1 - uv.getY(i));
  c.rotation.y = Math.atan2(-dx, -dz);
  // At the front of where it stands.
  const [fx, fz] = [x - dx * 6, z - dz * 6];
  c.position.set(fx, alto(h, fx, fz) + 7.9, fz);
  c.visible = false;
  void cuando(foto('/assets/golf/modelos/casa-1.webp'), (t) => {
    m.map = t;
    m.userData.queda = true;
    m.needsUpdate = true;
    c.visible = true;
  });
  return c;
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

/** Sky and mountains all around: a photograph on a ball that goes along with the camera. */
export function cielo() {
  const lejos = fotografia({ ojo: [0, 0, 0], lon: [-180, 180], lat: [-4, 50] });
  lejos.depthWrite = false;
  // Behind everything and drawn last: only the dots that nothing covers.
  lejos.vertexShader = lejos.vertexShader.replace(
    '* viewMatrix * p;',
    '* viewMatrix * p;\n gl_Position.z = gl_Position.w * 0.99999;',
  );
  const m = new T.Mesh(pintada(new T.SphereGeometry(600, 32, 16), '#8fbfe0'), lejos);
  m.frustumCulled = false;
  m.renderOrder = 9;
  revelar(lejos, `${CARPETA}/cielo-1.webp`).catch(() => null);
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
      if (!m?.userData.queda) m?.map?.dispose(); // the picture of the house is for every hole
      m?.dispose();
    }
    o.dispose?.();
  });
}
