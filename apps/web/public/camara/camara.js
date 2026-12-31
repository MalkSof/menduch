// The camera of the games: the one on this device, or a phone's that joins with a QR. Either way
// the game gets the same bodies (see cuerpo.js). The picture never leaves the device that takes it:
// a phone finds the body by itself and sends only its points.
//
//   const cam = new Camara({ cuerpo: (c) => juego.mirar(c), estado: (e) => pintar(e) });
//   boton.onclick = () => cam.prenderAca();   // or cam.conCelu(), and show cam.codigo / cam.link
//
// With `personas: 2`, two people in front of the same camera: every picture brings two bodies, one
// call each, with `quien` 0 (left of the screen) and 1 (right), and `p` null for whoever is missing.
//
// `estado` gets { fase, error, texto }. fase: 'apagada', 'pidiendo' (the permission), 'cargando',
// 'lista' (bodies are coming), 'esperando' (a phone with the code). error: null, 'permiso',
// 'sinCamara', 'ocupada', 'carga' or 'conexion', with `texto` to show as it is.
import { Enlace } from '../vuelta-portena/enlace.js';
import { antesDeLaCamara, camaraBloqueada } from '../comun/permiso.js';
import { Pareja, Reloj, armarCuerpo, desempaquetar } from './cuerpo.js';

export { dibujarCuerpo } from './cuerpo.js';

const TEXTOS = {
  permiso: 'La cámara está apagada. Hay que permitirla para jugar así.',
  sinCamara: 'No encontré ninguna cámara acá. Podés usar la de tu celu.',
  ocupada: 'Otro programa está usando la cámara. Cerralo y probá de nuevo.',
  carga: 'No se pudo cargar el juego de cámara. Fijate la conexión y probá de nuevo.',
  conexion: 'No hay conexión con el servidor. Recargá la página.',
};
const POR_NOMBRE = {
  NotAllowedError: 'permiso',
  SecurityError: 'permiso',
  NotFoundError: 'sinCamara',
  OverconstrainedError: 'sinCamara',
  NotReadableError: 'ocupada',
  AbortError: 'ocupada',
};
const LADO = 480; // pixels: more does not find the body any better

export class Camara {
  /** @param {{ cuerpo: (c: any) => void, estado?: (e: any) => void, personas?: number }} a */
  constructor({ cuerpo, estado = () => {}, personas = 1 }) {
    this.personas = personas; // can be changed at any time
    this.a = { cuerpo, estado };
    this.video = document.createElement('video');
    this.video.muted = this.video.playsInline = true;
    this.fase = 'apagada';
    this.codigo = this.enlace = this.corriente = null;
    this.turno = 0; // whatever was started before the last change is no longer wanted
  }
  poner(fase, error = null, texto = TEXTOS[error] ?? '') {
    this.fase = fase;
    this.a.estado({ fase, error, texto });
  }
  /** Where the phone has to go. Null until there is a code. */
  get link() {
    const base = new URL('/camara/celu.html', location.href).href;
    return this.codigo && `${base}#${this.codigo}`;
  }
  /** A made-up body, for tests: the game cannot tell. */
  inyectar(c) {
    this.a.cuerpo(c);
  }

