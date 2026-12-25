// Tabla de records y desafio del dia: habla con el servidor. Si no hay conexion, se juega igual.
const pedir = async (u, o) => { const r = await fetch(u, { signal: AbortSignal.timeout?.(8000), ...o }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const azar = () => { const b = crypto.getRandomValues(new Uint8Array(16)); return [...b].map(v => v.toString(16).padStart(2, '0')).join(''); };
export class Marcas {
  constructor(guardado, guardar) { this.g = guardado; if (!guardado.jugador) { guardado.jugador = azar(); guardar(); } }
  desafio() { return pedir(`/api/race/daily?player=${this.g.jugador}`); }
  barrio(id) { return pedir(`/api/race/scores?circuit=${id}&player=${this.g.jugador}`); }
  anotar(m) { return pedir('/api/race/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ player: this.g.jugador, name: this.g.nombre, ...m }) }); }
}
