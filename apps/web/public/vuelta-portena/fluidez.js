// Que la imagen no se trabe: cuadros parejos, cargas de a pedacitos y calidad que se acomoda al aparato.
import * as T from '/assets/vuelta-portena/three-r188/three.module.js';

const espera = () => new Promise(r => { let v = 0; const listo = () => { if (!v++) r(); }; requestAnimationFrame(() => requestAnimationFrame(listo)); setTimeout(listo, 250); }); // con la pestaña tapada no hay cuadros

// El reloj de pantalla de los celulares llega redondeado y con ruido: si el cuadro es normal, se usa el promedio.
export class Pulso {
  constructor() { this.m = 1000 / 60; }
  paso(real) { if (real < 60) this.m += (real - this.m) * .08; return Math.abs(real - this.m) < 2.6 ? this.m : real; }
}

// Una foto de 2048 x 2048 entera congela el celu; de a franjas ni se nota.
export async function subirDeAPoco(R, imagen, sigue) {
  const w = imagen.width, h = imagen.height, alto = 128, t = new T.Texture({ width: w, height: h, data: null }), P0 = new T.Vector2();
  t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.source.dataReady = false; t.needsUpdate = true; R.initTexture(t); t.generateMipmaps = false;
  for (let y = 0; y < h; y += alto) {
    const n = Math.min(alto, h - y), b = await createImageBitmap(imagen, 0, y, w, n), s = new T.Texture(b); s.flipY = false; s.colorSpace = T.SRGBColorSpace; await espera();
    if (!sigue()) { b.close(); imagen.close?.(); t.dispose(); return null; } if (y + n >= h) t.generateMipmaps = true; R.copyTextureToTexture(s, t, null, P0.set(0, y)); b.close();
  }
  imagen.close?.(); return t;
}

// Lo que todavia no se vio llega a la placa de a poco, antes de cruzarselo en plena carrera.
export class Calentador {
  constructor() { this.l = []; this.ya = []; }
  sumar(g) { g.traverse(o => { if ((o.isMesh || o.isPoints || o.isSprite) && !o.userData.listo) { o.userData.listo = true; this.l.push(o); } }); }
  borrar() { this.l.length = 0; }
  antes(n) { for (let i = 0; i < n && this.l.length; i++) { const o = this.l.shift(); this.ya.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } }
  despues() { for (const [o, v, f] of this.ya) { o.visible = v; o.frustumCulled = f; } this.ya.length = 0; }
}

// Mide cada segundo y pico. Si no llega a 60, averigua si sobra trabajo del procesador (dibuja menos cosas) o de la
// placa (menos puntos). Lo que no ayuda se deshace: asi no queda borroso un celu que esta limitado por otra cosa.
export class Regulador {
  constructor({ px, alivio = 0, minimo, maximo, aplicar }) { Object.assign(this, { px, alivio, minimo, maximo, aplicar, n: 0, t: 0, c: 0, bien: 0, no: new Set(), prueba: null, bajo: false }); }
  cuadro(real, cpu, tranquilo) {
    if (real > 200) return; this.n++; this.t += real; this.c += cpu; if (this.t < 1300) return; const m = this.t / this.n, c = this.c / this.n; this.n = this.t = this.c = 0; this.decidir(m, c, tranquilo);
  }
  decidir(m, c, tranquilo) {
    const p = this.prueba; this.prueba = null; if (p && m > p.m * .95) { this.px = p.px; this.alivio = p.alivio; this.no.add(p.tipo); this.bajo = p.bajo; this.aplicar(this); }
    if (m < 18.8) { if (++this.bien > 1 && tranquilo && !this.bajo && c < 8 && this.px < this.maximo) { this.px = Math.min(this.maximo, this.px + .25); this.bien = 0; this.aplicar(this); } return; }
    this.bien = 0; const hay = { cpu: this.alivio < 3 && !this.no.has('cpu'), px: this.px > this.minimo && !this.no.has('px') }, q = c > m * .5 ? ['cpu', 'px'] : ['px', 'cpu'], tipo = q.find(k => hay[k]); if (!tipo) return;
    this.prueba = { tipo, m, px: this.px, alivio: this.alivio, bajo: this.bajo }; if (tipo === 'cpu') this.alivio++; else { this.px = Math.max(this.minimo, this.px - .25); this.bajo = true; } this.aplicar(this);
  }
}
