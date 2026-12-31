// What the server says when it cannot do something (apps/server/src/realtime/control.ts and
// race.ts), so that the English pages can say it in English: there the texts on the right are
// translated, like any other of the page, and the ones on the left stay as the server sends them.
const DICE = {
  'Vas muy rápido, esperá un segundo.': 'Vas muy rápido, esperá un segundo.',
  'No se pudo completar.': 'No se pudo completar.',
  'Hay demasiados celus conectados. Probá en un rato.':
    'Hay demasiados celus conectados. Probá en un rato.',
  'Probá de nuevo en un minuto.': 'Probá de nuevo en un minuto.',
  'Ese código ya no sirve. Escaneá el que se ve ahora en la compu.':
    'Ese código ya no sirve. Escaneá el que se ve ahora en la compu.',
  'Esa compu ya tiene otro celu conectado.': 'Esa compu ya tiene otro celu conectado.',
  'Ya hay cuatro jugando en esa pantalla.': 'Ya hay cuatro jugando en esa pantalla.',
  'Hay demasiadas salas abiertas. Probá en un rato.':
    'Hay demasiadas salas abiertas. Probá en un rato.',
  'Esa sala no existe o ya se cerró.': 'Esa sala no existe o ya se cerró.',
  'La sala está llena.': 'La sala está llena.',
  'Esperá a que termine la carrera.': 'Esperá a que termine la carrera.',
  'La carrera ya empezó.': 'La carrera ya empezó.',
  'Ese tiempo no puede ser.': 'Ese tiempo no puede ser.',
  'No estás en ninguna sala.': 'No estás en ninguna sala.',
  'Eso lo decide quien armó la sala.': 'Eso lo decide quien armó la sala.',
};

export const delServidor = (texto) => DICE[texto] ?? texto;
