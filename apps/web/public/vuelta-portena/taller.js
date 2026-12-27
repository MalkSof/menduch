// Pinturas que se ganan jugando (estrellas de los niveles y dias seguidos) y la racha de dias.
export const PINTURAS = [
  { id: 'fabrica', nombre: 'De fábrica' },
  { id: 'azuloro', nombre: 'Azul y oro', pintura: '#123a8c', techo: '#f3b81c', banda: '#f3b81c', estrellas: 3 },
  { id: 'jacaranda', nombre: 'Jacarandá', pintura: '#7446b4', techo: '#cdb2f2', banda: '#f0e4ff', estrellas: 9 },
  { id: 'celeste', nombre: 'Celeste y blanco', pintura: '#5fa4dc', techo: '#ffffff', banda: '#ffffff', racha: 3 },
  { id: 'roja', nombre: 'Blanco y rojo', pintura: '#f1eee6', techo: '#c3202c', banda: '#c3202c', estrellas: 18 },
  { id: 'yerba', nombre: 'Verde yerba', pintura: '#2c7a3f', techo: '#d8e6a4', banda: '#d8e6a4', estrellas: 30 },
  { id: 'medianoche', nombre: 'Medianoche', pintura: '#12141c', techo: '#12141c', banda: '#e0314f', racha: 7 },
  { id: 'oro', nombre: 'Campeón', pintura: '#d29a1e', techo: '#fff0b8', banda: '#4d0a12', estrellas: 48 },
];
const dia = (t) => { const d = new Date(t); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

export class Taller {
  constructor(guardado) { this.g = guardado; guardado.pinturas ||= {}; guardado.racha ||= { dia: 0, n: 0, max: 0 }; }
  get estrellas() { return Object.values(this.g.niveles).reduce((a, b) => a + b, 0); }
  // dias seguidos que siguen en pie: si ayer no corrio, se corto
  racha(ahora = Date.now()) { const r = this.g.racha; return r.n && dia(ahora) - r.dia <= 1 ? r.n : 0; }
  corrioHoy(ahora = Date.now()) { return this.g.racha.dia === dia(ahora); }
  abierta(p) { return (!p.estrellas || this.estrellas >= p.estrellas) && (!p.racha || this.g.racha.max >= p.racha); }
  pide(p) { return p.estrellas ? `${p.estrellas} estrellas en los niveles` : `${p.racha} días seguidos corriendo`; }
  de(auto) { const p = PINTURAS.find(q => q.id === this.g.pinturas[auto]); return p && this.abierta(p) ? p : PINTURAS[0]; }
  pintar(cfg) { const p = this.de(cfg.id); return p.pintura ? { ...cfg, pintura: p.pintura, techo: p.techo, banda: p.banda } : cfg; }
  elegir(auto, id) { this.g.pinturas[auto] = id; }
  abiertas() { return PINTURAS.filter(p => this.abierta(p)).map(p => p.id); }
  // al terminar una carrera; devuelve los dias si hoy sumo uno
  sumarDia(ahora = Date.now()) {
    const r = this.g.racha, h = dia(ahora); if (r.dia === h) return 0; r.n = h - r.dia === 1 ? r.n + 1 : 1; r.dia = h; r.max = Math.max(r.max, r.n); return r.n;
  }
  // la proxima que se puede ganar, para decir cuanto falta
  proxima() {
    const e = this.estrellas, p = PINTURAS.filter(q => q.estrellas && !this.abierta(q))[0]; if (p) return `${p.nombre}: ${p.estrellas - e === 1 ? 'te falta una estrella' : `te faltan ${p.estrellas - e} estrellas`}.`;
    const r = PINTURAS.find(q => q.racha && !this.abierta(q)); return r ? `${r.nombre}: ${this.pide(r)}.` : 'Tenés todas las pinturas.';
  }
}
