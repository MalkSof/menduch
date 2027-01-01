// Models made with Blender (apps/web/scripts/graficos), ready for three.js: a `.bin` with the shape and
// three pictures with its colour, its bumps and its shade.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';

/** One picture. `color`: it is meant to be seen, and not numbers. */
export async function textura(ruta, color = true) {
  const t = await new T.TextureLoader().loadAsync(ruta);
  if (color) t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** `ruta` without `-1.bin`. `tinte`: which of its colours, for those that come in several. */
export async function telas(ruta, tinte = '') {
  const [map, normalMap, luz] = await Promise.all([
    textura(`${ruta}${tinte}-color-1.webp`),
    textura(`${ruta}-relieve-1.webp`, false),
    textura(`${ruta}-luz-1.webp`, false),
  ]);
  return new T.MeshStandardMaterial({ map, normalMap, aoMap: luz, roughnessMap: luz });
}

/** What the file says about the model, with its shapes in `mallas`. */
export async function modelo(ruta) {
  const r = await fetch(`${ruta}-1.bin`);
  if (!r.ok) throw new Error(`${ruta}: ${r.status}`);
  const abierto = r.body.pipeThrough(new DecompressionStream('gzip'));
  const b = await new Response(abierto).arrayBuffer();
  const largo = new Uint32Array(b, 0, 1)[0];
  const d = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, largo)));
  const en = (Tipo, donde, n) => new Tipo(b, 4 + largo + donde, n);
  for (const [nombre, m] of Object.entries(d.mallas)) {
    const g = new T.BufferGeometry();
    // Places come as whole numbers inside a cube; skinned ones have to be in metres.
    const q = en(Int16Array, m.pos, m.n * 3);
    const p = new Float32Array(m.n * 3);
    for (let i = 0; i < p.length; i++) p[i] = (q[i] / 32767) * m.e + m.c[i % 3];
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.setAttribute('normal', new T.BufferAttribute(en(Int8Array, m.nor, m.n * 3), 3, true));
    if (m.uv !== undefined)
      g.setAttribute('uv', new T.BufferAttribute(en(Uint16Array, m.uv, m.n * 2), 2, true));
    if (m.hue !== undefined) {
      g.setAttribute('skinIndex', new T.BufferAttribute(en(Uint8Array, m.hue, m.n * 4), 4));
      g.setAttribute('skinWeight', new T.BufferAttribute(en(Uint8Array, m.pes, m.n * 4), 4, true));
    }
    g.setIndex(new T.BufferAttribute(en(Uint16Array, m.tri, m.nt), 1));
    g.computeBoundingSphere();
    d.mallas[nombre] = g;
  }
  return d;
}
