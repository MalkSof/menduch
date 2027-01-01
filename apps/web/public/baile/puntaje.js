// How well somebody is dancing: what the camera saw of them against the pose the dancer had at that
// moment. No DOM and no clock of its own, so that it can be tested.
//
// Nobody is as tall as the dancer nor stands at the same distance, so everything is measured from the
// shoulders and in arms. People also copy a little late, and the camera adds its own delay: each mark
// looks for the delay that suits them best, and being late only costs in "ritmo". Standing still
// with the right pose is not dancing: the movement has to be there too.
import { GRUPO, LARGO_BRAZO, PASOS, esqueleto } from './pasos.js';

const lim = (v, a, b) => Math.min(b, Math.max(a, v));
const rampa = (v, mal, bien) => lim((v - mal) / (bien - mal), 0, 1);
const LADOS = ['I', 'D'];
const TARDE = Array.from({ length: 17 }, (_, i) => -0.16 + i * 0.05); // seconds
const USUAL = 0.25; // what anybody takes, camera included

export const NIVELES = [
  { desde: 0.78, texto: '¡Perfecto!', vale: 3 },
  { desde: 0.58, texto: '¡Muy bien!', vale: 2 },
  { desde: 0.34, texto: '¡Bien!', vale: 1 },
  { desde: 0, texto: '¡Vamos, copiame!', vale: 0 },
];
export const nivelDe = (q) => NIVELES.findIndex((n) => q >= n.desde);
/** One star for each of these points. */
export const ESTRELLAS = [15, 35, 52, 68, 82];
export const estrellas = (puntos) => ESTRELLAS.filter((e) => puntos >= e).length;

