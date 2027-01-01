// The places made in Blender (apps/web/scripts/graficos): a wide photograph laid over plain walls, the
// ground, which is real because people walk on it, and the public.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { textura } from './modelo.js';

const M = new T.Matrix4();
const rad = ([a, b]) => new T.Vector2(a, b).multiplyScalar(Math.PI / 180);

/** Every corner of `geo` in one colour. */
export function pintada(geo, color) {
  const c = new T.Color(color);
  const n = geo.attributes.position.count;
  const v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) v.set([c.r, c.g, c.b], i * 3);
  return geo.setAttribute('color', new T.BufferAttribute(v, 3));
}

/**
 * Looks up in the photograph what is seen in the direction of each dot; until it comes, plain colours.
 * `ojo`: where it was taken from. `lon`, `lat`: the degrees it covers. `atras`: it looks at +z.
 */
export function fotografia({ ojo, lon, lat, atras = false }) {
  return new T.ShaderMaterial({
    uniforms: {
      foto: { value: null },
      hay: { value: 0 },
      ojo: { value: new T.Vector3(...ojo) },
      lon: { value: rad(lon) },
      lat: { value: rad(lat) },
      gira: { value: atras ? -1 : 1 },
    },
    vertexShader: `
      attribute vec3 color;
      varying vec3 vLugar;
      varying vec3 vColor;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vLugar = position;
        vColor = color;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D foto;
      uniform float hay;
      uniform float gira;
      uniform vec3 ojo;
      uniform vec2 lon;
      uniform vec2 lat;
      varying vec3 vLugar;
      varying vec3 vColor;
      void main() {
        vec3 d = vLugar - ojo;
        vec2 a = vec2(atan(d.x * gira, -d.z * gira), atan(d.y, length(d.xz)));
        vec2 uv = vec2((a.x - lon.x) / (lon.y - lon.x), (lat.y - a.y) / (lat.y - lat.x));
        gl_FragColor = vec4(mix(vColor, texture2D(foto, uv).rgb, hay), 1.0);
        #include <colorspace_fragment>
      }`,
    side: T.DoubleSide,
    toneMapped: false,
  });
}
/** Brings the picture of a `fotografia`. */
export async function revelar(material, ruta) {
  const foto = await textura(ruta);
  foto.generateMipmaps = false;
  foto.minFilter = T.LinearFilter;
  material.uniforms.foto.value = foto;
  material.uniforms.hay.value = 1;
}

/**
 * Walls for a photograph: `perfil` goes up and away, [[how far, height], ...], and `ancho` is how wide
 * they are to each side. They face the place at `giro`, from `x`, `z`.
 */
export function telon(perfil, ancho, giro, x, z) {
  const p = [];
  const indice = [];
  for (const [d, y] of perfil) p.push(-ancho, y, -d, ancho, y, -d);
  for (let i = 0; i < perfil.length - 1; i++) {
    const a = i * 2;
    indice.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
  g.setIndex(indice);
  return g.rotateY(giro).translate(x, 0, z);
}

/**
 * A whole room in one photograph, floor included; `medidas`: its width, height and length. Both ends
 * are alike, so whoever plays from the other one sees it turned around. `paso`: how high people walk.
 */
export function cuarto(medidas, foto, ruta, color, paso = 0.004) {
  const g = new T.Group();
  const caja = new T.BoxGeometry(...medidas).translate(0, medidas[1] / 2, 0);
  const m = fotografia(foto);
  const paredes = new T.Mesh(pintada(caja, color), m);
  paredes.frustumCulled = false;
  paredes.renderOrder = 9; // only the dots that nothing covers get drawn
  revelar(m, ruta).catch(() => null);
  const sombras = new T.Mesh(
    new T.PlaneGeometry(medidas[0], medidas[2]).rotateX(-Math.PI / 2),
    new T.ShadowMaterial({ opacity: 0.42 }),
  );
  sombras.position.y = paso;
  sombras.receiveShadow = true;
  sombras.renderOrder = -1;
  g.add(paredes, sombras);
  return g;
}

/**
 * Ground seen from nearby: a wide picture with what is painted on it, times a small one that repeats
 * every `paso` metres with its grain. `opciones`: for the material.
 */
export function suelo(ancho, largo, paso, { tinte = '#fff', ...opciones } = {}) {
  const m = new T.MeshStandardMaterial({ roughness: 1, ...opciones });
  const grano = { value: null };
  m.onBeforeCompile = (s) => {
    s.uniforms.grano = grano;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D grano;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        #ifdef USE_MAP
          vec2 g = vMapUv * vec2(${(ancho / paso).toFixed(3)}, ${(largo / paso).toFixed(3)});
          diffuseColor.rgb *= texture2D(grano, g).rgb * 2.0;
        #endif`,
      );
  };
  const piso = new T.Mesh(new T.PlaneGeometry(ancho, largo).rotateX(-Math.PI / 2), m);
  piso.receiveShadow = true;
  /** `mapa`, `repite`: the two pictures. */
  piso.pintar = async (mapa, repite) => {
    const [a, b] = await Promise.all([textura(mapa), textura(repite, false)]);
    b.wrapS = b.wrapT = T.RepeatWrapping;
    a.anisotropy = b.anisotropy = 8;
    a.flipY = true;
    a.needsUpdate = true;
    grano.value = b;
    m.map = a;
    m.color.set(tinte);
    m.needsUpdate = true;
  };
  /** More ground past the far edge (-z): the last `tira` metres of it, there and back `n` times. */
  piso.seguir = (tira, n) => {
    for (let i = 0; i < n; i++) {
      const g = new T.PlaneGeometry(ancho, tira).rotateX(-Math.PI / 2);
      const { uv } = g.attributes;
      for (let k = 0; k < 4; k++) {
        const lejos = uv.getY(k) === 1 ? i + 1 : i;
        uv.setY(k, 1 - ((lejos % 2) * tira) / largo);
      }
      const t = new T.Mesh(g, m);
      t.position.z = -largo / 2 - tira * (i + 0.5);
      t.receiveShadow = true;
      piso.add(t);
    }
  };
  return piso;
}

