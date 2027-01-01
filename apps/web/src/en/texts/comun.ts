import type { Dictionary } from '../translate.ts';

export default {
  // marcas.js and reto.js: dares by link.
  'en el ping pong': 'at ping pong',
  'en el tenis': 'at tennis',
  'en la esgrima': 'at fencing',
  '{0} a {1}': '{0} to {1}',
  'Le gané {0} a {1} a la máquina {2}, en {3}. ¿Me ganás?':
    'I beat the computer {0} to {1} {2}, on {3}. Can you beat me?',
  'Perdí {0} a {1} con la máquina {2}, en {3}. ¿Vos podés?':
    'I lost {0} to {1} to the computer {2}, on {3}. Can you win?',
  'Tu amigo le ganó {0} a {1} a la máquina. ¿Podés hacerlo mejor?':
    'Your friend beat the computer {0} to {1}. Can you do better?',
  'Tu amigo perdió {0} a {1} con la máquina. ¿Vos podés?':
    'Your friend lost {0} to {1} to the computer. Can you win?',
  'Ganale a la máquina y le ganás a tu amigo.': 'Beat the computer and you beat your friend.',
  'Hizo el mejor resultado que hay. ¿Lo empatás?':
    'That is the best result there is. Can you tie it?',
  'Para ganarle, terminá {0} a {1} o mejor.': 'To beat them, finish {0} to {1} or better.',
  'ganó con {0} de vida': 'won with {0} health left',
  'perdió la pelea': 'lost the match',
  'Gané la pelea de boxeo en {0} y me quedaron {1} de vida. ¿Me ganás?':
    'I won the boxing match on {0} with {1} health left. Can you beat me?',
  'Perdí la pelea de boxeo en {0}. ¿Vos podés?': 'I lost the boxing match on {0}. Can you win?',
  'Tu amigo ganó la pelea y le quedaron {0} de vida. ¿Podés hacerlo mejor?':
    'Your friend won the match with {0} health left. Can you do better?',
  'Tu amigo perdió la pelea. ¿Vos podés?': 'Your friend lost the match. Can you win?',
  'Ganá la pelea y le ganás a tu amigo.': 'Win the match and you beat your friend.',
  'Para ganarle, ganá y que te queden más de {0} de vida.':
    'To beat them, win with more than {0} health left.',
  '1 punto': '1 point',
  '{0} puntos': '{0} points',
  'Hice {0} en el básquet, en {1}. ¿Me ganás?':
    'I scored {0} at basketball, on {1}. Can you beat me?',
  'Tu amigo hizo {0}. ¿Le ganás?': 'Your friend scored {0}. Can you beat that?',
  'Para ganarle, llegá a {0}.': 'To beat them, get to {0}.',
  '{0} golpes': '{0} shots',
  'Terminé la cancha de golf en {0} golpes. ¿Me ganás?':
    'I finished the golf course in {0} shots. Can you beat me?',
  'Tu amigo terminó la cancha en {0} golpes. ¿Le ganás?':
    'Your friend finished the course in {0} shots. Can you beat that?',
  'En el golf gana el que hace menos. Terminá en {0} o menos.':
    'In golf, fewer is better. Finish in {0} or fewer.',
  '¡Empataste con tu amigo!': 'You tied with your friend!',
  '¡Le ganaste a tu amigo!': 'You beat your friend!',
  'Todavía gana tu amigo': 'Your friend is still ahead',
  'Tu amigo: {0}.': 'Your friend: {0}.',
  'Nivel: {0}': 'Level: {0}',
  'Desafiar a un amigo': 'Dare a friend',
  'Tu amigo te desafió': 'Your friend dares you',
  '¡Listo! Ahora le toca a tu amigo.': 'Sent! Now it is your friend’s turn.',
  'Pegalo en un mensaje para tu amigo.': 'Paste it in a message to your friend.',
  'Vas muy rápido, esperá un segundo.': 'You are going too fast. Wait a second.',
  'No se pudo completar.': 'That didn’t work. Try again.',
  'Hay demasiados celus conectados. Probá en un rato.':
    'Too many phones are connected. Try again in a while.',
  'Probá de nuevo en un minuto.': 'Try again in a minute.',
  'Ese código ya no sirve. Escaneá el que se ve ahora en la compu.':
    'That code no longer works. Scan the one on the computer now.',
  'Esa compu ya tiene otro celu conectado.':
    'That computer already has someone else’s phone connected.',
  'Ya hay cuatro jugando en esa pantalla.': 'There are already four people on that screen.',
  'Hay demasiadas salas abiertas. Probá en un rato.':
    'There are too many open rooms. Try again in a while.',
  'Esa sala no existe o ya se cerró.': 'That room doesn’t exist or it is closed.',
  'La sala está llena.': 'The room is full.',
  'Esperá a que termine la carrera.': 'Wait for the race to finish.',
  'La carrera ya empezó.': 'The race has already started.',
  'Ese tiempo no puede ser.': 'That time can’t be right.',
  'No estás en ninguna sala.': 'You are not in any room.',
  'Eso lo decide quien armó la sala.': 'Only the person who made the room can decide that.',
  '¿Te gustó?': 'Did you like it?',
  Mucho: 'A lot',
  'Más o menos': 'So-so',
  'No mucho': 'Not much',
  '¿Qué le cambiarías?': 'What would you change?',
  'Que sea más fácil': 'Make it easier',
  'Que sea más difícil': 'Make it harder',
  'Que se entienda mejor': 'Make it clearer',
  'Que ande mejor': 'Make it run better',
  'Que tenga más cosas': 'Add more things',
  'Nada, así está bien': 'Nothing, it’s good',
  '¡Gracias por ayudarnos!': 'Thanks for helping us!',
  'en el fútbol': 'at soccer',
  'Para ganarle, ganá por {0} goles o más.': 'To beat them, win by {0} goals or more.',
  // The dance game: the level of a dare is the song.
  'La cumbia': 'The cumbia',
  'El pop': 'The pop song',
  'El cuarteto': 'The cuarteto',
  'El cancán': 'The can-can',
  Canción: 'Song',
  Nivel: 'Level',
  'Bailé “{0}” y saqué {1} de 100. ¿Me ganás?':
    'I danced “{0}” and got {1} out of 100. Can you beat me?',
  'Tu amigo bailó y sacó {0} de 100. ¿Le ganás?':
    'Your friend danced and got {0} out of 100. Can you beat that?',
  // video.js: a video of them playing.
  'Grabarme un video': 'Record a video of me',
  'Te ves jugando y se lo mandás a quien quieras.':
    'See yourself playing and send it to anyone you like.',
  Grabando: 'Recording',
  'Jugar otra vez y grabarme': 'Play again and record me',
  'Preparando tu video': 'Getting your video ready',
  'Ver mi video': 'Watch my video',
  'Tu video': 'Your video',
  'Mirá cómo juego {0} en Menduch': 'Watch me play {0} on Menduch',
  'Jugá gratis, sin bajar nada': 'Play free, nothing to download',
  'Se te ve la cara. Antes de mandarlo, preguntale a un grande.':
    'It shows your face. Ask a grown-up before you send it.',
  'Compartir el video': 'Share the video',
  'Guardar el video': 'Save the video',
  Volver: 'Back',
  'Está solo en este aparato. Si no lo guardás, se borra.':
    'It is only on this device. If you don’t save it, it gets deleted.',
  'No se pudo. Guardalo y mandalo desde ahí.': 'That didn’t work. Save it, and send it from there.',
  '¡Guardado! También copiamos un mensaje: pegalo cuando mandes el video.':
    'Saved! We copied a message too: paste it when you send the video.',
  '¡Guardado! Ya lo podés mandar por WhatsApp o subir a tus redes.':
    'Saved! Now you can send it on WhatsApp or post it.',
} satisfies Dictionary;
