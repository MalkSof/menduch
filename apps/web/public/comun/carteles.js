// The advertisers' signs as pieces for a 3D scene. Who is on them: anunciantes.js.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { lienzo, malla, mate } from '../ping-pong/piezas.js';
import { enCartel, pintarCartel } from './anunciantes.js';

const [ANCHO, ALTO] = [1024, 300];

function impreso(a) {
  const map = lienzo(ANCHO, ALTO, (x, w, h) => pintarCartel(x, w, h, a));
  if (a.logo) {
    const dibujo = new Image();
    dibujo.addEventListener('load', () => {
      pintarCartel(map.image.getContext('2d'), ANCHO, ALTO, a, dibujo);
      map.needsUpdate = true;
    });
    dibujo.src = a.logo;
  }
  // A light of its own, so that it reads the same in a dim gym and in the sun.
  return mate('#fff', { map, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.25 });
}

/**
 * The `n` different signs of a game. `poner(i, ancho, x, y, z, giro, angosta)` makes a board with the
 * `i`th; `angosta` is its `[ancho, x, y]` on an upright phone, where the sides of the scene are out of
 * the picture. The scene says which one goes with `poner.acomodar(aspecto)`.
 */
export function carteles(juego, n = 2) {
  const caras = enCartel(juego, n).map(impreso);
  const canto = mate('#10151c');
  const puestos = [];
  function poner(i, ancho, x, y, z, giro = 0, angosta = null) {
    const alto = (ancho * ALTO) / ANCHO;
    const cartel = [canto, canto, canto, canto, caras[i % n], canto];
    const m = malla(new T.BoxGeometry(ancho, alto, 0.05), cartel, x, y, z);
    m.rotation.y = giro;
    if (angosta) puestos.push([m, [ancho, x, y], angosta]);
    return m;
  }
  poner.acomodar = (aspecto) => {
    for (const [m, ancha, angosta] of puestos) {
      const [ancho, x, y] = aspecto < 0.85 ? angosta : ancha;
      m.position.set(x, y, m.position.z);
      m.scale.set(ancho / ancha[0], ancho / ancha[0], 1);
    }
  };
  return poner;
}
