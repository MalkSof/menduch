// Whose turn it is in the games for two when more people want to play: whoever wins stays, whoever
// loses goes to the end of the line. No DOM here.

export class Cola {
  constructor(quienes = []) {
    this.orden = [...quienes];
    this.ganados = {};
  }
  /** Somebody else wants to play: they wait behind the rest. */
  sumar(quien) {
    if (!this.orden.includes(quien)) this.orden.push(quien);
  }
  /** The next two, among the ones who are here. Null when there are not two. */
  duelo(presentes) {
    const [a, b] = this.orden.filter((q) => presentes.includes(q));
    return b === undefined ? null : [a, b];
  }
  termino(gano, perdio) {
    this.ganados[gano] = this.gano(gano) + 1;
    this.orden = [gano, ...this.orden.filter((q) => q !== gano && q !== perdio), perdio];
  }
  gano(quien) {
    return this.ganados[quien] ?? 0;
  }
}
