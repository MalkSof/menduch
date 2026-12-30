// Small helpers to build things out of simple shapes and painted canvases, and the paddle.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';

export const lienzo = (w, h, pintar) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
export const mate = (color, extra = {}) =>
  new T.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
export const malla = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
};

export function paleta(goma) {
  const g = new T.Group();
  const forma = new T.Shape();
  forma.absellipse(0, 0.105, 0.077, 0.083, 0, Math.PI * 2);
  const hoja = new T.ExtrudeGeometry(forma, {
    depth: 0.012,
    bevelEnabled: false,
    curveSegments: 40,
  });
  hoja.translate(0, 0, -0.006);
  const canto = mate('#d9b27a');
  const roja = mate(goma, { roughness: 0.55, emissive: goma, emissiveIntensity: 0.3 });
  g.add(malla(hoja, [roja, canto]));
  const atras = malla(
    new T.CircleGeometry(1, 40),
    mate('#191919', { roughness: 0.55 }),
    0,
    0.105,
    -0.0065,
  );
  atras.scale.set(0.077, 0.083, 1);
  atras.rotation.y = Math.PI;
  g.add(atras);
  g.add(malla(new T.BoxGeometry(0.03, 0.1, 0.026), mate('#a8703a'), 0, -0.02, 0));
  return g;
}