/** Puts the skin of a ball, when it comes, on a material for a sphere. */
export async function forrar(material, ruta) {
  const [map, normalMap] = await Promise.all([
    textura(`${ruta}-color-1.webp`),
    textura(`${ruta}-relieve-1.webp`, false),
  ]);
  for (const t of [map, normalMap]) {
    t.flipY = true; // laid as three.js lays a sphere
    t.needsUpdate = true;
  }
  material.color.set('#fff');
  Object.assign(material, { map, normalMap }).needsUpdate = true;
}

const VECINOS = 8; // in the picture of the public
/**
 * The neighbours: flat pictures, sitting or with their arms up. `filas`: [z, y, how lit] of each row;
 * they look at +z, or at -z if `atras`. `tinte`: the colour of the light they get.
 */
export class Publico {
  constructor({ filas, n = 17, paso = 0.7, tinte = [1, 1, 1], atras = false, tam = 1 }) {
    const geo = new T.PlaneGeometry(0.81 * tam, 1.296 * tam).translate(0, 1.24 * tam, 0);
    if (atras) geo.rotateY(Math.PI);
    const quien = new Float32Array(n * filas.length * 3); // who, standing or not, and how lit
    this.lugares = [];
    for (const [f, [z, y, luz]] of filas.entries()) {
      for (let i = 0; i < n; i++) {
        const k = this.lugares.length;
        const x = (i - (n - 1) / 2) * paso + (f % 2) * paso * 0.5 + Math.sin(k * 7.3) * 0.07;
        quien.set([(i * 3 + f * 2 + (i >> 3)) % VECINOS, 0, luz], k * 3);
        this.lugares.push([x, y + Math.sin(k * 3.1) * 0.05, z, k * 1.7]);
      }
    }
    this.quien = new T.InstancedBufferAttribute(quien, 3);
    geo.setAttribute('quien', this.quien);
    const mat = new T.ShaderMaterial({
      uniforms: { foto: { value: null }, tinte: { value: new T.Vector3(...tinte) } },
      vertexShader: `
        attribute vec3 quien;
        varying vec2 vUv;
        varying float vLuz;
        void main() {
          vUv = vec2((uv.x + quien.x) / ${VECINOS}.0, (mix(0.985, 0.015, uv.y) + quien.y) / 2.0);
          vLuz = quien.z * (0.6 + 0.4 * uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D foto;
        uniform vec3 tinte;
        varying vec2 vUv;
        varying float vLuz;
        void main() {
          vec4 c = texture2D(foto, vUv);
          if (c.a < 0.3) discard;
          gl_FragColor = vec4(c.rgb * tinte * vLuz, clamp((c.a - 0.3) * 2.5, 0.0, 1.0));
          #include <colorspace_fragment>
        }`,
      alphaToCoverage: true,
      toneMapped: false,
      side: T.DoubleSide,
    });
    this.m = new T.InstancedMesh(geo, mat, this.lugares.length);
    this.m.frustumCulled = this.m.visible = false;
    this.m.renderOrder = 7;
  }
  async traer(ruta = '/assets/boxeo/modelos/publico-1.webp') {
    this.m.material.uniforms.foto.value = await textura(ruta);
    this.m.visible = true;
  }
  /** `animo`, 0 to 1: the more they liked it, the more of them get up. */
  mover(t, animo) {
    this.lugares.forEach(([x, y, z, f], i) => {
      const parado = animo > 0.22 + ((i * 7) % 10) * 0.07;
      const ritmo = Math.abs(Math.sin(t * (3 + (i % 3)) + f));
      const salta = ritmo * (0.008 + animo * 0.13) + (parado ? 0.1 : 0);
      this.quien.setY(i, parado ? 1 : 0);
      M.makeScale(i % 2 ? 1 : -1, 1, 1).setPosition(x, y + salta, z);
      this.m.setMatrixAt(i, M);
    });
    this.quien.needsUpdate = true;
    this.m.instanceMatrix.needsUpdate = true;
  }
}
