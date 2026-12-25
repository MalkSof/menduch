// El mejor derrape de la carrera, en camara lenta y en vertical, listo para subir a las redes.
import { logo } from './avisos.js';

const CPS = 30, LARGO = 16, VEL = .5, W = 720, H = 1280;
const lim = (v, a, b) => Math.min(b, Math.max(a, v)), corto = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mez = (a, b, k) => a + (b - a) * k;
const CAMPOS = ['x', 'y', 'h', 'vx', 'vy', 'dir', 'beta', 'f', 'carga', 'lat', 'rumbo', 'ac'];
const foto = (a) => { const o = { der: a.der, turbo: a.turbo, dano: a.dano, giro: a.giro }; for (const c of CAMPOS) o[c] = a[c] || 0; return o; };

// Guarda los ultimos segundos de todos los autos; cuando un derrape es el mejor, se queda con ese pedazo.
export class Cinta {
  constructor() { this.borrar(); }
  borrar() { this.l = []; this.t = -1; this.desde = 0; this.toma = null; }
  empieza(t) { this.desde = t; }
  grabar(t, yo, otros) {
    if (t - this.t < 1 / CPS) return; this.t = t;
    this.l.push({ t, yo: foto(yo), otros: otros.filter(r => (r.x - yo.x) ** 2 + (r.y - yo.y) ** 2 < 8000).map(r => [r, r.x, r.y, r.h, r.v || 0, r.beta || 0]) }); if (this.l.length > CPS * LARGO) this.l.shift();
  }
  guardar(t, pts) { // el derrape se cobra un rato despues de soltar: el final ya esta grabado
    const b = this.l.at(-1)?.t ?? t, a = Math.max(this.desde - .5, b - 7), l = this.l.filter(q => q.t >= a); if (l.length > CPS) this.toma = { l, pts };
  }
}

