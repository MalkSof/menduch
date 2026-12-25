// Tu mejor vuelta a cada circuito: se guarda en el navegador, corre al lado como fantasma y da la diferencia en vivo.
const PASO = .1, clave = (id) => `vuelta-portena-f:${id}`;
export class Fantasma {
  constructor(id) { this.id = id; this.l = []; try { const g = JSON.parse(localStorage.getItem(clave(id))); if (g?.t > 0 && g.v?.length > 40) this.mejor = g; } catch { /* sin guardado */ } }
  largar() { this.l = []; }
  grabar(tv, prog, a) { if (tv >= this.l.length / 4 * PASO) this.l.push(Math.round(a.x * 10), Math.round(a.y * 10), Math.round(a.h * 100), Math.round(prog * 10)); }
  cerrar(t, auto) { // termino la vuelta: queda si es la mejor
    if (this.l.length > 40 && !(this.mejor?.t <= t)) { this.mejor = { t, auto, v: this.l }; try { localStorage.setItem(clave(this.id), JSON.stringify(this.mejor)); } catch { /* sin lugar */ } } this.l = [];
  }
  en(t) { const v = this.mejor?.v, i = Math.floor(t / PASO) * 4, k = t / PASO % 1; if (!v || i < 0 || i + 7 >= v.length) return null; const g = Math.atan2(Math.sin((v[i + 6] - v[i + 2]) / 100), Math.cos((v[i + 6] - v[i + 2]) / 100)); return { x: (v[i] + (v[i + 4] - v[i]) * k) / 10, y: (v[i + 1] + (v[i + 5] - v[i + 1]) * k) / 10, h: v[i + 2] / 100 + g * k }; }
  diferencia(tv, prog) { // contra el momento en que la mejor vuelta paso por este mismo lugar
    const v = this.mejor?.v, p = prog * 10; if (!v || p <= v[3]) return null; let a = 0, b = v.length / 4 - 1; if (p > v[b * 4 + 3]) return null; while (b - a > 1) { const m = (a + b) >> 1; if (v[m * 4 + 3] <= p) a = m; else b = m; }
    const x = v[a * 4 + 3], y = v[b * 4 + 3]; return tv - (a + (y > x ? (p - x) / (y - x) : 0)) * PASO;
  }
}