  // -------------------------------------------------------------- this device's camera
  /** `cual`: 'user', the one that looks at whoever looks at the screen, or 'environment'. */
  async prenderAca(cual = 'user') {
    this.soltar();
    const turno = this.turno;
    this.poner('pidiendo');
    let s;
    if (!(await antesDeLaCamara())) {
      if (turno === this.turno) this.poner('apagada', 'permiso');
      return false;
    }
    if (turno !== this.turno) return false;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
      s = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: cual, width: { ideal: 640 }, height: { ideal: 480 } },
      });
    } catch (e) {
      if (turno !== this.turno) return false;
      const error = POR_NOMBRE[e.name] ?? 'sinCamara';
      this.poner('apagada', error);
      if (error === 'permiso') void camaraBloqueada();
      return false;
    }
    if (turno !== this.turno) {
      for (const p of s.getTracks()) p.stop();
      return false;
    }
    this.corriente = s;
    s.getVideoTracks()[0].addEventListener('ended', () => {
      if (this.corriente !== s) return;
      this.soltar();
      this.poner('apagada', 'ocupada');
    });
    this.poner('cargando');
    this.video.srcObject = s;
    try {
      await Promise.all([this.video.play(), this.despertar()]);
    } catch {
      if (turno !== this.turno) return false;
      this.soltar();
      this.poner('apagada', 'carga');
      return false;
    }
    if (turno !== this.turno) return false;
    this.poner('lista');
    this.mirar(turno);
    return true;
  }
  /** Loads the detector, once. Call it early so that it is ready when the camera is. */
  despertar() {
    this.despierto ||= new Promise((bien, mal) => {
      const w = (this.obrero = new Worker(new URL('./trabajador.js', import.meta.url)));
      const falla = (e) => {
        this.despierto = null;
        w.terminate();
        mal(new Error(e));
      };
      w.addEventListener('error', () => falla('worker'));
      w.addEventListener('message', ({ data }) => {
        if (data.listo) bien();
        else if (data.error) falla(data.error);
        else {
          this.ocupado = false;
          if (this.corriente) this.repartir(data);
        }
      });
    });
    return this.despierto;
  }
  repartir({ puntos, t }) {
    const { ancho } = this;
    if (this.personas < 2) return this.a.cuerpo({ ...armarCuerpo(puntos[0], ancho, t), quien: 0 });
    const cuerpos = puntos.map((p) => armarCuerpo(p, ancho, t));
    for (const c of this.pareja.repartir(cuerpos, ancho, t)) this.a.cuerpo(c);
  }
  mirar(turno) {
    this.pareja = new Pareja();
    const v = this.video;
    let visto = -1;
    this.ocupado = false;
    const otra = () => {
      if (turno !== this.turno) return;
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => void foto());
      else requestAnimationFrame(() => void foto());
    };
    const foto = async () => {
      otra();
      // One picture at a time: a slow device skips pictures instead of falling behind.
      if (this.ocupado || turno !== this.turno || !v.videoWidth || v.currentTime === visto) return;
      this.ocupado = true;
      visto = v.currentTime;
      const t = performance.now();
      const e = Math.min(1, LADO / Math.max(v.videoWidth, v.videoHeight));
      try {
        const f = await createImageBitmap(v, {
          resizeWidth: Math.round(v.videoWidth * e),
          resizeHeight: Math.round(v.videoHeight * e),
        });
        this.ancho = v.videoWidth / v.videoHeight;
        this.obrero.postMessage({ foto: f, t, personas: this.personas }, [f]);
      } catch {
        this.ocupado = false;
      }
    };
    otra();
  }

  // -------------------------------------------------------------- a phone's camera
  async conCelu() {
    this.soltar();
    const turno = this.turno;
    const reloj = new Reloj();
    this.poner('esperando');
    const enlace = (this.enlace = new Enlace({
      par: (hay) => {
        if (turno === this.turno) this.poner(hay ? 'cargando' : 'esperando');
      },
      llega: (d) => {
        if (turno !== this.turno) return;
        if (this.fase !== 'lista') this.poner('lista');
        const ahora = performance.now();
        const c = desempaquetar(d);
        c.t = reloj.pasar(c.t, ahora);
        this.a.cuerpo(c);
      },
    }));
    enlace.llama = true;
    // The phone finds the bodies: it has to know how many.
    this.pide = setInterval(() => enlace.par && enlace.mandar([this.personas]), 1000);
    try {
      await enlace.conectar(async () => {
        try {
          const { code } = await enlace.pedir('open');
          if (turno !== this.turno) return;
          this.codigo = code;
          this.poner('esperando');
        } catch (e) {
          if (turno === this.turno) this.poner('esperando', 'conexion', e.message);
        }
      });
    } catch {
      if (turno === this.turno) this.poner('apagada', 'conexion');
    }
  }

  // --------------------------------------------------------------
  soltar() {
    this.turno++;
    for (const p of this.corriente?.getTracks() ?? []) p.stop();
    this.corriente = this.video.srcObject = null;
    clearInterval(this.pide);
    this.enlace?.cerrar();
    this.enlace = this.codigo = null;
  }
  apagar() {
    this.soltar();
    this.poner('apagada');
  }
}
