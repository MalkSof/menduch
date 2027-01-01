// Playing with the camera: the hand is the paddle. Gets people in front of it one step at a time,
// turns their swings into strokes and says when somebody cannot be seen. One person, or two side by
// side; each one is 0 (the left of the screen) or 1.
import { Camara, dibujarCuerpo } from '../camara/camara.js';
import { Cuerpo } from '../tenis/cuerpo.js';
import { dibujarQR } from '../vuelta-portena/qr.js';

const $ = (id) => document.getElementById(id);
export const COLORES = ['#ff6a5c', '#f2b92f'];
const RETRASO = 0.05; // seconds a camera takes to hand over what it saw
const LEVANTAR = 800; // ms with a hand up to begin
const PERDIDO = 1200; // ms out of sight before the match stops
const VUELVE = 600; // ms back in sight before it goes on
// A paddle needs less of a swing than a racket: shoulder widths per second.
const GOLPE = { umbral: 4.8, tope: 18 };
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

export class Ojos {
  /**
   * @param {{
   *   golpe: (i: number, g: any) => void,
   *   listo: () => void,
   *   falla: (texto: string) => void,
   *   toc: () => void,
   * }} a `listo`: everybody is in place, with the hand they play with chosen.
   */
  constructor(a) {
    this.a = a;
    this.lista = this.prepara = false;
    this.personas = 1;
    this.listos = [false, false];
    this.ultimos = [null, null]; // the last body of each, to draw them
    this.cuerpos = [0, 1].map((i) => new Cuerpo((g) => this.pego(i, g), GOLPE));
  }
  get todos() {
    return this.cuerpos.slice(0, this.personas);
  }

  /** `mano`: they have just played, so nothing is asked again. */
  prender({ personas = 1, conCelu = false, mano = null }) {
    this.personas = personas;
    this.listos = [false, false];
    this.ultimos = [null, null];
    for (const c of this.cuerpos) c.borrar();
    this.lista = false;
    this.prepara = !mano;
    this.entro = performance.now();
    if (mano) {
      this.cuerpos[0].mano = mano;
      this.lista = true;
    }
    $('prepara').hidden = !this.prepara;
    $('espejo').hidden = $('enlace').hidden = true;
    $('espejo').classList.toggle('dos', personas === 2);
    $('espejo').lastElementChild.hidden = personas !== 2;
    $('prepSin').hidden = personas === 2;
    this.camara ??= new Camara({
      cuerpo: (c) => this.llega(c),
      estado: (e) => this.cambia(e),
    });
    this.camara.personas = personas;
    void (conCelu ? this.camara.conCelu() : this.camara.prenderAca());
  }
  apagar() {
    this.lista = this.prepara = false;
    $('prepara').hidden = true;
    if (this.camara && this.camara.fase !== 'apagada') this.camara.apagar();
  }

  cambia({ fase, error, texto }) {
    if (error) {
      const avisa = this.prepara || this.lista;
      this.apagar();
      if (avisa) this.a.falla(texto);
      return;
    }
    if (!this.prepara) return;
    const { link } = this.camara;
    $('enlace').hidden = fase !== 'esperando' || !link;
    if (fase === 'pidiendo') this.decir('Prendiendo la cámara');
    else if (fase === 'cargando') this.decir('Ya casi', 'La primera vez tarda un ratito.');
    else if (fase === 'esperando' && link) {
      dibujarQR($('qrCamara'), link);
      this.decir('Apuntá la cámara del celu acá', 'Después dejalo parado, mirándote.');
    } else if (fase === 'esperando') this.decir('Ya casi');
  }
  decir(titulo, detalle = '') {
    // Only when it changes: screen readers say it aloud each time.
    if ($('tPrepara').textContent !== titulo) $('tPrepara').textContent = titulo;
    if ($('xPrepara').textContent !== detalle) $('xPrepara').textContent = detalle;
  }

  llega(c) {
    const i = c.quien === 1 ? 1 : 0;
    // One picture without the body is not worth a blink in the mirror.
    if (c.p || c.t - (this.ultimos[i]?.t ?? 0) > 300) this.ultimos[i] = c;
    this.cuerpos[i].muestra(c);
    if (this.prepara) this.acomodar(c);
  }
  pego(i, g) {
    if (!this.lista) return;
    // The camera's x grows to the player's right; a phone counts a sweep to the left as positive.
    this.a.golpe(i, {
      fuerza: g.fuerza,
      efecto: g.efecto,
      lado: -g.lado,
      edad: (performance.now() - g.t) / 1000 + RETRASO,
    });
  }

