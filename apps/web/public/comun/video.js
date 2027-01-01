// A video of somebody playing, to share: above, what the camera sees; below, what that does in the
// game. Only if they ask for it before playing, and only here: it is made in this device's memory
// (cinta.js), nothing is uploaded, and it leaves only when they share it or save it.
//
//   const video = new Video('boxeo', { al: 'al boxeo', lienzos, camara, cuerpos, marcador, cartel,
//     sonido, otra, antesDe });
//   video.empieza(conCamara)     a match begins
//   video.cuadro(corre)          every frame, right after the scene is drawn
//   video.jugada(vale)           something worth keeping just happened; the best ones go in
//   video.fin(reto)              the end card is showing
//   video.tirar()                they left: nothing is kept
// `video.viendo` is true while they watch it: the game must not begin again by a gesture.
import { dibujarCuerpo } from '../camara/cuerpo.js';
import { Cinta, comoGrabar } from './cinta.js';
import { cuentaVideo } from './cuenta.js';

const W = 720;
const H = 1280; // the measures of the drawing; a phone makes it smaller
const FRANJA = 96;
const CIERRE = { dura: 2.6, cps: 12 };
const LETRA = 'Archivo, system-ui, sans-serif';
const TINTA = '#0f1d2e';
const AMARILLO = '#f2c14b';
const lim = (v, a, b) => Math.min(b, Math.max(a, v));

const ESTILO = `
.grabame{display:grid;grid-template-columns:auto 1fr auto;gap:4px 14px;align-items:center;width:100%;min-height:68px;padding:10px 16px;
border:2px solid #16202c33;border-radius:14px;background:#fff;color:#16202c;text-align:left;cursor:pointer;font:800 20px/1.2 Archivo,system-ui,sans-serif}
.grabame svg{width:40px;height:40px}
.grabame small{display:block;margin-top:2px;font-weight:500;font-size:16px;line-height:1.25}
.grabame i{position:relative;width:56px;height:32px;border-radius:16px;background:#8a96a3}
.grabame i::after{content:'';position:absolute;top:4px;left:4px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .15s}
.grabame[aria-checked=true]{border-color:#12703a;background:#e9f7ee}
.grabame[aria-checked=true] i{background:#12703a}
.grabame[aria-checked=true] i::after{transform:translateX(24px)}
.grabame:focus-visible,.verVideo:focus-visible{outline:3px solid #1c6fd1;outline-offset:3px}
.grabando{position:fixed;z-index:6;display:flex;gap:6px;align-items:center;padding:3px 9px;border-radius:20px;
background:#0b1118cc;color:#fff;font:700 16px/1.2 Archivo,system-ui,sans-serif;pointer-events:none}
.grabando::before{content:'';width:11px;height:11px;border-radius:50%;background:#ff4b3e}
.verVideo{display:block;width:100%;min-height:60px;padding:8px 16px;border:0;border-radius:12px;cursor:pointer;
background:#1c6fd1;color:#fff;font:800 20px/1.2 Archivo,system-ui,sans-serif}
.verVideo:hover{background:#175cae}
.verVideo:disabled{background:#51606e;cursor:default}
.grabame[hidden],.grabando[hidden],.verVideo[hidden]{display:none}
.video{box-sizing:border-box;width:min(94vw,440px);max-height:96dvh;overflow:auto;padding:16px;border:0;border-radius:20px;background:#fff;color:#16202c;
text-align:center;font:500 18px/1.35 Archivo,system-ui,sans-serif}
.video::backdrop{background:#0b1118e6}
.video h2{margin:0 0 10px;font:800 26px/1.15 Archivo,system-ui,sans-serif;color:inherit}
.video video{display:block;width:auto;height:min(52dvh,560px);max-width:100%;margin:0 auto;border-radius:12px;background:#0f1d2e}
.video p{margin:10px 0 0;color:inherit;font-size:18px}
.video p:empty{display:none}
.video button{display:block;width:100%;min-height:56px;margin-top:10px;border:0;border-radius:14px;cursor:pointer;
background:#f2c14b;color:#16202c;font:800 21px/1.1 Archivo,system-ui,sans-serif}
.video button.otro{background:#e4e9ee}
.video button.suelto{min-height:48px;background:none;font-weight:600;font-size:18px;text-decoration:underline}
.video button:focus-visible{outline:3px solid #1c6fd1;outline-offset:3px}`;

