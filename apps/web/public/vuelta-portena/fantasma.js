// Tu mejor vuelta a cada circuito: se guarda en el navegador, corre al lado como fantasma y da la diferencia en vivo.
// Tambien viaja en los retos: el auto de un amigo se arma con la vuelta que mando.
const PASO = .1, clave = (id) => `vuelta-portena-f:${id}`;
export class Fantasma {
  constructor(id) { this.id = id; this.paso = PASO; this.l = []; try { const g = JSON.parse(localStorage.getItem(clave(id))); if (g?.t > 0 && g.v?.length > 40) this.mejor = g; } catch { /* sin guardado */ } }
  static de({ car, score, track }) { // la vuelta de un amigo, como la manda paraMandar()
    const f = Object.create(Fantasma.prototype), v = []; for (let i = 0; i < track.length; i++) v.push(track[i] + (i < 4 ? 0 : v[i - 4]));
    return Object.assign(f, { id: 'amigo', paso: PASO * 2, l: [], mejor: { t: score / 1000, auto: car, v } });
  }
  largar() { this.l = []; this.carrera = null; }
  grabar(tv, prog, a) { if (tv >= this.l.length / 4 * PASO) this.l.push(Math.round(a.x * 10), Math.round(a.y * 10), Math.round(a.h * 100), Math.round(prog * 10)); }
  cerrar(t, auto) { // termino la vuelta: queda si es la mejor
    if (this.l.length > 40) { const g = { t, auto, v: this.l }; if (!(this.carrera?.t <= t)) this.carrera = g; if (!(this.mejor?.t <= t)) { this.mejor = g; try { localStorage.setItem(clave(this.id), JSON.stringify(g)); } catch { /* sin lugar */ } } } this.l = [];
  }
  paraMandar() { // la mejor vuelta de esta carrera: cinco muestras por segundo, cada una como diferencia con la anterior
    const v = this.carrera?.v, r = []; if (!v) return null; for (let i = 0; i + 3 < v.length; i += 8) for (let q = 0; q < 4; q++) r.push(v[i + q] - (i ? v[i - 8 + q] : 0)); return r;
  }
  get salida() { const v = this.mejor.v, n = Math.round(.6 / this.paso) * 4; return { x: v[0] / 10, y: v[1] / 10, prog: v[3] / 10, v: Math.hypot(v[n] - v[0], v[n + 1] - v[1]) / 10 / .6 }; } // donde y a que velocidad empezo
  en(t) { const v = this.mejor?.v, i = Math.floor(t / this.paso) * 4, k = t / this.paso % 1; if (!v || i < 0 || i + 7 >= v.length) return null; const g = Math.atan2(Math.sin((v[i + 6] - v[i + 2]) / 100), Math.cos((v[i + 6] - v[i + 2]) / 100)); return { x: (v[i] + (v[i + 4] - v[i]) * k) / 10, y: (v[i + 1] + (v[i + 5] - v[i + 1]) * k) / 10, h: v[i + 2] / 100 + g * k }; }
  diferencia(tv, prog) { // contra el momento en que la mejor vuelta paso por este mismo lugar
    const v = this.mejor?.v, p = prog * 10; if (!v || p <= v[3]) return null; let a = 0, b = v.length / 4 - 1; if (p > v[b * 4 + 3]) return null; while (b - a > 1) { const m = (a + b) >> 1; if (v[m * 4 + 3] <= p) a = m; else b = m; }
    const x = v[a * 4 + 3], y = v[b * 4 + 3]; return tv - (a + (y > x ? (p - x) / (y - x) : 0)) * this.paso;
  }
}