  /** One thing to do at a time: be seen, step back, raise the hand you play with. */
  acomodar(c) {
    $('espejo').hidden = false;
    $('enlace').hidden = true;
    const v = $('vista');
    const ancho = Math.round(v.height * (c.ancho || 4 / 3));
    if (v.width !== ancho) v.width = ancho;
    this.retratar(v, true);
    const { todos } = this;
    const dos = todos.length === 2;
    const ahora = performance.now();
    const seVe = (u) => ahora - u.visto < 400;
    // In a narrow picture the arm needs more room, or the swing ends outside it.
    const lejos = todos.every((u) => u.escala < Math.min(0.36, (c.ancho || 4 / 3) * 0.36));
    if (dos && c.ancho < 1) {
      this.listos = [false, false];
      this.decir('Acostá el celu', 'Así entran los dos.');
      return;
    }
    if (!todos.every(seVe)) {
      this.listos = [false, false];
      if (dos)
        this.decir('Pónganse los dos frente a la cámara', 'Uno al lado del otro, bien separados.');
      else if (document.body.classList.contains('esCelu'))
        this.decir(
          'Apoyá el celu parado',
          'Ponete adelante: se tienen que ver tu cabeza y tus brazos.',
        );
      else this.decir('Ponete frente a la cámara', 'Se tienen que ver tu cabeza y tus brazos.');
    } else if (!lejos) this.decir(dos ? 'Aléjense dos pasos' : 'Alejate dos pasos');
    else {
      this.decir(
        dos ? 'Levanten la mano con la que juegan' : 'Levantá la mano con la que jugás',
        dos ? 'Los dos, hasta que se llene la barra.' : 'Esa mano va a ser tu paleta.',
      );
    }
    const barras = $('espejo').querySelectorAll('.carga i');
    todos.forEach((u, i) => {
      const va = lejos && seVe(u) ? lim(u.arribaHace(c.t) / LEVANTAR, 0, 1) : 0;
      if (va === 1 && !this.listos[i]) {
        this.listos[i] = true;
        u.mano = u.levantada;
        u.centrar();
        this.a.toc();
      }
      barras[i].style.transform = `scaleX(${this.listos[i] ? 1 : va})`;
    });
    if (!todos.every((_, i) => this.listos[i])) return;
    this.prepara = false;
    this.lista = true;
    $('prepara').hidden = true;
    this.a.listo();
  }

  /** Whether the match has to wait because somebody is out of sight, or can go on: null if neither. */
  falta(ahora) {
    if (!this.lista) return null;
    const hace = Math.max(...this.todos.map((u) => ahora - Math.max(u.visto, this.entro)));
    if (hace > 400) this.vuelve = 0;
    else this.vuelve ||= ahora;
    if (hace > PERDIDO) return true;
    return this.vuelve && ahora - this.vuelve > VUELVE ? false : null;
  }
  /** Somebody has had a hand up for a while: "again!". */
  get pideOtra() {
    const t = performance.now();
    return (
      this.lista && this.todos.some((u) => t - u.visto < 400 && u.arribaHace(u.visto) > LEVANTAR)
    );
  }
  /** Where a hand is, in shoulder widths from the middle of the table and from the shoulders. */
  mano(i) {
    const u = this.cuerpos[i];
    const m = this.lista && performance.now() - u.visto < 300 && u.manos[u.mano];
    return m ? { x: m.x + u.lateral, y: m.y } : null;
  }

  /** What the camera sees, like in a mirror. A phone sends no picture: only the figure. */
  retratar(lienzo, conImagen) {
    const x = lienzo.getContext('2d');
    const { width: w, height: h } = lienzo;
    x.clearRect(0, 0, w, h);
    if (conImagen && this.camara.video.srcObject) {
      x.save();
      x.scale(-1, 1);
      x.drawImage(this.camara.video, -w, 0, w, h);
      x.restore();
    }
    this.todos.forEach((_, i) => dibujarCuerpo(lienzo, this.ultimos[i], COLORES[i]));
  }
}