const CAMARITA = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="10" width="24" height="20" rx="5" fill="#16202c"/>
<path d="m29 18 8-5v14l-8-5z" fill="#16202c"/><circle cx="15" cy="20" r="5" fill="#ff4b3e"/></svg>`;

const crear = (que, clase, texto = '') => {
  const e = document.createElement(que);
  e.className = clase;
  e.textContent = texto;
  return e;
};
const boton = (clase, texto, alTocar) => {
  const b = crear('button', clase, texto);
  b.type = 'button';
  b.addEventListener('click', alTocar);
  return b;
};
/** Fills the box with the picture, cutting what does not fit. `y`: 0 keeps the top, 1 the bottom. */
function cubrir(x, img, [iw, ih], [a, b, w, h], y = 0.5) {
  const e = Math.max(w / iw, h / ih);
  const [cw, ch] = [w / e, h / e];
  x.drawImage(img, (iw - cw) / 2, (ih - ch) * y, cw, ch, a, b, w, h);
}
function renglones(x, texto, ancho) {
  const r = [''];
  for (const p of texto.split(' ')) {
    const con = r.at(-1) ? `${r.at(-1)} ${p}` : p;
    if (x.measureText(con).width > ancho && r.at(-1)) r.push(p);
    else r[r.length - 1] = con;
  }
  return r;
}

export class Video {
  /**
   * @param {string} juego its folder
   * @param {{
   *   al: string,
   *   lienzos: () => HTMLCanvasElement[],
   *   camara: () => { video: HTMLVideoElement } | null,
   *   cuerpos: () => [any, string][],
   *   marcador: () => { nombre: string, valor: string | number, color: string, barra?: number }[],
   *   cartel: () => string,
   *   sonido: { c?: AudioContext, salida?: AudioNode },
   *   otra: () => void,
   *   antesDe: HTMLElement,
   *   espejito: HTMLElement,
   *   alto?: number,
   * }} a `al`: as in "Te invito a jugar al boxeo". `lienzos`: one, or two side by side. `cuerpos`:
   *   the last body of each player and its color. `barra`: 0 to 1. `otra`: play again. `antesDe`:
   *   what comes after the switch, where they choose the camera. `espejito`: the small mirror of
   *   the game, where it says that it is recording. `alto`: how much of the video is the camera.
   *   Needs `#otra` in the end card.
   */
  constructor(juego, a) {
    this.juego = juego;
    this.a = a;
    this.quiere = this.viendo = false;
    this.alto = a.alto ?? 610;
    this.abajo = this.alto + FRANJA;
    this.chico = matchMedia('(pointer: coarse)').matches;
    const k = this.chico ? 0.75 : 1;
    this.medida = { ancho: W * k, alto: H * k, cps: 30, bits: this.chico ? 2_800_000 : 4_500_000 };
    void this.ofrecer();
  }
  async ofrecer() {
    this.como = await comoGrabar(this.medida);
    if (!this.como) return; // this browser cannot: nothing is offered
    document.head.append(crear('style', '', ESTILO));
    const b = (this.llave = boton('grabame', '', () => this.querer(!this.quiere)));
    b.setAttribute('role', 'switch');
    b.innerHTML = CAMARITA;
    const dice = crear('span', '', 'Grabarme un video');
    dice.append(crear('small', '', 'Te ves jugando y se lo mandás a quien quieras.'));
    b.append(dice, crear('i', ''));
    this.a.antesDe.before(b);
    this.luz = crear('div', 'grabando', 'Grabando');
    this.luz.hidden = true;
    document.body.append(this.luz);
    addEventListener('resize', () => this.avisar());
    this.ver = boton('verVideo', '', () => this.tocaron());
    this.ver.hidden = true;
    document.getElementById('otra').after(this.ver);
    this.querer(false);
  }
  querer(si) {
    this.quiere = si;
    this.llave.setAttribute('aria-checked', String(si));
  }

  // -------------------------------------------------------------- while they play
  empieza(conCamara) {
    this.tirar();
    this.conCamara = conCamara;
    if (!this.como || !this.quiere || !conCamara) return;
    this.reloj = this.antes = 0;
    this.ultimo = -1;
    this.ritmo = 1000 / 60; // ms between frames of the game, smoothed
    this.conCara = false; // a phone that is the camera sends no picture
    this.altura = null; // which part of a standing picture is seen
    if (!this.lienzo) {
      this.lienzo = document.createElement('canvas');
      this.lienzo.width = this.medida.ancho;
      this.lienzo.height = this.medida.alto;
      this.x = this.lienzo.getContext('2d', { alpha: false });
      this.x.scale(this.medida.ancho / W, this.medida.alto / H);
      this.foto = document.createElement('canvas');
    }
    try {
      this.cinta = new Cinta(this.como);
    } catch {
      return;
    }
    requestAnimationFrame(() => this.avisar()); // once the screen of the match is in place
    void this.escuchar(this.cinta);
  }
  /** "Grabando", on the small mirror. */
  avisar() {
    this.luz.hidden = !this.cinta;
    const { left, top } = this.a.espejito.getBoundingClientRect();
    Object.assign(this.luz.style, { left: `${left + 4}px`, top: `${top + 4}px` });
  }
  async escuchar(cinta) {
    const { c, salida } = this.a.sonido;
    if (!c?.audioWorklet || !salida) return;
    try {
      this.oreja ||= c.audioWorklet.addModule(new URL('./oreja.js', import.meta.url));
      await this.oreja;
      if (cinta !== this.cinta) return;
      const n = (this.nodo = new AudioWorkletNode(c, 'oreja'));
      n.port.addEventListener('message', ({ data }) => {
        if (this.antes) cinta.oir(data.d, this.reloj - (c.currentTime - data.t));
      });
      n.port.start();
      // It plays nothing, but some browsers only run what is connected to the end.
      salida.connect(n).connect(c.destination);
    } catch {
      this.oreja = null; // without sound, then
    }
  }
  callar() {
    if (!this.nodo) return;
    this.a.sonido.salida.disconnect(this.nodo);
    this.nodo.disconnect();
    this.nodo.port.close();
    this.nodo = null;
  }
  jugada(vale = 1) {
    this.cinta?.marcar(this.reloj, vale);
  }
  cuadro(corre) {
    if (!this.cinta) return;
    if (!corre) {
      this.antes = 0; // the video does not wait through a pause
      return;
    }
    const ahora = performance.now();
    if (this.antes) {
      const ms = Math.min(250, ahora - this.antes);
      this.reloj += ms / 1000;
      this.ritmo += (ms - this.ritmo) * 0.03;
    }
    this.antes = ahora;
    // The game comes first: on a slow device the video has fewer pictures.
    const { ritmo } = this;
    const cps = ritmo > 50 ? 10 : ritmo > 38 ? 15 : 30;
    if (this.reloj - this.ultimo < 1 / cps - 0.006 || !this.cinta.lista) return;
    this.ultimo = this.reloj;
    this.pintar();
    this.cinta.cuadro(this.lienzo, this.reloj);
  }

  // -------------------------------------------------------------- the picture
  pintar() {
    const { x, a } = this;
    this.pintarPersona();
    const ls = a.lienzos();
    const w = W / ls.length;
    ls.forEach((l, i) => {
      if (l.width && l.height)
        cubrir(x, l, [l.width, l.height], [i * w, this.abajo, w, H - this.abajo]);
    });
    const cartel = a.cartel();
    if (cartel) this.letrero(cartel);
    this.pintarFranja();
    this.sello(H - 66);
  }
  /** The camera, as in a mirror, with what the game sees of the body over it. */
  pintarPersona() {
    const { x, a, foto } = this;
    const video = a.camara()?.video;
    const hay = video?.srcObject && video.videoWidth;
    const cuerpos = a.cuerpos().filter(([c]) => c?.p);
    const ancho = hay ? video.videoWidth / video.videoHeight : (cuerpos[0]?.[0].ancho ?? 4 / 3);
    // As big as it will be seen, and no bigger.
    const e = Math.max(W, this.alto * ancho);
    const [fw, fh] = [Math.round(e), Math.round(e / ancho)];
    if (foto.width !== fw || foto.height !== fh) {
      foto.width = fw;
      foto.height = fh;
    }
    const f = foto.getContext('2d');
    if (hay) {
      this.conCara = true;
      f.save();
      f.scale(-1, 1);
      f.drawImage(video, -fw, 0, fw, fh);
      f.restore();
    } else {
      // A phone is the camera: its picture stays there, and here comes only the figure.
      f.fillStyle = '#1b3350';
      f.fillRect(0, 0, fw, fh);
    }
    f.globalAlpha = hay ? 0.7 : 1;
    for (const [c, color] of cuerpos) dibujarCuerpo(foto, c, color);
    f.globalAlpha = 1;
    // A standing picture does not fit whole: the head and the arms are what matters.
    const sobra = fh - this.alto;
    if (cuerpos.length && sobra > 0) {
      const cabeza = Math.min(...cuerpos.map(([c]) => c.p.nariz.y)) * fh;
      const va = lim((cabeza - this.alto * 0.32) / sobra, 0, 1);
      this.altura = this.altura === null ? va : this.altura + (va - this.altura) * 0.06;
    }
    cubrir(x, foto, [fw, fh], [0, 0, W, this.alto], this.altura ?? 0.3);
  }
  pintarFranja() {
    const { x } = this;
    const y = this.alto;
    x.fillStyle = TINTA;
    x.fillRect(0, y, W, FRANJA);
    x.textBaseline = 'middle';
    const lados = this.a.marcador();
    const w = W / lados.length;
    lados.forEach(({ nombre, valor, color, barra }, i) => {
      const a = i * w + 24;
      const b = (i + 1) * w - 24;
      const medio = y + (barra === undefined ? 50 : 36);
      x.fillStyle = color;
      x.font = `900 52px ${LETRA}`;
      x.textAlign = 'right';
      x.fillText(valor, b, medio);
      const largo = b - a - x.measureText(valor).width - 16;
      x.fillStyle = '#fff';
      x.font = `700 32px ${LETRA}`;
      x.textAlign = 'left';
      x.fillText(nombre, a, medio, largo);
      if (barra === undefined) return;
      x.fillStyle = '#ffffff33';
      x.fillRect(a, y + 70, b - a, 14);
      x.fillStyle = color;
      x.fillRect(a, y + 70, (b - a) * lim(barra, 0, 1), 14);
    });
  }
  letrero(texto) {
    const { x } = this;
    x.font = `900 48px ${LETRA}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.lineJoin = 'round';
    x.lineWidth = 12;
    x.strokeStyle = TINTA;
    x.fillStyle = '#ffe08a';
    renglones(x, texto, W - 80).forEach((t, i) => {
      x.strokeText(t, W / 2, this.abajo + 56 + i * 54);
      x.fillText(t, W / 2, this.abajo + 56 + i * 54);
    });
  }
  sello(y) {
    const { x } = this;
    x.font = `900 34px ${LETRA}`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const w = x.measureText('menduch.com').width + 44;
    x.fillStyle = AMARILLO;
    x.beginPath();
    x.roundRect(W / 2 - w / 2, y - 28, w, 56, 14);
    x.fill();
    x.fillStyle = TINTA;
    x.fillText('menduch.com', W / 2, y + 2);
  }
  /** The last picture: the dare, and where to play. */
  cerrar(k) {
    const { x } = this;
    x.fillStyle = TINTA;
    x.fillRect(0, 0, W, H);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = '#fff';
    x.font = `900 62px ${LETRA}`;
    const r = renglones(x, this.texto, W - 110);
    const y = H * 0.42 - (r.length - 1) * 37;
    r.forEach((t, i) => x.fillText(t, W / 2, y + i * 74));
    x.font = `700 38px ${LETRA}`;
    x.fillStyle = '#ffe08a';
    x.fillText('Jugá gratis, sin bajar nada', W / 2, H * 0.72, W - 80);
    x.save();
    const e = 1.7 + Math.sin(k * Math.PI * 4) * 0.06;
    x.translate(W / 2, H * 0.8);
    x.scale(e, e);
    x.translate(-W / 2, 0);
    this.sello(0);
    x.restore();
    return this.lienzo;
  }

  // -------------------------------------------------------------- the end
  /** @param {{ mensaje: { texto: string } | null, link: string }} reto after its own `fin` */
  async fin(reto) {
    if (!this.como) return;
    this.ver.hidden = !this.conCamara;
    this.ver.disabled = false;
    this.ver.textContent = 'Jugar otra vez y grabarme';
    const { cinta } = this;
    if (!cinta) return;
    this.cinta = null;
    this.luz.hidden = true;
    this.callar();
    this.texto = reto.mensaje ? reto.mensaje.texto : `Mirá cómo juego ${this.a.al} en Menduch`;
    this.link = reto.link;
    this.ver.disabled = true;
    this.ver.textContent = 'Preparando tu video';
    const turno = (this.turno = {});
    const pintar = (k) => this.cerrar(k);
    const hz = this.a.sonido.c?.sampleRate;
    const blob = await cinta.armar(this.reloj, { ...CIERRE, pintar }, hz).catch(() => null);
    cinta.tirar();
    if (turno !== this.turno) return;
    this.ver.disabled = false;
    if (!blob) {
      this.ver.textContent = 'Jugar otra vez y grabarme';
      return;
    }
    this.archivo = new File([blob], `menduch-${this.juego}.mp4`, { type: 'video/mp4' });
    this.ver.textContent = 'Ver mi video';
    cuentaVideo('video');
  }
  tirar() {
    this.turno = this.archivo = null;
    this.cinta?.tirar();
    this.cinta = null;
    this.callar();
    if (this.luz) this.luz.hidden = true;
  }
  tocaron() {
    if (this.archivo) return this.mostrar();
    this.querer(true);
    this.a.otra();
  }
  mostrar() {
    const { archivo } = this;
    const url = URL.createObjectURL(archivo);
    const d = crear('dialog', 'video');
    d.setAttribute('aria-label', 'Tu video');
    const v = document.createElement('video');
    Object.assign(v, { src: url, controls: true, loop: true, playsInline: true, autoplay: true });
    const nota = crear('p', '');
    if (this.conCara) {
      nota.textContent = 'Se te ve la cara. Antes de mandarlo, preguntale a un grande.';
    }
    nota.setAttribute('role', 'status');
    d.append(crear('h2', '', 'Tu video'), v, nota);
    const puede = 'canShare' in navigator && navigator.canShare({ files: [archivo] });
    if (puede) d.append(boton('', 'Compartir el video', () => void this.compartir(nota)));
    d.append(
      boton(puede ? 'otro' : '', 'Guardar el video', () => void this.guardar(url, nota)),
      boton('suelto', 'Volver', () => d.close()),
      crear('p', '', 'Está solo en este aparato. Si no lo guardás, se borra.'),
    );
    this.viendo = true;
    d.addEventListener('close', () => {
      this.viendo = false;
      d.remove();
      URL.revokeObjectURL(url);
    });
    document.body.append(d);
    d.showModal();
  }
  get mensaje() {
    return `${this.texto} ${this.link}`;
  }
  async compartir(nota) {
    try {
      // The link goes in the text: with a file, many apps drop the address.
      await navigator.share({ files: [this.archivo], text: this.mensaje });
      nota.textContent = '¡Listo! Ahora le toca a tu amigo.';
      cuentaVideo('video-compartido');
    } catch (e) {
      if (e.name !== 'AbortError') nota.textContent = 'No se pudo. Guardalo y mandalo desde ahí.';
    }
  }
  async guardar(url, nota) {
    const a = crear('a', '');
    a.href = url;
    a.download = this.archivo.name;
    a.click();
    cuentaVideo('video-compartido');
    try {
      await navigator.clipboard.writeText(this.mensaje);
      nota.textContent = '¡Guardado! También copiamos un mensaje: pegalo cuando mandes el video.';
    } catch {
      nota.textContent = '¡Guardado! Ya lo podés mandar por WhatsApp o subir a tus redes.';
    }
  }
}