/** What is compared, out of points with y downwards. `brazo`: how long an arm is there. */
function medir(p, brazo, ve = () => true) {
  const r = {};
  for (const k of LADOS) {
    const h = p[`hombro${k}`];
    const rel = (n) => [(p[n].x - h.x) / brazo, (p[n].y - h.y) / brazo];
    r[`mano${k}`] = ve(`mano${k}`) ? rel(`mano${k}`) : null;
    r[`codo${k}`] = ve(`codo${k}`) ? rel(`codo${k}`) : null;
    // A raised foot is measured against the other one.
    r[`pie${k}`] = null;
  }
  const [a, b] = LADOS.map((k) => `tobillo${k}`);
  if (ve(a) && ve(b)) {
    r.pieI = [0, lim((p[a].y - p[b].y) / brazo, -1.5, 0)];
    r.pieD = [0, lim((p[b].y - p[a].y) / brazo, -1.5, 0)];
  }
  r.medio = [(p.hombroI.x + p.hombroD.x) / 2 / brazo, 0];
  return r;
}
/** The dancer's, at a beat. */
function guia(coreo, t) {
  const e = esqueleto(coreo.pose(t));
  const p = Object.fromEntries(Object.entries(e).map(([k, [x, y]]) => [k, { x, y: -y }]));
  return medir(p, LARGO_BRAZO);
}
const largo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** What to compare and how much it matters. `justo`, `lejos`: arms away that are right, and wrong. */
const PARTES = [
  { n: 'manoI', peso: 1, justo: 0.22, lejos: 0.85, de: 'brazos' },
  { n: 'manoD', peso: 1, justo: 0.22, lejos: 0.85, de: 'brazos' },
  { n: 'codoI', peso: 0.35, justo: 0.18, lejos: 0.6, de: 'brazos' },
  { n: 'codoD', peso: 0.35, justo: 0.18, lejos: 0.6, de: 'brazos' },
  { n: 'pieI', peso: 0.8, justo: 0.3, lejos: 0.8, de: 'cuerpo', siMueve: 0.15 },
  { n: 'pieD', peso: 0.8, justo: 0.3, lejos: 0.8, de: 'cuerpo', siMueve: 0.15 },
  { n: 'medio', peso: 0.5, justo: 0.2, lejos: 0.7, de: 'cuerpo', siMueve: 0.07, suelto: true },
];
const nota = ([s, p]) => (p ? s / p : null);
const media = (v) => v.reduce((s, x) => s + x, 0) / (v.length || 1);
const centro = (v) => [media(v.map((p) => p[0])), media(v.map((p) => p[1]))];
const vaiven = (v) => {
  const [x, y] = centro(v);
  return Math.sqrt(media(v.map((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2)));
};

export class Puntaje {
  /** @param {{ coreo: any, tiempo: number, cuenta: number, cada: number }} tema */
  constructor(tema) {
    this.tema = tema;
    this.fotos = []; // { t (seconds of the song), m }
    this.marcas = []; // one for each that ended: { paso, q, brazos, cuerpo, tarde }
    this.brazo = 0;
    this.tarde = USUAL; // how late they usually are
    this.ahora = { I: 0, D: 0 }; // how well each arm is going
  }
  get total() {
    return ((this.tema.coreo.pasos.length - this.tema.cuenta) * GRUPO) / this.tema.cada;
  }
  /** 0 to 100, over the whole song: it only goes up. */
  get puntos() {
    return Math.round(
      (this.marcas.reduce((s, m) => s + lim(m.q * 1.12, 0, 1), 0) / this.total) * 100,
    );
  }

  /** A body of the camera (camara/cuerpo.js), and the second of the song when it was taken. */
  ver({ p }, t) {
    if (!p || p.hombroI.v < 0.5 || p.hombroD.v < 0.5) return;
    const ultima = this.fotos.at(-1);
    if (ultima && t <= ultima.t) return;
    // Arms look shorter when they point to the camera: the longest they were lately is the good one.
    const hombros = largo(p.hombroI, p.hombroD);
    const mide = (k) =>
      Math.min(p[`codo${k}`].v, p[`mano${k}`].v) < 0.3
        ? 0
        : largo(p[`hombro${k}`], p[`codo${k}`]) + largo(p[`codo${k}`], p[`mano${k}`]);
    const pasa = ultima ? t - ultima.t : 0;
    this.brazo = Math.max(...LADOS.map(mide), this.brazo * 0.985 ** pasa, hombros * 1.15);
    const m = medir(p, this.brazo, (n) => p[n].v > 0.35);
    this.fotos.push({ t, m });
    while (this.fotos[0].t < t - 9) this.fotos.shift();
    this.mirarBrazos(m, t);
  }
  /** Right now, for the small mirror. */
  mirarBrazos(m, t) {
    const g = this.guia(t - this.tarde);
    for (const k of LADOS) {
      const mano = m[`mano${k}`];
      const e = mano ? Math.hypot(mano[0] - g[`mano${k}`][0], mano[1] - g[`mano${k}`][1]) : 2;
      this.ahora[k] += (rampa(e, 1, 0.35) - this.ahora[k]) * 0.35;
    }
  }
  guia(t) {
    return guia(this.tema.coreo, t / this.tema.tiempo);
  }

  /** The song got to `t`: closes the marks that ended. Returns the last one closed, or null. */
  avanzar(t) {
    const { tema } = this;
    let nueva = null;
    while (this.marcas.length < this.total) {
      const desde = (tema.cuenta * GRUPO + this.marcas.length * tema.cada) * tema.tiempo;
      const hasta = desde + tema.cada * tema.tiempo;
      if (t < hasta + 0.45) break; // whoever goes late is still doing it
      nueva = this.calificar(desde, hasta);
      this.marcas.push(nueva);
    }
    return nueva;
  }
  calificar(desde, hasta) {
    const { tema } = this;
    const paso = tema.coreo.paso((desde + hasta) / 2 / tema.tiempo);
    const nada = { paso, q: 0, brazos: 0, cuerpo: 0, tarde: null };
    const hay = this.fotos.filter((f) => f.t > desde - 0.2 && f.t < hasta + 0.75);
    // Three pictures a second is the least that says anything.
    if (hay.length < (hasta - desde) * 3) return nada;
    let mejor = null;
    for (const tarde of TARDE) {
      const van = hay.filter((f) => f.t >= desde + tarde && f.t <= hasta + tarde);
      if (van.length < 4) continue;
      const c = this.comparar(van, tarde);
      // Between two that are about the same, the delay they usually have.
      const vale = c.q - Math.abs(tarde - this.tarde) * 0.08;
      if (!mejor || vale > mejor.vale) mejor = { ...c, vale, tarde };
    }
    if (!mejor) return nada;
    if (mejor.q > 0.4) this.tarde += (mejor.tarde - this.tarde) * 0.3;
    const { q, brazos, cuerpo, tarde } = mejor;
    return { paso, q, brazos, cuerpo, tarde };
  }
  comparar(fotos, tarde) {
    const gs = fotos.map((f) => this.guia(f.t - tarde));
    const suma = { brazos: [0, 0], cuerpo: [0, 0] };
    for (const { n, peso, justo, lejos, de, siMueve = 0, suelto } of PARTES) {
      const ve = fotos.map((f, i) => [f.m[n], gs[i][n]]).filter(([a]) => a);
      if (ve.length < fotos.length * 0.4) {
        // Hands out of the picture count as wrong; feet and body are simply left out.
        if (de === 'brazos') suma.brazos[1] += peso;
        continue;
      }
      const [suyo, bien] = [ve.map(([a]) => a), ve.map(([, b]) => b)];
      const pide = vaiven(bien);
      if (pide < siMueve) continue;
      // Where they stand in the room does not matter: only how they move from there.
      const [ca, cb] = suelto
        ? [centro(suyo), centro(bien)]
        : [
            [0, 0],
            [0, 0],
          ];
      const e = media(
        ve.map(([a, b]) => Math.hypot(a[0] - ca[0] - b[0] + cb[0], a[1] - ca[1] - b[1] + cb[1])),
      );
      const mueve = pide < 0.12 ? 1 : rampa(vaiven(suyo) / pide, 0.2, 0.75);
      const lugar = rampa(e, lejos, justo);
      suma[de][0] += peso * lugar * (0.06 + 0.94 * mueve);
      suma[de][1] += peso;
    }
    const [brazos, cuerpo] = [nota(suma.brazos) ?? 0, nota(suma.cuerpo)];
    const k = Math.min(0.35, suma.cuerpo[1] * 0.25);
    return { q: cuerpo === null ? brazos : brazos * (1 - k) + cuerpo * k, brazos, cuerpo };
  }

  /** How it went, for the end. */
  resumen() {
    const { marcas, puntos } = this;
    const de = (k) => {
      const v = marcas.map((m) => m[k]).filter((x) => x !== null);
      return v.length ? media(v) : null;
    };
    // Being on time only says something about the steps that were done.
    const hechas = marcas.filter((m) => m.tarde !== null && m.q > 0.3);
    const tarde = hechas.length ? media(hechas.map((m) => m.tarde)) : null;
    const notas = new Map();
    for (const { paso, q } of marcas) notas.set(paso, [...(notas.get(paso) ?? []), q]);
    const orden = [...notas]
      .filter(([n]) => n !== 'final')
      .map(([n, v]) => ({ paso: n, nombre: PASOS[n].nombre, q: media(v) }))
      .toSorted((a, b) => b.q - a.q);
    return {
      puntos,
      estrellas: estrellas(puntos),
      brazos: de('brazos'),
      cuerpo: de('cuerpo'),
      ritmo: tarde === null ? 0 : rampa(Math.abs(tarde - USUAL), 0.42, 0.06),
      tarde: tarde === null ? null : tarde - USUAL,
      mejor: orden[0],
      practicar: orden.at(-1),
    };
  }
}

/** Without a camera: tapping on the beat. Has the same marks as `Puntaje`. */
export class PuntajeToques extends Puntaje {
  toques = [];
  /** A tap at the second `t` of the song. Returns how close to the beat it was, 0 to 1. */
  tocar(t) {
    const b = t / this.tema.tiempo / this.cada;
    const lejos = Math.abs(b - Math.round(b)) * this.cada * this.tema.tiempo;
    const q = rampa(lejos, 0.24, 0.07);
    this.toques.push({ t, q });
    return q;
  }
  /** On fast songs, every two beats. */
  get cada() {
    return this.tema.bpm > 130 ? 2 : 1;
  }
  calificar(desde, hasta) {
    const { tema } = this;
    const paso = tema.coreo.paso((desde + hasta) / 2 / tema.tiempo);
    const van = this.toques.filter((x) => x.t > desde - 0.15 && x.t <= hasta - 0.15);
    const pide = tema.cada / this.cada;
    // Tapping like mad does not help.
    const n = van.length || 1;
    const q = (van.reduce((s, x) => s + x.q, 0) / Math.max(pide, n)) * lim((pide * 1.3) / n, 0, 1);
    return { paso, q, brazos: q, cuerpo: null, tarde: van.length ? USUAL : null };
  }
}
