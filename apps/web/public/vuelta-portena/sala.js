// Conexion con las salas online (namespace /race del servidor de Menduch).
import { llave, recordar } from '../comun/mesa.js';
import { delServidor } from '../comun/servidor.js';
// La sala sigue siendo la misma si el celu se va a WhatsApp a mandar el link: al volver la conexion (o la pagina) se entra otra vez.
const SALA = 'vuelta-sala';
export const salaDeAntes = () => recordar(SALA), olvidarSala = () => { recordar(SALA, null); };
export class Sala {
  constructor(avisos) { this.a = avisos; this.sala = null; this.yo = null; this.desfase = 0; }
  get ahora() { return Date.now() + this.desfase; }
  async conectar() {
    if (this.s?.connected) return;
    if (!this.s) {
      const { io } = await import('./lib/socket.io.js');
      this.s = io('/race', { transports: ['websocket', 'polling'], reconnectionDelayMax: 3000 });
      this.s.on('room', (r) => { this.sala = r; this.a.sala(r); });
      this.s.on('start', (r) => { this.sala = r; this.a.largada(r); });
      this.s.on('end', (r) => { this.sala = r; this.a.final(r); });
      this.s.on('s', (id, t, e) => this.a.estado(id, t, e));
      this.s.on('hit', (g) => this.a.golpe(g));
      this.s.on('traffic', (i, d) => this.a.choqueTransito(i, d));
      this.s.on('disconnect', () => { if (!this.sala) return; if (this.a.corriendo()) return this.perder(); this.vuelve = this.sala.code; this.a.volviendo(); });
      this.s.on('connect', () => { if (this.vuelve) this.volver(this.vuelve); });
    }
    this.s.connect();
    if (!this.s.connected) await new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error('No hay conexión con el servidor.')), 9000); this.s.once('connect', () => { clearTimeout(t); ok(); }); });
    // reloj comun: nos quedamos con el ping mas corto
    let mejor = Infinity;
    for (let i = 0; i < 5; i++) { const t0 = Date.now(), t = await this.pedir('time'), rtt = Date.now() - t0; if (rtt < mejor) { mejor = rtt; this.desfase = t + rtt / 2 - Date.now(); } }
  }
  async pedir(ev, d = null) { let r; try { r = await this.s.timeout(7000).emitWithAck(ev, d); } catch { throw new Error('El servidor no contesta. Probá de nuevo.'); } if (!r.ok) throw new Error(delServidor(r.error)); return r.data; }
  async entrar(ev, d) { await this.conectar(); this.vuelve = null; return this.adentro(await this.pedir(ev, { ...d, key: llave() })); }
  adentro(r) { this.yo = r.me; this.sala = r.room; recordar(SALA, r.room.code); this.a.sala(r.room); return r.room; }
  async volver(code) { try { const r = await this.pedir('join', { ...this.a.ficha(), code, key: llave() }); if (this.vuelve !== code) return this.s.emit('leave', null); this.vuelve = null; this.adentro(r); this.a.volvio(); } catch { if (this.vuelve === code && this.s.connected) this.perder(); } }
  perder() { this.sala = this.vuelve = null; olvidarSala(); this.a.corte(); }
  salir() { this.sala = this.vuelve = null; olvidarSala(); if (this.s?.connected) this.s.emit('leave', null); }
  mandar(e) { this.s?.volatile.emit('s', e); }
  chocarTransito([i, d]) { this.s?.emit('traffic', [i, d]); }
  golpear(g) { this.s?.emit('hit', g); }
  get anfitrion() { return !!this.sala && this.sala.host === this.yo; }
}
