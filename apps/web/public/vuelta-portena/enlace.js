// El cable invisible entre la compu y el celu que hace de volante. Primero intenta hablar directo (sin demora, por el wifi);
// si no se puede, los mensajes pasan por el servidor de Menduch. Cada mensaje trae el estado entero: si uno se pierde, no pasa nada.
import { delServidor } from '../comun/servidor.js';
export class Enlace {
  constructor(a) { this.a = a; this.n = 0; this.visto = 0; this.par = false; } // a: { par(hay), llega(datos), corte() }
  async conectar(ahora) { // ahora: se corre cada vez que hay conexion, tambien al volver de un corte
    if (this.s) return; const { io } = await import('./lib/socket.io.js'); const s = this.s = io('/control', { transports: ['websocket', 'polling'], forceNew: true });
    s.on('connect', () => ahora()); s.on('disconnect', () => { if (!this.directo) this.avisar(false); });
    s.on('peer', (hay) => { if (hay) { this.visto = 0; this.avisar(true); if (this.llama) this.llamar(); } else { this.soltar(); this.avisar(false); } });
    s.on('m', (d) => this.recibir(d)); s.on('signal', (t) => this.senal(t).catch(() => {}));
  }
  avisar(v) { if (this.par !== v) { this.par = v; this.a.par(v); } }
  get directo() { return this.c?.readyState === 'open'; }
  async pedir(ev, d = null) { let r; try { r = await this.s.timeout(7000).emitWithAck(ev, d); } catch { throw new Error('El servidor no contesta. Probá de nuevo.'); } if (!r.ok) throw new Error(delServidor(r.error)); return r.data; }
  recibir(d) { if (d[0] < this.visto && this.visto - d[0] < 1e4) return; this.visto = d[0]; this.a.llega(d.slice(1)); }
  mandar(d) { const m = [++this.n, ...d]; if (this.directo) { try { this.c.send(JSON.stringify(m)); return; } catch { /* sigue por el servidor */ } } if (this.s?.connected && !(this.s.io.engine?.writeBuffer.length > 8)) this.s.emit('m', m); } // no `volatile`: ese tira el segundo de dos mensajes seguidos. Con la red trabada tampoco se juntan de a cientos
  // ---- la charla directa: la compu llama, el celu atiende
  armar() {
    this.soltar(); if (typeof RTCPeerConnection === 'undefined') return null; const p = this.p = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); this.espera = [];
    p.onicecandidate = (e) => { if (e.candidate) this.s.emit('signal', JSON.stringify({ c: e.candidate })); }; p.ondatachannel = (e) => this.canal(e.channel); return p;
  }
  canal(c) { this.c = c; c.onmessage = (e) => { try { const d = JSON.parse(e.data); if (Array.isArray(d) && d.length < 12 && d.every(Number.isFinite)) this.recibir(d); } catch { /* basura */ } }; c.onclose = () => { if (this.c === c) { this.c = null; if (!this.s.connected) this.avisar(false); } }; }
  async llamar() { const p = this.armar(); if (!p) return; try { this.canal(p.createDataChannel('m', { ordered: false, maxRetransmits: 0 })); await p.setLocalDescription(); this.s.emit('signal', JSON.stringify({ d: p.localDescription })); } catch { this.soltar(); } }
  async senal(t) {
    const m = JSON.parse(t); if (m.d) { if (m.d.type === 'offer') { const p = this.armar(); if (!p) return; await p.setRemoteDescription(m.d); await p.setLocalDescription(); this.s.emit('signal', JSON.stringify({ d: p.localDescription })); } else await this.p?.setRemoteDescription(m.d); for (const c of this.espera || []) await this.p?.addIceCandidate(c).catch(() => {}); this.espera = null; }
    else if (m.c && this.p) { if (this.espera) this.espera.push(m.c); else await this.p.addIceCandidate(m.c).catch(() => {}); }
  }
  soltar() { const p = this.p; this.c = this.p = null; p?.close(); }
  cerrar() { this.soltar(); this.s?.disconnect(); this.s = null; this.par = false; }
}
// cuanto esta inclinado el celu, de -1 a 1, mirado desde la pantalla y sin importar como este rotado
export function inclinacion(e) {
  const g = Math.PI / 180, b = e.beta * g, c = e.gamma * g, a = (screen.orientation?.angle ?? window.orientation ?? 0) * g;
  const ux = -Math.cos(b) * Math.sin(c) * Math.cos(a) - Math.sin(b) * Math.sin(a), v = Math.asin(Math.min(1, Math.max(-1, -ux))) / g, m = Math.max(0, Math.abs(v) - 2) / 24;
  return Math.sign(v) * Math.min(1, m) ** 1.15;
}
export const ESTADOS = ['carga', 'menu', 'cuenta', 'carrera', 'pausa', 'fin'];
