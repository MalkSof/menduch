// MalkaDigital's ads: the texts and the logo, for the signs inside the games (comun/anunciantes.js
// and vuelta-portena/avisos.js).

export const AVISOS = [
  { titulo: 'IA a tu medida', bajada: 'Asistentes que trabajan para tu negocio' },
  { titulo: 'Sistemas a medida', bajada: 'Automatizá tu negocio y ganá tiempo' },
  { titulo: 'Tiendas online', bajada: 'A medida y listas para vender' },
  { titulo: 'Sitios web', bajada: 'Que convierten visitas en clientes' },
];

/** The logo on a canvas: an M with three dots that make a crown. */
export function logo(x, cx, cy, r, disco = '#fff', oscuro = '#0b4a86', claro = '#12d8e8') {
  x.save();
  x.translate(cx, cy);
  x.scale(r / 73, r / 73);
  if (disco) {
    x.fillStyle = disco;
    x.beginPath();
    x.arc(0, 0, 73, 0, 7);
    x.fill();
  }
  x.lineWidth = 6.5;
  x.lineJoin = 'miter';
  x.strokeStyle = claro;
  x.beginPath();
  x.moveTo(-34, 40);
  x.lineTo(0, -28);
  x.lineTo(35, 40);
  x.stroke();
  x.strokeStyle = oscuro;
  x.beginPath();
  x.moveTo(-37, 40);
  x.lineTo(-37, -18);
  x.lineTo(0, 20);
  x.lineTo(39, -18);
  x.lineTo(39, 40);
  x.stroke();
  x.fillStyle = oscuro;
  for (const [a, b] of [
    [-37, -21],
    [0, -33],
    [39, -21],
  ]) {
    x.beginPath();
    x.arc(a, b, 9, 0, 7);
    x.fill();
  }
  x.restore();
}