// Reproduce la toma sobre el mismo juego: mueve los autos, elige camara y pinta el cuadro vertical.
export class Repeticion {
  constructor(toma, { yo, otros, P, R, C, lienzo, son, textos, alTerminar }) {
    Object.assign(this, { toma, yo, otros, P, R, C, lienzo, son, textos, alTerminar, t: 0, dur: (toma.l.at(-1).t - toma.l[0].t) / VEL }); this.antes = new Map([[yo, foto(yo)], ...otros.map(r => [r, { x: r.x, y: r.y, h: r.h, v: r.v, beta: r.beta }])]);
    this.lado = Math.sign(toma.l.reduce((s, q) => s + q.yo.der, 0)) || 1; lienzo.width = W; lienzo.height = H; this.x = lienzo.getContext('2d');
    R.setPixelRatio(1); R.setSize(W, H, false); C.clearViewOffset(); C.aspect = W / H; C.fov = 56; C.updateProjectionMatrix();
  }
  filmar() { // null si el navegador no sabe grabar
    if (!window.MediaRecorder || !this.lienzo.captureStream) return; const tipo = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!tipo) return;
    try {
      const s = this.lienzo.captureStream(30), au = this.son.salida(); if (au) for (const p of au.getAudioTracks()) s.addTrack(p);
      const g = this.g = new MediaRecorder(s, { mimeType: tipo, videoBitsPerSecond: 7e6, audioBitsPerSecond: 128e3 }), l = []; g.ondataavailable = (e) => { if (e.data.size) l.push(e.data); };
      this.listo = new Promise(ok => { g.onstop = () => { for (const p of s.getTracks()) p.stop(); const b = new Blob(l, { type: tipo.split(';')[0] }); ok(b.size ? new File([b], `vuelta-portena.${tipo.includes('mp4') ? 'mp4' : 'webm'}`, { type: b.type }) : null); }; }); g.start();
    } catch (e) { console.warn('No se pudo grabar', e); this.g = null; }
  }
  // devuelve el paso de tiempo, ya en camara lenta, para que el juego mueva ruedas, humo y chispas
  paso(dt) {
    this.t = Math.min(this.dur, this.t + dt); const { l } = this.toma, T0 = l[0].t + this.t * VEL; let i = 0; while (i < l.length - 2 && l[i + 1].t <= T0) i++;
    const A = l[i], B = l[i + 1], k = lim((T0 - A.t) / (B.t - A.t), 0, 1), yo = this.yo; for (const c of CAMPOS) yo[c] = c === 'h' ? A.yo.h + corto(B.yo.h - A.yo.h) * k : mez(A.yo[c], B.yo[c], k); Object.assign(yo, { der: A.yo.der, turbo: A.yo.turbo, giro: A.yo.giro });
    for (const r of this.otros) { const a = A.otros.find(q => q[0] === r), b = B.otros.find(q => q[0] === r); r.fuera = !a || !b; if (!r.fuera) Object.assign(r, { x: mez(a[1], b[1], k), y: mez(a[2], b[2], k), h: a[3] + corto(b[3] - a[3]) * k, v: a[4], beta: a[5] }); }
    this.camara(this.t / this.dur, dt); return dt * VEL;
  }
  camara(q, dt) { // arranca atras, da la vuelta por afuera de la curva y termina mirando la trompa
    const { yo, P, C } = this, s = q * q * (3 - 2 * q), v = Math.atan2(yo.vy, yo.vx), a = v + Math.PI + this.lado * mez(.35, 2.35, s), r = mez(8.6, 7.4, s); let x = yo.x + Math.cos(a) * r, y = yo.y + Math.sin(a) * r;
    const p = P.proyectar(x, y, -1), tope = p.w - .5; if (Math.abs(p.d) > tope) { const o = P.en(p.s, Math.sign(p.d) * tope); x = o.x; y = o.y; }
    const m = this.m ||= { x, y, tx: yo.x, ty: yo.y, ux: yo.x, uy: yo.y }, f = 1 - Math.exp(-dt * 5); m.x += yo.x - m.ux; m.y += yo.y - m.uy; m.ux = yo.x; m.uy = yo.y; m.x += (x - m.x) * f; m.y += (y - m.y) * f;
    const cerca = Math.max(0, 6.6 - Math.hypot(m.x - yo.x, m.y - yo.y)); C.position.set(m.x, mez(2.5, 1.35, s) + cerca * .7, -m.y); const fov = 56 + cerca * 5; if (Math.abs(fov - C.fov) > .1) { C.fov = fov; C.updateProjectionMatrix(); } C.lookAt(yo.x, .85, -yo.y);
  }
  pintar() { // enseguida de dibujar la escena, en el mismo cuadro
    const { x, textos: t } = this; x.drawImage(this.R.domElement, 0, 0, W, H); let g = x.createLinearGradient(0, 0, 0, 430); g.addColorStop(0, '#1a0d10d9'); g.addColorStop(1, '#1a0d1000'); x.fillStyle = g; x.fillRect(0, 0, W, 430);
    g = x.createLinearGradient(0, H - 330, 0, H); g.addColorStop(0, '#1a0d1000'); g.addColorStop(1, '#1a0d10e6'); x.fillStyle = g; x.fillRect(0, H - 330, W, 330);
    x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = '800 104px "Grenze Gotisch", serif'; x.fillStyle = '#4d0a12'; x.fillText('Vuelta Porteña', W / 2, 202, 640); x.fillStyle = '#f2c14b'; x.fillText('Vuelta Porteña', W / 2, 196, 640); x.fillStyle = '#fff3cf'; x.fillText('Vuelta Porteña', W / 2, 192, 640);
    const p = Math.round(this.toma.pts * lim(this.t / this.dur * 1.25, 0, 1)).toLocaleString('es-AR'); x.font = '900 60px Archivo, sans-serif'; x.fillStyle = '#ffc53a'; x.fillText(`${p} puntos`, W / 2, 288, 640); x.font = '700 34px Archivo, sans-serif'; x.fillStyle = '#fff'; x.fillText(t.lugar, W / 2, 338, 640);
    x.font = '900 50px Archivo, sans-serif'; const w = x.measureText('menduch.com').width + 64; x.fillStyle = '#f2c14b'; x.beginPath(); x.roundRect(W / 2 - w / 2, H - 246, w, 82, 20); x.fill(); x.fillStyle = '#1a0d10'; x.fillText('menduch.com', W / 2, H - 188);
    logo(x, W / 2 - 176, H - 118, 21); x.textAlign = 'left'; x.font = '700 25px Archivo, sans-serif'; x.fillStyle = '#fff'; x.fillText('Desarrollado por MalkaDigital', W / 2 - 143, H - 109);
    if (this.t >= this.dur && !this.fin) { this.fin = true; if (this.g?.state === 'recording') this.g.stop(); this.alTerminar(this.listo); }
  }
  cerrar() { if (this.g?.state === 'recording') this.g.stop(); for (const [a, d] of this.antes) Object.assign(a, d); for (const r of this.otros) r.fuera = false; }
}
