// Dresses a `Persona` with what Blender made: the body with its clothes, and hands with fingers.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';
import { malla } from '../ping-pong/piezas.js';
import { modelo, telas } from './modelo.js';
import { Piel, traer } from './piel.js';

export const GENTE = '/assets/comun/gente';

const formas = {};
/** `cual`: 'abierta', 'puno', 'arquero'... `lado`: 1 if the thumb goes to +x. `tinte`: of a glove. */
export async function laMano(cual, lado, piel, tinte = '') {
  formas[cual] ??= modelo(`${GENTE}/${cual}`);
  formas[`${cual}-${tinte}`] ??= telas(`${GENTE}/${cual}`, tinte && `-${tinte}`);
  const [forma, tela] = await Promise.all([formas[cual], formas[`${cual}-${tinte}`]]);
  const m = tela.clone();
  if (piel) m.color.set(piel);
  const g = new T.Group();
  const q = malla(forma.mallas[cual], m);
  q.scale.x = lado;
  g.add(q);
  g.tela = m;
  return g;
}

/** What each one sees of their own arm, from the wrist at the origin down to the elbow. */
export const antebrazo = (color) => laMano('antebrazo', 1, color);

/**
 * Puts on the body made with Blender; until then, and without it, the simple one stays. `manos`: what
 * the right hand and the left one are doing.
 */
export async function vestir(persona, nombre, manos = ['puno', 'abierta']) {
  const { brazos, piernas, g, torso } = persona;
  const [partes, ...dedos] = await Promise.all([
    traer(`${GENTE}/${nombre}`),
    // Their right arm is the first one, at -x.
    ...manos.map((m, i) => laMano(m, i ? -1 : 1, null)),
  ]);
  const buena = new Piel(partes, persona);
  g.remove(torso);
  brazos.forEach((b, i) => {
    g.remove(b.alto, b.bajo, b.puno);
    b.puno = dedos[i];
    b.puno.tela.color.set(partes[0].piel);
    b.puno.scale.setScalar(0.55 + 0.5 * (persona.p.ancho ?? 1));
    g.add(b.puno);
  });
  for (const l of piernas) g.remove(l.muslo, l.canilla, l.zapa);
  g.add(buena.g);
  persona.buena = buena;
}

/** Nobody is seen changing clothes: they come out when ready, or as they are if it takes long. */
export async function entrar(promesa, sale) {
  const tarde = setTimeout(() => sale(), 6000);
  try {
    await promesa;
  } catch {
    // Without the good body, the simple one.
  }
  clearTimeout(tarde);
  sale();
}
